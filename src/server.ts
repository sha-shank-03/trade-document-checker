// The review page. It listens on this computer only and needs the key from the link that "review" prints.
// It shows the findings beside the documents and records what the person decides. It sends nothing anywhere.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { join } from "node:path";
import { letters, ownFixes } from "./letters.ts";
import { ReadingProblem, KIND_NAMES } from "./reading.ts";
import { deadlineLine, report, standing } from "./report.ts";
import { Shipment, ShipmentError } from "./shipment.ts";
import { money } from "./text.ts";

const page = (name: string) => readFileSync(new URL(`./page/${name}`, import.meta.url));
const STATIC: Record<string, [string, string]> = { "/": ["index.html", "text/html; charset=utf-8"], "/app.js": ["app.js", "text/javascript; charset=utf-8"], "/style.css": ["style.css", "text/css; charset=utf-8"] };
const SAFE = {
  "content-security-policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; frame-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'",
  "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "cache-control": "no-store",
};
const MAX_BODY = 64 * 1024;

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  if (!req.headers["content-type"]?.startsWith("application/json")) throw new ShipmentError("Send JSON.");
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    size += (part as Buffer).length;
    if (size > MAX_BODY) throw new ShipmentError("That is too large.");
    parts.push(part as Buffer);
  }
  const value: unknown = JSON.parse(Buffer.concat(parts).toString("utf8") || "{}");
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ShipmentError("Send a JSON object.");
  return value as Record<string, unknown>;
}
const text = (value: unknown) => (typeof value === "string" ? value : "");

/** Everything the page shows. The folder is read afresh each time, so a corrected file shows up on reload. */
export async function view(folder: string) {
  const shipment = await Shipment.open(folder), credit = shipment.credit;
  if (!credit) throw new ShipmentError('Nothing has been read yet. Run "check" on this folder first.');
  const outcome = shipment.outcome(), decisions = shipment.decisions, docs = shipment.docs;
  return {
    credit: {
      number: credit.text("number"), applicant: credit.text("applicant"), beneficiary: credit.text("beneficiary"), issuing_bank: credit.text("issuing_bank"),
      amount: money(credit.num("amount") ?? 0, credit.currency), goods: credit.text("goods"), files: shipment.creditParts.map((p) => p.name),
      amendments: credit.reading.amendments.length,
    },
    standing: standing(outcome, decisions), deadline: deadlineLine(outcome, credit), present: outcome.dates.present, present_set: Boolean(shipment.present),
    findings: outcome.findings.map((f) => ({ ...f, decision: decisions.get(f.id) ?? null })), counts: outcome.counts, checklist: outcome.checklist, wanted: outcome.wanted.map((w) => ({ ...w, kind: KIND_NAMES[w.kind] })),
    files: shipment.parts.map((p) => ({ name: p.name, title: docs.find((d) => d.name === p.name)?.title ?? (shipment.creditParts.includes(p) ? "letter of credit" : ""), viewable: !p.problem, picture: p.type.startsWith("image/"), text: p.type === "text/plain" })),
    letters: letters(credit, docs, outcome, decisions), own: ownFixes(outcome, decisions).map((f) => ({ title: f.title, doc: f.doc, fix: f.fix })),
  };
}

