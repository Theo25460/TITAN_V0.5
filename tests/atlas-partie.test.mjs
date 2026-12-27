// Une partie de l'Atlas sur un appareil : l'action s'affiche tout de suite, attend sa réponse, et un refus emporte ses conséquences.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { AUBE, Atlas, STYLES, region } from "../tools/atlas/robot.mjs";
const require = createRequire(import.meta.url), Partie = require("../js/core/atlas-partie.js");
globalThis.TitanAtlas ||= Atlas;
require("../js/textes/fr.js"); // pose titanTexte
globalThis.TITAN_TEXTES.atlas = require("../js/textes/atlas.js");
const t = (cle, v) => { const s = globalThis.titanTexte(`atlas.${cle}`, v); assert.ok(!s.startsWith("atlas."), `texte absent : ${s}`); assert.doesNotMatch(s, /\{\w+\}/, `valeur absente dans « ${s} »`); return s; };
const jour = (n) => new Date(Date.UTC(2026, 11, 21) + n * 864e5).toISOString().slice(0, 10), LUNDI = jour(0);
const seances = (...jours) => jours.map((n) => ({ jour: jour(n), minutes: 30, cree: `${jour(n)}T10:00:00.000Z` }));
const neuve = (elan = 0) => { const p = Partie.naitre(AUBE, [], { aujourdhui: LUNDI }); p.base.etat.elan = elan; return p; };
const serveur = (partie) => ({ version: 1, state: partie.base.etat, opened: LUNDI, weeks: {}, journal: partie.base.journal });
let n = 0;
const faire = (partie, compte, ...actions) => actions.reduce((p, action) => Partie.jouer(p, action, { id: `a${++n}`, le: LUNDI, compte }).partie, partie);

test("sans compte : les jours déjà actifs donnent l'Élan, une seule fois, et une nouvelle séance donne la suite", () => {
  const p = Partie.naitre(AUBE, seances(0, 1), { aujourdhui: jour(2) });
  assert.equal(p.base.etat.elan, 10);
  assert.deepEqual(p.base.livre, { [Atlas.semaineAccueil(jour(2))]: 10 }, "les jours d'avant l'ouverture : la ligne de l'accueil");
  const meme = Partie.crediter(p.base, seances(0, 1), jour(2));
  assert.equal(meme.gain, 0); assert.equal(meme.base, p.base, "rien ne change : la même base est rendue");
  const plus = Partie.crediter(p.base, seances(0, 1, 2), jour(2));
  assert.equal(plus.gain, 2); assert.equal(plus.base.etat.elan, 12);
  assert.deepEqual(Partie.semaine(plus.base, seances(0, 1, 2), jour(2)), { jours: 3, prochain: 1 });
  assert.deepEqual(Partie.semaine(plus.base, seances(0, 1, 2, 3, 4, 5), jour(6)), { jours: 5, prochain: 0 }, "semaine pleine");
  assert.deepEqual(Partie.semaine({ ouvert: LUNDI, livre: { [LUNDI]: 14 } }, seances(0), jour(6)), { jours: 1, prochain: 0 }, "ce que la semaine a déjà donné n'est pas promis deux fois");
  // Un import après l'ouverture complète l'accueil jusqu'à quatorze, pas plus.
  const importees = [...seances(0, 1, 2), ...Array.from({ length: 20 }, (_, i) => ({ jour: jour(-1 - i), minutes: 40, cree: `${jour(2)}T09:00:00.000Z` }))];
  const c = Partie.crediter(plus.base, importees, jour(2));
  assert.equal(c.gain, 4); assert.equal(Partie.crediter(c.base, importees, jour(2)).gain, 0);
});

