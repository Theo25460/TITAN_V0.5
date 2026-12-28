// Mission F19, le même pont, deux histoires : les règles communes au site et à l'application. Le serveur décide ; l'appareil relit sa réponse avec
// la même prudence, et ne montre rien d'un choix que la personne n'a pas encore fait.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { AUBE, Atlas } from "../tools/atlas/robot.mjs";
const require = createRequire(import.meta.url);
globalThis.TitanAtlas ||= Atlas;
const D = require("../js/core/deux-histoires.js"), Partie = require("../js/core/atlas-partie.js");
const textes = require("../js/textes/atlas.js"), lire = (cle) => cle.split(".").reduce((v, k) => v?.[k], textes);
const sql = readFileSync(new URL("../supabase/migrations/20270105350100_story_versions.sql", import.meta.url), "utf8");
const FORKS = ["ouvrage.pont", "ouvrage.refuge", "ouvrage.archive", "scene.lucioles", "scene.roue", "scene.pierres", "scene.lettres"];
/** Une partie où ces faits sont vrais, avec les lieux qui vont avec. */
const partie = (faits = {}, region = "aube") => { const e = Atlas.nouveau(AUBE); return { ...e, region, regions: { ...e.regions, [region]: { ...e.regions.aube, faits: { ...e.regions.aube.faits, ...Object.fromEntries(Object.keys(AUBE.lieux).map((l) => [`vu.${l}`, 1])), ...faits } } } }; };
const visite = (nom, choice, word = null, id = nom) => ({ who: { id, name: nom, me: false }, choice, word });

test("les choix qui se visitent : les ouvrages à plusieurs manières et les scènes qui se paient, un par lieu", () => {
  assert.deepEqual([...D.bifurcations(AUBE)].sort(), [...FORKS].sort(), "les mêmes que private.titan_story_forks, essayé dans sql/tests/300_story_versions.sql");
  const lieux = FORKS.map((f) => D.lieuDe(AUBE, f));
  assert.equal(new Set(lieux).size, FORKS.length, "jamais deux dans un lieu : la feuille n'en propose qu'un");
  for (const f of FORKS) assert.equal(D.duLieu(AUBE, D.lieuDe(AUBE, f)), f);
  assert.equal(D.duLieu(AUBE, "halte"), "", "un lieu sans choix ne propose rien");
});

test("un choix est fait quand la personne l'a fait : pas avant, pas avec le pont d'avant, pas dans une autre lecture", () => {
  assert.equal(D.choix(AUBE, partie(), "ouvrage.pont"), "");
  assert.equal(D.choix(AUBE, partie({ "ouvrage.pont": "ancien" }), "ouvrage.pont"), "", "le pont repris de l'ancienne Aventure n'est pas un choix");
  assert.equal(D.choix(AUBE, partie({ "ouvrage.pont": "cordes" }), "ouvrage.pont"), "cordes");
  assert.equal(D.choix(AUBE, partie({ "ouvrage.pont": "cordes" }), "ouvrage.inconnu"), "");
  const deux = { ...partie({ "ouvrage.pont": "cordes" }), region: "aube#2" }; deux.regions = { ...deux.regions, "aube#2": Atlas.nouveau(AUBE).regions.aube };
  assert.equal(D.choix(AUBE, deux, "ouvrage.pont"), "", "relue, l'histoire se choisit de nouveau");
});

test("la version de quelqu'un : ma carte, avec un seul choix changé ; mon histoire ne bouge pas", () => {
  const moi = partie({ "ouvrage.pont": "pierre", "scene.roue": "laisser" }), avant = JSON.stringify(moi), v = D.avec(AUBE, moi, "ouvrage.pont", "cordes");
  assert.equal(JSON.stringify(moi), avant, "rien n'est écrit dans ma partie");
  const a = Partie.pieces(AUBE, moi), b = Partie.pieces(AUBE, v);
  assert.deepEqual(b, a.map((x) => (x === "pont-pierre" || x === "pont-r" ? "pont-cordes" : x)), "seul le pont change");
  assert.deepEqual(Partie.marques(AUBE, v), Partie.marques(AUBE, moi));
  assert.deepEqual(Partie.marques(AUBE, D.avec(AUBE, moi, "scene.roue", "ensemble")).map((m) => m.id), ["roue-ensemble"]);
});

