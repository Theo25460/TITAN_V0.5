// TITAN · R10, point 1 : une personne invitée crée son compte par e-mail et retrouve son invitation. Les quatre liens (défi, ami, équipe,
// invitation personnelle), le même navigateur, le lien de confirmation ouvert ailleurs, et l'adresse d'un autre site, ignorée.
// Site construit, serveur simulé, réseau coupé.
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
const JETON = "a".repeat(64), CLE = "titan_signup_next_v1";
const LIENS = { "un défi": `/defi?t=${JETON}`, "un ami": "/social?ami=TN-AB12CD", "une équipe": "/social?guilde=G-K7P2Q", "une invitation personnelle": `/social?invitation=${JETON}` };
const user = { id: "00000000-0000-4000-8000-000000000a10", aud: "authenticated", role: "authenticated", email: "fixture@example.test", app_metadata: {}, user_metadata: {}, created_at: "2026-12-01T08:00:00Z" };
const session = () => ({ access_token: "synthetic.synthetic.synthetic", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "synthetic", user });
const PROFIL = { id: user.id, username: "fixture", friend_code: "TN-FIXTURE", level: 1, xp: 0, credits: 0, state_version: 1, game_state: { user: { id: user.id }, history: [] } };

/** Un appareil neuf devant le serveur simulé. « vues » : les pages demandées, dans l'ordre (la Communauté retire le code de son adresse).
    « arriver » : attend que la page soit demandée, puis vraiment là et chargée. Entre les deux, l'ancienne page disparaît : rien ne s'y lit. */
async function appareil(t, garde = null) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", hasTouch: true, isMobile: true });
  const dire = (r, status, body) => r.request().method() === "OPTIONS" ? r.fulfill({ status: 204, headers: ENTETES }) : r.fulfill({ status, headers: ENTETES, contentType: "application/json", body: JSON.stringify(body) });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  await context.route("**/rest/v1/**", (r) => {
    const chemin = new URL(r.request().url()).pathname.replace("/rest/v1/", "");
    if (chemin === "profiles" || chemin === "rpc/titan_save_profile_state") return dire(r, 200, PROFIL);
    return chemin.startsWith("rpc/") ? dire(r, 404, { code: "PGRST202", message: "Optional synthetic RPC unavailable" }) : dire(r, 200, []);
  });
  await context.route("**/auth/v1/signup*", (r) => dire(r, 200, { ...user, confirmation_sent_at: "2026-12-01T08:00:00Z", identities: [{}] }));
  await context.route("**/auth/v1/token?*", (r) => dire(r, 200, session()));
  if (garde) await context.addInitScript(([cle, v]) => { if (!sessionStorage.getItem("semis")) { sessionStorage.setItem("semis", "1"); localStorage.setItem(cle, v); } }, [CLE, JSON.stringify(garde)]);
  const page = await context.newPage(), errors = [], vues = [], ouvertes = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => { if (r.isNavigationRequest() && r.frame() === page.mainFrame()) { const u = new URL(r.url()); vues.push(u.origin === BASE ? u.pathname + u.search : r.url()); } });
  page.on("framenavigated", (f) => { if (f === page.mainFrame()) { const u = new URL(f.url()); ouvertes.push(u.pathname + u.search); } });
  const arriver = async (chemin) => { await attendre(vues, chemin); await attendre(ouvertes, chemin); await page.waitForLoadState("load"); };
  page.setDefaultTimeout(6000);
  t.after(() => context.close());
  return { page, errors, vues, arriver };
}
const garde = (page) => page.evaluate((cle) => localStorage.getItem(cle), CLE);
const attendre = async (vues, chemin) => { for (let i = 0; i < 60 && !vues.includes(chemin); i++) await new Promise((r) => setTimeout(r, 100)); assert.ok(vues.includes(chemin), `${chemin} attendu, vu : ${vues.join(" , ")}`); };
async function inscrire(page, next) {
  await page.goto(BASE + "/login?mode=signup&next=" + encodeURIComponent(next), { waitUntil: "load" });
  await page.locator('#auth-form [name="email"]').fill("fixture@example.test");
  await page.locator('#auth-form [name="password"]').fill("synthetic-password-1");
  await page.locator('#auth-form [name="age"][value="15+"]').check();
  await page.locator('#auth-form [name="terms"]').check({ force: true });
  await page.locator(".auth-submit").click();
  await page.getByText("Vérifie ta boîte mail").waitFor();
}
async function connecter(page) {
  await page.locator('#auth-form [name="email"]').fill("fixture@example.test");
  await page.locator('#auth-form [name="password"]').fill("synthetic-password-1");
  await page.locator(".auth-submit").click();
}

for (const [quoi, lien] of Object.entries(LIENS)) {
  test(`R10 : ${quoi}, puis l'inscription par e-mail : la confirmation ramène à l'invitation, une seule fois`, async (t) => {
    const { page, errors, vues, arriver } = await appareil(t);
    await inscrire(page, lien);
    vues.length = 0;
    await page.goto(BASE + "/onboarding?code=synthetic-code", { waitUntil: "load" });
    await arriver(lien);
    assert.equal(await garde(page), null);
    assert.deepEqual(errors, []);
  });
}

