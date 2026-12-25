// GP03, HD3-PUB-10 : les images de la fiche Google Play, prises sur les vrais écrans de l'application, réseau coupé, données inventées, jour fixe.
// Les six captures vont dans mobile/docs/play-store/, l'image de présentation dans docs/play-store/. Rien n'est envoyé à Google.
// Usage : (cd mobile && TITAN_PREVIEW=1 npx expo export --platform web --output-dir <aperçu>)
//         node tools/build-public.mjs && node tools/play-screenshots.mjs --application <aperçu> [fichier…]
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer as serveurWeb } from "node:http";
import { deflateSync, inflateSync } from "node:zlib";
import { createServer } from "node:net";
import { extname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { HORS_LIGNE } from "./lib/hors-ligne.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const OUT = ROOT + "docs/play-store/";
const PHONES = ROOT + "mobile/docs/play-store/";
const PRESENTATION = "feature-graphic-1024x500.png";
/** Un jeudi : les semaines et les mois montrés restent les mêmes à chaque passage. */
const JOUR = "2026-12-24T18:40:00+01:00";
/** 412 × 824 dp, sortis en 1080 × 2160 : le rapport 2:1, le plus haut que la Play Console accepte. */
const ECRAN = { width: 412, height: 824 };
/** Les six captures, dans l'ordre de la fiche : le fichier, l'écran de l'aperçu et ce qu'il montre (repris par le README). */
export const ECRANS = [
  { fichier: "phone-01-accueil.png", ecran: "QG", montre: "L’accueil : la semaine en cours et les douze dernières." },
  { fichier: "phone-02-seance.png", ecran: "SessionForm?sport=running", montre: "Noter une course : la distance, la durée, le ressenti." },
  { fichier: "phone-03-statistiques.png", ecran: "Progress?tab=stats&sport=running", montre: "Les statistiques de course, en une phrase par graphique." },
  { fichier: "phone-04-records.png", ecran: "Progress?tab=records&sport=running", montre: "Les records de course, du plus récent au plus ancien." },
  { fichier: "phone-05-aventure.png", ecran: "Adventure", toucher: "Continuer", montre: "L’aventure : la carte du monde et la prochaine balise." },
  { fichier: "phone-06-communaute.png", ecran: "Community", montre: "La communauté : les séances des amis." },
];
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".ttf": "font/ttf", ".webp": "image/webp", ".png": "image/png" };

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

// Feature graphic: existing brand assets only (og-titan.jpg scenery, logo-512.png, Archivo) and the site tagline, no extra claim.
const GRAPHIC_HTML = `<!doctype html><html lang="fr"><meta charset="utf-8"><style>
@font-face{font-family:Archivo;src:url(/css/fonts/archivo-latin-variable.woff2) format("woff2-variations");font-weight:100 900;font-stretch:62% 125%}
*{box-sizing:border-box;margin:0}
body{width:1024px;height:500px;overflow:hidden;background:#0b1117;font-family:Archivo,system-ui,sans-serif;position:relative}
.bg{position:absolute;inset:0;background:url(/image/og-titan.jpg) -470px -80px/1500px auto no-repeat;filter:brightness(1.35)}
.shade{position:absolute;inset:0;background:linear-gradient(90deg,#0b1117 0%,#0b1117 40%,rgba(11,17,23,.8) 58%,rgba(11,17,23,.2) 100%)}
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

/** Les six écrans de l'application, tels qu'un téléphone Android les montre. */
async function captures(browser, apercu, noms) {
  const racine = resolve(apercu);
  if (!existsSync(join(racine, "index.html"))) throw new Error(`${racine} : aucun aperçu de l'application`);
  const serveur = serveurWeb((q, r) => {
    const f = resolve(racine, `.${decodeURIComponent(q.url.split("?")[0])}`);
    const vrai = f.startsWith(racine + sep) && existsSync(f) && statSync(f).isFile() ? f : join(racine, "index.html");
    r.setHeader("content-type", TYPES[extname(vrai)] || "application/octet-stream");
    r.end(readFileSync(vrai));
  });
  await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
  try {
    for (const e of ECRANS.filter((x) => !noms.length || noms.includes(x.fichier))) {
      const context = await browser.newContext({ viewport: ECRAN, deviceScaleFactor: 1080 / ECRAN.width, isMobile: true, hasTouch: true, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce" });
      await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
      const page = await context.newPage(), erreurs = [];
      page.on("pageerror", (x) => erreurs.push(x.message));
      await page.clock.setFixedTime(new Date(JOUR));
      await page.goto(`http://127.0.0.1:${serveur.address().port}/#${e.ecran}`);
      await page.waitForSelector("body[data-preview-ready]", { timeout: 30000 });
      await page.waitForTimeout(1200);
      // La balise du jour s'allume d'abord ; la carte vient après, puis son message s'efface.
      if (e.toucher) { await page.getByRole("button", { name: e.toucher, exact: true }).click(); await page.waitForTimeout(8000); }
      const png = pngToRgb(await page.screenshot({ type: "png" }));
      if (erreurs.length) throw new Error(`${e.fichier} : ${erreurs.join(" | ")}`);
      if (png.readUInt32BE(16) !== 1080 || png.readUInt32BE(20) !== 2160) throw new Error(`${e.fichier} : ${png.readUInt32BE(16)} × ${png.readUInt32BE(20)}`);
      writeFileSync(PHONES + e.fichier, png);
      await context.close();
      console.log(`${e.fichier} : ${Math.round(png.length / 1024)} Ko`);
    }
  } finally { serveur.close(); }
}

async function main() {
  const args = process.argv.slice(2), i = args.indexOf("--application"), apercu = i >= 0 ? args.splice(i, 2)[1] : null;
  for (const n of args) if (n !== PRESENTATION && !ECRANS.some((e) => e.fichier === n)) throw new Error(`${n} : fichier inconnu`);
  const telephones = !args.length || args.some((n) => n !== PRESENTATION);
  if (telephones && !apercu) throw new Error("donner l'aperçu de l'application avec --application <dossier>");
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ args: HORS_LIGNE, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  try {
    mkdirSync(PHONES, { recursive: true });
    if (telephones) await captures(browser, apercu, args);
    if (args.length && !args.includes(PRESENTATION)) return;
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
