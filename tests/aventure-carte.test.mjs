// L5 (AVE-05, AVE-08, AVE-18) : ce que la carte dessine et ce que la mission demande. Le module est pur : aucun écran, aucun appel.
import assert from "node:assert/strict";
import { test } from "node:test";
await import("../js/renaissance-catalog.js");
await import("../js/core/progress.js");
const { TitanCarte: K } = (await import("../js/app/aventure-carte.js"), globalThis);
const { TEXTES } = (await import("../js/textes/fr.js")).default;
const marees = TitanCodex.worlds.find(w => w.id === "marees"), aube = TitanCodex.worlds[0];
const partie = (o) => ({ id: "marees", route: "rhythm", chapter: 4, target: 3, effort_target: 0, evidence: { days: 0, effort: 0, source_ids: [] }, ...o });
const lire = (monde, p, acces) => K.mission({ monde, p, acces });

test("la mission donne un seul compteur, en jours restants, jamais en séances", () => {
  const neuve = lire(marees, partie({}));
  assert.deepEqual([neuve.etat, neuve.phrase, neuve.valeurs, neuve.segments], ["encours", "jours", { n: 3, b: 4 }, { fait: 0, total: 3 }]);
  const un = lire(marees, partie({ evidence: { days: 1 } }));
  assert.deepEqual([un.phrase, un.valeurs, un.segments], ["reste", { n: 2, b: 4 }, { fait: 1, total: 3 }]);
  const note = lire(marees, partie({ route: "journal", target: 2, evidence: { days: 1 } }));
  assert.deepEqual([note.phrase, note.valeurs], ["resteNote", { n: 1, b: 4 }]);
  assert.doesNotMatch(JSON.stringify(TEXTES.aventure.mission), /séances/);
});

test("le gardien : seulement la condition la plus en retard, en jours ou en minutes", () => {
  const g = (days, effort) => lire(marees, partie({ chapter: 9, target: 3, effort_target: 150, evidence: { days, effort } }));
  assert.deepEqual([g(1, 120).phrase, g(1, 120).valeurs], ["reste", { n: 2, b: 9 }]);
  assert.deepEqual([g(2, 30).phrase, g(2, 30).valeurs, g(2, 30).segments], ["effort", { n: 120, b: 9 }, null]);
  assert.deepEqual(g(2, 30).barre, { valeur: 30, max: 150 });
  assert.equal(g(3, 60).phrase, "effort");
  assert.equal(g(3, 150).etat, "pret");
  assert.equal(g(0, 0).gardien, true);
  assert.equal(lire(marees, partie({})).gardien, false);
});

test("départ, prochain monde, monde terminé, monde fermé", () => {
  assert.equal(lire(aube, { id: "aube", chapter: 0 }).etat, "preparation");
  assert.equal(K.mission({ monde: aube, p: { id: "aube", chapter: 0 }, lancee: true }).etat, "choix", "un autre monde est déjà en cours : l'Aube se choisit comme les autres");
  assert.deepEqual((({ etat, phrase, titre }) => [etat, phrase, titre])(lire(aube, { id: "aube", chapter: 1, target: 1, evidence: { days: 0 } })), ["depart", "depart", aube.chapters[0].name]);
  assert.equal(lire(marees, { id: "marees", chapter: 0 }).etat, "choix");
  assert.equal(lire(marees, partie({ chapter: 10 })).etat, "fini");
  assert.equal(lire(marees, partie({}), "unavailable").etat, "ferme");
});

test("les balises : allumées, la suivante, puis celles à venir", () => {
  assert.deepEqual(K.balises({ chapter: 4 }), ["allumee", "allumee", "allumee", "ici", "suite", "suite", "suite", "suite", "suite"]);
  assert.equal(K.allumees({ chapter: 10 }), 9);
  assert.equal(K.allumees({ chapter: 0 }), 0);
  assert.deepEqual(new Set(K.balises({ chapter: 0 })), new Set(["suite"]));
});

