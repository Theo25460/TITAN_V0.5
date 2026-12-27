// N6 : ce que l'écran de passage et l'Histoire disent de l'ancienne Aventure. Les mots et les nombres viennent d'ici, pour le site comme pour
// l'application : deux phrases, jamais plus, et rien qui ait disparu sans être nommé.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { AUBE, Atlas } from "../tools/atlas/robot.mjs";
import { catalogue } from "../tools/build-atlas-textes.mjs";
const require = createRequire(import.meta.url), Partie = require("../js/core/atlas-partie.js"), Passage = require("../js/core/atlas-passage.js");
globalThis.TitanAtlas ||= Atlas;
require("../js/textes/fr.js"); // pose titanTexte
globalThis.TITAN_TEXTES.atlas = require("../js/textes/atlas.js");
const langues = catalogue();
const t = (cle, v) => { const s = globalThis.titanTexte(`atlas.${cle}`, v); assert.ok(!s.startsWith("atlas."), `texte absent : ${s}`); assert.doesNotMatch(s, /\{\w+\}/, `valeur absente dans « ${s} »`); return s; };
const dire = (d) => t(d.cle, d.valeurs);
const passage = (mondes, plus = {}) => ({ le: "2026-12-27", elan: 0, mondes, ...plus });
const ancien = (n, elan = 12) => Passage.poser(AUBE, { ...Atlas.nouveau(AUBE), elan }, passage({ aube: { n } }));

test("l'écran de passage : un titre et deux phrases, justes pour chaque profil", () => {
  const vues = {
    premiere: passage({ aube: { n: 1, dates: ["2026-03-03"] } }), milieu: passage({ aube: { n: 4, dates: [] } }),
    mondes: passage({ aurores: { n: 2 }, aube: { n: 9 }, marees: { n: 3 } }), ailleurs: passage({ forge: { n: 5 } }),
    chapitre: passage({ aube: { n: 0, commence: true } }, { elan: 6 }), recits: passage({}, { gardiens: [{ monde: "aube", issue: "passage_rouvert", le: "2026-05-01" }] }),
  };
  const dits = Object.fromEntries(Object.entries(vues).map(([nom, p]) => { const g = Partie.gardes(p, "aube"); assert.equal(g.phrases.length, 2, nom); return [nom, [dire(g.titre), ...g.phrases.map(dire)]]; }));
  assert.deepEqual(dits.premiere.slice(0, 2), ["Ta balise brûle toujours", "Ta balise est gardée, comme ton niveau et tes séances."]);
  assert.deepEqual(dits.milieu.slice(0, 2), ["Tes balises brûlent toujours", "Tes 4 balises sont gardées, comme ton niveau et tes séances."]);
  assert.match(dits.mondes[1], /14 balises/, "toutes comptent, pas seulement celles de la carte");
  assert.match(dits.ailleurs[1], /5 balises/);
  assert.doesNotMatch(dits.ailleurs[0], /brûle/, "aucune ne brûle encore sur cette carte");
  assert.match(dits.chapitre[1], /chapitre commencé/);
  assert.match(dits.recits[1], /rencontres/);
  assert.equal(new Set(Object.values(dits).map((d) => d[2])).size, 1, "ce qui est nouveau est pareil pour tous");
  // Aucune culpabilisation, aucun avantage payant, dans les trois langues.
  for (const [langue, textes] of Object.entries(langues)) for (const [c, x] of Object.entries(textes)) if (/^atlas\.(passage|avant|ancien)\./.test(c))
    assert.doesNotMatch(JSON.stringify(x), /TITAN\+|abonn|premium|perdu|retard|absen|dommage|manqu|lost|miss|late\b|verpasst|verlor|zurückgef|Abo\b|subscri/i, `${langue} ${c}`);
});

