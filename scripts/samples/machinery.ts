// A bottling line from Turkey to Mexico, CIF, in euros, with a draft payable 90 days after shipment.
// The credit was amended once: a later shipment date, a later expiry and another port of loading.
// Every company, bank, vessel and number here is made up.
import type { CreditReading } from "../../src/reading.ts";
import { Paper, type Sample } from "./paper.ts";

const LC = "BMG-CDI-26-001942";
const CREDIT_TEXT = `MT 700  ISSUE OF A DOCUMENTARY CREDIT
Sender:   BMGOMXM0XXX  BANCO MERCANTIL DEL GOLFO S.A., VERACRUZ
Receiver: AGTBTRI0XXX  AEGEAN TRADE BANK A.S., IZMIR

:27: 1/1
:40A: IRREVOCABLE
:20: ${LC}
:31C: 260814
:40E: UCP LATEST VERSION
:31D: 261211 TURKEY
:50: EMBOTELLADORA DEL GOLFO S.A. DE C.V.
AV. INDEPENDENCIA 1420
91700 VERACRUZ, VER., MEXICO
:59: EGE DOLUM MAKINA SANAYI A.S.
10032 SOKAK NO. 8, CIGLI ORGANIZE SANAYI BOLGESI
35620 IZMIR, TURKEY
:32B: EUR286400,00
:41D: AEGEAN TRADE BANK A.S., IZMIR
BY ACCEPTANCE
:42C: 90 DAYS AFTER BILL OF LADING DATE
:42D: AEGEAN TRADE BANK A.S., IZMIR
:43P: NOT ALLOWED
:43T: ALLOWED
:44E: IZMIR PORT, TURKEY
:44F: VERACRUZ, MEXICO
:44C: 261120
:45A: ONE (1) SET ROTARY FILLING AND CAPPING LINE MODEL RFC-24/8, CAPACITY 12,000 BOTTLES PER HOUR,
WITH STANDARD ACCESSORIES AND SPARE PARTS KIT, AS PER PROFORMA INVOICE NO. EDM-PI-2026-0388.
CIF VERACRUZ INCOTERMS 2020
:46A: 1. SIGNED COMMERCIAL INVOICE IN 3 ORIGINALS AND 2 COPIES.
2. PACKING LIST IN 3 ORIGINALS SHOWING GROSS WEIGHT, NET WEIGHT AND DIMENSIONS OF EACH PACKAGE.
3. FULL SET OF CLEAN ON BOARD BILLS OF LADING MADE OUT TO ORDER AND BLANK ENDORSED, MARKED FREIGHT PREPAID, NOTIFY APPLICANT.
4. INSURANCE POLICY OR CERTIFICATE ENDORSED IN BLANK FOR 110 PERCENT OF INVOICE VALUE, COVERING ALL RISKS, WAR AND STRIKES, FROM WAREHOUSE TO WAREHOUSE, CLAIMS PAYABLE IN MEXICO.
5. CERTIFICATE OF ORIGIN ISSUED BY A CHAMBER OF COMMERCE STATING THAT THE GOODS ARE OF TURKISH ORIGIN.
6. BENEFICIARY'S CERTIFICATE STATING THAT THE MACHINERY IS NEW, UNUSED AND MANUFACTURED IN 2026.
:47A: 1. ALL DOCUMENTS MUST BE ISSUED IN ENGLISH.
2. DRAFTS MUST BE MARKED DRAWN UNDER BANCO MERCANTIL DEL GOLFO S.A. CREDIT NO. ${LC}.
3. A DISCREPANCY FEE OF EUR 75.00 IS PAYABLE FOR EACH SET OF DISCREPANT DOCUMENTS.
:71D: ALL BANK CHARGES OUTSIDE MEXICO ARE FOR ACCOUNT OF THE BENEFICIARY.
:48: 21
:49: MAY ADD
:78: UPON RECEIPT OF COMPLYING DOCUMENTS WE SHALL COVER YOU AT MATURITY AS PER YOUR INSTRUCTIONS.
`;
const AMENDMENT_TEXT = `MT 707  AMENDMENT TO A DOCUMENTARY CREDIT
Sender:   BMGOMXM0XXX  BANCO MERCANTIL DEL GOLFO S.A., VERACRUZ
Receiver: AGTBTRI0XXX  AEGEAN TRADE BANK A.S., IZMIR

:27: 1/1
:20: ${LC}
:21: NONREF
:23: ${LC}
:31C: 260814
:26E: 01
:30: 261030
:22A: ISSU
:59: EGE DOLUM MAKINA SANAYI A.S.
35620 IZMIR, TURKEY
:31D: 270108 TURKEY
:44E: ALIAGA PORT, TURKEY
:44C: 261218
:72Z: ALL OTHER TERMS AND CONDITIONS REMAIN UNCHANGED.
`;

