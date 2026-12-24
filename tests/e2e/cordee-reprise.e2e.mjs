// Passer la main du relais (V1.8.2, réécrit au lot L6) : qui tient le relais peut faire une pause sans dire pourquoi, un autre reprend, et une
// passation perdue se lit simplement. Personne ne lit une raison ni un nom que le serveur n'envoie pas. Règles : sql/tests/310_*.sql.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cordeeServie, demarrer, fautes, fermee, feuille, MECHANT, paramsDe, plat } from "./_communaute.mjs";
demarrer();
const dans = (n) => new Date(Date.now() + n * 86400000).toISOString();
const CORDEE = {
  id: "k1", title: "Les crêtes de l’Aube", route: "aube", pace: "reguliere", startsAt: dans(-4), endsAt: dans(10), days: 14, status: "active", summitedAt: null, mine: true, myStatus: "joined",
  share: 10, cap: 15, target: 30, longueurs: 6, variety: 2, total: 8, percent: 26, camps: 1, families: ["technique", "endurance"], joined: 3, title_key: "cordee:aube", earned: false,
  me: { pitches: 2, counted: 2, days: 1, families: ["technique"], strand: false },
  members: [{ id: "moi", name: "Moi", status: "joined", me: true, pitches: 2, strand: false, families: ["technique"] }, { id: "u-lea", name: `Léa ${MECHANT}`, status: "joined", me: false, pitches: 4, strand: false, families: ["endurance"] }, { id: null, name: "Membre de la cordée", status: "joined", me: false }],
};
const LEA = { name: `Léa ${MECHANT}`, me: false, family: "technique" };
const R = (relay) => ({ step: "sentinelle", status: "opened", active: true, can: null, opener: LEA, receiver: null, holder: null, holdUntil: null, handover: null, turn: [], choices: null, ...relay });
const servie = (relay, plus) => cordeeServie({ cordees: [{ ...CORDEE, ...plus, relay: R(relay) }] });
const etape = (page) => page.locator("[data-cordee-relay-step]");
const texte = async (page) => plat(await etape(page).innerText());
const tour = (page, action) => page.locator(`[data-geste="cordee-tour"][data-action="${action}"]`);