test("l'écran de passage : ce qui brûle ici, ce qui attend sa région, l'Élan d'un chapitre commencé", () => {
  const g = Partie.gardes(passage({ aurores: { n: 2 }, aube: { n: 4, commence: true }, marees: { n: 0, commence: true }, forge: { n: 9 } }, { elan: 12 }), "aube");
  assert.deepEqual([g.ici, g.total, g.elan, g.chapitres], [4, 15, 12, 2]);
  assert.deepEqual(g.ailleurs.map(({ region, n, dit }) => [region, n, dire(dit)]), [["obsidienne", 9, "9 balises, bientôt"], ["aurores", 2, "2 balises, bientôt"]], "dans l'ordre du monde, et chaque nombre dit ce qu'il compte ; une région sans balise n'a rien à montrer");
  assert.equal(dire(Partie.gardes(passage({ aube: { n: 2 }, forge: { n: 1 } }), "aube").ailleurs[0].dit), "1 balise, bientôt");
  // Le jour où cette région est publiée, elle n'est plus « bientôt » : ses balises sont gardées, là-bas.
  assert.equal(dire(Partie.gardes(passage({ aube: { n: 2 }, forge: { n: 3 } }), "obsidienne").ailleurs[0].dit), "2 balises gardées");
  assert.deepEqual(Partie.gardes(passage({ aube: { n: 2 } }), "aube").ailleurs, []);
});

test("la vallée du passage : les balises, leur halo et tout le chemin tiennent dans le cadre, quelle que soit sa taille", () => {
  const MARGE = 28; // un halo fait 22 px ; il lui reste de l'air
  for (const n of [0, 1, 2, 4, 5, 8, 9]) for (const [l, h] of [[320, 150], [320, 195], [360, 300], [390, 371], [430, 460], [820, 640], [1080, 900]]) {
    const etat = ancien(n), feux = Passage.ETAPES.aube.slice(0, n).map((e) => e.balise), { z, x, y } = Partie.cadrer(AUBE, etat, feux, { l, h });
    const vus = [...feux.map((f) => AUBE.carte.lieux[f]), ...(n ? [] : [AUBE.carte.lieux[AUBE.depart]]), ...Partie.chemins(AUBE, etat).filter((c) => c.etat === "fait").flatMap((c) => c.points)];
    const dehors = vus.map(([a, b]) => [x + a * z, y + b * z]).filter(([a, b]) => a < MARGE - 0.01 || a > l - MARGE + 0.01 || b < MARGE - 0.01 || b > h - MARGE + 0.01);
    assert.deepEqual(dehors, [], `${n} balises, ${l} × ${h}`);
    assert.ok(z <= 0.5, "jamais plus près que la carte ne le permet");
  }
  // Une seule balise : l'image remplit le cadre, sans bord vide.
  const { z, x, y } = Partie.cadrer(AUBE, ancien(1), ["hameau"], { l: 390, h: 500 }), [L, H] = AUBE.carte.taille;
  assert.ok(x <= 0 && y <= 0 && x + L * z >= 390 && y + H * z >= 500);
});

test("une porte ouverte sur une région qui n'est pas publiée dit « bientôt »", () => {
  const avant = ancien(8), apres = ancien(9);
  assert.ok(!Partie.bientot(AUBE, avant));
  assert.ok(Partie.bientot(AUBE, apres));
  assert.deepEqual(Partie.decrire(AUBE, apres, "porte"), ["refait.porte", "carte.bientot"]);
  assert.match(t("carte.bientot"), /bientôt/i);
  assert.ok(!Partie.decrire(AUBE, apres, "hameau").includes("carte.bientot"), "seule la porte le dit");
  // La région suivante est publiée : la porte n'annonce plus rien.
  Atlas.paquets.marees = { id: "marees" };
  try { assert.ok(!Partie.bientot(AUBE, apres)); } finally { delete Atlas.paquets.marees; }
});