const f = (field: string, value: string, words: string) => ({ field, value, words }) as CreditReading["facts"][number];
const GOODS = "ONE (1) SET ROTARY FILLING AND CAPPING LINE MODEL RFC-24/8, CAPACITY 12,000 BOTTLES PER HOUR, WITH STANDARD ACCESSORIES AND SPARE PARTS KIT, AS PER PROFORMA INVOICE NO. EDM-PI-2026-0388. CIF VERACRUZ INCOTERMS 2020";
const CREDIT: CreditReading = {
  facts: [
    f("number", LC, `:20: ${LC}`), f("issue_date", "2026-08-14", ":31C: 260814"), f("rules", "UCP LATEST VERSION", "UCP LATEST VERSION"),
    f("expiry_date", "2027-01-08", ":31D: 270108 TURKEY"), f("expiry_place", "TURKEY", ":31D: 270108 TURKEY"), f("expiry_country", "TR", ":31D: 270108 TURKEY"),
    f("applicant", "EMBOTELLADORA DEL GOLFO S.A. DE C.V.", "EMBOTELLADORA DEL GOLFO S.A. DE C.V."), f("applicant_address", "AV. INDEPENDENCIA 1420, 91700 VERACRUZ, VER., MEXICO", "AV. INDEPENDENCIA 1420"), f("applicant_country", "MX", "91700 VERACRUZ, VER., MEXICO"),
    f("beneficiary", "EGE DOLUM MAKINA SANAYI A.S.", "EGE DOLUM MAKINA SANAYI A.S."), f("beneficiary_country", "TR", "35620 IZMIR, TURKEY"),
    f("issuing_bank", "BANCO MERCANTIL DEL GOLFO S.A.", "BANCO MERCANTIL DEL GOLFO S.A., VERACRUZ"), f("advising_bank", "AEGEAN TRADE BANK A.S.", "AEGEAN TRADE BANK A.S., IZMIR"),
    f("currency", "EUR", "EUR286400,00"), f("amount", "286400.00", "EUR286400,00"),
    f("available_with", "AEGEAN TRADE BANK A.S., IZMIR", ":41D: AEGEAN TRADE BANK A.S., IZMIR"), f("available_by", "acceptance", "BY ACCEPTANCE"),
    f("draft_tenor", "90 DAYS AFTER BILL OF LADING DATE", "90 DAYS AFTER BILL OF LADING DATE"), f("drawee", "AEGEAN TRADE BANK A.S.", ":42D: AEGEAN TRADE BANK A.S., IZMIR"),
    f("partial_shipments", "not allowed", ":43P: NOT ALLOWED"), f("transhipment", "allowed", ":43T: ALLOWED"),
    f("port_of_loading", "ALIAGA PORT, TURKEY", "ALIAGA PORT, TURKEY"), f("port_of_discharge", "VERACRUZ, MEXICO", ":44F: VERACRUZ, MEXICO"),
    f("latest_shipment_date", "2026-12-18", ":44C: 261218"), f("presentation_days", "21", ":48: 21"),
    f("goods", GOODS, "ONE (1) SET ROTARY FILLING AND CAPPING LINE MODEL RFC-24/8, CAPACITY 12,000 BOTTLES PER HOUR,"), f("trade_term", "CIF VERACRUZ INCOTERMS 2020", "CIF VERACRUZ INCOTERMS 2020"),
    f("origin", "TR", "STATING THAT THE GOODS ARE OF TURKISH ORIGIN"),
    f("insurance_percent", "110", "110 PERCENT OF INVOICE VALUE"), f("insurance_risk", "all_risks", "COVERING ALL RISKS, WAR AND STRIKES"), f("insurance_risk", "war", "COVERING ALL RISKS, WAR AND STRIKES"), f("insurance_risk", "strikes", "COVERING ALL RISKS, WAR AND STRIKES"),
    f("discrepancy_fee", "EUR 75.00", "A DISCREPANCY FEE OF EUR 75.00"), f("confirmation", "MAY ADD", ":49: MAY ADD"),
  ],
  items: [{ name: "ROTARY FILLING AND CAPPING LINE MODEL RFC-24/8", quantity: "1", unit: "SET", unit_price: "", tolerance: "", about: false }],
  documents: [
    { id: "46A-1", words: "SIGNED COMMERCIAL INVOICE IN 3 ORIGINALS AND 2 COPIES.", kind: "commercial_invoice", originals: "3", copies: "2", needs: [{ id: "a", words: "SIGNED", topic: "signed" }, { id: "b", words: "IN 3 ORIGINALS AND 2 COPIES", topic: "copies" }] },
    { id: "46A-2", words: "PACKING LIST IN 3 ORIGINALS SHOWING GROSS WEIGHT, NET WEIGHT AND DIMENSIONS OF EACH PACKAGE.", kind: "packing_list", originals: "3", copies: "", needs: [
      { id: "a", words: "IN 3 ORIGINALS", topic: "copies" }, { id: "b", words: "SHOWING GROSS WEIGHT, NET WEIGHT AND DIMENSIONS OF EACH PACKAGE", topic: "other" }] },
    { id: "46A-3", words: "FULL SET OF CLEAN ON BOARD BILLS OF LADING MADE OUT TO ORDER AND BLANK ENDORSED, MARKED FREIGHT PREPAID, NOTIFY APPLICANT.", kind: "bill_of_lading", originals: "FULL SET", copies: "", needs: [
      { id: "a", words: "FULL SET", topic: "copies" }, { id: "b", words: "CLEAN ON BOARD", topic: "clean_on_board" }, { id: "c", words: "MADE OUT TO ORDER", topic: "other" }, { id: "d", words: "BLANK ENDORSED", topic: "endorsed" },
      { id: "e", words: "MARKED FREIGHT PREPAID", topic: "other" }, { id: "f", words: "NOTIFY APPLICANT", topic: "other" }] },
    { id: "46A-4", words: "INSURANCE POLICY OR CERTIFICATE ENDORSED IN BLANK FOR 110 PERCENT OF INVOICE VALUE, COVERING ALL RISKS, WAR AND STRIKES, FROM WAREHOUSE TO WAREHOUSE, CLAIMS PAYABLE IN MEXICO.", kind: "insurance", originals: "", copies: "", needs: [
      { id: "a", words: "ENDORSED IN BLANK", topic: "endorsed" }, { id: "b", words: "FOR 110 PERCENT OF INVOICE VALUE", topic: "insurance_amount" }, { id: "c", words: "COVERING ALL RISKS, WAR AND STRIKES", topic: "insurance_risks" },
      { id: "d", words: "FROM WAREHOUSE TO WAREHOUSE", topic: "other" }, { id: "e", words: "CLAIMS PAYABLE IN MEXICO", topic: "other" }] },
    { id: "46A-5", words: "CERTIFICATE OF ORIGIN ISSUED BY A CHAMBER OF COMMERCE STATING THAT THE GOODS ARE OF TURKISH ORIGIN.", kind: "certificate_of_origin", originals: "", copies: "", needs: [
      { id: "a", words: "ISSUED BY A CHAMBER OF COMMERCE", topic: "other" }, { id: "b", words: "STATING THAT THE GOODS ARE OF TURKISH ORIGIN", topic: "other" }] },
    { id: "46A-6", words: "BENEFICIARY'S CERTIFICATE STATING THAT THE MACHINERY IS NEW, UNUSED AND MANUFACTURED IN 2026.", kind: "beneficiary_certificate", originals: "", copies: "", needs: [{ id: "a", words: "STATING THAT THE MACHINERY IS NEW, UNUSED AND MANUFACTURED IN 2026", topic: "other" }] },
  ],
  conditions: [
    { id: "47A-1", words: "ALL DOCUMENTS MUST BE ISSUED IN ENGLISH.", about: "documents", applies_to: [] },
    { id: "47A-2", words: `DRAFTS MUST BE MARKED DRAWN UNDER BANCO MERCANTIL DEL GOLFO S.A. CREDIT NO. ${LC}.`, about: "documents", applies_to: ["draft"] },
    { id: "47A-3", words: "A DISCREPANCY FEE OF EUR 75.00 IS PAYABLE FOR EACH SET OF DISCREPANT DOCUMENTS.", about: "bank", applies_to: [] },
  ],
  concerns: [],
  amendments: [{ number: "1", date: "2026-10-30", changes: "Expiry moved from 11 December 2026 to 8 January 2027, latest shipment from 20 November to 18 December 2026, and the port of loading changed from Izmir to Aliaga." }],
  unclear: [], text_aimed_at_software: [],
};

