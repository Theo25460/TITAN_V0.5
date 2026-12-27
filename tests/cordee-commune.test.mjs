// N8 : les règles de la Cordée commune (js/core/cordee-commune.js), les mêmes que private.titan_crew_* sur le serveur.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
const K = createRequire(import.meta.url)("../js/core/cordee-commune.js");

const jours = (...liste) => liste;
test("une pierre par jour actif, trois au plus par personne et par semaine", () => {
  assert.equal(K.pierres(jours("2027-01-04", "2027-01-05")), 2);
  assert.equal(K.pierres(["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09", "2027-01-10"]), 3, "sept jours dans la semaine n'en posent pas plus que trois");
  assert.equal(K.pierres(["2027-01-10", "2027-01-11"]), 2, "dimanche puis lundi : deux semaines");
  assert.equal(K.pierres(["2027-01-05", "2027-01-05"]), 1, "deux séances le même jour, une pierre");
  assert.equal(K.pierres(["2027-01-04", "2027-01-12"], { depuis: "2027-01-06" }), 1, "rien avant le premier jour de l'ouvrage");
  assert.equal(K.pierres(["2027-01-04", "2027-01-12"], { avant: "2027-01-11" }), 1, "rien après un départ");
});

test("l'objectif : deux pierres par membre et par semaine, jamais augmenté", () => {
  assert.equal(K.objectif([{ semaines: 6 }, { semaines: 6 }, { semaines: 6 }, { semaines: 6 }]), 48, "à quatre sur six semaines, comme dans le dossier");
  assert.equal(K.objectif([{ semaines: 6 }, { semaines: 6 }]), 24, "à deux");
  assert.equal(K.objectif([{ semaines: 6 }, { semaines: 6, pause: 2 }]), 20, "deux semaines de pause sortent du calcul");
  assert.equal(K.objectif([{ semaines: 6 }, { semaines: 6, pause: 9 }]), 12, "une pause ne retire jamais plus que la part de la personne");
  assert.equal(K.objectif([{ semaines: 6 }, { semaines: 6, partie: true, pierres: 3 }]), 15, "une personne partie : sa part se ferme à ce qu'elle a posé");
  assert.equal(K.objectif([{ semaines: 6 }, { semaines: 6, partie: true, pierres: 18 }]), 24, "et jamais au-delà de sa part");
  assert.equal(K.objectif([{ semaines: 6 }, { semaines: 6 }, { semaines: 6 }], 24), 24, "quelqu'un arrive en cours de route : l'objectif ne monte pas");
  assert.equal(K.objectif([{ semaines: 2, pause: 2 }, { semaines: 2, pause: 2 }]), K.REGLES.objectifMin, "tout le monde en pause ne finit pas l'ouvrage à sa place");
});

test("les étapes de l'image suivent les pierres et la dernière est l'ouvrage fini", () => {
  assert.deepEqual([0, 1, 15, 16, 31, 32, 47, 48, 60].map((n) => K.etape(n, 48)), [0, 0, 0, 1, 1, 2, 2, 3, 3]);
  assert.equal(K.etape(0, 0), 0);
});

test("le rythme dit en semaines, seulement quand il veut dire quelque chose", () => {
  assert.equal(K.semainesRestantes({ reste: 10, posees: 12, jours: 14 }), 2, "six par semaine : dix pierres, deux semaines");
  assert.equal(K.semainesRestantes({ reste: 10, posees: 0, jours: 14 }), null, "rien de posé : aucune promesse");
  assert.equal(K.semainesRestantes({ reste: 10, posees: 3, jours: 3 }), null, "moins d'une semaine : trop tôt");
  assert.equal(K.semainesRestantes({ reste: 40, posees: 1, jours: 21 }), null, "au-delà de douze semaines, on ne le dit pas");
  assert.equal(K.semainesRestantes({ reste: 0, posees: 12, jours: 14 }), 0);
});

test("un serment demande cinq jours par semaine au plus", () => {
  const but = (metric, target, debut, fin) => ({ metric, target, start_date: debut, end_date: fin });
  assert.equal(K.sermentPermis(but("days", 20, "2027-01-04", "2027-01-31")), true, "vingt jours en quatre semaines");
  assert.equal(K.sermentPermis(but("days", 21, "2027-01-04", "2027-01-31")), false);
  assert.equal(K.sermentPermis(but("sessions", 28, "2027-01-04", "2027-01-31")), false, "une séance chaque jour");
  assert.equal(K.sermentPermis(but("days", 5, "2027-01-04", "2027-01-06")), false, "cinq jours en trois jours n'existent pas");
  assert.equal(K.sermentPermis(but("days", 3, "2027-01-04", "2027-01-06")), true);
  assert.equal(K.sermentPermis(but("distance", 900, "2027-01-04", "2027-01-31")), true, "une distance ne compte pas des jours");
});

