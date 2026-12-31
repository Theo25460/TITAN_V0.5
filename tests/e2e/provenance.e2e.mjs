// TITAN · R10, point 3 : d'où vient une personne qui s'inscrit. « utm_source » suit les liens vers /onboarding et /login, sans rien écrire sur
// l'appareil ; l'inscription n'est comptée que pour un vrai compte neuf, et rien ne part après un refus. Serveur simulé, réseau coupé.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { HORS_LIGNE } from "../../tools/lib/hors-ligne.mjs";

const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise((res) => { const s = createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let pret = false;
  for (let i = 0; i < 50 && !pret; i++) { try { pret = (await fetch(BASE)).ok; } catch { /* pas encore */ } if (!pret) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(pret);
  browser = await chromium.launch({ args: HORS_LIGNE });
});
after(async () => { await browser?.close(); server?.kill(); });

const ENTETES = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const ID = "00000000-0000-4000-8000-000000000b10";
/** accord : « granted », « denied » ou null (la personne n'a pas répondu). « mesures » : les lignes parties vers analytics_events. */
async function ouvrir(t, { accord = null, ne = 0, identites = [{}] } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", hasTouch: true, isMobile: true });
  const mesures = [];
  const dire = (r, status, body) => r.request().method() === "OPTIONS" ? r.fulfill({ status: 204, headers: ENTETES }) : r.fulfill({ status, headers: ENTETES, contentType: "application/json", body: body === null ? "" : JSON.stringify(body) });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  await context.route("**/rest/v1/**", (r) => {
    const chemin = new URL(r.request().url()).pathname.replace("/rest/v1/", "");
    if (chemin === "analytics_events") { if (r.request().method() === "POST") mesures.push(r.request().postDataJSON()); return dire(r, 201, null); }
    if (chemin === "rpc/titan_feature_flags_v1") return dire(r, 200, { version: 1, flags: { "auth.google": true } });
    return chemin.startsWith("rpc/") ? dire(r, 404, { code: "PGRST202", message: "Optional synthetic RPC unavailable" }) : dire(r, 200, []);
  });
  const user = { id: ID, aud: "authenticated", role: "authenticated", email: "fixture@example.test", app_metadata: {}, user_metadata: {}, created_at: new Date(Date.now() - ne).toISOString(), identities: identites };
  await context.route("**/auth/v1/signup*", (r) => dire(r, 200, { ...user, confirmation_sent_at: user.created_at }));
  await context.addInitScript((a) => { if (a && !sessionStorage.getItem("semis")) { sessionStorage.setItem("semis", "1"); localStorage.setItem("titan_privacy_v1", JSON.stringify({ analytics: a })); } }, accord);
  const page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(6000);
  t.after(() => context.close());
  return { page, context, errors, mesures, user };
}
const adresse = (page) => { const u = new URL(page.url()); return u.pathname + u.search; };
const appareil = (page) => page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));

test("R10 : de l'accueil à l'inscription, la provenance suit les liens et ne s'écrit nulle part", async (t) => {
  const { page, errors } = await ouvrir(t);
  await page.goto(BASE + "/?utm_source=club-test&utm_medium=affiche", { waitUntil: "load" });
  await page.locator('.pub-hero a[href="/onboarding"]').click();
  await page.waitForURL("**/onboarding?utm_source=club-test");
  await page.locator("[data-connexion]").click();
  await page.waitForURL("**/login?utm_source=club-test");
  assert.doesNotMatch(await appareil(page), /club-test/);
  await page.goto(BASE + "/suivi-velo?utm_source=club-test", { waitUntil: "load" });
  await page.locator('main a[href^="/login?mode=signup"], main a[href^="/login"]').first().click();
  await page.waitForURL(/\/login\?.*utm_source=club-test/);
  assert.deepEqual(errors, []);
});

