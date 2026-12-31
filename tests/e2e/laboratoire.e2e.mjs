// N7 : le laboratoire de performances sur le site. Comptes de démonstration, sorties inventées, réseau coupé, horloge du serveur simulé.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { avecTraces } from "../fixtures/labo-traces.mjs";
import { demarrer, feuille, ouvrir, plat, rangee, releve, tenirServeur } from "./_progres.mjs";
demarrer();
const NOW = new Date("2026-12-24T12:00:00+01:00"), LABO = "/stats?mesure=laboratoire";
const DROIT = "screens.laboratoire";
/** Le laboratoire ouvert. accord : la réponse sur les données de santé, comme l'appareil la garde. */
async function labo(nom, chemin = LABO, { traces = 0, accord = false, changer = null, ...o } = {}) {
  let owner = "";
  const x = await ouvrir(nom, "/journal", { now: NOW, ...o, changer: (d) => { d.flags[DROIT] = true; owner = d.owner; if (traces) avecTraces(d, { accord, garder: traces, sports: ["running"] }); changer?.(d); } });
  if (accord) await x.page.evaluate((id) => localStorage.setItem(`titan_accords_v1:${id}`, JSON.stringify({ health_consent: { granted: true, at: "2026-06-01T08:00:00.000Z", version: 1 } })), owner);
  await x.aller(chemin);
  await x.page.locator("[data-laboratoire]").waitFor();
  return { ...x, owner };
}
const texteDe = async (page) => plat(await page.locator("main").innerText());
/** Les sorties sont lues : la barre d'avance est partie et il ne reste rien à lire. */
const lues = (page) => page.waitForFunction(() => !document.querySelector('[data-lecture], [data-labo="lire"]'), null, { timeout: 15000 });
const appels = (page, nom) => page.evaluate((nom) => window.__connected.rpcCalls.filter(([n]) => n === nom).length, nom);

