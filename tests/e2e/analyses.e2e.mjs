// L3 (PRO-06, PRO-12, PRO-15) : Comparer et Bilan, depuis les Statistiques. Réponses du serveur simulé, réseau coupé.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { demarrer, feuille, ouvrir, plat, releve, tenirServeur } from "./_progres.mjs";
demarrer();
const ANALYSES = "compare_periods|practice_report|analysis_view";
const appels = (page, nom) => page.evaluate((nom) => window.srv.appels.filter(([n]) => n === nom).map(([, p]) => p), nom);
const titre = (page) => feuille(page).locator("[data-titre]");
const calcule = async (page) => { await titre(page).waitFor(); await page.locator('dialog[open] [data-corps][aria-busy="false"]').waitFor(); };
const suivis = (page) => page.evaluate(() => (window.__suivis || []).map((x) => x));
const espionner = (page) => page.evaluate(() => { window.__suivis = []; const vrai = window.TitanAnalytics.track; window.TitanAnalytics.track = (...a) => { window.__suivis.push(a[0]); return vrai?.apply(window.TitanAnalytics, a); }; });

test("Comparer : une phrase, trois lignes, rien à valider ; le choix recalcule tout seul", async () => {
  const { page, context, erreurs } = await ouvrir("abonne", "/stats?sport=running");
  try {
    await tenirServeur(page, ANALYSES); await espionner(page);
    assert.equal(plat(await page.locator("[data-comparer]").innerText()), "Comparer", "un abonné ne voit pas l'étiquette TITAN+");
    await page.locator("[data-comparer]").click();
    await calcule(page);
    assert.match(plat(await titre(page).innerText()), /^(\d+ séances?|Aucune séance), contre (\d+|aucune) avant$/);
    assert.deepEqual(await appels(page, "titan_compare_periods"), [{ p_weeks: 4, p_sport: "running", p_timezone: "Europe/Paris" }], "le sport des Statistiques sert de départ");
    const f = feuille(page);
    assert.deepEqual(await f.locator("table.comparaison tbody th").allInnerTexts(), ["Séances", "Jours actifs", "Temps"]);
    for (const d of await f.locator("table.comparaison tbody td:last-child").allInnerTexts()) assert.match(plat(d), /^(=|[+−]\d.*)$/);
    assert.equal(await f.locator("select, details, form").count(), 0);
    assert.doesNotMatch(plat(await f.innerText()), /TITAN\+|performance|volume|serveur|synchronis|provisoire|fuseau|%/i);

    await f.locator('[data-choisir="semaines"]').click();
    await feuille(page).getByRole("radio", { name: "12 semaines" }).click();
    await page.waitForFunction(() => window.srv.appels.filter(([n]) => n === "titan_compare_periods").length === 2);
    await calcule(page);
    assert.equal((await appels(page, "titan_compare_periods"))[1].p_weeks, 12);
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.choisir), "semaines", "le focus revient sur l'étiquette");
    assert.match(plat(await feuille(page).locator('[role="status"][data-dit]').innerText()), /contre/, "le résultat s'annonce");

    await feuille(page).getByRole("button", { name: "Semaine par semaine" }).click();
    assert.equal(await feuille(page).locator("tbody tr").count(), 24);
    await feuille(page).getByRole("button", { name: "Fermer" }).click();
    assert.match(await feuille(page).getByRole("link", { name: /^Voir / }).getAttribute("href"), /^\/journal\?du=\d{4}-\d{2}-\d{2}&au=\d{4}-\d{2}-\d{2}&sport=running$/);
    assert.deepEqual((await suivis(page)).filter((x) => x.startsWith("analysis")), ["analysis_comparison_viewed", "analysis_comparison_viewed"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("Bilan : le mois en une phrase, une courbe, tous les sports ; le fichier est recalculé avant d'être donné", async () => {
  const { page, context, erreurs } = await ouvrir("abonne", "/stats");
  try {
    await tenirServeur(page, ANALYSES); await espionner(page);
    await page.locator("[data-bilan]").click();
    await calcule(page);
    const f = feuille(page);
    const mois = new Date().toLocaleDateString("fr-FR", { month: "long" });
    assert.match(plat(await titre(page).innerText()), new RegExp(`^(\\d+ séances?|Aucune séance) en ${mois}$`));
    await f.locator('[data-choisir="bilan"]').click();
    assert.deepEqual(await feuille(page).getByRole("radio").allInnerTexts(), ["Ce mois", "Le mois dernier", "Cette année", "L’année dernière"]);
    // L'année qui a des séances : celle-ci, ou la dernière dans les premiers jours de janvier.
    const compte = (an) => page.evaluate((an) => { const xs = window.state.history.filter((l) => !l.archived_at && new Date(l.date).getFullYear() === an); return { seances: xs.length, sports: new Set(xs.map((l) => l.sport)).size }; }, an);
    let an = new Date().getFullYear();
    if (!(await compte(an)).seances) an -= 1;
    const { seances, sports } = await compte(an);
    await feuille(page).getByRole("radio", { name: an === new Date().getFullYear() ? "Cette année" : "L’année dernière" }).click();
    await page.waitForFunction((an) => document.querySelector("dialog[open] [data-titre]")?.textContent.includes(String(an)), an);
    assert.match(plat(await titre(page).innerText()), new RegExp(`^${seances} séances? en `));
    assert.equal(await f.locator("figure.gr").count(), 1);
    assert.match(plat(await f.locator("figure.gr h4").first().innerText()), /^Ton plus gros mois : /);
    assert.equal(await f.locator("[data-bilan-sport]").count(), sports, "tous les sports, sans pages");
    const avant = (await appels(page, "titan_practice_report")).length;
    const [fichier] = await Promise.all([page.waitForEvent("download"), f.getByRole("button", { name: "Télécharger (CSV)" }).click()]);
    assert.equal(fichier.suggestedFilename(), `titan-bilan-year-${an}-01-01.csv`);
    assert.match(await readFile(await fichier.path(), "utf8"), /^\uFEFF"Type";"Libellé"/);
    assert.equal((await appels(page, "titan_practice_report")).length, avant + 1);
    assert.deepEqual((await suivis(page)).filter((x) => x.startsWith("analysis")), ["analysis_report_viewed", "analysis_report_viewed", "analysis_report_exported"]);
    // Un fichier qui ne peut pas être recalculé n'est pas donné, et le bilan reste lisible.
    await page.evaluate(() => { window.srv.erreur = { message: "TypeError: Failed to fetch" }; });
    let donne = false; page.on("download", () => { donne = true; });
    await f.getByRole("button", { name: "Télécharger (CSV)" }).click();
    await page.locator(".messages .toast").getByText(/n’est pas arrivé/).waitFor();
    assert.equal(donne, false);
    assert.equal(await titre(page).count(), 1);
    // Une période sans séance le dit, sans courbe ni fichier.
    await page.evaluate(() => { window.srv.erreur = null; });
    if (!(await compte(an - 1)).seances) {
      await f.locator('[data-choisir="bilan"]').click();
      await feuille(page).getByRole("radio", { name: "L’année dernière" }).click();
      await page.getByRole("heading", { name: `Aucune séance en ${an - 1}` }).waitFor();
      assert.equal(await f.locator("figure, [data-telecharger]").count(), 0);
    }
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("F38 : sans TITAN+, comparer 4 semaines est gratuit et se calcule ici ; 12 et 26 semaines mènent à l'offre, sans alerte ni impasse", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/stats");
  try {
    await tenirServeur(page, ANALYSES);
    assert.equal(plat(await page.locator("[data-comparer]").innerText()), "Comparer", "rien ne dit que comparer se paie");
    await page.locator("[data-comparer]").click();
    await calcule(page);
    const f = feuille(page);
    assert.match(plat(await titre(page).innerText()), /^\d+ séances?, contre (\d+|aucune) avant$/);
    const ici = await page.evaluate(() => { const c = window.TitanReponses.comparaison(window.state.history, { periode: "4s" }); return [c.recent.seances, c.avant.seances]; });
    assert.match(plat(await titre(page).innerText()), new RegExp(`^${ici[0]} séances?, contre ${ici[1] || "aucune"} avant$`), "les mêmes nombres qu'à côté des totaux");
    assert.deepEqual(await appels(page, "titan_compare_periods"), [], "rien n'est demandé au serveur, qui refuserait");
    assert.equal(await f.locator("[data-garder]").count(), 0, "garder une vue reste dans TITAN+");
    assert.equal(await f.getByRole("alert").count(), 0);

    await f.locator('[data-choisir="semaines"]').click();
    const choix = (await feuille(page).getByRole("radio").allInnerTexts()).map(plat);
    assert.deepEqual(choix, ["4 semaines", "12 semaines TITAN+", "26 semaines TITAN+"]);
    await feuille(page).getByRole("radio", { name: "12 semaines" }).click();
    const lien = feuille(page).getByRole("link", { name: "Voir TITAN+" });
    await lien.waitFor();
    assert.equal(await lien.getAttribute("href"), "/profile#titan-plus");
    assert.match(plat(await f.locator("[data-corps]").innerText()), /^TITAN\+ compare 12 et 26 semaines\. Sur 4 semaines, c’est gratuit\./);
    assert.equal(await f.getByRole("alert").count(), 0, "ce n'est pas une erreur");
    assert.equal(await f.locator("[data-garder], table").count(), 0);

    await f.locator('[data-choisir="semaines"]').click();
    await feuille(page).getByRole("radio", { name: "4 semaines" }).click();
    await calcule(page);
    // Un sport seul, et sans réseau : le carnet suffit.
    await context.setOffline(true);
    await f.locator('[data-choisir="sport"]').click();
    await feuille(page).getByRole("radio", { name: "Course à pied" }).click();
    await calcule(page);
    assert.equal(await f.getByRole("alert").count(), 0);
    await context.setOffline(false);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("F38 : un carnet encore incomplet ici ne donne pas une comparaison fausse", async () => {
  const { page, context } = await ouvrir("regulier", "/stats");
  try {
    await page.evaluate(() => { window.titanHistoryCoverageOf = () => ({ complete: false, oldest: new Date(Date.now() - 40 * 86400000).toISOString() }); });
    await page.locator("[data-comparer]").click();
    await feuille(page).locator("[data-corps]").getByText("Ton journal arrive encore.").waitFor();
    assert.equal(await feuille(page).locator("table").count(), 0);
    await page.evaluate(() => { window.titanHistoryCoverageOf = () => ({ complete: true }); dispatchEvent(new CustomEvent("titan:history-updated")); });
    await calcule(page);
  } finally { await context.close(); }
});

test("F38 : hors ligne, un abonné a aussi ses 4 semaines", async () => {
  const { page, context } = await ouvrir("abonne", "/stats");
  try {
    await context.setOffline(true);
    await page.locator("[data-comparer]").click();
    await calcule(page);
    assert.equal(await feuille(page).locator("table.comparaison").count(), 1);
  } finally { await context.close(); }
});

test("sans TITAN+, le bilan : une phrase et un bouton, après le toucher seulement ; sans compte : le compte", async () => {
  const { page, context } = await ouvrir("regulier", "/stats");
  try {
    assert.doesNotMatch(plat(await page.locator("main").innerText()), /Voir TITAN\+/);
    await page.locator("[data-bilan]").click();
    const lien = feuille(page).getByRole("link", { name: "Voir TITAN+" });
    await lien.waitFor();
    assert.equal(await lien.getAttribute("href"), "/profile#titan-plus");
    assert.match(plat(await feuille(page).locator("[data-corps]").innerText()), /bilan/);
    assert.equal(await feuille(page).locator(".puces button, [data-garder]").count(), 0, "rien à régler ni à garder");
  } finally { await context.close(); }
  const invite = await ouvrir(null, "/stats");
  try {
    await invite.page.evaluate(() => window.TitanComparer.ouvrir());
    assert.match(await feuille(invite.page).getByRole("link", { name: "Créer un compte" }).getAttribute("href"), /^\/login\?mode=signup&next=/);
  } finally { await invite.context.close(); }
});

test("panne, réponse abîmée, délai, hors ligne : une phrase, « Réessayer », jamais un nombre inventé", async () => {
  const { page, context, erreurs } = await ouvrir("abonne", "/stats");
  try {
    await tenirServeur(page, ANALYSES);
    await page.evaluate(() => { window.srv.erreur = { message: "TypeError: Failed to fetch" }; });
    await page.locator("[data-comparer]").click();
    const f = feuille(page), alerte = f.getByRole("alert");
    await alerte.waitFor();
    assert.equal(await f.locator("table").count(), 0);
    await page.evaluate(() => { window.srv.erreur = null; });
    await f.getByRole("button", { name: "Réessayer" }).click();
    await calcule(page);
    assert.equal(await alerte.count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement?.closest("dialog") !== null), true, "le focus reste dans la feuille");

    // Une réponse qui se contredit (deux comptes, une semaine de trop) n'est pas montrée.
    for (const k of [0, 1, 2]) {
      await page.evaluate((k) => { window.srv.changer = [(d) => ({ ...d, owner: "00000000-0000-4000-8000-000000000001" }), (d) => ({ ...d, recent: { ...d.recent, series: d.recent.series.slice(1) } }), (d) => ({ ...d, weeks: 7 })][k]; }, k);
      await f.locator('[data-choisir="semaines"]').click();
      await feuille(page).getByRole("radio", { name: `${k % 2 ? 12 : 26} semaines` }).click();
      await alerte.waitFor();
      assert.equal(await f.locator("table").count(), 0);
      await page.evaluate(() => { window.srv.changer = null; });
      await f.getByRole("button", { name: "Réessayer" }).click();
      await calcule(page);
    }
    // Fonction absente de la base : on le dit, sans proposer de recommencer sans fin.
    await page.evaluate(() => { window.srv.erreur = { code: "PGRST202", message: "Could not find the function" }; });
    await f.locator('[data-choisir="semaines"]').click();
    await feuille(page).getByRole("radio", { name: "4 semaines" }).click();
    await alerte.waitFor();
    assert.match(plat(await alerte.innerText()), /indisponible/);
    await context.setOffline(true);
    await f.locator('[data-choisir="semaines"]').click();
    await feuille(page).getByRole("radio", { name: "12 semaines" }).click();
    await f.getByText("Pas de réseau").waitFor();
    await page.evaluate(() => { window.srv.erreur = null; });
    await context.setOffline(false);
    await calcule(page);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une réponse en retard ne s'affiche jamais : ni après un autre choix, ni après un autre compte", async () => {
  const { page, context, erreurs } = await ouvrir("abonne", "/stats");
  try {
    await tenirServeur(page, "compare_periods");
    await page.evaluate(() => { window.srv.tenir = true; });
    await page.locator("[data-comparer]").click();
    await page.waitForFunction(() => window.srv.sorties.length === 1);
    assert.equal(await feuille(page).locator('[data-corps][aria-busy="true"]').count(), 1);
    await feuille(page).locator('[data-choisir="semaines"]').click();
    await feuille(page).getByRole("radio", { name: "12 semaines" }).click();
    await page.waitForFunction(() => window.srv.sorties.length === 2);
    await page.evaluate(() => window.srv.sorties[1]());
    await calcule(page);
    const douze = await feuille(page).locator("[data-corps]").innerText();
    await page.evaluate(() => window.srv.sorties[0]());
    await page.waitForTimeout(100);
    assert.equal(await feuille(page).locator("[data-corps]").innerText(), douze);

    await feuille(page).locator('[data-choisir="semaines"]').click();
    await feuille(page).getByRole("radio", { name: "26 semaines" }).click();
    await page.waitForFunction(() => window.srv.sorties.length === 3);
    await page.evaluate(() => { window.titanAccountTransition = { active: true, epoch: (window.titanAccountTransition?.epoch || 0) + 1 }; window.dispatchEvent(new Event("titan:account-changing")); window.srv.sorties[2](); });
    await page.locator("dialog[open]").waitFor({ state: "detached" });
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une nouvelle séance met la comparaison à jour sans vider l'écran ni voler le focus", async () => {
  const { page, context } = await ouvrir("abonne", "/stats");
  try {
    await tenirServeur(page, "compare_periods"); await espionner(page);
    await page.locator("[data-comparer]").click();
    await calcule(page);
    const bouton = feuille(page).getByRole("button", { name: "Semaine par semaine" });
    await bouton.focus();
    const avant = plat(await titre(page).innerText());
    await page.evaluate(() => { window.srv.tenir = true; window.srv.changer = (d) => ({ ...d, recent: { ...d.recent, sessions: d.recent.sessions + 1 } }); window.dispatchEvent(new Event("titan:history-updated")); });
    await page.waitForFunction(() => window.srv.sorties.length === 1);
    assert.equal(plat(await titre(page).innerText()), avant, "l'ancien résultat reste pendant le calcul");
    await page.evaluate(() => window.srv.sorties[0]());
    await page.waitForFunction((avant) => document.querySelector("dialog[open] [data-titre]").textContent.replace(/\s+/g, " ").trim() !== avant, avant);
    assert.equal(plat(await page.evaluate(() => document.activeElement.textContent)), "Semaine par semaine");
    assert.deepEqual((await suivis(page)).filter((x) => x.startsWith("analysis")), ["analysis_comparison_viewed"], "une mise à jour ne compte pas comme une visite");
  } finally { await context.close(); }
});

test("les feuilles tiennent de 320 à 1440 px, boutons de 44 px, et les anciennes adresses les ouvrent", async () => {
  for (const width of [320, 390, 1440]) {
    const { page, context, aller } = await ouvrir("abonne", "/stats#analyses", { width, height: 900 });
    try {
      await calcule(page);
      let r = await releve(page, "dialog[open]");
      assert.equal(r.large, 0); assert.deepEqual(r.petites, []);
      assert.equal(await feuille(page).evaluate((d) => { const c = d.querySelector(".feuille-corps"); return c.scrollWidth - c.clientWidth; }), 0, `${width} px`);
      await aller("/stats?x=1#bilans");
      await calcule(page);
      r = await releve(page, "dialog[open]");
      assert.deepEqual(r.petites, []);
      assert.equal(await feuille(page).evaluate((d) => { const c = d.querySelector(".feuille-corps"); return c.scrollWidth - c.clientWidth; }), 0, `${width} px`);
    } finally { await context.close(); }
  }
});

test("quinze secondes sans réponse : on le dit, et rien ne repart sans un toucher", async () => {
  const { page, context } = await ouvrir("abonne", "/stats");
  try {
    await tenirServeur(page, "practice_report");
    await page.clock.install();
    await page.evaluate(() => { window.srv.tenir = true; });
    await page.locator("[data-bilan]").click();
    await page.waitForFunction(() => window.srv.sorties.length === 1);
    await page.clock.fastForward(14000);
    assert.equal(await feuille(page).getByRole("alert").count(), 0);
    await page.clock.fastForward(1500);
    await feuille(page).getByText(/tarde trop/).waitFor();
    await page.clock.fastForward(60000);
    assert.equal((await appels(page, "titan_practice_report")).length, 1);
    await page.evaluate(() => { window.srv.sorties[0](); window.srv.tenir = false; });
    assert.equal(await titre(page).count(), 0, "la réponse arrivée trop tard ne s'affiche pas");
    await feuille(page).getByRole("button", { name: "Réessayer" }).click();
    await titre(page).waitFor();
  } finally { await context.close(); }
});

test("TITAN+ terminé entre le bilan et le fichier : pas de fichier, et l'ancien bilan s'en va", async () => {
  const { page, context } = await ouvrir("abonne", "/stats");
  try {
    await tenirServeur(page, "practice_report");
    await page.locator("[data-bilan]").click();
    await calcule(page);
    let donne = false; page.on("download", () => { donne = true; });
    await page.evaluate(() => { window.srv.changer = (d) => ({ version: 1, owner: d.owner, available: false, reason: "premium_required" }); });
    await feuille(page).getByRole("button", { name: "Télécharger (CSV)" }).click();
    await feuille(page).getByRole("link", { name: "Voir TITAN+" }).waitFor();
    assert.equal(donne, false);
    assert.equal(await feuille(page).locator("figure, [data-bilan-sport], [data-telecharger]").count(), 0);
  } finally { await context.close(); }
});

test("une vraie déconnexion ferme l'analyse et n'en redemande pas", async () => {
  const { page, context } = await ouvrir("abonne", "/stats");
  try {
    await tenirServeur(page, ANALYSES);
    await page.locator("[data-comparer]").click();
    await calcule(page);
    // La page quitte ensuite le compte : on regarde tout de suite ce qui reste ouvert.
    const reste = await page.evaluate(async () => {
      window.__titanAuthListenerBound = false;
      window.titanClient.auth.onAuthStateChange = (cb) => { window.authCallback = cb; return { data: { subscription: { unsubscribe() {} } } }; };
      await window.setupTitanAuthListener();
      window.srv.appels.length = 0;
      window.authCallback("SIGNED_OUT", null);
      window.dispatchEvent(new Event("titan:history-updated"));
      return { feuilles: document.querySelectorAll("dialog[open]").length, demandes: window.srv.appels.filter(([n]) => n === "titan_compare_periods").length };
    });
    assert.deepEqual(reste, { feuilles: 0, demandes: 0 });
  } finally { await context.close(); }
});