test("R10 : les pages anglaise et allemande la transmettent aussi ; les autres liens et une valeur abîmée ne changent pas", async (t) => {
  const { page } = await ouvrir(t);
  for (const langue of ["/en/", "/de/"]) {
    await page.goto(`${BASE}${langue}?utm_source=chatgpt.com`, { waitUntil: "load" });
    await page.locator('.pub-hero a[href="/onboarding"]').click();
    await page.waitForURL("**/onboarding?utm_source=chatgpt.com");
  }
  await page.goto(BASE + "/?utm_source=club-test", { waitUntil: "load" });
  await page.locator('footer a[href="/fonctionnalites"]').click();
  await page.waitForURL("**/fonctionnalites");
  assert.equal(adresse(page), "/fonctionnalites");
  for (const abime of ["%3Cscript%3E", "Club%20Test", "a".repeat(41), ""]) {
    await page.goto(`${BASE}/?utm_source=${abime}`, { waitUntil: "load" });
    await page.locator('.pub-hero a[href="/onboarding"]').click();
    await page.waitForURL("**/onboarding**");
    assert.equal(adresse(page), "/onboarding", abime);
  }
});

test("R10 : essayer sans compte et partir vers Google gardent la provenance dans l'adresse", async (t) => {
  for (const [source, attendu] of [["club-test", "&utm_source=club-test"], ["chatgpt.com", "&utm_source=chatgpt%2Ecom"], ["%3Cscript%3E", ""]]) {
    const { page } = await ouvrir(t);
    await page.goto(`${BASE}/login?mode=signup&utm_source=${source}`, { waitUntil: "load" });
    await page.waitForFunction(() => window.titanClient);
    await page.evaluate(() => { window.departs = []; window.titanClient.auth.signInWithOAuth = async (o) => { window.departs.push(o.options.redirectTo); return { data: {}, error: null }; }; });
    await page.locator(".auth-google:not([data-attente]) [data-google]").click();
    await page.waitForFunction(() => window.departs.length === 1);
    assert.equal(await page.evaluate(() => window.departs[0]), `https://titan-app.fr/login?via=google&next=%2Fonboarding${attendu}`);
    await page.locator("[data-guest]").click();
    await page.waitForURL("**/onboarding**");
    assert.equal(adresse(page), attendu ? `/onboarding?utm_source=${source}` : "/onboarding");
  }
});

const retourDeGoogle = async (page, user) => {
  const session = { access_token: "synthetic.synthetic.synthetic", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "synthetic", user };
  await page.addInitScript((s) => localStorage.setItem("titan_supabase_auth_v1", JSON.stringify(s)), session);
  await page.goto(`${BASE}/login?via=google&next=%2Fonboarding&utm_source=club-test`, { waitUntil: "commit" });
  await page.waitForURL("**/onboarding**");
};
test("R10 : au retour de Google, un compte neuf est une inscription, avec sa provenance si la personne a accepté les statistiques", async (t) => {
  const a = await ouvrir(t, { accord: "granted", ne: 60000 });
  await retourDeGoogle(a.page, a.user);
  assert.deepEqual(a.mesures.filter((m) => m.event_name === "signup").map((m) => [m.user_id, m.source, m.page, m.metadata]), [[ID, "club-test", "/login", { consent: "granted", v: 300 }]]);
  assert.deepEqual(a.errors, []);
  const sansReponse = await ouvrir(t, { ne: 60000 });
  await retourDeGoogle(sansReponse.page, sansReponse.user);
  assert.deepEqual(sansReponse.mesures.filter((m) => m.event_name === "signup").map((m) => [m.user_id, m.source]), [[null, null]], "sans réponse : un compte anonyme, sans provenance");
});
test("R10 : un compte de plus de cinq minutes ou un refus n'envoie rien", async (t) => {
  for (const options of [{ accord: "granted", ne: 6 * 60000 }, { accord: "denied", ne: 60000 }]) {
    const { page, mesures, user } = await ouvrir(t, options);
    await retourDeGoogle(page, user);
    assert.deepEqual(mesures.filter((m) => m.event_name === "signup"), [], JSON.stringify(options));
  }
});

