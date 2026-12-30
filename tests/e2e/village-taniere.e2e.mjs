// Le renard du village rapporte les trouvailles : à la fin d'une séance, puis à sa tanière. Le jeu à part (« screens.trouvailles ») reste fermé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { axe, demarrer, feuille, ouvrir, partie, plat } from "./_village.mjs";
demarrer();

const RECU = { log_id: "00000000-0000-4000-8000-00000000a001", xp: 312, credits: 31, requested_xp: 312, level_after: 14, xp_after: 4797, leveled_up: 0 };
const taniere = (niveau) => partie({ il_y_a: 8, actifs: [0, 2, 4, 6], fin: (s) => ({ ...s, batiments: { ...s.batiments, ecurie: 1, renard: niveau } }) });
async function village(t, niveau, options = {}) {
  const f = await ouvrir({ liste: true, reglesDuSite: false, depart: await taniere(niveau), ...options });
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  return f;
}
const rang = (page) => page.locator('[data-rang="taniere"]'), page_ = (page) => page.locator('[data-page="trouvailles"] .tr-page');
const texte = async (l) => plat(await l.innerText());
const memoire = (page) => page.evaluate(() => JSON.parse(localStorage.getItem(`titan_trouvailles_v1:${window.state.user.id}`)));
const oublier = (page, id) => page.evaluate((id) => { const cle = `titan_trouvailles_v1:${window.state.user.id}`, m = JSON.parse(localStorage.getItem(cle)); m.carnet.vues = m.carnet.vues.filter((x) => x !== id); localStorage.setItem(cle, JSON.stringify(m)); }, id);

test("sans tanière, aucune trouvaille : ni ligne, ni fichier, et leur adresse mène au village", async (t) => {
  const { page } = await village(t, 0);
  await page.locator('[data-rang="gens"]').waitFor();
  assert.equal(await rang(page).count(), 0);
  await page.evaluate(() => { location.hash = "trouvailles"; });
  await page.locator('[data-rang="gens"]').waitFor();
  assert.equal(await page.evaluate(() => Boolean(window.TitanTrouvailles)), false);
});

test("la tanière bâtie : sa ligne, sa page avec le seul renard, puis le retour au village", async (t) => {
  const { page } = await village(t, 1);
  await rang(page).getByText(/Trouvailles\s+: \d+\ssur\s80/).waitFor();
  await rang(page).click();
  await page_(page).waitFor();
  assert.equal(await texte(page.locator(".cr-nom h1")), "Tanière du renard");
  assert.deepEqual(await page.locator(".tr-compagnon .tr-scene").evaluate((e) => [e.dataset.qui, e.dataset.geste, e.querySelector(".tr-pres").getAttribute("src")]), ["renard", "assis", "/assets/atlas/compagnon/renard-adulte-assis.webp"]);
  // Un seul renard : ni âge à venir, ni autre animal à choisir.
  assert.equal(await page.locator('[data-tr="choisir"], [data-reste]').count(), 0);
  await page.locator('.tr-compagnon [data-tr="geste"]').click();
  assert.equal(await page.locator(".tr-compagnon .tr-scene").getAttribute("data-geste"), "couche");
  assert.equal((await memoire(page)).compagnon, undefined, "rien n'est noté pour le compagnon du jeu à part");
  await axe(page);
  await page.locator("[data-retour]").click();
  await rang(page).waitFor();
});

test("une trouvaille pas encore vue : la ligne la nomme, le renard la porte, puis elle est vue", async (t) => {
  const { page } = await village(t, 1);
  await rang(page).getByText(/sur\s80/).waitFor();
  const [id] = (await memoire(page)).carnet.vues;
  await oublier(page, id);
  await page.reload();
  await rang(page).getByText(/^Nouvelle trouvaille\s+: /).waitFor();
  await rang(page).click();
  await page_(page).waitFor();
  assert.equal(await page.locator(".tr-compagnon .tr-scene").getAttribute("data-geste"), "porte");
  await page.waitForFunction((id) => JSON.parse(localStorage.getItem(`titan_trouvailles_v1:${window.state.user.id}`)).carnet.vues.includes(id), id);
});

test("la fiche de la tanière mène aussi aux trouvailles ; le Carnet n'en parle pas", async (t) => {
  const { page } = await village(t, 1);
  await page.locator('[data-rang="batir"]').click();
  await feuille(page).locator('[data-vi="fiche"][data-id="renard"]').click();
  await feuille(page).getByRole("button", { name: "Voir les trouvailles" }).click();
  await page_(page).waitFor();
  await page.goBack();
  await page.locator('[data-rang="gens"]').waitFor();
  await page.evaluate(() => { location.hash = "carnet"; });
  await page.locator('[data-page="carnet"]:not([hidden])').waitFor();
  assert.equal(await page.locator('[data-page="carnet"] [data-trouvailles]').count(), 0);
});

test("la fin d'une vraie séance : le renard rapporte la trouvaille, une fois, puis l'Accueil", async (t) => {
  const { page, aller } = await village(t, 1, { changerAussi: (d) => { d.rpc.titan_submit_training_session = RECU; } });
  await rang(page).getByText(/sur\s80/).waitFor();
  await aller("/training?sport=running");
  await page.locator(".saisie").waitFor();
  await page.locator('[data-k="distance"]').fill("8,2");
  await page.locator('[data-k="durM"]').fill("44");
  await page.locator('[data-act="save"]').click();
  const fin = page.locator('[data-test="resultat"][open]'), ligne = fin.locator('[data-moment="trouvaille"]'), scene = page.locator('dialog[data-test="trouvaille"][open]');
  await ligne.waitFor();
  assert.match(await texte(ligne), /^Ton renard rapporte : \S.* : \d+ sur 10$/);
  await fin.locator('[data-resultat="terminer"]').click();
  await scene.locator(".tr-scene").waitFor();
  assert.equal(await texte(scene.locator("h2")), "Ton renard te rapporte une trouvaille");
  assert.equal(await scene.locator(".tr-scene").getAttribute("data-geste"), "porte");
  assert.equal(await scene.locator(".tr-gain").count(), 1);
  await scene.locator("[data-continuer]").click();
  await page.waitForURL(/aujourdhui/);
});
