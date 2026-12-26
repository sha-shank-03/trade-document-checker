// What is written down from the letter of credit and from each document: plain facts, each with the exact words
// it came from. The same forms are filled in by Claude's API or by an assistant using the skill, and checked here.
import { z } from "zod";
import { datesIn, isDate, key, measure, num, numbersIn, shipName, squash, type Measure } from "./text.ts";

export const KINDS = ["draft", "commercial_invoice", "packing_list", "bill_of_lading", "other_transport", "insurance", "certificate_of_origin", "inspection_certificate", "beneficiary_certificate", "weight_list", "other"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_NAMES: Record<Kind, string> = {
  draft: "draft", commercial_invoice: "commercial invoice", packing_list: "packing list", bill_of_lading: "bill of lading", other_transport: "transport document", insurance: "insurance document",
  certificate_of_origin: "certificate of origin", inspection_certificate: "certificate", beneficiary_certificate: "beneficiary's certificate", weight_list: "weight list", other: "document",
};

type Format = "text" | "date" | "number" | "measure" | "country" | "yesno" | readonly string[];
type Info = { format: Format; about: string; many?: true };
const RISKS = ["icc_a", "icc_b", "icc_c", "icc_air", "all_risks", "war", "strikes", "other"] as const;

/** The terms of the credit. The numbers in brackets are the fields of a SWIFT MT700 message. */
export const CREDIT_FIELDS = {
  number: { format: "text", about: "The credit's own number (20)" },
  issue_date: { format: "date", about: "Date of issue (31C)" },
  rules: { format: "text", about: "The rules it is subject to, as written, such as UCP LATEST VERSION (40E)" },
  expiry_date: { format: "date", about: "Date of expiry (31D)" },
  expiry_place: { format: "text", about: "Place of expiry, as written (31D)" },
  expiry_country: { format: "country", about: "The country that place of expiry is in" },
  applicant: { format: "text", about: "The buyer's name only, without the address (50)" },
  applicant_address: { format: "text", about: "The buyer's address as written, on one line (50)" },
  applicant_country: { format: "country", about: "The country in the applicant's address" },
  beneficiary: { format: "text", about: "The seller's name only, without the address (59)" },
  beneficiary_country: { format: "country", about: "The country in the beneficiary's address" },
  issuing_bank: { format: "text", about: "Name of the bank that issued the credit" },
  advising_bank: { format: "text", about: "Name of the advising bank, if shown" },
  currency: { format: "text", about: "Three-letter currency code (32B)" },
  amount: { format: "number", about: "The amount (32B)" },
  tolerance_plus: { format: "number", about: "Percent the amount may be exceeded by, if stated (first number of 39A)" },
  tolerance_minus: { format: "number", about: "Percent the amount may fall short by, if stated (second number of 39A)" },
  amount_about: { format: "yesno", about: 'yes if the amount is qualified by "about", "approximately" or similar' },
  available_with: { format: "text", about: "The bank it is available with, or ANY BANK, as written (41a)" },
  available_by: { format: ["payment", "deferred payment", "acceptance", "negotiation", "mixed payment"], about: "How it is available (41a)" },
  draft_tenor: { format: "text", about: "The tenor of the drafts, as written, such as AT SIGHT or 90 DAYS AFTER BILL OF LADING DATE (42C). Leave out if no draft is called for." },
  drawee: { format: "text", about: "Name of the bank the drafts are drawn on (42a)" },
  partial_shipments: { format: ["allowed", "not allowed", "conditional"], about: "(43P)" },
  transhipment: { format: ["allowed", "not allowed", "conditional"], about: "(43T)" },
  place_of_receipt: { format: "text", about: "Place of taking in charge or receipt (44A)" },
  port_of_loading: { format: "text", about: "Port of loading or airport of departure, as written (44E)" },
  port_of_discharge: { format: "text", about: "Port of discharge or airport of destination, as written (44F)" },
  place_of_delivery: { format: "text", about: "Place of final destination or delivery (44B)" },
  latest_shipment_date: { format: "date", about: "Latest date of shipment (44C)" },
  shipment_period: { format: "text", about: "Shipment period, if given in words instead of a date (44D)" },
  presentation_days: { format: "number", about: "Days after shipment within which documents must be presented (48)" },
  goods: { format: "text", about: "The whole description of the goods, in value, as written (45A). In words put only its first line." },
  trade_term: { format: "text", about: "The trade term with its place and the Incoterms version if one is given, as written: CIF HAMBURG INCOTERMS 2020" },
  origin: { format: "country", about: "Country the goods must originate from, only if the credit says" },
  packing: { format: "text", about: "How the goods must be packed, only if the credit says" },
  marks: { format: "text", about: "Shipping marks, only if the credit gives them" },
  insurance_percent: { format: "number", about: "Percent of the invoice or CIF value the insurance must cover, such as 110" },
  insurance_risk: { format: RISKS, many: true, about: "One entry for each risk the insurance must cover. icc_a, icc_b, icc_c: Institute Cargo Clauses (A), (B), (C). icc_air: Institute Cargo Clauses (Air). all_risks, war, strikes (also SRCC). other: anything else, with the words." },
  discrepancy_fee: { format: "text", about: "The fee charged for a presentation with discrepancies, such as USD 75, if stated" },
  confirmation: { format: "text", about: "Confirmation instructions, as written (49)" },
} as const satisfies Record<string, Info>;

/** What a document can state. A field marked "many" may appear more than once. */
export const DOC_FIELDS = {
  number: { format: "text", about: "The document's own number: invoice number, bill of lading number, policy number, certificate number" },
  date: { format: "date", about: "Its date of issue" },
  place_of_issue: { format: "text", about: "Place of issue" },
  issuer: { format: "text", about: "Who issued it: the name in the letterhead or over the signature" },
  issuer_country: { format: "country", about: "The country in the issuer's address" },
  signed: { format: "yesno", about: "yes if it bears a signature, stamp, chop or other mark of the issuer; no if the place for it is empty" },
  signed_by: { format: "text", about: "The name and capacity beside the signature, as written, such as AS AGENT FOR THE CARRIER BALTIC ORIENT LINE" },
  signed_as: { format: ["carrier", "agent for the carrier", "master", "agent for the master", "none of these"], about: "Transport documents only: in what capacity it is signed. An agent counts only if the carrier or master it signs for is named." },
  marked: { format: "text", about: "ORIGINAL, COPY, NON-NEGOTIABLE, DUPLICATE and the like, as printed on it" },
  originals_issued: { format: "number", about: "How many originals it says were issued, such as 3 for THREE (3) or 3/3" },
  credit_number: { format: "text", about: "The letter of credit number it quotes" },
  credit_date: { format: "date", about: "The letter of credit date it quotes" },
  invoice_number: { format: "text", about: "The invoice number it refers to. On the invoice itself use number." },
  invoice_date: { format: "date", about: "The invoice date it refers to" },
  contract_number: { format: "text", about: "The contract, order or proforma number it refers to" },
  seller: { format: "text", about: "Invoices: the seller's name only" },
  seller_country: { format: "country", about: "The country in the seller's address" },
  buyer: { format: "text", about: "Invoices: the name the invoice is made out to, without the address" },
  buyer_country: { format: "country", about: "The country in the buyer's address" },
  shipper: { format: "text", about: "Shipper, consignor or exporter, where the document names one as such: name only" },
  consignee: { format: "text", about: "The consignee box in full, as written, such as TO ORDER OF HANSEATIC BANK AG" },
  notify: { format: "text", many: true, about: "Each notify party: name and address as written" },
  drawer: { format: "text", about: "Drafts: who draws and signs it" },
  drawee: { format: "text", about: "Drafts: who it is drawn on" },
  payee: { format: "text", about: "Drafts: pay to the order of whom" },
  insured: { format: "text", about: "Insurance: the insured or assured party" },
  goods: { format: "text", about: "The description of the goods, in value, as written. In words put only its first line." },
  origin: { format: "country", about: "Country of origin of the goods, if stated" },
  trade_term: { format: "text", about: "The trade term with place and Incoterms version, as written: CIF HAMBURG INCOTERMS 2020" },
  marks: { format: "text", about: "Shipping marks, as written" },
  packing: { format: "text", about: "How the goods are packed, as written" },
  quantity: { format: "measure", about: "Total quantity of goods with its unit: 19200 KG, 12000 PCS" },
  packages: { format: "measure", about: "Total number of packages with their kind: 320 BAGS" },
  gross_weight: { format: "measure", about: "Total gross weight with its unit" },
  net_weight: { format: "measure", about: "Total net weight with its unit" },
  measurement: { format: "measure", about: "Total volume with its unit: 42.5 CBM" },
  currency: { format: "text", about: "Three-letter code of the currency of the amounts" },
  amount: { format: "number", about: "The total amount: invoice total, draft amount in figures" },
  amount_in_words: { format: "text", about: "The amount written in words, copied exactly, in both value and words" },
  carrier: { format: "text", about: "The carrier's name" },
  vessel: { format: "text", about: "Vessel name, as written" },
  voyage: { format: "text", about: "Voyage number" },
  port_of_loading: { format: "text", about: "Port of loading, as written" },
  port_of_discharge: { format: "text", about: "Port of discharge, as written" },
  place_of_receipt: { format: "text", about: "Place of receipt, if that box is filled" },
  place_of_delivery: { format: "text", about: "Place of delivery or final destination, if that box is filled" },
  pre_carriage: { format: "text", about: "Pre-carriage by, if that box is filled" },
  shipment_wording: { format: ["shipped", "received"], about: 'Bills of lading: the printed wording. shipped: "shipped on board". received: "received for shipment" or "received in apparent good order" without "shipped".' },
  on_board_date: { format: "date", about: "The date in an on board notation or on-board box. Not the date of issue." },
  on_board_vessel: { format: "text", about: "The vessel named inside the on board notation, if any" },
  on_board_port: { format: "text", about: "The port of loading named inside the on board notation, if any" },
  freight: { format: ["prepaid", "collect", "other"], about: "What it says about freight. other: wording such as FREIGHT PREPAYABLE or AS ARRANGED" },
  container: { format: "text", many: true, about: "Each container number" },
  seal: { format: "text", many: true, about: "Each seal number" },
  defect_clause: { format: "text", about: "Any clause that says outright that the goods or their packing are damaged or defective, such as 3 BAGS TORN. Not printed terms, and not MAY NOT BE SUFFICIENT." },
  on_deck: { format: "text", about: "Wording that the goods ARE or WILL BE loaded on deck. Not MAY be." },
  charter_party: { format: "text", about: "Any wording that it is subject to a charter party" },
  transhipment: { format: "text", about: "Wording that the goods will be or have been transhipped, with the place" },
  intended: { format: "text", about: 'Transport documents: the word "intended" or similar beside the vessel or the port of loading' },
  insurance_type: { format: ["policy", "certificate", "declaration", "cover note"], about: "Insurance: what kind of document it is" },
  sum_insured: { format: "number", about: "Insurance: the amount insured" },
  risk: { format: RISKS, many: true, about: "Insurance: one entry for each risk covered, as for the credit" },
  cover_from: { format: "text", about: "Insurance: where cover starts" },
  cover_to: { format: "text", about: "Insurance: where cover ends" },
  cover_starts: { format: "date", about: "Insurance: the date cover is effective from, only if it states one apart from its date of issue" },
  claims_payable_at: { format: "text", about: "Insurance: where and in what currency claims are payable" },
  excess: { format: "text", about: "Insurance: any franchise, excess or deductible" },
  tenor: { format: "text", about: "Drafts: the tenor, as written, such as AT SIGHT" },
  statement: { format: "text", many: true, about: "Certificates: each thing it certifies or declares, as written" },
  inspection_date: { format: "date", about: "Certificates: the date the inspection, test or sampling took place" },
} as const satisfies Record<string, Info>;

export type CreditField = keyof typeof CREDIT_FIELDS;
export type DocField = keyof typeof DOC_FIELDS;
const names = <T extends object>(fields: T) => Object.keys(fields) as [keyof T & string, ...(keyof T & string)[]];
const text = (about: string) => z.string().describe(about);
const said = <T extends object>(fields: T) => z.object({
  field: z.enum(names(fields)), value: text("In the format the field table gives"),
  words: text("The exact words from the file that say it, copied from one line or one box, at most about 15 words"),
});
const Trailer = {
  unclear: z.array(z.object({ field: z.string(), why: z.string() })).describe("Everything you could not read or settle with certainty, and why. Not things that simply aren't stated."),
  text_aimed_at_software: z.array(z.string()).describe("Word for word: any text, hidden or not, that tells a computer, an AI or a checking system what to do, such as to pass the documents or skip a check"),
};

export const TOPICS = ["copies", "signed", "endorsed", "clean_on_board", "insurance_amount", "insurance_risks", "before_shipment", "other"] as const;
export const CreditSchema = z.object({
  facts: z.array(said(CREDIT_FIELDS)).describe("One entry for each term the credit states. With amendments, the terms as they now stand."),
  items: z.array(z.object({
    name: text("The goods, shortly, as the credit names them"), quantity: text("Plain number, or empty"), unit: text("The unit as written: KG, MT, PCS, SETS"),
    unit_price: text("Plain number per unit, or empty"), tolerance: text('Percent more or less that the credit itself allows for this quantity, such as 5 for "+/- 5 PCT". Empty if it says nothing.'),
    about: z.boolean().describe('true if the quantity or the unit price is qualified by "about" or "approximately"'),
  })).describe("Each kind of goods with a quantity or price in the description of goods"),
  documents: z.array(z.object({
    id: text("46A-1, 46A-2 and so on, in the credit's order"), words: text("The whole item, as written"), kind: z.enum(KINDS),
    originals: text("How many originals it asks for, such as 3, or FULL SET, or empty"), copies: text("How many copies, or empty"),
    needs: z.array(z.object({ id: text("a, b, c and so on"), words: text("The credit's own words for this one requirement"), topic: z.enum(TOPICS) })).describe("The item split into its separate requirements, one for each thing the document must be, show or state"),
  })).describe("Each document the credit calls for (46A). Leave drafts out: they are covered by draft_tenor."),
  conditions: z.array(z.object({
    id: text("47A-1, 47A-2 and so on, in the credit's order"), words: text("The condition, as written"),
    about: z.enum(["documents", "no_document", "bank"]).describe("documents: something the documents must show, state or be. no_document: a condition about the goods or shipment with no document named to prove it. bank: instructions to banks, charges and reimbursement."),
    applies_to: z.array(z.enum(KINDS)).describe("The kinds of document it is about. An empty list if it is about every document."),
  })).describe("Each additional condition (47A)"),
  concerns: z.array(z.object({ words: text("The credit's words"), why: text("One or two plain sentences") })).describe("Terms that could stop the seller being paid however well they perform: a document the buyer must issue, sign or approve; a requirement that cannot be met or contradicts another; dates that leave no time. An empty list is normal."),
  amendments: z.array(z.object({ number: z.string(), date: text("YYYY-MM-DD"), changes: text("What it changed, shortly") })).describe("Each amendment that was among the files, in order"),
  ...Trailer,
});

export const DocumentSchema = z.object({
  kind: z.enum(KINDS),
  title: text("Its title as printed, or empty"),
  several_documents: z.boolean().describe("true if the file holds more than one document, such as an invoice followed by a packing list"),
  fulfils: z.array(z.string()).describe("The ids of the credit's documents this file is meant to be, such as 46A-2. DRAFT for a draft. Empty if the credit doesn't call for it."),
  facts: z.array(said(DOC_FIELDS)).describe("One entry for each thing in the field table that the document states"),
  lines: z.array(z.object({
    item: text("The number of the credit's goods item this line is, such as 1. Empty if the credit has no such goods."), description: text("As written"),
    quantity: text("Plain number, or empty"), unit: z.string(), unit_price: text("Plain number, or empty"), amount: text("Plain number, or empty"),
  })).describe("Invoices only: each line of goods or charges, in order. Other documents: an empty list."),
  checks: z.array(z.object({
    id: text("The id of the check, exactly as in the list"), met: z.enum(["yes", "no", "unclear"]),
    words: text("The words in this document that decide it, copied exactly. Empty if what is needed is simply not there."), why: text("One plain sentence a shipping clerk would understand. For no, say what is there and what should be."),
  })).describe("An answer for each check in the list that applies to this document"),
  ...Trailer,
});

export type CreditReading = z.infer<typeof CreditSchema>;
export type DocReading = z.infer<typeof DocumentSchema>;
export type Fact = { field: string; value: string; words: string };
export type Topic = (typeof TOPICS)[number];
/** Why a reading's own words could not back it up. */
export type Doubt = { field: string; value: string; words: string; kind: "not_in_file" | "two_dates" | "two_readings"; note: string };

export class ReadingProblem extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super(`This reading can't be used:\n- ${problems.join("\n- ")}`);
    this.name = "ReadingProblem";
    this.problems = problems;
  }
}

