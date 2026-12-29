// N6 : le passage de l'ancienne Aventure à l'Atlas, vu du site. Le serveur simulé rend la même réponse que la migration v2-31 ; la règle est la vraie
// (js/core/atlas-passage.js). Aucun hôte externe n'est joint.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ouvrir, ancien, carte, lieu, plein, feuille, demarrer, axe, plat, refermee } from "./_atlas.mjs";
import { noter, resultat } from "./_aventure.mjs";
demarrer();

const DATES = ["2026-03-03", "2026-03-10", "2026-03-20", "2026-04-02", "2026-04-15", "2026-05-01", "2026-05-20", "2026-06-02", "2026-06-12"];
const aube = (n) => ({ n, dates: DATES.slice(0, n) });
const ecran = (page) => plein(page, "passage");
const allumees = (page) => page.evaluate(() => [...document.querySelectorAll(".at-lieux .allumee")].map((b) => b.dataset.lieu).sort());
const phrases = async (page) => (await ecran(page).locator("[data-phrase]").allInnerTexts()).map(plat);
const cordee = (ouverte) => (data) => { data.flags["screens.cordee_commune"] = data.rpc.titan_feature_flags_v1.flags["screens.cordee_commune"] = ouverte; };
/** Rien ne dépasse en largeur, le bouton est visible sans défiler, et chaque commande fait au moins 44 px. */
const tient = async (page, ou) => assert.deepEqual(await page.evaluate(() => {
  const d = [...document.querySelectorAll("dialog[open]")].pop(), b = d.querySelector("[data-fin]").getBoundingClientRect();
  return { large: d.scrollWidth - d.clientWidth, bouton: b.height >= 43.5 && b.bottom <= innerHeight + 0.5 && b.top >= 0 };
}), { large: 0, bouton: true }, ou);
/** Chaque feu se voit en entier, son halo compris, et le chemin parcouru ne sort d'aucun côté. */
const feuxEntiers = async (page, ou) => assert.deepEqual(await page.evaluate(() => {
  const v = document.querySelector(".at-vallee").getBoundingClientRect();
  const dehors = [...document.querySelectorAll(".at-vallee path.fait")].map((t) => t.getBoundingClientRect()).filter((r) => r.left < v.left + 8 || r.right > v.right - 8 || r.top < v.top + 8 || r.bottom > v.bottom - 8).map((r) => `chemin ${Math.round(r.left)} à ${Math.round(r.right)}`);
  return dehors.concat([...document.querySelectorAll(".at-vallee [data-feu]")].filter((f) => { const r = f.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; return x - 24 < v.left || x + 24 > v.right || y - 24 < v.top || y + 24 > v.bottom; }).map((f) => f.dataset.feu));
}), [], ou);
/** Ferme le passage et l'accueil du personnage, puis écoute Isaure jusqu'à ses réponses. */
async function entrer(page) {
  await ecran(page).locator("[data-fin]").click();
  await plein(page, "creation").locator("[data-fin]").click();
  const scene = plein(page, "scene");
  await scene.locator("[data-suite], [data-reponse]").first().waitFor();
  while (await scene.locator("[data-suite]").count()) await scene.locator("[data-suite]").click();
  return scene;
}
async function quitterScene(page, scene) { await scene.locator('[data-reponse="commencer"]').click(); await scene.locator("[data-fin]").click(); await refermee(page); }

