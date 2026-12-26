// The arithmetic a bank does: tolerances on quantity and amount, and the deadlines.
import assert from "node:assert/strict";
import { test } from "node:test";
import { add, answer, codes, doc, key, run, serious, set, tiny } from "./helpers.ts";

const has = (list: string[], code: string) => list.some((c) => c.startsWith(`${code}@`));

test("goods sold by weight may vary by 5% either way without the credit saying so", () => {
  assert.deepEqual(serious(tiny({ quantity: "100", unit: "MT" }, { quantity: "104.9", amount: "100000" })), []);
  assert.deepEqual(serious(tiny({ quantity: "100", unit: "MT" }, { quantity: "95", amount: "100000" })), []);
  assert.ok(has(serious(tiny({ quantity: "100", unit: "MT" }, { quantity: "105.1", amount: "100000" })), "OVER_SHIPMENT"));
  assert.ok(has(serious(tiny({ quantity: "100", unit: "MT" }, { quantity: "94.9", amount: "100000" })), "SHORT_SHIPMENT"));
});
test("goods counted in pieces must match exactly", () => {
  assert.deepEqual(serious(tiny({ quantity: "1000", unit: "PCS" }, { quantity: "1000", amount: "100000" })), []);
  assert.ok(has(serious(tiny({ quantity: "1000", unit: "PCS" }, { quantity: "1001", amount: "100000" })), "OVER_SHIPMENT"));
  assert.ok(has(serious(tiny({ quantity: "1000", unit: "PCS" }, { quantity: "999", amount: "100000" })), "SHORT_SHIPMENT"));
});
test('"about" allows 10% either way, on the quantity it is written against', () => {
  assert.deepEqual(serious(tiny({ quantity: "1000", unit: "PCS", about: true }, { quantity: "1100", amount: "100000" })), []);
  assert.deepEqual(serious(tiny({ quantity: "1000", unit: "PCS", about: true }, { quantity: "900", amount: "100000" })), []);
  assert.ok(has(serious(tiny({ quantity: "1000", unit: "PCS", about: true }, { quantity: "1101", amount: "100000" })), "OVER_SHIPMENT"));
});
test("a tolerance on the amount does not stretch a counted quantity", () => {
  // The trap: 39A says 10/10, the invoice stays inside the amount, but 1,050 pieces of a 1,000-piece credit is still too many.
  const outcome = tiny({ quantity: "1000", unit: "PCS", facts: [["tolerance_plus", "10"], ["tolerance_minus", "10"]] }, { quantity: "1050", amount: "105000" });
  assert.deepEqual(serious(outcome), ["OVER_SHIPMENT@invoice.pdf"]);
});
test("the credit's own tolerance on a quantity wins over the default", () => {
  assert.deepEqual(serious(tiny({ quantity: "100", unit: "MT", tolerance: "2" }, { quantity: "102", amount: "100000" })), []);
  assert.ok(has(serious(tiny({ quantity: "100", unit: "MT", tolerance: "2" }, { quantity: "103", amount: "100000" })), "OVER_SHIPMENT"));
});
test("quantities are compared across units", () => {
  assert.deepEqual(serious(tiny({ quantity: "100", unit: "MT" }, { quantity: "100000", unit: "KGS", amount: "100000" })), []);
  assert.ok(has(codes(tiny({ quantity: "100", unit: "MT" }, { quantity: "2000", unit: "BAGS", amount: "100000" })), "UNITS_DIFFER"));
});
test("a part shipment is a note when the credit allows it, and a discrepancy when it doesn't", () => {
  const allowed = tiny({ quantity: "1000", unit: "PCS", partial: "allowed" }, { quantity: "400", amount: "40000" });
  assert.deepEqual(serious(allowed), []);
  assert.ok(has(codes(allowed, "note"), "PARTIAL_SHIPMENT"));
  assert.deepEqual(serious(tiny({ quantity: "1000", unit: "PCS" }, { quantity: "400", amount: "40000" })), ["SHORT_DRAWING@invoice.pdf", "SHORT_SHIPMENT@invoice.pdf"]);
});
test("the amount may not be exceeded, unless the credit gives a tolerance or says about", () => {
  assert.ok(has(serious(tiny({}, { quantity: "100", amount: "100000.01" })), "OVERDRAWN"));
  assert.deepEqual(serious(tiny({ facts: [["tolerance_plus", "5"]] }, { quantity: "100", amount: "105000" })), []);
  assert.ok(has(serious(tiny({ facts: [["tolerance_plus", "5"]] }, { quantity: "100", amount: "105000.5" })), "OVERDRAWN"));
  assert.deepEqual(serious(tiny({ facts: [["amount_about", "yes"]] }, { quantity: "100", amount: "110000" })), []);
});
test("with partial shipments not allowed, a claim may fall 5% short and no more", () => {
  assert.deepEqual(serious(tiny({}, { quantity: "100", amount: "95000" })), []);
  assert.ok(has(serious(tiny({}, { quantity: "100", amount: "94999" })), "SHORT_DRAWING"));
  assert.deepEqual(serious(tiny({ partial: "allowed" }, { quantity: "100", amount: "60000" })), []);
});
test("a draft for more than the credit is overdrawn, and one that differs from the invoice is flagged", () => {
  assert.deepEqual(serious(tiny({}, { quantity: "100", amount: "100000" }, "100000")), []);
  assert.deepEqual(serious(tiny({}, { quantity: "100", amount: "100000" }, "101000")), ["DRAFT_AMOUNT@draft.pdf", "OVERDRAWN@draft.pdf"]);
  // The invoice may exceed the credit when the draft doesn't, but only a bank can accept that.
  assert.deepEqual(serious(tiny({}, { quantity: "100", amount: "102000" }, "100000")), ["DRAFT_AMOUNT@draft.pdf", "INVOICE_OVER_CREDIT@invoice.pdf"]);
});
test("a wrong unit price and sums that don't add up are found", () => {
  assert.ok(has(serious(tiny({ price: "1000" }, { quantity: "100", price: "1000.5", amount: "100050" })), "UNIT_PRICE"));
  assert.ok(has(codes(tiny({ price: "1000" }, { quantity: "100", price: "1000", amount: "99000" })), "SUMS"));
});

