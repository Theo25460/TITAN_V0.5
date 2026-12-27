// N6 : le passage de l'ancienne Aventure à l'Atlas. Personne ne perd rien, rien ne compte deux fois, et chaque balise reprise se rejoint à pied.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { AUBE, Atlas, PROFILS, STYLES, region } from "../tools/atlas/robot.mjs";
const require = createRequire(import.meta.url), Passage = require("../js/core/atlas-passage.js");
require("../js/renaissance-catalog.js");
const Catalogue = globalThis.TitanCodex;
const LIEUX = ["hameau", "pont", "halte", "refuge", "ilot", "atelier", "montee", "cercle", "porte"];
const faits = (s) => s.regions.aube.faits, balises = (s) => Object.keys(faits(s)).filter((k) => k.startsWith("balise.")).map((k) => k.slice(7));
const neuf = () => Atlas.nouveau(AUBE), reprise = (n, plus = {}) => ({ elan: 0, mondes: { aube: { n } }, ...plus }), avec = (n, plus) => Passage.poser(AUBE, neuf(), reprise(n, plus));
/** L'ancienne Aventure telle que le site la garde : un chapitre, et ce qui compte déjà pour lui. */
const campagne = (id, chapter, jours = 0, plus = {}) => ({ id, chapter, target: Passage.JOURS[chapter - 1] || 0, effort_target: chapter === 9 ? 150 : 0, evidence: { days: jours, effort: 0, source_ids: [] }, started_at: "2026-10-01T08:00:00Z", ...plus });
const ancienne = (...campaigns) => ({ campaigns, rewards: campaigns.flatMap((c) => Array.from({ length: Math.max(0, Math.min(9, c.chapter - 1)) }, (_, i) => ({ world: c.id, chapter: i + 1, earned_at: `2026-10-${String(i + 2).padStart(2, "0")}T21:30:00Z` }))) });
const lire = (...c) => Passage.releve(ancienne(...c));

test("les neuf anciens chapitres deviennent les neuf balises, dans l'ordre", () => {
  const monde = Catalogue.worlds.find((w) => w.id === "aube");
  assert.equal(monde.chapters.length, Passage.ETAPES.aube.length);
  for (let n = 0; n <= 9; n++) assert.deepEqual(balises(avec(n)).sort(), LIEUX.slice(0, n).sort(), `${n} balises`);
  assert.deepEqual(Object.keys(Passage.REGIONS).sort(), Catalogue.worlds.map((w) => w.id).sort(), "les quatre anciens mondes ont leur région");
  assert.deepEqual(Passage.JOURS, monde.chapters.map((c) => c.target), "les jours demandés par l'ancienne règle");
});

test("chaque balise reprise se rejoint depuis le hameau par des chemins ouverts, et toutes ses conditions sont remplies", () => {
  for (let n = 1; n <= 9; n++) {
    const s = avec(n), f = faits(s), vus = new Set(["hameau"]), file = ["hameau"];
    for (const lieu of file) for (const x of Atlas.sorties(AUBE, s, lieu)) {
      if (!x.ouvert) continue;
      assert.ok(x.ok, `${n} balises : le chemin ${x.id} est ouvert mais ${x.raisons}`);
      if (!vus.has(x.vers)) { vus.add(x.vers); file.push(x.vers); }
    }
    for (const l of LIEUX.slice(0, n)) {
      assert.ok(vus.has(l), `${n} balises : ${l} est hors d'atteinte`);
      assert.deepEqual(Atlas.manques(AUBE, s, AUBE.lieux[l].balise), [], `${n} balises : ${l}`);
    }
    assert.deepEqual([...vus].sort(), Object.keys(f).filter((k) => k.startsWith("vu.")).map((k) => k.slice(3)).sort(), "un lieu vu est un lieu rejoint");
    assert.equal(s.regions.aube.chapitres, Atlas.chapitresFinis(AUBE, s), "les chapitres finis donnent leurs rangs");
  }
});

