// Every kind of finding: how serious it is, who can put it right, and the rule it rests on.
// The rules are described in our own words. The numbers point to UCP 600 and to ISBP 821, the ICC's
// two rulebooks for letters of credit, so that a person can look each one up.
import type { Kind } from "./reading.ts";

/**
 * discrepancy: a bank can refuse the documents for this.
 * likely: banks often refuse for this, though the rules leave room.
 * check: the files can't settle it, so a person has to look.
 * note: worth knowing, not a reason for refusal.
 */
export type Level = "discrepancy" | "likely" | "check" | "note";
export type Who = "you" | "carrier" | "insurer" | "chamber" | "inspector" | "buyer" | "bank";
type Rule = { level: Level; who: Who | "issuer"; title: string; rule: string; fix: string };
const r = (level: Level, who: Rule["who"], title: string, rule: string, fix: string): Rule => ({ level, who, title, rule, fix });

/** Who issues each kind of document, and so who has to correct it. */
export const ISSUER: Record<Kind, Who> = {
  draft: "you", commercial_invoice: "you", packing_list: "you", weight_list: "you", beneficiary_certificate: "you", other: "you",
  bill_of_lading: "carrier", other_transport: "carrier", insurance: "insurer", certificate_of_origin: "chamber", inspection_certificate: "inspector",
};
export const WHO_NAMES: Record<Who, string> = { you: "You", carrier: "Carrier or forwarder", insurer: "Insurer", chamber: "Chamber of commerce", inspector: "Inspection company", buyer: "Buyer", bank: "Your bank" };

