// Le grand jeu, préparation : la Cime, la fin et l'après (tools/grand-jeu/cime). Aucun écran ne les lit encore.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { AUBE } from "../tools/atlas/robot.mjs";
import { sansSuite } from "../tools/atlas/controle.mjs";
import { COMPLEMENT } from "../tools/grand-jeu/aube/interieurs.mjs";
import { enigmes, fautes, plat } from "../tools/grand-jeu/commun/ton.mjs";
import { REGIONS, repetees } from "../tools/grand-jeu/commun/repetitions.mjs";
import { debut, jouer, possibles } from "../tools/grand-jeu/commun/visites.mjs";
import { DEFENSES } from "../tools/grand-jeu/commun/page.mjs";
import { MAREES } from "../tools/grand-jeu/marees/maree.mjs";
import { OBSIDIENNE } from "../tools/grand-jeu/obsidienne/alliage.mjs";
import { CALMES, CHOIX, CIME as P, Atlas, arriver, noter } from "../tools/grand-jeu/cime/avant.mjs";
import T from "../tools/grand-jeu/cime/textes.mjs";
import { INTERIEURS } from "../tools/grand-jeu/cime/interieurs.mjs";
import { APAISES, AUTRES, FOYERS, GARDIENS, MONTENT, PAR_IMAGE, nuit, quelques } from "../tools/grand-jeu/cime/fin.mjs";
import * as apres from "../tools/grand-jeu/cime/apres.mjs";
import { finGratuite, nuits, parties, profils, situations, toutesLesArrivees, visites } from "../tools/grand-jeu/cime/preuve.mjs";
import { fichiers } from "../tools/grand-jeu/cime/batir.mjs";

const require = createRequire(import.meta.url), HAMEAU = require("../js/core/hameau.js");
const cles = (o) => new Set(plat(o).map(([c]) => c)), LES_AURORES = new URL("../tools/grand-jeu/aurores/atlas-aurores.js", import.meta.url);
// L'Aube, avec les scènes que le grand jeu lui ajoute (la cave, le nom de Firmin). Les Aurores viennent d'une autre branche : dès qu'elles sont là, on les vérifie.
const AVANT = { aube: { ...AUBE, scenes: { ...AUBE.scenes, ...COMPLEMENT.scenes }, objets: { ...AUBE.objets, ...COMPLEMENT.objets } }, marees: MAREES, obsidienne: OBSIDIENNE, ...(existsSync(LES_AURORES) ? { aurores: require(LES_AURORES.pathname) } : {}) };
const jouerTout = (s, actions) => actions.reduce((e, a) => Atlas.agir(P, e, a).etat, s), parler = (scene, choix) => ({ v: "parler", scene, choix });

test("la Cime est plus courte que chaque autre région, et personne n'y barre la route", () => {
  const t = Atlas.totaux(P);
  assert.deepEqual([t.lieux, t.chemins, t.balises, t.total], [10, 11, 5, 56]);
  for (const avant of Object.values(AVANT)) { const x = Atlas.totaux(avant); assert.ok(t.lieux < x.lieux && t.total < x.total / 2, avant.id); }
  assert.deepEqual([P.epreuves, Object.values(P.lieux).filter((l) => l.epreuve)], [{}, []]);
  assert.deepEqual(Object.keys(P).filter((k) => !(k in AUBE)), [], "aucune règle de plus pour le moteur");
});