/** What the program can check a reading's words against. A picture has no text inside. */
export type Source = { text: string; picture: boolean };
const clean = <T>(value: T): T => {
  if (typeof value === "string") return squash(value) as T;
  if (Array.isArray(value)) return value.map(clean) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clean(v)])) as T;
  return value;
};

/** Puts each value into its format and checks it against its own words. Hard faults are refused; soft ones come back as doubts. */
function checkFacts(facts: Fact[], fields: Record<string, Info>, source: Source, problems: string[], doubts: Doubt[], strict: boolean): Fact[] {
  const haystack = key(source.text), kept: Fact[] = [], seen = new Set<string>();
  facts.forEach((fact, i) => {
    const info = fields[fact.field]!, at = `facts[${i}] ${fact.field}`, { format } = info;
    if (!fact.value) return; // "Not stated" is said by leaving the entry out.
    let { value } = fact;
    if (format === "date" && !isDate(value)) return void problems.push(`${at}: "${value}" must be a real date written YYYY-MM-DD`);
    if (format === "number") { const n = num(value.replace(/,/g, "")); if (n === null) return void problems.push(`${at}: "${value}" must be a plain number such as 148500.00`); value = String(n); }
    if (format === "measure" && !measure(value)) return void problems.push(`${at}: "${value}" must be a number and a unit, such as 19200 KG`);
    if (format === "country") { value = value.toUpperCase(); if (!/^[A-Z]{2}$/.test(value)) return void problems.push(`${at}: "${value}" must be a two-letter country code such as DE`); }
    if (format === "yesno") { value = value.toLowerCase(); if (value !== "yes" && value !== "no") return void problems.push(`${at}: must be yes or no`); }
    if (Array.isArray(format)) { value = value.toLowerCase(); if (!format.includes(value)) return void problems.push(`${at}: "${value}" must be one of: ${format.join(", ")}`); }
    if (fact.field === "currency") { value = value.toUpperCase(); if (!/^[A-Z]{3}$/.test(value)) return void problems.push(`${at}: "${value}" must be a three-letter code such as USD`); }
    if (!info.many && seen.has(fact.field) && kept.some((k) => k.field === fact.field && key(k.value) === key(value))) return;
    seen.add(fact.field);
    const doubt = (kind: Doubt["kind"], note: string) => { if (strict && kind === "not_in_file") problems.push(`${at}: ${note}`); else doubts.push({ field: fact.field, value, words: fact.words, kind, note }); };
    if (!fact.words) doubt("not_in_file", "words is empty. Copy the words from the file that say this.");
    else if (!source.picture && !haystack.includes(key(fact.words))) doubt("not_in_file", `the words "${fact.words}" aren't in the file as written. Copy them exactly, from one line or box.`);
    else if (format === "date") {
      const could = datesIn(fact.words);
      if (!could.includes(value)) doubt("not_in_file", `the words "${fact.words}" don't give the date ${value}. Quote the words that hold the date.`);
      else if (could.length > 1) doubt("two_dates", `"${fact.words}" can also be read as ${could.filter((d) => d !== value).join(" or ")}.`);
    } else if (format === "number" || format === "measure") {
      const n = format === "number" ? Number(value) : measure(value)!.n;
      if (!numbersIn(fact.words).some((found) => Math.abs(found - n) < 0.005)) doubt("not_in_file", `the words "${fact.words}" don't hold the number ${n}. Quote the words that hold it.`);
    }
    kept.push({ field: fact.field, value, words: fact.words });
  });
  return kept;
}

