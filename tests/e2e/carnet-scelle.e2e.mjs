// Mission F21 : le Carnet scellé dans Réglages. L'enregistrer (scellé, sans clé, en panne, en avion, drapeau en retard) et le réimporter (même
// compte, autre compte, modifié, abîmé, non scellé, serveur sans la migration, 5 000 séances). Serveur simulé, clé fabriquée pour l'essai.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { demarrer, feuille, plat } from "./_progres.mjs";
import { Carnet as C, CLE, MIENNE, ilYA, reglages, seance, serveur } from "./_carnet-scelle.mjs";
import { cleJetable, nacl, noms, phrase } from "../carnet-fixture.mjs";
import { createPrivateKey, sign } from "node:crypto";
demarrer();

const cles = [CLE.ligne];
const journal = () => [seance(1, ilYA(400)), seance(2, ilYA(200)), seance(3, ilYA(90), { archived_at: ilYA(80) }), seance(4, ilYA(10))];
const signer = (secrete) => { const k = createPrivateKey({ key: Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), Buffer.from(secrete, "base64url")]), format: "der", type: "pkcs8" }); return (o) => sign(null, o, k).toString("base64url"); };
const faireCarnet = async (logs, { marque = MIENNE, scelle = true } = {}) => {
  const contenu = C.composer({ profile: { username: "Alix", level: 3 }, trainingLogs: logs }, { noms: noms(phrase) });
  return C.ecrire(scelle ? await C.sceller(contenu, { cle: CLE.ligne.id, compte: marque, signer: signer(CLE.secrete) }) : C.fichier(contenu));
};
const mien = (page) => page.locator("dialog[open]").filter({ has: page.locator("[data-carnet]") });
const ouvrirMien = async (page) => { await page.locator("dialog[open] [data-carnet-ouvrir]").click(); await mien(page).locator("[data-carnet-enregistrer]").waitFor(); return mien(page); };
const enregistrer = async (page, f, bouton = "[data-carnet-enregistrer]") => {
  const attendu = page.waitForEvent("download"); await f.locator(bouton).click();
  const d = await attendu; await f.locator("[data-carnet-fait]").waitFor();
  return { nom: d.suggestedFilename(), texte: readFileSync(await d.path(), "utf8") };
};
const lot = (page) => page.locator("dialog.mig-sheet[open]");
const choisir = async (page, texte, name = "carnet-titan.json") => {
  if (!await lot(page).count()) { await page.locator("dialog[open] [data-source-import]").click(); await lot(page).locator("[data-mig-file]").waitFor({ state: "attached" }); }
  await lot(page).locator("[data-mig-file]").setInputFiles({ name, mimeType: "application/json", buffer: Buffer.from(texte) });
};
const bilan = (page) => lot(page).locator("[data-mig-bilan]").innerText().then(plat), final = (page) => lot(page).locator("[data-mig-final]").innerText().then(plat);
/** Ce que la personne lit : le volet fermé ne compte pas. */
const lisible = (page) => lot(page).innerText().then(plat);
const TECHNIQUE = /à ajouter|à vérifier|ignorée|associée|miles|%|\bLot \w{8}|ligne/i;

test("drapeau fermé, puis ouvert en retard : rien ne change, puis la rangée apparaît dans la feuille ouverte", async (t) => {
  const srv = serveur({ logs: journal() }), { page, erreurs } = await reglages(t, srv, { drapeau: false });
  await feuille(page).locator("[data-export-json]").waitFor();
  assert.equal(await page.locator("[data-carnet-ouvrir]").count(), 0);
  assert.equal(await page.evaluate(() => typeof window.nacl), "undefined", "rien n'est chargé");
  await page.evaluate(() => { const avant = window.titanFlags.enabled; window.titanFlags.enabled = (k, f) => (k === "screens.carnet" ? true : avant(k, f)); window.dispatchEvent(new CustomEvent("titan:flags-updated")); });
  await feuille(page).locator("[data-carnet-ouvrir]").waitFor();
  assert.deepEqual(erreurs, []);
});

