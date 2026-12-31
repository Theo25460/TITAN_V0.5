// Les éclats de balise et les objectifs personnels, décidés par le serveur (L5 : dans la feuille de la balise, puis dans le Carnet).
// Compte de démonstration et serveur simulé : aucun compte réel, aucune écriture.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, feuille, ouvrir, plat, posee, refermee } from "./_aventure.mjs";
demarrer();
const texte = async (l) => plat(await l.innerText());
const DATE = "2026-10-01T12:00:00Z";
const QUETES = { version: 1, profile: { days: 8, daysTarget: 2, effortTarget: 35, windowDays: 28, frozen_at: DATE }, items: [{ id: "days", value: 2, target: 2, complete: true }, { id: "effort", value: 35, target: 35, complete: true }, { id: "note", value: 0, target: 1, complete: false }] };
/** Le compte marche dans un monde ; fige : le relevé donné n'est pas recalculé par le serveur simulé. */
async function compte(monde, partie, options = {}) {
  const f = await ouvrir("regulier", `/adventure?world=${monde}`, { ...options, changer: (d) => {
    const s = d.rpc.titan_adventure_snapshot;
    s.quest_rewards = [];
    s.rewards = s.rewards.filter((r) => r.world !== monde);
    for (const c of s.campaigns) if (c.id === monde) Object.assign(c, { chapter: 2, route: "rhythm", target: 2, effort_target: 0, started_at: DATE, completed_at: null, main_objective: null, evidence: { days: 1, effort: 35, source_ids: [] }, quests: structuredClone(QUETES), fige: true }, partie);
    options.serveurDe?.(s);
  } });
  await posee(f.page);
  return f;
}
const ouvrirBalise = async (page, n) => { await page.locator(`[data-balise="${n}"]`).click(); const d = feuille(page); await d.waitFor(); return d; };
const fermer = async (page) => { await page.keyboard.press("Escape"); await refermee(page); };
/** Les éclats gardés d'un monde, lus dans son récit du Carnet. */
async function gardes(page, monde) {
  await page.locator('[data-vers="carnet"]').click();
  await page.locator(`[data-recit="${monde}"]`).click();
  const lignes = await feuille(page).locator("[data-eclats-gardes] > *").allInnerTexts();
  await fermer(page);
  return lignes.map(plat);
}