export const RULES = {
  // The credit itself. None of these is a discrepancy: they are traps to know about before shipping.
  CREDIT_RULES: r("check", "bank", "The credit may not be under UCP 600", "UCP 600 art. 1", "Ask your bank which rules apply. Everything here assumes UCP 600."),
  CREDIT_EXPIRES_ABROAD: r("note", "you", "The credit expires in another country", "UCP 600 art. 6(d)", "Send the documents early enough to arrive there in time, or ask the buyer to have the credit made available in your country."),
  CREDIT_SHORT_PRESENTATION: r("note", "you", "Little time to present after shipment", "UCP 600 art. 14(c)", "Prepare everything you can before the goods ship."),
  CREDIT_DATES: r("check", "buyer", "The credit's dates don't fit together", "UCP 600 art. 6(d), 14(c)", "Ask the buyer to have the credit amended."),
  CREDIT_CONCERN: r("note", "buyer", "A term that could stop you being paid", "", "If you can't be sure of meeting it, ask the buyer to have it removed before you ship."),
  CREDIT_NO_DOCUMENT_CONDITION: r("note", "you", "A condition with no document to prove it", "UCP 600 art. 14(h); ISBP 821 A26", "The bank will ignore the condition itself, but nothing in your documents may contradict it."),
  CREDIT_INSURANCE_TERM: r("note", "you", "Insurance and the trade term don't match", "", "Check with the buyer who is insuring the goods."),

  // What the reading couldn't settle.
  UNREADABLE: r("check", "you", "A file couldn't be read", "", "Replace it with a clear PDF or picture and check again."),
  UNCLEAR: r("check", "you", "Something couldn't be read with certainty", "", "Look at the document yourself."),
  UNVERIFIED_WORDS: r("check", "you", "A reading couldn't be confirmed in the file", "", "Compare the document with what was read from it."),
  READINGS_DISAGREE: r("check", "you", "Two readings of this picture differ", "", "Look at the document yourself. A clearer scan would help."),
  DATE_AMBIGUOUS: r("note", "issuer", "A date can be read two ways", "ISBP 821 A16", "Write the month as a word, as in 5 June 2026."),
  SOFTWARE_TEXT: r("check", "you", "Text aimed at software was found", "", "It was ignored. Find out who put it there before you present this document."),
  SEVERAL_DOCUMENTS: r("check", "you", "One file holds several documents", "", "Save each document as its own file and check again."),
  SIGNATURE_UNSEEN: r("check", "issuer", "The {doc} may not be signed", "", "Check that the original is signed."),
  COPY_ONLY: r("check", "you", "This is a copy of the {doc}", "UCP 600 art. 17", "The bank needs the originals. Check them against this copy."),
  TRANSPORT_NOT_CHECKED: r("note", "you", "This kind of transport document is only partly checked", "UCP 600 art. 19, 21 to 25", "Ocean bills of lading are checked in full. For this one, dates, ports and data are compared, but have your bank look at it."),

  // The presentation as a whole.
  MISSING_DOCUMENT: r("discrepancy", "you", "A document the credit asks for is missing", "UCP 600 art. 2 and 14(a)", "Add it before you present."),
  NOT_CALLED_FOR: r("note", "you", "The credit doesn't ask for this document", "UCP 600 art. 14(g)", "The bank will ignore it. Leave it out unless the buyer asked for it."),
  LATE_SHIPMENT: r("discrepancy", "buyer", "The goods shipped after the latest shipment date", "UCP 600 art. 20(a)(ii); ISBP 821 E6", "A new bill of lading can't cure this. Ask the buyer to amend the credit or to accept the discrepancy."),
  LATE_PRESENTATION: r("discrepancy", "buyer", "The time to present the documents has passed", "UCP 600 art. 14(c)", "Ask the buyer to accept late documents, or to amend the credit."),
  CREDIT_EXPIRED: r("discrepancy", "buyer", "The credit has expired", "UCP 600 art. 6(d), 6(e)", "Ask the buyer to have the credit extended, or to accept the discrepancy."),
  DEADLINE_CLOSE: r("note", "you", "The deadline is close", "UCP 600 art. 14(c)", "Present as soon as the documents are right."),
  DATED_AFTER_PRESENTATION: r("discrepancy", "issuer", "The {doc} is dated after the day you present", "UCP 600 art. 14(i)", "Present on or after its date, or have the date corrected."),
  OVERDRAWN: r("discrepancy", "buyer", "You are claiming more than the credit allows", "UCP 600 art. 18(b), 30", "Claim no more than the credit allows, or ask the buyer to increase it."),
  INVOICE_OVER_CREDIT: r("likely", "you", "The invoice is for more than the credit", "UCP 600 art. 18(b)", "A bank may accept this if you claim no more than the credit amount, but it need not. Ask your bank first."),
  SHORT_DRAWING: r("discrepancy", "buyer", "You are claiming well under the credit amount, and part shipments aren't allowed", "UCP 600 art. 30(c), 31", "Ship and invoice in full, or ask the buyer to allow partial shipments."),
  OVER_SHIPMENT: r("discrepancy", "buyer", "More goods than the credit allows", "UCP 600 art. 30; ISBP 821 C13, C14", "Invoice only what the credit covers, or ask the buyer to amend it."),
  SHORT_SHIPMENT: r("discrepancy", "buyer", "Fewer goods than the credit requires", "UCP 600 art. 30, 31; ISBP 821 C14", "Ship the full quantity, or ask the buyer to allow partial shipments."),
  PARTIAL_SHIPMENT: r("note", "you", "This is a part shipment", "UCP 600 art. 31", "The credit allows it. The rest must ship by the latest shipment date."),
  UNIT_PRICE: r("discrepancy", "you", "The unit price isn't the credit's", "UCP 600 art. 18(c), 30", "Invoice at the credit's unit price."),
  UNITS_DIFFER: r("check", "you", "Quantities are in different units", "", "Compare the invoice quantity with the credit yourself."),
  SUMS: r("check", "you", "The invoice figures don't add up", "ISBP 821 A22", "Banks check totals, not every sum, but one of these figures is wrong. Correct the invoice."),

  // Draft.
  DRAFT_DRAWEE: r("discrepancy", "you", "The draft is drawn on the wrong party", "UCP 600 art. 2; ISBP 821 section B", "Draw it on the bank the credit names."),
  DRAFT_ON_APPLICANT: r("discrepancy", "you", "The draft is drawn on the buyer", "UCP 600 art. 6(c)", "Draw it on the bank the credit names, never on the buyer."),
  DRAFT_WORDS_FIGURES: r("discrepancy", "you", "The draft's amount in words and in figures differ", "ISBP 821 B14", "Make the words and the figures the same."),
  DRAFT_AMOUNT: r("likely", "you", "The draft and the invoice are for different amounts", "ISBP 821 B13", "Draw the draft for the amount you are claiming, unless the credit says otherwise."),
  DRAFT_DRAWER: r("discrepancy", "you", "The draft isn't drawn by the beneficiary", "ISBP 821 section B", "The beneficiary named in the credit draws and signs the draft."),
  UNDATED: r("discrepancy", "issuer", "The {doc} has no date", "ISBP 821 A11", "Add the date of issue."),

  // Invoice.
  WRONG_SELLER: r("discrepancy", "you", "The invoice isn't issued by the beneficiary", "UCP 600 art. 18(a)(i)", "Issue it in the beneficiary's name exactly as the credit gives it."),
  WRONG_BUYER: r("discrepancy", "you", "The invoice isn't made out to the applicant", "UCP 600 art. 18(a)(ii)", "Make it out to the applicant exactly as the credit names them."),
  NAME_SPELLING: r("likely", "issuer", "A name is spelled differently from the credit", "ISBP 821 A23", "A slip that doesn't change the meaning shouldn't count, but banks often refuse a misspelt name. Correct it."),
  ADDRESS_COUNTRY: r("discrepancy", "issuer", "An address is in a different country from the credit's", "UCP 600 art. 14(j)", "Addresses needn't match word for word, but the country must be the credit's."),
  WRONG_CURRENCY: r("discrepancy", "issuer", "The {doc} is in the wrong currency", "UCP 600 art. 18(a)(iii)", "Use the credit's currency."),
  TRADE_TERM: r("discrepancy", "you", "The trade term isn't shown as the credit gives it", "ISBP 821 C9", "Show the trade term on the invoice exactly as the credit gives it, with its place and the Incoterms year if the credit has one."),
  PROFORMA: r("discrepancy", "you", "The invoice is marked provisional or pro-forma", "ISBP 821 C1", "Issue a final commercial invoice."),
  UNSIGNED: r("discrepancy", "issuer", "The {doc} isn't signed", "ISBP 821 A3", "Have it signed."),

  // Bill of lading.
  NOT_ON_BOARD: r("discrepancy", "carrier", "The bill of lading doesn't show the goods on board", "UCP 600 art. 20(a)(ii)", "Ask for a dated on board notation, or a shipped on board bill of lading."),
  ON_BOARD_DETAILS: r("likely", "carrier", "The on board notation needs the vessel and the port", "UCP 600 art. 20(a)(ii); ISBP 821 E6", "The bill shows the goods received somewhere other than the port of loading, so the notation should name the vessel and the port of loading."),
  INTENDED_VESSEL: r("discrepancy", "carrier", "The vessel or port is only \"intended\"", "UCP 600 art. 20(a)(ii), (iii)", "Ask for an on board notation with the date, the actual vessel and the port of loading."),
  CLAUSED: r("discrepancy", "carrier", "The bill of lading isn't clean", "UCP 600 art. 27; ISBP 821 E20", "A clause that says the goods or packing are defective makes the bill unclean. Only a clean bill will do, and the carrier will rarely issue one for damaged goods, so talk to the buyer."),
  ON_DECK: r("discrepancy", "carrier", "The goods are loaded on deck", "UCP 600 art. 26(a)", "A bill that says the goods are or will be on deck isn't acceptable unless the credit allows it."),
  CHARTER_PARTY: r("discrepancy", "carrier", "The bill of lading is subject to a charter party", "UCP 600 art. 20(a)(vi)", "The credit asks for an ordinary bill of lading. Ask the buyer to allow a charter party bill, or get a liner bill."),
  NO_CARRIER: r("discrepancy", "carrier", "The bill of lading doesn't name the carrier", "UCP 600 art. 20(a)(i)", "It must show the carrier's name, marked as the carrier."),
  SIGNED_AS: r("discrepancy", "carrier", "The bill of lading isn't signed in the right capacity", "UCP 600 art. 20(a)(i)", "It must be signed by the carrier or the master, or by an agent who names the carrier or master they sign for."),
  TRANSHIPMENT: r("discrepancy", "buyer", "The bill of lading shows transhipment, which the credit forbids", "UCP 600 art. 20(c)", "Ask the buyer to allow transhipment, or ship direct."),
  TRANSHIPMENT_CONTAINER: r("note", "you", "Transhipment is shown, and is acceptable for containers", "UCP 600 art. 20(c)(ii)", "Nothing to do. A ban on transhipment doesn't apply to goods the bill shows as shipped in containers."),

  // Insurance.
  UNDERINSURED: r("discrepancy", "insurer", "The goods are insured for too little", "UCP 600 art. 28(f)(ii); ISBP 821 K12", "Have the insured amount raised."),
  INSURANCE_LATE: r("discrepancy", "insurer", "The insurance starts after the goods shipped", "UCP 600 art. 28(e); ISBP 821 K10", "Have it show that cover is effective from a date no later than shipment."),
  COVER_NOTE: r("discrepancy", "insurer", "A cover note isn't acceptable", "UCP 600 art. 28(c)", "Present an insurance policy, or a certificate or declaration under an open cover."),
  RISK_NOT_COVERED: r("discrepancy", "insurer", "A risk the credit requires isn't covered", "UCP 600 art. 28(g); ISBP 821 K18", "Have the cover extended to the risks the credit names."),

  // Certificates.
  WRONG_ORIGIN: r("discrepancy", "issuer", "The origin isn't the one the credit states", "ISBP 821 L7", "The origin shown must be the credit's."),
  AFTER_SHIPMENT: r("discrepancy", "issuer", "It shows an event after shipment that had to happen before", "ISBP 821 A12, Q2", "The credit asks for this before shipment. Its title, content or date must show it happened on or before the shipment date."),

  // Between documents.
  CONFLICT: r("discrepancy", "issuer", "Two documents disagree", "UCP 600 art. 14(d)", "Data needn't be identical across documents, but it must not conflict. Have the wrong one corrected."),
  WRONG_LC_NUMBER: r("discrepancy", "issuer", "The {doc} quotes the wrong credit number", "UCP 600 art. 14(d)", "Have the credit number corrected."),
  WRONG_REFERENCE: r("discrepancy", "issuer", "The {doc} quotes the invoice wrongly", "UCP 600 art. 14(d)", "Have the reference corrected to match the invoice."),

  // The credit's own wording, judged by the reader.
  CLAUSE_NOT_MET: r("discrepancy", "issuer", "The {doc} doesn't meet a requirement of the credit", "UCP 600 art. 14(a)", "Have it corrected to do what the credit says."),
  CLAUSE_UNCLEAR: r("check", "issuer", "It isn't clear that the {doc} meets a requirement", "UCP 600 art. 14(a)", "Compare the document with the credit's wording yourself."),
  CONFLICTS_WITH_CONDITION: r("discrepancy", "issuer", "The {doc} contradicts a condition of the credit", "ISBP 821 A26", "Have the conflicting statement removed or corrected."),
  GOODS_DESCRIPTION: r("discrepancy", "issuer", "The goods aren't described as in the credit", "UCP 600 art. 18(c); ISBP 821 C3", "On the invoice the description must correspond with the credit's. Copying it word for word is the safe way."),
  WRONG_PORT: r("discrepancy", "carrier", "A port isn't the one the credit names", "UCP 600 art. 20(a)(iii)", "The bill of lading must show the credit's ports of loading and discharge."),
  WRONG_ROUTE: r("discrepancy", "insurer", "The insurance doesn't cover the whole journey", "UCP 600 art. 28(f)(iii)", "Cover must run at least from the place of shipment to the place of discharge the credit names."),
  WRONG_TENOR: r("discrepancy", "you", "The draft's tenor isn't the credit's", "ISBP 821 B2", "Draw the draft at the tenor the credit states."),
} as const satisfies Record<string, Rule>;
export type Code = keyof typeof RULES;
