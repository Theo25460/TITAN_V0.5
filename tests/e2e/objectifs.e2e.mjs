// L4 — Les objectifs (PLA-08 à PLA-11), dans la vraie page : créer, corriger, archiver, retrouver. Reprend les protections de
// goals-calendar, goals-validation et goals-views : les jours du calendrier (heure d'été comprise), une erreur au bon champ, un
// brouillon gardé quand l'écriture échoue, les archives à part, le clavier jamais volé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { carnetLocal, feuille, fermee, focus, images, jusqua, plat, texte } from "./_carnet.mjs";
const { ouvrir } = carnetLocal();
const CLE = "titan_goals_v1:guest_recette_objectifs", MIDI = "2026-10-17T10:00:00.000Z";
const objectif = (id, plus = {}) => ({ id, user_id: "guest_recette_objectifs", title: "Objectif courant", metric: "sessions", target: 12, sport: null, start_date: "2026-10-01", end_date: "2026-11-30", revision: 1, created_at: "2026-10-01T08:00:00.000Z", archived_at: null, ...plus });
const TROIS = [objectif("g-courant"), objectif("g-fini", { title: "Objectif terminé", start_date: "2026-08-01", end_date: "2026-08-31" }), objectif("g-archive", { title: "Objectif archivé", archived_at: "2026-10-02T08:00:00.000Z" })];
/** L'écran des objectifs d'une découverte, avec ce qu'elle a déjà sur l'appareil. */
async function objectifs(chemin = "/objectifs", { goals = [], logs = [], ...o } = {}) {
  return ouvrir(chemin, { now: MIDI, ...o, logs, avant: async (page) => {
    await page.addInitScript(({ goals, cle }) => {
      localStorage.setItem("titan_guest_device_id_v1", "guest_recette_objectifs");
      if (!localStorage.getItem(cle)) localStorage.setItem(cle, JSON.stringify(goals));
    }, { goals, cle: CLE });
  } });
}
const gardes = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || "[]"), CLE);
const champ = (page, nom) => feuille(page).locator(`#oj-${nom}`), valider = (page) => feuille(page).locator("[data-enregistrer]");
const radio = (page, nom) => feuille(page).getByRole("radio", { name: nom, exact: true });
const rangee = (page, id) => page.locator(`[data-objectif="${id}"]`);
const zone = (page) => page.locator("#objectifs");
async function nouveau(page, { cible = "12", mesure = "Séances", nom = "" } = {}) {
  await page.locator("[data-outils] [data-nouveau]").click();
  await radio(page, mesure).click();
  await champ(page, "target").fill(cible);
  if (nom) await champ(page, "title").fill(nom);
}
async function faux(page, nom, dit) {
  await valider(page).click();
  assert.equal(await champ(page, nom).getAttribute("aria-invalid"), "true", nom);
  assert.equal(await focus(champ(page, nom)), true, `le clavier va au champ ${nom}`);
  const alerte = feuille(page).locator("#oj-erreur");
  assert.equal(await champ(page, nom).getAttribute("aria-errormessage"), await alerte.getAttribute("id"));
  assert.match(await texte(alerte), dit || /\S/);
  // La phrase se lit sans défiler : elle est au-dessus du bouton, jamais sous lui.
  const r = await alerte.boundingBox(), b = await valider(page).boundingBox();
  assert.ok(r.y >= 0 && r.y + r.height <= b.y && b.y + b.height <= page.viewportSize().height, JSON.stringify([r, b]));
}
async function juste(page, nom) { assert.equal(await champ(page, nom).getAttribute("aria-invalid"), null); assert.equal(await texte(feuille(page).locator("#oj-erreur")), ""); }
const dates = async (page, debut, fin) => assert.deepEqual([await champ(page, "start_date").inputValue(), await champ(page, "end_date").inputValue()], [debut, fin]);
const remplir = async (page, debut = "2026-10-17", fin = "2026-11-13") => { await champ(page, "start_date").fill(debut); await champ(page, "end_date").fill(fin); };

