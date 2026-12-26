// Checks one presentation: the documents against the credit, against the rules, and against each other.
// Nothing here calls Claude. Dates, sums, tolerances and comparisons are all worked out in code.
import { createHash } from "node:crypto";
import type { Credit, Doc, Kind } from "./reading.ts";
import { ISSUER, RULES, type Code, type Level, type Who } from "./rulebook.ts";
import { creditRules } from "./rules/credit.ts";
import { documentRules } from "./rules/documents.ts";
import { presentationRules } from "./rules/presentation.ts";
import { readingRules } from "./rules/reading.ts";
import { isDate } from "./text.ts";

export type Finding = {
  id: string; code: Code; level: Level;
  /** The file it is about, or empty for the credit or the presentation as a whole. */
  doc: string;
  /** A second file it involves, or empty. */
  other: string;
  title: string; detail: string;
  /** The credit's words and the document's words, side by side. */
  credit_words: string; doc_words: string;
  rule: string; fix: string; who: Who;
};
type More = Partial<Pick<Finding, "level" | "other" | "credit_words" | "doc_words" | "rule" | "fix" | "who" | "title">> & { /** Tells apart two findings of one kind on one document. */ key?: string; /** A file that has no reading. */ file?: string };

export type Dates = { shipment: string; latest_shipment: string; expiry: string; deadline: string; /** What sets the deadline. */ deadline_from: "expiry" | "shipment" | ""; present: string; days_left: number | null };
export type Outcome = {
  findings: Finding[]; checklist: string[]; dates: Dates;
  /** Each document the credit asks for, and the files that answer it. */
  wanted: { id: string; kind: Kind; words: string; files: string[] }[];
  counts: Record<Level, number>;
};

const ORDER: Level[] = ["discrepancy", "likely", "check", "note"];
const ONE_THING: Kind[] = ["draft", "commercial_invoice", "packing_list", "bill_of_lading", "insurance", "certificate_of_origin"];

/** One presentation while it is being checked. */
export class Case {
  readonly credit: Credit;
  readonly docs: Doc[];
  /** The day the documents reach the bank. */
  readonly present: string;
  readonly findings: Finding[] = [];
  readonly checklist: string[] = [];
  readonly dates: Dates;
  /** How many files in the folder couldn't be read, or haven't been yet. */
  readonly unread: number;
  private readonly answers = new Map<string, Doc[]>();

  constructor(credit: Credit, docs: Doc[], present: string, unread = 0) {
    this.unread = unread;
    this.credit = credit;
    this.docs = docs;
    this.present = present;
    this.dates = { shipment: "", latest_shipment: credit.text("latest_shipment_date"), expiry: credit.text("expiry_date"), deadline: "", deadline_from: "", present, days_left: null };
    const kinds = credit.wanted.map((w) => w.kind);
    for (const want of credit.wanted) {
      let found = docs.filter((d) => d.reading.fulfils.includes(want.id));
      // A reading that names no item still counts when the credit asks for only one document of its kind,
      // but only for kinds that are one thing. A fumigation certificate is no answer to a call for a weight certificate.
      if (!found.length && ONE_THING.includes(want.kind) && kinds.filter((k) => k === want.kind).length === 1) found = docs.filter((d) => d.kind === want.kind && !d.reading.fulfils.length);
      this.answers.set(want.id, found);
    }
  }
  of(...kinds: Kind[]): Doc[] { return this.docs.filter((d) => kinds.includes(d.kind)); }
  get invoice(): Doc | undefined { return this.of("commercial_invoice")[0]; }
  get draft(): Doc | undefined { return this.of("draft")[0]; }
  get transport(): Doc[] { return this.of("bill_of_lading", "other_transport"); }
  /** The files that answer one of the credit's documents. */
  answering(id: string): Doc[] { return this.answers.get(id) ?? []; }
  /** The credit's items this file answers. */
  itemsOf(doc: Doc): string[] { return [...this.answers].filter(([, docs]) => docs.includes(doc)).map(([id]) => id); }
  /** The date the goods shipped, as this transport document shows it. */
  shipped(doc: Doc): string {
    const onBoard = doc.text("on_board_date");
    if (onBoard) return onBoard;
    return doc.kind === "bill_of_lading" && !doc.is("shipment_wording", "shipped") ? "" : doc.text("date");
  }
  /** The earliest shipment date across the transport documents: the one the time to present runs from. */
  get shipDate(): string { return this.transport.map((d) => this.shipped(d)).filter(isDate).sort()[0] ?? ""; }

  add(code: Code, doc: Doc | null, detail: string, more: More = {}): void {
    const rule = RULES[code], name = doc?.name ?? more.file ?? "";
    const who = more.who ?? (rule.who === "issuer" ? (doc ? ISSUER[doc.kind] : "you") : rule.who);
    const id = createHash("sha1").update([code, name, more.other ?? "", more.key ?? ""].join("|")).digest("hex").slice(0, 10);
    if (this.findings.some((f) => f.id === id)) return;
    this.findings.push({
      id, code, level: more.level ?? rule.level, doc: name, other: more.other ?? "",
      title: (more.title ?? rule.title).replaceAll("{doc}", doc?.title ?? "document"), detail,
      credit_words: more.credit_words ?? "", doc_words: more.doc_words ?? "", rule: more.rule ?? rule.rule, fix: more.fix ?? rule.fix, who,
    });
  }
  has(doc: Doc, ...codes: Code[]): boolean { return this.findings.some((f) => f.doc === doc.name && codes.includes(f.code)); }
}

export type Unread = { name: string; problem: string };
export function check(credit: Credit, docs: Doc[], options: { present?: string; today?: string; unread?: Unread[] } = {}): Outcome {
  const today = options.today ?? new Date().toISOString().slice(0, 10);
  const c = new Case(credit, docs, options.present && isDate(options.present) ? options.present : today, options.unread?.length ?? 0);
  for (const file of options.unread ?? []) c.add("UNREADABLE", null, file.problem, { file: file.name });
  creditRules(c);
  presentationRules(c);
  documentRules(c);
  readingRules(c);
  const place = (f: Finding) => ORDER.indexOf(f.level) * 1000 + (f.doc ? docs.findIndex((d) => d.name === f.doc) + 1 : 0);
  const findings = c.findings.map((f, i) => ({ f, i })).sort((a, b) => place(a.f) - place(b.f) || a.i - b.i).map(({ f }) => f);
  const counts = { discrepancy: 0, likely: 0, check: 0, note: 0 };
  for (const f of findings) counts[f.level]++;
  return { findings, checklist: c.checklist, dates: c.dates, wanted: credit.wanted.map((w) => ({ id: w.id, kind: w.kind, words: w.words, files: c.answering(w.id).map((d) => d.name) })), counts };
}
