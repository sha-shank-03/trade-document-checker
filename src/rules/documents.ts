// Each document against the credit and against the rule for its kind.
import type { Case } from "../check.ts";
import type { Doc, Fact, Kind } from "../reading.ts";
import type { Code } from "../rulebook.ts";
import { money, sameName, samePlace, showDate, tidy, wordsToNumber } from "../text.ts";
import { tradeTerm } from "./credit.ts";

const quote = (text: string) => `"${text}"`;

/** A name on a document against the credit's. Returns true if it is the same party, misspelt or not. */
function party(c: Case, doc: Doc, shown: Fact | undefined, wanted: string, wantedWords: string, wrong: Code, what: string): boolean {
  if (!wanted || !shown) return false;
  const like = sameName(wanted, shown.value);
  if (like === "different") c.add(wrong, doc, `${what} ${quote(shown.value)}. The credit names ${quote(wanted)}.`, { credit_words: wantedWords, doc_words: shown.words, key: shown.field });
  if (like === "spelling") c.add("NAME_SPELLING", doc, `${what} ${quote(shown.value)}. The credit spells it ${quote(wanted)}.`, { credit_words: wantedWords, doc_words: shown.words, key: shown.field });
  return like !== "different";
}

function draft(c: Case, doc: Doc): void {
  const { credit } = c, drawee = doc.one("drawee"), applicant = credit.text("applicant"), bank = credit.text("drawee");
  if (!drawee) c.add("DRAFT_DRAWEE", doc, "It doesn't say who it is drawn on.", { credit_words: credit.words("drawee") });
  else if (applicant && sameName(applicant, drawee.value) !== "different") c.add("DRAFT_ON_APPLICANT", doc, `It is drawn on ${quote(drawee.value)}, the buyer.${bank ? ` The credit calls for drafts drawn on ${quote(bank)}.` : ""}`, { credit_words: credit.words("drawee"), doc_words: drawee.words });
  else party(c, doc, drawee, bank, credit.words("drawee"), "DRAFT_DRAWEE", "It is drawn on");
  party(c, doc, doc.one("drawer"), credit.text("beneficiary"), credit.words("beneficiary"), "DRAFT_DRAWER", "It is drawn by");

  const figures = doc.num("amount"), words = doc.one("amount_in_words"), spelled = words ? wordsToNumber(words.value) : null;
  if (figures !== null && spelled !== null && Math.abs(figures - spelled) > 0.005) c.add("DRAFT_WORDS_FIGURES", doc, `The figures say ${money(figures, doc.text("currency"))}. The words say ${money(spelled, "").trim()}. Where they differ, the words are the amount claimed.`, { doc_words: words!.words });
  const invoiced = c.invoice?.num("amount") ?? null;
  if (figures !== null && invoiced !== null && Math.abs(figures - invoiced) > 0.005) c.add("DRAFT_AMOUNT", doc, `The draft is for ${money(figures, credit.currency)} and the invoice for ${money(invoiced, credit.currency)}.`, { other: c.invoice!.name, doc_words: doc.words("amount") });
  const currency = doc.text("currency");
  if (currency && credit.currency && currency !== credit.currency) c.add("WRONG_CURRENCY", doc, `It is in ${currency}. The credit is in ${credit.currency}.`, { credit_words: credit.words("currency"), doc_words: doc.words("currency"), rule: "ISBP 821 section B" });
  if (!doc.text("date")) c.add("UNDATED", doc, "A draft must carry its date of issue, even when the credit doesn't say so.");
}