for (const ouverte of [false, true]) test(`plusieurs mondes ouverts, Cordée ${ouverte ? "ouverte" : "fermée"} : deux phrases, puis la carte avec ses neuf balises ; l'écran ne revient pas`, async () => {
  const f = await ouvrir("regulier", "/adventure", { ...ancien({ aube: aube(9), marees: { n: 4, dates: [] }, forge: { n: 2, dates: [] } }), changer: cordee(ouverte) }), { page } = f;
  try {
    await ecran(page).waitFor();
    assert.equal(plat(await ecran(page).locator("h2").innerText()), "Tes balises brûlent toujours");
    assert.deepEqual(await phrases(page), ["Tes 15 balises sont gardées, comme ton niveau et tes séances.", "Maintenant, chaque jour où tu bouges ouvre le chemin que tu choisis."]);
    assert.equal(await ecran(page).locator("[data-feu]").count(), 9);
    assert.deepEqual((await ecran(page).locator("[data-garde]").allInnerTexts()).map(plat), ["L’archipel des Marées 4 balises, bientôt", "Les forges d’Obsidienne 2 balises, bientôt"]);
    assert.equal(new Set(await ecran(page).locator("[data-garde] > img").evaluateAll((v) => v.map((i) => Math.round(i.getBoundingClientRect().top)))).size, 1, "les terres sont à la même hauteur, même si un nom prend deux lignes");
    await axe(page, "passage");
    await tient(page, "390");
    await feuxEntiers(page, "390");
    await page.setViewportSize({ width: 320, height: 568 });
    await tient(page, "320");
    await page.waitForFunction(() => document.querySelector(".at-vallee .at-plan").getBoundingClientRect().width < 360);
    await feuxEntiers(page, "320");
    const cache = () => page.evaluate(() => { const d = document.querySelector(".at-passage"); return d.scrollHeight - d.clientHeight; });
    assert.equal(await cache(), 0, "320 : tout se lit sans défiler");
    await page.setViewportSize({ width: 844, height: 390 });
    await tient(page, "couché");
    await page.setViewportSize({ width: 390, height: 844 });
    const scene = await entrer(page);
    await scene.locator('[data-reponse="commencer"]').click();
    assert.doesNotMatch(plat(await scene.innerText()), /Rallume/, "la balise du hameau brûle déjà");
    await scene.locator("[data-fin]").click();
    await refermee(page);
    await carte(page);
    assert.deepEqual(await allumees(page), ["atelier", "cercle", "halte", "hameau", "ilot", "montee", "pont", "porte", "refuge"]);
    assert.equal(await page.evaluate(() => { const r = document.createRange(), s = document.querySelector(".cr-main [data-compte]"); r.selectNodeContents(s); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; }), 1, "l'avancée tient sur une ligne, au-dessus des lieux");
    await page.reload();
    await carte(page);
    assert.equal(await ecran(page).count(), 0);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("0 sous le titre de la carte, ni nom de lieu ni chemin : à 390, à 320, et en grandes lettres", async () => {
  const depart = ancien({ aube: aube(9) });
  depart.depart.etat.regions.aube.faits["scene.debut"] = 1;
  const f = await ouvrir("regulier", "/adventure", depart), { page } = f;
  try {
    await ecran(page).locator("[data-fin]").click();
    await plein(page, "creation").locator("[data-fin]").click();
    await carte(page);
    await refermee(page); // la carte est déjà là, derrière le panneau : sans cette attente, la photo du titre pouvait montrer le panneau
    const titre = () => page.evaluate(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"]').getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, h: r.height, versX: r.x + 60 - (n.x + n.width / 2), versY: r.bottom - 14 - n.bottom }; });
    /** Les noms que l'on voit encore alors que le titre les coupe. */
    const coupes = () => page.evaluate(() => { const bas = document.querySelector(".asc-page-head").getBoundingClientRect().bottom; return [...document.querySelectorAll(".at-lieux > li")].filter((li) => li.querySelector(".at-nom").getBoundingClientRect().top < bas && Number(getComputedStyle(li).opacity) > 0).map((li) => li.textContent); });
    assert.deepEqual(await coupes(), [], "à l'ouverture");
    for (const [width, height, lettres] of [[390, 844, "100%"], [320, 568, "100%"], [390, 844, "200%"]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate((t) => { document.documentElement.style.setProperty("font-size", t, "important"); }, lettres);
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      // Le ponton glisse sous le titre, comme avec un doigt.
      const { versX, versY } = await titre(), sol = await page.evaluate(() => { const b = document.querySelector("[data-at-feuille]").getBoundingClientRect(); return b.top; });
      await page.evaluate(({ dx, dy, y }) => {
        const c = document.querySelector("[data-at-carte]"), e = (type, px, py) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: px, clientY: py, buttons: type === "pointerup" ? 0 : 1 }));
        e("pointerdown", 150, y); e("pointermove", 150 + dx / 2, y + dy / 2); e("pointermove", 150 + dx, y + dy); e("pointerup", 150 + dx, y + dy);
      }, { dx: versX, dy: versY, y: sol - 20 });
      await page.waitForFunction(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"] .at-nom').getBoundingClientRect(); return n.top < r.bottom - 4 && n.bottom > r.top && n.left < r.right && n.right > r.left; });
      // Le fond du titre, sans ses lettres : le navigateur les lisse en gris ou en couleur selon ce qui est affiché derrière (Chromium 161), et la
      // carte pourrait se cacher dessous.
      const lettresVues = (oui) => page.evaluate((v) => { document.querySelector(".cr-nom").style.visibility = v; }, oui ? "" : "hidden");
      const t = await titre(), clip = { x: t.x, y: t.y, width: t.l, height: t.h };
      await lettresVues(false);
      const avec = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = "hidden"; });
      const sans = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = ""; });
      await lettresVues(true);
      assert.ok(avec.equals(sans), `${width} px, lettres à ${lettres} : la carte se voit sous le titre`);
      assert.deepEqual(await coupes(), [], `${width} px, lettres à ${lettres} : un nom à moitié sous le titre`);
    }
  } finally { await f.context.close(); }
});

test("1 sous le titre de la carte, ni nom de lieu ni chemin : à 390, à 320, et en grandes lettres", async () => {
  const depart = ancien({ aube: aube(9) });
  depart.depart.etat.regions.aube.faits["scene.debut"] = 1;
  const f = await ouvrir("regulier", "/adventure", depart), { page } = f;
  try {
    await ecran(page).locator("[data-fin]").click();
    await plein(page, "creation").locator("[data-fin]").click();
    await carte(page);
    await refermee(page); // la carte est déjà là, derrière le panneau : sans cette attente, la photo du titre pouvait montrer le panneau
    const titre = () => page.evaluate(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"]').getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, h: r.height, versX: r.x + 60 - (n.x + n.width / 2), versY: r.bottom - 14 - n.bottom }; });
    /** Les noms que l'on voit encore alors que le titre les coupe. */
    const coupes = () => page.evaluate(() => { const bas = document.querySelector(".asc-page-head").getBoundingClientRect().bottom; return [...document.querySelectorAll(".at-lieux > li")].filter((li) => li.querySelector(".at-nom").getBoundingClientRect().top < bas && Number(getComputedStyle(li).opacity) > 0).map((li) => li.textContent); });
    assert.deepEqual(await coupes(), [], "à l'ouverture");
    for (const [width, height, lettres] of [[390, 844, "100%"], [320, 568, "100%"], [390, 844, "200%"]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate((t) => { document.documentElement.style.setProperty("font-size", t, "important"); }, lettres);
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      // Le ponton glisse sous le titre, comme avec un doigt.
      const { versX, versY } = await titre(), sol = await page.evaluate(() => { const b = document.querySelector("[data-at-feuille]").getBoundingClientRect(); return b.top; });
      await page.evaluate(({ dx, dy, y }) => {
        const c = document.querySelector("[data-at-carte]"), e = (type, px, py) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: px, clientY: py, buttons: type === "pointerup" ? 0 : 1 }));
        e("pointerdown", 150, y); e("pointermove", 150 + dx / 2, y + dy / 2); e("pointermove", 150 + dx, y + dy); e("pointerup", 150 + dx, y + dy);
      }, { dx: versX, dy: versY, y: sol - 20 });
      await page.waitForFunction(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"] .at-nom').getBoundingClientRect(); return n.top < r.bottom - 4 && n.bottom > r.top && n.left < r.right && n.right > r.left; });
      // Le fond du titre, sans ses lettres : le navigateur les lisse en gris ou en couleur selon ce qui est affiché derrière (Chromium 161), et la
      // carte pourrait se cacher dessous.
      const lettresVues = (oui) => page.evaluate((v) => { document.querySelector(".cr-nom").style.visibility = v; }, oui ? "" : "hidden");
      const t = await titre(), clip = { x: t.x, y: t.y, width: t.l, height: t.h };
      await lettresVues(false);
      const avec = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = "hidden"; });
      const sans = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = ""; });
      await lettresVues(true);
      assert.ok(avec.equals(sans), `${width} px, lettres à ${lettres} : la carte se voit sous le titre`);
      assert.deepEqual(await coupes(), [], `${width} px, lettres à ${lettres} : un nom à moitié sous le titre`);
    }
  } finally { await f.context.close(); }
});