test("scellé : la feuille dit ce que le fichier contient, le télécharge, et il se vérifie avec la seule clé publique", async (t) => {
  const srv = serveur({ logs: journal() }), { page, erreurs } = await reglages(t, srv), f = await ouvrirMien(page);
  // F39 (changé exprès) : le contenu se lit toujours avant d'enregistrer, derrière « En savoir plus » ; l'avertissement sur les notes reste visible.
  const court = plat(await f.innerText());
  assert.match(court, /Une note peut nommer un lieu ou une personne\. Relis tes notes avant de partager ton carnet\./); assert.doesNotMatch(court, /Ce qu’il contient/);
  await f.getByText("En savoir plus").click(); const dit = plat(await f.innerText());
  for (const x of ["Tes séances, avec leurs exercices et leurs corrections", "Tes notes, telles que tu les as écrites", "aucun tracé GPS", "Il ne dit rien de tes amis, ton coach ou tes messages", "Il ne prouve pas qu’une séance a eu lieu"]) assert.ok(dit.includes(x), x);
  assert.equal(await f.locator("[data-carnet-sante]").isChecked(), false, "sans accord, les mesures de santé restent dehors");
  const { nom, texte } = await enregistrer(page, f), lu = C.lire(texte), v = await C.verifier(lu, { cles, nacl });
  assert.match(nom, /^carnet-titan-\d{4}-\d\d-\d\d\.json$/);
  assert.deepEqual([v.etat, v.compte, C.seancesDe(lu).length, lu.contenu.source], ["scelle", MIENNE, 4, "compte"]);
  assert.ok(!/avg_hr|AUTRUI|PRIVE/.test(texte)); assert.equal(srv.dernier, '{"sante":false}');
  assert.match(plat(await f.locator("[data-carnet-fait]").innerText()), /^Carnet enregistré et scellé 4 séances$/);
  assert.equal(await f.locator("svg.rg-cachet").count(), 1);
  assert.deepEqual(erreurs, []);
});

test("avec les mesures de santé : la personne le demande, le serveur le reçoit", async (t) => {
  const srv = serveur({ logs: journal() }), { page } = await reglages(t, srv, { sante: true }), f = await ouvrirMien(page);
  assert.equal(await f.locator("[data-carnet-sante]").isChecked(), true, "l'accord déjà donné");
  assert.match((await enregistrer(page, f)).texte, /"avg_hr":148/);
});

test("aucune clé encore : le carnet s'enregistre, sans sceau, et c'est écrit avant et après", async (t) => {
  const srv = serveur({ logs: journal() }), { page, erreurs } = await reglages(t, srv, { cles: [] }), f = await ouvrirMien(page);
  assert.match(plat(await f.innerText()), /TITAN ne scelle pas encore les carnets\. Le tien se lira normalement, sans sceau\./);
  const { texte } = await enregistrer(page, f), lu = C.lire(texte);
  assert.equal(srv.dernier, null, "la fonction n'est pas appelée");
  assert.deepEqual([lu.sceau, C.seancesDe(lu).length, lu.contenu.source], [null, 4, "compte"]);
  assert.ok(lu.contenu.aventure.atlas.chronique?.[0]?.texte, "l'aventure garde ses phrases"); assert.ok(!/AUTRUI|PRIVE/.test(texte));
  assert.match(plat(await f.locator("[data-carnet-fait]").innerText()), /^Carnet enregistré, sans sceau/);
  assert.equal(await f.locator("svg.rg-cachet").count(), 0);
  assert.deepEqual(erreurs, []);
});

test("la fonction en panne : rien ne s'enregistre sans le dire, puis la personne choisit", async (t) => {
  const srv = serveur({ logs: journal() }); srv.scelle = 502;
  const { page } = await reglages(t, srv), f = await ouvrirMien(page);
  await f.locator("[data-carnet-enregistrer]").click(); await f.locator("[data-carnet-sans]").waitFor();
  assert.match(plat(await f.getByRole("alert").innerText()), /TITAN n’a pas pu sceller ton carnet/);
  srv.scelle = 413; await f.locator("[data-carnet-enregistrer]").click(); await f.getByText("Ton carnet est trop gros pour être scellé").waitFor();
  assert.equal(C.lire((await enregistrer(page, f, "[data-carnet-sans]")).texte).sceau, null);
});

