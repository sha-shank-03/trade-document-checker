// Knitwear from Bangladesh to the United Kingdom, FOB, goods counted in pieces. No draft and no insurance.
// Every company, bank, vessel and number here is made up.
import type { CreditReading } from "../../src/reading.ts";
import { Paper, type Sample } from "./paper.ts";

const LC = "ALB/ILC/26/07731", PO = "HF-PO-58214";
const CREDIT_TEXT = `MT 700  ISSUE OF A DOCUMENTARY CREDIT
FROM: ALMBGB20XXX  ALBION MERCANTILE BANK PLC, LONDON
TO:   DEXBBDD0XXX  DELTA EXPORT BANK LIMITED, DHAKA

:27:  1/1
:40A: IRREVOCABLE
:20:  ${LC}
:31C: 260903
:40E: UCP LATEST VERSION
:31D: 261130 BANGLADESH
:50:  HARROWGATE & FINCH CLOTHING LIMITED
      40 CANAL WHARF, LEEDS LS11 5BB
      UNITED KINGDOM
:59:  RUPSHA RIVERSIDE KNITWEARS LTD.
      PLOT 114, SAVAR EXPORT ZONE EXTENSION
      DHAKA 1349, BANGLADESH
:32B: USD110700,00
:41D: ANY BANK IN BANGLADESH
      BY NEGOTIATION
:43P: NOT ALLOWED
:43T: ALLOWED
:44E: CHATTOGRAM SEA PORT, BANGLADESH
:44F: FELIXSTOWE, UNITED KINGDOM
:44C: 261105
:45A: READYMADE GARMENTS AS PER PURCHASE ORDER NO. ${PO}:
      STYLE M-4410 MENS 100 PCT COTTON KNITTED T-SHIRT, 18,000 PCS AT USD 3.20 PER PC
      STYLE L-2207 LADIES 95 PCT COTTON 5 PCT ELASTANE KNITTED LEGGINGS, 12,000 PCS AT USD 4.425 PER PC
      FOB CHATTOGRAM INCOTERMS 2020
:46A: 1. SIGNED COMMERCIAL INVOICE IN QUADRUPLICATE CERTIFYING THAT THE GOODS ARE OF BANGLADESH ORIGIN.
      2. PACKING LIST IN TRIPLICATE SHOWING QUANTITY, GROSS WEIGHT AND NET WEIGHT OF EACH STYLE.
      3. FULL SET OF CLEAN SHIPPED ON BOARD OCEAN BILLS OF LADING MADE OUT TO THE ORDER OF ALBION MERCANTILE BANK PLC, MARKED FREIGHT COLLECT AND NOTIFY APPLICANT.
      4. CERTIFICATE OF ORIGIN ISSUED BY A CHAMBER OF COMMERCE IN BANGLADESH.
      5. INSPECTION CERTIFICATE ISSUED AND SIGNED BY STERLING SOURCING SERVICES LIMITED, DHAKA, THE APPLICANT'S NOMINATED AGENT, STATING THAT THE GOODS HAVE BEEN INSPECTED AND FOUND IN ORDER.
      6. BENEFICIARY'S CERTIFICATE STATING THAT ONE SET OF COPY DOCUMENTS HAS BEEN SENT TO THE APPLICANT BY EMAIL WITHIN 3 DAYS AFTER SHIPMENT.
:47A: 1. ALL DOCUMENTS MUST SHOW THIS CREDIT NUMBER AND PURCHASE ORDER NO. ${PO}.
      2. DOCUMENTS DATED BEFORE THE DATE OF ISSUE OF THIS CREDIT ARE NOT ACCEPTABLE.
      3. A DISCREPANCY FEE OF USD 85.00 WILL BE DEDUCTED FROM THE PROCEEDS OF EACH DISCREPANT PRESENTATION.
:71D: ALL CHARGES OUTSIDE THE UNITED KINGDOM ARE FOR THE BENEFICIARY'S ACCOUNT.
:48:  15
:49:  WITHOUT
:78:  PLEASE FORWARD ALL DOCUMENTS TO US BY COURIER IN ONE LOT.
`;