test("2 sous le titre de la carte, ni nom de lieu ni chemin : à 390, à 320, et en grandes lettres", async () => {
  const depart = ancien({ aube: aube(9) });
  depart.depart.etat.regions.aube.faits["scene.debut"] = 1;
  const f = await ouvrir("regulier", "/adventure", depart), { page } = f;
  try {
    await ecran(page).locator("[data-fin]").click();
    await plein(page, "creation").locator("[data-fin]").click();
    await carte(page);
    await refermee(page); // la carte est déjà là, derrière le panneau : sans cette attente, la photo du titre pouvait montrer le panneau
    const titre = () => page.evaluate(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"]').getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, h: r.height, versX: r.x + 60 - (n.x + n.width / 2), versY: r.bottom - 14 - n.bottom }; });
    /** Les noms que l'on voit encore alors que le titre les coupe. */
    const coupes = () => page.evaluate(() => { const bas = document.querySelector(".asc-page-head").getBoundingClientRect().bottom; return [...document.querySelectorAll(".at-lieux > li")].filter((li) => li.querySelector(".at-nom").getBoundingClientRect().top < bas && Number(getComputedStyle(li).opacity) > 0).map((li) => li.textContent); });
    assert.deepEqual(await coupes(), [], "à l'ouverture");
    for (const [width, height, lettres] of [[390, 844, "100%"], [320, 568, "100%"], [390, 844, "200%"]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate((t) => { document.documentElement.style.setProperty("font-size", t, "important"); }, lettres);
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      // Le ponton glisse sous le titre, comme avec un doigt.
      const { versX, versY } = await titre(), sol = await page.evaluate(() => { const b = document.querySelector("[data-at-feuille]").getBoundingClientRect(); return b.top; });
      await page.evaluate(({ dx, dy, y }) => {
        const c = document.querySelector("[data-at-carte]"), e = (type, px, py) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: px, clientY: py, buttons: type === "pointerup" ? 0 : 1 }));
        e("pointerdown", 150, y); e("pointermove", 150 + dx / 2, y + dy / 2); e("pointermove", 150 + dx, y + dy); e("pointerup", 150 + dx, y + dy);
      }, { dx: versX, dy: versY, y: sol - 20 });
      await page.waitForFunction(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"] .at-nom').getBoundingClientRect(); return n.top < r.bottom - 4 && n.bottom > r.top && n.left < r.right && n.right > r.left; });
      // Le fond du titre, sans ses lettres : le navigateur les lisse en gris ou en couleur selon ce qui est affiché derrière (Chromium 161), et la
      // carte pourrait se cacher dessous.
      const lettresVues = (oui) => page.evaluate((v) => { document.querySelector(".cr-nom").style.visibility = v; }, oui ? "" : "hidden");
      const t = await titre(), clip = { x: t.x, y: t.y, width: t.l, height: t.h };
      await lettresVues(false);
      const avec = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = "hidden"; });
      const sans = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = ""; });
      await lettresVues(true);
      assert.ok(avec.equals(sans), `${width} px, lettres à ${lettres} : la carte se voit sous le titre`);
      assert.deepEqual(await coupes(), [], `${width} px, lettres à ${lettres} : un nom à moitié sous le titre`);
    }
  } finally { await f.context.close(); }
});