async function inscrireParEmail(page, { accorde }) {
  await page.goto(BASE + "/login?mode=signup&utm_source=club-test", { waitUntil: "load" });
  await page.waitForFunction(() => window.titanClient);
  // L'inscription écrit un refus (L9) : l'accord est simulé, comme dans connexion.e2e.mjs, pour jouer l'envoi lui-même.
  if (accorde) await page.evaluate(() => { const ecrire = window.TitanAnalytics.setConsent; window.TitanAnalytics.setConsent = () => ecrire(true); });
  await page.evaluate(() => { const track = window.TitanAnalytics.track; window.envois = []; window.TitanAnalytics.track = (...a) => { const p = track(...a); window.envois.push(p); return p; }; });
  await page.locator('#auth-form [name="email"]').fill("fixture@example.test");
  await page.locator('#auth-form [name="password"]').fill("synthetic-password-1");
  await page.locator('#auth-form [name="age"][value="15+"]').check();
  await page.locator('#auth-form [name="terms"]').check({ force: true });
  await page.locator(".auth-submit").click();
  await page.getByText("Vérifie ta boîte mail").waitFor();
  await page.evaluate(() => Promise.all(window.envois));
}
test("R10 : par e-mail, une adresse déjà inscrite (« identities » vide) n'est pas une inscription ; un vrai compte garde sa provenance", async (t) => {
  const neuf = await ouvrir(t);
  await inscrireParEmail(neuf.page, { accorde: true });
  assert.deepEqual(neuf.mesures.map((m) => [m.event_name, m.source]), [["signup", "club-test"]]);
  const deja = await ouvrir(t, { identites: [] });
  await inscrireParEmail(deja.page, { accorde: true });
  assert.deepEqual(deja.mesures, []);
  const refus = await ouvrir(t);
  await inscrireParEmail(refus.page, { accorde: false });
  assert.deepEqual(refus.mesures, [], "sans accord simulé, l'inscription par e-mail n'envoie rien (règle de L9)");
});

/* ---------- Point 4 : « Comment as-tu connu TITAN ? », facultatif, une réponse parmi six ---------- */
const QUESTION = "Comment as-tu connu TITAN ?";
const REPONSES = { Google: "google", "Réseaux sociaux": "reseaux", "Bouche-à-oreille": "bouche-a-oreille", "Google Play": "store", "Une IA": "ia", Autre: "autre" };
const premierSport = (page) => page.locator('.entree-sports a[data-sport="running"]').click();
/** L'écran proposé après la première séance : c'est là que la question se pose, et la réponse part quand il se ferme. */
const APRES = "/onboarding?cap", garder = async (page) => { await page.locator("[data-finish]").first().click(); await page.waitForURL("**/aujourdhui"); };
const finis = (mesures) => mesures.filter((m) => m.event_name === "onboarding_completed").map((m) => [m.user_id, m.source, m.metadata]);

test("R10 : la question a six réponses, la réponse choisie part à la fin de l'écran d'après la première séance, sans identité", async (t) => {
  for (const [libelle, valeur] of Object.entries(REPONSES)) {
    const { page, mesures, errors } = await ouvrir(t);
    await page.goto(BASE + APRES, { waitUntil: "load" });
    await page.getByRole("button", { name: QUESTION }).click();
    const feuille = page.getByRole("dialog", { name: QUESTION });
    assert.deepEqual((await feuille.getByRole("radio").allInnerTexts()).map((x) => x.trim()), Object.keys(REPONSES));
    assert.equal(await feuille.locator('[aria-checked="true"]').count(), 0, "rien n'est coché d'avance");
    await feuille.getByRole("radio", { name: libelle, exact: true }).click();
    await feuille.waitFor({ state: "detached" });
    await page.getByRole("button", { name: `Connu par : ${libelle}` }).waitFor();
    assert.doesNotMatch(await appareil(page), new RegExp(`"${valeur}"`), "la réponse n'est pas gardée sur l'appareil");
    await garder(page);
    assert.deepEqual(finis(mesures), [[null, null, { count: 0, source: valeur, consent: "anonymous", v: 300 }]]);
    assert.deepEqual(errors, []);
  }
});

