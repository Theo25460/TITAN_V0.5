// PLT-01 : le retour ferme d'abord la feuille ouverte, sur la page de démonstration puis dans les écrans connectés. Fermer par la croix
// ne laisse aucune entrée morte : le retour suivant quitte vraiment la page. Chromium par défaut ; TITAN_NAVIGATEUR=webkit rejoue les
// mêmes parcours dans le moteur de Safari (le contrôle « Retour » de la CI le fait).
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import * as playwright from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
const SAFARI = process.env.TITAN_NAVIGATEUR === "webkit";
let serveur, navigateur, BASE;
before(async () => {
  const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
  BASE = `http://127.0.0.1:${port}`;
  serveur = spawn(process.execPath, ["tools/local-static-server.mjs"], { cwd: ROOT, env: { ...process.env, PORT: String(port) }, stdio: "ignore" });
  let pret = false;
  for (let i = 0; i < 50 && !pret; i++) { try { pret = (await fetch(`${BASE}/design/demonstration/index.html`)).ok; } catch {} if (!pret) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(pret);
  // Chromium est lancé hors ligne pour tous les essais (_no-consent-banner.mjs). WebKit n'a pas cette option : un proxy mort coupe l'extérieur.
  navigateur = SAFARI ? await playwright.webkit.launch({ proxy: { server: "http://127.0.0.1:9", bypass: "127.0.0.1" } }) : await playwright.chromium.launch();
  // Safari sur iPhone n'annonce jamais qu'une page va partir : TITAN_IPHONE=1 rejoue tout sans cette annonce.
  if (process.env.TITAN_IPHONE) {
    const nouveau = navigateur.newContext.bind(navigateur);
    navigateur.newContext = async (options) => {
      const contexte = await nouveau(options);
      await contexte.addInitScript(() => window.addEventListener("beforeunload", (e) => e.stopImmediatePropagation(), true));
      return contexte;
    };
  }
});
after(async () => { await navigateur?.close(); serveur?.kill(); });

/** Une page de départ, puis la démonstration : quitter la démonstration ramène à la page de départ. */
async function ouvrir() {
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-FR", serviceWorkers: "block" });
  // La démonstration n'appelle aucun serveur. Dans WebKit, l'interception de Playwright fige location.reload() : le proxy mort suffit.
  if (!SAFARI) await contexte.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  const page = await contexte.newPage(), erreurs = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.setDefaultTimeout(8000);
  await page.goto(`${BASE}/design/demonstration/index.html?depart`);
  await page.goto(`${BASE}/design/demonstration/index.html#qg/commandes`);
  await page.waitForSelector("html[data-pret]");
  return { page, contexte, erreurs };
}
const feuille = (page) => page.getByRole("dialog", { name: "Choisir un sport" });
const ouvrirFeuille = async (page) => { await page.getByRole("button", { name: "Une feuille" }).click(); await feuille(page).waitFor(); };
const ferme = (page) => page.waitForFunction(() => !document.querySelector("dialog[open]"));
const calme = (page) => page.waitForTimeout(120);
const parti = async (page) => { await page.goBack(); await page.waitForURL(/\?depart$/); };

test("le retour ferme la feuille et reste sur la page ; le retour suivant quitte la page", async () => {
  const { page, contexte, erreurs } = await ouvrir();
  try {
    await ouvrirFeuille(page);
    await page.goBack();
    await ferme(page);
    assert.match(page.url(), /#qg\/commandes$/);
    await parti(page);
    assert.deepEqual(erreurs, []);
  } finally { await contexte.close(); }
});

for (const [nom, fermer] of [
  ["la croix", (page) => feuille(page).getByRole("button", { name: "Fermer" }).click()],
  ["Échap", (page) => page.keyboard.press("Escape")],
  ["un toucher sur le voile", (page) => page.mouse.click(195, 40)],
  ["un choix dans la feuille", (page) => feuille(page).getByRole("button", { name: "Trail" }).click()],
]) test(`fermer par ${nom} : le retour suivant quitte la page, sans retour pour rien`, async () => {
  const { page, contexte } = await ouvrir();
  try {
    await ouvrirFeuille(page);
    await fermer(page);
    await ferme(page);
    await calme(page);
    assert.equal(await page.evaluate(() => history.state?.titanCouche), undefined);
    await parti(page);
  } finally { await contexte.close(); }
});

test("ouvrir et fermer dix fois ne laisse aucune trace dans l'historique", async () => {
  const { page, contexte } = await ouvrir();
  try {
    const avant = await page.evaluate(() => history.length);
    for (let i = 0; i < 10; i++) { await ouvrirFeuille(page); if (i % 2) await page.goBack(); else await page.keyboard.press("Escape"); await ferme(page); await calme(page); }
    assert.ok(await page.evaluate(() => history.length) <= avant + 1);
    await parti(page);
  } finally { await contexte.close(); }
});

test("deux feuilles l'une sur l'autre : le retour ferme celle du dessus, puis celle du dessous", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => { const UI = window.TitanUI; UI.feuille({ titre: "Dessous", contenu: "<p>a</p>" }); UI.feuille({ titre: "Dessus", contenu: "<p>b</p>" }); });
    await page.goBack();
    await page.waitForFunction(() => document.querySelectorAll("dialog[open]").length === 1);
    assert.equal(await page.getByRole("dialog").getAttribute("aria-labelledby").then((id) => page.locator(`#${id}`).textContent()), "Dessous");
    await page.goBack();
    await ferme(page);
    await parti(page);
  } finally { await contexte.close(); }
});