test("the last day to present is the earlier of expiry and the days allowed after shipment", () => {
  const k = key("coffee-1-clean");
  assert.equal(run(k).dates.deadline, "2026-12-03"); // 12 November plus 21 days
  assert.equal(run(k).dates.deadline_from, "shipment");
  set(k.credit, "expiry_date", "2026-11-25", "261125 VIETNAM");
  assert.equal(run(k).dates.deadline, "2026-11-25");
  assert.equal(run(k).dates.deadline_from, "expiry");
});
test("21 days are allowed when the credit is silent", () => {
  const k = key("coffee-1-clean");
  set(k.credit, "presentation_days", "");
  assert.equal(run(k).dates.deadline, "2026-12-03");
  set(k.credit, "presentation_days", "10", "10");
  assert.equal(run(k).dates.deadline, "2026-11-22");
});
test("presenting a day late, or after expiry, is a discrepancy", () => {
  const k = key("coffee-1-clean");
  assert.deepEqual(serious(run(k, { present: "2026-12-03" })), []);
  assert.deepEqual(serious(run(k, { present: "2026-12-04" })), ["LATE_PRESENTATION@"]);
  assert.deepEqual(serious(run(k, { present: "2026-12-11" })), ["CREDIT_EXPIRED@"]);
  assert.ok(has(codes(run(k, { present: "2026-11-30" }), "note"), "DEADLINE_CLOSE"));
});
test("shipment is dated by the on board notation, not the date of issue", () => {
  const k = key("coffee-1-clean"), bill = doc(k, "bill-of-lading.pdf");
  set(bill, "date", "2026-11-14", "14 NOV 2026");
  assert.equal(run(k).dates.shipment, "2026-11-12");
  set(bill, "on_board_date", "2026-11-16", "16 NOV 2026");
  assert.deepEqual(serious(run(k)), ["LATE_SHIPMENT@bill-of-lading.pdf"]);
});

