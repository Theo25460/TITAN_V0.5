// L4 — Le Planning et le changement de compte : rien d'un compte ne se montre ni ne s'écrit dans l'autre, qu'il change avec ou sans
// annonce. Le vrai écran ; les écritures sont notées au lieu d'être envoyées. (Repris de planner-context.e2e.mjs, mêmes protections.)
import assert from "node:assert/strict";
import { test } from "node:test";
import { carnetLocal, feuille, focus, images, jusqua, texte } from "./_carnet.mjs";
const { ouvrir } = carnetLocal();
const A = "00000000-0000-4000-8000-000000000931", B = "00000000-0000-4000-8000-000000000932";
/** Mercredi 18 novembre 2026. Le compte A a une course privée vendredi, le compte B un yoga. */
async function deuxComptes(width = 390) {
  const o = await ouvrir("/prevoir", { now: "2026-11-18T09:00:00.000Z", width, vierge: true }), { page } = o;
  await page.evaluate(({ A, B }) => {
    window.A = A; window.B = B; window.ecrits = []; window.mots = [];
    window.semaineDe = (id) => ({ friday: { sport: id === A ? "running" : "yoga", minutes: id === A ? 30 : 45, note: id === A ? "NOTE PRIVÉE A" : "NOTE PRIVÉE B" } });
    window.titanCloudHistoryLoadedAt = Date.now();
    const data = window.TitanData;
    window.TitanData = { ...data, goals: async () => [], scenarioSave: (s) => { window.ecrits.push({ id: window.state.user.id, s: JSON.parse(JSON.stringify(s)) }); window.state.user.schedule = s; window.dispatchEvent(new Event("titan:history-updated")); }, decideOccurrence: (...a) => window.ecrits.push(a) };
    window.TitanUI.message = (m) => window.mots.push(m);
    window.passer = (id = B) => {
      window.titanAccountTransition = { active: true, owner: id, epoch: (window.titanAccountTransition?.epoch || 0) + 1 };
      window.dispatchEvent(new Event("titan:account-changing"));
      window.state.user.id = id; window.state.user.schedule = window.semaineDe(id); window.state.history = [];
      window.titanAccountTransition.active = false;
      window.dispatchEvent(new Event("titan:account-changed"));
    };
    window.passer(A);
  }, { A, B });
  await page.getByText("NOTE PRIVÉE A").first().waitFor();
  return o;
}
const vendredi = (page) => page.locator('[data-jour="2026-11-20"] [data-seance]');
const ouvrirVendredi = async (page) => { await vendredi(page).focus(); await page.keyboard.press("Enter"); await feuille(page).locator("form").waitFor(); };
const rienEcrit = async (page) => { assert.deepEqual(await page.evaluate(() => window.ecrits), []); assert.deepEqual(await page.evaluate(() => window.mots), []); };
const GESTES = { enregistrer: "[data-poser]", retirer: "[data-retirer]" };

