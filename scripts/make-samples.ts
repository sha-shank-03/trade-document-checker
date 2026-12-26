// Makes the sample shipments and their answer key again. Only for changing the samples.
// It needs Playwright with Chromium, which isn't installed with the checker:
//   npm install --no-save playwright && npx playwright install chromium
// The recorded readings in each sample's .checker folder belong to the exact files, so a sample that is
// made again has to be read again (npm run eval:live -- --record). Name the samples to make: coffee, garments.
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseCredit } from "../src/reading.ts";
import { SAMPLES } from "./samples/all.ts";

// Words that name a file ("packing-list.pdf") limit the work to those files, so the other files keep their bytes and their recorded readings.
const words = process.argv.slice(2), files = words.filter((w) => /\.\w{2,4}$/.test(w)), only = words.filter((w) => !files.includes(w));
const root = fileURLToPath(new URL("..", import.meta.url)), out = join(root, "samples"), truth = join(root, "evals", "truth");
const { chromium } = createRequire(import.meta.url)("playwright") as { chromium: { launch(): Promise<any> } };
const browser = await chromium.launch(), made = new Map<string, Uint8Array>();

/** The same page gives the same file, so a document that is the same in two shipments is read once. */
async function render(html: string, as: "pdf" | "scan" | "photo"): Promise<Uint8Array> {
  const before = made.get(html);
  if (before) return before;
  const page = await browser.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2 });
  try {
    await page.setContent(html);
    await page.evaluate("document.fonts.ready");
    let bytes: Uint8Array;
    if (as === "pdf") bytes = await page.pdf({ format: "A4", printBackground: true });
    else {
      const shot = (await page.screenshot({ type: "jpeg", quality: 60, fullPage: true })) as Buffer;
      if (as === "photo") bytes = shot;
      else { await page.setContent(`<style>@page{margin:0}*{margin:0}img{width:100%;display:block}</style><img src="data:image/jpeg;base64,${shot.toString("base64")}">`); bytes = await page.pdf({ format: "A4", printBackground: true }); }
    }
    made.set(html, bytes);
    return bytes;
  } finally { await page.close(); }
}

mkdirSync(truth, { recursive: true });
for (const sample of SAMPLES) {
  const credit = parseCredit(sample.credit.reading, { text: sample.credit.files.map((f) => f.text).join("\n"), picture: false });
  const key = { about: sample.about, present: sample.present, expect: sample.expect, checks: sample.checks ?? [], credit: sample.credit.reading, docs: Object.fromEntries(sample.papers.map((p) => [p.file, p.reading(credit)])) };
  writeFileSync(join(truth, `${sample.name}.json`), `${JSON.stringify(key, null, 1)}\n`);
  if (only.length ? !only.some((word) => sample.name.includes(word)) : existsSync(join(out, sample.name))) continue;
  const folder = join(out, sample.name);
  if (files.length && existsSync(folder)) {
    for (const paper of sample.papers) if (files.includes(paper.file)) writeFileSync(join(folder, paper.file), await render(paper.page(), paper.as));
    console.log(`${sample.name}: made ${files.join(", ")} again`);
    continue;
  }
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  for (const file of sample.credit.files) writeFileSync(join(folder, file.name), file.text);
  for (const paper of sample.papers) writeFileSync(join(folder, paper.file), await render(paper.page(), paper.as));
  console.log(`${sample.name}: ${readdirSync(folder).length} files`);
}
await browser.close();