test("fermer une feuille puis en ouvrir une autre dans le même geste : un seul retour ferme la seconde", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => { const UI = window.TitanUI; const a = UI.feuille({ titre: "Première", contenu: "" }); a.close(); UI.feuille({ titre: "Seconde", contenu: "" }); });
    await calme(page);
    await page.goBack();
    await ferme(page);
    await calme(page);
    await parti(page);
  } finally { await contexte.close(); }
});

test("une feuille occupée ne se ferme pas au retour, et le retour marche dès qu'elle est libre", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await ouvrirFeuille(page);
    await page.evaluate(() => document.querySelector("dialog").setAttribute("aria-busy", "true"));
    await page.goBack();
    await calme(page);
    assert.equal(await feuille(page).isVisible(), true);
    await page.evaluate(() => document.querySelector("dialog").removeAttribute("aria-busy"));
    await page.goBack();
    await ferme(page);
    await parti(page);
  } finally { await contexte.close(); }
});

test("une feuille qui refuse Échap pendant un envoi refuse aussi le retour, sans rien annoncer d'autre", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await ouvrirFeuille(page);
    // Les feuilles des écrans actuels disent « envoi en cours » en refusant l'événement cancel, pas toujours avec aria-busy.
    await page.evaluate(() => { window.envoi = true; document.querySelector("dialog").addEventListener("cancel", (e) => { if (window.envoi) e.preventDefault(); }); });
    await page.goBack();
    await calme(page);
    assert.equal(await feuille(page).isVisible(), true);
    await page.evaluate(() => { window.envoi = false; });
    await page.goBack();
    await ferme(page);
    await parti(page);
  } finally { await contexte.close(); }
});

test("Échap ne ferme pas une feuille occupée", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await ouvrirFeuille(page);
    await page.evaluate(() => document.querySelector("dialog").setAttribute("aria-busy", "true"));
    await page.keyboard.press("Escape");
    await calme(page);
    assert.equal(await feuille(page).isVisible(), true);
  } finally { await contexte.close(); }
});

test("recharger avec une feuille ouverte : la page revient à sa place, sans la feuille", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => { scrollTo(0, 500); window.TitanUI.feuille({ titre: "Ouverte", contenu: "" }); });
    await calme(page);
    await page.evaluate(() => { window.avantRechargement = true; setTimeout(() => location.reload(), 0); });
    await page.waitForFunction(() => !window.avantRechargement && document.documentElement.dataset.pret === "1");
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => Math.round(scrollY)), 500);
    assert.equal(await page.locator("dialog[open]").count(), 0);
    assert.equal(await page.evaluate(() => history.state?.titanCouche), undefined);
    await parti(page);
  } finally { await contexte.close(); }
});

test("recharger avec un écran complet ouvert : la page revient à sa place", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.getByRole("button", { name: "Un écran complet" }).scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => Math.round(scrollY));
    assert.ok(y > 200);
    await page.getByRole("button", { name: "Un écran complet" }).click();
    await page.getByRole("heading", { level: 1, name: "Course à pied" }).waitFor();
    await page.waitForTimeout(500);
    await page.reload();
    await page.waitForSelector("html[data-pret]");
    await page.waitForFunction((v) => Math.abs(scrollY - v) <= 1, y);
    await parti(page);
  } finally { await contexte.close(); }
});