test("À 320 px de large : la liste, un objectif et la feuille tiennent sans défiler de côté, et l'avance se dit en mots", async () => {
  const { page, context, erreurs } = await objectifs("/objectifs", { width: 320, goals: [objectif("g", { title: "Cent vingt kilomètres avant la montagne", metric: "distance", target: 120, sport: "running", end_date: "2026-12-31" })] });
  try {
    const large = () => page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll("dialog[open]")].map(d => d.scrollWidth - d.clientWidth)));
    await rangee(page, "g").waitFor();
    assert.match(await texte(rangee(page, "g")), /0 km sur 120 Encore 120 km en 76 jours/);
    assert.equal(await large(), 0);
    await rangee(page, "g").click();
    await page.locator('#objectifs[data-vue="objectif"]').waitFor();
    assert.equal(await large(), 0);
    await page.goto(new URL("/objectifs?nouveau", page.url()).href);
    await champ(page, "target").waitFor();
    assert.equal(await large(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PLA-08 : les périodes gardent leurs jours, à l'heure d'hiver comme à l'heure d'été, au téléphone et sur ordinateur", async () => {
  for (const width of [360, 1280]) for (const [now, debut, fins] of [["2026-10-23T22:30:00Z", "2026-10-24", ["2026-10-30", "2026-11-20", "2027-01-21"]], ["2026-03-28T22:30:00Z", "2026-03-28", ["2026-04-03", "2026-04-24", "2026-06-25"]]]) {
    const { page, context, erreurs } = await objectifs("/objectifs?nouveau", { now, width });
    try {
      await champ(page, "target").waitFor();
      assert.equal(await radio(page, "4 semaines").getAttribute("aria-checked"), "true");
      await dates(page, debut, fins[1]);
      for (const [i, nom] of ["1 semaine", "4 semaines", "3 mois"].entries()) { await radio(page, nom).click(); await dates(page, debut, fins[i]); }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("PLA-08 : « Ce mois » suit le vrai mois, et les jours suivent le fuseau de l'appareil", async () => {
  for (const [now, zoneH, nom, debut, fin] of [
    ["2026-10-23T22:30:00Z", "Europe/Paris", "Ce mois", "2026-10-01", "2026-10-31"], ["2028-02-15T12:00:00Z", "Europe/Paris", "Ce mois", "2028-02-01", "2028-02-29"],
    ["2026-10-24T00:30:00Z", "UTC", "1 semaine", "2026-10-24", "2026-10-30"], ["2026-10-31T04:30:00Z", "America/New_York", "1 semaine", "2026-10-31", "2026-11-06"], ["2026-03-08T04:30:00Z", "America/New_York", "1 semaine", "2026-03-07", "2026-03-13"],
  ]) {
    const { page, context, erreurs } = await objectifs("/objectifs?nouveau", { now, zone: zoneH });
    try {
      await radio(page, nom).click();
      await dates(page, debut, fin);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("PLA-11 : les propositions gardent 28 ou 30 jours, la première dans le sport le plus pratiqué", async () => {
  const seance = (n) => ({ id: `s${n}`, sport: "running", date: `2026-10-${String(10 + n).padStart(2, "0")}T08:00:00.000Z`, unit: "km", val: 8, details: { duration: 45 } });
  for (const logs of [[], [seance(1), seance(2)]]) {
    const { page, context, erreurs } = await objectifs("/objectifs", { logs, now: "2026-10-23T22:30:00Z" });
    try {
      await page.locator("[data-modele]").first().waitFor();
      const n = await page.locator("[data-modele]").count(), fins = logs.length ? ["2026-11-22", "2026-11-20", "2026-11-22", "2026-11-20"] : ["2026-11-20", "2026-11-22", "2026-11-20"];
      assert.equal(n, fins.length);
      if (logs.length) assert.match(await texte(page.locator("[data-modele]").first()), /100 km de course/);
      for (let i = 0; i < n; i++) {
        await page.locator("[data-modele]").nth(i).click();
        await dates(page, "2026-10-24", fins[i]);
        assert.ok(Number(await champ(page, "target").inputValue()) > 0);
        await feuille(page).locator("[data-fermer]").first().click();
        await fermee(page);
      }
      assert.deepEqual(await gardes(page), [], "ouvrir une proposition n'écrit rien");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("les dates choisies à la main restent après la création, une relecture et une modification", async () => {
  const { page, context, erreurs } = await objectifs();
  try {
    await nouveau(page, { nom: "Objectif calendrier" });
    await radio(page, "1 semaine").click();
    await valider(page).click();
    await fermee(page);
    const [g] = await gardes(page);
    assert.deepEqual([g.title, g.start_date, g.end_date, g.revision], ["Objectif calendrier", "2026-10-17", "2026-10-23", 1]);
    await page.reload();
    await rangee(page, g.id).click();
    await jusqua(page.locator("h1"), /Objectif calendrier/);
    await page.locator("[data-menu]").click();
    await page.getByRole("radio", { name: "Modifier" }).click();
    await dates(page, "2026-10-17", "2026-10-23");
    await remplir(page, "2026-11-02", "2026-12-01");
    assert.equal(await feuille(page).locator('.oj-periode [aria-checked="true"]').count(), 0, "des dates à soi ne sont aucune période");
    await valider(page).click();
    await fermee(page);
    const rangs = await gardes(page);
    assert.equal(rangs.length, 1);
    assert.deepEqual([rangs[0].id, rangs[0].revision, rangs[0].start_date, rangs[0].end_date], [g.id, 2, "2026-11-02", "2026-12-01"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("chaque erreur va à son champ, avec ses mots, et rien ne s'écrit", async () => {
  for (const width of [360, 1280]) {
    const { page, context, erreurs } = await objectifs("/objectifs", { width });
    try {
      await nouveau(page);
      assert.equal(await texte(feuille(page).locator("#oj-erreur")), "", "rien avant d'avoir validé");
      for (const v of ["", "0", "-1", "1000001", "e"]) {
        await champ(page, "target").fill(v);
        await faux(page, "target");
        await champ(page, "target").fill("12");
        await juste(page, "target");
      }
      for (const [d, f, nom] of [["", "2026-11-13", "start_date"], ["2026-10-17", "", "end_date"], ["2026-11-14", "2026-11-13", "end_date"], ["2026-10-17", "2028-10-18", "end_date"]]) {
        await remplir(page, d, f);
        await faux(page, nom);
        await remplir(page);
        await juste(page, nom);
      }
      await champ(page, "title").fill("   ");
      await faux(page, "title");
      assert.deepEqual(await gardes(page), []);
      await champ(page, "title").fill("Mon rythme");
      await juste(page, "title");
      await valider(page).click();
      await fermee(page);
      const rangs = await gardes(page);
      assert.deepEqual(rangs.map((g) => [g.title, g.target, g.revision]), [["Mon rythme", 12, 1]]);
      await images(page); // le clavier arrive sur la rangée à l'image qui suit le dessin de la liste
      assert.equal(await focus(rangee(page, rangs[0].id)), true, "le clavier est sur l'objectif créé");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("une demi-séance se refuse, une demi-distance se garde ; changer la mesure, l'autre date ou la période enlève l'erreur", async () => {
  const { page, context, erreurs } = await objectifs();
  try {
    await nouveau(page, { cible: "1,5" });
    for (const mesure of ["Jours", "Séances"]) {
      await radio(page, mesure).click();
      await faux(page, "target", /entier/);
      await radio(page, "Distance").click();
      await juste(page, "target");
    }
    const decrit = await champ(page, "target").getAttribute("aria-describedby");
    assert.ok(decrit, "l'unité est lue avec le champ");
    await remplir(page, "2026-11-14", "2026-11-13");
    await faux(page, "end_date");
    await champ(page, "start_date").fill("2026-10-17");
    await juste(page, "end_date");
    await champ(page, "end_date").fill("");
    await faux(page, "end_date");
    await radio(page, "1 semaine").click();
    await juste(page, "end_date");
    await dates(page, "2026-10-17", "2026-10-23");
    assert.equal(await champ(page, "target").getAttribute("aria-describedby"), decrit);
    await valider(page).click();
    await fermee(page);
    const [g] = await gardes(page);
    assert.deepEqual([g.metric, g.target, g.end_date], ["distance", 1.5, "2026-10-23"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une écriture qui échoue se dit, le brouillon reste, et réessayer réussit ; une création lancée des archives se voit dans la liste", async () => {
  const { page, context, erreurs } = await objectifs("/objectifs?archives", { goals: TROIS });
  try {
    await nouveau(page, { nom: "Reprise" });
    await page.evaluate(() => { window.ecrire = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k.startsWith("titan_goals_v1:")) throw Error("Appareil plein"); return window.ecrire.call(this, k, v); }; });
    await valider(page).click();
    assert.match(await jusqua(feuille(page).locator("#oj-erreur"), /plein/), /Appareil plein/);
    assert.equal(await champ(page, "title").inputValue(), "Reprise");
    assert.equal(await valider(page).isEnabled(), true);
    assert.equal((await gardes(page)).length, 3);
    assert.equal(await zone(page).getAttribute("data-vue"), "archives");
    await page.evaluate(() => { Storage.prototype.setItem = window.ecrire; });
    await valider(page).click();
    await fermee(page);
    await jusqua(zone(page), /Reprise/);
    assert.equal(await zone(page).getAttribute("data-vue"), "liste");
    const nee = (await gardes(page)).find((g) => g.title === "Reprise");
    await images(page); // le clavier arrive sur la rangée à l'image qui suit le dessin de la liste
    assert.equal(await focus(rangee(page, nee.id)), true);
    await page.reload();
    await rangee(page, nee.id).waitFor();
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("en cours, terminés et archivés sont séparés ; archiver puis restaurer garde l'objectif et ses versions", async () => {
  for (const width of [360, 1280]) {
    const { page, context, erreurs } = await objectifs("/objectifs", { goals: TROIS, width });
    try {
      assert.match(await jusqua(zone(page), /Archivés/), /Objectif courant.*Terminés.*Objectif terminé.*Archivés.*1 objectif/);
      assert.equal(await rangee(page, "g-archive").count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await rangee(page, "g-courant").click();
      const menu = async (nom) => { await page.locator("[data-menu]").click(); await page.getByRole("radio", { name: nom }).click(); };
      await menu("Archiver");
      await feuille(page).locator('[data-reponse="non"]').click();
      await fermee(page);
      assert.equal((await gardes(page)).find((g) => g.id === "g-courant").archived_at, null, "« Annuler » n'archive rien");
      await menu("Archiver");
      await feuille(page).locator('[data-reponse="oui"]').click();
      await fermee(page);
      assert.match(await jusqua(zone(page), /2 objectifs/), /2 objectifs/);
      assert.equal(await rangee(page, "g-courant").count(), 0);
      await page.locator("[data-archives]").click();
      await rangee(page, "g-courant").click();
      await page.locator("[data-restaurer]").click();
      await page.locator("[data-restaurer]").waitFor({ state: "detached" });
      const g = (await gardes(page)).find((x) => x.id === "g-courant");
      assert.deepEqual([g.archived_at, g.revision, g.title], [null, 3, "Objectif courant"]);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("un objectif archivé modifié reste archivé ; sans archive, l'écran le dit et permet d'en créer un", async () => {
  const { page, context, erreurs } = await objectifs("/objectifs?objectif=g-archive", { goals: TROIS });
  try {
    await page.locator("[data-menu]").click();
    await page.getByRole("radio", { name: "Modifier" }).click();
    await champ(page, "title").fill("");
    await faux(page, "title");
    assert.equal((await gardes(page)).find((g) => g.id === "g-archive").title, "Objectif archivé");
    await champ(page, "title").fill("Archive ajustée");
    await valider(page).click();
    await fermee(page);
    await jusqua(page.locator("h1"), /ajustée/);
    const g = (await gardes(page)).find((x) => x.id === "g-archive");
    assert.equal(g.title, "Archive ajustée");
    assert.ok(g.archived_at);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  const vide = await objectifs("/objectifs?archives");
  try {
    assert.match(await jusqua(zone(vide.page), /Aucun/), /Aucun objectif archivé/);
    await vide.page.locator("[data-outils] [data-nouveau]").click();
    await champ(vide.page, "target").waitFor();
    await feuille(vide.page).locator("[data-fermer]").first().click();
    await fermee(vide.page);
    assert.equal(await focus(vide.page.locator("[data-outils] [data-nouveau]")), true, "fermer rend le clavier au bouton");
    assert.deepEqual(await gardes(vide.page), []);
    assert.deepEqual(vide.erreurs, []);
  } finally { await vide.context.close(); }
});

test("une mise à jour du carnet ne vole ni le clavier ni le brouillon", async () => {
  const { page, context, erreurs } = await objectifs("/objectifs", { goals: TROIS });
  try {
    const maj = async () => { await page.evaluate(() => window.dispatchEvent(new Event("titan:history-updated"))); await images(page); await images(page); };
    await rangee(page, "g-courant").focus();
    await maj();
    assert.equal(await focus(rangee(page, "g-courant")), true);
    const dehors = page.locator(".asc-tabbar a").first();
    await dehors.focus();
    await maj();
    assert.equal(await focus(dehors), true);
    await nouveau(page, { nom: "Brouillon" });
    await champ(page, "title").focus();
    await maj();
    assert.equal(await focus(champ(page, "title")), true);
    assert.equal(await champ(page, "title").inputValue(), "Brouillon");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PLA-09, PLA-10 : la page d'un objectif dit ce qu'il reste en séances, et jamais ce qu'il rapporte", async () => {
  const s = (n) => ({ id: `r${n}`, sport: "running", date: `2026-10-${String(n).padStart(2, "0")}T08:00:00.000Z`, unit: "km", val: 10, details: { duration: 55 } });
  const { page, context, erreurs } = await objectifs("/objectifs?objectif=g-km", { logs: [s(3), s(6), s(9), s(13), s(16)], goals: [objectif("g-km", { title: "100 km de course", metric: "distance", target: 100, sport: "running", end_date: "2026-10-31" })] });
  try {
    const t = await jusqua(zone(page), /habitude/);
    assert.match(t, /Encore 50 km en 15 jours/);
    assert.match(t, /séances comme d’habitude/);
    assert.doesNotMatch(plat(await zone(page).textContent()), /\bXP\b|crédit/i);
    await page.locator("[data-prevoir]").click();
    assert.equal(await feuille(page).getByRole("radio", { name: "Course", exact: true }).getAttribute("aria-checked"), "true", "prévoir part du sport de l'objectif");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
