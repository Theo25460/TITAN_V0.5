/* Un appareil neuf : le compte a des mois de séances, et rien n'en est encore ici. La lecture du journal attend, échoue ou répond selon
   window.journal.etat ; « etatsVus » note tout ce que le hameau, le personnage ou le carnet de trouvailles a montré, même un instant. */
export const JOURNAL = `;(() => { const c = window.titanClient, from = c.from.bind(c), j = window.journal = { etat: localStorage.getItem("essai_journal") || "", suites: [], mettre(e) { j.etat = e; if (e !== "attend") j.suites.splice(0).forEach((f) => f()); } };
  c.from = (table) => { const b = from(table); if (table !== "training_logs") return b; const then = b.then;
    b.then = (ok, ko) => new Promise((f) => (j.etat === "attend" ? j.suites.push(f) : f())).then(() => (j.etat === "panne" ? { data: null, error: { message: "TypeError: Failed to fetch" } } : new Promise((f, r) => then(f, r)))).then(ok, ko); return b; };
  window.etatsVus = []; new MutationObserver(() => { for (const x of document.querySelectorAll(".ha-image[data-etat], .pn-figure[data-rang], .tr-page[data-total]")) { const e = x.dataset.etat || x.dataset.rang || x.dataset.total; if (!window.etatsVus.includes(e)) window.etatsVus.push(e); } }).observe(document, { subtree: true, childList: true, attributes: true }); })();`;
/** f : la page déjà ouverte avec « ajout: JOURNAL ». Tout ce que l'appareil a retenu s'en va, le processeur est ralenti, puis l'écran s'ouvre.
    journal : "attend", "panne" ou "" (répond). */
export async function vider(f, journal, chemin) {
  await f.page.evaluate((e) => { localStorage.setItem("essai_journal", e); Object.keys(localStorage).filter((k) => /^titan_(hameau|personnage|trouvailles)_v1:/.test(k)).forEach((k) => localStorage.removeItem(k)); }, journal);
  const bases = await f.page.evaluate(async () => (await indexedDB.databases()).map((b) => b.name));
  await f.context.addInitScript((noms) => { if (sessionStorage.getItem("essai_neuf")) return; sessionStorage.setItem("essai_neuf", "1"); noms.forEach((n) => indexedDB.deleteDatabase(n)); }, bases);
  await (await f.context.newCDPSession(f.page)).send("Emulation.setCPUThrottlingRate", { rate: 6 });
  await f.page.goto(new URL(chemin, f.page.url()).href);
  return f;
}
/** La fin d'une séance est ouverte ; le journal se relit (page ouverte avec « ajout: JOURNAL », qui répond). Rend ce que « lire » voit dans la page avant,
    pendant (le journal en mémoire est alors vide, et l'écran se redessine) et après. La séance notée rejoint le journal du serveur simulé. */
export async function pendantUneRelecture(page, lire) {
  const vu = [await page.evaluate(lire)];
  await page.evaluate(() => { { const S = window.__connected.logs; S.unshift(...structuredClone(window.state.history.filter((l) => !S.some((x) => x.id === l.id)))); } window.journal.mettre("attend"); window.relu = window.syncWithSupabase().then(() => true); });
  await page.waitForFunction(() => window.journal.suites.length && !window.state.history.length);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("titan:adventure-updated")));
  vu.push(await page.evaluate(lire));
  await page.evaluate(() => { window.journal.mettre(""); return window.relu; });
  vu.push(await page.evaluate(lire));
  return vu;
}
