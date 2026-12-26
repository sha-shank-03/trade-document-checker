// The folder: which file is the credit, when a reading goes stale, what a person decided, and what gets written.
import assert from "node:assert/strict";
import { appendFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { copyOf, fromTruth, sampleNames } from "../evals/run.ts";
import { letters, ownFixes } from "../src/letters.ts";
import { report, standing } from "../src/report.ts";
import { saveDrafts } from "../src/server.ts";
import { Shipment } from "../src/shipment.ts";
import { folderOf } from "./helpers.ts";

test("every sample, read as its answer key reads it, gives exactly the planted problems", async () => {
  const names = sampleNames();
  assert.equal(names.length, 8);
  for (const name of names) {
    const score = await fromTruth(name);
    assert.deepEqual({ missed: score.missed, extra: score.extra, wrong: score.wrong }, { missed: [], extra: [], wrong: [] }, name);
  }
});

test("the credit is found by its SWIFT tags, and an amendment counts as part of it", async () => {
  const coffee = await Shipment.open(copyOf("coffee-1-clean", false));
  assert.deepEqual(coffee.creditParts.map((p) => p.name), ["letter-of-credit.txt"]);
  assert.equal(coffee.docParts.length, 8);
  const machinery = await Shipment.open(copyOf("machinery-1-clean", false));
  assert.deepEqual(machinery.creditParts.map((p) => p.name), ["MT700-letter-of-credit.txt", "MT707-amendment-1.txt"]);
  assert.deepEqual(machinery.waiting, { credit: true, docs: machinery.docParts });
});
test("the person can say which file is the credit", async () => {
  const shipment = await Shipment.open(copyOf("coffee-1-clean", false));
  assert.throws(() => shipment.setCreditFiles(["nothing.pdf"]), /No such file/);
  shipment.setCreditFiles(["packing-list.pdf"]);
  assert.deepEqual(shipment.creditParts.map((p) => p.name), ["packing-list.pdf"]);
});
test("a reading is used only while its file and the credit's reading stay as they were", async () => {
  const { folder, shipment, key } = await folderOf("coffee-1-clean");
  assert.deepEqual(shipment.waiting, { credit: false, docs: [] });
  appendFileSync(join(folder, "packing-list.pdf"), "\n% changed");
  let again = await Shipment.open(folder);
  assert.deepEqual(again.waiting.docs.map((p) => p.name), ["packing-list.pdf"]);
  assert.ok(again.outcome().findings.some((f) => f.code === "UNREADABLE" && f.doc === "packing-list.pdf"), "an unread file is a finding, not a silent gap");
  assert.equal(standing(again.outcome(), again.decisions).ready, false);
  assert.deepEqual(again.outcome().findings.filter((f) => f.code === "MISSING_DOCUMENT").map((f) => f.level), ["check"], "an unread file may be the document that seems missing");
  // A changed reading of the credit asks different questions, so every document has to be read again.
  key.credit.conditions[0]!.words += " ";
  key.credit.conditions.push({ id: "47A-4", words: "ALL DOCUMENTS MUST BE IN ENGLISH.", about: "documents", applies_to: [] });
  again.saveCredit(key.credit, "test");
  again = await Shipment.open(folder);
  assert.equal(again.waiting.docs.length, 8);
  writeFileSync(join(folder, "letter-of-credit.txt"), `${readFileSync(join(folder, "letter-of-credit.txt"), "utf8")}\n`);
  assert.equal((await Shipment.open(folder)).waiting.credit, true);
});
test("a file that can't be opened is reported, and files that aren't documents are left alone", async () => {
  const folder = copyOf("coffee-1-clean", false);
  writeFileSync(join(folder, "broken.pdf"), "not a pdf at all");
  writeFileSync(join(folder, "notes.xyz"), "ignored");
  writeFileSync(join(folder, "report.md"), "an old report");
  const shipment = await Shipment.open(folder);
  assert.ok(shipment.parts.find((p) => p.name === "broken.pdf")!.problem);
  assert.ok(!shipment.parts.some((p) => p.name === "notes.xyz" || p.name === "report.md"));
});

test("decisions are only added to, need a reason to dismiss, and can be undone", async () => {
  const { folder, shipment } = await folderOf("coffee-2-discrepancies");
  const outcome = shipment.outcome(), [first, second] = outcome.findings;
  assert.throws(() => shipment.decide("nonsense", "fix", ""), /no longer there/);
  assert.throws(() => shipment.decide(first!.id, "accept", "  "), /Say why/);
  shipment.decide(first!.id, "accept", "The buyer agreed in writing on 8 December.");
  shipment.decide(second!.id, "fix", "");
  shipment.decide(second!.id, "accept", "Changed my mind.");
  assert.equal(shipment.decisions.get(second!.id)!.decision, "accept");
  shipment.decide(second!.id, "undo", "");
  assert.equal(shipment.decisions.has(second!.id), false);
  assert.equal(readFileSync(join(folder, ".checker", "decisions.jsonl"), "utf8").trim().split("\n").length, 4, "every decision stays on record");
});
test("ready means every finding a bank could refuse for is gone or dismissed with a reason", async () => {
  const { shipment } = await folderOf("coffee-3-subtle");
  const outcome = shipment.outcome(), blocking = outcome.findings.filter((f) => f.level === "discrepancy" || f.level === "likely");
  assert.equal(blocking.length, 7);
  assert.equal(standing(outcome, shipment.decisions).ready, false);
  for (const f of blocking) shipment.decide(f.id, "fix", "");
  assert.equal(standing(outcome, shipment.decisions).ready, false, "meaning to fix something doesn't fix it");
  for (const f of blocking) shipment.decide(f.id, "accept", "Waived by the buyer.");
  assert.deepEqual({ ready: standing(outcome, shipment.decisions).ready, open: standing(outcome, shipment.decisions).open }, { ready: true, open: 0 });
  assert.equal(standing((await folderOf("coffee-1-clean")).shipment.outcome(), new Map()).ready, true);
});
test("a correction request is drafted only for what the person chose to fix, one for each party", async () => {
  const { folder, shipment } = await folderOf("coffee-2-discrepancies");
  const outcome = shipment.outcome(), credit = shipment.credit!, by = (code: string) => outcome.findings.find((f) => f.code === code)!;
  assert.deepEqual(letters(credit, shipment.docs, outcome, shipment.decisions), []);
  for (const code of ["UNDERINSURED", "INSURANCE_LATE", "CONFLICT", "WRONG_LC_NUMBER", "GOODS_DESCRIPTION"]) shipment.decide(by(code).id, "fix", "");
  shipment.decide(by("LATE_SHIPMENT").id, "accept", "The buyer will waive it.");
  const drafted = letters(credit, shipment.docs, outcome, shipment.decisions);
  assert.deepEqual(drafted.map((l) => l.file).sort(), ["to-carrier.txt", "to-chamber-of-commerce.txt", "to-insurer.txt"]);
  const insurer = drafted.find((l) => l.to === "insurer")!;
  assert.match(insurer.subject, /LGI\/MC\/2026\/118204/);
  assert.match(insurer.body, /USD 163,350\.00/);
  assert.match(insurer.body, /HHB-IM-2026-004187/);
  assert.doesNotMatch(insurer.body, /GRADE 2|54,270/, "each party sees only its own points");
  assert.deepEqual(ownFixes(outcome, shipment.decisions).map((f) => f.code), ["GOODS_DESCRIPTION"]);
  const saved = await saveDrafts(folder);
  assert.deepEqual(saved.sort(), ["drafts/to-carrier.txt", "drafts/to-chamber-of-commerce.txt", "drafts/to-insurer.txt", "report.md"]);
  assert.deepEqual(readdirSync(join(folder, "drafts")).sort(), ["to-carrier.txt", "to-chamber-of-commerce.txt", "to-insurer.txt"]);
  assert.match(readFileSync(join(folder, "report.md"), "utf8"), /Decided: not a problem\. Reason given: "The buyer will waive it\."/);
});
test("the report says what was found, the rule, who acts, and what it can't see", async () => {
  const { shipment } = await folderOf("garments-2-discrepancies");
  const text = report(shipment.credit!, shipment.outcome(), shipment.decisions);
  for (const part of ["ALB/ILC/26/07731", "6 discrepancies", "18,600", "UCP 600 art. 30", "Present by 15 November 2026", "can't see the paper originals"]) assert.ok(text.includes(part), part);
  assert.ok(!existsSync(join(shipment.folder, "report.md")), "looking at a report writes nothing");
});
