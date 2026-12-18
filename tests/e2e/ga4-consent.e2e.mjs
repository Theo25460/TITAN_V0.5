// Google Analytics 4 opt-in: nothing reaches Google before an explicit "Accepter"; "Refuser" and the "Statistiques" button keep the choice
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

test("accepting sets sanitized stream defaults for every event and the choice can be taken back from the Statistiques button", async () => {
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
    await page.getByRole("button", { name: "Gérer les statistiques Google Analytics" }).click();
    await page.locator(".titan-ga4-banner").getByRole("button", { name: "Refuser" }).click();
    await page.waitForFunction(() => localStorage.getItem("titan_ga4_consent_v1") === "denied");
  } finally { await context.close(); }
});

test("public search attribution needs consent and never sends the referring query or a private page referral", async () => {
  for (const [path, referer, expected] of [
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
  for (const path of ["/u/abcd123456", "/update-password", "/supprimer-mon-compte"]) {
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
    assert.ok(button.height >= 24, "the reopening button is a usable target");
  } finally { await context.close(); }
});

test("app screens: the floating button never covers the tab bar; the choice reopens from Profil and the banner sits above the tab bar", async () => {
  const { page, context } = await visit("/stats", { choice: "denied", width: 360 });
  try {
    await page.locator(".asc-tabbar").waitFor();
    assert.equal(await page.locator(".titan-ga4-settings").isVisible(), false);
    await page.goto(BASE + "/profile");
    await page.locator('[data-profile-group="account"] > summary').click();
    await page.locator("[data-ga4-open]").waitFor();
    await page.locator("[data-ga4-open]").click();
    const banner = page.locator(".titan-ga4-banner");
    await banner.waitFor();
    const [b, bar] = await Promise.all([banner.boundingBox(), page.locator(".asc-tabbar").boundingBox()]);
    assert.ok(b.y + b.height <= bar.y + 1, "banner above the tab bar");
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