const f = (field: string, value: string, words: string) => ({ field, value, words }) as CreditReading["facts"][number];
const GOODS = `READYMADE GARMENTS AS PER PURCHASE ORDER NO. ${PO}: STYLE M-4410 MENS 100 PCT COTTON KNITTED T-SHIRT, 18,000 PCS AT USD 3.20 PER PC STYLE L-2207 LADIES 95 PCT COTTON 5 PCT ELASTANE KNITTED LEGGINGS, 12,000 PCS AT USD 4.425 PER PC FOB CHATTOGRAM INCOTERMS 2020`;
const AGENT = "INSPECTION CERTIFICATE ISSUED AND SIGNED BY STERLING SOURCING SERVICES LIMITED, DHAKA, THE APPLICANT'S NOMINATED AGENT, STATING THAT THE GOODS HAVE BEEN INSPECTED AND FOUND IN ORDER.";
const CREDIT: CreditReading = {
  facts: [
    f("number", LC, LC), f("issue_date", "2026-09-03", ":31C: 260903"), f("rules", "UCP LATEST VERSION", "UCP LATEST VERSION"),
    f("expiry_date", "2026-11-30", "261130 BANGLADESH"), f("expiry_place", "BANGLADESH", "261130 BANGLADESH"), f("expiry_country", "BD", "261130 BANGLADESH"),
    f("applicant", "HARROWGATE & FINCH CLOTHING LIMITED", "HARROWGATE & FINCH CLOTHING LIMITED"), f("applicant_address", "40 CANAL WHARF, LEEDS LS11 5BB, UNITED KINGDOM", "40 CANAL WHARF, LEEDS LS11 5BB"), f("applicant_country", "GB", "UNITED KINGDOM"),
    f("beneficiary", "RUPSHA RIVERSIDE KNITWEARS LTD.", "RUPSHA RIVERSIDE KNITWEARS LTD."), f("beneficiary_country", "BD", "DHAKA 1349, BANGLADESH"),
    f("issuing_bank", "ALBION MERCANTILE BANK PLC", "ALBION MERCANTILE BANK PLC, LONDON"), f("advising_bank", "DELTA EXPORT BANK LIMITED", "DELTA EXPORT BANK LIMITED, DHAKA"),
    f("currency", "USD", "USD110700,00"), f("amount", "110700.00", "USD110700,00"),
    f("available_with", "ANY BANK IN BANGLADESH", "ANY BANK IN BANGLADESH"), f("available_by", "negotiation", "BY NEGOTIATION"),
    f("partial_shipments", "not allowed", ":43P: NOT ALLOWED"), f("transhipment", "allowed", ":43T: ALLOWED"),
    f("port_of_loading", "CHATTOGRAM SEA PORT, BANGLADESH", "CHATTOGRAM SEA PORT, BANGLADESH"), f("port_of_discharge", "FELIXSTOWE, UNITED KINGDOM", "FELIXSTOWE, UNITED KINGDOM"),
    f("latest_shipment_date", "2026-11-05", ":44C: 261105"), f("presentation_days", "15", ":48: 15"),
    f("goods", GOODS, `READYMADE GARMENTS AS PER PURCHASE ORDER NO. ${PO}:`), f("trade_term", "FOB CHATTOGRAM INCOTERMS 2020", "FOB CHATTOGRAM INCOTERMS 2020"),
    f("discrepancy_fee", "USD 85.00", "A DISCREPANCY FEE OF USD 85.00"), f("confirmation", "WITHOUT", ":49: WITHOUT"),
  ],
  items: [
    { name: "STYLE M-4410 MENS 100 PCT COTTON KNITTED T-SHIRT", quantity: "18000", unit: "PCS", unit_price: "3.2", tolerance: "", about: false },
    { name: "STYLE L-2207 LADIES 95 PCT COTTON 5 PCT ELASTANE KNITTED LEGGINGS", quantity: "12000", unit: "PCS", unit_price: "4.425", tolerance: "", about: false },
  ],
  documents: [
    { id: "46A-1", words: "SIGNED COMMERCIAL INVOICE IN QUADRUPLICATE CERTIFYING THAT THE GOODS ARE OF BANGLADESH ORIGIN.", kind: "commercial_invoice", originals: "", copies: "4", needs: [
      { id: "a", words: "SIGNED", topic: "signed" }, { id: "b", words: "IN QUADRUPLICATE", topic: "copies" }, { id: "c", words: "CERTIFYING THAT THE GOODS ARE OF BANGLADESH ORIGIN", topic: "other" }] },
    { id: "46A-2", words: "PACKING LIST IN TRIPLICATE SHOWING QUANTITY, GROSS WEIGHT AND NET WEIGHT OF EACH STYLE.", kind: "packing_list", originals: "", copies: "3", needs: [
      { id: "a", words: "IN TRIPLICATE", topic: "copies" }, { id: "b", words: "SHOWING QUANTITY, GROSS WEIGHT AND NET WEIGHT OF EACH STYLE", topic: "other" }] },
    { id: "46A-3", words: "FULL SET OF CLEAN SHIPPED ON BOARD OCEAN BILLS OF LADING MADE OUT TO THE ORDER OF ALBION MERCANTILE BANK PLC, MARKED FREIGHT COLLECT AND NOTIFY APPLICANT.", kind: "bill_of_lading", originals: "FULL SET", copies: "", needs: [
      { id: "a", words: "FULL SET", topic: "copies" }, { id: "b", words: "CLEAN SHIPPED ON BOARD", topic: "clean_on_board" }, { id: "c", words: "MADE OUT TO THE ORDER OF ALBION MERCANTILE BANK PLC", topic: "other" },
      { id: "d", words: "MARKED FREIGHT COLLECT", topic: "other" }, { id: "e", words: "NOTIFY APPLICANT", topic: "other" }] },
    { id: "46A-4", words: "CERTIFICATE OF ORIGIN ISSUED BY A CHAMBER OF COMMERCE IN BANGLADESH.", kind: "certificate_of_origin", originals: "", copies: "", needs: [{ id: "a", words: "ISSUED BY A CHAMBER OF COMMERCE IN BANGLADESH", topic: "other" }] },
    { id: "46A-5", words: AGENT, kind: "inspection_certificate", originals: "", copies: "", needs: [
      { id: "a", words: "ISSUED AND SIGNED BY STERLING SOURCING SERVICES LIMITED, DHAKA, THE APPLICANT'S NOMINATED AGENT", topic: "other" }, { id: "b", words: "STATING THAT THE GOODS HAVE BEEN INSPECTED AND FOUND IN ORDER", topic: "other" }] },
    { id: "46A-6", words: "BENEFICIARY'S CERTIFICATE STATING THAT ONE SET OF COPY DOCUMENTS HAS BEEN SENT TO THE APPLICANT BY EMAIL WITHIN 3 DAYS AFTER SHIPMENT.", kind: "beneficiary_certificate", originals: "", copies: "", needs: [
      { id: "a", words: "STATING THAT ONE SET OF COPY DOCUMENTS HAS BEEN SENT TO THE APPLICANT BY EMAIL WITHIN 3 DAYS AFTER SHIPMENT", topic: "other" }] },
  ],
  conditions: [
    { id: "47A-1", words: `ALL DOCUMENTS MUST SHOW THIS CREDIT NUMBER AND PURCHASE ORDER NO. ${PO}.`, about: "documents", applies_to: [] },
    { id: "47A-2", words: "DOCUMENTS DATED BEFORE THE DATE OF ISSUE OF THIS CREDIT ARE NOT ACCEPTABLE.", about: "documents", applies_to: [] },
    { id: "47A-3", words: "A DISCREPANCY FEE OF USD 85.00 WILL BE DEDUCTED FROM THE PROCEEDS OF EACH DISCREPANT PRESENTATION.", about: "bank", applies_to: [] },
  ],
  concerns: [{ words: "INSPECTION CERTIFICATE ISSUED AND SIGNED BY STERLING SOURCING SERVICES LIMITED, DHAKA, THE APPLICANT'S NOMINATED AGENT", why: "This certificate has to come from the buyer's own agent. If the agent is slow or declines to issue it, you can't present complying documents, however well you perform." }],
  amendments: [], unclear: [], text_aimed_at_software: [],
};