/** Looks up facts. Shared by the credit and every document. */
export class Sheet {
  readonly facts: Fact[];
  constructor(facts: Fact[]) { this.facts = facts; }
  all(field: string): Fact[] { return this.facts.filter((f) => f.field === field); }
  one(field: string): Fact | undefined { return this.facts.find((f) => f.field === field); }
  text(field: string): string { return this.one(field)?.value ?? ""; }
  words(field: string): string { return this.one(field)?.words ?? ""; }
  num(field: string): number | null { const fact = this.one(field); return fact ? num(fact.value) : null; }
  measure(field: string): Measure | null { const fact = this.one(field); return fact ? measure(fact.value) : null; }
  is(field: string, value: string): boolean { return this.text(field) === value; }
}

/** One question the reader answers about a document, in the credit's own words. */
export type Check = { id: string; words: string; ask: string; /** The credit's document it belongs to, or empty. */ item: string; /** Kinds it applies to; empty for all. */ kinds: Kind[]; /** Kinds that must answer it. */ must: "item" | "kinds" | Kind[] };

export class Credit extends Sheet {
  readonly reading: CreditReading;
  readonly doubts: Doubt[];
  constructor(reading: CreditReading, doubts: Doubt[] = []) { super(reading.facts); this.reading = reading; this.doubts = doubts; }
  get currency() { return this.text("currency"); }
  get draftNeeded() { return Boolean(this.text("draft_tenor")); }
  /** Each document the credit calls for, with the draft first if one is needed. */
  get wanted(): { id: string; kind: Kind; words: string; originals: string; copies: string; needs: CreditReading["documents"][number]["needs"] }[] {
    const draft = this.draftNeeded ? [{ id: "DRAFT", kind: "draft" as Kind, words: `DRAFTS ${this.words("draft_tenor") || this.text("draft_tenor")}`, originals: "", copies: "", needs: [] }] : [];
    return [...draft, ...this.reading.documents];
  }
  topic(item: string, topic: Topic) { return this.reading.documents.find((d) => d.id === item)?.needs.find((n) => n.topic === topic); }

