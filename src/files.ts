// Opens one file. Everything readable becomes plain text; pictures and PDFs also stay as they are,
// so Claude and the person see the page itself.
import { createHash } from "node:crypto";
import { extname } from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { extractText, getDocumentProxy } from "unpdf";

export type Part = { name: string; type: string; text: string; bytes: Uint8Array; /** Why it couldn't be opened, or empty. */ problem: string };

const PICTURES: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif" };
const TEXT = [".txt", ".csv", ".tsv", ".md"];
export const MAX_BYTES = 20 * 1024 * 1024;
const MAX_UNZIPPED = 60 * 1024 * 1024;
const TOO_LONG = 200_000;

export const hasText = (text: string): boolean => (text.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 12;
/** Pages that can only be looked at, with no text inside to check a reading against. */
export const isPicture = (part: Pick<Part, "type" | "text" | "problem">): boolean => !part.problem && (part.type.startsWith("image/") || (part.type === "application/pdf" && !hasText(part.text)));
export const hashOf = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex").slice(0, 16);

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (text: string) => text.replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|(\w{1,8}));/gi, (whole, hex, number, name) => {
  if (name) return ENTITIES[name.toLowerCase()] ?? whole;
  const code = hex ? parseInt(hex, 16) : Number(number);
  return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : "";
});

function plainText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return new TextDecoder("windows-1252").decode(bytes); }
}

