// Google Analytics 4 opt-in: nothing reaches Google before an explicit "Accepter"; "Refuser" and « Gérer la mesure d'audience » keep the choice
// reversible; excluded pages never load the tag. Every request to Google is intercepted here: nothing leaves the machine.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise(resolve => { const probe = createServer(); probe.listen(0, () => { const p = probe.address().port; probe.close(() => resolve(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch {} if (!ready) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(ready);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

async function visit(path, { choice = null, width = 390, referer } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: "block" });
  // The suite-wide preload pre-answers the banner; this file wants the real first visit (or a chosen answer).
  await context.addInitScript(choice => {
    if (sessionStorage.getItem("ga4_test_seeded")) return; // once per tab: a reload must keep what the page itself stored
    sessionStorage.setItem("ga4_test_seeded", "1");
    if (choice === null) localStorage.removeItem("titan_ga4_consent_v1"); else localStorage.setItem("titan_ga4_consent_v1", choice);
  }, choice);
  const google = [];
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => { google.push(route.request().url()); return route.abort("internetdisconnected"); });
  const page = await context.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.goto(BASE + path, { referer });
  await page.waitForTimeout(600);
  return { page, context, google, errors };
}
const asksGoogle = list => list.filter(u => /google/i.test(new URL(u).hostname));

