// F25 : les trouvailles et le compagnon, de l'Accueil à leur page. Un compte de démonstration répond à la place du serveur ; aucun hôte externe.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, feuille, ouvrir, plat, rangee, releve } from "./_progres.mjs";
import { JOURNAL, pendantUneRelecture, vider } from "./_appareil-neuf.mjs";
demarrer();

const MIDI = new Date("2026-12-28T12:00:00+01:00");
/** jours : le nombre de jours actifs, un jour sur deux, le dernier « depuis » jours avant aujourd'hui (le 28, un jour où il est assis sans séance). */
async function compte(t, { jours, depuis = 0, chemin = "/adventure#trouvailles", drapeau = true, autres = [], recu = null, sports = ["running"], now = MIDI, ...options }) {
  const f = await ouvrir("regulier", chemin, {
    ...options, now, changer: (d) => {
      const modele = d.history[0], base = now ? now.getTime() : Date.now();
      d.history = Array.from({ length: jours }, (_, i) => {
        const quand = new Date(base - (depuis + i * 2) * 864e5 - 36e5).toISOString(), id = `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;
        return { ...structuredClone(modele), id, client_event_id: id, sport: sports[i % sports.length], unit: "min", val: 40, created_at: quand, date: quand, performed_at: quand, details: { duration: 40, client_event_id: id } };
      });
      for (const o of [d.flags, d.rpc.titan_feature_flags_v1.flags]) { o["screens.trouvailles"] = drapeau; for (const a of autres) o[a] = true; }
      if (recu) d.rpc.titan_submit_training_session = recu;
    },
  });
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  return f;
}
const page_ = (page) => page.locator('[data-page="trouvailles"] .tr-page');
const memoire = (page) => page.evaluate(() => JSON.parse(localStorage.getItem(`titan_trouvailles_v1:${window.state.user.id}`)));
const ecrireMemoire = (page, m) => page.evaluate((v) => localStorage.setItem(`titan_trouvailles_v1:${window.state.user.id}`, JSON.stringify(v)), m);
const compagnon = (page) => page.locator(".tr-compagnon .tr-scene");
const onglet = (page, id) => page.locator(`[role="tab"][data-page="${id}"]`);
const texte = async (l) => plat(await l.innerText());
/** Les textes dont le contraste avec leur fond est sous 4,5. */
const illisibles = (page, racine) => page.evaluate((racine) => {
  const rvb = (c) => c.match(/[\d.]+/g).map(Number), lum = (c) => { const [r, v, b] = rvb(c).slice(0, 3).map((x) => ((x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * v + 0.0722 * b; };
  const fond = (e) => { for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if ((rvb(c)[3] ?? 1) === 1) return c; } return "rgb(9, 12, 16)"; };
  return [...document.querySelectorAll(`${racine} *`)].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())).filter((e) => { const [a, b] = [lum(getComputedStyle(e).color), lum(fond(e))].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05) < 4.5; }).map((e) => e.textContent);
}, racine);

test("drapeau fermé : aucun fichier, et l'adresse mène à la carte", async (t) => {
  const { page } = await compte(t, { jours: 8, drapeau: false });
  await page.waitForFunction(() => document.querySelector('.cr-main[data-vue="carte"] #aventure[aria-busy="false"]'));
  assert.deepEqual(await page.evaluate(() => [Boolean(window.TitanTrouvailles), performance.getEntriesByType("resource").filter((r) => /trouvailles|compagnon/.test(r.name)).length]), [false, 0]);
});

for (const [width, height] of [[320, 640], [390, 844], [1440, 900]]) test(`la page tient à ${width} pixels, et tout ce qui se touche fait 44 pixels`, async (t) => {
  const { page } = await compte(t, { jours: 14, sports: ["running", "running", "hiking"], width, height });
  await page_(page).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  const r = await releve(page);
  assert.deepEqual(r.petites, []);
  assert.deepEqual(await illisibles(page, ".tr-page"), []);
  assert.ok(r.vus <= 130, `${r.vus} mots`);
});

test("ce qui reste à trouver montre son ombre : une image grise à part, avec son relief, jamais un aplat", async (t) => {
  const { page } = await compte(t, { jours: 14, sports: ["running", "hiking"] });
  await page_(page).waitFor();
  assert.deepEqual(await page.locator(".tr-page [data-ombre] img").evaluateAll((l) => l.filter((i) => !i.getAttribute("src").endsWith("-o.webp")).length), 0);
  assert.deepEqual(await page.locator(".tr-page button:not([data-ombre]) > img").evaluateAll((l) => l.filter((i) => i.getAttribute("src").endsWith("-o.webp")).length), 0);
  // Une boussole pleine est un carré gris, une monnaie un rond gris : le relief doit se voir dans chacune des quatre-vingts.
  const [couleurs, aplats, n] = await page.evaluate(async () => {
    const ids = window.TitanTrouvailles.PAGES.flatMap((p) => p.trouvailles.map((x) => x.id)), couleurs = [], aplats = [];
    for (const id of ids) {
      const i = new Image(); i.src = `/assets/atlas/trouvailles/${id}-o.webp`; await i.decode();
      const c = document.createElement("canvas"); c.width = c.height = 240; const x = c.getContext("2d"); x.drawImage(i, 0, 0, 240, 240);
      const { data: d } = x.getImageData(0, 0, 240, 240), l = [];
      let teinte = 0;
      for (let k = 0; k < d.length; k += 4) if (d[k + 3] > 200) { l.push(d[k + 1]); teinte = Math.max(teinte, Math.max(d[k], d[k + 1], d[k + 2]) - Math.min(d[k], d[k + 1], d[k + 2])); }
      const m = l.reduce((s, v) => s + v, 0) / l.length, ecart = Math.sqrt(l.reduce((s, v) => s + (v - m) ** 2, 0) / l.length);
      if (teinte > 24) couleurs.push(id);
      if (ecart < 20) aplats.push(id);
    }
    return [couleurs, aplats, ids.length];
  });
  assert.deepEqual([couleurs, aplats, n], [[], [], 80]);
});

test("texte agrandi à 200 % : rien ne déborde, aucun nom coupé", async (t) => {
  const { page } = await compte(t, { jours: 14 });
  await page_(page).waitFor();
  await page.addStyleTag({ content: "html { font-size: 200% !important; } .tr-page, .tr-page * { font-size: 28px !important; line-height: 1.3 !important; }" });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  assert.deepEqual(await page.locator(".tr-grille button").evaluateAll((l) => l.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.innerText)), []);
});

test("avant la première séance : le renardeau attend, et chaque silhouette dit comment la trouver", async (t) => {
  const { page } = await compte(t, { jours: 0 });
  await page_(page).waitFor();
  assert.equal(await texte(page.locator("[data-phrase]")), "Un renardeau t’attend à ta première journée active.");
  assert.equal(await page.locator("[data-chercher]").count(), 3);
  assert.equal(await page.locator(".tr-grille button:not([data-ombre])").count(), 0);
  await page.locator('.tr-grille [data-id="rougegorge"]').click();
  assert.match(await texte(feuille(page)), /Rouge-gorge Encore 1 journée active : course à pied, marche, vélo… Le chemin : 0 sur 10/);
});

test("quatorze jours : ce qui est trouvé a sa phrase, ce qui ne l'est pas a tous ses chemins", async (t) => {
  const { page } = await compte(t, { jours: 14 });
  await page_(page).waitFor();
  assert.equal(await onglet(page, "clairiere").getAttribute("aria-selected"), "true", "la page pratiquée est finie : celle de la prochaine trouvaille s'ouvre");
  await onglet(page, "chemin").click();
  await page.locator('.tr-grille [data-id="fer"]').click();
  assert.match(await texte(feuille(page)), /Un cheval de trait l’a perdu au tournant\./);
  await page.keyboard.press("Escape");
  await rangee(page);
  await onglet(page, "rive").click();
  await page.locator('.tr-grille [data-id="nenuphar"]').click();
  assert.match(await texte(feuille(page)), /Encore 1 journée active : natation, kayak, aviron… Ou \d+ journées actives : course à pied, marche, vélo…/, "un seul sport mène aussi partout");
});

test("cinq jours : la page que l'on pratique s'ouvre", async (t) => {
  const { page } = await compte(t, { jours: 5 });
  await page_(page).waitFor();
  assert.equal(await onglet(page, "chemin").getAttribute("aria-selected"), "true");
  assert.equal(await texte(page.locator(".tr-compte")), "5 sur 10");
});

test("ce qui est annoncé arrive : une journée de plus donne la trouvaille promise", async (t) => {
  const { page } = await compte(t, { jours: 5, chemin: "/training" });
  const [promise, eues] = await page.evaluate(async () => {
    const v = await window.titanTrouvailles(), id = window.state.user.id, logs = window.TitanData.logs(), [x] = window.TitanTrouvailles.aChercher(v.lireEtat(id, logs).carnet);
    const plus = { ...logs[0], id: "demain", client_event_id: "demain", details: { ...logs[0].details, client_event_id: "demain" }, date: new Date(Date.now() - 864e5).toISOString() };
    return [x, window.TitanTrouvailles.etat([...logs, plus], v.options(id).carnet).pages.flatMap((p) => p.trouvailles).filter((y) => y.eue).map((y) => y.id)];
  });
  assert.equal(promise.dans, 1);
  assert.ok(eues.includes(promise.id));
});

test("après soixante jours sans séance : rien n'est perdu, et rien ne le reproche", async (t) => {
  const { page } = await compte(t, { jours: 14, depuis: 60 });
  await page_(page).waitFor();
  assert.equal(await compagnon(page).getAttribute("data-geste"), "assis");
  assert.equal(await texte(page.locator("[data-phrase]")), "Ton renard regarde la vallée.");
  await onglet(page, "chemin").click();
  assert.equal(await texte(page.locator(".tr-compte")), "10 sur 10");
  assert.doesNotMatch(await texte(page_(page)), /absen|manqu|perd|depuis|retour/i);
});

test("toucher le renard : un autre geste, dit au lecteur d'écran ; la visite suivante revient à celui du jour", async (t) => {
  const { page } = await compte(t, { jours: 20 });
  await page_(page).waitFor();
  const premier = await compagnon(page).getAttribute("data-geste"), dit = await texte(page.locator("[data-phrase]"));
  await compagnon(page).click();
  assert.notEqual(await compagnon(page).getAttribute("data-geste"), premier);
  assert.notEqual(await texte(page.locator("[data-phrase]")), dit);
  assert.equal(await page.locator('[data-phrase][aria-live="polite"]').count(), 1);
});

test("les onglets se parcourent aux flèches et gardent le focus", async (t) => {
  const { page } = await compte(t, { jours: 14 });
  await page_(page).waitFor();
  await onglet(page, "chemin").focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "tr-onglet-clairiere");
  assert.equal(await page.locator("[data-feuillet]").getAttribute("data-feuillet"), "clairiere");
  await page.keyboard.press("ArrowLeft"); await page.keyboard.press("ArrowLeft");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "tr-onglet-ruines", "le dernier suit le premier");
  assert.equal(await page.locator('[role="tab"][tabindex="-1"]').count(), 7);
});

test("choisir qui accompagne et devant quel paysage : gardé sur l'appareil, sans rien demander au serveur", async (t) => {
  const { page, aller } = await compte(t, { jours: 100, sports: ["running", "muscu_gym", "yoga"] });
  await page_(page).waitFor();
  const appels = [];
  page.on("request", (r) => { if (!/assets|\.webp/.test(r.url())) appels.push(r.url()); });
  await page.locator('[data-tr="choisir"]').click();
  await feuille(page).locator('[data-qui="hermine"]').click();
  await feuille(page).locator('[data-decor="chemin"]').click();
  assert.equal(await feuille(page).locator('[aria-pressed="true"]').count(), 2);
  await page.keyboard.press("Escape");
  await rangee(page);
  assert.deepEqual(await compagnon(page).evaluate((e) => [e.dataset.qui, e.dataset.decor]), ["hermine", "chemin"]);
  assert.match(await texte(page.locator("[data-phrase]")), /^Ton hermine /);
  assert.deepEqual(appels, []);
  await aller("/adventure#trouvailles");
  await page_(page).waitFor();
  assert.equal(await compagnon(page).getAttribute("data-qui"), "hermine");
});

test("tous les paysages gagnés : la feuille n'en promet plus d'autre", async (t) => {
  for (const [jours, promesse] of [[100, true], [300, false]]) {
    const { page } = await compte(t, { jours, sports: ["running", "muscu_gym", "yoga", "swimming", "cycling"] });
    await page_(page).waitFor();
    await page.locator('[data-tr="choisir"]').click();
    await feuille(page).locator('[data-decor="aube"]').waitFor();
    if (!promesse) assert.equal(await feuille(page).locator("[data-decor]").count(), 9);
    assert.equal(await feuille(page).getByText("Une page complète en donne un autre.").count(), promesse ? 1 : 0);
  }
});

test("une page complète donne son paysage, d'un geste", async (t) => {
  const { page } = await compte(t, { jours: 100, sports: ["running", "muscu_gym", "yoga"] });
  await page_(page).waitFor();
  await onglet(page, "chemin").click();
  assert.equal(await texte(page.locator(".tr-finie > p")), "Page complète. Son paysage est à toi.");
  await page.locator('[data-tr="mettre"]').click();
  assert.equal(await compagnon(page).getAttribute("data-decor"), "chemin");
  assert.equal(await page.locator('[data-tr="mettre"]').count(), 0);
});

test("la nouveauté se dit sur l'Accueil et dans le Carnet, puis la page la montre une fois", async (t) => {
  const { page, aller } = await compte(t, { jours: 6, chemin: "/training" });
  await ecrireMemoire(page, { carnet: { eues: ["rougegorge", "coquelicot", "fer", "gland", "escargot"], vues: ["rougegorge", "coquelicot", "fer", "gland", "escargot"] }, compagnon: { age: 1, vuAge: 1 } });
  await aller("/aujourdhui");
  const ligne = page.locator("[data-trouvailles]");
  await ligne.waitFor();
  assert.equal(await texte(ligne), "Nouvelle trouvaille Borne de pierre");
  await aller("/adventure#carnet");
  await page.locator('.cr-carnet [data-trouvailles="neuve"]').click();
  await page_(page).waitFor();
  assert.equal(await page.locator('.tr-grille [data-neuve]').getAttribute("data-id"), "borne");
  assert.ok((await memoire(page)).carnet.vues.includes("borne"));
  await aller("/aujourdhui");
  await page.locator('[data-trouvailles="ligne"]').waitFor();
  assert.match(await texte(ligne), /^Tes trouvailles .+ : encore 1 journée active$/);
});

/** Les lignes de jeu de l'Accueil : personnage, trouvailles, hameau. */
const jeux = (page) => page.locator('[data-partie="jeu"] > .lig').evaluateAll((l) => l.map((e) => ["personnage", "trouvailles", "hameau"].find((n) => e.hasAttribute(`data-${n}`))));
test("personnage, trouvailles et hameau ouverts : l'Accueil n'en montre qu'un, le plus proche ; les autres sont dans l'Aventure", async (t) => {
  // Sept jours actifs : le personnage a fait 1 pas sur 4, les trouvailles 7 sur 10, le hameau 1 sur 6.
  const { page, aller } = await compte(t, { jours: 7, chemin: "/aujourdhui", autres: ["screens.personnage", "screens.hameau"] });
  await page.locator("[data-trouvailles]").waitFor();
  assert.deepEqual(await jeux(page), ["trouvailles"]);
  // L'historique de chacun est retenu, même sans sa ligne : rien ne s'annoncera à tort plus tard.
  assert.deepEqual(await page.evaluate(() => ["personnage", "trouvailles", "hameau"].filter((n) => !localStorage.getItem(`titan_${n}_v1:${window.state.user.id}`))), []);
  await aller("/adventure#carnet");
  await page.locator('.cr-carnet [data-trouvailles="ligne"]').waitFor();
  // Le Carnet garde ce qui est vécu, jamais une condition (L5) : les jours faits, les trouvailles eues.
  assert.equal(await texte(page.locator('.cr-carnet [data-personnage="ligne"]')), "Ton personnage 7 jours actifs");
  assert.equal(await texte(page.locator('.cr-carnet [data-trouvailles="ligne"]')), "Tes trouvailles 7 sur 80");
  assert.equal(await page.locator(".cr-carnet .tr-vignette:not([data-ombre]) img").count(), 1, "l'image d'une trouvaille déjà eue");
  assert.doesNotMatch(await texte(page.locator("main")), /encore \d|il faut|au moins/i);
  await aller("/adventure");
  await page.locator('[data-vers="hameau"]').waitFor();
});

test("à moins de dix points d'écart, la ligne la moins vue récemment prend son tour ; dans la journée elle ne change pas", async (t) => {
  // Neuf jours actifs : le personnage a fait 3 pas sur 4, les trouvailles 8 sur 10.
  const { page, aller } = await compte(t, { jours: 9, chemin: "/training", autres: ["screens.personnage"] }), hier = "2026-01-01";
  const montre = async (vues) => {
    await page.evaluate((v) => localStorage.setItem(`titan_accueil_v1:${window.state.user.id}`, JSON.stringify({ jeu: { vues: v } })), vues);
    await aller("/aujourdhui");
    await page.locator('[data-partie="jeu"] > .lig').waitFor();
    return jeux(page);
  };
  assert.deepEqual(await montre({ personnage: hier }), ["trouvailles"]);
  await aller("/aujourdhui");
  await page.locator('[data-partie="jeu"] > .lig').waitFor();
  assert.deepEqual(await jeux(page), ["trouvailles"]);
  assert.deepEqual(await montre({ trouvailles: hier }), ["personnage"]);
});

test("un compte qui a déjà des séances trouve son carnet rempli, sans nouveauté à rattraper", async (t) => {
  const { page } = await compte(t, { jours: 40, chemin: "/aujourdhui" });
  await page.locator('[data-trouvailles="ligne"]').waitFor();
  assert.equal((await memoire(page)).carnet.vues.length, (await memoire(page)).carnet.eues.length);
});

test("une séance supprimée ne reprend rien", async (t) => {
  const { page } = await compte(t, { jours: 6 });
  await page_(page).waitFor();
  const avant = await texte(page.locator(".tr-compte"));
  await page.evaluate(() => { window.state.history = window.state.history.slice(3); window.dispatchEvent(new CustomEvent("titan:history-updated")); });
  await page.locator('[data-chercher]').first().waitFor();
  assert.equal(await texte(page.locator(".tr-compte")), avant);
});

test("un drapeau qui arrive en retard ouvre la page sans la recharger", async (t) => {
  const { page } = await compte(t, { jours: 8, drapeauxTardifs: true });
  await page.waitForFunction(() => document.querySelector(".cr-main")?.dataset.vue === "carte");
  await page.evaluate(() => window.laisserPasser());
  await page_(page).waitFor();
});

test("sans compte, le carnet marche aussi", async (t) => {
  const f = await ouvrir(null, "/adventure", {});
  t.after(async () => { await f.context.close(); assert.deepEqual(f.erreurs, []); });
  await f.page.evaluate(() => { window.titanFlags.enabled = ((vrai) => (nom, d) => nom === "screens.trouvailles" || vrai(nom, d))(window.titanFlags.enabled.bind(window.titanFlags)); location.hash = "trouvailles"; });
  await page_(f.page).waitFor();
  assert.equal(await texte(f.page.locator("[data-phrase]")), "Un renardeau t’attend à ta première journée active.");
});

test("un geste dont l'image ne vient pas : il s'assied, et la phrase le dit", async (t) => {
  const { page } = await compte(t, { jours: 20, chemin: "/adventure" });
  await page.route(/compagnon\/renard-jeune-(?!assis)/, (r) => r.abort());
  await page.evaluate(() => { location.hash = "trouvailles"; });
  await page_(page).waitFor();
  const assis = async () => {
    await page.waitForFunction(() => { const i = document.querySelector(".tr-compagnon .tr-pres"); return i?.complete && i.naturalWidth && i.src.endsWith("renard-jeune-assis.webp"); });
    assert.equal(await compagnon(page).getAttribute("data-geste"), "assis");
    assert.equal(await texte(page.locator("[data-phrase]")), "Ton renard regarde la vallée.");
    assert.match(plat(await compagnon(page).getAttribute("aria-label")), /^Ton renard regarde la vallée\. Toucher/);
  };
  await assis();
  await compagnon(page).click();
  await assis();
});

test("une image qui ne vient pas laisse un signe à sa place, et son nom", async (t) => {
  const { page } = await compte(t, { jours: 5, chemin: "/adventure" });
  await page.route(/assets\/atlas\/(trouvailles|compagnon)\//, (r) => r.abort());
  await page.evaluate(() => { location.hash = "trouvailles"; });
  await page_(page).waitFor();
  await page.locator('.tr-grille [data-id="fer"] .tr-sans .i').waitFor();
  await page.locator(".tr-compagnon .tr-sans .i").waitFor();
  assert.equal(await page.locator(".tr-compagnon img").count(), 0);
  assert.equal(await texte(page.locator('.tr-grille [data-id="fer"]')), "Fer à cheval");
});

test("animations réduites : rien ne bouge", async (t) => {
  const { page } = await compte(t, { jours: 8 });
  await page_(page).waitFor();
  assert.equal(await page.evaluate(() => document.querySelector(".tr-page").getAnimations({ subtree: true }).length), 0);
});

/* ---------- Un appareil neuf ---------- */
const attente = (page, raison) => page.locator(`[data-page="trouvailles"] [data-journal="${raison}"]`);
/** L'appareil ne connaît pas ce compte et son journal arrive par morceaux. */
const appareilNeuf = async (t, journal, plus = {}) => vider(await compte(t, { jours: 40, now: null, ajout: JOURNAL, ...plus, chemin: "/training" }), journal, plus.chemin || "/adventure#trouvailles");
test("appareil neuf : jamais un carnet vide pendant que le journal arrive", async (t) => {
  const { page } = await appareilNeuf(t, "attend");
  await attente(page, "encore").waitFor();
  assert.match(await texte(page.locator('[data-page="trouvailles"]')), /Tes trouvailles et ton compagnon t’attendent tels quels\./);
  assert.equal(await page.locator(".tr-grille").count(), 0);
  await page.evaluate(() => window.journal.mettre(""));
  await page.locator(".tr-grille").waitFor();
  assert.equal(await page.locator("[data-neuve]").count(), 0);
  assert.deepEqual(await page.evaluate(() => [window.etatsVus, [document.querySelector(".tr-page").dataset.total]].map(String)).then(([vus, la]) => vus === la), true, "aucun autre nombre n'a été montré, même un instant");
});
test("appareil neuf, lecture en panne : la raison, et « Réessayer » suffit", async (t) => {
  const { page } = await appareilNeuf(t, "panne");
  await attente(page, "panne").waitFor();
  await page.evaluate(() => { window.journal.etat = ""; });
  await page.locator('[data-page="trouvailles"] [data-journal] .bt').click();
  await page.locator(".tr-grille").waitFor();
});
test("l'Accueil d'un appareil neuf ne montre pas non plus un carnet vide", async (t) => {
  const { page } = await appareilNeuf(t, "attend", { chemin: "/aujourdhui" });
  await page.evaluate(() => window.journal.mettre(""));
  await page.locator('[data-trouvailles="ligne"]').waitFor();
  assert.ok((await memoire(page)).carnet.eues.length > 20);
});

/* ---------- La fin de séance ---------- */
const finir = (page) => page.evaluate(async () => {
  const v = await window.titanTrouvailles(), logs = window.TitanData.logs(), id = window.state.user.id, derniere = [...logs].sort((a, b) => Date.parse(b.date) - Date.parse(a.date))[0], m = v.moment(derniere, logs, id);
  window.suites = 0;
  if (m) v.montrer({ moment: m, compte: id, suite: () => { window.suites++; } });
  return m && { trouvailles: m.trouvailles, page: m.page, gagne: m.gagne };
});
const scene = (page) => page.locator('dialog[data-test="trouvaille"][open]');

test("fin de séance : la trouvaille se montre une fois, et « Continuer » passe la main une seule fois", async (t) => {
  const { page } = await compte(t, { jours: 5, chemin: "/training" });
  assert.deepEqual((await finir(page)).trouvailles, ["escargot"]);
  await scene(page).and(page.locator("[data-pret]")).waitFor();
  assert.match(await texte(scene(page)), /^Escargot Il avance de cinq mètres par heure, et il arrive\. Le chemin : 5 sur 10 Continuer$/);
  assert.equal(await page.evaluate(() => document.activeElement?.id), "tr-scene");
  assert.deepEqual(await illisibles(page, ".tr-dialogue"), []);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await scene(page).locator("[data-continuer]").evaluate((b) => { b.click(); b.click(); });
  await scene(page).waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => window.suites), 1);
  assert.equal(await finir(page), null, "elle est vue : elle ne revient pas");
});

test("fin de séance : le renard qui grandit prend l'image, la trouvaille tient en une ligne", async (t) => {
  const { page } = await compte(t, { jours: 12, chemin: "/training" });
  assert.equal((await finir(page)).gagne.age, "jeune");
  await scene(page).locator(".tr-scene").waitFor();
  assert.equal(await texte(scene(page).locator("h2")), "Ton renard a grandi");
  assert.equal(await scene(page).locator(".tr-gain").count(), 1);
  assert.deepEqual(await illisibles(page, ".tr-dialogue"), []);
});

test("fin de séance : au tout premier jour, le renardeau arrive ; il n'a pas « grandi »", async (t) => {
  const { page } = await compte(t, { jours: 1, chemin: "/training" });
  assert.equal((await finir(page)).gagne.age, "renardeau");
  await scene(page).locator(".tr-scene").waitFor();
  assert.match(await texte(scene(page)), /^Un renardeau te suit Ton renard regarde la vallée\. Rouge-gorge Le chemin : 1 sur 10 Continuer$/);
});

/** De « Enregistrer » à la fermeture, avec le vrai écran de fin de séance (js/app/moment.js). */
const RECU = { log_id: "00000000-0000-4000-8000-00000000a001", xp: 312, credits: 31, requested_xp: 312, level_after: 14, xp_after: 4797, leveled_up: 0 };
const fin = (page) => page.locator('[data-test="resultat"][open]');
async function noter(page) {
  await page.locator(".saisie").waitFor();
  await page.locator('[data-k="distance"]').fill("8,2");
  await page.locator('[data-k="durM"]').fill("44");
  await page.locator('[data-act="save"]').click();
  await fin(page).locator('[data-moment="trouvaille"]').waitFor();
}
const saisir = (t, jours, plus = {}) => compte(t, { jours, depuis: 2, now: null, chemin: "/training?sport=running", recu: RECU, ...plus });

test("une vraie séance : la ligne de la trouvaille, puis sa scène, puis l'Accueil", async (t) => {
  const { page } = await saisir(t, 4);
  await noter(page);
  assert.equal(await texte(fin(page).locator('[data-moment="trouvaille"]')), "Escargot Le chemin : 5 sur 10");
  await fin(page).locator('[data-resultat="terminer"]').click();
  await scene(page).locator("[data-continuer]").click();
  await page.waitForURL(/aujourdhui/);
  assert.ok((await memoire(page)).carnet.vues.includes("escargot"));
});

test("une vraie séance, avec le hameau : la trouvaille passe avant lui, une seule grande scène", async (t) => {
  const { page } = await saisir(t, 19, { autres: ["screens.hameau"], sports: ["running", "hiking", "yoga"] });
  await noter(page);
  await fin(page).locator('[data-moment="hameau"]').waitFor();
  await fin(page).locator('[data-resultat="terminer"]').click();
  await scene(page).locator("[data-continuer]").waitFor();
  assert.equal(await page.locator('dialog[data-test="hameau"]').count(), 0);
  await scene(page).locator("[data-continuer]").click();
  await page.waitForURL(/aujourdhui/);
});

test("fin de séance : pendant une relecture du journal, la ligne reste en place", async (t) => {
  const { page } = await saisir(t, 4, { ajout: JOURNAL });
  await noter(page);
  const [avant, pendant, apres] = await pendantUneRelecture(page, () => { const b = document.querySelector('[data-moment="trouvaille"]'), r = b?.getBoundingClientRect(); return b && [b.innerText, r.top, r.height]; });
  assert.ok(avant);
  assert.deepEqual(pendant, avant);
  assert.deepEqual(apres, avant);
});
