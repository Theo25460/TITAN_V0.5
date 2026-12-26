// L5 : le Camp de base (/seance-live?vue=camp), ouvert depuis le Carnet. Ce qui se rebâtit est un bouton, le reste une phrase ; ses règles
// et son serveur n'ont pas changé. La séance en direct elle-même est dans en-direct.e2e.mjs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { axe, changerDeCompte, demarrer, feuille, ouvrir, plat, refermee } from "./_aventure.mjs";
demarrer();
const MONDE = { wallet: { eclats: 30, essences: { souffle: 0, acier: 220, prisme: 0, ardeur: 0, seve: 0 } }, buildings: { halle: 1 }, voies: { forge: { sessions: 4, days: 4 } }, days: 4, distinctVoies: 1, collection: ["forge:1", "forge:5"] };
const texte = async (l) => plat(await l.innerText());
/** reponses : ce que le serveur rend à chaque lecture du camp, dans l'ordre ; la dernière se répète. Un texte est une erreur. */
async function camp({ nom = "regulier", chemin = "/seance-live?vue=camp", reponses = [MONDE], batir = null, attente = 0, fermes = [], ...options } = {}) {
  const f = await ouvrir(nom, null, { ...options, changer: (d) => { for (const liste of [d.flags, d.rpc.titan_feature_flags_v1.flags]) for (const k of fermes) delete liste[k]; } });
  await f.context.addInitScript(({ reponses, batir, attente }) => {
    window.demandes = [];
    // Le client du compte arrive avec js/config.js, et le serveur simulé prend sa place : les deux fonctions du camp répondent ici.
    let client;
    Object.defineProperty(window, "titanClient", { configurable: true, get: () => client, set: (c) => {
      client = c;
      if (!c?.rpc) return;
      let suite = c.rpc.bind(c);
      const camp = (n, a) => {
        if (!/^titan_live_(world|build)_v1$/.test(n)) return suite(n, a);
        window.demandes.push([n, a || null]);
        const r = n === "titan_live_build_v1" ? batir : reponses.length > 1 ? reponses.shift() : reponses[0];
        const out = typeof r === "string" ? { data: null, error: { message: r } } : { data: structuredClone(r), error: null };
        return new Promise(ok => setTimeout(() => ok(out), attente));
      };
      Object.defineProperty(c, "rpc", { configurable: true, get: () => camp, set: (f) => { suite = f; } });
    } });
  }, { reponses, batir, attente });
  await f.aller(chemin);
  return f;
}

test("depuis le Carnet : une page fille de l'Aventure ; ce qui se rebâtit est un bouton, le reste une phrase", async () => {
  const { page, context, erreurs } = await camp({ chemin: "/adventure#carnet" });
  try {
    await page.locator('[data-ligne="camp"]').click();
    await page.waitForURL(/\/seance-live\?vue=camp$/);
    await page.locator("[data-batiment]").first().waitFor();
    assert.equal(await page.locator("main h1:visible").innerText(), "Camp de base");
    // L'onglet Aventure reste allumé : le Camp est une page de l'Aventure, pas de la séance.
    assert.equal(await page.locator('nav [aria-current="true"]').first().getAttribute("href"), "/adventure");
    assert.equal(await page.locator("[data-batiment]").count(), 6);
    assert.equal(await page.locator("[data-batiment] button[disabled]").count(), 0, "jamais un bouton mort");
    assert.equal(await page.locator('[data-batiment] [data-act="build"]').count() + await page.locator("[data-batiment] [data-manque], [data-batiment] [data-complet]").count(), 6);
    assert.equal(await page.locator("[data-batiment]").first().getAttribute("data-batiment"), "halle", "ce qui se rebâtit maintenant passe devant");
    assert.match(await texte(page.locator('[data-batiment="phare"]')), /Encore \d+ éclats?\./);
    // Les quatre collections se lisent dans une feuille.
    for (const [nom, motif] of [["ressources", /30.*220/], ["cordee", /./], ["marches", /./], ["trouvailles", /Rare/]]) {
      await page.locator(`[data-camp-voir="${nom}"]`).click();
      assert.match(await texte(feuille(page)), motif, nom);
      await page.keyboard.press("Escape");
      await refermee(page);
    }
    await axe(page, "camp");
    for (const width of [320, 390, 834, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, `${width} px`);
    }
    await page.locator("[data-retour]").click();
    await page.waitForURL(/\/adventure#carnet$/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("rebâtir : une demande, le bâtiment monte, une phrase le dit ; un refus ne change rien", async () => {
  const apres = { ...MONDE, wallet: { eclats: 6, essences: { ...MONDE.wallet.essences, acier: 0 } }, buildings: { halle: 2 } };
  for (const [batir, motif, niveau] of [[apres, /La Halle d’acier s’élève/, "2"], ["LIVE_NOT_ENOUGH", /Il manque encore des ressources/, "1"], ["XX000", /Rien n’a changé/, "1"]]) {
    const { page, context, erreurs } = await camp({ batir });
    try {
      await page.getByRole("button", { name: "Rebâtir : La Halle d’acier" }).dblclick();
      await page.getByText(motif).first().waitFor();
      assert.equal(await page.locator('[data-batiment="halle"]').getAttribute("data-niveau"), niveau);
      assert.deepEqual((await page.evaluate(() => window.demandes)).filter(([n]) => n === "titan_live_build_v1"), [["titan_live_build_v1", { p_building: "halle" }]], "un seul envoi");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("camp qui ne répond pas : une phrase et un bouton, qui relit", async () => {
  const { page, context, erreurs } = await camp({ reponses: ["XX000", MONDE] });
  try {
    await page.getByText("Le camp ne s’affiche pas. Rien n’est perdu.").waitFor();
    await page.getByRole("button", { name: "Réessayer" }).click();
    await page.locator("[data-batiment]").first().waitFor();
    assert.equal((await page.evaluate(() => window.demandes)).length, 2);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("sans compte, drapeau fermé, compte changé : rien du camp d'un autre, aucune demande pour rien", async () => {
  const invite = await camp({ nom: null });
  try {
    await invite.page.evaluate(() => { localStorage.setItem("titan_flags_v1:anon", JSON.stringify({ at: Date.now(), flags: { "screens.live": true } })); });
    await invite.aller("/seance-live?vue=camp");
    await invite.page.getByText("Le camp demande un compte.").waitFor();
    assert.deepEqual(await invite.page.evaluate(() => window.demandes), []);
    assert.deepEqual(invite.erreurs, []);
  } finally { await invite.context.close(); }
  const ferme = await camp({ fermes: ["screens.live"] });
  try {
    await ferme.page.waitForTimeout(600);
    assert.equal(await ferme.page.locator("[data-batiment]").count(), 0);
    assert.deepEqual(await ferme.page.evaluate(() => window.demandes), []);
    assert.deepEqual(ferme.erreurs, []);
  } finally { await ferme.context.close(); }
  const change = await camp({ attente: 700 });
  try {
    await change.page.waitForFunction(() => window.demandes.length === 1);
    await changerDeCompte(change.page, "22222222-2222-4222-8222-222222222222");
    await change.page.waitForTimeout(900);
    assert.equal(await change.page.locator("[data-batiment]").count(), 0, "la réponse demandée par le premier compte ne s'affiche pas");
    assert.deepEqual(change.erreurs, []);
  } finally { await change.context.close(); }
});
