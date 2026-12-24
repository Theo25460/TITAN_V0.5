// L7 : ce que le Profil lit et écrit au serveur (carte publique, titres). Chaque réponse reste liée au compte, au client et à la session
// qui l'ont demandée. Ces essais viennent de smoke.e2e.mjs (« profile reads », « public card actions »), réécrits pour /profile#public.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, feuille, ouvrir } from "./_progres.mjs";
demarrer();
const DEUX = ["titan_public_card_settings", "titan_expedition_titles"];

/** Une page /profile#public où chaque lecture et chaque écriture attend la réponse de l'essai. */
async function page(t, { session = "a", glisse = false } = {}) {
  const f = await ouvrir(null, "/profile#public", { width: 360 }), { page } = f;
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  await page.waitForFunction(() => window.TitanAdventure?.status === "ready");
  f.lectures = []; f.ecritures = [];
  await page.route(/\/rest\/v1\/rpc\/titan_(public_card_settings|expedition_titles|public_card_save)$/, async route => {
    const r = route.request(), nom = r.url().split("/").at(-1), bearer = r.headers().authorization;
    if (nom === "titan_public_card_save") {
      const params = r.postDataJSON(), index = f.ecritures.length, appel = { bearer, params };
      f.ecritures.push(appel);
      const reponse = await new Promise(ok => { appel.repondre = ok; });
      const donnees = { enabled: params.p_enabled ?? true, show: params.p_show || {}, slug: `carte-${bearer.at(-7)}-${index}` };
      return route.fulfill({ status: reponse.status || 200, contentType: "application/json", body: JSON.stringify(reponse.status ? { code: "XX000", message: "panne d'essai" } : donnees) });
    }
    const appel = { nom, bearer };
    f.lectures.push(appel);
    const { nomme, status, code } = await new Promise(ok => { appel.repondre = ok; });
    const corps = nom === DEUX[0] ? { enabled: true, slug: `lu-${nomme}`, show: {} } : [{ id: "essai", title: `lu-${nomme}`, expedition: "Essai" }];
    await route.fulfill({ status: status || 200, contentType: "application/json", body: JSON.stringify(status ? { code: code || "XX000", message: "panne d'essai" } : corps) });
  });
  await page.evaluate(({ session, glisse, DEUX }) => {
    const compte = window.compteEssai = (l) => (l === "a" ? "00000000-0000-4000-8000-000000000111" : "00000000-0000-4000-8000-000000000222");
    Object.assign(window, { lues: 0, ecrites: 0, sessions: 0, sessionDe: session, liens: 0, glisse });
    window.TitanJourneyPanel?.reset(); if (window.TitanJourneyPanel) window.TitanJourneyPanel.mount = () => {};
    const client = window.titanClient, rpc = client.rpc.bind(client);
    // glisse : la bibliothèque change de session sans prévenir, une fois la première réponse arrivée ou la première session lue.
    client.auth.getSession = async () => {
      window.sessions++;
      const l = window.glisse && (window.lues > 0 || (window.appuye && ++window.sessionsApres > 1)) ? "b" : window.sessionDe, session = { user: { id: compte(l) }, access_token: `jeton-${l}-essai` };
      if (window.tenirSession) { window.tenirSession = false; await new Promise(ok => { window.lacherSession = ok; }); }
      return { data: { session }, error: null };
    };
    client.rpc = (nom, ...a) => {
      if (!DEUX.includes(nom) && nom !== "titan_public_card_save") { const rien = Promise.resolve({ data: null, error: { code: "PGRST202" } }); rien.setHeader = () => rien; return rien; }
      const b = rpc(nom, ...a), then = b.then.bind(b);
      b.then = (oui, non) => then(v => { if (nom === "titan_public_card_save") window.ecrites++; else window.lues++; return oui(v); }, non);
      return b;
    };
    window.qrcode = () => ({ addData() {}, make() {}, createSvgTag: () => '<svg xmlns="http://www.w3.org/2000/svg"></svg>' });
    const retirer = window.TitanCard.resetLink;
    window.TitanCard.resetLink = (...a) => { window.liens++; return retirer?.(...a); };
    window.state.user.id = compte("a");
    const snapshot = { ...window.TitanAdventure.snapshot, owner: window.state.user.id };
    window.TitanAdventure = { snapshot, status: "ready", refresh: async () => snapshot };
    dispatchEvent(new CustomEvent("titan:history-updated"));
  }, { session, glisse, DEUX });
  f.pose = () => page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(ok)))));
  const attendre = async (liste, n) => { const fin = Date.now() + 3000; while (liste.length < n && Date.now() < fin) await new Promise(r => setTimeout(r, 20)); assert.equal(liste.length, n); };
  f.attendreLectures = n => attendre(f.lectures, n);
  f.attendreEcritures = n => attendre(f.ecritures, n);
  let lues = 0, ecrites = 0;
  f.repondre = async (indices, r = {}) => { for (const i of indices) f.lectures[i].repondre(r); lues += indices.length; await page.waitForFunction(n => window.lues >= n, lues); await f.pose(); };
  f.finir = async (index = 0, r = {}) => { f.ecritures[index].repondre(r); ecrites++; await page.waitForFunction(n => window.ecrites >= n, ecrites); await f.pose(); };
  f.changer = async (quoi = "owner", lettre = "b") => page.evaluate(async ({ quoi, lettre }) => {
    if (quoi !== "client") { window.titanInvalidateAccountSession(window.state.user.id); window.titanAccountTransition.active = false; }
    if (quoi === "owner" || quoi === "guest") window.state.user.id = quoi === "guest" ? "guest_essai" : window.compteEssai(lettre);
    if (quoi === "client") window.titanClient = Object.create(window.titanClient);
    window.sessionDe = lettre;
    if (window.TitanAdventure.snapshot) window.TitanAdventure.snapshot.owner = window.state.user.id;
    dispatchEvent(new CustomEvent("titan:history-updated"));
    await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
  }, { quoi, lettre });
  /** Ce que l'écran a : le lien, demandé à la feuille de partage quand elle peut s'ouvrir, et les titres. */
  f.lien = async () => {
    const b = page.locator("[data-carte-partager]");
    if (!await b.count()) return null;
    await b.click();
    const lien = await feuille(page).locator("input[readonly]").inputValue();
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]") && !history.state?.titanCouche);
    return lien.replace("https://titan-app.fr/u/", "");
  };
  f.titres = () => page.evaluate(() => (window.TitanProfilServeur.etat().titres || []).map(x => x.title));
  return f;
}
const bloc = (f, k) => f.page.locator(k === "active" ? "[data-carte-active]" : `[data-carte-montre="${k}"]`);
/** La même page, lectures faites, prête pour une écriture. */
async function prete(t, options) {
  const f = await page(t, options);
  await f.attendreLectures(2);
  await f.repondre([0, 1], { nomme: "compte-a" });
  f.passer = async (quoi = "owner", lettre = "b") => { const n = f.lectures.length; await f.changer(quoi, lettre); await f.attendreLectures(n + 2); await f.repondre([n, n + 1], { nomme: `compte-${lettre}` }); };
  return f;
}
const REFUS = "Rien n’a changé. Vérifie ta connexion, puis réessaie.";