test("avec un compte : l'action s'affiche, attend, puis devient la base ; sans compte, elle est gardée pour plus tard", () => {
  const p = faire(neuve(10), true, { v: "allumer" }, { v: "voyager", chemin: "hameau~pont" });
  assert.equal(p.base.etat.elan, 10, "la base ne bouge pas");
  assert.equal(p.file.length, 2);
  const vu = Partie.projeter(p);
  assert.equal(vu.etat.regions.aube.lieu, "pont");
  assert.deepEqual(vu.journal.map((x) => [x.t, x.lieu, x.attend]), [["vu", "pont", true], ["balise", "hameau", true]]);
  const v = faire(neuve(10), false, { v: "allumer" }, { v: "voyager", chemin: "hameau~pont" });
  assert.equal(v.file.length, 0); assert.equal(v.actes.length, 2);
  assert.deepEqual(v.base.etat, vu.etat, "le même état des deux côtés");
  assert.deepEqual(v.base.journal.map((x) => x.t), ["vu", "balise"]);
});

test("un refus emporte ses conséquences et rend l'Élan ; ce qui reste possible est gardé", () => {
  const p = faire(neuve(10), true, { v: "allumer" }, { v: "voyager", chemin: "hameau~pont" }, { v: "equiper", nom: "Lou" });
  // Un autre appareil a tout dépensé, puis est allé au pont : le voyage devient impossible, la balise aussi, le nom passe.
  const ailleurs = faire(neuve(0), true).base;
  const apres = Partie.projeter({ ...p, base: ailleurs });
  assert.deepEqual(apres.perdues.map((x) => [x.action.v, x.code]), [["allumer", "ATLAS_ELAN"], ["voyager", "ATLAS_ELAN"]]);
  assert.deepEqual(apres.gardees.map((x) => x.action.v), ["equiper"]);
  assert.equal(apres.etat.elan, 0); assert.equal(apres.etat.perso.nom, "Lou");
});

test("ce que dit le serveur, et ce que l'on fait d'une erreur", () => {
  assert.equal(Partie.lireServeur(null), null);
  assert.equal(Partie.lireServeur({ state: {} }), null);
  assert.equal(Partie.lireServeur({ state: { region: "ailleurs", regions: { ailleurs: {} } } }), null, "une région que cet écran ne connaît pas");
  assert.equal(Partie.lireServeur({ state: { region: "aube", regions: {} } }), null);
  const p = faire(neuve(10), false, { v: "allumer" }), base = Partie.lireServeur(serveur(p));
  assert.deepEqual(base.etat, p.base.etat); assert.equal(base.journal.length, 1);
  assert.equal(Partie.verdict({ message: "ATLAS_ELAN" }), "jeter");
  assert.equal(Partie.verdict({ message: "EVENT_CONTENT_CONFLICT" }), "jeter");
  assert.equal(Partie.verdict({ message: "FEATURE_DISABLED" }), "ferme");
  assert.equal(Partie.verdict({ code: "PGRST202", message: "Could not find the function" }), "ferme");
  for (const m of ["Failed to fetch", "RATE_LIMITED", "AUTH_REQUIRED", ""]) assert.equal(Partie.verdict({ message: m }), "garder", m);
});

test("à la création du compte, la partie du visiteur part dans l'ordre, sauf si le compte a déjà joué", () => {
  const v = faire(neuve(10), false, { v: "allumer" }, { v: "voyager", chemin: "hameau~pont" });
  const vide = Partie.lireServeur(serveur(neuve(10)));
  const p = Partie.reprendre(vide, v);
  assert.deepEqual(p.file.map((x) => x.action.v), ["allumer", "voyager"]);
  assert.deepEqual(Partie.projeter(p).etat, v.base.etat);
  assert.deepEqual(Partie.reprendre(Partie.lireServeur(serveur(v)), v).file, [], "un Atlas déjà commencé n'est jamais écrasé");
});