test("first visit: the banner asks, and nothing is requested from Google until the answer is yes", async () => {
  const { page, context, google, errors } = await visit("/");
  try {
    const banner = page.locator(".titan-ga4-banner");
    await banner.waitFor();
    assert.equal(await banner.getAttribute("role"), "region");
    assert.match(await banner.innerText(), /Aucun suivi Google sans ton accord/);
    assert.deepEqual(asksGoogle(google), [], "no request before the answer");
    assert.equal(await page.evaluate(() => typeof window.gtag), "undefined");
    await banner.getByRole("button", { name: "Refuser" }).click();
    await page.waitForFunction(() => !document.querySelector(".titan-ga4-banner"));
    assert.equal(await page.evaluate(() => localStorage.getItem("titan_ga4_consent_v1")), "denied");
    await page.waitForTimeout(300);
    assert.deepEqual(asksGoogle(google), [], "a refusal never reaches Google");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("accepting sets sanitized stream defaults for every event and the choice can be taken back from « Gérer la mesure d’audience »", async () => {
  const referer = BASE + "/?source=synthetic-referrer";
  const { page, context, google } = await visit("/?utm=secret#frag", { referer });
  try {
    await page.locator(".titan-ga4-banner").getByRole("button", { name: "Accepter" }).click();
    await page.waitForFunction(() => localStorage.getItem("titan_ga4_consent_v1") === "granted");
    await page.waitForTimeout(500);
    const asked = asksGoogle(google);
    assert.ok(asked.some(u => u.includes("googletagmanager.com/gtag/js")), "the loader is requested after the yes");
    const events = await page.evaluate(() => JSON.stringify(window.dataLayer.map(a => Array.from(a))));
    assert.match(events, /"consent","default",\{[^}]*"analytics_storage":"denied"/);
    assert.match(events, /"consent","update",\{"analytics_storage":"granted"\}/);
    assert.equal(await page.evaluate(() => document.referrer), referer, "the browser has a real fixture referrer");
    assert.doesNotMatch(events, /utm=secret|#frag|synthetic-referrer/);
    const stream = JSON.parse(events).find(([command]) => command === "config")?.[2];
    assert.equal(stream?.page_location, BASE + "/", "conversion and automatic events use the sanitized URL");
    assert.equal(stream?.page_referrer, "", "the stream never falls back to document.referrer");
    assert.equal(stream?.page_title, "TITAN");
    await page.getByRole("button", { name: "Gérer la mesure d’audience", exact: true }).click();
    await page.locator(".titan-ga4-banner").getByRole("button", { name: "Refuser" }).click();
    await page.waitForFunction(() => localStorage.getItem("titan_ga4_consent_v1") === "denied");
  } finally { await context.close(); }
});

test("public search attribution needs consent and never sends the referring query or a private page referral", async () => {
  for (const [path, referer, expected] of [
    ["/calcul-allure-course", "https://www.bing.com/search?q=private-search", "https://www.bing.com/"],
    ["/calcul-allure-course?msclkid=private-ad", "https://www.bing.com/", ""],
    ["/outils-sport", "https://duckduckgo.com/?q=private-search", "https://duckduckgo.com/"],
    ["/journal-entrainement", "https://www.google.fr/search?q=private-search", "https://www.google.com/"],
    ["/journal-entrainement", "https://google.fr.example.org/search?q=private-search", ""],
    ["/carnet-musculation?gclid=private-ad", "https://www.google.de/", ""],
    ["/journal", "https://www.google.com/search?q=private-search", ""],
  ]) {
    const { page, context, google } = await visit(path, { referer });
    try {
      assert.deepEqual(asksGoogle(google), []);
      await page.locator(".titan-ga4-banner").getByRole("button", { name: "Accepter" }).click();
      const events = await page.evaluate(() => window.dataLayer.map(a => Array.from(a)));
      assert.equal(events.find(([command]) => command === "config")?.[2].page_referrer, expected);
      assert.doesNotMatch(JSON.stringify(events), /private-search|private-ad|example\.org/);
    } finally { await context.close(); }
  }
});

test("a returning refusal stays quiet, and the pages excluded from the tag never load it even after a yes", async () => {
  const quiet = await visit("/", { choice: "denied" });
  try {
    assert.equal(await quiet.page.locator(".titan-ga4-banner").count(), 0);
    assert.deepEqual(asksGoogle(quiet.google), []);
  } finally { await quiet.context.close(); }
  for (const path of ["/u/abcd123456", "/update-password", "/supprimer-mon-compte", "/en/delete-account", "/de/konto-loeschen"]) {
    const { page, context, google } = await visit(path, { choice: "granted" });
    try { assert.deepEqual(asksGoogle(google), [], `${path} stays out of the tag`); assert.equal(await page.evaluate(() => typeof window.gtag), "undefined"); }
    finally { await context.close(); }
  }
});

test("the banner and its button stay inside a phone screen and the banner does not hide the page for ever", async () => {
  const { page, context } = await visit("/", { width: 360 });
  try {
    const box = await page.locator(".titan-ga4-banner").boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= 360, "inside the width");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.locator(".titan-ga4-banner").getByRole("button", { name: "Refuser" }).click();
    const button = await page.locator(".titan-ga4-settings").boundingBox();
    assert.ok(button.height >= 44, "the reopening button is a usable target");
  } finally { await context.close(); }
});

/* ---------- ENT-04, PUB-06 (L9) : la question ---------- */
async function firstVisit(path, width, height) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", hasTouch: width < 700, isMobile: width < 700 });
  await context.addInitScript(() => { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.removeItem("titan_ga4_consent_v1"); } });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  const page = await context.newPage();
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.locator(".titan-ga4-banner").waitFor();
  return { page, context };
}
// The main button of each page a visitor can land on. It is on screen and free under the question, at the smallest phone of the plan.
const MAIN = [
  ["/", 'main a[href="/onboarding"]'], ["/sports", "main .public-sport-option, main a[href^='/onboarding']"],
  ["/login", ".auth-submit"], ["/login?mode=signup", ".auth-submit"], ["/onboarding", ".entree-sports a"], ["/onboarding?sport=cycling", "[data-intent-sport] a"],
  ["/training?sport=running", '[data-act="save"]'], ["/adventure", '.cr-mission a[href^="/training"]'],
  ...["/journal-course-a-pied", "/suivi-velo", "/carnet-musculation", "/suivi-escalade", "/debuter-titan", "/journal-entrainement", "/fonctionnalites"].map((p) => [p, 'main a[href^="/onboarding"]']),
];
for (const [path, selector] of MAIN) {
  test(`ENT-04: the question never covers the main button of ${path} at 360 × 640`, async () => {
    const { page, context } = await firstVisit(path, 360, 640);
    try {
      await page.locator(selector).first().waitFor();
      await page.waitForTimeout(300);
      const seen = await page.evaluate((s) => {
        const el = [...document.querySelectorAll(s)].find((e) => e.checkVisibility()), r = el.getBoundingClientRect(), banner = document.querySelector(".titan-ga4-banner").getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return { free: Boolean(top && (el.contains(top) || top.contains(el))), bottom: Math.round(r.bottom), banner: Math.round(banner.top), height: Math.round(banner.height) };
      }, selector);
      assert.ok(seen.free && seen.bottom <= seen.banner, JSON.stringify(seen));
      assert.ok(seen.height <= 124, `two lines and their buttons: ${seen.height} px`);
    } finally { await context.close(); }
  });
}

test("ENT-04: a refusal and a yes weigh the same, in two lines, at every width; the end of the page stays reachable", async () => {
  for (const width of [320, 360, 390, 768, 1440]) {
    const { page, context } = await firstVisit("/", width, 800);
    try {
      const look = await page.locator(".titan-ga4-controls button").evaluateAll((l) => l.map((b) => { const s = getComputedStyle(b), r = b.getBoundingClientRect(); return [s.backgroundColor, s.color, s.fontWeight, s.fontSize, s.borderTopWidth, Math.round(r.width), Math.round(r.height)].join(" "); }));
      assert.equal(look.length, 2);
      assert.equal(look[0], look[1], "same colour, same weight, same size");
      const lines = await page.locator(".titan-ga4-banner p").evaluate((p) => Math.round(p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight)));
      assert.ok(lines <= (width < 360 ? 3 : 2), `${width}: ${lines} lines`);
      assert.equal(await page.evaluate((w) => document.documentElement.scrollWidth > w, width), false);
      const last = page.locator(".titan-ga4-settings");
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(100);
      const [b, q] = await Promise.all([last.boundingBox(), page.locator(".titan-ga4-banner").boundingBox()]);
      assert.ok(b.y + b.height <= q.y + 1, `${width}: the last line of the footer rises above the question`);
    } finally { await context.close(); }
  }
});

