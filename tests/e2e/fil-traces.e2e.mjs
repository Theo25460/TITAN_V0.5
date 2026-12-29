// F41 : les tracés que des amis ont choisi de montrer, dans le Fil (js/app/fil-continu.js). Demandés à part, juste avant que les partages arrivent à
// l'écran ; ils arrivent avec les mots et ne poussent rien. Leur auteur les retire quand il veut. Réseau coupé, serveur simulé qui a de la mémoire.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, envoye, fautes, fermee, nombre, servi } from "./_communaute.mjs";
import { TROIS_AMIS, commune, partages } from "./_commune.mjs";
demarrer();

const id = (n) => `99999999-0000-4000-8000-${String(n).padStart(12, "0")}`;
const LIGNE = { v: 1, w: 1000, h: 500, lines: [[0, 500, 400, 120, 1000, 0], [620, 480, 900, 300]] };
const [ami, sien] = partages();
/** Le premier est à moi, les autres à un ami ; un sur deux montre son tracé. */
const moments = (n) => Array.from({ length: n }, (_, i) => ({ ...(i ? ami : { ...sien, sport: "running" }), id: id(i), title: "Course à pied", detail: "9,6 km en 48 min", replies: [], created_at: new Date(Date.now() - (i + 1) * 3600000).toISOString() }));
const montres = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [id(i), LIGNE]).filter((_, i) => i % 2 === 0));
/** Dans la page : le serveur des tracés, et ce qui bouge. window.tracesDe se change en cours de route ; une réponse retenue part avec window.lacher(). */
async function poser(context, { traces, absent = false, retenir = false }) {
  await context.addInitScript(({ traces, absent, retenir }) => {
    window.tracesDe = traces; window.vusSans = [];
    const attendre = retenir ? new Promise((ok) => { window.lacher = ok; }) : null;
    const pose = () => Object.assign(window.reponses, {
      titan_moment_traces_v1: async ({ p_ids }) => { if (absent) throw Object.assign(new Error("Could not find the function"), { code: "PGRST202" }); await attendre; return Object.fromEntries(p_ids.filter((i) => window.tracesDe[i]).map((i) => [i, window.tracesDe[i]])); },
      titan_moment_trace_remove_v1: ({ p_moment }) => { const la = Boolean(window.tracesDe[p_moment]); delete window.tracesDe[p_moment]; return la; },
    });
    if (window.reponses) pose(); else { let r; Object.defineProperty(window, "reponses", { configurable: true, get: () => r, set: (x) => { r = x; pose(); } }); }
    // Un partage qui a un tracé mais s'est montré sans lui : l'image serait arrivée après, et aurait poussé la suite.
    new MutationObserver(() => { for (const a of document.querySelectorAll(".cm-fil > [data-partage]")) if (window.tracesDe[a.dataset.partage] && !a.querySelector('[data-image="trace"]')) window.vusSans.push(a.dataset.partage); }).observe(document, { childList: true, subtree: true });
  }, { traces, absent, retenir });
}
const ouvrir = async (n = 3, { traces = montres(n), drapeau = true, absent, retenir, width = 390, height = 844, ...plus } = {}) => {
  const fichiers = [];
  const f = await commune("/journal", { amis: TROIS_AMIS.map((x) => ({ ...x, week_days: null, last_active: null })), drapeaux: { "screens.traces_amis": drapeau }, modele: { moments: moments(n), outings: [], parPage: 10 }, width, height, ...plus });
  await poser(f.context, { traces, absent, retenir });
  f.page.on("request", (r) => { if (/traces?-amis/.test(r.url())) fichiers.push(new URL(r.url()).pathname); });
  await f.page.goto(new URL("/social", f.page.url()).href, { waitUntil: "load" });
  await f.page.waitForFunction(() => document.querySelector("[data-partage]"));
  return { ...f, fichiers, un: (i) => f.page.locator(`[data-partage="${id(i)}"]`), trait: (i) => f.page.locator(`[data-partage="${id(i)}"] [data-image="trace"] path`).last() };
};
const finir = async (f) => { assert.deepEqual(f.erreurs, []); await f.context.close(); };
const demandes = (page) => nombre(page, "^titan_moment_traces_v1$");

test("TRA-01 : le tracé arrive avec les mots, en une demande ; un partage sans tracé garde sa forme d'avant", async () => {
  for (const width of [390, 1440]) {
    const f = await ouvrir(4, { width });
    await f.trait(0).waitFor();
    assert.match(await f.trait(0).getAttribute("d"), /^M[\d.]+ [\d.]+L.*M/, "les deux morceaux de la ligne");
    assert.equal(await f.un(1).locator(".im").count(), 0);
    assert.equal(await f.un(0).getByRole("img", { name: "La forme du parcours" }).count(), 1);
    assert.match(await f.un(0).innerText(), /9,6\s*km[\s\S]*Distance[\s\S]*48\s*min[\s\S]*Durée/);
    assert.deepEqual(await f.page.evaluate(() => window.vusSans), [], "aucun partage ne s'est montré sans son tracé, puis avec");
    const p = await envoye(f.page, "titan_moment_traces_v1");
    assert.ok(p.p_ids.length >= 3 && p.p_ids.length <= 5, "seulement ce qui se montre");
    assert.equal(await demandes(f.page), 1);
    assert.ok(await f.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "rien ne déborde");
    assert.deepEqual(await fautes(f.page), []);
    await finir(f);
  }
});

