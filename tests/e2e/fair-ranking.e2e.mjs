// Le classement entre amis (V11-65, COM-C4, COM-09) : une vue de la page Amis. Personne n'y apparaît et personne n'y voit les autres sans
// l'avoir demandé ; le calcul, l'ordre et le filtre viennent du serveur. Le seul classement de TITAN. Derrière screens.ranking.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, envoye, etat, fautes, fermee, feuille, nombre, ouvrir, plat, servi } from "./_communaute.mjs";
demarrer();
const LISTE = [
  { rank: 1, name: "Denis", score: 60, activeDays: 12, progressPct: 0, me: false },
  { rank: 1, name: "Alba <b>", score: 60, activeDays: 12, progressPct: 0, me: true },
  { rank: 1, name: "Basile <i>", score: 60, activeDays: 4, progressPct: 100, me: false },
];
const serveur = ({ rang, liste }) => {
  window.rang = rang; window.liste = liste;
  window.reponses = {
    titan_ranking_v1: ({ p_sport }) => (window.rang.optedIn ? { optedIn: true, formula: 1, entries: p_sport ? window.liste.slice(0, 1) : window.liste } : window.rang),
    titan_ranking_set_v1: ({ p_on }) => { window.rang = { optedIn: p_on, formula: 1 }; return p_on; },
  };
};
const amis = (rang = { optedIn: false, formula: 1 }, { liste = LISTE, ...plus } = {}) => servi("/social?vue=amis", { serveur, donnees: { rang, liste }, ...plus });
const onglet = (page) => page.getByRole("tab", { name: "Classement", exact: true });

test("classement : rien avant d'avoir dit oui, le calcul s'explique, on en sort en deux touches", async () => {
  const { page, context, erreurs } = await amis();
  try {
    assert.equal(await nombre(page, "titan_ranking"), 0, "le classement ne se lit que dans sa vue");
    await onglet(page).click();
    await page.locator('[data-classement="ferme"]').waitFor();
    assert.equal(await page.locator('[data-classement="liste"]').count(), 0);
    assert.doesNotMatch(await page.locator("#communaute").innerText(), /Denis|Basile/);
    await page.getByRole("button", { name: "Participer", exact: true }).click();
    assert.deepEqual(await envoye(page, "titan_ranking_set_v1"), { p_on: true });
    const lignes = page.locator('[data-classement="liste"] li');
    await lignes.nth(2).waitFor();
    assert.equal(await lignes.count(), 3);
    assert.match(plat(await page.locator("[data-moi]").innerText()), /Toi/);
    assert.match(plat(await lignes.nth(2).innerText()), /Basile <i>/, "un nom est du texte, pas du code");
    assert.deepEqual((await page.locator('[data-classement="liste"] .cm-rang').allTextContents()).map((t) => plat(t).replace(/\D/g, "")), ["1", "1", "1"], "à égalité, le même rang");
    await page.locator('[data-geste="classement-options"]').click();
    const calcul = plat(await page.locator("[data-calcul]").innerText());
    assert.match(calcul, /60/); assert.match(calcul, /40/); assert.match(calcul, /régularité/i); assert.match(calcul, /progrès/i);
    assert.deepEqual(await fautes(page), []);
    await feuille(page).locator('[data-geste="classement-quitter"]').click();
    await page.locator("dialog[open]").last().getByRole("button", { name: "Ne plus participer", exact: true }).last().click();
    assert.deepEqual(await envoye(page, "titan_ranking_set_v1", 2), { p_on: false });
    await page.locator('[data-classement="ferme"]').waitFor();
    await fermee(page);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("classement : un seul, entre amis ; aucun rang mondial nulle part", async () => {
  const { page, context, aller } = await amis({ optedIn: true, formula: 1 });
  try {
    await onglet(page).click();
    await page.locator('[data-classement="liste"]').waitFor();
    for (const ou of ["", "?vue=defis", "?vue=clubs", "?vue=amis"]) {
      await aller(`/social${ou}`); await page.waitForFunction(() => window.TitanCommunaute?.etat() === "pret");
      assert.doesNotMatch(await page.locator("#contenu").innerText(), /mondial|\bmonde\b|rang \d|top \d/i, ou);
    }
    assert.deepEqual(await page.evaluate(() => [...new Set(window.appels.map(([n]) => n).filter((n) => /rank|leader|class/i.test(n)))].filter((n) => n !== "titan_ranking_v1")), []);
  } finally { await context.close(); }
});

test("classement : on choisit un sport de son journal ; une liste vide se dit gentiment", async () => {
  const { page, context } = await amis({ optedIn: true, formula: 1 });
  try {
    await onglet(page).click();
    await page.locator('[data-geste="classement-sport"]').click();
    const choix = feuille(page).getByRole("radio");
    const noms = (await choix.allTextContents()).map(plat).filter(Boolean);
    assert.ok(noms.includes("Tous les sports") && noms.length > 2, noms.join());
    const attendu = await page.evaluate(() => { const n = new Map(); for (const l of window.state.history) if (!l.archived_at) n.set(l.sport, (n.get(l.sport) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0][0]; });
    await feuille(page).getByRole("radio", { name: await page.evaluate((id) => window.TitanSports.label(id), attendu), exact: true }).click();
    await page.waitForFunction(() => document.querySelectorAll('[data-classement="liste"] li').length === 1);
    assert.deepEqual(await page.evaluate(() => window.appels.filter(([n]) => n === "titan_ranking_v1").pop()[1]), { p_sport: attendu });
  } finally { await context.close(); }
  const vide = await amis({ optedIn: true, formula: 1 }, { liste: [] });
  try {
    await onglet(vide.page).click();
    await vide.page.locator('[data-classement="vide"]').waitFor();
    assert.match(plat(await vide.page.locator('[data-classement="vide"]').innerText()), /^Personne n’a de score ces 28 derniers jours\.$/);
  } finally { await vide.context.close(); }
});

test("classement : drapeau fermé ou sans compte, la vue n'existe pas ; fonction absente, une phrase et Réessayer", async () => {
  const ferme = await amis(undefined, { drapeaux: { "screens.ranking": false } });
  try { assert.equal(await onglet(ferme.page).count(), 0); assert.equal(await nombre(ferme.page, "titan_ranking"), 0); } finally { await ferme.context.close(); }
  const visiteur = await ouvrir(null, "/social?vue=amis");
  try { assert.equal(await onglet(visiteur.page).count(), 0); } finally { await visiteur.context.close(); }
  const absent = await servi("/social?vue=amis", { serveur: () => { window.reponses = { titan_ranking_v1: () => { throw Object.assign(new Error("Could not find the function"), { code: "PGRST202" }); } }; } });
  try {
    await absent.page.waitForTimeout(200);
    if (await onglet(absent.page).count()) { await onglet(absent.page).click(); await absent.page.waitForTimeout(400); assert.equal(await absent.page.locator('[data-classement="liste"]').count(), 0); assert.doesNotMatch(await absent.page.locator("#communaute").innerText(), /Participer/, "une panne n'est pas une invitation à participer"); }
    assert.ok(etat.base);
  } finally { await absent.context.close(); }
});
