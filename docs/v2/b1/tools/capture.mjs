// B1 — captures du prototype aux tailles natives (sans châssis) et contrôles automatiques.
// Usage : node docs/v2/b1/tools/capture.mjs [--out docs/v2/b1/captures] [--only motif]
// Démarre un serveur statique sur la racine du dépôt, capture la matrice ci-dessous et écrit report.json :
// débordement horizontal, cibles tactiles < 44 px (téléphone), contraste du texte (WCAG 2.2 AA) calculé sur les couleurs rendues.
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = resolve(new URL("../../../../", import.meta.url).pathname);
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = resolve(ROOT, arg("--out", "docs/v2/b1/captures"));
const ONLY = arg("--only", "");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg" };
const server = createServer(async (req, res) => {
  try { const p = join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname)); if (!p.startsWith(ROOT)) throw 0; res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(await readFile(p)); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

// [nom, paramètres]
const M = [];
const add = (name, p) => M.push([name, p]);
const ALL = ["qg", "pas", "seance", "sport-sheet", "gps-pre", "live", "fin", "resultat", "cap", "retour", "journal", "journal-detail", "journal-edit", "progres", "records", "aventure", "monde", "communaute", "suivis", "boutique", "profil", "sources", "coach", "coach-athlete", "fonctions"];
for (const s of ALL) add(`android-412-${s}`, { plat: "android", w: 412, screen: s, role: s.startsWith("coach") ? "coach" : "sportif", sel: s === "sport-sheet" ? "running" : "", acct: s === "cap" ? "neuf" : "riche" });
for (const w of [320, 360, 390]) for (const s of ["qg", "seance", "live", "communaute", "aventure", "journal"]) add(`android-${w}-${s}`, { plat: "android", w, screen: s });
for (const w of [320, 360]) add(`contre-exemple-6-onglets-${w}`, { plat: "android", w, screen: "qg", arch: "X6", role: "coach" });
for (const s of ["qg", "progres", "communaute", "profil", "aventure"]) add(`archB-android-360-${s}`, { plat: "android", w: 360, screen: s, arch: "B" });
const st = (name, p) => add(`etat-${name}`, { plat: "android", w: 390, ...p });
for (const a of ["neuf", "invite"]) st(`qg-${a}`, { screen: "qg", acct: a });
for (const c of ["chargement", "offline", "erreur", "actif", "finnc"]) st(`qg-${c}`, { screen: "qg", cond: c });
st("qg-suivi", { screen: "qg", role: "suivi" }); st("qg-coach", { screen: "qg", role: "coach" });
st("seance-faute-badmington", { screen: "seance", q: "badmington" }); st("seance-velo", { screen: "seance", q: "velo" }); st("seance-aucun", { screen: "seance", q: "xyzzy" });
st("seance-famille-jeu", { screen: "seance", sel: "fam:jeu" }); st("seance-sortie-active", { screen: "seance", cond: "actif" }); st("feuille-yoga", { screen: "sport-sheet", sel: "yoga" });
for (const c of ["pause", "faible", "perdu", "offline", "deviation", "arret"]) st(`live-${c}`, { screen: "live", cond: c });
st("resultat-hors-ligne", { screen: "resultat", cond: "offline" });
for (const c of ["vide", "chargement", "erreur", "offline"]) st(`journal-${c}`, { screen: "journal", cond: c });
st("journal-doublon", { screen: "journal-detail", sel: "s5" });
for (const a of ["neuf", "invite"]) st(`communaute-${a}`, { screen: "communaute", acct: a });
st("atelier-apercu", { screen: "boutique", sel: "2" });
for (const c of ["solde", "achat", "achete", "offline"]) st(`atelier-${c}`, { screen: "boutique", sel: "4", cond: c });
st("aventure-neuf", { screen: "aventure", acct: "neuf" }); st("aventure-balise", { screen: "aventure", cond: "balise" }); st("aventure-limite", { screen: "aventure", cond: "limite" }); st("aventure-erreur", { screen: "aventure", cond: "erreur" });
for (const r of ["coach", "ultra", "expire", "sportif"]) st(`coach-${r}`, { screen: "coach", role: r });
st("coach-envoi", { screen: "coach-athlete", role: "coach", cond: "envoi" });
st("profil-expire", { screen: "profil", role: "expire" }); st("profil-invite", { screen: "profil", acct: "invite" }); st("suivis-suivi", { screen: "suivis", role: "suivi" });
st("fonctions-boutique", { screen: "fonctions", q: "boutique" }); st("fonctions-stats", { screen: "fonctions", q: "stats" });
for (const s of ["qg", "seance", "journal", "aventure", "communaute"]) add(`webm-390-${s}`, { plat: "webm", w: 390, screen: s });
for (const s of ["qg", "seance", "journal", "coach"]) add(`tablette-768-${s}`, { plat: "tablet", w: 768, h: 1024, screen: s, role: "coach" });
for (const s of ["qg", "seance", "journal", "progres", "aventure", "communaute", "boutique", "profil", "coach", "fonctions"]) add(`desktop-1440-${s}`, { plat: "desktop", w: 1440, h: 900, screen: s, role: s === "coach" ? "ultra" : "sportif" });
add("desktop-1440-coach-envoi", { plat: "desktop", w: 1440, h: 900, screen: "coach", role: "ultra", cond: "envoi" });
add("desktop-1440-aventure-neuf", { plat: "desktop", w: 1440, h: 900, screen: "aventure", acct: "neuf" });
add("desktop-1024-qg", { plat: "desktop", w: 1024, h: 768, screen: "qg" });
add("android-412-qg-page-entiere", { plat: "android", w: 412, h: 0, screen: "qg" });

const AUDIT = () => {
  const lum = (c) => { const m = c.match(/[\d.]+/g); if (!m) return null; const [r, g, b] = m.slice(0, 3).map((v) => { v = v / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return { L: 0.2126 * r + 0.7152 * g + 0.0722 * b, a: m[3] === undefined ? 1 : +m[3] }; };
  const parse = (c) => (c.match(/[\d.]+/g) || []).map(Number);
  const mix = (fg, bg) => { const f = parse(fg), b = parse(bg); const a = f[3] ?? 1; return `rgb(${[0, 1, 2].map((i) => f[i] * a + b[i] * (1 - a)).join(",")})`; };
  const bgOf = (el) => { const stack = []; for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.backgroundImage !== "none" && !cs.backgroundImage.startsWith("linear-gradient")) return null; const c = cs.backgroundColor; const a = parse(c)[3] ?? 1; if (a > 0) { stack.push(c); if (a >= 1) break; } } let out = "rgb(9,12,16)"; for (const c of stack.reverse()) out = mix(c, out); return out; };
  const stage = document.querySelector(".frame");
  const vp = document.querySelector(".viewport");
  const fr = stage.getBoundingClientRect();
  const issues = { overflow: [], targets: [], contrast: [], truncation: [], overlap: [] };
  for (const el of stage.querySelectorAll("*")) { const r = el.getBoundingClientRect(); if (r.width && r.right > fr.right + 1 && getComputedStyle(el).position !== "absolute" && !el.closest(".seg,.chips,.trail,svg,.art,.map")) issues.overflow.push(`${el.tagName.toLowerCase()}.${el.className} → ${Math.round(r.right - fr.right)} px`); }
  if (vp && vp.scrollWidth > vp.clientWidth + 1) issues.overflow.unshift(`viewport défile horizontalement (${vp.scrollWidth} > ${vp.clientWidth})`);
  const phone = !document.querySelector(".shell");
  for (const el of stage.querySelectorAll("button, a, input, [role=tab]")) {
    const r = el.getBoundingClientRect(); if (!r.width || el.disabled || el.closest(".scrim")) continue;
    if (phone && (r.height < 44 || r.width < 44) && !el.matches("input")) issues.targets.push(`${(el.innerText || el.getAttribute("aria-label") || el.className).trim().slice(0, 40)} ${Math.round(r.width)}×${Math.round(r.height)}`);
  }
  for (const el of stage.querySelectorAll("*")) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const cs = getComputedStyle(el); if (cs.visibility === "hidden" || +cs.opacity === 0 || el.closest(".sr,.strip,[aria-hidden=true]")) continue;
    let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity;
    const bg = bgOf(el); if (!bg) continue;
    const fg = lum(mix(cs.color, bg)), b = lum(bg); if (!fg || !b) continue;
    const ratio = (Math.max(fg.L, b.L) + 0.05) / (Math.min(fg.L, b.L) + 0.05);
    const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700;
    const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
    if (ratio < need && op > 0.9 && !el.closest("[disabled]")) issues.contrast.push(`« ${el.textContent.trim().slice(0, 32)} » ${ratio.toFixed(2)} < ${need}`);
  }
  // Troncature : un texte coupé par une ellipse ou un débordement masqué
  for (const el of stage.querySelectorAll(".tab .l, .topbar h1, .navi span, .row .t, .act .n, .btn, .fchip, .seg button, .lstat span")) {
    if (el.closest(".sr") || el.classList.contains("sr")) continue;
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) issues.truncation.push(`« ${el.textContent.trim().slice(0, 30)} » ${el.scrollWidth} > ${el.clientWidth}`);
  }
  // Chevauchement : éléments de la barre du haut contre le texte posé sur la peinture
  const over = document.querySelector(".art .over");
  if (over) { const o = over.getBoundingClientRect(); for (const el of stage.querySelectorAll(".topbar > *")) { if (el.classList.contains("sr")) continue; const r = el.getBoundingClientRect(); if (r.width && r.left < o.right && r.right > o.left && r.top < o.bottom && r.bottom > o.top) issues.overlap.push(`${el.tagName.toLowerCase()} « ${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 24)} » / en-tête peint`); } }
  for (const k of Object.keys(issues)) issues[k] = [...new Set(issues[k])].slice(0, 12);
  return issues;
};

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1100 }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const report = [];
for (const [name, p] of M) {
  if (ONLY && !name.includes(ONLY)) continue;
  const q = new URLSearchParams({ capture: "1", ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, String(v)])) });
  await page.goto(`http://127.0.0.1:${port}/docs/v2/b1/prototype/index.html?${q}`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(60);
  const issues = await page.evaluate(AUDIT);
  await page.locator("#stage").screenshot({ path: join(OUT, `${name}.jpg`), type: "jpeg", quality: 72 });
  report.push({ name, params: p, ...issues });
}
await browser.close(); server.close();
await writeFile(join(OUT, "report.json"), JSON.stringify({ generated: new Date().toISOString(), count: report.length, pageErrors: errors, report }, null, 1));
const sum = (k) => report.filter((r) => r[k].length).length;
console.log(`${report.length} captures · erreurs JS ${errors.length} · débordement ${sum("overflow")} · cibles < 44 px ${sum("targets")} · contraste ${sum("contrast")} · troncature ${sum("truncation")} · chevauchement ${sum("overlap")}`);
for (const r of report) if (r.overflow.length || r.targets.length || r.contrast.length || r.truncation.length || r.overlap.length) console.log(`- ${r.name}: ${[...r.overflow.map((x) => "D " + x), ...r.targets.map((x) => "C " + x), ...r.contrast.map((x) => "K " + x), ...r.truncation.map((x) => "T " + x), ...r.overlap.map((x) => "V " + x)].slice(0, 6).join(" | ")}`);
