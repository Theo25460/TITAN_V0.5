// B2 SIM-03 — arrival: the first screen proposes what the person came to do; a finished session is one sport away from its form;
// sports, rhythm, privacy stay one touch away; after a first session an optional heading (sport, cadence 1–7, dated goal) with
// « Plus tard »; discovery without an account is kept; expired links and unconfirmed addresses say what happened and the way out.
// Built site (dist/), Chromium, every request outside 127.0.0.1 cut; synthetic guest data only.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch {} if (!ready) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(ready);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

async function open(width = 390, init = null) {
  const context = await browser.newContext({ viewport: { width, height: width > 900 ? 900 : 844 }, serviceWorkers: "block", locale: "fr-FR" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  if (init) await context.addInitScript(init.fn, init.arg);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(5000);
  return { page, context, errors };
}
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

for (const width of [320, 390, 1440]) {
  test(`arrival: from the public home, a finished session reaches its form in two touches (four before) at ${width}px`, async () => {
    const { page, context, errors } = await open(width);
    try {
      // Before B2 (still the four steps, reached by `?again`): Commencer → a sport → « Préparer ma séance » → « Saisir ma séance ».
      let before = 0;
      await page.goto(BASE + "/onboarding?again=1");
      before++; // « Commencer » on the public home led here
      await page.locator('[data-pick="running"]').click(); before++;
      await page.locator("[data-first-victory]").click(); before++;
      await Promise.all([page.waitForURL("**/training?sport=running"), page.locator('[data-finish][href="/training?sport=running"]').click()]); before++;
      await page.locator('[data-k="durM"]').waitFor();
      await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });

      // After B2: Commencer → the sport under « J'ai fini une séance » → the form.
      let after = 0;
      await page.goto(BASE + "/");
      await Promise.all([page.waitForURL("**/onboarding"), page.locator('.pub-cta a[href="/onboarding"]').first().click()]); after++;
      const heading = page.getByRole("heading", { level: 1, name: /Par quoi commences-tu/ });
      await heading.waitFor();
      const done = page.getByRole("heading", { level: 2, name: "J’ai fini une séance" });
      assert.equal(await done.isVisible(), true);
      assert.ok(await noOverflow(page), "the first screen holds in the width (long labels wrap)");
      // The intent and its sports are on the first screen, without scrolling, at every width.
      const chip = page.locator('.ob-start a.seance-chip[href="/training?sport=running"]');
      const box = await chip.boundingBox();
      assert.ok(box && box.y + box.height <= (width > 900 ? 900 : 844), `the first sport is in the first view (${box?.y})`);
      assert.ok(box.height >= 44, "the sport is a 44 px target");
      await Promise.all([page.waitForURL("**/training?sport=running"), chip.click()]); after++;
      await page.locator('[data-k="durM"]').waitFor();
      assert.equal(after, 2);
      assert.equal(before, 4);
      assert.ok(after < before);
      assert.ok(await noOverflow(page));
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
}

test("arrival: search under « J'ai fini une séance » opens the form of the sport found, misspelt or not", async () => {
  const { page, context, errors } = await open(390);
  try {
    await page.goto(BASE + "/onboarding");
    await page.locator("#ob-q").fill("padle");
    const found = page.locator('.ob-results a[href="/training?sport=padel"]');
    await found.waitFor();
    assert.equal(await page.locator("#ob-q").evaluate((el) => document.activeElement === el), true, "typing keeps the focus in the field");
    await page.locator("#ob-q").fill("xyzzy");
    await page.getByRole("status").filter({ hasText: "Aucun sport ne correspond" }).waitFor();
    await page.locator("#ob-q").fill("padel");
    await Promise.all([page.waitForURL("**/training?sport=padel"), page.locator('.ob-results a[href="/training?sport=padel"]').click()]);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("arrival: start and import are on the first screen and follow the server flags", async () => {
  const { page, context, errors } = await open(390);
  try {
    await page.goto(BASE + "/onboarding");
    await page.locator(".ob-start").waitFor();
    // Network cut: every flag closed. Start opens the session page (sport, then the stopwatch of the form); import opens the
    // journal, whose foot holds « Importer un historique ».
    assert.equal(await page.locator('[data-intent="start"]').getAttribute("href"), "/training");
    assert.equal(await page.locator('[data-intent="import"]').getAttribute("href"), "/journal");
    // The flags arrive (as the server would answer them): TITAN LIVE and the import hub.
    await page.evaluate(() => {
      localStorage.setItem(`titan_flags_v1:${window.state.user.id}`, JSON.stringify({ at: Date.now(), flags: { "screens.live": true, "screens.activityhub": true } }));
      localStorage.setItem("titan_flags_v1:anon", JSON.stringify({ at: Date.now(), flags: { "screens.live": true, "screens.activityhub": true } }));
    });
    await page.reload();
    await page.locator(".ob-start").waitFor();
    await page.waitForFunction(() => document.querySelector('[data-intent="start"]')?.getAttribute("href") === "/seance-live");
    assert.equal(await page.locator('[data-intent="import"]').getAttribute("href"), "/training?mode=import");
    await Promise.all([page.waitForURL("**/training?mode=import"), page.locator('[data-intent="import"]').click()]);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("arrival: sports, rhythm and privacy are deferred, not removed — one touch away, and the optional consent stays optional", async () => {
  const { page, context, errors } = await open(390);
  try {
    await page.goto(BASE + "/onboarding");
    await page.locator("[data-customize]").click();
    await page.getByRole("heading", { level: 1, name: /Qu’est-ce que tu pratiques/ }).waitFor();
    assert.equal(await page.locator('[role="progressbar"]').getAttribute("aria-valuenow"), "1");
    await page.locator('[data-pick="running"]').click();
    await page.locator("[data-next]").click();
    await page.getByRole("heading", { name: /Combien de jours actifs/ }).waitFor();
    await page.locator('[data-target="5"]').click();
    await page.locator("[data-next]").click();
    assert.equal(await page.locator("[data-analytics]").isChecked(), false, "statistics stay unticked unless chosen");
    await page.locator("[data-next]").click();
    await page.locator('[data-finish][href="/training?sport=running"]').waitFor();
    // The choice survives a reload as before (the draft of the four steps).
    await page.reload();
    await page.locator('[data-finish][href="/training?sport=running"]').waitFor();
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("arrival: discovery without an account is kept and says where the sessions live", async () => {
  const { page, context, errors } = await open(390);
  try {
    await page.goto(BASE + "/login");
    await page.locator("[data-guest]").waitFor();
    assert.match(await page.locator(".auth-guest-note").textContent(), /restent sur cet appareil/);
    await page.goto(BASE + "/onboarding");
    assert.match(await page.locator(".ob-guest").textContent(), /Mode découverte/);
    assert.equal(await page.locator('.ob-guest a[href="/login"]').textContent(), "J’ai déjà un compte");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

for (const width of [390, 1440]) {
  test(`arrival: after a first session, an optional heading is offered once; « Plus tard » saves nothing and is not asked again at ${width}px`, async () => {
    const { page, context, errors } = await open(width);
    try {
      await page.goto(BASE + "/training?sport=running");
      await page.waitForFunction(() => window.TitanQueue && window.TitanAdventure?.status === "ready");
      await page.locator('[data-k="distance"]').fill("5");
      await page.locator('[data-k="durM"]').fill("30");
      await page.locator('[data-act="save"]').click();
      const sheet = page.locator("dialog.moment-sheet[open]");
      await sheet.waitFor();
      const cap = sheet.locator("[data-moment-cap]");
      await cap.waitFor();
      assert.equal(await cap.getAttribute("href"), "/onboarding?cap=1");
      assert.match(await cap.textContent(), /Facultatif/);
      const before = await page.evaluate(() => ({ goal: window.state.user.weeklyGoalSessions ?? null, fav: window.state.user.favoriteSports ?? null, consent: window.TitanAnalytics.consent() }));
      await Promise.all([page.waitForURL("**/onboarding?cap=1"), cap.click()]);
      await page.getByRole("heading", { level: 1, name: /Un cap pour la suite/ }).waitFor();
      assert.ok(await noOverflow(page));
      assert.equal(await page.locator('[data-cap-sport="running"]').getAttribute("aria-pressed"), "true", "the sport of the session is proposed");
      assert.equal(await page.locator('.ob-cap [role="radio"]').count(), 7, "cadence 1 to 7");
      assert.equal(await page.locator('.ob-cap [data-finish][href="/objectifs"]').count(), 1, "a dated goal is one touch away");
      await Promise.all([page.waitForURL("**/aujourdhui"), page.locator(".ob-cap [data-later]").click()]);
      assert.deepEqual(await page.evaluate(() => ({ goal: window.state.user.weeklyGoalSessions ?? null, fav: window.state.user.favoriteSports ?? null, consent: window.TitanAnalytics.consent() })), before, "« Plus tard » changes nothing");
      // A discovery profile keeps its « Plus tard » on this device only (no account to keep it); see the account test below.
      // Not asked again by itself: the public « Commencer » goes to the QG.
      await page.goto(BASE + "/onboarding");
      await page.waitForURL("**/aujourdhui");
      // Still reachable on purpose.
      await page.goto(BASE + "/onboarding?cap=1");
      await page.locator(".ob-cap").waitFor();
      assert.ok(await noOverflow(page));
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
}

test("arrival (C2-01): a door of the first screen marks the account onboarded through the usual save before the session; consent untouched; the heading stays offered", async () => {
  const { page, context, errors } = await open(390);
  try {
    await page.goto(BASE + "/onboarding");
    await page.locator(".ob-start").waitFor();
    const before = await page.evaluate(() => ({ onboarded: window.state.user.onboardedAt ?? null, complete: window.state.user.onboardingComplete ?? null, consent: window.TitanAnalytics.consent() }));
    assert.equal(before.onboarded, null, "a new visitor is not onboarded yet");
    // The save of the four steps (saveState with forceCloud), observed across the navigation.
    await page.evaluate(() => {
      const real = window.saveState;
      window.saveState = (options) => { sessionStorage.setItem("b2-save", JSON.stringify({ options, onboardedAt: window.state.user.onboardedAt ?? null, at: location.pathname })); return real(options); };
    });
    await Promise.all([page.waitForURL("**/training?sport=running"), page.locator('.ob-start a.seance-chip[href="/training?sport=running"]').click()]);
    await page.locator('[data-k="durM"]').waitFor();
    const save = await page.evaluate(() => JSON.parse(sessionStorage.getItem("b2-save") || "null"));
    assert.equal(save?.at, "/onboarding", "saved before leaving the first screen");
    assert.deepEqual(save.options, { forceCloud: true }, "the same save as the end of the four steps");
    assert.ok(Date.parse(save.onboardedAt) > 0);
    const after = await page.evaluate(() => ({ onboarded: window.state.user.onboardedAt, stored: JSON.parse(localStorage.getItem(window.STATE_KEY)).user.onboardedAt, fav: window.state.user.favoriteSports, complete: window.state.user.onboardingComplete ?? null, consent: window.TitanAnalytics.consent() }));
    assert.equal(after.onboarded, save.onboardedAt, "the account carries onboardedAt on the session page");
    assert.equal(after.stored, save.onboardedAt);
    assert.deepEqual(after.fav, ["running"], "the sport chosen joins the favourites");
    assert.equal(after.consent, before.consent, "the statistics consent is not decided here");
    assert.equal(after.complete, before.complete, "the four steps are not marked done");
    // The first session saved: the optional heading is still offered on this device, and /onboarding still offers it.
    await page.locator('[data-k="distance"]').fill("5");
    await page.locator('[data-k="durM"]').fill("30");
    await page.locator('[data-act="save"]').click();
    const cap = page.locator("dialog.moment-sheet[open] [data-moment-cap]");
    await cap.waitFor();
    assert.equal(await cap.getAttribute("href"), "/onboarding?cap=1");
    await page.goto(BASE + "/onboarding");
    await page.locator(".ob-cap").waitFor();
    await Promise.all([page.waitForURL("**/aujourdhui"), page.locator(".ob-cap [data-later]").click()]);
    const returns = [];
    page.on("request", request => {
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()
          && request.url() === BASE + "/aujourdhui") returns.push(request);
    });
    await page.goto(BASE + "/onboarding");
    await page.waitForURL("**/aujourdhui");
    assert.equal(returns.length, 1, "readiness and restored history must not start competing redirects");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("arrival (C2-01): a save that fails or never answers does not hold the session back", async () => {
  const { page, context, errors } = await open(390);
  try {
    await page.goto(BASE + "/onboarding");
    await page.locator(".ob-start").waitFor();
    await page.evaluate(() => { window.saveState = () => { throw new Error("synthetic storage refusal"); }; });
    await Promise.all([page.waitForURL("**/training?sport=running"), page.locator('.ob-start a.seance-chip[href="/training?sport=running"]').click()]);
    await page.goto(BASE + "/onboarding");
    await page.locator(".ob-start").waitFor();
    // Offline, the cloud may never answer: the existing 2.5 s cap lets the journey go on.
    await page.evaluate(() => { window.saveState = () => new Promise(() => {}); });
    await Promise.all([page.waitForURL("**/training", { timeout: 8000 }), page.locator('.ob-start [data-intent="start"]').click()]);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("arrival: keeping the heading saves sport, cadence and the end of onboarding, never the statistics consent", async () => {
  const { page, context, errors } = await open(390);
  try {
    await page.goto(BASE + "/training?sport=cycling");
    await page.waitForFunction(() => window.TitanQueue && window.TitanAdventure?.status === "ready");
    await page.locator('[data-k="distance"]').fill("20");
    await page.locator('[data-k="durM"]').fill("40");
    await page.locator('[data-act="save"]').click();
    await page.locator("dialog.moment-sheet[open]").waitFor();
    const consent = await page.evaluate(() => window.TitanAnalytics.consent());
    await page.goto(BASE + "/onboarding");
    // A first session exists: the page offers the heading instead of the first screen.
    await page.locator(".ob-cap").waitFor();
    await page.locator('[data-cap-sport="cycling"]').waitFor();
    await page.locator('.ob-cap [data-target="2"]').click();
    assert.equal(await page.locator('.ob-cap [data-target="2"]').getAttribute("aria-checked"), "true");
    await Promise.all([page.waitForURL("**/objectifs"), page.locator('.ob-cap [data-finish][href="/objectifs"]').click()]);
    const u = await page.evaluate(() => ({ goal: window.state.user.weeklyGoalSessions, fav: window.state.user.favoriteSports, done: Boolean(window.state.user.onboardedAt), consent: window.TitanAnalytics.consent() }));
    assert.equal(u.goal, 2);
    assert.equal(u.fav[0], "cycling");
    assert.equal(u.done, true);
    assert.equal(u.consent, consent, "the heading never decides the statistics consent");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("arrival: an expired confirmation link says what happened and how to get a new one; the address is cleaned", async () => {
  const { page, context, errors } = await open(390);
  try {
    await page.goto(BASE + "/onboarding#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired");
    const note = page.locator(".ob-link-notice[role=alert]");
    await note.waitFor();
    assert.match(await note.textContent(), /a expiré ou a déjà servi/);
    assert.match(await note.textContent(), /renvoyer le lien/);
    assert.equal(await note.locator('a[href="/login"]').count(), 1);
    assert.equal(await page.evaluate(() => location.hash), "");
    // The first screen stays usable under the notice.
    await page.locator('.ob-start a[href="/training?sport=running"]').waitFor();
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

async function authPage(responses) {
  const fixture = await open(390), { page } = fixture;
  await page.route("**/js/app/auth.js?*", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.goto(BASE + "/login", { waitUntil: "load" });
  await page.evaluate((responses) => {
    window.authCalls = [];
    const client = window.initTitanSupabaseClient();
    window.initTitanRecoveryClient = () => client;
    client.auth.getSession = async () => ({ data: { session: null } });
    client.rpc = async () => ({ data: { flags: {} } });
    for (const [name, response] of Object.entries(responses)) client.auth[name] = async (params) => { window.authCalls.push({ name, params }); return response; };
  }, responses);
  await page.addScriptTag({ path: ROOT + "/js/app/auth.js" });
  await page.locator("#auth-form").waitFor();
  return fixture;
}

test("arrival: an address never confirmed gets a new link from the sign-in form", async () => {
  const { page, context, errors } = await authPage({ signInWithPassword: { error: { message: "Email not confirmed" } }, resend: { data: {}, error: null } });
  try {
    await page.locator('[name="email"]').fill("fixture@example.test");
    await page.locator('[name="password"]').fill("synthetic-password");
    await page.locator(".auth-submit").click();
    await page.getByRole("alert").filter({ hasText: "pas encore confirmée" }).waitFor();
    const resend = page.getByRole("button", { name: "Renvoyer le lien de confirmation" });
    await resend.click();
    await page.getByRole("alert").filter({ hasText: "E-mail renvoyé." }).waitFor();
    assert.deepEqual(await page.evaluate(() => window.authCalls.map((c) => [c.name, c.params.email])), [["signInWithPassword", "fixture@example.test"], ["resend", "fixture@example.test"]]);
    assert.equal(await page.evaluate(() => window.authCalls[1].params.type), "signup");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("arrival: an expired password link says so at once and leads to « Mot de passe oublié » with its instructions", async () => {
  const { page, context, errors } = await open(390);
  try {
    await page.goto(BASE + "/update-password#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired");
    const message = page.locator("#pw-msg");
    await page.waitForFunction(() => /a expiré ou a déjà servi/.test(document.getElementById("pw-msg")?.textContent || ""));
    assert.equal(await message.isVisible(), true);
    assert.equal(await page.evaluate(() => location.hash), "");
    const renew = page.getByRole("link", { name: "Demander un nouveau lien" });
    assert.equal(await renew.getAttribute("href"), "/login?forgot=1");
    await Promise.all([page.waitForURL("**/login?forgot=1"), renew.click()]);
    await page.locator(".auth-forgot-hint").waitFor();
    assert.match(await page.locator(".auth-forgot-hint").textContent(), /Mot de passe oublié/);
    assert.equal(await page.locator("[data-forgot]").isVisible(), true);
    // Signing up does not carry the hint.
    await page.getByRole("button", { name: "Créer un compte" }).click();
    assert.equal(await page.locator(".auth-forgot-hint").count(), 0);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("arrival: a cancelled Google sign-in comes back to the form without an account, says so, and keeps every way in", async () => {
  const { page, context, errors } = await open(390);
  try {
    await page.goto(BASE + "/login?error=access_denied&error_description=User+cancelled&next=%2Fonboarding");
    await page.getByRole("alert").filter({ hasText: "Connexion avec Google annulée" }).waitFor();
    assert.equal(new URL(page.url()).search, "?next=%2Fonboarding", "the refusal is cleaned from the address");
    assert.equal(await page.locator("[data-guest]").isVisible(), true, "discovery stays available");
    assert.equal(await page.locator(".auth-submit").isEnabled(), true);
    assert.equal(await page.evaluate(() => Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k))), false, "no session was created");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("arrival (E4.1, owner's decision 09/12): for an account, « Plus tard » is kept on the account, saved before leaving", async () => {
  const { page, context, errors } = await open(390);
  try {
    await page.goto(BASE + "/onboarding?cap=1");
    await page.locator(".ob-cap").waitFor();
    await page.evaluate(() => {
      window.saveState = (o) => {
        const calls = JSON.parse(sessionStorage.getItem("e4-save-calls") || "[]");
        calls.push({ forceCloud: o?.forceCloud === true, complete: window.state.user.onboardingComplete, at: Date.now() });
        sessionStorage.setItem("e4-save-calls", JSON.stringify(calls));
        return new Promise((r) => setTimeout(r, 300));
      };
      window.state.user.id = "00000000-0000-4000-8000-0000000004e1";
      window.state.user.onboardedAt = "2026-12-01T08:00:00.000Z";
      delete window.state.user.onboardingComplete;
      window.dispatchEvent(new Event("titan:account-changed"));
    });
    await page.locator(".ob-cap [data-later]").waitFor();
    await Promise.all([page.waitForURL("**/aujourdhui"), page.locator(".ob-cap [data-later]").click()]);
    const calls = await page.evaluate(() => JSON.parse(sessionStorage.getItem("e4-save-calls") || "[]"));
    assert.equal(calls.length, 1, "one save");
    assert.deepEqual({ forceCloud: calls[0].forceCloud, complete: calls[0].complete }, { forceCloud: true, complete: true }, "onboardingComplete is sent to the account");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