test("le passage n'ouvre que ce qu'une balise demande : le reste de la région reste à jouer", () => {
  for (let n = 1; n <= 9; n++) {
    const f = faits(avec(n)), genres = Object.keys(f).filter((k) => !/^(vu|chemin|balise)\./.test(k)).sort();
    assert.deepEqual(genres, [n >= 2 && "ouvrage.pont", n >= 5 && "ouvrage.barque", n >= 8 && "epreuve.cercle", n >= 9 && "epreuve.porte"].filter(Boolean).sort());
    for (const [k, v] of Object.entries(f)) assert.ok(k === "vu.hameau" || v === Passage.ANCIEN, `${k} dit d'où il vient`);
  }
  // Aucun objet, aucun savoir placé, aucune histoire jouée à la place de la personne.
  const s = avec(9);
  assert.deepEqual([s.objets, s.savoirs, s.perso, s.regions.aube.lieu], [neuf().objets, neuf().savoirs, neuf().perso, "hameau"]);
  assert.equal(Object.keys(faits(s)).some((k) => k.startsWith("scene.")), false);
});

test("le relevé : jamais joué, chapitre ouvert tout seul, première balise, milieu, neuf, trente-six", () => {
  assert.equal(Passage.releve(null), null);
  assert.equal(Passage.releve({}), null);
  assert.equal(lire(campagne("aube", 0), campagne("marees", 0)), null, "jamais joué");
  assert.equal(lire(campagne("aube", 1)), null, "le premier chapitre s'ouvre tout seul : sans aucun jour, il n'y a rien à reprendre");
  const un = lire(campagne("aube", 1, 0), campagne("marees", 2));
  assert.deepEqual([un.elan, un.mondes], [0, { marees: { n: 1, dates: ["2026-10-02"] } }], "un autre monde seulement");
  assert.deepEqual([lire(campagne("aube", 2)).elan, lire(campagne("aube", 2)).mondes.aube.n], [0, 1]);
  assert.deepEqual([lire(campagne("aube", 5, 1)).elan, lire(campagne("aube", 5, 1)).mondes.aube.n], [6, 4], "un chapitre commencé donne 6 Élan");
  assert.deepEqual(lire(campagne("aube", 1, 1)), { elan: 0, mondes: { aube: { n: 1, dates: [] } } }, "un jour suffisait pour la première balise");
  assert.deepEqual(lire(campagne("aube", 2, 1)).mondes.aube, { n: 1, dates: ["2026-10-02"], commence: true }, "le compte créé plus tard saura d'où viennent les 6 Élan");
  const tout = lire(...["aube", "marees", "forge", "aurores"].map((id) => campagne(id, 10)));
  assert.equal(tout.elan, 0);
  assert.equal(Object.values(tout.mondes).reduce((t, m) => t + m.n, 0), 36);
  assert.equal(tout.mondes.aube.dates.length, 9);
});

test("le relevé : plusieurs mondes commencés donnent chacun leurs 6 Élan, une balise déjà gagnée s'allume", () => {
  const r = lire(campagne("aube", 5, 1), campagne("forge", 1, 0), campagne("marees", 3, 1));
  assert.deepEqual([r.elan, r.mondes.aube.n, r.mondes.marees.n, "forge" in r.mondes], [12, 4, 2, false]);
  const prete = lire(campagne("aube", 5, 3));
  assert.deepEqual([prete.elan, prete.mondes.aube.n], [0, 5], "les trois jours y étaient : la balise est allumée, pas comptée en plus comme commencée");
  assert.equal(prete.mondes.aube.dates.length, 4, "seules les balises allumées avant ont une date");
  assert.deepEqual([lire(campagne("aube", 9, 3)).mondes.aube.n, lire(campagne("aube", 9, 3)).elan], [8, 6], "la dernière demandait aussi un effort");
  assert.equal(lire(campagne("aube", 9, 3, { evidence: { days: 3, effort: 150, source_ids: [] } })).mondes.aube.n, 9);
});

test("le relevé tient devant une copie abîmée ou d'une autre version", () => {
  assert.equal(lire(campagne("aube", 14)).mondes.aube.n, 9);
  assert.equal(lire(campagne("aube", -3)), null);
  assert.equal(Passage.releve({ campaigns: [{ id: "aube", chapter: "4" }] }).mondes.aube.n, 3);
  assert.equal(Passage.releve({ campaigns: [{ id: "atlantide", chapter: 4 }, null, { id: "aube", chapter: "x" }] }), null);
  assert.deepEqual(Passage.releve({ campaigns: [{ id: "aube", chapter: 3 }], rewards: "?" }).mondes.aube, { n: 2, dates: [] });
});