test("remplacer la page depuis une feuille : le retour ne ramène pas à la page remplacée", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => { window.TitanUI.feuille({ titre: "Effacer", contenu: "" }); window.TitanUI.quitter(() => location.replace("?apres")); });
    await page.waitForURL(/\?apres$/);
    await parti(page);
  } finally { await contexte.close(); }
});

test("un écran complet : le retour y met fin et rend la position de défilement", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.getByRole("button", { name: "Un écran complet" }).scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => Math.round(scrollY));
    assert.ok(y > 200, "la page est bien descendue");
    for (const fermer of [() => page.goBack(), () => page.getByRole("button", { name: "Retour" }).click()]) {
      await page.getByRole("button", { name: "Un écran complet" }).click();
      await page.getByRole("heading", { level: 1, name: "Course à pied" }).waitFor();
      assert.equal(await page.evaluate(() => scrollY), 0);
      await fermer();
      await page.getByRole("heading", { level: 1, name: "Composants" }).waitFor({ state: "attached" });
      await calme(page);
      assert.equal(await page.evaluate(() => Math.round(scrollY)), y);
    }
    await parti(page);
  } finally { await contexte.close(); }
});

test("un lien dans une feuille : le retour ramène à la page, feuille fermée, et pas à une étape vide", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => window.TitanUI.feuille({ titre: "Aller", contenu: '<a href="?ailleurs">Ailleurs</a>' }));
    await page.getByRole("link", { name: "Ailleurs" }).click();
    await page.waitForURL(/\?ailleurs$/);
    await page.goBack();
    await page.waitForURL(/#qg\/commandes$/);
    await calme(page);
    assert.equal(await page.locator("dialog[open]").count(), 0);
    await parti(page);
  } finally { await contexte.close(); }
});

test("une navigation lancée par un script depuis une feuille : au retour, la feuille fermée ne coûte rien", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => { const d = window.TitanUI.feuille({ titre: "Partir", contenu: "" }); d.close(); location.href = "?script"; });
    await page.waitForURL(/\?script$/);
    await page.goBack();
    await page.waitForURL(/#qg\/commandes$/);
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => history.state?.titanCouche), undefined);
    await parti(page);
  } finally { await contexte.close(); }
});

test("la page qui a bougé pendant qu'une feuille était ouverte garde sa nouvelle position", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => scrollTo(0, 500));
    await page.evaluate(() => { const d = window.TitanUI.feuille({ titre: "Bouger", contenu: "" }); scrollTo(0, 100); d.close(); });
    await page.waitForTimeout(250);
    assert.equal(await page.evaluate(() => Math.round(scrollY)), 100);
  } finally { await contexte.close(); }
});

test("la page qui a bougé sous une feuille garde aussi sa position quand c'est le retour qui la ferme", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await ouvrirFeuille(page);
    await page.evaluate(() => scrollTo(0, 60));
    await page.goBack();
    await ferme(page);
    await page.waitForTimeout(250);
    assert.equal(await page.evaluate(() => Math.round(scrollY)), 60);
    assert.equal(await page.evaluate(() => history.scrollRestoration), "auto");
  } finally { await contexte.close(); }
});

test("ouvrir une feuille pendant que la précédente retire son entrée : elle reste ouverte, un retour la ferme", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => new Promise((fini) => {
      const UI = window.TitanUI, a = UI.feuille({ titre: "Première", contenu: "" });
      const reculer = history.go.bind(history);
      history.go = (n) => { reculer(n); history.go = reculer; UI.feuille({ titre: "Seconde", contenu: "" }); fini(); };
      a.close();
    }));
    await calme(page);
    assert.equal(await page.getByRole("dialog", { name: "Seconde" }).isVisible(), true);
    await page.goBack();
    await ferme(page);
    await parti(page);
  } finally { await contexte.close(); }
});

