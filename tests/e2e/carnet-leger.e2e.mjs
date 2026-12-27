// F14 — Un carnet léger et une panne calme. Le site construit, le vrai supabase-js et un serveur simulé qui répond comme la base :
// deux appareils du même compte, un compte qui change, un serveur sans la fonction, puis une panne avec une séance qui attend.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { generate, OWNER } from "../../tools/journal-profile/dataset.mjs";
import { query, stamp } from "../../tools/journal-profile/fake-postgrest.mjs";

const ROOT = new URL("../..", import.meta.url).pathname, N = 2300, AUTRE = "00000000-0000-4000-8000-00000000000b";
let server, browser, BASE;
before(async () => {
  const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
});
after(async () => { await browser?.close(); server?.kill(); });

const nuage = (options = {}) => ({ comptes: { [OWNER]: generate({ n: N, randomIds: true }).logs, [AUTRE]: [] }, avecEmpreinte: true, panne: false, envoiMarche: false, empreinteLente: 0, ...options });
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function session(id) {
  const now = Math.floor(Date.now() / 1000);
  return { access_token: [b64({ alg: "HS256", typ: "JWT" }), b64({ sub: id, aud: "authenticated", role: "authenticated", iat: now, exp: now + 3600 }), "x"].join("."), refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: now + 3600,
    user: { id, email: "carnet-leger@example.test", aud: "authenticated", app_metadata: {}, user_metadata: {} } };
}
/** Un appareil neuf, connecté. appels : ce que la base a reçu de lui ; carnet() : la part du carnet. */
async function appareil(cloud, { compte = OWNER, viewport = { width: 390, height: 844 } } = {}) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block", timezoneId: "Europe/Paris" });
  context.setDefaultTimeout(30000);
  await context.addInitScript((s) => {
    if (!localStorage.getItem("titan_supabase_auth_v1")) localStorage.setItem("titan_supabase_auth_v1", JSON.stringify(s));
    localStorage.setItem("titan_first_run_guide_v2", "seen-by-test");
  }, session(compte));
  const a = { context, appels: [], erreurs: [], coupe: false, enCours: 0 };
  const repondre = async (route) => {
    try {
      if (a.coupe) return route.abort("internetdisconnected");
      const req = route.request(), url = new URL(req.url());
      if (!url.hostname.endsWith("supabase.co")) return url.hostname === "127.0.0.1" ? route.continue() : route.abort("internetdisconnected");
      const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-expose-headers": "content-range" };
      if (req.method() === "OPTIONS") return route.fulfill({ status: 200, headers });
      const reply = (body, extra = {}, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { ...headers, ...extra }, body: JSON.stringify(body) });
      const id = JSON.parse(Buffer.from((req.headers().authorization || "").split(".")[1] || b64({}), "base64url").toString()).sub, logs = cloud.comptes[id] || [];
      const nom = url.pathname.replace(/^\/rest\/v1\/(rpc\/)?/, "");
      if (url.pathname.startsWith("/rest/")) a.appels.push(nom === "training_logs" ? (/select=\*/.test(url.search) ? "séances" : "liste") : nom === "titan_journal_stamp_v1" ? "empreinte" : nom);
      if (cloud.panne && url.pathname.startsWith("/rest/") && !(cloud.envoiMarche && nom === "titan_submit_training_session")) return reply({ code: "PGRST001", message: "Database connection error. Retrying the connection." }, {}, 503);
      if (url.pathname === "/auth/v1/user") return reply(session(id).user);
      if (nom === "profiles") return reply({ id, username: "Carnet léger", friend_code: "TN-LEGER", xp: 900, credits: 50, level: 3, state_version: 1, game_state: { user: { id, onboardedAt: "2021-11-01", onboardingComplete: true }, history: [] } });
      if (nom === "training_logs") { const r = query(logs, url, req.headers()); return reply(r.body, { "content-range": r.contentRange }); }
      if (nom === "titan_journal_stamp_v1" && cloud.avecEmpreinte) { await new Promise((r) => setTimeout(r, cloud.empreinteLente)); return reply(stamp(logs, id)); }
      if (nom === "titan_submit_training_session") {
        const p = req.postDataJSON(), evenement = p.p_details.client_event_id;
        let l = logs.find((x) => x.client_event_id === evenement);
        if (!l) logs.push(l = { ...structuredClone(cloud.comptes[OWNER][0]), id: `f14${evenement.slice(3)}`, user_id: id, client_event_id: evenement, sport: p.p_sport, category: p.p_category, unit: p.p_unit, val: p.p_val, date: p.p_date, details: p.p_details, revision: 1, archived_at: null });
        return reply([{ log_id: l.id, xp: 10, credits: 1, credits_after: 51, xp_after: 910, level_after: 3, level_bonus: 0, leveled_up: 0, server_version: "essai" }]);
      }
      if (nom === "titan_get_progression_snapshot") return reply([{ server_user_id: id, xp: 900, credits: 50, level: 3, checked_at: new Date().toISOString() }]);
      if (url.pathname.startsWith("/rest/v1/rpc/")) return reply({ code: "PGRST202", message: "Could not find the function" }, {}, 404);
      return reply([]);
    } catch {}
  };
  await context.route("**/*", async (route) => { a.enCours++; try { await repondre(route); } finally { a.enCours--; } });
  a.page = await context.newPage();
  a.page.on("pageerror", (e) => a.erreurs.push(e.message));
  a.carnet = () => a.appels.filter((x) => ["empreinte", "liste", "séances"].includes(x));
  /** Coupe ou rend le réseau. « setOffline » ne suffit pas : le serveur simulé répondait encore, et la séance partait parfois avant d'être lue. */
  a.reseau = async (la) => { a.coupe = !la; await context.setOffline(!la); };
  /** Ouvre une page et attend que le carnet du compte soit entièrement à jour ; rend ce qui a été lu pour lui. */
  a.ouvrir = async (chemin) => {
    a.appels.length = 0;
    await a.page.goto(BASE + chemin);
    await a.page.waitForFunction(() => window.titanCloudHistoryLoadedAt && window.titanHistoryCoverage?.complete === true, null, { polling: 50 });
    return a.carnet();
  };
  a.seances = () => a.page.evaluate(() => window.state.history.map((l) => l.id));
  return a;
}
const noter = (page, note) => page.evaluate(async (note) => { await window.logActivity("running", { val1: 5, distance: 5, durM: 30, duration: 30, note, performedAt: new Date().toISOString() }, { quiet: true }); }, note);
const avecNote = (page, note) => page.evaluate((note) => window.state.history.filter((l) => l.details?.note === note).map((l) => l.syncStatus), note);