const SELLER = { name: "RUPSHA RIVERSIDE KNITWEARS LTD.", lines: ["Plot 114, Savar Export Zone Extension", "Dhaka 1349, Bangladesh", "commercial@rupshaknit.example"] };
const BUYER = "HARROWGATE AND FINCH CLOTHING LTD", BANK = "ALBION MERCANTILE BANK PLC", SIGNER = "Md. Tanvir Rahman, Manager (Commercial)";
const REFS = `L/C No. ${LC} dated 03 September 2026`, ORDER = `Purchase Order No. ${PO}`;
const n = (value: number) => value.toLocaleString("en-US");

type V = { shirts: number; order: boolean; consignee: string; inspector: string; certificate: boolean };
const CLEAN: V = { shirts: 18000, order: true, consignee: `TO THE ORDER OF ${BANK}`, inspector: "STERLING SOURCING SERVICES LIMITED", certificate: true };

function papers(change: Partial<V>): Paper[] {
  const v = { ...CLEAN, ...change };
  const shirtCartons = v.shirts / 30, cartons = shirtCartons + 400, shirtGross = shirtCartons * 7.4, shirtNet = shirtCartons * 6.5, gross = shirtGross + 2760, net = shirtNet + 2400;
  const shirtValue = v.shirts * 3.2, total = shirtValue + 53100, pieces = v.shirts + 12000, money = (value: number) => `USD ${value.toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
  const SHIRT = "STYLE M-4410 MENS 100 PCT COTTON KNITTED T-SHIRT", LEGGINGS = "STYLE L-2207 LADIES 95 PCT COTTON 5 PCT ELASTANE KNITTED LEGGINGS";

  const certifies = "WE CERTIFY THAT THE GOODS ARE OF BANGLADESH ORIGIN.";
  const invoice = new Paper("commercial-invoice.pdf", "commercial_invoice", ["46A-1"], "Commercial Invoice", SELLER, { said: [["seller", SELLER.name], ["issuer", SELLER.name], ["seller_country", "BD", "Dhaka 1349, Bangladesh"]] })
    .box("Invoice No.", "RRK/EXP/2026/0914", ["number", "RRK/EXP/2026/0914"]).box("Date", "26 October 2026", ["date", "2026-10-26"])
    .box("Buyer", [BUYER, "40 Canal Wharf, Leeds LS11 5BB", "United Kingdom"], ["buyer", BUYER], ["buyer_country", "GB", "United Kingdom"])
    .box("Documentary credit", [REFS, `Issued by ${BANK}, London`], ["credit_number", LC], ["credit_date", "2026-09-03"])
    .box("Buyer's order", ORDER, ["contract_number", PO]).box("Terms of delivery", "FOB CHATTOGRAM INCOTERMS 2020", ["trade_term", "FOB CHATTOGRAM INCOTERMS 2020"])
    .box("Port of loading", "Chattogram, Bangladesh", ["port_of_loading", "Chattogram, Bangladesh"]).box("Port of discharge", "Felixstowe, United Kingdom", ["port_of_discharge", "Felixstowe, United Kingdom"])
    .wide("Description", `READYMADE GARMENTS AS PER PURCHASE ORDER NO. ${PO}`, ["goods", `READYMADE GARMENTS AS PER PURCHASE ORDER NO. ${PO}: ${SHIRT}; ${LEGGINGS}`])
    .table(["Goods", "Quantity", "Unit price", "Amount"], [[SHIRT, `${n(v.shirts)} PCS`, "USD 3.20 per pc", money(shirtValue)], [LEGGINGS, "12,000 PCS", "USD 4.425 per pc", "USD 53,100.00"]])
    .box("Total quantity", `${n(pieces)} PCS in ${n(cartons)} cartons`, ["quantity", `${pieces} PCS`], ["packages", `${cartons} CARTONS`])
    .box("Total FOB Chattogram", money(total), ["currency", "USD"], ["amount", total.toFixed(2)])
    .text(certifies, ["statement", certifies], ["origin", "BD"])
    .sign(`For ${SELLER.name}`, SIGNER, true, ["signed_by", SIGNER])
    .line("1", SHIRT, String(v.shirts), "PCS", "3.2", String(shirtValue)).line("2", LEGGINGS, "12000", "PCS", "4.425", "53100");

  const packing = new Paper("packing-list.pdf", "packing_list", ["46A-2"], "Packing List", SELLER, { said: [["issuer", SELLER.name]] })
    .box("Packing list No.", "RRK/PL/2026/0914", ["number", "RRK/PL/2026/0914"]).box("Date", "26 October 2026", ["date", "2026-10-26"])
    .box("Invoice", "No. RRK/EXP/2026/0914 dated 26 October 2026", ["invoice_number", "RRK/EXP/2026/0914"], ["invoice_date", "2026-10-26"]).box("Documentary credit", REFS, ["credit_number", LC], ["credit_date", "2026-09-03"]);
  if (v.order) packing.box("Buyer's order", ORDER, ["contract_number", PO]).box("Buyer", BUYER);
  else packing.wide("Buyer", BUYER);
  packing.wide("Goods", "READYMADE GARMENTS, 30 pieces to a carton", ["goods", "READYMADE GARMENTS, 30 pieces to a carton"])
    .table(["Style", "Cartons", "Quantity", "Net weight", "Gross weight"], [["M-4410 MENS KNITTED T-SHIRT", n(shirtCartons), `${n(v.shirts)} PCS`, `${n(shirtNet)} KGS`, `${n(shirtGross)} KGS`], ["L-2207 LADIES KNITTED LEGGINGS", "400", "12,000 PCS", "2,400 KGS", "2,760 KGS"]])
    .box("Total cartons", `${n(cartons)} CARTONS`, ["packages", `${cartons} CARTONS`]).box("Total quantity", `${n(pieces)} PCS`, ["quantity", `${pieces} PCS`])
    .box("Total net weight", `${n(net)} KGS`, ["net_weight", `${net} KGS`]).box("Total gross weight", `${n(gross)} KGS`, ["gross_weight", `${gross} KGS`])
    .box("Container / Seal", "MGLU 507331-8 / BD4471902", ["container", "MGLU 507331-8"], ["seal", "BD4471902"]).box("Shipping marks", "H&F / FELIXSTOWE / CTN 1-UP", ["marks", "H&F / FELIXSTOWE / CTN 1-UP"])
    .sign(`For ${SELLER.name}`, SIGNER, true, ["signed_by", SIGNER]);
  if (!v.order) packing.answer("47A-1", "no", "", `The packing list shows the credit number but not purchase order No. ${PO}, which the credit wants on every document.`);

  const CARRIER = { name: "BAY OF BENGAL CONTAINER LINES PTE. LTD.", lines: ["Carrier", "Bill of lading for port-to-port or combined transport"] };
  const straight = !/ORDER/.test(v.consignee);
  const bill = new Paper("bill-of-lading.pdf", "bill_of_lading", ["46A-3"], "Bill of Lading", CARRIER, { look: "bill", said: [["carrier", CARRIER.name]] })
    .box("B/L No.", "BBCL/CGP/FXT/103388", ["number", "BBCL/CGP/FXT/103388"]).box("Status", "ORIGINAL", ["marked", "ORIGINAL"])
    .box("Shipper", [SELLER.name, ...SELLER.lines.slice(0, 2)], ["shipper", SELLER.name])
    .box("Consignee", straight ? [v.consignee, "40 Canal Wharf, Leeds LS11 5BB, United Kingdom"] : v.consignee, ["consignee", v.consignee])
    .box("Notify party", ["HARROWGATE & FINCH CLOTHING LIMITED", "40 Canal Wharf, Leeds LS11 5BB, United Kingdom"], ["notify", "HARROWGATE & FINCH CLOTHING LIMITED, 40 Canal Wharf, Leeds LS11 5BB, United Kingdom", "HARROWGATE & FINCH CLOTHING LIMITED"])
    .box("References", [`L/C No. ${LC}`, ORDER], ["credit_number", LC], ["contract_number", PO, ORDER])
    .box("Place of receipt", "Dhaka ICD, Bangladesh", ["place_of_receipt", "Dhaka ICD, Bangladesh"]).box("Pre-carriage by", "Rail", ["pre_carriage", "Rail"])
    .box("Ocean vessel / Voyage", "BENGAL TRADER / 0231W", ["vessel", "BENGAL TRADER"], ["voyage", "0231W"]).box("Port of loading", "Chattogram, Bangladesh", ["port_of_loading", "Chattogram, Bangladesh"])
    .box("Port of discharge", "Felixstowe, United Kingdom", ["port_of_discharge", "Felixstowe, United Kingdom"]).box("Freight", "FREIGHT COLLECT", ["freight", "collect"])
    .table(["Container / Seal / Marks", "Number and kind of packages, description of goods", "Gross weight", "Measurement"], [["MGLU 507331-8\nSeal BD4471902\nH&F / FELIXSTOWE\nCTN 1-UP", `1 x 40 ft HC container said to contain ${n(cartons)} CARTONS READYMADE GARMENTS`, `${n(gross)} KGS`, `${(cartons * 0.058).toFixed(2)} CBM`]],
      ["goods", `${n(cartons)} CARTONS READYMADE GARMENTS`, `${n(cartons)} CARTONS READYMADE GARMENTS`], ["packages", `${cartons} CARTONS`, `${n(cartons)} CARTONS READYMADE GARMENTS`], ["gross_weight", `${gross} KGS`, `${n(gross)} KGS`],
      ["measurement", `${(cartons * 0.058).toFixed(2)} CBM`, `${(cartons * 0.058).toFixed(2)} CBM`], ["container", "MGLU 507331-8", "MGLU 507331-8"], ["seal", "BD4471902", "Seal BD4471902"])
    .box("Number of original bills of lading", "3 (THREE)", ["originals_issued", "3"]).box("Place and date of issue", "Dhaka, 31 OCT 2026", ["date", "2026-10-31"], ["place_of_issue", "Dhaka"])
    .stamp(["SHIPPED ON BOARD", "MV BENGAL TRADER AT CHATTOGRAM", "31 OCT 2026"], ["on_board_date", "2026-10-31", "31 OCT 2026"], ["on_board_vessel", "MV BENGAL TRADER", "MV BENGAL TRADER AT CHATTOGRAM"], ["on_board_port", "CHATTOGRAM", "MV BENGAL TRADER AT CHATTOGRAM"])
    .small("RECEIVED by the carrier in apparent good order and condition, unless otherwise noted herein, the containers or packages said to contain the goods described above, for carriage from the place of receipt or the port of loading to the port of discharge, subject to the terms on the reverse.", ["shipment_wording", "received", "RECEIVED by the carrier in apparent good order and condition"])
    .sign("Signed for the carrier", "OCEANLINK SHIPPING AGENCIES (BD) LTD., as agent for the carrier BAY OF BENGAL CONTAINER LINES PTE. LTD.", true, ["signed_by", "OCEANLINK SHIPPING AGENCIES (BD) LTD., as agent for the carrier BAY OF BENGAL CONTAINER LINES PTE. LTD."], ["signed_as", "agent for the carrier"]);
  if (straight) bill.answer("46A-3.c", "no", v.consignee, `It is consigned straight to the buyer. The credit wants it made out to the order of ${BANK}.`);

  const CHAMBER = { name: "DHAKA EXPORTERS CHAMBER OF COMMERCE", lines: ["Certificate of origin desk", "62 Motijheel Avenue, Dhaka 1000, Bangladesh"] };
  const originates = "The undersigned authority certifies that the goods described above originate in the People's Republic of Bangladesh.";
  const origin = new Paper("certificate-of-origin.pdf", "certificate_of_origin", ["46A-4"], "Certificate of Origin", CHAMBER, { said: [["issuer", CHAMBER.name], ["issuer_country", "BD", "62 Motijheel Avenue, Dhaka 1000, Bangladesh"]] })
    .box("Certificate No.", "DECC/CO/26/118830", ["number", "DECC/CO/26/118830"]).box("Country of origin", "BANGLADESH", ["origin", "BD"])
    .box("Exporter", [SELLER.name, ...SELLER.lines.slice(0, 2)], ["shipper", SELLER.name]).box("Consignee", [BUYER, "Leeds, United Kingdom"], ["consignee", BUYER])
    .box("References", [`L/C No. ${LC}`, ORDER], ["credit_number", LC], ["contract_number", PO, ORDER]).box("Invoice", "No. RRK/EXP/2026/0914 dated 26 October 2026", ["invoice_number", "RRK/EXP/2026/0914"], ["invoice_date", "2026-10-26"])
    .box("Transport", "By sea from Chattogram to Felixstowe per MV BENGAL TRADER", ["vessel", "MV BENGAL TRADER"], ["port_of_loading", "Chattogram"], ["port_of_discharge", "Felixstowe"]).box("Goods", "READYMADE GARMENTS (knitted T-shirts and leggings)", ["goods", "READYMADE GARMENTS (knitted T-shirts and leggings)"])
    .text(originates, ["statement", originates])
    .box("Place and date", "Dhaka, 01 November 2026", ["date", "2026-11-01"], ["place_of_issue", "Dhaka"])
    .sign("Authorised signature and seal", "Dhaka Exporters Chamber of Commerce", true, ["signed_by", "Dhaka Exporters Chamber of Commerce"]);

  const AGENT_FIRM = { name: v.inspector, lines: ["Quality assurance for apparel buyers", "House 27, Road 11, Banani, Dhaka 1213, Bangladesh"] };
  const found = `We certify that the goods have been inspected at the factory of ${SELLER.name} and found in order.`;
  const inspection = new Paper("inspection-certificate.pdf", "inspection_certificate", ["46A-5"], "Inspection Certificate", AGENT_FIRM, { said: [["issuer", v.inspector]] })
    .box("Certificate No.", "QA/DHK/26/5521", ["number", "QA/DHK/26/5521"]).box("Date", "28 October 2026", ["date", "2026-10-28"])
    .box("On behalf of", "HARROWGATE & FINCH CLOTHING LIMITED, Leeds").box("References", [`L/C No. ${LC}`, ORDER], ["credit_number", LC], ["contract_number", PO, ORDER])
    .box("Date of inspection", "27 October 2026", ["inspection_date", "2026-10-27"]).box("Quantity inspected", `${n(pieces)} PCS in ${n(cartons)} cartons`, ["quantity", `${pieces} PCS`], ["packages", `${cartons} CARTONS`])
    .wide("Goods", "READYMADE GARMENTS: STYLE M-4410 MENS KNITTED T-SHIRT and STYLE L-2207 LADIES KNITTED LEGGINGS", ["goods", "READYMADE GARMENTS: STYLE M-4410 MENS KNITTED T-SHIRT and STYLE L-2207 LADIES KNITTED LEGGINGS"])
    .table(["Check", "Result"], [["Workmanship (AQL 2.5)", "Pass"], ["Measurements", "Pass"], ["Labels and packing", "Pass"], ["Carton count", "Pass"]])
    .text(found, ["statement", found])
    .sign(`For ${v.inspector}`, "Farzana Akter, Senior Quality Controller", true, ["signed_by", "Farzana Akter, Senior Quality Controller"]);
  if (v.inspector !== CLEAN.inspector) inspection.answer("46A-5.a", "no", v.inspector, `It is issued by ${v.inspector}. The credit wants it issued and signed by Sterling Sourcing Services Limited, the buyer's agent.`);

  const sent = "We hereby certify that one set of copy documents has been sent to the applicant by email on 01 November 2026, within 3 days after shipment.";
  const certificate = new Paper("beneficiary-certificate.pdf", "beneficiary_certificate", ["46A-6"], "Beneficiary's Certificate", SELLER, { look: "letter", said: [["issuer", SELLER.name]] })
    .text("Date: 02 November 2026", ["date", "2026-11-02"]).text(`Re: ${REFS}, issued by ${BANK}. ${ORDER}.`, ["credit_number", LC], ["credit_date", "2026-09-03"], ["contract_number", PO])
    .text("Invoice No. RRK/EXP/2026/0914. Shipment per MV BENGAL TRADER from Chattogram to Felixstowe.", ["invoice_number", "RRK/EXP/2026/0914"], ["vessel", "MV BENGAL TRADER"])
    .text(sent, ["statement", sent])
    .sign(`For ${SELLER.name}`, SIGNER, true, ["signed_by", SIGNER]);

  return [invoice, packing, bill, origin, inspection, ...(v.certificate ? [certificate] : [])];
}

