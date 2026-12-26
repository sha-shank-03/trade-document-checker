// Scores the checker on the sample shipments. Each has an answer key in evals/truth: the problems that were
// planted in it, which a bank could refuse for, and a careful reading of every document.
//   npm run eval              the recorded readings in each sample folder, through the rules. No account needed.
//   npm run eval -- --truth   the answer key's own readings, through the rules. Tests the rules alone.
//   npm run eval:live         reads every sample again through the Claude API, with your account. Costs money.
//                             Add --record to keep those readings as the recorded ones.
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import type { Outcome } from "../src/check.ts";
import { claude, DEFAULTS, loadKey, notSignedIn, signInHelp, type Settings } from "../src/claude.ts";
import { differences, type CreditReading, type DocReading } from "../src/reading.ts";
import { readAll, Shipment } from "../src/shipment.ts";

type Truth = { about: string; present: string; expect: string[]; checks: string[]; credit: CreditReading; docs: Record<string, DocReading> };
export type Score = { name: string; planted: number; found: number; missed: string[]; extra: string[]; details: number; wrong: string[]; /** Facts the reading holds that the answer key doesn't list. */ more: string[]; unread: string[] };

const root = fileURLToPath(new URL("..", import.meta.url));
const tag = (f: { code: string; doc: string }) => `${f.code}@${f.doc}`;

/** Planted problems found, false alarms, and how many details differ from the answer key. */
export function score(name: string, outcome: Outcome, truth: Truth, readings: Record<string, DocReading>): Score {
  const serious = new Set(outcome.findings.filter((f) => f.level === "discrepancy" || f.level === "likely").map(tag)), all = new Set(outcome.findings.map(tag));
  const missed = [...truth.expect.filter((e) => !serious.has(e)), ...truth.checks.filter((e) => !all.has(e))];
  const wrong: string[] = [], more: string[] = [];
  let details = 0;
  for (const [file, key] of Object.entries(truth.docs)) {
    const reading = readings[file];
    if (!reading) continue;
    details += new Set(key.facts.map((f) => f.field)).size + key.checks.length + 1;
    // A fact the key leaves out isn't a wrong reading: the words for it were found in the file. It is listed apart.
    for (const d of differences(key, reading)) (d.first === "nothing" ? more : wrong).push(d.first === "nothing" ? `${file} ${d.field}: ${d.second}` : `${file} ${d.field}: answer key ${d.first}, reading ${d.second}`);
  }
  return {
    name, planted: truth.expect.length + truth.checks.length, found: truth.expect.length + truth.checks.length - missed.length, missed,
    extra: [...serious].filter((e) => !truth.expect.includes(e)), details, wrong, more, unread: outcome.findings.filter((f) => f.code === "UNREADABLE").map((f) => f.doc || f.detail),
  };
}

