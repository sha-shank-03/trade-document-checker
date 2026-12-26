#!/usr/bin/env -S node --disable-warning=ExperimentalWarning
import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { claude, DEFAULTS, loadKey, notSignedIn, signInHelp, type Settings } from "./claude.ts";
import { creditBrief, CREDIT_RULES, DOCUMENT_RULES } from "./instructions.ts";
import { CreditSchema, DocumentSchema, ReadingProblem } from "./reading.ts";
import { report } from "./report.ts";
import { saveDrafts, startServer } from "./server.ts";
import { readAll, Shipment, ShipmentError } from "./shipment.ts";

const HELP = `Checks export documents against the letter of credit before the bank does, and waits for your yes.

Put the letter of credit and the documents for one shipment in a folder, one document to a file. Then:

  check <folder>            Read the files with Claude and check them (needs an Anthropic account)
  report <folder>           Show the findings again, without reading anything
  review <folder>           Open the page where you look at each finding and decide
  demo                      Try it on a made-up shipment. No account needed

  --present 2026-11-28      The day the documents will reach the bank (default: today)
  --credit <file>           Which file is the letter of credit, if the program guesses wrong. Repeat for amendments
  --model, --effort         The Claude model and effort to read with (default: ${DEFAULTS.model}, ${DEFAULTS.effort})
  --json   --port 4747

For Claude Code, which reads the files itself:
  todo <folder>             What still has to be read
  rules credit              How to read a letter of credit, and the form to fill in
  rules document <folder>   How to read a document, the credit's terms, and the form
  save <folder> credit <reading.json>
  save <folder> <file> <reading.json> [second.json]

Nothing is ever sent. A person decides on the review page and sends any correction request themselves.`;

const print = (text: string): void => { process.stdout.write(`${text}\n`); };
const root = fileURLToPath(new URL("..", import.meta.url));
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    present: { type: "string" }, credit: { type: "string", multiple: true }, model: { type: "string" }, effort: { type: "string" },
    json: { type: "boolean", default: false }, port: { type: "string" }, help: { type: "boolean", short: "h", default: false },
  },
});
const [command = "help", ...args] = positionals;
const json = (file: string): unknown => JSON.parse(readFileSync(resolve(file), "utf8"));
const form = (schema: z.ZodType) => `## The form\n\nAnswer with one JSON object in this shape. Every field is required. Use "" or an empty list where there is nothing to say.\n\n${JSON.stringify(z.toJSONSchema(schema), null, 1)}`;

async function open(folder: string | undefined): Promise<Shipment> {
  if (!folder) throw new ShipmentError("Say which folder holds the shipment's files.");
  const shipment = await Shipment.open(resolve(folder));
  if (values.credit?.length) shipment.setCreditFiles(values.credit);
  if (values.present !== undefined) shipment.setPresent(values.present);
  return shipment;
}
function show(shipment: Shipment): void {
  const outcome = shipment.outcome(), decisions = shipment.decisions;
  print(values.json ? JSON.stringify({ ...outcome, decisions: Object.fromEntries(decisions) }, null, 2) : report(shipment.credit!, outcome, decisions));
}
async function review(folder: string): Promise<void> {
  const { url } = await startServer(folder, { port: values.port ? Number(values.port) : undefined });
  print(`\nOpen this link to look at the findings and decide:\n\n  ${url}\n\nIt works on this computer only. Press Ctrl+C here when you are done.`);
}