const SELLER = { name: "EGE DOLUM MAKINA SANAYI A.S.", lines: ["10032 Sokak No. 8, Cigli Organize Sanayi Bolgesi", "35620 Izmir, Turkey", "export@egedolum.example"] };
const BUYER = "EMBOTELLADORA DEL GOLFO S.A. DE C.V.", ISSUER = "BANCO MERCANTIL DEL GOLFO S.A.", ACCEPTOR = "AEGEAN TRADE BANK A.S.", SIGNER = "Selin Aydemir, Export Sales Manager";
const REFS = `L/C No. ${LC} dated 14 August 2026`, LINE = "ONE (1) SET ROTARY FILLING AND CAPPING LINE MODEL RFC-24/8, CAPACITY 12,000 BOTTLES PER HOUR, WITH STANDARD ACCESSORIES AND SPARE PARTS KIT, AS PER PROFORMA INVOICE NO. EDM-PI-2026-0388";
const money = (value: number, currency = "EUR") => `${currency} ${value.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, n = (value: number) => value.toLocaleString("en-US");

type V = { part: boolean; port: string; tenor: string; drawee: string; insuredIn: string };
const CLEAN: V = { part: false, port: "Aliaga", tenor: "90 DAYS AFTER BILL OF LADING DATE", drawee: ACCEPTOR, insuredIn: "EUR" };

function papers(change: Partial<V>): Paper[] {
  const v = { ...CLEAN, ...change };
  const value = v.part ? 214800 : 286400, packages = v.part ? 6 : 9, gross = v.part ? 13980 : 18450, net = v.part ? 12800 : 16900, volume = v.part ? "68.08" : "92.70";
  const words = v.part ? "EUROS TWO HUNDRED FOURTEEN THOUSAND EIGHT HUNDRED ONLY" : "EUROS TWO HUNDRED EIGHTY SIX THOUSAND FOUR HUNDRED ONLY";
  const sight = /SIGHT/.test(v.tenor), tenorLine = sight ? "AT SIGHT" : `AT ${v.tenor} (BILL OF LADING DATED 14 DECEMBER 2026)`;
  const marked = `Drawn under ${ISSUER} Credit No. ${LC} dated 14 August 2026.`;

  const draft = new Paper("draft.pdf", "draft", ["DRAFT"], "Bill of Exchange", SELLER, { said: [["drawer", SELLER.name]] })
    .box("No.", "EDM/BE/2026/117", ["number", "EDM/BE/2026/117"]).box("Place and date", "Izmir, 16 December 2026", ["date", "2026-12-16"], ["place_of_issue", "Izmir"])
    .box("For", money(value), ["currency", "EUR"], ["amount", value.toFixed(2)]).box("Tenor", tenorLine, ["tenor", tenorLine])
    .text(`${sight ? "At sight" : `At ${v.tenor.toLowerCase()}`} of this sole Bill of Exchange pay to the order of ${ACCEPTOR} the sum of`, ["payee", ACCEPTOR, `pay to the order of ${ACCEPTOR} the sum of`])
    .text(words, ["amount_in_words", words])
    .text(marked, ["credit_number", LC, marked], ["credit_date", "2026-08-14", marked])
    .wide("To", v.drawee === ACCEPTOR ? [ACCEPTOR, "Izmir, Turkey"] : [v.drawee, "Veracruz, Mexico"], ["drawee", v.drawee])
    .sign(`For and on behalf of ${SELLER.name}`, SIGNER, true, ["signed_by", SIGNER]);
  if (sight) draft.answer("TENOR", "no", "AT SIGHT", "The draft is drawn at sight. The credit calls for drafts at 90 days after the bill of lading date.");

  const described = v.part ? `ROTARY FILLING AND CAPPING LINE MODEL RFC-24/8. PART SHIPMENT 1 OF 2: FILLING MONOBLOCK ONLY. CAPPING UNIT AND SPARE PARTS KIT TO FOLLOW BY SEPARATE SHIPMENT. AS PER PROFORMA INVOICE NO. EDM-PI-2026-0388` : LINE;
  const invoice = new Paper("commercial-invoice.pdf", "commercial_invoice", ["46A-1"], "Commercial Invoice", SELLER, { said: [["seller", SELLER.name], ["issuer", SELLER.name], ["seller_country", "TR", "35620 Izmir, Turkey"]] })
    .box("Invoice No.", "EDM-2026-1764", ["number", "EDM-2026-1764"]).box("Date", "10 December 2026", ["date", "2026-12-10"])
    .box("Buyer", [BUYER, "Av. Independencia 1420", "91700 Veracruz, Ver., Mexico"], ["buyer", BUYER], ["buyer_country", "MX", "91700 Veracruz, Ver., Mexico"])
    .box("Documentary credit", [REFS, `Issued by ${ISSUER}, Veracruz`], ["credit_number", LC], ["credit_date", "2026-08-14"])
    .box("Proforma invoice", "EDM-PI-2026-0388", ["contract_number", "EDM-PI-2026-0388"]).box("Terms of delivery", "CIF VERACRUZ INCOTERMS 2020", ["trade_term", "CIF VERACRUZ INCOTERMS 2020"])
    .box("Shipment", `From ${v.port}, Turkey to Veracruz, Mexico per MV ADRIATIC HORIZON`, ["port_of_loading", `${v.port}, Turkey`], ["port_of_discharge", "Veracruz, Mexico"], ["vessel", "MV ADRIATIC HORIZON"]).box("Country of origin", "Turkey", ["origin", "TR"])
    .table(["Description of goods", "Quantity", "Amount"], [[described, v.part ? "1 SET (part)" : "1 SET", money(value)]], ["goods", described, described.split(". ")[0]!.slice(0, 60)])
    .box("Total CIF Veracruz", money(value), ["currency", "EUR"], ["amount", value.toFixed(2)]).box("Packing", `${packages} seaworthy wooden cases`, ["packages", `${packages} CASES`])
    .sign(`For and on behalf of ${SELLER.name}`, SIGNER, true, ["signed_by", SIGNER])
    .line("1", described, "1", "SET", "", String(value));
  if (v.part) invoice.answer("GOODS", "no", "PART SHIPMENT 1 OF 2: FILLING MONOBLOCK ONLY", "The invoice covers the filling monoblock only and says the capping unit and spare parts kit will follow. The credit calls for the whole line, and partial shipments aren't allowed.");

  const cases: string[][] = [["1", "Filling monoblock, lower frame", "4,850", "4,400", "420 x 230 x 240"], ["2", "Filling monoblock, upper turret", "3,620", "3,300", "380 x 230 x 210"], ["3", "Filling valves and bowl", "1,480", "1,350", "220 x 180 x 160"], ["4", "Infeed and discharge conveyors", "1,900", "1,750", "600 x 120 x 110"], ["5", "Control cabinet and operator panel", "1,130", "1,020", "210 x 110 x 220"], ["6", "Guards, doors and change parts", "1,000", "980", "240 x 200 x 150"],
    ["7", "Capping unit", "2,960", "2,700", "260 x 220 x 250"], ["8", "Cap elevator and sorter", "980", "900", "220 x 140 x 300"], ["9", "Spare parts kit and tools", "530", "500", "120 x 100 x 90"]];
  const packing = new Paper("packing-list.pdf", "packing_list", ["46A-2"], "Packing List", SELLER, { said: [["issuer", SELLER.name]] })
    .box("Packing list No.", "EDM-PL-2026-1764", ["number", "EDM-PL-2026-1764"]).box("Date", "10 December 2026", ["date", "2026-12-10"])
    .box("Invoice", "No. EDM-2026-1764 dated 10 December 2026", ["invoice_number", "EDM-2026-1764"], ["invoice_date", "2026-12-10"]).box("Documentary credit", REFS, ["credit_number", LC], ["credit_date", "2026-08-14"])
    .wide("Goods", "ROTARY FILLING AND CAPPING LINE MODEL RFC-24/8", ["goods", "ROTARY FILLING AND CAPPING LINE MODEL RFC-24/8"])
    .table(["Case", "Contents", "Gross weight (kg)", "Net weight (kg)", "Dimensions L x W x H (cm)"], cases.slice(0, packages))
    .box("Total packages", `${packages} WOODEN CASES`, ["packages", `${packages} CASES`]).box("Total volume", `${volume} CBM`, ["measurement", `${volume} CBM`])
    .box("Total gross weight", `${n(gross)} KGS`, ["gross_weight", `${gross} KGS`]).box("Total net weight", `${n(net)} KGS`, ["net_weight", `${net} KGS`])
    .box("Containers", "ADRU 620114-3, ADRU 620377-9", ["container", "ADRU 620114-3"], ["container", "ADRU 620377-9"]).box("Shipping marks", "EDG VERACRUZ / RFC-24/8 / CASE NO. 1-UP", ["marks", "EDG VERACRUZ / RFC-24/8 / CASE NO. 1-UP"])
    .sign(`For and on behalf of ${SELLER.name}`, SIGNER, true, ["signed_by", SIGNER]);

  const CARRIER = { name: "LEVANT ATLANTIC SHIPPING LINE A.S.", lines: ["Ocean bill of lading", "Port-to-port shipment"] };
  const port = v.port.toUpperCase();
  const bill = new Paper("bill-of-lading.pdf", "bill_of_lading", ["46A-3"], "Bill of Lading", CARRIER, { look: "bill", said: [["carrier", CARRIER.name]] })
    .box("B/L No.", "LASL-IZM-VER-0098214", ["number", "LASL-IZM-VER-0098214"]).box("Status", "ORIGINAL", ["marked", "ORIGINAL"])
    .box("Shipper", [SELLER.name, ...SELLER.lines.slice(0, 2)], ["shipper", SELLER.name]).box("Consignee", "TO ORDER", ["consignee", "TO ORDER"])
    .box("Notify party", [BUYER, "Av. Independencia 1420, 91700 Veracruz, Ver., Mexico"], ["notify", `${BUYER}, Av. Independencia 1420, 91700 Veracruz, Ver., Mexico`, BUYER]).box("Documentary credit", `L/C No. ${LC}`, ["credit_number", LC])
    .box("Ocean vessel / Voyage", "ADRIATIC HORIZON / 448W", ["vessel", "ADRIATIC HORIZON"], ["voyage", "448W"]).box("Port of loading", `${v.port}, Turkey`, ["port_of_loading", `${v.port}, Turkey`])
    .box("Port of discharge", "Veracruz, Mexico", ["port_of_discharge", "Veracruz, Mexico"]).box("Freight", "FREIGHT PREPAID", ["freight", "prepaid"])
    .table(["Marks and numbers", "Number and kind of packages, description of goods", "Gross weight", "Measurement"], [["EDG VERACRUZ\nRFC-24/8\nCASE NO. 1-UP", `${packages} WOODEN CASES said to contain BOTTLE FILLING MACHINERY\nContainers: ADRU 620114-3, ADRU 620377-9`, `${n(gross)} KGS`, `${volume} CBM`]],
      ["goods", `${packages} WOODEN CASES said to contain BOTTLE FILLING MACHINERY`, `${packages} WOODEN CASES said to contain BOTTLE FILLING MACHINERY`], ["packages", `${packages} CASES`, `${packages} WOODEN CASES said to contain BOTTLE FILLING MACHINERY`],
      ["gross_weight", `${gross} KGS`, `${n(gross)} KGS`], ["measurement", `${volume} CBM`, `${volume} CBM`], ["container", "ADRU 620114-3", "ADRU 620114-3"], ["container", "ADRU 620377-9", "ADRU 620377-9"])
    .box("Number of original bills of lading", "3/3", ["originals_issued", "3"]).box("Place and date of issue", "Izmir, 14 DEC 2026", ["date", "2026-12-14"], ["place_of_issue", "Izmir"])
    .stamp(["LADEN ON BOARD THE VESSEL", `ADRIATIC HORIZON AT ${port}`, "14 DEC 2026"], ["on_board_date", "2026-12-14", "14 DEC 2026"], ["on_board_vessel", "ADRIATIC HORIZON", `ADRIATIC HORIZON AT ${port}`], ["on_board_port", port, `ADRIATIC HORIZON AT ${port}`])
    .small("SHIPPED on board the vessel named above in apparent good order and condition, unless otherwise stated, the goods described above, for carriage to the port of discharge, subject to the terms on the reverse.", ["shipment_wording", "shipped", "SHIPPED on board the vessel named above in apparent good order and condition"])
    .sign("Signed by the carrier", "LEVANT ATLANTIC SHIPPING LINE A.S., as carrier", true, ["signed_by", "LEVANT ATLANTIC SHIPPING LINE A.S., as carrier"], ["signed_as", "carrier"]);
  if (v.port !== CLEAN.port) bill.answer("LOADING", "no", `${v.port}, Turkey`, `The bill shows loading at ${v.port}. The credit, as amended, calls for Aliaga.`);

  const INSURER = { name: "ANATOLIA MARINE SIGORTA A.S.", lines: ["Cargo underwriting", "Cumhuriyet Bulvari 212, Alsancak, 35220 Izmir, Turkey"] };
  const insured = v.insuredIn === "EUR" ? money(value * 1.1) : money(Math.ceil((value * 1.1 * 1.12) / 1000) * 1000, v.insuredIn);
  const insuredValue = v.insuredIn === "EUR" ? (value * 1.1).toFixed(2) : (Math.ceil((value * 1.1 * 1.12) / 1000) * 1000).toFixed(2);
  const insurance = new Paper("insurance-policy.pdf", "insurance", ["46A-4"], "Marine Cargo Insurance Policy", INSURER, { said: [["issuer", INSURER.name], ["insurance_type", "policy", "Marine Cargo Insurance Policy"]] })
    .box("Policy No.", "AMS/CARGO/26/40071", ["number", "AMS/CARGO/26/40071"]).box("Place and date of issue", "Izmir, 11 December 2026", ["date", "2026-12-11"], ["place_of_issue", "Izmir"])
    .box("The insured", SELLER.name, ["insured", SELLER.name]).box("Sum insured", insured, ["sum_insured", insuredValue], ["currency", v.insuredIn])
    .box("Vessel", "MV ADRIATIC HORIZON, voyage 448W", ["vessel", "MV ADRIATIC HORIZON"], ["voyage", "448W"]).box("Documentary credit", `L/C No. ${LC}`, ["credit_number", LC])
    .wide("Voyage insured", "Warehouse to warehouse: from the seller's warehouse at Izmir, Turkey to the buyer's warehouse at Veracruz, Mexico", ["cover_from", "the seller's warehouse at Izmir, Turkey"], ["cover_to", "the buyer's warehouse at Veracruz, Mexico"])
    .wide("Subject matter insured", `${packages} WOODEN CASES ROTARY FILLING AND CAPPING LINE MODEL RFC-24/8, invoice No. EDM-2026-1764`, ["goods", `${packages} WOODEN CASES ROTARY FILLING AND CAPPING LINE MODEL RFC-24/8`], ["packages", `${packages} CASES`], ["invoice_number", "EDM-2026-1764"])
    .wide("Conditions", ["Institute Cargo Clauses (A) 1.1.2009", "Institute War Clauses (Cargo) 1.1.2009", "Institute Strikes Clauses (Cargo) 1.1.2009"], ["risk", "icc_a", "Institute Cargo Clauses (A) 1.1.2009"], ["risk", "war", "Institute War Clauses (Cargo) 1.1.2009"], ["risk", "strikes", "Institute Strikes Clauses (Cargo) 1.1.2009"])
    .box("Claims payable at", `Veracruz, Mexico, in ${v.insuredIn}, through Ajustadores del Golfo S.C.`, ["claims_payable_at", `Veracruz, Mexico, in ${v.insuredIn}`]).box("Originals issued", "1 (one)", ["originals_issued", "1"])
    .sign(`For ${INSURER.name}`, "Authorised signatory, Cargo Underwriting", true, ["signed_by", "Authorised signatory, Cargo Underwriting"]);

  const CHAMBER = { name: "WESTERN ANATOLIA CHAMBER OF COMMERCE", lines: ["Foreign trade documents office", "Ataturk Caddesi 126, 35210 Izmir, Turkey"] };
  const originates = "We certify that the goods described above are of Turkish origin.";
  const origin = new Paper("certificate-of-origin.pdf", "certificate_of_origin", ["46A-5"], "Certificate of Origin", CHAMBER, { said: [["issuer", CHAMBER.name]] })
    .box("Certificate No.", "WACC-2026-E-077412", ["number", "WACC-2026-E-077412"]).box("Country of origin", "TURKEY", ["origin", "TR"])
    .box("Exporter", [SELLER.name, ...SELLER.lines.slice(0, 2)], ["shipper", SELLER.name]).box("Consignee", [BUYER, "Veracruz, Mexico"], ["consignee", BUYER])
    .box("Documentary credit", `L/C No. ${LC}`, ["credit_number", LC]).box("Invoice", "No. EDM-2026-1764 dated 10 December 2026", ["invoice_number", "EDM-2026-1764"], ["invoice_date", "2026-12-10"])
    .wide("Goods", "ROTARY FILLING AND CAPPING LINE MODEL RFC-24/8 (bottle filling machinery)", ["goods", "ROTARY FILLING AND CAPPING LINE MODEL RFC-24/8 (bottle filling machinery)"])
    .text(originates, ["statement", originates])
    .box("Place and date", "Izmir, 15 December 2026", ["date", "2026-12-15"], ["place_of_issue", "Izmir"])
    .sign("Stamp and signature", "Western Anatolia Chamber of Commerce", true, ["signed_by", "Western Anatolia Chamber of Commerce"]);

  const brandNew = "We hereby certify that the machinery shipped under the above credit is new, unused and manufactured in 2026.";
  const certificate = new Paper("beneficiary-certificate.pdf", "beneficiary_certificate", ["46A-6"], "Beneficiary's Certificate", SELLER, { look: "letter", said: [["issuer", SELLER.name]] })
    .text("Date: 15 December 2026", ["date", "2026-12-15"]).text(`Re: ${REFS}, issued by ${ISSUER}, Veracruz`, ["credit_number", LC], ["credit_date", "2026-08-14"])
    .text("Invoice No. EDM-2026-1764. ROTARY FILLING AND CAPPING LINE MODEL RFC-24/8.", ["invoice_number", "EDM-2026-1764"], ["goods", "ROTARY FILLING AND CAPPING LINE MODEL RFC-24/8"])
    .text(brandNew, ["statement", brandNew])
    .sign(`For and on behalf of ${SELLER.name}`, SIGNER, true, ["signed_by", SIGNER]);

  return [draft, invoice, packing, bill, insurance, origin, certificate];
}

const credit = { files: [{ name: "MT700-letter-of-credit.txt", text: CREDIT_TEXT }, { name: "MT707-amendment-1.txt", text: AMENDMENT_TEXT }], reading: CREDIT };
export const MACHINERY: Sample[] = [
  {
    name: "machinery-1-clean", present: "2026-12-22", credit, papers: papers({}), expect: [],
    about: "Everything complies, but only under the amended credit: the goods shipped from Aliaga on 14 December, after the original latest shipment date. The credit asks for all risks, and the policy covers Institute Cargo Clauses (A), which a bank accepts.",
  },
  {
    name: "machinery-2-discrepancies", present: "2026-12-22", credit,
    papers: papers({ part: true, port: "Izmir", tenor: "AT SIGHT", drawee: ISSUER, insuredIn: "USD" }),
    expect: ["WRONG_TENOR@draft.pdf", "DRAFT_DRAWEE@draft.pdf", "SHORT_DRAWING@draft.pdf", "GOODS_DESCRIPTION@commercial-invoice.pdf", "WRONG_PORT@bill-of-lading.pdf", "WRONG_CURRENCY@insurance-policy.pdf"],
    about: "A sight draft on the wrong bank where the credit wants 90 days on the accepting bank, a part shipment where none is allowed, loading at the port the amendment replaced, and insurance in dollars under a euro credit.",
  },
];