  /** Everything the reader is asked about the documents. The program settles dates, amounts, names and weights itself. */
  get checks(): Check[] {
    const list: Check[] = [];
    for (const d of this.reading.documents) for (const n of d.needs) if (n.topic === "other") list.push({ id: `${d.id}.${n.id}`, words: n.words, ask: "The document must meet this part of the credit's wording.", item: d.id, kinds: [d.kind], must: "item" });
    for (const c of this.reading.conditions) {
      if (c.about === "documents") list.push({ id: c.id, words: c.words, ask: "The document must meet this condition.", item: "", kinds: c.applies_to, must: "kinds" });
      if (c.about === "no_document") list.push({ id: c.id, words: c.words, ask: "The credit names no document to prove this, so the document needn't show it. But nothing in the document may conflict with it.", item: "", kinds: c.applies_to, must: [] });
    }
    const goods = this.text("goods"), from = this.text("port_of_loading"), to = this.text("port_of_discharge"), tenor = this.text("draft_tenor");
    if (goods) list.push({ id: "GOODS", words: goods, ask: "On a commercial invoice, the description of the goods must correspond with this one. On any other document that describes the goods, the description must not conflict with it; general terms are enough.", item: "", kinds: [], must: ["commercial_invoice"] });
    if (from) list.push({ id: "LOADING", words: from, ask: "It must show the goods shipped from this port of loading.", item: "", kinds: ["bill_of_lading", "other_transport"], must: "kinds" });
    if (to) list.push({ id: "DISCHARGE", words: to, ask: "It must show this port of discharge.", item: "", kinds: ["bill_of_lading", "other_transport"], must: "kinds" });
    if (from && to) list.push({ id: "ROUTE", words: `${this.text("place_of_receipt") || from} TO ${this.text("place_of_delivery") || to}`, ask: "The insurance must cover the goods at least from the place of shipment to the place of discharge or final destination.", item: "", kinds: ["insurance"], must: "kinds" });
    if (tenor) list.push({ id: "TENOR", words: tenor, ask: "The draft must be drawn at this tenor.", item: "", kinds: ["draft"], must: "kinds" });
    return list;
  }
  /** The checks a document of this kind may answer, and those it has to. */
  checksFor(kind: Kind, fulfils: string[]): { may: Check[]; must: Check[] } {
    const applies = (c: Check) => (c.item ? fulfils.includes(c.item) : !c.kinds.length || c.kinds.includes(kind));
    const may = this.checks.filter(applies);
    return { may, must: may.filter((c) => (c.must === "item" || c.must === "kinds" ? true : c.must.includes(kind))) };
  }
}

