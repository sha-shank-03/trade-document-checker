// What the reader judged, clause by clause, and what the reading itself leaves in doubt.
import type { Case } from "../check.ts";
import type { Code } from "../rulebook.ts";
import { key, nearMisses } from "../text.ts";

// Checks that the program writes itself from the credit's terms, and the finding each becomes.
const BUILT_IN: Record<string, Code> = { GOODS: "GOODS_DESCRIPTION", LOADING: "WRONG_PORT", DISCHARGE: "WRONG_PORT", ROUTE: "WRONG_ROUTE", TENOR: "WRONG_TENOR" };

export function readingRules(c: Case): void {
  const { credit } = c, checks = credit.checks;
  const parties = [["applicant", "the applicant"], ["beneficiary", "the beneficiary"], ["issuing_bank", "the issuing bank"], ["drawee", "the drawee bank"]] as const;
  for (const doc of c.docs) {
    for (const answer of doc.reading.checks) {
      const asked = checks.find((k) => k.id === answer.id);
      if (!asked || answer.met === "yes") continue;
      const more = { key: asked.id, credit_words: asked.words, doc_words: answer.words };
      if (answer.met === "unclear") { c.add("CLAUSE_UNCLEAR", doc, answer.why || "The reading couldn't tell whether this is met.", more); continue; }
      // A fault the program already found from the same words is reported once.
      const words = key(answer.words);
      const known = words.length >= 4 && c.findings.find((f) => f.doc === doc.name && (f.level === "discrepancy" || f.level === "likely") && key(f.doc_words).length >= 4 && (key(f.doc_words).includes(words) || words.includes(key(f.doc_words))));
      if (known) { if (!BUILT_IN[asked.id]) known.detail += ` This also fails ${asked.id} of the credit.`; continue; }
      const builtIn = BUILT_IN[asked.id], silent = credit.reading.conditions.find((k) => k.id === asked.id)?.about === "no_document";
      if (silent) c.add("CONFLICTS_WITH_CONDITION", doc, answer.why, more);
      else if (builtIn) c.add(builtIn, doc, answer.why, { ...more, ...(asked.id === "GOODS" && doc.kind !== "commercial_invoice" ? { rule: "UCP 600 art. 14(e)", fix: "Other documents may describe the goods in general terms, but not in a way that conflicts with the credit. Have it corrected." } : {}) });
      else c.add("CLAUSE_NOT_MET", doc, answer.why, { ...more, rule: `The credit, ${asked.id}`, title: `The ${doc.title} doesn't meet ${asked.id} of the credit` });
    }
    doc.reading.unclear.forEach((u, i) => c.add("UNCLEAR", doc, `${u.field}: ${u.why}`, { key: String(i) }));
    doc.reading.text_aimed_at_software.forEach((words, i) => c.add("SOFTWARE_TEXT", doc, "The document holds text that tries to tell a checking system what to do.", { doc_words: words, key: String(i) }));
    for (const doubt of doc.doubts) {
      if (doubt.kind === "two_readings") c.add("READINGS_DISAGREE", doc, `${doubt.field}: ${doubt.note}`, { key: doubt.field });
      else if (doubt.kind === "two_dates") c.add("DATE_AMBIGUOUS", doc, `${doubt.field} was read as ${doubt.value}, but ${doubt.note}`, { doc_words: doubt.words, key: doubt.field });
      else c.add("UNVERIFIED_WORDS", doc, `${doubt.field} was read as "${doubt.value}", but ${doubt.note}`, { doc_words: doubt.words, key: `${doubt.field}:${doubt.value}` });
    }
    // One wrong letter in a name is the classic reason for refusal, so every name in the credit is looked for in every document.
    const text = `${doc.source.picture ? "" : doc.source.text} ${doc.facts.map((f) => `${f.value} ${f.words}`).join(" ")}`;
    for (const [field, label] of parties) {
      const name = credit.text(field);
      for (const miss of name ? nearMisses(name, text) : []) {
        if (c.findings.some((f) => f.doc === doc.name && f.code === "NAME_SPELLING" && key(`${f.doc_words} ${f.detail}`).includes(key(miss.found)))) continue;
        c.add("NAME_SPELLING", doc, `It writes "${miss.found}" where the credit, naming ${label}, writes "${miss.wanted}".`, { key: miss.found, doc_words: miss.found, credit_words: credit.words(field) || name });
      }
    }
  }
}
