// N8 : les trois défis, le profil sportif, la régularité et les avis sur téléphone. Réseau coupé, serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, envoye, fermee, fermerTout, feuille, lit, nombre, plat } from "./_communaute.mjs";
import { LINA, MOI, NOE, commune, defi, jour, membre } from "./_commune.mjs";
demarrer();

const finir = async (f) => { assert.deepEqual(f.erreurs, []); await f.context.close(); };
const texte = async (page) => plat(await page.locator("#communaute").innerText());
const clic = (page, nom, role = "button") => page.getByRole(role, { name: nom, exact: typeof nom === "string" }).first().click();
const la = (page) => page.waitForFunction(() => window.TitanProfilSportif && window.TitanCommune && document.querySelector("#communaute")?.getAttribute("aria-busy") === "false");
const ouvrir = async (...a) => { const f = await commune(...a); await la(f.page); return f; };

test("trois formats de défi, une à quatre semaines ; à deux, la montagne montre les deux versants", async () => {
  const f = await ouvrir("/social?vue=defis", { modele: { defis: [defi()] } }), { page } = f;
  assert.equal(await page.locator(".cv-versants polyline.moi").count(), 1);
  assert.match(await texte(page), /3 jours actifs par semaine.*Toi 4 jours sur 6 Lina Moreau 3 jours sur 6/);
  assert.doesNotMatch(await texte(page), /Objectif mondial|Quête commune/i);
  await clic(page, /^Jours actifs/);
  assert.deepEqual((await feuille(page).getByRole("group", { name: /Jours actifs/ }).getByRole("button").allInnerTexts()).map(plat), ["1", "2", "3", "4", "5"], "cinq jours au plus");
  assert.deepEqual((await feuille(page).getByRole("group", { name: "Durée" }).getByRole("button").allInnerTexts()).map(plat), ["1 semaine", "2 semaines", "3 semaines", "4 semaines"]);
  await clic(page, "Envoyer le défi");
  await lit(page, "dialog[open] [data-erreur]", /\S/);
  assert.equal(await nombre(page, "titan_defi_create_v1"), 0);
  await feuille(page).getByRole("button", { name: "Noé Petit" }).click();
  await clic(page, "Envoyer le défi");
  assert.deepEqual((await envoye(page, "titan_defi_create_v1")).p, { format: "jours", weeks: 2, friends: [NOE], days: 3 });
  await fermee(page);
  await finir(f);
});

test("dans un défi en cours, une personne en pause est là sans aucun compte", async () => {
  const caches = (m, resting) => ({ id: m.id, name: m.name, me: false, status: "joined", hidden: true, resting });
  const a = defi(), b = defi({ id: "77777777-7777-4777-8777-777777777777", members: [...defi().members, caches({ id: NOE, name: "Noé Petit" }, false)] });
  a.members[1] = caches(a.members[1], true);
  const f = await ouvrir("/social?vue=defis", { modele: { defis: [a, b] } }), { page } = f;
  assert.equal(await page.locator(".cv-versants polyline.autre, .cv-versants circle.autre").count(), 0, "ni sentier fait, ni place");
  assert.match(await texte(page), /Toi 4 jours sur 6 Lina Moreau Au refuge/);
  const ligne = page.locator(`.cm-liste [data-geste="dc-ouvrir"][data-id="${b.id}"]`);
  assert.match(plat(await ligne.innerText()), /4 jours sur 6\. Encore \d+ jours\.$/, "ce que j'ai fait, puis le temps qui reste, en toutes lettres");
  await ligne.click();
  const noe = page.locator("dialog[open] .cm-part", { hasText: "Noé Petit" });
  assert.equal(plat(await noe.innerText()), "Noé Petit", "hors de ma Cordée, sa pause ne se dit pas non plus");
  assert.equal(await noe.getByRole("progressbar").count(), 0);
  await fermerTout(page);
  await finir(f);
});