test("3 sous le titre de la carte, ni nom de lieu ni chemin : à 390, à 320, et en grandes lettres", async () => {
  const depart = ancien({ aube: aube(9) });
  depart.depart.etat.regions.aube.faits["scene.debut"] = 1;
  const f = await ouvrir("regulier", "/adventure", depart), { page } = f;
  try {
    await ecran(page).locator("[data-fin]").click();
    await plein(page, "creation").locator("[data-fin]").click();
    await carte(page);
    await refermee(page); // la carte est déjà là, derrière le panneau : sans cette attente, la photo du titre pouvait montrer le panneau
    const titre = () => page.evaluate(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"]').getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, h: r.height, versX: r.x + 60 - (n.x + n.width / 2), versY: r.bottom - 14 - n.bottom }; });
    /** Les noms que l'on voit encore alors que le titre les coupe. */
    const coupes = () => page.evaluate(() => { const bas = document.querySelector(".asc-page-head").getBoundingClientRect().bottom; return [...document.querySelectorAll(".at-lieux > li")].filter((li) => li.querySelector(".at-nom").getBoundingClientRect().top < bas && Number(getComputedStyle(li).opacity) > 0).map((li) => li.textContent); });
    assert.deepEqual(await coupes(), [], "à l'ouverture");
    for (const [width, height, lettres] of [[390, 844, "100%"], [320, 568, "100%"], [390, 844, "200%"]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate((t) => { document.documentElement.style.setProperty("font-size", t, "important"); }, lettres);
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      // Le ponton glisse sous le titre, comme avec un doigt.
      const { versX, versY } = await titre(), sol = await page.evaluate(() => { const b = document.querySelector("[data-at-feuille]").getBoundingClientRect(); return b.top; });
      await page.evaluate(({ dx, dy, y }) => {
        const c = document.querySelector("[data-at-carte]"), e = (type, px, py) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: px, clientY: py, buttons: type === "pointerup" ? 0 : 1 }));
        e("pointerdown", 150, y); e("pointermove", 150 + dx / 2, y + dy / 2); e("pointermove", 150 + dx, y + dy); e("pointerup", 150 + dx, y + dy);
      }, { dx: versX, dy: versY, y: sol - 20 });
      await page.waitForFunction(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"] .at-nom').getBoundingClientRect(); return n.top < r.bottom - 4 && n.bottom > r.top && n.left < r.right && n.right > r.left; });
      // Le fond du titre, sans ses lettres : le navigateur les lisse en gris ou en couleur selon ce qui est affiché derrière (Chromium 161), et la
      // carte pourrait se cacher dessous.
      const lettresVues = (oui) => page.evaluate((v) => { document.querySelector(".cr-nom").style.visibility = v; }, oui ? "" : "hidden");
      const t = await titre(), clip = { x: t.x, y: t.y, width: t.l, height: t.h };
      await lettresVues(false);
      const avec = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = "hidden"; });
      const sans = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = ""; });
      await lettresVues(true);
      assert.ok(avec.equals(sans), `${width} px, lettres à ${lettres} : la carte se voit sous le titre`);
      assert.deepEqual(await coupes(), [], `${width} px, lettres à ${lettres} : un nom à moitié sous le titre`);
    }
  } finally { await f.context.close(); }
});

test("4 sous le titre de la carte, ni nom de lieu ni chemin : à 390, à 320, et en grandes lettres", async () => {
  const depart = ancien({ aube: aube(9) });
  depart.depart.etat.regions.aube.faits["scene.debut"] = 1;
  const f = await ouvrir("regulier", "/adventure", depart), { page } = f;
  try {
    await ecran(page).locator("[data-fin]").click();
    await plein(page, "creation").locator("[data-fin]").click();
    await carte(page);
    await refermee(page); // la carte est déjà là, derrière le panneau : sans cette attente, la photo du titre pouvait montrer le panneau
    const titre = () => page.evaluate(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"]').getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, h: r.height, versX: r.x + 60 - (n.x + n.width / 2), versY: r.bottom - 14 - n.bottom }; });
    /** Les noms que l'on voit encore alors que le titre les coupe. */
    const coupes = () => page.evaluate(() => { const bas = document.querySelector(".asc-page-head").getBoundingClientRect().bottom; return [...document.querySelectorAll(".at-lieux > li")].filter((li) => li.querySelector(".at-nom").getBoundingClientRect().top < bas && Number(getComputedStyle(li).opacity) > 0).map((li) => li.textContent); });
    assert.deepEqual(await coupes(), [], "à l'ouverture");
    for (const [width, height, lettres] of [[390, 844, "100%"], [320, 568, "100%"], [390, 844, "200%"]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate((t) => { document.documentElement.style.setProperty("font-size", t, "important"); }, lettres);
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      // Le ponton glisse sous le titre, comme avec un doigt.
      const { versX, versY } = await titre(), sol = await page.evaluate(() => { const b = document.querySelector("[data-at-feuille]").getBoundingClientRect(); return b.top; });
      await page.evaluate(({ dx, dy, y }) => {
        const c = document.querySelector("[data-at-carte]"), e = (type, px, py) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: px, clientY: py, buttons: type === "pointerup" ? 0 : 1 }));
        e("pointerdown", 150, y); e("pointermove", 150 + dx / 2, y + dy / 2); e("pointermove", 150 + dx, y + dy); e("pointerup", 150 + dx, y + dy);
      }, { dx: versX, dy: versY, y: sol - 20 });
      await page.waitForFunction(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"] .at-nom').getBoundingClientRect(); return n.top < r.bottom - 4 && n.bottom > r.top && n.left < r.right && n.right > r.left; });
      // Le fond du titre, sans ses lettres : le navigateur les lisse en gris ou en couleur selon ce qui est affiché derrière (Chromium 161), et la
      // carte pourrait se cacher dessous.
      const lettresVues = (oui) => page.evaluate((v) => { document.querySelector(".cr-nom").style.visibility = v; }, oui ? "" : "hidden");
      const t = await titre(), clip = { x: t.x, y: t.y, width: t.l, height: t.h };
      await lettresVues(false);
      const avec = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = "hidden"; });
      const sans = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = ""; });
      await lettresVues(true);
      assert.ok(avec.equals(sans), `${width} px, lettres à ${lettres} : la carte se voit sous le titre`);
      assert.deepEqual(await coupes(), [], `${width} px, lettres à ${lettres} : un nom à moitié sous le titre`);
    }
  } finally { await f.context.close(); }
});

