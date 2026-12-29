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

test("les 36 balises, à 390 et à 320 px : la vallée entière, les trois autres mondes nommés, rien à faire défiler", async () => {
  const f = await ouvrir("regulier", "/adventure", ancien({ aube: aube(9), marees: { n: 9, dates: [] }, forge: { n: 9, dates: [] }, aurores: { n: 9, dates: [] } })), { page } = f;
  try {
    await ecran(page).waitFor();
    assert.match((await phrases(page))[0], /^Tes 36 balises/);
    for (const [width, height] of [[390, 844], [360, 740], [320, 568]]) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction((l) => document.querySelector(".at-vallee").clientWidth === l, width);
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      await tient(page, String(width));
      await feuxEntiers(page, String(width));
      assert.deepEqual((await ecran(page).locator("[data-garde]").allInnerTexts()).map(plat), ["L’archipel des Marées 9 balises, bientôt", "Les forges d’Obsidienne 9 balises, bientôt", "La citadelle des Aurores 9 balises, bientôt"]);
      assert.equal(await page.evaluate(() => { const d = document.querySelector(".at-passage"); return d.scrollHeight - d.clientHeight; }), 0, `${width} : tout se lit sans défiler`);
    }
  } finally { await f.context.close(); }
});

test("sous le titre de la carte, ni nom de lieu ni chemin : à 390, à 320, et en grandes lettres", async () => {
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

test("première balise, sur un ordinateur : une seule balise, au singulier, et le clavier suffit", async () => {
  const f = await ouvrir("regulier", "/adventure", { ...ancien({ aube: aube(1) }), width: 1440, height: 900 }), { page } = f;
  try {
    await ecran(page).waitFor();
    assert.equal(plat(await ecran(page).locator("h2").innerText()), "Ta balise brûle toujours");
    assert.equal((await phrases(page))[0], "Ta balise est gardée, comme ton niveau et tes séances.");
    assert.equal(await ecran(page).locator("[data-garde]").count(), 0);
    await axe(page, "passage, ordinateur");
    await tient(page, "1440");
    assert.equal(await page.evaluate(() => document.activeElement?.tagName), "H2");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await plein(page, "creation").waitFor();
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("un chapitre commencé, sans balise : ses 6 Élan sont nommés", async () => {
  const f = await ouvrir("regulier", "/adventure", ancien({ aube: { n: 0, dates: [], commence: true } }, { elan: 6 })), { page } = f;
  try {
    await ecran(page).waitFor();
    assert.equal(plat(await ecran(page).locator("h2").innerText()), "Ton Aventure te suit");
    assert.deepEqual((await ecran(page).locator("[data-garde]").allInnerTexts()).map(plat), ["+6 Élan, pour ton chapitre commencé"]);
    await tient(page, "chapitre");
  } finally { await f.context.close(); }
});

test("fermé sans être lu, le passage reste gardé ; relu après un rechargement, il ne se joue pas deux fois", async () => {
  const f = await ouvrir("regulier", "/adventure", ancien({ aube: aube(4) })), { page } = f;
  try {
    await ecran(page).waitFor();
    await page.reload();
    await ecran(page).waitFor();
    await page.keyboard.press("Escape");
    await plein(page, "creation").waitFor();
    await page.reload();
    await plein(page, "creation").waitFor();
    assert.equal(await ecran(page).count(), 0, "vu une fois, il ne revient pas");
    assert.deepEqual(await page.evaluate(() => [window.TitanAtlasEtat.vue().etat.elan, window.atlasSrv.tout.appels.filter((a) => a === "passage").length]), [18 - 6, 0]);
  } finally { await f.context.close(); }
});

test("jamais joué : aucun écran de passage", async () => {
  const f = await ouvrir("nouveau", "/adventure"), { page } = f;
  try {
    await plein(page, "creation").waitFor();
    assert.equal(await ecran(page).count(), 0);
  } finally { await f.context.close(); }
});

test("la base n'a pas encore la reprise : l'ancienne Aventure reste entière, avec sa mission", async () => {
  const f = await ouvrir("regulier", "/adventure", { passage: "inconnu" }), { page } = f;
  try {
    await page.waitForFunction(() => document.querySelector("[data-mission]")?.dataset.mission !== "attente" && !document.querySelector("[data-atlas-ouvert]") && window.TitanAtlasEtat?.statut() === "ferme");
    assert.ok(await page.locator("[data-carte] .cr-balise").count() >= 9);
    assert.equal(await page.locator("dialog[open]").count(), 0);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

for (const nom of ["regulier", "nouveau"]) test(`la base répond en dernier qu'elle n'a pas la reprise (${nom}) : la page quitte l'attente et rend l'ancienne carte`, async () => {
  const f = await ouvrir(nom, "/adventure", { passage: "inconnu", mode: "tard" }), { page } = f;
  try {
    // Tout le reste est arrivé et dessiné : seule cette réponse manque encore.
    await page.waitForFunction(() => window.atlasSrv?.repondre && window.TitanAdventure?.status === "ready" && document.querySelector("[data-atlas-ouvert]"));
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => { window.atlasSrv.mode = ""; window.atlasSrv.repondre(); });
    await page.locator("[data-carte]:not([hidden]) [data-etat='ici']").first().waitFor({ timeout: 8000 });
    assert.equal(await page.locator("[data-atlas-ouvert]").count(), 0);
    assert.notEqual(await page.locator("[data-mission]").getAttribute("data-mission"), "attente");
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("la base n'a pas encore la reprise, compte neuf : l'ancienne Aventure démarre comme avant", async () => {
  const f = await ouvrir("nouveau", "/adventure", { passage: "inconnu" }), { page } = f;
  try {
    await page.waitForFunction(() => window.srv.appels.includes("start") && document.querySelector("[data-carte]:not([hidden]) [data-etat='ici']"));
    assert.equal(await page.locator("[data-atlas-ouvert]").count(), 0);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("le serveur ne répond pas à la première visite : l'ancienne carte reste, puis le passage arrive avec le réseau", async () => {
  const f = await ouvrir("regulier", null, { ...ancien({ aube: aube(4) }), mode: "echec" }), { page } = f;
  try {
    await f.aller("/adventure");
    await page.waitForFunction(() => window.TitanAtlasEtat?.statut() === "erreur" && !document.querySelector("[data-atlas-ouvert]"));
    assert.ok(await page.locator("[data-carte] .cr-balise").count() >= 9);
    await page.evaluate(() => { window.atlasSrv.mode = ""; dispatchEvent(new Event("online")); });
    await ecran(page).waitFor();
    assert.equal(await ecran(page).locator("[data-feu]").count(), 4);
  } finally { await f.context.close(); }
});

test("le drapeau arrive en retard : l'ancienne carte d'abord, puis le passage, sans recharger", async () => {
  const f = await ouvrir("regulier", null, ancien({ aube: aube(4) })), { page } = f;
  await f.context.addInitScript(() => { window.__retard = true; let vrai; Object.defineProperty(window, "titanFlags", { configurable: true, get: () => vrai, set: (v) => { const lire = v.enabled.bind(v); v.enabled = (cle, defaut) => (cle === "screens.atlas" && window.__retard ? false : lire(cle, defaut)); vrai = v; } }); });
  try {
    await f.aller("/adventure");
    await page.waitForFunction(() => document.querySelector("[data-mission]")?.dataset.mission !== "attente" && document.querySelector("[data-carte] .cr-balise"));
    assert.equal(await page.locator("[data-atlas-ouvert]").count(), 0);
    await page.evaluate(() => { window.__retard = false; dispatchEvent(new CustomEvent("titan:flags-updated")); });
    await ecran(page).waitFor();
    await quitterScene(page, await entrer(page));
    await carte(page);
    // Il se referme : l'ancienne Aventure revient, à sa place.
    await page.evaluate(() => { window.__retard = true; dispatchEvent(new CustomEvent("titan:flags-updated")); });
    await page.waitForFunction(() => !document.querySelector("[data-atlas-ouvert]") && document.querySelector("[data-carte]:not([hidden]) .cr-balise"));
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("le pont d'avant : Osmin propose sa manière une fois, sans rien prendre", async () => {
  const f = await ouvrir("regulier", "/adventure", ancien({ aube: aube(2) })), { page } = f;
  try {
    await ecran(page).waitFor();
    await quitterScene(page, await entrer(page));
    await carte(page);
    await lieu(page, "pont").click();
    await page.locator('[data-at="voyager"]').click();
    const scene = plein(page, "scene");
    await scene.waitFor();
    assert.match(plat(await scene.innerText()), /Ton vieux pont tient bon/);
    while (await scene.locator("[data-suite]").count()) await scene.locator("[data-suite]").click();
    assert.deepEqual(await scene.locator("[data-reponse]").evaluateAll((l) => l.map((b) => [b.dataset.reponse, /Élan/.test(b.innerText)])), [["pierre", false], ["cordes", false], ["attendre", false]], "aucun prix");
    await scene.locator('[data-reponse="cordes"]').click();
    await scene.locator("[data-fin]").click();
    await refermee(page);
    await page.waitForFunction(() => window.TitanAtlasEtat.vue().attend === 0);
    assert.deepEqual(await page.evaluate(() => { const v = window.TitanAtlasEtat.vue(); return [v.etat.elan, v.etat.regions.aube.faits["ouvrage.pont"], v.etat.objets.includes("corde")]; }), [12, "cordes", true]);
    assert.equal(await page.locator('[data-at-feuille] [data-at="ouvrage"]').count(), 0, "le choix ne revient pas");
  } finally { await f.context.close(); }
});

test("la porte ouverte et la carte du monde disent « bientôt », avec le nombre gardé", async () => {
  const depart = ancien({ aube: aube(9), marees: { n: 4, dates: [] } });
  depart.depart.etat.regions.aube.lieu = "porte";
  depart.depart.etat.regions.aube.faits["scene.debut"] = depart.depart.etat.regions.aube.faits["scene.ouvert"] = 1;
  const f = await ouvrir("regulier", "/adventure", { ...depart }), { page } = f;
  try {
    await ecran(page).locator("[data-fin]").click();
    await plein(page, "creation").locator("[data-fin]").click();
    await carte(page);
    assert.match(plat(await page.locator("[data-at-feuille]").innerText()), /La région suivante ouvre bientôt\./);
    await page.locator('a[href="#monde"]').first().click();
    const regions = page.locator(".at-monde .at-region");
    await regions.nth(4).waitFor();
    const dits = (await regions.allInnerTexts()).map(plat);
    assert.match(dits[1], /Marées Bientôt, 4 balises gardées$/);
    assert.match(dits[2], /Obsidienne Bientôt$/);
  } finally { await f.context.close(); }
});

test("l'Histoire garde ce qui vient d'avant : les balises et leurs dates, les fins, et les deux scènes à relire", async () => {
  const f = await ouvrir("regulier", "/adventure", ancien({ aube: aube(9), marees: { n: 2, dates: DATES.slice(0, 2) } }, { gardiens: [{ monde: "aube", issue: "serment_restitue", le: "2026-06-12" }] })), { page } = f;
  try {
    await ecran(page).waitFor();
    await quitterScene(page, await entrer(page));
    await page.goto(page.url().replace(/#.*$/, "") + "#histoire");
    const avant = page.locator("[data-avant]");
    await avant.waitFor();
    assert.deepEqual((await avant.locator("[data-avant-monde]").allInnerTexts()).map(plat), ["La vallée de l’Aube 9 balises gardées", "L’archipel des Marées 2 balises gardées"]);
    assert.match(plat(await avant.locator("[data-avant-fin]").innerText()), /^Le serment restitué La vallée de l’Aube, 12 juin/);
    await axe(page, "histoire");
    await avant.locator('[data-avant-monde="aube"]').click();
    assert.match(plat(await feuille(page).innerText()), /Le premier signal 3 mars .* L’éveil du Veilleur 12 juin/);
    await page.keyboard.press("Escape");
    await refermee(page);
    const avantLire = await page.evaluate(() => window.atlasSrv.tout.appels.length);
    await avant.locator('[data-avant-scene="porte"]').click();
    const scene = plein(page, "scene");
    assert.match(plat(await scene.innerText()), /J’ai fermé cette porte/);
    await scene.locator("[data-suite]").click();
    assert.equal(await scene.locator("[data-reponse]").count(), 0, "elle se relit, elle ne se joue plus");
    await scene.locator("[data-fin]").click();
    await refermee(page);
    assert.equal(await page.evaluate(() => window.atlasSrv.tout.appels.length), avantLire, "rien n'est envoyé");
  } finally { await f.context.close(); }
});

test("sans compte : les balises de l'appareil passent, et leur ancienne copie ne change pas", async () => {
  const f = await ouvrir(null, null), { page } = f;
  await f.context.addInitScript(() => {
    if (localStorage.getItem("titan_guest_device_id_v1")) return;
    const id = "guest_00000000-0000-4000-8000-00000000abcd";
    localStorage.setItem("titan_guest_device_id_v1", id);
    localStorage.setItem(`titan_adventure_v1:${id}`, JSON.stringify({ version: 1, owner: id, revision: 5, selected_world: "aube", rewards: [1, 2, 3].map((chapter) => ({ world: "aube", chapter, source_ids: [], earned_at: `2026-03-0${chapter}T10:00:00Z` })), campaigns: [{ id: "aube", chapter: 4, route: "rhythm", started_at: "2026-03-04T10:00:00Z", target: 2, evidence: { days: 0, source_ids: [] } }] }));
    localStorage.setItem("__avant", localStorage.getItem(`titan_adventure_v1:${id}`));
  });
  try {
    await f.aller("/adventure");
    await ecran(page).waitFor();
    assert.equal(await ecran(page).locator("[data-feu]").count(), 3);
    await quitterScene(page, await entrer(page));
    await carte(page);
    assert.deepEqual(await allumees(page), ["halte", "hameau", "pont"]);
    const [avant, apres] = await page.evaluate(() => { const lire = (c) => JSON.parse(localStorage.getItem(c)); return [lire("__avant"), lire(`titan_adventure_v1:${localStorage.getItem("titan_guest_device_id_v1")}`)].map((s) => [s.rewards.length, s.campaigns.find((c) => c.id === "aube").chapter]); });
    assert.deepEqual(apres, avant);
  } finally { await f.context.close(); }
});

for (const nom of ["nouveau", "regulier"]) test(`après une séance, Atlas ouvert (${nom}) : aucune ancienne balise ne s'allume seule, et l'ancienne Aventure ne démarre pas`, async () => {
  const f = await ouvrir(nom, "/training?sport=running", { changer: (d) => {
    // L'ancienne balise en cours se finirait avec cette séance.
    for (const c of d.rpc.titan_adventure_snapshot.campaigns) if (c.chapter > 0 && c.chapter < 9) Object.assign(c, { route: "rhythm", target: 1, effort_target: 0, evidence: { days: 0, effort: 0, source_ids: [] } });
    d.history = d.history.filter((l) => new Date(l.date).toDateString() !== new Date().toDateString());
  } }), { page } = f;
  try {
    await noter(page);
    await resultat(page).waitFor();
    await page.waitForFunction(() => window.srv.appels.includes("seance") && window.TitanAtlasEtat?.statut() === "pret");
    // L'ancien relevé est revenu, et sa balise est réunie : c'est là qu'elle s'allumait seule.
    if (nom === "regulier") await page.waitForFunction(() => window.TitanAdventure.snapshot.campaigns.some((c) => c.id === window.TitanAdventure.snapshot.selected_world && c.evidence.days >= c.target));
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    await page.locator('[data-resultat="terminer"]').click();
    await page.waitForURL(/aujourdhui/);
    await f.aller("/adventure");
    await plein(page, "creation").waitFor();
    assert.deepEqual(await page.evaluate(() => window.srv.appels.filter((a) => ["start", "claim"].includes(a))), []);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("l'Accueil suit : « Ouvrir la carte » avant la première visite, puis les balises de l'Atlas, et l'ancienne mission si le drapeau se referme", async () => {
  const f = await ouvrir("regulier", "/aujourdhui", ancien({ aube: aube(9) })), { page } = f, ligne = page.locator("#qg [data-aventure]");
  try {
    await ligne.waitFor();
    assert.equal(plat(await ligne.innerText()), "Aventure Ouvrir la carte");
    // F39 : l'image peinte de l'Accueil est partie ; le monde se lit sur la rangée de l'Aventure.
    assert.equal(await ligne.getAttribute("data-aventure"), "atlas");
    await axe(page, "accueil");
    await ligne.click();
    await quitterScene(page, await (await ecran(page).waitFor(), entrer(page)));
    await f.aller("/aujourdhui");
    await ligne.waitFor();
    assert.equal(plat(await ligne.innerText()), "La vallée de l’Aube 9 balises allumées");
    await page.evaluate(() => { const v = window.titanFlags, lire = v.enabled.bind(v); v.enabled = (cle, d) => (cle === "screens.atlas" ? false : lire(cle, d)); dispatchEvent(new CustomEvent("titan:flags-updated")); });
    await page.waitForFunction(() => !["", "atlas"].includes(document.querySelector("#qg [data-aventure]")?.dataset.aventure || ""));
    assert.notEqual(await ligne.getAttribute("data-aventure"), "atlas");
    assert.equal(await page.locator("#qg-art").count(), 0);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});