export function startServer(folder: string, options: { port?: number; key?: string } = {}): Promise<{ url: string; server: Server }> {
  const key = options.key ?? randomBytes(24).toString("base64url");
  const allowed = (given: string) => { const a = Buffer.from(given), b = Buffer.from(key); return a.length === b.length && timingSafeEqual(a, b); };

  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const port = (server.address() as { port: number }).port;
    const send = (status: number, value: unknown) => { res.writeHead(status, { ...SAFE, "content-type": "application/json; charset=utf-8" }); res.end(JSON.stringify(value)); };
    // Refuses requests that reach this computer through another site's name.
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host ?? "")) return send(403, { error: "Open the link that was printed in your terminal." });
    const url = new URL(req.url ?? "/", `http://${req.headers.host}`), path = url.pathname, given = url.searchParams.get("key");
    if (path === "/" && given && allowed(given)) { res.writeHead(303, { ...SAFE, location: "/", "set-cookie": `checker_${port}=${key}; HttpOnly; SameSite=Strict; Path=/` }); return res.end(); }
    const cookie = (req.headers.cookie ?? "").split(/;\s*/).find((c) => c.startsWith(`checker_${port}=`))?.slice(`checker_${port}=`.length) ?? "";
    if (!allowed(cookie)) return send(401, { error: "Open the link that was printed in your terminal." });
    if (req.method === "POST" && req.headers.origin !== `http://${req.headers.host}`) return send(403, { error: "This request came from another site." });

    if (path === "/favicon.ico") { res.writeHead(204, SAFE); return res.end(); }
    const asset = req.method === "GET" ? STATIC[path] : undefined;
    if (asset) { res.writeHead(200, { ...SAFE, "content-type": asset[1] }); return res.end(page(asset[0])); }
    if (req.method === "GET" && path === "/api/shipment") return send(200, await view(folder));
    if (req.method === "GET" && path.startsWith("/api/file/")) {
      // Only a file that is in the folder's own list can be asked for, so a path can't reach outside it.
      const name = decodeURIComponent(path.slice("/api/file/".length)), part = (await Shipment.open(folder)).parts.find((p) => p.name === name);
      if (!part || part.problem) return send(404, { error: "Not found." });
      const plain = part.type === "text/plain";
      res.writeHead(200, { ...SAFE, "content-security-policy": "default-src 'none'; frame-ancestors 'self'; style-src 'unsafe-inline'; img-src 'self'", "content-type": plain ? "text/plain; charset=utf-8" : part.type, "content-disposition": "inline" });
      return res.end(plain ? part.text : Buffer.from(part.bytes));
    }
    if (req.method === "POST") {
      const data = await body(req), shipment = await Shipment.open(folder);
      if (path === "/api/decide") {
        const decision = text(data.decision);
        if (decision !== "fix" && decision !== "accept" && decision !== "undo") throw new ShipmentError("Choose fix, accept or undo.");
        shipment.decide(text(data.finding), decision, text(data.reason));
        return send(200, await view(folder));
      }
      if (path === "/api/present") { shipment.setPresent(text(data.date)); return send(200, await view(folder)); }
      if (path === "/api/save") return send(200, { saved: await saveDrafts(folder) });
    }
    return send(404, { error: "Not found." });
  };

  const server = createServer((req, res) => {
    handle(req, res).catch((error: unknown) => {
      const expected = [ShipmentError, ReadingProblem, SyntaxError].some((kind) => error instanceof kind);
      if (!expected) console.error(error);
      if (!res.headersSent) res.writeHead(expected ? 409 : 500, { ...SAFE, "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: error instanceof SyntaxError ? "That wasn't valid JSON." : expected ? (error as Error).message : "Something went wrong. The details are in the terminal." }));
    });
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(options.port ?? 4747, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${(server.address() as { port: number }).port}/?key=${key}`, server }));
  });
}

/** Writes the report and the correction requests into the shipment's folder, for the person to send themselves. */
export async function saveDrafts(folder: string): Promise<string[]> {
  const shipment = await Shipment.open(folder), credit = shipment.credit;
  if (!credit) throw new ShipmentError('Nothing has been read yet. Run "check" on this folder first.');
  const outcome = shipment.outcome(), decisions = shipment.decisions, saved = ["report.md"];
  writeFileSync(join(folder, "report.md"), report(credit, outcome, decisions));
  const list = letters(credit, shipment.docs, outcome, decisions);
  if (list.length) mkdirSync(join(folder, "drafts"), { recursive: true });
  for (const letter of list) { writeFileSync(join(folder, "drafts", letter.file), `Subject: ${letter.subject}\n\n${letter.body}`); saved.push(`drafts/${letter.file}`); }
  return saved;
}
