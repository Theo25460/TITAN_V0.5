#!/usr/bin/env node
// Les images du produit du site public, prises sur les vrais écrans, réseau coupé, profils de démonstration, jour fixe
// (tools/lib/public-images.mjs). En français : dist/ et son serveur simulé, avec les drapeaux relevés en production. En anglais et en
// allemand : l'aperçu de l'application, le site connecté n'étant qu'en français. Elles sortent en WebP, en deux tailles, dans image/produit/.
// Usage : node tools/build-public.mjs
//         (cd mobile && TITAN_PREVIEW=1 npx expo export --platform web --output-dir <aperçu>)
//         node tools/visual/public-images.mjs [nom…] [--application <aperçu>] [--sortie <dossier>]
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer as serveurWeb } from "node:http";
import { createServer } from "node:net";
import { extname, join, resolve, sep } from "node:path";
import { chromium } from "playwright";
import { HORS_LIGNE } from "../lib/hors-ligne.mjs";
import { ECRANS, EXEMPLES, GRANDE, HAUTEUR, JOUR, LARGEUR, MONTAGE, PETITE, POIDS } from "../lib/public-images.mjs";
import { connectedScript } from "./fixture-connected.mjs";
import { profil } from "./profils.mjs";

const ROOT = new URL("../..", import.meta.url).pathname;
const args = process.argv.slice(2);
const option = (nom) => { const i = args.indexOf(nom); return i >= 0 ? args.splice(i, 2)[1] : null; };
const sortie = option("--sortie") || join(ROOT, "image/produit"), application = option("--application");
const noms = args.length ? args : Object.keys(ECRANS).filter((n) => !ECRANS[n].interne);
for (const n of noms) if (!ECRANS[n]) throw new Error(`${n} : absent de tools/lib/public-images.mjs`);
// Les profils nomment leurs objectifs d'un mois fixe, en français : sur une image publique, le mois et la langue suivent la capture.
const RETOUCHES = {
  fr: [["Mes 100 km de novembre", "Mes 100 km de décembre"], ["100 km en octobre", "100 km en novembre"],
    // Une image publique ne laisse pas croire que le coach lit des données de santé.
    ["Pense à dormir, ton check-in de la semaine dernière montrait un sommeil en baisse.", "Garde de la marge pour la sortie longue de mardi."], ["Noté, je me couche plus tôt cette semaine.", "Noté, je reste en aisance."]],
  en: [["Un mois en mouvement", "A month on the move"]],
  de: [["Un mois en mouvement", "Ein Monat in Bewegung"]],
};
const retoucher = (texte, langue) => RETOUCHES[langue].reduce((t, [a, b]) => t.replaceAll(a, b), texte);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".ttf": "font/ttf", ".webp": "image/webp", ".png": "image/png", ".css": "text/css" };

