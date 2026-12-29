// L3 : Records (PRO-12, PRO-24 à PRO-28). Un sport, le dernier record en grand, la liste avec ses gains, une page par marque. Les
// protections de l'ancien parcours records-detail-context (compte, correction, partage en retard) sont rejouées sur le nouvel écran.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, feuille, ouvrir, plat, releve } from "./_progres.mjs";
demarrer();

const grand = (page) => page.locator("[data-dernier]");
/** Un carnet connu : deux 5 km, deux 10 km, deux sorties de plus en plus longues, deux charges au squat. */
const carnet = (data) => {
  const jour = (recul) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - recul); return d.toISOString(); };
  const course = (id, recul, km, min) => ({ id, client_event_id: id, sport: "running", unit: "km", val: km, xp: 0, date: jour(recul), syncStatus: "confirmed", details: { duration: min } });
  const squat = (id, recul, kg) => ({ id, client_event_id: id, sport: "muscu_gym", unit: "kg", val: 1, xp: 0, date: jour(recul), syncStatus: "confirmed", details: { duration: 60, exercises: [{ name: "Squat", setRows: [{ weight: kg, reps: 5 }] }] } });
  data.history = [course("c1", 190, 5, 25), course("c2", 20, 5, 24.7), course("c3", 150, 10, 53), course("c4", 12, 10, 51.5), course("c5", 80, 14.2, 80), course("c6", 3, 15.8, 92), squat("m1", 40, 80), squat("m2", 9, 82.5)];
};
const connu = (chemin, options = {}) => ouvrir("regulier", chemin, { changer: carnet, ...options });

