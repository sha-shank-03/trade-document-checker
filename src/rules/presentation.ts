// The presentation as a whole: what is missing, the deadlines, the amount, the quantities, and whether the documents agree.
import type { Case } from "../check.ts";
import { KIND_NAMES, type Doc, type DocField } from "../reading.ts";
import { addDays, daysBetween, isDate, isMeasured, key, measure, money, num, shipName, showDate, showNumber, tidy, type Measure } from "../text.ts";

const quote = (text: string) => `"${text}"`;

function documents(c: Case): void {
  for (const want of c.credit.wanted) {
    if (!c.answering(want.id).length) {
      const what = want.id === "DRAFT" ? "the credit's call for a draft" : `item ${want.id}, a ${KIND_NAMES[want.kind]}`;
      // While a file is unread, it may be the document that seems to be missing.
      if (c.unread) c.add("MISSING_DOCUMENT", null, `Nothing read so far answers ${what}, but ${c.unread === 1 ? "one file hasn't" : `${c.unread} files haven't`} been read and may be it.`, { credit_words: want.words, key: want.id, level: "check", title: "A document the credit asks for may be missing", fix: "Check again once every file has been read." });
      else c.add("MISSING_DOCUMENT", null, `Nothing among the files answers ${what}.`, { credit_words: want.words, key: want.id });
    }
    // "In duplicate" or "in 2 copies" is met by one original and the rest as copies (UCP 600 art. 17(e)).
    const originals = /^\d+$/.test(want.originals) ? `${want.originals} original${want.originals === "1" ? "" : "s"}` : /FULL/i.test(want.originals) ? "the full set of originals" : want.originals;
    const copies = want.copies && (want.originals ? `${want.copies} cop${want.copies === "1" ? "y" : "ies"}` : `${want.copies}, at least one of them an original unless the credit asks for copies only`);
    if (originals || copies) c.checklist.push(`${want.id}, ${KIND_NAMES[want.kind]}: present ${[originals, copies].filter(Boolean).join(" and ")}.`);
    for (const need of want.needs) if (need.topic === "endorsed") c.checklist.push(`${want.id}, ${KIND_NAMES[want.kind]}: endorse it as the credit says, "${need.words}".`);
  }
  for (const doc of c.docs) {
    if (!c.itemsOf(doc).length) c.add("NOT_CALLED_FOR", doc, `The credit doesn't ask for a ${doc.title}.`);
    if (doc.reading.several_documents) c.add("SEVERAL_DOCUMENTS", doc, "This file holds more than one document, and only one could be checked.");
  }
}

function deadlines(c: Case): void {
  const { credit, dates } = c, shipment = c.shipDate;
  dates.shipment = shipment;
  for (const doc of c.transport) {
    const shipped = c.shipped(doc);
    if (shipped && dates.latest_shipment && shipped > dates.latest_shipment) {
      c.add("LATE_SHIPMENT", doc, `It shows shipment on ${showDate(shipped)}. The credit's latest shipment date is ${showDate(dates.latest_shipment)}, ${daysBetween(dates.latest_shipment, shipped)} day${daysBetween(dates.latest_shipment, shipped) === 1 ? "" : "s"} earlier.`, { credit_words: credit.words("latest_shipment_date"), doc_words: doc.words("on_board_date") || doc.words("date") });
    }
  }
  const days = credit.num("presentation_days") ?? 21, byShipment = shipment ? addDays(shipment, days) : "";
  if (dates.expiry && (!byShipment || dates.expiry <= byShipment)) { dates.deadline = dates.expiry; dates.deadline_from = "expiry"; }
  else if (byShipment) { dates.deadline = byShipment; dates.deadline_from = "shipment"; }
  if (!dates.deadline) return;
  dates.days_left = daysBetween(c.present, dates.deadline);
  const stated = credit.num("presentation_days") !== null ? "the credit allows" : "the rules allow";
  if (dates.expiry && c.present > dates.expiry) c.add("CREDIT_EXPIRED", null, `The credit expired on ${showDate(dates.expiry)}. If the bank was closed that day for an ordinary holiday, the next banking day still counts.`, { credit_words: credit.words("expiry_date") });
  else if (byShipment && c.present > byShipment) c.add("LATE_PRESENTATION", null, `The goods shipped on ${showDate(shipment)} and ${stated} ${days} days to present, so the last day was ${showDate(byShipment)}.`, { credit_words: credit.words("presentation_days") });
  else if (dates.days_left <= 5) c.add("DEADLINE_CLOSE", null, `The documents must be at the bank by ${showDate(dates.deadline)}, ${dates.days_left === 0 ? "which is the day you present" : `${dates.days_left} day${dates.days_left === 1 ? "" : "s"} after you present`}.`);
  for (const doc of c.docs) {
    const date = doc.text("date");
    if (date && date > c.present) c.add("DATED_AFTER_PRESENTATION", doc, `It is dated ${showDate(date)}, after ${showDate(c.present)}.`, { doc_words: doc.words("date") });
  }
}

function amounts(c: Case): void {
  const { credit, invoice, draft } = c, limit = credit.num("amount"), currency = credit.currency;
  if (limit === null) return;
  const about = credit.is("amount_about", "yes");
  const plus = credit.num("tolerance_plus") ?? (about ? 10 : 0), minus = credit.num("tolerance_minus") ?? (about ? 10 : null);
  const most = tidy(limit * (1 + plus / 100), 2), allowed = plus ? `${money(most, currency)} (the credit amount plus ${plus}%)` : money(limit, currency);
  const invoiced = invoice?.num("amount") ?? null, drawn = draft?.num("amount") ?? invoiced, claim = draft?.num("amount") != null ? draft : invoice;
  if (drawn === null || !claim) return;
  if (drawn > most + 0.005) c.add("OVERDRAWN", claim, `It claims ${money(drawn, currency)}. The most the credit allows is ${allowed}.`, { credit_words: credit.words("amount"), doc_words: claim.words("amount") });
  else if (invoice && invoiced !== null && invoiced > most + 0.005) c.add("INVOICE_OVER_CREDIT", invoice, `The invoice totals ${money(invoiced, currency)}. The most the credit allows is ${allowed}.`, { credit_words: credit.words("amount"), doc_words: invoice.words("amount") });
  if (credit.is("partial_shipments", "not allowed")) {
    const least = tidy(limit * (1 - (minus ?? 5) / 100), 2);
    if (drawn < least - 0.005) c.add("SHORT_DRAWING", claim, `It claims ${money(drawn, currency)} of a credit for ${money(limit, currency)}. With partial shipments not allowed, a claim may fall short by ${minus ?? 5}% at most.`, { credit_words: credit.words("partial_shipments"), doc_words: claim.words("amount") });
  }
}

/** Adds up quantities in the credit's own unit. Null if the units can't be compared. */
function inUnit(quantity: string, unit: string, wanted: Measure): number | null {
  const m = measure(`${quantity} ${unit}`);
  if (!m) return null;
  if (m.kind === wanted.kind && m.kind !== "count" && m.kind !== "other") return tidy(m.base / (wanted.base / wanted.n), 4);
  return m.unit === wanted.unit || !m.unit || !wanted.unit ? m.n : null;
}

function quantities(c: Case): void {
  const { credit, invoice } = c;
  if (!invoice) return;
  credit.reading.items.forEach((item, i) => {
    const lines = invoice.reading.lines.filter((line) => line.item === String(i + 1)), want = num(item.quantity);
    if (!lines.length) return;
    const price = num(item.unit_price);
    for (const line of lines) {
      const charged = num(line.unit_price);
      if (price === null || charged === null) continue;
      const slack = item.about ? price * 0.1 : 0.00005;
      if (Math.abs(charged - price) > slack) c.add("UNIT_PRICE", invoice, `${item.name} is invoiced at ${showNumber(charged, 4)} a ${line.unit || "unit"}. The credit's price is ${showNumber(price, 4)}${item.about ? ", give or take 10%" : ""}.`, { key: `${i}`, credit_words: `${item.name} ${item.unit_price}` });
    }
    if (want === null) return;
    const unit = measure(`1 ${item.unit}`)!, parts = lines.map((line) => (line.quantity ? inUnit(line.quantity, line.unit, { ...unit, n: 1 }) : null));
    if (parts.some((p) => p === null)) return void c.add("UNITS_DIFFER", invoice, `The credit counts ${item.name} in ${item.unit || "units"}, and the invoice uses ${[...new Set(lines.map((l) => l.unit || "no unit"))].join(", ")}.`, { key: `${i}` });
    const got = tidy(parts.reduce<number>((sum, p) => sum + p!, 0), 4);
    // The credit's own tolerance wins. "About" means 10% either way. Goods sold by weight, volume or length
    // get 5% either way unasked; goods counted in pieces or packages get none (UCP 600 art. 30).
    const percent = item.tolerance ? Number(item.tolerance) : item.about ? 10 : isMeasured(item.unit) ? 5 : 0;
    const why = item.tolerance ? `the credit allows ${percent}% either way` : item.about ? `"about" allows 10% either way` : percent ? "goods sold by measure may vary by 5% either way" : "goods counted in units must match exactly";
    const most = tidy(want * (1 + percent / 100), 4), least = tidy(want * (1 - percent / 100), 4), show = (n: number) => `${showNumber(n, 3)} ${item.unit}`.trim();
    if (got > most) c.add("OVER_SHIPMENT", invoice, `The invoice covers ${show(got)} of ${item.name}. The credit calls for ${show(want)}, and ${why}${percent ? `, so ${show(most)} at most` : ""}.`, { key: `${i}`, credit_words: `${item.quantity} ${item.unit} ${item.name}` });
    else if (got < least) {
      if (credit.is("partial_shipments", "allowed")) c.add("PARTIAL_SHIPMENT", invoice, `The invoice covers ${show(got)} of ${show(want)} of ${item.name}.`, { key: `${i}` });
      else c.add("SHORT_SHIPMENT", invoice, `The invoice covers ${show(got)} of ${item.name}. The credit calls for ${show(want)}, and ${why}${percent ? `, so ${show(least)} at least` : ""}. Partial shipments aren't allowed.`, { key: `${i}`, credit_words: `${item.quantity} ${item.unit} ${item.name}` });
    }
  });
  // Banks check totals, not sums. A wrong sum still means a wrong figure somewhere.
  const lines = invoice.reading.lines, total = invoice.num("amount");
  for (const [i, line] of lines.entries()) {
    const q = num(line.quantity), p = num(line.unit_price), a = num(line.amount);
    if (q !== null && p !== null && a !== null && Math.abs(q * p - a) > 0.011) c.add("SUMS", invoice, `Line ${i + 1}: ${showNumber(q, 3)} at ${showNumber(p, 4)} is ${showNumber(q * p)}, but the line shows ${showNumber(a)}.`, { key: `line${i}` });
  }
  if (total !== null && lines.length && lines.every((l) => num(l.amount) !== null)) {
    const sum = tidy(lines.reduce((s, l) => s + num(l.amount)!, 0), 2);
    if (Math.abs(sum - total) > 0.011) c.add("SUMS", invoice, `The lines add up to ${showNumber(sum)}, but the total shown is ${showNumber(total)}.`, { key: "total", doc_words: invoice.words("amount") });
  }
}

// Data that must not conflict from one document to the next (UCP 600 art. 14(d)).
const SHARED: { field: DocField; name: string; how: "measure" | "text" | "set" }[] = [
  { field: "gross_weight", name: "gross weight", how: "measure" }, { field: "net_weight", name: "net weight", how: "measure" },
  { field: "packages", name: "number of packages", how: "measure" }, { field: "measurement", name: "volume", how: "measure" }, { field: "quantity", name: "quantity", how: "measure" },
  { field: "vessel", name: "vessel", how: "text" }, { field: "voyage", name: "voyage number", how: "text" }, { field: "origin", name: "country of origin", how: "text" },
  { field: "container", name: "container numbers", how: "set" }, { field: "seal", name: "seal numbers", how: "set" }, { field: "contract_number", name: "contract number", how: "text" },
];
const RANK = ["commercial_invoice", "packing_list", "bill_of_lading", "other_transport", "weight_list", "insurance", "certificate_of_origin", "inspection_certificate", "beneficiary_certificate", "draft", "other"];

/**
 * One value in a form that makes equal things equal: 19.2 MT and 19,200 KGS, or two lists of containers in a different order.
 * The part before the colon says what kind of value it is. Values of different kinds, such as a weight and a count, can't conflict.
 */
function common(doc: Doc, field: DocField, how: "measure" | "text" | "set"): string {
  const facts = doc.all(field);
  if (!facts.length) return "";
  if (how === "set") return `set:${facts.flatMap((f) => f.value.split(/[,;/\s]+/)).map(key).filter(Boolean).sort().join(" ")}`;
  if (how === "text") return `text:${field === "vessel" ? shipName(facts[0]!.value) : key(facts[0]!.value)}`;
  const m = measure(facts[0]!.value);
  if (!m) return "";
  if (m.kind !== "count" && m.kind !== "other") return `${m.kind}:${tidy(m.base, 3)}`;
  // Packages are compared by their number: 320 BAGS and 320 JUTE BAGS are the same thing.
  return field === "packages" ? `packages:${m.n}` : `${m.unit}:${m.n}`;
}
const agree = (a: string, b: string) => a === b || a.split(":")[0] !== b.split(":")[0];

function across(c: Case): void {
  const byRank = [...c.docs].sort((a, b) => RANK.indexOf(a.kind) - RANK.indexOf(b.kind));
  for (const { field, name, how } of SHARED) {
    const having = byRank.map((doc) => ({ doc, value: common(doc, field, how) })).filter((h) => h.value);
    if (having.length < 2) continue;
    // The value most documents share is taken as right. On a tie, the invoice or the document nearest to it wins.
    const votes = (value: string) => having.filter((h) => agree(h.value, value)).length;
    const right = having.reduce((best, h) => (votes(h.value) > votes(best.value) ? h : best), having[0]!);
    for (const odd of having.filter((h) => !agree(h.value, right.value))) {
      const shown = (doc: Doc) => doc.all(field).map((f) => f.value).join(", ");
      c.add("CONFLICT", odd.doc, `The ${name} is ${quote(shown(odd.doc))} here and ${quote(shown(right.doc))} on the ${right.doc.title}.`, { other: right.doc.name, key: field, doc_words: odd.doc.words(field), title: `The ${name} differs between documents` });
    }
  }
  const number = c.credit.text("number"), issued = c.credit.text("issue_date"), invoice = c.invoice;
  for (const doc of c.docs) {
    const quoted = doc.text("credit_number");
    if (quoted && number && key(quoted) !== key(number)) c.add("WRONG_LC_NUMBER", doc, `It quotes credit number ${quote(quoted)}. The credit's number is ${quote(number)}.`, { credit_words: c.credit.words("number"), doc_words: doc.words("credit_number") });
    const dated = doc.text("credit_date");
    if (dated && issued && dated !== issued) c.add("WRONG_LC_NUMBER", doc, `It gives the credit's date as ${showDate(dated)}. The credit was issued on ${showDate(issued)}.`, { key: "date", credit_words: c.credit.words("issue_date"), doc_words: doc.words("credit_date"), title: `The ${doc.title} quotes the wrong credit date` });
    if (!invoice || doc === invoice) continue;
    const ref = doc.text("invoice_number"), own = invoice.text("number");
    if (ref && own && key(ref) !== key(own)) c.add("WRONG_REFERENCE", doc, `It refers to invoice ${quote(ref)}. The invoice's number is ${quote(own)}.`, { other: invoice.name, doc_words: doc.words("invoice_number") });
    const refDate = doc.text("invoice_date"), ownDate = invoice.text("date");
    if (refDate && ownDate && isDate(refDate) && refDate !== ownDate) c.add("WRONG_REFERENCE", doc, `It gives the invoice date as ${showDate(refDate)}. The invoice is dated ${showDate(ownDate)}.`, { other: invoice.name, key: "date", doc_words: doc.words("invoice_date") });
  }
}

export function presentationRules(c: Case): void {
  documents(c);
  deadlines(c);
  amounts(c);
  quantities(c);
  across(c);
}
