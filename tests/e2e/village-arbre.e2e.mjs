// L'arbre à souvenirs dans le village : ouvert depuis la liste, dans le même cadre isolé que le jeu. Ce qui est caché suit le compte. Serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { axe, demarrer, ouvrir, partie, plat } from "./_village.mjs";
demarrer();

const depart = () => partie({ il_y_a: 20, actifs: [0, 1, 3, 5, 8, 10, 12, 15, 17, 20], pieces: 4000, gestes: [[3, { v: "batir", id: "auberge" }]] });
async function pret(t, options) {
  const f = await ouvrir({ liste: true, depart: await depart(), ...options });
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  return { ...f, rang: f.page.locator('[data-rang="souvenirs"]'), arbre: f.jeu().locator(".arbre-souvenirs") };
}
const entrer = async (f) => { await f.rang.click(); await f.arbre.waitFor(); await f.page.locator(".vi-cadre[data-pret]").waitFor(); };

test("de la liste à l'arbre, d'une bulle à sa séance, puis le retour ramène à la liste", async (t) => {
  const f = await pret(t), { page, arbre, rang } = f;
  await entrer(f);
  assert.equal(await page.locator(".vi-cadre").getAttribute("sandbox"), "allow-scripts");
  await page.getByRole("heading", { name: "Souvenirs", exact: true }).waitFor();
  const texte = plat(await arbre.innerText());
  assert.match(texte, /Premi/, "les premières fois");
  // Le village a aussi des « bulles » : les souvenirs n'en prennent ni la pointe, ni le fond, ni l'ombre.
  const bulle = await arbre.locator(".bulle").first().evaluate((e) => { const s = getComputedStyle(e); return [getComputedStyle(e, "::after").content, s.backgroundColor, s.boxShadow, s.maxWidth, s.zIndex]; });
  assert.deepEqual(bulle, ["none", "rgba(0, 0, 0, 0)", "none", "none", "auto"]);
  await arbre.getByRole("button", { name: "Village", exact: true }).click();
  await arbre.getByRole("button", { name: /Le premier jour/ }).waitFor(); // le journal du village est arrivé
  // Aucun lien vers l'album : son écran n'existe pas encore, et il sera réservé à TITAN+.
  assert.equal(await arbre.getByRole("button", { name: "Page de l’album" }).count(), 0);
  await page.goBack();
  await rang.waitFor();
  assert.equal(await page.locator(".vi-cadre").count(), 0);
  assert.equal(await rang.evaluate((e) => e === document.activeElement), true, "le clavier reprend où il était");
  await entrer(f);
  await arbre.getByRole("button", { name: "Premières fois", exact: true }).click();
  await arbre.locator('[data-r="liste"] ol button').first().click();
  await arbre.getByRole("button", { name: "Voir la séance" }).click();
  await page.waitForURL(/\/journal\?session=00000000-0000-4000-8000-0000000000\d\d$/);
});

test("caché ici, caché partout : le compte garde la liste, et ce qui l'était déjà ailleurs ne réapparaît pas", async (t) => {
  const f = await pret(t, { masques: ["village ouverture", "seance inconnue-1"] }), { page, arbre } = f;
  await entrer(f);
  await arbre.getByRole("button", { name: "Village", exact: true }).click();
  await arbre.locator('[data-r="liste"] ol button').first().waitFor();
  assert.equal(await arbre.getByRole("button", { name: /Le premier jour/ }).count(), 0);
  await arbre.locator('[data-r="liste"] ol button').first().click();
  await arbre.getByRole("button", { name: "Masquer", exact: true }).click();
  await page.waitForFunction(() => window.villageSrv.tout.memoire.length === 1);
  const { memoire, masques } = await f.serveur();
  assert.equal(memoire[0].masquer.length, 1);
  assert.deepEqual(memoire[0].remettre, []);
  assert.equal(masques.length, 3, "un identifiant inconnu n'est jamais retiré");
  await arbre.getByRole("button", { name: "Annuler", exact: true }).click();
  await page.waitForFunction(() => window.villageSrv.tout.masques.length === 2);
  await arbre.getByRole("button", { name: /^Remettre/ }).click();
  await arbre.getByRole("button", { name: /Le premier jour/ }).waitFor();
  await page.waitForFunction(() => window.villageSrv.tout.masques.length === 1);
});

test("sans réponse du compte, l'arbre ne s'ouvre pas et l'écran le dit", async (t) => {
  const f = await pret(t, { mode: "muette", masques: ["village ouverture"] }), { page, rang } = f;
  await rang.click();
  await page.locator(".toast").getByText("L’arbre ne s’ouvre pas. Réessaie dans un moment.").waitFor();
  assert.equal(await page.locator(".vi-cadre").count(), 0);
  await page.evaluate(() => { window.villageSrv.mode = ""; });
  await entrer(f);
});

test("une panne après la première lecture : l'arbre s'ouvre avec ce que l'on sait, et ce qui est caché le reste", async (t) => {
  const f = await pret(t, { masques: ["village ouverture"] }), { page, rang, arbre } = f;
  await rang.waitFor();
  await page.waitForFunction(() => window.TitanVillageLettres && window.TitanVillageEtat.dossier()?.complet);
  await page.evaluate(() => { window.villageSrv.mode = "echec"; });
  await entrer(f);
  await arbre.getByRole("button", { name: "Village", exact: true }).click();
  await arbre.locator('[data-r="liste"] ol button').first().waitFor();
  assert.equal(await arbre.getByRole("button", { name: /Le premier jour/ }).count(), 0);
});

