// B2 — navigation A (screens.nav_b1, closed by default) and « Toutes les fonctions » (/fonctions), in a real browser.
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

async function open(path, flag, width = 390) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  if (flag !== undefined) await context.addInitScript(f => localStorage.setItem("titan_flags_v1:anon", JSON.stringify({ at: Date.now(), flags: { "screens.nav_b1": f } })), flag);
  const page = await context.newPage();
  await page.goto(BASE + path);
  await page.waitForFunction(() => window.titanFlags && document.querySelector(".asc-tabbar a"));
  await page.waitForTimeout(300);
  return { page, context };
}
const tabs = page => page.$$eval(".asc-tabbar a", as => as.map(a => [a.textContent.trim(), a.getAttribute("aria-current") === "page"]));

test("flag absent or off: the navigation does not change", async () => {
  for (const flag of [undefined, false]) {
    const { page, context } = await open("/journal", flag);
    assert.deepEqual((await tabs(page)).map(t => t[0]), ["Accueil", "Journal", "Séance", "Aventure", "Communauté"]);
    assert.equal(await page.$(".asc-find"), null);
    await context.close();
  }
});

test("flag on: Accueil, Journal, Séance, Aventure, Communauté; Profil on the avatar; a Progrès page under Journal", async () => {
  const { page, context } = await open("/stats", true);
  assert.deepEqual(await tabs(page), [["Accueil", false], ["Journal", true], ["Séance", false], ["Aventure", false], ["Communauté", false]]);
  assert.equal(await page.getAttribute(".asc-me", "href"), "/profile");
  assert.equal(await page.getAttribute(".asc-find", "href"), "/fonctions");
  // No label is cut at 320 px, in the tab bar or in the top bar (critique C-03: under 360 px the magnifier yields its place to the
  // title; « Toutes les fonctions » stays in the Plus sheet).
  await page.setViewportSize({ width: 320, height: 700 });
  const cut = await page.$$eval(".asc-tabbar a span:last-child", ss => ss.filter(s => s.scrollWidth > s.clientWidth + 1).map(s => s.textContent));
  assert.deepEqual(cut, []);
  assert.equal(await page.isVisible(".asc-find"), false);
  for (const path of ["/social", "/stats", "/fonctions"]) {
    await page.goto(BASE + path);
    await page.waitForSelector(".asc-topbar-title");
    assert.equal(await page.$eval(".asc-topbar-title", t => t.scrollWidth > t.clientWidth + 1), false, path);
  }
  await page.click("[data-shell-more]");
  assert.equal(await page.locator("dialog[open]").getByRole("link", { name: /Toutes les fonctions/ }).count(), 1);
  await page.keyboard.press("Escape");
  // Critique C-02 (WCAG 2.1.4): no single-key shortcut; « / » types or does nothing, it never leaves the page.
  await page.keyboard.press("/");
  await page.waitForTimeout(300);
  assert.match(page.url(), /\/fonctions$/);
  await page.goto(BASE + "/stats");
  await page.keyboard.press("/");
  await page.waitForTimeout(300);
  assert.match(page.url(), /\/stats$/);
  await context.close();
});

test("Toutes les fonctions: synonyms, honest empty state, three pins at most, shown on the QG", async () => {
  const { page, context } = await open("/fonctions", true);
  await page.fill("#fn-q", "boutique");
  assert.deepEqual(await page.$$eval(".fn-link .asc-row-title", e => e.map(x => x.textContent)), ["Atelier — Personnalisation"]);
  await page.fill("#fn-q", "xyzzy");
  assert.match(await page.textContent(".fn-empty"), /Aucune fonction ne répond à « xyzzy »/);
  await page.click("[data-fn-clear]");
  await page.click('[data-pin="records"]');
  // Critique C-05: the focus stays on the pressed copy (its group), not on the copy « Mes raccourcis » gains.
  assert.notEqual(await page.evaluate(() => document.activeElement?.closest(".fn-group")?.getAttribute("aria-labelledby")), "fn-pins");
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.pin), "records");
  for (const id of ["atelier", "pas"]) await page.click(`.fn-group:not([aria-labelledby="fn-pins"]) [data-pin="${id}"]`);
  // aria-disabled (not disabled): a person still gets the explanation; Playwright refuses to click it, so the click is dispatched.
  await page.$eval('[data-pin="journal"]', b => b.click());
  assert.match(await page.textContent("#fn-count"), /Trois raccourcis au plus/);
  assert.deepEqual(await page.evaluate(() => window.TitanPins.list()), ["records", "atelier", "pas"]);
  await page.goto(BASE + "/aujourdhui");
  await page.waitForSelector(".qg-door");
  const doors = await page.$$eval(".qg-door strong", e => e.map(x => x.textContent));
  assert.deepEqual(doors.slice(-4), ["Records", "Atelier — Personnalisation", "Mes pas", "Toutes les fonctions"]);
  await context.close();
});

test("a function behind a closed flag is not listed in the directory", async () => {
  const { page, context } = await open("/fonctions", true);
  const titles = await page.$$eval(".fn-link .asc-row-title", e => e.map(x => x.textContent));
  assert.ok(titles.includes("Journal") && !titles.includes("LIVE — Séance en direct") && !titles.includes("Sortie GPS"));
  // Critique C-08: the import hub is behind screens.activityhub.
  assert.ok(!titles.includes("Importer une séance (GPX, montre)"));
  await context.close();
});

test("QG: after « Écarter ce brouillon », the focus lands on the new action, not on the page (critique C-12)", async () => {
  const { page, context } = await open("/training?sport=yoga", false);
  await page.locator('[data-k="durM"]').fill("25");
  await page.waitForFunction(() => { const id = window.state?.user?.id; return id && JSON.parse(localStorage.getItem(`titan_seance_draft_v3:${id}`) || "null")?.durM === "25"; });
  await page.goto(BASE + "/aujourdhui");
  await page.click('[data-action="discard-draft"]');
  await page.locator("dialog[open]").getByRole("button", { name: "Écarter" }).click();
  await page.waitForFunction(() => !document.querySelector("dialog[open]") && document.activeElement?.id === "qg-hero-title");
  assert.doesNotMatch(await page.textContent("#qg-hero-title"), /yoga/i);
  await context.close();
});

test("QG first view: the complete action and week precede rank and steps, without scrolling", async () => {
  for (const width of [320, 390]) {
    const { page, context } = await open("/aujourdhui", undefined, width);
    await page.waitForSelector(".qg-hero");
    const m = await page.evaluate(() => {
      const top = s => document.querySelector(s)?.getBoundingClientRect();
      const fold = innerHeight - (document.querySelector(".asc-tabbar")?.getBoundingClientRect().height || 0);
      return { fold, week: top("#qg-week").top, rank: top(".qg-ascent").top, steps: top(".qg-glance").top, hero: top(".qg-hero").top, heroBottom: top(".qg-hero").bottom, why: !!document.querySelector(".qg-ascent-foot details summary") };
    });
    assert.ok(m.heroBottom <= m.week && m.week < m.rank && m.rank < m.steps, `${width}: action, week, rank and steps in this order`);
    assert.ok(m.rank < m.fold, `${width}: rank in first view`);
    assert.ok(m.heroBottom <= m.fold, `${width}: the action of the day ends at ${Math.round(m.heroBottom)} px, first view ${m.fold} px`);
    assert.ok(m.why, `${width}: « Pourquoi mon niveau monte ? » is still on the page`);
    await context.close();
  }
});
