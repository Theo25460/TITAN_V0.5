// V11-64 (COM-B3) → L5 : la saison, une ligne du Carnet et sa feuille. On la rejoint exprès, elle ne montre que des totaux et sa propre
// part ; le résultat d'une saison finie vient du serveur et ne bouge plus. Serveur simulé, aucune requête vers un vrai compte.
import assert from "node:assert/strict";
import { test } from "node:test";
import { axe, demarrer, ouvrir, plat, posee, refermee } from "./_aventure.mjs";
demarrer();
const jour = (n) => { const d = new Date(Date.now() + n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const CURRENT = { id: "s1", name: "Saison de la reprise", rules: "Quatre semaines, à ton rythme.", rulesVersion: 2, startsOn: jour(-3), endsOn: jour(24), state: "running", participants: 40, joined: false, myMinutes: 0, myDays: 0 };
const OLD = { id: "s0", name: "Saison d’automne", startsOn: jour(-31), endsOn: jour(-4), rulesVersion: 1, participants: 55, minutes: 9000, closedAt: new Date(Date.now() - 3 * 864e5).toISOString(), mine: { minutes: 420, days: 11 } };
async function carnet({ state = { current: CURRENT, archive: [OLD] }, ferme = false, absente = false, nom = "regulier" } = {}) {
  const f = await ouvrir(nom, "/adventure", { changer: (d) => { if (ferme) for (const liste of [d.flags, d.rpc.titan_feature_flags_v1.flags]) delete liste["screens.seasons"]; } });
  await posee(f.page);
  await f.page.evaluate(({ state, absente }) => {
    window.calls = []; window.season = state;
    if (!window.titanClient) return;
    const avant = window.titanClient.rpc.bind(window.titanClient);
    window.titanClient.rpc = (name, args = {}) => {
      if (!/season/.test(name)) return avant(name, args);
      window.calls.push([name, args]);
      let out = { data: null, error: { code: "PGRST202", message: "Could not find" } };
      if (!absente) {
        if (name === "titan_season_v1") out = { data: structuredClone(window.season), error: null };
        if (name === "titan_season_join_v1") {
          if (window.refuse) out = { data: null, error: { code: "42501", message: "NOT_ELIGIBLE" } };
          else { const c = window.season.current; window.season = { ...window.season, current: { ...c, joined: args.p_join, participants: c.participants + (args.p_join ? 1 : -1), myMinutes: args.p_join ? 30 : 0, myDays: args.p_join ? 1 : 0 } }; out = { data: {}, error: null }; }
        }
      }
      const r = Promise.resolve(out); r.setHeader = () => r; return r;
    };
  }, { state, absente });
  await f.page.locator('[data-vers="carnet"]').click();
  await f.page.locator("[data-lignes]").waitFor();
  return f;
}
const ouvrirSaison = async (page) => { await page.locator('[data-ligne="saison"]').click(); const d = page.locator('dialog[open][data-feuille="saison"]'); await d.waitFor(); return d; };
const texte = async (l) => plat(await l.innerText());

test("seasons: the running season is joined on purpose, shows only totals and one's own result, promises no ranking or reward", async () => {
  const { page, context, erreurs } = await carnet();
  try {
    assert.match(await texte(page.locator('[data-ligne="saison"]')), /Saison de la reprise, à rejoindre si tu veux/);
    const d = await ouvrirSaison(page), card = d.locator("[data-ss-current]");
    assert.match(await texte(card), /Quatre semaines, à ton rythme/);
    assert.match(await texte(card), /40 participants/);
    assert.match(await texte(card), /Te reposer ne coûte rien/);
    assert.match(await texte(card), /Pas de classement, pas de points/);
    assert.equal(await d.locator("[data-ss-mine]").count(), 0, "no result before joining");
    await d.getByRole("button", { name: "Rejoindre la saison" }).click();
    await d.locator("[data-ss-mine]").waitFor();
    assert.match(await texte(d.locator("[data-ss-mine]")), /1 jour de sport, 30 min d’effort/);
    assert.deepEqual(await page.evaluate(() => window.calls.find(c => c[0] === "titan_season_join_v1")[1]), { p_season: "s1", p_join: true });
    await axe(page, "saison");
    await d.getByRole("button", { name: "Quitter la saison" }).click();
    await page.waitForFunction(() => !document.querySelector("[data-ss-mine]"));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("seasons: the closing screen reads the frozen result, a non-participant is told kindly, the archive lists past seasons with their rules version", async () => {
  const closing = await carnet({ state: { current: null, archive: [OLD] } });
  try {
    const d = await ouvrirSaison(closing.page), fin = d.locator("[data-ss-closing]");
    assert.match(await texte(fin), /Saison d’automne est terminée/);
    assert.match(await texte(fin), /55 participants/);
    assert.match(await texte(fin), /11 jours de sport, 420 min d’effort/);
    assert.match(await texte(d.locator("[data-ss-archive]")), /règles 1/);
    // Le partage charge son module au toucher ; ni le nom ni le code ne sont cochés d'avance.
    await d.locator("[data-ss-card]").click();
    const image = closing.page.locator("dialog[open]").last();
    await closing.page.waitForFunction(() => [...document.querySelectorAll("dialog[open] img")].some(i => i.getAttribute("src")?.startsWith("data:image/png")));
    for (const c of await image.locator('input[type="checkbox"]').all()) assert.equal(await c.isChecked(), false);
    assert.deepEqual(closing.erreurs, []);
  } finally { await closing.context.close(); }
  const away = await carnet({ state: { current: null, archive: [{ ...OLD, mine: null }] } });
  try {
    const d = await ouvrirSaison(away.page);
    assert.match(await texte(d.locator("[data-ss-closing]")), /Tu n’y étais pas\. La prochaine t’attend\./);
    assert.equal(await d.locator("[data-ss-card]").count(), 0, "nothing of one's own to share");
  } finally { await away.context.close(); }
  const refused = await carnet();
  try {
    const d = await ouvrirSaison(refused.page);
    await refused.page.evaluate(() => { window.refuse = true; });
    await d.getByRole("button", { name: "Rejoindre la saison" }).click();
    await d.locator("[data-ss-notice]").waitFor();
    assert.match(await texte(d.locator("[data-ss-notice]")), /un jour après la création du compte/);
    await refused.page.keyboard.press("Escape");
    await refermee(refused.page);
  } finally { await refused.context.close(); }
});

test("seasons: no row when the flag is off, for a guest, without any season, or on a server without the function", async () => {
  for (const options of [{ ferme: true }, { nom: null }, { state: { current: null, archive: [] } }, { absente: true }]) {
    const { page, context, erreurs } = await carnet(options);
    try {
      await page.waitForTimeout(500);
      assert.equal(await page.locator('[data-ligne="saison"]').count(), 0, JSON.stringify(options).slice(0, 60));
      if (options.ferme || options.nom === null) assert.deepEqual(await page.evaluate(() => window.calls), []);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});
