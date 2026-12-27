// Le relais d'une cordée (V1.8.1, « Le relais de la Sentinelle », réécrit au lot L6) : l'état partagé, ce que je peux faire, et rien d'autre
// que ce que le serveur permet (relay.can). Deux touches n'envoient qu'un appel ; une séance refusée garde l'état et dit pourquoi. Les règles
// du serveur sont prouvées par sql/tests/300_cordee_relay.sql ; le lien d'invitation, par tests/e2e/duel-links.e2e.mjs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cordeeServie, demarrer, fautes, MECHANT, nombre, paramsDe, plat } from "./_communaute.mjs";
demarrer();
const dans = (n) => new Date(Date.now() + n * 86400000).toISOString();
const CORDEE = {
  id: "k1", title: "Les crêtes de l’Aube", route: "aube", pace: "reguliere", startsAt: dans(-4), endsAt: dans(10), days: 14, status: "active", summitedAt: null, mine: true, myStatus: "joined",
  share: 10, cap: 15, target: 30, longueurs: 6, variety: 2, total: 8, percent: 26, camps: 1, families: ["technique", "endurance"], joined: 3, title_key: "cordee:aube", earned: false,
  me: { pitches: 2, counted: 2, days: 1, families: ["technique"], strand: false },
  members: [{ id: "moi", name: "Moi", status: "joined", me: true, pitches: 2, strand: false, families: ["technique"] }, { id: "u-lea", name: `Léa ${MECHANT}`, status: "joined", me: false, pitches: 4, strand: false, families: ["endurance"] }, { id: null, name: "Membre de la cordée", status: "joined", me: false }],
};
const LEA = { name: `Léa ${MECHANT}`, me: false, family: "technique" };
const avec = (relay, plus) => ({ ...CORDEE, ...plus, relay: { step: "sentinelle", active: true, can: null, opener: null, receiver: null, ...relay } });
const etape = (page) => page.locator("[data-cordee-relay-step]");
const devient = (page, statut) => page.waitForFunction((s) => document.querySelector("[data-cordee-relay-step]")?.dataset.cordeeRelayStep === s, statut);

