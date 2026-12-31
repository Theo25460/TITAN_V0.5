// Outils communs aux parcours de Progrès (L3) : comptes de démonstration, réseau coupé, relevé de l'écran.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before } from "node:test";
import { chromium } from "playwright";
import { connectedScript } from "../../tools/visual/fixture-connected.mjs";
import { profil } from "../../tools/visual/profils.mjs";
import { completer } from "./_completer.mjs";
const ROOT = new URL("../..", import.meta.url).pathname;
export const etat = { base: "" };
let server, browser;

/** À appeler une fois en tête de fichier : le site construit, servi en local, et un navigateur. */
export function demarrer() {
  before(async () => {
    const port = await new Promise(resolve => { const probe = createServer(); probe.listen(0, () => { const p = probe.address().port; probe.close(() => resolve(p)); }); });
    etat.base = `http://127.0.0.1:${port}`;
    server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
    let ready = false;
    for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(etat.base + "/")).ok; } catch {} if (!ready) await new Promise(r => setTimeout(r, 100)); }
    assert.ok(ready);
    browser = await chromium.launch();
  });
  after(async () => { await browser?.close(); server?.kill(); });
}

/** Le navigateur du fichier, pour un contexte qui n'est pas celui d'un compte. */
export const navigateur = () => browser;

export const pret = async (page) => {
  await page.waitForFunction(() => window.titanCloudHistoryLoadedAt, null, { timeout: 8000 });
  await page.locator("#contenu [aria-busy=false]").first().waitFor();
  await coachSu(page);
};
/** Un appareil neuf demande une fois, après l'affichage du Planning, s'il y a un coach ; la réponse redessine la semaine. Un essai qui lit une
    ligne à cet instant lit un élément déjà remplacé. La réponse gardée, puis deux images, et l'écran ne bouge plus. Sans réponse possible
    (hors ligne, serveur en panne), rien ne sera redessiné : 1,5 s au plus. */
export const coachSu = async (page) => {
  if (!await page.locator("#prevoir").count()) return;
  await page.waitForFunction(() => window.TitanCoachMemoire?.lire(window.state?.user?.id), null, { timeout: 1500 }).catch(() => {});
  await page.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))));
};

/** Cet appareil ne connaît pas encore les drapeaux du compte, et leur réponse attend window.laisserPasser(). */
export const TARDIFS = `;(() => { const c = window.titanClient, rpc = c.rpc.bind(c), attend = new Promise((r) => { window.laisserPasser = r; });
  Object.keys(localStorage).filter((k) => k.startsWith("titan_flags_v1:")).forEach((k) => localStorage.removeItem(k));
  c.rpc = (nom, a) => (nom === "titan_feature_flags_v1" ? attend.then(() => rpc(nom, a)) : rpc(nom, a)); })();`;
/** nom : un profil de démonstration, ou null pour une personne sans compte. now : le jour de l'essai, quand ce que dit l'écran en dépend.
    drapeauxTardifs : la page s'ouvre avant les drapeaux du compte. ajout : un script de plus, après le serveur simulé.
    village : les images du village sont proposées comme portraits, avec une image d'essai (js/core/cime.js, VILLAGE). */
