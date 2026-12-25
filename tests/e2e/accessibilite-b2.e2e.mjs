// B2 SIM-17 — the accessibility gaps measured by tools/v2/b2-contrast.mjs (docs/v2/b2/B2_CONTRASTE.json) stay closed:
// thumb-size targets on a phone (44 px, rule EQ-016), never under 24 px with a mouse (WCAG 2.5.8), the profile pill readable on the
// painting of the QG head, the world plates of the Aventure shaded at the top where their label sits, no animation under reduce.
// Built site (dist/), Chromium, every request outside 127.0.0.1 cut, guest.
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

async function open(path, width) {
  const context = await browser.newContext({ viewport: { width, height: width > 900 ? 900 : 844 }, serviceWorkers: "block", locale: "fr-FR", reducedMotion: "reduce" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(8000);
  await page.goto(BASE + path);
  return { page, context, errors };
}
// Height and width of every visible element matching the selector.
const boxes = (page, selector) => page.$$eval(selector, (els) => els.filter((el) => el.checkVisibility() && el.getBoundingClientRect().height > 0)
  .map((el) => { const r = el.getBoundingClientRect(); return { text: (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 30), w: Math.round(r.width), h: Math.round(r.height), top: r.top }; }));
const small = (list, min) => list.filter((b) => b.h < min || b.w < min);

test("téléphone : la cloche, le portrait et chaque commande de l'Accueil font 44 px", async () => {
  const { page, context, errors } = await open("/aujourdhui", 390);
  try {
    await page.locator(".asc-topbar .coq-portrait").waitFor();
    await page.locator('#qg[aria-busy="false"]').waitFor();
    const me = await boxes(page, ".asc-topbar .coq-cloche, .asc-topbar .coq-portrait");
    const siennes = await boxes(page, "#qg a[href], #qg button");
    assert.ok(me.length === 2 && siennes.length >= 1, JSON.stringify({ me, siennes }));
    assert.deepEqual(small(me, 44), []);
    assert.deepEqual(small(siennes, 44), []);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("téléphone : les outils, le filtre et les lignes de Séances font 44 px", async () => {
  const { page, context, errors } = await open("/journal", 390);
  try {
    await page.locator("[data-vide] a").waitFor();
    assert.deepEqual(small(await boxes(page, "[data-vide] a, [data-outil]"), 44), []);
    await page.evaluate(() => {
      window.state.history = [{ id:"recent", user_id:window.state.user.id, sport:"running", unit:"km", val:4,
        date:new Date().toISOString(), details:{ duration:24 } }];
      window.dispatchEvent(new Event("titan:history-updated"));
    });
    await page.locator("[data-liste] [data-open]").waitFor();
    // Le filtre du sport est dessiné à 40 px et se touche sur 46 : seances.e2e.mjs le mesure au doigt.
    const all = await boxes(page, "[data-outil], [data-liste] [data-open]");
    assert.ok(all.length >= 3, JSON.stringify(all));
    assert.deepEqual(small(all, 44), []);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("phone: the public header, footer links and the team's address are 44 px targets", async () => {
  const { page, context, errors } = await open("/service", 390);
  try {
    await page.locator(".pub-footer nav a").first().waitFor();
    const all = [...await boxes(page, ".pub-menu summary"), ...await boxes(page, ".pub-actions .asc-btn"), ...await boxes(page, ".pub-footer nav a"),
      ...await boxes(page, '.help-contact-copy p > a[href^="mailto:"]')];
    assert.ok(all.length >= 20, `${all.length}`);
    assert.deepEqual(small(all, 44), []);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("mouse: the public links are at least 24 px high and the footer columns keep their rhythm", async () => {
  const { page, context, errors } = await open("/service", 1440);
  try {
    await page.locator(".pub-footer nav a").first().waitFor();
    const nav = await boxes(page, ".pub-nav a");
    const foot = await boxes(page, '.pub-footer nav[aria-label="Produit"] a');
    const mail = await boxes(page, '.help-contact-copy p > a[href^="mailto:"]');
    // L9 (PUB-08): a group of the footer has four links.
    assert.ok(nav.length >= 4 && foot.length === 4 && mail.length === 1);
    assert.deepEqual([...nav, ...foot, ...mail].filter((b) => b.h < 24), []);
    // 22 px of text and 8 px of gap before B2, 24 px and 6 px now: one link every 30 px, as before.
    const pitch = foot.slice(1).map((b, i) => Math.round(b.top - foot[i].top));
    assert.deepEqual([...new Set(pitch)], [30]);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("reduced motion: no animation keeps running on the QG, the journal or the Aventure", async () => {
  for (const path of ["/aujourdhui", "/journal", "/adventure"]) {
    const { page, context } = await open(path, 390);
    try {
      await page.waitForLoadState("load");
      await page.waitForTimeout(800);
      const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running")
        .map((a) => ({ name: a.animationName || a.transitionProperty || "", ...a.effect.getComputedTiming() }))
        .filter((a) => a.iterations === Infinity || a.duration > 50).map((a) => a.name));
      assert.deepEqual(running, [], path);
    } finally { await context.close(); }
  }
});