test("le changement de compte efface les notes privées avant le nouvel écran, au téléphone et sur ordinateur", async () => {
  for (const width of [390, 1440]) {
    const { page, context, erreurs } = await deuxComptes(width);
    try {
      await page.evaluate(() => { window.titanAccountTransition = { active: true, epoch: window.titanAccountTransition.epoch + 1 }; window.dispatchEvent(new Event("titan:account-changing")); });
      assert.doesNotMatch(await page.locator("#prevoir").textContent(), /NOTE PRIVÉE/);
      await page.evaluate(() => { window.state.user.id = window.B; window.state.user.schedule = window.semaineDe(window.B); window.titanAccountTransition.active = false; window.dispatchEvent(new Event("titan:account-changed")); });
      await page.getByText("NOTE PRIVÉE B").first().waitFor();
      assert.doesNotMatch(await page.locator("#prevoir").textContent(), /NOTE PRIVÉE A/);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

for (const [geste, bouton] of Object.entries(GESTES)) {
  test(`un autre compte ferme la feuille, et son bouton « ${geste} » n'écrit plus rien`, async () => {
    const { page, context, erreurs } = await deuxComptes();
    try {
      await ouvrirVendredi(page);
      await page.evaluate((b) => { window.vieux = document.querySelector(`dialog ${b}`); window.passer(); }, bouton);
      assert.equal(await page.locator("dialog[open]").count(), 0);
      await page.evaluate(() => window.vieux.click());
      await images(page);
      await rienEcrit(page);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  });
  test(`un compte changé sans annonce bloque « ${geste} »`, async () => {
    const { page, context, erreurs } = await deuxComptes();
    try {
      await ouvrirVendredi(page);
      await page.evaluate((b) => { window.state.user.id = window.B; window.state.user.schedule = window.semaineDe(window.B); document.querySelector(`dialog ${b}`).click(); }, bouton);
      await images(page);
      await rienEcrit(page);
      assert.equal(await page.locator("dialog[open]").count(), 0);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  });
  test(`un client remplacé ou une session renouvelée bloque « ${geste} »`, async () => {
    for (const quoi of ["client", "epoque"]) {
      const { page, context, erreurs } = await deuxComptes();
      try {
        await ouvrirVendredi(page);
        await page.evaluate(({ b, quoi }) => { if (quoi === "client") window.titanClient = {}; else window.titanAccountTransition.epoch++; document.querySelector(`dialog ${b}`).click(); }, { b: bouton, quoi });
        await images(page);
        await rienEcrit(page);
        assert.equal(await page.locator("dialog[open]").count(), 0);
        assert.deepEqual(erreurs, []);
      } finally { await context.close(); }
    }
  });
}

test("une feuille ouverte par A n'écrit pas après A, B, puis A de nouveau ; un formulaire retiré de la page non plus", async () => {
  const { page, context, erreurs } = await deuxComptes();
  try {
    await ouvrirVendredi(page);
    await page.evaluate(() => { window.vieux = document.querySelector("dialog form"); window.passer(); window.passer(window.A); });
    await images(page);
    await page.evaluate(() => window.vieux.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    await images(page);
    await rienEcrit(page);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("« Déplacée ? » et une séance glissée n'écrivent pas dans l'autre compte", async () => {
  const { page, context, erreurs } = await deuxComptes(1440);
  try {
    await page.evaluate(() => { window.state.user.schedule = { tuesday: { sport: "running", minutes: 30, note: "NOTE PRIVÉE A" }, ...window.semaineDe(window.A) }; window.dispatchEvent(new Event("titan:history-updated")); });
    await page.locator('[data-jour="2026-11-17"] [data-manquee]').click();
    await feuille(page).locator("[data-ignorer]").waitFor();
    await page.evaluate(() => { window.vieux = document.querySelector("dialog [data-ignorer]"); window.passer(); window.vieux.click(); });
    await images(page);
    await rienEcrit(page);
    // Une séance prise à la souris par A, déposée quand B est là : rien.
    await page.evaluate(() => {
      window.passer(window.A);
      return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    await vendredi(page).waitFor();
    await page.evaluate(() => {
      const b = document.querySelector('[data-jour="2026-11-20"] [data-seance]'), dt = new DataTransfer();
      b.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: dt }));
      window.state.user.id = window.B; window.state.user.schedule = window.semaineDe(window.B);
      document.querySelector('[data-jour="2026-11-25"]').dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
    });
    await rienEcrit(page);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("le bon compte enregistre, et le clavier revient sur le jour", async () => {
  for (const width of [390, 1440]) {
    const { page, context, erreurs } = await deuxComptes(width);
    try {
      await ouvrirVendredi(page);
      if (!(await feuille(page).locator("#pv-minutes").count())) await feuille(page).getByRole("button", { name: "Autre", exact: true }).click();
      await feuille(page).locator("#pv-minutes").fill("50");
      await feuille(page).locator("#pv-note").fill("Nouvelle note");
      await feuille(page).locator("[data-poser]").click();
      await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille"));
      await page.getByText("Nouvelle note").first().waitFor();
      await images(page); await images(page);
      const ecrits = await page.evaluate(() => window.ecrits);
      assert.equal(ecrits.length, 1);
      assert.equal(ecrits[0].id, A);
      assert.equal(await focus(vendredi(page)), true);
      assert.equal(await page.evaluate(() => window.mots.length), 1);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("fermer une vieille feuille ne prend pas le clavier dans le nouveau compte", async () => {
  const { page, context, erreurs } = await deuxComptes();
  try {
    await ouvrirVendredi(page);
    await page.evaluate(() => { window.vieille = document.querySelector("dialog"); window.passer(); const b = document.createElement("button"); b.id = "ailleurs"; b.textContent = "Autre action"; document.body.append(b); b.focus(); });
    await images(page);
    await page.evaluate(() => window.vieille.dispatchEvent(new Event("close")));
    await images(page); await images(page);
    assert.equal(await page.evaluate(() => document.activeElement.id), "ailleurs");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("pendant le changement de compte, un bouton gardé n'ouvre aucune feuille", async () => {
  const { page, context, erreurs } = await deuxComptes();
  try {
    await page.evaluate(() => { window.vieux = document.querySelector('[data-jour="2026-11-20"] [data-seance]'); window.titanAccountTransition.active = true; window.dispatchEvent(new Event("titan:account-changing")); window.vieux.click(); });
    await images(page);
    assert.equal(await page.locator("dialog[open]").count(), 0);
    await rienEcrit(page);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("les objectifs de A arrivés trop tard ne se montrent pas chez B", async () => {
  const { page, context, erreurs } = await deuxComptes();
  try {
    await page.evaluate(() => {
      window.TitanData.goals = () => { const id = window.state.user.id; return new Promise((r) => (window.lectures ||= []).push(() => r([{ id: `g-${id}`, title: id === window.A ? "OBJECTIF PRIVÉ A" : "OBJECTIF PRIVÉ B", metric: "sessions", target: 5, start_date: "2026-11-01", end_date: "2026-12-31" }]))); };
      window.dispatchEvent(new Event("titan:history-updated"));
    });
    await page.waitForFunction(() => window.lectures?.length);
    await page.evaluate(() => window.passer());
    await page.evaluate(() => { for (const f of window.lectures) f(); });
    assert.match(await jusqua(page.locator("#prevoir"), /OBJECTIF PRIVÉ B/), /OBJECTIF PRIVÉ B/);
    assert.doesNotMatch(await texte(page.locator("#prevoir")), /PRIVÉE? A/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