test("lecture : les deux demandes portent le jeton du compte et l'écran montre leurs réponses", async t => {
  const f = await page(t); await f.attendreLectures(2);
  assert.deepEqual(f.lectures.map(r => r.bearer), ["Bearer jeton-a-essai", "Bearer jeton-a-essai"]);
  await f.repondre([0, 1], { nomme: "compte-a" });
  assert.equal(await f.lien(), "lu-compte-a");
  assert.deepEqual(await f.titres(), ["lu-compte-a"]);
  assert.equal(await f.page.locator("[data-carte-apercu]").count(), 1);
});
test("lecture : le compte suivant lit sans attendre l'ancien, dont la réponse tardive est jetée", async t => {
  const f = await page(t); await f.attendreLectures(2); await f.changer(); await f.attendreLectures(4);
  assert.deepEqual(f.lectures.slice(2).map(r => r.bearer), ["Bearer jeton-b-essai", "Bearer jeton-b-essai"]);
  await f.repondre([2, 3], { nomme: "compte-b" }); await f.repondre([0, 1], { nomme: "ancien-a" });
  assert.equal(await f.lien(), "lu-compte-b");
  assert.deepEqual(await f.titres(), ["lu-compte-b"]);
});
test("lecture : la carte et les titres déjà lus disparaissent dès le changement de compte", async t => {
  const f = await page(t); await f.attendreLectures(2); await f.repondre([0, 1], { nomme: "ancien-a" });
  await f.changer();
  assert.equal(await f.page.locator("[data-carte-apercu], [data-carte-partager]").count(), 0);
  assert.deepEqual(await f.titres(), []);
  await f.attendreLectures(4); await f.repondre([2, 3], { nomme: "compte-b" });
});
test("lecture : sans compte, ni carte ni titre d'un ancien compte, et aucune demande", async t => {
  const f = await page(t); await f.attendreLectures(2); await f.repondre([0, 1], { nomme: "ancien-a" });
  await f.changer("guest");
  assert.equal(await f.page.locator("[data-carte-apercu], [data-carte-active]").count(), 0);
  assert.deepEqual(await f.titres(), []);
  assert.equal(f.lectures.length, 2);
});
for (const quoi of ["epoch", "client"]) test(`lecture : même compte, autre ${quoi}, les anciennes réponses ne comptent plus`, async t => {
  const f = await page(t); await f.attendreLectures(2); await f.changer(quoi, "a"); await f.attendreLectures(4);
  await f.repondre([2, 3], { nomme: "nouveau" }); await f.repondre([0, 1], { nomme: "perime" });
  assert.equal(await f.lien(), "lu-nouveau");
  assert.deepEqual(await f.titres(), ["lu-nouveau"]);
});
test("lecture : « fonction absente » d'un ancien compte ne ferme pas la carte après A, B, A", async t => {
  const f = await page(t); await f.attendreLectures(2); await f.changer(); await f.attendreLectures(4);
  await f.changer("owner", "a"); await f.attendreLectures(6);
  await f.repondre([0, 1], { status: 404, code: "PGRST202" });
  await f.repondre([2, 3], { nomme: "ancien-b" }); await f.repondre([4, 5], { nomme: "frais-a" });
  assert.equal(await f.lien(), "lu-frais-a");
  assert.doesNotMatch(await f.page.locator("#profil").innerText(), /indisponible/);
});
test("lecture : la session d'une autre personne n'envoie aucune demande", async t => {
  const f = await page(t, { session: "b" });
  await f.page.waitForFunction(() => window.sessions > 0); await f.pose();
  assert.equal(f.lectures.length, 0);
  assert.equal(await f.page.locator("[data-carte-apercu]").count(), 0);
});
test("lecture : une session changée en silence n'affiche rien sous l'autre compte", async t => {
  const f = await page(t, { glisse: true }); await f.attendreLectures(2);
  assert.deepEqual(f.lectures.map(r => r.bearer), ["Bearer jeton-a-essai", "Bearer jeton-a-essai"]);
  await f.repondre([0, 1], { nomme: "ancien-a" });
  assert.equal(await f.page.locator("[data-carte-apercu]").count(), 0);
  assert.deepEqual(await f.titres(), []);
});
test("lecture : une panne garde les titres arrivés, se dit, et « Réessayer » relit", async t => {
  const f = await page(t); await f.attendreLectures(2);
  const carte = f.lectures.findIndex(r => r.nom === DEUX[0]);
  await f.repondre([carte], { status: 503 }); await f.repondre([1 - carte], { nomme: "titre-ok" });
  assert.deepEqual(await f.titres(), ["lu-titre-ok"]);
  await f.page.getByRole("alert").filter({ hasText: "Ta carte n’est pas arrivée." }).waitFor();
  await f.page.locator("[data-carte-relire]").click(); await f.attendreLectures(4);
  await f.repondre([2, 3], { nomme: "relue" });
  assert.equal(await f.lien(), "lu-relue");
});

