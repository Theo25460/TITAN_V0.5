// M1 — conversion without pressure: the example on the public home and sport pages (HTML and CSS only, nothing stored, no request,
// no XP credited), the sport intent carried to the first screen, the discovery status in its first view, the return to what the person
// was doing after creating an account, the erasure of discovery data, and the shop-window funnel events sent only after GA4 consent.
// Built site (dist/), Chromium, every request outside 127.0.0.1 cut; synthetic data only. Automated checks, not a human test.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import vm from "node:vm";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
const sandbox = { window: {} };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const f of ["js/core/effort.js", "js/core/sports-catalog.js"]) vm.runInContext(readFileSync(ROOT + f, "utf8"), sandbox);
const E = sandbox.window.TitanEffort || sandbox.TitanEffort;
const CAT = new Map(sandbox.window.TITAN_SPORTS_SNAPSHOT.map((r) => [r[0], r]));
const xpOf = (id, value, minutes, rpe) => { const r = CAT.get(id); return Math.min(E.effort({ sport: id, profile: r[3], unit: r[2], val: value, details: { duration: minutes, bio: { rpe } } }).xp, E.DAILY_XP_CAP); };

let server, browser, BASE;
before(async () => {
  const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch {} if (!ready) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(ready);
  // A normal network. Chrome asks for a lazy image from further away when it takes the network for a slow one, which a busy machine makes it do:
  // the closing picture of /sports was then asked for before anybody scrolled.
  browser = await chromium.launch({ args: ["--force-effective-connection-type=4G"] });
});
after(async () => { await browser?.close(); server?.kill(); });

async function open(width = 390, init = null) {
  const context = await browser.newContext({ viewport: { width, height: width > 900 ? 900 : 844 }, serviceWorkers: "block", locale: "fr-FR" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  if (init) await context.addInitScript(init.fn, init.arg);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(6000);
  return { page, context, errors };
}
const shown = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((el) => el.getClientRects().length > 0).map((el) => el.textContent.trim()), sel);
const inFirstView = (page, sel) => page.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; const r = el.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.top < innerHeight; }, sel);

for (const width of [320, 390, 1440]) {
  test(`example: a sport and an effort show their example, its estimate from the real rule and its real call to action, with no request and nothing stored at ${width}px`, async () => {
    const { page, context, errors } = await open(width);
    try {
      await page.goto(BASE + "/");
      // L9 (PUB-02): the first button logs a session; the example is the next section, without a button to reach it.
      assert.equal(await page.locator('.pub-hero .pub-cta a[href="/onboarding"]').textContent(), "Noter ma première séance");
      assert.equal(await page.evaluate(() => document.querySelector(".pub-hero ~ .pub-section").id), "essayer");
      assert.deepEqual(await page.evaluate(() => [...document.scripts].filter((s) => s.src).map((s) => new URL(s.src).pathname).sort()), ["/js/ga4-consent.js", "/js/passage.js", "/js/play-store.js", "/js/pwa.js"], "only the Play listing loader in addition to the shared scripts");
      const requests = [];
      page.on("request", (r) => requests.push(r.url()));
      // Default: the first sport, a moderate effort, the adventure layer closed (sport value first).
      assert.deepEqual(await shown(page, "#essayer .m1-card-head h3 [data-m1-for]"), ["Course à pied"]);
      assert.deepEqual(await shown(page, "#essayer [data-m1-xp] > span"), [], "the adventure layer is optional and closed by default");
      await page.locator('#essayer label[for="m1-sport-cycling"]').click();
      await page.locator('#essayer label[for="m1-effort-8"]').click();
      assert.deepEqual(await shown(page, "#essayer .m1-card-head h3 [data-m1-for]"), ["Vélo"]);
      assert.deepEqual(await shown(page, "#essayer a[data-m1-cta=record]"), ["Enregistrer une vraie séance de vélo"]);
      assert.equal(await page.locator("#essayer a[data-m1-cta=record][data-m1-for=cycling]").getAttribute("href"), "/onboarding?sport=cycling");
      assert.equal(await page.locator("#essayer a[data-m1-cta=login][data-m1-for=cycling]").getAttribute("href"), "/login?next=%2Ftraining%3Fsport%3Dcycling");
      assert.match((await shown(page, "#essayer [data-m1-label]"))[0], /Exemple fictif, rien n’est enregistré/i);
      // The adventure layer: one estimate, the server rule's number, said to be an estimate that credits nothing.
      await page.locator('#essayer label[for="m1-rpg"]').click();
      const xp = await shown(page, "#essayer [data-m1-xp] > span");
      assert.equal(xp.length, 1);
      assert.equal(xp[0], `≈ ${xpOf("cycling", 32, 75, 8).toLocaleString("fr-FR")} XP estimés pour 75 min d’effort intense.`);
      assert.match(await page.locator("#essayer [data-m1-xp]").textContent(), /calcul officiel est fait par le serveur.*un exemple ne rapporte rien/);
      // Keyboard: the radios are in the tab order and the arrows change the sport.
      await page.locator("#m1-sport-cycling").focus();
      await page.keyboard.press("ArrowRight");
      assert.deepEqual(await shown(page, "#essayer .m1-card-head h3 [data-m1-for]"), ["Musculation"]);
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('label[for="m1-sport-muscu_gym"]')).outlineStyle), "solid", "focus is visible on the chip");
      assert.deepEqual(requests, [], "the example makes no request");
      assert.deepEqual(await page.evaluate(() => [Object.keys(localStorage).filter((k) => !k.startsWith("titan_ga4")), Object.keys(sessionStorage)]), [[], []], "the example stores nothing");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no horizontal scroll");
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
}