test("a bill of lading has to show the goods on board a named vessel", () => {
  const k = key("coffee-1-clean"), bill = doc(k, "bill-of-lading.pdf");
  set(bill, "on_board_date", "");
  assert.deepEqual(serious(run(k)), [], "shipped on board wording with a date of issue is enough");
  set(bill, "shipment_wording", "received");
  assert.deepEqual(serious(run(k)), ["NOT_ON_BOARD@bill-of-lading.pdf"]);
});
test("goods received inland need an on board notation that names the vessel and the port", () => {
  const k = key("garments-1-clean"), bill = doc(k, "bill-of-lading.pdf");
  assert.deepEqual(serious(run(k)), []);
  set(bill, "on_board_port", "");
  assert.deepEqual(serious(run(k)), ["ON_BOARD_DETAILS@bill-of-lading.pdf"]);
});
test("clauses and wording that make a bill of lading unacceptable", () => {
  for (const [field, value, code] of [["defect_clause", "PACKAGING DAMAGED", "CLAUSED"], ["on_deck", "LOADED ON DECK", "ON_DECK"], ["charter_party", "SUBJECT TO CHARTER PARTY DATED 1 NOV 2026", "CHARTER_PARTY"], ["marked", "NON-NEGOTIABLE COPY", "COPY_ONLY"], ["signed_as", "none of these", "SIGNED_AS"], ["carrier", "", "NO_CARRIER"]] as const) {
    const k = key("coffee-1-clean");
    set(doc(k, "bill-of-lading.pdf"), field, value);
    assert.ok(has(codes(run(k)), code), code);
  }
});
test("transhipment wording counts only when the credit forbids it, and less when the goods are in containers", () => {
  const k = key("coffee-1-clean");
  set(k.credit, "transhipment", "not allowed", "NOT ALLOWED");
  assert.ok(has(codes(run(k), "note", "check"), "TRANSHIPMENT_CONTAINER"));
  assert.deepEqual(serious(run(k)), []);
  set(doc(k, "bill-of-lading.pdf"), "container", "");
  assert.deepEqual(serious(run(k)), ["TRANSHIPMENT@bill-of-lading.pdf"]);
});
test("a bill made out to order must be endorsed by the shipper, which goes on the checklist", () => {
  assert.ok(run(key("machinery-1-clean")).checklist.some((line) => /shipper must endorse/.test(line)));
  assert.ok(!run(key("coffee-1-clean")).checklist.some((line) => /shipper must endorse/.test(line)));
});

test("insurance: the least amount, the risks, the date and the kind of document", () => {
  const k = key("coffee-1-clean"), policy = doc(k, "insurance-certificate.pdf");
  set(policy, "sum_insured", "163349.99", "USD 163,349.99");
  assert.deepEqual(serious(run(k)), ["UNDERINSURED@insurance-certificate.pdf"]);
  set(policy, "sum_insured", "163350", "USD 163,350.00");
  set(policy, "insurance_type", "cover note");
  assert.deepEqual(serious(run(k)), ["COVER_NOTE@insurance-certificate.pdf"]);
});
test("110% is the least when the credit names no figure", () => {
  const k = key("coffee-1-clean");
  set(k.credit, "insurance_percent", "");
  set(doc(k, "insurance-certificate.pdf"), "sum_insured", "150000", "USD 150,000.00");
  assert.deepEqual(serious(run(k)), ["UNDERINSURED@insurance-certificate.pdf"]);
});
test("all risks is met by Institute Cargo Clauses (A), but (A) by name is not met by lesser clauses", () => {
  assert.deepEqual(serious(run(key("machinery-1-clean"))), [], "the credit says all risks and the policy shows clauses (A)");
  const k = key("coffee-1-clean"), policy = doc(k, "insurance-certificate.pdf");
  policy.facts = policy.facts.filter((f) => f.field !== "risk");
  add(policy, "risk", "icc_b", "Institute Cargo Clauses (B)");
  add(policy, "risk", "war", "Institute War Clauses (Cargo)");
  assert.deepEqual(serious(run(k)), ["RISK_NOT_COVERED@insurance-certificate.pdf"]);
  set(policy, "risk", "all_risks", "ALL RISKS");
  const wider = run(k).findings.filter((f) => f.code === "RISK_NOT_COVERED");
  assert.deepEqual(wider.map((f) => f.level).sort(), ["discrepancy", "likely"], "all risks is wider than (A) but a bank can hold to the wording; war is now missing");
});
test("insurance dated after shipment is fine if it says cover started in time", () => {
  const k = key("coffee-1-clean"), policy = doc(k, "insurance-certificate.pdf");
  set(policy, "date", "2026-11-13", "13 November 2026");
  assert.deepEqual(serious(run(k)), ["INSURANCE_LATE@insurance-certificate.pdf"]);
  set(policy, "cover_starts", "2026-11-11", "cover effective from 11 November 2026");
  assert.deepEqual(serious(run(k)), []);
});

