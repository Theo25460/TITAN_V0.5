// Le duo (COM-C2) : quatorze jours à deux, dans les défis de la Communauté. Volontaire, on ne voit de l'autre qu'un nombre de jours actifs,
// chacun peut arrêter. Derrière le drapeau screens.buddy. Réseau coupé, serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, envoye, fautes, fermee, feuille, nombre, ouvrir, plat, servi } from "./_communaute.mjs";
demarrer();
const AMIS = [{ id: "f1", name: "Alex Martin" }, { id: "f2", name: "Sam <b>" }];
const serveur = ({ duo }) => {
  window.duo = duo;
  window.reponses = {
    titan_buddy_v1: () => window.duo,
    titan_buddy_invite_v1: ({ p_friend }) => { window.duo = { status: "pending", id: "b1", role: "inviter", partner: { id: p_friend, name: "Alex Martin" } }; return {}; },
    titan_buddy_respond_v1: ({ p_accept }) => { window.duo = p_accept ? { status: "active", id: "b1", role: "invitee", partner: { id: "f1", name: "Alex Martin" }, daysLeft: 14, target: 12, myDays: 0, partnerDays: 1, together: 1, nudgedToday: false, nudgesReceived: 0 } : { status: "none", friends: [] }; return {}; },
    titan_buddy_nudge_v1: () => { window.duo = { ...window.duo, nudgedToday: true }; return {}; },
    titan_buddy_end_v1: () => { window.duo = { status: "none", friends: [] }; return true; },
  };
};
const defis = (duo, plus = {}) => servi("/social?vue=defis", { serveur, donnees: { duo }, ...plus });
const zone = (page) => page.locator("#communaute");