test("example: every sport and effort of the home page matches the server rule mirror, capped like everyone", async () => {
  const { page, context } = await open(1440);
  try {
    await page.goto(BASE + "/");
    const rows = await page.evaluate(() => [...document.querySelectorAll("#essayer [data-m1-xp] > span")].map((s) => ({ sport: s.dataset.m1For, rpe: Number(s.dataset.effort), text: s.textContent })));
    assert.equal(rows.length, 18);
    const values = { running: [8, 45], cycling: [32, 75], muscu_gym: [0, 60], swimming: [1500, 40], bouldering: [90, 90], hiking: [12, 180] };
    for (const r of rows) assert.ok(r.text.startsWith(`≈ ${xpOf(r.sport, ...values[r.sport], r.rpe).toLocaleString("fr-FR")} XP`), `${r.sport} ${r.rpe}: ${r.text}`);
  } finally { await context.close(); }
});

test("sport page: the guide carries its sport and says it works without an account; the first screen opens on that sport, then its form, with no account; a sport that is not in the catalogue is ignored", async () => {
  const { page, context, errors } = await open(390);
  try {
    await page.goto(BASE + "/suivi-velo");
    assert.deepEqual(await shown(page, "#essayer .m1-card-head h3 [data-m1-for]"), ["Vélo"], "the example is the page's sport");
    assert.ok((await page.locator("#essayer").innerText()).includes("Sans compte, ta séance reste sur cet appareil."), "the page says what happens without an account");
    await Promise.all([page.waitForURL("**/onboarding?sport=cycling"), page.locator("header.pub-page-head .pub-cta a.asc-btn-primary").click()]);
    await page.locator("[data-intent-sport=cycling] a").waitFor();
    assert.equal(await page.locator("[data-intent-sport=cycling] a").getAttribute("href"), "/training?sport=cycling");
    assert.equal(await page.locator('.entree-sports a[href="/training?sport=cycling"]').count(), 0, "no second button for the same sport");
    assert.ok(await inFirstView(page, "[data-connexion]"), "the way in for an existing account is in the first view");
    assert.ok(await inFirstView(page, "[data-intent-sport]"), "the sport asked for is in the first view");
    assert.equal(await page.locator("[data-connexion]").getAttribute("href"), "/login?next=%2Ftraining%3Fsport%3Dcycling");
    // Without an account, nothing stands between the person and the form of the sport: no sign-in, no account asked.
    await page.locator("[data-intent-sport=cycling] a").click();
    await page.waitForURL("**/training?sport=cycling");
    await page.locator('[data-k="distance"]').waitFor();
    assert.equal(await page.evaluate(() => String(window.state.user.id).startsWith("guest_")), true, "still without an account");
    assert.equal(await page.locator('[type="password"], [name="email"]').count(), 0);
    for (const bad of ["unknown_sport", "%3Cscript%3E", "running%22onmouseover", ""]) {
      await page.goto(BASE + "/onboarding?sport=" + bad);
      await page.getByRole("heading", { level: 1, name: /Par quoi commences-tu/ }).waitFor();
      assert.equal(await page.locator("[data-intent-sport]").count(), 0, `ignored: ${bad}`);
    }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("sport intent: someone who already recorded a session goes straight to that sport's form; the optional heading is not lost", async () => {
  const { page, context, errors } = await open(390);
  try {
    await page.goto(BASE + "/training?sport=running");
    await page.waitForFunction(() => window.TitanQueue && window.TitanAdventure?.status === "ready");
    await page.locator('[data-k="distance"]').fill("5");
    await page.locator('[data-k="durM"]').fill("30");
    await page.locator('[data-act="save"]').click();
    await page.locator('[data-test="resultat"][open]').waitFor();
    await page.goto(BASE + "/onboarding?sport=cycling");
    await page.waitForURL("**/training?sport=cycling");
    await page.goto(BASE + "/onboarding?cap=1");
    await page.getByRole("heading", { level: 1, name: /Un objectif pour la suite/ }).waitFor();
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("account offer: the Accueil of discovery asks for an account with a return to the Accueil; Réglages says where the sessions are and erases them on request", async () => {
  const { page, context, errors } = await open(390);
  try {
    await page.goto(BASE + "/training?sport=running");
    await page.waitForFunction(() => window.TitanQueue && window.TitanAdventure?.status === "ready");
    const guestId = await page.evaluate(() => window.state.user.id);
    assert.match(guestId, /^guest_/);
    await page.locator('[data-k="distance"]').fill("5");
    await page.locator('[data-k="durM"]').fill("30");
    await page.locator('[data-act="save"]').click();
    await page.locator('[data-test="resultat"][open]').waitFor();
    await page.goto(BASE + "/aujourdhui");
    await page.locator("[data-compte]").waitFor();
    assert.equal(await page.locator("[data-compte]").getAttribute("href"), "/login?mode=signup&next=%2Faujourdhui");
    await page.goto(BASE + "/reglages#compte");
    await page.locator('[data-reglage="effacer"]').waitFor();
    assert.match(await page.locator('[data-groupe="compte"]').innerText(), /Tes séances restent sur cet appareil\.\s+Rien n’est envoyé sans compte\./);
    assert.equal((await page.evaluate((id) => window.TitanQueue.readHistory(id), guestId)).length, 1);
    // Cancel first: nothing changes.
    await page.locator('[data-reglage="effacer"]').click();
    await page.locator("[data-cancel]").click();
    assert.equal((await page.evaluate((id) => window.TitanQueue.readHistory(id), guestId)).length, 1, "cancel erases nothing");
    await page.locator('[data-reglage="effacer"]').click();
    await Promise.all([page.waitForURL(BASE + "/"), page.locator("[data-ok]").click()]);
    await page.goto(BASE + "/journal");
    await page.waitForFunction(() => window.TitanQueue && window.state?.user?.id);
    const after = await page.evaluate(async (old) => ({ id: window.state.user.id, old: await window.TitanQueue.readHistory(old), mine: await window.TitanQueue.readHistory(window.state.user.id) }), guestId);
    assert.notEqual(after.id, guestId, "a new discovery identity");
    assert.deepEqual(after.old, [], "the erased sessions are gone");
    assert.deepEqual(after.mine, []);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("account creation: back to the page asked for (same site only); without it, the first screen as before", async () => {
  for (const [next, expected] of [["%2Faujourdhui", "/aujourdhui"], ["%2Ftraining%3Fsport%3Dcycling", "/training?sport=cycling"], ["https%3A%2F%2Fevil.example%2Fx", "/onboarding"], ["%2F%2Fevil.example", "/onboarding"], [null, "/onboarding"]]) {
    const { page, context } = await open(390);
    try {
      await page.goto(BASE + "/login?mode=signup" + (next ? `&next=${next}` : ""), { waitUntil: "load" });
      await page.evaluate(() => {
        const client = window.initTitanSupabaseClient(), user = { id: "00000000-0000-4000-8000-000000000321" };
        client.auth.signUp = async () => ({ data: { user, session: { user, access_token: "fixture-token" } }, error: null });
        client.auth.getSession = async () => ({ data: { session: null } });
      });
      // The form asks for two fields, an age band and one box, nothing chosen in advance.
      assert.equal(await page.locator("#auth-form :is([type=checkbox], [type=radio]):checked").count(), 0);
      await page.fill("[name=email]", "fixture@example.test");
      await page.fill("[name=password]", "synthetic-password"); await page.check("[name=age][value='15+']"); await page.check("[name=terms]");
      await page.route("**/*", (r) => (new URL(r.request().url()).origin === BASE ? r.continue() : r.abort()));
      const nav = page.waitForRequest((r) => r.isNavigationRequest() && !r.url().includes("/login"));
      await page.click(".auth-submit");
      const url = new URL((await nav).url());
      assert.equal(url.origin + url.pathname + url.search, BASE + expected, `next=${next}`);
    } finally { await context.close(); }
  }
});

for (const [consent, expected] of [["granted", ["m1_example_used", "m1_example_adventure", "m1_example_to_record"]], ["denied", []], [null, []]]) {
  test(`funnel: GA4 ${consent ?? "without answer"} — ${expected.length ? "names only, once per page" : "no event at all"}`, async () => {
    const { page, context, errors } = await open(1440, { fn: (c) => { if (c) localStorage.setItem("titan_ga4_consent_v1", c); else localStorage.removeItem("titan_ga4_consent_v1"); }, arg: consent });
    try {
      await page.goto(BASE + "/");
      await page.waitForTimeout(300);
      await page.locator('#essayer label[for="m1-sport-cycling"]').click();
      await page.locator('#essayer label[for="m1-sport-swimming"]').click();
      await page.locator('#essayer label[for="m1-rpg"]').click();
      await page.evaluate(() => document.querySelectorAll("#essayer a[data-m1-cta=record]").forEach((a) => a.addEventListener("click", (e) => e.preventDefault())));
      await page.locator('#essayer a[data-m1-cta=record][data-m1-for="swimming"]').click();
      await page.locator('#essayer a[data-m1-cta=record][data-m1-for="swimming"]').click();
      const events = await page.evaluate(() => (window.dataLayer || []).map((a) => [...a]).filter((a) => a[0] === "event" && String(a[1]).startsWith("m1_")));
      assert.deepEqual(events.map((e) => e[1]), expected);
      assert.ok(events.every((e) => e.length === 2), "no parameter: the name only");
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
}

// L9 (PUB-03): the four world links left the home page, whose adventure section shows one landscape and one link. The four worlds, their
// anchors and their illustrations are on /aventures-sportives: the same protections (no script needed, nothing loaded before it is near)
// are checked there, from the home page's link.
test("the four worlds are one link away from the home page, without JavaScript, and their illustrations load on approach", async () => {
  for (const javaScriptEnabled of [true, false]) {
    const context = await browser.newContext({ javaScriptEnabled, viewport:{ width:390, height:844 }, serviceWorkers:"block" });
    try {
      await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
      const page = await context.newPage();
      const scenes = new Set();
      page.on("response", r => {
        if (r.ok() && /\/renaissance\/[^/]+-xs\.webp$/.test(r.url())) scenes.add(r.url());
      });
      await page.goto(BASE + "/");
      const link = page.locator('#aventure a[href="/aventures-sportives"]');
      assert.equal(await link.count(), 1);
      if (javaScriptEnabled) assert.equal(scenes.size, 0, "the home page asks for none of the four illustrations");
      await link.click();
      await page.waitForURL(BASE + "/aventures-sportives");
      const images = page.locator(".pub-world img");
      assert.equal(await images.count(), 4);
      assert.deepEqual(await images.evaluateAll((l) => l.map((i) => i.loading)), Array(4).fill("lazy"));
      for (const image of await images.all()) await image.scrollIntoViewIfNeeded();
      for (let n=0; n<50 && scenes.size<4; n++) await page.waitForTimeout(50);
      assert.equal(scenes.size, 4);
      await page.goto(BASE + "/aventures-sportives#marees");
      const top = (await page.locator("#marees").boundingBox()).y;
      assert.ok(top >= 0 && top < 844, `the world asked for is in view (${top} px)`);
    } finally { await context.close(); }
  }
});

test("catalogue filters accents, recovers from no matches, and keeps sport URLs", async () => {
  const { page, context, errors } = await open(320);
  try {
    const scenes = [];
    page.on("response", r => {
      if (r.ok() && /\/image\/produit\/saisie(-petite)?\.webp$/.test(r.url())) scenes.push(r.url()); // L9 (PUB-04): the closing picture is the product
    });
    await page.goto(BASE + "/sports");
    const rows = page.locator(".catalog-family .pub-prose a:visible");
    assert.equal(await page.locator(".catalog-family .pub-prose a").count(),260);
    assert.equal(await rows.count(),20);
    assert.equal(scenes.length,0);
    const toggles = page.locator("[data-family-toggle]");
    await toggles.first().press("Enter");
    assert.equal(await toggles.first().getAttribute("aria-expanded"), "true");
    const expandedCount = await rows.count();
    assert.ok(expandedCount > 20);
    await page.fill("#catalog-q","velo");
    assert.ok(await rows.count()>0 && await rows.count()<260);
    await page.fill("#catalog-q","zzz-not-a-sport");
    assert.equal(await rows.count(),0);
    await page.locator('a[href^="#fam-"]').first().click();
    assert.equal(await rows.count(),expandedCount);
    for (let i=1;i<await toggles.count();i++) await toggles.nth(i).click();
    assert.equal(await rows.count(),260);
    await page.fill("#catalog-q","gravel");
    assert.equal(await rows.count(),1);
    assert.match(await rows.first().getAttribute("href"),/^\/onboarding\?sport=gravel/);
    await page.locator(".pub-final").scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>document.querySelector(".pub-final img").naturalWidth>0,null,{timeout:3500});
    assert.equal(scenes.length,1);
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
});

test("the complete sport catalogue works without JavaScript", async () => {
  const context = await browser.newContext({javaScriptEnabled:false, viewport:{width:390,height:844}, serviceWorkers:"block"});
  try {
    await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, r=>r.abort());
    const page = await context.newPage();
    await page.goto(BASE + "/sports");
    assert.equal(await page.locator(".catalog-family .pub-prose a:visible").count(),260);
    assert.equal(await page.locator("[data-family-toggle]:visible,#catalog-q:visible").count(),0);
    await page.locator('a[href="/onboarding?sport=gravel"]').click();
    assert.equal(new URL(page.url()).searchParams.get("sport"), "gravel");
  } finally { await context.close(); }
});