async function main(): Promise<void> {
  if (values.help || command === "help") return print(HELP);

  if (command === "demo") {
    const folder = join(root, "demo-shipment");
    if (!existsSync(folder)) cpSync(join(root, "samples", "coffee-2-discrepancies"), folder, { recursive: true });
    const shipment = await Shipment.open(folder);
    print(`A made-up shipment of coffee from Vietnam to Germany, in ${folder}.\nIts documents were read earlier, so no account is needed. Here is what the check found:\n`);
    print(report(shipment.credit!, shipment.outcome(), shipment.decisions));
    return review(folder);
  }

  if (command === "rules") {
    if (args[0] === "credit") return print(`${CREDIT_RULES}\n\n${form(CreditSchema)}`);
    if (args[0] === "document") {
      const credit = (await open(args[1])).credit;
      if (!credit) throw new ShipmentError("Read the letter of credit first, and save it.");
      return print(`${DOCUMENT_RULES}\n\n${form(DocumentSchema)}\n\n${creditBrief(credit)}`);
    }
    throw new ShipmentError("Say which rules: credit, or document <folder>.");
  }

  const shipment = await open(args[0]);

  if (command === "todo") {
    const { credit, docs } = shipment.waiting, creditFiles = shipment.creditParts.map((p) => p.name);
    const unopened = shipment.parts.filter((p) => p.problem).map((p) => ({ name: p.name, problem: p.problem }));
    const data = { folder: shipment.folder, credit: { files: creditFiles, read: !credit }, documents: docs.map((p) => ({ name: p.name, read_twice: shipment.readTwice(p) })), unopened };
    if (values.json) return print(JSON.stringify(data, null, 2));
    if (!creditFiles.length) print("No letter of credit was found. Name its file with --credit.");
    else print(`Letter of credit: ${creditFiles.join(", ")}${credit ? " (to read)" : " (read)"}`);
    for (const d of data.documents) print(`To read: ${d.name}${d.read_twice ? " (a picture: read it twice, separately)" : ""}`);
    for (const u of unopened) print(`Can't be opened: ${u.name}. ${u.problem}`);
    if (!credit && !docs.length) print("Everything has been read.");
    return;
  }

  if (command === "save") {
    const [, what, first, second] = args;
    if (!what || !first) throw new ShipmentError("Use: save <folder> credit <reading.json>, or save <folder> <file> <reading.json> [second.json]");
    if (what === "credit") { const credit = shipment.saveCredit(json(first), "assistant"); return print(`Saved the credit ${credit.text("number")}: ${credit.reading.documents.length} documents asked for, ${credit.checks.length} checks.`); }
    const doc = shipment.saveDocument(what, json(first), "assistant", second ? json(second) : undefined);
    return print(`Saved ${what} as a ${doc.title}.${doc.doubts.length ? ` ${doc.doubts.length} point(s) in doubt.` : ""}`);
  }

  if (command === "check") {
    const waiting = shipment.waiting;
    if (waiting.credit || waiting.docs.length) {
      loadKey();
      const settings: Settings = { ...DEFAULTS, ...(values.model ? { model: values.model } : {}), ...(values.effort ? { effort: values.effort as Settings["effort"] } : {}) };
      const reader = claude(settings);
      await readAll(shipment, reader, settings, (r) => process.stderr.write(r.error ? `Couldn't read ${r.name}: ${r.error}\n` : `Read ${r.name}\n`));
      process.stderr.write(`Used ${reader.usage.input.toLocaleString("en")} tokens in and ${reader.usage.output.toLocaleString("en")} out.\n\n`);
    }
    show(shipment);
    if (!values.json) { writeFileSync(join(shipment.folder, "report.md"), report(shipment.credit!, shipment.outcome(), shipment.decisions)); print(`Saved as report.md in the folder. To decide on each finding: npm run lc -- review ${args[0]}`); }
    return;
  }
  if (command === "report") return show(shipment);
  if (command === "review") { shipment.outcome(); return review(shipment.folder); }
  if (command === "drafts") return print(`Saved: ${(await saveDrafts(shipment.folder)).join(", ")}`);
  throw new ShipmentError(`There is no command "${command}". Run with --help to see them.`);
}

main().catch((error: unknown) => {
  const expected = error instanceof ShipmentError || error instanceof ReadingProblem || error instanceof SyntaxError || error instanceof Anthropic.APIError || (error as Error).name === "ZodError";
  if (notSignedIn(error)) process.stderr.write(`${signInHelp(error)}\n`);
  else if (expected) process.stderr.write(`${(error as Error).message}\n`);
  else console.error(error);
  process.exitCode = 1;
});
