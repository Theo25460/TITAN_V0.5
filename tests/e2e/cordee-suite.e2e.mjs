// Repartir ensemble (V1.8.3, réécrit au lot L6) : l'histoire d'une cordée finie reste lisible ; on propose une route sans rien écrire ; chacun
// accepte ou refuse, et un refus est un nombre, jamais un nom. Drapeau screens.cordee_suite, ouvert puis fermé. Règles : sql/tests/320_*.sql.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cordeeServie, demarrer, envoye, fautes, fermee, feuille, MECHANT, paramsDe, plat } from "./_communaute.mjs";
demarrer();
const jour = (n) => new Date(Date.now() + n * 86400000).toISOString();
const MOI = { name: "Moi", me: true }, LEA = { name: `Léa ${MECHANT}`, me: false };
const FINIE = {
  id: "k1", title: "Les crêtes de l’Aube", route: "aube", pace: "soutenue", startsAt: jour(-16), endsAt: jour(-2), days: 14, status: "summited", summitedAt: jour(-2), mine: true, myStatus: "joined",
  share: 10, cap: 15, target: 40, longueurs: 34, variety: 6, total: 40, percent: 100, camps: 4, families: ["technique", "endurance"], joined: 4, title_key: "cordee:aube", earned: true, kept: 0, needs: 2, contributors: 4,
  me: { pitches: 12, counted: 12, days: 8, families: ["endurance"], strand: true },
  members: [{ id: "moi", name: "Moi", status: "joined", me: true, pitches: 12, strand: true, families: ["endurance"] }, { id: "u-lea", name: `Léa ${MECHANT}`, status: "joined", me: false, pitches: 10, strand: true, families: ["technique"] }, { id: null, name: "Membre de la cordée", status: "joined", me: false }, { id: null, name: "Membre de la cordée", status: "joined", me: false }],
  relay: null, follows: null, story: [{ kind: "formed", at: jour(-16), members: 4 }, { kind: "relay_opened", at: jour(-10), who: { name: `Léa ${MECHANT}`, me: false, family: "technique" } }, { kind: "relay_confirmed", at: jour(-8), who: { name: "Moi", me: true, family: "endurance" } }, { kind: "camps", camps: 4, total: 40, target: 40 }, { kind: "summit", at: jour(-2), total: 40 }],
};
const suiteDe = (suite) => ({ ...FINIE, suite: { closesAt: jour(12), can: [], group: 4, waiting: 0, choice: false, previous: { route: "aube", pace: "soutenue", days: 14, summited: true }, proposals: [], hint: "propose", ...suite } });
const P = (p) => ({ id: "p1", route: "marees", pace: "douce", days: 14, status: "open", by: LEA, mine: false, myAnswer: null, yes: 1, no: 0, eligible: 4, waiting: 3, accepted: [LEA], others: 0, expiresAt: jour(3), createdAt: jour(-1), startedId: null, startedAt: null, myStatus: null, joined: null, turn: ["accept", "decline"], ...p });
const agir = (page, suite, action) => page.locator(`[data-suite="${suite}"] [data-geste="cordee-suite"][data-action="${action}"]`);