test("la page recule d'une étape puis ouvre une feuille : l'étape est quittée, la feuille reste", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => { window.vus = []; addEventListener("popstate", () => window.vus.push(location.hash)); history.pushState({ etape: 1 }, "", "#seance/commandes"); });
    await page.evaluate(() => { window.TitanUI.reculer(); window.TitanUI.feuille({ titre: "Résultat", contenu: "" }); });
    await calme(page);
    assert.equal(await page.getByRole("dialog", { name: "Résultat" }).isVisible(), true);
    assert.deepEqual(await page.evaluate(() => window.vus), ["#qg/commandes"], "la page voit son propre recul");
    await page.goBack();
    await ferme(page);
    assert.match(page.url(), /#qg\/commandes$/);
    await parti(page);
  } finally { await contexte.close(); }
});

test("une étape quittée depuis une confirmation : la feuille et l'étape partent ensemble", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => { window.vus = []; addEventListener("popstate", () => window.vus.push(location.hash)); history.pushState({ etape: 1 }, "", "#seance/commandes"); const d = window.TitanUI.feuille({ titre: "Quitter ?", contenu: "" }); d.close(); window.TitanUI.reculer(); });
    await calme(page);
    assert.match(page.url(), /#qg\/commandes$/);
    assert.deepEqual(await page.evaluate(() => window.vus), ["#qg/commandes"]);
    await parti(page);
  } finally { await contexte.close(); }
});

test("changer d'adresse juste après une feuille : la nouvelle étape se pose sur la page, pas sur la feuille", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => { const d = window.TitanUI.feuille({ titre: "Choix", contenu: "" }); d.close(); window.TitanUI.surLaPage(() => history.pushState({ etape: 1 }, "", "#progres/contenu")); });
    await calme(page);
    assert.match(page.url(), /#progres\/contenu$/);
    await page.goBack();
    await page.waitForURL(/#qg\/commandes$/);
    await parti(page);
  } finally { await contexte.close(); }
});

test("une adresse corrigée pendant qu'une feuille est ouverte reste corrigée après la fermeture", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => { const d = window.TitanUI.feuille({ titre: "Filtre", contenu: "" }); history.replaceState(history.state, "", "?vue=2#qg/commandes"); d.close(); });
    await calme(page);
    assert.match(page.url(), /\?vue=2#qg\/commandes$/);
    await parti(page);
  } finally { await contexte.close(); }
});

test("avancer après avoir fermé une feuille ne laisse pas un retour pour rien", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await ouvrirFeuille(page);
    await page.goBack();
    await ferme(page);
    await page.evaluate(() => history.forward());
    await calme(page);
    assert.equal(await page.evaluate(() => history.state?.titanCouche), undefined);
    await parti(page);
  } finally { await contexte.close(); }
});

test("un panneau qui a sa propre adresse : le retour le ferme, l'avance rend l'adresse", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => { window.fermetures = 0; window.TitanUI.empiler({ url: "?log=1#qg/commandes", fermer: () => { window.fermetures++; } }); });
    assert.match(page.url(), /\?log=1/);
    await page.goBack();
    await calme(page);
    assert.doesNotMatch(page.url(), /\?log=1/);
    assert.equal(await page.evaluate(() => window.fermetures), 1);
    await page.evaluate(() => history.forward());
    await calme(page);
    assert.match(page.url(), /\?log=1/);
  } finally { await contexte.close(); }
});

// À part, sans « avancer » : le WebKit de Playwright se fige sur toute navigation après un « avancer », même sur une page sans TITAN.
test("un panneau qui a sa propre adresse : un rechargement garde l'adresse et la place dans la page", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await page.evaluate(() => { scrollTo(0, 500); window.TitanUI.empiler({ url: "?log=1#qg/commandes", fermer: () => {} }); });
    await page.evaluate(() => { window.avantRechargement = true; setTimeout(() => location.reload(), 0); });
    await page.waitForFunction(() => !window.avantRechargement && document.documentElement.dataset.pret === "1");
    await page.waitForTimeout(400);
    assert.match(page.url(), /\?log=1#qg\/commandes$/);
    assert.equal(await page.evaluate(() => Math.round(scrollY)), 500);
    assert.deepEqual(await page.evaluate(() => [history.state, history.scrollRestoration]), [null, "auto"]);
  } finally { await contexte.close(); }
});

