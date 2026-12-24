// La saison d'un club (S5-01) dans sa page : on y entre exprès, le groupe ne se lit qu'à partir de trois, une pause garde ses jours, aucun classement.
// Drapeau screens.club_season, ouvert puis fermé. Réseau coupé, serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { clubServi, demarrer, fautes, fermee, lit, nombre, paramsDe, plat } from "./_communaute.mjs";
demarrer();
const mechant = '<img src=x onerror="window.pwned=1">';
const etape = (n, threshold, reachedAt = null) => ({ n, threshold, reachedAt });
const saison = (over = {}) => ({ id: "s2", club: "c2", title: `Quatre semaines ensemble ${mechant}`, pace: "reguliere", perWeek: 3, weeks: 4, startsAt: "2026-11-02T00:00:00+01:00",
  endsAt: "2026-11-30T00:00:00+01:00", stoppedAt: null, postponed: 0, phase: "running", week: 4, participants: 2, threshold: 3, visible: false,
  paused: null, contributors: null, total: null, target: null, next: null, stages: [{ n: 1 }, { n: 2 }, { n: 3 }], me: null, can: ["join"], suspended: false, ...over });
const visible = (over = {}) => saison({ participants: 3, visible: true, paused: 0, contributors: 4, total: 32, target: 44, next: 3, stages: [etape(1, 15, "2026-11-12T10:00:00Z"), etape(2, 30, "2026-11-20T10:00:00Z"), etape(3, 44)], ...over });
const modele = (c2 = { current: saison(), last: null }) => ({ c1: { club: "c1", role: "organizer", current: null, last: null, canCreate: true }, c2: { club: "c2", role: "member", canCreate: false, ...c2 } });
const actes = (page) => paramsDe(page, "titan_club_season_act_v1");
const S = "dialog[open][data-saison]";