test("PUB-06: the footer says « Gérer la mesure d'audience », and the privacy policy names that button in its three languages", async () => {
  const { page, context } = await firstVisit("/", 390, 844);
  try {
    assert.equal(await page.locator(".titan-ga4-banner a").getAttribute("href"), "/legal_privacy");
    await page.locator(".titan-ga4-banner").getByRole("button", { name: "Refuser", exact: true }).click();
    await page.locator("footer").getByRole("button", { name: "Gérer la mesure d’audience", exact: true }).click();
    await page.locator(".titan-ga4-banner").waitFor();
    // The English and German pages load neither the question nor Google: they quote the button of the French site.
    for (const policy of ["/legal_privacy", "/en/privacy", "/de/datenschutz"]) {
      await page.goto(BASE + policy);
      const said = await page.locator("main").innerText();
      assert.ok(said.includes("Gérer la mesure d’audience"), `${policy} names the button`);
      assert.doesNotMatch(said, /[«“„]\s?Statistiques\s?[»”“]/, policy);
      if (policy !== "/legal_privacy") assert.equal(await page.locator('script[src*="ga4-consent"], .titan-ga4-settings, .titan-ga4-banner').count(), 0, policy);
    }
  } finally { await context.close(); }
});

test("a sign-up writes no audience choice: a yes given later, in the footer, holds after a reload", async () => {
  const { page, context, google } = await visit("/login?mode=signup", { choice: "denied" });
  try {
    await page.evaluate(() => { window.initTitanSupabaseClient().auth.signUp = async () => ({ data: { user: { id: "private-fixture", identities: [{}] }, session: null }, error: null }); });
    await page.locator("[name=email]").fill("synthetic@example.org"); await page.locator("[name=password]").fill("synthetic-password"); await page.locator("[name=age][value='15+']").check(); await page.locator("[name=terms]").check();
    await page.locator(".auth-submit").click();
    await page.locator(".auth-sent").waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("titan_ga4_consent_v1")), "denied");
    assert.deepEqual(asksGoogle(google), []);
    await page.goto(BASE + "/");
    await page.getByRole("button", { name: "Gérer la mesure d’audience", exact: true }).click();
    await page.locator(".titan-ga4-banner").getByRole("button", { name: "Accepter" }).click();
    await page.reload();
    await page.waitForFunction(() => typeof window.gtag === "function");
    assert.equal(await page.evaluate(() => localStorage.getItem("titan_ga4_consent_v1")), "granted");
  } finally { await context.close(); }
});

