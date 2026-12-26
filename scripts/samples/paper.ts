// A made-up trade document: what is printed on it, and at the same time the reading a careful person would make of it.
// Building both from the same lines keeps the answer key true to the file.
import type { Credit, DocReading, Kind } from "../../src/reading.ts";

/** A fact the printed text states. The words default to the text itself. */
export type Said = [field: string, value: string, words?: string];
export type Answer = { met: "yes" | "no" | "unclear"; words: string; why: string };
export type Look = "form" | "letter" | "bill";
export type As = "pdf" | "scan" | "photo";
import type { CreditReading } from "../../src/reading.ts";
/** One presentation: a credit, the documents, and the findings a careful checker should reach. */
export type Sample = {
  name: string; about: string;
  /** The day the documents are taken to reach the bank. */
  present: string;
  credit: { files: { name: string; text: string }[]; reading: CreditReading };
  papers: Paper[];
  /** Every finding a bank could refuse for, as CODE@file. Nothing else at those levels may appear. */
  expect: string[];
  /** Findings to check by eye that must be among the results. */
  checks?: string[];
};

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const lines = (text: string | string[]) => (Array.isArray(text) ? text : [text]);
// A scribble that stands for a handwritten signature. It is a drawing, so it isn't in the file's text.
const SCRIBBLES = ["M4 30 C 18 4, 26 44, 40 18 S 58 6, 66 26 S 84 40, 98 12 S 120 30, 150 20", "M6 22 C 20 40, 30 2, 44 24 S 60 44, 76 16 C 90 2, 96 40, 118 22 L 156 18", "M2 26 Q 16 2 30 24 T 58 22 T 86 26 Q 100 4 114 24 T 158 14"];

export class Paper {
  readonly file: string; readonly kind: Kind; readonly fulfils: string[]; readonly title: string; readonly look: Look; readonly as: As;
  private html: string[] = [];
  private open = false;
  readonly facts: { field: string; value: string; words: string }[] = [];
  goods: DocReading["lines"] = [];
  answers: Record<string, Answer> = {};
  software: string[] = [];
  several = false;

  constructor(file: string, kind: Kind, fulfils: string[], title: string, issuer: { name: string; lines: string[] }, options: { look?: Look; as?: As; said?: Said[] } = {}) {
    this.file = file; this.kind = kind; this.fulfils = fulfils; this.title = title; this.look = options.look ?? "form"; this.as = options.as ?? "pdf";
    this.html.push(`<header><div><b>${esc(issuer.name)}</b>${issuer.lines.map((l) => `<br>${esc(l)}`).join("")}</div><h1>${esc(title)}</h1></header>`);
    this.say(issuer.name, options.said ?? []);
  }
  private say(text: string, said: Said[]) { for (const [field, value, words] of said) this.facts.push({ field, value, words: words ?? text }); }
  private grid(on: boolean) { if (on !== this.open) { this.html.push(on ? '<div class="grid">' : "</div>"); this.open = on; } }