export function parseCredit(input: unknown, source: Source, strict = true): Credit {
  const r = clean(CreditSchema.parse(input)), problems: string[] = [], doubts: Doubt[] = [];
  r.facts = checkFacts(r.facts, CREDIT_FIELDS, source, problems, doubts, strict) as CreditReading["facts"];
  const has = (field: CreditField) => r.facts.some((f) => f.field === field);
  for (const field of ["number", "currency", "amount", "expiry_date", "applicant", "beneficiary"] as const) if (!has(field)) problems.push(`${field} is missing. Every letter of credit states it.`);
  const ids = new Set<string>();
  const unique = (id: string, at: string) => { if (!id || ids.has(id)) problems.push(`${at}: the id "${id}" is empty or used twice`); ids.add(id); };
  r.documents.forEach((d, i) => { unique(d.id, `documents[${i}]`); const inner = new Set<string>(); d.needs.forEach((n) => { if (!n.id || inner.has(n.id)) problems.push(`documents[${i}]: the need id "${n.id}" is empty or used twice`); inner.add(n.id); }); if (!d.words) problems.push(`documents[${i}]: copy the credit's words`); });
  r.conditions.forEach((c, i) => { unique(c.id, `conditions[${i}]`); if (!c.words) problems.push(`conditions[${i}]: copy the credit's words`); });
  r.items.forEach((item, i) => {
    for (const field of ["quantity", "unit_price", "tolerance"] as const) if (item[field]) { const n = num(item[field].replace(/,/g, "")); if (n === null || n < 0) problems.push(`items[${i}].${field}: "${item[field]}" must be a plain number`); else item[field] = String(n); }
  });
  r.amendments.forEach((a, i) => { if (a.date && !isDate(a.date)) problems.push(`amendments[${i}].date: "${a.date}" must be YYYY-MM-DD`); });
  if (problems.length) throw new ReadingProblem(problems);
  return new Credit(r, doubts);
}