test("deux appareils : rien n'a changé, une seule question ; une séance ajoutée, corrigée ou supprimée ailleurs arrive", { timeout: 120000 }, async () => {
  const cloud = nuage(), telephone = await appareil(cloud), ordinateur = await appareil(cloud, { viewport: { width: 1280, height: 900 } });
  try {
    assert.equal((await telephone.ouvrir("/journal")).filter((x) => x === "séances").length, 5, "appareil neuf : tout est lu, page par page");
    for (const page of ["/journal", "/stats", "/aujourdhui"]) assert.deepEqual(await telephone.ouvrir(page), ["empreinte"], page);
    assert.equal(await telephone.page.evaluate(() => window.titanHistoryRefreshStats.mode), "stamp");
    const actives = cloud.comptes[OWNER].filter((l) => !l.archived_at).length;
    assert.equal((await telephone.seances()).length, actives, "la copie de l'appareil est entière à l'écran");

    // L'ordinateur enregistre une séance : le téléphone la reçoit, une seule fois.
    await ordinateur.ouvrir("/aujourdhui");
    await noter(ordinateur.page, "Notée sur l'ordinateur");
    await ordinateur.page.waitForFunction(() => window.state.history.some((l) => l.details?.note === "Notée sur l'ordinateur" && l.syncStatus === "confirmed"));
    const lues = await telephone.ouvrir("/journal");
    assert.deepEqual([lues[0], lues.at(-1), lues.filter((x) => x === "séances").length], ["empreinte", "séances", 1], "la liste, puis la nouvelle séance seulement");
    await telephone.page.locator("[data-liste] [data-open]").first().waitFor();
    assert.deepEqual(await avecNote(telephone.page, "Notée sur l'ordinateur"), ["confirmed"]);
    assert.deepEqual(await telephone.ouvrir("/journal"), ["empreinte"]);

    // Corrigée ailleurs, une séance de quatre ans ; supprimée ailleurs, une autre ; ajoutée, une troisième : le nombre ne change pas.
    const logs = cloud.comptes[OWNER], vieille = logs.find((l) => !l.archived_at && Date.parse(l.date) < Date.parse("2022-06-01"));
    vieille.revision += 1; vieille.details = { ...vieille.details, duration: 333 };
    const [partie] = logs.splice(logs.findIndex((l) => !l.archived_at && l !== vieille), 1);
    logs.push({ ...structuredClone(partie), id: "5a000000-0000-4000-8000-000000000001", client_event_id: "5a000000-0000-4000-8000-000000000001" });
    await telephone.ouvrir("/journal");
    const ids = await telephone.seances();
    assert.ok(!ids.includes(partie.id) && ids.includes("5a000000-0000-4000-8000-000000000001") && new Set(ids).size === ids.length);
    assert.equal(await telephone.page.evaluate((id) => window.state.history.find((l) => l.id === id)?.details?.duration, vieille.id), 333);
    // L'horloge du téléphone est fausse de dix ans : une séance d'ailleurs arrive quand même.
    await telephone.page.clock.setFixedTime(new Date("2016-01-01T10:00:00Z"));
    logs.push({ ...structuredClone(partie), id: "5a000000-0000-4000-8000-000000000002", client_event_id: "5a000000-0000-4000-8000-000000000002" });
    await telephone.page.evaluate(() => window.syncWithSupabase());
    assert.ok((await telephone.seances()).includes("5a000000-0000-4000-8000-000000000002"));
    assert.deepEqual([telephone.erreurs, ordinateur.erreurs], [[], []]);
  } finally { await telephone.context.close(); await ordinateur.context.close(); }
});