test("5 sous le titre de la carte, ni nom de lieu ni chemin : à 390, à 320, et en grandes lettres", async () => {
  const depart = ancien({ aube: aube(9) });
  depart.depart.etat.regions.aube.faits["scene.debut"] = 1;
  const f = await ouvrir("regulier", "/adventure", depart), { page } = f;
  try {
    await ecran(page).locator("[data-fin]").click();
    await plein(page, "creation").locator("[data-fin]").click();
    await carte(page);
    await refermee(page); // la carte est déjà là, derrière le panneau : sans cette attente, la photo du titre pouvait montrer le panneau
    const titre = () => page.evaluate(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"]').getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, h: r.height, versX: r.x + 60 - (n.x + n.width / 2), versY: r.bottom - 14 - n.bottom }; });
    /** Les noms que l'on voit encore alors que le titre les coupe. */
    const coupes = () => page.evaluate(() => { const bas = document.querySelector(".asc-page-head").getBoundingClientRect().bottom; return [...document.querySelectorAll(".at-lieux > li")].filter((li) => li.querySelector(".at-nom").getBoundingClientRect().top < bas && Number(getComputedStyle(li).opacity) > 0).map((li) => li.textContent); });
    assert.deepEqual(await coupes(), [], "à l'ouverture");
    for (const [width, height, lettres] of [[390, 844, "100%"], [320, 568, "100%"], [390, 844, "200%"]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate((t) => { document.documentElement.style.setProperty("font-size", t, "important"); }, lettres);
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      // Le ponton glisse sous le titre, comme avec un doigt.
      const { versX, versY } = await titre(), sol = await page.evaluate(() => { const b = document.querySelector("[data-at-feuille]").getBoundingClientRect(); return b.top; });
      await page.evaluate(({ dx, dy, y }) => {
        const c = document.querySelector("[data-at-carte]"), e = (type, px, py) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: px, clientY: py, buttons: type === "pointerup" ? 0 : 1 }));
        e("pointerdown", 150, y); e("pointermove", 150 + dx / 2, y + dy / 2); e("pointermove", 150 + dx, y + dy); e("pointerup", 150 + dx, y + dy);
      }, { dx: versX, dy: versY, y: sol - 20 });
      await page.waitForFunction(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"] .at-nom').getBoundingClientRect(); return n.top < r.bottom - 4 && n.bottom > r.top && n.left < r.right && n.right > r.left; });
      // Le fond du titre, sans ses lettres : le navigateur les lisse en gris ou en couleur selon ce qui est affiché derrière (Chromium 161), et la
      // carte pourrait se cacher dessous.
      const lettresVues = (oui) => page.evaluate((v) => { document.querySelector(".cr-nom").style.visibility = v; }, oui ? "" : "hidden");
      const t = await titre(), clip = { x: t.x, y: t.y, width: t.l, height: t.h };
      await lettresVues(false);
      const avec = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = "hidden"; });
      const sans = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = ""; });
      await lettresVues(true);
      assert.ok(avec.equals(sans), `${width} px, lettres à ${lettres} : la carte se voit sous le titre`);
      assert.deepEqual(await coupes(), [], `${width} px, lettres à ${lettres} : un nom à moitié sous le titre`);
    }
  } finally { await f.context.close(); }
});

test("6 sous le titre de la carte, ni nom de lieu ni chemin : à 390, à 320, et en grandes lettres", async () => {
  const depart = ancien({ aube: aube(9) });
  depart.depart.etat.regions.aube.faits["scene.debut"] = 1;
  const f = await ouvrir("regulier", "/adventure", depart), { page } = f;
  try {
    await ecran(page).locator("[data-fin]").click();
    await plein(page, "creation").locator("[data-fin]").click();
    await carte(page);
    await refermee(page); // la carte est déjà là, derrière le panneau : sans cette attente, la photo du titre pouvait montrer le panneau
    const titre = () => page.evaluate(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"]').getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, h: r.height, versX: r.x + 60 - (n.x + n.width / 2), versY: r.bottom - 14 - n.bottom }; });
    /** Les noms que l'on voit encore alors que le titre les coupe. */
    const coupes = () => page.evaluate(() => { const bas = document.querySelector(".asc-page-head").getBoundingClientRect().bottom; return [...document.querySelectorAll(".at-lieux > li")].filter((li) => li.querySelector(".at-nom").getBoundingClientRect().top < bas && Number(getComputedStyle(li).opacity) > 0).map((li) => li.textContent); });
    assert.deepEqual(await coupes(), [], "à l'ouverture");
    for (const [width, height, lettres] of [[390, 844, "100%"], [320, 568, "100%"], [390, 844, "200%"]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate((t) => { document.documentElement.style.setProperty("font-size", t, "important"); }, lettres);
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      // Le ponton glisse sous le titre, comme avec un doigt.
      const { versX, versY } = await titre(), sol = await page.evaluate(() => { const b = document.querySelector("[data-at-feuille]").getBoundingClientRect(); return b.top; });
      await page.evaluate(({ dx, dy, y }) => {
        const c = document.querySelector("[data-at-carte]"), e = (type, px, py) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: px, clientY: py, buttons: type === "pointerup" ? 0 : 1 }));
        e("pointerdown", 150, y); e("pointermove", 150 + dx / 2, y + dy / 2); e("pointermove", 150 + dx, y + dy); e("pointerup", 150 + dx, y + dy);
      }, { dx: versX, dy: versY, y: sol - 20 });
      await page.waitForFunction(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"] .at-nom').getBoundingClientRect(); return n.top < r.bottom - 4 && n.bottom > r.top && n.left < r.right && n.right > r.left; });
      // Le fond du titre, sans ses lettres : le navigateur les lisse en gris ou en couleur selon ce qui est affiché derrière (Chromium 161), et la
      // carte pourrait se cacher dessous.
      const lettresVues = (oui) => page.evaluate((v) => { document.querySelector(".cr-nom").style.visibility = v; }, oui ? "" : "hidden");
      const t = await titre(), clip = { x: t.x, y: t.y, width: t.l, height: t.h };
      await lettresVues(false);
      const avec = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = "hidden"; });
      const sans = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = ""; });
      await lettresVues(true);
      assert.ok(avec.equals(sans), `${width} px, lettres à ${lettres} : la carte se voit sous le titre`);
      assert.deepEqual(await coupes(), [], `${width} px, lettres à ${lettres} : un nom à moitié sous le titre`);
    }
  } finally { await f.context.close(); }
});