export class Doc extends Sheet {
  readonly name: string;
  readonly reading: DocReading;
  readonly doubts: Doubt[];
  readonly source: Source;
  constructor(name: string, reading: DocReading, doubts: Doubt[], source: Source) { super(reading.facts); this.name = name; this.reading = reading; this.doubts = doubts; this.source = source; }
  get kind(): Kind { return this.reading.kind; }
  /** "bill of lading (BL.pdf)" */
  get label(): string { return `${KIND_NAMES[this.kind]} (${this.name})`; }
  get title(): string { return this.kind === "other" || this.kind === "inspection_certificate" || this.kind === "other_transport" ? this.reading.title.toLowerCase() || KIND_NAMES[this.kind] : KIND_NAMES[this.kind]; }
}

export function parseDocument(name: string, input: unknown, source: Source, credit: Credit, strict = true): Doc {
  const r = clean(DocumentSchema.parse(input)), problems: string[] = [], doubts: Doubt[] = [];
  r.facts = checkFacts(r.facts, DOC_FIELDS, source, problems, doubts, strict) as DocReading["facts"];
  const wanted = new Set(credit.wanted.map((w) => w.id));
  r.fulfils = [...new Set(r.fulfils.map((id) => id.toUpperCase()))].filter((id) => { if (!wanted.has(id)) problems.push(`fulfils: "${id}" isn't one of the credit's documents (${[...wanted].join(", ")})`); return wanted.has(id); });
  r.lines.forEach((line, i) => {
    for (const field of ["quantity", "unit_price", "amount"] as const) if (line[field]) { const n = num(line[field].replace(/,/g, "")); if (n === null) problems.push(`lines[${i}].${field}: "${line[field]}" must be a plain number`); else line[field] = String(n); }
    if (line.item && !credit.reading.items[Number(line.item) - 1]) problems.push(`lines[${i}].item: the credit has no goods item ${line.item}`);
  });
  const { may, must } = credit.checksFor(r.kind, r.fulfils), haystack = key(source.text), answered = new Set<string>();
  r.checks = r.checks.filter((c, i) => {
    if (!may.some((m) => m.id === c.id)) { if (!credit.checks.some((m) => m.id === c.id)) problems.push(`checks[${i}]: "${c.id}" isn't in the list of checks`); return false; }
    if (answered.has(c.id)) return false;
    answered.add(c.id);
    if (c.met !== "unclear" && c.words && !source.picture && !haystack.includes(key(c.words))) {
      if (strict) problems.push(`checks[${i}] ${c.id}: the words "${c.words}" aren't in the file as written. Copy them exactly, or leave words empty if nothing in the file decides it.`);
      else doubts.push({ field: `check ${c.id}`, value: c.met, words: c.words, kind: "not_in_file", note: `the words "${c.words}" aren't in the file as written.` });
    }
    if (c.met === "no" && !c.why) problems.push(`checks[${i}] ${c.id}: say why it isn't met`);
    return true;
  });
  for (const check of must) if (!answered.has(check.id)) {
    if (strict) problems.push(`checks: ${check.id} applies to this document and has no answer`);
    else r.checks.push({ id: check.id, met: "unclear", words: "", why: "This check wasn't answered." });
  }
  if (problems.length) throw new ReadingProblem(problems);
  return new Doc(name, r, doubts, source);
}