test("la carte montre les pièces, les chemins et les lieux d'une partie entière, sans jamais nommer ce qui n'existe pas", () => {
  let p = neuve(160);
  const relevees = new Set();
  for (const x of region(AUBE, { jours: () => 4 }, { ...STYLES.COMPLET, choix: 1 }).actions) {
    p = faire(p, false, x);
    const e = p.base.etat, noms = Partie.pieces(AUBE, e);
    for (const k of noms) assert.ok(AUBE.carte.places[k], `pièce absente : ${k}`);
    for (const k of noms) if (k.includes("-")) relevees.add(k.split("-")[0]);
    assert.equal(new Set(noms).size, noms.length);
    for (const c of Partie.chemins(AUBE, e)) assert.ok(c.points.length >= 2 && c.points.every((q) => q.length === 2), c.id);
    const pts = Partie.points(AUBE, e);
    assert.equal(pts.filter((q) => q.ici).length, 1);
    for (const q of pts) { assert.equal(q.xy.length, 2); t(`lieu.${q.lieu}`); t(`type.${AUBE.lieux[q.lieu].type}`); if (q.vu) Partie.decrire(AUBE, e, q.lieu).forEach((k) => t(k)); }
    for (const c of Partie.choses(AUBE, e)) if (!c.ok) assert.ok(Partie.pourquoi(AUBE, e, c.raison, t).length > 5);
    for (const s of Atlas.sorties(AUBE, e)) if (!s.ok) assert.ok(Partie.pourquoi(AUBE, e, s.raisons[0], t).length > 5);
    const i = Partie.idee(AUBE, e);
    if (i) t(i.k === "ouvrage" ? `ouvrage.${i.id}` : i.k === "epreuve" ? "bilan.epreuve" : i.k === "chemin" ? "bilan.chemin" : "feuilleBas.allumer");
  }
  const e = p.base.etat;
  assert.ok(relevees.size >= 14, `${relevees.size} lieux changés à l'écran`);
  assert.equal(Partie.pieces(AUBE, e).filter((k) => !k.includes("-")).length, Object.keys(AUBE.lieux).length, "toute la vallée est en couleurs");
  assert.ok(p.base.journal.length > 60);
  for (const x of p.base.journal) assert.ok(Partie.dire(AUBE, x, t).length > 3, JSON.stringify(x));
});

test("les talismans : la boussole montre une balise éteinte, même inconnue ; la longue-vue montre une histoire", () => {
  const p = neuve(20);
  assert.deepEqual(Partie.points(AUBE, p.base.etat).map((q) => q.lieu).sort(), ["hameau", ...Atlas.sorties(AUBE, p.base.etat).map((s) => s.vers)].sort());
  p.base.etat.objets.push("boussole", "longuevue"); p.base.etat.talisman = "boussole";
  const b = Partie.points(AUBE, p.base.etat).find((q) => q.boussole);
  assert.ok(b && AUBE.lieux[b.lieu].balise);
  const q = faire(p, false, { v: "voyager", chemin: "hameau~pont" }).base.etat;
  q.talisman = "longuevue";
  assert.ok(Partie.points(AUBE, q).some((x) => x.lieu === "hameau" && x.histoire), "l'histoire du hameau attend");
  q.savoirs.reperage = 2;
  const loin = Partie.points(AUBE, q).filter((x) => x.etat === "loin");
  assert.ok(loin.length > 0 && loin.every((x) => !x.vu && !x.chemin), "repérage : les lieux à deux chemins");
});

test("la halte : un jour sans séance, et d'abord après cinq jours actifs sur sept", () => {
  assert.equal(Partie.halte(seances(3), jour(3)), null, "séance faite aujourd'hui");
  assert.equal(Partie.halte(seances(2), jour(3)).dabord, false);
  assert.equal(Partie.halte(seances(0, 1, 2, 3, 4), jour(5)).dabord, true);
  const s = new Set(Array.from({ length: 7 }, (_, i) => Partie.halte([], jour(i)).scene));
  assert.deepEqual([...s].sort(), [1, 2, 3, 4, 5, 6, 7]);
  for (const i of s) { t(`halte.${i}-1`); t(`halte.${i}-2`); }
});

