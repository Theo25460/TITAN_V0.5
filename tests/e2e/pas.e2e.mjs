// L4 — Les pas : ils ont quitté l'Accueil pour Progrès, mesure « Pas ». Aujourd'hui avec sa source et son heure, une moyenne sur les seuls
// jours comptés, un objectif facultatif gardé sur l'appareil. Un jour sans nombre n'est jamais un zéro. Aucun hôte externe n'est joint.
// (Repris de steps-card.e2e.mjs, avec les mêmes protections.)
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
const ROOT = new URL("../..", import.meta.url).pathname;
const OWNER = "00000000-0000-4000-8000-000000000561";
let server, browser, BASE;
before(async () => {
  const port = await new Promise(resolve => { const probe = createServer(); probe.listen(0, () => { const p = probe.address().port; probe.close(() => resolve(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch {} if (!ready) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(ready);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });
/** La page apprend qu'une feuille s'est fermée une image après qu'elle a quitté l'écran : attendre qu'elle soit retirée. */
const retiree = page => page.waitForFunction(() => !document.querySelector("dialog"));

const MIDI = new Date("2026-10-29T12:00:00Z");
const ligne = (day, steps, updatedAt = "2026-10-29T09:30:00Z") => ({ day, steps, sources: ["health_connect"], updatedAt });
/** Un compte connecté et sa couche d'activité quotidienne ; `absente` : le serveur n'a pas la fonction. */
async function ouvrir({ jours = [], absente = false, compte = true, width = 390 } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, timezoneId: "UTC", locale: "fr-FR", serviceWorkers: "block", reducedMotion: "reduce" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const page = await context.newPage(), erreurs = [];
  page.on("pageerror", e => erreurs.push(e.message));
  await page.clock.setFixedTime(MIDI);
  await page.goto(BASE + "/stats?mesure=pas");
  await page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.state?.user && window.TitanPas);
  await page.evaluate(({ jours, absente, compte, owner }) => {
    window.appels = []; window.jours = jours;
    if (compte) {
      window.titanClient.rpc = (nom, args = {}) => {
        const r = Promise.resolve(nom === "titan_daily_activity_v1" && !absente ? (window.appels.push(args), { data: window.jours, error: null }) : { data: null, error: { code: "PGRST202", message: "Could not find the function" } });
        r.setHeader = () => r;
        return r;
      };
      window.state.user.id = owner;
    }
    window.dispatchEvent(new CustomEvent("titan:account-changed"));
  }, { jours, absente, compte, owner: OWNER });
  return { page, context, erreurs };
}
const plat = t => t.replace(/\s+/g, " ").trim();
const texte = async (page, sel = "#statistiques") => plat(await page.locator(sel).innerText());
const garde = page => page.evaluate(owner => localStorage.getItem(`titan_steps_goal_${owner}`), OWNER);

test("Statistiques, mesure Pas : une moyenne sur les seuls jours comptés, un total qui se dit approximatif", async () => {
  const { page, context, erreurs } = await ouvrir({ jours: [ligne("2026-10-29", 5400), ligne("2026-10-20", 9000), ligne("2026-10-10", 3000)] });
  try {
    await page.locator(".reponse").waitFor();
    const dit = await texte(page, ".reponse");
    assert.match(dit, /5 800 pas par jour en moyenne/);
    assert.match(dit, /Environ 17 400 pas, sur 3 jours comptés/, "une estimation, et des jours sans chiffre qui ne valent pas zéro");
    assert.equal(await page.locator('a[href="/reglages#sources"]').count(), 1, "les sources sont dans les Réglages");
    const ecart = await page.evaluate(() => document.querySelector('a[href="/reglages#sources"]').getBoundingClientRect().top - document.querySelector(".reponse").getBoundingClientRect().bottom);
    assert.ok(ecart >= 16, `le bouton ne touche pas la dernière semaine : ${ecart} px`);
    assert.deepEqual(await page.evaluate(() => [window.appels.length, window.appels[0].p_to]), [1, "2026-10-29"], "une seule lecture");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.addScriptTag({ path: ROOT + "node_modules/axe-core/axe.min.js" });
    const axe = await page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }).then(r => r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join("|")}`)));
    assert.deepEqual(axe, []);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Aujourd'hui : son nombre, sa source et l'heure ; sans nombre, il se tait et ne vaut pas zéro", async () => {
  const { page, context } = await ouvrir({ jours: [ligne("2026-10-29", 5400), ligne("2026-10-28", 8000)] });
  try {
    await page.locator("[data-pas-jour]").waitFor();
    assert.equal(await texte(page, "[data-pas-jour]"), "5 400 pas aujourd’hui Santé Connect, à 09:30");
  } finally { await context.close(); }
  const avant = await ouvrir({ jours: [ligne("2026-10-27", 3000, "2026-10-27T20:00:00Z")] });
  try {
    await avant.page.locator("[data-pas-jour]").waitFor();
    assert.equal(await texte(avant.page, "[data-pas-jour]"), "Pas encore de pas aujourd’hui Santé Connect, le 27 octobre");
    assert.doesNotMatch(await texte(avant.page), /\b0 pas/);
  } finally { await avant.context.close(); }
});

test("Un nouveau nombre remplace celui du jour, il ne s'ajoute jamais ; il arrive quand on revient sur la page", async () => {
  const { page, context } = await ouvrir({ jours: [ligne("2026-10-29", 5000)] });
  try {
    await page.locator("[data-pas-jour]").waitFor();
    await page.evaluate(() => { window.jours = [{ day: "2026-10-29", steps: 5400, sources: ["health_connect"], updatedAt: "2026-10-29T10:00:00Z" }]; document.dispatchEvent(new Event("visibilitychange")); });
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => window.appels.length), 1, "moins d'une minute après, rien n'est relu");
    await page.clock.setFixedTime(new Date(MIDI.getTime() + 61000));
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await page.waitForFunction(() => /^5\s400 pas/.test(document.querySelector("[data-pas-jour]")?.textContent || ""));
    assert.match(await texte(page, ".reponse"), /Environ 5 400 pas, sur un seul jour compté/);
  } finally { await context.close(); }
});

test("L'objectif de pas est facultatif : gardé sur l'appareil, vérifié sous son champ, retiré d'un toucher", async () => {
  const { page, context, erreurs } = await ouvrir({ jours: [ligne("2026-10-29", 4000)] });
  try {
    await page.locator("[data-pas-objectif]").click();
    const d = page.getByRole("dialog", { name: "Objectif de pas" }), champ = d.getByRole("textbox", { name: "Pas par jour" });
    assert.equal(await d.getByRole("button", { name: "Retirer" }).count(), 0, "rien à retirer");
    await champ.fill("500");
    await d.getByRole("button", { name: "Enregistrer" }).click();
    assert.match(plat(await d.locator('#pas-objectif-erreur').innerText()), /entre 1 000 et 100 000/);
    assert.deepEqual(await champ.evaluate(e => [e === document.activeElement, e.getAttribute("aria-invalid")]), [true, "true"]);
    assert.equal(await garde(page), null);
    await champ.fill("8 000");
    await champ.press("Enter");
    await d.waitFor({ state: "detached" }); await retiree(page);
    assert.equal(await garde(page), "8000");
    assert.equal(await texte(page, "[data-pas-objectif]"), "Objectif, 8 000 pas par jour 50 % aujourd’hui");
    assert.equal(await page.evaluate(() => document.activeElement?.hasAttribute("data-pas-objectif")), true, "le clavier revient sur la rangée");
    await page.locator("[data-pas-objectif]").click();
    assert.equal(plat(await champ.inputValue()), "8000");
    await d.getByRole("button", { name: "Retirer" }).click();
    await d.waitFor({ state: "detached" }); await retiree(page);
    assert.equal(await garde(page), null);
    assert.equal(await texte(page, "[data-pas-objectif]"), "Choisir un objectif de pas");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Une feuille d'objectif ouverte ne suit pas un changement de compte", async () => {
  const { page, context, erreurs } = await ouvrir({ jours: [ligne("2026-10-29", 4000)] });
  try {
    await page.locator("[data-pas-objectif]").click();
    const d = page.getByRole("dialog", { name: "Objectif de pas" });
    await d.getByRole("textbox").fill("8000");
    await page.evaluate(() => {
      window.titanAccountTransition = { active: true, epoch: (window.titanAccountTransition?.epoch || 0) + 1 };
      window.dispatchEvent(new Event("titan:account-changing"));
    });
    await d.waitFor({ state: "detached" }); await retiree(page);
    await page.evaluate(() => { window.state.user.id = "00000000-0000-4000-8000-0000000000ff"; window.titanAccountTransition = { ...window.titanAccountTransition, active: false }; window.dispatchEvent(new CustomEvent("titan:account-changed")); });
    await page.locator("[data-pas-jour]").waitFor();
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("titan_steps_goal_"))), []);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Sans compte, sans aucun pas, ou sans la fonction du serveur : une phrase, jamais un nombre ni un objectif", async () => {
  for (const [options, attendu] of [[{ compte: false }, /Les pas se lisent avec un compte\./], [{ jours: [] }, /Aucun pas compté/], [{ absente: true }, /Tes pas ne sont pas arrivés\./]]) {
    const { page, context } = await ouvrir(options);
    try {
      await page.waitForFunction(re => new RegExp(re).test(document.querySelector("#statistiques").innerText.replace(/\s+/g, " ")), attendu.source);
      assert.equal(await page.locator("[data-pas-jour], [data-pas-objectif]").count(), 0);
    } finally { await context.close(); }
  }
});
