// N5 : l'Atlas des passeurs, première région, du premier appui à la porte. Le serveur simulé applique les vraies règles (js/core/atlas-moteur.js),
// donc un écran qui proposerait un geste interdit ferait échouer le parcours. Aucun hôte externe n'est joint.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ouvrir, partie, carte, lieu, plein, demarrer, axe, plat, refermee, Atlas, AUBE } from "./_atlas.mjs";
import { noter, resultat } from "./_aventure.mjs";
import { region, STYLES } from "../../tools/atlas/robot.mjs";
demarrer();

const DEBUT = [{ v: "parler", scene: "debut", choix: "commencer" }, { v: "allumer" }, { v: "voyager", chemin: "hameau~pont" }];
const TOUT = region(AUBE, { jours: () => 4 }, { ...STYLES.COMPLET, choix: 1 }).actions;
const jusqua = (f) => TOUT.slice(0, TOUT.findIndex(f));
const serveur = (page) => page.evaluate(() => window.atlasSrv.tout);
const calme = (page) => page.waitForFunction(() => window.TitanAtlasEtat?.vue()?.attend === 0 && window.TitanAtlasEtat.statut() === "pret");
const feuilleDuLieu = (page) => page.locator("[data-at-feuille]");
/** Passe les répliques d'une scène ouverte, jusqu'aux réponses. */
async function ecouter(page) {
  const scene = plein(page, "scene");
  await scene.locator("[data-suite], [data-reponse]").first().waitFor();
  while (await scene.locator("[data-suite]").count()) await scene.locator("[data-suite]").click();
  return scene;
}
/** Choisit une réponse, lit ce qu'elle a changé, revient à la carte. */
async function repondre(page, scene, id) {
  await scene.locator(id ? `[data-reponse="${id}"]` : "[data-reponse]").first().click();
  if (await scene.count()) await scene.locator("[data-fin]").click();
  await refermee(page);
}
/** Rien ne dépasse en largeur, et chaque commande visible fait au moins 44 px de haut. */
const tient = (page, ou) => page.evaluate(() => {
  const larges = document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth;
  const hote = [...document.querySelectorAll("dialog[open]")].pop() || document.querySelector("#aventure");
  const petites = [...hote.querySelectorAll("button, a[href], input")].filter((b) => b.checkVisibility() && !b.closest(".at-lieux")).map((b) => [b.getBoundingClientRect(), b]).filter(([r]) => r.height < 43.5 || r.width < 43.5).map(([r, b]) => `${b.className} ${Math.round(r.width)}×${Math.round(r.height)}`);
  return { larges, petites };
}).then((r) => assert.deepEqual(r, { larges: 0, petites: [] }, ou));

