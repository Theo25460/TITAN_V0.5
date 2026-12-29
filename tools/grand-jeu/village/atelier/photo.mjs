// Photos de travail : node atelier/photo.mjs page.html dossier 'JS à exécuter' … ; sert le chapitre en local, coupe tout le réseau extérieur.
import { createRequire } from "node:module"; import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const { chromium } = createRequire("/opt/node-tools/")("playwright"); const R = path.resolve(process.env.RACINE || path.join(path.dirname(fileURLToPath(import.meta.url)), "..", ".."));     // RACINE : un autre dossier à servir, par exemple celui de la page privée
const TY = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".wasm": "application/wasm", ".mp3": "audio/mpeg" };
export const servir = () => new Promise((ok) => { const s = http.createServer((q, r) => { const f = path.join(R, decodeURIComponent(new URL(q.url, "http://x").pathname)); if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TY[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); }).listen(0, "127.0.0.1", () => ok({ port: s.address().port, fin: () => s.close() })); });
// une erreur du jeu est toujours un échec, même si tout le reste a l'air de marcher : l'outil qui s'arrête le dit, et finit en échec
export const erreurs = []; process.on("exit", () => { if (erreurs.length) { console.log("  NON ", erreurs.length, "erreur(s) du jeu :", [...new Set(erreurs)].join(" | ").slice(0, 400)); process.exitCode = 1; } });
export async function ouvrir(page, { l = 390, h = 844, dpr = 1.5, tactile = true } = {}) {
  const s = await servir(), n = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), c = await n.newContext({ viewport: { width: l, height: h }, deviceScaleFactor: dpr, hasTouch: tactile, isMobile: tactile });
  await c.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  const p = await c.newPage(); p.on("console", (m) => { const t = m.text(); if (!/GPU stall|GroupMarker/.test(t)) console.log("·", t.slice(0, 1800)); }); p.on("pageerror", (e) => { erreurs.push(String(e)); console.log("ERREUR", String(e.stack || e).slice(0, 1200)); }); p.on("response", (r) => { if (r.status() >= 400) console.log(r.status(), r.url()); });
  // LENT=10 : sur une machine sans carte graphique, on ne dessine qu'une image sur dix ; le jeu, lui, avance à chaque pas. Rien de ce qui est contrôlé ne change
  if (+process.env.LENT) await p.addInitScript((k) => { let J; Object.defineProperty(window, "J", { configurable: true, get: () => J, set(v) { J = v; const m = v.m, d = m.dessiner.bind(m); let i = 0; m.dessiner = (...a) => (i++ % k ? undefined : d(...a)); } }); }, +process.env.LENT);
  await p.goto(`http://127.0.0.1:${s.port}/${page}`); return { p, c, n, fin: async () => { await n.close(); s.fin(); } };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , page, dos, ...js] = process.argv; const o = {}; if (process.env.TAILLE) [o.l, o.h] = process.env.TAILLE.split("x").map(Number); if (process.env.DPR) o.dpr = +process.env.DPR;
  const { p, fin } = await ouvrir(page, o); const t0 = Date.now();
  try { await p.waitForFunction(() => window.PRET || window.RATE, null, { timeout: 60000 }); console.log("prêt", Date.now() - t0, "ms"); fs.mkdirSync(dos, { recursive: true });
    for (let i = 0; i < js.length; i++) { const t = Date.now(); const r = await p.evaluate(js[i]); if (r !== undefined && r !== null) console.log(JSON.stringify(r)); await p.screenshot({ path: `${dos}/${String(i + 1).padStart(2, "0")}.png` }); console.log("photo", i + 1, Date.now() - t, "ms"); } } catch (e) { console.log("ARRET", String(e).slice(0, 600)); await p.screenshot({ path: `${dos}/arret.png` }).catch(() => {}); } finally { await fin(); }
}