test("un autre compte se connecte sur le même appareil : son carnet vide, jamais celui d'avant", { timeout: 60000 }, async () => {
  const cloud = nuage(), a = await appareil(cloud);
  try {
    await a.ouvrir("/journal");
    await a.page.evaluate((s) => localStorage.setItem("titan_supabase_auth_v1", JSON.stringify(s)), session(AUTRE));
    a.appels.length = 0;
    await a.page.goto(`${BASE}/journal`);
    await a.page.waitForFunction((id) => window.state?.user?.id === id && window.titanCloudHistoryLoadedAt, AUTRE);
    assert.deepEqual(await a.seances(), []);
    assert.equal(await a.page.locator("[data-liste] [data-open]").count(), 0);
    // Et retour au premier : tout est là.
    await a.page.evaluate((s) => localStorage.setItem("titan_supabase_auth_v1", JSON.stringify(s)), session(OWNER));
    await a.page.goto(`${BASE}/journal`);
    await a.page.waitForFunction((n) => window.state.history.length === n, cloud.comptes[OWNER].filter((l) => !l.archived_at).length);
    assert.deepEqual(a.erreurs, []);
  } finally { await a.context.close(); }
});

test("un serveur sans la fonction : le carnet se lit comme avant, et la question n'est posée qu'une fois", { timeout: 60000 }, async () => {
  const cloud = nuage({ avecEmpreinte: false }), a = await appareil(cloud);
  try {
    await a.ouvrir("/journal");
    assert.deepEqual(await a.ouvrir("/journal"), ["empreinte", "liste", "liste", "liste"]);
    for (const page of ["/stats", "/journal"]) assert.deepEqual(await a.ouvrir(page), ["liste", "liste", "liste"], page);
  } finally { await a.context.close(); }
});

/** Une seconde à l'horloge de la page, puis tout ce qui est demandé reçoit sa réponse. Le serveur simulé répond en temps réel : une horloge qui
    saute dix secondes pendant une réponse dépasse la limite du site (huit secondes pour l'empreinte), et le carnet passe par son chemin de secours. */
const seconde = async (a) => {
  await a.page.clock.runFor(1000);
  const tour = () => a.page.evaluate(() => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }));
  for (await tour(); a.enCours; await tour()) while (a.enCours) await new Promise((r) => setTimeout(r, 5));
};
/** Attend que plus rien ne parte pendant une seconde de l'horloge de la page. */
const calme = async (a) => { for (let n = -1; n !== a.appels.length;) { n = a.appels.length; await seconde(a); } };
const attendre = async (a, secondes) => { for (let i = 0; i < secondes; i++) await seconde(a); await calme(a); };

