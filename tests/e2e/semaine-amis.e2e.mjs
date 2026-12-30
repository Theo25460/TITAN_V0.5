// F11, la semaine des amis en tête du Fil : comptes privé, ami, bloqué, sans ami ; serveur sans la fonction, drapeau tardif, sans réseau.
// Comptes de démonstration, réseau coupé, serveur simulé qui se souvient.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, envoye, fautes, fermee, feuille, messages, nombre, plat, servi } from "./_communaute.mjs";
import { commune, LINA, NOE } from "./_commune.mjs";
demarrer();
const id = (n) => `00000000-0000-4000-8000-${String(700 + n).padStart(12, "0")}`;
const AUJOURDHUI = new Date().toISOString().slice(0, 10);
export const ami = (n, name, week_days, plus = {}) => ({ id: id(n), name, avatar: "scout", level: null, week_days, last_active: null, ...plus });
/** Zoé a bougé tous les jours et reste la dernière ; Privé ne partage rien ; Calme n'a pas de jour actif. */
const AMIS = [ami(1, "Zoé Martin", 7, { last_active: AUJOURDHUI }), ami(2, "Privé Durand", null), ami(3, "Calme Petit", 0), ami(4, "Élise Roy", 1), ami(5, "Adam Blanc", 3)];
/** La fonction du serveur : une liste donnée, une liste reçue. refus : le code rendu à la place. */
function serveur({ recus = [], refus = "" }) {
  const donnes = new Set(), etat = () => ({ given: [...donnes], received: recus });
  window.refus = refus;
  window.reponses = { titan_week_cheers_v1: etat, titan_week_cheer_v1: ({ p_to, p_on }) => { if (window.refus) throw Object.assign(new Error(window.refus), { code: "42501" }); donnes[p_on ? "add" : "delete"](p_to); return etat(); } };
}
const ouvrir = (friends, { moments = [], donnees = {}, sans = false, changer = null, ...o } = {}) => servi("/social", { serveur: sans ? null : serveur, donnees, changer: (d) => { Object.assign(d.rpc.titan_social_overview, { friends, moments, requests_in: [] }); changer?.(d); }, ...o });
const bande = (page) => page.locator("#communaute .cm-bande");
const noms = (page) => bande(page).locator("[data-qui]").evaluateAll((l) => l.map((x) => x.dataset.qui));