  /** A labelled box, half the page wide. */
  box(label: string, text: string | string[], ...said: Said[]): this {
    this.grid(true);
    this.html.push(`<div class="box"><i>${esc(label)}</i>${lines(text).map((l) => `<span>${esc(l)}</span>`).join("")}</div>`);
    this.say(lines(text)[0] ?? "", said);
    return this;
  }
  /** A labelled box across the page. */
  wide(label: string, text: string | string[], ...said: Said[]): this {
    this.grid(true);
    this.html.push(`<div class="box wide"><i>${esc(label)}</i>${lines(text).map((l) => `<span>${esc(l)}</span>`).join("")}</div>`);
    this.say(lines(text)[0] ?? "", said);
    return this;
  }
  table(columns: string[], rows: string[][], ...said: Said[]): this {
    this.grid(false);
    this.html.push(`<table><tr>${columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c).replace(/\n/g, "<br>")}</td>`).join("")}</tr>`).join("")}</table>`);
    this.say("", said);
    return this;
  }
  text(paragraph: string, ...said: Said[]): this {
    this.grid(false);
    this.html.push(`<p>${esc(paragraph)}</p>`);
    this.say(paragraph, said);
    return this;
  }
  /** Small print, as on the face of a bill of lading. */
  small(paragraph: string, ...said: Said[]): this {
    this.grid(false);
    this.html.push(`<p class="small">${esc(paragraph)}</p>`);
    this.say(paragraph, said);
    return this;
  }
  /** A rubber stamp or a typed-in notation. */
  stamp(text: string | string[], ...said: Said[]): this {
    this.grid(false);
    this.html.push(`<div class="stamp">${lines(text).map(esc).join("<br>")}</div>`);
    this.say(lines(text).join(" "), said);
    return this;
  }
  /** The place for a signature, filled or empty. */
  sign(over: string, under: string, signed: boolean, ...said: Said[]): this {
    this.grid(false);
    const scribble = SCRIBBLES[(this.file.length + under.length) % SCRIBBLES.length]!;
    this.html.push(`<div class="sign"><span>${esc(over)}</span><div class="ink">${signed ? `<svg width="170" height="46" viewBox="0 0 160 46"><path d="${scribble}" fill="none" stroke="#1b2a6b" stroke-width="1.6" stroke-linecap="round"/></svg>` : ""}</div><span class="under">${esc(under)}</span></div>`);
    this.facts.push({ field: "signed", value: signed ? "yes" : "no", words: under });
    this.say(under, said);
    return this;
  }
  line(item: string, description: string, quantity: string, unit: string, unit_price: string, amount: string): this { this.goods.push({ item, description, quantity, unit, unit_price, amount }); return this; }
  answer(id: string, met: Answer["met"], words: string, why: string): this { this.answers[id] = { met, words, why }; return this; }

  page(): string { this.grid(false); return `<!doctype html><meta charset="utf-8"><style>${CSS}</style><body class="${this.look} ${this.as}"><main>${this.html.join("\n")}</main>${this.as === "pdf" ? "" : GRAIN}</body>`; }

  /** The reading a careful person would make. Checks not mentioned are met. */
  reading(credit: Credit): DocReading {
    const { must } = credit.checksFor(this.kind, this.fulfils), extra = Object.keys(this.answers).filter((id) => !must.some((c) => c.id === id));
    return {
      kind: this.kind, title: this.title, several_documents: this.several, fulfils: this.fulfils, facts: this.facts as DocReading["facts"], lines: this.goods,
      checks: [...must.map((c) => c.id), ...extra].map((id) => ({ id, ...(this.answers[id] ?? { met: "yes" as const, words: "", why: "" }) })),
      unclear: [], text_aimed_at_software: this.software,
    };
  }
}

const GRAIN = '<svg class="grain" width="100%" height="100%"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>';
const CSS = `*{box-sizing:border-box;margin:0}body{font:11.5px/1.45 "DejaVu Sans",sans-serif;color:#151a22;background:#fff}
main{padding:14mm 15mm}header{display:flex;justify-content:space-between;align-items:flex-start;gap:10mm;border-bottom:2px solid #151a22;padding-bottom:4mm;margin-bottom:5mm}
header b{font-size:14px}h1{font-size:18px;letter-spacing:.04em;text-align:right;text-transform:uppercase}
.grid{display:grid;grid-template-columns:1fr 1fr;border-left:1px solid #8a93a0;border-top:1px solid #8a93a0;margin-bottom:4mm}
.box{border-right:1px solid #8a93a0;border-bottom:1px solid #8a93a0;padding:1.6mm 2.4mm;min-height:11mm}.box.wide{grid-column:1/3}
.box i{display:block;font-style:normal;font-size:8.5px;color:#56606e;text-transform:uppercase;letter-spacing:.04em}.box span{display:block}
table{width:100%;border-collapse:collapse;margin-bottom:4mm}th,td{border:1px solid #8a93a0;padding:1.6mm 2.2mm;text-align:left;vertical-align:top}th{font-size:8.5px;text-transform:uppercase;color:#56606e;letter-spacing:.04em}
p{margin-bottom:3mm}p.small{font-size:8.5px;color:#3c4654;line-height:1.35}
.stamp{display:inline-block;border:2px solid #7a1f2b;color:#7a1f2b;padding:2mm 4mm;margin:1mm 0 4mm;font:700 11px/1.4 "DejaVu Sans Mono",monospace;transform:rotate(-1.2deg)}
.sign{margin-top:6mm;width:78mm;margin-left:auto}.sign .ink{height:15mm;border-bottom:1px solid #151a22;display:flex;align-items:flex-end}.sign .under{font-size:9.5px;color:#3c4654}
body.letter main{padding:22mm 24mm}body.letter p{font-size:12.5px;line-height:1.6}body.letter header{border-bottom:1px solid #8a93a0}
body.bill{font-size:10.5px}body.bill h1{font-size:20px}
body.scan,body.photo{background:#e9e6df}body.scan main,body.photo main{background:#f7f5ef;transform:rotate(.7deg);transform-origin:50% 50%;filter:blur(.25px) contrast(1.08)}
body.photo{background:#4b4034;font-size:12.5px}body.photo main{margin:26px 34px;box-shadow:0 10px 30px #0008;transform:rotate(-1.4deg)}body.photo p.small{font-size:10px}body.photo .box i,body.photo th{font-size:9.5px}
.grain{position:fixed;inset:0;opacity:.16;mix-blend-mode:multiply;pointer-events:none}`;
