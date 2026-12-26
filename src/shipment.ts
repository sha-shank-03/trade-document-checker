// One shipment is one folder: the letter of credit, any amendments, and the documents to present.
// What was read from them and what the person decided is kept beside them, in .checker.
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { check, type Outcome } from "./check.ts";
import { ClaudeFailed, DEFAULTS, sourceOf, type Reader, type Settings } from "./claude.ts";
import { hashOf, hasText, isPicture, openFile, READABLE, type Part } from "./files.ts";
import { differences, parseCredit, parseDocument, type Credit, type CreditReading, type Doc, type DocReading } from "./reading.ts";
import { isDate } from "./text.ts";

/** A problem to tell the person about, not a crash. */
export class ShipmentError extends Error { override name = "ShipmentError"; }

type Saved = {
  /** Which files are the credit, if the person said. Otherwise the program works it out. */
  credit_files?: string[];
  /** The day the documents will reach the bank. */
  present?: string;
  /** hash is of the credit's files; id is of what was read from them, which the documents' readings are tied to. */
  credit?: { hash: string; id: string; reading: CreditReading; by: string };
  docs: Record<string, { hash: string; credit: string; reading: DocReading; second?: DocReading; by: string }>;
};
export type Decision = { finding: string; decision: "fix" | "accept" | "undo"; reason: string; at: string };

// A SWIFT credit shows its field tags. Failing that, the file's name has to say so.
const CREDIT_TAGS = /:(?:20|31C|40A|45A|46A|47A):|\bMT\s?70[07]\b|ISSUE OF A DOCUMENTARY CREDIT|AMENDMENT TO A DOCUMENTARY CREDIT/gi;
const CREDIT_NAME = /(^|[^a-z])(l[\s_-]?c|letter[\s_-]of[\s_-]credit|credit|mt[\s_-]?70[07]|amendment)([^a-z]|$)/i;
const SKIP = /^(report\.md|readme.*|shipment\.json)$/i;

export class Shipment {
  readonly folder: string;
  readonly parts: Part[];
  private saved: Saved;
  private parsedCredit: Credit | null | undefined;

  private constructor(folder: string, parts: Part[], saved: Saved) { this.folder = folder; this.parts = parts; this.saved = saved; }

  static async open(folder: string): Promise<Shipment> {
    if (!existsSync(folder) || !statSync(folder).isDirectory()) throw new ShipmentError(`There is no folder at ${folder}.`);
    const names = readdirSync(folder).filter((name) => !name.startsWith(".") && !SKIP.test(name) && statSync(join(folder, name)).isFile() && READABLE.includes(extname(name).toLowerCase())).sort();
    const parts = await Promise.all(names.map((name) => openFile(name, readFileSync(join(folder, name)))));
    const path = join(folder, ".checker", "readings.json");
    const saved: Saved = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { docs: {} };
    return new Shipment(folder, parts, { ...saved, docs: saved.docs ?? {} });
  }
  private write(): void {
    mkdirSync(join(this.folder, ".checker"), { recursive: true });
    writeFileSync(join(this.folder, ".checker", "readings.json"), `${JSON.stringify(this.saved, null, 1)}\n`);
  }

  /** The files that make up the credit: the credit itself and its amendments. */
  get creditParts(): Part[] {
    const said = this.saved.credit_files;
    if (said?.length) return this.parts.filter((p) => said.includes(p.name));
    const tagged = this.parts.filter((p) => hasText(p.text) && new Set(p.text.match(CREDIT_TAGS)?.map((t) => t.toUpperCase())).size >= 2);
    return tagged.length ? tagged : this.parts.filter((p) => CREDIT_NAME.test(p.name));
  }
  get docParts(): Part[] { const credit = this.creditParts; return this.parts.filter((p) => !credit.includes(p)); }
  setCreditFiles(names: string[]): void {
    const missing = names.filter((name) => !this.parts.some((p) => p.name === name));
    if (missing.length) throw new ShipmentError(`No such file in the folder: ${missing.join(", ")}`);
    this.saved.credit_files = names;
    this.write();
  }
  get present(): string { return this.saved.present ?? ""; }
  setPresent(date: string): void {
    if (date && !isDate(date)) throw new ShipmentError(`"${date}" isn't a date. Write it as YYYY-MM-DD.`);
    this.saved.present = date || undefined;
    this.write();
  }

  private get creditHash(): string { return hashOf(Buffer.from(this.creditParts.map((p) => `${p.name}:${hashOf(p.bytes)}`).join("|"))); }
  /** The credit as read, or null if it hasn't been read since its files last changed. */
  get credit(): Credit | null {
    if (this.parsedCredit !== undefined) return this.parsedCredit;
    const saved = this.saved.credit;
    return (this.parsedCredit = saved && saved.hash === this.creditHash ? parseCredit(saved.reading, sourceOf(this.creditParts), false) : null);
  }
  /** Whether a document's saved reading still belongs to the file and the credit as they are now. */
  private current(part: Part): boolean {
    const saved = this.saved.docs[part.name];
    return Boolean(saved && this.credit && saved.hash === hashOf(part.bytes) && saved.credit === this.saved.credit!.id);
  }
  /** What still has to be read. */
  get waiting(): { credit: boolean; docs: Part[] } {
    return { credit: !this.credit, docs: this.docParts.filter((p) => !p.problem && !this.current(p)) };
  }
  readTwice(part: Part): boolean { return isPicture(part); }

