// N8 : la Cordée de deux à dix personnes, son ouvrage, le Fil et ses réponses. Réseau coupé, serveur simulé qui a de la mémoire.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, envoye, fautes, fermee, fermerTout, feuille, lit, plat, releve } from "./_communaute.mjs";
import { LINA, SACHA, TROIS_AMIS, commune, cordee, ouvrage } from "./_commune.mjs";
demarrer();

const finir = async (f) => { assert.deepEqual(f.erreurs, []); await f.context.close(); };
const contenu = (page) => page.locator("#communaute");
const texte = async (page) => plat(await contenu(page).innerText());
const clic = (page, nom, role = "button") => page.getByRole(role, { name: nom, exact: typeof nom === "string" }).first().click();
/** L'écran a ses fichiers et la réponse du serveur. */
const la = (page) => page.waitForFunction(() => window.TitanProfilSportif && window.TitanCommune.lue() && document.querySelector("#communaute")?.getAttribute("aria-busy") === "false");
const ouvrir = async (...a) => { const f = await commune(...a); await la(f.page); return f; };
const gens = (n) => Array.from({ length: n }, (_, i) => ({ id: `90000000-0000-4000-8000-${String(i).padStart(12, "0")}`, name: `Membre ${i + 1}`, me: i === 0, owner: i === 0, resting: false, days: [true, false, false, false, false, false, false] }));

test("COM-01 : avec une Cordée, chaque vue tient sous 90 mots, 1,2 écran et 16 commandes, avec des cibles de 44 px", async () => {
  for (const [nom, ou] of [["Fil", "/social"], ["Défis", "/social?vue=defis"], ["Clubs", "/social?vue=clubs"]]) {
    const f = await ouvrir(ou), r = await releve(f.page);
    assert.ok(r.vus <= 90, `${nom} : ${r.vus} mots`);
    assert.ok(r.ecrans <= 1.205, `${nom} : ${r.ecrans} écran`);
    assert.ok(r.commandes <= 16, `${nom} : ${r.commandes} commandes`);
    assert.deepEqual(r.petites, [], nom);
    assert.ok(r.large <= 0, `${nom} déborde de ${r.large} px`);
    await finir(f);
  }
});

test("le Fil commence par l'ouvrage, puis la prochaine sortie, puis les partages, dans cet ordre", async () => {
  const f = await ouvrir(), t = await texte(f.page);
  const ordre = ["La salle commune du refuge", "38 pierres sur 48, Cordée du lac", "Dimanche, 9", "Course à pied, 6 km"].map((x) => t.indexOf(x));
  assert.deepEqual(ordre, [...ordre].sort((a, b) => a - b), t);
  assert.ok(ordre.every((x) => x >= 0), JSON.stringify(ordre));
  assert.doesNotMatch(t, /abonné|suggestion|populaire/i);
  await f.page.getByRole("link", { name: /La salle commune du refuge/ }).click();
  await lit(f.page, "#contenu h1", /^Cordée du lac$/);
  assert.equal(await f.page.evaluate(() => location.search), "?vue=equipe");
  await finir(f);
});

test("quatre personnes : des jours, jamais une durée ; une personne en pause se lit « Au refuge », sans point ni manque", async () => {
  const f = await ouvrir("/social?vue=equipe"), { page } = f, membres = page.locator(".cv-membres");
  const t = plat(await membres.innerText());
  assert.equal(t, "Toi 3 jours Lina Moreau 2 jours Noé Petit 3 jours Sacha Roux Au refuge");
  assert.equal(await membres.locator("li").nth(3).locator(".cv-points").count(), 0, "aucun point vide pour une personne en pause");
  assert.doesNotMatch(await texte(page), /\d (min|km)\b|\d h \d/);
  assert.match(await texte(page), /38 pierres sur 48/);
  assert.equal(await page.getByRole("progressbar", { name: "Pierres posées" }).getAttribute("aria-valuenow"), "38");
  assert.deepEqual(await fautes(page), []);
  await clic(page, /Sacha Roux/);
  assert.match(plat(await feuille(page).innerText()), /Au refuge/);
  await fermerTout(page);
  await finir(f);
});

test("une personne en pause ne montre aucun compte de jours, nulle part, même si une lecture plus ancienne en gardait un", async () => {
  // « Tes amis » a été lu avant sa pause : un jour cette semaine. La Cordée, lue après, la dit au refuge.
  const amis = TROIS_AMIS.map((a) => (a.id === SACHA ? { ...a, week_days: 1, last_active: new Date().toISOString().slice(0, 10) } : a));
  for (const [chemin, width, o] of [["/social?vue=amis", 390, {}], ["/social?vue=equipe", 1280, { amis }]]) {
    const f = await commune(chemin, { ...o, width, height: 900 }), { page } = f, rang = page.locator(`.cm-ami[data-id="${SACHA}"]`);
    await page.waitForFunction((id) => { const r = document.querySelector(`.cm-ami[data-id="${id}"]`); return r && !r.querySelector(".cm-semaine") && window.TitanProfilSportif; }, SACHA);
    assert.equal(plat(await rang.innerText()), "Sacha Roux", chemin);
    assert.equal(await rang.locator(".cm-semaine").count(), 0, "ni pastille vide");
    assert.match(plat(await page.locator(`.cm-ami[data-id="${LINA}"]`).innerText()), /^Lina Moreau 2 jours$/, "le même nombre que dans la Cordée");
    await rang.click();
    assert.doesNotMatch(plat(await feuille(page).innerText()), /\d jour|Actif|Active|semaine/i, "ni dans sa feuille");
    await fermerTout(page);
    await finir(f);
  }
});

