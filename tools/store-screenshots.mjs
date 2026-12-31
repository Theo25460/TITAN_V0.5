// Les images des deux magasins, le village ouvert, en trois langues : les vrais écrans de l'application (aperçu TITAN_PREVIEW=1) et le vrai jeu, réseau
// coupé, compte et séances inventés, jour fixe. Rien n'est envoyé à Google ni à Apple.
// Usage : (cd mobile && TITAN_PREVIEW=1 EXPO_OFFLINE=1 npx expo export --platform web --output-dir <aperçu>)
//         node tools/store-screenshots.mjs --application <aperçu> [--sortie <dossier>] [texte à trouver dans le nom…]
// Sans --sortie : mobile/docs/play-store/<langue>/ et mobile/docs/app-store/<langue>/.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, resolve, sep } from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { PROFILS, partie } from "./grand-jeu/progression/simulation.mjs";
import { HORS_LIGNE } from "./lib/hors-ligne.mjs";

const VILLAGE = new URL("../mobile/assets/village/", import.meta.url).pathname;
/** Un jeudi, en plein jour : le village est éclairé, et deux passages montrent les mêmes semaines. */
const JOUR = "2026-12-24T11:40:00+01:00";
/** Dix mois de sport, trois séances par semaine, joués par les vraies règles : tout est bâti, rien n'est abîmé et aucune attaque n'approche ce jour-là. */
export function village(jour = JOUR.slice(0, 10)) {
  const V = createRequire(import.meta.url)("../js/core/village-moteur.js"), profil = PROFILS.find((p) => p.id === "regulier");
  for (let n = 290; n < 500; n++) {
    const ouvert = V.plus(jour, -n), p = partie(profil, { jours: n + 1, ouvert }), depart = { ...V.nouvelle({ ouvert, graine: 7 }), ...p.etat, jour };
    const { etat } = V.avancer(depart, p.seances, jour);
    if (Object.keys(V.BATIMENTS).every((id) => etat.batiments[id]) && !etat.degats && !etat.attaque.arrive) return { etat, seances: p.seances, lignes: [] };
  }
  throw new Error("aucun jour calme dans ce village");
}
export const LANGUES = ["fr", "en", "de"];
/** Google : 2:1 au plus. Apple : la taille 6,9 pouces suffit, il la réduit pour les autres iPhone ; l'application n'est pas sur iPad. */
export const MAGASINS = [
  { dossier: "play-store", largeur: 1080, hauteur: 2160, densite: 1080 / 412 },
  { dossier: "app-store", largeur: 1320, hauteur: 2868, densite: 3 },
];
/** Dans l'ordre de la fiche. Google en accepte huit, Apple dix. */
export const ECRANS = [
  { nom: "01-accueil", ecran: "QG?", montre: "L’accueil : la semaine en cours et la dernière séance." },
  { nom: "02-village", ecran: "Adventure?", jeu: true, montre: "Le village, bâti par dix mois de sport." },
  { nom: "03-seance", ecran: "SessionForm?sport=running", montre: "Noter une course : la distance, la durée, le ressenti." },
  { nom: "04-statistiques", ecran: "Progress?tab=stats&sport=running", montre: "Les statistiques de course, en une phrase par graphique." },
  { nom: "05-records", ecran: "Progress?tab=records&sport=running", montre: "Les records de course, le dernier battu en grand." },
  { nom: "06-communaute", ecran: "Community?", montre: "La communauté : les séances des amis." },
];
export const images = () => MAGASINS.flatMap((m) => LANGUES.flatMap((langue) => ECRANS.map((e) => ({ ...e, ...m, langue, fichier: `${m.dossier}/${langue}/${e.nom}.jpg` }))));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".ttf": "font/ttf", ".webp": "image/webp", ".png": "image/png" };

async function main() {
  const args = process.argv.slice(2), option = (nom) => { const i = args.indexOf(nom); return i >= 0 ? args.splice(i, 2)[1] : null; };
  const apercu = option("--application"), sortie = option("--sortie") || new URL("../mobile/docs/", import.meta.url).pathname;
  if (!apercu || !existsSync(join(resolve(apercu), "index.html"))) throw new Error("usage : --application <aperçu de l'application> [--sortie <dossier>] [nom…]");
  const racine = resolve(apercu), voulues = images().filter((x) => !args.length || args.some((a) => x.fichier.includes(a)));
  if (!voulues.length) throw new Error(`${args.join(", ")} : aucune image de ce nom`);
  const serveur = createServer((q, r) => {
    const chemin = decodeURIComponent(q.url.split("?")[0]), base = chemin.startsWith("/village/") ? VILLAGE : racine + sep, f = resolve(base, chemin.replace(/^\/(village\/)?/, ""));
    const vrai = f.startsWith(base) && existsSync(f) && statSync(f).isFile() ? f : join(racine, "index.html");
    r.setHeader("content-type", TYPES[extname(vrai)] || "application/octet-stream");
    r.end(readFileSync(vrai));
  });
  await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
  const joue = village();
  const { chromium } = await import("playwright"), browser = await chromium.launch({ args: HORS_LIGNE, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  try {
    for (const x of voulues) {
      const context = await browser.newContext({ viewport: { width: Math.round(x.largeur / x.densite), height: Math.round(x.hauteur / x.densite) }, deviceScaleFactor: x.densite, isMobile: true, hasTouch: true, serviceWorkers: "block", locale: { fr: "fr-FR", en: "en-GB", de: "de-DE" }[x.langue], timezoneId: "Europe/Paris", reducedMotion: "reduce" });
      await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
      const page = await context.newPage(), erreurs = [];
      page.on("pageerror", (e) => erreurs.push(e.message));
      await page.addInitScript((v) => { if (window !== top) return; window.titanVillage = v; window.addEventListener("message", (e) => { if (String(e.data?.titanJeu).includes('"debout"')) window.jeuDebout = true; }); }, joue);
      await page.clock.setFixedTime(new Date(JOUR));
      await page.goto(`http://127.0.0.1:${serveur.address().port}/#${x.ecran}&lang=${x.langue}&magasin=1`);
      await page.waitForSelector("body[data-preview-ready]", { timeout: 30_000 });
      if (x.jeu) await page.waitForFunction(() => window.jeuDebout, null, { timeout: 180_000 });
      // Les dernières images arrivent, puis l'écran ne bouge plus (« réduire les animations »).
      await page.waitForTimeout(x.jeu ? 6000 : 1200);
      const image = await page.screenshot({ type: "jpeg", quality: 92 }), fichier = join(resolve(sortie), x.fichier);
      if (erreurs.length) throw new Error(`${x.fichier} : ${erreurs.join(" | ")}`);
      mkdirSync(dirname(fichier), { recursive: true });
      writeFileSync(fichier, image);
      await context.close();
      console.log(`${x.fichier} : ${Math.round(image.length / 1024)} Ko`);
    }
  } finally { await browser.close(); serveur.close(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e); process.exit(1); });
