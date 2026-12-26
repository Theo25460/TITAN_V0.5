// L4 — Le Planning (PLA-01 à PLA-04, PLA-06, PLA-07, PLA-12, NAV-17), dans la vraie page : sept jours sur le premier écran, prévu et fait
// sur la même ligne, prévoir en quatre touchers, « Déplacée ? », le bilan du lundi, le mois sur ordinateur.
// Reprend les protections de week-plan, week-review, week-focus et weekly-detail : une séance comptée une seule fois, le carnet jamais
// changé, la semaine en cours gardée quand la répétition change, le fuseau, un choix fait sur un autre appareil, l'annulation.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { carnetLocal, feuille, fermee, focus, images, jusqua, plat, poser, texte } from "./_carnet.mjs";
import { demarrer, ouvrir as ouvrirCompte, releve } from "./_progres.mjs";
const require = createRequire(import.meta.url);
for (const m of ["format.js", "../training-store.js", "sports-catalog.js", "sports.js"]) require(`../../js/core/${m}`);
globalThis.TitanSports.ensure();
const W = require("../../js/core/week-plan.js"), B = require("../../js/core/training-block.js");
const lire = (nom) => JSON.parse(readFileSync(new URL(`../fixtures/${nom}`, import.meta.url), "utf8"));
const SEMAINE = lire("week-plan-v172.json"), BILAN = lire("week-review-v173.json");
const { ouvrir } = carnetLocal();
demarrer();
const seances = (...ids) => SEMAINE.logs.filter((l) => ids.includes(l.id));
const jour = (page, k) => page.locator(`.pl-jour[data-jour="${k}"]`);
const carnet = (page) => page.evaluate(() => JSON.stringify(window.state.history));
const planning = (page) => page.evaluate(() => window.state.user.schedule);
/** La semaine : ce qui se voit (« 16–22 novembre »), puis ce que le lecteur d'écran entend (« du 16 au 22 novembre »). */
const titres = (page) => page.locator("#pl-titre").evaluate((e) => { const mots = (x) => (x?.textContent || "").replace(/\s+/g, " ").trim(); return [mots(e.querySelector("[aria-hidden]")), mots(e.querySelector("[aria-hidden] + .hors-ecran"))]; });
/** Samedi 21 novembre 2026, 11 h à Paris. */
const semaine = (logs, plus = {}) => ouvrir("/prevoir", { logs, schedule: SEMAINE.type, ...plus });