test("drapeau fermé : l'Aventure ne change pas, et rien de l'Atlas n'est demandé", async () => {
  const f = await ouvrir("regulier", null, { drapeau: false }), demandes = [];
  f.page.on("request", (r) => { if (/atlas/.test(new URL(r.url()).pathname)) demandes.push(r.url()); });
  try {
    await f.aller("/adventure");
    await f.page.waitForFunction(() => document.querySelector("[data-mission]")?.dataset.mission !== "attente");
    assert.equal(await f.page.locator("[data-atlas-ouvert]").count(), 0);
    await f.page.goto(f.page.url().replace(/#.*$/, "") + "#carnet");
    await f.page.locator('[data-page="carnet"]:not([hidden])').waitFor();
    assert.equal(await f.page.locator('a[href="#personnage"]').count(), 0);
    assert.deepEqual(demandes, []);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("première ouverture : qui porte l'Atlas, la première scène, la première balise, puis le pont", async () => {
  const f = await ouvrir("regulier", "/adventure"), { page } = f;
  try {
    const creation = plein(page, "creation");
    await creation.waitFor();
    await axe(page, "création");
    await tient(page, "création");
    await creation.locator('[data-cape="garance"]').click();
    await creation.getByRole("radio", { name: "Fauteuil tout terrain" }).click();
    // Sur un petit téléphone, le portrait est coupé, jamais étiré : la cape teinte reste sur le personnage.
    await page.setViewportSize({ width: 360, height: 640 });
    const forme = await creation.locator(".at-porteur").evaluate((p) => p.clientWidth / p.clientHeight);
    assert.ok(Math.abs(forme - 0.75) < 0.01, `portrait ${forme}`);
    await page.setViewportSize({ width: 390, height: 844 });
    await creation.locator("[data-fin]").click();
    const scene = await ecouter(page);
    await axe(page, "scène");
    await tient(page, "scène");
    await repondre(page, scene, "commencer");
    await carte(page);
    await feuilleDuLieu(page).locator('[data-at="balise"]').click();
    await page.waitForFunction(() => document.querySelector('.at-lieux [data-lieu="hameau"].allumee'));
    assert.match(plat(await page.locator("h1").innerText()), /vallée de l’Aube/i);
    // Un lieu voisin : la feuille en parle, sans y aller.
    await lieu(page, "pont").click();
    assert.equal(await feuilleDuLieu(page).locator('[data-at="voyager"]').count(), 1);
    assert.equal(await lieu(page, "hameau").getAttribute("aria-current"), "location");
    await feuilleDuLieu(page).locator('[data-at="voyager"]').click();
    await page.waitForFunction(() => document.querySelector('.at-lieux [data-lieu="pont"]')?.getAttribute("aria-current") === "location");
    // On arrive : Osmin parle. Remis à plus tard, il attend dans la feuille et ne coupe plus la route.
    await repondre(page, await ecouter(page), "attendre");
    await calme(page);
    assert.equal(await page.locator("dialog[open]").count(), 0);
    assert.equal(await feuilleDuLieu(page).locator('[data-at="scene"]').count(), 1);
    const s = await serveur(page);
    assert.deepEqual(s.appels.filter((x) => x !== "lire"), ["equiper", "equiper", "parler", "allumer", "voyager"]);
    assert.deepEqual([s.etat.perso.cape, s.etat.perso.aide, s.etat.regions.aube.lieu], ["garance", "fauteuil", "pont"]);
    // Rien n'est rejoué à la visite suivante : la carte s'ouvre où l'on était.
    await f.aller("/adventure");
    await carte(page);
    assert.equal(await lieu(page, "pont").getAttribute("aria-current"), "location");
    assert.equal(await page.locator("dialog[open]").count(), 0);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("un choix de chantier change la carte, et l'autre manière ne s'y voit pas", async () => {
  const f = await ouvrir("regulier", "/adventure", { depart: partie(DEBUT, { elan: 14 }) }), { page } = f;
  try {
    await carte(page);
    await feuilleDuLieu(page).locator('[data-at="scene"]').click();
    const scene = await ecouter(page);
    const avant = await page.locator(".at-pieces img").evaluateAll((l) => l.map((i) => i.dataset.piece));
    await repondre(page, scene, "pierre");
    await page.waitForFunction((n) => document.querySelectorAll(".at-pieces img").length !== n || [...document.querySelectorAll(".at-pieces img")].some((i) => i.dataset.piece.startsWith("pont-")), avant.length);
    await calme(page);
    assert.equal((await serveur(page)).etat.regions.aube.faits["ouvrage.pont"], "pierre");
    assert.equal((await serveur(page)).etat.elan, 8);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("hors ligne : le geste compte tout de suite, attend, puis part dans l'ordre", async () => {
  const f = await ouvrir("regulier", "/adventure", { depart: partie(DEBUT.slice(0, 1), { elan: 14 }) }), { page } = f;
  try {
    await carte(page);
    await calme(page);
    await page.evaluate(() => { window.atlasSrv.mode = "echec"; });
    await f.context.setOffline(true);
    await feuilleDuLieu(page).locator('[data-at="balise"]').click();
    await page.waitForFunction(() => document.querySelector('.at-lieux [data-lieu="hameau"].allumee'));
    await lieu(page, "pont").click();
    await feuilleDuLieu(page).locator('[data-at="voyager"]').click();
    await repondre(page, await ecouter(page), "attendre");
    await page.locator("[data-at-attente]").waitFor();
    assert.equal(await page.evaluate(() => window.TitanAtlasEtat.vue().attend), 2);
    assert.equal((await serveur(page)).etat.regions.aube.lieu, "hameau");
    await page.evaluate(() => { window.atlasSrv.mode = ""; });
    await f.context.setOffline(false);
    await calme(page);
    const s = await serveur(page);
    assert.deepEqual([s.etat.regions.aube.lieu, Object.keys(s.recus).length], ["pont", 2], "chaque geste est compté une fois");
    await page.waitForFunction(() => !document.querySelector("[data-at-attente]"));
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("un geste refusé par le compte est repris, avec une phrase", async () => {
  const f = await ouvrir("regulier", "/adventure", { depart: partie(DEBUT.slice(0, 1), { elan: 14 }) }), { page } = f;
  try {
    await carte(page);
    await calme(page);
    await page.evaluate(() => { window.atlasSrv.mode = "ATLAS_ELAN"; });
    await feuilleDuLieu(page).locator('[data-at="balise"]').click();
    await page.waitForFunction(() => !document.querySelector('.at-lieux [data-lieu="hameau"].allumee') && window.TitanAtlasEtat.vue().attend === 0 && window.atlasSrv.tout.appels.includes("allumer"));
    const phrase = await page.evaluate(() => window.titanTexte("atlas.fait.annule"));
    await page.getByText(phrase).first().waitFor();
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("le serveur ne connaît pas encore l'Atlas : l'Aventure garde son écran", async () => {
  const f = await ouvrir("regulier", "/adventure", { mode: "absente" }), { page } = f;
  try {
    await page.waitForFunction(() => window.TitanAtlasEtat && !window.TitanAtlasEtat.ouvert() && document.querySelector("[data-mission]")?.dataset.mission !== "attente");
    assert.equal(await page.locator("[data-atlas-ouvert]").count(), 0);
    assert.ok(await page.locator("[data-carte]").isVisible());
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("une épreuve se gagne avec les gestes annoncés, et son issue est la même sur le compte", async () => {
  const i = TOUT.findIndex((a) => a.v === "tenter"), { gestes } = TOUT[i];
  const f = await ouvrir("regulier", "/adventure", { depart: partie(TOUT.slice(0, i), { elan: 14 }) }), { page } = f;
  try {
    await carte(page);
    await feuilleDuLieu(page).locator('[data-at="epreuve"]').click();
    const duel = plein(page, "epreuve");
    await duel.locator("[data-coup]").first().waitFor();
    // Ce que l'on affronte reste au-dessus du texte, sur ce téléphone comme sur un petit.
    for (const taille of [{ width: 360, height: 640 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(taille);
      const p = await duel.evaluate((d) => ({ sujet: parseFloat(d.querySelector(".at-cadre").style.getPropertyValue("--y")) / 100 * d.querySelector(".at-cadre").clientHeight, texte: d.querySelector(".at-geste").getBoundingClientRect().top }));
      assert.ok(p.sujet > 60 && p.sujet < p.texte - 24, `${taille.width} px : ${JSON.stringify(p)}`);
    }
    assert.match(await duel.locator(".at-geste").innerText(), /Fais \d+ pas, ou gagne sa confiance après \d+ pas au moins\./);
    await axe(page, "épreuve");
    await tient(page, "épreuve");
    for (const g of gestes) await duel.locator(`[data-coup="${g}"]`).click();
    await duel.locator("[data-fin]").waitFor();
    assert.equal(await page.evaluate(() => document.activeElement?.tagName), "H2", "l'issue est lue d'abord");
    await duel.locator("[data-fin]").click();
    await calme(page);
    const s = await serveur(page), ici = s.etat.regions.aube.lieu;
    assert.ok(["franchi", "reconnu"].includes(s.etat.regions.aube.faits[`epreuve.${ici}`]));
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("perdre une épreuve ne coûte rien et se recommence aussitôt", async () => {
  const i = TOUT.findIndex((a) => a.v === "tenter");
  const f = await ouvrir("regulier", "/adventure", { depart: partie(TOUT.slice(0, i), { elan: 14 }) }), { page } = f;
  try {
    await carte(page);
    await feuilleDuLieu(page).locator('[data-at="epreuve"]').click();
    const duel = plein(page, "epreuve");
    // Souffler sans jamais avancer : le temps passe.
    for (let n = 0; n < 40 && !(await duel.locator("[data-recommencer]").count()); n++) await duel.locator('[data-coup="souffler"]').click();
    await duel.locator("[data-recommencer]").click();
    await duel.locator("[data-coup]").first().waitFor();
    await page.keyboard.press("Escape");
    await refermee(page);
    assert.equal((await serveur(page)).etat.elan, 14);
    assert.ok(!(await serveur(page)).appels.includes("tenter"));
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("sans compte : l'Atlas se joue sur l'appareil et s'y retrouve", async () => {
  const f = await ouvrir(null, "/adventure"), { page } = f;
  try {
    await plein(page, "creation").locator("[data-fin]").click();
    await repondre(page, await ecouter(page));
    await carte(page);
    const avant = await page.evaluate(() => window.TitanAtlasEtat.vue().etat);
    await f.aller("/adventure");
    await carte(page);
    assert.deepEqual(await page.evaluate(() => window.TitanAtlasEtat.vue().etat), avant);
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("le Carnet mène au personnage, au sac et à l'histoire ; ce qu'on y change tient", async () => {
  const f = await ouvrir("regulier", "/adventure#carnet", { depart: partie(TOUT, { elan: 9 }) }), { page } = f;
  const aller = async (nom) => { await page.locator(`[data-page="carnet"] a[href="#${nom}"]`).click(); await page.locator(`[data-page="${nom}"]:not([hidden]) .at-page`).waitFor(); await axe(page, nom); await tient(page, nom); };
  try {
    await page.locator('[data-page="carnet"] a[href="#personnage"]').waitFor();
    await aller("personnage");
    await page.getByRole("img", { name: /, de dos, cape .*, Renard de brume$/ }).locator('[data-compagnon="renard"]').waitFor();
    const libres = await page.evaluate(() => window.TitanAtlas.rangsLibres(window.TitanAtlasEtat.vue().etat));
    // Chaque cape se montre une seule fois : à mettre, ou à gagner avec sa condition.
    const capes = await page.evaluate(() => ({ toutes: Object.keys(window.TitanAtlasEtat.vue().pack.capes).sort(), vues: [...document.querySelectorAll('[data-page="personnage"] :is([data-cape], [data-cape-fermee])')].map((e) => e.dataset.cape || e.dataset.capeFermee).sort() }));
    assert.deepEqual(capes.vues, capes.toutes);
    await page.locator("[data-cape]").nth(1).click();
    if (libres) await page.locator("[data-placer]").first().click();
    await page.locator("[data-nom] input").fill("  Lou   des cimes ");
    await page.locator("[data-nom] input").press("Enter");
    await page.getByText("Lou des cimes", { exact: true }).first().waitFor();
    await page.goBack();
    await aller("sac");
    await page.locator("[data-voir]").nth(2).click();
    assert.equal(await page.locator('[data-voir][aria-pressed="true"]').count(), 1);
    await page.goBack();
    await aller("histoire");
    assert.ok(await page.locator(".at-chronique > li").count() > 3);
    await calme(page);
    const s = await serveur(page);
    assert.equal(s.etat.perso.nom, "Lou des cimes");
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});

test("la région terminée et la carte du monde, à 320 px comme sur ordinateur", async () => {
  await Promise.all([[320, 568], [1440, 900]].map(async ([width, height]) => {
    const f = await ouvrir("regulier", "/adventure", { width, height, depart: partie(TOUT, { elan: 9 }) }), { page } = f;
    try {
      await carte(page);
      await axe(page, `carte ${width}`);
      await tient(page, `carte ${width}`);
      const [x, y, bas] = await page.evaluate(() => { const r = document.querySelector(".at-pion").getBoundingClientRect(), s = document.querySelector("[data-at-feuille]").getBoundingClientRect(); return [r.x + r.width / 2, r.bottom, innerWidth < 700 ? s.top : innerHeight]; });
      assert.ok(x > 0 && x < width && y > 0 && y <= bas + 12, `le personnage se voit au-dessus de la feuille (${x}, ${y}, ${bas})`);
      await page.locator('a[href="#monde"]').first().click();
      await page.locator('[data-page="monde"]:not([hidden]) .at-region').first().waitFor();
      // Les cinq feuilles ont leur image, celles de la nuit comprises.
      await page.waitForFunction(() => { const i = [...document.querySelectorAll('[data-page="monde"] .at-region > img')]; return i.length === 5 && i.every((x) => x.complete && x.naturalWidth > 0); });
      await tient(page, `monde ${width}`);
      await axe(page, `monde ${width}`);
      assert.equal(await page.locator(".at-region:not(.nuit)").count(), 1, "une seule feuille est ouverte");
      assert.deepEqual(f.erreurs, []);
    } finally { await f.context.close(); }
  }));
});

test("après une séance, une ligne dit l'Élan gagné, une fois compté, et mène à l'Atlas", async () => {
  const f = await ouvrir("regulier", "/training?sport=running", { depart: partie(DEBUT, { elan: 14 }), changer: (d) => {
    const jour = new Date().toDateString();
    d.history = d.history.filter((l) => new Date(l.performed_at || l.created_at || l.date).toDateString() !== jour);
  } }), { page } = f;
  try {
    await noter(page);
    const ligne = resultat(page).locator('[data-resultat="atlas"]');
    await ligne.waitFor();
    assert.match(plat(await ligne.innerText()), /^\+\d+ Élan pour ton Atlas/);
    assert.equal(await resultat(page).locator("[data-balise]").count(), 0);
    await ligne.click();
    await page.waitForURL("**/adventure");
    assert.deepEqual(f.erreurs, []);
  } finally { await f.context.close(); }
});