test("drapeau fermé : aucune entrée, aucun fichier du laboratoire, et l'adresse directe le dit", async () => {
  const { page, context, erreurs, aller } = await ouvrir("abonne", "/stats", { now: NOW });
  try {
    const demandes = [];
    page.on("request", (r) => { if (/(laborato|graphiques-labo|bilan-pdf|resume-trace)[\w-]*\.(js|css)/.test(r.url())) demandes.push(r.url()); });
    await page.locator("[data-autres]").click();
    await feuille(page).waitFor();
    assert.equal(await feuille(page).locator('a[href*="laboratoire"]').count(), 0);
    await aller(LABO);
    await page.getByText("Le laboratoire n’est pas ouvert pour le moment.").waitFor();
    assert.equal(await page.locator('main a[href="/stats"]').count() > 0, true);
    assert.deepEqual(demandes, []);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("depuis Statistiques, une question principale, deux autres, et tout tient de 320 à 1 440 px", async () => {
  const { page, context, erreurs, aller } = await labo("regulier", "/stats?mesure=laboratoire");
  try {
    await aller("/stats");
    await page.locator("[data-autres]").click();
    await feuille(page).locator('a[href="/stats?mesure=laboratoire"]').click();
    await page.locator("[data-laboratoire]").waitFor();
    assert.equal(await page.title(), "Laboratoire, Progrès — TITAN");
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      assert.equal(await page.locator("[data-laboratoire] .lab-fig figure").count(), 1, "une seule question principale");
      assert.ok(await page.locator("[data-laboratoire] .lab-autre").count() <= 2);
      const r = await releve(page);
      if (process.env.LISTE) console.log(width, r.vus, r.ecrans.toFixed(2), r.commandes);
      assert.equal(r.large, 0, `${width} px : rien ne déborde`);
      assert.deepEqual(r.petites, [], `${width} px`);
      assert.ok(r.vus <= 135 && r.commandes <= 20, `${width} px : ${r.vus} mots, ${r.commandes} commandes`);
    }
    // La réponse et son dessin se voient sans défiler.
    await page.setViewportSize({ width: 390, height: 844 });
    const chiffre = await page.locator(".lab-chiffre").first().boundingBox();
    assert.ok(chiffre.y + chiffre.height < 844 - 64);
    const dit = await texteDe(page);
    assert.match(dit, /Sur \d+ séances/, "la réponse dit sur quoi elle repose");
    assert.doesNotMatch(dit, /undefined|NaN|laboratoire\.|\{\w+\}|écart|blessure|surentra/i);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("sans TITAN+, les analyses libres répondent, les autres disent leur question et l'offre ; aucune sortie n'est demandée", async () => {
  const { page, context, erreurs, aller } = await labo("regulier", LABO, { traces: 20, accord: true });
  try {
    assert.equal(await page.locator(".lab-liste [data-une]").count(), 8);
    const fermees = await page.locator(".lab-liste .lig", { hasText: "TITAN+" }).count();
    assert.equal(fermees, 7, "cinq analyses, composer et le bilan");
    for (const [sport, id] of [["running", "coeur"], ["running", "efforts"], ["running", "pente"], ["running", "cycle"], ["running", "jours"], ["tous", "sommeil"], ["muscu_gym", "muscles"], ["running", "composer"]]) {
      await aller(`${LABO}&sport=${sport}&analyse=${id}`);
      const offre = page.locator("[data-offre]"), exemple = page.locator("[data-exemple]");
      await offre.waitFor();
      assert.equal(await offre.locator('a[href="/profile#titan-plus"]').count(), 1);
      // Le seul dessin est un exemple : marqué dans son cadre, identique pour tout le monde, et sans commande.
      assert.equal(await page.locator("main figure").count(), 1, `${id} : un seul dessin`);
      assert.equal(await exemple.locator("figure").count(), 1, `${id} : et il est dans le cadre de l'exemple`);
      assert.match((await exemple.innerText()).replace(/\s+/g, " "), /^Exemple Des séances inventées, pas les tiennes\./, id);
      assert.equal(await exemple.getAttribute("role"), "img");
      assert.equal(await exemple.getAttribute("aria-label"), "Exemple. Des séances inventées, pas les tiennes.");
      assert.equal(await exemple.locator("[inert] figure").count(), 1, `${id} : rien à toucher, rien à lire comme une vraie valeur`);
      assert.equal(await page.locator(".lab-chiffre, .lab-base .valeurs").count(), 0, `${id} : aucune réponse annoncée`);
      // Le dessin « avant et après » garde son propre fond : une règle de Progrès le recouvrait d'un bloc gris.
      if (id === "cycle") assert.deepEqual(await page.locator(".gr-voie").evaluateAll((xs) => xs.map((x) => [getComputedStyle(x).backgroundColor, getComputedStyle(x.querySelector(".pt")).marginTop])), Array(2).fill(["rgba(0, 0, 0, 0)", "0px"]));
    }
    await aller(`${LABO}&sport=muscu_gym&analyse=force`);
    await page.locator(".lab-chiffre").waitFor();
    assert.equal(await page.locator('[data-labo="comparer"]').count(), 0);
    assert.equal(await page.locator('main a[href="/profile#titan-plus"]').count(), 1);
    assert.equal(await appels(page, "titan_routes_v1"), 0);
    await aller(LABO);
    await page.locator('[data-labo="bilan"]').click();
    await feuille(page).getByText("TITAN+ réunit tes analyses et ton mot dans un PDF.").waitFor();
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("sans TITAN+, une seule analyse s'essaie un jour sur ses vraies séances ; ensuite l'offre revient (N10)", async () => {
  const { page, context, erreurs, aller, owner } = await labo("regulier", `${LABO}&sport=running&analyse=pente`, { traces: 20, accord: true });
  const garde = () => page.evaluate((id) => JSON.parse(localStorage.getItem(`titan_labo_essai_v1:${id}`)), owner), essayer = page.getByRole("button", { name: "Essayer sur mes séances" });
  try {
    await page.getByText("Un jour, pour une seule analyse. Sans paiement.").waitFor();
    assert.equal(await garde(), null);
    assert.equal(await appels(page, "titan_routes_v1"), 0, "rien n'est demandé avant le geste");
    await essayer.click();
    await page.getByText("L’essai commence avec le premier résultat.").waitFor();
    assert.deepEqual(await garde(), { id: "pente", a: null });
    await page.locator('[data-labo="lire"]').click();
    await lues(page);
    await page.getByText(/^Essai\souvert\sjusqu’au\s25\sdécembre,\s12:\d\d\.$/).waitFor();
    assert.equal(await page.locator("[data-exemple]").count(), 0);
    assert.equal(await page.locator('.lab-chiffre').count(), 1);
    assert.match(await page.locator('[data-une="pente"]').innerText(), /Essai/);
    for (const width of [320, 390, 1440]) { await page.setViewportSize({ width, height: 844 }); const r = await releve(page); assert.equal(r.large, 0, `${width} px`); assert.deepEqual(r.petites, [], `${width} px`); }
    // Une seule : une autre analyse montre l'offre, sans bouton d'essai.
    await aller(`${LABO}&sport=running&analyse=coeur`);
    await page.locator("[data-offre]").waitFor();
    assert.equal(await essayer.count(), 0);
    // Le jour passé, la même analyse redevient l'offre.
    await page.evaluate((id) => { const cle = `titan_labo_essai_v1:${id}`, v = JSON.parse(localStorage.getItem(cle)); localStorage.setItem(cle, JSON.stringify({ ...v, a: v.a - 86400000 })); }, owner);
    await aller(`${LABO}&sport=running&analyse=pente`);
    await page.locator("[data-offre]").waitFor();
    assert.equal(await essayer.count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un abonné lit ses sorties une fois ; la courbe arrive, et la visite suivante ne redemande rien", async () => {
  const { page, context, erreurs, aller, owner } = await labo("abonne", `${LABO}&sport=running&analyse=coeur`, { traces: 30, accord: true });
  try {
    const bouton = page.locator('[data-labo="lire"]');
    await bouton.waitFor();
    assert.match(plat(await bouton.innerText()), /^Lire \d+ sorties$/);
    await bouton.click();
    await lues(page);
    await page.locator(".gr-nuage .gr-p").first().waitFor();
    assert.ok(await page.locator(".gr-nuage .gr-p").count() >= 20);
    assert.match(await texteDe(page), /battements/);
    const lectures = await appels(page, "titan_route_get_v1");
    assert.ok(lectures >= 20);
    const garde = await page.evaluate((id) => localStorage.getItem(`titan_labo_traces_v1:${id}`), owner);
    assert.doesNotMatch(garde, /lat|lon|segs|track/, "l'appareil garde un résumé, jamais le tracé ni un lieu");
    await aller(`${LABO}&sport=running&analyse=coeur`);
    await page.locator(".gr-nuage .gr-p").first().waitFor();
    assert.equal(await appels(page, "titan_route_get_v1"), 0, "une sortie n'est lue qu'une fois");
    await page.locator('[data-labo="comparer"]').click();
    await page.locator(".lab-contre").waitFor();
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("sans accord sur les données de santé : pas de cardio à l'écran, rien de gardé, et les autres analyses marchent", async () => {
  const { page, context, erreurs, aller, owner } = await labo("abonne", `${LABO}&sport=running&analyse=efforts`, { traces: 30 });
  try {
    await page.locator('[data-labo="lire"]').click();
    await lues(page);
    await page.locator(".gr-courbes .gr-p").first().waitFor();
    assert.doesNotMatch(await page.evaluate((id) => localStorage.getItem(`titan_labo_traces_v1:${id}`), owner), /coeur|"fc"/);
    await aller(`${LABO}&sport=running&analyse=coeur`);
    await page.getByText("Cette analyse lit une donnée de santé. Elle attend ton accord.").waitFor();
    assert.equal(await page.locator('[data-labo="accord"]').count(), 1);
    assert.equal(await page.locator(".gr-dessin").count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("la lecture s'arrête quand on le demande, garde ce qui est lu, et une panne se dit", async () => {
  const { page, context, erreurs } = await labo("abonne", `${LABO}&sport=running&analyse=efforts`, { traces: 30 });
  try {
    await tenirServeur(page, "^titan_route_get_v1$");
    const combien = async () => Number(/(\d+)/.exec(await page.locator('[data-labo="lire"]').innerText())[1]), avant = await combien();
    await page.evaluate(() => { window.srv.tenir = true; });
    await page.locator('[data-labo="lire"]').click();
    await page.waitForFunction(() => window.srv.sorties.length === 1);
    await page.evaluate(() => window.srv.sorties[0]());
    await page.waitForFunction(() => window.srv.sorties.length === 2);
    await page.locator('[data-labo="arreter"]').click();
    await page.evaluate(() => { window.srv.tenir = false; window.srv.sorties[1](); });
    await page.locator('[data-labo="lire"]').waitFor();
    assert.ok(await combien() < avant, "ce qui est lu ne se relit pas");
    await page.evaluate(() => { window.srv.erreur = { message: "TypeError: Failed to fetch" }; });
    await page.locator('[data-labo="lire"]').click();
    await page.locator('[data-labo="relire"]').waitFor();
    await page.getByText("Des sorties n’ont pas pu être lues.").waitFor();
    // Sans réseau, la phrase promet que la lecture reprendra : elle reprend seule, sans redemander.
    await context.setOffline(true);
    await page.getByText("Pas de réseau. La lecture reprendra avec lui.").waitFor();
    await page.evaluate(() => { window.srv.erreur = null; });
    await context.setOffline(false);
    await lues(page);
    await page.waitForFunction(() => !document.querySelector('[data-labo="relire"]'));
    await page.locator(".gr-courbes .gr-p").first().waitFor();
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("composer : un croisement impossible est expliqué ; gardée, l'analyse revient après un rechargement, puis se supprime", async () => {
  const { page, context, erreurs, aller } = await labo("abonne", `${LABO}&sport=running&analyse=composer`);
  try {
    const choisir = async (champ, nom) => { await page.locator(`[data-labo="champ:${champ}"]`).click(); await feuille(page).getByRole("radio", { name: nom, exact: true }).click(); await rangee(page); };
    await page.locator("main figure.gr").waitFor();
    await choisir("y", "Charge");
    await choisir("x", "Durée");
    await page.getByText("Ce croisement ne dirait rien.").waitFor();
    assert.equal(await page.locator('[data-labo="garder"]').count(), 0, "on ne garde pas ce qui ne dit rien");
    await choisir("y", "Durée");
    await choisir("x", "Jour de la semaine");
    await page.locator(".gr-groupes").waitFor();
    assert.doesNotMatch(await texteDe(page), /cause|grâce|à cause/);
    await page.locator('[data-labo="garder"]').click();
    await feuille(page).locator("input").fill("Mes jours longs");
    await feuille(page).locator("button[type=submit]").click();
    await rangee(page);
    await page.waitForURL(/analyse=[0-9a-f-]{36}$/);
    await page.locator("h1", { hasText: /^Mes jours longs$/ }).waitFor(); // l'adresse change un instant avant l'écran
    await aller(`${LABO}&sport=running`);
    await page.locator(".lab-liste").getByText("Mes jours longs").click();
    await page.locator(".gr-groupes").waitFor();
    await page.locator('[data-labo="supprimer"]').click();
    await feuille(page).getByRole("button", { name: "Supprimer l’analyse" }).click();
    await page.waitForURL(/sport=running$/);
    await page.locator(".lab-liste").waitFor();
    assert.equal(await page.getByText("Mes jours longs").count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("ranger : l'ordre choisi vaut pour ce sport, au clavier aussi, et reste après un rechargement", async () => {
  const { page, context, erreurs, aller } = await labo("regulier", `${LABO}&sport=running`);
  try {
    assert.equal(await page.locator(".lab-fig").getAttribute("data-analyse"), "rythme");
    await page.locator('[data-labo="ranger"]').click();
    await feuille(page).locator('[data-monter="charge"]').focus();
    await page.keyboard.press("Enter");
    assert.equal(await feuille(page).locator("[data-rang]").first().getAttribute("data-rang"), "charge");
    assert.equal(await page.evaluate(() => document.activeElement.closest("[data-rang]")?.getAttribute("data-rang")), "charge", "le clavier suit la ligne");
    await page.keyboard.press("Escape");
    await rangee(page);
    await page.locator('.lab-fig[data-analyse="charge"]').waitFor();
    await aller(`${LABO}&sport=running`);
    assert.equal(await page.locator(".lab-fig").getAttribute("data-analyse"), "charge");
    await aller(`${LABO}&sport=cycling`);
    assert.equal(await page.locator(".lab-fig").getAttribute("data-analyse"), "rythme", "un autre sport garde le sien");
    await aller(`${LABO}&sport=tous`);
    assert.equal(plat(await page.locator('.lab-sports [aria-current="page"]').innerText()), "Tous");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("le bilan : un PDF écrit sur l'appareil, avec le mot de l'athlète ; le suivant s'ouvre sur la même question", async () => {
  const { page, context, erreurs, aller } = await labo("abonne", `${LABO}&sport=running`);
  try {
    const envois = [];
    page.on("request", (r) => { if (r.method() !== "GET") envois.push(r.url()); });
    await page.locator('[data-labo="bilan"]').click();
    await feuille(page).locator("[data-question]").click();
    await feuille(page).getByRole("radio", { name: "Charge de la semaine" }).click();
    await page.waitForFunction(() => document.querySelectorAll("dialog[open]").length === 1);
    await feuille(page).locator("textarea").fill("Deux semaines calmes, puis une belle reprise.");
    const [fichier] = await Promise.all([page.waitForEvent("download"), feuille(page).locator("button[type=submit]").click()]);
    assert.equal(fichier.suggestedFilename(), "titan-bilan-2026-12.pdf");
    const s = readFileSync(await fichier.path(), "latin1");
    assert.ok(s.startsWith("%PDF-1.4") && s.trimEnd().endsWith("%%EOF"));
    assert.ok(s.includes("Deux semaines calmes"));
    assert.deepEqual(envois, [], "rien n'est envoyé");
    await rangee(page);
    await aller(`${LABO}&sport=running`);
    await page.locator('[data-labo="bilan"]').click();
    assert.match(plat(await feuille(page).locator("[data-question]").innerText()), /Charge de la semaine/);
    assert.equal(await feuille(page).locator("textarea").inputValue(), "Deux semaines calmes, puis une belle reprise.");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("texte à 200 % : les écrans d'un abonné ne débordent pas, de 320 à 390 px", async () => {
  const { page, context, erreurs, aller } = await labo("abonne", LABO, { traces: 5, accord: true, width: 320 });
  try {
    for (const width of [320, 360, 390]) for (const fin of ["&sport=running", "&sport=running&analyse=efforts", "&sport=muscu_gym&analyse=muscles", "&sport=bouldering&analyse=cotations", "&sport=swimming&analyse=nage", "&sport=running&analyse=composer", "&sport=tous"]) {
      await page.setViewportSize({ width, height: 844 });
      await aller(LABO + fin);
      await page.locator("[data-laboratoire]").waitFor();
      await lues(page);
      await page.addStyleTag({ content: "html{font-size:200%!important}" });
      const dehors = await page.evaluate(() => { const l = innerWidth; return [...document.querySelectorAll("main *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && r.right > l + 1 && getComputedStyle(e).position !== "absolute"; }).slice(0, 3).map((e) => e.outerHTML.slice(0, 120)); });
      assert.deepEqual(dehors, [], `${width} px, ${fin}`);
    }
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