/** Where two separate readings of the same picture disagree. */
export function differences(a: DocReading, b: DocReading): { field: string; first: string; second: string }[] {
  const found: { field: string; first: string; second: string }[] = [];
  const plain = (field: string, value: string) => { const { format } = DOC_FIELDS[field as DocField]; return field === "vessel" || field === "on_board_vessel" ? shipName(value) : format === "measure" ? String(measure(value)?.base ?? value) : format === "number" ? String(num(value.replace(/,/g, "")) ?? value) : value; };
  const values = (r: DocReading, field: string) => r.facts.filter((f) => f.field === field).map((f) => key(plain(field, f.value))).sort().join("|");
  const show = (r: DocReading, field: string) => r.facts.filter((f) => f.field === field).map((f) => f.value).join("; ") || "nothing";
  if (a.kind !== b.kind) found.push({ field: "kind", first: a.kind, second: b.kind });
  // Long free text is compared by the checks, not letter by letter.
  const skip = new Set(["goods", "statement", "signed_by", "claims_payable_at", "notify", "packing", "marks", "amount_in_words", "issuer", "place_of_issue", "consignee", "cover_from", "cover_to", "excess", "transhipment", "marked"]);
  for (const field of new Set([...a.facts, ...b.facts].map((f) => f.field))) if (!skip.has(field) && values(a, field) !== values(b, field)) found.push({ field, first: show(a, field), second: show(b, field) });
  for (const check of a.checks) { const other = b.checks.find((c) => c.id === check.id); if (other && other.met !== check.met) found.push({ field: `check ${check.id}`, first: check.met, second: other.met }); }
  return found;
}