export const sampleNames = (): string[] => readdirSync(join(root, "evals", "truth")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort();
export const truthOf = (name: string): Truth => JSON.parse(readFileSync(join(root, "evals", "truth", `${name}.json`), "utf8"));
/** A copy of a sample to work in, so that nothing is written into the samples. */
export function copyOf(name: string, withReadings: boolean): string {
  const folder = join(mkdtempSync(join(tmpdir(), "checker-")), name);
  cpSync(join(root, "samples", name), folder, { recursive: true, filter: (from) => withReadings || !from.includes(".checker") });
  return folder;
}
const readingsOf = (shipment: Shipment): Record<string, DocReading> => Object.fromEntries(shipment.docs.map((d) => [d.name, d.reading]));

export async function recorded(name: string): Promise<Score> {
  const truth = truthOf(name), shipment = await Shipment.open(join(root, "samples", name));
  if (!shipment.credit) return { name, planted: truth.expect.length + truth.checks.length, found: 0, missed: ["no recorded reading"], extra: [], details: 0, wrong: [], more: [], unread: [] };
  return score(name, shipment.outcome({ present: truth.present }), truth, readingsOf(shipment));
}
export async function fromTruth(name: string): Promise<Score> {
  const truth = truthOf(name), shipment = await Shipment.open(copyOf(name, false));
  shipment.saveCredit(truth.credit, "answer key");
  for (const [file, reading] of Object.entries(truth.docs)) shipment.saveDocument(file, reading, "answer key", shipment.readTwice(shipment.docParts.find((p) => p.name === file)!) ? reading : undefined);
  return score(name, shipment.outcome({ present: truth.present }), truth, readingsOf(shipment));
}

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { truth: { type: "boolean", default: false }, live: { type: "boolean", default: false }, record: { type: "boolean", default: false }, only: { type: "string" }, all: { type: "boolean", default: false }, model: { type: "string" }, effort: { type: "string" }, json: { type: "boolean", default: false } } });
  const names = sampleNames().filter((n) => !values.only || n.includes(values.only)), scores: Score[] = [];
  const settings: Settings = { ...DEFAULTS, ...(values.model ? { model: values.model } : {}), ...(values.effort ? { effort: values.effort as Settings["effort"] } : {}) };
  let usage = "";
  if (values.live) {
    loadKey();
    const reader = claude(settings);
    for (const name of names) {
      const truth = truthOf(name), folder = copyOf(name, false), shipment = await Shipment.open(folder);
      const results = await readAll(shipment, reader, settings, (r) => process.stderr.write(r.error ? `  ${name}: couldn't read ${r.name}: ${r.error}\n` : `  ${name}: read ${r.name}\n`));
      shipment.setPresent(truth.present);
      scores.push(score(name, shipment.outcome(), truth, readingsOf(shipment)));
      if (values.record && !results.some((r) => r.error)) { mkdirSync(join(root, "samples", name, ".checker"), { recursive: true }); cpSync(join(folder, ".checker", "readings.json"), join(root, "samples", name, ".checker", "readings.json")); }
      rmSync(folder, { recursive: true, force: true });
    }
    usage = `Used ${reader.usage.input.toLocaleString("en")} tokens in and ${reader.usage.output.toLocaleString("en")} out, with ${settings.model} at ${settings.effort} effort.`;
  } else for (const name of names) scores.push(await (values.truth ? fromTruth(name) : recorded(name)));

  const sum = (pick: (s: Score) => number) => scores.reduce((n, s) => n + pick(s), 0);
  const total = { samples: scores.length, planted: sum((s) => s.planted), found: sum((s) => s.found), false_alarms: sum((s) => s.extra.length), details: sum((s) => s.details), details_wrong: sum((s) => s.wrong.length), details_more: sum((s) => s.more.length), unread: sum((s) => s.unread.length) };
  if (values.json) console.log(JSON.stringify({ mode: values.live ? "live" : values.truth ? "truth" : "recorded", total, scores }, null, 2));
  else {
    console.log(values.live ? "Read through the Claude API just now.\n" : values.truth ? "The answer key's own readings, through the rules.\n" : "The recorded readings, through the rules.\n");
    for (const s of scores) {
      console.log(`${s.missed.length || s.extra.length || s.unread.length ? "✗" : "✓"} ${s.name.padEnd(28)} ${s.found} of ${s.planted} planted problems found, ${s.extra.length} false alarm${s.extra.length === 1 ? "" : "s"}, ${s.details - s.wrong.length} of ${s.details} details as in the answer key${s.more.length ? `, ${s.more.length} more than it lists` : ""}`);
      for (const m of s.missed) console.log(`    missed: ${m}`);
      for (const e of s.extra) console.log(`    false alarm: ${e}`);
      for (const u of s.unread) console.log(`    not read: ${u}`);
      for (const w of s.wrong) console.log(`    differs: ${w}`);
      if (values.all) for (const m of s.more) console.log(`    more: ${m}`);
    }
    console.log(`\n${total.samples} shipments. ${total.found} of ${total.planted} planted problems found. ${total.false_alarms} false alarm${total.false_alarms === 1 ? "" : "s"}. ${total.details - total.details_wrong} of ${total.details} details as in the answer key${total.details_more ? `, and ${total.details_more} facts the key doesn't list (--all shows them)` : ""}.`);
    if (usage) console.log(usage);
  }
  if (total.found < total.planted || total.false_alarms || total.unread) process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error: unknown) => { process.stderr.write(notSignedIn(error) ? `${signInHelp(error)}\n` : `${(error as Error).stack ?? error}\n`); process.exitCode = 1; });
}

