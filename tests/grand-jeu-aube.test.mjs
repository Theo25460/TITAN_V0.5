// Le grand jeu, préparation : ce qui complète la vallée de l'Aube (tools/grand-jeu/aube). Aucun écran ne le lit encore.
import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { AUBE, Atlas, PROFILS, STYLES, region } from "../tools/atlas/robot.mjs";
import { sansSuite } from "../tools/atlas/controle.mjs";
import { enigmes, fautes, plat } from "../tools/grand-jeu/commun/ton.mjs";
import { visites } from "../tools/grand-jeu/commun/visites.mjs";
import { COMPLEMENT, INTERIEURS, TEXTES } from "../tools/grand-jeu/aube/interieurs.mjs";
import { EFFACES } from "../tools/grand-jeu/aube/effaces.mjs";
import { EFFACES as MAREES } from "../tools/grand-jeu/marees/effaces.mjs";
import { MAREES as PAQUET_MAREES } from "../tools/grand-jeu/marees/maree.mjs";
import { fichiers } from "../tools/grand-jeu/aube/batir.mjs";
import { DEFENSES } from "../tools/grand-jeu/marees/effaces.mjs";

const PLUS = { ...AUBE, version: 2, objets: { ...AUBE.objets, ...COMPLEMENT.objets }, scenes: { ...AUBE.scenes, ...COMPLEMENT.scenes } };

test("le complément ne change rien à ce qui est joué : mêmes coûts, mêmes scènes, aucun nom repris", () => {
  assert.deepEqual(Atlas.totaux(PLUS), Atlas.totaux(AUBE));
  for (const k of ["objets", "scenes"]) for (const id of Object.keys(COMPLEMENT[k])) assert.ok(!AUBE[k][id] && !PAQUET_MAREES[k][id], id);
  assert.deepEqual(sansSuite(PLUS), sansSuite(AUBE));
  for (const [id, s] of Object.entries(COMPLEMENT.scenes)) {
    assert.ok(AUBE.lieux[s.lieu], id);
    for (const r of Object.keys(s.reponses)) assert.ok(TEXTES.scene[id][r] && TEXTES.scene[id][`${r}Suite`], `${id}.${r}`);
    assert.ok(Object.values(s.reponses).every((r) => !r.cout));
  }
  assert.deepEqual(Object.keys(TEXTES.scene).sort(), Object.keys(COMPLEMENT.scenes).sort());
  assert.deepEqual([Object.keys(TEXTES.objet), Object.keys(TEXTES.objetAide)], [Object.keys(COMPLEMENT.objets), Object.keys(COMPLEMENT.objets)]);
});

test("avec le complément, les huit profils finissent toujours la vallée, dans le même temps, et voient tout", () => {
  for (const p of PROFILS) for (const choix of [0, 1]) {
    const style = { ...STYLES.COMPLET, choix }, a = region(AUBE, p, style), b = region(PLUS, p, style);
    assert.deepEqual([b.porte, b.fin, b.depense], [a.porte, a.fin, a.depense], p.nom);
    for (const id of ["mine", "cave", "dessous", "firmin"]) assert.ok(Atlas.vrai(PLUS, b.etat, `scene.${id}`), id);
  }
});

test("trois lieux où l'on entre : trois à cinq salles, jamais d'impasse, une trouvaille", () => {
  for (const v of visites(INTERIEURS)) assert.ok(v.salles >= 3 && v.salles <= 5 && !v.impasses && v.court >= 6, v.id);
  for (const i of Object.values(INTERIEURS)) {
    assert.ok(i.minutes >= 3 && i.minutes <= 6 && i.enigme.indices.length === 3 && !i.enigme.gagne(i.enigme.depart));
    assert.deepEqual([COMPLEMENT.scenes[i.scene].lieu, COMPLEMENT.scenes[i.scene].donne], [i.lieu, [i.trouvaille]]);
  }
});

test("l'air de la salle est celui que joue déjà le cercle", () => {
  const signe = { rafale: "vent", regard: "oeil", ronces: "ronce", calme: "calme" }, { enigme } = INTERIEURS.dessous;
  assert.ok(enigme.gagne(AUBE.epreuves.pierres.suite.reduce((e, g) => enigme.gestes[signe[g]].faire(e), enigme.depart)));
});

test("trois Effacés : ceux de la planche, un point faible chacun, un lieu qui les apaise", () => {
  assert.deepEqual(Object.values(EFFACES).map((e) => [e.nom, e.faible]), [["Le Grand Héron", "bruit"], ["Le Métier", "eau"], ["Le Vieux Chemin", "lumiere"]]);
  for (const [id, e] of Object.entries(EFFACES)) {
    assert.ok(DEFENSES.includes(e.faible) && AUBE.lieux[e.lieu], id);
    const [famille, nom] = e.apaise.split(".");
    assert.ok(famille === "balise" ? AUBE.lieux[nom].balise : AUBE.ouvrages[nom], e.apaise);
    assert.deepEqual(Object.keys(e).filter((k) => k !== "apaise").sort(), Object.keys(MAREES.barque).filter((k) => k !== "epreuve").sort());
  }
  // Entre l'Aube et les Marées, chaque défense sert.
  assert.deepEqual(new Set([...Object.values(EFFACES), ...Object.values(MAREES)].map((e) => e.faible)), new Set(DEFENSES));
});

test("le ton", () => assert.deepEqual(fautes([...plat(INTERIEURS), ...plat(TEXTES), ...plat(EFFACES), ...enigmes(INTERIEURS)]), []));

test("la page à lire est à jour", () => {
  for (const [f, t] of Object.entries(fichiers())) assert.equal(readFileSync(new URL(f, new URL("../tools/grand-jeu/aube/", import.meta.url)), "utf8"), t, f);
});
