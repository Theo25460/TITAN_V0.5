// La cordée (Grande Cordée) : une route à plusieurs, chacun son sport, dans les défis « Ensemble ». Le serveur compte ; l'écran dit l'objectif,
// ma part, le groupe, les camps, et ne nomme que ceux que le serveur nomme. Drapeau screens.cordee, ouvert puis fermé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cordeeServie, demarrer, envoye, fautes, fermee, feuille, lit, MECHANT, nombre, paramsDe, plat } from "./_communaute.mjs";
demarrer();
const dans = (n) => new Date(Date.now() + n * 86400000).toISOString();
const EN_COURS = {
  id: "k1", title: "Les crêtes de l’Aube", route: "aube", pace: "reguliere", startsAt: dans(-4), endsAt: dans(10), days: 14,
  status: "active", summitedAt: null, mine: true, myStatus: "joined", share: 10, cap: 15, target: 30, longueurs: 25, variety: 4, total: 29, percent: 96, camps: 3,
  families: ["endurance", "mobilite", "force"], joined: 3, title_key: "cordee:aube", earned: false,
  me: { pitches: 15, counted: 15, days: 9, families: ["endurance"], strand: true },
  members: [{ id: "moi", name: "Moi", status: "joined", me: true, pitches: 15, strand: true, families: ["endurance"] }, { id: "u-lea", name: `Léa ${MECHANT}`, status: "joined", me: false, pitches: 4, strand: false, families: ["mobilite"] }, { id: null, name: "Membre de la cordée", status: "joined", me: false }],
};
const page_ = (page, id = "k1") => page.locator(`[data-cordee="${id}"]`);