test("server quests: frozen targets and planned souvenirs at both widths", async () => {
  for (const width of [360, 1280]) {
    const { page, context, erreurs } = await compte("aube", {}, { width });
    try {
      const d = await ouvrirBalise(page, 2), bloc = d.locator("[data-eclats]"), avant = await texte(bloc);
      assert.match(avant, /^Bouger 2 jours , Trouvé Éclat de constance Bouger 35 minutes , Trouvé Éclat d’effort Écrire une note d’au moins 10 caractères Éclat de mémoire 0 \/ 1$/);
      assert.deepEqual(await bloc.locator("[data-eclat]").evaluateAll((l) => l.map((e) => [e.dataset.eclat, e.dataset.complet])), [["days", "true"], ["effort", "true"], ["note", "false"]]);
      // Les objectifs sont ceux du serveur : l'historique de l'appareil n'y change rien.
      await page.evaluate(() => { window.state.history = []; window.dispatchEvent(new Event("titan:history-updated")); });
      await page.waitForTimeout(200);
      assert.equal(await texte(bloc), avant);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await fermer(page);
      assert.deepEqual(await gardes(page, "aube"), [], "planned, not kept");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("server quests: refusal leaves no souvenir, confirmation and refresh retain one", async () => {
  const quests = structuredClone(QUETES);
  quests.items[1] = { id: "effort", value: 20, target: 35, complete: false };
  const { page, context, erreurs } = await compte("aube", { evidence: { days: 2, effort: 20, source_ids: ["s1", "s2"] }, quests }, { modes: { claim: "QUEST_INCOMPLETE" } });
  try {
    // La balise se demande seule, une fois ; le refus se dit, le bouton revient et rien n'est gardé.
    await page.locator("[data-allumer]").waitFor();
    assert.match(await texte(page.locator("[data-mission] [role=alert]")), /La mission n’est pas encore finie/);
    assert.deepEqual(await gardes(page, "aube"), []);
    await page.goBack();
    await page.evaluate(() => window.srv.mode("claim", null));
    await page.locator("[data-allumer]").click();
    await page.locator('[data-test="balise"] [data-continuer]').click();
    assert.deepEqual(await gardes(page, "aube"), ["Éclat de constance Balise 2"]);
    await page.evaluate(() => window.TitanAdventure.refresh({ force: true }));
    await page.goBack();
    assert.deepEqual(await gardes(page, "aube"), ["Éclat de constance Balise 2"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("server quests: personal rewards withdraw on account transition and foreign owner", async () => {
  const { page, context, erreurs } = await compte("aube", {}, { serveurDe: (s) => { s.quest_rewards = [{ world: "aube", chapter: 1, quest_id: "note", earned_at: "2026-10-02" }]; } });
  try {
    // Une lecture du compte encore en route à l'arrivée remettrait, à bon droit, ses données à la place du relevé étranger : elle finit d'abord,
    // et aucune autre ne part.
    await page.evaluate(async () => { const A = window.TitanAdventure; await A.refresh({ force: true }); A.refresh = async () => A.snapshot; });
    await page.locator('[data-vers="carnet"]').click();
    await page.locator('[data-recit="aube"]').click();
    await page.locator("[data-eclats-gardes]").waitFor();
    // Tout de suite, dans le même geste : rien de l'autre compte ne reste à l'écran.
    assert.equal(await page.evaluate(() => {
      window.titanAccountTransition = { active: true, epoch: 1 };
      window.dispatchEvent(new Event("titan:account-changing"));
      return document.querySelectorAll("[data-eclats-gardes], [data-eclat]").length;
    }), 0);
    // L'écran se redessine à l'image suivante : deux images après, le relevé d'un autre compte n'a rien montré.
    await page.evaluate(async () => {
      window.titanAccountTransition = { active: false, epoch: 2 }; window.TitanAdventure.snapshot.owner = "foreign"; window.dispatchEvent(new Event("titan:adventure-updated"));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    assert.equal(await page.locator("[data-eclats-gardes], [data-recit]").count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("server quests: forge is free and uses server quests, a legacy server closes it without selling anything", async () => {
  const f = await compte("forge", {});
  try {
    assert.match(await texte((await ouvrirBalise(f.page, 2)).locator("[data-eclats]")), /Bouger 35 minutes/);
    assert.equal(await f.page.locator('a[href*="titan-plus"]:visible').count(), 0);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
  const g = await compte("forge", { chapter: 0, target: 0, tier: "plus", quests: null, evidence: { days: 0, effort: 0, source_ids: [] } }, { serveurDe: (s) => { s.version = 2; } });
  try {
    assert.equal(await g.page.locator("[data-mission]").getAttribute("data-mission"), "ferme");
    assert.match(await texte(g.page.locator("[data-mission]")), /Ce monde est fermé pour le moment/);
    assert.equal(await g.page.locator("[data-depart]").count(), 0);
    await g.page.locator('[data-ouvrir="mondes"]').click();
    assert.match(await texte(feuille(g.page).locator('[data-etat="ferme"]')), /Les forges d’Obsidienne Fermé/);
    assert.equal(await g.page.locator('main a[href*="titan-plus"], dialog a[href*="titan-plus"]').count(), 0);
    assert.deepEqual(g.erreurs, []);
  } finally { await g.context.close(); }
});

test("server quests: a malformed server contract leaves the campaign usable without invented rewards", async () => {
  const quests = structuredClone(QUETES);
  quests.items[0] = null;
  const { page, context, erreurs } = await compte("aube", { quests });
  try {
    assert.match(await texte(page.locator("[data-mission]")), /Encore 1 jour de sport pour la balise 2\./);
    const d = await ouvrirBalise(page, 2);
    assert.equal(await d.locator("[data-eclats], [data-eclat]").count(), 0);
    await fermer(page);
    assert.deepEqual(await gardes(page, "aube"), []);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("personal targets: current server goals agree in the mission and the guardian's sheet at both widths", async () => {
  for (const width of [360, 1280]) {
    const { page, context, erreurs } = await compte("forge", { chapter: 9, target: 2, effort_target: 70, main_objective: { version: 1, days: 2, effort: 70, frozen_at: DATE }, evidence: { days: 1, effort: 35, source_ids: [] }, quests: null }, { width });
    try {
      assert.match(await texte(page.locator("[data-mission]")), /Encore 1 jour de sport pour la balise 9\./);
      const d = await ouvrirBalise(page, 9);
      assert.match(await texte(d.locator("[data-conditions]")), /^Jours de sport 1 jour sur 2 Minutes d’effort 35 min sur 70$/);
      assert.doesNotMatch(await texte(d), /150/);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await fermer(page);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("personal targets: future and past chapters do not invent a personal target", async () => {
  const { page, context, erreurs } = await compte("aube", {});
  try {
    // Une balise à venir n'a ni bouton ni objectif : son nombre se fixe au départ.
    assert.equal(await page.locator('[data-balise="9"]').count(), 0);
    assert.equal(await page.locator('[data-etat="suite"]').count(), 7);
    assert.doesNotMatch(await page.locator('[data-etat="suite"]').last().getAttribute("aria-label"), /jour|min/);
    const d = await ouvrirBalise(page, 1);
    assert.equal(await d.locator("[data-conditions], [data-eclats]").count(), 0);
    assert.doesNotMatch(await texte(d), /\d+ (?:jours? sur|min)/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("personal targets: grandfathered guardian keeps its fixed conditions visible", async () => {
  const { page, context, erreurs } = await compte("forge", { chapter: 9, target: 3, effort_target: 150, main_objective: { version: 0, days: 3, effort: 150 }, evidence: { days: 1, effort: 35, source_ids: [] }, quests: null });
  try {
    assert.match(await texte((await ouvrirBalise(page, 9)).locator("[data-conditions]")), /^Jours de sport 1 jour sur 3 Minutes d’effort 35 min sur 150$/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
