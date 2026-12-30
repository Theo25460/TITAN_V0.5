// TITAN · La connexion et la création de compte (L9 : ENT-01, ENT-02, ENT-07). Site construit, Chromium, réseau coupé, client simulé.
// Les essais « auth… », « analysis analytics: standalone signup » et « consent storage: signup » viennent de smoke.e2e.mjs : mêmes
// protections, sur le nouvel écran (plus d'onglets, plus de nom, une seule case).
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;

let server;
let browser;
let BASE;

const freePort = () =>
  new Promise((ok) => {
    const s = createServer();
    s.listen(0, () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });

before(async () => {
  const port = await freePort();
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(BASE + "/")).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.kill();
});

async function newPage(width = 390, height = width > 900 ? 900 : 844) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", hasTouch: width < 700, isMobile: width < 700 });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return { page, context, errors };
}

async function authPage({ hold = [], signup = false, width = 360, next = "" } = {}) {
  const fixture = await newPage(width), { page } = fixture;
  await page.route("**/js/app/auth.js?*", r => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.goto(BASE + "/login?mode=" + (signup ? "signup" : "signin") + (next ? "&next=" + encodeURIComponent(next) : ""), { waitUntil: "load" });
  await page.evaluate(hold => {
    window.authCalls = [];
    window.authHold = hold;
    window.authResponses = {
      signInWithPassword: { error: { message: "Invalid login credentials" } },
      signUp: { data: { user: { id: "00000000-0000-4000-8000-000000000123" }, session: null }, error: null },
      resetPasswordForEmail: { data: {}, error: null },
      resend: { data: {}, error: null },
      signOut: { error: null },
    };
    const client = window.initTitanSupabaseClient();
    window.initTitanRecoveryClient = () => client;
    client.auth.getSession = async () => ({ data: { session: null } });
    for (const name of Object.keys(window.authResponses)) client.auth[name] = params => {
      const call = { name, params };
      window.authCalls.push(call);
      return window.authHold.includes(name)
        ? new Promise(resolve => { call.release = response => resolve(response || window.authResponses[name]); })
        : Promise.resolve(window.authResponses[name]);
    };
  }, hold);
  await page.addScriptTag({ path: ROOT + "/js/app/auth.js" });
  await page.locator("#auth-form").waitFor();
  return fixture;
}

async function fillAuth(page, signup = false) {
  await page.locator('[name="email"]').fill("fixture@example.test");
  await page.locator('[name="password"]').fill("synthetic-password");
  if (signup) { await page.locator('[name="age"][value="15+"]').check(); await page.locator('[name="terms"]').check(); }
}

async function releaseAuth(page, index, response) {
  await page.evaluate(async ({ index, response }) => {
    window.authCalls[index].release(response);
    await new Promise(requestAnimationFrame);
  }, { index, response });
}

/* ---------- ENT-01, ENT-02, ENT-07 : ce que montre l'écran ---------- */
/** Les mots affichés : le lien d'évitement, hors de l'écran tant que le clavier ne l'atteint pas, n'en fait pas partie. */
const mots = (page) => page.evaluate(() => ([...document.body.children].filter((e) => !e.matches(".evite") && e.checkVisibility()).map((e) => e.innerText || "").join("\n").match(/[\p{L}\p{N}][\p{L}\p{N}’'\-+.@]*/gu) || []));
/** Le serveur simulé ouvre Google, après une attente si on la demande. Aucun appel ne quitte la machine. */
const ouvrirGoogle = (context, attente = 0, ouvert = true) => context.route(/\/rest\/v1\/rpc\/titan_feature_flags_v1/, async (r) => {
  const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers });
  if (attente) await new Promise((ok) => setTimeout(ok, attente));
  return r.fulfill({ status: 200, headers, contentType: "application/json", body: JSON.stringify({ flags: { "auth.google": ouvert } }) }).catch(() => {});
});

for (const [width, height] of [[360, 640], [390, 844], [768, 1024], [1440, 900]]) {
  test(`ENT-01 : la connexion tient sur un écran, en 40 mots au plus, à ${width} × ${height}`, async (t) => {
    const { page, context, errors } = await newPage(width, height);
    t.after(() => context.close());
    await ouvrirGoogle(context);
    await page.goto(BASE + "/login", { waitUntil: "load" });
    await page.locator("[data-google]").waitFor();
    const vus = await mots(page);
    assert.ok(vus.length <= 40, `${vus.length} mots : ${vus.join(" ")}`);
    const taille = await page.evaluate((w) => ({ haut: document.documentElement.scrollHeight - innerHeight, large: document.documentElement.scrollWidth - w }), page.viewportSize().width);
    assert.ok(taille.haut <= 0 && taille.large <= 0, JSON.stringify(taille));
    const ordre = await page.evaluate(() => [...document.querySelectorAll("#auth :is(button, input)")].map((e) => e.name || e.textContent.trim() || e.getAttribute("aria-label")));
    assert.deepEqual(ordre, ["Continuer avec Google", "email", "password", "Afficher le mot de passe", "Se connecter", "Mot de passe oublié\u202f?", "Créer un compte"]);
    // « e-mail » ne se coupe pas au trait d'union.
    assert.equal(await page.evaluate(() => {
      const w = document.createTreeWalker(document.querySelector(".auth-google-note"), NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const i = w.currentNode.data.indexOf("e-mail"); if (i >= 0) { const r = document.createRange(); r.setStart(w.currentNode, i); r.setEnd(w.currentNode, i + 6); return new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size; } }
      return 0;
    }), 1);
    assert.equal(await page.locator(".bt.j:visible").count(), 1, "un seul bouton plein");
    assert.equal(await page.locator("[data-store-badges], .auth-pitch").count(), 0, "aucun argumentaire, aucun badge");
    assert.deepEqual(errors, []);
  });
}

test("ENT-01 : la réponse tardive du serveur sur Google garde la saisie, le focus et la place du formulaire", async (t) => {
  const { page, context, errors } = await newPage(390);
  t.after(() => context.close());
  await ouvrirGoogle(context, 900);
  await page.goto(BASE + "/login", { waitUntil: "load" });
  await page.locator('[name="email"]').fill("fixture@example.test");
  await page.locator('[name="password"]').fill("synthetic");
  const avant = await page.locator('[name="email"]').boundingBox();
  assert.equal(await page.locator("[data-google]").isVisible(), false, "rien n'est promis avant la réponse");
  await page.locator("[data-google]").waitFor({ state: "visible" });
  assert.deepEqual(await page.locator('[name="email"]').boundingBox(), avant, "le formulaire n'a pas bougé");
  assert.deepEqual([await page.locator('[name="email"]').inputValue(), await page.locator('[name="password"]').inputValue()], ["fixture@example.test", "synthetic"]);
  assert.equal(await page.evaluate(() => document.activeElement?.name), "password");
  assert.deepEqual(errors, []);
});

test("ENT-01 : Google fermé, dit tardivement : le formulaire ne bouge pas pendant la saisie", async (t) => {
  const { page, context, errors } = await newPage(390);
  t.after(() => context.close());
  await ouvrirGoogle(context, 900, false);
  await page.goto(BASE + "/login", { waitUntil: "load" });
  await page.locator('[name="email"]').fill("fixture@example.test");
  const avant = await page.locator('[name="email"]').boundingBox();
  await page.waitForResponse(/titan_feature_flags_v1/);
  await page.waitForTimeout(300);
  assert.deepEqual(await page.locator('[name="email"]').boundingBox(), avant, "le formulaire n'a pas bougé");
  assert.equal(await page.locator("[data-google]").isVisible(), false);
  // L'écran suivant n'a plus de place vide.
  await page.locator('[data-mode="signup"]').click();
  assert.equal(await page.locator(".auth-google").count(), 0);
  assert.equal(await page.locator('[name="email"]').inputValue(), "fixture@example.test");
  assert.deepEqual(errors, []);
});

test("ENT-02 : créer un compte demande deux champs, une tranche d'âge et une case, et envoie le nom provisoire", async (t) => {
  for (const width of [320, 390, 1440]) {
    const { page, context, errors } = await authPage({ signup: true, width });
    assert.deepEqual(await page.locator("#auth-form input").evaluateAll((l) => l.map((i) => [i.name, i.type])), [["email", "email"], ["password", "password"], ["age", "radio"], ["age", "radio"], ["terms", "checkbox"]]);
    assert.equal(await page.locator("#auth-form :checked").count(), 0, "ni l'âge ni la case ne sont choisis d'avance");
    assert.equal(await page.evaluate((w) => document.documentElement.scrollWidth - w, width), 0);
    await fillAuth(page, true);
    await page.locator(".auth-submit").click();
    await page.locator(".auth-sent").waitFor();
    const appels = await page.evaluate(() => window.authCalls.map((c) => [c.name, c.params])), dit = appels[0][1].options.data;
    // R7 : l'âge et la version des conditions partent avec l'heure de la réponse.
    for (const quand of ["age_declared_at", "terms_accepted_at"]) { assert.ok(Date.now() - Date.parse(dit[quand]) < 60000); delete dit[quand]; }
    assert.deepEqual(appels, [["signUp", { email: "fixture@example.test", password: "synthetic-password",
      options: { emailRedirectTo: "https://titan-app.fr/onboarding", data: { full_name: "Athlète", username: "Athlète", age_band: "15+", terms_version: 14 } } }]]);
    assert.deepEqual(errors, []);
    await context.close();
  }
  t.diagnostic("320, 390 et 1440 px");
});

/* La case « statistiques d'usage » a quitté l'inscription : l'effet reste celui d'une case laissée vide avant L9. */
for (const avant of ["granted", "denied", null]) {
  test(`ENT-02 : sans case de statistiques, l'inscription écrit un refus et n'envoie aucune mesure (avant : ${avant ?? "aucun choix"})`, async (t) => {
    const { page, context, errors } = await authPage({ signup: true });
    t.after(() => context.close());
    const mesures = [];
    page.on("request", (r) => { if (/analytics|google|collect/i.test(new URL(r.url()).pathname + new URL(r.url()).host) && !r.url().startsWith(BASE)) mesures.push(r.url()); });
    await page.evaluate((v) => { if (v) localStorage.setItem("titan_privacy_v1", JSON.stringify({ analytics: v })); }, avant);
    assert.equal(await page.evaluate(() => window.TitanAnalytics.consent()), avant);
    await fillAuth(page, true);
    await page.locator(".auth-submit").click();
    await page.locator(".auth-sent").waitFor();
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("titan_privacy_v1")).analytics), "denied");
    await page.waitForTimeout(400);
    assert.deepEqual(mesures, [], "aucune mesure ne part");
    // Le choix fait ensuite dans Réglages tient après un rechargement.
    await page.goto(BASE + "/reglages#confidentialite", { waitUntil: "load" });
    const choix = page.locator('input[data-analytics]').first();
    await choix.waitFor();
    assert.equal(await choix.isChecked(), false);
    await choix.check();
    await page.waitForFunction(() => window.TitanAnalytics.consent() === "granted");
    await page.reload({ waitUntil: "load" });
    assert.equal(await page.evaluate(() => window.TitanAnalytics.consent()), "granted", "l'accord donné dans Réglages tient");
    assert.deepEqual(errors, []);
  });
}