test("cordée en cours : l'objectif commun, ma part, le groupe, les camps et qui en est ; un nom est du texte ; le lien se copie", async () => {
  const { page, context, erreurs } = await cordeeServie({ cordees: [EN_COURS] });
  try {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page_(page).waitFor();
    const texte = plat(await page_(page).innerText());
    assert.match(texte, /29 longueurs sur 30/); assert.match(texte, /30 longueurs ensemble, soit 10 par membre encordé/); assert.match(texte, /Ton brin est tressé : 15 longueurs apportées/);
    assert.match(texte, /Le gué des premiers pas.*La terrasse des bergers.*Le col des Sentinelles.*La crête de l’Aube/);
    assert.match(texte, /Léa <img src=x onerror="window\.pwned=1">/); assert.match(texte, /Membre de la cordée/);
    assert.equal(await page.evaluate(() => window.pwned), undefined);
    assert.equal(await page.locator('.cm-camps li[data-reached="true"]').count(), 3);
    assert.equal(await page.locator('[data-cordee-membres] li').nth(2).locator("[role=progressbar]").count(), 0, "un membre inconnu n'a pas de nombre");
    await page.locator('[data-geste="cordee-regles"]').click();
    assert.match(plat(await feuille(page).innerText()), /4 longueurs/, "ce que la variété des sports apporte se lit dans les règles");
    await page.keyboard.press("Escape"); await fermee(page);
    await page.locator('[data-geste="cordee-lien"]').click();
    await page.waitForFunction(async () => (await navigator.clipboard.readText().catch(() => "")).includes(`/defi?t=${"e".repeat(64)}`));
    assert.deepEqual(await envoye(page, "titan_challenge_link_create_v1"), { p_challenge: "k1" });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(await fautes(page), []); assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("former une cordée : une route, une allure, une durée, des amis ; la part de chacun est dite avant", async () => {
  const { page, context, erreurs } = await cordeeServie({ chemin: "/social?vue=defis" });
  try {
    await page.locator('[data-geste="nouveau"][data-sorte="ensemble"]').click();
    await feuille(page).locator('[data-geste="cordee-former"]').click();
    const d = page.locator("dialog[open][data-cordee-former]");
    for (const c of ["forge", "douce", "21"]) await d.locator(`[data-choix="${c}"]`).click();
    assert.match(plat(await d.locator("[data-cordee-preview]").innerText()), /\b9 longueurs/);
    await d.getByRole("button", { name: "Léa", exact: true }).click();
    assert.equal(await d.locator('[data-choix="forge"]').getAttribute("aria-checked"), "true", "les choix restent quand un ami s'ajoute");
    assert.deepEqual(await fautes(page), []);
    await d.locator('[data-geste="cordee-creer"]').click();
    assert.deepEqual(await envoye(page, "titan_cordee_create_v1"), { p_route: "forge", p_pace: "douce", p_days: 21, p_invitees: ["u-lea"] });
    await fermee(page);
    await page.locator('[data-cordee-lien="k9"]').waitFor();
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une invitation ne fait entrer que sur « S'encorder » ; au sommet, le titre se porte et le partage part ; on quitte après un oui", async () => {
  const recue = { ...EN_COURS, id: "k2", mine: false, myStatus: "invited", me: null, members: EN_COURS.members.slice(1) };
  const sommet = { ...EN_COURS, id: "k3", status: "summited", summitedAt: dans(-1), total: 30, percent: 100, camps: 4, earned: true };
  const { page, context, erreurs } = await cordeeServie({ cordees: [recue, sommet] });
  try {
    await page_(page, "k2").waitFor();
    assert.equal(await nombre(page, "titan_challenge_respond"), 0, "rien n'est accepté en ouvrant");
    assert.match(plat(await page_(page, "k2").innerText()), /Rejoins la cordée pour y apporter tes longueurs/);
    await page_(page, "k2").getByRole("button", { name: "S’encorder", exact: true }).click();
    assert.deepEqual(await envoye(page, "titan_challenge_respond"), { p_id: "k2", p_action: "join" });
    await page_(page, "k2").getByRole("button", { name: "S’encorder", exact: true }).waitFor({ state: "detached" });
    await page.locator('[data-geste="cordee-quitter"]').click();
    const oui = page.locator("dialog[open]").last();
    assert.match(await oui.innerText(), /restent acquises/);
    await oui.locator("button").filter({ hasText: /^Quitter/ }).last().click();
    assert.deepEqual(await envoye(page, "titan_challenge_respond", 2), { p_id: "k2", p_action: "leave" });
    await page.waitForFunction(() => location.search === "?vue=defis");
    // Le sommet est dans « Terminés ».
    await page.locator('[data-geste="termines"]').click();
    await feuille(page).locator('[data-cordee-lien="k3"]').click();
    const haut = page_(page, "k3");
    await haut.waitFor();
    assert.match(plat(await haut.innerText()), /Sommet atteint/);
    await haut.locator('[data-geste="cordee-porter"]').click();
    assert.deepEqual(await envoye(page, "titan_set_displayed_title"), { p_key: "cordee:aube" });
    await page.waitForFunction(() => !document.querySelector('[data-geste="cordee-partager"]').disabled);
    await haut.locator('[data-geste="cordee-partager"]').click();
    const partage = await envoye(page, "titan_moment_share");
    assert.deepEqual([partage.p_kind, partage.p_title, partage.p_visibility, partage.p_log_id], ["challenge", "Sommet : Les crêtes de l’Aube", "friends", null]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("drapeau fermé : aucune cordée, aucun appel", async () => {
  const { page, context, erreurs } = await cordeeServie({ cordees: [EN_COURS], chemin: "/social?vue=defis", ouverts: [] });
  try {
    await page.waitForTimeout(400);
    assert.equal(await page.locator("[data-cordee-lien]").count(), 0);
    await page.locator('[data-geste="nouveau"][data-sorte="ensemble"]').click();
    assert.equal(await feuille(page).locator('[data-geste="cordee-former"]').count(), 0);
    assert.equal(await nombre(page, "titan_cordees_v1"), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une cordée reçue est en tête de Défis, avec les autres réponses attendues", async () => {
  const { page, context } = await cordeeServie({ cordees: [{ ...EN_COURS, id: "k2", mine: false, myStatus: "invited", me: null }], chemin: "/social?vue=defis" });
  try {
    await lit(page, "#communaute", /cordée/);
    const demande = page.locator("#communaute .cm-demande").first();
    assert.match(plat(await demande.innerText()), /Les crêtes de l’Aube/);
    await demande.getByRole("button", { name: "Refuser", exact: true }).click();
    assert.deepEqual(await paramsDe(page, "titan_challenge_respond"), [{ p_id: "k2", p_action: "decline" }]);
    await demande.waitFor({ state: "detached" });
  } finally { await context.close(); }
});
