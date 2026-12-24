// L3 (PRO-02 à PRO-15, PRO-30, PRO-37, ACS-02) : Progrès sur le site, Statistiques et Records. Comptes de démonstration, réseau coupé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, feuille, ouvrir, plat, pret, releve } from "./_progres.mjs";
demarrer();

test("PRO-02 et PRO-03 : trois réponses, la première courbe visible sans défiler, sous les plafonds de l'écran", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/stats?sport=running");
  try {
    assert.equal(await page.locator("main figure.gr").count(), 3);
    const courbe = await page.locator("main figure.gr .gr-dessin").first().boundingBox();
    assert.ok(courbe.y + courbe.height < 844 - 60, `la première courbe finit à ${Math.round(courbe.y + courbe.height)} px`);
    const r = await releve(page);
    assert.ok(r.mots <= 80, `${r.mots} mots : ${plat(await page.locator("main").innerText())}`);
    assert.ok(r.ecrans <= 1.5, `${r.ecrans.toFixed(2)} écrans`);
    assert.ok(r.commandes <= 14, `${r.commandes} commandes`);
    assert.deepEqual(r.petites, []);
    assert.equal(r.large, 0);
    const texte = plat(await page.locator("main").innerText());
    assert.doesNotMatch(texte, /écart|à trancher|hors programme|non faite|règle|estimation|Aventure|balise|chapitre|\{|undefined|NaN/i);
    assert.equal(await page.locator("main details, main select").count(), 0);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PRO-12 : le sport et la période se choisissent dans une feuille et valent pour les trois vues", async () => {
  const { page, context, aller } = await ouvrir("regulier", "/stats");
  try {
    assert.equal(plat(await page.locator('[data-filtre="sport"]').innerText()), "Tous les sports");
    assert.match(await page.locator("main figure.gr").first().getAttribute("class"), /gr-crete/);
    await page.locator('[data-filtre="sport"]').click();
    const sports = feuille(page);
    assert.equal(await sports.getByRole("radio").first().innerText(), "Tous les sports");
    await sports.getByRole("radio", { name: "Course à pied" }).click();
    await sports.waitFor({ state: "detached" });
    assert.equal(plat(await page.locator('[data-filtre="sport"]').innerText()), "Course");
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.filtre), "sport", "le doigt et le clavier reviennent sur l'étiquette");
    await page.locator('[data-filtre="periode"]').click();
    await feuille(page).getByRole("radio", { name: "Depuis le début" }).click();
    await page.waitForFunction(() => /Depuis/.test(document.querySelector('[data-filtre="periode"]').textContent));
    assert.match(await page.locator("main h2").first().innerText(), /par\smois/);
    assert.equal(await page.evaluate(() => location.search), "", "l'adresse reste simple");
    await aller("/stats");
    assert.equal(plat(await page.locator(".puces").innerText()), "Course Depuis le début");
  } finally { await context.close(); }
});

test("PRO-30 : l'adresse de la Carrière ouvre les Statistiques depuis le début, avec ses grands moments", async () => {
  const { page, context, aller } = await ouvrir("regulier", "/carriere");
  try {
    assert.equal(new URL(page.url()).pathname, "/stats");
    assert.match(plat(await page.locator(".puces").innerText()), /Depuis le début$/);
    await aller("/stats?mesure=moments");
    assert.ok(await page.locator("[data-moment]").count() > 0);
  } finally { await context.close(); }
});

test("ACS-02 : « Voir les valeurs » ouvre le tableau de la courbe, le retour du téléphone le ferme", async () => {
  const { page, context } = await ouvrir("regulier", "/stats?sport=running");
  try {
    const bouton = page.locator('[data-valeurs="volume"]');
    assert.match(await bouton.getAttribute("aria-label"), /^Voir les valeurs\s: /);
    await bouton.click();
    assert.equal(await feuille(page).locator("table.valeurs tbody tr").count(), 12);
    assert.match(plat(await feuille(page).locator("tbody tr").first().innerText()), /^Semaine du \d+ \S+ .*(km|Rien)$/);
    await page.goBack();
    await page.locator("dialog[open]").waitFor({ state: "detached" });
    assert.match(page.url(), /\/stats$/);
  } finally { await context.close(); }
});

