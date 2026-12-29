// Real application shell, local discovery session; no external requests or production accounts.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { watchScriptRevision } from "./_versioned-script.mjs";
const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise(resolve => {
    const probe = createServer();
    probe.listen(0, () => { const port = probe.address().port; probe.close(() => resolve(port)); });
  });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    try { if ((await fetch(BASE + "/")).ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, "local shell server started");
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });
async function newPage(width = 360, timezoneId = "Europe/Paris") {
  const context = await browser.newContext({ viewport: { width, height: 900 }, timezoneId, serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const page = await context.newPage();
  return { context, page };
}

const EVENTS = ["titan:history-updated", "titan:adventure-updated", "titan:pending-changed", "online", "offline"];
async function shellPage(width = 360, path = "/stats") {
  const fixture = await newPage(width), { page } = fixture;
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await page.goto(BASE + path);
  await page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.TitanAdventure.snapshot?.owner === window.state.user.id);
  await page.locator(".asc-topbar .coq-portrait").waitFor({ state: "attached" });
  return { ...fixture, errors };
}
async function refresh(page, event = "titan:history-updated") {
  const old = await page.locator(".asc-topbar .coq-portrait").elementHandle();
  // The shell no longer replaces markup that did not change (EQ-006); these tests need a replacement to prove focus survives one,
  // so the cached markup of every region is dropped first, as if the level or the sync state had just changed.
  await page.evaluate(event => {
    for (const el of document.querySelectorAll(".asc-rail, .asc-topbar, .asc-tabbar, [data-subnav]")) delete el.__shellHtml;
    window.fixtureShellEvent = event; window.dispatchEvent(new Event(event));
  }, event);
  await page.waitForFunction(el => !el.isConnected, old);
  await old.dispose();
}
async function active(locator) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const result = await locator.evaluate(el => ({ connected: el.isConnected, same: document.activeElement === el, actual: document.activeElement.outerHTML.slice(0, 240) }));
    // A queued render may replace the resolved locator before this callback runs.
    if (!result.connected) continue;
    assert.equal(result.same, true, result.actual);
    return;
  }
  assert.fail("Focus target kept being replaced during the assertion");
}

