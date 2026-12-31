// GP03, HD3-PUB-10 : l'image de présentation de la fiche Google Play, docs/play-store/feature-graphic-1024x500.png. Rien n'est envoyé à Google.
// Les captures de l'application, pour Google et pour Apple, viennent de tools/store-screenshots.mjs.
// Usage : node tools/build-public.mjs && node tools/play-screenshots.mjs
import { execFileSync, spawn } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { deflateSync, inflateSync } from "node:zlib";
import { createServer } from "node:net";
import { pathToFileURL } from "node:url";
import { HORS_LIGNE } from "./lib/hors-ligne.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const OUT = ROOT + "docs/play-store/";
const PRESENTATION = "feature-graphic-1024x500.png";
const freePort = () => new Promise((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });

// Chromium writes RGBA PNGs; Play wants a 24-bit image without alpha. Re-encode as 8-bit RGB (colour type 2), compositing on the opaque page colour.
function crc32(buf) {
  let c, crc = ~0;
  for (let i = 0; i < buf.length; i++) { c = (crc ^ buf[i]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; crc = (crc >>> 8) ^ c; }
  return ~crc >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, "ascii"); data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
function pngToRgb(png) {
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20), depth = png[24], type = png[25];
  if (depth !== 8 || (type !== 6 && type !== 2)) throw new Error("unexpected PNG format " + depth + "/" + type);
  const bpp = type === 6 ? 4 : 3, idat = [];
  for (let o = 8; o < png.length;) { const len = png.readUInt32BE(o); if (png.toString("ascii", o + 4, o + 8) === "IDAT") idat.push(png.subarray(o + 8, o + 8 + len)); o += 12 + len; }
  const raw = inflateSync(Buffer.concat(idat)), stride = w * bpp, rows = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? rows[y * stride + x - bpp] : 0, b = y ? rows[(y - 1) * stride + x] : 0, c = x >= bpp && y ? rows[(y - 1) * stride + x - bpp] : 0;
      let v = src[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      rows[y * stride + x] = v & 255;
    }
  }
  const out = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * stride + x * bpp, o = y * (w * 3 + 1) + 1 + x * 3, al = bpp === 4 ? rows[i + 3] / 255 : 1;
    for (let k = 0; k < 3; k++) out[o + k] = Math.round(rows[i + k] * al + 11 * (1 - al));
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([png.subarray(0, 8), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(out, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

// Feature graphic: existing brand assets only (the scene of the public home page, logo-512.png, Archivo) and the site tagline, no extra claim.
const GRAPHIC_HTML = `<!doctype html><html lang="fr"><meta charset="utf-8"><style>
@font-face{font-family:Archivo;src:url(/css/fonts/archivo-latin-variable.woff2) format("woff2-variations");font-weight:100 900;font-stretch:62% 125%}
*{box-sizing:border-box;margin:0}
body{width:1024px;height:500px;overflow:hidden;background:#0b1117;font-family:Archivo,system-ui,sans-serif;position:relative}
.bg{position:absolute;inset:0;background:url(/image/vitrine/aube-1600.webp) -120px -190px/1500px auto no-repeat}
.shade{position:absolute;inset:0;background:linear-gradient(90deg,#0b1117 0%,#0b1117 32%,rgba(11,17,23,.72) 50%,rgba(11,17,23,0) 70%)}
.brand{position:absolute;left:64px;top:56px;display:flex;align-items:center;gap:16px;color:#f4f7fa;font-weight:800;font-size:30px;letter-spacing:.14em}
.brand img{width:56px;height:56px;border-radius:14px}
h1{position:absolute;left:64px;top:158px;font-size:68px;line-height:1.02;font-weight:800;font-stretch:78%;color:#f4f7fa;letter-spacing:-.01em}
h1 em{font-style:normal;color:#3ddcea;display:block}
</style><div class="bg"></div><div class="shade"></div>
<div class="brand"><img src="/image/logo-512.png" alt="">TITAN</div>
<h1>Ton sport réel.<em>Une progression<br>qui dure.</em></h1></html>`;

async function featureGraphic(browser, BASE) {
  const context = await browser.newContext({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1, locale: "fr-FR", serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  const page = await context.newPage();
  await page.goto(BASE + "/404.html", { waitUntil: "load" });
  await page.setContent(GRAPHIC_HTML, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete));
  await page.waitForTimeout(300);
  const png = await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: 1024, height: 500 } });
  writeFileSync(OUT + PRESENTATION, pngToRgb(png));
  await context.close();
  console.log(PRESENTATION);
}

async function main() {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ args: HORS_LIGNE, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  try {
    if (!existsSync(ROOT + "dist/index.html")) execFileSync(process.execPath, ["tools/build-public.mjs"], { cwd: ROOT, stdio: "inherit" });
    const port = await freePort(), BASE = `http://127.0.0.1:${port}`;
    const server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
    try {
      for (let k = 0; k < 50; k++) { try { if ((await fetch(BASE + "/")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
      await featureGraphic(browser, BASE);
    } finally { server.kill(); }
  } finally { await browser.close(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e); process.exit(1); });