test("app screens: the floating button never covers the tab bar; the choice reopens from Réglages and the banner sits above the tab bar", async () => {
  const { page, context } = await visit("/stats", { choice: "denied", width: 360 });
  try {
    await page.locator(".asc-tabbar").waitFor();
    assert.equal(await page.locator(".titan-ga4-settings").isVisible(), false);
    await page.goto(BASE + "/reglages");
    await page.locator('[data-reglage="confidentialite"]').click();
    await page.locator("[data-ga4-open]").waitFor();
    await page.locator("[data-ga4-open]").click();
    const banner = page.locator(".titan-ga4-banner");
    await banner.waitFor();
    const [b, bar] = await Promise.all([banner.boundingBox(), page.locator(".asc-tabbar").boundingBox()]);
    assert.ok(b.y + b.height <= bar.y + 1, "banner above the tab bar");
    // L1 : la question s'ouvre depuis une feuille ; elle doit pouvoir recevoir la réponse, au doigt comme au clavier.
    assert.equal(await page.evaluate(() => document.activeElement.closest(".titan-ga4-banner") !== null), true, "the focus is on the question");
    await banner.getByRole("button", { name: "Accepter" }).click({ timeout: 3000 });
    assert.equal(await page.evaluate(() => localStorage.getItem("titan_ga4_consent_v1")), "granted");
  } finally { await context.close(); }
});

test("conversions: counted only with GA4 consent, only once, only after the server confirmed, never for a guest, with no personal data", async () => {
  const { page, context } = await visit("/login", { choice: "granted" });
  try {
    await page.waitForFunction(() => typeof window.gtag === "function" && window.TitanGa4);
    const sent = () => page.evaluate(() => (window.dataLayer || []).filter(a => a[0] === "event" && a[1] !== "page_view").map(a => [...a]));
    // A signed-up account: sign_up once, whatever the number of calls.
    await page.evaluate(() => { window.TitanGa4.conversion("sign_up"); window.TitanGa4.conversion("sign_up"); });
    assert.deepEqual(await sent(), [["event", "sign_up"]]);
    // A guest session confirmation, or another owner's, is ignored.
    await page.evaluate(() => {
      window.state = { user: { id: "guest_1" }, history: [] };
      window.dispatchEvent(new CustomEvent("titan:session-confirmed", { detail: { ownerId: "guest_1" } }));
      window.state = { user: { id: "u1" }, history: [{ id: "a", syncStatus: "pending", date: new Date().toISOString(), cat: "training" }] };
      window.dispatchEvent(new CustomEvent("titan:session-confirmed", { detail: { ownerId: "u1" } }));
    });
    assert.deepEqual((await sent()).map(e => e[1]), ["sign_up"], "a pending local save is not a conversion");
    // Confirmed first, then second session.
    await page.evaluate(() => {
      window.TitanProgress = { activeLogs: l => l };
      window.state.history = [{ id: "a", syncStatus: "confirmed" }];
      window.dispatchEvent(new CustomEvent("titan:session-confirmed", { detail: { ownerId: "u1" } }));
      window.dispatchEvent(new CustomEvent("titan:session-confirmed", { detail: { ownerId: "u1" } }));
      window.state.history.push({ id: "b", syncStatus: "confirmed" });
      window.dispatchEvent(new CustomEvent("titan:session-confirmed", { detail: { ownerId: "u1" } }));
    });
    const events = await sent();
    assert.deepEqual(events.map(e => e[1]), ["sign_up", "first_session_confirmed", "second_session_confirmed"]);
    assert.ok(events.every(e => e.length === 2), "the events carry no parameter: no id, e-mail, sport or position");
  } finally { await context.close(); }
  const denied = await visit("/login", { choice: "denied" });
  try {
    await denied.page.waitForFunction(() => window.TitanGa4);
    assert.equal(await denied.page.evaluate(() => window.TitanGa4.conversion("sign_up")), false);
    assert.equal(await denied.page.evaluate(() => typeof window.gtag), "undefined");
  } finally { await denied.context.close(); }
});