for (const [quoi, revenir] of [["recharge la page", async (page) => page], ["ferme l'onglet et rouvre TITAN", async (page) => { const p = await page.context().newPage(); p.setDefaultTimeout(6000); await page.close(); return p; }]]) {
  test(`R10 : la page de l'invitation tarde, la personne ${quoi} : son invitation n'est pas perdue, et ne sert qu'une fois`, async (t) => {
    const { page, vues } = await appareil(t), lien = LIENS["une invitation personnelle"];
    await inscrire(page, lien);
    let lente = true;
    await page.context().route("**/social?invitation=*", (r) => (lente ? undefined : r.continue())); // connexion lente : aucune réponse
    vues.length = 0;
    await page.goto(BASE + "/onboarding?code=synthetic-code", { waitUntil: "commit" });
    await attendre(vues, lien);
    lente = false;
    const p = await revenir(page);
    await p.goto(BASE + "/onboarding", { waitUntil: "commit" });
    await p.waitForURL("**" + lien);
    await p.waitForLoadState("load");
    assert.equal(await garde(p), null, "arrivée, elle a servi");
    await p.goto(BASE + "/onboarding", { waitUntil: "load" });
    await p.locator(".ob-start").waitFor();
    assert.equal(new URL(p.url()).pathname, "/onboarding");
  });
}

test("R10 : l'adresse d'un autre site est ignorée : rien n'est gardé, le premier écran s'ouvre", async (t) => {
  for (const next of [`https://evil.example/defi?t=${JETON}`, `//evil.example/social?ami=TN-AB12CD`]) {
    const { page, vues } = await appareil(t);
    await inscrire(page, next);
    assert.equal(await garde(page), null, next);
    await page.goto(BASE + "/onboarding?code=synthetic-code", { waitUntil: "load" });
    await page.locator(".ob-start").waitFor();
    assert.equal(vues.some((v) => v.includes("evil.example") && !v.startsWith("/login")), false);
  }
});

test("R10 : confirmée ailleurs, la personne revient ici : « Ton invitation t'attend », un bouton, puis l'invitation", async (t) => {
  const lien = LIENS["un défi"];
  const { page, errors, arriver } = await appareil(t, { next: lien, at: Date.now() - 2 * 86400000 });
  await page.goto(BASE + "/onboarding", { waitUntil: "load" });
  const avis = page.locator(".ob-link-notice");
  await avis.waitFor();
  assert.equal(await avis.locator("p").innerText(), "Ton invitation t’attend.");
  assert.equal(await avis.getAttribute("role"), "status");
  assert.equal(await page.getByRole("link", { name: "Se connecter" }).count(), 1, "une seule porte");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await avis.getByRole("link", { name: "Se connecter" }).click();
  await page.waitForURL("**/login?next=" + encodeURIComponent(lien));
  assert.ok(await garde(page), "l'adresse reste tant qu'elle n'a pas servi");
  await connecter(page);
  await arriver(lien);
  assert.equal(await garde(page), null);
  assert.deepEqual(errors, []);
});

test("R10 : le lien expiré ou l'adresse confirmée sans session disent aussi que l'invitation attend", async (t) => {
  const lien = LIENS["une invitation personnelle"];
  for (const [arrivee, premier] of [["/onboarding?error=access_denied&error_code=otp_expired&error_description=expired", "Ce lien a expiré ou a déjà servi. Connecte-toi pour renvoyer le lien."], ["/onboarding?code=synthetic-code", "Ton adresse est confirmée. Connecte-toi."]]) {
    const { page, errors } = await appareil(t, { next: lien, at: Date.now() });
    await page.goto(BASE + arrivee, { waitUntil: "load" });
    const avis = page.locator(".ob-link-notice", { hasText: premier.slice(0, 20) });
    await avis.waitFor();
    assert.deepEqual(await avis.locator("p").allInnerTexts(), [premier, "Ton invitation t’attend."]);
    assert.equal(await avis.getByRole("link", { name: "Se connecter" }).getAttribute("href"), "/login?next=" + encodeURIComponent(lien));
    assert.equal(await page.getByRole("link", { name: "Se connecter" }).count(), 1);
    assert.deepEqual(errors, []);
  }
});

test("R10 : une connexion sans page demandée ouvre l'invitation gardée ; avec une autre page demandée, l'invitation reste gardée", async (t) => {
  const lien = LIENS["une équipe"];
  const a = await appareil(t, { next: lien, at: Date.now() });
  await a.page.goto(BASE + "/login", { waitUntil: "load" });
  await connecter(a.page);
  await a.arriver(lien);
  assert.equal(await garde(a.page), null);
  const b = await appareil(t, { next: lien, at: Date.now() });
  await b.page.goto(BASE + "/login?next=%2Fstats", { waitUntil: "load" });
  await connecter(b.page);
  await b.arriver("/stats");
  assert.ok(await garde(b.page));
});

test("R10 : une adresse trop vieille, d'un autre site ou d'une autre page n'annonce pas d'invitation", async (t) => {
  for (const v of [{ next: LIENS["un ami"], at: Date.now() - 8 * 86400000 }, { next: `https://evil.example/defi?t=${JETON}`, at: Date.now() }, { next: "/training?sport=cycling", at: Date.now() }]) {
    const { page, errors } = await appareil(t, v);
    await page.goto(BASE + "/onboarding", { waitUntil: "load" });
    await page.locator(".entree-sports a").first().waitFor();
    assert.equal(await page.locator(".ob-link-notice").count(), 0, v.next);
    assert.equal(await page.locator("[data-connexion]").getAttribute("href"), "/login");
    assert.deepEqual(errors, []);
  }
});
