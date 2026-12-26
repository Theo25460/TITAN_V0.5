// TITAN · L'arrivée après l'e-mail de confirmation (R8, point 1). Quatre arrivées : même navigateur, autre navigateur, inscription faite dans
// l'application, lien expiré ; et le lien qui marche partout (token_hash), vérifié au toucher. Site construit, serveur simulé, réseau coupé.
// Les arrivées avec un « code » sont déjà jouées dans entree.e2e.mjs (ENT-02) : ici, le même navigateur retrouve en plus sa destination.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise((res) => { const s = createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let pret = false;
  for (let i = 0; i < 50 && !pret; i++) { try { pret = (await fetch(BASE)).ok; } catch { /* pas encore */ } if (!pret) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(pret);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

const ENTETES = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const JETON = "pkce_0123456789abcdef0123456789abcdef";
const user = { id: "00000000-0000-4000-8000-000000000904", aud: "authenticated", role: "authenticated", email: "fixture@example.test", app_metadata: {}, user_metadata: {}, created_at: "2026-12-01T08:00:00Z" };
const session = () => ({ access_token: "synthetic.synthetic.synthetic", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "synthetic", user });

/** Le compte tout neuf, tel que le serveur le rend : la page le charge comme à toute autre connexion. */
const PROFIL = { id: user.id, username: "fixture", friend_code: "TN-FIXTURE", level: 1, xp: 0, credits: 0, state_version: 1, game_state: { user: { id: user.id }, history: [] } };
const compte = (context) => context.route("**/rest/v1/**", (r) => {
  const chemin = new URL(r.request().url()).pathname.replace("/rest/v1/", "");
  const dire = (status, body) => r.fulfill({ status, headers: ENTETES, contentType: "application/json", body: JSON.stringify(body) });
  if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: ENTETES });
  if (chemin === "profiles" || chemin === "rpc/titan_save_profile_state") return dire(200, PROFIL);
  return chemin.startsWith("rpc/") ? dire(404, { code: "PGRST202", message: "Optional synthetic RPC unavailable" }) : dire(200, []);
});

async function ouvrir(t, { verify, token } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", hasTouch: true, isMobile: true });
  const appels = [];
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  const repondre = (quoi, reponse) => (r) => {
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: ENTETES });
    appels.push({ quoi, corps: r.request().postDataJSON() });
    const { status, body } = reponse();
    return r.fulfill({ status, headers: ENTETES, contentType: "application/json", body: JSON.stringify(body) });
  };
  if (verify) await context.route("**/auth/v1/verify*", repondre("verify", verify));
  if (token) await context.route("**/auth/v1/token?*", repondre("token", token));
  const page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(6000);
  t.after(() => context.close());
  return { page, context, errors, appels };
}
const adresse = (page) => { const u = new URL(page.url()); return u.pathname + u.search + u.hash; };
const connecte = (page) => page.evaluate(async () => (await window.titanClient.auth.getSession()).data.session?.user?.id || null);

test("R8 : inscription faite dans l'application : l'adresse est confirmée, l'application est nommée, aucun jeton ne reste", async (t) => {
  const { page, errors, appels } = await ouvrir(t, { verify: () => ({ status: 500, body: {} }), token: () => ({ status: 500, body: {} }) });
  await page.goto(BASE + "/onboarding?sport=cycling#access_token=synthetic.synthetic.synthetic&expires_in=3600&refresh_token=synthetic-refresh&token_type=bearer&type=signup", { waitUntil: "load" });
  const avis = page.locator(".ob-link-notice");
  await avis.waitFor();
  assert.equal(await avis.locator("p").innerText(), "Ton adresse est confirmée. Retourne dans l’application, ou connecte-toi ici.");
  assert.equal(await avis.getAttribute("role"), "status");
  assert.equal(await page.getByRole("link", { name: "Se connecter" }).count(), 1);
  assert.equal(adresse(page), "/onboarding?sport=cycling");
  assert.equal(await connecte(page), null, "les jetons reçus ne connectent personne");
  assert.doesNotMatch(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage })), /synthetic/, "ni gardés sur l'appareil");
  assert.deepEqual(appels, []);
  assert.deepEqual(errors, []);
});