test("ENT-07 : l'inscription rappelle ce que la personne a noté sans compte", async (t) => {
  const { page, context, errors } = await newPage(390);
  t.after(() => context.close());
  const seance = (sport, val, unit, plus = {}) => ({ id: `${sport}-${val}`, sport, val, unit, date: "2026-12-20T10:00:00Z", ...plus });
  for (const [compte, history, attendu] of [
    ["guest_123456789", [seance("running", 5, "km")], "Crée ton compte pour garder ta course de 5\u00a0km."],
    ["guest_123456789", [seance("cycling", 32.4, "km")], "Crée ton compte pour garder ta sortie à vélo de 32,4\u00a0km."],
    ["guest_123456789", [seance("bouldering", 90, "min")], "Crée ton compte pour garder ta séance d’escalade."],
    ["guest_123456789", [seance("jeu_inconnu\"><b>", 60, "min")], "Crée ton compte pour garder ta séance."],
    ["guest_123456789", [seance("running", 5, "km"), seance("yoga", 40, "min"), seance("running", 8, "km")], "Crée ton compte pour garder tes 3 séances."],
    ["guest_123456789", [seance("running", 5, "km", { archived: true })], null],
    ["guest_123456789", [], null],
    ["00000000-0000-4000-8000-000000000123", [seance("running", 5, "km")], null],
  ]) {
    await page.goto(BASE + "/login?mode=signup", { waitUntil: "load" });
    await page.evaluate(([id, h]) => localStorage.setItem(window.STATE_KEY, JSON.stringify({ user: { id }, history: h })), [compte, history]);
    await page.reload({ waitUntil: "load" });
    await page.locator("#auth-form").waitFor();
    assert.deepEqual(await page.locator("[data-a-garder]").allInnerTexts(), attendu ? [attendu] : [], `${compte} ${history.length}`);
    assert.equal(await page.locator("[data-guest]").innerText(), attendu ? "Continuer sans compte" : "Essayer sans compte", "la personne qui a déjà essayé continue");
    await page.locator('[data-mode="signin"]').click();
    assert.equal(await page.locator("[data-a-garder]").count(), 0, "la connexion n'en parle pas");
  }
  assert.deepEqual(errors, []);
});