test("l'épreuve de l'Atlas n'est proposée que si l'Atlas est ouvert", async () => {
  for (const [ouvert, n] of [[false, 2], [true, 3]]) {
    const f = await ouvrir("/social?vue=defis", { drapeaux: { "screens.atlas": ouvert } });
    assert.equal(await f.page.locator('[data-geste="dc-nouveau"]').count(), n);
    await finir(f);
  }
});

test("« Laisser en défi », depuis l'Atlas : la feuille s'ouvre une fois, sur cette épreuve ; sans relation, rien ne s'ouvre", async () => {
  const f = await ouvrir("/social?vue=defis&epreuve=cerf", { drapeaux: { "screens.atlas": true } }), { page } = f;
  await page.locator('[data-defi-nouveau="epreuve"]').waitFor();
  assert.equal(await page.evaluate(() => location.search), "?vue=defis");
  assert.equal(await feuille(page).locator('[data-geste="dc-epreuve"][aria-pressed="true"]').getAttribute("data-id"), "cerf");
  await feuille(page).getByRole("button", { name: "Lina Moreau" }).click();
  await clic(page, "Envoyer le défi");
  assert.deepEqual((await envoye(page, "titan_defi_create_v1")).p, { format: "epreuve", weeks: 1, friends: [LINA], trial: "cerf" });
  await fermee(page);
  assert.equal(await page.locator('[data-defi-nouveau]').count(), 0);
  await finir(f);
  const seul = await ouvrir("/social?vue=defis&epreuve=cerf", { amis: [], drapeaux: { "screens.atlas": true } });
  assert.equal(await seul.page.locator("dialog[open]").count(), 0);
  await finir(seul);
});

test("un défi reçu attend un accord ; un même parcours ne montre le temps que si on le veut", async () => {
  const recu = defi({ mine: false, me: "invited", from: { id: LINA, name: "Lina Moreau", me: false }, members: [membre(LINA, "Lina Moreau", 1), membre(MOI, "Camille", 0, { status: "invited" })] });
  const f = await ouvrir("/social?vue=defis", { modele: { defis: [recu] } });
  await clic(f.page, "Relever");
  assert.deepEqual(await envoye(f.page, "titan_challenge_respond"), { p_id: recu.id, p_action: "join" });
  await finir(f);
  const parcours = defi({ format: "parcours", target: null, sport: "running", distanceM: 8200, members: [membre(MOI, "Camille", 0), membre(LINA, "Lina Moreau", 0, { day: jour(-1).slice(0, 10) })] });
  const g = await ouvrir("/social?vue=defis", { modele: { defis: [parcours] } }), { page } = g;
  await page.evaluate((date) => { window.state.history.unshift({ id: "77777777-0000-4000-8000-000000000002", sport: "running", date, duration: 44, syncStatus: "confirmed" }); }, jour(-0.5));
  await clic(page, /Même parcours|8,2 km/);
  assert.match(plat(await feuille(page).innerText()), /Lina Moreau (C’est )?fait/i);
  assert.doesNotMatch(plat(await feuille(page).innerText()), /Lina Moreau.*\d+ min/);
  await feuille(page).locator('[data-geste="dc-associer"]').first().click();
  assert.deepEqual((await envoye(page, "titan_defi_result_v1")).p, { log: "77777777-0000-4000-8000-000000000002", showTime: false });
  await fermerTout(page);
  await finir(g);
});

test("« Terminés » garde les résultats de la quête commune et de l'objectif mondial, en lecture seule", async () => {
  const f = await ouvrir("/social?vue=defis"), { page } = f;
  await clic(page, "Terminés");
  await lit(page, "[data-archives]", /Avec tout TITAN/);
  assert.equal(await page.locator("[data-archives] button").count(), 0);
  await fermerTout(page);
  await finir(f);
});

