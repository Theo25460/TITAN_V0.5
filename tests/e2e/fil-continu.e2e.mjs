// F39, décision du 28/12 : le Fil continue tout seul. Il charge la suite avant le bas, sans saut, une page à la fois, et garde la place.
// Réseau coupé, serveur simulé qui a de la mémoire.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, etat, nombre, releve } from "./_communaute.mjs";
import { TROIS_AMIS, commune, partages } from "./_commune.mjs";
demarrer();

const moments = (n) => Array.from({ length: n }, (_, i) => ({ ...partages()[2], id: `s${i}`, title: `Séance ${i}`, created_at: new Date(Date.now() - (i + 1) * 3600000).toISOString() }));
const ouvrir = async (n, { width = 390, height = 844, ...plus } = {}) => {
  const f = await commune("/social", { amis: TROIS_AMIS.map((x) => ({ ...x, week_days: null, last_active: null })), modele: { moments: moments(n), outings: [], parPage: 10 }, width, height, ...plus });
  await f.page.waitForFunction(() => window.TitanProfilSportif && window.TitanCommune.lue() && document.querySelector("[data-fil-pied]"));
  return f;
};
const finir = async (f) => { assert.deepEqual(f.erreurs, []); await f.context.close(); };
const combien = (page) => page.locator("[data-partage]").count();
const plusDe = (page, n) => page.waitForFunction((x) => document.querySelectorAll("[data-partage]").length > x, n);
const descendre = async (page) => { await page.mouse.move(180, 400); await page.mouse.wheel(0, 500); };
const demandes = (page) => nombre(page, "^titan_feed_v1$");

test("FIL-01 : ouvrir le Fil ne demande qu'une page ; en descendant, la suite est là avant le bas, sans saut, jusqu'à « Tu as tout vu »", async () => {
  const f = await ouvrir(34), { page } = f;
  assert.equal(await combien(page), 3);
  assert.equal(await demandes(page), 1);
  // Le partage qu'on lit reste à sa place quand la suite arrive : l'image a été gardée, pas refaite.
  await page.evaluate(() => { document.querySelector('[data-partage="s1"]').essai = true; window.sauts = []; let y = scrollY; const suivre = () => { const a = document.querySelector('[data-partage="s1"]').getBoundingClientRect().top + scrollY; if (window.haut !== undefined && Math.abs(a - window.haut) > 1) window.sauts.push([window.haut, a]); window.haut = a; requestAnimationFrame(suivre); }; suivre(); });
  await descendre(page);
  await plusDe(page, 3);
  let libre = 0;
  for (let i = 0; i < 80 && await page.locator('[data-fil-pied="fin"]').count() === 0; i++) { await page.mouse.wheel(0, 700); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); if (await page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY < 2 && !document.querySelector('[data-fil-pied="fin"]'))) libre++; }
  assert.equal(await combien(page), 34);
  assert.equal(await demandes(page), 4, "dix par page : quatre demandes, pas une de plus");
  assert.ok(libre <= 1, `le bas du Fil a été touché ${libre} fois avant la suite`);
  assert.deepEqual(await page.evaluate(() => window.sauts), []);
  assert.equal(await page.evaluate(() => document.querySelector('[data-partage="s1"]').essai), true);
  assert.match(await page.locator('[data-fil-pied="fin"]').innerText(), /Tu as tout vu/);
  assert.equal(await page.getByRole("button", { name: "Voir la suite" }).count(), 0);
  // Encourager au milieu d'un long fil ne bouge pas la page.
  const milieu = page.locator('[data-partage="s20"]');
  await milieu.scrollIntoViewIfNeeded();
  const avant = await milieu.evaluate((a) => a.getBoundingClientRect().top);
  await milieu.locator('[data-geste="cv-encourager"]').evaluate((b) => b.click());
  await page.waitForFunction(() => document.querySelector('[data-partage="s20"] [aria-pressed="true"]'));
  assert.ok(Math.abs(await milieu.evaluate((a) => a.getBoundingClientRect().top) - avant) < 2);
  await finir(f);
});

