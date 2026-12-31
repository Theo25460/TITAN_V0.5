// L5 : le Carnet, les Rencontres et le Camp de base sur le site. Le Carnet garde ce qui est vécu, sans condition (AVE-12) ; les
// Rencontres gardent tous leurs gestes ; un point sur l'icône du Carnet dit qu'une rencontre est prête.
import assert from "node:assert/strict";
import { test } from "node:test";
import { axe, changerDeCompte, demarrer, feuille, ouvrir, plat, posee, refermee } from "./_aventure.mjs";
demarrer();

const carnet = async (nom = "regulier", options = {}, chemin = "/adventure#carnet") => { const f = await ouvrir(nom, chemin, options); await f.page.locator(".cr-grade").waitFor(); return f; };
const large = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const voir = async (page, ligne, nom = ligne) => { await page.locator(ligne.startsWith("[") ? ligne : `[data-ligne="${ligne}"]`).click(); const d = page.locator(`dialog[open][data-feuille="${nom}"]`); await d.waitFor(); return d; };
const fermer = async (page) => { await page.keyboard.press("Escape"); await refermee(page); };

test("le Carnet s'ouvre depuis la carte : grade, neuf balises par monde, personnages, collections, et le retour revient à la carte", async () => {
  const { page, context, erreurs } = await ouvrir("regulier", "/adventure");
  try {
    await posee(page);
    await page.locator('[data-vers="carnet"]').click();
    await page.locator(".cr-grade").waitFor();
    assert.equal(await page.locator("main h1").innerText(), "Carnet");
    assert.match(plat(await page.locator(".cr-grade").innerText()), /Gardien Niveau 14, Champion au niveau 15/);
    assert.deepEqual(await page.locator("[data-recit]").evaluateAll((l) => l.map((e) => [e.dataset.recit, e.querySelectorAll(".cr-ronds > i").length, e.querySelectorAll(".cr-ronds > .fait").length])), [["aube", 9, 9], ["marees", 9, 3], ["forge", 9, 0], ["aurores", 9, 0]]);
    assert.ok(Number(await page.locator('[data-ligne="croises"] .t-secondaire').last().innerText()) >= 3);
    assert.equal(await page.locator('main img[src*="/assets/renaissance/"]').count(), 0, "aucun personnage peint");
    // Aucune condition dans le Carnet : ni compteur de jours, ni séance à faire, ni « il faut ».
    const texte = plat(await page.locator("main").innerText());
    assert.doesNotMatch(texte, /encore \d|il faut|au moins|jour de sport restant|\bXP\b|crédit/i, texte);
    assert.equal(await large(page), true);
    await axe(page, "carnet");
    await page.locator("[data-retour]").click();
    await page.waitForFunction(() => document.querySelector("main").dataset.vue === "carte");
    assert.equal(new URL(page.url()).hash, "");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("les histoires d'un monde : la date, la séance et le texte de chaque balise, dans l'ordre", async () => {
  const { page, context, erreurs } = await carnet();
  try {
    const d = await voir(page, '[data-recit="aube"]', "recit");
    assert.equal(await d.locator("[data-histoire]").count(), 9);
    for (const i of [0, 4, 8]) {
      const texte = plat(await d.locator("[data-histoire]").nth(i).innerText());
      assert.match(texte, new RegExp(`Balise ${i + 1} .*Allumée le \\d+ `));
    }
    assert.ok(await d.locator('[data-histoire="1"] a[href^="/journal?session="]').count() >= 1);
    assert.doesNotMatch(plat(await d.innerText()), /\bXP\b|crédit|encore \d|disponible/i);
    await axe(page, "récit");
    await fermer(page);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.recit), "aube");
    const m = await voir(page, '[data-recit="marees"]', "recit");
    assert.equal(await m.locator("[data-histoire]").count(), 3, "un monde ouvert ne montre que ses balises allumées");
    await fermer(page);
    assert.equal(await page.locator('button[data-recit="aurores"]').count(), 0, "un monde sans balise n'a rien à raconter");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("les sept grades, les insignes et leurs longues sorties, les personnages : tout ce que montrait le Profil", async () => {
  const { page, context, erreurs } = await carnet();
  try {
    let d = await voir(page, '[data-carnet="grades"]', "grades");
    assert.deepEqual(await d.locator("[data-grade] .t-ligne").allInnerTexts(), ["Éclaireur", "Explorateur", "Sentinelle", "Gardien", "Champion", "Titan", "Légende"]);
    assert.equal(await d.locator('[data-grade][aria-current="true"]').getAttribute("data-grade"), "gardien");
    assert.match(plat(await d.innerText()), /Encore [\d\s]+ XP pour le niveau 15/);
    // Les jalons du niveau (repris du Profil) : sous le grade atteint, avec leur date et leur texte ; un jalon à venir ne se dit pas.
    const jalons = await page.evaluate(() => window.TitanJourneyPanel.lire().snapshot.career.milestones);
    const acquis = jalons.filter((j) => j.earnedAt), jour = (x) => new Date(x).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    assert.ok(acquis.length >= 2 && acquis.length < jalons.length);
    assert.deepEqual((await d.locator("[data-jalon-niveau]").allInnerTexts()).map(plat), acquis.map((j) => plat(`${j.title} Niveau ${j.level}, ${jour(j.earnedAt)} ${j.description}`)));
    assert.deepEqual(await d.locator("[data-jalon-niveau]").evaluateAll((l) => l.map((x) => x.closest("[data-grade-bloc]").querySelector("[data-grade]").dataset.grade)), ["explorateur", "gardien"]);
    for (const j of jalons.filter((x) => !x.earnedAt)) assert.equal(await d.getByText(j.title, { exact: true }).count(), j.title === "Titan" ? 1 : 0, j.title);
    await axe(page, "grades");
    await fermer(page);
    d = await voir(page, "insignes");
    const n = Number(await page.locator('[data-ligne="insignes"] .t-secondaire').last().innerText());
    const familles = await d.locator("h3").allInnerTexts();
    for (const f of ["Dans l’aventure", "En expédition", "Quêtes gagnées", "Longues sorties"]) assert.ok(familles.includes(f), `${f} : ${familles}`);
    assert.equal(await d.locator("[data-insigne]").count(), 12, "un insigne par balise allumée");
    assert.ok(n >= 14);
    const { weeks, months } = await page.evaluate(() => window.TitanPeriodicQuests.get().souvenirs);
    assert.ok(weeks > 0 && months > 0);
    assert.match(plat(await d.innerText()), new RegExp(`${weeks} semaines gagnées ${months} mois gagnés`));
    assert.equal(await d.getByRole("link", { name: "Choisir ceux de mon profil" }).getAttribute("href"), "/profile", "l'insigne porté se choisit dans le Profil");
    await axe(page, "insignes");
    await fermer(page);
    // F40 : les personnes croisées gardent leur nom et leur phrase, sans image.
    d = await voir(page, "croises");
    const gens = (await d.locator("[data-croise]").allInnerTexts()).map(plat);
    assert.equal(gens.length, Number(await page.locator('[data-ligne="croises"] .t-secondaire').last().innerText()));
    assert.match(gens[0], /^Le Veilleur de pierre Les neuf balises éclairent à nouveau la vallée/);
    assert.ok(gens.some((x) => /^Le Passeur \S/.test(x)) && !gens.some((x) => /La Sentinelle/.test(x)), `le niveau 14 ne connaît pas encore la Sentinelle : ${gens}`);
    assert.equal(await d.locator("img").count(), 0);
    assert.equal(await d.getByRole("link").count(), 0, "un personnage croisé ne se choisit plus comme portrait");
    await axe(page, "croisés");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("F8 : hors ligne, une image d'insigne jamais vue laisse sa place à son dessin à plat, à la même taille ; aucun ancien grade", async () => {
  const f = await ouvrir("regulier", "/adventure");
  try {
    await posee(f.page);
    await f.context.route(/\/assets\/insignes\/.*\.webp$/, (r) => r.abort("internetdisconnected"));
    await f.page.locator('[data-vers="carnet"]').click();
    await f.page.locator(".cr-grade svg.signe-plat").waitFor();
    const d = await voir(f.page, "insignes");
    await f.page.waitForFunction(() => !document.querySelector("dialog[open] img.crest"));
    const vus = await d.locator("svg.signe-plat").evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height, e.querySelector("use").getAttribute("href")]; }));
    assert.ok(vus.length >= 12, `${vus.length}`);
    for (const [l, h, dessin] of vus) { assert.ok(l >= 80 && l === h, JSON.stringify(vus)); assert.match(dessin, /^\/assets\/insignes\/plats\.svg#[a-z]+(-\d+)?$/); }
    assert.equal(await f.page.locator('img[src*="/ranks/"], img[src*="sceau"]').count(), 0);
    assert.equal(await large(f.page), true);
  } finally { await f.context.close(); }
});

test("partager sa plus longue sortie : l'image ne porte que la distance, et son module n'arrive qu'au toucher", async () => {
  const { page, context, erreurs } = await carnet("regulier", {}, "/adventure#insignes");
  try {
    const d = page.locator('dialog[open][data-feuille="insignes"]');
    await d.waitFor();
    assert.equal(await page.evaluate(() => Boolean(window.TitanCard)), false);
    await d.locator('[data-carnet="exploit"]').click();
    await page.waitForFunction(() => window.TitanCard && document.querySelectorAll("dialog[open]").length >= 1 && document.querySelector("canvas, dialog[open] img[src^='blob:'], dialog[open] img[src^='data:']"));
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("les adresses du Carnet : #insignes, #distinctions, #saison et #faction ouvrent leur feuille", async () => {
  for (const [hash, titre] of [["insignes", "Insignes"], ["distinctions", "Distinctions"], ["saison", "Saison"], ["faction", "Faction"]]) {
    const { page, context, erreurs } = await ouvrir("regulier", `/adventure#${hash}`);
    try {
      const d = page.locator(`dialog[open][data-feuille="${hash}"]`);
      await d.getByRole("heading", { name: titre, exact: true }).waitFor();
      await fermer(page);
      assert.equal(new URL(page.url()).hash, "#carnet");
      assert.equal(await page.locator("main h1").innerText(), "Carnet");
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("saison, faction, distinctions, expéditions : rien n'est lu avant le Carnet ; une ligne n'existe que pour qui en a une", async () => {
  const lues = (page) => page.evaluate(() => window.__connected.rpcCalls.map(([n]) => n).filter((n) => /season|faction|pantheon|expedition_titles/.test(n)));
  const { page, context, erreurs } = await ouvrir("regulier", "/adventure");
  try {
    await posee(page);
    await page.waitForTimeout(800);
    assert.deepEqual(await lues(page), []);
    await page.locator('[data-vers="carnet"]').click();
    await page.locator('[data-ligne="faction"]').waitFor();
    assert.equal(new Set(await lues(page)).size, (await lues(page)).length, "chaque lecture part une fois");
    assert.deepEqual(await page.locator("[data-ligne]").evaluateAll((l) => l.map((e) => e.dataset.ligne)), ["rencontres", "camp", "insignes", "croises", "distinctions", "saison", "faction", "lieux"]);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
  const sans = await carnet("regulier", { changer: (d) => { for (const liste of [d.flags, d.rpc.titan_feature_flags_v1.flags]) for (const k of ["screens.seasons", "screens.factions", "screens.pantheon", "screens.live"]) delete liste[k]; } });
  try {
    await sans.page.waitForTimeout(600);
    assert.deepEqual(await sans.page.locator("[data-ligne]").evaluateAll((l) => l.map((e) => e.dataset.ligne)), ["rencontres", "insignes", "croises", "lieux"], "drapeaux fermés : les lignes n'existent pas");
    assert.deepEqual(sans.erreurs, []);
  } finally { await sans.context.close(); }
});

test("une rencontre prête met un point sur l'icône du Carnet, puis passe en tête du Carnet", async () => {
  const prete = (d) => { for (const c of Object.values(d.rpc.titan_adventure_rpg_snapshot_v1.cases)) { const n = c.milestones?.find((m) => !m.earned); if (c.active && n) n.ready = true; } };
  for (const [changer, attendu] of [[prete, true], [null, false]]) {
    const { page, context, erreurs } = await ouvrir("regulier", "/adventure", { changer });
    try {
      await posee(page);
      const icone = page.locator('[data-vers="carnet"]');
      if (attendu) {
        await page.waitForFunction(() => /rencontre/i.test(document.querySelector('[data-vers="carnet"]').getAttribute("aria-label")));
        assert.equal(await icone.locator(".pt").count(), 1);
        await icone.click();
        await page.locator('[data-ligne="rencontres"]').waitFor();
        assert.equal(await page.locator(".cr-carnet > div").first().locator('[data-ligne="rencontres"]').count(), 1, "elle passe devant");
      } else {
        await page.waitForTimeout(900);
        assert.equal(await icone.locator(".pt").count(), 0);
      }
      assert.deepEqual(erreurs, []);
    } finally { await context.close(); }
  }
});

test("les Rencontres : une page par monde, les quatre panneaux montés, un seul bouton plein, le retour vers le Carnet", async () => {
  const { page, context, erreurs } = await carnet();
  try {
    await page.locator('[data-ligne="rencontres"]').click();
    await page.locator("[data-rpg-chemin]").waitFor();
    assert.equal(await page.locator("main h1").innerText(), "Rencontres");
    assert.equal(await page.locator("[data-rpg-host], [data-consequence-host], [data-quest-host], [data-chronicle-host]").count(), 4);
    await page.locator('[data-rencontres-monde="aube"]').click();
    await page.waitForFunction(() => document.querySelector(".cr-rencontres")?.dataset.monde === "aube" && document.querySelector("[data-rpg-chemin]"));
    assert.equal(new URL(page.url()).hash, "#rencontres");
    assert.match(plat(await page.locator("[data-rpg-chemin]").innerText()), /11 sur 18/);
    assert.ok(await page.locator("main .bt.j:visible").count() <= 1);
    assert.equal(await large(page), true);
    await axe(page, "rencontres");
    await page.locator("[data-retour]").click();
    await page.waitForFunction(() => document.querySelector("main h1").textContent === "Carnet");
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("sans compte : le Carnet garde l'appareil, sans lecture ni ligne vide", async () => {
  const { page, context, erreurs } = await ouvrir(null, "/adventure#carnet");
  try {
    await page.locator(".cr-grade").waitFor();
    assert.deepEqual(await page.locator("[data-ligne]").evaluateAll((l) => l.map((e) => e.dataset.ligne)), ["insignes", "croises"]);
    assert.match(plat(await page.locator(".cr-grade").innerText()), /Éclaireur Niveau 1/);
    const d = await voir(page, "insignes");
    assert.ok((await d.innerText()).length > 20);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("changement de compte sur le Carnet : la feuille se ferme et rien du premier compte ne reste", async () => {
  const { page, context, erreurs } = await carnet("regulier", {}, "/adventure#faction");
  try {
    await page.locator('dialog[open][data-feuille="faction"]').waitFor();
    await changerDeCompte(page, "33333333-3333-4333-8333-333333333333");
    await page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille") && !document.querySelector("[data-ligne]"));
    assert.doesNotMatch(await page.locator("main").innerText(), /Arpenteurs|Gardien|Champion/);
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});

test("le Carnet se lit de 320 à 1440 px et à 200 %, sans débordement", async () => {
  for (const width of [320, 360, 834, 1440]) {
    const { page, context } = await carnet("regulier", { width, height: 900 });
    try {
      assert.equal(await large(page), true, `${width} px`);
      if (width === 320) { await page.addStyleTag({ content: "html{font-size:200% !important}" }); await page.waitForTimeout(150); assert.equal(await page.evaluate(() => { const m = document.querySelector("main"); return m.scrollWidth <= m.clientWidth && [...m.querySelectorAll("*")].every((e) => e.getBoundingClientRect().right <= innerWidth + 1); }), true, "200 %"); }
      const petites = await page.locator("main button:visible, main a:visible").evaluateAll((l) => l.filter((e) => { const r = e.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).map((e) => e.outerHTML.slice(0, 80)));
      assert.deepEqual(petites, []);
    } finally { await context.close(); }
  }
});
