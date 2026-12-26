// F1 : le départ de l'aventure échoue alors que la lecture marche. Avant, chaque échec redessinait la page, qui repartait aussitôt :
// environ 1 500 appels en 12 secondes. L'horloge de la page est avancée à la main ; les appels sont ceux que reçoit le serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { axe, demarrer, etat, ouvrir, posee } from "./_aventure.mjs";
demarrer();

const mission = (page) => page.locator("[data-mission]");
const appels = (page) => page.evaluate(() => window.srv.appels.filter((a) => a === "start" || a === "snapshot"));
const departs = async (page) => (await appels(page)).filter((a) => a === "start").length;
const compte = (page, n) => page.waitForFunction((n) => window.srv.appels.filter((a) => a === "start").length === n, n, { timeout: 8000 });
const refus = (page) => page.waitForFunction(() => document.querySelector("[data-repartir]")?.disabled === false, null, { timeout: 8000 });

async function enPanne(mode = "echec", options = {}) {
  const f = await ouvrir("nouveau", null, { modes: { start: mode }, ...options });
  await f.page.clock.install();
  await f.page.goto(`${etat.base}/adventure`, { waitUntil: "load" });
  await compte(f.page, 1);
  return f;
}

for (const mode of ["echec", "ADVENTURE_UNAVAILABLE"]) test(`départ refusé (${mode}) : moins de cinq appels en deux minutes de panne`, async () => {
  const { page, context, erreurs } = await enPanne(mode);
  try {
    await refus(page);
    // Ce qui redessine la page d'habitude ne relance rien : une séance arrivée, un drapeau lu, une réponse du serveur.
    for (let i = 0; i < 20; i++) {
      await page.evaluate(() => { for (const e of ["titan:adventure-updated", "titan:history-updated", "titan:flags-updated"]) dispatchEvent(new CustomEvent(e)); });
      await page.clock.runFor(1000);
    }
    assert.equal(await departs(page), 1, "vingt secondes : rien de plus");
    await page.clock.runFor(11_000);
    await compte(page, 2);
    await refus(page);
    await page.clock.runFor(89_000);
    assert.equal(await departs(page), 2, "deux minutes : un seul nouvel essai");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("les essais s'espacent : 30 secondes, 2 minutes, puis 10 minutes ; quand le serveur revient, l'aventure démarre", async () => {
  const { page, context, erreurs } = await enPanne();
  try {
    let n = 1;
    for (const attente of [30, 120, 600, 600]) {
      await refus(page);
      await page.clock.runFor((attente - 3) * 1000);
      assert.equal(await departs(page), n, `rien avant ${attente} secondes`);
      await page.clock.runFor(4000);
      await compte(page, ++n);
    }
    await refus(page);
    await page.evaluate(() => window.srv.mode("start", ""));
    await page.clock.runFor(601_000);
    await page.locator('[data-mission="depart"]').waitFor();
    const fin = await departs(page);
    await page.clock.runFor(700_000);
    assert.equal(await departs(page), fin, "partie : plus aucune demande");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("la personne n'attend pas : « Réessayer » repart tout de suite, un seul appel par geste", async () => {
  const { page, context, erreurs } = await enPanne();
  try {
    await refus(page);
    await axe(page, "départ refusé");
    const reessayer = mission(page).getByRole("button", { name: "Réessayer" });
    assert.match(await mission(page).innerText(), /L’aventure démarrera toute seule/);
    await page.evaluate(() => window.srv.mode("start", "muet"));
    await reessayer.click();
    await compte(page, 2);
    assert.equal(await reessayer.isDisabled(), true, "une demande est en cours : pas de second geste");
    await page.evaluate(() => window.srv.mode("start", ""));
    await page.reload({ waitUntil: "load" });
    await posee(page);
    await page.locator('[data-mission="depart"]').waitFor();
    assert.equal(await page.locator("[data-repartir]").count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("le réseau revient, ou le compte change : l'attente en cours ne sert plus", async () => {
  const { page, context, erreurs } = await enPanne();
  try {
    await refus(page);
    await page.evaluate(() => dispatchEvent(new Event("online")));
    await compte(page, 2);
    await refus(page);
    await page.evaluate(() => {
      window.titanAccountTransition = { active: true, owner: "autre", epoch: 1 };
      dispatchEvent(new CustomEvent("titan:account-changing"));
      window.state.user.id = "autre";
    });
    await page.clock.runFor(700_000);
    assert.equal(await departs(page), 2, "rien n'est demandé pour l'ancien compte");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
