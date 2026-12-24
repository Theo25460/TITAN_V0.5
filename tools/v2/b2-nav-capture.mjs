// B2: navigation A (screens.nav_b1) on and off, « Toutes les fonctions » and the QG doors, captured in a real browser (guest, offline).
// Usage: pnpm run build && PW_CHROMIUM=/opt/pw-browsers/chromium node tools/v2/b2-nav-capture.mjs
import { chromium } from "playwright";
import { spawn } from "node:child_process";
const ROOT = new URL("../..", import.meta.url).pathname.replace(/\/$/, "");
const OUT = ROOT + "/docs/v2/b2/web";
const port = 8765;
const server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
await new Promise(r => setTimeout(r, 800));
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
const res = {};
for (const [flag, tag] of [[true, "navA"], [false, "navOff"]]) for (const width of [390, 1440]) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, serviceWorkers: "block" });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort("internetdisconnected"));
  await ctx.addInitScript((flag) => { localStorage.setItem("titan_flags_v1:anon", JSON.stringify({ at: Date.now(), flags: { "screens.nav_b1": flag } })); localStorage.setItem("titan_ga4_consent_v1", "denied"); }, flag);
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", e => errors.push(String(e)));
  await page.clock.setFixedTime(new Date("2026-11-30T09:00:00Z"));
  for (const path of ["/aujourdhui", "/journal", "/fonctions"]) {
    await page.goto(`http://127.0.0.1:${port}${path}`);
    await page.waitForTimeout(1500);
    const tabs = await page.$$eval(".asc-tabbar a", as => as.map(a => a.textContent.trim() + (a.getAttribute("aria-current") ? "*" : "")));
    const rail = await page.$$eval(".asc-rail a", as => as.map(a => a.textContent.trim().slice(0, 30)));
    res[`${tag}-${width}-${path}`] = { tabs, rail: width > 1000 ? rail : undefined, errors: [...errors] };
    const name = path.slice(1);
    await page.screenshot({ path: `${OUT}/b1nav-${name}-${tag}-${width}.jpg`, type: "jpeg", quality: 70 });
  }
  if (flag) {
    await page.fill("#fn-q", "boutique");
    await page.waitForTimeout(200);
    res[`search-${width}`] = await page.$$eval(".fn-link .asc-row-title", e => e.map(x => x.textContent));
    await page.screenshot({ path: `${OUT}/b1nav-fonctions-boutique-${width}.jpg`, type: "jpeg", quality: 70 });
    await page.fill("#fn-q", "xyzzy");
    res[`empty-${width}`] = await page.textContent("#fn-count");
    await page.fill("#fn-q", "");
    for (const id of ["records", "atelier", "pas", "journal"]) await page.click(`[data-pin="${id}"]`).catch(() => {});
    res[`notice-${width}`] = await page.textContent("#fn-count");
    await page.goto(`http://127.0.0.1:${port}/aujourdhui`);
    await page.waitForTimeout(1500);
    res[`accueil-${width}`] = await page.$$eval("#qg .lig .t-ligne", e => e.map(x => x.textContent));
    await page.keyboard.press("/");
    await page.waitForTimeout(800);
    res[`slash-${width}`] = page.url();
  }
  await ctx.close();
}
console.log(JSON.stringify(res, null, 1));
await browser.close(); server.kill();
