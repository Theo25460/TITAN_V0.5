#!/usr/bin/env node
// Les images du produit du site public, prises sur les vrais écrans : dist/ servi en local, réseau coupé, serveur simulé, profils de
// démonstration, jour fixe (tools/lib/public-images.mjs). Elles sortent en WebP dans image/produit/.
// Usage : node tools/build-public.mjs && node tools/visual/public-images.mjs [nom…] [--sortie dossier]
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { chromium } from "playwright";
import { HORS_LIGNE } from "../lib/hors-ligne.mjs";
import { ECRANS as POSES, HAUTEUR, JOUR, LARGEUR, MONTAGE, SUITE } from "../lib/public-images.mjs";
import { connectedScript } from "./fixture-connected.mjs";
import { profil } from "./profils.mjs";

const ROOT = new URL("../..", import.meta.url).pathname;
const args = process.argv.slice(2), s = args.indexOf("--sortie");
const sortie = s >= 0 ? args.splice(s, 2)[1] : join(ROOT, "image/produit");
// Un écran de la suite ne se photographie que nommé, et seulement dans un dossier d'essai : image/produit/ ne porte que la liste posée.
const ECRANS = args.length && s >= 0 ? { ...POSES, ...SUITE.ecrans } : POSES;
const noms = args.length ? args : Object.keys(ECRANS);
const port = await new Promise((ok) => { const libre = createServer().listen(0, () => { const { port: p } = libre.address(); libre.close(() => ok(p)); }); });
const base = `http://127.0.0.1:${port}`;
const serveur = spawn(process.execPath, [join(ROOT, "tools/serve-public.mjs"), String(port)], { cwd: ROOT, stdio: "ignore" });
const navigateur = await chromium.launch({ args: HORS_LIGNE, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
mkdirSync(sortie, { recursive: true });
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  const photos = {};
  /** L'écran `nom`, tel qu'un téléphone le montre, en PNG. */
  async function photo(nom) {
    const ecran = ECRANS[nom];
    if (photos[nom]) return photos[nom];
    const contexte = await navigateur.newContext({ viewport: { width: LARGEUR, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce" });
    await contexte.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
    await contexte.addInitScript(() => localStorage.setItem("titan_ga4_consent_v1", "denied"));
    const donnees = connectedScript(profil(ecran.profil, { now: new Date(JOUR), flags: "production" }));
    await contexte.route((u) => u.pathname === "/js/config.js", async (r) => { const reponse = await r.fetch(); await r.fulfill({ response: reponse, body: (await reponse.text()) + donnees }); });
    const page = await contexte.newPage(), erreurs = [];
    page.on("pageerror", (e) => erreurs.push(e.message));
    await page.clock.setFixedTime(new Date(JOUR));
    await page.goto(base + ecran.chemin, { waitUntil: "load" });
    await page.waitForFunction(() => window.titanCloudHistoryLoadedAt, null, { timeout: 15000 });
    await page.waitForTimeout(800);
    for (const cible of ecran.gestes || []) { await page.locator(cible).first().click(); await page.waitForTimeout(500); }
    if (erreurs.length) throw new Error(`${nom} : ${erreurs.join(" | ")}`);
    photos[nom] = `data:image/png;base64,${(await page.screenshot({ clip: { x: 0, y: 0, width: LARGEUR, height: 844 } })).toString("base64")}`;
    await contexte.close();
    return photos[nom];
  }
  const atelier = await (await navigateur.newContext({ serviceWorkers: "block" })).newPage();
  await atelier.goto("about:blank");
  for (const nom of noms) {
    const ecran = ECRANS[nom];
    if (!ecran) throw new Error(`${nom} : absent de tools/lib/public-images.mjs`);
    const images = [];
    for (const n of ecran.montage || [nom]) images.push(await photo(n));
    const webp = await atelier.evaluate(async ({ images: sources, montage: m, largeur, hauteur, haut }) => {
      const D = 2, lire = async (u) => { const i = new Image(); i.src = u; await i.decode(); return i; };
      const [devant, derriere] = await Promise.all(sources.map(lire));
      const toile = document.createElement("canvas"), c = toile.getContext("2d");
      [toile.width, toile.height] = derriere ? [m.largeur * D, m.hauteur * D] : [largeur * D, hauteur * D];
      if (!derriere) c.drawImage(devant, 0, -haut * D);
      else for (const [image, { x, y, l }] of [[derriere, m.derriere], [devant, m.devant]]) {
        const cadre = (marge) => { c.beginPath(); c.roundRect((x + marge) * D, (y + marge) * D, (l - 2 * marge) * D, m.hauteur * 2 * D, [(12 - marge / 2) * D, (12 - marge / 2) * D, 0, 0]); };
        c.save(); cadre(0); c.fillStyle = "#232D39"; c.fill(); cadre(m.bord); c.clip();
        const e = (l - 2 * m.bord) * D / image.width;
        c.drawImage(image, (x + m.bord) * D, (y + m.bord) * D, image.width * e, image.height * e); c.restore();
      }
      return toile.toDataURL("image/webp", 0.72).split(",")[1];
    }, { images, montage: MONTAGE, largeur: LARGEUR, hauteur: HAUTEUR, haut: ecran.haut || 0 });
    writeFileSync(join(sortie, `${nom}.webp`), Buffer.from(webp, "base64"));
    console.log(`${nom} : ${Math.round(webp.length * 0.75 / 1024)} Ko`);
  }
} finally { await navigateur.close(); serveur.kill(); }