test("recharger avec une feuille ouverte : la page qui s'allonge après coup retrouve sa place, sauf si l'on a déjà défilé", async () => {
  for (const [defiler, attendue] of [[false, 800], [true, 0]]) {
    const { page, contexte } = await ouvrir();
    try {
      // La page rechargée est courte, puis s'allonge une demi-seconde plus tard, comme un écran qui attend ses séances.
      await page.addInitScript(() => addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "body{max-height:900px;overflow:clip}"; document.head.append(s); setTimeout(() => s.remove(), 500); }));
      await page.evaluate(() => { scrollTo(0, 800); window.TitanUI.feuille({ titre: "Ouverte", contenu: "" }); });
      await page.evaluate(() => { window.avantRechargement = true; setTimeout(() => location.reload(), 0); });
      await page.waitForFunction(() => !window.avantRechargement && document.documentElement.dataset.pret === "1");
      if (defiler) { await page.waitForTimeout(150); await page.evaluate(() => { dispatchEvent(new WheelEvent("wheel")); scrollTo(0, 0); }); }
      await page.waitForTimeout(900);
      assert.equal(await page.evaluate(() => Math.round(scrollY)), attendue);
    } finally { await contexte.close(); }
  }
});

/** La page a sa propre étape d'historique (comme le formulaire de Séance), et note les retours qu'elle voit passer. */
const etapeDePage = (page) => page.evaluate(() => { window.vus = []; addEventListener("popstate", () => window.vus.push(location.search)); history.pushState({ etape: 1 }, "", "?etape=1#qg/commandes"); });

test("fermer une feuille puis appuyer aussitôt sur retour, sur un téléphone occupé : un seul appui suffit", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await etapeDePage(page);
    await ouvrirFeuille(page);
    // Téléphone occupé : ce qui devait suivre la fermeture tout de suite attend un quart de seconde.
    await page.evaluate(() => { const o = window.setTimeout; window.setTimeout = (f, d, ...r) => o(f, Math.max(d || 0, 250), ...r); });
    await page.evaluate(() => { document.querySelector("dialog[open]").close(); history.back(); });
    await page.waitForTimeout(900);
    assert.equal(await page.evaluate(() => location.search), "", "le retour quitte l'étape de la page");
    assert.deepEqual(await page.evaluate(() => window.vus), [""], "la page voit passer ce retour, une fois");
  } finally { await contexte.close(); }
});

test("fermer la feuille du dessus puis appuyer aussitôt sur retour : la feuille du dessous se ferme, la page reste", async () => {
  const { page, contexte } = await ouvrir();
  try {
    await etapeDePage(page);
    await page.evaluate(() => { window.fermees = []; for (const nom of ["dessous", "dessus"]) window[nom] = window.TitanUI.empiler({ fermer: () => window.fermees.push(nom) }); });
    await page.evaluate(() => { const o = window.setTimeout; window.setTimeout = (f, d, ...r) => o(f, Math.max(d || 0, 250), ...r); });
    await page.evaluate(() => { window.dessus(); history.back(); });
    await page.waitForTimeout(900);
    assert.deepEqual(await page.evaluate(() => [window.fermees, location.search, window.vus]), [["dessous"], "?etape=1", []]);
  } finally { await contexte.close(); }
});

test("un retour qui arrive pendant que l'étape de la feuille s'en va n'est pas perdu", async () => {
  // Délai entre notre recul et l'appui de la personne. null : dans la même instruction, ce que le moteur de Safari fond en un seul recul,
  // même sur une page nue (mesuré) ; un vrai appui ne peut pas tomber là.
  for (const delai of SAFARI ? [0, 20] : [null, 0, 20]) {
    const { page, contexte } = await ouvrir();
    try {
      await etapeDePage(page);
      await ouvrirFeuille(page);
      await page.evaluate((d) => { const o = history.go.bind(history); history.go = (n) => { history.go = o; o(n); if (d === null) o(-1); else setTimeout(() => o(-1), d); }; document.querySelector("dialog[open]").close(); }, delai);
      await page.waitForTimeout(900);
      assert.equal(await page.evaluate(() => location.search), "", `le retour quitte l'étape de la page (${delai} ms)`);
      assert.deepEqual(await page.evaluate(() => window.vus), [""], `la page voit passer ce retour, une fois (${delai} ms)`);
    } finally { await contexte.close(); }
  }
});

