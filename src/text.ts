// Comparing words, dates, numbers and weights the way a document checker does: by meaning, not by typing.

/** Letters and digits only, so line breaks, spacing and punctuation never decide a match. */
export const key = (text: string): string => text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
export const squash = (text: string): string => text.normalize("NFKC").replace(/\s+/g, " ").trim();
const tokens = (text: string): string[] => text.normalize("NFKD").replace(/\p{M}/gu, "").toUpperCase().replace(/(?<=\b\p{L})\.(?=\p{L}\b)/gu, "").replace(/['’`]/g, "").split(/[^\p{L}\p{N}]+/u).filter(Boolean);

// Abbreviations a bank treats as the same word (ISBP 821 A1).
const SAME_WORD: Record<string, string> = {
  LTD: "LIMITED", CO: "COMPANY", CORP: "CORPORATION", INC: "INCORPORATED", INTL: "INTERNATIONAL", PVT: "PRIVATE", MFG: "MANUFACTURING", MFR: "MANUFACTURER",
  IND: "INDUSTRIES", INDUSTRY: "INDUSTRIES", BROS: "BROTHERS", ST: "STREET", RD: "ROAD", AVE: "AVENUE", BLDG: "BUILDING", NO: "NUMBER", AND: "", THE: "",
  JSC: "JOINT STOCK COMPANY", PTE: "PRIVATE", MESSRS: "", MS: "",
};
/** A company name with abbreviations spelled out and small words dropped. */
export const nameWords = (name: string): string[] => tokens(name).flatMap((t) => (SAME_WORD[t] ?? t).split(" ")).filter(Boolean);

/** How many single-letter slips turn one word into the other. Swapping two neighbours counts as one. */
export function slips(a: string, b: string): number {
  const rows = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    rows.push([i]);
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(rows[i - 1]![j]! + 1, rows[i]![j - 1]! + 1, rows[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) best = Math.min(best, rows[i - 2]![j - 2]! + 1);
      rows[i]![j] = best;
    }
  }
  return rows[a.length]![b.length]!;
}
const near = (a: string, b: string) => a !== b && Math.min(a.length, b.length) >= 5 && slips(a, b) <= (Math.min(a.length, b.length) >= 10 ? 2 : 1);

export type Likeness = "same" | "spelling" | "different";
/**
 * Whether two names are the same party. "same" allows abbreviations and an address after the name.
 * "spelling" means every word matches except for a letter or two: the thing banks refuse most often.
 */
/** A vessel's name without "MV", "M/V", "MT" or "SS" in front: documents write it both ways. */
export const shipName = (text: string): string => key(text.replace(/^\s*(M\.?\s?\/?\s?V\.?|M\.?\s?\/?\s?T\.?|S\.?\s?\/?\s?S\.?)\s+/i, ""));

export function sameName(wanted: string, found: string): Likeness {
  const a = nameWords(wanted), b = nameWords(found);
  if (!a.length || !b.length) return "different";
  const starts = (long: string[], short: string[]) => short.every((word, i) => long[i] === word);
  if (starts(b, a) || (starts(a, b) && (b.length >= 2 || a.length === 1)) || ` ${b.join(" ")} `.includes(` ${a.join(" ")} `)) return "same";
  // Compare word by word over the length of the shorter name, which may be followed by an address.
  const length = Math.min(a.length, b.length);
  let off = 0;
  for (let i = 0; i < length; i++) {
    if (a[i] === b[i]) continue;
    if (!near(a[i]!, b[i]!)) return a.join("") === b.join("") ? "same" : slips(a.join(""), b.slice(0, a.length).join("")) <= 2 ? "spelling" : "different";
    off++;
  }
  // No slips left only one case open: a single word that starts a longer name, which could be anyone.
  return off === 0 ? "different" : off <= 2 ? "spelling" : "different";
}

/** Words in a file that are one slip away from a word of a name, such as HANDELBANK for HANDELSBANK. */
export function nearMisses(name: string, fileText: string): { wanted: string; found: string }[] {
  const wanted = [...new Set(tokens(name))].filter((word) => word.length >= 6 && !/^\d+$/.test(word));
  const inFile = new Set(tokens(fileText));
  const found: { wanted: string; found: string }[] = [];
  for (const word of wanted) {
    if (inFile.has(word)) continue;
    for (const other of inFile) if (other.length >= 5 && !wanted.includes(other) && near(word, other) && !(word + "S" === other || other + "S" === word)) { found.push({ wanted: word, found: other }); break; }
  }
  return found;
}

const PLACE_NOISE = new Set(["PORT", "OF", "SEAPORT", "AIRPORT", "ANY", "IN", "THE", "CITY", "TERMINAL", "CY", "CFS", "HARBOUR", "HARBOR"]);
/** Whether two place names share their main word, as HAMBURG and PORT OF HAMBURG, GERMANY do. */
export function samePlace(a: string, b: string): boolean {
  const words = (t: string) => tokens(t).filter((w) => !PLACE_NOISE.has(w) && w.length > 1);
  const x = words(a), y = words(b);
  if (!x.length || !y.length) return false;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.every((word) => long.includes(word)) || x[0] === y[0];
}

// ---------- dates ----------

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const iso = (y: number, m: number, d: number): string | null => {
  if (y < 100) y += 2000;
  const date = new Date(Date.UTC(y, m - 1, d));
  return y >= 1990 && y <= 2099 && date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date.toISOString().slice(0, 10) : null;
};
export const isDate = (value: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(value) && iso(Number(value.slice(0, 4)), Number(value.slice(5, 7)), Number(value.slice(8))) === value;

/** Every date some words could mean. "05/06/2026" gives two, which is why banks ask for the month in letters (ISBP 821 A16). */
export function datesIn(words: string): string[] {
  const text = words.toUpperCase(), found = new Set<string>();
  const add = (value: string | null) => { if (value) found.add(value); };
  const month = (name: string) => MONTHS.indexOf(name.slice(0, 3)) + 1;
  const names = "(JAN(?:UARY)?|FEB(?:RUARY)?|MAR(?:CH)?|APR(?:IL)?|MAY|JUNE?|JULY?|AUG(?:UST)?|SEP(?:T(?:EMBER)?)?|OCT(?:OBER)?|NOV(?:EMBER)?|DEC(?:EMBER)?)";
  for (const m of text.matchAll(new RegExp(`(?<!\\d)(\\d{1,2})(?:ST|ND|RD|TH)?[\\s./-]*(?:OF\\s+)?${names}[A-Z]*[\\s.,/-]*(\\d{4}|\\d{2})(?!\\d)`, "g"))) add(iso(Number(m[3]), month(m[2]!), Number(m[1])));
  for (const m of text.matchAll(new RegExp(`${names}[A-Z]*[\\s.]*(\\d{1,2})(?:ST|ND|RD|TH)?[\\s,.]+(\\d{4})(?!\\d)`, "g"))) add(iso(Number(m[3]), month(m[1]!), Number(m[2])));
  for (const m of text.matchAll(/(?<!\d)(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/g)) add(iso(Number(m[1]), Number(m[2]), Number(m[3])));
  for (const m of text.matchAll(/(?<!\d)(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/g)) { add(iso(Number(m[3]), Number(m[2]), Number(m[1]))); add(iso(Number(m[3]), Number(m[1]), Number(m[2]))); }
  for (const m of text.matchAll(/(?<!\d)(\d{2})(\d{2})(\d{2})(?!\d)/g)) add(iso(Number(m[1]), Number(m[2]), Number(m[3]))); // 261128, as SWIFT writes dates
  for (const m of text.matchAll(/(?<!\d)(20\d{2})(\d{2})(\d{2})(?!\d)/g)) add(iso(Number(m[1]), Number(m[2]), Number(m[3])));
  return [...found];
}
export const addDays = (date: string, days: number): string => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
export const showDate = (date: string): string => (isDate(date) ? `${Number(date.slice(8))} ${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}` : date);

// ---------- numbers ----------

/** A plain number such as "148500.00", or null. */
export const num = (value: string): number | null => (/^-?\d{1,15}(\.\d{1,8})?$/.test(value.trim()) ? Number(value) : null);
/** Rounds away the dust that floating point leaves. */
export const tidy = (n: number, places = 4): number => Number(n.toFixed(places));
export const showNumber = (n: number, places = 2): string => { const [whole, part] = tidy(n, places).toFixed(places).split("."); return `${whole!.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${part && Number(part) ? `.${part}` : places === 2 && part ? `.${part}` : ""}`; };
export const money = (n: number, currency: string): string => `${currency} ${showNumber(n, 2)}`.trim();

/** Every number some words could mean. "1.500" may be one and a half or fifteen hundred, so both come back. */
export function numbersIn(words: string): number[] {
  const found = new Set<number>();
  for (const m of words.matchAll(/\d[\d.,'\u00a0 ]*\d|\d/g)) {
    const raw = m[0].replace(/[\s'\u00a0]/g, "");
    const dots = (raw.match(/\./g) ?? []).length, commas = (raw.match(/,/g) ?? []).length;
    const read = (thousands: string, decimal: string) => { const n = Number(raw.split(thousands).join("").replace(decimal, ".")); if (Number.isFinite(n)) found.add(n); };
    if (!dots && !commas) found.add(Number(raw));
    else if (dots && commas) (raw.lastIndexOf(".") > raw.lastIndexOf(",") ? read(",", ".") : read(".", ","));
    else {
      const mark = dots ? "." : ",", other = dots ? "," : ".", count = dots || commas, tail = raw.length - raw.lastIndexOf(mark) - 1;
      if (count > 1 || tail === 3) read(mark, other); // 1,500 or 1.234.567
      if (count === 1) read(other, mark); // 1.5, 148500,00 and the other reading of 1.500
    }
  }
  return [...found];
}

const SMALL: Record<string, number> = { ZERO: 0, ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5, SIX: 6, SEVEN: 7, EIGHT: 8, NINE: 9, TEN: 10, ELEVEN: 11, TWELVE: 12, THIRTEEN: 13, FOURTEEN: 14, FIFTEEN: 15, SIXTEEN: 16, SEVENTEEN: 17, EIGHTEEN: 18, NINETEEN: 19, TWENTY: 20, THIRTY: 30, FORTY: 40, FOURTY: 40, FIFTY: 50, SIXTY: 60, SEVENTY: 70, EIGHTY: 80, NINETY: 90 };
const BIG: Record<string, number> = { THOUSAND: 1e3, MILLION: 1e6, BILLION: 1e9, LAKH: 1e5, LAKHS: 1e5, LAC: 1e5, LACS: 1e5, CRORE: 1e7, CRORES: 1e7 };
/** The number that English words spell out, as on a draft: "ONE HUNDRED FORTY-EIGHT THOUSAND FIVE HUNDRED AND 50/100". Null if they can't be read. */
export function wordsToNumber(words: string): number | null {
  const text = words.toUpperCase().replace(/-/g, " ");
  const read = (part: string): number | null => {
    let total = 0, group = 0, seen = false;
    for (const word of part.split(/[^A-Z]+/).filter(Boolean)) {
      if (word in SMALL) { group += SMALL[word]!; seen = true; }
      else if (word === "HUNDRED") { group = (group || 1) * 100; seen = true; }
      else if (word in BIG) { total += (group || 1) * BIG[word]!; group = 0; seen = true; }
    }
    return seen ? total + group : null;
  };
  let small = 0, main = text;
  const fraction = /(\d{1,2})\s*\/\s*100/.exec(text), cents = /^(.*?)\bCENTS?\b(.*)$/.exec(text);
  if (fraction) { small = Number(fraction[1]); main = text.slice(0, fraction.index); }
  else if (cents) {
    const after = read(cents[2]!), cut = cents[1]!.lastIndexOf(" AND ");
    if (after !== null) { small = after; main = cents[1]!; } // ... AND CENTS FIFTY
    else if (cut >= 0) { small = read(cents[1]!.slice(cut)) ?? 0; main = cents[1]!.slice(0, cut); } // ... AND FIFTY CENTS
  }
  const whole = read(main);
  return whole === null ? null : tidy(whole + small / 100, 2);
}

// ---------- weights and counts ----------

const WEIGHT: Record<string, number> = { KG: 1, KGS: 1, KILO: 1, KILOS: 1, KOS: 1, KILOGRAM: 1, KILOGRAMS: 1, KILOGRAMME: 1, KILOGRAMMES: 1, MT: 1000, MTS: 1000, TON: 1000, TONS: 1000, TONNE: 1000, TONNES: 1000, G: 0.001, GR: 0.001, GRAMS: 0.001, LB: 0.45359237, LBS: 0.45359237 };
const VOLUME: Record<string, number> = { CBM: 1, M3: 1, CUM: 1, L: 0.001, LTR: 0.001, LTRS: 0.001, LITRE: 0.001, LITRES: 0.001, LITER: 0.001, LITERS: 0.001 };
const LENGTH: Record<string, number> = { M: 1, MTR: 1, MTRS: 1, METER: 1, METERS: 1, METRE: 1, METRES: 1, YD: 0.9144, YDS: 0.9144, YARD: 0.9144, YARDS: 0.9144, FT: 0.3048 };
const AREA: Record<string, number> = { SQM: 1, M2: 1 };
const COUNT: Record<string, string> = { PC: "PCS", PCS: "PCS", PIECE: "PCS", PIECES: "PCS", NOS: "PCS", UNIT: "UNITS", UNITS: "UNITS", SET: "SETS", SETS: "SETS", BAG: "BAGS", BAGS: "BAGS", CTN: "CARTONS", CTNS: "CARTONS", CARTON: "CARTONS", CARTONS: "CARTONS", PKG: "PACKAGES", PKGS: "PACKAGES", PACKAGE: "PACKAGES", PACKAGES: "PACKAGES", PALLET: "PALLETS", PALLETS: "PALLETS", PLT: "PALLETS", PLTS: "PALLETS", DRUM: "DRUMS", DRUMS: "DRUMS", BALE: "BALES", BALES: "BALES", CASE: "CASES", CASES: "CASES", ROLL: "ROLLS", ROLLS: "ROLLS", BOX: "BOXES", BOXES: "BOXES", CRATE: "CRATES", CRATES: "CRATES" };

export type Measure = { n: number; unit: string; kind: "weight" | "volume" | "length" | "area" | "count" | "other"; /** In kg, cbm, m or sqm, so 19.2 MT equals 19,200 KGS. */ base: number };
/** "19,200 KGS" as a number and a unit. */
export function measure(value: string): Measure | null {
  const m = /^\s*(-?[\d.,]*\d)\s*(.*)$/.exec(value.trim());
  if (!m) return null;
  const n = num(m[1]!.replace(/,/g, "")) ?? numbersIn(m[1]!)[0];
  if (n === undefined || n === null) return null;
  const words = tokens(m[2]!.replace(/M\s*\/\s*T/i, "MT").replace(/METRIC\s+TONS?/i, "MT")), unit = words[0] ?? "";
  for (const [table, kind] of [[WEIGHT, "weight"], [VOLUME, "volume"], [LENGTH, "length"], [AREA, "area"]] as const) if (unit in table) return { n, unit, kind, base: tidy(n * table[unit]!, 6) };
  return { n, unit: COUNT[unit] ?? unit, kind: unit in COUNT ? "count" : "other", base: n };
}
/** Goods sold by weight, volume or length may vary by 5%. Goods counted in pieces or packages may not (UCP 600 art. 30b). */
export const isMeasured = (unit: string): boolean => { const kind = measure(`1 ${unit}`)?.kind; return kind === "weight" || kind === "volume" || kind === "length" || kind === "area"; };