for (const k of ["active", "name"]) test(`carte : « ${k} » part au serveur et l'écran suit sa réponse`, async t => {
  const f = await prete(t);
  await bloc(f, k).click(); await f.attendreEcritures(1);
  assert.equal(f.ecritures[0].bearer, "Bearer jeton-a-essai");
  assert.deepEqual(f.ecritures[0].params, { p_enabled: k === "active" ? false : null, p_show: k === "name" ? { name: false } : {}, p_new_link: false });
  await f.finir();
  assert.equal(await bloc(f, k).isChecked(), false);
  assert.equal(await f.page.evaluate(() => window.liens), 1, "l'ancien code QR est oublié");
});
test("carte : un seul envoi à la fois, dit à voix haute, et rien d'autre ne se touche en attendant", async t => {
  const f = await prete(t); await bloc(f, "name").click(); await f.attendreEcritures(1);
  await f.page.evaluate(() => {
    for (const k of ["level", "sports", "titles"]) { const c = document.querySelector(`[data-carte-montre="${k}"]`); c.checked = false; c.dispatchEvent(new Event("change", { bubbles: true })); }
    dispatchEvent(new CustomEvent("titan:history-updated"));
  });
  await f.pose();
  assert.equal(f.ecritures.length, 1);
  assert.equal(await f.page.locator('#profil input[type="checkbox"]:enabled').count(), 0);
  assert.match(await f.page.locator("[data-carte-attente][role=status]").textContent(), /Enregistrement/);
  await f.finir();
  assert.equal(await f.page.locator("[data-carte-attente]").textContent(), "");
  assert.equal(await bloc(f, "level").isChecked(), true);
});
test("carte : le curseur revient sur son interrupteur, et y reste quand la page se redessine", async t => {
  const f = await prete(t);
  await bloc(f, "name").focus(); await f.page.keyboard.press("Space"); await f.attendreEcritures(1); await f.finir();
  await f.page.evaluate(() => dispatchEvent(new CustomEvent("titan:history-updated"))); await f.pose();
  assert.equal(await f.page.evaluate(() => document.activeElement?.dataset.carteMontre), "name");
});
test("carte : une réponse tardive ne prend pas le curseur posé ailleurs", async t => {
  const f = await prete(t); await bloc(f, "name").click(); await f.attendreEcritures(1);
  await f.page.locator("[data-carte-partager]").focus(); await f.finir();
  assert.equal(await f.page.evaluate(() => "cartePartager" in document.activeElement.dataset), true);
});
test("carte : un refus rend l'interrupteur à sa place, le dit, et on peut réessayer", async t => {
  const f = await prete(t); await bloc(f, "name").click(); await f.attendreEcritures(1); await f.finir(0, { status: 503 });
  await f.page.getByText(REFUS, { exact: true }).waitFor();
  assert.equal(await bloc(f, "name").isChecked(), true);
  assert.equal(await bloc(f, "name").isEnabled(), true);
  await bloc(f, "name").click(); await f.attendreEcritures(2); await f.finir(1);
  assert.equal(await bloc(f, "name").isChecked(), false);
});
for (const quoi of ["owner", "aller-retour", "epoch", "client"]) test(`carte : réponse et message jetés après « ${quoi} »`, async t => {
  const f = await prete(t); await bloc(f, "active").click(); await f.attendreEcritures(1);
  if (quoi === "aller-retour") { await f.passer(); await f.passer("owner", "a"); } else await f.passer(quoi, quoi === "owner" ? "b" : "a");
  await f.finir();
  assert.equal(await bloc(f, "active").isChecked(), true);
  assert.doesNotMatch(await f.lien(), /^carte-/);
  assert.equal(await f.page.getByText("Carte désactivée.").count(), 0);
  assert.equal(await f.page.evaluate(() => window.liens), 0);
});
test("carte : l'erreur d'un ancien compte ne libère pas l'envoi du suivant", async t => {
  const f = await prete(t); await bloc(f, "name").click(); await f.attendreEcritures(1);
  await f.passer(); await bloc(f, "level").click(); await f.attendreEcritures(2);
  await f.finir(0, { status: 503 });
  assert.equal(await bloc(f, "level").isDisabled(), true);
  assert.equal(await f.page.getByText(REFUS, { exact: true }).count(), 0);
  await f.finir(1);
  assert.equal(await bloc(f, "level").isChecked(), false);
  assert.equal(f.ecritures[1].bearer, "Bearer jeton-b-essai");
});
test("carte : le compte change pendant la lecture de la session, rien ne part", async t => {
  const f = await prete(t);
  // La page lit aussi la session d'elle-même : on tient la première lecture demandée par l'appui.
  await f.page.evaluate(() => document.addEventListener("click", () => { window.tenirSession = true; }, { capture: true, once: true }));
  await bloc(f, "name").click();
  await f.page.waitForFunction(() => window.lacherSession); await f.passer();
  await f.page.evaluate(() => window.lacherSession()); await f.pose();
  assert.equal(f.ecritures.length, 0);
  assert.equal(await bloc(f, "name").isChecked(), true);
});
test("carte : la session d'une autre personne n'écrit rien", async t => {
  const f = await prete(t);
  await f.page.evaluate(() => { window.sessionDe = "b"; });
  await bloc(f, "name").click(); await f.pose();
  assert.equal(f.ecritures.length, 0);
  assert.equal(await bloc(f, "name").isChecked(), true);
});
test("carte : session glissée pendant l'envoi, le jeton reste celui de A et la réponse n'est pas gardée", async t => {
  const f = await prete(t);
  // Le compte se glisse après la première session lue par l'appui. La page lit aussi la session d'elle-même : on ne compte que depuis l'appui.
  await f.page.evaluate(async () => {
    window.glisse = true; window.lues = 0; window.sessionsApres = 0;
    document.addEventListener("click", () => { window.appuye = true; }, { capture: true, once: true });
    await window.titanClient.auth.getSession();
  });
  await bloc(f, "name").click(); await f.attendreEcritures(1);
  assert.equal(f.ecritures[0].bearer, "Bearer jeton-a-essai"); await f.finir();
  assert.equal(await bloc(f, "name").isChecked(), true);
  assert.equal(await f.page.evaluate(() => window.liens), 0);
});
/** Ouvre la feuille de partage puis demande un nouveau lien. */
const demanderLien = async (f) => { await f.page.locator("[data-carte-partager]").click(); await feuille(f.page).locator("[data-carte-nouveau]").click(); await feuille(f.page).locator('[data-reponse="oui"]').waitFor(); };
test("carte : un nouveau lien se confirme une fois, part une fois, et la feuille montre le nouveau", async t => {
  const f = await prete(t);
  await f.page.locator("[data-carte-partager]").click();
  await f.page.evaluate(() => { const b = document.querySelector("[data-carte-nouveau]"); for (let i = 0; i < 3; i++) b.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
  await feuille(f.page).locator('[data-reponse="oui"]').waitFor();
  assert.equal(await f.page.locator("dialog[open]:has([data-reponse])").count(), 1);
  assert.equal(f.ecritures.length, 0, "rien ne part avant la confirmation");
  await feuille(f.page).locator('[data-reponse="oui"]').click(); await f.attendreEcritures(1);
  assert.equal(f.ecritures[0].params.p_new_link, true);
  await f.finir();
  assert.match(await feuille(f.page).locator("input[readonly]").inputValue(), /^https:\/\/titan-app\.fr\/u\/carte-/);
  assert.equal(f.ecritures.length, 1);
});
test("carte : une confirmation ouverte pour A ne change pas le lien de B", async t => {
  const f = await prete(t); await demanderLien(f); await f.passer(); await f.pose();
  assert.equal(await f.page.locator("dialog[open]").count(), 0, "la question de l'ancien compte se ferme");
  assert.equal(f.ecritures.length, 0);
  assert.equal(await f.lien(), "lu-compte-b");
});
test("carte : un nouveau lien refusé se dit, l'ancien reste, et on peut recommencer", async t => {
  const f = await prete(t); await demanderLien(f);
  await feuille(f.page).locator('[data-reponse="oui"]').click(); await f.attendreEcritures(1); await f.finir(0, { status: 503 });
  await f.page.getByText("Le lien n’a pas changé. Vérifie ta connexion, puis réessaie.", { exact: true }).waitFor();
  assert.equal(await f.lien(), "lu-compte-a");
  await demanderLien(f); await feuille(f.page).locator('[data-reponse="oui"]').click(); await f.attendreEcritures(2); await f.finir(1);
  assert.match(await feuille(f.page).locator("input[readonly]").inputValue(), /\/u\/carte-/);
});
