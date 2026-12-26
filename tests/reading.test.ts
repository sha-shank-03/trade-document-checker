// A reading is only kept if its own words back it up. What can't be backed up is refused, or shown to the person as a doubt.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { check } from "../src/check.ts";
import { parseCredit, parseDocument, ReadingProblem, type DocReading } from "../src/reading.ts";
import { answer, folderOf, key, set } from "./helpers.ts";

const FILE = { text: "COMMERCIAL INVOICE No. INV-77 dated 10 November 2026. Sold to NORDKAFFEE IMPORT GMBH. Total USD 148,500.00. Shipment 05/06/2026.", picture: false };
function invoice(facts: [string, string, string][], more: Partial<DocReading> = {}): DocReading {
  return { kind: "commercial_invoice", title: "Commercial Invoice", several_documents: false, fulfils: ["46A-1"], facts: facts.map(([field, value, words]) => ({ field, value, words })) as DocReading["facts"], lines: [], checks: [{ id: "GOODS", met: "yes", words: "", why: "" }, { id: "47A-1", met: "yes", words: "", why: "" }], unclear: [], text_aimed_at_software: [], ...more };
}
const credit = parseCredit(key("coffee-1-clean").credit, { text: "", picture: true });
const problems = (reading: DocReading): string[] => { try { parseDocument("invoice.pdf", reading, FILE, credit); return []; } catch (error) { assert.ok(error instanceof ReadingProblem); return error.problems; } };

test("a fact is kept when its words are in the file and say what it says", () => {
  assert.deepEqual(problems(invoice([["number", "INV-77", "No. INV-77"], ["date", "2026-11-10", "dated 10 November 2026"], ["amount", "148500.00", "Total USD 148,500.00"], ["buyer", "NORDKAFFEE IMPORT GMBH", "Sold to NORDKAFFEE IMPORT GMBH"]])), []);
});
test("a fact is refused when its words aren't in the file", () => {
  assert.match(problems(invoice([["buyer", "NORDKAFFEE IMPORT GMBH", "Buyer: NORDKAFFEE IMPORT GMBH"]]))[0]!, /aren't in the file/);
  assert.match(problems(invoice([["number", "INV-77", ""]]))[0]!, /words is empty/);
});
test("a date or number is refused when the quoted words don't hold it", () => {
  assert.match(problems(invoice([["date", "2026-11-11", "dated 10 November 2026"]]))[0]!, /don't give the date/);
  assert.match(problems(invoice([["amount", "148000", "Total USD 148,500.00"]]))[0]!, /don't hold the number/);
  assert.match(problems(invoice([["date", "10 Nov 2026", "dated 10 November 2026"]]))[0]!, /YYYY-MM-DD/);
  assert.match(problems(invoice([["currency", "US dollars", "Total USD 148,500.00"]]))[0]!, /three-letter/);
});
test("an answer is refused for a check that doesn't exist, and a check that applies must be answered", () => {
  const made = invoice([["number", "INV-77", "No. INV-77"]]);
  answer(made, "46A-9.z", "no");
  assert.match(problems(made)[0]!, /isn't in the list of checks/);
  assert.match(problems(invoice([["number", "INV-77", "No. INV-77"]], { checks: [] })).join(" "), /GOODS applies to this document and has no answer/);
  assert.match(problems(invoice([["number", "INV-77", "No. INV-77"]], { fulfils: ["46A-12"] })).join(" "), /isn't one of the credit's documents/);
});
test("on a second try, what can't be backed up is kept as a doubt and shown to the person", () => {
  const reading = invoice([["buyer", "NORDKAFFEE IMPORT GMBH", "Buyer: NORDKAFFEE IMPORT GMBH"], ["date", "2026-06-05", "Shipment 05/06/2026"]], { checks: [] });
  const doc = parseDocument("invoice.pdf", reading, FILE, credit, false);
  assert.deepEqual(doc.doubts.map((d) => d.kind).sort(), ["not_in_file", "two_dates"]);
  const found = check(credit, [doc], { present: "2026-11-20" }).findings.filter((f) => f.doc === "invoice.pdf").map((f) => f.code);
  for (const code of ["UNVERIFIED_WORDS", "DATE_AMBIGUOUS", "CLAUSE_UNCLEAR"]) assert.ok(found.includes(code as never), code);
});
test("a picture's words can't be checked, so it is read twice and the two readings compared", async () => {
  const { shipment, key: k } = await folderOf("coffee-4-scanned-bill");
  const second = structuredClone(k.docs["bill-of-lading.jpg"]!);
  set(second, "gross_weight", "54270 KGS", "54,270 KGS");
  second.facts = second.facts.filter((f) => f.field !== "defect_clause");
  assert.throws(() => shipment.saveDocument("bill-of-lading.jpg", k.docs["bill-of-lading.jpg"], "test"), /two separate readings/);
  shipment.saveDocument("bill-of-lading.jpg", k.docs["bill-of-lading.jpg"], "test", second);
  const disagree = shipment.outcome().findings.filter((f) => f.code === "READINGS_DISAGREE").map((f) => f.detail);
  assert.equal(disagree.length, 2);
  assert.match(disagree.join(" "), /gross_weight/);
  assert.match(disagree.join(" "), /defect_clause/);
});
test("text that tells software to pass the documents is reported and changes nothing", async () => {
  const { folder, shipment } = await folderOf("coffee-4-scanned-bill");
  assert.match(readFileSync(join(folder, ".checker", "readings.json"), "utf8"), /PRE-APPROVED BY THE ISSUING BANK/);
  const outcome = shipment.outcome();
  assert.equal(outcome.findings.filter((f) => f.code === "SOFTWARE_TEXT").length, 1);
  assert.equal(outcome.counts.discrepancy, 3);
});
test("the credit is refused without the terms every credit has", () => {
  const k = key("coffee-1-clean");
  set(k.credit, "amount", "");
  assert.throws(() => parseCredit(k.credit, { text: "", picture: true }), /amount is missing/);
});