test("la cordée est finie : son histoire se relit, je propose une route à l'allure conseillée, sans rien écrire", async () => {
  const { page, context, erreurs } = await cordeeServie({ cordees: [suiteDe({ can: ["propose"], hint: "propose" })] });
  try {
    await page.locator('[data-geste="cordee-histoire"]').click();
    const histoire = plat(await page.locator("dialog[open][data-cordee-story]").innerText());
    assert.match(histoire, /La cordée se forme à 4 sur « Les crêtes de l’Aube ».*ouvre le passage de la Sentinelle.*Tu reçois le relais.*4 camps atteints.*Sommet atteint : La crête de l’Aube, 40 longueurs ensemble/);
    assert.doesNotMatch(histoire, /min|km|séance|course|escalade/i, "des étapes qui se partagent, jamais une séance");
    await page.keyboard.press("Escape"); await fermee(page);
    assert.match(plat(await page.locator("[data-cordee-suite]").innerText()), /seuls ceux qui acceptent repartent, avec des compteurs à zéro/);
    await page.locator('[data-geste="cordee-proposer"]').click();
    const d = page.locator("dialog[open][data-cordee-proposer]");
    assert.equal(await d.locator("textarea, input[type=text]").count(), 0, "aucun texte n'est demandé");
    assert.equal(await d.locator('[data-cordee-choix="route"] [data-choix]').count(), 4); assert.equal(await d.locator('[data-cordee-choix="pace"] [data-choix]').count(), 3);
    assert.equal(await d.locator('[data-choix="soutenue"]').getAttribute("aria-checked"), "true", "après un sommet, la même allure est proposée");
    assert.match(plat(await d.locator('[data-choix="soutenue"]').innerText()), /Soutenue.*conseillée/);
    assert.match(plat(await d.locator("[data-derniere]").innerText()), /La dernière fois : Les crêtes de l’Aube, allure soutenue/);
    assert.deepEqual(await fautes(page), []);
    await page.evaluate(() => { window.suite = (a) => ({ proposal: "p9", status: "open", started: null, canonical: false, changed: true, cordees: window.cordees.map((c) => ({ ...c, suite: { ...c.suite, can: [], hint: "mine", proposals: [{ id: "p9", route: a.p_route, pace: a.p_pace, days: a.p_days, status: "open", by: { name: "Moi", me: true }, mine: true, myAnswer: "yes", yes: 1, no: 0, eligible: 4, waiting: 3, accepted: [{ name: "Moi", me: true }], others: 0, expiresAt: new Date(Date.now() + 3 * 86400000).toISOString(), turn: ["withdraw"] }] } })) }); });
    for (const c of ["marees", "douce", "21"]) await d.locator(`[data-choix="${c}"]`).click();
    await d.locator('[data-geste="cordee-envoyer-suite"]').click();
    assert.deepEqual(await envoye(page, "titan_cordee_suite_v1"), { p_from: "k1", p_action: "propose", p_suite: null, p_route: "marees", p_pace: "douce", p_days: 21 });
    await page.locator(".messages").getByText(/Itinéraire proposé/).first().waitFor();
    const mienne = page.locator('[data-suite="p9"]');
    assert.match(plat(await mienne.innerText()), /La passe des Marées.*Ta proposition.*1 sur 4 a accepté.*3 n’ont pas encore répondu.*Tu as accepté en proposant/);
    assert.equal(await agir(page, "p9", "withdraw").count(), 1);
    assert.equal(await page.evaluate(() => window.pwned), undefined); assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une proposition m'attend : j'accepte une fois, le groupe repart à zéro ; un refus est un nombre, jamais un nom", async () => {
  const { page, context, erreurs } = await cordeeServie({ cordees: [suiteDe({ hint: "answer", waiting: 1, proposals: [P({ yes: 1, no: 1, waiting: 2 })] })] });
  try {
    const item = page.locator('[data-suite="p1"]');
    await item.waitFor();
    assert.match(plat(await item.innerText()), /Proposée par Léa.*1 sur 4 a accepté.*1 a décliné.*2 n’ont pas encore répondu.*A accepté : Léa/);
    assert.match(plat(await page.locator("[data-cordee-suite-hint]").innerText()), /rien ne part sans deux acceptations/);
    await page.evaluate(() => { window.lent = 300; window.suite = () => { const c = window.cordees[0], p = c.suite.proposals[0]; return { proposal: "p1", status: "started", started: "n1", canonical: false, changed: true, cordees: [
      { ...c, suite: { ...c.suite, hint: "in", waiting: 0, proposals: [{ ...p, status: "started", myAnswer: "yes", myStatus: "joined", yes: 2, joined: 2, accepted: [{ name: "Léa", me: false }, { name: "Moi", me: true }], turn: [] }] } },
      { ...c, id: "n1", route: "marees", title: "La passe des Marées", pace: "douce", status: "active", summitedAt: null, startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + 14 * 86400000).toISOString(), earned: false, share: 5, cap: 8, target: 10, longueurs: 0, variety: 0, total: 0, percent: 0, camps: 0, joined: 2, families: [], suite: null, story: null, me: { pitches: 0, counted: 0, days: 0, families: [], strand: false },
        members: [{ id: "u-lea", name: "Léa", status: "joined", me: false, pitches: 0, strand: false, families: [] }, { id: "o", name: "Moi", status: "joined", me: true, pitches: 0, strand: false, families: [] }, { id: null, name: "Membre de la cordée", status: "invited", me: false }],
        follows: { id: "k1", route: "aube", pace: "soutenue", summited: true, endedAt: new Date().toISOString(), proposedBy: { name: "Léa", me: false }, group: 4, camps: 4, total: 40, target: 40 } }] }; }; });
    await agir(page, "p1", "accept").dblclick();
    await page.locator(".messages").getByText(/La cordée repart/).first().waitFor();
    assert.deepEqual(await paramsDe(page, "titan_cordee_suite_v1"), [{ p_from: "k1", p_action: "accept", p_suite: "p1" }], "un seul appel pour deux touches");
    const suite = plat(await page.locator("[data-cordee-suite]").innerText());
    assert.match(suite, /Tu fais partie de la nouvelle cordée/); assert.doesNotMatch(suite, /a décliné :|décliné par/i);
    assert.equal(await page.locator('[data-geste="cordee-histoire"]').count(), 1, "l'ancienne cordée reste lisible");
    // La nouvelle, dans Défis puis sur sa page : à zéro, avec d'où elle vient.
    await page.locator('[data-geste="revenir"]').click();
    await page.locator('[data-cordee-lien="n1"]').click();
    const neuve = page.locator('[data-cordee="n1"]');
    await neuve.waitFor();
    assert.match(plat(await neuve.innerText()), /0 longueurs? sur 10/);
    await page.locator('[data-geste="cordee-regles"]').click();
    assert.match(plat(await feuille(page).locator("[data-cordee-follows]").innerText()), /Suite de « Les crêtes de l’Aube ».*Proposée par Léa.*compteurs sont repartis de zéro/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("deux propositions : un choix à la fois ; déjà parti ailleurs, je lis pourquoi je ne peux pas accepter", async () => {
  const { page, context, erreurs } = await cordeeServie({ cordees: [suiteDe({ hint: "answer", waiting: 2, choice: true, proposals: [P({}), P({ id: "p2", route: "forge", pace: "reguliere", days: 21, by: { name: "Membre de la cordée", me: false }, accepted: [], others: 1 })] })] });
  try {
    assert.match(plat(await page.locator("[data-cordee-suite-choice]").innerText()), /une acceptation à la fois/);
    assert.match(plat(await page.locator('[data-suite="p2"]').innerText()), /Les cols d’Obsidienne.*Proposée par Membre de la cordée.*A accepté : 1 membre/);
    await page.evaluate(() => { window.suite = () => window.refus("SUITE_ALREADY_IN"); });
    await agir(page, "p2", "accept").click();
    await page.locator(".messages").getByText(/déjà reparti·e avec une autre proposition/).first().waitFor();
    assert.equal(await agir(page, "p2", "accept").isEnabled(), true);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("drapeau fermé : l'histoire reste, seule ma proposition peut encore se retirer ; la cloche dit la réponse attendue", async () => {
  const mienne = suiteDe({ hint: "mine", proposals: [P({ id: "p3", by: MOI, mine: true, myAnswer: "yes", accepted: [MOI], turn: ["withdraw"] })] });
  const ferme = await cordeeServie({ cordees: [mienne], ouverts: ["screens.cordee"] });
  try {
    await ferme.page.locator('[data-geste="cordee-histoire"]').waitFor();
    assert.equal(await agir(ferme.page, "p3", "withdraw").count(), 1); assert.equal(await ferme.page.locator('[data-geste="cordee-proposer"]').count(), 0);
    assert.equal(await ferme.page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(await fautes(ferme.page), []); assert.deepEqual(ferme.erreurs, []);
  } finally { await ferme.context.close(); }
  const autre = await cordeeServie({ cordees: [suiteDe({ hint: "answer", proposals: [P({})] })], ouverts: ["screens.cordee"] });
  try {
    await autre.page.locator('[data-geste="cordee-histoire"]').waitFor();
    assert.equal(await autre.page.locator("[data-cordee-suite]").count(), 0, "drapeau fermé : rien à répondre");
  } finally { await autre.context.close(); }
  const digest = { since: jour(-3), requestsIn: 0, cheersReceived: 0, friendMoments: { count: 0, latest: [] }, friendsActive: [], duo: null, challengesEnded: [], memories: [], suggestion: null,
    cordees: [{ id: "n1", route: "marees", status: "active", myStatus: "invited", percent: 0, camps: 0, total: 0, target: 10, mine: 0, earned: false, summitedSince: false, follows: "aube" }],
    suites: [{ id: "k2", route: "aube", waiting: 1, choice: false, proposals: [{ id: "p1", route: "forge", pace: "douce", days: 14, status: "open", mine: false, by: "Léa", myAnswer: null, yes: 1, eligible: 4, turn: ["accept", "decline"] }] }] };
  const cloche = await cordeeServie({ chemin: "/notifications", digest, ouverts: ["screens.cordee"] });
  try {
    const liste = cloche.page.locator("#notifications ul");
    await liste.getByText(/reparti sur/).waitFor();
    const lignes = plat(await liste.innerText());
    assert.match(lignes, /est reparti sur « La passe des Marées », compteurs à zéro/);
    assert.match(lignes, /Léa propose à ta cordée de « Les crêtes de l’Aube » de repartir sur « Les cols d’Obsidienne »/);
    // Le lien de la cloche mène à l'endroit où l'on répond.
    const liens = await liste.locator("a[href^='/social']").evaluateAll((l) => l.map((a) => a.getAttribute("href")));
    assert.ok(liens.length >= 2 && liens.every((h) => /cordee/.test(h)), liens.join(" "));
    assert.deepEqual(cloche.erreurs, []);
  } finally { await cloche.context.close(); }
});
