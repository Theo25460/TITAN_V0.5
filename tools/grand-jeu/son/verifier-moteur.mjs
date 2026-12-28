/* Le grand jeu, le son : vérifie les règles du moteur dans un vrai navigateur, sur la page d'écoute. node tools/grand-jeu/son/verifier-moteur.mjs [--images dossier]
   Rien ne joue sans appui, une séance ou une page cachée font silence, l'arrêt arrête, la scène va au bout. Aucun hôte extérieur n'est appelé. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const ICI = dirname(fileURLToPath(import.meta.url)), VILLAGE = join(ICI, "../../../assets/atlas/hameau/automne-jour-1.webp");
const TYPES = { ".html": "text/html", ".mjs": "text/javascript", ".json": "application/json", ".mp3": "audio/mpeg", ".webp": "image/webp" }, images = process.argv.includes("--images") && process.argv[process.argv.indexOf("--images") + 1];
const serveur = createServer(async (q, r) => {
  const chemin = normalize(decodeURIComponent(q.url.split("?")[0])), fichier = chemin === "/village.webp" ? VILLAGE : join(ICI, chemin === "/" ? "ecouter.html" : chemin);
  try { const corps = await readFile(fichier); r.writeHead(200, { "content-type": TYPES[extname(fichier)] || "application/octet-stream" }).end(corps); } catch { r.writeHead(404).end(); }
}).listen(0, "127.0.0.1");
await new Promise((ok) => serveur.once("listening", ok));
const adresse = `http://127.0.0.1:${serveur.address().port}/`, fautes = [], dit = (ok, quoi) => { console.log(`${ok ? "oui" : "NON"}  ${quoi}`); if (!ok) fautes.push(quoi); };

const nav = await chromium.launch({ ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}), args: ["--autoplay-policy=user-gesture-required"] });
async function ouvrir(options) {
  const contexte = await nav.newContext(options), page = await contexte.newPage(), erreurs = [];
  await contexte.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"));
  page.on("pageerror", (e) => erreurs.push(e.message));
  // Une oreille posée juste avant la sortie : la force du son, à tout instant.
  await page.addInitScript(() => {
    window.contextes = [];
    const Vrai = window.AudioContext, brancher = AudioNode.prototype.connect;
    window.AudioContext = class extends Vrai { constructor(...a) { super(...a); window.contextes.push(this); this.oreille = this.createAnalyser(); this.oreille.fftSize = 8192; } };
    AudioNode.prototype.connect = function (vers, ...a) { if (vers === this.context.destination && this.context.oreille) brancher.call(this, this.context.oreille); return brancher.call(this, vers, ...a); };
    window.force = () => { const c = window.contextes[0]; if (!c || c.state !== "running") return 0; const x = new Float32Array(8192); c.oreille.getFloatTimeDomainData(x); return Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length); };
  });
  await page.goto(adresse);
  await page.locator("#son-piece").waitFor();
  return { page, erreurs, contexte };
}
const sonne = (page) => page.waitForFunction(() => window.force() > 0.003, null, { timeout: 8000 }).then(() => true, () => false), muet = (page) => page.waitForFunction(() => window.force() < 1e-5, null, { timeout: 4000 }).then(() => true, () => false);

async function regles() {
  const { page, erreurs, contexte } = await ouvrir({ viewport: { width: 1280, height: 860 } });
  dit(await page.evaluate(() => window.contextes.length === 0), "aucun son n'est préparé avant un appui");
  if (images) await page.screenshot({ path: join(images, "large.png") });
  for (const id of await page.locator(".son").evaluateAll((l) => l.map((b) => b.id))) { await page.click(`#${id}`); dit(await sonne(page), `${id.slice(4)} s'entend après un seul appui`); }
  await page.click("#son-vent"); await sonne(page);
  await page.click("#son-vent");
  dit(await muet(page), "un second appui l'arrête");
  // Le moteur seul : la séance et la page cachée.
  await page.evaluate(async () => { const { creerSon } = await import("./moteur.mjs"), { sons } = await (await fetch("palette/palette.json")).json(); window.contextes.length = 0; window.moi = creerSon({ sons, dossier: "palette/" }); });
  dit(await page.evaluate(async () => { await window.moi.ambiance("vent"); return (await window.moi.jouer("piece")) === 0 && !window.contextes.length; }), "coupé par défaut : jouer sans l'avoir allumé ne fait rien");
  await page.evaluate(() => { window.moi.activer(); return window.moi.ambiance("pluie", 1, 0.1); });
  dit(await sonne(page), "allumé, le fond s'entend");
  await page.evaluate(() => window.moi.seance(true));
  dit(await muet(page) && await page.waitForFunction(() => window.contextes[0].state === "suspended").then(() => true), "une séance commence : silence, moteur arrêté");
  dit(await page.evaluate(async () => (await window.moi.jouer("cloche")) === 0), "un geste demandé pendant la séance est perdu, pas rattrapé");
  await page.evaluate(() => window.moi.seance(false));
  dit(await sonne(page), "la séance finit : le fond revient");
  await page.evaluate(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  dit(await muet(page), "page cachée : silence");
  await page.evaluate(() => { Object.defineProperty(document, "hidden", { value: false, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  dit(await sonne(page), "page revenue : le fond revient");
  await page.evaluate(() => window.moi.couper());
  dit(await muet(page), "coupé : silence");
  dit(!erreurs.length, `aucune erreur dans la page ${erreurs.join(" ; ")}`);
  await contexte.close();
}
async function telephone() {
  const { page, erreurs, contexte } = await ouvrir({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  dit(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "rien ne dépasse à 360 px");
  if (images) await page.screenshot({ path: join(images, "telephone.png"), fullPage: true });
  await page.tap("#lancer");
  const lus = [];
  for (const mot of ["Le vent", "La cloche sonne", "Un Effacé", "Il frappe", "Il s’arrête", "Rempart tenu"]) {
    await page.waitForFunction((m) => document.getElementById("dit").textContent.startsWith(m), mot, { timeout: 30000 });
    lus.push(await sonne(page));
    if (images && mot === "Il frappe") await page.screenshot({ path: join(images, "attaque.png") });
  }
  dit(lus.every(Boolean), "la scène passe par ses six moments, chacun écrit et sonore");
  dit(await page.waitForFunction(() => document.getElementById("lancer").getAttribute("aria-pressed") === "false", null, { timeout: 15000 }).then(() => true, () => false) && await muet(page), "la scène se termine seule, en silence");
  dit(!erreurs.length, `aucune erreur au téléphone ${erreurs.join(" ; ")}`);
  await contexte.close();
}
try { await Promise.all([regles(), telephone()]); } finally { await nav.close(); serveur.close(); }
console.log(fautes.length ? `\n${fautes.length} défaut(s).` : "\nToutes les règles tiennent.");
process.exitCode = fautes.length ? 1 : 0;