const port = await new Promise((ok) => { const libre = createServer().listen(0, () => { const { port: p } = libre.address(); libre.close(() => ok(p)); }); });
const base = `http://127.0.0.1:${port}`;
const serveur = spawn(process.execPath, [join(ROOT, "tools/serve-public.mjs"), String(port)], { cwd: ROOT, stdio: "ignore" });
const apercu = application && serveurWeb((q, r) => {
  const racine = resolve(application), f = resolve(racine, `.${decodeURIComponent(q.url.split("?")[0])}`);
  const vrai = f.startsWith(racine + sep) && existsSync(f) && statSync(f).isFile() ? f : join(racine, "index.html");
  r.setHeader("content-type", TYPES[extname(vrai)] || "application/octet-stream");
  r.end(readFileSync(vrai));
}).listen(0, "127.0.0.1");
const navigateur = await chromium.launch({ args: HORS_LIGNE, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
mkdirSync(sortie, { recursive: true });
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  const photos = {};
  /** L'écran `nom`, tel qu'un téléphone le montre, en PNG. */
  async function photo(nom) {
    const ecran = ECRANS[nom], langue = ecran.langue || "fr";
    if (photos[nom]) return photos[nom];
    if (ecran.application && !apercu) throw new Error(`${nom} : donner l'aperçu de l'application avec --application <dossier>`);
    const contexte = await navigateur.newContext({ viewport: { width: LARGEUR, height: 844 }, deviceScaleFactor: GRANDE, isMobile: true, hasTouch: true, serviceWorkers: "block", locale: { fr: "fr-FR", en: "en-GB", de: "de-DE" }[langue], timezoneId: "Europe/Paris", reducedMotion: "reduce" });
    await contexte.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
    const page = await contexte.newPage(), erreurs = [];
    page.on("pageerror", (e) => erreurs.push(e.message));
    await page.clock.setFixedTime(new Date(JOUR));
    if (ecran.application) {
      // Le compte de l'aperçu s'est rendu trouvable ; un compte neuf ne l'est pas (mobile/src/data/api.ts).
      let ferme = !ecran.ferme;
      const fermer = (js) => (ecran.ferme ? js.replace(/privacy:\{publicProfile:!0,showStats:!1,socialPresence:!1,friendRankings:!1\}/g, (m) => { ferme = true; return m.replace("!0", "!1"); }) : js);
      // « scout » : personne n'a choisi de portrait, la montagne calculée apparaît.
      let montagne = !ecran.montagne;
      const gravir = (js) => (ecran.montagne ? js.replace(/avatar:"keeper"(?=,selected_world)/g, () => { montagne = true; return 'avatar:"scout"'; }) : js);
      await contexte.route((u) => u.pathname.endsWith(".js"), async (r) => { const reponse = await r.fetch(); await r.fulfill({ response: reponse, body: gravir(fermer(retoucher(await reponse.text(), langue))) }); });
      await page.goto(`http://127.0.0.1:${apercu.address().port}/#${ecran.application}&lang=${langue}`);
      await page.waitForSelector("body[data-preview-ready]", { timeout: 30000 });
      if (!ferme) throw new Error(`${nom} : la confidentialité de l'aperçu a changé de forme`);
      if (!montagne) throw new Error(`${nom} : le portrait de l'aperçu a changé de forme`);
    } else {
      await contexte.addInitScript(() => localStorage.setItem("titan_ga4_consent_v1", "denied"));
      const compte = profil(ecran.profil, { now: new Date(JOUR), flags: "production" });
      if (ecran.ferme) compte.profile.privacy = { publicProfile: false, showStats: false, socialPresence: false, friendRankings: false };
      if (ecran.montagne) compte.rpc.titan_adventure_snapshot.avatar = "scout";
      if (ecran.exemple) compte.history = EXEMPLES[ecran.exemple](compte.history, new Date(JOUR));
      const donnees = retoucher(connectedScript(compte), langue);
      await contexte.route((u) => u.pathname === "/js/config.js", async (r) => { const reponse = await r.fetch(); await r.fulfill({ response: reponse, body: (await reponse.text()) + donnees }); });
      await page.goto(base + ecran.chemin, { waitUntil: "load" });
      await page.waitForFunction(() => window.titanCloudHistoryLoadedAt, null, { timeout: 15000 });
    }
    await page.waitForTimeout(1000 + (ecran.attente || 0));
    if (ecran.masquer) { if (!await page.locator(ecran.masquer).count()) throw new Error(`${nom} : rien à masquer`); await page.addStyleTag({ content: `${ecran.masquer} { display: none !important; }` }); }
    if (erreurs.length) throw new Error(`${nom} : ${erreurs.join(" | ")}`);
    photos[nom] = `data:image/png;base64,${(await page.screenshot({ clip: { x: 0, y: 0, width: LARGEUR, height: 844 } })).toString("base64")}`;
    await contexte.close();
    return photos[nom];
  }
  const atelier = await (await navigateur.newContext({ serviceWorkers: "block" })).newPage();
  await atelier.goto("about:blank");
  for (const nom of noms) {
    const ecran = ECRANS[nom], images = [];
    for (const n of ecran.montage || [nom]) images.push(await photo(n));
    const petite = ecran.montage ? PETITE.montage : PETITE.ecran;
    const faites = await atelier.evaluate(async ({ images: sources, montage: m, largeur, hauteur, haut, D, petite: p, poids }) => {
      const lire = async (u) => { const i = new Image(); i.src = u; await i.decode(); return i; };
      const [devant, derriere] = await Promise.all(sources.map(lire));
      const toile = document.createElement("canvas"), c = toile.getContext("2d");
      [toile.width, toile.height] = derriere ? [m.largeur * D, m.hauteur * D] : [largeur * D, hauteur * D];
      if (!derriere) c.drawImage(devant, 0, -haut * D);
      else for (const [image, { x, y, l }] of [[derriere, m.derriere], [devant, m.devant]]) {
        const cadre = (marge) => { c.beginPath(); c.roundRect((x + marge) * D, (y + marge) * D, (l - 2 * marge) * D, m.hauteur * 2 * D, [(12 - marge / 2) * D, (12 - marge / 2) * D, 0, 0]); };
        c.save(); cadre(0); c.fillStyle = "#13242A"; c.fill(); cadre(m.bord); c.clip();
        const e = (l - 2 * m.bord) * D / image.width;
        c.drawImage(image, (x + m.bord) * D, (y + m.bord) * D, image.width * e, image.height * e); c.restore();
      }
      const reduite = document.createElement("canvas"), r = reduite.getContext("2d");
      [reduite.width, reduite.height] = [p, Math.round(p * toile.height / toile.width)];
      r.imageSmoothingQuality = "high"; r.drawImage(toile, 0, 0, reduite.width, reduite.height);
      return [toile, reduite].map((t) => {
        for (let q = 0.74; ; q -= 0.04) { const u = t.toDataURL("image/webp", q).split(",")[1]; if (u.length * 0.75 <= poids * 1024 || q < 0.4) return u; }
      });
    }, { images, montage: MONTAGE, largeur: LARGEUR, hauteur: HAUTEUR, haut: ecran.haut || 0, D: GRANDE, petite, poids: ecran.montage ? POIDS.montage : POIDS.ecran });
    for (const [i, suffixe] of ["", "-petite"].entries()) writeFileSync(join(sortie, `${nom}${suffixe}.webp`), Buffer.from(faites[i], "base64"));
    console.log(`${nom} : ${faites.map((f) => Math.round(f.length * 0.75 / 1024)).join(" et ")} Ko`);
  }
} finally { await navigateur.close(); serveur.kill(); apercu?.close(); }