test("j'ouvre le passage avec ma séance confirmée ; on ne m'offre jamais de recevoir mon propre relais", async () => {
  const { page, context, erreurs } = await cordeeServie({ cordees: [avec({ status: "waiting", can: "transmit", hint: "transmit" })] });
  try {
    await etape(page).waitFor();
    assert.match(plat(await etape(page).innerText()), /Le relais de la Sentinelle.*Passage fermé.*Ta séance confirmée peut ouvrir le passage/);
    await page.evaluate(() => { window.relais = () => ({ step: "sentinelle", status: "opened", active: true, can: null, hint: "own", changed: true, opener: { name: "Moi", me: true, family: "technique" }, receiver: null }); });
    await page.locator('[data-geste="cordee-relais"]').click();
    await devient(page, "opened");
    assert.deepEqual(await paramsDe(page, "titan_cordee_relay_v1"), [{ p_id: "k1", p_action: "transmit" }]);
    assert.match(plat(await etape(page).innerText()), /Tu as ouvert le passage.*À un autre membre de jouer/);
    assert.equal(await page.locator('[data-geste="cordee-relais"]').count(), 0);
    await page.locator(".messages").getByText(/Passage ouvert/).first().waitFor();
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une amie a ouvert le passage : je reçois le relais une fois, même en deux touches", async () => {
  const { page, context, erreurs } = await cordeeServie({ cordees: [avec({ status: "opened", can: "confirm", hint: "confirm", opener: LEA })] });
  try {
    await etape(page).waitFor();
    const avant = plat(await etape(page).innerText());
    assert.match(avant, /Passage ouvert par Léa <img src=x onerror="window\.pwned=1">/); assert.match(avant, /Ta séance confirmée d’un autre jour te permet de recevoir le relais/);
    assert.equal(await page.evaluate(() => window.pwned), undefined);
    await page.evaluate(() => { window.lent = 300; window.relais = () => ({ step: "sentinelle", status: "confirmed", active: true, can: null, hint: "done", changed: true, opener: { name: "Léa", me: false, family: "technique" }, receiver: { name: "Moi", me: true, family: "endurance" } }); });
    await page.locator('[data-geste="cordee-relais"]').dblclick();
    await devient(page, "confirmed");
    assert.deepEqual(await paramsDe(page, "titan_cordee_relay_v1"), [{ p_id: "k1", p_action: "confirm" }], "un seul appel pour deux touches");
    assert.match(plat(await etape(page).innerText()), /Relais passé : Léa .* toi/);
    assert.equal(await page.locator('[data-geste="cordee-relais"]').count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une séance refusée garde le passage ouvert et dit pourquoi ; déjà reçu, « Déjà fait » et rien de plus", async () => {
  const { page, context, erreurs } = await cordeeServie({ cordees: [avec({ status: "opened", can: "confirm", hint: "confirm", opener: LEA })] });
  try {
    await etape(page).waitFor();
    const dit = (motif) => page.locator(".messages").getByText(motif).first().waitFor();
    await page.evaluate(() => { window.relais = () => window.refus("RELAY_NO_SESSION"); });
    await page.locator('[data-geste="cordee-relais"]').click();
    await dit(/séance confirmée par TITAN dans la cordée/);
    assert.equal(await etape(page).getAttribute("data-cordee-relay-step"), "opened", "rien ne s'est ouvert");
    await page.evaluate(() => { window.relais = () => window.refus("RELAY_OTHER_DAY"); });
    await page.locator('[data-geste="cordee-relais"]').click();
    await dit(/un autre jour que celui de la séance/);
    await page.evaluate(() => { window.relais = () => ({ step: "sentinelle", status: "confirmed", active: true, can: null, hint: "done", changed: false, opener: { name: "Léa", me: false, family: "technique" }, receiver: { name: "Moi", me: true, family: "endurance" } }); });
    await page.locator('[data-geste="cordee-relais"]').click();
    await dit(/Déjà fait/);
    assert.match(plat(await etape(page).innerText()), /Relais passé/);
    assert.equal(await page.evaluate(() => window.cordees[0].total), 8, "le relais n'ajoute aucune longueur");
    assert.match(plat(await page.locator('[data-cordee="k1"]').innerText()), /8 longueurs sur 30/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un troisième membre lit ce qui est ouvert et comment aider, sans aucun détail de séance", async () => {
  const { page, context, erreurs } = await cordeeServie({ cordees: [avec({ status: "confirmed", hint: "done", opener: LEA, receiver: { name: "Membre de la cordée", me: false, family: null } }, { mine: false })] });
  try {
    await etape(page).waitFor();
    const texte = plat(await etape(page).innerText());
    assert.match(texte, /Relais passé : Léa <img src=x onerror="window\.pwned=1">.*Membre de la cordée/);
    assert.match(texte, /12 minutes d’effort confirmé apporte une longueur/);
    assert.doesNotMatch(texte, /km|\d{1,2}:\d{2}|janvier|novembre|décembre/, "aucun détail de séance");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(await fautes(page), []); assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("invité, on rejoint d'abord ; une autre route n'a pas de relais", async () => {
  const invite = avec({ status: "opened", hint: "join", opener: LEA }, { myStatus: "invited", mine: false, me: null });
  for (const [cordee, attendu] of [[invite, 1], [{ ...CORDEE, id: "k5", route: "forge", title: "Les cols d’Obsidienne", relay: null }, 0]]) {
    const { page, context, erreurs } = await cordeeServie({ cordees: [cordee] });
    try {
      await page.locator(`[data-cordee="${cordee.id}"]`).waitFor();
      assert.equal(await etape(page).count(), attendu);
      assert.equal(await page.locator('[data-geste="cordee-relais"], [data-geste="cordee-tour"]').count(), 0);
      if (attendu) assert.match(plat(await etape(page).innerText()), /pour prendre part au relais/);
      assert.equal(await nombre(page, "titan_cordee_relay"), 0);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("sans réseau, la séance arrive après la fin de la route : le serveur l'accepte à son heure, et l'écran offre encore le geste", async () => {
  const finie = { status: "ended", endsAt: dans(-1) };
  const { page, context, erreurs } = await cordeeServie({ cordees: [avec({ status: "opened", active: false, can: "confirm", hint: "confirm", opener: LEA }, finie)] });
  try {
    await etape(page).waitFor();
    assert.match(plat(await etape(page).innerText()), /Ta séance confirmée d’un autre jour te permet de recevoir le relais/);
    await page.evaluate(() => { window.relais = () => ({ step: "sentinelle", status: "confirmed", active: false, can: null, hint: "done", changed: true, opener: { name: "Léa", me: false, family: "technique" }, receiver: { name: "Moi", me: true, family: "endurance" } }); });
    await page.locator('[data-geste="cordee-relais"]').click();
    await devient(page, "confirmed");
    assert.deepEqual(await paramsDe(page, "titan_cordee_relay_v1"), [{ p_id: "k1", p_action: "confirm" }]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
