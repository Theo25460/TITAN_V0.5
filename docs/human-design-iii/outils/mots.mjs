// mots.mjs <copie construite>… : les mots que l'on voit sur les dix écrans principaux du site, à 390 px, compte régulier (TXT-01). Donner
// d'abord la copie d'avant, puis celle d'aujourd'hui. Pour l'application : APERCU=1 et deux exports du banc d'aperçu
// (TITAN_PREVIEW=1 npx expo export --platform web). Un mot : une suite de lettres ou de chiffres ; ce qui est replié ou dit seulement au
// lecteur d'écran ne compte pas, la barre de navigation non plus. TEXTE=1 écrit aussi le texte lu. Réseau coupé.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright";
import { HORS_LIGNE } from "../../../tools/lib/hors-ligne.mjs";
import { ouvrir } from "./ecrans.mjs";

const SITE = { Accueil: "/aujourdhui", Planning: "/prevoir", "Saisie d'une course": "/training?sport=running", Séances: "/journal", "Une séance": "/journal?session=00000000-0000-4000-8000-000000100000", Statistiques: "/stats", Records: "/records", Aventure: "/adventure", Communauté: "/social", Profil: "/profile" };
const APPLI = { Accueil: "QG", Planning: "Plan", "Saisie d'une course": "SessionForm?sport=running", Séances: "Progress?tab=sessions", "Une séance": "SessionDetail?id=p0000000-0000-4000-8000-000000000001", Statistiques: "Progress?tab=stats", Records: "Progress?tab=records", Aventure: "Adventure", Communauté: "Community", Profil: "Profile" };
/** Là où l'ancienne version rangeait la même chose ailleurs. */
const AVANT = { Séances: "Journal", Records: "Records" };

/** Jouée dans la page : le texte visible, mot à mot. */
function lire(racine) {
  const m = document.querySelector(racine) || document.body, dits = [], file = document.createTreeWalker(m, NodeFilter.SHOW_TEXT);
  for (let n = file.nextNode(); n; n = file.nextNode()) {
    const e = n.parentElement; if (!n.data.trim() || !e || e.closest("script,style,noscript,template,[data-testid=accessible-tab-bar],[role=tab][data-testid^=tab-],nav[aria-label*='rincipale'],[inert]") || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    let cache = false; for (let q = e; q && q !== document.body; q = q.parentElement) if (q.offsetWidth <= 1 && q.offsetHeight <= 1 && !(q instanceof SVGElement) && getComputedStyle(q).overflow !== "visible") cache = true;
    if (!cache) dits.push(n.data.replace(/\s+/g, " ").trim());
  }
  return { mots: (dits.join(" ").match(/[\p{L}\p{N}]+/gu) || []).length, texte: dits.join(" | ") };
}

async function site(copie) {
  const o = await ouvrir(copie, "regulier", { instant: "2026-12-24T12:00" }), c = await o.contexte(390), res = {};
  for (const [n, a] of Object.entries(SITE)) {
    const p = await c.newPage(); await p.goto(o.adresse + a, { waitUntil: "load" });
    await p.waitForFunction(() => window.titanCloudHistoryLoadedAt && !document.querySelector('main [aria-busy="true"]'), null, { timeout: 9000 }).catch(() => {});
    await p.waitForTimeout(1500);
    // L'ancien site ouvrait une séance dans une feuille, au-dessus du journal.
    res[n] = { ...(await p.evaluate(lire, (await p.locator("dialog[open]").count()) ? "dialog[open]" : "main")), adresse: new URL(p.url()).pathname + new URL(p.url()).search }; await p.close();
  }
  await o.fermer(); return res;
}

async function appli(dossier, avant) {
  const types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".ttf": "font/ttf", ".webp": "image/webp", ".png": "image/png" };
  const serveur = createServer((q, r) => { let f = join(resolve(dossier), decodeURIComponent(q.url.split("?")[0])); if (!existsSync(f) || statSync(f).isDirectory()) f = join(resolve(dossier), "index.html"); r.setHeader("content-type", types[extname(f)] || "application/octet-stream"); createReadStream(f).pipe(r); });
  await new Promise((r) => serveur.listen(0, r));
  const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined), args: HORS_LIGNE }), res = {};
  for (const [n, e] of Object.entries(avant ? { ...APPLI, ...AVANT } : APPLI)) {
    const p = await b.newPage({ viewport: { width: 390, height: 6000 } }); await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
    await p.goto(`http://127.0.0.1:${serveur.address().port}/#${e}`); const pret = await p.waitForSelector("body[data-preview-ready]", { timeout: 20000 }).then(() => "", () => "pas prêt");
    await p.waitForTimeout(1500); res[n] = { ...(await p.evaluate(lire, "body")), adresse: e + pret }; await p.close();
  }
  await b.close(); serveur.close(); return res;
}

const copies = process.argv.slice(2), mesures = [];
for (const [i, c] of copies.entries()) mesures.push(await (process.env.APERCU ? appli : site)(c, i === 0 && copies.length > 1));
for (const n of Object.keys(mesures[0])) {
  const v = mesures.map((m) => m[n].mots);
  console.log(`| ${n} | ${v.join(" | ")} |${v.length > 1 ? ` ${Math.round((100 * v.at(-1)) / v[0])} % |` : ""}`);
  if (process.env.TEXTE) for (const m of mesures) console.log(`   ${m[n].adresse} : ${m[n].texte.slice(0, Number(process.env.TEXTE) > 1 ? Number(process.env.TEXTE) : 600)}`);
}
if (mesures.length > 1) { const t = mesures.map((m) => Object.values(m).reduce((s, x) => s + x.mots, 0)); console.log(`| Les dix | ${t.join(" | ")} | ${Math.round((100 * t.at(-1)) / t[0])} % |`); }
process.exit(0);
