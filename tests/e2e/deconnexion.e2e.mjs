// R6 (F5) : se déconnecter ne perd ni la séance en direct ni la sortie GPS d'un autre onglet, et ne ferme pas le téléphone.
// Site construit, vrai client Supabase, serveur simulé qui tient ses sessions comme le vrai (local, others, global). Rien ne sort de 127.0.0.1.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
const COMPTE = "00000000-0000-4000-8000-000000000971", CLE = "titan_supabase_auth_v1";
let server, browser, BASE;
before(async () => {
  const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const n = s.address().port; s.close(() => ok(n)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let pret = false;
  for (let i = 0; i < 50 && !pret; i++) { try { pret = (await fetch(BASE)).ok; } catch { /* pas encore */ } if (!pret) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(pret);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); }, { timeout: 30000 });

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
/** Le service de connexion : chaque appareil a sa session, une déconnexion « local » ne ferme que la sienne. */
function serveur() {
  const user = { id: COMPTE, email: "deconnexion@example.test", aud: "authenticated", app_metadata: {}, user_metadata: {} };
  const ouvertes = new Set(), sorties = [];
  let panne = false;
  const session = (sid) => {
    const now = Math.floor(Date.now() / 1000);
    return { access_token: [b64({ alg: "HS256", typ: "JWT" }), b64({ sub: COMPTE, aud: "authenticated", role: "authenticated", session_id: sid, iat: now, exp: now + 3600 }), "synthetic-signature"].join("."),
      refresh_token: `retour-${sid}`, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, user };
  };
  const ouvrirSession = (sid) => { ouvertes.add(sid); return session(sid); };
  const profil = { id: COMPTE, username: "Athlète synthétique", friend_code: "TN-DECO", xp: 7, credits: 5, level: 1, state_version: 1,
    game_state: { user: { id: COMPTE, onboardedAt: "2026-10-01", onboardingComplete: true }, history: [] } };
  async function repondre(route) {
    const req = route.request(), url = new URL(req.url());
    const dire = (body, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "content-range": "0-0/0" }, body: body === null ? "" : JSON.stringify(body) });
    if (url.pathname === "/auth/v1/logout") {
      if (panne) return route.abort("internetdisconnected");
      const portee = url.searchParams.get("scope"), sid = JSON.parse(Buffer.from(req.headers().authorization.split(".")[1], "base64url")).session_id;
      sorties.push(portee);
      for (const o of [...ouvertes]) if (portee === "global" || (portee === "local") === (o === sid)) ouvertes.delete(o);
      return dire(null, 204);
    }
    if (url.pathname === "/auth/v1/token") {
      if (url.searchParams.get("grant_type") === "password") return dire(ouvrirSession("poste-2"));
      const sid = req.postDataJSON().refresh_token.replace("retour-", "");
      return ouvertes.has(sid) ? dire(session(sid)) : dire({ code: "refresh_token_not_found", message: "Invalid Refresh Token: Refresh Token Not Found" }, 400);
    }
    if (url.pathname === "/auth/v1/user") return dire(user);
    if (url.pathname === "/rest/v1/profiles") return dire(profil);
    if (url.pathname === "/rest/v1/training_logs") return dire([]);
    if (url.pathname === "/rest/v1/rpc/titan_save_profile_state") return dire(profil);
    if (url.pathname === "/rest/v1/rpc/titan_feature_flags_v1") return dire({ flags: { "screens.live": true, "screens.gps": true } });
    if (url.pathname.startsWith("/rest/v1/rpc/")) return dire({ code: "PGRST202", message: "absente du serveur simulé" }, 404);
    if (url.pathname.startsWith("/rest/v1/")) return dire([]);
    return route.abort("internetdisconnected");
  }
  /** Un appareil : son navigateur, déjà connecté. */
  async function appareil(sid) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce",
      storageState: { cookies: [], origins: [{ origin: BASE, localStorage: [{ name: CLE, value: JSON.stringify(ouvrirSession(sid)) }, { name: "titan_ga4_consent_v1", value: "denied" }] }] } });
    context.setDefaultTimeout(15000);
    await context.addInitScript(() => {
      const g = { ok: null, emettre(lat) { this.ok?.({ timestamp: Date.now(), coords: { latitude: lat, longitude: 7.75, accuracy: 5, altitude: null, altitudeAccuracy: null, speed: 3, heading: 0 } }); } };
      window.__gps = g;
      Object.defineProperty(navigator, "geolocation", { configurable: true, value: { watchPosition(ok) { g.ok = ok; return 1; }, clearWatch() { g.ok = null; }, getCurrentPosition() {} } });
    });
    await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => repondre(route).catch(() => {}));
    const onglet = async (chemin) => {
      const page = await context.newPage();
      await page.goto(BASE + chemin);
      await page.waitForFunction((id) => window.state?.user?.id === id && window.titanCloudHistoryLoadedAt, COMPTE);
      return page;
    };
    return { context, onglet };
  }
  return { appareil, sorties, ouvertes, couper: (oui) => { panne = oui; } };
}
const memoire = (page) => page.evaluate(() => ({ ...localStorage }));
/** Ce que la base du navigateur garde du journal : son en-tête et ses blocs. */
const journalGarde = (page) => page.evaluate(async () => {
  const db = await new Promise((ok, non) => { const r = indexedDB.open("titan-training"); r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); });
  const lire = (nom) => new Promise((ok, non) => { const r = db.transaction(nom).objectStore(nom).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); });
  const tout = [...await lire("history"), ...await lire("historyChunks")];
  db.close();
  return tout;
});
const surConnexion = (page) => page.waitForFunction(() => location.pathname === "/login" && document.readyState === "complete");
const confirmer = (page, nom) => page.locator("dialog[open]").last().getByRole("button", { name: nom, exact: true }).click();
/** Une heure plus tard : le jeton de cet appareil a expiré, le client en redemande un à l'ouverture de la page. */
const uneHeureApres = async (page) => {
  await page.evaluate((cle) => { const s = JSON.parse(localStorage.getItem(cle)); localStorage.setItem(cle, JSON.stringify({ ...s, expires_at: 1 })); }, CLE);
  await page.reload();
};