test("je tiens le relais et je dois faire une pause : je passe la main à Sam sans donner de raison, et je peux la reprendre", async () => {
  const { page, context, erreurs } = await servie({ hint: "holder_session", holder: { name: "Moi", me: true, family: null }, turn: ["handover"], choices: [{ id: "u-sam", name: "Sam" }] });
  try {
    await etape(page).waitFor();
    assert.match(await texte(page), /Tu as pris le relais \(72 h au plus\).*Si tu dois faire une pause, passe la main/);
    await tour(page, "handover").click();
    const d = feuille(page);
    await d.waitFor();
    assert.match(plat(await d.innerText()), /Toute la cordée.*Sam/);
    assert.equal(await d.locator("textarea, input").count(), 0, "aucune raison n'est demandée");
    await page.evaluate(() => { window.tour = (a) => ({ step: "sentinelle", status: "opened", active: true, can: null, hint: "paused", changed: true, opener: { name: "Léa", me: false, family: "technique" }, receiver: null, holder: { name: "Moi", me: true, family: null }, handover: { pending: true, mine: true, forMe: false, open: a.p_to === null, to: a.p_to ? { name: "Sam", me: false } : null }, turn: ["withdraw"], choices: null }); });
    await d.getByRole("button", { name: /^Sam/ }).or(d.getByRole("radio", { name: /^Sam/ })).click();
    await page.locator("[data-cordee-relay-handover]").waitFor();
    assert.deepEqual(await paramsDe(page, "titan_cordee_relay_turn_v1"), [{ p_id: "k1", p_action: "handover", p_to: "u-sam" }]);
    assert.match(await texte(page), /Tu as passé la main à Sam : en attente de sa réponse.*Sans réponse, il redevient libre pour toute la cordée/);
    await fermee(page);
    await page.evaluate(() => { window.tour = () => ({ step: "sentinelle", status: "opened", active: true, can: null, hint: "holder_session", changed: true, opener: { name: "Léa", me: false, family: "technique" }, receiver: null, holder: { name: "Moi", me: true, family: null }, handover: null, turn: ["handover"], choices: [{ id: "u-sam", name: "Sam" }] }); });
    await tour(page, "withdraw").click();
    await page.locator(".messages").getByText(/Passation retirée/).first().waitFor();
    await page.locator("[data-cordee-relay-handover]").waitFor({ state: "detached" });
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("passer la main à toute la cordée n'envoie aucun nom", async () => {
  const { page, context } = await servie({ hint: "holder_session", holder: { name: "Moi", me: true, family: null }, turn: ["handover"], choices: [{ id: "u-sam", name: "Sam" }] });
  try {
    await etape(page).waitFor();
    await page.evaluate(() => { window.tour = () => ({ step: "sentinelle", status: "opened", active: true, can: null, hint: "paused", changed: true, opener: null, receiver: null, holder: { name: "Moi", me: true, family: null }, handover: { pending: true, mine: true, forMe: false, open: true, to: null }, turn: ["withdraw"], choices: null }); });
    await tour(page, "handover").click();
    await feuille(page).getByText("Toute la cordée", { exact: true }).click();
    await tour(page, "withdraw").waitFor();
    assert.deepEqual(await paramsDe(page, "titan_cordee_relay_turn_v1"), [{ p_id: "k1", p_action: "handover", p_to: null }]);
  } finally { await context.close(); }
});

test("le relais m'est proposé : je le reprends une fois, même en deux touches, puis je le reçois avec ma propre séance", async () => {
  const { page, context, erreurs } = await servie({ hint: "offered", holder: { name: "Léa", me: false, family: null }, handover: { pending: true, mine: false, forMe: true, open: false, to: null }, turn: ["accept"] });
  try {
    await etape(page).waitFor();
    assert.match(await texte(page), /Le relais t’est proposé : tu peux le reprendre.*rien n’est validé d’avance/);
    assert.equal(await page.locator('[data-geste="cordee-relais"]').count(), 0, "reprendre n'est pas recevoir");
    await page.evaluate(() => { window.lent = 300; window.tour = () => ({ step: "sentinelle", status: "opened", active: true, can: "confirm", hint: "holder", changed: true, opener: { name: "Léa", me: false, family: "technique" }, receiver: null, holder: { name: "Moi", me: true, family: null }, handover: null, turn: ["handover"], choices: [] }); });
    await tour(page, "accept").dblclick();
    await page.locator('[data-geste="cordee-relais"][data-action="confirm"]').waitFor();
    assert.deepEqual(await paramsDe(page, "titan_cordee_relay_turn_v1"), [{ p_id: "k1", p_action: "accept" }], "un seul appel pour deux touches");
    assert.match(await texte(page), /Tu tiens le relais : ta séance confirmée d’un autre jour te permet de le recevoir/);
    assert.equal(await page.evaluate(() => window.cordees[0].total), 8, "reprendre n'ajoute aucune longueur");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("deux membres acceptent en même temps : celui qui arrive après le lit simplement et voit qui tient le relais", async () => {
  const { page, context, erreurs } = await servie({ hint: "offered", holder: { name: "Léa", me: false, family: null }, handover: { pending: true, mine: false, forMe: true, open: true, to: null }, turn: ["accept"] });
  try {
    await etape(page).waitFor();
    assert.match(await texte(page), /Le relais est proposé à toute la cordée : tu peux le reprendre/);
    await page.evaluate(() => { window.tour = () => { window.cordees = window.cordees.map((c) => ({ ...c, relay: { ...c.relay, hint: "held", holder: { name: "Sam", me: false, family: null }, handover: null, turn: [] } })); window.refus("RELAY_HANDOVER_TAKEN"); }; });
    await tour(page, "accept").click();
    await page.locator(".messages").getByText(/Un autre membre vient de reprendre le relais/).first().waitFor();
    await tour(page, "accept").waitFor({ state: "detached" });
    assert.match(await texte(page), /Relais pris en charge par Sam/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un troisième membre lit seulement qu'une passation est en cours : ni destinataire, ni raison, ni bouton", async () => {
  const { page, context, erreurs } = await servie({ hint: "held", holder: { name: "Membre de la cordée", me: false, family: null }, handover: { pending: true, mine: false, forMe: false, open: null, to: null } }, { mine: false });
  try {
    await etape(page).waitFor();
    const lu = await texte(page);
    assert.match(lu, /Relais pris en charge par Membre de la cordée.*Passation en cours/);
    assert.doesNotMatch(lu, /pause|raison|motif|Sam|malad|bless/i);
    assert.equal(await etape(page).locator("button").count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un relais libre se prend si l'on veut ; seul dans la cordée, la règle collective se lit ; quitter garde les longueurs", async () => {
  const { page, context, erreurs } = await servie({ hint: "confirm", can: "confirm", turn: ["take"] });
  try {
    await etape(page).waitFor();
    assert.match(await texte(page), /Le prendre le réserve 72 heures. C’est facultatif/);
    assert.equal(await page.locator('[data-geste="cordee-relais"]').count(), 1); assert.equal(await tour(page, "take").count(), 1);
    await page.locator('[data-geste="cordee-quitter"]').click();
    const d = feuille(page);
    assert.match(plat(await d.innerText()), /Les longueurs que tu as déjà apportées restent acquises.*Personne ne voit pourquoi tu pars/);
    assert.doesNotMatch(await d.innerText(), /ne compteront plus/);
    await d.getByRole("button", { name: "Annuler", exact: true }).click();
    assert.equal((await paramsDe(page, "titan_challenge_respond")).length, 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(await fautes(page), []); assert.equal(await page.evaluate(() => window.pwned), undefined); assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  const seul = await servie({ hint: "alone", opener: { name: "Moi", me: true, family: "technique" } }, { joined: 1, needs: 2, kept: 2, contributors: 2, target: 12, total: 6, percent: 50, camps: 2, members: [CORDEE.members[0]] });
  try {
    const c = seul.page.locator('[data-cordee="k1"]');
    await c.waitFor();
    assert.match(plat(await c.locator("[data-cordee-kept]").innerText()), /2 longueurs restent acquises/);
    assert.match(plat(await c.locator("[data-cordee-alone]").innerText()), /au moins deux membres/);
    assert.match(await texte(seul.page), /Il faut un autre membre/);
    assert.equal(await etape(seul.page).locator("button").count(), 0);
  } finally { await seul.context.close(); }
});