test("Ascension: email signup needs a matching confirmed session and consent, never a request alone", async () => {
  for (const choice of ["granted", "denied"]) {
    const { page, context } = await visit("/login?mode=signup", { choice });
    try {
      const results = await page.evaluate(() => {
        const user = { id: "private-fixture", identities: [{}], created_at: new Date().toISOString() };
        const confirmed = { ...user, email_confirmed_at: user.created_at };
        const events = () => (window.dataLayer || []).map(a => [...a]).filter(a => a[1] === "sign_up");
        const ga = window.TitanGa4;
        ga.signupResponse({ user: { ...user, identities: [] } });
        ga.confirmedSignup(confirmed);
        ga.signupResponse({ user });
        ga.confirmedSignup(user);
        ga.confirmedSignup({ ...confirmed, created_at: new Date(0).toISOString() });
        const before = events();
        ga.confirmedSignup(confirmed);
        ga.confirmedSignup(confirmed);
        return [before, events(), localStorage.getItem("titan_ga4_pending_signup_v1"), JSON.stringify(window.dataLayer || [])];
      });
      assert.deepEqual(results.slice(0, 3), [[], choice === "granted" ? [["event", "sign_up"]] : [], null]);
      assert.doesNotMatch(results[3], /private-fixture/);
    } finally { await context.close(); }
  }
});