test("le relais : l'heure réelle de la séance, même arrivée plus tard", () => {
  const passage = { ouvert: "2027-01-05T08:00:00Z", fin: "2027-01-12T20:00:00Z" };
  assert.equal(K.relaisRecevable({ ...passage, seance: "2027-01-12T18:00:00Z", recue: "2027-01-13T09:00:00Z" }), true, "faite avant la fin, reçue le lendemain");
  assert.equal(K.relaisRecevable({ ...passage, seance: "2027-01-12T21:00:00Z", recue: "2027-01-12T22:00:00Z" }), false, "faite après la fin");
  assert.equal(K.relaisRecevable({ ...passage, seance: "2027-01-12T18:00:00Z", recue: "2027-01-20T21:00:00Z" }), false, "reçue plus de sept jours après");
});

test("la montagne à deux versants : chacun monte de son côté, le sommet est le même", () => {
  const { gauche, droite, sommet } = K.versants();
  for (const cote of [gauche, droite]) assert.deepEqual(cote.at(-1), sommet);
  assert.ok(gauche[0].x < sommet.x && droite[0].x > sommet.x);
  const a = K.surVersant("gauche", 0), b = K.surVersant("gauche", 1), m = K.surVersant("droite", 0.5);
  assert.deepEqual(a, gauche[0]); assert.deepEqual(b, sommet);
  assert.ok(m.y < droite[0].y && m.y > sommet.y);
  assert.deepEqual(K.surVersant("gauche", 7), sommet, "au-delà du but, on reste au sommet");
});

test("les listes publiées : ouvrages, mots de cairn, allures, décors", () => {
  assert.equal(new Set(K.OUVRAGES.map((o) => o.id)).size, K.OUVRAGES.length);
  for (const o of K.OUVRAGES) { assert.ok(o.semaines >= 2 && o.semaines <= 6); assert.equal(o.region, "aube"); assert.equal(K.image(o.id, 3), `assets/atlas/ouvrages/${o.id}-3.webp`); }
  assert.ok(K.OUVRAGES.some((o) => o.id === "salle" && o.semaines === 6), "la salle commune du refuge, l'exemple du dossier");
  assert.ok(K.MOTS.length >= 6 && K.MOTS.length <= 12);
  assert.equal(K.REGLES.membresMax, 10);
});

test("un refus du serveur se dit en français", () => {
  assert.equal(K.refus({ message: "P0001: CREW_FULL" }), "CREW_FULL");
  assert.equal(K.refus({ message: "NIMPORTE" }), "");
});

test("un parcours reçu se dessine le nord en haut, dans son cadre, et rien d'illisible ne casse l'écran", () => {
  const doc = { v: 1, segs: [[[4590000, 610000, 0, null], [4591000, 610000, 60, null], [4591000, 612000, 120, null]]] };
  const t = K.tracer(doc, 360, 220);
  const pts = t.lignes[0].split(" ").map((p) => p.split(",").map(Number));
  assert.ok(pts[1][1] < pts[0][1], "le nord est en haut");
  assert.ok(pts[2][0] > pts[1][0], "l'est est à droite");
  for (const [x, y] of pts) assert.ok(x >= 13 && x <= 347 && y >= 13 && y <= 207, `${x},${y}`);
  assert.deepEqual([t.depart.x, t.depart.y], pts[0]);
  // Deux kilomètres et demi, tout droit puis à droite : une arrivée ailleurs, des flèches vers le haut puis vers la droite.
  assert.deepEqual([t.arrivee.x, t.arrivee.y], pts[2]);
  assert.ok(Math.abs(t.metres - 2660) < 60, String(t.metres));
  assert.ok(t.sens.length >= 2 && t.sens.length <= 5);
  assert.equal(t.sens[0].angle, -90); assert.equal(t.sens.at(-1).angle, 0);
  const tour = { segs: [Array.from({ length: 33 }, (_, i) => [4590000 + Math.round(900 * Math.sin(i / 32 * 2 * Math.PI)), 610000 + Math.round(1200 * Math.cos(i / 32 * 2 * Math.PI))])] }, b = K.tracer(tour, 200, 200);
  assert.equal(b.arrivee, null, "une boucle revient à son départ");
  assert.ok(b.rapport > 0.8 && b.rapport < 1.2, String(b.rapport));
  assert.ok(b.sens.every((f) => Number.isFinite(f.angle)));
  assert.deepEqual(K.tracer({ segs: [[[1, 1], [1, 2]]] }, 200, 200).sens.length > 0, true);
  for (const rien of [null, {}, { segs: [] }, { segs: [[[1, 2]]] }, { segs: "x" }, { segs: [[["a", 1], [null, 2]]] }]) assert.equal(K.tracer(rien, 360, 220), null);
});