test("ce qu'il y a à faire : le possible d'abord ; un chantier dont on parle ne se propose pas deux fois", () => {
  const p = faire(neuve(20), false, { v: "parler", scene: "debut", choix: "commencer" }, { v: "allumer" }, { v: "voyager", chemin: "hameau~pont" }).base.etat;
  const c = Partie.choses(AUBE, p);
  assert.deepEqual(c.filter((x) => x.ok).map((x) => [x.k, x.id]), [["scene", "pont"]]);
  assert.deepEqual(c.filter((x) => !x.ok).map((x) => x.k), ["balise"]);
  assert.equal(Partie.pourquoi(AUBE, p, c.at(-1).raison, t), "Le pont est coupé.");
  assert.deepEqual(Partie.idee(AUBE, { ...p, elan: 0 }), null);
});

test("un geste d'épreuve annonce exactement ce qu'il fait", () => {
  const ep = AUBE.epreuves.cerf, e = Atlas.epreuveDebut(ep, null);
  for (const g of ["avancer", "tenir", "souffler"]) {
    const x = Partie.effets(ep, e, g), apres = Atlas.epreuveTour(ep, e, g);
    assert.deepEqual([e.pas + x.pas, e.confiance + x.confiance, e.souffle + x.souffle], [apres.pas, apres.confiance, apres.souffle], g);
  }
});

test("ce qu'une séance rapporte se dit une fois comptée : un deuxième passage le même jour ne donne rien", () => {
  const seances = [{ id: "a", jour: "2027-01-04", minutes: 30, cree: "2027-01-04T18:00:00Z" }, { id: "b", jour: "2027-01-05", minutes: 45, cree: "2027-01-05T18:00:00Z" }, { id: "c", jour: "2027-01-05", minutes: 20, cree: "2027-01-05T20:00:00Z" }, { id: "d", jour: "2027-01-06", minutes: 5, cree: "2027-01-06T08:00:00Z" }];
  const p = Partie.naitre(AUBE, seances, { aujourdhui: "2027-01-04" });
  p.base = Partie.crediter(p.base, seances, "2027-01-06").base;
  assert.equal(p.base.etat.elan, 10);
  assert.equal(Partie.gain(p.base, seances, "a", "2027-01-06"), 4, "sans elle, la semaine n'a qu'un jour actif");
  assert.equal(Partie.gain(p.base, seances, "b", "2027-01-06"), null, "l'autre séance du 5 suffit déjà");
  assert.equal(Partie.gain(p.base, seances, "d", "2027-01-06"), null, "cinq minutes ne font pas un jour actif");
  assert.equal(Partie.gain(p.base, seances, "inconnue", "2027-01-06"), null);
  assert.equal(Partie.gain({ ...p.base, livre: {} }, seances, "a", "2027-01-06"), null, "le compte ne l'a pas encore comptée : rien n'est annoncé");
});

test("un choix payant se voit : une phrase de plus au lieu, et ses lueurs sur la carte", () => {
  const [L, H] = AUBE.carte.taille;
  for (const [id, m] of Object.entries(AUBE.carte.marques)) {
    const e = Atlas.nouveau(AUBE), [scene, choix] = id.split("-");
    assert.deepEqual(Partie.marques(AUBE, e), []);
    e.regions.aube.faits[`scene.${scene}`] = choix;
    assert.deepEqual(Partie.marques(AUBE, e).map((x) => [x.id, x.lieu]), [[id, AUBE.scenes[scene].lieu]]);
    const dites = Partie.decrire(AUBE, e, m.lieu);
    assert.equal(dites.at(-1), `marque.${id}`);
    assert.ok(t(dites.at(-1)).length > 15);
    for (const [x, y, r] of m.lueurs) assert.ok(x > 0 && x < L && y > 0 && y < H && r > 0 && r <= 30, id);
  }
});

