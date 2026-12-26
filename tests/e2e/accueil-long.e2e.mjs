// F1 : l'Accueil avec 5 000 séances. Avant, chaque dessin figeait la page environ 350 ms sur un ordinateur, quatre ou cinq fois à
// l'ouverture, et près de deux secondes sur un téléphone lent : la comparaison relisait tout le carnet pour chacune des 52 semaines.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { connectedScript } from "../../tools/visual/fixture-connected.mjs";
import { profil } from "../../tools/visual/profils.mjs";
import { completer } from "./_completer.mjs";
const ROOT = new URL("../..", import.meta.url).pathname;
let server, browser, BASE;
before(async () => {
  const port = await new Promise((resolve) => { const probe = createServer(); probe.listen(0, () => { const p = probe.address().port; probe.close(() => resolve(p)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) { try { ready = (await fetch(BASE + "/")).ok; } catch { /* pas encore */ } if (!ready) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(ready);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

/** Cinq ans de carnet : les séances du profil régulier, répétées toutes les neuf heures environ, la dernière hier. */
function cinqAns(data) {
  const source = data.history;
  data.history = Array.from({ length: 5000 }, (_, i) => {
    const l = structuredClone(source[i % source.length]), id = `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, date = new Date(Date.now() - (24 + i * 8.7) * 3600000).toISOString();
    Object.assign(l, { id, client_event_id: id, date, created_at: date });
    Object.assign(l.details, { client_event_id: id, performedAt: date });
    return l;
  });
}

for (const width of [390, 1440]) test(`5 000 séances, ${width} pixels : aucun blocage de plus de 200 ms, à l'ouverture comme quand la page se redessine`, async () => {
  const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: "block", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce" });
  try {
    await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"));
    const data = profil("regulier", { flags: "production" });
    cinqAns(data);
    await context.route((url) => url.pathname === "/js/config.js", (route) => completer(route, connectedScript(data)));
    await context.addInitScript(() => {
      try { localStorage.setItem("titan_ga4_consent_v1", "denied"); } catch { /* sans stockage */ }
      window.__blocages = [];
      new PerformanceObserver((liste) => { for (const e of liste.getEntries()) window.__blocages.push(Math.round(e.duration)); }).observe({ type: "longtask", buffered: true });
    });
    const page = await context.newPage(), erreurs = [];
    page.on("pageerror", (e) => erreurs.push(e.message));
    await page.goto(`${BASE}/aujourdhui`, { waitUntil: "load" });
    await page.waitForFunction(() => window.state?.history?.length === 5000 && document.querySelector("#qg[data-pret]")?.getAttribute("aria-busy") === "false" && document.querySelector('[data-partie="crete"]')?.firstElementChild);
    const dessins = await page.evaluate(async () => {
      const image = () => new Promise((suite) => requestAnimationFrame(() => setTimeout(suite, 0))), A = window.TitanAccueil, sommets = A.sommets;
      let n = 0;
      A.sommets = (...a) => { n++; return sommets(...a); };
      for (let i = 0; i < 5; i++) { dispatchEvent(new CustomEvent("titan:history-updated")); await image(); await image(); }
      A.sommets = sommets;
      return n;
    });
    assert.ok(dessins >= 5, `la page s'est redessinée ${dessins} fois`);
    const blocages = await page.evaluate(() => window.__blocages);
    assert.ok(Math.max(0, ...blocages) <= 200, `blocages en ms : ${blocages.join(", ")}`);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
