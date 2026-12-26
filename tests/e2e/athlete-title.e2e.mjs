// SHOP06, V11-23, L7: the public card (/u/<link>). The worn title and the showcase appear on it, each read as a best-effort call after the
// card; the page draws the same card as the preview of the Profil (js/app/carte-athlete.js).
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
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
  assert.ok(ready, "local athlete server started");
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });
async function newPage(width = 360) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort("internetdisconnected"));
  const page = await context.newPage();
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  return { context, page, errors };
}


async function titledPage(title, width = 360) {
  const f = await newPage(width), { page } = f;
  await page.route('**/js/app/athlete.js?*', r => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.goto(BASE + '/u/abcd123456', { waitUntil: 'load' });
  await page.evaluate((title) => {
    window.titanClient = { rpc: (name) => {
      if (name === 'titan_public_card') return Promise.resolve({ data: { name: 'Athlète test', avatar: 'scout', sports: [], titles: [] } });
      if (name === 'titan_public_card_title') return title === 'throw' ? (() => { throw Error('Network failed'); })() : Promise.resolve(title === 'missing' ? { error: { code: 'PGRST202' } } : { data: title });
      throw Error('unexpected athlete RPC');
    } };
  }, title);
  await page.addScriptTag({ path: ROOT + '/js/app/athlete.js' });
  await page.waitForFunction(() => document.querySelector('#athlete').getAttribute('aria-busy') === 'false');
  return f;
}

test('the public card shows an insignia title under the name, named by the catalogue', async () => {
  const { page, context, errors } = await titledPage({ key: 'chapter:aube:1', label: null });
  try {
    await page.locator('[data-carte-titre]').waitFor();
    const expected = await page.evaluate(() => window.TitanCodex.worlds[0].chapters[0].title);
    assert.match(await page.locator('[data-carte-titre]').innerText(), new RegExp(expected));
    assert.equal(await page.locator('#athlete h1 + [data-carte-titre]').count(), 1, 'right under the name');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('the public card shows an expedition title with the server wording', async () => {
  const { page, context, errors } = await titledPage({ key: 'exp:automne-2026', label: 'Passe-brume' });
  try {
    await page.locator('[data-carte-titre]').waitFor();
    assert.match(await page.locator('[data-carte-titre]').innerText(), /Passe-brume/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('no title, an older server or a failed title read leaves a complete card without a title', async () => {
  for (const title of [{ key: null, label: null }, null, 'missing', 'throw', { key: 'Champion', label: null }]) {
    const { page, context, errors } = await titledPage(title);
    try {
      assert.match(await page.locator('#athlete h1').innerText(), /Athlète test/);
      await page.waitForTimeout(150);
      assert.equal(await page.locator('[data-carte-titre]').count(), 0, JSON.stringify(title));
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
});

async function athletePage(showcase) {
  const f = await newPage(), { page } = f;
  await page.route("**/js/app/athlete.js?*", r => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.goto(BASE + "/u/abcd123456", { waitUntil: "load" });
  await page.evaluate(showcase => {
    window.titanClient = { rpc: name => {
      if (name === "titan_public_card") return Promise.resolve({ data: { name: "Athlète test", avatar: "scout", sports: [], titles: [] } });
      if (name === "titan_public_card_title") return Promise.resolve({ data: { key: null, label: null } });
      if (name === "titan_public_card_showcase") return showcase === "throw" ? (() => { throw Error("Network failed"); })() : Promise.resolve(showcase === "missing" ? { error: { code: "PGRST202" } } : { data: showcase });
      throw Error("unexpected athlete RPC");
    } };
  }, showcase);
  await page.addScriptTag({ path: ROOT + "/js/app/athlete.js" });
  await page.waitForFunction(() => document.querySelector("#athlete").getAttribute("aria-busy") === "false");
  return f;
}

test("showcase: the public card shows the chosen distinctions under the name", async () => {
  const { page, context, errors } = await athletePage([{ key: "exp:automne-2026", label: "Passe-brume" }, { key: "chapter:aube:1", label: null }]);
  try {
    const list = page.locator("[data-carte-vitrine]");
    await list.waitFor();
    assert.equal(await list.locator("li").count(), 2);
    assert.match(await list.innerText(), /Passe-brume/);
    assert.equal(await page.locator("#athlete .pf-carte > .pf-moi + [data-carte-vitrine]").count(), 1, "right under the person");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("showcase: nothing, an older server or a failed read leaves a complete card", async () => {
  for (const showcase of [[], "missing", "throw", [{ key: "Champion", label: null }]]) {
    const { page, context, errors } = await athletePage(showcase);
    try {
      assert.match(await page.locator("#athlete h1").innerText(), /Athlète test/);
      await page.waitForTimeout(150);
      assert.equal(await page.locator("[data-carte-vitrine]").count(), 0);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
});

const CARTE = { name: "Camille R.", avatar: "ranger", level: 14, member_since: "2025-01", appearance: { frame: "frame-gold" }, totals: { sessions: 120, minutes: 9780, weeks: 27 },
  sports: ["running", "muscu_gym", "boulder", "gravel", "yoga", "football", "natation"].map((sport, i) => ({ sport, minutes: 2400 - i * 300, weeks: 20 - i, sessions: 40 - i })), titles: [{ title: "Passe-brume", expedition: "Automne 2026" }], insignia: 3 };
test("public card: every sport, a level per sport, one phrase, and no list of what is absent; axe and five widths", async () => {
  for (const width of [320, 360, 390, 834, 1440]) {
    const { page, context, errors } = await newPage(width);
    try {
      await page.addInitScript((carte) => {
        window.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
          rpc: (name) => { const r = Promise.resolve({ data: name === "titan_public_card" ? carte : name === "titan_public_card_title" ? { key: "exp:automne-2026", label: "Passe-brume" } : name === "titan_public_card_showcase" ? [{ key: "chapter:aube:1", label: null }] : null, error: null }); r.abortSignal = () => r; return r; } }) };
      }, CARTE);
      await page.route("**/js/vendor/supabase-*.js*", r => r.fulfill({ contentType: "text/javascript", body: "" }));
      await page.goto(BASE + "/u/abcd123456", { waitUntil: "load" });
      await page.locator("[data-carte-vitrine]").waitFor();
      assert.equal(await page.locator("h1").innerText(), "Camille R.");
      assert.equal(await page.locator("[data-carte-sports] [data-sport]").count(), 7);
      assert.match(await page.locator("[data-carte-niveau]").innerText(), /^Niveau 14, Gardien$/);
      assert.equal((await page.locator(".pf-portrait img").boundingBox()).width, 88);
      assert.match(await page.locator("#athlete").innerText(), /Camille R\. choisit ce que cette carte montre\./);
      assert.doesNotMatch(await page.locator("#athlete").innerText(), /Jamais|jamais|maîtrise|rang/);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, String(width));
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addScriptTag({ path: ROOT + "node_modules/axe-core/axe.min.js" });
      assert.deepEqual(await page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }).then(r => r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join("|")}`))), []);
      if (process.env.PHOTO) await page.screenshot({ path: `${process.env.PHOTO}/athlete-${width}.png`, fullPage: true });
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
});