test("le paquet se tient : chaque renvoi existe, ici et dans la région qu'il nomme", () => {
  for (const [id, c] of Object.entries(P.chemins)) { assert.equal(id, `${c.a}~${c.b}`); assert.ok(P.lieux[c.a] && P.lieux[c.b], id); assert.equal(P.carte.traces[id].length, 9); }
  for (const id of Object.keys(P.lieux)) assert.ok(P.carte.lieux[id], id);
  for (const [id, s] of Object.entries(P.scenes)) { assert.ok(P.lieux[s.lieu], id); for (const o of s.donne || []) assert.ok(P.objets[o], o); if (s.interieur) assert.equal(INTERIEURS[s.interieur].scene, id); }
  const packs = { ...AVANT, cime: P }; let lus = 0;
  for (const [tout, region = "cime:", famille, nom, valeur] of JSON.stringify([P, CALMES, Object.keys(CHOIX)]).matchAll(/"!?((?:aube|marees|obsidienne|aurores):)?(vu|chemin|balise|ouvrage|epreuve|scene|objet)\.([\w~]+)(?:=(\w+))?"/g)) {
    const pack = packs[region.slice(0, -1)];
    if (!pack) { assert.equal(region, "aurores:"); continue; }
    const boite = { vu: pack.lieux, balise: pack.lieux, epreuve: pack.lieux, chemin: pack.chemins, ouvrage: pack.ouvrages, scene: pack.scenes, objet: pack.objets }[famille];
    assert.ok(boite[nom], tout); lus++;
    if (famille === "epreuve") { assert.ok(boite[nom].epreuve, tout); assert.ok(valeur === undefined || ["franchi", "reconnu"].includes(valeur), tout); }
    else if (valeur) assert.ok((famille === "scene" ? boite[nom].reponses : boite[nom].choix)[valeur], tout);
  }
  assert.ok(lus > 80);
  for (const [j, valeurs] of Object.entries(CHOIX)) { const [r, f] = j.split(":"), sc = f.startsWith("scene.") && AVANT[r]?.scenes[f.slice(6)]; if (sc) for (const v of valeurs) assert.ok(v === null || sc.reponses[v], `${j}=${v}`); }
});

test("rien ne double un nom des autres régions, et ce que la personne porte la suit", () => {
  for (const avant of Object.values(AVANT)) {
    for (const famille of ["lieux", "chemins", "ouvrages", "scenes"]) assert.deepEqual(Object.keys(P[famille]).filter((k) => avant[famille][k]), [], `${avant.id} ${famille}`);
    assert.deepEqual(P.quetes.filter((q) => avant.quetes.some((x) => x.id === q.id)), []);
    for (const [id, o] of Object.entries(avant.objets)) assert.equal(P.objets[id]?.genre, o.genre, id);
    for (const [id, c] of Object.entries(avant.capes)) assert.deepEqual(P.capes[id]?.si, c.si?.map((j) => (j.includes(":") ? j : `${avant.id}:${j}`)), id);
  }
});

test("tout choix gardé « pour la Cime » y est relu", () => {
  const lu = JSON.stringify(P.scenes) + JSON.stringify(P.carte.marques) + JSON.stringify(FOYERS);
  for (const avant of Object.values(AVANT)) for (const [id, sc] of Object.entries(avant.scenes)) if (Object.values(sc.reponses).some((r) => r.suite === "cime")) assert.ok(lu.includes(`${avant.id}:scene.${id}`), `${avant.id}:scene.${id}`);
  assert.deepEqual(sansSuite(P).filter((x) => !P.carte.marques[x.replace(/^\w+\.(\w+)=/, "$1-")]), []);
});

test("personne ne reste coincé, quelle que soit la façon d'arriver", () => {
  const a = toutesLesArrivees();
  assert.deepEqual([a.arrivees, a.impasses, a.lieux, a.fins], [288, 0, 10, 288]);
  assert.deepEqual(Object.keys(P.scenes).filter((id) => !a.scenes.has(id)), [], "chaque scène se joue pour quelqu'un");
  assert.ok(situations({ eviter: ["sommet~descente"] }).impasses > 0, "la preuve sait échouer");
  const h = parties(40);
  assert.ok(h.change > 20 && h.gratuites > 100 && h.finies > 0);
});

test("la fin ne coûte rien : le feu allumé, tout se joue à zéro Élan", () => {
  let s = arriver({}, { elan: 60 });
  s = jouerTout(s, [parler("prenez", "plate"), ...[["pied~matin", "firminsans"], ["matin~large", "armandesans"], ["large~rouge", "basilesans"], ["rouge~froid", "herminesans"]].flatMap(([chemin, sc]) => [{ v: "voyager", chemin }, { v: "allumer" }, parler(sc, Object.keys(P.scenes[sc].reponses)[0])]),
    { v: "voyager", chemin: "froid~planche" }, { v: "voyager", chemin: "planche~sommet" }, parler("aurel", "ramasser"), parler("vestiaire", "mains")]);
  assert.throws(() => Atlas.agir(P, s, { v: "allumer" }), "le mur d'abord");
  s = jouerTout(s, [parler("mur", "derriere"), { v: "allumer" }]);
  assert.ok(finGratuite(s) > 0);
  assert.equal(60 - s.elan, 30, "le chemin le plus court jusqu'à la fin");
});