test("7 sous le titre de la carte, ni nom de lieu ni chemin : à 390, à 320, et en grandes lettres", async () => {
  const depart = ancien({ aube: aube(9) });
  depart.depart.etat.regions.aube.faits["scene.debut"] = 1;
  const f = await ouvrir("regulier", "/adventure", depart), { page } = f;
  try {
    await ecran(page).locator("[data-fin]").click();
    await plein(page, "creation").locator("[data-fin]").click();
    await carte(page);
    await refermee(page); // la carte est déjà là, derrière le panneau : sans cette attente, la photo du titre pouvait montrer le panneau
    const titre = () => page.evaluate(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"]').getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, h: r.height, versX: r.x + 60 - (n.x + n.width / 2), versY: r.bottom - 14 - n.bottom }; });
    /** Les noms que l'on voit encore alors que le titre les coupe. */
    const coupes = () => page.evaluate(() => { const bas = document.querySelector(".asc-page-head").getBoundingClientRect().bottom; return [...document.querySelectorAll(".at-lieux > li")].filter((li) => li.querySelector(".at-nom").getBoundingClientRect().top < bas && Number(getComputedStyle(li).opacity) > 0).map((li) => li.textContent); });
    assert.deepEqual(await coupes(), [], "à l'ouverture");
    for (const [width, height, lettres] of [[390, 844, "100%"], [320, 568, "100%"], [390, 844, "200%"]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate((t) => { document.documentElement.style.setProperty("font-size", t, "important"); }, lettres);
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      // Le ponton glisse sous le titre, comme avec un doigt.
      const { versX, versY } = await titre(), sol = await page.evaluate(() => { const b = document.querySelector("[data-at-feuille]").getBoundingClientRect(); return b.top; });
      await page.evaluate(({ dx, dy, y }) => {
        const c = document.querySelector("[data-at-carte]"), e = (type, px, py) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: px, clientY: py, buttons: type === "pointerup" ? 0 : 1 }));
        e("pointerdown", 150, y); e("pointermove", 150 + dx / 2, y + dy / 2); e("pointermove", 150 + dx, y + dy); e("pointerup", 150 + dx, y + dy);
      }, { dx: versX, dy: versY, y: sol - 20 });
      await page.waitForFunction(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"] .at-nom').getBoundingClientRect(); return n.top < r.bottom - 4 && n.bottom > r.top && n.left < r.right && n.right > r.left; });
      // Le fond du titre, sans ses lettres : le navigateur les lisse en gris ou en couleur selon ce qui est affiché derrière (Chromium 161), et la
      // carte pourrait se cacher dessous.
      const lettresVues = (oui) => page.evaluate((v) => { document.querySelector(".cr-nom").style.visibility = v; }, oui ? "" : "hidden");
      const t = await titre(), clip = { x: t.x, y: t.y, width: t.l, height: t.h };
      await lettresVues(false);
      const avec = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = "hidden"; });
      const sans = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = ""; });
      await lettresVues(true);
      assert.ok(avec.equals(sans), `${width} px, lettres à ${lettres} : la carte se voit sous le titre`);
      assert.deepEqual(await coupes(), [], `${width} px, lettres à ${lettres} : un nom à moitié sous le titre`);
    }
  } finally { await f.context.close(); }
});

test("8 sous le titre de la carte, ni nom de lieu ni chemin : à 390, à 320, et en grandes lettres", async () => {
  const depart = ancien({ aube: aube(9) });
  depart.depart.etat.regions.aube.faits["scene.debut"] = 1;
  const f = await ouvrir("regulier", "/adventure", depart), { page } = f;
  try {
    await ecran(page).locator("[data-fin]").click();
    await plein(page, "creation").locator("[data-fin]").click();
    await carte(page);
    await refermee(page); // la carte est déjà là, derrière le panneau : sans cette attente, la photo du titre pouvait montrer le panneau
    const titre = () => page.evaluate(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"]').getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, h: r.height, versX: r.x + 60 - (n.x + n.width / 2), versY: r.bottom - 14 - n.bottom }; });
    /** Les noms que l'on voit encore alors que le titre les coupe. */
    const coupes = () => page.evaluate(() => { const bas = document.querySelector(".asc-page-head").getBoundingClientRect().bottom; return [...document.querySelectorAll(".at-lieux > li")].filter((li) => li.querySelector(".at-nom").getBoundingClientRect().top < bas && Number(getComputedStyle(li).opacity) > 0).map((li) => li.textContent); });
    assert.deepEqual(await coupes(), [], "à l'ouverture");
    for (const [width, height, lettres] of [[390, 844, "100%"], [320, 568, "100%"], [390, 844, "200%"]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate((t) => { document.documentElement.style.setProperty("font-size", t, "important"); }, lettres);
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      // Le ponton glisse sous le titre, comme avec un doigt.
      const { versX, versY } = await titre(), sol = await page.evaluate(() => { const b = document.querySelector("[data-at-feuille]").getBoundingClientRect(); return b.top; });
      await page.evaluate(({ dx, dy, y }) => {
        const c = document.querySelector("[data-at-carte]"), e = (type, px, py) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: px, clientY: py, buttons: type === "pointerup" ? 0 : 1 }));
        e("pointerdown", 150, y); e("pointermove", 150 + dx / 2, y + dy / 2); e("pointermove", 150 + dx, y + dy); e("pointerup", 150 + dx, y + dy);
      }, { dx: versX, dy: versY, y: sol - 20 });
      await page.waitForFunction(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"] .at-nom').getBoundingClientRect(); return n.top < r.bottom - 4 && n.bottom > r.top && n.left < r.right && n.right > r.left; });
      // Le fond du titre, sans ses lettres : le navigateur les lisse en gris ou en couleur selon ce qui est affiché derrière (Chromium 161), et la
      // carte pourrait se cacher dessous.
      const lettresVues = (oui) => page.evaluate((v) => { document.querySelector(".cr-nom").style.visibility = v; }, oui ? "" : "hidden");
      const t = await titre(), clip = { x: t.x, y: t.y, width: t.l, height: t.h };
      await lettresVues(false);
      const avec = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = "hidden"; });
      const sans = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = ""; });
      await lettresVues(true);
      assert.ok(avec.equals(sans), `${width} px, lettres à ${lettres} : la carte se voit sous le titre`);
      assert.deepEqual(await coupes(), [], `${width} px, lettres à ${lettres} : un nom à moitié sous le titre`);
    }
  } finally { await f.context.close(); }
});