test("en avion : la promesse change, et le carnet se fait avec les séances de l'appareil", async (t) => {
  const srv = serveur({ logs: journal() }), { page, context } = await reglages(t, srv), f = await ouvrirMien(page);
  assert.equal(await f.locator("[data-carnet-plus]").getAttribute("data-carnet-plus"), "scelle"); assert.equal(await f.locator("[data-carnet-promesse]").count(), 0, "scellé : rien à prévenir");
  await context.setOffline(true);
  await f.locator('[data-carnet-promesse="horsLigne"]').waitFor();
  assert.match(plat(await f.innerText()), /Il contiendra seulement les séances gardées sur cet appareil/);
  const lu = C.lire((await enregistrer(page, f)).texte);
  assert.deepEqual([lu.sceau, C.seancesDe(lu).length, lu.contenu.source], [null, 4, "appareil"]);
  await context.setOffline(false);
});

test("réimport par le même compte : les séances absentes reviennent, même récentes, sans doublon ni XP", async (t) => {
  const texte = await faireCarnet(journal()), srv = serveur({ logs: journal().filter((_, i) => i === 1 || i === 2) });
  const { page, erreurs } = await reglages(t, srv, { chemin: "/reglages#importer" });
  await choisir(page, texte); await lot(page).locator('[data-mig-carnet="scelle"]').waitFor();
  const dit = await lisible(page);
  assert.match(dit, /Carnet intact, scellé le .* 2 séances vont revenir\. 1 est déjà dans ton journal\. 1 reste de côté\. Ces séances reviennent sans XP, sans crédit et sans rang\. Tes mesures de santé restent dans le fichier/);
  assert.match(dit, /Voir le détail Changer de fichier Reprendre 2 séances$/); assert.doesNotMatch(dit, TECHNIQUE); assert.doesNotMatch(dit, /serveur vérifie|Séance \d|autre compte/i);
  // Le détail tient derrière un seul volet, fermé.
  assert.equal(await lot(page).locator("details").count(), 1);
  await lot(page).getByText("Voir le détail").click(); const detail = plat(await lot(page).locator("details").innerText());
  assert.match(detail, /^Voir le détail De côté : 1 Séance archivée dans l’export : elle reste hors du journal\. Séance \d carnet-titan\.json Vont revenir : 2 Séance \d : .* Déjà dans ton journal : 1 /);
  assert.match(detail, /Repris : date, sport, valeur, durée, ressenti, note, exercices et mesures\. Non repris : corrections, aventure, niveau et XP\./);
  await lot(page).locator("[data-mig-run]").click(); await lot(page).locator("[data-mig-final]").waitFor();
  assert.equal(await final(page), "2 séances sont revenues. 1 y était déjà. 1 reste de côté.");
  assert.doesNotMatch(await lisible(page), TECHNIQUE); assert.equal(await lot(page).locator("[data-mig-journal]").getAttribute("href"), "/journal");
  await lot(page).getByText("Voir le détail").click();
  assert.match(plat(await lot(page).locator("details").innerText()), /^Voir le détail De côté : 1 Séance archivée dans l’export : elle reste hors du journal\. carnet-titan\.json/, "la raison d'abord");
  await lot(page).getByRole("button", { name: "Revenues" }).click(); await lot(page).locator('[data-mig-filter="added"][aria-pressed="true"]').waitFor();
  assert.equal(await lot(page).locator("[data-mig-report-row]").count(), 2, "le volet reste ouvert"); assert.match(plat(await lot(page).locator("details").innerText()), /Retirer ce lot/);
  const envoi = srv.appels.filter(([n]) => n === "titan_carnet_rows_v1").flatMap(([, a]) => a.p_items);
  assert.ok(srv.appels.some(([n]) => n === "titan_carnet_open_v1")); assert.ok(!srv.appels.some(([n]) => n === "titan_import_batch_open_v1"));
  assert.ok(!/avg_hr|"xp"/.test(JSON.stringify(envoi)), "ni mesure de santé sans accord, ni XP");
  assert.equal(srv.logs.length, 4); assert.ok(srv.logs.slice(2).every((l) => l.xp === 0));
  await lot(page).locator("[data-mig-back]").click(); await lot(page).getByText("2 séances sont revenues.").waitFor();
  // Une deuxième fois, le même fichier : tout y est, il n'y a rien à reprendre.
  await page.waitForFunction(() => window.state.history.length === 3);
  await choisir(page, texte); await lot(page).locator("[data-mig-bilan]").waitFor();
  assert.equal(await bilan(page), "Aucune séance ne revient aujourd’hui. 3 sont déjà dans ton journal. 1 reste de côté."); assert.equal(await lot(page).locator("[data-mig-run]").count(), 0);
  // Un appareil au journal encore vide croit qu'elles manquent : le serveur les reconnaît, rien ne se double.
  await lot(page).locator("[data-mig-back]").click(); await page.evaluate(() => { window.state.history = []; window.state.archivedHistory = []; });
  await choisir(page, texte); await lot(page).locator("[data-mig-run]").click(); await lot(page).locator("[data-mig-final]").waitFor();
  assert.equal(await final(page), "Aucune séance n’est revenue. 3 y étaient déjà. 1 reste de côté.");
  assert.equal(srv.logs.length, 4);
  assert.deepEqual(erreurs, []);
});