test("PRO-24 : le dernier record en grand, sans défiler, puis la liste ; les plafonds de l'écran tiennent", async () => {
  for (const [width, height] of [[360, 780], [390, 844], [1440, 900]]) {
    const { page, context, erreurs } = await connu("/records?sport=running", { width, height });
    try {
      const b = await grand(page).boundingBox();
      assert.ok(b.y + b.height <= height - (width < 700 ? 64 : 0), `le dernier record est visible à ${width} px`);
      assert.match(plat(await grand(page).innerText()), /^Nouveau, .+ 15,8\s?km Plus longue distance \+1,6 km\. Avant : 14,2 km en \p{L}+( \d{4})?\.$/u);
      assert.equal(await page.locator("main [data-filtre], main select, main input:not(.gr-lecture)").count(), 1, "un seul filtre");
      const r = await releve(page);
      assert.ok(r.mots <= 80 || width > 700, `${r.mots} mots`);
      assert.ok(r.ecrans <= 1.3, `${r.ecrans.toFixed(2)} écran`);
      assert.ok(r.commandes <= 18, `${r.commandes} commandes`);
      assert.deepEqual(r.petites, []); assert.equal(r.large, 0);
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("PRO-25, PRO-26 : 5 km et 10 km d'abord, le gain sur chaque ligne, l'histoire en un toucher", async () => {
  const { page, context } = await connu("/records?sport=running");
  try {
    const lignes = (await page.locator("[data-marques] .lig").allInnerTexts()).map(plat);
    assert.match(lignes[0], /^5 km .*−18 s depuis .* 24:42$/);
    assert.match(lignes[1], /^10 km .*−1 min 30 depuis .* 51:30$/);
    assert.ok(!lignes.some((l) => /Plus longue distance/.test(l)), "le dernier record n'est pas dit deux fois");
    await page.locator("[data-marques] .lig").first().click();
    await page.waitForURL(/record=time/);
    await page.locator("[data-marque]").waitFor();
    assert.equal(plat(await page.locator("h1").innerText()), "Record");
    assert.equal(plat(await page.locator("[data-marque] h2").first().innerText()), "5 km");
    const texte = plat(await page.locator("[data-marque]").innerText());
    assert.match(texte, /24:42/); assert.match(texte, /24:42, contre 25:00 avant/);
    assert.deepEqual(await page.locator("[data-marque] [data-battu]").evaluateAll((xs) => xs.map((x) => x.getAttribute("href"))), ["/journal?session=c2", "/journal?session=c1"]);
    assert.match(plat(await page.locator("[data-battu]").first().innerText()), /−18 s .*24:42/);
    await page.goBack(); await page.waitForURL(/\/records$/);
    await page.locator("[data-marques]").waitFor();
    // Une charge n'a pas son sport dans son identifiant : l'adresse le porte.
    await page.locator('[data-filtre="sport"]').click();
    await feuille(page).getByRole("radio", { name: /Musculation/ }).click();
    await page.locator("[data-dernier]").getByText(/82,5/).click();
    await page.waitForURL(/record=weight/);
    await page.locator("[data-marque]").waitFor();
    assert.match(plat(await page.locator("[data-marque]").innerText()), /^Squat 82,5\s?kg/);
  } finally { await context.close(); }
});

// F39 (changé exprès) : une distance jamais courue ne prend plus une ligne vide.
test("PRO-26 : un coureur sans 5 km ne voit aucune ligne vide", async () => {
  const { page, context } = await ouvrir("regulier", "/records?sport=running", { changer: (d) => { carnet(d); d.history = d.history.filter((l) => ["c5", "c6"].includes(l.id)); } });
  try {
    assert.doesNotMatch(plat(await page.locator("[data-marques]").innerText()), /(^| )(5|10) km/);
    assert.equal(await page.locator("[data-marques] .lig").count(), 1);
    assert.equal(await page.locator("[data-marques] a").count(), 1, "seule la plus longue durée s'ouvre");
  } finally { await context.close(); }
});

test("PRO-12 : le sport choisi ici est celui des Statistiques ; sans choix, le plus pratiqué", async () => {
  const { page, context, aller } = await connu("/records");
  try {
    const puce = page.locator('[data-filtre="sport"]');
    assert.equal(plat(await puce.innerText()), "Course");
    await puce.click();
    assert.ok(!(await feuille(page).innerText()).includes("Tous les sports"));
    await feuille(page).getByRole("radio", { name: /Musculation/ }).click();
    await page.waitForFunction(() => /82,5/.test(document.querySelector("[data-dernier]")?.textContent));
    assert.equal(await puce.evaluate((e) => e === document.activeElement), true, "le focus reste sur le filtre");
    await aller("/stats");
    assert.equal(plat(await page.locator('[data-filtre="sport"]').innerText()), "Muscu");
  } finally { await context.close(); }
});

test("PRO-27, PRO-28 : ni badge répété, ni illustration d'aventure ; rien à montrer se dit en une phrase", async () => {
  const { page, context } = await connu("/records?sport=running");
  try {
    assert.equal(await page.locator("main img").count(), 0);
    assert.ok(!/Ce mois-ci|repère|journal|serveur|recalcul/i.test(await page.locator("main").innerText()));
  } finally { await context.close(); }
  const vide = await ouvrir("regulier", "/records", { changer: (d) => { d.history = []; } });
  try {
    // F5 : sous la phrase, le nom des marques à venir, cachés à la lecture et sans aucun chiffre de résultat.
    const formes = vide.page.locator("#records .a-venir");
    assert.equal(await formes.evaluateAll((l) => l.length === 1 && l[0].inert && l[0].getAttribute("aria-hidden") === "true"), true);
    assert.equal(plat(await formes.innerText()), "5 km 10 km Plus longue distance Plus longue durée Plus grand dénivelé");
    await formes.evaluate((e) => { e.style.display = "none"; });
    assert.match(plat(await vide.page.locator("#records").innerText()), /^Tes meilleures marques apparaîtront ici\. Nouvelle séance$/);
    assert.equal(await vide.page.locator("[data-partager]").count(), 0);
  } finally { await vide.context.close(); }
});

test("sur ordinateur, la marque s'ouvre à droite et la liste reste ; l'adresse et le retour suivent", async () => {
  const { page, context, aller } = await connu("/records?sport=running", { width: 1440, height: 900 });
  try {
    const cote = page.locator("aside [data-marque]");
    assert.match(plat(await cote.innerText()), /Plus longue distance.*15,8\s?km/, "le dernier record est ouvert d'office");
    await page.locator("[data-marques] .lig").first().click();
    await page.waitForFunction(() => /24:42/.test(document.querySelector("aside [data-marque]")?.textContent));
    assert.match(page.url(), /record=time/);
    assert.equal(await page.locator('[data-marques] [aria-current="true"]').count(), 1);
    assert.equal(await page.locator("[data-marques] .lig").first().evaluate((e) => e === document.activeElement), true);
    await page.goBack();
    await page.waitForFunction(() => /15,8/.test(document.querySelector("aside [data-marque]")?.textContent));
    await aller("/records?sport=running&record=time%3Arunning%3A10");
    assert.match(plat(await cote.innerText()), /51:30/);
    assert.equal(plat(await page.locator("h1").innerText()), "Records", "la colonne et le titre disent le même mot");
  } finally { await context.close(); }
});

test("Partager : une image, une carte ou ses amis, toujours avec la marque affichée", async () => {
  const { page, context, erreurs } = await connu("/records?sport=running");
  try {
    await page.evaluate(() => { window.envois = []; window.sommets = []; const dessin = CanvasRenderingContext2D.prototype.fill; CanvasRenderingContext2D.prototype.fill = function (...a) { if (a[0] instanceof Path2D && this.fillStyle === "#ffd98c") window.sommets.push(this.canvas.height); return dessin.apply(this, a); }; for (const nom of ["TitanStory", "TitanCard", "TitanShare"]) { const vrai = window[nom].open; window[nom].open = (...a) => { window.envois.push([nom, structuredClone({ ...a[0], isCurrent: undefined })]); return vrai(...a); }; } });
    const partir = async (choix) => { await page.locator("main [data-partager]").click(); await feuille(page).locator(`[data-partage="${choix}"]`).click(); };
    await partir("story");
    await page.waitForFunction(() => window.envois.length === 1);
    let [nom, o] = (await page.evaluate(() => window.envois))[0];
    assert.equal(nom, "TitanStory"); assert.equal(plat(o.input.value), "15,8 km"); assert.equal(plat(o.input.previous), "14,2 km");
    // F7 : le sommet du record est peint sur la carte. F39 (changé exprès, avis du 28/12) : l'image « Champ » d'un record est celle d'une séance
    // ordinaire, sans sommet ; le record y est le grand chiffre (tests/share-story.test.mjs).
    await feuille(page).waitFor(); await page.waitForFunction(() => document.querySelector("dialog[open] .st-preview img")?.naturalWidth > 0); await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille") && document.activeElement?.hasAttribute("data-partager"));
    await partir("carte");
    await page.waitForFunction(() => document.querySelector("dialog[open] .cd-preview img")?.naturalWidth > 0);
    [nom, o] = (await page.evaluate(() => window.envois))[1];
    assert.equal(nom, "TitanCard"); assert.equal(plat(o.value), "15,8 km"); assert.equal(o.rec.previous.value, 14.2); assert.equal(plat(o.detail), "Ancien record : 14,2 km");
    assert.ok((await page.evaluate(() => window.sommets)).includes(1350), "le sommet est sur la carte");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille"));
    await partir("amis");
    [nom, o] = (await page.evaluate(() => window.envois))[2];
    assert.equal(nom, "TitanShare"); assert.equal(o.logId, "c6"); assert.match(plat(o.title), /Course à pied : .*15,8 km/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("une correction change la marque sous les yeux et retire l'image d'avant ; une marque disparue ramène à la liste", async () => {
  const { page, context, erreurs } = await connu("/records?sport=running&record=distance%3Arunning");
  try {
    const marque = page.locator("[data-marque]");
    assert.match(plat(await marque.innerText()), /15,8\s?km/);
    await page.locator("main [data-partager]").click();
    await feuille(page).locator('[data-partage="carte"]').click();
    await page.waitForFunction(() => document.querySelector("dialog[open] .cd-preview img")?.naturalWidth > 0);
    await page.evaluate(() => { window.state.history.find((l) => l.id === "c6").val = 16.4; window.dispatchEvent(new Event("titan:history-updated")); });
    await page.waitForFunction(() => /16,4/.test(document.querySelector("[data-marque]")?.textContent) && !document.querySelector("dialog[open], dialog.feuille"));
    assert.equal(await page.locator("main [data-partager]").evaluate((e) => e === document.activeElement), true);
    await page.evaluate(() => { window.state.history = []; window.dispatchEvent(new Event("titan:history-updated")); });
    await page.locator("[data-disparu]").waitFor();
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("changer de compte efface tout de suite les marques ; rien d'ancien ne se partage ensuite", async () => {
  const { page, context, erreurs } = await connu("/records?sport=running");
  try {
    const reste = await page.evaluate(() => {
      const ancien = document.querySelector("main [data-partager]"), avant = window.titanAccountTransition || {};
      window.titanAccountTransition = { active: true, epoch: (avant.epoch || 0) + 1 };
      window.dispatchEvent(new Event("titan:account-changing"));
      ancien.click();
      return { marques: document.querySelectorAll("[data-dernier], [data-marques]").length, feuilles: document.querySelectorAll("dialog[open]").length };
    });
    assert.deepEqual(reste, { marques: 0, feuilles: 0 });
    // Le nouveau compte est là, ses séances pas encore : toujours rien.
    await page.evaluate(() => { window.state.user.id = "00000000-0000-4000-8000-000000000872"; window.titanAccountTransition = { ...window.titanAccountTransition, active: false }; window.dispatchEvent(new Event("titan:account-changed")); });
    await page.waitForTimeout(100);
    assert.equal(await page.locator("[data-dernier], [data-marques]").count(), 0);
    await page.evaluate(() => { window.state.history = window.state.history.filter((l) => l.id === "c5"); window.dispatchEvent(new Event("titan:history-updated")); });
    await page.locator("[data-marques]").waitFor();
    assert.match(plat(await page.locator("[data-marques]").innerText()), /14,2\s?km/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("un compte changé sans prévenir : le toucher suivant n'agit plus sur l'ancienne marque", async () => {
  for (const quoi of ["compte", "client", "époque"]) {
    const { page, context } = await connu("/records?sport=running");
    try {
      const feuilles = await page.evaluate((quoi) => {
        if (quoi === "compte") window.state.user.id = "00000000-0000-4000-8000-000000000872";
        if (quoi === "client") window.titanClient = { ...window.titanClient };
        if (quoi === "époque") window.titanAccountTransition = { active: false, epoch: (window.titanAccountTransition?.epoch || 0) + 1 };
        document.querySelector("main [data-partager]").click();
        return document.querySelectorAll("dialog[open], [data-dernier]").length;
      }, quoi);
      assert.equal(feuilles, 0, quoi);
    } finally { await context.close(); }
  }
});

test("ouvrir un record d'un autre sport ne change pas le sport choisi pour les trois vues", async () => {
  const { page, context, aller } = await connu("/stats");
  const choisi = async () => plat(await page.locator('[data-filtre="sport"]').innerText());
  try {
    assert.equal(await choisi(), "Tous les sports");
    await aller("/records?sport=muscu_gym&record=" + encodeURIComponent(await page.evaluate(() => window.TitanReponses.records(window.state.history, { sport: "muscu_gym" }).liste[0].id)));
    await page.locator("[data-marque]").waitFor();
    await aller("/stats");
    assert.equal(await choisi(), "Tous les sports");
  } finally { await context.close(); }
});

test("une nouvelle du carnet qui ne change aucun record laisse la page en place", async () => {
  for (const width of [390, 1440]) {
    const { page, context } = await connu("/records", { width, height: 900 });
    try {
      const lien = await page.locator("[data-marques] a").first().elementHandle();
      await page.evaluate(() => window.dispatchEvent(new Event("titan:history-updated")));
      await page.waitForTimeout(150);
      assert.equal(await lien.evaluate((e) => e.isConnected), true, `${width} px : la ligne sous le doigt est restée la même`);
    } finally { await context.close(); }
  }
});