test("9 sous le titre de la carte, ni nom de lieu ni chemin : à 390, à 320, et en grandes lettres", async () => {
  const depart = ancien({ aube: aube(9) });
  depart.depart.etat.regions.aube.faits["scene.debut"] = 1;
  const f = await ouvrir("regulier", "/adventure", depart), { page } = f;
  try {
    await ecran(page).locator("[data-fin]").click();
    await plein(page, "creation").locator("[data-fin]").click();
    await carte(page);
    await refermee(page); // la carte est déjà là, derrière le panneau : sans cette attente, la photo du titre pouvait montrer le panneau
    const titre = () => page.evaluate(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"]').getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, h: r.height, versX: r.x + 60 - (n.x + n.width / 2), versY: r.bottom - 14 - n.bottom }; });
    /** Les noms que l'on voit encore alors que le titre les coupe. */
    const coupes = () => page.evaluate(() => { const bas = document.querySelector(".asc-page-head").getBoundingClientRect().bottom; return [...document.querySelectorAll(".at-lieux > li")].filter((li) => li.querySelector(".at-nom").getBoundingClientRect().top < bas && Number(getComputedStyle(li).opacity) > 0).map((li) => li.textContent); });
    assert.deepEqual(await coupes(), [], "à l'ouverture");
    for (const [width, height, lettres] of [[390, 844, "100%"], [320, 568, "100%"], [390, 844, "200%"]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate((t) => { document.documentElement.style.setProperty("font-size", t, "important"); }, lettres);
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      // Le ponton glisse sous le titre, comme avec un doigt.
      const { versX, versY } = await titre(), sol = await page.evaluate(() => { const b = document.querySelector("[data-at-feuille]").getBoundingClientRect(); return b.top; });
      await page.evaluate(({ dx, dy, y }) => {
        const c = document.querySelector("[data-at-carte]"), e = (type, px, py) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: px, clientY: py, buttons: type === "pointerup" ? 0 : 1 }));
        e("pointerdown", 150, y); e("pointermove", 150 + dx / 2, y + dy / 2); e("pointermove", 150 + dx, y + dy); e("pointerup", 150 + dx, y + dy);
      }, { dx: versX, dy: versY, y: sol - 20 });
      await page.waitForFunction(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"] .at-nom').getBoundingClientRect(); return n.top < r.bottom - 4 && n.bottom > r.top && n.left < r.right && n.right > r.left; });
      // Le fond du titre, sans ses lettres : le navigateur les lisse en gris ou en couleur selon ce qui est affiché derrière (Chromium 161), et la
      // carte pourrait se cacher dessous.
      const lettresVues = (oui) => page.evaluate((v) => { document.querySelector(".cr-nom").style.visibility = v; }, oui ? "" : "hidden");
      const t = await titre(), clip = { x: t.x, y: t.y, width: t.l, height: t.h };
      await lettresVues(false);
      const avec = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = "hidden"; });
      const sans = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = ""; });
      await lettresVues(true);
      assert.ok(avec.equals(sans), `${width} px, lettres à ${lettres} : la carte se voit sous le titre`);
      assert.deepEqual(await coupes(), [], `${width} px, lettres à ${lettres} : un nom à moitié sous le titre`);
    }
  } finally { await f.context.close(); }
});