function unzip(bytes: Uint8Array, wanted: RegExp): Map<string, string> {
  let size = 0;
  const files = unzipSync(bytes, { filter: (file) => {
    if (!wanted.test(file.name)) return false;
    size += file.originalSize;
    if (size > MAX_UNZIPPED) throw new Error("It is too large to open.");
    return true;
  } });
  // Some programs write every tag with a prefix, such as <x:row>.
  return new Map(Object.entries(files).map(([name, data]) => [name, strFromU8(data).replace(/<(\/?)[\w-]+:(?=\w)/g, "<$1")]));
}
const attribute = (tag: string, name: string) => decode(new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? "");
const inside = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?(?:/>|>([\\s\\S]*?)</${tag}>)`, "g"))].map((m) => ({ tag: m[0].slice(0, m[0].indexOf(">") + 1), xml: m[1] ?? "" }));
const words = (xml: string) => inside(xml.replace(/<rPh[\s\S]*?<\/rPh>/g, ""), "t").map((t) => decode(t.xml)).join("");

/** Every sheet of a workbook as rows of cells, with the values as text. */
export function sheets(bytes: Uint8Array): { name: string; rows: string[][] }[] {
  const files = unzip(bytes, /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|worksheets\/[^/]+\.xml)$/);
  const book = files.get("xl/workbook.xml");
  if (!book) throw new Error("It isn't an Excel workbook.");
  const shared = inside(files.get("xl/sharedStrings.xml") ?? "", "si").map((s) => words(s.xml));
  const styles = files.get("xl/styles.xml") ?? "";
  const custom = new Map(inside(styles, "numFmt").map((f) => [attribute(f.tag, "numFmtId"), attribute(f.tag, "formatCode")]));
  const dates = inside(inside(styles, "cellXfs")[0]?.xml ?? "", "xf").map((xf) => {
    const id = attribute(xf.tag, "numFmtId"), code = (custom.get(id) ?? "").replace(/"[^"]*"|\[[^\]]*\]|\\./g, "");
    return (Number(id) >= 14 && Number(id) <= 22) || /[dy]/i.test(code);
  });
  const from1904 = /<workbookPr[^>]*date1904="(1|true)"/.test(book);
  const targets = new Map(inside(files.get("xl/_rels/workbook.xml.rels") ?? "", "Relationship").map((r) => [attribute(r.tag, "Id"), attribute(r.tag, "Target")]));
  return inside(inside(book, "sheets")[0]?.xml ?? "", "sheet").flatMap((sheet) => {
    const target = targets.get(attribute(sheet.tag, "r:id")) ?? "";
    const xml = files.get(target.startsWith("/") ? target.slice(1) : `xl/${target}`);
    if (!xml) return [];
    const rows = inside(xml, "row").map((row) => {
      const cells: string[] = [];
      for (const cell of inside(row.xml, "c")) {
        const letters = /^[A-Z]+/.exec(attribute(cell.tag, "r"))?.[0];
        const column = letters ? [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1 : cells.length;
        if (column > 500) continue;
        const type = attribute(cell.tag, "t"), raw = decode(inside(cell.xml, "v")[0]?.xml ?? "");
        let value = type === "s" ? shared[Number(raw)] ?? "" : type === "inlineStr" ? words(cell.xml) : raw;
        if (!type || type === "n") {
          const number = Number(raw);
          if (raw && dates[Number(attribute(cell.tag, "s") || 0)] && number >= 1) value = new Date(Math.round((number - (from1904 ? 24107 : 25569)) * 86400) * 1000).toISOString().slice(0, 10);
          else if (raw && Number.isFinite(number)) value = String(Number(number.toPrecision(15))); // Excel keeps 4.2 as 4.2000000000000002
        }
        while (cells.length < column) cells.push("");
        cells[column] = value.trim();
      }
      return cells;
    });
    return [{ name: attribute(sheet.tag, "name"), rows }];
  });
}

const sheetText = (bytes: Uint8Array) => sheets(bytes).map((s) => [`Sheet: ${s.name}`, ...s.rows.filter((r) => r.some(Boolean)).map((r) => r.join("\t"))].join("\n")).join("\n\n");

function wordText(bytes: Uint8Array): string {
  const xml = unzip(bytes, /^word\/document\.xml$/).get("word/document.xml");
  if (!xml) throw new Error("It isn't a Word document.");
  return decode(xml.replace(/<\/tc>/g, "\t").replace(/<\/p>(?=\t)/g, "").replace(/<(tab)\b[^>]*>/g, "\t").replace(/<br\b[^>]*>|<\/(p|tr)>/g, "\n").replace(/<instrText[\s\S]*?<\/instrText>/g, "").replace(/<[^>]*>/g, "")).replace(/\n{3,}/g, "\n\n").trim();
}

async function pdfText(bytes: Uint8Array): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const { text } = await extractText(pdf, { mergePages: false });
  return text.join("\n\n").normalize("NFKC").trim();
}

/** What a file really is, by its first bytes: an attachment's name or label can be wrong. */
function kind(name: string, bytes: Uint8Array): string {
  const head = Buffer.from(bytes.subarray(0, 12)).toString("latin1");
  if (head.startsWith("%PDF")) return "application/pdf";
  if (head.startsWith("\x89PNG")) return "image/png";
  if (head.startsWith("\xff\xd8\xff")) return "image/jpeg";
  if (head.startsWith("GIF8")) return "image/gif";
  if (head.startsWith("RIFF") && head.endsWith("WEBP")) return "image/webp";
  const ext = extname(name).toLowerCase();
  if (ext === ".xlsx" || ext === ".xlsm") return "sheet";
  if (ext === ".docx") return "word";
  return TEXT.includes(ext) ? "text" : "";
}

export async function openFile(name: string, bytes: Uint8Array): Promise<Part> {
  const part = (type: string, text = "", problem = ""): Part => ({ name, type, text: text.replace(/\r\n?/g, "\n").replace(/\u0000/g, "").trim(), bytes, problem });
  if (!bytes.length) return part("", "", "The file is empty.");
  if (bytes.length > MAX_BYTES) return part("", "", "It is over 20 MB.");
  const type = kind(name, bytes);
  try {
    let done: Part;
    if (type.startsWith("image/")) done = part(type);
    else if (type === "application/pdf") done = part(type, await pdfText(bytes));
    else if (type === "sheet") done = part("text/plain", sheetText(bytes));
    else if (type === "word") done = part("text/plain", wordText(bytes));
    else if (type === "text") done = part("text/plain", plainText(bytes));
    else return part("", "", extname(name).toLowerCase() in PICTURES || extname(name).toLowerCase() === ".pdf" ? "It is damaged or isn't what its name says." : "This kind of file can't be opened here.");
    if (done.text.length > TOO_LONG) return part("", "", "It is too long to read in one go.");
    if (done.type === "text/plain" && !done.text) return part("", "", "Nothing readable was found in it.");
    return done;
  } catch (error) {
    return part("", "", /too large/.test((error as Error).message) ? (error as Error).message : "It is damaged or locked with a password.");
  }
}

export const READABLE = [".pdf", ".xlsx", ".xlsm", ".docx", ...TEXT, ...Object.keys(PICTURES)];