test("the invoice: parties, currency, trade term and title", () => {
  const cases: [string, string, string][] = [["buyer", "NORDKAFFEE HANDELS GMBH", "WRONG_BUYER"], ["seller", "MEKONG COFFEE TRADING JSC", "WRONG_SELLER"], ["currency", "EUR", "WRONG_CURRENCY"], ["trade_term", "CFR HAMBURG INCOTERMS 2020", "TRADE_TERM"], ["trade_term", "CIF HAMBURG INCOTERMS 2010", "TRADE_TERM"], ["trade_term", "", "TRADE_TERM"], ["buyer_country", "NL", "ADDRESS_COUNTRY"]];
  for (const [field, value, code] of cases) {
    const k = key("coffee-1-clean");
    set(doc(k, "commercial-invoice.pdf"), field, value);
    assert.deepEqual(serious(run(k)), [`${code}@commercial-invoice.pdf`], `${field} ${value}`);
  }
  const k = key("coffee-1-clean");
  doc(k, "commercial-invoice.pdf").title = "Proforma Invoice";
  assert.deepEqual(serious(run(k)), ["PROFORMA@commercial-invoice.pdf"]);
});
test("documents that must be signed, and those that needn't be", () => {
  for (const file of ["draft.pdf", "bill-of-lading.pdf", "insurance-certificate.pdf", "certificate-of-origin.pdf", "weight-quality-certificate.pdf", "beneficiary-certificate.pdf", "commercial-invoice.pdf"]) {
    const k = key("coffee-1-clean");
    set(doc(k, file), "signed", "no");
    assert.deepEqual(serious(run(k)), [`UNSIGNED@${file}`], file);
  }
  const k = key("coffee-1-clean");
  set(doc(k, "packing-list.pdf"), "signed", "no"); // The credit doesn't ask for a signed packing list.
  assert.deepEqual(serious(run(k)), []);
  set(doc(k, "bill-of-lading.pdf"), "signed", "");
  assert.ok(has(codes(run(k), "check"), "SIGNATURE_UNSEEN"));
});
test("documents must not contradict each other", () => {
  const k = key("coffee-1-clean");
  set(doc(k, "certificate-of-origin.pdf"), "gross_weight", "54.72 MT", "54.72 MT");
  assert.deepEqual(serious(run(k)), [], "the same weight in tonnes is no conflict");
  set(doc(k, "certificate-of-origin.pdf"), "gross_weight", "54270 KGS", "54,270 KGS");
  assert.deepEqual(serious(run(k)), ["CONFLICT@certificate-of-origin.pdf"]);
  const two = key("coffee-1-clean");
  set(doc(two, "insurance-certificate.pdf"), "vessel", "BALTIC MERCHANT");
  set(doc(two, "packing-list.pdf"), "invoice_number", "SHC/EXP/26-1178");
  set(doc(two, "certificate-of-origin.pdf"), "origin", "TH", "THAILAND");
  assert.deepEqual(serious(run(two)), ["CONFLICT@certificate-of-origin.pdf", "CONFLICT@insurance-certificate.pdf", "WRONG_REFERENCE@packing-list.pdf"]);
});
test("origin is checked against the credit when the credit names one", () => {
  const k = key("machinery-1-clean");
  set(doc(k, "certificate-of-origin.pdf"), "origin", "IT", "ITALY");
  assert.ok(serious(run(k)).includes("WRONG_ORIGIN@certificate-of-origin.pdf"));
});
test("a document the credit doesn't ask for is a note, and a missing one a discrepancy", () => {
  const k = key("coffee-1-clean");
  k.docs["fumigation.pdf"] = { ...structuredClone(doc(k, "weight-quality-certificate.pdf")), fulfils: [], title: "Fumigation Certificate", checks: [{ id: "47A-1", met: "yes", words: "", why: "" }] };
  delete k.docs["weight-quality-certificate.pdf"];
  const outcome = run(k);
  assert.deepEqual(serious(outcome), ["MISSING_DOCUMENT@"]);
  assert.ok(codes(outcome, "note").includes("NOT_CALLED_FOR@fumigation.pdf"));
});
test("what the reader says about a clause becomes a finding in the credit's own words", () => {
  const k = key("coffee-1-clean");
  answer(doc(k, "bill-of-lading.pdf"), "46A-3.e", "no", "", "It names no notify party.");
  answer(doc(k, "bill-of-lading.pdf"), "DISCHARGE", "no", "Rotterdam", "It shows discharge at Rotterdam.");
  answer(doc(k, "packing-list.pdf"), "47A-3", "no", "40 FT CONTAINER", "It shows a 40 ft container.");
  answer(doc(k, "beneficiary-certificate.pdf"), "46A-7.a", "unclear", "", "It doesn't say when the documents were sent.");
  const outcome = run(k);
  assert.deepEqual(serious(outcome), ["CLAUSE_NOT_MET@bill-of-lading.pdf", "CONFLICTS_WITH_CONDITION@packing-list.pdf", "WRONG_PORT@bill-of-lading.pdf"]);
  assert.ok(codes(outcome, "check").includes("CLAUSE_UNCLEAR@beneficiary-certificate.pdf"));
  assert.equal(outcome.findings.find((f) => f.code === "CLAUSE_NOT_MET")!.credit_words, "NOTIFY APPLICANT");
});