test("le profil sportif est privé au départ ; la région s'écrit, elle ne se localise pas", async () => {
  const f = await ouvrir("/social?vue=amis"), { page } = f;
  await clic(page, "Options"); await clic(page, "Ton profil sportif");
  const visible = feuille(page).getByRole("switch", { name: /Visible par tes relations/ });
  assert.equal(await visible.isChecked(), false);
  await page.locator("[name=region]").fill("Haute-Savoie");
  await feuille(page).getByRole("button", { name: "Vélo", exact: true }).click();
  assert.equal(await page.locator("[name=region]").inputValue(), "Haute-Savoie");
  await clic(page, "Régulier");
  await clic(page, "Enregistrer");
  const { p } = await envoye(page, "titan_sport_profile_save_v1");
  assert.deepEqual({ sports: p.sports, level: p.level, area: p.area, visible: p.visible, regularity: p.regularity }, { sports: ["cycling"], level: "regulier", area: "Haute-Savoie", visible: false, regularity: false });
  await fermerTout(page);
  await finir(f);
});

test("la régularité se compare d'abord avec soi, et avec les autres seulement si on participe", async () => {
  const f = await ouvrir("/social?vue=amis"), { page } = f;
  await page.locator("#communaute").getByText("Régularité", { exact: true }).click();
  await lit(page, "#communaute", /13 jours ces quatre semaines 11 jours les quatre semaines d’avant/);
  assert.doesNotMatch(await texte(page), /Lina Moreau \d+ jours|1er|2e/);
  await clic(page, "Participer");
  assert.equal((await envoye(page, "titan_sport_profile_save_v1")).p.regularity, true);
  await lit(page, "#communaute", /Lina Moreau/);
  await finir(f);
});

test("les avis sur téléphone : cinq motifs, un par jour au départ, rien la nuit", async () => {
  const f = await ouvrir("/social?vue=amis"), { page } = f;
  await clic(page, "Options"); await clic(page, "Avis sur ton téléphone");
  await feuille(page).getByRole("switch").first().waitFor();
  assert.equal(await feuille(page).getByRole("switch").count(), 5);
  assert.match(plat(await feuille(page).innerText()), /Jamais entre 21 h et 8 h/);
  await feuille(page).getByRole("switch", { name: /Sorties/ }).click();
  const { p } = await envoye(page, "titan_notice_prefs_v1", 2);
  assert.deepEqual([p.sortie, p.reponse, p.invitation, p.coach, p.ouvrage, p.perDay], [false, true, true, true, true, 1], "un seul motif change");
  await fermerTout(page);
  await finir(f);
});

test("un duo commencé avant la Cordée reste devant jusqu'à sa fin, même si un nouveau défi à deux existe ou si une demande attend", async () => {
  const duo = { status: "active", id: "b1", role: "inviter", partner: { id: LINA, name: "Lina Moreau" }, daysLeft: 4, target: 12, myDays: 7, partnerDays: 5, together: 12, nudgedToday: false, nudgesReceived: 0 };
  const attente = defi({ id: "77777777-7777-4777-8777-777777777777", mine: false, me: "invited", from: { id: NOE, name: "Noé Petit", me: false }, members: [membre(MOI, "Camille", 0, { status: "invited" }), membre(NOE, "Noé Petit", 1)] });
  for (const defis of [[defi()], [defi(), attente], []]) {
    const f = await ouvrir("/social?vue=defis", { modele: { defis }, drapeaux: { "screens.buddy": true }, changer: (d) => { d.rpc.titan_buddy_v1 = duo; } }), { page } = f;
    await page.locator('[data-geste="duo-ouvrir"]').first().waitFor();
    assert.equal(await page.locator('[data-geste="duo-ouvrir"]').count(), 1);
    // Le nouveau défi se lit alors dans la liste : une seule chose passe devant.
    assert.equal(await page.locator(".cv-versants").count(), 0);
    if (defis.length) assert.match(await texte(page), /3 jours actifs par semaine/);
    await finir(f);
  }
});