test("un carnet modifié n'entre pas, un carnet abîmé non plus : la phrase dit pourquoi", async (t) => {
  const texte = await faireCarnet(journal()), srv = serveur({ logs: [] }), { page } = await reglages(t, srv, { chemin: "/reglages#importer" });
  await choisir(page, texte.replace('"valeur":10.2', '"valeur":99')); await lot(page).locator("[data-mig-error]").waitFor();
  assert.match(plat(await lot(page).locator("[data-mig-error]").innerText()), /Ce carnet a été modifié depuis que TITAN l’a scellé\. Il ne peut pas être importé\. Tu peux toujours le lire\. Lire ce carnet/);
  assert.equal(await lot(page).locator("[data-mig-lire]").getAttribute("href"), "/lire-mon-carnet");
  // Le refus se voit (ambre) et s'annonce : une alerte que les lecteurs d'écran lisent.
  assert.match(plat(await lot(page).getByRole("alert").innerText()), /^Ce carnet a été modifié/);
  assert.equal(await lot(page).getByRole("alert").evaluate((e) => getComputedStyle(e).color), "rgb(240, 162, 74)");
  await choisir(page, texte.slice(0, 900)); await lot(page).getByText("Ce carnet est abîmé ou incomplet.").waitFor();
  assert.equal(await lot(page).locator("[data-mig-lire]").count(), 0);
  assert.ok(!srv.appels.some(([n]) => /open|rows/.test(n)), "rien n'est parti");
});

test("le carnet d'un autre compte : rien sans confirmation, et les séances récentes attendent, date à l'appui", async (t) => {
  const texte = await faireCarnet(journal(), { marque: "a".repeat(32) }), srv = serveur({ logs: [] }), { page } = await reglages(t, srv, { chemin: "/reglages#importer" });
  await choisir(page, texte); await lot(page).locator("[data-mig-mienne]").waitFor();
  assert.match(await bilan(page), /^2 séances vont revenir\. 1 attend le \d+(er)? \S+\. 1 reste de côté\.$/);
  assert.equal(plat(await lot(page).locator("[data-mig-attend]").innerText()), "Les séances de moins de 30 jours attendent. Ce délai garde les classements justes. Rouvre ce fichier à cette date.");
  assert.match(await lisible(page), /Ce carnet vient d’un autre compte\. Ces séances sont les miennes Changer de fichier Reprendre 2 séances$/, "la question est juste au-dessus du bouton");
  assert.ok(await lot(page).locator("[data-mig-run]").isDisabled());
  await lot(page).getByText("Voir le détail").click(); await lot(page).getByText("En attente").first().click();
  assert.match(await lisible(page), /Séance \d : [^:]+ \d+ \S+ \d{4}(,| à) \d?\d:\d\d/, "celle qui attend dit son jour"); assert.doesNotMatch(await lisible(page), /—/);
  await lot(page).getByLabel("Ces séances sont les miennes").check();
  await lot(page).locator("[data-mig-run]:enabled").click(); await lot(page).locator("[data-mig-final]").waitFor();
  assert.equal(srv.logs.length, 2); assert.ok(srv.appels.filter(([n]) => n === "titan_carnet_rows_v1").every(([, a]) => a.p_mark === null), "aucune marque n'est envoyée");
  assert.match(await final(page), /^2 séances sont revenues\. 1 attend le \d+(er)? \S+\. 1 reste de côté\.$/);
  await lot(page).getByText("Voir le détail").click(); assert.match(plat(await lot(page).locator("details").innerText()), /Séance \d : En attente/);
});

