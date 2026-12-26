// Tes clubs (COM-C8, COM-10) : privés par défaut, code et membres pour les responsables seulement. Un membre ne voit jamais un autre membre,
// pas même son nom. Derrière screens.clubs. Réseau coupé, serveur simulé qui a de la mémoire.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { demarrer, envoye, fautes, fermee, fermerTout, feuille, nombre, ouvrir, plat, servi } from "./_communaute.mjs";

const LECTURE = createRequire(import.meta.url)("../../js/core/accords.js").SIGNALEMENT_HEURES;
demarrer();
const mechant = '<img src=x onerror="window.pwned=1">';
export const CLUBS = {
  miens: [
    { id: "c1", name: `Foulées du mardi ${mechant}`, description: "Course à pied.", discoverable: false, role: "admin", members: 3, code: "ABCD2345",
      roster: [{ userId: "u1", name: "Alba", role: "admin" }, { userId: "u2", name: "Basile", role: "member" }, { userId: "u3", name: "Chloé", role: "member" }],
      trophies: [{ id: "t1", title: "Première saison ensemble", note: "Bravo.", on: "2026-10-20" }],
      announcements: [{ id: "a1", body: `Sortie mardi 18h30 ${mechant}`, at: "2026-10-28T10:00:00Z", mine: true }] },
    { id: "c2", name: "Trail du dimanche", description: null, discoverable: true, role: "member", members: 12, code: null, roster: null,
      announcements: [{ id: "a2", body: "Rendez-vous au parking.", at: "2026-10-27T10:00:00Z", mine: false }] },
  ],
  ouverts: [{ id: "c3", name: "Natation de quartier", description: "Lundi soir.", members: 8 }],
};
const serveur = ({ miens, ouverts }) => {
  const s = window.srv = { miens, ouverts, buts: {} };
  const refus = (m) => { throw Object.assign(new Error(m), { code: "22023" }); }, c = (id) => s.miens.find((x) => x.id === id);
  window.reponses = {
    titan_club_my_v1: () => s.miens, titan_club_trophy_sync_v1: () => 0, titan_club_discover_v1: () => s.ouverts,
    titan_club_announce_v1: ({ p_club, p_body }) => { c(p_club).announcements.unshift({ id: "a3", body: p_body, at: "2026-10-29T10:00:00Z", mine: true }); return "a3"; },
    titan_club_announce_remove_v1: ({ p_announcement }) => { for (const x of s.miens) x.announcements = x.announcements.filter((a) => a.id !== p_announcement); return true; },
    titan_club_join_v1: ({ p_club }) => { if (!p_club) refus("CLUB_NOT_FOUND"); s.miens.push({ ...s.ouverts.find((x) => x.id === p_club), role: "member", announcements: [], code: null, roster: null }); return p_club; },
    titan_club_create_v1: (p) => { s.miens.push({ id: "c9", name: p.p_name, description: p.p_description, discoverable: p.p_discoverable, role: "admin", members: 1, code: "ZZZZ9999", roster: [{ userId: "u1", name: "Alba", role: "admin" }], announcements: [] }); return "c9"; },
    titan_club_report_v1: () => true, titan_club_set_v1: (p) => { const x = c(p.p_club); if (p.p_new_code) x.code = "NEUF1234"; x.discoverable = p.p_discoverable; return true; },
    titan_club_week_v1: ({ p_club }) => ({ club: p_club, weekStart: "2026-10-26", goal: s.buts[p_club] ?? null, minutes: s.cache ? null : 240, members: 3, active: 2, canSet: p_club === "c1" }),
    titan_club_goal_set_v1: ({ p_club, p_minutes }) => { s.buts[p_club] = p_minutes; return {}; },
    titan_club_member_remove_v1: ({ p_club, p_user }) => { const x = c(p_club); x.roster = x.roster.filter((m) => m.userId !== p_user); x.members--; return true; },
    titan_club_leave_v1: ({ p_club }) => { s.miens = s.miens.filter((x) => x.id !== p_club); return true; },
  };
};
const ferme = { "screens.club_agenda": false, "screens.club_season": false, "screens.club_match": false };
const clubs = (chemin = "/social?vue=clubs", plus = {}) => servi(chemin, { serveur, donnees: structuredClone(plus.donnees || CLUBS), ...plus, drapeaux: { ...ferme, ...plus.drapeaux } });
const page_ = (page, id) => page.locator(`[data-club="${id}"]`);
async function entrer(page, id) { await page.locator(`[data-club-lien="${id}"]`).click(); await page_(page, id).waitFor(); }