for (const chemin of ["/journal", "/profile"]) test(`panne du serveur sur ${chemin} : peu de demandes, un geste vaut un essai, et l'écran se remet seul`, { timeout: 120000 }, async () => {
  const cloud = nuage(), a = await appareil(cloud);
  try {
    await a.ouvrir(chemin);
    await a.page.clock.install();
    cloud.panne = true; a.appels.length = 0;
    await a.page.reload();
    await a.page.waitForFunction(() => window.state?.history?.length > 2000);
    await attendre(a, 10);
    assert.ok(a.appels.length <= 14, `à l'ouverture : ${a.appels.length} demandes (${a.appels.join(", ")})`);
    a.appels.length = 0;
    await attendre(a, 120);
    assert.ok(a.appels.length <= 5, `deux minutes de panne : ${a.appels.length} demandes (${a.appels.join(", ")})`);
    // La page suivante se souvient : un essai, et le carnet de l'appareil à l'écran.
    a.appels.length = 0;
    await a.page.goto(`${BASE}/journal`);
    await a.page.locator("[data-liste] [data-open]").first().waitFor();
    await attendre(a, 10);
    assert.ok(a.appels.length <= 4, `page suivante : ${a.appels.length} demandes (${a.appels.join(", ")})`);
    // Le serveur revient, personne ne touche à rien : à la fin de l'attente, le compte est relu et l'empreinte vérifiée.
    // Un serveur qui revient est lent, sans dépasser la limite du site : le carnet ne passe pas par la liste.
    cloud.panne = false; cloud.empreinteLente = 400; a.appels.length = 0;
    await attendre(a, 280);
    await a.page.waitForFunction(() => window.titanLastAccountRefresh && window.titanHistoryRefreshStats?.mode === "stamp");
    assert.deepEqual(a.carnet(), ["empreinte"]);
    assert.equal(await a.page.evaluate(() => localStorage.getItem("titan_serveur_calme_v1")), null);
    assert.deepEqual(a.erreurs, []);
  } finally { await a.context.close(); }
});

test("en pleine panne, une séance part dès que le serveur peut la prendre, et n'apparaît jamais deux fois", { timeout: 120000 }, async () => {
  const cloud = nuage(), a = await appareil(cloud), NOTE = "Notée pendant la panne";
  try {
    await a.ouvrir("/journal");
    await a.page.clock.install();
    cloud.panne = true;
    await a.page.reload();
    await a.page.waitForFunction(() => window.state?.history?.length > 2000);
    await attendre(a, 10);
    await noter(a.page, NOTE);
    // L'envoi passe d'abord par la mémoire de l'appareil, en temps réel : l'horloge simulée peut être calme avant lui. Cinq secondes au plus,
    // moins que la plus courte des pauses : il ne peut pas venir de la fin de l'attente.
    for (let i = 0; i < 100 && !a.appels.includes("titan_submit_training_session"); i++) await new Promise((r) => setTimeout(r, 50));
    assert.ok(a.appels.includes("titan_submit_training_session"), "l'envoi est tenté, même quand les lectures attendent");
    await calme(a);
    assert.deepEqual(await avecNote(a.page, NOTE), ["pending"]);
    // Les lectures échouent toujours, les écritures passent : la séance n'attend pas la fin de la pause.
    cloud.envoiMarche = true; a.appels.length = 0;
    await a.page.evaluate(() => window.flushPendingTrainingLogs({ retry: true }));
    await calme(a);
    assert.equal(a.appels.filter((x) => x === "titan_submit_training_session").length, 1);
    assert.deepEqual(await avecNote(a.page, NOTE), ["confirmed"]);
    assert.equal(await a.page.evaluate(() => window.TitanQueue.list().length), 0);
    cloud.panne = false;
    await attendre(a, 280);
    await a.page.waitForFunction(() => window.titanLastAccountRefresh);
    assert.deepEqual(await avecNote(a.page, NOTE), ["confirmed"], "une seule fois, après la relecture");
    await a.ouvrir("/journal");
    assert.deepEqual(await avecNote(a.page, NOTE), ["confirmed"]);
    assert.equal(await a.page.locator("[data-liste] [data-open]").first().isVisible(), true);
    assert.equal(cloud.comptes[OWNER].filter((l) => l.details?.note === NOTE).length, 1);
    assert.deepEqual(a.erreurs, []);
  } finally { await a.context.close(); }
});

test("hors ligne, le carnet entier est là et une séance attend ; au retour du réseau elle part et tout est vérifié", { timeout: 60000 }, async () => {
  const cloud = nuage(), a = await appareil(cloud), NOTE = "Notée hors ligne";
  try {
    await a.ouvrir("/journal");
    await a.reseau(false);
    a.appels.length = 0;
    await noter(a.page, NOTE);
    assert.deepEqual(await avecNote(a.page, NOTE), ["pending"]);
    assert.equal(await a.page.evaluate(() => window.titanHistoryCoverage.complete), true);
    await a.reseau(true);
    await a.page.waitForFunction((note) => window.state.history.some((l) => l.details?.note === note && l.syncStatus === "confirmed"), NOTE);
    const lues = await a.ouvrir("/journal");
    assert.deepEqual([lues[0], lues.filter((x) => x === "séances").length], ["empreinte", 1]);
    assert.deepEqual(await avecNote(a.page, NOTE), ["confirmed"]);
    assert.deepEqual(await a.ouvrir("/journal"), ["empreinte"]);
    assert.deepEqual(a.erreurs, []);
  } finally { await a.context.close(); }
});