test("sans marque, non scellé, ou clé inconnue : chacun sa phrase, jamais « modifié »", async (t) => {
  const { page } = await reglages(t, serveur({ logs: [] }), { chemin: "/reglages#importer" }), autre = cleJetable();
  const inconnu = C.ecrire(await C.sceller(C.composer({ trainingLogs: journal() }, { noms: noms(phrase) }), { cle: autre.id, compte: MIENNE, signer: autre.signer }));
  for (const [texte, etat, phraseDite] of [[await faireCarnet(journal(), { marque: null }), "scelle", /Ce carnet ne dit pas de quel compte il vient\. Enregistres-en un nouveau : il le dira\./], [await faireCarnet(journal(), { scelle: false }), "libre", /Carnet non scellé\./], [inconnu, "cle_inconnue", /Sceau non reconnu par cette version de TITAN\./]]) {
    await choisir(page, texte); await lot(page).locator(`[data-mig-carnet="${etat}"]`).waitFor();
    const dit = plat(await lot(page).innerText()); assert.match(dit, phraseDite); assert.match(dit, /1 attend le /); assert.doesNotMatch(dit, /modifié/i);
    await lot(page).locator("[data-mig-back]").click();
  }
  // Le même carnet, rangé par ordre alphabétique par un autre outil : le contenu passe devant, et le sceau tient.
  await choisir(page, JSON.stringify(JSON.parse(C.canonique(JSON.parse(await faireCarnet(journal(), { marque: MIENNE })))), null, 2)); await lot(page).locator('[data-mig-carnet="scelle"]').waitFor();
});

test("un serveur sans la migration, ou le drapeau fermé : l'import d'un ancien export, et l'écran promet moins", async (t) => {
  for (const o of [{ migration: false }, { marque: null }]) {
    const srv = serveur({ logs: [], ...o }), { page } = await reglages({ after: null }, srv, { chemin: "/reglages#importer", drapeau: false });
    if (o.marque === null) srv.marque = null;
    await choisir(page, await faireCarnet(journal())); await lot(page).locator("[data-mig-carnet]").waitFor();
    const dit = plat(await lot(page).innerText()); assert.match(dit, /2 séances vont revenir\. 1 attend le /); await lot(page).getByText("Voir le détail").click(); assert.match(await lisible(page), /Non repris : exercices, mesures, corrections, aventure, niveau et XP/);
    await lot(page).locator("[data-mig-run]").click(); await lot(page).locator("[data-mig-final]").waitFor();
    assert.equal(srv.appels.find(([n]) => n === "titan_import_batch_open_v1")[1].p_format, "titan_json"); assert.equal(srv.logs.length, 2);
    await page.context().close();
  }
});

test("les séances qui attendaient reviennent avec le même fichier, une fois leur délai passé", async (t) => {
  const texte = await faireCarnet(journal(), { marque: "a".repeat(32) }), srv = serveur({ logs: [] }), { page, erreurs } = await reglages(t, srv, { chemin: "/reglages#importer" });
  const importer = async () => { await choisir(page, texte); await lot(page).getByLabel("Ces séances sont les miennes").check(); await lot(page).locator("[data-mig-run]:enabled").click(); await lot(page).locator("[data-mig-final]").waitFor(); };
  await importer(); assert.equal(srv.logs.length, 2); await lot(page).locator("[data-mig-back]").click(); await page.waitForFunction(() => window.state.history.length === 2);
  // Vingt-cinq jours plus tard, pour la page et pour le serveur.
  srv.avance = 25 * 864e5; await page.evaluate((plus) => { const vrai = Date.now; Date.now = () => vrai() + plus; }, srv.avance);
  await choisir(page, texte); await lot(page).locator("[data-mig-bilan]").waitFor();
  assert.equal(await bilan(page), "1 séance va revenir. 2 sont déjà dans ton journal. 1 reste de côté.");
  await lot(page).locator("[data-mig-back]").click(); await importer();
  assert.equal(await final(page), "1 séance est revenue. 2 y étaient déjà. 1 reste de côté."); assert.equal(srv.logs.length, 3); assert.deepEqual(erreurs, []);
});