test("clubs : un responsable voit le code, les membres, et modère ; un membre ne voit ni l'un ni l'autre ; un texte n'est jamais du code", async () => {
  const { page, context, erreurs } = await clubs();
  try {
    await entrer(page, "c1");
    assert.equal(await page.title(), "Foulées du mardi <img src=x onerror=\"window.pwned=1\">, Communauté — TITAN");
    assert.match(plat(await page_(page, "c1").innerText()), /3 membres, responsable.*Première saison ensemble 20 octobre/i);
    assert.equal(await page.evaluate(() => window.pwned), undefined, "rien n'est exécuté");
    assert.equal(await page_(page, "c1").locator("img").count(), 0);
    // Annoncer, puis retirer son annonce.
    await page.locator('[data-geste="club-annoncer"]').click();
    await page.locator("#cm-annonce").fill("Nouvelle sortie samedi.");
    await feuille(page).getByRole("button", { name: "Publier", exact: true }).click();
    assert.deepEqual(await envoye(page, "titan_club_announce_v1"), { p_club: "c1", p_body: "Nouvelle sortie samedi." });
    await fermee(page);
    await page.locator('[data-club-annonce="a3"] [data-geste="club-annonce"]').click();
    await feuille(page).locator('[data-geste="club-annonce-retirer"]').click();
    assert.deepEqual(await envoye(page, "titan_club_announce_remove_v1"), { p_announcement: "a3" });
    await page.locator('[data-club-annonce="a3"]').waitFor({ state: "detached" }); await fermee(page);
    // Le code et les membres sont dans les réglages, pour lui seul.
    await page.locator('[data-geste="club-options"]').click();
    assert.equal(await feuille(page).locator("[data-club-code]").innerText(), "ABCD2345");
    await feuille(page).locator('[data-geste="club-membres"]').click();
    const membres = page.locator("dialog[open][data-club-membres]");
    assert.match(plat(await membres.innerText()), /Alba Responsable.*Basile.*Chloé/);
    assert.deepEqual(await fautes(page), []);
    await membres.getByRole("button", { name: "Retirer Basile", exact: true }).click();
    await page.locator("dialog[open]").last().getByRole("button", { name: "Retirer", exact: true }).last().click();
    assert.deepEqual(await envoye(page, "titan_club_member_remove_v1"), { p_club: "c1", p_user: "u2" });
    await membres.getByText("Basile", { exact: true }).waitFor({ state: "detached" });
    await fermerTout(page);
    // Le membre.
    await page.locator('[data-geste="revenir"]').click();
    await entrer(page, "c2");
    assert.equal(await page.locator('[data-geste="club-annoncer"]').count(), 0, "un membre n'annonce pas");
    assert.match(plat(await page_(page, "c2").innerText()), /12 membres/);
    await page.locator('[data-geste="club-options"]').click();
    assert.equal(await feuille(page).locator("[data-club-code]").count(), 0, "un membre ne voit pas le code");
    assert.equal(await feuille(page).locator('[data-geste="club-membres"]').count(), 0, "un membre ne voit pas la liste");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("clubs : même si le serveur envoyait la liste, un membre ne voit aucun nom", async () => {
  const fuite = structuredClone(CLUBS);
  Object.assign(fuite.miens[1], { roster: [{ userId: "u7", name: "Nom Secret", role: "member" }, { userId: "u8", name: "Autre Secret", role: "admin" }], code: "SECRET99" });
  const { page, context } = await clubs("/social?vue=club&id=c2", { donnees: fuite });
  try {
    await page_(page, "c2").waitFor();
    const relire = () => page.evaluate(() => document.documentElement.outerHTML);
    assert.doesNotMatch(await page.locator("body").innerText(), /Secret|SECRET99/);
    await page.locator('[data-geste="club-options"]').click();
    assert.doesNotMatch(await feuille(page).innerText(), /Secret|SECRET99/);
    assert.doesNotMatch((await relire()).replace(/<script[\s\S]*?<\/script>/g, ""), /Nom Secret|Autre Secret|SECRET99/, "ni à l'écran, ni dans la page");
    // Même un geste forgé ne l'ouvre pas.
    await page.evaluate(() => { const b = document.createElement("button"); b.dataset.id = "c2"; window.TitanCommunaute.gestes["club-membres"](b); });
    await page.waitForTimeout(200);
    assert.doesNotMatch(await page.locator("body").innerText(), /Nom Secret|Autre Secret/);
  } finally { await context.close(); }
});

test("clubs : entrer par un code, par la liste ouverte, créer un club privé, en sortir", async () => {
  const { page, context, erreurs } = await clubs();
  try {
    await page.locator('[data-geste="club-rejoindre"]').click();
    const d = feuille(page);
    await page.locator("#cm-club-code").fill("zzzz9999");
    await d.locator('[data-forme="club-code"] [type=submit]').click();
    assert.deepEqual(await envoye(page, "titan_club_join_v1"), { p_code: "zzzz9999", p_club: null });
    await d.getByText("Aucun club à rejoindre avec ce code.", { exact: true }).waitFor();
    assert.equal(await page.locator("#cm-club-code").inputValue(), "zzzz9999", "le code reste écrit");
    await d.getByRole("button", { name: "Rejoindre : Natation de quartier", exact: true }).click();
    assert.deepEqual(await envoye(page, "titan_club_join_v1", 2), { p_code: null, p_club: "c3" });
    await fermee(page);
    await page.locator('[data-club-lien="c3"]').waitFor();
    // Créer : privé par défaut, un nom est demandé.
    await page.locator('[data-geste="club-rejoindre"]').click();
    await feuille(page).locator('[data-geste="club-creer"]').click();
    const creer = page.locator("dialog[open][data-club-creer]");
    await creer.locator("[type=submit]").click();
    assert.match(await creer.getByRole("alert").innerText(), /de 3 à 60 caractères/);
    assert.equal(await creer.getByRole("switch").isChecked(), false, "privé par défaut");
    await page.locator("#cm-club-nom").fill("Vélo du jeudi");
    await creer.locator("[type=submit]").click();
    assert.deepEqual(await envoye(page, "titan_club_create_v1"), { p_name: "Vélo du jeudi", p_description: null, p_discoverable: false });
    await fermee(page);
    await page.locator('[data-club-lien="c9"]').waitFor();
    // Quitter, après une confirmation qui nomme le club.
    await entrer(page, "c2");
    await page.locator('[data-geste="club-options"]').click();
    await feuille(page).locator('[data-geste="club-quitter"]').click();
    const oui = page.locator("dialog[open]").last();
    assert.match(await oui.innerText(), /Trail du dimanche/);
    assert.equal(await nombre(page, "titan_club_leave"), 0, "rien ne part avant le oui");
    await oui.getByRole("button", { name: "Quitter", exact: true }).last().click();
    assert.deepEqual(await envoye(page, "titan_club_leave_v1"), { p_club: "c2" });
    await page.waitForFunction(() => location.search === "?vue=clubs");
    await page.locator('[data-club-lien="c2"]').waitFor({ state: "detached" });
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("clubs : un responsable renouvelle le code et ouvre le club à la liste ; rien d'autre ne change", async () => {
  const { page, context } = await clubs("/social?vue=club&id=c1");
  try {
    await page.locator('[data-geste="club-options"]').click();
    await feuille(page).locator('[data-geste="club-code"]').click();
    const envoi = await envoye(page, "titan_club_set_v1");
    assert.deepEqual([envoi.p_club, envoi.p_new_code, envoi.p_discoverable, envoi.p_description], ["c1", true, false, "Course à pied."]);
    await feuille(page).getByText("NEUF1234", { exact: true }).waitFor();
    await feuille(page).locator('[data-club-visible="c1"]').click({ force: true });
    const second = await envoye(page, "titan_club_set_v1", 2);
    assert.deepEqual([second.p_new_code, second.p_discoverable], [false, true]);
  } finally { await context.close(); }
});

test("clubs : rien quand le drapeau est fermé, sans compte ou sans les fonctions du serveur ; l'équipe reste", async () => {
  const eteint = await clubs(undefined, { drapeaux: { "screens.clubs": false } });
  try {
    await eteint.page.waitForTimeout(300);
    assert.equal(await eteint.page.locator('[data-geste="club-rejoindre"], [data-club-lien]').count(), 0);
    assert.equal(await nombre(eteint.page, "titan_club"), 0);
    assert.equal(await eteint.page.locator("#cm-equipe").count(), 1);
    assert.deepEqual(eteint.erreurs, []);
  } finally { await eteint.context.close(); }
  const visiteur = await ouvrir(null, "/social?vue=clubs");
  try { assert.equal(await visiteur.page.locator('[data-geste^="club"], [data-club-lien]').count(), 0); } finally { await visiteur.context.close(); }
  const absent = await servi("/social?vue=clubs", { serveur: () => { const manque = () => { throw Object.assign(new Error("Could not find the function"), { code: "PGRST202" }); }; window.reponses = { titan_club_my_v1: manque, titan_club_trophy_sync_v1: manque }; } });
  try {
    await absent.page.waitForTimeout(300);
    assert.equal(await absent.page.locator('[data-geste="club-rejoindre"], [data-club-lien]').count(), 0);
    assert.doesNotMatch(await absent.page.locator("#communaute").innerText(), /Impossible de charger/);
  } finally { await absent.context.close(); }
});

test("clubs : un membre signale une annonce en privé, un motif est demandé, le merci ne nomme personne (COM-C8)", async () => {
  const { page, context, erreurs } = await clubs("/social?vue=club&id=c2");
  try {
    await page.locator('[data-club-annonce="a2"] [data-geste="club-annonce"]').click();
    assert.equal(await feuille(page).locator('[data-geste="club-annonce-retirer"]').count(), 0, "un membre ne retire rien");
    await feuille(page).locator('[data-geste="club-signaler"]').click();
    const d = page.locator("dialog[open][data-club-signaler]");
    assert.match(await d.innerText(), new RegExp(`Seule l’équipe TITAN lit ton signalement, sous ${LECTURE} heures\\.`));
    assert.equal(await d.locator(".choix.cercles").getByRole("radio", { checked: true }).count(), 0, "aucun motif d'avance : des cercles vides");
    await d.locator("[type=submit]").click();
    assert.equal(await d.getByRole("alert").innerText(), "Choisis un motif.");
    assert.equal(await nombre(page, "titan_club_report"), 0, "rien ne part sans motif");
    await d.locator('[data-choix="spam"]').click();
    await page.locator("#cm-precision").fill("Publicité");
    await d.locator("[type=submit]").click();
    assert.deepEqual(await envoye(page, "titan_club_report_v1"), { p_club: "c2", p_announcement: "a2", p_reason: "spam", p_details: "Publicité" });
    await d.waitFor({ state: "detached" });
    await fermerTout(page);
    // Le club entier se signale aussi, et l'on peut renoncer.
    await page.locator('[data-geste="club-options"]').click();
    await feuille(page).locator('[data-geste="club-signaler"]').click();
    await d.waitFor(); await d.locator("[data-fermer]").last().click(); await d.waitFor({ state: "detached" });
    assert.equal(await nombre(page, "titan_club_report"), 1);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  const mien = await clubs("/social?vue=club&id=c1");
  try {
    await mien.page.locator('[data-club-annonce="a1"] [data-geste="club-annonce"]').click();
    assert.equal(await feuille(mien.page).locator('[data-geste="club-signaler"]').count(), 0, "on ne signale pas sa propre annonce");
  } finally { await mien.context.close(); }
});

test("clubs : l'objectif de la semaine se règle par un responsable et se lit en total, jamais avec un nom", async () => {
  const { page, context, erreurs } = await clubs("/social?vue=club&id=c1");
  try {
    const bloc = page.locator('[data-club-semaine="c1"]');
    await bloc.waitFor();
    assert.match(plat(await bloc.innerText()), /4 h.*2 membres actifs/i);
    assert.doesNotMatch(await bloc.innerText(), /Alba|Basile|Chloé/);
    await bloc.locator('[data-geste="club-objectif"]').click();
    await page.locator("#cm-club-objectif").fill("30"); await feuille(page).locator("[type=submit]").click();
    assert.match(await feuille(page).getByRole("alert").innerText(), /60 à 100 000/);
    await page.locator("#cm-club-objectif").fill("600"); await feuille(page).locator("[type=submit]").click();
    assert.deepEqual(await envoye(page, "titan_club_goal_set_v1"), { p_club: "c1", p_minutes: 600 });
    await fermee(page);
    await bloc.getByRole("progressbar").waitFor();
    assert.match(plat(await bloc.innerText()), /Objectif : 10 h/);
    await page.locator('[data-geste="revenir"]').click();
    await entrer(page, "c2");
    const membre = page.locator('[data-club-semaine="c2"]');
    await membre.waitFor();
    assert.equal(await membre.locator("input, button").count(), 0, "un membre ne règle pas l'objectif");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  const petit = await servi("/social?vue=club&id=c2", { serveur: (d) => { window.reponses = { titan_club_my_v1: () => d.miens, titan_club_trophy_sync_v1: () => 0, titan_club_week_v1: () => ({ minutes: null, goal: 600, active: null, members: 2, canSet: false }) }; }, donnees: CLUBS, drapeaux: ferme });
  try {
    await petit.page.locator("[data-cache]").waitFor();
    assert.equal(await petit.page.locator('[data-club-semaine] [role="progressbar"], [data-club-semaine] .chiffre').count(), 0, "ni nombre, ni barre");
  } finally { await petit.context.close(); }
});