test("les quatre totaux se choisissent au même endroit, quatre au plus", async () => {
  const { page, context, aller } = await ouvrir("regulier", "/stats?sport=running");
  try {
    assert.equal(await page.locator("[data-total]").count(), 4);
    await page.getByRole("button", { name: "Choisir les chiffres" }).click();
    const f = feuille(page), cases = f.getByRole("switch");
    assert.equal(await f.getByRole("switch", { checked: true }).count(), 4);
    assert.equal(await cases.count(), 9);
    assert.ok(await f.locator("input:disabled").count() > 0, "un cinquième ne se coche pas");
    await f.getByRole("switch", { name: "Jours actifs" }).uncheck();
    await f.getByRole("switch", { name: "Plus longue sortie" }).check();
    await f.getByRole("button", { name: "Fermer" }).click();
    assert.deepEqual(await page.locator("[data-total]").evaluateAll(xs => xs.map(x => x.dataset.total)), ["seances", "temps", "distance", "longue"]);
    await aller("/stats");
    assert.equal(await page.locator('[data-total="longue"]').count(), 1);
  } finally { await context.close(); }
});

test("PRO-37 : les autres mesures, les pas compris, sont à deux touchers ; chaque mesure a sa page", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/stats?sport=running");
  try {
    await page.getByRole("button", { name: "Autres mesures" }).click();
    await feuille(page).getByRole("link", { name: /^Pas/ }).click();
    await page.waitForURL(/mesure=pas/); await pret(page);
    assert.equal(await page.locator("h1").innerText(), "Pas");
    assert.equal(await page.locator("main figure.gr").count(), 1);
    assert.match(plat(await page.locator("main").innerText()), /pas par jour/);
    await page.goBack(); await page.waitForURL(/\/stats$/); await pret(page);
    await page.getByRole("button", { name: "Autres mesures" }).click();
    await feuille(page).getByRole("link", { name: /^Temps de sport/ }).click();
    await page.waitForURL(/mesure=temps/); await pret(page);
    assert.equal(await page.locator("main table.valeurs tbody tr").count(), 12);
    assert.equal(plat(await page.locator('[data-filtre="sport"]').innerText()), "Course");
    await page.getByRole("link", { name: "Retour" }).click();
    await page.waitForURL(/\/stats$/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("PRO-15 : une seule entrée pour partager la semaine, le mois ou l'année", async () => {
  const { page, context, aller } = await ouvrir("regulier", "/stats");
  try {
    assert.equal(await page.locator('main [data-partager]').count(), 1);
    await page.getByRole("button", { name: "Partager une période" }).click();
    const f = feuille(page);
    assert.deepEqual(await f.getByRole("tab").allInnerTexts(), ["Semaine", "Mois", "Année"]);
    await f.getByRole("tab", { name: "Mois" }).click();
    const mois = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).toLocaleDateString("fr-FR", { month: "long" });
    await f.getByRole("button", { name: "Période précédente" }).click();
    assert.match(await f.innerText(), new RegExp(mois, "i"));
    assert.match(await f.innerText(), /séances/);
    assert.match(await f.getByRole("link", { name: /^Voir (les \d+ séances|la séance)$/ }).getAttribute("href"), /^\/journal\?du=\d{4}-\d{2}-01&au=\d{4}-\d{2}-\d{2}$/);
    await f.getByRole("button", { name: "Partager l’image" }).click();
    await page.waitForFunction(() => document.querySelector('dialog[open] .cd-preview img')?.naturalWidth > 0);
    // L'ancienne adresse du bilan du mois (Accueil, notification) ouvre la même feuille.
    await aller("/stats?mois=1");
    assert.match(await feuille(page).innerText(), new RegExp(mois, "i"));
  } finally { await context.close(); }
});

test("PRO-05 : sans assez de séances, un exemple marqué, une phrase et un bouton, en un écran", async () => {
  const { page, context } = await ouvrir("nouveau", "/stats");
  try {
    const r = await releve(page), texte = plat(await page.locator("#statistiques").innerText());
    assert.ok(r.ecrans <= 1.05, `${r.ecrans.toFixed(2)} écran`);
    assert.match(texte, /Exemple/);
    assert.match(texte, /Encore (une séance|\d séances) pour ta première courbe/);
    assert.equal(await page.locator("#statistiques .vide :is(a, button)").count(), 1);
    assert.equal(await page.locator("[data-total], [data-comparer], [data-bilan]").count(), 0);
  } finally { await context.close(); }
});

test("rien ne défile de côté, de 320 à 1440 px ; sur un ordinateur les deux dernières réponses se tiennent côte à côte", async () => {
  for (const width of [320, 360, 834, 1440]) {
    const { page, context } = await ouvrir("avance", "/stats?sport=running&periode=1a", { width, height: 900 });
    try {
      assert.equal((await releve(page)).large, 0, `${width} px`);
      if (width === 1440) {
        const [a, b, c] = await page.locator("main .reponse").evaluateAll(xs => xs.map(x => x.getBoundingClientRect().toJSON()));
        assert.ok(a.bottom <= b.top && Math.abs(b.top - c.top) < 2 && c.left > b.right, "une large, puis deux de front");
      }
    } finally { await context.close(); }
  }
});

test("Le nombre annoncé par « Voir les N séances » est celui de la liste ouverte, une séance en attente comprise", async () => {
  const { page, context, aller } = await ouvrir("abonne", "/stats", { changer: (data) => {
    const jour = (recul) => { const d = new Date(); d.setHours(8, 0, 0, 0); d.setDate(d.getDate() - recul); return d.toISOString(); };
    data.history = [8, 9, 10, 11, 12, 13, 14].map((recul, k) => ({ id: `s${k}`, client_event_id: `s${k}`, sport: "yoga", unit: "min", val: 40, xp: 0, date: jour(recul), created_at: jour(recul), syncStatus: "confirmed", details: { duration: 40 } }));
  } });
  const attendre = () => page.evaluate(() => { const l = window.state.history.find((x) => x.id === "s2"); l.syncStatus = "pending"; window.dispatchEvent(new Event("titan:history-updated")); });
  try {
    for (const bouton of ["[data-partager]", "[data-comparer]"]) {
      await attendre();
      await page.locator(bouton).first().click();
      const lien = page.locator('dialog[open] a[href^="/journal?du="]');
      if (bouton === "[data-partager]") await page.locator('dialog[open] [data-recul="1"]').click();
      await lien.waitFor();
      const annonce = Number((await lien.innerText()).match(/\d+/)?.[0] || 1), adresse = await lien.getAttribute("href");
      await aller(adresse);
      await page.evaluate(() => { const l = window.state.history.find((x) => x.id === "s2"); l.syncStatus = "pending"; window.dispatchEvent(new Event("titan:history-updated")); });
      assert.equal(await page.locator("[data-liste] [data-open]").count(), annonce, `${bouton} : ${adresse}`);
      await aller("/stats");
    }
  } finally { await context.close(); }
});

test("Planning : la semaine demandée par l'adresse tient quand le compte arrive, et ne passe pas à un autre compte", async () => {
  const { page, context } = await ouvrir("regulier", "/prevoir?semaine=1");
  try {
    const titre = page.locator("#pv-semaine");
    await titre.waitFor();
    await page.waitForTimeout(600);
    assert.notEqual(await titre.innerText(), "Cette semaine");
    assert.equal(await page.locator("[data-week-plan]").count(), 1);
    // Un autre compte sur le même appareil commence par sa semaine en cours.
    await page.evaluate(() => { window.state.user = { ...window.state.user, id: "00000000-0000-4000-8000-0000000000ff" }; window.dispatchEvent(new Event("titan:account-changing")); window.dispatchEvent(new Event("titan:account-changed")); });
    await page.waitForFunction(() => document.querySelector("#pv-semaine")?.textContent === "Cette semaine");
    assert.equal(new URL(page.url()).search, "");
  } finally { await context.close(); }
});
