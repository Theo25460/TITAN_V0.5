// TITAN · N3 : le tracé d'un fichier de montre se garde quand la personne le demande, avec ses mesures, ses tours et ses pauses. Site construit,
// compte simulé, aucun hôte externe. Le serveur simulé note ce qu'il reçoit ; « sansMigration » joue celui qui ne connaît que la version 1.
import { RESULTAT, plat } from "./_seance.mjs";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { connectedScript } from "../../tools/visual/fixture-connected.mjs";
import { profil } from "../../tools/visual/profils.mjs";
import { completer } from "./_completer.mjs";

const ROOT = new URL("../..", import.meta.url).pathname, require = createRequire(import.meta.url);
const M = require("../fixtures/fichiers-montre.cjs"), T = require("../../js/core/trace.js");
let server, browser, BASE;
before(async () => {
  const port = await new Promise((resolve) => { const p = createServer(); p.listen(0, () => { const n = p.address().port; p.close(() => resolve(n)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let pret = false;
  for (let i = 0; i < 50 && !pret; i++) { try { pret = (await fetch(BASE + "/")).ok; } catch {} if (!pret) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(pret, "serveur local démarré");
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

const RECU = { log_id: "00000000-0000-4000-8000-00000000a001", xp: 312, credits: 31, requested_xp: 312, level_after: 14, xp_after: 4797, leveled_up: 0 };
/** La bibliothèque du compte, tenue par le navigateur de l'essai d'une page à l'autre. */
const bibliotheque = ({ sansMigration = false } = {}) => `;(() => { const c = window.titanClient; if (!c || c.__traces) return; c.__traces = true;
  const u = window.__connected.fx.authUser, K = "titan_supabase_auth_v1", R = "essai_routes", vrai = c.rpc.bind(c);
  const lire = () => JSON.parse(localStorage.getItem(R) || "[]"), ecrire = (v) => localStorage.setItem(R, JSON.stringify(v));
  const garder = () => localStorage.setItem(K, JSON.stringify({ access_token: window.__connected.fx.token, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "fixture", user: u }));
  const deja = JSON.parse(localStorage.getItem(K) || "null"); if (deja) u.user_metadata = deja.user.user_metadata; else garder();
  c.auth.updateUser = async ({ data }) => { u.user_metadata = { ...u.user_metadata, ...data }; garder(); window.__connected.rpcCalls.push(["updateUser", data]); return { data: { user: u }, error: null }; };
  const non = (message, code = "22023") => ({ data: null, error: { message, code }, status: 400 });
  c.rpc = async (nom, a = {}) => {
    if (!/^titan_route/.test(nom)) return vrai(nom, a);
    window.__connected.rpcCalls.push([nom, structuredClone(a)]);
    if (localStorage.getItem("essai_coupe")) return { data: null, error: { message: "Failed to fetch", code: "" }, status: 0 };
    const tout = lire(), forme = (r) => r && { id: r.id, sport: r.p_sport, startedAt: r.p_started_at, distanceM: r.p_distance_m, durationS: r.p_duration_s, ascentM: r.p_ascent_m, points: r.p_track.segs.flat().length, eventId: r.eventId || null, name: r.p_name, origin: r.p_origin, summary: r.p_summary };
    if (nom === "titan_route_save_v2") {
      if (${sansMigration} && a.p_track.v !== 1) return non("BAD_TRACK");
      const la = tout.find((r) => r.p_client_route_id === a.p_client_route_id); if (la) return { data: { id: la.id, created: false }, error: null };
      const id = "00000000-0000-4000-8000-0000000000" + String(10 + tout.length); ecrire([...tout, { ...a, id }]); return { data: { id, created: true }, error: null };
    }
    if (nom === "titan_route_link_v1") { ecrire(tout.map((r) => (r.p_client_route_id === a.p_client_route_id ? { ...r, eventId: a.p_event_id } : r))); return { data: true, error: null }; }
    if (nom === "titan_route_for_event_v1") return { data: forme(tout.find((r) => r.eventId === a.p_event_id)) || null, error: null };
    if (nom === "titan_route_get_v2" || nom === "titan_route_get_v1") { const r = tout.find((x) => x.id === a.p_id); return r ? { data: { ...forme(r), track: r.p_track }, error: null } : non("ROUTE_NOT_FOUND"); }
    if (nom === "titan_routes_health_v1") {
      if (${sansMigration}) return { data: null, error: { message: "Could not find the function", code: "PGRST202" }, status: 404 };
      const n = tout.filter((r) => r.p_track.hr).length; if (a.p_erase) ecrire(tout.map((r) => { const { hr, ...p_track } = r.p_track; return { ...r, p_track }; })); return { data: { count: n }, error: null };
    }
    return { data: [], error: null };
  };
  // « essai_drapeaux » : cet appareil ne connaît pas encore les drapeaux du compte, et leur réponse attend window.laisserPasser().
  if (sessionStorage.getItem("essai_drapeaux")) {
    const attend = new Promise((r) => { window.laisserPasser = r; }), rpc = c.rpc;
    Object.keys(localStorage).filter((k) => k.startsWith("titan_flags_v1:")).forEach((k) => localStorage.removeItem(k));
    c.rpc = async (nom, a) => { if (nom === "titan_feature_flags_v1") await attend; return rpc(nom, a); };
  } })();`;
async function ouvrir(t, chemin, { drapeau = true, sansMigration = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 }, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block", reducedMotion: "reduce" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  const donnees = profil("regulier", { flags: "production" });
  Object.assign(donnees.flags, { "screens.activityhub": true, "screens.routes": true, "screens.traces": drapeau });
  donnees.rpc.titan_submit_training_session = RECU;
  await context.route(/\/js\/config\.js/, (r) => completer(r, connectedScript(donnees) + bibliotheque({ sansMigration })));
  const page = await context.newPage(), erreurs = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.setDefaultTimeout(8000);
  t.after(() => context.close());
  await page.goto(BASE + chemin, { waitUntil: "load" });
  await page.waitForFunction(() => window.state?.user && window.titanCloudHistoryLoadedAt);
  return { page, context, erreurs };
}
/** Une course avec une pause et deux tours : le départ est d'hier, pour ne pas croiser la séance du jour. */
const DEBUT = Math.floor(Date.now() / 1000) * 1000 - 30 * 3600000;
const montre = () => {
  const tour = (de, a, trigger) => ["lap", { start: DEBUT + de * 1000, time: DEBUT + a * 1000, elapsed: a - de, timer: a - de, distance: (a - de) * 3, trigger }];
  const releves = (de, a) => M.releves(a - de + 1, { debut: DEBUT + de * 1000 }).map(([nom, r], i) => [nom, { ...r, lat: 45 + (de + i) * 3 / 111195, power: 240 }]);
  return M.fit([["file", { type: 4, manufacturer: 1, created: DEBUT }], ["event", { time: DEBUT, event: 0, kind: 0 }], ...releves(0, 600), ["event", { time: DEBUT + 600000, event: 0, kind: 4 }], tour(0, 600, 0),
    ["event", { time: DEBUT + 720000, event: 0, kind: 0 }], ...releves(720, 1320), tour(720, 1320, 7), M.bilan({ start: DEBUT, sport: 1, sub: 0, timer: 1200, elapsed: 1320, distance: 3600, hr: 150 })]);
};
const donner = async (page) => { await page.locator('input[type="file"]').first().setInputFiles({ name: "sortie.fit", mimeType: "application/octet-stream", buffer: Buffer.from(montre()) }); await page.locator("[data-gpx-summary]").waitFor(); };
const garder = (page) => page.getByRole("switch", { name: /Garder le tracé/ });
const accord = async (page, oui) => { await page.locator('[data-act="save"]').click(); await page.locator("dialog[open]").filter({ hasText: "Noter des données de santé" }).getByRole("button", { name: oui ? "J’accepte" : "Je refuse" }).click(); await page.locator(RESULTAT).waitFor(); };
const appels = (page, nom) => page.evaluate((n) => window.__connected.rpcCalls.filter(([x]) => x === n).map(([, a]) => a), nom);
const lien = (page) => page.waitForFunction(() => window.__connected.rpcCalls.some(([n]) => n === "titan_route_link_v1"));
const evenement = (page) => page.evaluate(() => window.state.history.reduce((a, b) => (new Date(b.created_at || b.date) > new Date(a.created_at || a.date) || b.details?.gpxFingerprint ? b : a)).client_event_id);

test("drapeau fermé : aucun interrupteur, aucun tracé gardé, rien de plus à charger", async (t) => {
  const { page, context, erreurs } = await ouvrir(t, "/training", { drapeau: false });
  const demandes = [];
  context.on("request", (r) => demandes.push(new URL(r.url()).pathname));
  await donner(page);
  assert.equal(await garder(page).count(), 0);
  await accord(page, true);
  assert.equal((await appels(page, "titan_route_save_v2")).length, 0);
  assert.equal(demandes.some((d) => /trace\.js|parcours\.js/.test(d)), false);
  assert.deepEqual(erreurs, []);
});

test("sans le demander, le tracé n'est pas gardé, ni sur l'appareil ni dans le compte", async (t) => {
  const { page, erreurs } = await ouvrir(t, "/training");
  await donner(page);
  assert.equal(await garder(page).isChecked(), false, "fermé au départ");
  assert.equal(await page.evaluate(() => Object.values(localStorage).some((v) => v.includes('"segs"'))), false);
  await accord(page, true);
  assert.equal((await appels(page, "titan_route_save_v2")).length, 0);
  assert.equal(await page.evaluate(() => Object.values(localStorage).some((v) => v.includes('"segs"'))), false);
  assert.deepEqual(erreurs, []);
});

test("gardé : le compte reçoit chaque point avec ses mesures, les tours et la pause, et la fiche de la séance le montre", async (t) => {
  const { page, erreurs } = await ouvrir(t, "/training");
  await donner(page);
  await garder(page).focus();
  await page.keyboard.press("Space");
  await page.waitForFunction(() => window.TitanRoutes);
  assert.equal(await garder(page).isChecked(), true, "au clavier");
  assert.match(plat(await page.locator("[data-gpx-summary]").innerText()), /Garder le tracé/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "rien ne dépasse à 360 px");
  await accord(page, true);
  await lien(page);
  const [envoi] = await appels(page, "titan_route_save_v2"), doc = envoi.p_track;
  assert.equal(T.defaut(doc), "");
  assert.equal(doc.v, 2);
  assert.equal(doc.segs.flat().length, 1202);
  assert.deepEqual([doc.hr[10], doc.pw[10], doc.cad[10]], [150, 240, 84]);
  assert.deepEqual(doc.pauses, [[600, 720]]);
  assert.deepEqual(doc.laps, [{ i: 0, j: 600, src: "manuel" }, { i: 601, j: 1201, src: "manuel" }]);
  assert.deepEqual([envoi.p_origin, envoi.p_sport, Date.parse(envoi.p_started_at), envoi.p_distance_m, envoi.p_duration_s], ["recorded", "running", DEBUT, 3600, 1200]);
  const ordre = await page.evaluate(() => window.__connected.rpcCalls.map(([n]) => n));
  assert.ok(ordre.indexOf("updateUser") < ordre.indexOf("titan_route_save_v2"), "l'accord santé est sur le compte avant le cardio");
  const id = await evenement(page);
  assert.deepEqual(await appels(page, "titan_route_link_v1"), [{ p_client_route_id: envoi.p_client_route_id, p_event_id: id }]);
  assert.equal(await page.evaluate(() => Object.keys(localStorage).some((k) => /seance_draft/.test(k))), false, "le brouillon et son tracé sont partis");
  // Le journal du compte simulé ne change pas : la fiche ouverte est celle d'une de ses séances, à qui le tracé est relié.
  const autre = await page.evaluate((garde) => { const l = window.state.history.find((x) => x.client_event_id && x.client_event_id !== garde), r = JSON.parse(localStorage.getItem("essai_routes")); localStorage.setItem("essai_routes", JSON.stringify([{ ...r[0], eventId: l.client_event_id }])); return l.client_event_id; }, id);
  await page.goto(`${BASE}/journal?session=${autre}`, { waitUntil: "load" });
  await page.locator(".trace svg").first().waitFor();
  assert.equal(await page.locator(".trace svg polyline").count(), 2, "la pause n'est pas reliée");
  assert.deepEqual(erreurs, []);
});

test("sans l'accord santé, le tracé part sans sa fréquence cardiaque", async (t) => {
  const { page, erreurs } = await ouvrir(t, "/training");
  await donner(page);
  await garder(page).check();
  await page.waitForFunction(() => window.TitanRoutes);
  await accord(page, false);
  await lien(page);
  const [{ p_track }] = await appels(page, "titan_route_save_v2");
  assert.equal(p_track.hr, undefined);
  assert.equal(p_track.pw.length, 1202, "la puissance n'est pas une donnée de santé");
  assert.equal(await page.evaluate(() => Object.entries(localStorage).some(([k, v]) => /routes/.test(k) && v.includes('"hr"'))), false);
  assert.deepEqual(erreurs, []);
});

test("un serveur sans la migration garde le tracé en version 1", async (t) => {
  const { page, erreurs } = await ouvrir(t, "/training", { sansMigration: true });
  await donner(page);
  await garder(page).check();
  await page.waitForFunction(() => window.TitanRoutes);
  await accord(page, true);
  await lien(page);
  const envois = await appels(page, "titan_route_save_v2");
  assert.deepEqual(envois.map((a) => a.p_track.v), [2, 1]);
  assert.deepEqual(Object.keys(envois[1].p_track), ["v", "t0", "segs"]);
  assert.deepEqual(envois[1].p_track.segs, envois[0].p_track.segs);
  assert.deepEqual(erreurs, []);
});

test("un brouillon repris garde son tracé ; retirer le fichier l'efface de l'appareil", async (t) => {
  const { page, erreurs } = await ouvrir(t, "/training");
  await donner(page);
  await garder(page).check();
  await page.waitForFunction(() => window.TitanRoutes);
  await page.goto(BASE + "/training?sport=running", { waitUntil: "load" });
  await page.locator("[data-gpx-summary]").waitFor();
  assert.equal(await garder(page).isChecked(), true);
  await page.waitForFunction(() => window.TitanRoutes);
  await garder(page).uncheck();
  assert.equal(await page.evaluate(() => Object.values(localStorage).some((v) => v.includes('"segs"'))), false, "ne plus le garder l'efface");
  await garder(page).check();
  await page.locator('[data-act="details-gpx"]').click();
  await page.getByRole("button", { name: "Retirer le fichier" }).click();
  await page.locator("[data-gpx-summary]").waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => Object.values(localStorage).some((v) => v.includes('"segs"'))), false);
  assert.deepEqual(erreurs, []);
});

test("les drapeaux du compte arrivent après un brouillon repris : la bibliothèque des tracés se prépare quand même", async (t) => {
  const { page, erreurs } = await ouvrir(t, "/training");
  await donner(page);
  await garder(page).check();
  await page.waitForFunction(() => window.TitanRoutes);
  await page.evaluate(() => sessionStorage.setItem("essai_drapeaux", "1"));
  await page.goto(BASE + "/training?sport=running", { waitUntil: "load" });
  await page.locator("[data-gpx-summary]").waitFor();
  assert.equal(await page.evaluate(() => Boolean(window.TitanRoutes)), false, "drapeau encore inconnu : rien n'est chargé");
  await page.evaluate(() => window.laisserPasser());
  await page.waitForFunction(() => window.TitanRoutes);
  assert.deepEqual(erreurs, []);
});

test("sans réseau, le tracé attend sur l'appareil, se voit déjà dans la fiche, et part à la visite suivante", async (t) => {
  const { page, erreurs } = await ouvrir(t, "/training");
  const attend = () => page.evaluate(() => Object.entries(localStorage).some(([k, v]) => /titan\.routes\.offline/.test(k) && v.includes('"queued":true')));
  await donner(page);
  await garder(page).check();
  await page.waitForFunction(() => window.TitanRoutes);
  await page.evaluate(() => localStorage.setItem("essai_coupe", "1"));
  await accord(page, true);
  await page.waitForFunction(() => window.__connected.rpcCalls.some(([n]) => n === "titan_route_save_v2"));
  assert.equal(await attend(), true);
  // Comme plus haut : la fiche ouverte est celle d'une séance du compte simulé.
  const autre = await page.evaluate((id) => { const l = window.state.history.find((x) => x.client_event_id && x.client_event_id !== id), k = Object.keys(localStorage).find((x) => /^titan\.routes\.offline\.v1:[^:]+$/.test(x)); const index = JSON.parse(localStorage.getItem(k)); for (const m of index.items) if (m.eventId === id) m.eventId = l.client_event_id; localStorage.setItem(k, JSON.stringify(index)); return l.client_event_id; }, await evenement(page));
  await page.goto(`${BASE}/journal?session=${autre}`, { waitUntil: "load" });
  await page.locator(".trace svg").first().waitFor();
  assert.equal(await attend(), true, "rien n'est perdu tant que le compte n'a pas répondu");
  await page.addInitScript(() => localStorage.removeItem("essai_coupe")); // le réseau revient avec la page suivante
  await page.goto(BASE + "/journal", { waitUntil: "load" });
  await lien(page);
  const envois = await appels(page, "titan_route_save_v2");
  assert.equal(envois.length, 1);
  assert.equal(envois[0].p_track.hr.length, 1202);
  assert.equal((await appels(page, "titan_route_link_v1"))[0].p_event_id, autre);
  await page.waitForFunction(() => !Object.entries(localStorage).some(([k, v]) => /titan\.routes\.offline/.test(k) && v.includes('"queued":true')));
  assert.deepEqual(erreurs, []);
});

test("les drapeaux du compte arrivent après la fiche : le tracé se montre quand même, sans recharger la page", async (t) => {
  const { page, erreurs } = await ouvrir(t, "/training");
  await donner(page);
  await garder(page).check();
  await page.waitForFunction(() => window.TitanRoutes);
  await accord(page, true);
  await lien(page);
  // Comme plus haut : le tracé est relié à une séance du compte simulé. Rien n'est gardé des drapeaux, et leur réponse attend.
  const autre = await page.evaluate((garde) => { const l = window.state.history.find((x) => x.client_event_id && x.client_event_id !== garde), r = JSON.parse(localStorage.getItem("essai_routes")); localStorage.setItem("essai_routes", JSON.stringify([{ ...r[0], eventId: l.client_event_id }])); return l.client_event_id; }, await evenement(page));
  await page.evaluate(() => sessionStorage.setItem("essai_drapeaux", "1"));
  await page.goto(`${BASE}/journal?session=${autre}`, { waitUntil: "load" });
  await page.locator('[data-fiche][data-pret="true"]').first().waitFor();
  assert.equal(await page.locator(".trace svg").count(), 0, "drapeau encore inconnu : rien n'est montré");
  await page.evaluate(() => window.laisserPasser());
  await page.locator(".trace svg").first().waitFor();
  assert.deepEqual(erreurs, []);
});

test("retirer l'accord santé propose d'effacer la fréquence cardiaque des tracés, sur le compte et sur l'appareil ; les tracés restent", async (t) => {
  const { page, erreurs } = await ouvrir(t, "/training");
  await donner(page);
  await garder(page).check();
  await page.waitForFunction(() => window.TitanRoutes);
  await accord(page, true);
  await lien(page);
  await page.goto(BASE + "/reglages#confidentialite", { waitUntil: "load" });
  // La question compte aussi les séances. Le compte simulé ne connaît pas celle qui vient d'être notée, et la copie de l'appareil la rend ou non
  // selon l'instant où elle est lue : elle est retirée ici, il ne reste que le tracé.
  await page.waitForFunction(() => window.titanCloudHistoryLoadedAt);
  await page.evaluate(() => { window.state.history = window.state.history.filter((l) => !l.details?.gpxFingerprint); });
  await page.locator("[data-sante]").uncheck();
  const question = page.locator("dialog[open]").filter({ hasText: "Effacer aussi ce qui est noté" });
  await question.waitFor();
  assert.match(plat(await question.innerText()), /Un tracé porte ta fréquence cardiaque\. Le parcours ne change pas/);
  await question.getByRole("button", { name: "Effacer ces valeurs" }).click();
  await page.waitForFunction(() => window.__connected.rpcCalls.some(([n, a]) => n === "titan_routes_health_v1" && a.p_erase === true));
  await page.waitForFunction(() => !Object.entries(localStorage).some(([k, v]) => /routes/.test(k) && v.includes('"hr"')));
  const [gardee] = await page.evaluate(() => JSON.parse(localStorage.getItem("essai_routes")));
  assert.equal(gardee.p_track.segs.flat().length, 1202);
  assert.equal(gardee.p_track.pw.length, 1202);
  assert.deepEqual(erreurs, []);
});
