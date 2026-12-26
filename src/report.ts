// The result in words: where the presentation stands, each finding, and what to do before going to the bank.
import type { Finding, Outcome } from "./check.ts";
import type { Credit } from "./reading.ts";
import { WHO_NAMES, type Level } from "./rulebook.ts";
import type { Decision } from "./shipment.ts";
import { money, showDate } from "./text.ts";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const LEVEL_NAMES: Record<Level, string> = { discrepancy: "Discrepancies", likely: "Likely to be refused", check: "Check by eye", note: "Worth knowing" };

export type Standing = { ready: boolean; /** Findings a bank could refuse for that are still open. */ open: number; line: string };
/** Ready means nothing a bank could refuse for is left open: each such finding is gone, or a person has said why it isn't a problem. */
export function standing(outcome: Outcome, decisions: Map<string, Decision>): Standing {
  const { discrepancy, likely, check } = outcome.counts;
  const blocking = outcome.findings.filter((f) => f.level === "discrepancy" || f.level === "likely");
  const open = blocking.filter((f) => decisions.get(f.id)?.decision !== "accept").length, unread = outcome.findings.some((f) => f.code === "UNREADABLE");
  const line = discrepancy ? `${plural(discrepancy, "discrepancy", "discrepancies")}${likely ? ` and ${plural(likely, "likely one")}` : ""}. A bank can refuse these documents as they stand.`
    : likely ? `No clear discrepancy, but ${plural(likely, "point")} that banks often refuse for.`
    : `Nothing found that a bank would refuse for.${check ? ` ${plural(check, "point")} to check by eye.` : ""}`;
  return { ready: open === 0 && !unread, open, line };
}

export function deadlineLine(outcome: Outcome, credit: Credit): string {
  const d = outcome.dates;
  if (!d.deadline) return "The deadline couldn't be worked out: no shipment date or expiry date was read.";
  const why = d.deadline_from === "expiry" ? "the day the credit expires" : `${credit.num("presentation_days") ?? 21} days after shipment on ${showDate(d.shipment)}`;
  return `Present by ${showDate(d.deadline)} (${why}). Checked as if presented on ${showDate(d.present)}.`;
}

/** The whole result as markdown, for the terminal and for report.md. */
export function report(credit: Credit, outcome: Outcome, decisions: Map<string, Decision>): string {
  const state = standing(outcome, decisions), out: string[] = [];
  out.push(`# Letter of credit ${credit.text("number")}: document check`, "");
  out.push(`${credit.text("beneficiary")} to ${credit.text("applicant")}, ${money(credit.num("amount") ?? 0, credit.currency)}.`, "");
  out.push(`**${state.line}**`, "", deadlineLine(outcome, credit), "");
  const title = (f: Finding) => `${f.title}${f.doc ? ` (${f.doc})` : ""}`;
  let n = 0;
  for (const level of Object.keys(LEVEL_NAMES) as Level[]) {
    const list = outcome.findings.filter((f) => f.level === level);
    if (!list.length) continue;
    out.push(`## ${LEVEL_NAMES[level]}`, "");
    for (const f of list) {
      const decided = decisions.get(f.id);
      out.push(`${++n}. **${title(f)}**`, `   ${f.detail}`);
      if (f.credit_words) out.push(`   - The credit: "${f.credit_words}"`);
      if (f.doc_words) out.push(`   - The document: "${f.doc_words}"`);
      if (f.rule) out.push(`   - Rule: ${f.rule}`);
      if (level !== "note" || f.fix) out.push(`   - ${WHO_NAMES[f.who]}: ${f.fix}`);
      if (decided) out.push(`   - Decided: ${decided.decision === "fix" ? "will fix" : `not a problem. Reason given: "${decided.reason}"`}`);
      out.push("");
    }
  }
  out.push("## The documents the credit asks for", "");
  for (const w of outcome.wanted) out.push(`- ${w.id}: ${w.files.length ? w.files.join(", ") : "**missing**"}`);
  if (outcome.checklist.length) out.push("", "## Before you go to the bank", "", ...outcome.checklist.map((line) => `- ${line}`));
  out.push("", "This is a check before the bank's, not instead of it. It reads the files you gave it and can't see the paper originals, their backs or their signatures.", "");
  return out.join("\n");
}