test("TRA-02 : la suite du Fil arrive avec ses tracés, demandés d'avance, sans saut", async () => {
  const f = await ouvrir(24), { page } = f;
  await page.mouse.move(180, 400);
  for (let i = 0; i < 80 && await page.locator('[data-fil-pied="fin"]').count() === 0; i++) { await page.mouse.wheel(0, 600); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); }
  await page.locator('[data-fil-pied="fin"]').waitFor();
  assert.equal(await page.locator('[data-image="trace"]').count(), 12);
  assert.deepEqual(await page.evaluate(() => window.vusSans), []);
  const vus = await page.evaluate(() => window.appels.filter(([n]) => n === "titan_moment_traces_v1").flatMap(([, p]) => p.p_ids));
  assert.equal(new Set(vus).size, vus.length, "chaque partage se demande une fois");
  assert.equal(vus.length, 24);
  await finir(f);
});

test("TRA-03 : l'auteur retire son tracé ; le partage reste", async () => {
  const f = await ouvrir(3), { page } = f;
  await f.trait(0).waitFor();
  await f.un(0).locator(".cm-qui").click();
  const feuille = page.getByRole("dialog", { name: "Ton partage" });
  assert.deepEqual(await fautes(page), []);
  await feuille.getByRole("button", { name: "Retirer le tracé" }).click();
  assert.deepEqual(await envoye(page, "titan_moment_trace_remove_v1"), { p_moment: id(0) });
  await page.getByText("Tracé retiré. Ton partage reste.").waitFor();
  await fermee(page);
  assert.equal(await f.un(0).locator('[data-image="trace"]').count(), 0);
  assert.match(await f.un(0).innerText(), /Course à pied/);
  await f.trait(2).waitFor();
  // Plus rien à retirer : la feuille ne le propose plus.
  await f.un(0).locator(".cm-qui").click();
  await feuille.getByRole("button", { name: "Supprimer ce partage" }).waitFor();
  assert.equal(await feuille.getByRole("button", { name: "Retirer le tracé" }).count(), 0);
  await finir(f);
});

test("TRA-04 : un tracé retiré par son ami disparaît à la relecture suivante", async () => {
  const f = await ouvrir(3), { page } = f;
  await f.trait(2).waitFor();
  await page.evaluate((i) => { delete window.tracesDe[i]; window.TitanCommunaute.dessiner(); }, id(2));
  assert.equal(await demandes(page), 1, "tout de suite après, rien ne se redemande");
  await page.evaluate(() => { const la = Date.now; Date.now = () => la() + 6 * 60000; window.TitanCommunaute.dessiner(); });
  await page.waitForFunction((i) => !document.querySelector(`[data-partage="${i}"] [data-image="trace"]`), id(2));
  assert.equal(await f.un(0).locator('[data-image="trace"]').count(), 1);
  await finir(f);
});

test("TRA-05 : drapeau fermé, aucun fichier, aucune demande, aucun geste de plus", async () => {
  const f = await ouvrir(3, { drapeau: false });
  await f.page.waitForFunction(() => document.querySelector("[data-fil-pied]"));
  assert.deepEqual(f.fichiers, []);
  assert.equal(await demandes(f.page), 0);
  assert.equal(await f.page.locator('[data-image="trace"]').count(), 0);
  await f.un(0).locator(".cm-qui").click();
  await f.page.getByRole("button", { name: "Supprimer ce partage" }).waitFor();
  assert.equal(await f.page.getByRole("button", { name: "Retirer le tracé" }).count(), 0);
  await finir(f);
});

test("TRA-06 : serveur sans la migration, ou trop lent : le Fil se lit quand même", async () => {
  const sans = await ouvrir(3, { absent: true });
  await sans.un(2).waitFor();
  assert.equal(await sans.page.locator('[data-image="trace"]').count(), 0);
  assert.equal(await demandes(sans.page), 1, "une demande, puis plus rien");
  await finir(sans);
  const lent = await ouvrir(3, { retenir: true });
  await lent.un(2).waitFor(); // les mots n'attendent pas la réponse
  assert.equal(await lent.page.locator('[data-image="trace"]').count(), 0);
  await lent.page.evaluate(() => window.lacher());
  await lent.trait(2).waitFor();
  await finir(lent);
});

test("TRA-07 : le Fil d'avant, sans la Cordée commune, montre et retire de la même façon", async () => {
  const f = await servi("/journal", { drapeaux: { "screens.traces_amis": true, "screens.cordee_commune": false }, donnees: {}, serveur: () => { window.reponses = {}; }, changer: (d) => { d.rpc.titan_social_overview.moments = moments(3); } });
  await poser(f.context, { traces: montres(3) });
  await f.page.goto(new URL("/social", f.page.url()).href, { waitUntil: "load" });
  await f.page.locator(`[data-partage="${id(0)}"] [data-image="trace"]`).waitFor();
  assert.deepEqual(await f.page.evaluate(() => window.vusSans), []);
  await f.page.locator(`[data-partage="${id(0)}"] .cm-qui`).click();
  await f.page.getByRole("button", { name: "Retirer le tracé" }).click();
  await f.page.waitForFunction((i) => !document.querySelector(`[data-partage="${i}"] [data-image="trace"]`), id(0));
  assert.equal(await f.page.locator(`[data-partage="${id(0)}"]`).count(), 1);
  assert.deepEqual(f.erreurs, []); await f.context.close();
});