function invoice(c: Case, doc: Doc): void {
  const { credit } = c;
  party(c, doc, doc.one("seller") ?? doc.one("issuer"), credit.text("beneficiary"), credit.words("beneficiary"), "WRONG_SELLER", "It is issued by");
  party(c, doc, doc.one("buyer"), credit.text("applicant"), credit.words("applicant"), "WRONG_BUYER", "It is made out to");
  for (const [field, theirs, who] of [["seller_country", "beneficiary_country", "seller's"], ["buyer_country", "applicant_country", "buyer's"]] as const) {
    const shown = doc.text(field), wanted = credit.text(theirs);
    if (shown && wanted && shown !== wanted) c.add("ADDRESS_COUNTRY", doc, `The ${who} address is in ${shown}. In the credit it is in ${wanted}.`, { credit_words: credit.words(theirs), doc_words: doc.words(field), key: field });
  }
  const currency = doc.text("currency");
  if (currency && credit.currency && currency !== credit.currency) c.add("WRONG_CURRENCY", doc, `It is in ${currency}. The credit is in ${credit.currency}.`, { credit_words: credit.words("currency"), doc_words: doc.words("currency") });
  if (/PRO[\s-]?FORMA|PROVISIONAL/i.test(doc.reading.title)) c.add("PROFORMA", doc, `Its title is ${quote(doc.reading.title)}.`, { doc_words: doc.reading.title });

  const stated = credit.text("trade_term"), want = tradeTerm(stated);
  if (!want.term) return;
  const shown = doc.text("trade_term"), got = tradeTerm(shown), more = { credit_words: credit.words("trade_term"), doc_words: doc.words("trade_term") };
  if (!shown) c.add("TRADE_TERM", doc, `The credit prices the goods ${quote(stated)}. The invoice shows no trade term.`, more);
  else if (got.term !== want.term || (want.place && !samePlace(want.place, got.place))) c.add("TRADE_TERM", doc, `The invoice shows ${quote(shown)}. The credit says ${quote(stated)}.`, more);
  else if (want.year && got.year !== want.year) c.add("TRADE_TERM", doc, got.year ? `The invoice says Incoterms ${got.year}. The credit says Incoterms ${want.year}.` : `The invoice shows ${quote(shown)}, without the words "Incoterms ${want.year}" that the credit has.`, more);
}

function billOfLading(c: Case, doc: Doc): void {
  const { credit } = c, onBoard = doc.text("on_board_date"), wording = doc.text("shipment_wording");
  if (!onBoard && wording === "received") c.add("NOT_ON_BOARD", doc, "It says the goods were received for shipment, and carries no dated on board notation.", { doc_words: doc.words("shipment_wording") });
  else if (!onBoard && !wording) c.add("NOT_ON_BOARD", doc, "The reading found neither shipped on board wording nor an on board notation.", { level: "check" });
  else if (!onBoard && !doc.text("date")) c.add("UNDATED", doc, "It shows no date of issue and no on board date, so the date of shipment can't be told.");

  const intended = doc.one("intended"), named = Boolean(onBoard && doc.text("on_board_vessel"));
  const receipt = doc.text("place_of_receipt"), loading = doc.text("port_of_loading");
  const inland = Boolean(doc.text("pre_carriage")) || Boolean(receipt && loading && !samePlace(receipt, loading));
  if (intended && !named) c.add("INTENDED_VESSEL", doc, `It says ${quote(intended.value)} and has no on board notation naming the actual vessel.`, { doc_words: intended.words });
  else if (inland && onBoard && !(named && doc.text("on_board_port"))) c.add("ON_BOARD_DETAILS", doc, `It shows the goods received at ${quote(receipt || doc.text("pre_carriage"))} before the port of loading, and the on board notation doesn't name both the vessel and the port.`, { doc_words: doc.words("on_board_date") });

  const flaw = doc.one("defect_clause"), deck = doc.one("on_deck"), charter = doc.one("charter_party"), moved = doc.one("transhipment");
  if (flaw) c.add("CLAUSED", doc, `It carries the clause ${quote(flaw.value)}.`, { doc_words: flaw.words });
  if (deck) c.add("ON_DECK", doc, `It says ${quote(deck.value)}.`, { doc_words: deck.words });
  if (charter) c.add("CHARTER_PARTY", doc, `It says ${quote(charter.value)}.`, { doc_words: charter.words });
  if (!doc.text("carrier")) c.add("NO_CARRIER", doc, "No carrier is named on it.");
  if (doc.is("signed_as", "none of these")) c.add("SIGNED_AS", doc, `It is signed ${quote(doc.text("signed_by") || "without a stated capacity")}.`, { doc_words: doc.words("signed_as") });
  if (moved && credit.is("transhipment", "not allowed")) {
    if (doc.all("container").length) c.add("TRANSHIPMENT_CONTAINER", doc, `It says ${quote(moved.value)}, and shows the goods in containers.`, { doc_words: moved.words });
    else c.add("TRANSHIPMENT", doc, `It says ${quote(moved.value)}.`, { credit_words: credit.words("transhipment"), doc_words: moved.words });
  }
  const marked = doc.text("marked");
  if (/COPY|NON[\s-]?NEGOTIABLE/i.test(marked) && !/ORIGINAL/i.test(marked)) c.add("COPY_ONLY", doc, `It is marked ${quote(marked)}.`, { doc_words: doc.words("marked") });
  const issued = doc.num("originals_issued");
  if (issued) c.checklist.push(`Bill of lading: it says ${issued} original${issued === 1 ? " was" : "s were"} issued. Present ${issued === 1 ? "it" : `all ${issued}`} (UCP 600 art. 20(a)(iv)).`);
  const consignee = doc.text("consignee");
  if (/\bORDER\b/i.test(consignee) && (!/\bORDER\s+OF\b/i.test(consignee) || /\bORDER\s+OF\s+(THE\s+)?SHIPPER\b/i.test(consignee) || sameName(credit.text("beneficiary"), consignee.replace(/^.*\bORDER\s+OF\b/i, "")) !== "different")) {
    c.checklist.push("Bill of lading: it is made out to order, so the shipper must endorse it on the back before you present it (ISBP 821 E13).");
  }
}

