// Pilote d’exploration : garde un navigateur ouvert et obéit à des gestes (toucher un texte visible, défiler, saisir, revenir).
// node docs/human-design-iii/outils/piloter.mjs <dossier de sortie>, puis envoyer des gestes en JSON sur http://127.0.0.1:4200.
// Exemple : [{"s":"a","open":{"base":"http://127.0.0.1:4173","connected":true,"path":"/aujourdhui"}},{"s":"a","tap":"Séance"}]
import { dirname, join } from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
import { createServer } from "node:http"; import { createRequire } from "node:module"; import { mkdirSync, appendFileSync, existsSync } from "node:fs";
const RACINE = join(dirname(fileURLToPath(import.meta.url)), "../../.."); const require = createRequire(join(RACINE, "package.json")); const { chromium } = require("playwright");
const { buildConnectedData, connectedScript } = await import(pathToFileURL(join(RACINE, "tools/visual/fixture-connected.mjs")).href);
const OUT = process.argv[2]; mkdirSync(OUT, { recursive: true });
const FLAGS = {}; for (const k of "ads.android ads.android.interstitial auth.google screens.activityhub screens.buddy screens.clubs screens.coachanalysis screens.coachcalendar screens.coachexport screens.coachtools screens.coachworkspace screens.commonquest screens.consultations screens.cordee screens.digest screens.duels screens.factions screens.friendlinks screens.garmin screens.gpxterrain screens.intents screens.live screens.pantheon screens.ranking screens.routes screens.seasons screens.worldgoal".split(" ")) FLAGS[k] = true;
const browser = await chromium.launch(existsSync("/opt/pw-browsers/chromium") ? { executablePath: "/opt/pw-browsers/chromium" } : {}); const S = {};
async function open(name, o) {
  const w = o.w || 390, h = o.h || 844; const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 900, isMobile: w < 900, locale: "fr-FR", timezoneId: "Europe/Paris", serviceWorkers: "block" });
  const host = new URL(o.base).host; let data = null; if (o.connected) { data = buildConnectedData({ live: true }); Object.assign(data.flags, FLAGS); Object.assign(data.rpc.titan_feature_flags_v1.flags, FLAGS); if (o.patch) eval(o.patch)(data); }
  const blocked = new Set();
  await ctx.route(u => u.host !== host, r => { const u = new URL(r.request().url()); if (/titan_feature_flags_v1$/.test(u.pathname)) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ flags: FLAGS, version: 2 }) }); blocked.add(u.host + u.pathname); return r.abort("internetdisconnected"); });
  if (data) await ctx.route(u => u.host === host && /\/js\/config\.js$/.test(u.pathname), async r => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()) + connectedScript(data) }); });
  const page = await ctx.newPage(); const s = S[name] = { ctx, page, n: 0, taps: 0, touch: w < 900, base: o.base, dialogs: [], blocked, errors: [] };
  page.on("dialog", d => { s.dialogs.push(d.type() + ": " + d.message()); d.accept().catch(() => {}); }); ctx.on("page", p => { if (p !== s.page) { s.popup = p.url(); } }); page.on("pageerror", e => s.errors.push(e.message.slice(0, 160)));
  await page.goto(o.base + (o.path || "/"), { waitUntil: "load" }); await page.waitForTimeout(1500); return s;
}
async function view(s, note, full) {
  const p = s.page; await p.waitForTimeout(700); const file = join(OUT, `${s.name}-${String(++s.n).padStart(2, "0")}.png`); await p.screenshot({ path: file, fullPage: !!full });
  const info = await p.evaluate(() => { const vh = innerHeight, vis = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 2 && r.height > 2 && c.visibility !== "hidden" && c.display !== "none" && r.bottom > 0 && r.top < vh && !e.closest("[inert]"); };
    const names = [...document.querySelectorAll("a,button,summary,input,select,textarea,[role=button],[role=tab]")].filter(vis).map(e => (e.tagName[0] === "A" ? "→" : e.tagName === "SUMMARY" ? "▾" : /INPUT|SELECT|TEXTAREA/.test(e.tagName) ? "✎" : "•") + (e.getAttribute("aria-label") || e.innerText || e.placeholder || e.name || e.id || "").trim().replace(/\s+/g, " ").slice(0, 48));
    return { url: location.pathname + location.search + location.hash, y: Math.round(scrollY), H: document.documentElement.scrollHeight, title: document.title, controls: names }; });
  const r = { note, file, taps: s.taps, ...info, dialogs: s.dialogs.splice(0), popup: s.popup, errors: s.errors.splice(0) }; s.popup = undefined; appendFileSync(join(OUT, "trace.jsonl"), JSON.stringify({ session: s.name, ...r }) + "\n"); return r;
}
async function act(c) {
  if (c.open) { const s = await open(c.s, c.open); s.name = c.s; return view(s, "ouverture"); }
  const s = S[c.s]; if (!s) return { error: "session inconnue" }; const p = s.page; let err;
  try {
    if (c.tap) { s.taps++; let l = p.locator("a:visible,button:visible,summary:visible,[role=button]:visible,[role=tab]:visible,label:visible,[role=radio]:visible,[role=option]:visible,[tabindex='0']:visible").filter({ hasText: c.exact ? new RegExp("^\\s*" + c.tap.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*$") : c.tap }); if (!(await l.count())) l = p.getByLabel(c.tap).locator("visible=true"); if (!(await l.count())) l = p.getByText(c.tap).locator("visible=true"); await l.nth(c.nth || 0)[s.touch ? "tap" : "click"]({ timeout: 4000 }); }
    if (c.sel) { s.taps++; await p.locator(c.sel).nth(c.nth || 0)[s.touch ? "tap" : "click"]({ timeout: 4000 }); }
    if (c.fill) { s.taps++; await p.locator(c.fill[0]).nth(c.nth || 0).fill(c.fill[1], { timeout: 4000 }); }
    if (c.scroll) { await p.mouse.move(150, 400); await p.evaluate(y => window.scrollBy(0, y), c.scroll); }
    if (c.key) await p.keyboard.press(c.key); if (c.back) { s.taps++; await p.goBack({ timeout: 8000 }); }
    if (c.eval) { const v = await p.evaluate(c.eval); return { eval: v }; }
    await p.waitForLoadState("load").catch(() => {}); await p.waitForTimeout(c.wait || 500);
  } catch (e) { err = e.message.split("\n").slice(0, 3).join(" | "); }
  return { err, ...(await view(s, c.note, c.full)) };
}
createServer((q, r) => { let b = ""; q.on("data", d => b += d).on("end", async () => { let out; try { const cs = JSON.parse(b); const list = Array.isArray(cs) ? cs : [cs]; const res = []; for (const c of list) res.push(await act(c)); out = res; } catch (e) { out = { error: String(e.message || e) }; } r.end(JSON.stringify(out, null, 1)); }); }).listen(4200, "127.0.0.1");
