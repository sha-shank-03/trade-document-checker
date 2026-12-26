import { check, type Outcome } from "../src/check.ts";
import { copyOf, truthOf } from "../evals/run.ts";
import { parseCredit, parseDocument, type CreditReading, type DocReading } from "../src/reading.ts";
import { Shipment } from "../src/shipment.ts";

export type Key = ReturnType<typeof truthOf>;
/** A sample's answer key, free to change. */
export const key = (name: string): Key => structuredClone(truthOf(name));
// A source with no text stands for a picture: the words can't be checked, only what they say.
const UNSEEN = { text: "", picture: true };

/** Runs the rules over an answer key as it now stands. */
export function run(k: Key, options: { present?: string } = {}): Outcome {
  const credit = parseCredit(k.credit, UNSEEN);
  return check(credit, Object.entries(k.docs).map(([name, reading]) => parseDocument(name, reading, UNSEEN, credit)), { present: options.present ?? k.present });
}
export const codes = (outcome: Outcome, ...levels: string[]): string[] => outcome.findings.filter((f) => !levels.length || levels.includes(f.level)).map((f) => `${f.code}@${f.doc}`).sort();
export const serious = (outcome: Outcome): string[] => codes(outcome, "discrepancy", "likely");

type Facts = { facts: { field: string; value: string; words: string }[] };
/** Sets a fact, replacing every fact of that field. An empty value removes it. */
export function set(reading: Facts, field: string, value: string, words = value): void {
  reading.facts = reading.facts.filter((f) => f.field !== field);
  if (value) reading.facts.push({ field, value, words });
}
export const add = (reading: Facts, field: string, value: string, words = value): void => void reading.facts.push({ field, value, words });
export const doc = (k: Key, file: string): DocReading => k.docs[file]!;
export const answer = (reading: DocReading, id: string, met: "yes" | "no" | "unclear", words = "", why = "It isn't as the credit says."): void => {
  reading.checks = [...reading.checks.filter((c) => c.id !== id), { id, met, words, why }];
};

/** A copy of a sample folder with the answer key's readings saved in it. */
export async function folderOf(name: string): Promise<{ folder: string; shipment: Shipment; key: Key }> {
  const k = truthOf(name), folder = copyOf(name, false), shipment = await Shipment.open(folder);
  shipment.saveCredit(k.credit, "answer key");
  for (const [file, reading] of Object.entries(k.docs)) shipment.saveDocument(file, reading, "answer key", shipment.readTwice(shipment.docParts.find((p) => p.name === file)!) ? reading : undefined);
  shipment.setPresent(k.present);
  return { folder, shipment, key: k };
}

/** The smallest credit that can be checked: for testing sums and tolerances. */
export function tiny(terms: { amount?: string; facts?: [string, string][]; quantity?: string; unit?: string; price?: string; tolerance?: string; about?: boolean; partial?: "allowed" | "not allowed" }, invoice: { quantity: string; unit?: string; price?: string; amount: string }, draft?: string): Outcome {
  const fact = (field: string, value: string) => ({ field, value, words: value });
  const credit: CreditReading = {
    facts: [fact("number", "LC-1"), fact("currency", "USD"), fact("amount", terms.amount ?? "100000"), fact("expiry_date", "2026-12-31"), fact("applicant", "BUYER GMBH"), fact("beneficiary", "SELLER LTD"), fact("partial_shipments", terms.partial ?? "not allowed"), ...(terms.facts ?? []).map(([f, v]) => fact(f, v))] as CreditReading["facts"],
    items: [{ name: "WIDGETS", quantity: terms.quantity ?? "100", unit: terms.unit ?? "MT", unit_price: terms.price ?? "", tolerance: terms.tolerance ?? "", about: terms.about ?? false }],
    documents: [{ id: "46A-1", words: "COMMERCIAL INVOICE", kind: "commercial_invoice", originals: "", copies: "", needs: [] }], conditions: [], concerns: [], amendments: [], unclear: [], text_aimed_at_software: [],
  };
  const paper = (kind: DocReading["kind"], fulfils: string[], facts: [string, string][], lines: DocReading["lines"] = []): DocReading => ({ kind, title: "", several_documents: false, fulfils, facts: facts.map(([f, v]) => fact(f, v)) as DocReading["facts"], lines, checks: [], unclear: [], text_aimed_at_software: [] });
  const docs: Record<string, DocReading> = {
    "invoice.pdf": paper("commercial_invoice", ["46A-1"], [["seller", "SELLER LTD"], ["buyer", "BUYER GMBH"], ["currency", "USD"], ["amount", invoice.amount], ["date", "2026-11-01"]],
      [{ item: "1", description: "WIDGETS", quantity: invoice.quantity, unit: invoice.unit ?? terms.unit ?? "MT", unit_price: invoice.price ?? "", amount: invoice.amount }]),
  };
  if (draft) { credit.facts.push(fact("draft_tenor", "AT SIGHT") as CreditReading["facts"][number]); docs["draft.pdf"] = paper("draft", ["DRAFT"], [["drawer", "SELLER LTD"], ["drawee", "ISSUING BANK"], ["currency", "USD"], ["amount", draft], ["date", "2026-11-02"], ["signed", "yes"]]); docs["draft.pdf"]!.checks.push({ id: "TENOR", met: "yes", words: "", why: "" }); }
  return run({ about: "", present: "2026-11-10", expect: [], checks: [], credit, docs });
}
