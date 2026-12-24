// Les lieux que les pas font apparaître, sur la vraie page Aventure, avec un serveur simulé. Lire ne donne rien ; un lieu atteint se note
// une seule fois ; rien d'un compte ne passe au suivant.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { test } from "node:test";
import { changerDeCompte, demarrer, feuille, ouvrir, plat, posee, visiteur } from "./_aventure.mjs";
demarrer();
const appels = (page) => page.evaluate(() => window.srv.appels.filter(a => a.startsWith("lieux")));
/** Un lieu et un jalon atteints, pas encore notés. */
const atteints = (d) => { const j = d.rpc.titan_journey_snapshot_v1; j.discoveries.find(x => x.id === "d3").earnedAt = null; for (const x of j.discoveries) if (x.steps > j.totalSteps) x.earnedAt = null; };

test("campaign receipts light the correct world and clear on account change", async () => {
  const { page, context, erreurs } = await visiteur({ chapter: 2, target: 2, evidence: { days: 0 } }, { width: 320 });
  try {
    assert.equal(await page.locator('[data-etat="allumee"]').count(), 1);
    assert.match(plat(await page.locator("[data-compte]").innerText()), /^1 balise sur 9$/);
    await page.locator('[data-ouvrir="mondes"]').click();
    assert.deepEqual(await feuille(page).locator("[data-etat]").evaluateAll(l => l.map(x => x.dataset.etat)), ["encours", "avenir", "avenir", "avenir"], "no other world gets the beacon");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await changerDeCompte(page, "00000000-0000-4000-8000-000000000456");
    assert.equal(await page.locator('[data-etat="allumee"], dialog[open]').count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
test("the direct Sentiers link opens the places once the adventure has loaded, for an account and for a guest", async () => {
  for (const [nom, attendu] of [["regulier", /Prochain lieu/], [null, /Avec un compte, tes pas font apparaître des lieux/]]) {
    const { page, context, erreurs } = await ouvrir(nom, "/adventure#sentiers");
    try {
      await feuille(page).getByRole("heading", { name: "Lieux découverts" }).waitFor();
      await page.waitForFunction(motif => new RegExp(motif).test(document.querySelector("dialog[open]").innerText.replace(/\s+/g, " ")), attendu.source);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});
test("320 px: a reached place is written down once, by itself, then told; the far total is never announced", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/adventure", { width: 320, changer: atteints });
  try {
    await posee(page);
    await page.getByText(/Nouveau lieu\s: La source/).first().waitFor();
    assert.deepEqual(await appels(page), ["lieux", "lieux notes"], "one read, one write");
    await page.locator("button.cr-lieu").click();
    const d = feuille(page);
    const lu = plat(await d.innerText());
    assert.match(lu, /La source.*Le chemin rejoint la source/, "the album keeps the story");
    assert.match(lu, /Prochain lieu.*Encore [\d ]+ pas/);
    assert.doesNotMatch(lu, /30 000 000/, "AVE-09: no total nobody can reach in a month");
    assert.doesNotMatch(lu, /La passerelle de cuivre|Le col des cinq millions/, "only the next place is announced");
    assert.doesNotMatch(lu, /Niveau \d/, "career stays apart, in the Carnet");
    await page.evaluate(() => window.dispatchEvent(new Event("titan:history-updated")));
    await page.waitForTimeout(150);
    assert.deepEqual(await appels(page), ["lieux", "lieux notes"], "never asked again for the same reading");
    const entetes = await page.evaluate(() => window.srv.entetes.filter(([n]) => n.startsWith("titan_journey")));
    assert.equal(entetes.length, 2);
    assert.ok(entetes.every(([, h, v]) => h === "Authorization" && /^Bearer .+/.test(v)));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(erreurs, []);
    if (process.env.TITAN_EVIDENCE) { mkdirSync(process.env.TITAN_EVIDENCE, { recursive: true }); await page.screenshot({ path: `${process.env.TITAN_EVIDENCE}/sentiers-web-320.png` }); }
  } finally { await context.close(); }
});
test("missing RPC retries only on action and never writes", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/adventure#sentiers", { modes: { lieux: "absente" } });
  try {
    const d = feuille(page), alerte = d.locator('[data-lieux-etat="erreur"]');
    await alerte.waitFor();
    assert.deepEqual(await appels(page), ["lieux"]);
    await d.getByRole("button", { name: "Réessayer" }).click();
    await page.waitForFunction(() => window.srv.appels.filter(a => a.startsWith("lieux")).length === 2);
    await alerte.waitFor();
    assert.deepEqual(await appels(page), ["lieux", "lieux"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
test("old-owner in-flight response cannot repaint after account transition", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/adventure#sentiers", { modes: { lieux: 700 } });
  try {
    await feuille(page).waitFor();
    await page.waitForFunction(() => window.srv.appels.includes("lieux"));
    await changerDeCompte(page, "00000000-0000-4000-8000-000000000456");
    await page.waitForTimeout(900);
    assert.equal(await page.evaluate(() => window.TitanJourneyPanel.lire()), null);
    assert.equal(await page.locator(".cr-lieu, [data-lieu], dialog[open]").count(), 0);
    assert.doesNotMatch(await page.locator("main").innerText(), /première trace|refuge des cèdres/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
