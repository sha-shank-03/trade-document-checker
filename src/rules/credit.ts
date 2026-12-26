// The credit on its own, before any document is looked at: terms that are hard or risky for the seller.
import type { Case } from "../check.ts";
import { showDate } from "../text.ts";

const TERMS = ["EXW", "FCA", "FAS", "FOB", "CFR", "CIF", "CPT", "CIP", "DAP", "DPU", "DAT", "DDP"];
/** "CIF HAMBURG INCOTERMS 2020" in its three parts. */
export function tradeTerm(text: string): { term: string; place: string; year: string } {
  const up = text.toUpperCase().replace(/\bC\s*&\s*F\b|\bCNF\b|\bC\s+AND\s+F\b/, "CFR").replace(/[®™().,]/g, " ");
  const term = TERMS.find((t) => new RegExp(`\\b${t}\\b`).test(up)) ?? "";
  const year = /INCOTERMS?\D{0,6}(\d{4})/.exec(up)?.[1] ?? "";
  const place = up.replace(/\bINCOTERMS?\D{0,6}\d{4}\b|\bINCOTERMS?\b|\bICC\b/g, " ").replace(term, " ").replace(/\s+/g, " ").trim();
  return { term, place, year };
}

export function creditRules(c: Case): void {
  const { credit } = c, expiry = credit.text("expiry_date"), latest = credit.text("latest_shipment_date");

  const rules = credit.text("rules");
  if (!rules) c.add("CREDIT_RULES", null, "The credit doesn't say which rules it is subject to.");
  else if (!/UCP/i.test(rules)) c.add("CREDIT_RULES", null, `The credit says it is subject to "${rules}".`, { credit_words: credit.words("rules") });

  const home = credit.text("beneficiary_country"), where = credit.text("expiry_country");
  if (home && where && home !== where) c.add("CREDIT_EXPIRES_ABROAD", null, `It expires in ${credit.text("expiry_place") || where}. The documents must be at the bank's counter there by ${showDate(expiry)}, so allow for courier time.`, { credit_words: credit.words("expiry_place") || credit.words("expiry_date") });

  const days = credit.num("presentation_days");
  if (days !== null && days < 10) c.add("CREDIT_SHORT_PRESENTATION", null, `Documents must be presented within ${days} days after shipment. The usual allowance is 21.`, { credit_words: credit.words("presentation_days") });
  if (expiry && latest && latest > expiry) c.add("CREDIT_DATES", null, `The latest shipment date, ${showDate(latest)}, is after the credit expires on ${showDate(expiry)}.`, { credit_words: credit.words("latest_shipment_date") });

  credit.reading.concerns.forEach((concern, i) => c.add("CREDIT_CONCERN", null, concern.why, { credit_words: concern.words, key: String(i) }));
  for (const condition of credit.reading.conditions) if (condition.about === "no_document") c.add("CREDIT_NO_DOCUMENT_CONDITION", null, `Condition ${condition.id} names no document to show it was met.`, { credit_words: condition.words, key: condition.id });

  const { term } = tradeTerm(credit.text("trade_term")), insured = credit.wanted.some((w) => w.kind === "insurance");
  if (term && ["CIF", "CIP"].includes(term) && !insured) c.add("CREDIT_INSURANCE_TERM", null, `The price is ${term}, which means you insure the goods, but the credit doesn't ask for an insurance document.`, { credit_words: credit.words("trade_term") });
  if (term && !["CIF", "CIP"].includes(term) && insured) c.add("CREDIT_INSURANCE_TERM", null, `The price is ${term}, under which the buyer normally insures, but the credit asks you for an insurance document. You will have to buy the cover.`, { credit_words: credit.words("trade_term") });

  credit.reading.unclear.forEach((u, i) => c.add("UNCLEAR", null, `In the credit, ${u.field}: ${u.why}`, { key: `credit${i}` }));
  credit.reading.text_aimed_at_software.forEach((words, i) => c.add("SOFTWARE_TEXT", null, "The credit holds text that tries to tell a checking system what to do.", { doc_words: words, key: `credit${i}` }));
  for (const doubt of credit.doubts) c.add(doubt.kind === "two_dates" ? "DATE_AMBIGUOUS" : "UNVERIFIED_WORDS", null, `In the credit, ${doubt.field} was read as "${doubt.value}": ${doubt.note}`, { doc_words: doubt.words, key: `credit:${doubt.field}:${doubt.value}`, who: "bank" });
}