/* ---------- Les demandes en cours, les erreurs, les e-mails ---------- */
test("auth pending actions: repeated recovery requests send once and failure retains the fields for retry", async () => {
  const { page, context, errors } = await authPage({ hold: ["resetPasswordForEmail"] });
  await fillAuth(page);
  await page.evaluate(() => {
    const button = document.querySelector("[data-forgot]");
    for (let i = 0; i < 3; i++) button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await page.waitForFunction(() => window.authCalls.length > 0);
  assert.equal(await page.evaluate(() => window.authCalls.length), 1);
  assert.equal(await page.locator('[name="email"]').isDisabled(), true);
  assert.equal(await page.locator("#auth-form").getAttribute("aria-busy"), "true");
  await page.getByRole("status").filter({ hasText: "Envoi en cours" }).waitFor();
  await releaseAuth(page, 0, { error: { message: "Network failed to fetch" } });
  await page.getByRole("alert").filter({ hasText: "Vérifie ton réseau" }).waitFor();
  assert.equal(await page.locator('[name="email"]').inputValue(), "fixture@example.test");
  assert.equal(await page.locator('[name="password"]').inputValue(), "synthetic-password");
  assert.equal(await page.locator("[data-forgot]").isEnabled(), true);
  await page.evaluate(() => { window.authHold = []; });
  await page.locator("[data-forgot]").click();
  await page.getByRole("heading", { name: "Vérifie ta boîte mail" }).waitFor();
  await page.locator('.auth-sent [data-mode="signin"]').click();
  assert.equal(await page.locator('[name="email"]').inputValue(), "fixture@example.test");
  assert.deepEqual(errors, []);
  await context.close();
});

// E1 (forgotten password, owner report of 08/12/2026): the screen after the request never claims an e-mail was sent, says what to
// check when nothing arrives, and lets the person ask again once the minute the server imposes is over.
test("auth recovery sent: neutral wording, what to check, support contact, and a resend held for the server minute", async t => {
  const { page, context, errors } = await authPage();
  t.after(() => context.close());
  await page.clock.install();
  await page.locator('[name="email"]').fill("fixture@example.test");
  await page.locator("[data-forgot]").click();
  const sent = page.locator(".auth-sent");
  await sent.getByRole("heading", { name: "Vérifie ta boîte mail" }).waitFor();
  assert.equal(await page.evaluate(() => document.activeElement?.tagName), "H2", "the title takes the focus when the form is replaced");
  const text = await sent.innerText();
  assert.match(text, /Si un compte TITAN existe pour fixture@example\.test/);
  assert.doesNotMatch(text, /Lien envoyé|E-mail envoyé|a été envoyé/, "no claim that an e-mail was sent");
  assert.match(text, /indésirables/);
  assert.match(text, /officielle\.team@titan-app\.fr/, "the sender to look for");
  assert.match(text, /Aucun e-mail ne part pour une adresse sans compte/);
  assert.doesNotMatch(text, /Google/, "the Google hint only shows when Google sign-in is on");
  assert.equal(await sent.locator('a[href^="mailto:"]').getAttribute("href"), "mailto:titanteam.app@gmail.com");

  const resend = sent.locator("[data-resend]");
  assert.equal(await resend.getAttribute("aria-disabled"), "true");
  assert.match(await sent.locator("#auth-resend-wait").textContent(), /Nouvel envoi possible dans 60 s\./);
  await resend.focus(); await page.keyboard.press("Enter");
  await resend.dispatchEvent("click");
  assert.equal(await page.evaluate(() => window.authCalls.length), 1, "nothing is sent while on hold");
  await page.clock.fastForward(30_000);
  assert.match(await sent.locator("#auth-resend-wait").textContent(), /dans 30 s\./);
  await page.clock.fastForward(31_000);
  assert.equal(await resend.getAttribute("aria-disabled"), null);
  assert.equal(await sent.locator("#auth-resend-wait").isHidden(), true);

  await page.evaluate(() => { window.authHold = ["resetPasswordForEmail"]; });
  await resend.focus(); await page.keyboard.press("Enter");
  await page.waitForFunction(() => window.authCalls.length === 2);
  await page.getByRole("status").filter({ hasText: "Envoi en cours" }).waitFor();
  await page.evaluate(() => { for (let i = 0; i < 3; i++) document.querySelector("[data-resend]").dispatchEvent(new MouseEvent("click", { bubbles: true })); });
  assert.equal(await page.evaluate(() => window.authCalls.length), 2, "one request per press");
  assert.deepEqual(await page.evaluate(() => [window.authCalls[1].name, window.authCalls[1].params]), ["resetPasswordForEmail", "fixture@example.test"]);
  await releaseAuth(page, 1);
  await page.getByRole("alert").filter({ hasText: "Demande prise en compte" }).waitFor();
  assert.equal(await page.locator(".auth-msg").getAttribute("data-kind"), "ok");
  assert.equal(await resend.getAttribute("aria-disabled"), "true", "held again for a minute");
  assert.equal(await page.evaluate(() => document.activeElement?.hasAttribute("data-resend")), true, "the keyboard keeps its place");
  await sent.locator('[data-mode="signin"]').click();
  assert.equal(await page.locator('[name="email"]').inputValue(), "fixture@example.test");
  await page.clock.fastForward(61_000);
  assert.deepEqual(errors, []);
});

test("auth recovery sent: a network failure can be retried at once, and the server minute is answered like an accepted request", async t => {
  const { page, context, errors } = await authPage();
  t.after(() => context.close());
  await page.clock.install();
  await page.locator('[name="email"]').fill("fixture@example.test");
  await page.locator("[data-forgot]").click();
  const resend = page.locator(".auth-sent [data-resend]");
  await resend.waitFor();
  await page.clock.fastForward(61_000);
  await page.evaluate(() => { window.authResponses.resetPasswordForEmail = { error: { message: "Network failed to fetch" } }; });
  await resend.click();
  await page.getByRole("alert").filter({ hasText: "Vérifie ton réseau" }).waitFor();
  assert.equal(await resend.getAttribute("aria-disabled"), null, "a network failure is not held");
  // What production answers for an address that has an account, inside the minute (observed on 08/12/2026: HTTP 429).
  await page.evaluate(() => { window.authResponses.resetPasswordForEmail = { error: { message: "For security purposes, you can only request this after 43 seconds.", status: 429, code: "over_email_send_rate_limit" } }; });
  await resend.click();
  await page.getByRole("alert").filter({ hasText: "Demande prise en compte" }).waitFor();
  assert.doesNotMatch(await page.locator(".auth-sent").innerText(), /security|déjà|Trop de tentatives/, "nothing tells that the address has an account");
  assert.equal(await resend.getAttribute("aria-disabled"), "true");
  assert.equal(await page.evaluate(() => window.authCalls.length), 3);
  // The hourly limit of the whole service is another matter: it is said, nothing pretends to have been sent.
  await page.clock.fastForward(61_000);
  await page.evaluate(() => { window.authResponses.resetPasswordForEmail = { error: { message: "email rate limit exceeded", status: 429, code: "over_email_send_rate_limit" } }; });
  await resend.click();
  await page.getByRole("alert").filter({ hasText: "Trop de tentatives" }).waitFor();
  assert.equal(await page.locator(".auth-msg").getAttribute("data-kind"), "err");
  assert.deepEqual(errors, []);
});

for (const [name, error] of [
  ["the hourly e-mail limit", { message: "email rate limit exceeded", status: 429, code: "over_email_send_rate_limit" }],
  ["an e-mail the provider refuses", { message: "Error sending confirmation email", status: 500, code: "unexpected_failure" }],
]) {
  test(`auth signup: ${name} says the truth and shows two ways in (audit 05, F2)`, async t => {
    const { page, context, errors } = await authPage({ signup: true });
    t.after(() => context.close());
    await fillAuth(page);
    await page.locator('[name="age"][value="15+"]').check();
    await page.locator('[name="terms"]').check();
    await page.evaluate(error => { window.authResponses.signUp = { data: {}, error }; }, error);
    await page.locator(".auth-submit").click();
    const alert = page.getByRole("alert").filter({ hasText: "Beaucoup d’inscriptions en ce moment" });
    await alert.waitFor();
    const text = await alert.innerText();
    assert.match(text, /e-mail de confirmation n’est pas parti/);
    assert.doesNotMatch(text, /une minute|un instant/, "the wait can last an hour");
    assert.match(text, /« Essayer sans compte »/);
    assert.equal(/Google/.test(text), await page.locator("[data-google]").isVisible(), "Google is named only when its button is there");
    assert.equal(await page.locator("[data-guest]").isVisible(), true);
    assert.equal(await page.locator('[name="email"]').inputValue(), "fixture@example.test", "nothing typed is lost");
    assert.deepEqual(errors, []);
  });
}

test("auth recovery: a first request inside the server minute shows the same screen as an accepted one, the hourly limit keeps the form", async t => {
  const { page, context, errors } = await authPage();
  t.after(() => context.close());
  await fillAuth(page);
  await page.evaluate(() => { window.authResponses.resetPasswordForEmail = { error: { message: "email rate limit exceeded", status: 429, code: "over_email_send_rate_limit" } }; });
  await page.locator("[data-forgot]").click();
  await page.getByRole("alert").filter({ hasText: "Trop de tentatives" }).waitFor();
  assert.equal(await page.locator("#auth-form").isVisible(), true);
  assert.equal(await page.locator('[name="email"]').inputValue(), "fixture@example.test");
  await page.evaluate(() => { window.authResponses.resetPasswordForEmail = { error: { message: "For security purposes, you can only request this after 12 seconds.", status: 429, code: "over_email_send_rate_limit" } }; });
  await page.locator("[data-forgot]").click();
  await page.locator(".auth-sent").getByRole("heading", { name: "Vérifie ta boîte mail" }).waitFor();
  assert.match(await page.locator(".auth-sent").innerText(), /Si un compte TITAN existe pour fixture@example\.test/);
  assert.deepEqual(errors, []);
});

test("auth signup sent: the confirmation screen keeps its wording and its resend is held after a send", async t => {
  const { page, context, errors } = await authPage({ signup: true });
  t.after(() => context.close());
  await page.clock.install();
  await fillAuth(page, true);
  await page.locator(".auth-submit").click();
  const sent = page.locator(".auth-sent");
  await sent.getByRole("heading", { name: "Vérifie ta boîte mail" }).waitFor();
  assert.match(await sent.innerText(), /Un lien de confirmation part vers fixture@example\.test/);
  const resend = sent.locator("[data-resend]");
  assert.equal(await resend.getAttribute("aria-disabled"), null, "the first resend of a confirmation stays free, as before");
  await resend.click();
  await page.getByRole("alert").filter({ hasText: "E-mail renvoyé." }).waitFor();
  assert.deepEqual(await page.evaluate(() => window.authCalls.at(-1).name), "resend");
  assert.equal(await resend.getAttribute("aria-disabled"), "true");
  await page.clock.fastForward(61_000);
  assert.equal(await resend.getAttribute("aria-disabled"), null);
  assert.deepEqual(errors, []);
});

test("auth pending actions: signing in cannot race a mode change recovery or discovery", async () => {
  const { page, context, errors } = await authPage({ hold: ["signInWithPassword"] });
  await fillAuth(page);
  await page.locator(".auth-submit").click();
  await page.waitForFunction(() => window.authCalls.length === 1);
  const snapshot = await page.evaluate(() => {
    // « Essayer sans compte » is on the account screen: put here as a synthetic button, it must not race the pending sign-in either.
    const essai = document.createElement("button"); essai.dataset.guest = ""; document.querySelector(".auth-liens").append(essai);
    for (const selector of ['[data-mode="signup"]', "[data-forgot]", "[data-guest]"]) {
      document.querySelector(selector).dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
    essai.remove();
    return { signup: !!document.querySelector('[name="terms"]'), calls: window.authCalls.map(c => c.name) };
  });
  assert.equal(snapshot.signup, false);
  assert.deepEqual(snapshot.calls, ["signInWithPassword"]);
  assert.equal(await page.locator('[name="password"]').isDisabled(), true);
  await releaseAuth(page, 0);
  await page.getByRole("alert").filter({ hasText: "incorrect" }).waitFor();
  assert.equal(await page.locator('[data-mode="signup"]').isEnabled(), true);
  await page.locator('[data-mode="signup"]').click();
  await page.locator('[name="terms"]').waitFor();
  assert.deepEqual(errors, []);
  await context.close();
});

test("auth pending actions: signup freezes its consent and draft until its own response", async () => {
  const { page, context, errors } = await authPage({ signup: true, hold: ["signUp"] });
  await fillAuth(page, true);
  await page.locator(".auth-submit").click();
  await page.waitForFunction(() => window.authCalls.length === 1);
  assert.equal(await page.locator('[name="terms"]').isDisabled(), true);
  assert.equal(await page.locator('[name="email"]').isDisabled(), true);
  await page.evaluate(() => {
    document.querySelector('[data-mode="signin"]').dispatchEvent(new MouseEvent("click", { bubbles: true }));
    document.querySelector("#auth-form").requestSubmit();
  });
  assert.equal(await page.locator('[name="terms"]').count(), 1);
  assert.equal(await page.evaluate(() => window.authCalls.length), 1);
  await releaseAuth(page, 0, { error: { message: "Network failed to fetch" } });
  await page.getByRole("alert").filter({ hasText: "Vérifie ton réseau" }).waitFor();
  assert.equal(await page.locator('[name="terms"]').isChecked(), true);
  assert.equal(await page.locator('[name="email"]').inputValue(), "fixture@example.test");
  assert.equal(await page.locator('[name="password"]').isEnabled(), true);
  assert.deepEqual(errors, []);
  await context.close();
});

test("auth pending actions: synthetic resend activations cannot send several confirmation emails", async () => {
  const { page, context, errors } = await authPage({ signup: true, hold: ["resend"] });
  await fillAuth(page, true);
  await page.locator(".auth-submit").click();
  await page.locator(".auth-sent").waitFor();
  await page.evaluate(() => {
    const button = document.querySelector("[data-resend]");
    for (let i = 0; i < 3; i++) button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await page.waitForFunction(() => window.authCalls.some(c => c.name === "resend"));
  assert.equal(await page.evaluate(() => window.authCalls.filter(c => c.name === "resend").length), 1);
  const index = await page.evaluate(() => window.authCalls.findIndex(c => c.name === "resend"));
  await releaseAuth(page, index);
  await page.getByRole("alert").filter({ hasText: "E-mail renvoyé" }).waitFor();
  assert.equal(await page.locator('[data-mode="signin"]').isEnabled(), true);
  assert.deepEqual(errors, []);
  await context.close();
});

test("auth pending actions: a failed resend can retry immediately and a successful one keeps its cooldown", async () => {
  const { page, context, errors } = await authPage({ signup: true, hold: ["resend"] });
  await fillAuth(page, true);
  await page.locator(".auth-submit").click();
  await page.locator(".auth-sent").waitFor();
  await page.locator("[data-resend]").click();
  await page.waitForFunction(() => window.authCalls.some(c => c.name === "resend"));
  const first = await page.evaluate(() => window.authCalls.findIndex(c => c.name === "resend"));
  await releaseAuth(page, first, { error: { message: "Network failed to fetch" } });
  await page.getByRole("alert").filter({ hasText: "Vérifie ton réseau" }).waitFor();
  assert.equal(await page.locator("[data-resend]").isEnabled(), true);
  await page.clock.install();
  await page.locator("[data-resend]").click();
  await page.waitForFunction(() => window.authCalls.filter(c => c.name === "resend").length === 2);
  assert.equal(await page.locator(".auth-msg").textContent(), "");
  const retry = await page.evaluate(() => window.authCalls.findLastIndex(c => c.name === "resend"));
  await releaseAuth(page, retry);
  assert.equal(await page.locator("[data-resend]").isDisabled(), true);
  await page.evaluate(() => document.querySelector("[data-resend]").dispatchEvent(new MouseEvent("click", { bubbles: true })));
  assert.equal(await page.evaluate(() => window.authCalls.filter(c => c.name === "resend").length), 2);
  // E1: the hold is the minute the server imposes between two e-mails to one address (it was 30 s: the button came back while the
  // server still refused the request).
  await page.clock.fastForward(31000);
  assert.equal(await page.locator("[data-resend]").isDisabled(), true);
  await page.clock.fastForward(30000);
  assert.equal(await page.locator("[data-resend]").isEnabled(), true);
  assert.deepEqual(errors, []);
  await context.close();
});

test("auth pending actions: retry removes the old error and preserves credentials after another failure", async () => {
  const { page, context, errors } = await authPage();
  await fillAuth(page);
  await page.locator(".auth-submit").click();
  await page.getByRole("alert").filter({ hasText: "incorrect" }).waitFor();
  await page.evaluate(() => { window.authHold = ["signInWithPassword"]; });
  await page.locator('[name="password"]').fill("corrected-password");
  await page.locator(".auth-submit").click();
  await page.waitForFunction(() => window.authCalls.length === 2);
  assert.equal(await page.locator(".auth-msg").textContent(), "");
  const box = await page.getByRole("status").boundingBox();
  assert.ok(box.y >= 0 && box.y + box.height <= page.viewportSize().height);
  await releaseAuth(page, 1, { error: { message: "Network failed to fetch" } });
  await page.getByRole("alert").filter({ hasText: "Vérifie ton réseau" }).waitFor();
  assert.equal(await page.locator('[name="email"]').inputValue(), "fixture@example.test");
  assert.equal(await page.locator('[name="password"]').inputValue(), "corrected-password");
  assert.equal(await page.locator(".auth-submit").isEnabled(), true);
  assert.equal(await page.locator("#auth-form").getAttribute("aria-busy"), null);
  assert.deepEqual(errors, []);
  await context.close();
});

test("auth pending actions: discovery signs out once before navigating", async () => {
  const { page, context, errors } = await authPage({ signup: true, hold: ["signOut"] });
  await page.evaluate(() => {
    const button = document.querySelector("[data-guest]");
    for (let i = 0; i < 3; i++) button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await page.waitForFunction(() => window.authCalls.length > 0);
  assert.equal(await page.evaluate(() => window.authCalls.length), 1);
  assert.match(page.url(), /\/login\?/);
  await Promise.all([
    page.waitForURL("**/onboarding"),
    page.evaluate(() => window.authCalls[0].release()),
  ]);
  assert.equal(await page.evaluate(() => sessionStorage.getItem("titan_enter_discovery")), "1");
  assert.deepEqual(errors, []);
  await context.close();
});

test("auth pending actions: a failed signin returns keyboard focus to its retry button", async () => {
  const { page, context, errors } = await authPage();
  await fillAuth(page);
  await page.locator(".auth-submit").click();
  await page.getByRole("alert").filter({ hasText: "incorrect" }).waitFor();
  assert.equal(await page.evaluate(() => document.activeElement === document.querySelector(".auth-submit")), true);
  assert.deepEqual(errors, []);
  await context.close();
});

for (const width of [360, 1280]) {
  test(`auth modes: native buttons retain email and clear only the replaced form at ${width}px`, async t => {
    const { page, context, errors } = await authPage({ width });
    t.after(() => context.close());
    await page.locator('[name="email"]').fill("fixture@example.test");
    await page.locator('[name="password"]').fill("synthetic-password");
    await page.locator('[data-mode="signup"]').focus(); await page.keyboard.press("Space");
    assert.equal(await page.locator('[name="email"]').inputValue(), "fixture@example.test", "typed email survives before any submit");
    assert.equal(await page.getByRole("heading", { level: 1 }).innerText(), "Créer un compte", "the title says which screen this is");
    assert.equal(await page.locator("[data-mode]").count(), 1, "one way to the other screen");
    assert.equal(await page.getByRole("button", { name: "J’ai déjà un compte", exact: true }).getAttribute("data-mode"), "signin");
    assert.equal(await page.getByRole("tab").count(), 0, "form switching uses native buttons");
    assert.equal(await page.evaluate(() => document.activeElement?.name), "email");
    assert.equal(await page.locator('[name="password"]').inputValue(), "", "password is not carried between forms");
    await page.locator('[name="email"]').fill("edited@example.test");
    await page.locator('[name="terms"]').check();
    await page.locator('[data-mode="signin"]').focus(); await page.keyboard.press("Enter");
    assert.equal(await page.locator('[name="email"]').inputValue(), "edited@example.test");
    assert.equal(await page.evaluate(() => document.activeElement?.name), "email");
    assert.equal(await page.getByRole("heading", { level: 1 }).innerText(), "Connexion");
    await page.locator('[data-mode="signup"]').focus(); await page.keyboard.press("Enter");
    assert.equal(await page.locator('[name="terms"]').isChecked(), false);
    assert.equal(await page.evaluate(() => window.authCalls.length), 0);
    assert.deepEqual(errors, []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth-innerWidth), 0);
    if (process.env.TITAN_QA_SCREENSHOTS) await page.screenshot({ path: `/tmp/titan-auth-modes-${width}.png`, fullPage: true });
  });
}

test("auth modes: invalid special characters remain inert text across a mode round trip", async t => {
  const { page, context, errors } = await authPage();
  t.after(() => context.close());
  const raw = 'a"><svg onload=window.modeInjected=true>@example.test';
  await page.locator('[name="email"]').fill(raw);
  const typed = await page.locator('[name="email"]').inputValue();
  await page.locator(".auth-submit").focus(); await page.keyboard.press("Enter");
  await page.locator('[name="email"][aria-invalid="true"]').waitFor();
  for (const mode of ["signup", "signin"]) {
    await page.locator(`[data-mode="${mode}"]`).focus(); await page.keyboard.press("Enter");
    assert.equal(await page.locator('[name="email"]').inputValue(), typed);
    assert.equal(await page.locator('[aria-invalid="true"]').count(), 0, "old field error does not survive a form replacement");
    assert.equal(await page.locator(".auth-msg").textContent(), "");
  }
  assert.equal(await page.locator('#auth svg[onload]').count(), 0);
  assert.equal(await page.evaluate(() => Boolean(window.modeInjected)), false);
  assert.equal(await page.evaluate(() => window.authCalls.length), 0);
  assert.deepEqual(errors, []);
});

test("auth modes: pending signin ignores synthetic mode switches and keeps its captured request", async t => {
  const { page, context, errors } = await authPage({ hold: ["signInWithPassword"] });
  t.after(() => context.close());
  await fillAuth(page);
  await page.locator(".auth-submit").focus(); await page.keyboard.press("Enter");
  await page.getByRole("status").filter({ hasText: "Connexion" }).waitFor();
  await page.evaluate(() => document.querySelector('[data-mode="signup"]').dispatchEvent(new MouseEvent("click", { bubbles: true })));
  assert.equal(await page.locator('[name="terms"]').count(), 0);
  assert.equal(await page.locator('[name="email"]').inputValue(), "fixture@example.test");
  assert.equal(await page.evaluate(() => window.authCalls.length), 1);
  await page.evaluate(() => window.authCalls[0].release());
  await page.getByRole("alert").filter({ hasText: "incorrect" }).waitFor();
  await page.locator('[data-mode="signup"]').focus(); await page.keyboard.press("Enter");
  assert.equal(await page.locator('[name="email"]').inputValue(), "fixture@example.test");
  assert.deepEqual(errors, []);
});

test("auth modes: returning from sent recovery keeps its email without a current form", async t => {
  const { page, context, errors } = await authPage();
  t.after(() => context.close());
  await page.locator('[name="email"]').fill("fixture@example.test");
  await page.locator("[data-forgot]").focus(); await page.keyboard.press("Enter");
  await page.locator(".auth-sent").waitFor();
  await page.locator('[data-mode="signin"]').focus(); await page.keyboard.press("Enter");
  assert.equal(await page.locator('[name="email"]').inputValue(), "fixture@example.test");
  assert.equal(await page.evaluate(() => document.activeElement?.name), "email");
  assert.equal(await page.evaluate(() => window.authCalls.length), 1);
  assert.deepEqual(errors, []);
});

async function authInvalidField(page, name, text) {
  const field = page.locator(`[name="${name}"]`);
  await page.getByRole("alert").filter({ hasText: text }).waitFor();
  assert.equal(await field.getAttribute("aria-invalid"), "true", `${name} marked invalid`);
  assert.equal(await field.evaluate(el => document.activeElement === el), true, `${name} focused`);
  assert.equal(await field.evaluate(el => (el.getAttribute("aria-describedby") || "").split(/\s+/).some(id => document.getElementById(id)?.classList.contains("auth-msg"))), true, `${name} linked to its actual error`);
  assert.equal(await page.evaluate(() => window.authCalls.length), 0, "local invalid data never reaches Auth");
  assert.equal(await page.evaluate(() => window.authValidationConsentCalls?.length || 0), 0, "local invalid data never writes consent");
}

for (const width of [360, 1280]) {
  test(`auth validation: signin links errors, focuses correction and leaves server failures generic at ${width}px`, async t => {
    const { page, context, errors } = await authPage({ width });
    t.after(() => context.close());
    await page.locator('[name="email"]').evaluate(el => {
      const hint = document.createElement("p"); hint.id = "existing-email-hint"; hint.textContent = "Synthetic existing help"; el.after(hint); el.setAttribute("aria-describedby", hint.id);
    });
    await page.locator(".auth-submit").focus(); await page.keyboard.press("Enter");
    await authInvalidField(page, "email", "e-mail valide");
    await page.keyboard.type("fixture@example.test");
    assert.notEqual(await page.locator('[name="email"]').getAttribute("aria-invalid"), "true");
    assert.equal(await page.locator('[name="email"]').getAttribute("aria-describedby"), "existing-email-hint", "existing help retained");
    await page.locator(".auth-submit").focus(); await page.keyboard.press("Enter");
    await authInvalidField(page, "password", "Indique ton mot de passe");
    await page.keyboard.type("synthetic-password");
    await page.locator(".auth-submit").focus(); await page.keyboard.press("Enter");
    await page.getByRole("alert").filter({ hasText: "incorrect" }).waitFor();
    assert.equal(await page.locator('[aria-invalid="true"]').count(), 0, "server credentials failure does not guess a bad field");
    assert.equal(await page.evaluate(() => document.activeElement === document.querySelector(".auth-submit")), true);
    assert.equal(await page.evaluate(() => window.authCalls.length), 1);
    assert.deepEqual(errors, []);
    if (process.env.TITAN_QA_SCREENSHOTS) await page.screenshot({ path: `/tmp/titan-auth-validation-signin-${width}.png`, fullPage: true });
  });
  test(`auth validation: signup guides each local field without consent or Auth before correction at ${width}px`, async t => {
    const { page, context, errors } = await authPage({ width, signup: true });
    t.after(() => context.close());
    await page.evaluate(() => {
      window.authValidationConsentCalls = [];
      const set = window.TitanAnalytics.setConsent.bind(window.TitanAnalytics);
      window.TitanAnalytics.setConsent = (...args) => { window.authValidationConsentCalls.push(args); return set(...args); };
    });
    await fillAuth(page, true);
    await page.locator('[name="email"]').fill("fixture@");
    await page.locator(".auth-submit").focus(); await page.keyboard.press("Enter");
    await authInvalidField(page, "email", "e-mail valide");
    await page.locator('[name="email"]').fill("fixture@example.test");
    await page.locator('[name="password"]').fill("short");
    await page.locator(".auth-submit").focus(); await page.keyboard.press("Enter");
    await authInvalidField(page, "password", "8 caractères");
    await page.keyboard.type("-valid");
    await page.locator('[name="terms"]').uncheck();
    await page.locator(".auth-submit").focus(); await page.keyboard.press("Enter");
    await authInvalidField(page, "terms", "Accepte les conditions");
    if (process.env.TITAN_QA_SCREENSHOTS) await page.screenshot({ path: `/tmp/titan-auth-validation-signup-${width}.png`, fullPage: true });
    await page.keyboard.press("Space");
    assert.notEqual(await page.locator('[name="terms"]').getAttribute("aria-invalid"), "true");
    await page.locator(".auth-submit").focus(); await page.keyboard.press("Enter");
    await page.locator(".auth-sent").waitFor();
    assert.equal(await page.evaluate(() => window.authCalls.length), 1);
    assert.deepEqual(errors, []);
  });
}

test("auth validation: recovery points at email and pending work ignores synthetic correction", async t => {
  const { page, context, errors } = await authPage({ hold: ["resetPasswordForEmail"] });
  t.after(() => context.close());
  await page.locator("[data-forgot]").focus(); await page.keyboard.press("Enter");
  await authInvalidField(page, "email", "Indique ton e-mail");
  await page.keyboard.type("fixture@example.test");
  await page.locator("[data-forgot]").focus(); await page.keyboard.press("Enter");
  await page.getByRole("status").filter({ hasText: "Envoi" }).waitFor();
  await page.evaluate(() => {
    const el = document.querySelector('[name="email"]'); el.value = ""; el.dispatchEvent(new Event("input", { bubbles: true }));
    document.querySelector("#auth-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  assert.equal(await page.locator('[aria-invalid="true"]').count(), 0);
  assert.equal(await page.evaluate(() => window.authCalls.length), 1);
  await page.evaluate(() => window.authCalls[0].release());
  await page.locator(".auth-sent").waitFor();
  assert.deepEqual(errors, []);
});

test("auth journeys: invalid signup never reaches auth and its valid correction can continue", async () => {
  const { page, context, errors } = await authPage({ signup: true });
  await fillAuth(page, true);
  await page.locator('[name="email"]').fill("fixture@");
  await page.locator(".auth-submit").click();
  await page.getByRole("alert").filter({ hasText: "e-mail valide" }).waitFor();
  await page.locator('[name="email"]').fill("fixture@example.test");
  await page.locator('[name="password"]').fill("short");
  await page.locator(".auth-submit").click();
  await page.getByRole("alert").filter({ hasText: "8 caractères" }).waitFor();
  await page.locator('[name="password"]').fill("synthetic-password");
  await page.locator('[name="terms"]').uncheck();
  await page.locator(".auth-submit").click();
  await page.getByRole("alert").filter({ hasText: "Accepte les conditions" }).waitFor();
  assert.equal(await page.evaluate(() => window.authCalls.length), 0);
  await page.locator('[name="terms"]').check();
  await page.locator(".auth-submit").click();
  await page.locator(".auth-sent").waitFor();
  assert.equal(await page.evaluate(() => window.authCalls.length), 1);
  assert.deepEqual(errors, []);
  await context.close();
});

test("auth journeys: successful signin follows a local destination and rejects an external one", async () => {
  for (const [width, next, destination] of [[360, "/social#guilde", "/social#guilde"], [1280, "https://example.test/foreign", "/aujourdhui"]]) {
    const { page, context, errors } = await authPage({ width, next });
    await page.evaluate(() => { window.authResponses.signInWithPassword = { data: { user: { id: "fixture-account" } }, error: null }; });
    await fillAuth(page);
    await page.locator(".auth-submit").click();
    await page.waitForURL(BASE + destination);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
    await context.close();
  }
});

test('analysis analytics: standalone signup uses its receipt owner and separate account keys',async()=>{
  for(const width of [360,1280]){
    const {page,context,errors}=await newPage(width);await page.goto(BASE+'/login?mode=signup',{waitUntil:'load'});
    await page.evaluate(()=>{
      if(window.state||window.titanAccountTransition)throw Error('login must be tested without application state');
      const client=window.initTitanSupabaseClient();window.signupOwner='00000000-0000-4000-8000-000000000123';window.signupSession='00000000-0000-4000-8000-000000000456';
      window.analyticsWrites=[];const nativeFetch=window.fetch;
      window.fetch=(input,init)=>{if(new URL(input).pathname!=='/rest/v1/analytics_events')return nativeFetch(input,init);window.analyticsWrites.push(JSON.parse(init.body));return Promise.resolve(new Response(null,{status:201}));};
      client.auth.signUp=async()=>({data:{user:{id:window.signupOwner},session:null},error:null});
      client.auth.getSession=async()=>({data:{session:{user:{id:window.signupSession},access_token:'fixture-token'}}});
      const track=window.TitanAnalytics.track;window.TitanAnalytics.track=(...args)=>(window.lastAnalyticsResult=track(...args));
    });
    // L'inscription écrit un refus (L9) : l'accord est simulé ici pour garder l'essai de l'attribution, qui vit dans analytics.js.
    await page.evaluate(()=>{const ecrire=window.TitanAnalytics.setConsent;window.TitanAnalytics.setConsent=()=>ecrire(true);});
    const submit=async()=>{
      await page.locator('[name=email]').fill('agent@example.test');await page.locator('[name=password]').fill('fixture-password');
      await page.locator('[name=age][value="15+"]').check();await page.locator('[name=terms]').check();await page.locator('.auth-submit').click();
      await page.waitForSelector('.auth-sent');return page.evaluate(()=>window.lastAnalyticsResult);
    };
    assert.equal(await submit(),false,'a foreign session cannot receive the signup event');
    const repeat=async(owner)=>{
      await page.locator('.auth-sent [data-mode=signin]').click();await page.locator('[data-mode=signup]').click();
      await page.evaluate(owner=>{window.signupOwner=owner;window.signupSession=owner;},owner);return submit();
    };
    const a='00000000-0000-4000-8000-000000000123',b='00000000-0000-4000-8000-000000000456';
    assert.equal(await repeat(a),true);assert.equal(await repeat(b),true);assert.equal(await repeat(b),false);
    assert.deepEqual(await page.evaluate(()=>window.analyticsWrites.map(r=>r.user_id)),[a,b]);
    assert.deepEqual(errors,[]);await context.close();
  }
});

test("consent storage: signup exposes an unsaved choice before automatic navigation", async () => {
  for (const session of [false, true]) {
    const { page, context, errors } = await newPage(); await page.goto(BASE + "/login?mode=signup", { waitUntil: "load" });
    await page.evaluate(session => {
      localStorage.setItem("titan_privacy_v1", JSON.stringify({ analytics: "granted" }));
      const save = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key, value) { if (key === "titan_privacy_v1") throw Error("Synthetic write failure"); return save.call(this, key, value); };
      const client = window.initTitanSupabaseClient(), user = { id: "00000000-0000-4000-8000-000000000123" };
      client.auth.signUp = async () => ({ data: { user, session: session ? { user, access_token: "fixture-token" } : null }, error: null });
      client.auth.getSession = async () => ({ data: { session: null } });
    }, session);
    await page.fill("[name=email]", "fixture@example.test");
    await page.fill("[name=password]", "synthetic-password"); await page.check("[name=age][value='15+']"); await page.check("[name=terms]"); await page.click(".auth-submit");
    await page.getByRole("alert").filter({ hasText: "rechargement" }).waitFor({ timeout: 3000 });
    assert.match(page.url(), /\/login\?mode=signup$/);assert.equal(await page.evaluate(() => window.TitanAnalytics.consent()), "denied");
    if (session) { await page.locator("#auth a[href='/onboarding']").click(); await page.waitForURL("**/onboarding"); }
    else assert.equal(await page.locator(".auth-sent").count(), 1);
    assert.deepEqual(errors, []); await context.close();
  }
});
