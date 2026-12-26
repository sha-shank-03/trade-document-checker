// The review page is reachable only from this computer, only with the key from the printed link, and only by its own page.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { request } from "node:http";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { startServer } from "../src/server.ts";
import { folderOf } from "./helpers.ts";

type Reply = { status: number; headers: Record<string, string | string[] | undefined>; body: string };
let port = 0, folder = "", close = () => {};
const KEY = "test-key-0123456789abcdef";

function call(path: string, options: { method?: string; headers?: Record<string, string>; body?: unknown } = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const data = options.body === undefined ? undefined : JSON.stringify(options.body);
    const req = request({ host: "127.0.0.1", port, path, method: options.method ?? "GET", headers: { host: `127.0.0.1:${port}`, ...(data ? { "content-type": "application/json", "content-length": String(Buffer.byteLength(data)) } : {}), ...options.headers } }, (res) => {
      const parts: Buffer[] = [];
      res.on("data", (part: Buffer) => parts.push(part));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(parts).toString("utf8") }));
    });
    req.on("error", reject);
    req.end(data);
  });
}
const signedIn = () => ({ cookie: `checker_${port}=${KEY}` });
const ownPage = () => ({ ...signedIn(), origin: `http://127.0.0.1:${port}` });

before(async () => {
  folder = (await folderOf("coffee-2-discrepancies")).folder;
  const started = await startServer(folder, { port: 0, key: KEY });
  port = Number(new URL(started.url).port);
  close = () => started.server.close();
});
after(() => close());

test("nothing is shown without the key from the printed link", async () => {
  for (const path of ["/", "/api/shipment", "/api/file/draft.pdf", "/app.js"]) assert.equal((await call(path)).status, 401, path);
  assert.equal((await call("/?key=wrong")).status, 401);
  assert.equal((await call("/api/shipment", { headers: { cookie: `checker_${port}=wrong` } })).status, 401);
});
test("the link sets a cookie that scripts can't read and other sites can't send", async () => {
  const reply = await call(`/?key=${KEY}`);
  assert.equal(reply.status, 303);
  assert.equal(reply.headers.location, "/");
  assert.match(String(reply.headers["set-cookie"]), /HttpOnly; SameSite=Strict/);
});
test("a request that arrives under another site's name is refused", async () => {
  assert.equal((await call("/api/shipment", { headers: { ...signedIn(), host: "evil.example" } })).status, 403);
  assert.equal((await call("/api/shipment", { headers: { ...signedIn(), host: `127.0.0.1.evil.example:${port}` } })).status, 403);
});
test("the page and its data come with a strict content policy", async () => {
  const page = await call("/", { headers: signedIn() });
  assert.equal(page.status, 200);
  assert.match(String(page.headers["content-security-policy"]), /default-src 'none'; script-src 'self'/);
  assert.equal(page.headers["x-content-type-options"], "nosniff");
  assert.doesNotMatch(page.body, /<script(?![^>]*src=)/, "no inline script");
  const data = JSON.parse((await call("/api/shipment", { headers: signedIn() })).body);
  assert.equal(data.credit.number, "HHB-IM-2026-004187");
  assert.equal(data.counts.discrepancy, 8);
  assert.equal(data.standing.ready, false);
});
test("only files in the shipment's own folder can be opened", async () => {
  const pdf = await call("/api/file/draft.pdf", { headers: signedIn() });
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers["content-type"], "application/pdf");
  for (const path of ["/api/file/..%2Fpackage.json", "/api/file/.checker%2Freadings.json", "/api/file/%2Fetc%2Fpasswd", "/api/file/nothing.pdf"]) assert.equal((await call(path, { headers: signedIn() })).status, 404, path);
});
test("a decision is taken only from the page itself", async () => {
  const data = JSON.parse((await call("/api/shipment", { headers: signedIn() })).body), finding = data.findings[0].id;
  const body = { finding, decision: "accept", reason: "The buyer agreed." };
  assert.equal((await call("/api/decide", { method: "POST", headers: signedIn(), body })).status, 403, "no origin");
  assert.equal((await call("/api/decide", { method: "POST", headers: { ...signedIn(), origin: "http://evil.example" }, body })).status, 403);
  assert.equal((await call("/api/decide", { method: "POST", headers: { origin: `http://127.0.0.1:${port}` }, body })).status, 401, "no key");
  assert.equal(JSON.parse((await call("/api/shipment", { headers: signedIn() })).body).findings[0].decision, null);
  const done = await call("/api/decide", { method: "POST", headers: ownPage(), body });
  assert.equal(done.status, 200);
  assert.equal(JSON.parse(done.body).findings[0].decision.reason, "The buyer agreed.");
});
test("a bad request is turned down with a plain reason", async () => {
  const data = JSON.parse((await call("/api/shipment", { headers: signedIn() })).body), finding = data.findings[1].id;
  const refused = await call("/api/decide", { method: "POST", headers: ownPage(), body: { finding, decision: "accept", reason: "" } });
  assert.equal(refused.status, 409);
  assert.match(JSON.parse(refused.body).error, /Say why/);
  assert.equal((await call("/api/decide", { method: "POST", headers: ownPage(), body: { finding, decision: "send" } })).status, 409);
  assert.equal((await call("/api/present", { method: "POST", headers: ownPage(), body: { date: "tomorrow" } })).status, 409);
  assert.equal((await call("/api/send", { method: "POST", headers: ownPage(), body: {} })).status, 404, "there is no way to send anything");
});
test("the day of presentation can be changed, and drafts are written only when asked", async () => {
  const moved = JSON.parse((await call("/api/present", { method: "POST", headers: ownPage(), body: { date: "2026-12-01" } })).body);
  assert.equal(moved.present, "2026-12-01");
  assert.ok(!moved.findings.some((f: { code: string }) => f.code === "LATE_PRESENTATION"));
  assert.ok(!existsSync(join(folder, "report.md")));
  const saved = JSON.parse((await call("/api/save", { method: "POST", headers: ownPage(), body: {} })).body);
  assert.deepEqual(saved.saved, ["report.md"]);
  assert.ok(existsSync(join(folder, "report.md")));
});