test("chaque version se raconte : ce qui a été choisi, ce qu'on voit, et ce que quelqu'un en a dit", () => {
  for (const f of FORKS) for (const c of D.options(AUBE, f)) {
    const r = D.recit(AUBE, f, c);
    for (const cle of [r.choix, ...r.lieu, ...(r.suite ? [r.suite] : []), ...(r.qui ? [`qui.${r.qui}`] : [])]) assert.equal(typeof lire(cle), "string", `texte absent : ${cle}`);
    assert.ok(r.lieu.length, `${f} ${c} : le lieu dit ce qui a changé`);
  }
  assert.deepEqual(D.recit(AUBE, "ouvrage.pont", "cordes"), { choix: "maniere.pont-cordes", lieu: ["refait.pont-cordes"], suite: "scene.pont.cordesSuite", qui: "osmin" });
  assert.equal(D.recit(AUBE, "ouvrage.refuge", "mousse").suite, "", "personne ne parle du toit : rien n'est inventé");
  assert.equal(D.recit(AUBE, "scene.lucioles", "ouvrir").qui, "", "la nature n'a pas de nom");
  // « Y réfléchir » n'est pas une version.
  assert.ok(!D.options(AUBE, "scene.pierres").includes("attendre") && !D.options(AUBE, "ouvrage.pont").includes("attendre"));
});

test("la réponse du serveur est relue : jamais une version d'un choix que je n'ai pas fait, jamais un mot hors de la liste", () => {
  const brut = { crew: true, shows: true, forks: {
    "ouvrage.pont": { visits: [visite("Sam", "cordes", "merci"), visite("Zoé", "pierre"), visite("Noé", "ancien"), visite("Max", "or", "merci"), { who: null, choice: "bois" }, null], words: [{ who: { id: "Sam", name: "Sam" }, word: "belle_vue" }, { who: { id: "Zoé", name: "Zoé" }, word: "nul" }] },
    "scene.roue": { visits: [visite("Sam", "ensemble")], words: [] }, "scene.invente": { visits: [visite("Sam", "x")], words: [] } } };
  const r = D.lire(AUBE, partie({ "ouvrage.pont": "pierre" }), brut);
  assert.deepEqual(r, { cordee: true, montre: true, choix: { "ouvrage.pont": { visites: [{ id: "Sam", nom: "Sam", choix: "cordes", mot: "merci" }, { id: "Zoé", nom: "Zoé", choix: "pierre", mot: "" }], mots: [{ id: "Sam", nom: "Sam", mot: "belle_vue" }] } } });
  assert.deepEqual(D.lire(AUBE, partie(), brut).choix, {}, "avant mon choix, l'appareil ne garde rien, même si un serveur se trompait");
  assert.deepEqual(D.lire(AUBE, partie({ "ouvrage.pont": "ancien" }), brut).choix, {});
  for (const x of [null, undefined, "", [], 3, { forks: 4 }, { forks: { "ouvrage.pont": { visits: 3 } } }]) assert.deepEqual(D.lire(AUBE, partie({ "ouvrage.pont": "pierre" }), x), { cordee: false, montre: false, choix: {} }, `réponse illisible : ${JSON.stringify(x)}`);
});