test("Ascension: variable loads, decimals, invalid input and reset stay in the browser", async () => {
  const { page, context, errors } = await visit("/calcul-volume-musculation", { choice: "granted", width: 320 });
  try {
    const value = async () => (await page.locator("output").textContent()).replace(/\s/g, "");
    assert.equal(await value(), "1350kg,27répétitions");
    await page.locator("[data-clear]").click();
    await page.getByLabel("Répétitions, série 1").fill("8");
    await page.getByLabel("Charge totale en kg, série 1").fill("42,75");
    assert.equal(await value(), "342kg,8répétitions");
    await page.locator("[data-add]").click();
    await page.getByLabel("Répétitions, série 2").fill("1");
    assert.match(await value(), /Série2/);
    await page.getByLabel("Charge totale en kg, série 2").fill("25");
    assert.equal(await value(), "367kg,9répétitions");
    await page.getByLabel("Retirer la série 1").click();
    assert.equal(await value(), "25kg,1répétition");
    // R3: « 1 500 » is a number written with its thousands space; « 15 00 » is not.
    await page.getByLabel("Charge totale en kg, série 1").fill("1 500,5");
    assert.equal(await value(), "1500,5kg,1répétition");
    await page.getByLabel("Répétitions, série 1").fill("1\u00a0200");
    assert.equal(await value(), "1800600kg,1200répétitions");
    await page.getByLabel("Charge totale en kg, série 1").fill("15 00");
    assert.match(await value(), /positive/);
    await page.getByLabel("Répétitions, série 1").fill("1");
    await page.getByLabel("Charge totale en kg, série 1").fill("-23");
    assert.match(await value(), /positive/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const actions = await page.evaluate(() => {
      document.addEventListener("click", e => e.preventDefault());
      document.querySelector('main a[href^="/onboarding"]').click();
      document.querySelector('main a[href*="mode=signup"]').click();
      return window.dataLayer.map(a => [...a]).filter(a => a[0] === "event" && a[1] !== "page_view");
    });
    assert.deepEqual(actions, [["event", "calculator_used"], ["event", "onboarding_click"], ["event", "signup_click"]]);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("Ascension: grade lookup works in both directions and keeps every row without JS", async () => {
  const { page, context, google, errors } = await visit("/suivi-escalade", { choice: "denied", width: 320 });
  try {
    await page.selectOption("#grade-choice", "V5");
    assert.equal(await page.locator(".quick-grade strong").textContent(), "V5 ≈ 6C ou 6C+");
    await page.selectOption("#grade-choice", "6A+");
    assert.equal(await page.locator(".quick-grade strong").textContent(), "6A+ ≈ V3");
    assert.deepEqual(asksGoogle(google), []);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
  const offline = await browser.newContext({ javaScriptEnabled: false });
  try {
    const p = await offline.newPage();
    await p.goto(BASE + "/suivi-escalade");
    assert.equal(await p.locator("#tableau-bloc tbody tr").count(), 12);
    await p.goto(BASE + "/calcul-volume-musculation");
    assert.match(await p.locator("main").innerText(), /1 350 kg/);
  } finally { await offline.close(); }
});

test("Ascension: expired confirmations and internal visits cannot trigger a signup", async () => {
  const { page, context, google } = await visit("/login", { choice: "granted" });
  try {
    assert.equal(await page.evaluate(() => {
      const expired = Date.now() - 86400001;
      localStorage.setItem("titan_ga4_pending_signup_v1", String(expired));
      window.TitanGa4.confirmedSignup({ id: "fixture", created_at: new Date(expired).toISOString(), email_confirmed_at: new Date().toISOString() });
      localStorage.setItem("titan_ga4_internal", "1");
      return !localStorage.getItem("titan_ga4_pending_signup_v1") && !window.dataLayer.some(a => a[1] === "sign_up");
    }), true);
    google.length = 0;
    await page.goto(BASE + "/journal-entrainement");
    assert.equal(await page.evaluate(() => typeof window.gtag), "undefined");
    assert.deepEqual(asksGoogle(google), []);
  } finally { await context.close(); }
});

test("calculator and registration start are separate, consented, anonymous signals", async () => {
  for (const choice of ["granted", "denied"]) {
    const { page, context } = await visit("/calcul-ftp-watts-kg", { choice });
    const readEvents = () => page.evaluate(() => (window.dataLayer || []).map(a => Array.from(a)).filter(a => ["calculator_used", "signup_start", "sign_up"].includes(a[1])));
    try {
      const field = page.locator("#value-0");
      await field.fill("0");
      assert.deepEqual(await readEvents(), []);
      await field.fill("201");
      await field.fill("210");
      assert.equal(await page.locator("output").textContent(), "199,5 W");
      assert.deepEqual(await readEvents(), choice === "granted" ? [["event","calculator_used"]] : []);
      await page.locator("main a[href*='mode=signup']").click();
      await page.locator('#auth-form input[name="email"]').fill("synthetic@example.org");
      await page.locator('#auth-form input[name="password"]').fill("synthetic-password");
      assert.deepEqual(await readEvents(), choice === "granted" ? [["event","signup_start"]] : []);
      assert.doesNotMatch(await page.evaluate(() => JSON.stringify(window.dataLayer || [])), /synthetic|example\.org/);
    } finally { await context.close(); }
  }
});

/* ---------- R10, point 2 : d'où vient la visite, après accord seulement ---------- */
const config = (page) => page.evaluate(() => (window.dataLayer || []).map((a) => Array.from(a)).find(([c]) => c === "config")?.[2]);
const provenance = ({ campaign_source, campaign_medium, campaign_name, page_referrer }) => [campaign_source, campaign_medium, campaign_name, page_referrer];
const accepter = async (page) => { await page.locator(".titan-ga4-banner").getByRole("button", { name: "Accepter" }).click(); await page.waitForFunction(() => typeof window.gtag === "function"); };

test("R10: after a yes, the campaign of the address and the bare domain of the site before; nothing else of either", async () => {
  for (const [path, referer, attendu] of [
    ["/?utm_source=club-test&utm_medium=affiche&utm_campaign=hiver_2026&utm_term=prive", "https://www.club-exemple.fr/membres/secret?nom=prive", ["club-test", "affiche", "hiver_2026", "https://www.club-exemple.fr/"]],
    ["/fonctionnalites?utm_source=chatgpt.com", "https://chatgpt.com/c/secret", ["chatgpt.com", undefined, undefined, "https://chatgpt.com/"]],
    // Une valeur qui n'a pas la forme d'une campagne ne part pas : nom, adresse e-mail, majuscules, plus de quarante signes.
    ["/?utm_source=Prenom%20Prive&utm_medium=prive@example.test&utm_campaign=" + "a".repeat(41), "https://exemple.fr/", [undefined, undefined, undefined, "https://exemple.fr/"]],
    ["/?utm_source=ok&gclid=prive", "https://exemple.fr/", ["ok", undefined, undefined, ""]],
    ["/?utm_source=google&utm_medium=organic", "https://www.google.fr/search?q=prive", ["google", "organic", undefined, "https://www.google.com/"]],
    // Ni un réseau privé, ni une adresse IP, ni un faux moteur, ni une page de l'application.
    ["/", "https://intranet.entreprise.local/secret", [undefined, undefined, undefined, ""]],
    ["/", "https://intranet/secret", [undefined, undefined, undefined, ""]],
    ["/", "https://192.0.2.7/secret", [undefined, undefined, undefined, ""]],
    ["/", "https://exemple.fr:8443/secret", [undefined, undefined, undefined, ""]],
    ["/", "https://mail.google.com/secret", [undefined, undefined, undefined, ""]],
    ["/journal", "https://exemple.fr/secret", [undefined, undefined, undefined, ""]],
  ]) {
    const { page, context, google } = await visit(path, { referer });
    try {
      assert.deepEqual(asksGoogle(google), [], "rien avant la réponse");
      await accepter(page);
      assert.deepEqual(provenance(await config(page)), attendu, `${path} depuis ${referer}`);
      assert.doesNotMatch(await page.evaluate(() => JSON.stringify(window.dataLayer.map((a) => Array.from(a)))), /prive|secret|membres/i);
    } finally { await context.close(); }
  }
});

test("R10: a refusal sends nothing, whatever the address says", async () => {
  const { page, context, google } = await visit("/?utm_source=club-test", { referer: "https://exemple.fr/" });
  try {
    await page.locator(".titan-ga4-banner").getByRole("button", { name: "Refuser" }).click();
    await page.goto(BASE + "/fonctionnalites?utm_source=club-test", { referer: "https://exemple.fr/" });
    await page.locator(".titan-ga4-settings").waitFor();
    assert.equal(await page.locator(".titan-ga4-banner").count(), 0);
    assert.deepEqual(asksGoogle(google), []);
    assert.equal(await page.evaluate(() => typeof window.gtag), "undefined");
  } finally { await context.close(); }
});

test("R10: a yes given before is asked again, keeps only what it covered meanwhile, and a new answer closes the question", async () => {
  const { page, context, google } = await visit("/?utm_source=club-test", { choice: "granted", referer: "https://exemple.fr/" });
  try {
    await page.locator(".titan-ga4-banner").waitFor();
    assert.match(await page.locator(".titan-ga4-banner p").innerText(), /leur provenance/);
    assert.deepEqual(provenance(await config(page)), [undefined, undefined, undefined, ""], "l'ancien accord ne couvrait pas la provenance");
    assert.ok(asksGoogle(google).some((u) => u.includes("gtag/js")), "la mesure déjà acceptée continue");
    await page.locator(".titan-ga4-banner").getByRole("button", { name: "Accepter" }).click();
    await page.goto(BASE + "/?utm_source=club-test", { referer: "https://exemple.fr/" });
    await page.waitForFunction(() => typeof window.gtag === "function");
    assert.equal(await page.locator(".titan-ga4-banner").count(), 0, "la question ne revient plus");
    assert.deepEqual(provenance(await config(page)), ["club-test", undefined, undefined, "https://exemple.fr/"]);
  } finally { await context.close(); }
});

test("R10: the question and the privacy policy, in its three languages, say what is sent about the visit", async () => {
  const { page, context } = await firstVisit("/", 390, 844);
  try {
    assert.equal(await page.locator(".titan-ga4-banner p").innerText(), "Mesurer les visites et leur provenance avec Google Analytics\u202f? Aucun suivi Google sans ton accord.");
    for (const [politique, dits] of [
      ["/legal_privacy", ["le nom de la campagne", "le seul domaine du site d’où tu viens", "Comment as-tu connu TITAN"]],
      ["/en/privacy", ["the campaign name", "only the domain of the site you come from", "How did you hear about TITAN"]],
      ["/de/datenschutz", ["den Namen der Kampagne", "nur die Domain der Website, von der du kommst", "Wie hast du von TITAN erfahren"]],
    ]) {
      await page.goto(BASE + politique);
      const texte = (await page.locator("main").innerText()).replace(/[\u00ad]/g, "").replace(/\s+/g, " ");
      for (const dit of dits) assert.ok(texte.includes(dit), `${politique} : ${dit}`);
    }
  } finally { await context.close(); }
});