test("shell: a refresh whose markup did not change replaces no navigation node (nothing repaints, nothing flickers)", async () => {
  const { page, context, errors } = await shellPage(390);
  try {
    await page.evaluate(() => { window.__navNodes = [...document.querySelectorAll(".asc-rail a, .asc-topbar a, .asc-tabbar a, .asc-subnav a")]; });
    for (const event of EVENTS) { await page.evaluate(event => window.dispatchEvent(new Event(event)), event); await page.waitForTimeout(80); }
    const kept = await page.evaluate(() => window.__navNodes.length > 8 && window.__navNodes.every(el => el.isConnected));
    assert.equal(kept, true);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("shell focus: subnavigation survives every refresh event at mobile and desktop widths", async () => {
  for (const width of [360, 1280]) {
    const { page, context, errors } = await shellPage(width);
    try {
      // Rule changed by F39: from 1,100 px the column names every view, so the same words are no longer repeated under the title.
      const link = page.locator(width < 1100 ? '.asc-page-head .asc-subnav a[href="/records"]' : '.coq-groupes a[href="/records"]');
      assert.equal(await page.locator('nav:visible a[href="/records"]:visible').count(), 1);
      // On a phone the tab says « Progrès » and the view « Séances ». The desktop column says the phone's word (changed on purpose).
      assert.deepEqual((await page.locator('nav:visible a[href="/journal"]:visible').allTextContents()).map(t => t.trim()).sort(), width < 1100 ? ["Progrès", "Séances"] : ["Progrès"]);
      for (const event of EVENTS) {
        await link.focus(); await refresh(page, event); await active(link);
        assert.equal(await link.getAttribute("href"), "/records");
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
});

test("shell focus: the desktop column keeps the focus on every one of its links", async () => {
  // « /adventure » : la colonne y garde « Nouvelle séance » ; sur un écran vide qui porte déjà ce bouton, elle ne le répète pas.
  const { page, context, errors } = await shellPage(1280, "/adventure");
  try {
    for (const selector of ['.asc-rail-foot', '.coq-groupes a[href="/journal"]', '.coq-groupes a[href="/reglages"]', '.asc-rail .coq-nouvelle', '.asc-rail .asc-brand']) {
      const link = page.locator(selector);
      await link.focus(); await refresh(page); await active(link);
    }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("shell focus: mobile tabs retain the selected logical destination", async () => {
  const { page, context, errors } = await shellPage();
  try {
    for (const href of ["/journal", "/training", "/social"]) {
      const link = page.locator(`.asc-tabbar a[href="${href}"]`);
      await link.focus(); await refresh(page); await active(link);
    }
    // On Statistiques, the tab says « you are in Progrès », not « this is this page ».
    assert.equal(await page.locator('.asc-tabbar a[href="/journal"]').getAttribute("aria-current"), "true");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("shell focus: the bell remains keyboard-operable after refresh", async () => {
  const { page, context, errors } = await shellPage();
  try {
    const bell = page.locator(".asc-topbar .coq-cloche");
    await bell.focus(); await refresh(page); await active(bell);
    await page.keyboard.press("Enter");
    await page.waitForURL(BASE + "/notifications");
    assert.equal(await page.getByRole("heading", { level: 1, name: "Notifications" }).count(), 1);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("shell focus: the mobile portrait and home tab retain focus", async () => {
  const { page, context, errors } = await shellPage(360, "/aujourdhui");
  try {
    for (const selector of [".asc-topbar .coq-portrait", '.asc-tabbar a[href="/aujourdhui"]']) {
      const link = page.locator(selector);
      await link.focus(); await refresh(page); await active(link);
    }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("shell focus: refreshing leaves a Journal search field and its selection usable", async () => {
  const { page, context, errors } = await shellPage(360, "/journal");
  try {
    await page.evaluate(() => { window.state.history = [{ id: "s1", sport: "running", date: new Date().toISOString(), val: 5, unit: "km", details: { duration: 30 } }]; window.dispatchEvent(new Event("titan:history-updated")); });
    await page.locator('[data-outil="chercher"]').click();
    const field = page.locator("[data-champ]");
    await field.fill("course");
    for (const event of ["online", "offline", "titan:pending-changed"]) {
      await refresh(page, event); await active(field);
      assert.equal(await field.inputValue(), "course");
    }
    await field.press("End"); await field.press("a");
    assert.equal(await field.inputValue(), "coursea");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("shell focus: a live dialog keeps its input focused while navigation refreshes", async () => {
  const { page, context, errors } = await shellPage();
  try {
    await page.evaluate(() => {
      const input = document.createElement("input"); input.id = "fixture-dialog-input";
      window.titanShell.sheet({ title: "Focus test", body: input }); input.focus();
    });
    const field = page.locator("#fixture-dialog-input");
    for (const event of EVENTS) { await refresh(page, event); await active(field); }
    await field.fill("Texte conservé");
    assert.equal(await field.inputValue(), "Texte conservé");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("shell focus: removing a destination does not focus a different link", async () => {
  const { page, context, errors } = await shellPage(1280);
  try {
    // « Espace coach » leaves the column when the server says this person coaches nobody any more.
    await page.evaluate(() => { window.titanShellNav.mount({ id: "fixture-coach", name: "Coach", avatar: "scout" }); window.titanShellNav.coach("fixture-coach", true); });
    await page.locator('.asc-rail a[href="/coaching?vue=coach"]').focus();
    await page.evaluate(() => window.titanShellNav.coach("fixture-coach", false));
    assert.equal(await page.locator('.asc-rail a[href="/coaching?vue=coach"]').count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement === document.body), true);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("shell focus: updated consumers bypass the previous script resource", async () => {
  const consumers = readdirSync(ROOT).filter(name => name.endsWith(".html") && name !== "profile.html" && readFileSync(ROOT + "/" + name, "utf8").includes('/js/app/shell.js?v='));
  assert.ok(consumers.length > 0);
  for (const name of consumers) assert.ok(readFileSync(ROOT + "/" + name, "utf8").includes('/js/app/shell.js?v=301.0'), name);
  const { page, context } = await newPage();
  try {
    const assertCurrent = await watchScriptRevision(page, "/js/app/shell.js", { current: "301.0", previous: "300.10" });
    await page.goto(BASE + "/stats");
    await assertCurrent();
    await page.locator(".asc-topbar .coq-portrait").waitFor();
  } finally { await context.close(); }
});