test("de près : tout ce qu'un choix change tient dans l'image, et la carte la remplit toujours", () => {
  const [L, H] = AUBE.carte.taille;
  for (const id of D.bifurcations(AUBE)) for (const [l, h] of [[320, 200], [390, 320], [480, 340], [390, 150]]) {
    const { z, x, y } = D.cadre(AUBE, id, { l, h }), lieu = D.lieuDe(AUBE, id), ou = `${id} ${l}×${h}`;
    assert.ok(x <= 0 && y <= 0 && x + L * z >= l - 0.01 && y + H * z >= h - 0.01, `${ou} : aucun bord vide`);
    for (const m of Object.values(AUBE.carte.marques).filter((m) => m.lieu === lieu)) for (const [a, b] of m.lueurs) assert.ok(a * z + x >= 0 && a * z + x <= l && b * z + y >= 0 && b * z + y <= h, `${ou} : une lumière sort de l'image`);
    const [a, b, c, d] = AUBE.carte.places[`${lieu}-r`], [cx, cy] = [(a + c / 2) * z + x, (b + d / 2) * z + y];
    assert.ok(cx > l * 0.2 && cx < l * 0.8 && cy > h * 0.2 && cy < h * 0.8, `${ou} : le lieu est au milieu`);
  }
});

test("les mots : une liste fermée, la même dans la base ; aucun ne juge", () => {
  assert.deepEqual([...D.MOTS], /word in \(([^)]+)\)/.exec(sql)[1].match(/[a-z_]+/g));
  assert.equal(D.MOTS.length, 6);
  assert.ok(Object.isFrozen(D.MOTS));
});

test("ce qui fait relire le serveur : un choix de plus ou refait, et rien d'autre", () => {
  const a = D.signature(AUBE, partie({ "ouvrage.pont": "pierre" }));
  assert.equal(D.signature(AUBE, { ...partie({ "ouvrage.pont": "pierre", "balise.pont": 1 }), elan: 9 }), a);
  assert.notEqual(D.signature(AUBE, partie({ "ouvrage.pont": "bois" })), a);
  assert.notEqual(D.signature(AUBE, partie({ "ouvrage.pont": "pierre", "scene.roue": "laisser" })), a);
  assert.equal(D.signature(AUBE, partie()), "", "aucun choix : rien à demander au serveur");
});

test("les refus : un seul mot pour tous les motifs d'une version partie, et un serveur sans le paquet se tait", () => {
  assert.equal(D.refus({ message: "STORY_GONE" }), "partie"); assert.equal(D.refus({ message: "STORY_ALONE" }), "seul"); assert.equal(D.refus({ message: "RATE_LIMITED" }), "doucement");
  assert.equal(D.refus(new Error("Failed to fetch")), "");
  assert.ok(D.absent({ code: "PGRST202" }) && D.absent({ message: "FEATURE_DISABLED" }) && !D.absent({ message: "STORY_GONE" }) && !D.absent(null));
  for (const code of new Set(sql.match(/STORY_[A-Z]+/g))) assert.ok(code === "STORY_INVALID" || D.refus({ message: code }), `${code} a sa phrase`);
});

test("une version ne dit que ce que le choix change : rien de ma partie (une balise que j'ai allumée) n'est prêté à quelqu'un d'autre", () => {
  const avant = Atlas.nouveau(AUBE);
  for (const id of D.bifurcations(AUBE)) for (const o of D.options(AUBE, id)) {
    const { lieu } = D.recit(AUBE, id, o), deja = Partie.decrire(AUBE, avant, D.lieuDe(AUBE, id));
    assert.ok(lieu.length && !lieu.some((c) => deja.includes(c)), `${id} ${o} : rien de ce que le lieu disait déjà`);
  }
  assert.deepEqual(D.recit(AUBE, "scene.pierres", "soleil").lieu, ["refait.pre", "marque.pierres-soleil"], "« elle va jusqu'au hameau » : l'ombre dont parle la phrase d'avant");
  assert.deepEqual(D.recit(AUBE, "scene.lucioles", "ouvrir").lieu, ["marque.lucioles-ouvrir"], "la montée a peut-être sa balise éteinte");
});