export async function ouvrir(nom, chemin, { width = 390, height = 844, changer = null, now = null, drapeauxTardifs = false, ajout = "", village = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce", hasTouch: width < 700, isMobile: width < 700, acceptDownloads: true });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  await context.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch {} });
  if (village) {
    await context.addInitScript(() => Object.defineProperty(window, "TitanCime", { configurable: true, set(c) { c.VILLAGE.splice(0, 9, "fox", "campfire", "mill", "watchtower", "golden_tree"); Object.defineProperty(window, "TitanCime", { value: c }); } }));
    await context.route(/\/assets\/portraits\//, (route) => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path fill="#8a6" d="M0 0h8v8H0z"/></svg>' }));
  }
  if (nom) {
    const data = profil(nom, { flags: "production", ...(now ? { now } : {}) });
    changer?.(data);
    const script = connectedScript(data) + (drapeauxTardifs ? TARDIFS : "") + ajout;
    await context.route(url => url.pathname === "/js/config.js", route => completer(route, script));
  }
  const page = await context.newPage(), erreurs = [];
  if (now) await page.clock.setFixedTime(now);
  page.on("pageerror", e => erreurs.push(e.message));
  const aller = async (ou) => { await page.goto(etat.base + ou, { waitUntil: "load" }); if (nom) await pret(page); else await page.locator("#contenu [aria-busy=false]").first().waitFor(); };
  await aller(chemin);
  return { page, context, aller, erreurs };
}

export const plat = (t) => t.replace(/\s+/g, " ").trim();
export const feuille = (page) => page.locator("dialog[open]").last();
/** La feuille est partie et la page a reçu la réponse. « [open] » ne suffit pas : l'attribut tombe un instant avant l'événement « close »,
    et c'est lui qui retire la feuille puis redessine l'écran, d'un seul coup. */
export const rangee = (page) => page.locator("dialog.feuille").waitFor({ state: "detached" });
/** La même attente quand une autre feuille reste ouverte dessous : celle qui se ferme n'est plus dans la page, qui a donc appris sa fermeture. */
export const retiree = (page) => page.waitForFunction(() => !document.querySelector("dialog:not([open])"));

/** Le relevé de l'audit (docs/human-design-iii/outils/relever.mjs) : mots, hauteur et commandes visibles du contenu principal.
    mots : la règle de l'audit, avec les mots dits seulement au lecteur d'écran. vus : la même règle, sans eux ; c'est ce qu'une personne a sous
    les yeux, et ce que les plafonds comptent. L'initiale d'un portrait est une image, cachée au lecteur d'écran : elle ne compte pas. */
export const releve = (page, racine = "main") => page.evaluate((racine) => {
  const main = document.querySelector(racine), vu = (e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 2 && r.height > 2 && c.visibility !== "hidden" && c.display !== "none" && +c.opacity > 0.05; };
  const commandes = [...main.querySelectorAll("a[href],button,summary,input:not([type=hidden]),select,textarea,[role=button],[role=tab]")].filter(vu);
  const dits = [...main.querySelectorAll("*")].filter((e) => getComputedStyle(e).clipPath === "inset(50%)"), initiales = [...main.querySelectorAll('.av[aria-hidden="true"]')], mots = (main.innerText.match(/[\p{L}\p{N}]+/gu) || []).length;
  [...dits, ...initiales].forEach((e) => { e.style.display = "none"; });
  const vus = (main.innerText.match(/[\p{L}\p{N}]+/gu) || []).length; [...dits, ...initiales].forEach((e) => { e.style.display = ""; });
  return { mots, vus, ecrans: document.documentElement.scrollHeight / innerHeight, commandes: commandes.length,
    petites: commandes.filter((e) => { const r = e.getBoundingClientRect(), autour = -2 * (parseFloat(getComputedStyle(e, "::after").top) || 0) * Number(e.classList.contains("puce")); return r.height + autour < 44 || r.width < 44; }).map((e) => e.outerHTML.slice(0, 90)), large: document.documentElement.scrollWidth - innerWidth };
}, racine);

/** Le serveur simulé, tenu en main : ses appels sont notés, une réponse peut attendre, échouer ou être changée. */
export const tenirServeur = (page, motif) => page.evaluate((motif) => {
  const vrai = window.titanClient.rpc.bind(window.titanClient), re = new RegExp(motif);
  const srv = window.srv = { appels: [], tenir: false, sorties: [], erreur: null, perdre: false, changer: null };
  window.titanClient.rpc = (nom, p) => {
    if (!re.test(nom)) return vrai(nom, p);
    srv.appels.push([nom, structuredClone(p)]);
    const { erreur, perdre, changer } = srv;
    const repondre = async () => {
      if (erreur) return { data: null, error: erreur };
      const r = await vrai(nom, p);
      if (perdre) return { data: null, error: { message: "TypeError: Failed to fetch" } };
      if (changer) r.data = changer(r.data, nom);
      return r;
    };
    return srv.tenir ? new Promise(ok => srv.sorties.push(() => ok(repondre()))) : repondre();
  };
}, motif);