test("la chronique garde la région de chaque ligne : une seconde lecture s'écrit à côté", () => {
  const p = neuve(12), base = p.base.etat;
  p.base.etat = { ...base, region: "aube#2", regions: { ...base.regions, "aube#2": structuredClone(base.regions.aube) } };
  assert.ok(Partie.lisible(p.base.etat));
  const q = faire(p, false, { v: "allumer" });
  assert.deepEqual(q.base.journal.map((x) => [x.t, x.region]), [["balise", "aube#2"]]);
  assert.deepEqual(q.base.etat.regions.aube, base.regions.aube);
  assert.equal(Partie.points(AUBE, q.base.etat).find((x) => x.ici).balise, true);
  const r = faire(neuve(12), true, { v: "allumer" });
  assert.deepEqual(Partie.projeter(r).journal.map((x) => x.region), ["aube"]);
});

test("les chemins de la carte suivent le relief : aucun saut, aucun angle vif, et la barque seule passe sur l'eau", () => {
  const { traces, eau, taille: [L, H] } = AUBE.carte, tour = (a, b, c) => { const d = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(c[1] - b[1], c[0] - b[0])) * 180 / Math.PI; return d > 180 ? 360 - d : d; };
  for (const [id, p] of Object.entries(traces)) {
    assert.ok(p.every(([x, y]) => x > 0 && x < L && y > 0 && y < H), `${id} reste dans la carte`);
    for (let i = 2; i < p.length; i++) assert.ok(tour(p[i - 2], p[i - 1], p[i]) < 100, `${id} : demi-tour au point ${i - 1}`);
    // Un long trait tout droit, juste après un virage : le sentier a quitté le relief pour rejoindre son lieu d'un coup.
    for (let i = 1; i < p.length; i++) assert.ok(Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) < 130, `${id} : saut au point ${i}`);
  }
  assert.deepEqual(Object.keys(eau).sort(), Object.entries(AUBE.chemins).filter(([, c]) => (c.si || []).includes("ouvrage.barque")).map(([id]) => id).sort());
  for (const [id, [i, j]] of Object.entries(eau)) assert.ok(i >= 0 && j > i && j < traces[id].length, id);
});

test("un chemin se dessine en traits arrondis, la traversée en barque à part", () => {
  const e = Atlas.nouveau(AUBE);
  Object.assign(Atlas.faits(AUBE, e), { "chemin.corniche~cascade": 1, "chemin.halte~gue": 1 });
  const par = new Map(Partie.chemins(AUBE, e).map((c) => [c.id, c.traits]));
  const terre = par.get("halte~gue"), lac = par.get("corniche~cascade");
  assert.deepEqual(terre.map((t) => t.eau), [false]);
  assert.deepEqual(lac.map((t) => t.eau), [false, true, false]);
  // Chaque virage est une courbe : autant de « Q » que de points intérieurs, et les bouts restent sur les lieux.
  assert.equal(terre[0].d.split("Q").length - 1, AUBE.carte.traces["halte~gue"].length - 2);
  assert.ok(terre[0].d.startsWith(`M${AUBE.carte.traces["halte~gue"][0].join(" ")}`) && terre[0].d.endsWith(`L${AUBE.carte.traces["halte~gue"].at(-1).join(" ")}`));
  assert.equal(lac[0].d.split("L").at(-1), lac[1].d.slice(1).split("L")[0], "la barque part de la rive où le sentier s'arrête");
});

/* ---------------------------------------------------------------- N6 : ce qui vient de l'ancienne Aventure */
const ancienne = (chapter, jours = 0) => ({ campaigns: [{ id: "aube", chapter, target: [1, 2, 2, 2, 3, 2, 3, 3, 3][chapter - 1], evidence: { days: jours, effort: 0 } }], rewards: [] });

test("ce que dit le serveur du passage : rien à reprendre, une reprise, ou un serveur qui ne le connaît pas", () => {
  const vue = serveur(neuve(3)), reprise = { le: LUNDI, elan: 6, mondes: { aube: { n: 4, dates: [] } } };
  assert.equal("passage" in Partie.lireServeur(vue), false);
  assert.equal(Partie.lireServeur({ ...vue, passage: null }).passage, null);
  assert.deepEqual(Partie.lireServeur({ ...vue, passage: reprise }).passage, reprise);
});

