// Trois captures et une courte vidéo de l'essai, image par image : le même film sur n'importe quelle machine. Réseau extérieur coupé.
// La plongée dans l'arbre vient de village-essai.mp4, recopiée telle quelle au début et à la fin.
//   node tools/grand-jeu/memoire/arbre/film.mjs <dossier de sortie>      (ffmpeg ; PW_CHROMIUM si Chromium est ailleurs)
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const sortie = process.argv[2]; if (!sortie) throw new Error("un dossier de sortie");
const { chromium } = createRequire(import.meta.url)("playwright"), racine = fileURLToPath(new URL("../../../..", import.meta.url)), images = `${sortie}/images`;
mkdirSync(images, { recursive: true });
const TYPES = { mjs: "text/javascript", html: "text/html", css: "text/css", woff2: "font/woff2", jpg: "image/jpeg" };
const serveur = createServer(async (q, r) => { try { const p = new URL(q.url, "http://x").pathname, b = await readFile(racine + p); r.writeHead(200, { "content-type": TYPES[p.split(".").pop()] || "text/plain" }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise((r) => serveur.listen(0, "127.0.0.1", r));
const navigateur = await chromium.launch({ ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}), args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await contexte.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
const page = await contexte.newPage(); page.on("pageerror", (e) => { console.error(e); process.exitCode = 1; });
await page.goto(`http://127.0.0.1:${serveur.address().port}/tools/grand-jeu/memoire/arbre/index.html?film`);
await page.waitForFunction(() => window.pret); await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => { const d = document.createElement("i"); d.id = "doigt"; d.style.cssText = "position:fixed;left:-26px;top:-26px;width:52px;height:52px;border-radius:50%;background:rgba(255,255,255,.28);border:2px solid rgba(255,255,255,.75);z-index:9;opacity:0;pointer-events:none"; document.body.append(d); });

let n = 0; const PAS = 1000 / 30;
/** Une image. doigt : [x, y] ou null. */
async function image(doigt = null, pousse = 0) {
  await page.evaluate(([ms, d, p]) => { const e = document.getElementById("doigt"); e.style.opacity = d ? 1 : 0; if (d) e.style.transform = `translate(${d[0]}px,${d[1]}px)`; if (window.arbre) { if (p) arbre.essai.pousser(p); arbre.avancer(ms); } }, [PAS, doigt, pousse]);
  await page.screenshot({ path: `${images}/${String(n++).padStart(4, "0")}.jpg`, type: "jpeg", quality: 92 });
}
const attendre = async (s) => { for (let i = 0; i < s * 30; i++) await image(); };
const centre = (sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
async function toucher(xy, faire) { for (let i = 0; i < 7; i++) await image(xy); await faire(); for (let i = 0; i < 3; i++) await image(xy); }
async function glisser(de, a, s, elan) { const k = Math.round(s * 30); let y = de; for (let i = 1; i <= k; i++) { const t = i / k, v = de + (a - de) * t * t * (3 - 2 * t); await image([205, v], v - y); y = v; } await page.evaluate((v) => arbre.essai.lancer(v), elan); }
const village = `${sortie}/village`; mkdirSync(village, { recursive: true });
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", fileURLToPath(new URL("village-essai.mp4", import.meta.url)), "-vf", "scale=780:1688", "-q:v", "2", `${village}/%04d.jpg`]);
/** Les images du village, de la première à la dernière demandée (dès 1). */
const plonger = (de, a) => readdirSync(village).sort().slice(de - 1, a).forEach((f) => copyFileSync(`${village}/${f}`, `${images}/${String(n++).padStart(4, "0")}.jpg`));
const photo = (nom) => page.screenshot({ path: `${sortie}/${nom}.png` });

await attendre(1.1); await toucher([188, 508], async () => {}); plonger(1, 68); await page.click("#entrer"); await page.waitForSelector(".arbre-souvenirs"); await attendre(3); await photo("1-tout");
await glisser(330, 640, 0.7, 4); await attendre(1.1); await glisser(300, 660, 0.6, 8); await attendre(1.9);
await toucher(await centre("[data-tri=premieres]"), () => page.click("[data-tri=premieres]")); await attendre(2.2); await photo("2-premieres-fois");
await glisser(300, 600, 0.7, 3.4); await attendre(1.3);
await page.evaluate(() => arbre.essai.aller(arbre.essai.noms().findIndex((x) => x.startsWith("temps course 5 30")))); await attendre(1);
const la = await page.evaluate(() => { const p = arbre.essai.ou("temps course 5 30"); return [p.x, p.y]; }); await toucher(la, () => page.evaluate(() => arbre.essai.ouvrir("temps course 5 30"))); await attendre(2.6); await photo("3-ouverte");
await toucher(await centre("[data-r=fermer]"), () => page.click("[data-r=fermer]")); await attendre(0.8);
await toucher(await centre("[data-tri=sports]"), () => page.click("[data-tri=sports]")); await attendre(2.2);
await toucher(await centre("[data-r=sortir]"), async () => { await page.click("[data-r=sortir]"); await page.waitForSelector("[data-etat=sort]"); }); await attendre(0.75); plonger(72, 999); await attendre(0.8);
await navigateur.close(); serveur.close();
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "30", "-i", `${images}/%04d.jpg`, "-c:v", "libx264", "-crf", "24", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${sortie}/arbre.mp4`]);
for (const d of [images, village]) rmSync(d, { recursive: true }); console.log(`${(n / 30).toFixed(1)} s`);