test("les deux réponses à la question donnent la même fin, et aucune réponse gratuite ne ferme quelque chose", () => {
  assert.equal(T.scene.loin.aurelSuite, `« Non. C’est ici. » ${T.scene.loin.iciSuite}`);
  for (const [id, sc] of Object.entries(P.scenes)) for (const r of Object.keys(sc.reponses)) if (!sc.reponses[r].cout) assert.ok(!JSON.stringify([P.scenes, P.chemins, P.ouvrages]).includes(`"scene.${id}=${r}"`), `${id}=${r}`);
});

test("les versions d'une scène ne se jouent jamais toutes les deux, même si un nom se retrouve après coup", () => {
  let s = jouerTout(arriver({}, { elan: 20 }), [{ v: "voyager", chemin: "pied~matin" }, { v: "allumer" }, parler("firminsans", "porte")]);
  s = noter(s, "aube:scene.firmin", "dormir");
  assert.ok(!Atlas.gestes(P, s).scenes.includes("firminnom"));
});

test("les huit profils arrivent au bout, en trois à cinq semaines", () => {
  for (const p of profils()) { assert.ok(p.fin >= 2 && p.fin <= 5, `${p.profil} : ${p.fin}`); for (const c of p.complets) assert.ok(c.tout && c.depense === 56, p.profil); }
});

test("le mur : chaque pierre couvre un trait, et l'on peut toujours finir", () => {
  const i = INTERIEURS.mur, [v] = visites(), dedans = (l) => l.reduce((e, id) => jouer(i, e, { t: "geste", id }), jouer(i, debut(i), { t: "aller", vers: "pierres" }));
  assert.deepEqual([v.impasses, v.etats], [0, 62]);
  assert.ok(dedans(["porte", "brique", "anneau", "plate", "tienne"]).gagne, "l'indice dit vrai");
  assert.throws(() => dedans(["anneau"]), "deux traits l'un sur l'autre");
  assert.throws(() => dedans(["porte", "tienne"]), "la tienne ferme le mur");
  assert.ok(!possibles(i, dedans(["porte", "brique", "anneau", "plate", "tienne"])).some((a) => a.t === "geste"));
});

test("la nuit de la fin : toutes les façons d'arriver donnent une nuit entière", () => {
  const n = nuits();
  assert.deepEqual([n.vides, n.trop], [0, 0]);
  for (const t of [...Object.values(APAISES).map(([, x]) => x), ...Object.values(FOYERS).flatMap((f) => [f.oui, f.non]), ...Object.values(GARDIENS).flatMap((g) => [g.reste, g.part]), ...Object.values(MONTENT), ...plat(AUTRES).map(([, x]) => x)]) assert.ok(n.textes.has(t), t);
  assert.deepEqual(Object.values(APAISES).map(([j]) => j).sort(), [...CALMES].sort());
  assert.deepEqual(quelques([1, 2, 3, 4, 5]), [1, 3, 5]);
  assert.ok(!nuit(arriver(Object.fromEntries(CALMES.map((c) => [c, 1]))), []).some((i) => i.textes.some((t) => t === AUTRES.gris || t === AUTRES.grises)), "tous apaisés : plus de forme grise");
  assert.equal(PAR_IMAGE, 3);
});