test("le rapport ne se relit pas : l'écran dit quand même ce qui est revenu, sans proposer de recommencer", async (t) => {
  const texte = await faireCarnet(journal(), { scelle: false }), srv = serveur({ logs: [] }), { page } = await reglages(t, srv, { chemin: "/reglages#importer" }), vrai = srv.repondre;
  srv.repondre = (nom, a) => (nom === "titan_import_batch_v1" ? { __erreur: { code: "57014", message: "canceling statement due to statement timeout" } } : vrai(nom, a));
  await choisir(page, texte); await lot(page).locator("[data-mig-run]").click(); await lot(page).locator("[data-mig-final]").waitFor();
  assert.match(await final(page), /^2 séances sont revenues\./); assert.equal(await lot(page).locator("[data-mig-run]").count(), 0);
});

test("une séance récente déjà au journal n'attend pas : elle y est", async (t) => {
  const texte = await faireCarnet(journal(), { scelle: false }), srv = serveur({ logs: journal() }), { page } = await reglages(t, srv, { chemin: "/reglages#importer" });
  await choisir(page, texte); await lot(page).locator("[data-mig-bilan]").waitFor();
  assert.equal(await bilan(page), "Aucune séance ne revient aujourd’hui. 3 sont déjà dans ton journal. 1 reste de côté.");
  await lot(page).getByRole("link", { name: "Voir mon journal" }).click(); await page.waitForURL(/\/journal$/);
});

test("5 000 séances : par paquets, coupé par la limite du jour, repris sans doublon", async (t) => {
  const logs = Array.from({ length: 5000 }, (_, i) => seance(i + 1, new Date(Date.now() - 40 * 864e5 - i * 9 * 36e5).toISOString())), srv = serveur({ logs: [], budget: 3000 }), { page } = await reglages(t, srv, { chemin: "/reglages#importer" });
  const texte = await faireCarnet(logs);
  await choisir(page, texte); await lot(page).locator("[data-mig-run]").click();
  await lot(page).locator('[data-mig-paused="limited"]').waitFor({ timeout: 60000 });
  assert.match(plat(await lot(page).locator("[data-mig-paused]").innerText()), /Limite du jour atteinte : 5 000 séances par jour/);
  assert.equal(srv.logs.length, 3000); assert.equal(plat(await lot(page).locator("[data-mig-progress]").innerText()), "3 000 séances sur 5 000"); assert.doesNotMatch(await lisible(page), TECHNIQUE);
  srv.budget = 5000; await page.keyboard.press("Escape"); await lot(page).waitFor({ state: "detached" });
  await page.evaluate(() => window.titanHistoryMigration.open());
  await choisir(page, texte); await lot(page).locator("[data-mig-run]").click(); await lot(page).locator("[data-mig-final]").waitFor({ timeout: 60000 });
  assert.equal(srv.logs.length, 5000); assert.equal(srv.lots.length, 1);
  assert.ok(srv.appels.filter(([n]) => n === "titan_carnet_rows_v1").every(([, a]) => a.p_items.length <= 50));
});

test("refermer la fenêtre puis la rouvrir aussitôt : elle est là, et le carnet se choisit", async (t) => {
  const { page } = await reglages(t, serveur({ logs: [] }), { chemin: "/reglages#importer" });
  await page.locator("dialog[open] [data-source-import]").click(); await lot(page).locator("[data-mig-file]").waitFor({ state: "attached" });
  // Une fenêtre fermée reste un instant dans la page : la rouvrir à cet instant ne doit pas rendre celle qui part.
  await page.evaluate(() => { document.querySelector("dialog.mig-sheet").close(); window.titanHistoryMigration.open(); return new Promise((f) => setTimeout(f, 0)); });
  assert.equal(await lot(page).count(), 1);
  await choisir(page, await faireCarnet([seance(1, ilYA(400))])); await lot(page).locator("[data-mig-run]").waitFor();
});

test("le compte change pendant la préparation : rien ne s'enregistre pour l'autre", async (t) => {
  const srv = serveur({ logs: journal() }); let laisser; const attend = new Promise((r) => { laisser = r; }), vrai = srv.sceller; srv.sceller = async (q) => { await attend; return vrai(q); };
  const { page } = await reglages(t, srv), f = await ouvrirMien(page); let telecharge = 0; page.on("download", () => telecharge++);
  await f.locator("[data-carnet-enregistrer]").click(); await f.getByText("Préparation du carnet…").waitFor();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("titan:account-changing")));
  await f.waitFor({ state: "detached" }); const reponse = page.waitForResponse(/carnet-sceau/); laisser(); await reponse; await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  assert.equal(telecharge, 0);
});