test("sans compte : une partie naît avec l'ancienne Aventure de l'appareil", () => {
  const p = Partie.naitre(AUBE, seances(0), { aujourdhui: jour(1), ancienne: ancienne(4, 1) });
  assert.deepEqual([p.base.etat.elan, p.base.passage.mondes.aube.n, p.base.journal], [12, 3, []], "6 Élan d'un jour actif, 6 du chapitre commencé");
  assert.ok("balise.halte" in p.base.etat.regions.aube.faits);
  assert.equal(Partie.naitre(AUBE, [], { aujourdhui: LUNDI, ancienne: null }).base.passage, null);
});

test("à la création du compte : les balises reprises partent avant les gestes, qui en dépendent", () => {
  let p = Partie.naitre(AUBE, [], { aujourdhui: LUNDI, ancienne: ancienne(4, 1) });
  p = faire(p, false, { v: "voyager", chemin: "hameau~pont" }, { v: "voyager", chemin: "pont~halte" }, { v: "parler", scene: "halte", choix: "lire" });
  const compte = { ...neuve(0).base, passage: null }, suite = Partie.reprendre(compte, p);
  assert.deepEqual(suite.file.map((x) => x.action.v), ["passage", "voyager", "voyager", "parler"]);
  assert.deepEqual(suite.file[0].action, { v: "passage", mondes: { aube: { n: 3, commence: true } } });
  assert.match(suite.file[0].id, /^[0-9a-f-]{36}$/);
  const vu = Partie.projeter(suite);
  assert.deepEqual([vu.perdues, vu.etat.regions.aube.lieu, vu.etat.elan], [[], "halte", 6], "tout se joue sur la partie du compte, avant même la réponse");
  // Refusé par le compte : les gestes qui en dépendaient tombent avec lui, les autres restent.
  assert.deepEqual(Partie.projeter({ base: compte, file: suite.file.slice(1) }).perdues.map((x) => x.code), ["ATLAS_ELAN", "ATLAS_INCONNU", "ATLAS_INCONNU"]);
});

test("à la création du compte : rien ne part si le compte a déjà joué, ni si le visiteur n'avait rien", () => {
  const p = Partie.naitre(AUBE, [], { aujourdhui: LUNDI, ancienne: ancienne(4, 1) }), joue = faire(neuve(12), false, { v: "allumer" });
  assert.deepEqual(Partie.reprendre({ ...joue.base, passage: null }, p).file, []);
  assert.deepEqual(Partie.reprendre({ ...neuve(0).base, passage: null }, neuve(0)).file, []);
  assert.deepEqual(Partie.reprendre({ ...neuve(0).base, passage: { le: LUNDI, elan: 0, mondes: { aube: { n: 3, dates: [] } } } }, p).file.map((x) => x.action.v), ["passage"], "le compte prend le meilleur des deux");
});

test("à la création du compte : ce que le compte a déjà repris ne se compte pas deux fois, même le temps d'une réponse", () => {
  const p = Partie.naitre(AUBE, [], { aujourdhui: LUNDI, ancienne: ancienne(4, 1) }), avec = (aube) => ({ ...neuve(0).base, passage: { le: LUNDI, elan: 6, mondes: { aube } } });
  assert.deepEqual(Partie.reprendre(avec({ n: 3, dates: [], commence: true }), p).file, [], "le même relevé");
  assert.deepEqual(Partie.reprendre(avec({ n: 5, dates: [] }), p).file, [], "le compte était plus loin");
  assert.deepEqual(Partie.reprendre(avec({ n: 1, dates: [], commence: true }), p).file[0].action.mondes, { aube: { n: 3 } }, "les balises de plus, sans les 6 Élan déjà reçus");
});