test("saison : entrer exprès, rien du groupe sous trois, les étapes, la pause, la reprise, la sortie", async () => {
  const { page, context, erreurs } = await clubServi({ quoi: "season", modele: modele() });
  try {
    await page.locator('[data-club-season="c2"] [data-geste="saison"]').click();
    const d = page.locator(S);
    await d.waitFor();
    assert.match(plat(await d.innerText()), /organisées par les administrateurs du club\. Chacun choisit de participer/);
    assert.match(plat(await d.innerText()), /Tu ne participes pas\. Rejoindre la saison est un choix/);
    assert.match(plat(await d.locator("[data-season-group]").innerText()), /^2 participants\. La progression du groupe s’affiche à partir de 3 participants/);
    assert.equal(await d.locator("[data-season-progress], [role=progressbar]").count(), 0, "sous le seuil : ni total, ni barre");
    assert.doesNotMatch(await d.innerText(), /jours actifs ensemble|atteinte/, "aucune étape atteinte n'est dite");
    assert.equal(await page.evaluate(() => window.pwned), undefined);
    assert.equal(await page.locator("dialog img[src=x], #communaute img[src=x]").count(), 0, "le titre est du texte");
    await page.evaluate((v) => {
      window.lent = 250;
      const moi = { join: [{ participants: 3 }, { status: "active", days: 0, cap: 2, share: 2, capped: false }, ["pause", "leave"]], pause: [{ paused: 1 }, { status: "paused", days: 0, cap: 2, share: 1, capped: false }, ["resume", "leave"]], resume: [{}, { status: "active", days: 1, cap: 2, share: 2, capped: false }, ["pause", "leave"]], leave: [{}, { status: "left", days: 1, cap: 2, share: 1, capped: false }, []] };
      window.agir = (a) => { const [plus, me, can] = moi[a.p_action]; window.modele.c2.current = { ...v, ...plus, me, can }; return window.modele.c2; };
    }, visible());
    await d.locator('[data-action="join"]').dblclick();
    await lit(page, `${S} [data-season-me]`, /^Tu participes/);
    assert.deepEqual(await actes(page), [{ p_club: "c2", p_action: "join", p_title: null, p_pace: null, p_weeks: null, p_starts_on: null, p_days: null }], "deux touches, une entrée");
    assert.equal(plat(await d.locator("[data-season-progress]").innerText()), "32 jours actifs ensemble sur 44 jours visés");
    assert.deepEqual(await d.locator("[data-season-stages] li").evaluateAll((l) => l.map((x) => x.dataset.status)), ["reached", "reached", "current"]);
    assert.match(plat(await d.locator('[data-stage="1"]').innerText()), /Le départ tenu — atteinte le 12 novembre/);
    assert.deepEqual(await fautes(page), []);
    // En pause : les autres lisent l'étape en cours, mes jours restent.
    await d.locator('[data-action="pause"]').click();
    await lit(page, `${S} [data-season-me]`, /en pause/);
    assert.match(plat(await d.locator("[data-season-group]").innerText()), /3 participants dont 1 en pause/);
    assert.match(plat(await d.locator("[data-season-ongoing]").innerText()), /^Objectif en cours : étape 3, « La saison bouclée »\. Les membres en pause gardent ce qu’ils ont apporté/);
    await d.locator('[data-action="resume"]').click();
    await lit(page, `${S} [data-season-me]`, /^Tu participes/);
    await d.locator('[data-action="leave"]').click();
    assert.equal((await actes(page)).length, 3, "sortir demande un oui");
    await page.locator("dialog[open]").last().getByRole("button", { name: "Quitter", exact: true }).last().click();
    await lit(page, `${S} [data-season-me]`, /Tu as quitté la saison.*restent acquis pour le groupe/);
    assert.equal(await d.locator("[data-action]").count(), 0, "plus rien à faire dans cette saison");
    assert.doesNotMatch(await d.innerText(), /classement/i, "aucun classement");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("saison : un responsable crée, reporte et arrête après un oui ; le bilan montre des étapes, jamais un classement", async () => {
  const { page, context, erreurs } = await clubServi({ quoi: "season", id: "c1", modele: modele() });
  try {
    await page.locator('[data-geste="saison-lancer"]').click();
    const f = page.locator("dialog[open][data-saison-creer]");
    await page.locator("#cm-saison-titre").fill("ab");
    await f.locator("[type=submit]").click();
    await lit(page, "dialog[open] [data-erreur]", /Vérifie le titre/);
    assert.equal((await actes(page)).length, 0, "refusé ici, sans appel");
    await page.evaluate(() => {
      window.agir = (a) => {
        const m = window.modele.c1;
        if (a.p_action === "create") Object.assign(m, { canCreate: false, current: { id: "s1", club: "c1", title: a.p_title, pace: a.p_pace, perWeek: 4, weeks: a.p_weeks, startsAt: "2026-12-07T00:00:00+01:00", endsAt: "2027-01-04T00:00:00+01:00", postponed: 0, phase: "upcoming", week: null, participants: 0, threshold: 3, visible: false, stages: [{ n: 1 }, { n: 2 }, { n: 3 }], me: null, can: ["join", "postpone", "stop"] } });
        if (a.p_action === "postpone") m.current = { ...m.current, startsAt: "2026-12-14T00:00:00+01:00", postponed: m.current.postponed + 1 };
        if (a.p_action === "stop") Object.assign(m, { last: { id: "s1", title: m.current.title, phase: "cancelled", weeks: 4 }, current: null, canCreate: true });
        return m;
      };
    });
    await page.locator("#cm-saison-titre").fill("Hiver ensemble");
    await f.locator('[data-choix="soutenue"]').click();
    assert.equal(await page.locator("#cm-saison-titre").inputValue(), "Hiver ensemble", "le titre reste quand l'allure change");
    await f.locator("[type=submit]").click();
    await fermee(page);
    const [cree] = await actes(page);
    assert.deepEqual([cree.p_title, cree.p_pace, cree.p_weeks], ["Hiver ensemble", "soutenue", 4]); assert.match(cree.p_starts_on, /^\d{4}-\d{2}-\d{2}$/);
    await page.locator('[data-club-season="c1"] [data-geste="saison"]').click();
    const d = page.locator(S);
    assert.match(plat(await d.innerText()), /Départ le 7 décembre/); assert.match(plat(await d.innerText()), /Tu organises les saisons de ce club/);
    assert.match(plat(await d.innerText()), /Personne ne participe encore\. Chacun choisit de rejoindre la saison\./);
    await d.locator('[data-action="postpone"][data-days="7"]').click();
    await lit(page, `${S} [data-season-header]`, /reporté une fois/);
    assert.equal((await actes(page))[1].p_days, 7);
    await d.locator('[data-action="stop"]').click();
    const oui = page.locator("dialog[open]").last();
    assert.match(await oui.innerText(), /annulée avant son départ/);
    await oui.getByRole("button", { name: "Arrêter", exact: true }).last().click();
    await lit(page, S, /Bilan de « Hiver ensemble ».*Saison annulée avant son départ par les administrateurs du club\./);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  const fini = await clubServi({ quoi: "season", modele: modele({ current: null, last: { id: "s2", title: "Quatre semaines ensemble", phase: "closed", weeks: 4, endsAt: "2026-11-30T00:00:00+01:00", participants: 4, visible: true, reached: 2, total: 34, target: 47, stages: [{ n: 1, reachedAt: "2026-11-12T10:00:00Z" }, { n: 2, reachedAt: "2026-11-20T10:00:00Z" }, { n: 3, reachedAt: null }], me: { days: 18, left: false } } }) });
  try {
    await fini.page.locator('[data-club-season="c2"] [data-geste="saison"]').click();
    const bilan = plat(await fini.page.locator(`${S} [data-season-report]`).innerText());
    assert.match(bilan, /2 étapes atteintes sur 3, 34 jours actifs ensemble sur 47 visés, 4 participants à la fin\./); assert.match(bilan, /Ta part : 18 jours actifs comptés\./); assert.match(bilan, /Aucun classement/);
    assert.deepEqual(await fautes(fini.page), []);
  } finally { await fini.context.close(); }
});

test("saison : drapeau fermé, rien ne s'affiche et le serveur n'est pas interrogé", async () => {
  const { page, context, erreurs } = await clubServi({ quoi: "season", modele: modele(), ouvert: false });
  try {
    await page.locator('[data-club="c2"]').waitFor(); await page.waitForTimeout(300);
    assert.equal(await page.locator("[data-club-season]").count(), 0);
    assert.equal(await nombre(page, "titan_club_season"), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