test("trois onglets, une séance en direct, une sortie GPS : se déconnecter dans le troisième ne perd rien, et le téléphone reste connecté", { timeout: 120000 }, async () => {
  const s = serveur(), poste = await s.appareil("poste"), telephone = await s.appareil("telephone");
  try {
    const mobile = await telephone.onglet("/aujourdhui");
    const direct = await poste.onglet("/training?sport=badminton");
    await direct.getByRole("tab", { name: "En direct" }).click();
    await direct.getByRole("button", { name: "Démarrer" }).click();
    await direct.locator("[data-ecran-direct]").waitFor();
    const sortie = await poste.onglet("/sortie");
    await sortie.locator('[data-sport="running"]').click();
    await sortie.locator('[data-act="start"]').click();
    await sortie.locator('[data-gps-state="live"]').waitFor();
    for (const lat of [48.58, 48.5801, 48.5802]) await sortie.evaluate((l) => window.__gps.emettre(l), lat);
    const live = `titan_live_v1:${COMPTE}`, repere = `titan.gps.marker.v1:${COMPTE}`;
    await direct.waitForFunction((cles) => cles.every((c) => localStorage.getItem(c)), [live, repere]);
    const graine = JSON.parse((await memoire(direct))[live]).state.seed;

    const reglages = await poste.onglet("/reglages#compte");
    await reglages.evaluate((id) => window.TitanQueue.saveHistory(id, [{ id: "s1", sport: "running", val: 5, date: "2026-12-01", note: "à moi seul" }], { complete: true }), COMPTE);
    assert.equal((await journalGarde(reglages)).length, 2, "la copie du journal est dans ce navigateur");
    await reglages.locator('[data-reglage="deconnexion"]').click();
    const question = await reglages.locator("dialog[open]").last().innerText();
    await confirmer(reglages, "Se déconnecter");
    // La fin de session arrive dans les trois onglets, et chacun vide l'appareil.
    await Promise.all([reglages, direct, sortie].map(surConnexion));
    assert.deepEqual(s.sorties, ["local"]);
    const reste = await memoire(reglages);
    assert.equal(reste[CLE], undefined, "la session est fermée ici");
    assert.equal(JSON.parse(reste[live]).state.seed, graine);
    assert.ok(reste[repere]);
    assert.deepEqual(await journalGarde(reglages), [], "la copie du journal est partie avec la session");

    assert.match(question, /Tes autres appareils restent connectés/);

    // Le téléphone reste connecté, même quand son jeton doit être renouvelé.
    await uneHeureApres(mobile);
    await mobile.waitForFunction((cle) => window.titanCloudHistoryLoadedAt && JSON.parse(localStorage.getItem(cle))?.expires_at > Date.now() / 1000, CLE);
    assert.equal(new URL(mobile.url()).pathname, "/aujourdhui");

    // Il se reconnecte : la séance en direct et la sortie sont proposées à nouveau.
    await reglages.locator('input[type="email"]').fill("deconnexion@example.test");
    await reglages.locator('input[type="password"]').fill("motdepasse-synthetique");
    await reglages.locator('input[type="password"]').press("Enter");
    await reglages.waitForURL((u) => !u.pathname.startsWith("/login"));
    await reglages.goto(BASE + "/aujourdhui");
    await reglages.getByRole("link", { name: "Reprendre" }).first().waitFor();
    assert.match((await reglages.locator('[data-partie="aujourdhui"]').innerText()).replace(/\s+/g, " "), /Séance à reprendre Course à pied/);
    await reglages.goto(BASE + "/sortie");
    await reglages.locator('[data-act="resume"]').first().waitFor();
    await reglages.goto(BASE + "/seance-live");
    await reglages.locator("[data-ecran-direct]").waitFor();
    assert.equal(JSON.parse((await memoire(reglages))[live]).state.seed, graine);
  } finally { await poste.context.close(); await telephone.context.close(); }
});

test("« Déconnecter tous mes appareils » ferme aussi le téléphone ; sans réponse du serveur, rien n'est fait", { timeout: 90000 }, async () => {
  const s = serveur(), poste = await s.appareil("poste"), telephone = await s.appareil("telephone");
  try {
    const mobile = await telephone.onglet("/aujourdhui"), page = await poste.onglet("/reglages#compte");
    await page.locator('[data-reglage="motdepasse"]').click();
    await page.getByRole("button", { name: "Déconnecter tous mes appareils" }).click();
    s.couper(true);
    await confirmer(page, "Tout déconnecter");
    await page.getByText("Rien n’a été déconnecté. Vérifie ta connexion, puis réessaie.").waitFor();
    assert.ok((await memoire(page))[CLE], "toujours connecté ici");
    assert.equal(s.ouvertes.size, 2);
    s.couper(false);
    await confirmer(page, "Tout déconnecter");
    await surConnexion(page);
    assert.deepEqual(s.sorties, ["others", "local"]);
    assert.equal(s.ouvertes.size, 0);
    await uneHeureApres(mobile);
    await surConnexion(mobile);
  } finally { await poste.context.close(); await telephone.context.close(); }
});