// What each named risk in a credit is satisfied by, and what is wider cover under another name.
const COVERS: Record<string, string[]> = { all_risks: ["all_risks", "icc_a", "icc_air"], icc_a: ["icc_a"], icc_b: ["icc_b"], icc_c: ["icc_c"], icc_air: ["icc_air"], war: ["war"], strikes: ["strikes"] };
const WIDER: Record<string, string[]> = { icc_a: ["all_risks"], icc_b: ["icc_a", "all_risks"], icc_c: ["icc_a", "icc_b", "all_risks"] };
const RISK_NAMES: Record<string, string> = { all_risks: "all risks", icc_a: "Institute Cargo Clauses (A)", icc_b: "Institute Cargo Clauses (B)", icc_c: "Institute Cargo Clauses (C)", icc_air: "Institute Cargo Clauses (Air)", war: "war risks", strikes: "strikes", other: "other risks" };

function insurance(c: Case, doc: Doc): void {
  const { credit } = c, currency = credit.currency;
  const percent = credit.num("insurance_percent") ?? 110, base = c.invoice?.num("amount") ?? null, insured = doc.num("sum_insured");
  if (base !== null && insured !== null) {
    const least = tidy((base * percent) / 100, 2);
    if (insured < least - 0.005) c.add("UNDERINSURED", doc, `It insures ${money(insured, doc.text("currency") || currency)}. The invoice is for ${money(base, currency)}, and ${percent}% of that is ${money(least, currency)}.${credit.num("insurance_percent") === null ? " The credit names no figure, so the rules set 110% as the least." : ""}`, { credit_words: credit.words("insurance_percent"), doc_words: doc.words("sum_insured") });
  } else if (insured === null) c.add("UNCLEAR", doc, "The amount insured couldn't be read, so it wasn't compared with the invoice.", { key: "sum_insured" });
  const shown = doc.text("currency");
  if (shown && currency && shown !== currency) c.add("WRONG_CURRENCY", doc, `It is in ${shown}. The credit is in ${currency}.`, { credit_words: credit.words("currency"), doc_words: doc.words("currency"), rule: "UCP 600 art. 28(f)(i); ISBP 821 K12" });

  const shipment = c.shipDate, issued = doc.text("date"), starts = doc.text("cover_starts");
  if (!issued && !starts) c.add("UNDATED", doc, "It shows neither a date of issue nor the date cover starts.");
  else if (shipment && issued > shipment && !(starts && starts <= shipment)) c.add("INSURANCE_LATE", doc, `It is dated ${showDate(issued)}, after the goods shipped on ${showDate(shipment)}, and doesn't say that cover started on or before that day.`, { doc_words: doc.words("date") });
  if (doc.is("insurance_type", "cover note")) c.add("COVER_NOTE", doc, "It is a cover note.", { doc_words: doc.words("insurance_type") });

  const have = new Set(doc.all("risk").map((f) => f.value)), list = [...have].map((r) => RISK_NAMES[r]).join(", ") || "no named risks";
  for (const need of credit.all("insurance_risk")) {
    const more = { key: need.value + need.words, credit_words: need.words, doc_words: doc.all("risk").map((f) => f.words).join(" / ") };
    if (need.value === "other") c.add("CLAUSE_UNCLEAR", doc, "The credit asks for this cover. Check that the insurance document shows it.", { ...more, title: "A risk the credit names needs checking by eye" });
    else if (COVERS[need.value]!.some((r) => have.has(r))) continue;
    else if (WIDER[need.value]?.some((r) => have.has(r))) c.add("RISK_NOT_COVERED", doc, `The credit asks for ${RISK_NAMES[need.value]} by name. The document shows ${list}, which is wider cover, but a bank can hold you to the wording.`, { ...more, level: "likely" });
    else c.add("RISK_NOT_COVERED", doc, `The credit asks for ${RISK_NAMES[need.value]}. The document shows ${list}.`, more);
  }
  const holder = doc.text("insured");
  if (holder && sameName(credit.text("beneficiary"), holder) !== "different") c.checklist.push("Insurance: it is in your name, so endorse it on the back before you present it (ISBP 821 K19).");
  const originals = doc.num("originals_issued");
  if (originals && originals > 1) c.checklist.push(`Insurance: it says ${originals} originals were issued. Present ${originals === 2 ? "both" : `all ${originals}`} (UCP 600 art. 28(b)).`);
}

