// M1 — the visitor journeys, measured the same way before and after: built site (dist/), Chromium without head, every request outside
// 127.0.0.1 cut (no Supabase: a visitor without account), French locale, fresh browser per journey (cold visitor), consent banner left
// as a first visit sees it unless the journey says otherwise. Writes JPEG first views and a JSON report to the directory given.
// Usage: node tools/build-public.mjs && node tools/v2/m1-journeys.mjs docs/v2/marketing/captures/apres
// Nothing here is a human test: it counts actions, reads what is on screen and in the first view, and records timings on this machine.
import { mkdirSync, writeFileSync } from "node:fs";
import { spawn, execSync } from "node:child_process";
import { createServer } from "node:net";
import { chromium } from "playwright";

const ROOT = new URL("../..", import.meta.url).pathname;
const OUT = process.argv[2] || "docs/v2/marketing/captures/run";
mkdirSync(OUT, { recursive: true });
const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
const BASE = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
for (let i = 0; i < 80; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
let sha = "unknown";
try { sha = execSync("git rev-parse HEAD", { cwd: ROOT }).toString().trim(); } catch {}
const report = { sha, date: new Date().toISOString(), base: "dist/ local, réseau externe coupé, aucun compte", journeys: [] };

async function open(width, { consent = "first-visit" } = {}) {
  const context = await browser.newContext({ viewport: { width, height: width > 900 ? 900 : 844 }, serviceWorkers: "block", locale: "fr-FR" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  if (consent !== "first-visit") await context.addInitScript((c) => { try { localStorage.setItem("titan_ga4_consent_v1", c); } catch {} }, consent);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(8000);
  return { context, page, errors };
}
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 70 });
// What the first view says and offers: headings, links and buttons whose box starts inside the viewport.
const firstView = (page) => page.evaluate(() => {
  const inView = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const text = (el) => el.innerText.replace(/\s+/g, " ").trim();
  return {
    h1: [...document.querySelectorAll("h1")].map(text),
    headings: [...document.querySelectorAll("h2,h3")].filter(inView).map(text).slice(0, 8),
    actions: [...document.querySelectorAll("a[href],button")].filter(inView).map((el) => ({ text: text(el).slice(0, 60), href: el.getAttribute("href") })).filter((a) => a.text).slice(0, 16),
    preview: !!document.querySelector("#essayer"),
    previewInView: !!document.querySelector("#essayer") && inView(document.querySelector("#essayer")),
    discoveryNoticeInView: [...document.querySelectorAll(".ob-guest,[data-discovery-status]")].some(inView),
    consentBannerInView: [...document.querySelectorAll(".titan-ga4-banner,[class*=consent],[id*=consent],[aria-label*=Statistiques]")].some(inView),
    overflow: document.documentElement.scrollWidth > innerWidth,
  };
});
const timed = async (fn) => { const t = Date.now(); const r = await fn(); return { ms: Date.now() - t, r }; };

async function journey(id, title, width, run, opts) {
  const { context, page, errors } = await open(width, opts);
  const entry = { id, title, width, steps: [], errors };
  try { await run(page, entry); entry.ok = true; } catch (e) { entry.ok = false; entry.failure = e.message.split("\n")[0]; }
  finally { await context.close(); }
  report.journeys.push(entry);
  console.log(`${entry.ok ? "ok " : "KO "} ${id} @${width} ${entry.failure || ""}`);
}

for (const width of [390, 1440]) {
  // J1 — cold visitor, home page, first view (what a 5-second look can catch) and page weight.
  await journey("J1", "Visiteur froid : première vue de l’accueil", width, async (page, e) => {
    const res = [];
    page.on("response", (r) => res.push(r));
    const { ms } = await timed(() => page.goto(BASE + "/", { waitUntil: "load" }));
    await page.waitForTimeout(600);
    await shot(page, `J1-accueil-${width}`);
    const perf = await page.evaluate(() => new Promise((ok) => {
      let lcp = 0, cls = 0;
      new PerformanceObserver((l) => { for (const x of l.getEntries()) lcp = Math.max(lcp, x.startTime); }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((l) => { for (const x of l.getEntries()) if (!x.hadRecentInput) cls += x.value; }).observe({ type: "layout-shift", buffered: true });
      setTimeout(() => ok({ lcp: Math.round(lcp), cls: Math.round(cls * 1000) / 1000, scripts: [...document.scripts].filter((s) => s.src).map((s) => new URL(s.src).pathname), htmlBytes: document.documentElement.outerHTML.length }), 300);
    }));
    let bytes = 0;
    for (const r of res) { try { bytes += (await r.body()).length; } catch {} }
    e.steps.push({ step: "home", loadMs: ms, requests: res.length, bytes, ...perf, first: await firstView(page) });
    e.steps.push({ step: "onboarding-links", count: await page.locator('a[href^="/onboarding"]').count() });
  });

  // J2 — the primary call to action: what the visitor gets one touch later, and whether they are told this is discovery without account.
  await journey("J2", "Accueil → « Commencer » → premier écran", width, async (page, e) => {
    await page.goto(BASE + "/");
    await Promise.all([page.waitForURL("**/onboarding**"), page.locator(".pub-hero .pub-cta a").first().click()]);
    await page.getByRole("heading", { level: 1 }).waitFor();
    await page.waitForTimeout(400);
    await shot(page, `J2-commencer-${width}`);
    e.steps.push({ step: "onboarding", url: page.url().replace(BASE, ""), first: await firstView(page) });
  });

  // J3 — trying before giving anything: the example on the home page (if any), a sport chosen, the example read, the real action offered.
  await journey("J3", "Essayer un exemple sans compte", width, async (page, e) => {
    await page.goto(BASE + "/");
    const has = await page.locator("#essayer").count();
    e.steps.push({ step: "preview-present", present: has > 0 });
    if (!has) return;
    const { ms } = await timed(async () => {
      await page.locator('#essayer label[for="m1-sport-cycling"]').click();
      await page.locator('#essayer label[for="m1-effort-8"]').click();
    });
    await page.locator("#essayer").scrollIntoViewIfNeeded();
    await shot(page, `J3-exemple-${width}`);
    const read = await page.evaluate(() => {
      const visible = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).display !== "none";
      const sports = [...document.querySelectorAll("#essayer .m1-card-head h3 [data-m1-for]")].filter(visible);
      const cta = [...document.querySelectorAll("#essayer a[data-m1-cta=record]")].filter(visible)[0];
      return { panels: sports.map((p) => p.dataset.m1For), label: document.querySelector("#essayer [data-m1-label]")?.innerText.trim(), cta: cta && { text: cta.innerText.trim(), href: cta.getAttribute("href") },
        xpVisible: [...document.querySelectorAll("#essayer [data-m1-xp] > span")].filter(visible).map((x) => x.innerText.trim()) };
    });
    e.steps.push({ step: "preview", actionsMs: ms, actions: 2, ...read });
    await page.locator("#essayer label[for=m1-rpg]").click();
    const rpg = await page.evaluate(() => [...document.querySelectorAll("#essayer [data-m1-xp] > span")].filter((x) => x.getClientRects().length).map((x) => x.innerText.trim()));
    e.steps.push({ step: "rpg-layer", xpVisible: rpg });
    await shot(page, `J3-exemple-aventure-${width}`);
    // The example saved nothing: no account, no session, no storage written by the example.
    e.steps.push({ step: "nothing-stored", localStorageKeys: await page.evaluate(() => Object.keys(localStorage).filter((k) => !k.startsWith("titan_ga4"))) });
  });

  // J4 — search entry for one sport: does the intent survive the click?
  await journey("J4", "Entrée SEO vélo → « Commencer »", width, async (page, e) => {
    await page.goto(BASE + "/suivi-velo");
    const cta = page.locator("main .pub-cta a.asc-btn-primary").first();
    const href = await cta.getAttribute("href");
    await Promise.all([page.waitForURL("**/onboarding**"), cta.click()]);
    await page.getByRole("heading", { level: 1 }).waitFor();
    await page.waitForTimeout(300);
    await shot(page, `J4-velo-${width}`);
    const firstChip = await page.locator(".ob-start [data-intent-sport] a, .ob-start .seance-chip").first().getAttribute("href").catch(() => null);
    e.steps.push({ step: "sport-intent", ctaHref: href, url: page.url().replace(BASE, ""), firstChip, highlighted: await page.locator("[data-intent-sport]").count(), first: await firstView(page) });
  });

  // J5 — a real session without account, from the home page to a saved local session, then what the QG and the account offers say.
  await journey("J5", "Première vraie séance sans compte puis proposition de compte", width, async (page, e) => {
    const t0 = Date.now();
    let actions = 0;
    await page.goto(BASE + "/");
    await Promise.all([page.waitForURL("**/onboarding**"), page.locator(".pub-hero .pub-cta a").first().click()]); actions++;
    await Promise.all([page.waitForURL("**/training?sport=running"), page.locator('.ob-start a.seance-chip[href="/training?sport=running"]').click()]); actions++;
    await page.waitForFunction(() => window.TitanQueue && window.TitanAdventure?.status === "ready");
    await page.locator('[data-k="distance"]').fill("5"); actions++;
    await page.locator('[data-k="durM"]').fill("30"); actions++;
    await page.locator('[data-act="save"]').click(); actions++;
    await page.locator("[data-test='resultat'][open]").waitFor();
    e.steps.push({ step: "first-real-session", actions, msOnThisMachine: Date.now() - t0, sheet: (await page.locator("[data-test='resultat'][open]").innerText()).replace(/\s+/g, " ").slice(0, 400) });
    await shot(page, `J5-seance-${width}`);
    await page.goto(BASE + "/aujourdhui");
    await page.locator(".qg-guest").first().waitFor();
    const signup = await page.locator('.qg-guest a[href^="/login"]').first().getAttribute("href");
    e.steps.push({ step: "qg-guest", text: (await page.locator(".qg-guest").first().innerText()).replace(/\s+/g, " "), signupHref: signup });
    await shot(page, `J5-qg-${width}`);
    await page.goto(BASE + "/profile#compte");
    await page.locator("#compte").waitFor();
    e.steps.push({ step: "guest-account", eraseAction: await page.locator("[data-guest-erase]").count(), text: (await page.locator("#compte").innerText()).replace(/\s+/g, " ").slice(0, 500) });
  }, { consent: "denied" });

  // J6 — someone who already has an account: is the way in direct, from the home page and from the first screen?
  await journey("J6", "Compte existant : accès direct à la connexion", width, async (page, e) => {
    await page.goto(BASE + "/");
    const fromHome = await page.locator('header a[href="/login"], .pub-menu a[href="/login"]').count();
    await page.goto(BASE + "/onboarding");
    await page.getByRole("heading", { level: 1 }).waitFor();
    e.steps.push({ step: "login-links", fromHomeHeader: fromHome, fromFirstScreen: await page.locator('a[href^="/login"]').count() });
    await page.goto(BASE + "/login?mode=signup&next=%2Faujourdhui");
    await page.locator("#auth-form").waitFor();
    e.steps.push({ step: "signup-form", fields: await page.locator("#auth-form input:not([type=checkbox])").count(), checkboxes: await page.locator("#auth-form input[type=checkbox]").count(), precheckedOptIns: await page.locator("#auth-form input[type=checkbox]:checked").count(), guestButton: await page.locator("[data-guest]").count() });
    await shot(page, `J6-inscription-${width}`);
  }, { consent: "denied" });
}

writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
await browser.close();
server.kill();
console.log(`report: ${OUT}/report.json (${report.journeys.filter((j) => j.ok).length}/${report.journeys.length} parcours aboutis)`);
