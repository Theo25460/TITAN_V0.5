// The printable sheets of /modele-carnet-entrainement as PDF files, printed by Chromium from the page itself, network cut.
//   node tools/build-public-docs.mjs && node tools/build-public.mjs && node tools/build-paper-pdf.mjs   (needs Playwright)
// Run it again when tools/lib/training-templates.mjs or css/print-templates.css changes, then rebuild dist/.
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { sheets, pdfPath } from "./lib/training-templates.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const TYPES = { html: "text/html; charset=utf-8", css: "text/css", js: "text/javascript", woff2: "font/woff2", svg: "image/svg+xml", webp: "image/webp" };
const server = createServer((req, res) => {
  const path = decodeURIComponent(req.url.split("?")[0]), file = `dist${path}${/\.\w+$/.test(path) ? "" : ".html"}`;
  if (path.includes("..") || !existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[file.split(".").pop()] || "application/octet-stream" });
  res.end(readFileSync(file));
}).listen(0, "127.0.0.1");
await new Promise((ready) => server.once("listening", ready));
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"));
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/modele-carnet-entrainement`);
  await page.evaluate(() => document.fonts.ready);
  for (const { id, title } of sheets) {
    await page.evaluate(([only, name]) => {
      document.title = name;
      document.querySelector(".papers").setAttribute("data-print-only", "");
      for (const paper of document.querySelectorAll(".paper")) paper.toggleAttribute("data-printing", paper.id === `fiche-${only}`);
    }, [id, title]);
    const pdf = await page.pdf({ format: "A4", preferCSSPageSize: true, printBackground: true });
    const pages = pdf.toString("latin1").match(/\/Type\s*\/Page\b/g).length;
    if (pages !== 1) throw new Error(`${id} : ${pages} pages au lieu d'une`);
    // The day of the build is not part of the sheet: two runs give the same file.
    writeFileSync(pdfPath(id).slice(1), Buffer.from(pdf.toString("latin1").replace(/\/(CreationDate|ModDate) \(D:\d{14}/g, "/$1 (D:20270101000000"), "latin1"));
    console.log(`${pdfPath(id)} : ${Math.round(pdf.length / 1024)} Ko`);
  }
} finally { await browser.close(); server.close(); }
