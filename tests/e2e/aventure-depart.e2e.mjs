// L5 (AVE-02, AVE-03, décision D3) : l'aventure démarre toute seule, avant l'envoi de la première séance ou à l'ouverture de l'onglet.
// Le serveur simulé compte comme le vrai (tests/e2e/_aventure.mjs) ; chaque appel est noté dans l'ordre où il arrive.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, noter, ouvrir, plat, resultat } from "./_aventure.mjs";
demarrer();

const utiles = (page) => page.evaluate(() => window.srv.appels.filter(a => a === "start" || a === "seance" || a === "claim"));
const attendre = (page, mots) => page.waitForFunction((m) => JSON.stringify(window.srv.appels.filter(a => m.includes(a))) === JSON.stringify(m), mots, { timeout: 20000 });
const terminer = (page) => resultat(page).locator('[data-resultat="terminer"]');

test("première séance d'aujourd'hui : départ, puis envoi, puis la balise 1 s'allume dans le résultat", async () => {
  const { page, context, aller, erreurs } = await ouvrir("nouveau", null);
  try {
    await aller("/training?sport=running");
    await noter(page);
    await resultat(page).waitFor({ timeout: 8000 });
    await page.waitForFunction(() => /Balise\s1 allumée/.test(document.querySelector('[data-test="resultat"] [data-balise="allumee"]')?.textContent || ""));
    assert.deepEqual(await utiles(page), ["start", "seance", "claim"]);
    assert.deepEqual(await page.evaluate(() => window.srv.etat.snapshot.campaigns.filter(c => c.chapter).map(c => [c.id, c.chapter, c.route])), [["aube", 2, "rhythm"]]);
    await terminer(page).click();
    await page.locator('dialog[open][data-test="balise"]').waitFor();
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("première séance datée d'hier : enregistrée normalement, le résultat ne parle pas de l'aventure", async () => {
  const { page, context, aller, erreurs } = await ouvrir("nouveau", null);
  try {
    await aller("/training?sport=running");
    await noter(page, { hier: true });
    await resultat(page).waitFor({ timeout: 8000 });
    await resultat(page).locator('[data-xp="confirmee"]').waitFor();
    await page.waitForFunction(() => window.TitanAdventure.snapshot?.campaigns[0].chapter === 1);
    assert.deepEqual(await utiles(page), ["start", "seance"]);
    assert.equal(await resultat(page).locator("[data-balise]").count(), 0);
    assert.doesNotMatch(plat(await resultat(page).innerText()), /balise|aventure/i);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("départ refusé : la séance part quand même, une seule fois ; le départ est refait à l'envoi suivant", async () => {
  const { page, context, aller, erreurs } = await ouvrir("nouveau", null, { modes: { start: "echec" } });
  try {
    await aller("/training?sport=running");
    await noter(page);
    await resultat(page).locator('[data-xp="confirmee"]').waitFor({ timeout: 8000 });
    assert.deepEqual(await utiles(page), ["start", "seance"]);
    assert.equal(await page.evaluate(() => Object.keys(window.srv.etat.recus).length), 1);
    await terminer(page).click();
    await page.waitForURL("**/aujourdhui");
    await page.evaluate(() => { window.srv.mode("start", ""); window.srv.oublier(); });
    await aller("/training?sport=running");
    await noter(page, { distance: "5", encore: true });
    await resultat(page).waitFor({ timeout: 8000 });
    await attendre(page, ["start", "seance", "claim"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("départ sans réponse : le résultat s'affiche tout de suite, la séance part au plus tard six secondes après, une seule fois", async () => {
  const { page, context, aller, erreurs } = await ouvrir("nouveau", null, { modes: { start: "muet" } });
  try {
    await aller("/training?sport=running");
    const debut = Date.now();
    await noter(page);
    await resultat(page).waitFor({ timeout: 3000 });
    const affiche = Date.now() - debut;
    assert.ok(affiche < 3000, `${affiche} ms`);
    assert.ok(!(await utiles(page)).includes("seance"), "l'envoi attend encore, l'écran non");
    assert.equal(await page.evaluate(() => window.TitanQueue.list().length), 1, "la séance est gardée sur l'appareil");
    await attendre(page, ["start", "seance"]);
    const envoi = Date.now() - debut;
    assert.ok(envoi >= 5500 && envoi < 9000, `${envoi} ms`);
    await resultat(page).locator('[data-xp="confirmee"]').waitFor();
    assert.equal(await page.evaluate(() => Object.keys(window.srv.etat.recus).length), 1);
    // Page fermée pendant l'attente : le départ reste à refaire, et passe au prochain envoi.
    await page.evaluate(() => { window.srv.mode("start", ""); window.srv.oublier(); });
    await aller("/training?sport=running");
    await noter(page, { distance: "5", encore: true });
    await resultat(page).waitFor({ timeout: 8000 });
    await attendre(page, ["start", "seance", "claim"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("déjà un historique, aventure jamais ouverte : rien à l'envoi, départ à l'ouverture de l'onglet", async () => {
  const { page, context, aller, erreurs } = await ouvrir("regulier", null, { changer: (d) => { for (const c of d.rpc.titan_adventure_snapshot.campaigns) Object.assign(c, { chapter: 0, started_at: null, completed_at: null, target: 0, evidence: { days: 0, effort: 0, source_ids: [] } }); d.rpc.titan_adventure_snapshot.rewards = []; d.rpc.titan_adventure_snapshot.selected_world = "aube"; } });
  try {
    await aller("/training?sport=running");
    await noter(page);
    await resultat(page).locator('[data-xp="confirmee"]').waitFor({ timeout: 8000 });
    assert.deepEqual(await utiles(page), ["seance"]);
    assert.equal(await resultat(page).locator("[data-balise]").count(), 0);
    await aller("/adventure");
    await page.locator('[data-mission="depart"]').waitFor();
    assert.deepEqual(await utiles(page), ["seance", "start"]);
    assert.match(plat(await page.locator("[data-mission]").innerText()), /Ta prochaine séance compte pour la première balise\./);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("deux onglets Aventure ouverts ensemble : un seul départ, la même carte des deux côtés", async () => {
  const { page, context, aller, onglet, erreurs } = await ouvrir("nouveau", null, { modes: { start: 400 } });
  try {
    const second = await onglet();
    await Promise.all([aller("/adventure"), aller("/adventure", second)]);
    for (const p of [page, second]) await p.locator('[data-mission="depart"]').waitFor();
    assert.deepEqual(await utiles(page), ["start"]);
    assert.equal(await page.locator("[data-mission]").innerText(), await second.locator("[data-mission]").innerText());
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une fois parti, plus aucune requête de plus : la séance suivante fait les mêmes appels qu'un compte déjà en route", async () => {
  // Plus rien ne part depuis une seconde : le compte est complet.
  const calme = (page) => page.evaluate(async () => { const n = () => window.srv.appels.length + window.__connected.rpcCalls.length; for (let avant = -1; avant !== n();) { avant = n(); await new Promise(ok => setTimeout(ok, 1000)); } });
  const compter = async (page, aller, encore = false) => {
    await aller("/training?sport=running");
    await calme(page);
    // La carte se relit 150 ms après une séance écrite, puis à sa confirmation ; une relecture demandée pendant une autre n'en fait
    // qu'une. Le serveur répond ici en 0,5 s et 0,9 s, comme un vrai : l'ordre, donc le nombre, ne dépend plus de la machine.
    await page.evaluate(() => { window.srv.oublier(); window.__connected.rpcCalls.length = 0; window.srv.mode("seance", 500); window.srv.mode("snapshot", 900); });
    await noter(page, { distance: "6", encore });
    await resultat(page).locator('[data-xp="confirmee"]').waitFor({ timeout: 8000 });
    await calme(page);
    await page.evaluate(() => { window.srv.mode("seance", 0); window.srv.mode("snapshot", 0); });
    return page.evaluate(() => [...window.srv.appels, ...window.__connected.rpcCalls.map(c => c[0])].sort());
  };
  // Le même compte, la même balise 2 en cours : une fois avec le module, une fois sans lui.
  const enRoute = (d) => { const c = d.rpc.titan_adventure_snapshot.campaigns[0]; Object.assign(c, { chapter: 2, target: 2, route: "rhythm", started_at: new Date().toISOString() }); };
  const avec = await ouvrir("nouveau", null, { changer: enRoute }), sans = await ouvrir("nouveau", null, { changer: enRoute });
  try {
    await sans.context.route("**/js/app/aventure-depart.js*", r => r.fulfill({ contentType: "text/javascript", body: "" }));
    // Deux relectures qui se croisent n'en font qu'une : sur une machine chargée, le nombre bouge d'une mesure à l'autre. On remesure alors,
    // deux fois au plus ; une requête de plus à chaque séance ne donnerait jamais deux mesures égales.
    let a = await compter(avec.page, avec.aller), b = await compter(sans.page, sans.aller);
    for (let i = 0; i < 2 && a.join() !== b.join(); i++) { a = await compter(avec.page, avec.aller, true); b = await compter(sans.page, sans.aller, true); }
    assert.deepEqual(a, b);
    assert.equal(a.filter(n => n === "start").length, 0);
    assert.equal(a.filter(n => n === "seance").length, 1);
    assert.equal(JSON.parse(await avec.page.evaluate(() => Object.entries(localStorage).find(([k]) => k.startsWith("titan_depart_v1:"))[1])).etat, "fait");
    let c = await compter(avec.page, avec.aller, true);
    for (let i = 0; i < 2 && c.join() !== a.join(); i++) c = await compter(avec.page, avec.aller, true);
    assert.deepEqual(c, a);
  } finally { await avec.context.close(); await sans.context.close(); }
});

test("sans compte : départ sur l'appareil, la première séance du jour allume la balise 1", async () => {
  const { page, context, aller, erreurs } = await ouvrir(null, null);
  try {
    await aller("/training?sport=running");
    await noter(page);
    await resultat(page).waitFor({ timeout: 8000 });
    await page.waitForFunction(() => /Balise\s1 allumée/.test(document.querySelector('[data-test="resultat"] [data-balise="allumee"]')?.textContent || ""));
    assert.equal(await page.evaluate(() => window.TitanAdventure.snapshot.campaigns[0].chapter), 2);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("sans compte puis avec un compte : « start » passe avant la reprise des séances, et la balise déjà vue ne se rejoue pas", async () => {
  const { page, context, aller, erreurs } = await ouvrir("nouveau", null);
  try {
    await aller("/aujourdhui");
    // Ce que l'appareil gardait avant la création du compte : une séance d'aujourd'hui, la balise 1 allumée.
    await page.evaluate(async () => {
      const invite = "guest_11111111-2222-4333-8444-555555555555", id = crypto.randomUUID(), maintenant = new Date().toISOString();
      localStorage.setItem("titan_guest_device_id_v1", invite);
      localStorage.setItem(`titan_adventure_v1:${invite}`, JSON.stringify({ owner: invite, rewards: [{ world: "aube", chapter: 1, source_ids: [id], earned_at: maintenant }], campaigns: [{ id: "aube", chapter: 2 }] }));
      await window.TitanQueue.saveHistory(invite, [{ id, client_event_id: id, sport: "running", category: "training", val: 5, unit: "km", date: maintenant, created_at: maintenant, details: { client_event_id: id, duration: 30, val1: 5, val2: 30 }, syncStatus: "local" }]);
      window.srv.oublier();
      await window.TitanData.importGuestSessions();
    });
    assert.deepEqual(await utiles(page), ["start", "seance"]);
    assert.equal(await page.evaluate(() => window.TitanDepart.dejaVue("aube", 1)), true);
    // La balise 1 se rallume sur le serveur à l'ouverture de l'onglet, sans rejouer son moment.
    await aller("/adventure");
    await page.locator('[data-mission="encours"]').waitFor();
    assert.deepEqual(await utiles(page), ["start", "seance", "claim"]);
    assert.equal(await page.locator("dialog[open]").count(), 0);
    assert.equal(await page.evaluate(() => window.TitanAdventure.snapshot.campaigns[0].chapter), 2);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