test("une partie déjà commencée garde la main : rien n'est remplacé, rien n'est repris", () => {
  let s = { ...neuf(), elan: 40 };
  for (const x of [{ v: "allumer" }, { v: "voyager", chemin: "hameau~pont" }, { v: "construire", ouvrage: "pont", choix: "pierre" }]) s = Atlas.agir(AUBE, s, x).etat;
  const avant = JSON.stringify(s), apres = Passage.poser(AUBE, s, reprise(4, { elan: 6 }));
  assert.equal(JSON.stringify(s), avant, "l'état reçu n'est pas touché");
  assert.equal(faits(apres)["ouvrage.pont"], "pierre");
  assert.equal(faits(apres)["balise.hameau"], 1);
  assert.deepEqual([apres.elan, apres.regions.aube.lieu], [s.elan + 6, "pont"]);
  assert.deepEqual(balises(apres).sort(), ["halte", "hameau", "pont", "refuge"]);
});

test("rejouer le passage ne change plus rien ; une balise allumée plus tard s'ajoute, une balise ne s'éteint jamais", () => {
  const une = avec(4), deux = Passage.poser(AUBE, une, reprise(4));
  assert.deepEqual(deux, une);
  assert.deepEqual(balises(Passage.poser(AUBE, une, reprise(6))).sort(), LIEUX.slice(0, 6).sort());
  assert.deepEqual(balises(Passage.poser(AUBE, avec(6), reprise(2))).sort(), LIEUX.slice(0, 6).sort());
  assert.deepEqual(Passage.poser(AUBE, une, null), une);
});

test("un gardien vaincu n'est plus à affronter, même si sa balise attend encore", () => {
  const s = avec(5, { gardiens: [{ monde: "aube", issue: "passage_rouvert" }] });
  assert.equal(faits(s)["epreuve.porte"], Passage.ANCIEN);
  assert.equal("balise.porte" in faits(s), false);
  assert.equal("epreuve.porte" in faits(avec(5, { gardiens: [{ monde: "marees", issue: "x" }] })), false, "le gardien d'un autre monde attend sa région");
});

test("après le passage, il reste de quoi jouer, et le robot finit la région depuis chaque point de départ", () => {
  const restes = [];
  for (let n = 0; n <= 9; n++) {
    const r = region(AUBE, PROFILS[1], { ...STYLES.COMPLET, choix: n % 3 }, { debut: avec(n) });
    assert.ok(r.fin, `${n} balises : la région se finit`);
    assert.equal(balises(r.etat).length, 9);
    restes.push(r.depense);
  }
  assert.equal(restes[0], 131);
  assert.equal(restes[9], 73, "neuf balises reprises laissent 73 Élan de choses à faire");
  assert.ok(restes.every((x, i) => !i || x < restes[i - 1]));
});

test("sans compte puis avec un compte : pas plus de balises que les jours actifs n'en permettent, monde par monde", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 20, 21, 400].map((j) => Passage.permis(j)), [0, 1, 1, 2, 2, 3, 8, 9, 9]);
});

test("le pont repris « à l'ancienne » laisse choisir sa manière une fois, sans rien payer", () => {
  let s = Passage.poser(AUBE, neuf(), reprise(2));
  s = Atlas.agir(AUBE, s, { v: "voyager", chemin: "hameau~pont" }).etat;
  assert.equal(s.elan, 0);
  assert.deepEqual(Atlas.scenesDe(AUBE, s, "pont"), ["pont"], "la scène du choix est ouverte");
  assert.deepEqual(Atlas.reponses(AUBE, s, "pont").map((r) => [r.id, r.cout]), [["pierre", 0], ["cordes", 0], ["attendre", 0]]);
  const o = Atlas.gestes(AUBE, s).ouvrages.find((x) => x.id === "pont");
  assert.deepEqual([o.fait, o.cout, o.offert, o.ok, o.choix], ["ancien", 0, true, true, ["pierre", "cordes"]]);
  const r = Atlas.agir(AUBE, s, { v: "construire", ouvrage: "pont", choix: "cordes" });
  assert.deepEqual([r.cout, r.etat.elan, r.note], [0, 0, { t: "ouvrage", id: "pont", choix: "cordes" }]);
  assert.ok(r.etat.objets.includes("corde"), "la manière donne ce qu'elle donne");
  assert.equal("refait" in faits(r.etat), false, "la seconde manière, plus tard, reste possible");
  assert.equal(r.evenements.find((e) => e.t === "ouvrage").refait, false);
  assert.deepEqual(Atlas.scenesDe(AUBE, r.etat, "pont"), [], "une fois choisi, on n'en reparle plus");
  assert.throws(() => Atlas.agir(AUBE, r.etat, { v: "construire", ouvrage: "pont", choix: "pierre" }), { code: "ATLAS_DEJA" });
});