test("SEM-01 : sans aucun partage, le Fil commence par qui a bougé, par ordre alphabétique ; rien sur les autres", async () => {
  const { page, context, erreurs } = await ouvrir(AMIS);
  try {
    await bande(page).waitFor();
    assert.deepEqual(await noms(page), ["Adam", "Élise", "Zoé"]);
    const dit = plat(await page.locator("#communaute").innerText());
    assert.match(dit, /^Cette semaine/);
    assert.doesNotMatch(dit, /Privé|Calme/, "une personne qui ne partage rien, ou sans jour actif, n'apparaît pas");
    assert.doesNotMatch(plat(await page.locator(".cm-semaine-amis").innerText()), /\d|jour(?!d)|rang|classement|repos/i, "ni nombre, ni rang, ni reproche");
    assert.match(plat(await bande(page).locator('[data-qui="Zoé"]').innerText()), /Aujourd’hui/, "le jour, seulement pour qui montre son dernier jour");
    assert.match(plat(await bande(page).locator('[data-qui="Adam"]').innerText()), /^Adam A bougé Encourager/);
    assert.deepEqual(await fautes(page), []); assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("SEM-02 : encourager se fait en un geste, se reprend, et le clavier reste sur le bouton", async () => {
  const { page, context, erreurs } = await ouvrir(AMIS);
  try {
    const b = bande(page).getByRole("button", { name: /Adam Blanc/ });
    assert.equal(plat(await b.textContent()).replace(" ,", ","), "Encourager, Adam Blanc", "le nom entier pour un lecteur d'écran");
    assert.equal(await b.getAttribute("aria-pressed"), "false");
    const taille = await b.boundingBox(); assert.ok(taille.width >= 44 && taille.height >= 44, `cible de 44 px : ${JSON.stringify(taille)}`);
    await b.click();
    assert.deepEqual(await envoye(page, "titan_week_cheer_v1"), { p_to: id(5), p_on: true });
    await page.waitForFunction((x) => document.querySelector(`.cm-bande [data-id="${x}"]`).getAttribute("aria-pressed") === "true", id(5));
    assert.match(await b.innerText(), /Envoyé/);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.id), id(5));
    await b.click();
    assert.deepEqual(await envoye(page, "titan_week_cheer_v1", 2), { p_to: id(5), p_on: false });
    await page.waitForFunction((x) => document.querySelector(`.cm-bande [data-id="${x}"]`).getAttribute("aria-pressed") === "false", id(5));
    assert.equal(await nombre(page, "^titan_social_overview$"), 1, "un encouragement ne relit pas la page");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("SEM-03 : ceux qui m'encouragent sont nommés, sans nombre ni ordre de mérite", async () => {
  const p = (...l) => l.map((name, i) => ({ id: id(20 + i), name }));
  for (const [recus, attendu] of [[p("Lina Moreau"), "Lina t’encourage."], [p("Noé Petit", "Lina Moreau"), "Lina et Noé t’encouragent."], [p("Noé", "Lina", "Ada"), "Ada, Lina et une autre personne t’encouragent."], [p("Noé", "Lina", "Ada", "Zoé"), "Ada, Lina et 2 autres t’encouragent."]]) {
    const { page, context } = await ouvrir([ami(2, "Privé Durand", null)], { donnees: { recus } });
    try { assert.equal(plat(await page.locator("[data-encouragements]").innerText()), attendu); assert.equal(await bande(page).count(), 0); } finally { await context.close(); }
  }
});

test("SEM-04 : un serveur sans la fonction montre la semaine, et chacun ouvre sa fiche", async () => {
  const { page, context, erreurs } = await ouvrir(AMIS, { sans: true });
  try {
    await bande(page).waitFor();
    assert.deepEqual(await noms(page), ["Adam", "Élise", "Zoé"]);
    assert.equal(await page.locator('[data-geste="semaine-encourager"]').count(), 0);
    await bande(page).getByRole("button", { name: /^Adam/ }).click();
    assert.match(await feuille(page).innerText(), /Adam Blanc/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("SEM-05 : personne ne partage sa semaine : aucun bloc, aucune phrase ; le Fil vide propose de montrer la mienne", async () => {
  const { page, context } = await ouvrir([ami(2, "Privé Durand", null)], { changer: (d) => { d.profile.privacy = { ...d.profile.privacy, showStats: false }; } });
  try {
    assert.equal(await page.locator(".cm-semaine-amis").count(), 0);
    assert.doesNotMatch(await page.locator("#communaute").innerText(), /Privé|Calme/);
    assert.equal(await page.locator("[data-montrer]").getAttribute("href"), "/reglages#confidentialite");
    assert.match(plat(await page.locator(".cm-montrer").innerText()), /Ils verront ton niveau et tes jours actifs de la semaine\.$/);
    const bords = await page.locator(".cm-montrer").evaluate((e) => [...e.children].map((c) => { const r = document.createRange(); r.selectNodeContents(c); return Math.round(r.getBoundingClientRect().left); }));
    assert.ok(Math.abs(bords[0] - bords[1]) <= 1, `aligné sur la phrase : ${bords}`);
  } finally { await context.close(); }
});

test("SEM-06 : sans ami, l'écran invite ; ni bande, ni exemple", async () => {
  const { page, context } = await ouvrir([]);
  try {
    assert.equal(await page.locator(".cm-semaine-amis").count(), 0);
    assert.equal(await page.locator("#communaute .bt.j").count(), 1);
    assert.equal(await page.getByRole("button", { name: "Inviter quelqu’un", exact: true }).isVisible(), true);
  } finally { await context.close(); }
});

test("SEM-07 : un ami bloqué quitte la bande dès que le serveur ne le donne plus", async () => {
  const { page, context } = await ouvrir(AMIS);
  try {
    await bande(page).waitFor();
    await page.evaluate((sans) => { const lire = window.titanClient.rpc.bind(window.titanClient); window.reponses.titan_social_overview = async () => { delete window.reponses.titan_social_overview; const v = structuredClone((await lire("titan_social_overview")).data); v.friends = v.friends.filter((f) => f.id !== sans); return v; }; return window.TitanCommunaute.charger(); }, id(5));
    await page.waitForFunction(() => !document.querySelector('.cm-bande [data-qui="Adam"]'));
    assert.deepEqual(await noms(page), ["Élise", "Zoé"]);
  } finally { await context.close(); }
});

test("SEM-08 : un refus se dit en français et l'écran relit ; sans réseau, le geste attend et rien ne disparaît", async () => {
  const { page, context, erreurs } = await ouvrir(AMIS, { donnees: { refus: "WEEK_CHEER_GONE" } });
  try {
    const b = bande(page).getByRole("button", { name: /Adam Blanc/ });
    await b.click();
    await page.waitForFunction(() => window.appels.filter(([n]) => n === "titan_social_overview").length === 2);
    assert.match(await messages(page), /Cette semaine n’est plus partagée\./);
    assert.equal(await b.getAttribute("aria-pressed"), "false");
    await context.setOffline(true);
    await b.click();
    await page.waitForFunction(() => /Pas de réseau/.test([...document.querySelectorAll(".messages")].map((m) => m.textContent).join("")));
    assert.deepEqual(await noms(page), ["Adam", "Élise", "Zoé"]);
    assert.deepEqual(erreurs.filter((e) => !/ERR_INTERNET_DISCONNECTED/.test(e)), []);
  } finally { await context.close(); }
});

const PRENOMS = ["Agathe", "Basile", "Chloé", "Diego", "Emma", "Félix", "Gaïa", "Hugo", "Inès", "Jules", "Karim", "Louise", "Malik", "Nora", "Oscar", "Paola", "Quentin", "Rose", "Samir", "Tess"];
test("SEM-09 : vingt amis tiennent dans une bande courte ; la liste entière s'ouvre et encourage aussi", async () => {
  for (const width of [320, 390, 1280]) {
    const { page, context } = await ouvrir(PRENOMS.map((n, i) => ami(i, `${n} Lambert`, (i % 7) + 1)).reverse(), { width });
    try {
      await bande(page).waitFor();
      assert.deepEqual(await noms(page), PRENOMS.slice(0, { 320: 3, 390: 4, 1280: 6 }[width]));
      assert.ok(await bande(page).evaluate((u) => { const m = u.parentElement.getBoundingClientRect(); return u.scrollWidth <= u.clientWidth && [...u.children].every((l) => { const r = l.getBoundingClientRect(); return r.left >= m.left - 5 && r.right <= m.right + 5; }); }), "des visages entiers, rien ne défile");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, "la page ne défile pas de côté");
      assert.ok(await page.locator(".cm-semaine-amis").evaluate((e) => e.getBoundingClientRect().height) <= 220);
      await page.getByRole("button", { name: /^Tous\s?, 20$/ }).click();
      assert.ok(await feuille(page).evaluate((d) => d.scrollWidth) <= width, "la feuille tient dans l'écran");
      const lignes = feuille(page).locator("li");
      assert.equal(await lignes.count(), 20);
      await lignes.last().getByRole("button", { name: /Encourager/ }).click();
      await feuille(page).getByRole("button", { name: /Envoyé/ }).waitFor();
      await page.keyboard.press("Escape"); await fermee(page);
    } finally { await context.close(); }
  }
});

test("SEM-10 : avec la Cordée commune, la semaine reste en tête ; une personne au refuge n'y est pas", async () => {
  const repos = [{ id: LINA, name: "Lina Moreau", week_days: 2, last_active: AUJOURDHUI }, { id: NOE, name: "Noé Petit", week_days: 3, last_active: AUJOURDHUI }, { id: "44444444-4444-4444-8444-444444444444", name: "Sacha Roux", week_days: 4, last_active: AUJOURDHUI }];
  const f = await commune("/social", { amis: repos });
  try {
    await bande(f.page).waitFor();
    await f.page.waitForFunction(() => !document.querySelector('.cm-bande [data-qui="Sacha"]'));
    assert.deepEqual(await noms(f.page), ["Lina", "Noé"]);
    assert.equal(await f.page.evaluate(() => document.querySelector("#communaute").firstElementChild.className), "cm-semaine-amis");
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("SEM-16 : au téléphone, une sortie et la semaine des amis prennent chacune la place d'un partage ; les autres restent à un geste", async () => {
  const f = await commune("/social"), { page } = f, partages = page.locator("#communaute .cm-partage");
  try {
    await bande(page).waitFor(); await page.locator(".cv-sortie").waitFor(); await partages.first().waitFor();
    assert.equal(await partages.count(), 1);
    await page.locator('[data-geste="fil-suite"]').evaluate((b) => b.click());
    await partages.nth(2).waitFor();
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("SEM-11 : un drapeau qui arrive tard ne retire pas la semaine", async () => {
  const f = await commune("/social", { drapeauxTardifs: true });
  try {
    await bande(f.page).waitFor();
    await f.page.evaluate(() => window.laisserPasser());
    await f.page.waitForFunction(() => window.TitanCommune?.lue?.());
    assert.deepEqual(await noms(f.page), ["Lina", "Noé"]);
  } finally { await f.context.close(); }
});

test("SEM-12 : à côté du Fil, sur un ordinateur, les mêmes amis ne se rangent pas par nombre de jours", async () => {
  const { page, context } = await ouvrir(AMIS, { width: 1280 });
  try {
    await bande(page).waitFor();
    assert.equal(await page.locator("#cm-cote .cm-ami").count(), 0);
    // F39 : la colonne de navigation porte « Amis » ; le côté ne le répète pas et garde la recherche.
    assert.equal(await page.locator(".coq-groupes").getByRole("link", { name: "Amis", exact: true }).getAttribute("href"), "/social?vue=amis");
    assert.equal(await page.locator("#cm-cote").getByRole("link", { name: /Voir tes/ }).count(), 0);
    assert.ok(await page.locator("#cm-cote").getByRole("button", { name: "Chercher quelqu’un" }).isVisible());
  } finally { await context.close(); }
});

test("SEM-13 : dans un petit groupe, un seul objectif commun ; dès cinquante personnes, tous", async () => {
  const petit = (n) => (d) => { d.rpc.titan_common_quest_v1 = { ...d.rpc.titan_common_quest_v1, members: 4, joined: false }; d.rpc.titan_world_goal_v1 = { ...d.rpc.titan_world_goal_v1, members: n, joined: false }; Object.assign(d.rpc.titan_social_overview.expedition, { participants: 7, me: { joined: false, minutes: 0, days: 0 } }); };
  for (const [n, attendus] of [[12, ["objectif"]], [50, ["quete", "objectif", "expedition"]]]) {
    const { page, context } = await servi("/social?vue=defis", { changer: petit(n) });
    try {
      await page.locator('[data-geste="communs"]').click();
      await page.waitForFunction((k) => document.querySelectorAll("dialog[open] [data-commun]").length === k, attendus.length);
      assert.deepEqual(await page.locator("dialog[open] [data-commun]").evaluateAll((l) => l.map((x) => x.dataset.commun)), attendus);
    } finally { await context.close(); }
  }
});

test("SEM-14 : le lundi, personne n'a encore bougé : une phrase sur ce qui vient, aucun nom, aucun reproche", async () => {
  const { page, context } = await ouvrir([ami(2, "Privé Durand", null), ami(3, "Calme Petit", 0)]);
  try {
    const dit = plat(await page.locator("#communaute").innerText());
    assert.match(dit, /^Tes amis apparaîtront ici dès qu’ils auront bougé cette semaine\./);
    assert.doesNotMatch(dit, /Privé|Calme|n’ont rien|personne/i);
    assert.equal(await page.locator(".cm-semaine-amis").count(), 0);
  } finally { await context.close(); }
  const f = await ouvrir([ami(2, "Privé Durand", null), ami(3, "Calme Petit", 0)], { width: 1280 });
  try {
    await f.page.locator("#cm-cote .cm-vues").waitFor();
    assert.doesNotMatch(await f.page.locator("#cm-cote .cm-vues").first().innerText(), /Calme|Repos/, "la colonne d'à côté ne le dit pas non plus");
  } finally { await f.context.close(); }
});

test("SEM-15 : à 320 px, le titre et ses trois actions tiennent sur une ligne", async () => {
  for (const vue of ["", "?vue=defis", "?vue=clubs"]) {
    const { page, context } = await servi(`/social${vue}`, { width: 320 });
    try {
      await page.locator("[data-amis]").waitFor();
      const [titre, icone] = await Promise.all([".cm-main > header > h1", "[data-amis]"].map((q) => page.locator(q).boundingBox()));
      assert.ok(Math.abs(titre.y + titre.height / 2 - icone.y - icone.height / 2) <= 8, `${vue} : ${JSON.stringify([titre, icone])}`);
      assert.ok(titre.x + titre.width <= icone.x + 1, "le titre ne passe pas sous l'icône");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 320);
    } finally { await context.close(); }
  }
});