/* ---------- Dans les vrais écrans, en visite sans compte ---------- */
/** Hors ligne, la page redemande ses lectures une, trois puis sept secondes plus tard. Quitter la page pendant l'une d'elles fait écrire à Safari
    une « erreur » qui n'en est pas une : seule cette phrase-là, pour le serveur que l'essai coupe lui-même, n'est pas comptée. */
const COUPURE = /^\/[a-z0-9]+\.supabase\.co\/\S+ due to access control checks\.$/;
async function ecran(chemin, { largeur = 390, avant = null } = {}) {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: 844 }, locale: "fr-FR", timezoneId: "UTC", serviceWorkers: "block" });
  await contexte.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  if (avant) await contexte.addInitScript(avant);
  const page = await contexte.newPage(), erreurs = [];
  page.on("pageerror", (e) => { if (!COUPURE.test(e.message)) erreurs.push(e.message); });
  page.setDefaultTimeout(10000);
  await page.goto(`${BASE}/design/demonstration/index.html?depart`);
  await page.goto(BASE + chemin);
  await page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.titanShell);
  return { page, contexte, erreurs };
}
const boite = (page) => page.locator("dialog[open]");
/** Une feuille de l'application, ouverte par un vrai appui : les navigateurs sautent une étape d'historique ajoutée sans geste. */
const feuilleEssai = async (page) => {
  await page.evaluate(() => {
    if (document.getElementById("essai-feuille")) return;
    const b = document.createElement("button"); b.id = "essai-feuille"; b.textContent = "Feuille"; b.style.cssText = "position:fixed;top:40%;left:0;z-index:99;width:64px;height:44px";
    b.addEventListener("click", () => window.titanShell.sheet({ title: "Feuille d’essai" })); document.body.append(b);
  });
  await page.locator("#essai-feuille").click(); await boite(page).waitFor();
};

for (const chemin of ["/aujourdhui", "/training", "/stats", "/adventure", "/social", "/profile"]) test(`${chemin} : une feuille se ferme au retour, et la croix ne laisse rien derrière elle`, async () => {
  const { page, contexte, erreurs } = await ecran(chemin);
  try {
    const adresse = page.url();
    await feuilleEssai(page);
    await page.goBack();
    await ferme(page);
    assert.equal(page.url(), adresse);
    await feuilleEssai(page);
    await boite(page).getByRole("button", { name: "Fermer" }).click();
    await ferme(page);
    await calme(page);
    await parti(page);
    assert.deepEqual(erreurs, []);
  } finally { await contexte.close(); }
});

const fiche = (page, id) => page.locator(`[data-fiche="${id}"][data-pret="true"]`);
const remplir = async (page) => {
  await page.locator("[data-vide]").waitFor();
  await page.evaluate(() => {
    window.state.history = Array.from({ length: 30 }, (_, i) => { const date = new Date(Date.now() - (i + 1) * 86400000).toISOString(); return { id: `essai-${i}`, user_id: window.state.user.id, date, created_at: date, sport: "running", val: 5, unit: "km", details: { durationMinutes: 30, note: `Sortie ${i}` } }; });
    window.dispatchEvent(new Event("titan:history-updated"));
  });
  await page.locator('[data-liste] [data-open="essai-0"]').waitFor();
};
/** Le réseau vu par la page, et son bandeau posé ou parti. */
const reseau = async (page, la) => {
  await page.evaluate((v) => { Object.defineProperty(navigator, "onLine", { configurable: true, get: () => v }); window.dispatchEvent(new Event(v ? "online" : "offline")); }, la);
  await page.locator('[data-bandeau][data-etat="offline"]').waitFor({ state: la ? "detached" : "visible" });
};
const vers = async (page, id) => { await page.locator(`[data-liste] [data-open="${id}"]`).click(); await page.waitForURL(new RegExp(`session=${id}$`)); await fiche(page, id).waitFor(); await calme(page); };