test("R8 : le lien qui marche partout n'est vérifié qu'au toucher, puis ouvre le compte sur cet appareil", async (t) => {
  const { page, errors, appels } = await ouvrir(t, { verify: () => ({ status: 200, body: session() }) });
  await page.goto(BASE + `/onboarding?token_hash=${JETON}&type=email`, { waitUntil: "load" });
  const bouton = page.getByRole("button", { name: "Confirmer mon adresse" });
  await bouton.waitFor();
  assert.equal(await page.getByRole("heading", { level: 1 }).innerText(), "Confirme ton adresse e-mail");
  assert.doesNotMatch(await page.locator("main").innerText(), /sans compte/i);
  assert.ok((await bouton.boundingBox()).height >= 44);
  await page.waitForFunction(() => window.titanClient);
  assert.deepEqual(appels, [], "ouvrir la page ne consomme pas le lien");
  await bouton.click();
  await page.locator(".ob-start").waitFor();
  assert.deepEqual(appels.map((a) => [a.quoi, a.corps.token_hash, a.corps.type]), [["verify", JETON, "email"]]);
  assert.equal(await connecte(page), user.id);
  assert.equal(adresse(page), "/onboarding");
  assert.equal(await page.locator(".ob-link-notice").count(), 0);
  assert.deepEqual(errors, []);
});

test("R8 : un lien déjà utilisé le dit et propose la connexion ; une panne laisse réessayer", async (t) => {
  let reponse = { status: 500, body: { code: 500, msg: "synthetic outage" } };
  const { page, errors, appels } = await ouvrir(t, { verify: () => reponse });
  await page.goto(BASE + `/onboarding?token_hash=${JETON}&type=email`, { waitUntil: "load" });
  const bouton = page.getByRole("button", { name: "Confirmer mon adresse" });
  await bouton.click();
  await page.getByRole("alert").filter({ hasText: "Ton adresse n’a pas pu être confirmée. Réessaie." }).waitFor();
  assert.equal(await bouton.isEnabled(), true);
  assert.match(adresse(page), /token_hash=/, "le lien n'est pas perdu tant que le serveur n'a pas répondu");
  reponse = { status: 403, body: { code: 403, error_code: "otp_expired", msg: "Email link is invalid or has expired" } };
  await bouton.click();
  await page.getByText("Ce lien a expiré ou a déjà servi.").waitFor();
  assert.equal(adresse(page), "/onboarding");
  assert.equal(await page.locator(".ob-link-notice a[href='/login']").count(), 1);
  assert.equal(appels.length, 2);
  assert.deepEqual(errors, []);
});

test("R8 : un lien abîmé n'est jamais envoyé au serveur", async (t) => {
  const { page, errors, appels } = await ouvrir(t, { verify: () => ({ status: 200, body: session() }) });
  await page.goto(BASE + "/onboarding?token_hash=%3Cscript%3E&type=email", { waitUntil: "load" });
  await page.getByText("Ce lien ne fonctionne pas.").waitFor();
  assert.equal(adresse(page), "/onboarding");
  assert.deepEqual(appels, []);
  assert.deepEqual(errors, []);
});

test("R8 : même navigateur, la page demandée avant l'inscription se retrouve après la confirmation, une seule fois", async (t) => {
  const { page, context, errors } = await ouvrir(t, { token: () => ({ status: 200, body: session() }) });
  await compte(context);
  await context.route("**/auth/v1/signup*", (r) => r.request().method() === "OPTIONS" ? r.fulfill({ status: 204, headers: ENTETES })
    : r.fulfill({ status: 200, headers: ENTETES, contentType: "application/json", body: JSON.stringify({ ...user, confirmation_sent_at: "2026-12-01T08:00:00Z", identities: [{}] }) }));
  await page.goto(BASE + "/login?mode=signup&next=" + encodeURIComponent("/training?sport=cycling"), { waitUntil: "load" });
  await page.locator('#auth-form [name="email"]').fill("fixture@example.test");
  await page.locator('#auth-form [name="password"]').fill("synthetic-password-1");
  await page.locator('#auth-form [name="age"][value="15+"]').check();
  await page.locator('#auth-form [name="terms"]').check({ force: true });
  await page.locator(".auth-submit").click();
  await page.getByText("Vérifie ta boîte mail").waitFor();
  await page.goto(BASE + "/onboarding?code=synthetic-code", { waitUntil: "load" });
  await page.waitForURL("**/training?sport=cycling");
  assert.equal(await page.evaluate(() => localStorage.getItem("titan_signup_next_v1")), null);
  assert.deepEqual(errors, []);
});
