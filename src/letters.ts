// Requests for corrections, one for each party that has to act. They are written only for findings the person
// marked "will fix", from fixed wording, and nothing is ever sent: the person copies them into their own email.
import type { Finding, Outcome } from "./check.ts";
import type { Credit, Doc } from "./reading.ts";
import { ISSUER, type Who } from "./rulebook.ts";
import type { Decision } from "./shipment.ts";
import { addDays, showDate } from "./text.ts";

export type Letter = { to: Who; file: string; subject: string; body: string };

const OPENING: Record<Exclude<Who, "you">, (lc: string, what: string) => string> = {
  carrier: (lc, what) => `Please correct ${what} before we present it under letter of credit no. ${lc}. The bank checks it against the credit word for word, and will refuse it as it stands.`,
  insurer: (lc, what) => `Please correct ${what} before we present it under letter of credit no. ${lc}. The bank will refuse it as it stands.`,
  chamber: (lc, what) => `Please reissue ${what} with the corrections below. We are presenting it under letter of credit no. ${lc}, and the bank will refuse it as it stands.`,
  inspector: (lc, what) => `Please reissue ${what} with the corrections below. We are presenting it under letter of credit no. ${lc}, and the bank will refuse it as it stands.`,
  buyer: (lc) => `We checked our documents against letter of credit no. ${lc} before presenting them, and found points that only you can settle. Please either have your bank amend the credit, or confirm in writing that you will accept the documents with these discrepancies.`,
  bank: (lc) => `Before we present documents under letter of credit no. ${lc}, we would like your advice on the points below.`,
};
const FILES: Record<Exclude<Who, "you">, string> = { carrier: "to-carrier.txt", insurer: "to-insurer.txt", chamber: "to-chamber-of-commerce.txt", inspector: "to-inspection-company.txt", buyer: "to-buyer.txt", bank: "to-bank.txt" };

export function letters(credit: Credit, docs: Doc[], outcome: Outcome, decisions: Map<string, Decision>): Letter[] {
  const lc = credit.text("number"), seller = credit.text("beneficiary"), chosen = outcome.findings.filter((f) => decisions.get(f.id)?.decision === "fix" && f.who !== "you");
  const out: Letter[] = [];
  for (const to of Object.keys(FILES) as Exclude<Who, "you">[]) {
    const list = chosen.filter((f) => f.who === to);
    if (!list.length) continue;
    const mine = docs.filter((d) => ISSUER[d.kind] === to && list.some((f) => f.doc === d.name));
    const what = mine.map((d) => `${d.title}${d.text("number") ? ` no. ${d.text("number")}` : ""}`).join(" and ") || "the document";
    const point = (f: Finding, i: number) => [
      `${i + 1}. ${f.title}`, `   ${f.detail}`,
      ...(f.doc_words ? [`   It shows: "${f.doc_words}"`] : []), ...(f.credit_words ? [`   The letter of credit says: "${f.credit_words}"`] : []),
      ...(to === "buyer" || to === "bank" ? [] : [`   Needed: ${f.fix}`]),
    ].join("\n");
    const by = outcome.dates.deadline ? `The documents must be at the bank by ${showDate(outcome.dates.deadline)}${to === "buyer" || to === "bank" ? "." : `, so we need the corrected document by ${showDate(addDays(outcome.dates.deadline, -3))} at the latest.`}` : "";
    out.push({
      to, file: FILES[to], subject: to === "buyer" ? `Letter of credit ${lc}: amendment or waiver needed` : to === "bank" ? `Letter of credit ${lc}: points before presentation` : `Correction needed: ${what} (L/C ${lc})`,
      body: ["Hello,", "", OPENING[to](lc, what), "", list.map(point).join("\n\n"), ...(by ? ["", by] : []), "", "Thank you,", seller, ""].join("\n"),
    });
  }
  return out;
}

/** What the seller has to put right in their own documents: a list, not a letter. */
export const ownFixes = (outcome: Outcome, decisions: Map<string, Decision>): Finding[] => outcome.findings.filter((f) => f.who === "you" && decisions.get(f.id)?.decision === "fix");