test("les séances au téléphone : le retour quitte la séance et laisse la liste à sa place", async () => {
  const { page, contexte, erreurs } = await ecran("/journal");
  try {
    await remplir(page);
    // Au milieu de l'écran : au bord, le bandeau de consentement la couvre dans Safari et l'outil fait défiler la page avant de la toucher.
    const rangee = page.locator('[data-liste] [data-open="essai-9"]');
    await rangee.evaluate(async (e) => { await document.fonts.ready; e.scrollIntoView({ block: "center" }); });
    const place = () => rangee.evaluate((e) => ({ y: Math.round(scrollY), haut: Math.round(e.getBoundingClientRect().top) }));
    const avant = await place();
    assert.ok(avant.y > 100, "la liste défile");
    await vers(page, "essai-9");
    await page.goBack();
    await rangee.waitFor();
    const memePlace = (p) => Math.abs(p.y - avant.y) <= 1 && Math.abs(p.haut - avant.haut) <= 1;
    let rendue = await place();
    for (let i = 0; i < 40 && !memePlace(rendue); i++) { await page.waitForTimeout(100); rendue = await place(); }
    assert.ok(memePlace(rendue), `la liste et la séance ouverte sont à la même place : ${JSON.stringify({ avant, rendue })}`);
    assert.doesNotMatch(page.url(), /session=/);
    await parti(page);
    assert.deepEqual(erreurs, []);
  } finally { await contexte.close(); }
});

test("les séances au téléphone : le bandeau parti pendant la lecture ne déplace pas la séance qu'on retrouve", async () => {
  const { page, contexte, erreurs } = await ecran("/journal");
  try {
    await remplir(page);
    // Safari n'a pas l'ancrage de défilement de Chromium, qui rattraperait l'écart tout seul : la page doit savoir le faire.
    await page.addStyleTag({ content: "* { overflow-anchor: none !important; }" });
    await reseau(page, false);
    const rangee = page.locator('[data-liste] [data-open="essai-9"]'), haut = () => rangee.evaluate((e) => Math.round(e.getBoundingClientRect().top));
    await rangee.evaluate(async (e) => { await document.fonts.ready; e.scrollIntoView({ block: "center" }); });
    const avant = await haut();
    await vers(page, "essai-9");
    await reseau(page, true);
    await page.goBack();
    await rangee.waitFor();
    let apres = await haut();
    for (let i = 0; i < 40 && Math.abs(apres - avant) > 1; i++) { await page.waitForTimeout(100); apres = await haut(); }
    assert.ok(Math.abs(apres - avant) <= 1, `la séance est restée à ${avant} px du haut, et non à ${apres}`);
    await parti(page);
    assert.deepEqual(erreurs, []);
  } finally { await contexte.close(); }
});

test("les séances sur ordinateur : trois séances lues, puis les archives ; un retour rend chaque liste", async () => {
  const { page, contexte, erreurs } = await ecran("/journal", { largeur: 1440 });
  try {
    await remplir(page);
    for (const id of ["essai-1", "essai-2", "essai-3"]) await vers(page, id);
    await page.goBack();
    await page.waitForURL(/\/journal$/);
    await vers(page, "essai-4");
    await page.evaluate(() => { window.state.archivedHistory = [{ ...window.state.history[5], id: "archivee", archived_at: new Date().toISOString() }]; window.dispatchEvent(new Event("titan:history-updated")); });
    await page.locator('[data-outil="menu"]').click();
    await boite(page).locator('[data-menu="archives"]').click();
    await page.waitForURL(/archives=1$/);
    await calme(page);
    await page.goBack();
    await fiche(page, "essai-4").waitFor();
    assert.match(page.url(), /session=essai-4$/, "la séance lue avant les archives est encore là");
    await page.goBack();
    await page.waitForURL(/\/journal$/);
    await parti(page);
    assert.deepEqual(erreurs, []);
  } finally { await contexte.close(); }
});

test("les séances sur ordinateur : une recherche tapée avec une séance ouverte reste dans l'adresse, effacée elle en sort", async () => {
  const { page, contexte, erreurs } = await ecran("/journal", { largeur: 1440 });
  try {
    await remplir(page);
    const q = () => page.evaluate(() => new URLSearchParams(location.search).get("q"));
    await vers(page, "essai-0");
    await page.locator('[data-outil="chercher"]').click();
    await page.locator("[data-champ]").fill("Sortie 1");
    await page.locator('[data-liste] [data-open="essai-0"]').waitFor({ state: "detached" });
    await calme(page);
    assert.equal(await q(), "Sortie 1");
    assert.doesNotMatch(page.url(), /session=/, "la liste cherchée prend la place de la séance, sans étape de plus");
    await page.locator("[data-champ]").fill("");
    await calme(page);
    assert.equal(await q(), null);
    // Un retour rend la liste d'avant la séance ouverte ; le suivant quitte la page.
    await page.goBack();
    await page.waitForURL(/\/journal$/);
    await parti(page);
    assert.deepEqual(erreurs, []);
  } finally { await contexte.close(); }
});