test("Isaure et Osmin ne parlent pas à un ancien joueur comme à quelqu'un qui arrive", () => {
  const neuf = Atlas.nouveau(AUBE), vieux = ancien(2);
  assert.equal(Partie.parole(AUBE, neuf, "debut", "commencerSuite"), "scene.debut.commencerSuite");
  assert.equal(Partie.parole(AUBE, vieux, "debut", "commencerSuite"), "ancien.debut");
  assert.equal(Partie.parole(AUBE, vieux, "debut", "l1"), "scene.debut.l1");
  assert.equal(Partie.parole(AUBE, vieux, "pont", "l1"), "ancien.pont");
  assert.equal(Partie.parole(AUBE, vieux, "pont", "l2"), "scene.pont.l2");
  for (const c of ["ancien.debut", "ancien.pont"]) assert.doesNotMatch(t(c), /rallume/i);
  // Le choix du pont est offert une fois : ensuite, le lieu parle du pont choisi.
  assert.deepEqual(Partie.decrire(AUBE, vieux, "pont"), ["refait.pont-ancien"]);
  const la = Atlas.agir(AUBE, vieux, { v: "voyager", chemin: "hameau~pont" }).etat, choisi = Atlas.agir(AUBE, la, { v: "construire", ouvrage: "pont", choix: "cordes" });
  assert.equal(choisi.cout, 0);
  assert.equal(Partie.parole(AUBE, choisi.etat, "pont", "l1"), "scene.pont.l1");
  assert.deepEqual(Partie.decrire(AUBE, choisi.etat, "pont"), ["refait.pont-cordes"]);
});

test("arriver dans un lieu repris raconte son histoire, comme la première fois", () => {
  const neuf = Atlas.nouveau(AUBE), vieux = ancien(2);
  assert.deepEqual([Partie.aRaconter(AUBE, neuf, "pont"), Partie.aRaconter(AUBE, vieux, "pont"), Partie.aRaconter(AUBE, vieux, "halte")], [true, true, true]);
  const la = Atlas.agir(AUBE, { ...neuf, elan: 9 }, { v: "voyager", chemin: "hameau~pont" }).etat;
  assert.equal(Partie.aRaconter(AUBE, la, "pont"), false, "un lieu déjà vu ne se répète pas");
});

test("l'Histoire nomme tout ce qui vient d'avant : mondes, fins, et les deux scènes que l'on n'a pas jouées", () => {
  const p = passage({ marees: { n: 3, dates: ["2026-06-01", "2026-06-08", "2026-06-20"] }, aube: { n: 9, dates: ["2026-03-03"] }, forge: { n: 0, commence: true } },
    { gardiens: [{ monde: "aube", issue: "serment_restitue", le: "2026-05-01" }], quetes: [{ id: "atelier-oublie", issue: "cle_forgee", le: "2026-06-02" }] });
  const a = Partie.avant(AUBE, ancien(9), p);
  assert.deepEqual(a.mondes.map((m) => [m.monde, m.region, m.n]), [["aube", "aube", 9], ["marees", "marees", 3]]);
  assert.deepEqual(a.mondes[1].dates, ["2026-06-01", "2026-06-08", "2026-06-20"]);
  assert.deepEqual(a.fins, [{ issue: "serment_restitue", region: "aube", le: "2026-05-01" }, { issue: "cle_forgee", region: "", le: "2026-06-02" }]);
  assert.deepEqual(a.scenes, ["cercle", "porte"]);
  assert.deepEqual(Partie.avant(AUBE, ancien(4), passage({ aube: { n: 4 } })).scenes, [], "elles restent à jouer");
  assert.equal(Partie.avant(AUBE, Atlas.nouveau(AUBE), null), null);
  assert.equal(Partie.avant(AUBE, Atlas.nouveau(AUBE), passage({ aube: { n: 0, commence: true } }, { elan: 6 })), null, "un chapitre commencé n'est pas une histoire");
});

test("chaque fin de l'ancienne Aventure a son nom, dans les trois langues", () => {
  const { readFileSync } = require("node:fs");
  const source = ["adventure-guardian", "adventure-campaigns", "adventure-quests"].map((f) => readFileSync(new URL(`../js/core/${f}.js`, import.meta.url), "utf8")).join("\n");
  const fins = [...new Set([...source.matchAll(/outcome:'(\w+)'/g)].map((m) => m[1]))];
  assert.ok(fins.length >= 12, `${fins.length} fins`);
  const ailleurs = catalogue("adventure");
  for (const langue of ["fr", "en", "de"]) {
    // Le même nom que dans les Rencontres, où l'histoire entière se relit.
    const connus = new Set(Object.entries(ailleurs[langue]).filter(([c]) => c.endsWith(".outcome.name")).map(([, x]) => x));
    assert.deepEqual(fins.filter((f) => { const x = langues[langue][`atlas.avant.fin.${f}`] || ""; return !connus.has(x.charAt(0).toLowerCase() + x.slice(1)); }), [], langue);
  }
});