test("un cadre hostile n'ouvre aucune séance inconnue et ne cache rien d'illisible", async (t) => {
  const f = await pret(t), { page } = f;
  await entrer(f);
  const cadre = await page.locator(".vi-cadre").elementHandle().then((e) => e.contentFrame()), adresse = page.url();
  await cadre.evaluate(() => {
    const P = window.TitanPont;
    for (const id of ["00000000-0000-4000-8000-999999999999", "../profile", "x?y=1", "", null]) P.dire("seance", { id });
    for (const id of ["seance <b>", "village ../x", "autre chose", 3]) P.dire("masquer", { id });
    P.dire("remettre", { ids: Array(51).fill("village ouverture") }); P.dire("page", { jour: "2026-12-25" }); P.dire("page", { jour: "https://example.com" });
    P.dire("geste", { n: 1, action: { v: "batir", id: "tour" } }); P.dire("ouvrir", { quoi: "seance" }); // l'arbre seul n'a pas à jouer
    P.dire("masquer", { id: "village ouverture" });
  });
  await page.waitForFunction(() => window.villageSrv.tout.memoire.length === 1);
  const s = await f.serveur();
  assert.deepEqual(s.memoire, [{ masquer: ["village ouverture"], remettre: [] }]);
  assert.equal(s.gestes.filter((g) => g.v !== "visite").length, 0);
  assert.equal(page.url(), adresse);
});

test("accessibilité : la liste et l'arbre", async (t) => {
  const f = await pret(t, { reglesDuSite: false });
  await f.rang.waitFor();
  await axe(f.page);
});

test("avec le mouvement : les bulles, puis la sortie", async (t) => {
  const f = await pret(t, { mouvement: "no-preference" }), { arbre, page } = f;
  // Une toile peinte par la carte graphique fait tomber un Android d'essai tout entier : ici, le processeur les peint toutes.
  await page.addInitScript(() => { const vrai = HTMLCanvasElement.prototype.getContext; window.toiles = []; HTMLCanvasElement.prototype.getContext = function (quoi, o) { if (quoi === "2d") window.toiles.push(o?.willReadFrequently === true); return vrai.call(this, quoi, o); }; });
  await entrer(f);
  const toiles = await page.locator(".vi-cadre").elementHandle().then((e) => e.contentFrame()).then((c) => c.evaluate(() => window.toiles));
  assert.ok(toiles.length > 0 && toiles.every(Boolean), JSON.stringify(toiles));
  await arbre.getByRole("button", { name: "Voir en liste" }).click();
  await arbre.locator('[data-r="liste"] ol button').first().waitFor();
  await arbre.getByRole("button", { name: "Sortir de l’arbre" }).click();
  await f.rang.waitFor();
  assert.equal(await page.locator(".vi-cadre").count(), 0);
});

test("par-dessus le jeu : le village s'arrête derrière l'arbre, puis repart là où il était", async (t) => {
  const f = await pret(t, { liste: false }), { page, arbre } = f;
  await page.locator(".vi-cadre[data-pret]").waitFor({ timeout: 60000 });
  const cadre = await page.locator(".vi-cadre").elementHandle().then((e) => e.contentFrame());
  await cadre.evaluate(() => window.J.p.souvenirs()); // l'arbre du village, touché
  await arbre.waitFor();
  assert.deepEqual(await cadre.evaluate(() => [window.J.m.pause, document.getElementById("jeu").inert]), [true, true]);
  await page.goBack();
  await arbre.waitFor({ state: "detached" });
  await cadre.waitForFunction(() => window.J.m.pause === false && !document.getElementById("jeu").inert);
  assert.equal(await page.locator(".vi-cadre[data-pret]").count(), 1, "le jeu n'a pas été rechargé");
  assert.equal(new URL(page.url()).pathname, "/adventure");
});

for (const [cas, liste] of [["depuis la liste", true], ["par-dessus le jeu", false]]) test(`l'arbre ne se dessine pas, ${cas} : les mêmes souvenirs en liste, puis le village`, async (t) => {
  const f = await pret(t, { mouvement: "no-preference", liste }), { page, arbre, rang } = f;
  if (!liste) await page.locator(".vi-cadre[data-pret]").waitFor({ timeout: 60000 });
  // Dans tout cadre, la carte graphique refuse l'arbre (lui seul demande une toile sans profondeur) ; le jeu, lui, l'obtient.
  const refuser = () => { const vrai = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (quoi, o) { if (quoi === "webgl2" && o?.depth === false) throw new Error("carte graphique refusée"); return vrai.call(this, quoi, o); }; };
  await page.addInitScript(refuser);
  f.erreurs.length = 0;
  if (liste) await rang.click();
  else { const cadre = await page.locator(".vi-cadre").elementHandle().then((e) => e.contentFrame()); await cadre.evaluate(refuser); await cadre.evaluate(() => window.TitanPont.dire("ouvrir", { quoi: "souvenirs" })); }
  await arbre.locator('[data-r="liste"] ol button').first().waitFor();
  assert.equal(await page.locator(".toast").getByText("L’arbre ne s’ouvre pas").count(), 0);
  assert.equal(await arbre.getByRole("button", { name: "Voir les bulles" }).count(), 0, "rien ne propose un dessin impossible");
  f.erreurs.splice(0, f.erreurs.length, ...f.erreurs.filter((e) => !String(e).includes("carte graphique refusée")));
  await arbre.getByRole("button", { name: "Sortir de l’arbre" }).click();
  if (liste) await rang.waitFor(); else await page.locator(".vi-cadre[data-pret]").waitFor({ timeout: 60000 });
});