test("ROUGE ATTENDU, bande retiree : sous le titre de la carte, ni nom de lieu ni chemin : à 390, à 320, et en grandes lettres", async () => {
  const depart = ancien({ aube: aube(9) });
  depart.depart.etat.regions.aube.faits["scene.debut"] = 1;
  const f = await ouvrir("regulier", "/adventure", depart), { page } = f;
  try {
    await ecran(page).locator("[data-fin]").click();
    await plein(page, "creation").locator("[data-fin]").click();
    await carte(page);
    await page.addStyleTag({ content: '.cr-main[data-vue="carte"][data-atlas-ouvert]::before { background: none !important; }' });
    await refermee(page); // la carte est déjà là, derrière le panneau : sans cette attente, la photo du titre pouvait montrer le panneau
    const titre = () => page.evaluate(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"]').getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, h: r.height, versX: r.x + 60 - (n.x + n.width / 2), versY: r.bottom - 14 - n.bottom }; });
    /** Les noms que l'on voit encore alors que le titre les coupe. */
    const coupes = () => page.evaluate(() => { const bas = document.querySelector(".asc-page-head").getBoundingClientRect().bottom; return [...document.querySelectorAll(".at-lieux > li")].filter((li) => li.querySelector(".at-nom").getBoundingClientRect().top < bas && Number(getComputedStyle(li).opacity) > 0).map((li) => li.textContent); });
    assert.deepEqual(await coupes(), [], "à l'ouverture");
    for (const [width, height, lettres] of [[390, 844, "100%"], [320, 568, "100%"], [390, 844, "200%"]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate((t) => { document.documentElement.style.setProperty("font-size", t, "important"); }, lettres);
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      // Le ponton glisse sous le titre, comme avec un doigt.
      const { versX, versY } = await titre(), sol = await page.evaluate(() => { const b = document.querySelector("[data-at-feuille]").getBoundingClientRect(); return b.top; });
      await page.evaluate(({ dx, dy, y }) => {
        const c = document.querySelector("[data-at-carte]"), e = (type, px, py) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: px, clientY: py, buttons: type === "pointerup" ? 0 : 1 }));
        e("pointerdown", 150, y); e("pointermove", 150 + dx / 2, y + dy / 2); e("pointermove", 150 + dx, y + dy); e("pointerup", 150 + dx, y + dy);
      }, { dx: versX, dy: versY, y: sol - 20 });
      await page.waitForFunction(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"] .at-nom').getBoundingClientRect(); return n.top < r.bottom - 4 && n.bottom > r.top && n.left < r.right && n.right > r.left; });
      // Le fond du titre, sans ses lettres : le navigateur les lisse en gris ou en couleur selon ce qui est affiché derrière (Chromium 161), et la
      // carte pourrait se cacher dessous.
      const lettresVues = (oui) => page.evaluate((v) => { document.querySelector(".cr-nom").style.visibility = v; }, oui ? "" : "hidden");
      const t = await titre(), clip = { x: t.x, y: t.y, width: t.l, height: t.h };
      await lettresVues(false);
      const avec = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = "hidden"; });
      const sans = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = ""; });
      await lettresVues(true);
      assert.ok(avec.equals(sans), `${width} px, lettres à ${lettres} : la carte se voit sous le titre`);
      assert.deepEqual(await coupes(), [], `${width} px, lettres à ${lettres} : un nom à moitié sous le titre`);
    }
  } finally { await f.context.close(); }
});

test("ROUGE ATTENDU, bande a peine transparente : sous le titre de la carte, ni nom de lieu ni chemin : à 390, à 320, et en grandes lettres", async () => {
  const depart = ancien({ aube: aube(9) });
  depart.depart.etat.regions.aube.faits["scene.debut"] = 1;
  const f = await ouvrir("regulier", "/adventure", depart), { page } = f;
  try {
    await ecran(page).locator("[data-fin]").click();
    await plein(page, "creation").locator("[data-fin]").click();
    await carte(page);
    await page.addStyleTag({ content: '.cr-main[data-vue="carte"][data-atlas-ouvert]::before { opacity: .97 !important; }' });
    await refermee(page); // la carte est déjà là, derrière le panneau : sans cette attente, la photo du titre pouvait montrer le panneau
    const titre = () => page.evaluate(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"]').getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, h: r.height, versX: r.x + 60 - (n.x + n.width / 2), versY: r.bottom - 14 - n.bottom }; });
    /** Les noms que l'on voit encore alors que le titre les coupe. */
    const coupes = () => page.evaluate(() => { const bas = document.querySelector(".asc-page-head").getBoundingClientRect().bottom; return [...document.querySelectorAll(".at-lieux > li")].filter((li) => li.querySelector(".at-nom").getBoundingClientRect().top < bas && Number(getComputedStyle(li).opacity) > 0).map((li) => li.textContent); });
    assert.deepEqual(await coupes(), [], "à l'ouverture");
    for (const [width, height, lettres] of [[390, 844, "100%"], [320, 568, "100%"], [390, 844, "200%"]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate((t) => { document.documentElement.style.setProperty("font-size", t, "important"); }, lettres);
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      // Le ponton glisse sous le titre, comme avec un doigt.
      const { versX, versY } = await titre(), sol = await page.evaluate(() => { const b = document.querySelector("[data-at-feuille]").getBoundingClientRect(); return b.top; });
      await page.evaluate(({ dx, dy, y }) => {
        const c = document.querySelector("[data-at-carte]"), e = (type, px, py) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: px, clientY: py, buttons: type === "pointerup" ? 0 : 1 }));
        e("pointerdown", 150, y); e("pointermove", 150 + dx / 2, y + dy / 2); e("pointermove", 150 + dx, y + dy); e("pointerup", 150 + dx, y + dy);
      }, { dx: versX, dy: versY, y: sol - 20 });
      await page.waitForFunction(() => { const r = document.querySelector(".cr-nom").getBoundingClientRect(), n = document.querySelector('.at-lieux [data-lieu="ponton"] .at-nom').getBoundingClientRect(); return n.top < r.bottom - 4 && n.bottom > r.top && n.left < r.right && n.right > r.left; });
      // Le fond du titre, sans ses lettres : le navigateur les lisse en gris ou en couleur selon ce qui est affiché derrière (Chromium 161), et la
      // carte pourrait se cacher dessous.
      const lettresVues = (oui) => page.evaluate((v) => { document.querySelector(".cr-nom").style.visibility = v; }, oui ? "" : "hidden");
      const t = await titre(), clip = { x: t.x, y: t.y, width: t.l, height: t.h };
      await lettresVues(false);
      const avec = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = "hidden"; });
      const sans = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { document.querySelector("[data-at-carte]").style.visibility = ""; });
      await lettresVues(true);
      assert.ok(avec.equals(sans), `${width} px, lettres à ${lettres} : la carte se voit sous le titre`);
      assert.deepEqual(await coupes(), [], `${width} px, lettres à ${lettres} : un nom à moitié sous le titre`);
    }
  } finally { await f.context.close(); }
});