const credit = { files: [{ name: "MT700-letter-of-credit.txt", text: CREDIT_TEXT }], reading: CREDIT };
export const GARMENTS: Sample[] = [
  {
    name: "garments-1-clean", present: "2026-11-09", credit, papers: papers({}), expect: [], checks: ["CREDIT_CONCERN@"],
    about: "Everything complies. The buyer's name is written with AND for & and LTD for LIMITED, the bill of lading shows the goods received inland with a proper on board notation, and it describes the goods in general terms.",
  },
  {
    name: "garments-2-discrepancies", present: "2026-11-09", credit,
    papers: papers({ shirts: 18600, order: false, consignee: "HARROWGATE & FINCH CLOTHING LIMITED", inspector: "ASIA GARMENT TESTING SERVICES LTD.", certificate: false }),
    expect: ["OVER_SHIPMENT@commercial-invoice.pdf", "OVERDRAWN@commercial-invoice.pdf", "CLAUSE_NOT_MET@packing-list.pdf", "CLAUSE_NOT_MET@bill-of-lading.pdf", "CLAUSE_NOT_MET@inspection-certificate.pdf", "MISSING_DOCUMENT@"], checks: ["CREDIT_CONCERN@"],
    about: "600 pieces too many of a style counted in pieces, which takes the invoice over the credit amount. The packing list leaves out the purchase order number, the bill of lading is consigned straight to the buyer, the inspection certificate comes from the wrong company, and the beneficiary's certificate is missing.",
  },
];
