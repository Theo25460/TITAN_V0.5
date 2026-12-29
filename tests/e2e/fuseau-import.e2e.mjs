// Mission F27 : une course importée d'un fichier se range au jour de l'endroit où elle a eu lieu. L'écran dit d'où vient le fuseau, et laisse
// le changer. Fichiers fabriqués, compte découverte ; rien ne sort de 127.0.0.1.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { FEUILLE, RESULTAT, plat } from "./_seance.mjs";

const ROOT = new URL("../..", import.meta.url).pathname;
const { ailleurs } = createRequire(import.meta.url)("../fixtures/fichiers-montre.cjs");
const MARTINIQUE = [14.6, -61.0], PARIS = [48.85, 2.35];
// Le dimanche 18 octobre 2026 à 20 h 30 en Martinique : le lundi 19 à 2 h 30 à Paris.
const debut = Date.parse("2026-10-19T00:30:00Z");
// Une date dit son année dès que ce n'est plus la sienne (F36).
const AN = new Date().getFullYear() === 2026 ? "" : " 2026";
let server, browser, BASE;
before(async () => {
  const port = await new Promise((resolve) => { const p = createServer(); p.listen(0, () => { const n = p.address().port; p.close(() => resolve(n)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  let pret = false;
  for (let i = 0; i < 50 && !pret; i++) { try { pret = (await fetch(BASE + "/")).ok; } catch {} if (!pret) await new Promise((r) => setTimeout(r, 100)); }
  assert.ok(pret, "serveur local démarré");
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill(); });

async function ouvrir({ timezoneId = "Europe/Paris", sansTable = false, viewport = { width: 360, height: 780 } } = {}) {
  const context = await browser.newContext({ viewport, locale: "fr-FR", timezoneId, serviceWorkers: "block", reducedMotion: "reduce" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  if (sansTable) await context.route(/tz-lookup/, (r) => r.abort("internetdisconnected"));
  await context.addInitScript(() => {
    let vrai;
    Object.defineProperty(window, "titanFlags", { configurable: true, get: () => vrai, set(v) { const avant = v.enabled; v.enabled = (k, f) => (k === "screens.activityhub" ? true : avant(k, f)); vrai = v; } });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const erreurs = [], demandes = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  context.on("request", (r) => demandes.push(new URL(r.url()).pathname));
  await page.goto(`${BASE}/training`, { waitUntil: "load" });
  await page.waitForFunction(() => window.state?.user && window.TitanData?.owner?.());
  return { page, context, erreurs, demandes };
}
const donner = async (page, format, o) => {
  await page.locator('input[type="file"]').first().setInputFiles({ name: `sortie.${format}`, mimeType: "application/octet-stream", buffer: Buffer.from(ailleurs[format]({ debut, ...o })) });
  await page.locator("[data-gpx-summary]").waitFor();
};
const quand = async (page) => plat(await page.locator('[data-act="quand"]').innerText());
const enregistrer = async (page) => {
  await page.locator('[data-act="save"]').click();
  const accord = page.locator("dialog[open]").getByRole("button", { name: "Je refuse" }), fini = page.locator(RESULTAT);
  await accord.or(fini).first().waitFor();
  if (await accord.count()) { await accord.click(); await fini.waitFor(); }
  return page.evaluate(() => { const l = window.state.history.at(-1), d = l.details; return { date: l.date, jour: window.TitanTraining.dayOf(l), timezone: d.timezone, zoneSource: d.zoneSource, deviceZone: d.deviceZone }; });
};

test("importée à Paris, une course de Martinique garde son dimanche : le tracé le dit, l'écran aussi", async () => {
  for (const format of ["gpx", "tcx", "fit"]) {
    const { page, context, erreurs } = await ouvrir();
    try {
      await donner(page, format, { ici: MARTINIQUE });
      assert.match(await quand(page), new RegExp(`^dimanche 18 octobre${AN}, 20:30 \\(Martinique\\)`), format);
      assert.equal(await page.locator("[data-gpx-coupure]").count(), 0, "sûre, l'heure ne se commente pas");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "rien ne dépasse à 360 px");
      assert.deepEqual(await enregistrer(page), { date: "2026-10-19T00:30:00.000Z", jour: "2026-10-18", timezone: "America/Martinique", zoneSource: "track", deviceZone: "Europe/Paris" });
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("un fichier sans sport : la question dit le jour et l'heure de là-bas, comme la saisie ensuite (F36)", async () => {
  const { page, context, erreurs } = await ouvrir();
  try {
    const muet = ailleurs.tcx({ debut, decalage: -240 }).replace('Sport="Running"', 'Sport="Other"').replace(/<DistanceMeters>[^<]*<\/DistanceMeters>/g, "");
    await page.locator('input[type="file"]').first().setInputFiles({ name: "sortie.tcx", mimeType: "application/octet-stream", buffer: Buffer.from(muet) });
    await page.locator("#sport-phrase").waitFor();
    assert.match(plat(await page.locator("#sport-phrase").innerText()), new RegExp(`^Ton fichier est lu : 10 min, dimanche 18 octobre${AN} à 20:30\\.`));
    await page.locator("[data-recherche]").fill("yoga");
    await page.locator('[data-resultats] a[data-sport="yoga"]').click();
    await page.locator("[data-gpx-summary]").waitFor();
    assert.match(await quand(page), new RegExp(`^dimanche 18 octobre${AN}, 20:30 \\(UTC−4\\)`));
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une course faite chez soi ne change rien et ne dit rien de plus", async () => {
  const { page, context, erreurs } = await ouvrir();
  try {
    await donner(page, "gpx", { ici: PARIS });
    assert.match(await quand(page), new RegExp(`^lundi 19 octobre${AN}, 02:30(?! \\()`));
    assert.equal(await page.locator("[data-gpx-coupure]").count(), 0);
    assert.deepEqual(await enregistrer(page), { date: "2026-10-19T00:30:00.000Z", jour: "2026-10-19", timezone: "Europe/Paris", zoneSource: "track", deviceZone: undefined });
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("le fuseau écrit par la montre est lu dans le fichier, sans tracé", async () => {
  const { page, context, erreurs } = await ouvrir();
  try {
    await donner(page, "fit", { decalage: -240 });
    assert.match(await quand(page), new RegExp(`^dimanche 18 octobre${AN}, 20:30 \\(UTC−4\\)`));
    assert.equal(await page.locator("[data-gpx-coupure]").count(), 0, "sûre, l'heure ne se commente pas");
    const log = await enregistrer(page);
    assert.deepEqual([log.jour, log.timezone, log.zoneSource], ["2026-10-18", "Etc/GMT+4", "file"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("sans fuseau ni tracé, le fuseau de l'appareil est supposé, dit, et se change ; le brouillon repris le garde", async () => {
  const { page, context, erreurs, demandes } = await ouvrir();
  try {
    await donner(page, "tcx", {});
    assert.equal(await quand(page), `lundi 19 octobre${AN}, 02:30 Heure de Paris, supposée. Plus de 30 jours : sans XP.`);
    assert.equal(await page.locator("[data-gpx-coupure]").count(), 0, "l'heure supposée se dit avec la date, plus sous le fichier");
    assert.equal(plat(await page.locator('[data-act="quand"]').getAttribute("aria-label")), `Quand : lundi 19 octobre${AN}, 02:30. Heure de Paris, supposée. Plus de 30 jours : sans XP.`);
    assert.ok(!demandes.some((d) => /tz-lookup/.test(d)), "sans tracé, la table des lieux ne se charge pas");
    await page.locator('[data-act="quand"]').click();
    await page.locator(`${FEUILLE} [data-fuseau]`).click();
    await page.locator(`${FEUILLE} [data-choix="America/Martinique"]`).click();
    const feuille = page.locator(FEUILLE);
    await page.waitForFunction(() => document.querySelector('dialog.feuille[open] [name="date"]')?.value === "2026-10-18"); // le même instant, à l'heure de là-bas
    assert.equal(await feuille.locator('[name="time"]').inputValue(), "20:30");
    await feuille.locator("[data-valider]").click();
    await feuille.waitFor({ state: "detached" });
    assert.match(await quand(page), new RegExp(`^dimanche 18 octobre${AN}, 20:30 \\(Martinique\\)`));
    assert.doesNotMatch(await quand(page), /supposée/, "choisi, il n'est plus supposé");
    await page.reload({ waitUntil: "load" });
    await page.waitForFunction(() => window.state?.user && window.TitanData?.owner?.());
    const reprendre = page.locator("[data-reprendre], [data-sport]").first();
    if (!(await page.locator('[data-act="quand"]').count())) await reprendre.click();
    assert.match(await quand(page), new RegExp(`^dimanche 18 octobre${AN}, 20:30 \\(Martinique\\)`), "le brouillon repris");
    const log = await enregistrer(page);
    assert.deepEqual([log.date, log.jour, log.timezone, log.zoneSource, log.deviceZone], ["2026-10-19T00:30:00.000Z", "2026-10-18", "America/Martinique", "chosen", "Europe/Paris"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("à 320 px, l'heure supposée et les trente jours tiennent chacun sur sa ligne, et toucher la date mène au fuseau", async () => {
  const { page, context, erreurs } = await ouvrir({ viewport: { width: 320, height: 568 } });
  try {
    await donner(page, "tcx", {});
    const lignes = await page.locator('[data-act="quand"] .t-secondaire').evaluate((e) => {
      const r = document.createRange(), tops = new Set();
      r.selectNodeContents(e);
      for (const b of r.getClientRects()) if (b.width) tops.add(Math.round(b.top));
      return { dit: e.innerText.split("\n").map((l) => l.replace(/\u00a0/g, " ")), hauteurs: tops.size, coupe: e.scrollWidth > e.clientWidth };
    });
    assert.deepEqual(lignes, { dit: ["Heure de Paris, supposée.", "Plus de 30 jours : sans XP."], hauteurs: 2, coupe: false });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "rien ne dépasse à 320 px");
    await page.locator('[data-act="quand"]').click();
    const fuseau = page.locator(`${FEUILLE} [data-fuseau]`);
    await fuseau.waitFor();
    assert.ok(await fuseau.evaluate((e) => { const b = e.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }), "le fuseau se voit sans défiler");
    await fuseau.click();
    await page.locator(`${FEUILLE} [data-choix="America/Martinique"]`).waitFor();
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("la table des lieux ne se charge pas : le fuseau reste supposé, sans panne ; retirer le fichier retire son fuseau", async () => {
  const { page, context, erreurs } = await ouvrir({ sansTable: true });
  try {
    await donner(page, "gpx", { ici: MARTINIQUE });
    assert.match(await quand(page), new RegExp(`^lundi 19 octobre${AN}, 02:30 Heure de Paris, supposée\\.`));
    await page.locator('[data-act="details-gpx"]').click();
    await page.locator(`${FEUILLE} [data-act="clear-gpx"]`).click();
    await page.waitForFunction(() => /Maintenant/.test(document.querySelector('[data-act="quand"]').textContent));
    await page.locator('[data-k="distance"]').fill("5");
    await page.locator('[data-k="durM"]').fill("30");
    const log = await enregistrer(page);
    assert.deepEqual([log.timezone, log.zoneSource, log.deviceZone], ["Europe/Paris", undefined, undefined], "une séance écrite à la main est comme avant");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("en Martinique, une séance importée puis une séance écrite à la main tombent dans la même semaine", async () => {
  const { page, context, erreurs } = await ouvrir({ timezoneId: "America/Martinique" });
  try {
    await donner(page, "tcx", {});
    assert.match(await quand(page), new RegExp(`^dimanche 18 octobre${AN}, 20:30`));
    const log = await enregistrer(page);
    assert.deepEqual([log.jour, log.timezone, log.zoneSource], ["2026-10-18", "America/Martinique", "device"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("le lieu du départ ne sert qu'à nommer le fuseau : il n'est ni envoyé, ni gardé en plus", async () => {
  const garde = {};
  for (const sansTable of [false, true]) {
    const { page, context, erreurs, demandes } = await ouvrir({ sansTable });
    try {
      const corps = [];
      context.on("request", (r) => corps.push(`${r.url()} ${r.postData() || ""}`));
      await donner(page, "gpx", { ici: MARTINIQUE });
      // La séance et la mémoire de l'appareil : le même contenu, que le lieu ait été cherché ou non.
      const { zoneSource } = await enregistrer(page);
      assert.equal(zoneSource, sansTable ? "device" : "track");
      garde[zoneSource] = await page.evaluate(() => {
        const l = structuredClone(window.state.history.at(-1)), vus = {};
        for (const k of ["timezone", "zoneSource", "deviceZone"]) delete l.details[k];
        for (const k of ["id", "client_event_id", "created_at", "clientEventId"]) { delete l[k]; delete l.details[k]; }
        // Un identifiant tiré au hasard (« …-61ab-… ») n'est pas une longitude : il est retiré avant de chercher.
        const texte = (k) => localStorage.getItem(k).replace(/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/gi, "");
        for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i), n = (texte(k).match(/14[.]6\d*|-61(?![\d:])/g) || []).length; if (n) vus[k] = n; }
        return { seance: l, vus };
      });
      assert.deepEqual(corps.filter((c) => /14[.]6\d|-61[.,"]|America.Martinique/.test(c)), [], "rien ne part");
      assert.ok(!demandes.some((d) => /geo|timezone|zone[.]/i.test(d)), "aucun service de lieu");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
  assert.deepEqual(garde.track.seance, garde.device.seance);
  assert.deepEqual(garde.track.vus, garde.device.vus, "aucun point de plus dans la mémoire de l'appareil");
});
