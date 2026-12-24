// Le serveur local et un carnet tenu dans le navigateur, communs aux parcours du Planning, du programme et des objectifs (L4).
// Rien n'est envoyé : tout hôte externe est coupé, le compte est celui de la découverte, sur l'appareil.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before } from "node:test";
import { chromium } from "playwright";
const ROOT = new URL("../..", import.meta.url).pathname;

/** Démarre le serveur et le navigateur pour le fichier d'essai qui l'appelle. */
export function carnetLocal() {
  let server, browser, BASE;
  before(async () => {
    const port = await new Promise((resolve) => { const probe = createServer(); probe.listen(0, () => { const p = probe.address().port; probe.close(() => resolve(p)); }); });
    BASE = `http://127.0.0.1:${port}`;
    server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
    let ready = false;
    for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch {} if (!ready) await new Promise((r) => setTimeout(r, 100)); }
    assert.ok(ready, "le serveur local répond");
    browser = await chromium.launch();
  });
  after(async () => { await browser?.close(); server?.kill(); });

  /** Une page, à une heure donnée, avec ses séances et ses séances prévues. garder : ce que l'appareil a déjà écrit reste. */
  async function ouvrir(chemin, { logs = [], schedule = {}, pauses = [], now = "2026-11-21T10:00:00.000Z", zone = "Europe/Paris", width = 390, height = 844, avant = null, vierge = false, contexte = {} } = {}) {
    const context = await browser.newContext({ viewport: { width, height }, timezoneId: zone, locale: "fr-FR", serviceWorkers: "block", reducedMotion: "reduce", hasTouch: width < 700, ...contexte });
    await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"));
    await context.addInitScript(() => { try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch {} });
    const page = await context.newPage(), erreurs = [];
    page.setDefaultTimeout(6000);
    page.on("pageerror", (e) => erreurs.push(e.message));
    await page.clock.setFixedTime(new Date(now));
    if (avant) await avant(page, context);
    await page.goto(BASE + chemin);
    await page.waitForFunction(() => Boolean(window.TitanData?.owner?.()));
    if (!vierge) await poser(page, { logs, schedule, pauses });
    return { context, page, erreurs };
  }
  return { ouvrir, base: () => BASE };
}
/** Remplace le carnet et le planning de la page ouverte, comme le ferait une lecture de l'appareil. */
export async function poser(page, { logs, schedule, pauses }) {
  await page.evaluate(({ l, s, p }) => {
    if (l) window.state.history = l;
    if (s) window.state.user.schedule = s;
    if (p) window.state.user.cadencePauses = p;
    window.dispatchEvent(new Event("titan:history-updated"));
  }, { l: logs, s: schedule && JSON.parse(JSON.stringify(schedule)), p: pauses });
  await images(page);
}
/** Garde le carnet sur l'appareil, comme après un vrai geste, puis ouvre l'écran d'un programme ou d'une comparaison. */
export async function ecranProgramme(page, chemin, carnet) {
  await poser(page, carnet);
  await page.evaluate(() => window.saveState());
  await page.goto(new URL(chemin, page.url()).href);
  await page.waitForFunction(() => document.querySelector("#prevoir")?.dataset.vue === "programme" && !document.querySelector("#prevoir[aria-busy]"));
}
/** Deux images : l'écran s'est redessiné. */
export const images = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
export const plat = (t) => String(t).replace(/\s+/g, " ").trim();
export const texte = async (lieu) => plat(await lieu.innerText());
/** Attend les mots plutôt que de les lire aussitôt. */
export async function jusqua(lieu, re) {
  for (let i = 0; i < 80; i++) { const t = await texte(lieu).catch(() => ""); if (re.test(t)) return t; await new Promise((r) => setTimeout(r, 50)); }
  return texte(lieu);
}
export const feuille = (page) => page.locator("dialog[open]").last();
/** La feuille est retirée (l’attribut « open » tombe un instant avant l’événement qui redessine l’écran) et le retour est rendu. */
export const fermee = (page) => page.waitForFunction(() => !document.querySelector("dialog.feuille") && !history.state?.titanCouche);
export const focus = (lieu) => lieu.evaluate((el) => el === document.activeElement);