test("l'après : chaque habitant du Hameau a sa montée et ses quatre phrases, et rien n'y oblige", () => {
  const ids = HAMEAU.HABITANTS.map((h) => h.id).sort();
  assert.deepEqual([Object.keys(MONTENT).sort(), Object.keys(apres.HABITANTS).sort()], [ids, ids]);
  for (const [id, h] of Object.entries({ ...apres.HABITANTS, ...apres.LES_NOTRES })) for (const k of ["fin", "calme", "projet", "ensuite"]) assert.ok(h[k], `${id} ${k}`);
  assert.deepEqual(Object.keys(apres.SAISONS), ["printemps", "ete", "automne", "hiver"]);
  assert.deepEqual(Object.values(apres.SAISONS).map((s) => s.faible).sort(), Object.keys(DEFENSES).sort());
  for (const s of Object.values(apres.SAISONS)) assert.ok(ids.includes(s.habitant));
  const tout = plat([apres.HABITANTS, apres.LES_NOTRES, apres.VOISINS, apres.SAISONS, apres.CE_QUI_RESTE]).map(([, t]) => t).join(" ");
  assert.doesNotMatch(tout, /\btu (?:dois|as manqué|n’es pas revenu)|encore \d+ jours?|avant (?:dimanche|la fin)|reviens|longtemps que/i);
});

test("les textes : tout ce que le paquet nomme a son texte, et rien de plus", () => {
  const t = cles(T), veut = new Set(), neufs = (f) => Object.keys(P[f]).filter((k) => !Object.values(AVANT).some((a) => a[f][k]) && !["plis", "ours", "carnet", "tintement", "dessin", "silence", "noeuds", "citron", "flocon", "velours", "givre", "ombre", "aurore"].includes(k));
  for (const [id, l] of Object.entries(P.lieux)) { veut.add(`lieu.${id}`); veut.add(`vue.${id}`); veut.add(`type.${l.type}`); if (l.releve.length) veut.add(`refait.${id}`); }
  for (const [id, o] of Object.entries(P.ouvrages)) { veut.add(`ouvrage.${id}`); veut.add(`ouvrageFait.${id}`); for (const c of Object.keys(o.choix || {})) veut.add(`maniere.${id}-${c}`); }
  for (const c of Object.keys(P.ouvrages.toit.choix)) veut.add(`refait.sommet-${c}`);
  for (const [id, s] of Object.entries(P.scenes)) { for (const k of ["titre", "l1"]) veut.add(`scene.${id}.${k}`); if (s.qui) { veut.add(`qui.${s.qui}`); veut.add(`parler.${s.qui}`); } for (const r of Object.keys(s.reponses)) { veut.add(`scene.${id}.${r}`); veut.add(`scene.${id}.${r}Suite`); } }
  for (const id of Object.keys(P.carte.marques)) veut.add(`marque.${id}`);
  for (const q of P.quetes) { veut.add(`quete.${q.id}`); for (const e of q.etapes) veut.add(`etape.${q.id}-${e.id}`); }
  for (const o of neufs("objets")) { veut.add(`objet.${o}`); veut.add(`objetAide.${o}`); }
  for (const c of neufs("capes")) { veut.add(`cape.${c}`); veut.add(`capeAide.${c}`); }
  assert.deepEqual([...veut].filter((k) => !t.has(k)), []);
  assert.deepEqual([...t].filter((k) => !veut.has(k) && !/^(carte|ferme)\.|^scene\.\w+\.l[23]$/.test(k)), []);
  for (const f of ["echelle", "troisjours", "mur", "besace"]) assert.ok(T.ferme[f], f);
});

test("le ton : phrases courtes, aucun mot banni, aucun genre supposé, rien de repris ailleurs", () => {
  assert.deepEqual(fautes([...REGIONS.cime.textes.flatMap((x) => plat(x)), ...enigmes(INTERIEURS)]), []);
  assert.deepEqual(repetees(REGIONS.cime, "cime"), []);
  const suites = Object.values(T.scene).flatMap((s) => Object.entries(s).filter(([k]) => k.endsWith("Suite")).map(([, t]) => t));
  assert.ok(suites.filter((t) => t.startsWith("«")).length / suites.length < 0.2, "répondre par une citation devient un tic");
});

test("les fichiers dessinés sont à jour", () => {
  for (const [f, contenu] of Object.entries(fichiers())) assert.equal(readFileSync(new URL(`../tools/grand-jeu/cime/${f}`, import.meta.url), "utf8"), contenu, f);
});