test("PLA-01, PLA-03 : sept jours sur le premier écran, prévu et fait sur la même ligne, le programme et l'objectif en deux lignes", async () => {
  const { page, context, erreurs } = await semaine(seances("gym-thu", "run-prev"));
  try {
    assert.equal(await page.locator(".pl-jour").count(), 7);
    const dernier = await jour(page, "2026-11-22").boundingBox(), barre = await page.locator(".asc-tabbar").boundingBox();
    assert.ok(dernier.y + dernier.height <= barre.y, "dimanche tient au-dessus de la barre");
    assert.deepEqual(await titres(page), ["16–22 novembre", "du 16 au 22 novembre"]);
    assert.equal(await page.getByRole("heading", { name: "du 16 au 22 novembre", exact: true }).count(), 1);
    assert.match(await texte(page.locator(".pl-barre")), /1 sur 3 1 sur 3 faites/);
    // Mardi : prévu, pas fait. Il est gris et ne dit aucun reproche ; jeudi : fait, avec ses mesures ; samedi : aujourd'hui, avec « Démarrer ».
    assert.equal(await texte(jour(page, "2026-11-17").locator("[data-manquee] .t-ligne")), "Footing");
    assert.doesNotMatch(await texte(page.locator("#prevoir")), /écart|manqué|raté|retard|0 séance/i);
    assert.match(await texte(jour(page, "2026-11-19").locator("a.faite")), /Musculation.*55 min/);
    assert.equal(await jour(page, "2026-11-21").getAttribute("aria-current"), "date");
    assert.equal(await jour(page, "2026-11-21").getByRole("link", { name: /Démarrer/ }).count(), 1);
    // Un jour passé sans séance ne se prévoit plus ; un jour à venir, si.
    assert.equal(await jour(page, "2026-11-18").locator("button").count(), 0);
    assert.equal(await jour(page, "2026-11-22").getByRole("button", { name: "Prévoir une séance dimanche 22 novembre" }).count(), 1);
    assert.equal(await page.locator('[data-partie="bas"] .lig').count(), 2);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("L10 : une semaine de neuf séances dont une du coach, trois objectifs : 90 mots au plus ; le sport ne se lit pas deux fois", async () => {
  const { page, context, erreurs } = await ouvrirCompte("regulier", "/prevoir", { now: new Date("2026-12-24T12:00:00+01:00") });
  try {
    await page.locator('[data-partie="bas"] [data-objectif]').waitFor();
    // Un appareil neuf demande une fois s'il y a un coach, après l'affichage de la semaine : sa séance arrive juste après le reste.
    await page.locator("[data-du-coach]").waitFor();
    assert.deepEqual([await page.locator(".pl-seance:not([data-du-coach])").count(), await page.locator("[data-du-coach]").count()], [8, 1]);
    const r = await releve(page);
    assert.ok(r.vus <= 90, `${r.vus} mots`);
    // Écarts acceptés, avec neuf lignes pour sept jours : 1,24 écran pour 1,2, et 18 commandes pour 14. Chaque séance s'ouvre, chaque jour
    // libre garde son « + », et « Nouvel objectif » et « Nouveau programme » se touchent sans passer par un menu.
    assert.ok(r.ecrans <= 1.25, `${r.ecrans} écrans`);
    assert.ok(r.commandes <= 18, `${r.commandes} commandes`);
    assert.deepEqual([r.petites, r.large], [[], 0]);
    // « Sortie longue » : l'icône montre la course, la ligne donne la durée ; le lecteur d'écran entend toujours le sport.
    const longue = page.locator("[data-seance]").filter({ hasText: "Sortie longue" });
    assert.equal(await texte(longue.locator(".t-secondaire")), "1 h 20");
    assert.match(plat(await longue.textContent()), /, course à pied, prévue$/);
    // La rangée de l'objectif ouvre la liste quand il y en a plusieurs, et le dit.
    const but = page.locator('[data-partie="bas"] [data-objectif]');
    assert.match(await but.getAttribute("aria-label"), /, 2 autres objectifs$/);
    await but.tap();
    await page.waitForURL(/\/objectifs$/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("L10 : une séance faite montre une seule mesure ; un toucher ouvre sa fiche, qui garde la durée", async () => {
  const { page, context, erreurs } = await ouvrirCompte("regulier", "/prevoir", { now: new Date("2026-12-24T12:00:00+01:00") });
  try {
    const course = page.locator("a.pl-seance.faite").filter({ hasText: "Course à pied" }).first();
    assert.match(await texte(course.locator(".t-secondaire")), /^[\d,]+ km$/);
    const duree = await page.evaluate((id) => { const l = window.state.history.find((x) => window.TitanWeekPlan.sessionId(x) === id); return window.TitanFormat.duration(window.TitanProgress.minutesOf(l).minutes); }, await course.getAttribute("data-open"));
    await course.tap();
    await page.waitForURL(/\/journal\?session=/);
    await page.locator("main").getByText("Durée", { exact: true }).first().waitFor();
    assert.ok(plat(await page.locator("main").innerText()).includes(plat(duree)), `la fiche montre ${duree}`);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("À 320 px de large : les sept jours, le mois et la feuille « Prévoir » tiennent sans défiler de côté", async () => {
  const { page, context, erreurs } = await semaine(seances("gym-thu", "run-prev"), { width: 320 });
  try {
    const large = () => page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll("dialog[open]")].map(d => d.scrollWidth - d.clientWidth)));
    assert.equal(await page.locator(".pl-jour").count(), 7);
    assert.equal(await page.locator(".pl-jour[aria-current=date]").count(), 1);
    assert.equal(await large(), 0);
    const nom = await page.locator(".pl-jour[aria-current=date] .pl-quoi").boundingBox(), bouton = await page.locator(".pl-jour[aria-current=date]").getByRole("link", { name: /Démarrer/ }).boundingBox();
    assert.ok(bouton.y >= nom.y + nom.height, "« Démarrer » passe sous le nom, qui garde ses mots entiers");
    await page.evaluate(() => { window.state.user.favoriteSports = ["yoga"]; });
    await page.locator("[data-prevoir]").first().tap();
    await feuille(page).waitFor();
    assert.match(await texte(feuille(page).getByRole("radio").first()), /Yoga/, "le favori choisi dans « Mes sports » vient en premier");
    assert.equal(await large(), 0);
    await page.keyboard.press("Escape");
    await fermee(page);
    // Une autre semaine, puis un autre mois : la date garde sa place à côté de « Aujourd'hui » et des flèches.
    for (const vue of ["semaine", "mois"]) {
      if (vue === "mois") await page.locator('[data-vers="mois"]').first().tap();
      await page.locator('.pl-fleches [data-sens="1"]').tap();
      const libre = await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector("#pl-titre [aria-hidden]") || document.querySelector("#pl-titre")); const d = [...r.getClientRects()]; return [...document.querySelectorAll(".pl-barre button")].every((b) => { const x = b.getBoundingClientRect(); return d.every((l) => l.right <= x.left || l.left >= x.right || l.bottom <= x.top || l.top >= x.bottom); }); });
      assert.equal(await page.locator("[data-ici]").count(), 1);
      assert.equal(libre, true, `${vue} : la date et les boutons ne se touchent pas`);
      assert.equal(await large(), 0);
    }
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PLA-04 : sans rien, sept jours, un bouton et trois programmes prêts, sur un seul écran", async () => {
  const { page, context, erreurs } = await ouvrir("/prevoir");
  try {
    assert.equal(await page.locator(".pl-jour").count(), 7);
    assert.equal(await page.locator("#prevoir .bt:not(.discret):not(.txt)").filter({ hasText: "Prévoir une séance" }).count(), 1);
    assert.deepEqual(await page.locator('[data-partie="bas"] .lig .t-ligne').allInnerTexts().then((x) => x.map(plat)), ["Préparer une sortie longue", "Tenir un rythme", "Reprendre en douceur", "Nouvel objectif"]);
    const dernier = await page.locator('[data-partie="bas"] .lig').last().boundingBox(), barre = await page.locator(".asc-tabbar").boundingBox();
    assert.ok(dernier.y + dernier.height <= barre.y, "tout tient sans défiler");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("le bouton + du haut ouvre tout de suite « Prévoir une séance », sur le premier jour libre ; fermer lui rend le clavier", async () => {
  const { page, context, erreurs } = await semaine(seances("gym-thu"));
  try {
    const plus = page.locator(".pl-tete").getByRole("button", { name: "Prévoir une séance", exact: true });
    await plus.tap();
    assert.match(await texte(feuille(page).getByRole("heading").first()), /^Dimanche 22 novembre$/);
    assert.equal(await page.locator("dialog[open]").count(), 1);
    await page.keyboard.press("Escape");
    await fermee(page);
    assert.equal(await focus(plus), true);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PLA-02 : prévoir une séance du jour prend quatre touchers depuis l'Accueil", async () => {
  const { page, context, erreurs } = await ouvrir("/aujourdhui", { now: "2026-11-18T09:00:00.000Z", logs: seances("run-prev", "swim-prev") });
  try {
    let touchers = 0;
    const toucher = async (lieu) => { touchers++; await lieu.tap(); };
    await toucher(page.locator('a[href^="/prevoir"]:visible').first());
    await page.locator(".pl-jour").first().waitFor();
    await toucher(jour(page, "2026-11-20").locator("[data-prevoir]"));
    await toucher(feuille(page).getByRole("radio", { name: "Course", exact: true }));
    await toucher(feuille(page).locator("[data-poser]"));
    await fermee(page);
    assert.equal(touchers, 4);
    assert.match(await jusqua(jour(page, "2026-11-20"), /Course/), /Course à pied/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("prévoir pour une seule fois ne change pas les autres semaines ; « Chaque semaine » commence le lundi suivant si la semaine est déjà entamée", async () => {
  const { page, context, erreurs } = await semaine(seances("gym-thu"), { now: "2026-11-18T09:00:00.000Z" });
  try {
    const avant = await carnet(page);
    await jour(page, "2026-11-20").locator("[data-prevoir]").tap();
    await feuille(page).getByRole("radio", { name: "Natation", exact: true }).tap();
    await feuille(page).getByRole("button", { name: "30 min", exact: true }).tap();
    assert.equal(await texte(feuille(page).locator("[data-poser]")), "Prévoir 30 min de natation");
    await feuille(page).locator("[data-poser]").tap();
    await fermee(page);
    assert.match(await jusqua(jour(page, "2026-11-20"), /Natation/), /Natation 30 min/);
    const s = await planning(page);
    assert.equal(s.friday?.sport ?? null, null, "la répétition ne change pas");
    assert.equal(W.reference(s, "2026-11-23", { current: "2026-11-16" }).days[4]?.sport ?? null, null);
    // Le mardi de chaque semaine devient de la natation : cette semaine garde sa course.
    await page.locator('.pl-fleches [data-sens="1"]').tap();
    await jour(page, "2026-11-24").locator("[data-seance]").tap();
    await feuille(page).getByRole("radio", { name: "Natation", exact: true }).tap();
    assert.equal(await feuille(page).getByRole("switch", { name: /chaque semaine/i }).isChecked(), true);
    await feuille(page).locator("[data-poser]").tap();
    await fermee(page);
    assert.match(await jusqua(jour(page, "2026-11-24"), /natation/i), /natation/i);
    const t = await planning(page);
    assert.equal(W.reference(t, "2026-11-30", { current: "2026-11-16" }).days[1].sport, "swimming");
    assert.equal(W.reference(t, "2026-11-16", { current: "2026-11-16" }).days[1].sport, "running", "la semaine en cours garde sa séance");
    assert.equal(await carnet(page), avant, "le carnet n'a pas changé");
    // Tout reste après un rechargement.
    await page.reload();
    await page.locator(".pl-jour").first().waitFor();
    assert.match(await jusqua(jour(page, "2026-11-24"), /natation/i), /natation/i, "la même semaine se rouvre");
    await page.locator("[data-ici]").tap();
    assert.match(await jusqua(jour(page, "2026-11-20"), /Natation/), /Natation 30 min/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PLA-06 : « Déplacée ? » relie une autre séance, qui compte une seule fois et garde ses mesures", async () => {
  const { page, context, erreurs } = await semaine(seances("ride-thu"));
  try {
    const avant = await carnet(page);
    await page.locator('[data-manquee="2026-11-16/1"]').tap();
    const d = feuille(page);
    assert.equal(await texte(d.locator("h2")), "Déplacée ?");
    assert.deepEqual(await d.locator(".feuille-pied button").allInnerTexts().then((x) => x.map(plat)), ["Reporter", "Ignorer"]);
    await d.locator('[data-relier="ride-thu"]').tap();
    await fermee(page);
    await page.waitForFunction(() => !document.querySelector('[data-manquee="2026-11-16/1"]'));
    const decision = (await planning(page)).weeks["2026-11-16"].occ["2026-11-16/1"];
    assert.deepEqual({ kind: decision.kind, session: decision.session }, { kind: "link", session: "ride-thu" });
    assert.equal(await page.locator('[data-open="ride-thu"]').count(), 1, "la sortie se montre une fois");
    assert.match(await texte(page.locator('[data-open="ride-thu"]')), /31,4 km/);
    assert.equal(await page.locator('[data-open="ride-thu"]').getAttribute("href"), "/journal?session=ride-thu");
    assert.equal(await carnet(page), avant, "la séance du carnet n'est pas modifiée");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PLA-06 : deux séances possibles, la personne choisit ; l'autre reste une séance en plus", async () => {
  const { page, context, erreurs } = await semaine(seances("run-tue-am", "run-tue-pm"));
  try {
    await page.locator('[data-manquee="2026-11-16/1"]').tap();
    assert.equal(await feuille(page).locator("[data-relier]").count(), 2);
    await feuille(page).locator('[data-relier="run-tue-pm"]').tap();
    await fermee(page);
    await page.waitForFunction(() => !document.querySelector('[data-manquee="2026-11-16/1"]'));
    assert.deepEqual(await jour(page, "2026-11-17").locator("[data-open]").evaluateAll((els) => els.map((e) => e.dataset.open).sort()), ["run-tue-am", "run-tue-pm"]);
    const v = await page.evaluate(() => { const p = window.TitanData.weekPlan(new Date("2026-11-17T12:00:00")); return { lie: p.occurrences[0].link?.session, plus: p.extra.map((e) => e.id) }; });
    assert.deepEqual(v, { lie: "run-tue-pm", plus: ["run-tue-am"] });
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PLA-06 : « Reporter » propose un jour à venir ; « Ignorer » retire ; fermer n'écrit rien", async () => {
  const { page, context, erreurs } = await semaine([]);
  try {
    const avant = JSON.stringify(await planning(page));
    await page.locator('[data-manquee="2026-11-16/1"]').tap();
    await page.keyboard.press("Escape");
    await fermee(page);
    assert.equal(JSON.stringify(await planning(page)), avant, "fermer ne change rien");
    await page.locator('[data-manquee="2026-11-16/1"]').tap();
    await feuille(page).locator("[data-reporter]").tap();
    await feuille(page).locator("#pv-jour").waitFor();
    assert.equal(await feuille(page).locator("#pv-jour").inputValue(), "2026-11-21");
    await feuille(page).locator("#pv-jour").fill("2026-11-22");
    await feuille(page).locator("[data-poser]").tap();
    await fermee(page);
    assert.match(await jusqua(jour(page, "2026-11-22"), /Footing/), /Footing/);
    assert.equal(await page.locator('.pl-jour[data-jour="2026-11-17"] [data-manquee]').count(), 0);
    await page.locator('[data-manquee="2026-11-16/3"]').tap();
    await feuille(page).locator("[data-ignorer]").tap();
    await fermee(page);
    await page.waitForFunction(() => !document.querySelector('[data-manquee="2026-11-16/3"]'));
    assert.equal(W.reference(await planning(page), "2026-11-23", { current: "2026-11-16" }).days[3].sport, "muscu_gym", "les autres semaines gardent leur jeudi");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("retirer une séance de chaque semaine demande laquelle : cette fois, ou toutes", async () => {
  const { page, context, erreurs } = await semaine(seances("gym-thu"));
  try {
    await page.locator('.pl-fleches [data-sens="1"]').tap();
    await jour(page, "2026-11-24").locator("[data-seance]").tap();
    await feuille(page).locator("[data-retirer]").tap();
    await page.getByRole("radio", { name: "Cette fois seulement" }).tap();
    await fermee(page);
    assert.match(await jusqua(jour(page, "2026-11-24"), /Repos/), /Repos/);
    assert.equal(W.reference(await planning(page), "2026-11-30", { current: "2026-11-16" }).days[1].sport, "running");
    await jour(page, "2026-11-26").locator("[data-seance]").tap();
    await feuille(page).locator("[data-retirer]").tap();
    await page.getByRole("radio", { name: "Chaque jeudi" }).tap();
    await fermee(page);
    assert.match(await jusqua(jour(page, "2026-11-26"), /Repos/), /Repos/);
    assert.equal(W.reference(await planning(page), "2026-11-30", { current: "2026-11-16" }).days[3]?.sport ?? null, null);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("chaque semaine, un jour déjà pris : la séance habituelle est nommée ; la remplacer, ou prévoir une seule fois", async () => {
  const { page, context, erreurs } = await semaine(seances("gym-thu"));
  try {
    const sports = async (k) => W.week(await planning(page), [], { week: W.weekOf(k), today: "2026-11-21", zone: null }).occurrences.filter((o) => o.effective?.day === k).map((o) => o.effective.sport).sort();
    const remplir = async () => {
      await jour(page, "2026-11-27").locator("[data-prevoir]").tap();
      const d = feuille(page);
      await d.locator("#pv-jour").fill("2026-11-26");
      await d.getByRole("radio", { name: "Natation", exact: true }).tap();
      await d.getByRole("switch", { name: /chaque semaine/i }).tap();
      await d.locator("[data-poser]").tap();
    };
    await page.locator('.pl-fleches [data-sens="1"]').tap();
    const avant = JSON.stringify(await planning(page));
    await remplir();
    await page.getByRole("heading", { name: /Chaque jeudi, c’est déjà/ }).waitFor();
    assert.equal(JSON.stringify(await planning(page)), avant, "rien ne s'écrit avant la réponse");
    await page.getByRole("radio", { name: "Prévoir une seule fois" }).tap();
    await fermee(page);
    assert.deepEqual(await sports("2026-11-26"), ["muscu_gym", "swimming"]);
    assert.deepEqual(await sports("2026-12-03"), ["muscu_gym"]);
    await remplir();
    await page.getByRole("radio", { name: "Remplacer chaque jeudi" }).tap();
    await fermee(page);
    assert.deepEqual(await sports("2026-12-03"), ["swimming"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une semaine de programme ne propose pas « Répéter chaque semaine » ; ailleurs, la phrase prévient", async () => {
  const days = [null, { sport: "running", minutes: 40, note: "" }, null, null, null, null, null];
  const { schedule } = B.create({}, { title: "Tenir", start: "2026-11-23", weeks: [0, 1, 2].map(() => ({ days })), intent: "" }, { today: "2026-11-21", at: "2026-11-21T09:00:00.000Z", logs: [], pauses: [], zone: "Europe/Paris" });
  const { page, context, erreurs } = await semaine([], { schedule });
  try {
    const repeter = () => feuille(page).getByRole("switch", { name: /chaque semaine/i });
    await jour(page, "2026-11-22").locator("[data-prevoir]").tap();
    assert.equal(await repeter().count(), 1);
    // Le jour choisi entre dans le programme : la question s'en va ; il en sort : elle revient.
    await feuille(page).locator("#pv-jour").fill("2026-11-26");
    assert.equal(await repeter().count(), 0);
    await feuille(page).locator("#pv-jour").fill("2026-11-22");
    await repeter().tap();
    await feuille(page).locator("[data-poser]").tap();
    await fermee(page);
    assert.match(await jusqua(page.locator(".messages"), /programme/), /Prévue chaque dimanche, sauf pendant ton programme/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("« Annuler », juste après : la séance retirée, ignorée ou reliée retrouve ce qu'elle avait", async () => {
  const { page, context, erreurs } = await semaine(seances("ride-thu"));
  try {
    const annuler = async () => { await page.locator(".messages").getByRole("button", { name: "Annuler" }).tap(); await page.waitForFunction(() => document.querySelector('[data-manquee="2026-11-16/1"]')); };
    await page.locator('[data-manquee="2026-11-16/1"]').tap();
    await feuille(page).locator("[data-ignorer]").tap();
    await fermee(page);
    await annuler();
    await page.locator('[data-manquee="2026-11-16/1"]').tap();
    await feuille(page).locator('[data-relier="ride-thu"]').tap();
    await fermee(page);
    await annuler();
    await page.locator('.pl-fleches [data-sens="1"]').tap();
    await jour(page, "2026-11-24").locator("[data-seance]").tap();
    await feuille(page).locator("[data-retirer]").tap();
    await page.getByRole("radio", { name: "Cette fois seulement" }).tap();
    await fermee(page);
    assert.match(await jusqua(jour(page, "2026-11-24"), /Repos/), /Repos/);
    await page.locator(".messages").getByRole("button", { name: "Annuler" }).last().tap();
    assert.match(await jusqua(jour(page, "2026-11-24"), /Footing/), /Footing/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("le fuseau : lue à New York, une course de 23 h 40 à Paris le mardi reste au mardi", async () => {
  const { page, context, erreurs } = await semaine(seances("run-tue-late"), { zone: "America/New_York", now: "2026-11-21T15:00:00.000Z" });
  try {
    assert.equal(await jour(page, "2026-11-17").locator('[data-open="run-tue-late"]').count(), 1);
    assert.equal(await page.locator('[data-manquee="2026-11-16/1"]').count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un choix fait sur le téléphone arrive avec le profil et rejoint celui fait ici", async () => {
  const { page, context, erreurs } = await semaine(seances("run-thu"));
  try {
    await page.locator('[data-manquee="2026-11-16/1"]').tap();
    await feuille(page).locator('[data-relier="run-thu"]').tap();
    await fermee(page);
    await page.evaluate((type) => {
      const W = window.TitanWeekPlan, loin = W.decide(JSON.parse(JSON.stringify(type)), "2026-11-16/5", { kind: "skip" }, { today: "2026-11-21", at: "2026-11-21T10:30:00.000Z" });
      window.state.user.schedule = W.merge(window.state.user.schedule, loin);
      window.dispatchEvent(new Event("titan:history-updated"));
    }, SEMAINE.type);
    await jusqua(jour(page, "2026-11-21"), /Repos/);
    assert.equal(await page.locator('[data-manquee="2026-11-16/1"]').count(), 0);
    assert.equal(await page.locator('[data-seance="2026-11-16/5"]').count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("changer de semaine : l'adresse suit, vingt-cinq semaines au plus, une semaine non chargée le dit, une semaine en pause aussi", async () => {
  const { page, context, erreurs } = await semaine(seances("gym-thu", "run-prev", "swim-prev"));
  try {
    await page.locator('.pl-fleches [data-sens="-1"]').press("Enter");
    await jusqua(page.locator("#pl-titre"), /^9–15/);
    assert.deepEqual(await titres(page), ["9–15 novembre", "du 9 au 15 novembre"]);
    assert.equal(new URL(page.url()).search, "?semaine=1");
    assert.equal(await focus(page.locator('.pl-fleches [data-sens="-1"]')), true, "le clavier reste sur la flèche");
    assert.equal(await page.locator("[data-annonce]").textContent().then(plat), "du 9 au 15 novembre", "le lecteur d'écran entend la semaine");
    assert.equal(await page.locator('[data-open="run-prev"]').count(), 1);
    assert.equal(await page.locator('[data-open="swim-prev"]').count(), 1);
    // Copie partielle : les jours vides ne sont pas des jours de repos.
    assert.equal(await page.locator("[data-partielle]").count(), 0);
    await page.evaluate(() => { window.titanHistoryCoverageOf = () => ({ complete: false, oldest: "2026-11-13T00:00:00.000Z", count: 3, total: 9 }); window.dispatchEvent(new Event("titan:history-updated")); });
    await page.locator("[data-partielle]").waitFor();
    await page.locator("[data-ici]").press("Enter");
    await jusqua(page.locator("#pl-titre"), /^16–22/);
    assert.deepEqual(await titres(page), ["16–22 novembre", "du 16 au 22 novembre"]);
    assert.equal(await focus(page.locator("#pl-titre")), true);
    assert.equal(new URL(page.url()).search, "");
    // Une semaine en pause le dit, et se reprend d'ici.
    await poser(page, { pauses: ["2026-11-16"] });
    assert.match(await texte(page.locator(".pl-pause")), /Semaine en pause Reprendre/);
    await page.locator("[data-pause]").tap();
    await page.locator(".pl-pause").waitFor({ state: "detached" });
    assert.deepEqual(await page.evaluate(() => window.TitanData.cadenceSettings().pauses), []);
    await page.goto(page.url().replace(/\/prevoir.*/, "/prevoir?semaine=999"));
    await page.locator(".pl-jour").first().waitFor();
    const titre = await texte(page.locator("#pl-titre"));
    await page.locator('.pl-fleches [data-sens="-1"]').tap();
    await images(page);
    assert.equal(await texte(page.locator("#pl-titre")), titre, "la dernière semaine gardée");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une mise à jour du carnet garde le clavier où il est, sans le voler ailleurs", async () => {
  const { page, context, erreurs } = await semaine(seances("gym-thu"));
  try {
    const mettreAJour = async () => { await page.evaluate(() => { window.state.history = [...window.state.history]; window.dispatchEvent(new Event("titan:history-updated")); }); await images(page); };
    for (const cible of ['.pl-fleches [data-sens="-1"]', '[data-prevoir="2026-11-22"]', '[data-manquee="2026-11-16/1"]', ".asc-tabbar a", ".asc-skip"]) {
      await page.locator(cible).first().focus();
      await mettreAJour();
      assert.equal(await focus(page.locator(cible).first()), true, cible);
    }
    await page.locator('[data-prevoir="2026-11-22"]').press("Enter");
    await feuille(page).getByRole("button", { name: "Autre", exact: true }).press("Enter");
    await feuille(page).locator("#pv-minutes").fill("50");
    await feuille(page).locator("#pv-note").fill("Brouillon");
    await mettreAJour();
    assert.equal(await feuille(page).locator("#pv-minutes").inputValue(), "50");
    assert.equal(await feuille(page).locator("#pv-note").inputValue(), "Brouillon");
    assert.equal(await focus(feuille(page).locator("#pv-note")), true);
    await page.keyboard.press("Escape");
    await fermee(page);
    await images(page);
    assert.equal(await focus(page.locator('[data-prevoir="2026-11-22"]')), true, "Échap rend le clavier au jour");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une mesure refusée est marquée, reliée à sa phrase, et n'est pas enregistrée", async () => {
  for (const valeur of ["4", "601", "e"]) {
    const { page, context, erreurs } = await semaine([]);
    try {
      const avant = JSON.stringify(await planning(page));
      await jour(page, "2026-11-22").locator("[data-prevoir]").tap();
      await feuille(page).getByRole("button", { name: "Autre", exact: true }).tap();
      const champ = feuille(page).locator("#pv-minutes");
      await champ.fill(valeur);
      await feuille(page).locator("[data-poser]").tap();
      assert.equal(await champ.getAttribute("aria-invalid"), "true");
      assert.match(await texte(page.locator(`[id="${await champ.getAttribute("aria-errormessage")}"]`)), /entre 5 et 600/);
      assert.equal(await focus(champ), true);
      assert.equal(JSON.stringify(await planning(page)), avant);
      await champ.fill("45");
      assert.equal(await champ.getAttribute("aria-invalid"), null);
      assert.equal(await texte(feuille(page).locator("[data-erreur]")), "");
      await feuille(page).locator("[data-poser]").tap();
      await fermee(page);
      assert.match(await jusqua(jour(page, "2026-11-22"), /45 min/), /45 min/);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("PLA-08 : au clavier, les flèches choisissent un sport ; « Tous » en cherche un autre et rend le clavier à sa tuile", async () => {
  for (const width of [360, 1280]) {
    const { page, context, erreurs } = await semaine([], { width, contexte: { hasTouch: false } });
    try {
      if (width > 1000) await page.locator('[data-vers="semaine"]').click();
      await jour(page, "2026-11-22").locator("[data-prevoir]").press("Enter");
      const radios = feuille(page).locator(".pv-radios");
      await radios.locator('[aria-checked="true"]').focus();
      await page.keyboard.press("ArrowRight");
      const choisi = radios.locator('[aria-checked="true"]');
      assert.equal(await choisi.count(), 1);
      assert.equal(await focus(choisi), true);
      await feuille(page).locator("[data-tous]").press("Enter");
      await page.keyboard.type("plong");
      await feuille(page).locator("a[data-sport]").first().press("Enter");
      await page.waitForFunction(() => document.querySelectorAll("dialog[open]").length === 1);
      assert.match(await texte(choisi), /Plongée/);
      await images(page);
      assert.equal(await focus(choisi), true);
      await feuille(page).locator("[data-poser]").press("Enter");
      await fermee(page);
      assert.match(await jusqua(jour(page, "2026-11-22"), /Plongée/), /Plongée/);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

/* ---------- PLA-07 : le lundi ---------- */
const S4 = ["run-w1", "bloc-w1", "lift-w1", "run-w2", "bloc-w2", "lift-w2", "run-w3", "bloc-w3", "lift-w3", "run-w4", "bloc-w4", "lift-w4"], S5 = ["run-w5", "bloc-w5", "lift-w5"];
const bilans = (...ids) => BILAN.logs.filter((l) => ids.includes(l.id));
const SUIVI = BILAN.cases[0].ops.reduce((s, op) => W.decide(s, op.id, op.decision, { today: op.today, at: op.at }), JSON.parse(JSON.stringify(BILAN.type)));
const LUNDI = "2026-11-23T08:00:00.000Z";
const tout = (page) => page.evaluate(() => JSON.stringify({ s: window.state.user.schedule, p: window.state.user.cadencePauses, h: window.state.history }));

test("PLA-07 : le lundi seulement, une ligne ; elle s'ouvre avec ses nombres et ne revient plus de la journée", async () => {
  const dimanche = await ouvrir("/prevoir", { logs: bilans(...S4), schedule: SUIVI, now: "2026-11-22T17:00:00.000Z" });
  try { assert.equal(await dimanche.page.locator("[data-lundi]").count(), 0, "rien le dimanche"); } finally { await dimanche.context.close(); }
  const { page, context, erreurs } = await ouvrir("/prevoir", { logs: bilans(...S4), schedule: SUIVI, now: LUNDI });
  try {
    const ligne = page.locator("[data-lundi]");
    assert.match(await texte(ligne), /^Semaine dernière : 3 faites, 3 h 20/);
    const avant = await tout(page);
    await ligne.tap();
    const d = feuille(page);
    assert.match(await texte(d.locator(".bs-nombres")), /séances? faites?/);
    assert.match(await texte(d), /déplacée 2 fois en 4 semaines/);
    // Choisir montre ce qui va changer ; rien n'est écrit avant « Enregistrer ».
    assert.equal(await d.locator("[data-garder]").isDisabled(), true);
    await d.getByRole("radio", { name: /déplace/ }).tap();
    assert.match(await jusqua(d.locator("[data-apercu]"), /mercredi/), /mercredi/);
    await d.getByRole("radio", { name: /pause/i }).tap();
    assert.match(await jusqua(d.locator("[data-apercu]"), /régularité/), /ne compte pas dans ta régularité/);
    assert.equal(await tout(page), avant);
    await page.keyboard.press("Escape");
    await fermee(page);
    assert.equal(await tout(page), avant, "fermer ne change rien");
    assert.equal(await page.locator("[data-lundi]").count(), 0, "lue, la ligne s'en va");
    await page.reload();
    await page.locator(".pl-jour").first().waitFor();
    assert.equal(await page.locator("[data-lundi]").count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PLA-07 : déplacer une séance cette semaine, la voir dans le planning, l'annuler ; la semaine suivante sait ce qui a été décidé", async () => {
  const un = await ouvrir("/prevoir", { logs: bilans(...S4), schedule: SUIVI, now: LUNDI });
  let garde;
  try {
    const { page } = un;
    await page.locator("[data-lundi]").tap();
    await feuille(page).getByRole("radio", { name: /déplace/ }).tap();
    await feuille(page).locator("[data-garder]").tap();
    await fermee(page);
    const s = await planning(page);
    assert.equal(s.weeks["2026-11-23"].occ["2026-11-23/1"].kind, "move");
    assert.equal(s.weeks["2026-11-23"].occ["2026-11-23/1"].origin, "review:2026-11-16");
    assert.equal(s.reviews["2026-11-16"].action.scope, "next");
    assert.equal(s.tuesday.sport, "running", "la répétition ne change pas");
    assert.match(await jusqua(jour(page, "2026-11-25"), /course/i), /course/i);
    assert.match(await jusqua(page.locator('[data-choix-de="2026-11-16"]'), /mercredi/), /mardi|mercredi/);
    garde = s;
    // Annuler : la semaine est comme avant, et le bilan le garde en mémoire.
    await page.locator('[data-choix-bilan="2026-11-16"]').tap();
    await page.locator('[data-choix-de="2026-11-16"]').waitFor({ state: "detached" });
    const t = await planning(page);
    assert.ok(t.reviews["2026-11-16"].undone);
    assert.deepEqual(W.reference(t, "2026-11-23", { current: "2026-11-23" }).days.map((d) => d?.sport ?? null), [null, "running", null, "bouldering", null, "muscu_gym", null]);
    assert.match(await jusqua(jour(page, "2026-11-24"), /course/i), /course/i);
    assert.deepEqual(un.erreurs, []);
  } finally { await un.context.close(); }
  const deux = await ouvrir("/prevoir", { logs: bilans(...S4, ...S5), schedule: garde, now: "2026-11-30T08:00:00.000Z" });
  try {
    const { page } = deux;
    await page.locator("[data-lundi]").tap();
    const suite = await page.evaluate(() => window.TitanData.weekReview("2026-11-23").followUp.state);
    assert.equal(suite, "done");
    // Le déplacement a tenu : le bilan propose de le garder chaque semaine.
    await feuille(page).getByRole("radio", { name: /déplace/ }).tap();
    assert.equal(await feuille(page).locator("[data-type]").isChecked(), true);
    await feuille(page).locator("[data-garder]").tap();
    await fermee(page);
    assert.equal((await planning(page)).wednesday.sport, "running");
    assert.deepEqual(deux.erreurs, []);
  } finally { await deux.context.close(); }
});

test("PLA-07 : mettre la semaine en pause ne touche qu'elle, se voit dans le planning et se reprend d'ici", async () => {
  const { page, context, erreurs } = await ouvrir("/prevoir", { logs: bilans(...S4), schedule: SUIVI, now: LUNDI });
  try {
    await page.locator("[data-lundi]").tap();
    await feuille(page).getByRole("radio", { name: /pause/i }).tap();
    await feuille(page).locator("[data-garder]").tap();
    await fermee(page);
    assert.deepEqual(await page.evaluate(() => window.state.user.cadencePauses), ["2026-11-23"]);
    await page.locator(".pl-pause [data-pause]").tap();
    await page.locator(".pl-pause").waitFor({ state: "detached" });
    assert.deepEqual(await page.evaluate(() => window.state.user.cadencePauses), []);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PLA-07 : avec trop peu de semaines, le bilan ne propose aucun changement", async () => {
  const schedule = BILAN.cases.find((c) => c.name.startsWith("7 —")).type;
  const { page, context, erreurs } = await ouvrir("/prevoir", { logs: bilans("run-w4", "bloc-w4"), schedule, now: LUNDI });
  try {
    await page.locator("[data-lundi]").tap();
    assert.doesNotMatch(await texte(feuille(page)), /déplacée \d|non faite \d/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

/* ---------- PLA-12 : le mois sur ordinateur ---------- */
const bureau = { width: 1440, height: 900, contexte: { hasTouch: false } };
test("PLA-12 : à 1440 × 900 le mois s'ouvre d'office et tient en entier ; glisser et le clavier déplacent une séance", async () => {
  const { page, context, erreurs } = await semaine(seances("gym-thu"), bureau);
  try {
    assert.equal(await texte(page.locator("h1#pl-titre")), "Planning, Novembre");
    const mois = await page.locator(".pl-mois").boundingBox();
    assert.ok(mois.y + mois.height <= 900, "le mois tient sans défiler");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    // À la souris : la sortie du samedi 28 passe au dimanche 29.
    const prevue = page.locator('[data-jour="2026-11-28"] [data-seance]'), but = page.locator('[data-jour="2026-11-29"]');
    // Un départ de glisser annulé par Chrome fige Playwright sans fin (vu avec Chrome 141, quand la séance portée devenait insensible à la souris).
    await Promise.race([prevue.dragTo(but), new Promise((_, non) => { setTimeout(() => non(new Error("le glisser s'est figé")), 10000).unref(); })]);
    await but.locator("[data-seance]").waitFor();
    assert.equal(await page.locator('[data-jour="2026-11-28"] [data-seance]').count(), 0);
    // Au clavier : Maj et une flèche, et le clavier suit la séance.
    await but.locator("[data-seance]").focus();
    await page.keyboard.press("Shift+ArrowLeft");
    const revenue = page.locator('[data-jour="2026-11-28"] [data-seance]');
    await revenue.waitFor();
    assert.equal(await focus(revenue), true);
    assert.match(await page.locator("[data-annonce]").textContent().then(plat), /samedi 28 novembre/);
    // Un jour passé refuse, sans rien écrire.
    const avant = JSON.stringify(await planning(page));
    await page.locator('[data-jour="2026-11-21"] [data-seance]').focus();
    await page.keyboard.press("Shift+ArrowLeft");
    assert.equal(await page.locator("[data-annonce]").textContent().then(plat), "Ce jour est passé.");
    assert.equal(JSON.stringify(await planning(page)), avant);
    // Le même écran garde la semaine à un geste.
    await page.locator('[data-vers="semaine"]').click();
    await page.locator(".pl-jour").first().waitFor();
    assert.equal(new URL(page.url()).search, "?vue=semaine");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PLA-07, PLA-12 : sur un ordinateur, le mois ouvert d'office montre aussi la ligne du lundi, le choix, la pause, la comparaison suivie et les séances qui arrivent", async () => {
  const { page, context, erreurs } = await ouvrir("/prevoir", { logs: bilans(...S4), schedule: SUIVI, now: LUNDI, ...bureau });
  try {
    assert.equal(await texte(page.locator("h1#pl-titre")), "Planning, Novembre");
    assert.match(await texte(page.locator("[data-lundi]")), /^Semaine dernière : 3 faites, 3 h 20/);
    await page.locator("[data-lundi]").click();
    await feuille(page).getByRole("radio", { name: /déplace/ }).click();
    await feuille(page).locator("[data-garder]").click();
    await fermee(page);
    assert.equal(await page.locator("[data-lundi]").count(), 0, "lue, la ligne s'en va");
    await poser(page, { pauses: ["2026-11-23"] });
    assert.match(await jusqua(page.locator(".pl-pause"), /Semaine en pause/), /Semaine en pause Reprendre/);
    assert.equal(await page.locator("[data-choix-de]").count(), 1, "ce qui a été décidé se voit et s'annule d'ici");
    // Ces lignes parlent de cette semaine : un autre mois ne les montre pas.
    await page.locator('.pl-fleches [data-sens="1"]').click();
    assert.equal(await jusqua(page.locator("#pl-titre"), /Décembre/), "Planning, Décembre");
    assert.equal(await page.locator(".pl-pause, [data-choix-de]").count(), 0);
    await page.locator("[data-ici]").click();
    await page.locator(".pl-pause [data-pause]").click();
    await page.locator(".pl-pause").waitFor({ state: "detached" });
    assert.equal(await page.locator("[data-partielle]").count(), 0);
    await page.evaluate(() => {
      window.TitanData.scenarioFollowUp = (k) => (k === "2026-11-23" ? { id: "deux", name: "Une longue et une courte", title: "Novembre à vélo", undone: false } : null);
      window.titanHistoryCoverageOf = () => ({ complete: false, oldest: "2026-11-13T00:00:00.000Z", count: 3, total: 9 });
      window.dispatchEvent(new Event("titan:history-updated"));
    });
    assert.match(await jusqua(page.locator("[data-suivi]"), /longue/), /Une longue et une courte/);
    assert.equal(await texte(page.locator("[data-partielle]")), "Les séances de ce mois arrivent.");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("DES-01, DES-08, NAV-22 : à l'ordinateur, le jour en cours a la couleur de Progrès, un seul bouton est plein et aucun nom n'est coupé", async () => {
  const pleins = page => page.locator("main .bt:is(.j, .s):visible").evaluateAll(l => l.map(e => e.textContent.trim()));
  const espace = page => page.evaluate(() => { const d = document.createElement("i"); d.style.color = "var(--espace)"; document.querySelector("main").append(d); const c = getComputedStyle(d).color; d.remove(); return c; });
  const noms = page => page.locator(".pl-puce > span:nth-of-type(2)").evaluateAll(l => l.filter(e => { const p = e.parentElement; return p.scrollWidth > p.clientWidth + 1 || p.scrollHeight > p.clientHeight + 1 || ["hidden", "clip"].includes(getComputedStyle(e).overflowX); }).map(e => e.textContent));
  // Une séance est prévue aujourd'hui : « Démarrer » est plein, « Prévoir » passe en second.
  const { page, context, erreurs } = await ouvrirCompte("regulier", "/prevoir?vue=semaine", { now: new Date("2026-12-24T12:00:00+01:00"), width: 1440, height: 900 });
  try {
    await page.locator(".pl-jour.auj").getByRole("link", { name: /Démarrer/ }).waitFor();
    const couleur = await espace(page);
    assert.deepEqual(await pleins(page), ["Démarrer"]);
    assert.equal(await page.locator("[data-outils]").getByRole("button", { name: "Prévoir" }).count(), 1);
    assert.equal(await page.locator(".pl-jour.auj .pl-date b").evaluate(e => getComputedStyle(e).color), couleur);
    // Le mois montre la séance du jour en plein : « Prévoir » y reste en second. Le nom d'une séance passe à la ligne.
    await page.locator('[data-vers="mois"]').click();
    await page.locator(".pl-puce").first().waitFor();
    assert.deepEqual(await pleins(page), []);
    const remplies = () => page.locator(".pl-puce").evaluateAll((l, c) => l.filter(e => getComputedStyle(e).backgroundColor === c).length, couleur);
    assert.equal(await remplies(), 1);
    assert.equal(await page.locator(".pl-mois .auj .pl-num > span").first().evaluate(e => getComputedStyle(e).backgroundColor), couleur);
    assert.ok(await page.locator(".pl-puce").filter({ hasText: "Sortie longue" }).count(), "un nom de plusieurs mots");
    for (const width of [1440, 1280, 1100]) { await page.setViewportSize({ width, height: 900 }); await page.waitForTimeout(150); assert.deepEqual(await noms(page), [], `${width} px`); }
    await page.setViewportSize({ width: 1440, height: 900 });
    // Le mois suivant n'a pas de séance du jour : « Prévoir » est plein.
    await page.locator('[data-sens="1"]').click();
    await page.waitForFunction(() => !document.querySelector(".pl-mois td.auj"));
    assert.deepEqual(await pleins(page), ["Prévoir"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  // Une semaine vide : le grand bouton du milieu, seul.
  const vide = await ouvrir("/prevoir?vue=semaine", { logs: [], schedule: {}, ...bureau });
  try {
    await vide.page.locator(".pl-jours.rien").waitFor();
    assert.deepEqual(await pleins(vide.page), ["Prévoir une séance"]);
  } finally { await vide.context.close(); }
});

test("PLA-12, NAV-20 : à partir de 1000 px, une seule ligne en tête : le mois ou la semaine est le titre de la page, ses commandes sont en face", async () => {
  for (const width of [390, 834, 1000, 1100, 1440]) {
    const { page, context, erreurs } = await semaine(seances("gym-thu"), { width, height: 900, contexte: { hasTouch: false } });
    try {
      const tete = () => page.evaluate(() => {
        const milieu = (el) => { const r = el.getBoundingClientRect(); return Math.round(r.top + r.height / 2); }, h1 = document.querySelector("main h1"), mots = (garde) => [...h1.childNodes].filter((n) => n.nodeType === 3 || garde(n)).map((n) => n.textContent).join("").replace(/\s+/g, " ").trim();
        const vu = mots((n) => !n.matches(".hors-ecran"));
        return { vu, dit: mots((n) => !n.matches("[aria-hidden]")), h1: document.querySelectorAll("h1").length, h2: [...document.querySelectorAll("main h2")].filter((h) => h.textContent.replace(/\s+/g, " ").trim() === vu).length,
          ligne: [...document.querySelectorAll('[data-sens], [data-outils] [data-vers], [data-outils] [data-prevoir]')].every((b) => Math.abs(milieu(b) - milieu(h1)) <= 2), dehors: document.documentElement.scrollWidth > innerWidth };
      });
      const large = width >= 1000;
      if (large && await page.locator(".pl-jour").count()) await page.locator('[data-vers="mois"]').click();
      if (!large) {
        assert.deepEqual(await tete(), { vu: "Planning", dit: "Planning", h1: 1, h2: 0, ligne: false, dehors: false }, `${width}`);
        assert.deepEqual(await titres(page), ["16–22 novembre", "du 16 au 22 novembre"], `${width} : la semaine sous le titre`);
        continue;
      }
      await page.locator(".pl-mois").waitFor();
      assert.deepEqual(await tete(), { vu: "Novembre", dit: "Planning, Novembre", h1: 1, h2: 0, ligne: true, dehors: false }, `${width}`);
      await page.locator('[data-vers="semaine"]').click();
      await page.locator(".pl-jour").first().waitFor();
      assert.deepEqual(await tete(), { vu: "16–22 novembre", dit: "Planning, du 16 au 22 novembre", h1: 1, h2: 0, ligne: true, dehors: false }, `${width}`);
      await page.locator('[data-sens="1"]').click();
      assert.equal(await jusqua(page.locator("[data-annonce]"), /23 au 29/), "du 23 au 29 novembre", "la période choisie s'annonce sans redire le nom de l'écran");
      await page.locator("[data-ici]").click();
      assert.equal(await focus(page.locator("h1")), true, "« Aujourd'hui » rend le clavier au titre");
      // Une fenêtre qui rétrécit retrouve le titre du téléphone, et l'inverse.
      await page.setViewportSize({ width: 820, height: 900 });
      await page.locator("h2#pl-titre").waitFor();
      assert.equal(await texte(page.locator("h1")), "Planning");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("PLA-12 : au téléphone, « Mois » montre les sports de chaque jour et ouvre la semaine touchée", async () => {
  const { page, context, erreurs } = await semaine(seances("gym-thu", "run-prev"));
  try {
    await page.locator('[data-vers="mois"]').tap();
    await page.locator(".pl-mois").waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.locator('[data-jour="2026-11-12"] a').tap();
    await page.locator(".pl-jour").first().waitFor();
    assert.deepEqual(await titres(page), ["9–15 novembre", "du 9 au 15 novembre"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("NAV-17 : l'écran s'appelle « Planning » partout où il s'ouvre", async () => {
  const { page, context, erreurs } = await semaine([]);
  try {
    assert.equal(await texte(page.locator("h1")), "Planning");
    assert.match(await page.title(), /Planning/);
    assert.doesNotMatch(await texte(page.locator("body")), /Planifier|Semaine type|Cadence|Scénario|Repère|\bCap\b/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