// Les réglages du serveur arrivent parfois après l'ouverture de la feuille : la réponse doit quand même se lire sur l'écran d'en dessous.
test("R10 : la réponse se lit sur l'écran même si les réglages du serveur arrivent sous la feuille", async (t) => {
  const { page, mesures, errors } = await ouvrir(t);
  await page.goto(BASE + APRES, { waitUntil: "load" });
  await page.getByRole("button", { name: QUESTION }).click();
  const feuille = page.getByRole("dialog", { name: QUESTION });
  await feuille.waitFor();
  const redessine = await page.evaluate(() => { const avant = document.querySelector("[data-connu]"); window.dispatchEvent(new CustomEvent("titan:flags-updated")); return !avant.isConnected; });
  assert.equal(redessine, false, "les réglages du serveur ne redessinent que le premier choix : ici, l'écran garde ce que la personne a touché");
  await feuille.getByRole("radio", { name: "Bouche-à-oreille", exact: true }).click();
  await feuille.waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Connu par : Bouche-à-oreille" }).waitFor();
  await garder(page);
  assert.deepEqual(finis(mesures).map((m) => m[2].source), ["bouche-a-oreille"]);
  assert.deepEqual(errors, []);
});

test("R10 : sans réponse, ou la feuille fermée, l'événement ne dit rien de plus qu'avant", async (t) => {
  const { page, mesures } = await ouvrir(t);
  await page.goto(BASE + APRES, { waitUntil: "load" });
  await page.getByRole("button", { name: QUESTION }).click();
  await page.getByRole("dialog", { name: QUESTION }).getByRole("button", { name: "Fermer" }).click();
  await page.getByRole("button", { name: QUESTION }).waitFor();
  await garder(page);
  assert.deepEqual(finis(mesures), [[null, null, { count: 0, consent: "anonymous", v: 300 }]]);
});

test("R10 : le premier choix ne pose pas la question ; « Plus tard », après la première séance, envoie quand même la réponse donnée", async (t) => {
  const { page, mesures } = await ouvrir(t);
  await page.goto(BASE + "/onboarding", { waitUntil: "load" });
  await page.locator(".entree-sports a").first().waitFor();
  assert.equal(await page.getByRole("button", { name: QUESTION }).count(), 0);
  await page.goto(BASE + APRES, { waitUntil: "load" });
  await page.getByRole("button", { name: QUESTION }).click();
  await page.getByRole("dialog", { name: QUESTION }).getByRole("radio", { name: "Autre", exact: true }).click();
  await page.locator("[data-later]").click();
  await page.waitForURL("**/aujourdhui");
  assert.deepEqual(finis(mesures).map((m) => m[2].source), ["autre"]);
});

test("R10 : après un refus des statistiques, la question n'est pas posée et rien ne part", async (t) => {
  const { page, mesures } = await ouvrir(t, { accord: "denied" });
  await page.goto(BASE + "/onboarding", { waitUntil: "load" });
  await page.locator(".entree-sports a").first().waitFor();
  assert.equal(await page.getByRole("button", { name: QUESTION }).count(), 0);
  await page.goto(BASE + APRES, { waitUntil: "load" });
  await page.locator("[data-finish]").first().waitFor();
  assert.equal(await page.getByRole("button", { name: QUESTION }).count(), 0);
  await page.goto(BASE + "/onboarding?again", { waitUntil: "load" });
  await premierSport(page);
  await page.waitForURL("**/training?sport=running");
  assert.deepEqual(mesures, []);
});