// Documents that must be signed whatever the credit says. An invoice or packing list needs it only if the credit asks.
const MUST_SIGN: Partial<Record<Kind, string>> = {
  draft: "ISBP 821 section B", bill_of_lading: "UCP 600 art. 20(a)(i)", insurance: "UCP 600 art. 28(a)", certificate_of_origin: "ISBP 821 L1",
  inspection_certificate: "ISBP 821 A3, Q1", beneficiary_certificate: "ISBP 821 A3",
};

function everyDocument(c: Case, doc: Doc): void {
  const { credit } = c, items = c.itemsOf(doc);
  const asked = items.map((item) => credit.topic(item, "signed")).find(Boolean), rule = MUST_SIGN[doc.kind] ?? (asked ? "UCP 600 art. 14(a)" : "");
  if (rule) {
    const signed = doc.text("signed");
    if (signed === "no") c.add("UNSIGNED", doc, MUST_SIGN[doc.kind] ? `A ${doc.title} has to be signed, and this one isn't.` : "The credit asks for it signed, and it isn't.", { rule, credit_words: asked?.words ?? "", doc_words: doc.words("signed") });
    else if (!signed) c.add("SIGNATURE_UNSEEN", doc, "The reading doesn't say whether it is signed.", { rule });
  }
  const origin = doc.text("origin"), wanted = credit.text("origin");
  if (origin && wanted && origin !== wanted) c.add("WRONG_ORIGIN", doc, `It gives the origin as ${origin}. The credit says ${wanted}.`, { credit_words: credit.words("origin"), doc_words: doc.words("origin"), rule: doc.kind === "certificate_of_origin" ? "ISBP 821 L7" : "UCP 600 art. 14(d)" });

  const before = items.map((item) => credit.topic(item, "before_shipment")).find(Boolean), shipment = c.shipDate;
  const inspected = doc.text("inspection_date"), when = inspected || doc.text("date");
  if (before && shipment && when > shipment) c.add("AFTER_SHIPMENT", doc, `It ${inspected ? "puts the inspection on" : "is dated"} ${showDate(when)}, after the goods shipped on ${showDate(shipment)}.`, { credit_words: before.words, doc_words: doc.words(inspected ? "inspection_date" : "date") });
}

export function documentRules(c: Case): void {
  for (const doc of c.docs) {
    if (doc.kind === "draft") draft(c, doc);
    if (doc.kind === "commercial_invoice") invoice(c, doc);
    if (doc.kind === "bill_of_lading") billOfLading(c, doc);
    if (doc.kind === "other_transport") c.add("TRANSPORT_NOT_CHECKED", doc, `It was read as a ${doc.title}, not an ocean bill of lading.`);
    if (doc.kind === "insurance") insurance(c, doc);
    everyDocument(c, doc);
  }
}