test("ma pause se lit et se termine aussi entre deux ouvrages", async () => {
  const f = await ouvrir("/social?vue=equipe", { modele: { crew: cordee({ work: null, pausedUntil: new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10) }) } }), { page } = f;
  await page.locator("[data-ma-pause]").waitFor();
  await clic(page, /Reprendre/);
  assert.deepEqual(await envoye(page, "titan_crew_act_v1"), { p_action: "pause", p: { weeks: 0 } });
  await page.locator("[data-ma-pause]").waitFor({ state: "detached" });
  await finir(f);
});

test("à deux : on choisit l'ouvrage, l'objectif suit le nombre de personnes, et l'écran le dit avant de commencer", async () => {
  const deux = cordee({ count: 2, members: cordee().members.slice(0, 2), work: null });
  const f = await ouvrir("/social?vue=equipe", { modele: { crew: deux, outings: [], built: [] } }), { page } = f;
  await lit(page, "#communaute", /Choisissez votre ouvrage/);
  assert.match(await texte(page), /Le four à pain 2 semaines, 8 pierres/);
  await clic(page, /Le four à pain/);
  assert.match(plat(await feuille(page).innerText()), /8 pierres à poser ensemble, en 2 semaines environ/);
  await clic(page, "Commencer");
  assert.deepEqual(await envoye(page, "titan_crew_act_v1"), { p_action: "start", p: { work: "four" } });
  await fermee(page);
  await lit(page, "#communaute", /Le four à pain 0 pierre sur 8/);
  await finir(f);
});

test("à dix : tout le monde est là, on n'invite plus personne ; au-delà, le groupe garde sa discussion", async () => {
  const f = await ouvrir("/social?vue=equipe", { modele: { crew: cordee({ count: 10, members: gens(10), work: ouvrage({ goal: 120, stones: 60 }) }) } });
  assert.equal(await f.page.locator(".cv-membres li").count(), 10);
  assert.equal(await f.page.getByRole("button", { name: "Inviter", exact: true }).count(), 0);
  await finir(f);
  const g = await ouvrir("/social?vue=equipe", { modele: { built: [], crew: cordee({ count: 14, big: true, members: [], work: null }) } }), t = await texte(g.page);
  assert.match(t, /Au-delà de dix, ce groupe garde sa discussion/);
  assert.match(t, /On se retrouve dimanche au ponton/);
  assert.doesNotMatch(t, /Choisissez/);
  await finir(g);
});

test("sans ami : le Fil invite et mène à l'Aventure, Clubs explique la Cordée, rien ne tourne dans le vide", async () => {
  const vide = { amis: [], modele: { crew: null, built: [], outings: [], moments: [] } };
  const f = await ouvrir("/social", vide), t = await texte(f.page);
  assert.match(t, /Invite un ami/);
  assert.match(t, /L’Aventure Toute l’histoire se joue aussi seul/);
  assert.equal((t.match(/Inviter quelqu’un/g) || []).length, 1, "une seule invitation");
  // Un ouvrage bâti à deux, et ce qu'on fait dès la première semaine : aucune barre grise qui ressemble à une page qui charge.
  assert.match(t, /Le four à pain 2 semaines, 8 pierres À deux, chacun pose des pierres dès la première semaine/);
  assert.equal(await f.page.locator("#communaute .a-venir").count(), 0);
  await finir(f);
  const h = await commune("/social?vue=amis", vide);
  await h.page.locator("[data-a-deux]").waitFor();
  assert.match(await texte(h.page), /À deux, chacun pose des pierres/);
  assert.equal(await h.page.locator("#communaute .a-venir").count(), 0);
  await finir(h);
  const g = await ouvrir("/social?vue=clubs", vide), { page } = g;
  assert.match(await texte(page), /De deux à dix personnes construisent un ouvrage ensemble/);
  assert.doesNotMatch(await texte(page), /Proposer une sortie/);
  await clic(page, "Former une Cordée");
  await page.locator("#cv-nom").fill("Les marcheurs");
  await feuille(page).getByRole("button", { name: "Former une Cordée" }).click();
  assert.equal((await envoye(page, "titan_create_guild")).p_name, "Les marcheurs");
  await lit(page, "#contenu h1", /^Les marcheurs$/);
  await fermerTout(page);
  assert.match(await texte(page), /Invite une première personne/);
  assert.match(await texte(page), /Seul, toute l’histoire t’attend dans l’Aventure/);
  await finir(g);
});

test("une invitation se lit dans le Fil et dans Clubs ; refuser ne dit rien de plus, accepter mène à la page", async () => {
  const invites = [{ crew: "c-lac", name: "Cordée du lac", count: 3, from: { id: LINA, name: "Lina Moreau", me: false } }];
  const f = await ouvrir("/social?vue=clubs", { modele: { crew: null, built: [], invites } }), { page } = f;
  await clic(page, "Refuser");
  assert.deepEqual(await envoye(page, "titan_crew_act_v1"), { p_action: "answer", p: { crew: "c-lac", yes: false } });
  await page.locator("[data-cordee-invite]").waitFor({ state: "detached" });
  await page.evaluate((i) => { window.modele.invites = i; }, invites);
  await page.evaluate(() => window.TitanCommune.relire());
  await clic(page, "Rejoindre");
  await lit(page, "#contenu h1", /^Cordée du lac$/);
  assert.deepEqual((await envoye(page, "titan_crew_act_v1", 2)).p, { crew: "c-lac", yes: true });
  await finir(f);
});