test("44 px à toucher autour de chaque balise, sans chevauchement à 320 px ; les lieux à l'écart des balises", () => {
  const large = 320 / K.LARGEUR;
  const boites = (cote, e) => K.BALISES.map(([x, y]) => [x * large - cote / 2, y * e - cote / 2, cote]);
  for (const actif of K.BALISES.keys()) {
    const b = boites(44, 1).map((v, i) => (i === actif ? boites(50, 1)[i] : v));
    for (let i = 0; i < 9; i++) for (let j = i + 1; j < 9; j++) {
      const [ax, ay, a] = b[i], [bx, by, c] = b[j];
      assert.ok(ax + a <= bx + .01 || bx + c <= ax + .01 || ay + a <= by + .01 || by + c <= ay + .01, `balises ${i + 1} et ${j + 1}, active ${actif + 1}`);
    }
  }
  for (const [x, y] of [K.PROCHAIN, ...K.LIEUX]) for (const [bx, by] of K.BALISES) assert.ok(Math.hypot((x - bx) * large, y - by) > 44, `${x},${y}`);
  assert.equal(K.CHEMINS.length, 8);
  K.CHEMINS.forEach((d, i) => { assert.ok(d.startsWith(`M${K.BALISES[i].join(" ")}C`), d); assert.ok(d.endsWith(K.BALISES[i + 1].join(" ")), d); });
});

test("les lieux de la carte : ceux de ce monde déjà trouvés, les derniers seulement, et le prochain", () => {
  const lieu = (i, world, earnedAt) => ({ id: `d${i}`, steps: i * 1000, world, name: `Lieu ${i}`, story: "s", kind: "discovery", earnedAt });
  const earned = Array.from({ length: 12 }, (_, i) => lieu(i + 1, i % 2 ? "marees" : "aube", "2026-10-01"));
  const l = K.lieux({ earned, next: lieu(13, "marees", null), remaining: 640 }, "marees");
  assert.equal(l.trouves.length, 6);
  assert.equal(l.prochain.name, "Lieu 13");
  assert.equal(K.lieux({ earned, next: lieu(13, "forge", null) }, "marees").prochain, null);
  assert.deepEqual(K.lieux(null, "marees"), { trouves: [], prochain: null });
});

test("les quêtes : trois au plus, les ouvertes d'abord comptées, une récompense chacune", () => {
  const q = (scope, kind, target, progress, o = {}) => ({ scope, kind, target, progress, complete: false, claimed: false, ...o });
  const lignes = K.quetes({ semaine: q("week", "constancy", { days: 3 }, { days: 1 }), mois: q("month", "multisport", { sports: 2 }, { sports: 2 }, { complete: true, claimed: true }), libre: { id: "return", value: 1, target: 2, href: "/training" } });
  assert.equal(lignes.length, 3);
  assert.deepEqual(lignes.map(l => [l.genre, l.etat, l.valeur, l.max, l.recompense]), [["constancy", "ouverte", 1, 3, true], ["multisport", "gagnee", 2, 2, true], ["return", "ouverte", 1, 2, false]]);
  assert.equal(K.ouvertes(lignes), 2);
  assert.deepEqual(K.quetes({ semaine: null, mois: q("month", "inconnu", {}, {}), libre: null }), []);
});

test("une fin entre parenthèses suit le dernier nombre écrit, dans les trois langues", () => {
  assert.equal(K.accorder("1 essai(s) dans cette partie."), "1 essai dans cette partie.");
  assert.equal(K.accorder("0 passage(s)"), "0 passage"); assert.equal(K.accorder("0 visit(s)", "en"), "0 visits");
  assert.equal(K.accorder("Une séance modifiée ne compte plus : 20 point(s) en moins."), "Une séance modifiée ne compte plus : 20 points en moins.");
  assert.equal(K.accorder("3 indice(s) trouvé(s), 1 histoire(s)"), "3 indices trouvés, 1 histoire");
  assert.equal(K.accorder("2 Einheit(en), 1 Versuch(e), 4 Geschichte(n)", "de"), "2 Einheiten, 1 Versuch, 4 Geschichten");
  assert.equal(K.accorder("La corniche (jamais suivie)"), "La corniche (jamais suivie)"); assert.equal(K.accorder(null), "");
});

test("un départ manqué se refait après 30 secondes, 2 minutes, puis toutes les 10 minutes", () => {
  assert.deepEqual([1, 2, 3, 4, 50].map(K.attente), [30_000, 120_000, 600_000, 600_000, 600_000]);
  assert.equal(K.attente(0), 30_000);
});