test("le choix offert garde les conditions du pont, et ne concerne que lui", () => {
  const s = Atlas.agir(AUBE, Passage.poser(AUBE, neuf(), reprise(5)), { v: "voyager", chemin: "hameau~pont" }).etat;
  assert.throws(() => Atlas.agir(AUBE, s, { v: "construire", ouvrage: "pont", choix: "bois" }), { code: "ATLAS_CHOIX" }, "le bois demande un rang d'ouvrage");
  assert.throws(() => Atlas.agir(AUBE, s, { v: "construire", ouvrage: "pont", choix: "ancien" }), { code: "ATLAS_CHOIX" });
  assert.throws(() => Atlas.agir(AUBE, s, { v: "construire", ouvrage: "pont" }), { code: "ATLAS_CHOIX" });
  assert.equal(Atlas.agir(AUBE, Atlas.agir(AUBE, s, { v: "equiper", savoir: "ouvrage" }).etat, { v: "construire", ouvrage: "pont", choix: "bois" }).cout, 0);
  const rive = Atlas.agir(AUBE, Atlas.agir(AUBE, s, { v: "voyager", chemin: "hameau~pont" }).etat, { v: "voyager", chemin: "hameau~ponton" }).etat;
  assert.throws(() => Atlas.agir(AUBE, rive, { v: "construire", ouvrage: "barque" }), { code: "ATLAS_DEJA" }, "la barque n'a qu'une manière");
  assert.deepEqual(Atlas.gestes(AUBE, rive).ouvrages.map((x) => [x.id, x.offert, x.ok]), [["barque", false, false]]);
});

const JOUR = "2027-01-04", passer = (base, ...c) => Passage.passer(AUBE, base, ancienne(...c), { le: JOUR });
const base = () => ({ etat: neuf(), ouvert: JOUR, livre: {}, journal: [] });

test("sur l'appareil : le passage se fait à la première lecture, une fois, et laisse la chronique vide", () => {
  const un = passer(base(), campagne("aube", 5, 1), campagne("forge", 3, 0));
  assert.deepEqual([un.etat.elan, balises(un.etat).length, un.journal], [6, 4, []]);
  assert.deepEqual([un.passage.le, un.passage.elan, un.passage.mondes.forge.n], [JOUR, 6, 2]);
  assert.equal(passer(un, campagne("aube", 5, 1), campagne("forge", 3, 0)), un, "relire ne change rien");
  assert.equal(passer(un, campagne("aube", 5, 3), campagne("forge", 3, 1)), un, "les séances d'après donnent de l'Élan, pas une seconde fois une balise");
  const rien = passer(base(), campagne("aube", 1, 0));
  assert.equal(rien.passage, null, "rien à reprendre se retient aussi");
  assert.equal(passer(rien, campagne("aube", 1, 1)), rien, "la première séance dans l'Atlas ne réveille pas l'ancien chapitre");
});

test("sur l'appareil : le drapeau refermé puis rouvert ajoute les balises allumées entre-temps, sans Élan de plus", () => {
  const un = passer(base(), campagne("aube", 3, 1)), deux = passer(un, campagne("aube", 5, 1), campagne("marees", 2, 0));
  assert.deepEqual([deux.etat.elan, balises(deux.etat).length], [6, 4]);
  assert.deepEqual([deux.passage.elan, deux.passage.mondes.aube.n, deux.passage.mondes.marees.n], [6, 4, 1]);
  const tard = passer(passer(base(), campagne("aube", 1, 0)), campagne("aube", 3, 0));
  assert.deepEqual([balises(tard.etat).length, tard.passage.elan, tard.passage.mondes.aube.n], [2, 0, 2], "rien au départ, deux balises ensuite");
});