  /** Saves a reading of the credit. Readings refused here were never stored. */
  saveCredit(reading: unknown, by: string): Credit {
    const parts = this.creditParts;
    if (!parts.length) throw new ShipmentError("No letter of credit was found in the folder. Name its file with --credit.");
    const credit = parseCredit(reading, sourceOf(parts), true);
    this.saved.credit = { hash: this.creditHash, id: hashOf(Buffer.from(JSON.stringify(credit.reading))), reading: credit.reading, by };
    this.parsedCredit = undefined;
    this.write();
    return this.credit!;
  }
  saveDocument(name: string, reading: unknown, by: string, second?: unknown, strict = true): Doc {
    const part = this.docParts.find((p) => p.name === name), credit = this.credit;
    if (!part) throw new ShipmentError(`"${name}" isn't one of the documents in the folder.`);
    if (!credit) throw new ShipmentError("Read the letter of credit first.");
    const source = sourceOf([part]), doc = parseDocument(name, reading, source, credit, strict);
    const other = second === undefined ? undefined : parseDocument(name, second, source, credit, strict).reading;
    if (this.readTwice(part) && !other && strict) throw new ShipmentError(`"${name}" is a picture, so it needs two separate readings.`);
    this.saved.docs[name] = { hash: hashOf(part.bytes), credit: this.saved.credit!.id, reading: doc.reading, ...(other ? { second: other } : {}), by };
    this.write();
    return doc;
  }

  /** Every document that has a current reading. */
  get docs(): Doc[] {
    const credit = this.credit;
    if (!credit) return [];
    return this.docParts.filter((p) => this.current(p)).map((part) => {
      const saved = this.saved.docs[part.name]!, doc = parseDocument(part.name, saved.reading, sourceOf([part]), credit, false);
      for (const d of saved.second ? differences(saved.reading, saved.second) : []) doc.doubts.push({ field: d.field, value: d.first, words: "", kind: "two_readings", note: `one reading says ${d.first}, the other ${d.second}.` });
      return doc;
    });
  }

  /** The findings as things stand. Files that couldn't be opened or haven't been read are among them. */
  outcome(options: { present?: string; today?: string } = {}): Outcome {
    const credit = this.credit;
    if (!credit) throw new ShipmentError("The letter of credit hasn't been read yet.");
    const unread = [...this.parts.filter((p) => p.problem).map((p) => ({ name: p.name, problem: p.problem })), ...this.waiting.docs.map((p) => ({ name: p.name, problem: "It hasn't been read yet, so it wasn't checked." }))];
    return check(credit, this.docs, { present: options.present || this.present, today: options.today, unread });
  }

  // Decisions are only ever added to. The latest one for a finding is the one that counts.
  get decisions(): Map<string, Decision> {
    const path = join(this.folder, ".checker", "decisions.jsonl"), latest = new Map<string, Decision>();
    if (!existsSync(path)) return latest;
    for (const line of readFileSync(path, "utf8").split("\n").filter(Boolean)) { const d = JSON.parse(line) as Decision; if (d.decision === "undo") latest.delete(d.finding); else latest.set(d.finding, d); }
    return latest;
  }
  decide(finding: string, decision: Decision["decision"], reason: string, now = new Date()): Decision {
    if (!this.outcome().findings.some((f) => f.id === finding)) throw new ShipmentError("That finding is no longer there. Reload and look again.");
    if (decision === "accept" && !reason.trim()) throw new ShipmentError("Say why it isn't a problem, so there is a record.");
    const entry: Decision = { finding, decision, reason: reason.trim().slice(0, 500), at: now.toISOString() };
    mkdirSync(join(this.folder, ".checker"), { recursive: true });
    appendFileSync(join(this.folder, ".checker", "decisions.jsonl"), `${JSON.stringify(entry)}\n`);
    return entry;
  }
}

export type Progress = { name: string; error?: string };
/** Reads whatever is waiting: the credit first, then the documents a few at a time. Pictures are read twice. */
export async function readAll(shipment: Shipment, reader: Reader, settings: Settings = DEFAULTS, onResult: (result: Progress) => void = () => {}): Promise<Progress[]> {
  const results: Progress[] = [], done = (result: Progress) => { results.push(result); onResult(result); };
  if (shipment.waiting.credit) {
    const parts = shipment.creditParts;
    if (!parts.length) throw new ShipmentError("No letter of credit was found in the folder. Put it there as a PDF or text file, or name it with --credit.");
    const bad = parts.find((p) => p.problem);
    if (bad) throw new ShipmentError(`The letter of credit "${bad.name}" couldn't be opened. ${bad.problem}`);
    const { value, model } = await reader.credit(parts);
    shipment.saveCredit(value, model);
    done({ name: parts.map((p) => p.name).join(" + ") });
  }
  const credit = shipment.credit!, list = shipment.waiting.docs;
  for (let i = 0; i < list.length; i += settings.at_once) {
    const group = list.slice(i, i + settings.at_once);
    const outcomes = await Promise.allSettled(group.map((part) => Promise.all([reader.document(part, credit), settings.read_pictures_twice && shipment.readTwice(part) ? reader.document(part, credit) : null])));
    const rejected = outcomes.filter((o): o is PromiseRejectedResult => o.status === "rejected" && o.reason instanceof ClaudeFailed && o.reason.rejected);
    // If the API turns down every file in the first group, the cause is the account or the settings, not the files.
    if (i === 0 && rejected.length === group.length) throw rejected[0]!.reason;
    let fatal: unknown;
    outcomes.forEach((o, n) => {
      const part = group[n]!;
      if (o.status === "fulfilled") { shipment.saveDocument(part.name, o.value[0].value, o.value[0].model, o.value[1]?.value, false); done({ name: part.name }); }
      else if (o.reason instanceof ClaudeFailed) done({ name: part.name, error: o.reason.message });
      else fatal ??= o.reason;
    });
    if (fatal) throw fatal;
  }
  return results;
}