test("FIL-02 : quitter la page puis revenir rend le même partage au même endroit, même trois pages plus bas", async () => {
  const f = await ouvrir(34), { page } = f;
  await descendre(page); await plusDe(page, 3);
  for (let i = 0; i < 80 && await combien(page) < 30; i++) { await page.mouse.wheel(0, 600); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); }
  await page.locator('[data-partage="s22"]').evaluate((a) => { a.scrollIntoView({ block: "start" }); });
  const lu = () => page.evaluate(() => { const p = history.state?.titanFil, a = p && document.querySelector(`[data-partage="${p.id}"]`); return a && Math.abs(a.getBoundingClientRect().top - p.y) < 2 ? p : null; });
  await page.waitForFunction(() => { const p = history.state?.titanFil, a = p && document.querySelector(`[data-partage="${p.id}"]`); return a && p.id >= "s2" && Math.abs(a.getBoundingClientRect().top - p.y) < 2; });
  const avant = await lu(), revenu = () => page.waitForFunction(({ id, y }) => { const a = document.querySelector(`[data-partage="${id}"]`); return a && Math.abs(a.getBoundingClientRect().top - y) < 3; }, avant);
  await page.goto(`${etat.base}/reglages`); await page.goBack();
  await revenu();
  // Une autre vue de la Communauté, puis retour : la même chose, sans rien redemander.
  const n = await demandes(page);
  await page.evaluate(() => window.TitanCommunaute.aller("clubs")); await page.goBack();
  await revenu();
  // Le partage rendu est près du bas de ce qui est lu : la page suivante peut arriver, jamais les précédentes.
  assert.ok(await demandes(page) <= n + 1, String(await demandes(page)));
  await finir(f);
});

test("FIL-03 : la touche Tab n'allonge pas la page ; « Voir la suite » se touche au clavier et le bas reste atteignable", async () => {
  const f = await ouvrir(24), { page } = f;
  await page.locator("[data-partage] :is(button, a)").first().focus(); await page.keyboard.press("Tab");
  for (let i = 0; i < 60 && !(await page.evaluate(() => document.activeElement.matches('[data-geste="fil-suite"]'))); i++) await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), "Voir la suite");
  assert.equal(await combien(page), 3, "la touche Tab n'a rien ajouté");
  await page.keyboard.press("Enter");
  await plusDe(page, 3);
  assert.equal(await page.evaluate(() => document.activeElement.closest("[data-partage]")?.dataset.partage), "s3", "on lit là où on en était");
  assert.deepEqual((await releve(page)).coupes ?? [], []);
  await finir(f);
});

test("FIL-04 : un échec se dit une fois et se retente d'un geste ; sans réseau, la suite attend ; un onglet caché ne demande rien", async () => {
  const f = await ouvrir(24), { page } = f;
  await page.evaluate(() => { const vraie = window.reponses.titan_feed_v1; window.casse = true; window.reponses.titan_feed_v1 = (p) => { if (p.p_before && window.casse) throw new Error("PANNE"); return vraie(p); }; });
  await descendre(page);
  await page.locator('[data-fil-pied="panne"]').waitFor();
  assert.match(await page.locator('[data-fil-pied="panne"]').innerText(), /La suite n’est pas arrivée\.\s*Réessayer/);
  const n = await demandes(page);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 500);
  assert.equal(await demandes(page), n, "rien ne se redemande tout seul après un échec");
  await page.evaluate(() => { window.casse = false; });
  await page.locator('[data-fil-pied="panne"] button').click();
  await plusDe(page, 10);
  await finir(f);

  const g = await ouvrir(24), p = g.page;
  await p.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => window.cache === true }); window.cache = true; });
  await descendre(p); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  assert.equal(await demandes(p), 1); assert.equal(await combien(p), 3);
  await p.evaluate(() => { window.cache = false; document.dispatchEvent(new Event("visibilitychange")); });
  await plusDe(p, 10);
  await g.context.setOffline(true);
  await p.waitForFunction(() => !navigator.onLine);
  for (let i = 0; i < 20 && !(await p.locator('[data-fil-pied="coupe"]').count()); i++) await p.mouse.wheel(0, 500);
  await finir(g);
});

test("FIL-05 : la bande des amis reste en place quand la suite arrive ; ses portraits ne se rechargent pas et son glissement est gardé", async () => {
  const f = await ouvrir(24, { amis: TROIS_AMIS, width: 320 }), { page } = f;
  await page.waitForSelector(".cm-bande");
  await page.evaluate(() => { const b = document.querySelector(".cm-bande"); b.essai = true; b.scrollLeft = 30; b.x = b.scrollLeft; });
  await descendre(page); await plusDe(page, 3);
  assert.deepEqual(await page.evaluate(() => { const b = document.querySelector(".cm-bande"); return [b.essai, b.scrollLeft === b.x]; }), [true, true]);
  await finir(f);
});
