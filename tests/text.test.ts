import assert from "node:assert/strict";
import { test } from "node:test";
import { tradeTerm } from "../src/rules/credit.ts";
import { addDays, datesIn, isMeasured, measure, nearMisses, numbersIn, sameName, samePlace, wordsToNumber } from "../src/text.ts";

test("a company name written a bank-acceptable way is the same name", () => {
  assert.equal(sameName("SAIGON HIGHLAND COFFEE EXPORT COMPANY LIMITED", "SAIGON HIGHLAND COFFEE EXPORT CO., LTD."), "same");
  assert.equal(sameName("HARROWGATE & FINCH CLOTHING LIMITED", "Harrowgate and Finch Clothing Ltd"), "same");
  assert.equal(sameName("EMBOTELLADORA DEL GOLFO S.A. DE C.V.", "EMBOTELLADORA DEL GOLFO SA DE CV"), "same");
  assert.equal(sameName("NORDKAFFEE IMPORT GMBH", "NORDKAFFEE IMPORT GMBH, SPEICHERSTRASSE 14, 20457 HAMBURG"), "same");
});
test("one wrong letter is a spelling slip, not another company", () => {
  assert.equal(sameName("NORDKAFFEE IMPORT GMBH", "NORDKAFEE IMPORT GMBH"), "spelling");
  assert.equal(sameName("RUPSHA RIVERSIDE KNITWEARS LTD.", "RUPSHA RIVERSDIE KNITWEARS LTD"), "spelling");
});
test("another company is another company, even when it shares words", () => {
  assert.equal(sameName("AEGEAN TRADE BANK A.S.", "BANCO MERCANTIL DEL GOLFO S.A."), "different");
  assert.equal(sameName("EMBOTELLADORA DEL GOLFO S.A. DE C.V.", "BANCO MERCANTIL DEL GOLFO S.A."), "different");
  assert.equal(sameName("NORDKAFFEE IMPORT GMBH", "NORDKAFFEE"), "different");
  assert.equal(sameName("HANSEATIC HANDELSBANK AG", "HANSEATIC SHIPPING AG"), "different");
});
test("a misspelt name is found anywhere in a document's text", () => {
  assert.deepEqual(nearMisses("NORDKAFFEE IMPORT GMBH", "Notify: NORDKAFEE IMPORT GMBH, Hamburg").map((m) => m.found), ["NORDKAFEE"]);
  assert.deepEqual(nearMisses("NORDKAFFEE IMPORT GMBH", "Notify: NORDKAFFEE IMPORT GMBH. Also IMPORTS of coffee."), []);
});

test("dates are read in the ways trade documents write them", () => {
  assert.deepEqual(datesIn("Latest Date of Shipment 261115"), ["2026-11-15"]);
  assert.deepEqual(datesIn("SHIPPED ON BOARD 12 NOV 2026"), ["2026-11-12"]);
  assert.deepEqual(datesIn("November 12, 2026"), ["2026-11-12"]);
  assert.deepEqual(datesIn("dated 2026-11-12"), ["2026-11-12"]);
  assert.deepEqual(datesIn("12th of November 2026"), ["2026-11-12"]);
  assert.deepEqual(datesIn("no date here, only L/C HHB-IM-2026-004187"), []);
});
test("a date that can be read two ways gives both", () => {
  assert.deepEqual(datesIn("05/06/2026").sort(), ["2026-05-06", "2026-06-05"]);
  assert.deepEqual(datesIn("25/06/2026"), ["2026-06-25"]);
});
test("days are counted on the calendar", () => {
  assert.equal(addDays("2026-11-12", 21), "2026-12-03");
  assert.equal(addDays("2026-12-14", 21), "2027-01-04");
});

test("amounts in words become numbers", () => {
  assert.equal(wordsToNumber("US DOLLARS ONE HUNDRED FORTY EIGHT THOUSAND FIVE HUNDRED ONLY"), 148500);
  assert.equal(wordsToNumber("EUROS TWO HUNDRED EIGHTY SIX THOUSAND FOUR HUNDRED ONLY"), 286400);
  assert.equal(wordsToNumber("One hundred and ten thousand seven hundred and 50/100"), 110700.5);
  assert.equal(wordsToNumber("TWENTY-ONE THOUSAND AND FIFTY CENTS"), 21000.5);
  assert.equal(wordsToNumber("SAY TOTAL US DOLLARS FORTY EIGHT THOUSAND FIFTY ONLY"), 48050);
  assert.equal(wordsToNumber("TWELVE LAKH FIFTY THOUSAND"), 1250000);
  assert.equal(wordsToNumber("no amount at all"), null);
});
test("numbers are found however the thousands are written", () => {
  assert.ok(numbersIn("USD 148,500.00").includes(148500));
  assert.ok(numbersIn("EUR 148.500,00").includes(148500));
  assert.ok(numbersIn("54.000 MT").includes(54) && numbersIn("54.000 MT").includes(54000));
  assert.ok(numbersIn("THREE (3)").includes(3));
});
test("weights in different units compare, and counted goods are not measured goods", () => {
  assert.equal(measure("54 MT")!.base, measure("54,000 KGS")!.base);
  assert.equal(measure("19.2 MT")!.base, measure("19200 KG")!.base);
  assert.equal(measure("900 BAGS")!.n, 900);
  assert.equal(isMeasured("MT"), true);
  assert.equal(isMeasured("LITRES"), true);
  assert.equal(isMeasured("PCS"), false);
  assert.equal(isMeasured("SETS"), false);
  assert.equal(measure("about a ton"), null);
});
test("a trade term is split into term, place and Incoterms year", () => {
  assert.deepEqual(tradeTerm("CIF HAMBURG INCOTERMS 2020"), { term: "CIF", place: "HAMBURG", year: "2020" });
  assert.deepEqual(tradeTerm("C&F Hamburg"), { term: "CFR", place: "HAMBURG", year: "" });
  assert.deepEqual(tradeTerm("FOB Chattogram (Incoterms® 2020)"), { term: "FOB", place: "CHATTOGRAM", year: "2020" });
  assert.equal(samePlace("HAMBURG, GERMANY", "Hamburg"), true);
  assert.equal(samePlace("HAMBURG", "BREMERHAVEN"), false);
});