test("les séances sur ordinateur : trois séances ouvertes puis une autre page, trois retours suffisent pour sortir", async () => {
  const { page, contexte } = await ecran("/journal", { largeur: 1440 });
  try {
    await remplir(page);
    for (const id of ["essai-1", "essai-2", "essai-3"]) await vers(page, id);
    await page.goto(`${BASE}/design/demonstration/index.html?ailleurs`);
    let retours = 0;
    while (!/\?depart$/.test(page.url()) && retours < 8) { await page.goBack(); await page.waitForTimeout(300); retours++; }
    assert.ok(retours <= 3, `${retours} retours`);
  } finally { await contexte.close(); }
});

test("effacer la découverte remplace les Réglages : le retour n'y ramène pas", async () => {
  const { page, contexte, erreurs } = await ecran("/reglages");
  try {
    await page.locator('[data-reglage="effacer"]').click();
    await boite(page).getByRole("button", { name: "Effacer", exact: true }).click();
    await page.waitForFunction(() => !/\/reglages/.test(location.pathname));
    await parti(page);
    assert.deepEqual(erreurs, []);
  } finally { await contexte.close(); }
});

/** Avant iOS 26.2, rien n'annonce à la page qu'elle va partir : ni beforeunload, ni l'interface « navigation ». */
const ancienIphone = () => {
  window.addEventListener("beforeunload", (e) => e.stopImmediatePropagation(), true);
  Object.defineProperty(window, "navigation", { value: undefined });
};
for (const [nom, attribut, bouton, arrivee] of [
  ["se déconnecter ouvre la page de connexion", 'data-reglage="deconnexion"', "Se déconnecter", /\/login$/],
  ["vider le cache recharge la page", 'data-clear-cache="true"', "Vider", /\/reglages$/],
]) test(`${nom}, même sur un ancien iPhone et un réseau lent`, async () => {
  const { page, contexte, erreurs } = await ecran("/reglages", { avant: ancienIphone });
  try {
    // En découverte, « Se déconnecter » n'est pas proposé : l'essai pose la rangée elle-même, le geste qui suit est celui de la page.
    await page.evaluate((a) => { window.titanAvant = true; document.querySelector('[data-reglage="aide"]').parentElement.insertAdjacentHTML("beforeend", `<button type="button" ${a}>Essai</button>`); document.querySelector(`button[${a}]`).click(); }, attribut);
    // Dans WebKit, l'interception de Playwright peut figer location.reload().
    if (!SAFARI) await page.route(/\/(login|reglages)$/, async (r) => { await new Promise((ok) => setTimeout(ok, 700)); await r.continue(); });
    await boite(page).getByRole("button", { name: bouton, exact: true }).click();
    await page.waitForFunction(() => !window.titanAvant && document.readyState === "complete");
    assert.match(page.url(), arrivee);
    await page.waitForTimeout(400);
    assert.equal(await page.locator("dialog[open]").count(), 0);
    assert.equal(await page.evaluate(() => history.state?.titanCouche), undefined);
    assert.deepEqual(erreurs, []);
  } finally { await contexte.close(); }
});

test("une séance enregistrée depuis le choix du sport : le résultat reste affiché, un retour le ferme, le suivant quitte", async () => {
  const { page, contexte, erreurs } = await ecran("/training?mode=manual");
  try {
    await page.locator('[data-sport="running"]').first().click();
    await page.locator('[data-k="distance"]').fill("5");
    await page.locator('[data-k="durM"]').fill("30");
    await page.locator('[data-act="save"]').click();
    await page.locator('[data-test="resultat"][open]').waitFor();
    await page.waitForTimeout(800);
    assert.equal(await page.locator('[data-test="resultat"][open]').count(), 1, "le recul de la page n'a pas emporté le résultat");
    await page.goBack();
    await ferme(page);
    await calme(page);
    assert.equal(await page.locator('[data-k="distance"]').count(), 0, "le formulaire enregistré ne revient pas");
    await parti(page);
    assert.deepEqual(erreurs, []);
  } finally { await contexte.close(); }
});