test("duo : choisir un ami depuis « Ensemble », l'invitation attend sa réponse et s'annule ; un nom reste du texte", async () => {
  const { page, context, erreurs } = await defis({ status: "none", friends: AMIS });
  try {
    await page.locator('[data-geste="nouveau"][data-sorte="ensemble"]').click();
    await feuille(page).locator('[data-geste="duo-choisir"]').click();
    const d = page.getByRole("dialog", { name: "Un duo avec qui ?" });
    await d.waitFor();
    assert.match(await d.innerText(), /Sam <b>/, "un nom est du texte, pas du code");
    await d.getByRole("button", { name: "Proposer le duo", exact: true }).click();
    assert.deepEqual(await envoye(page, "titan_buddy_invite_v1"), { p_friend: "f1" });
    await fermee(page);
    await zone(page).getByText("Duo proposé à Alex", { exact: true }).click();
    await feuille(page).getByRole("button", { name: "Annuler l’invitation", exact: true }).click();
    await fermee(page);
    assert.equal(await zone(page).getByText("Duo proposé à Alex", { exact: true }).count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("duo : une invitation s'accepte ou se refuse ; ensuite seuls les jours actifs se voient, un bravo par jour, et on peut arrêter", async () => {
  const { page, context, erreurs } = await defis({ status: "pending", id: "b1", role: "invitee", partner: { id: "f1", name: "Alex Martin" } });
  try {
    await zone(page).getByText("Alex te propose un duo", { exact: true }).waitFor();
    assert.equal(await zone(page).getByRole("button", { name: "Refuser", exact: true }).first().isVisible(), true);
    await zone(page).getByRole("button", { name: "Accepter", exact: true }).click();
    assert.deepEqual(await envoye(page, "titan_buddy_respond_v1"), { p_id: "b1", p_accept: true });
    const bloc = page.locator('[data-geste="duo-ouvrir"]');
    await bloc.waitFor();
    assert.match(plat(await bloc.innerText()), /12 jours à deux 14 jours Il manque 11 jours, à toi ou à Alex\./);
    // F5 : l'autre personne a sa montagne, tirée de son identifiant, à la place de son initiale.
    assert.equal(await bloc.locator("img.av").evaluateAll((l) => l.length === 2 && l[1].src === window.TitanCime.image("f1") && l[0].src !== l[1].src), true);
    assert.equal(await bloc.locator(".cm-pas i.on").count(), 1);
    await bloc.click();
    const d = feuille(page);
    assert.equal(plat(await d.locator("[data-duo-jours]").innerText()), "Toi 0 jour, Alex 1 jour");
    assert.doesNotMatch(await d.innerText(), /minutes|km|séance|running|natation/i, "rien du sport de l'autre");
    assert.match(await d.innerText(), /Alex ne voit que ton nombre de jours actifs\./);
    await d.getByRole("button", { name: "Dire bravo", exact: true }).click();
    await d.getByRole("button", { name: "Bravo envoyé", exact: true }).waitFor();
    assert.equal(await d.getByRole("button", { name: "Bravo envoyé", exact: true }).isDisabled(), true);
    assert.deepEqual(await fautes(page), []);
    await d.getByRole("button", { name: "Arrêter le duo", exact: true }).click();
    await page.getByRole("button", { name: "Arrêter", exact: true }).click();
    assert.deepEqual(await envoye(page, "titan_buddy_end_v1"), { p_id: "b1" });
    await fermee(page);
    assert.equal(await bloc.count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  const refus = await defis({ status: "pending", id: "b1", role: "invitee", partner: { id: "f1", name: "Alex Martin" } });
  try {
    const ligne = zone(refus.page).locator(".cm-demande").filter({ hasText: "Alex te propose un duo" });
    await ligne.getByRole("button", { name: "Refuser", exact: true }).click();
    assert.deepEqual(await envoye(refus.page, "titan_buddy_respond_v1"), { p_id: "b1", p_accept: false });
    await ligne.waitFor({ state: "detached" });
  } finally { await refus.context.close(); }
});

test("duo : rien quand le drapeau est fermé, sans compte ou sans la fonction du serveur ; sans ami libre, aucune fausse promesse", async () => {
  const ferme = await defis({ status: "none", friends: AMIS }, { drapeaux: { "screens.buddy": false } });
  try {
    await ferme.page.locator('[data-geste="nouveau"][data-sorte="ensemble"]').click();
    assert.equal(await ferme.page.locator('[data-geste="duo-choisir"]').count(), 0);
    assert.equal(await nombre(ferme.page, "titan_buddy"), 0);
  } finally { await ferme.context.close(); }
  const visiteur = await ouvrir(null, "/social?vue=defis");
  try { assert.equal(await visiteur.page.locator('[data-geste^="duo"]').count(), 0); } finally { await visiteur.context.close(); }
  const absent = await servi("/social?vue=defis", { serveur: () => { window.reponses = { titan_buddy_v1: () => { throw Object.assign(new Error("Could not find the function"), { code: "PGRST202" }); } }; } });
  try {
    await absent.page.waitForTimeout(300);
    assert.equal(await absent.page.locator('#communaute [data-geste^="duo"]').count(), 0);
    assert.doesNotMatch(await zone(absent.page).innerText(), /Impossible de charger/, "une fonction absente ne montre rien");
  } finally { await absent.context.close(); }
  const seul = await defis({ status: "none", friends: [] });
  try {
    await seul.page.locator('[data-geste="nouveau"][data-sorte="ensemble"]').click();
    const b = feuille(seul.page).locator('[data-geste="duo-choisir"]');
    if (await b.count()) { await b.click(); await seul.page.getByText("Aucun ami n’est libre pour un duo.", { exact: true }).waitFor(); }
    assert.equal(await nombre(seul.page, "titan_buddy_invite_v1"), 0);
  } finally { await seul.context.close(); }
});

test("duo : le total confirmé s'affiche, sous le jeton du compte ; sans réseau il reste lisible, et le retour du réseau relit", async () => {
  const { page, context } = await defis({ status: "active", id: "b1", role: "inviter", partner: { id: "f1", name: "Alex Martin" }, daysLeft: 4, target: 12, myDays: 7, partnerDays: 5, together: 12, nudgedToday: false, nudgesReceived: 0 });
  try {
    const bloc = page.locator('[data-geste="duo-ouvrir"]');
    assert.match(plat(await bloc.innerText()), /Objectif atteint à deux\./);
    assert.match(await page.evaluate(() => window.entetes.find(([n]) => n === "titan_buddy_v1").slice(1).join(" ")), /^Authorization Bearer .+/);
    await bloc.click();
    assert.match(await feuille(page).innerText(), /Un jour actif compte une fois, tous sports confondus\./);
    await page.keyboard.press("Escape"); await fermee(page);
    await context.setOffline(true); await page.waitForFunction(() => !navigator.onLine);
    assert.equal(await bloc.isVisible(), true);
    await page.evaluate(() => { window.duo = { status: "none", friends: [] }; });
    await context.setOffline(false);
    await page.evaluate(() => window.TitanBuddy.demander(true));
    await bloc.waitFor({ state: "detached" });
    assert.doesNotMatch(await zone(page).innerText(), /Alex/);
  } finally { await context.close(); }
});

test("duo : le compte connecté est vérifié avant toute lecture privée", async () => {
  const { page, context } = await defis({ status: "none", friends: AMIS });
  try {
    await page.evaluate(() => { window.titanClient.auth.getSession = async () => ({ data: { session: { user: { id: "00000000-0000-4000-8000-000000000632" }, access_token: "autre" } } }); });
    const avant = await nombre(page, "titan_buddy_v1");
    await page.evaluate(() => window.TitanBuddy.demander(true));
    assert.equal(await nombre(page, "titan_buddy_v1"), avant);
  } finally { await context.close(); }
});

test("duo fini : le résultat se lit dans « Terminés », on repart avec lui ; un ancien ami n'est plus nommé", async () => {
  const last = { id: "b0", endsOn: "2026-12-20", target: 12, reached: true, myDays: 7, together: 13, partner: { id: "f1", name: "Alex Martin" } };
  const { page, context, erreurs } = await defis({ status: "none", friends: AMIS, last });
  try {
    await page.locator('[data-geste="termines"]').click();
    const d = feuille(page);
    assert.match(plat(await d.innerText()), /Duo avec Alex, réussi 13 jours sur 12/);
    await d.getByRole("button", { name: "Repartir avec Alex", exact: true }).click();
    assert.deepEqual(await envoye(page, "titan_buddy_invite_v1"), { p_friend: "f1" });
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  const parti = await defis({ status: "none", friends: [], last: { ...last, reached: false, together: 8, partner: null } });
  try {
    await parti.page.locator('[data-geste="termines"]').click();
    assert.match(plat(await feuille(parti.page).innerText()), /Duo terminé 8 jours sur 12/);
    assert.equal(await feuille(parti.page).locator('[data-geste="duo-repartir"]').count(), 0, "personne à réinviter");
  } finally { await parti.context.close(); }
});
