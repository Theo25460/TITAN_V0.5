// N7 — Le laboratoire de performances : chaque analyse est rejouée sur un jeu de données dont le résultat est connu d'avance, et les
// calculs qui décident d'un verdict sont comparés à un calcul indépendant, écrit autrement ici.
process.env.TZ = "UTC";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "sport-insights", "core/progress", "core/progression", "core/structure", "core/week-plan", "core/exercices", "core/exercices-fr", "core/resume-trace"]) require(`../js/${f}.js`);
globalThis.TitanSports.ensure();
const L = require("../js/core/laboratoire.js");

const NOW = new Date("2026-12-24T12:00:00Z"); // un jeudi
const jour = (recul, h = 8) => { const d = new Date(NOW); d.setUTCDate(d.getUTCDate() - recul); d.setUTCHours(h, 0, 0, 0); return d.toISOString(); };
let suite = 0;
const seance = (recul, o = {}) => {
  const id = `s${++suite}`, { rpe, duree, extras, details, ...reste } = o;
  return { id, client_event_id: id, date: jour(recul), sport: "running", val: 10, unit: "km", details: { timezone: "UTC", extras: extras || {}, bio: rpe ? { rpe } : {}, ...(duree ? { duration: duree } : {}), ...details }, ...reste };
};
/** Le lundi de la semaine k (0 : celle du 21 décembre), puis un jour de la semaine. */
const semaine = (k, j = 0) => 3 + 7 * k - j;
const ctx = (logs, o = {}) => ({ logs, now: NOW, sport: "running", semaines: 26, ...o });
const hasard = (graine) => () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
const normale = (u) => () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
const raisons = (r) => Object.fromEntries(r.ecartees.map((x) => [x.raison, x.n]));

/* ---------- Les calculs, contre un calcul indépendant ---------- */
test("médiane et quantiles", () => {
  assert.equal(L.calculs.mediane([3, 1, 2]), 2);
  assert.equal(L.calculs.mediane([4, 1, 2, 3]), 2.5);
  assert.equal(L.calculs.mediane([]), null);
  assert.equal(L.calculs.quantile([0, 10, 20, 30, 40], 0.8), 32);
});

test("deux groupes : la chance exacte, comptée en essayant tous les partages possibles", () => {
  const partages = (xs, k) => (k === 0 ? [[]] : xs.length < k ? [] : [...partages(xs.slice(1), k - 1).map((r) => [xs[0], ...r]), ...partages(xs.slice(1), k)]);
  const gagne = (a, b) => a.reduce((n, x) => n + b.reduce((m, y) => m + (y > x ? 1 : 0), 0), 0);
  const u = hasard(7);
  for (let t = 0; t < 12; t++) {
    const xs = Array.from({ length: 11 }, () => u()), a = xs.slice(0, 5), b = xs.slice(5).map((x) => x + (t % 3) * 0.4);
    const tous = [...a, ...b], loin = Math.abs(gagne(a, b) - 15), idx = tous.map((_, i) => i);
    const cas = partages(idx, 5).map((s) => gagne(s.map((i) => tous[i]), idx.filter((i) => !s.includes(i)).map((i) => tous[i])));
    const attendu = cas.filter((g) => Math.abs(g - 15) >= loin - 1e-9).length / cas.length, r = L.calculs.deuxGroupes(a, b);
    assert.ok(Math.abs(r.chance - attendu) < 1e-9, `${r.chance} contre ${attendu}`);
    assert.equal(r.part, gagne(a, b) / 30);
    assert.equal(r.net, attendu <= 0.05);
  }
});

test("deux groupes : cinq séances de chaque côté au moins, et des égalités partout ne font pas une différence", () => {
  assert.equal(L.calculs.deuxGroupes([1, 2, 3, 4], [10, 11, 12, 13, 14]).assez, false);
  assert.equal(L.calculs.deuxGroupes([1, 2, 3, 4], [10, 11, 12, 13, 14]).net, false);
  const egal = L.calculs.deuxGroupes([5, 5, 5, 5, 5], [5, 5, 5, 5, 5, 5]);
  assert.equal(egal.net, false);
  assert.equal(egal.part, 0.5);
});

test("deux mesures ensemble : le même rang qu'un calcul fait à la main", () => {
  const r = L.calculs.ensemble([1, 2, 3, 4, 5, 6, 7, 8], [2, 1, 4, 3, 6, 5, 8, 7]);
  assert.ok(Math.abs(r.lien - (1 - (6 * 8) / (8 * 63))) < 1e-12);
  assert.equal(r.net, true);
  assert.equal(L.calculs.ensemble([1, 2, 3, 4, 5, 6, 7], [1, 2, 3, 4, 5, 6, 7]).assez, false, "sept points ne suffisent pas");
  assert.equal(L.calculs.ensemble([1, 1, 1, 1, 1, 1, 1, 1], [1, 2, 3, 4, 5, 6, 7, 8]).net, false, "une mesure qui ne bouge pas ne dit rien");
});

test("un verdict au hasard reste rare : moins de six fois sur cent sans aucun changement", () => {
  const N = normale(hasard(4242)), essais = 3000;
  for (const n of [8, 12, 20, 40]) {
    let faux = 0, vrai = 0;
    for (let t = 0; t < essais; t++) {
      if (L.calculs.tendance(Array.from({ length: n }, () => N())).net) faux++;
      if (L.calculs.tendance(Array.from({ length: n }, (_, i) => N() + (4 * i) / (n - 1))).net) vrai++;
    }
    assert.ok(faux / essais < 0.06, `${n} points : ${faux} faux sur ${essais}`);
    if (n >= 12) assert.ok(vrai / essais > 0.7, `${n} points : un vrai progrès vu ${vrai} fois sur ${essais}`);
  }
  let ensemble = 0;
  for (let t = 0; t < essais; t++) { const n = 8 + (t % 30); if (L.calculs.ensemble(Array.from({ length: n }, N), Array.from({ length: n }, N)).net) ensemble++; }
  assert.ok(ensemble / essais < 0.06, `${ensemble} liens au hasard sur ${essais}`);
});

/* ---------- Le registre ---------- */
test("chaque analyse a une porte, une forme et au moins une famille ; chaque famille a trois analyses", () => {
  for (const [id, a] of Object.entries(L.ANALYSES)) {
    assert.ok(["libre", "plus"].includes(a.acces), id);
    assert.ok(typeof a.forme === "string" && a.familles.length > 0, id);
  }
  for (const f of L.FAMILLES) assert.ok(Object.values(L.ANALYSES).filter((a) => a.familles.includes(f)).length >= 3, f);
  assert.deepEqual(Object.keys(L.ANALYSES).filter((id) => L.ANALYSES[id].acces === "libre").sort(), ["charge", "cotations", "equilibre", "force", "nage", "rythme"]);
});

test("la famille de chaque sport suit ses mesures", () => {
  const attendu = { running: "pieds", trail: "pieds", hiking: "pieds", cycling: "roues", gravel: "roues", rowing: "roues", swimming: "nage", muscu_gym: "force", pompes: "force", bouldering: "escalade", tennis: "jeu", judo: "jeu", football: "jeu", yoga: "doux", pilates: "doux" };
  for (const [sport, f] of Object.entries(attendu)) assert.equal(L.familleDe(sport), f, sport);
  assert.equal(L.familleDe(null), "tous");
  for (const id of Object.keys(globalThis.SPORTS_CONFIG)) assert.ok(L.FAMILLES.includes(L.familleDe(id)), id);
});

test("les sports du journal, du plus pratiqué au moins pratiqué", () => {
  const logs = [seance(2, { sport: "tennis", unit: "min", val: 60 }), seance(3), seance(4), seance(5, { archived_at: jour(1) })];
  assert.deepEqual(L.sports(logs, { now: NOW }), ["running", "tennis"]);
});

test("aucune analyse ne plante sur un journal vide, abîmé ou sans les autres modules de données", () => {
  const casse = [null, {}, { date: "pas une date" }, { id: "x", date: jour(1), sport: "running" }, { id: "y", date: jour(1), sport: "sport_inconnu", val: "abc", unit: "km", details: null }];
  for (const sport of [null, "running", "cycling", "swimming", "muscu_gym", "bouldering", "tennis", "yoga"]) for (const id of L.pour(sport)) for (const logs of [[], casse]) {
    const r = L.analyser(id, ctx(logs, { sport }));
    assert.equal(r.id, id);
    assert.ok(["rien", "peu", "lu"].includes(r.etat), `${id} : ${r.etat}`);
    if (r.etat === "rien") assert.ok(r.manque?.cle, `${id} dit ce qui manque`);
  }
  assert.throws(() => L.analyser("magie", ctx([])), /ANALYSE_INCONNUE/);
});

/* ---------- Rythme ---------- */
test("rythme : les semaines actives, les jours et la plus longue coupure", () => {
  // Dix semaines de journal, dont la 4e et la 5e avant celle-ci sans rien.
  const logs = [9, 8, 7, 6, 3, 2, 1, 0].flatMap((k) => [seance(semaine(k, 1), { duree: 40 }), seance(semaine(k, 3), { duree: 70, rpe: 5 })]);
  const r = L.analyser("rythme", ctx(logs));
  assert.equal(r.etat, "lu");
  assert.deepEqual(r.valeurs, { actives: 8, semaines: 10, jours: 16, creux: 2 });
  assert.equal(r.dessin.semaines.length, 52);
  const derniere = r.dessin.semaines.at(-1);
  assert.equal(derniere.debut, "2026-12-21");
  assert.deepEqual(derniere.jours.map((j) => (j === null ? null : j.minutes)), [0, 40, 0, 70, null, null, null], "les jours à venir ne sont pas des jours sans sport");
  assert.deepEqual(derniere.jours[1].ids, [logs.at(-2).id]);
  assert.equal(r.dessin.semaines[0].jours[0], null, "avant la première séance, rien n'est dit");
});

test("rythme : deux semaines de journal montrent des jours, sans conclusion", () => {
  const r = L.analyser("rythme", ctx([seance(1, { duree: 30 }), seance(8, { duree: 30 })]));
  assert.equal(r.etat, "peu");
});

/* ---------- Charge ---------- */
const charges = (valeurs, o = {}) => valeurs.flatMap((v, k) => (v ? [seance(semaine(valeurs.length - 1 - k, 0), { duree: v / 5, rpe: 5, ...o })] : []));
test("charge : l'habitude est la moyenne des six semaines d'avant, sans les semaines vides, à 20 % près", () => {
  // De la plus ancienne à celle en cours ; la dernière semaine complète vaut 400, ses six semaines d'avant valent 300, 300, 0, 200, 300, 400.
  const r = L.analyser("charge", ctx(charges([300, 300, 0, 200, 300, 400, 400, 100])));
  assert.equal(r.etat, "lu");
  assert.equal(r.cle, "charge.au_dessus");
  assert.deepEqual(r.valeurs, { semaine: 400, habitude: 300, bas: 240, haut: 360, base: 5 });
  assert.equal(r.dessin.barres.at(-1).encours, true);
  assert.equal(r.dessin.barres.at(-1).valeur, 100);
  assert.equal(r.dessin.barres.length, 8, "pas de barre avant la première séance");
});
test("charge : dans la bande, en dessous, et sans assez d'histoire", () => {
  assert.equal(L.analyser("charge", ctx(charges([300, 300, 300, 330, 50]))).cle, "charge.habitude");
  assert.equal(L.analyser("charge", ctx(charges([300, 300, 300, 200, 50]))).cle, "charge.en_dessous");
  assert.equal(L.analyser("charge", ctx(charges([300, 300, 300, 0, 50]))).cle, "charge.vide");
  const court = L.analyser("charge", ctx(charges([300, 300, 200, 50])));
  assert.equal(court.cle, "charge.valeur");
  assert.deepEqual(court.manque, { cle: "semaines", valeurs: { n: 1 } });
  assert.ok(court.dessin.bande.every((b) => b === null || b.bas > 0));
});
test("charge : une séance sans ressenti ou sans durée ne compte pas, et c'est dit", () => {
  const logs = [...charges([300, 300, 300, 300, 50]), seance(semaine(1, 2), { duree: 60 }), seance(semaine(2, 2), { rpe: 6 })];
  const r = L.analyser("charge", ctx(logs));
  assert.deepEqual(raisons(r), { sans_ressenti: 1, sans_duree: 1 });
  assert.equal(r.cle, "charge.habitude");
  const vide = L.analyser("charge", ctx([seance(3, { duree: 60 }), seance(10, { duree: 60 })]));
  assert.equal(vide.etat, "rien");
  assert.equal(vide.manque.cle, "ressenti");
});
test("charge : quand trop de séances n'ont pas de ressenti, aucune conclusion", () => {
  const logs = [...charges([300, 300, 300, 300, 50]), ...[1, 2, 3, 4].map((k) => seance(semaine(k, 2), { duree: 60 })), seance(semaine(1, 4), { duree: 60 })];
  const r = L.analyser("charge", ctx(logs));
  assert.equal(r.etat, "peu");
  assert.equal(r.cle, "charge.valeur");
  assert.equal(r.manque.cle, "ressenti");
});
test("charge : elle réunit tous les sports, même ouverte depuis un seul", () => {
  const r = L.analyser("charge", ctx([...charges([300, 300, 300, 300, 50]), seance(semaine(1, 2), { sport: "tennis", unit: "min", val: 60, rpe: 5 })]));
  assert.equal(r.valeurs.semaine, 600);
});
test("charge : deux périodes comparées semaine contre semaine", () => {
  const r = L.analyser("charge", ctx(charges([...Array(12).fill(200), ...Array(12).fill(400), 100]), { semaines: 12, comparer: true }));
  assert.equal(r.comparaison.net, true);
  assert.equal(r.comparaison.avant.mediane, 200);
  assert.equal(r.comparaison.apres.mediane, 400);
  assert.equal(L.analyser("charge", ctx(charges([200, 200, 300, 300, 100]), { semaines: 2, comparer: true })).comparaison.assez, false);
});

/* ---------- À cœur égal ---------- */
/** Une sortie de 50 minutes : le cœur moyen, la vitesse à 145 battements et la pente du lien vitesse–cœur sont choisis d'avance. */
const PENTE = 0.02; // m/s par battement
const sortie = (recul, { fc = 145, v145 = 2.8, elevation = 40, part = 1, secondes = 3000, coeur = true, resume = true, ...o } = {}) => {
  const l = seance(recul, { duree: secondes / 60, rpe: 4, details: { elevation }, ...o });
  return { l, r: resume ? { v: 1, secondes, metres: 10000, efforts: {}, puissance: null, pente: null, coeur: coeur ? { fc, vit: v145 + (fc - 145) * PENTE, sxx: 400, sxy: 400 * PENTE, n: 40, part } : null } : null };
};
const lot = (xs) => ({ logs: xs.map((x) => x.l), resumes: Object.fromEntries(xs.filter((x) => x.r).map((x) => [x.l.client_event_id, x.r])), sante: true });
test("à cœur égal : la vitesse se lit au même cœur, que la sortie ait été douce ou forte", () => {
  const u = hasard(3), xs = Array.from({ length: 20 }, (_, i) => sortie(130 - i * 6, { fc: 145 + Math.round((u() - 0.5) * 16), v145: 2.8 + 0.02 * i }));
  const d = lot(xs), r = L.analyser("coeur", ctx(d.logs, d));
  assert.equal(r.etat, "net");
  assert.equal(r.cle, "coeur.plus_vite");
  assert.equal(r.n, 20);
  const fcs = xs.map((x) => x.r.coeur.fc).sort((a, b) => a - b), ref = (fcs[9] + fcs[10]) / 2;
  assert.equal(r.valeurs.battements, Math.round(ref));
  // Calcul indépendant : l'allure de chaque sortie au cœur habituel, en minutes par kilomètre.
  xs.forEach((x, i) => assert.ok(Math.abs(r.dessin.points[i].v - 1000 / 60 / (2.8 + 0.02 * i + (ref - 145) * PENTE)) < 1e-3));
  assert.equal(r.dessin.mieux, "bas");
  assert.equal(r.dessin.mediane.length, 16, "une médiane sur cinq sorties ne se lit qu'au milieu de cinq");
  assert.ok(r.valeurs.ecart < 0 && r.valeurs.variation > 0 && Math.abs(r.valeurs.ecart) > r.valeurs.variation);
});
test("à cœur égal : sans progrès, « pas encore de différence nette » ; plus lent se dit aussi", () => {
  const u = hasard(11), bruit = (g) => lot(Array.from({ length: 18 }, (_, i) => sortie(130 - i * 6, { v145: 2.8 + (u() - 0.5) * 0.12 + g * i })));
  let d = bruit(0);
  assert.equal(L.analyser("coeur", ctx(d.logs, d)).cle, "coeur.pas_net");
  d = bruit(-0.02);
  assert.equal(L.analyser("coeur", ctx(d.logs, d)).cle, "coeur.moins_vite");
});
test("à cœur égal : onze sorties ne suffisent pas, et les sorties écartées disent pourquoi", () => {
  const bonnes = Array.from({ length: 11 }, (_, i) => sortie(100 - i * 5, { v145: 2.8 + 0.05 * i }));
  const autres = [sortie(20, { elevation: 200 }), sortie(21, { secondes: 1500 }), sortie(22, { part: 0.6 }), sortie(23, { coeur: false }), sortie(24, { resume: false }), sortie(25, { elevation: undefined, details: {} }), sortie(26, { fc: 175 })];
  const d = lot([...bonnes, ...autres]), r = L.analyser("coeur", ctx(d.logs, d));
  assert.equal(r.etat, "peu");
  assert.equal(r.n, 11);
  assert.deepEqual(r.manque, { cle: "sorties", valeurs: { n: 1 } });
  assert.deepEqual(raisons(r), { montee: 1, courte: 1, cardio_partiel: 1, sans_cardio: 1, a_lire: 1, denivele_inconnu: 1, coeur_loin: 1 });
  assert.equal(r.dessin.mediane.length, 0, "sous le seuil, les points seulement");
});
test("à cœur égal : sans accord sur les données de santé, rien n'est lu", () => {
  const d = lot(Array.from({ length: 15 }, (_, i) => sortie(100 - i * 5)));
  const r = L.analyser("coeur", ctx(d.logs, { ...d, sante: false }));
  assert.equal(r.etat, "rien");
  assert.equal(r.manque.cle, "accord_sante");
  assert.equal(r.dessin, null);
  // Avant 15 ans déclarés : la même absence, dite autrement, et sans bouton pour accepter (tests/laboratoire-mots.test.mjs).
  assert.equal(L.analyser("coeur", ctx(d.logs, { ...d, sante: "non" })).manque.cle, "sante_quinze");
});
test("à cœur égal : un cœur qui ne suit pas la vitesse ne permet aucune lecture", () => {
  const xs = Array.from({ length: 14 }, (_, i) => sortie(100 - i * 5));
  for (const x of xs) x.r.coeur.sxy = -3;
  const d = lot(xs), r = L.analyser("coeur", ctx(d.logs, d));
  assert.equal(r.etat, "rien", "rien à montrer : pas de dessin vide, pas de phrase qui annonce une comparaison");
  assert.equal(r.dessin, null);
  assert.equal(r.n, 14, "les sorties lues sont dites quand même");
  assert.equal(r.manque.cle, "lien_cardio");
});
test("à cœur égal : beaucoup de sorties dures, la lecture demande de la prudence", () => {
  const d = lot(Array.from({ length: 14 }, (_, i) => sortie(100 - i * 5, { rpe: i % 2 ? 8 : 4 })));
  assert.deepEqual(L.analyser("coeur", ctx(d.logs, d)).prudence.find((p) => p.cle === "dures"), { cle: "dures", valeurs: { n: 7 } });
});

/* ---------- Meilleurs efforts ---------- */
test("meilleurs efforts : la plus grande distance de chaque durée, avec sa sortie, sa date et sa montée", () => {
  const a = sortie(40, { elevation: 120 }), b = sortie(10, { elevation: 15 });
  a.r.efforts = { 1: 330, 5: 1400, 30: 7000 }; b.r.efforts = { 1: 300, 5: 1500 };
  const d = lot([a, b]), r = L.analyser("efforts", ctx(d.logs, d));
  assert.equal(r.etat, "lu");
  assert.deepEqual(r.dessin.series[0].points.map((p) => [p.x, p.metres, p.id, p.montee]), [[1, 330, a.l.id, 120], [5, 1500, b.l.id, 15], [30, 7000, a.l.id, 120]]);
  assert.ok(Math.abs(r.dessin.series[0].points[1].v - 1000 / 300) < 1e-3, "l'allure, en minutes par kilomètre");
  assert.equal(r.dessin.series.length, 1);
});
test("meilleurs efforts : deux périodes superposées, et seulement ce qui dépasse 2 %", () => {
  const avant = [200, 210, 220].map((j) => sortie(j)), apres = [20, 30, 40].map((j) => sortie(j));
  for (const x of avant) x.r.efforts = { 1: 300, 5: 1400, 30: 7000 };
  for (const x of apres) x.r.efforts = { 1: 303, 5: 1450, 30: 6700, 60: 13000 };
  const d = lot([...avant, ...apres]), r = L.analyser("efforts", ctx(d.logs, { ...d, comparer: true }));
  assert.deepEqual(r.comparaison, { assez: true, manque: null, mieux: [5], moins: [30], pareil: [1], avant: { n: 3 }, apres: { n: 3 } });
  assert.equal(r.dessin.series.length, 2);
  const peu = L.analyser("efforts", ctx([], { ...d, logs: d.logs.slice(1), comparer: true }));
  assert.equal(peu.comparaison.assez, false);
  assert.deepEqual(peu.comparaison.mieux, []);
});
test("meilleurs efforts : la puissance seulement si un capteur l'a mesurée", () => {
  const a = sortie(10, { sport: "cycling" }); a.r.efforts = { 5: 3000 }; a.r.puissance = { 5: 260 };
  const d = lot([a]);
  assert.deepEqual(L.analyser("efforts", ctx(d.logs, { ...d, sport: "cycling" })).dessin.mesures, ["vitesse", "puissance"]);
  const p = L.analyser("efforts", ctx(d.logs, { ...d, sport: "cycling", options: { mesure: "puissance" } }));
  assert.equal(p.dessin.series[0].points[0].v, 260);
  assert.equal(p.dessin.unite, "W");
});

/* ---------- La pente ---------- */
test("la pente : l'allure du milieu par tranche de 2 %, un kilomètre et deux sorties au moins", () => {
  const xs = [10, 20, 30].map((j) => sortie(j));
  xs[0].r.pente = [[0, 5000, 1500], [4, 600, 240], [8, 900, 500]];
  xs[1].r.pente = [[0, 5000, 1600], [4, 600, 270]];
  xs[2].r.pente = [[0, 5000, 1750]];
  const d = lot(xs), r = L.analyser("pente", ctx(d.logs, d));
  assert.deepEqual(r.dessin.series[0].points.map((p) => [p.x, Math.round(p.v * 60)]), [[0, 320], [4, 425]], "8 % n'a qu'une sortie et moins d'un kilomètre");
  assert.equal(r.cle, "pente.monter");
  assert.equal(r.valeurs.pente, 4);
  assert.equal(Math.round(r.valeurs.surplus * 60), 105);
  assert.equal(L.analyser("pente", ctx([], {})).etat, "rien");
});

test("à cœur égal : un résumé gardé sans la fréquence cardiaque, faute d'accord, est à relire quand l'accord arrive", () => {
  const { l, r } = sortie(5), { coeur: _, ...nu } = r, c = ctx([l], { resumes: { [l.client_event_id]: nu }, sante: true });
  assert.equal(L.analyser("coeur", c).manque.cle, "a_lire");
  assert.deepEqual(L.aLire(c).map((x) => x.id), [l.client_event_id]);
  assert.deepEqual(L.aLire({ ...c, sante: false }), [], "sans accord, rien à relire");
  assert.equal(L.analyser("efforts", c).etat !== "rien" || L.analyser("efforts", c).manque.cle !== "a_lire", true, "le reste du résumé sert déjà");
});

/* ---------- La force ---------- */
const muscu = (recul, rows, { nom = "Développé couché", variant = "" } = {}) => seance(recul, { sport: "muscu_gym", unit: "kg", val: 1, duree: 60, details: { exercises: [{ name: nom, variant, kind: "weighted", setRows: rows }] } });
const enForce = (logs, o = {}) => ctx(logs, { sport: "muscu_gym", ...o });
test("la force : la charge à répétitions égales, exercice et variante à part", () => {
  const logs = Array.from({ length: 10 }, (_, i) => muscu(100 - i * 10, [{ weight: 60 + 2.5 * i, reps: 8, rir: 2 }, { weight: 40, reps: 12 }]));
  const autre = muscu(3, [{ weight: 200, reps: 8 }], { variant: "Prise serrée" });
  const r = L.analyser("force", enForce([...logs, autre]));
  assert.equal(r.etat, "net");
  assert.equal(r.cle, "force.plus_lourd");
  assert.equal(r.n, 10);
  assert.equal(r.dessin.choix.reps, 8);
  assert.deepEqual(r.dessin.points.map((p) => p.v), logs.map((_, i) => 60 + 2.5 * i));
  assert.equal(r.valeurs.debut, 65);
  assert.equal(r.valeurs.fin, 77.5);
  assert.deepEqual(L.analyser("force", enForce(logs, { options: { reps: 12 } })).dessin.points.map((p) => p.v), Array(10).fill(40));
  assert.equal(L.analyser("force", enForce(logs, { options: { reps: 12 } })).cle, "force.pas_net");
});
test("la force : moins de réserve qu'avant, le progrès se lit avec prudence", () => {
  const logs = Array.from({ length: 10 }, (_, i) => muscu(100 - i * 10, [{ weight: 60 + 2.5 * i, reps: 8, rir: i < 5 ? 3 : 0 }]));
  assert.ok(L.analyser("force", enForce(logs)).prudence.some((p) => p.cle === "reserve"));
});
test("la force : au poids du corps, ce sont les répétitions qui se comparent", () => {
  const logs = Array.from({ length: 9 }, (_, i) => muscu(90 - i * 10, [{ weight: 0, reps: 5 + i }], { nom: "Tractions" }));
  const r = L.analyser("force", enForce(logs));
  assert.equal(r.dessin.unite, "reps");
  assert.equal(r.cle, "force.plus_de_reps");
});
test("la force : quatre séances montrent des points, sans conclusion", () => {
  const r = L.analyser("force", enForce([40, 30, 20, 10].map((j, i) => muscu(j, [{ weight: 60 + i * 10, reps: 5 }]))));
  assert.equal(r.etat, "peu");
  assert.deepEqual(r.manque, { cle: "seances", valeurs: { n: 4 } });
});

/* ---------- Les muscles ---------- */
test("les muscles : les séries par groupe et par semaine, et ce que TITAN ne connaît pas", () => {
  const rows = (n) => Array.from({ length: n }, () => ({ weight: 50, reps: 8 }));
  const logs = [muscu(semaine(1), rows(4)), muscu(semaine(0), rows(3)), muscu(semaine(0, 1), rows(5), { nom: "Squat" }), muscu(semaine(0, 1), rows(2), { nom: "Machine du voisin" })];
  const r = L.analyser("muscles", enForce(logs, { semaines: 4 }));
  const ligne = (g) => r.dessin.cases[r.dessin.lignes.indexOf(g)];
  assert.deepEqual(ligne("poitrine"), [0, 0, 4, 3]);
  assert.deepEqual(ligne("jambes"), [0, 0, 0, 5]);
  assert.equal(r.valeurs.plus, "poitrine");
  assert.ok(r.valeurs.rien.includes("dos"));
  assert.deepEqual(raisons(r), { exercice_inconnu: 1 });
  assert.deepEqual(L.analyser("muscles", enForce(logs, { semaines: 4, exercices: { "machine du voisin": "dos" } })).dessin.cases[r.dessin.lignes.indexOf("dos")], [0, 0, 0, 2]);
});

/* ---------- Les cotations ---------- */
const bloc = (recul, grades, max, o = {}) => seance(recul, { sport: "bouldering", unit: "min", val: 90, duree: 90, extras: { grade_system: "Fontainebleau bloc", climbing_discipline: "Bloc", grades, max_done: max, ...o } });
test("les cotations : la pyramide des réussites, sans mélanger deux échelles", () => {
  const logs = [bloc(20, "5 ×3, 6A ×2", "6A", { attempts: 12 }), bloc(10, "6A ×1, 6B ×1", "6B", { attempts: 9 }), bloc(5, "", "6A"), bloc(4, "V2 ×2", "V2", { grade_system: "V-scale bloc" }), bloc(3, "", "")];
  const r = L.analyser("cotations", ctx(logs, { sport: "bouldering" }));
  assert.deepEqual(r.dessin.niveaux.map((n) => [n.label, n.reussites, n.seances.length]), [["6B", 1, 1], ["6A", 4, 3], ["5", 3, 1]]);
  assert.equal(r.valeurs.meilleure, "6B");
  assert.deepEqual(raisons(r), { autre_echelle: 1, sans_cotation: 1 });
  assert.equal(r.etat, "lu");
});
test("les cotations : un vrai changement de niveau est dit, un seul bon jour non", () => {
  const monte = ["5", "5", "5", "5", "5", "6A", "6A", "6A", "6B", "6B", "6B"].map((c, i) => bloc(110 - i * 10, "", c));
  assert.equal(L.analyser("cotations", ctx(monte, { sport: "bouldering" })).cle, "cotations.plus_haut");
  const unJour = ["5", "6A", "5", "6A", "5", "6A", "5", "6A", "5", "7A"].map((c, i) => bloc(110 - i * 10, "", c));
  assert.equal(L.analyser("cotations", ctx(unJour, { sport: "bouldering" })).cle, "cotations.pas_net");
});

/* ---------- La nage ---------- */
const nage = (recul, sets, o = {}) => seance(recul, { sport: "swimming", unit: "m", val: 2000, duree: 40, extras: { stroke: "Crawl", pool: "25" }, details: sets ? { structure: { v: 1, parts: [{ sport: "swimming", blocks: [{ name: "100 crawl", kind: "effort", sets }] }] } } : {}, ...o });
test("la nage : les secondes aux 100 m de chaque série mesurée, contre la première", () => {
  const r = L.analyser("nage", ctx([nage(10, null), nage(3, [90, 92, 95, 99].map((s) => ({ plan: { m: 100, s: 90 }, done: { m: 100, s } })))], { sport: "swimming" }));
  assert.equal(r.dessin.series.length, 4);
  assert.deepEqual(r.dessin.series.map((s) => s.v), [90, 92, 95, 99]);
  assert.equal(r.cle, "nage.ralentit");
  assert.equal(r.valeurs.perte, 9);
  assert.equal(r.dessin.points.length, 2, "le résumé reste, séance par séance");
  assert.equal(r.dessin.points[0].v, 2);
});
test("la nage : une série cochée recopie sa cible, ce n'est pas un temps mesuré", () => {
  const r = L.analyser("nage", ctx([nage(3, [90, 90, 90].map((s) => ({ plan: { m: 100, s }, done: { m: 100, s } })))], { sport: "swimming" }));
  assert.equal(r.dessin.series.length, 0);
  assert.deepEqual(r.detail, { cle: "temps_series", valeurs: { n: 3 } });
});

/* ---------- Avant et après un cycle ---------- */
const cycle = { id: "c1", title: "10 km", start: "2026-09-07", end: "2026-11-01" };
test("le cycle : huit semaines avant, huit semaines après, à distance comparable", () => {
  const depuis = (iso) => Math.round((Date.parse("2026-12-24T00:00:00Z") - Date.parse(`${iso}T00:00:00Z`)) / 86400000);
  const avant = [0, 8, 16, 24, 32, 40].map((j, i) => seance(depuis("2026-07-14") - j, { duree: 60 + i % 3 })), pendant = [0, 10, 20].map((j) => seance(depuis("2026-09-10") - j, { duree: 57 }));
  const apres = [0, 7, 14, 21, 28, 35].map((j, i) => seance(depuis("2026-11-03") - j, { duree: 53 + i % 3 }));
  const logs = [...avant, ...pendant, ...apres, seance(depuis("2026-11-20"), { val: 30, duree: 200 }), seance(depuis("2026-11-22"), {})];
  const r = L.analyser("cycle", ctx(logs, { cycle }));
  assert.equal(r.etat, "net");
  assert.equal(r.cle, "cycle.mieux");
  assert.deepEqual([r.dessin.avant.n, r.dessin.apres.n], [6, 6]);
  assert.equal(r.dessin.contre, "apres");
  assert.deepEqual(raisons(r), { autre_distance: 1, sans_duree: 1 });
  assert.equal(r.valeurs.part, 100);
  assert.ok(Math.abs(r.dessin.avant.mediane - 6.1) < 1e-9 && Math.abs(r.dessin.apres.mediane - 5.4) < 1e-9);
  assert.equal(r.exclues.length, 2, "la liste des séances écartées se lit");
  const deuxApres = L.analyser("cycle", ctx([...avant, ...pendant, ...apres.slice(0, 2)], { cycle }));
  assert.equal(deuxApres.etat, "peu");
});
test("le cycle : sans cycle, l'analyse dit quoi créer", () => {
  assert.equal(L.analyser("cycle", ctx([seance(3, { duree: 60 })])).manque.cle, "cycle");
});

/* ---------- Les jours ---------- */
test("les jours : prévu, fait et ressenti par jour de la semaine", () => {
  const logs = [1, 2, 3, 4].flatMap((k) => [seance(semaine(k, 1), { duree: 45, rpe: 4 }), ...(k % 2 ? [seance(semaine(k, 5), { duree: 90, rpe: 8 })] : [])]);
  const prevu = [1, 2, 3, 4].map((k) => ({ week: L.calculs.cleJour(new Date(jour(semaine(k)))), occurrences: [{ index: 1, status: "done" }, { index: 5, status: k % 2 ? "done" : "missed" }] }));
  const r = L.analyser("jours", ctx(logs, { prevu, semaines: 5 }));
  assert.equal(r.cle, "jours.prevu");
  assert.equal(r.valeurs.jour, 1);
  assert.deepEqual([r.valeurs.faites, r.valeurs.prevues], [4, 4]);
  assert.deepEqual(r.dessin.jours[5], { prevues: 4, faites: 2, seances: 2, minutes: 180, ressenti: 8 });
  assert.equal(r.dessin.cases.length, 7);
  assert.deepEqual(r.dessin.cases[1], [45, 45, 45, 45, 0]);
  const sans = L.analyser("jours", ctx(logs, { semaines: 5 }));
  assert.equal(sans.cle, "jours.valeur");
  assert.deepEqual(sans.manque, { cle: "seances", valeurs: { n: 2 } }, "six séances : il en manque deux");
  assert.equal(L.analyser("jours", ctx([...logs, seance(1, { duree: 30 }), seance(2, { duree: 30 })], { semaines: 5 })).cle, "jours.fait");
});

/* ---------- Le sommeil ---------- */
test("le sommeil : huit semaines notées au moins, et jamais une cause", () => {
  const logs = Array.from({ length: 10 }, (_, k) => seance(semaine(k, 0), { duree: 60, rpe: [3, 4, 5, 6, 7, 3, 4, 5, 6, 7][k] }));
  const points = Array.from({ length: 10 }, (_, k) => ({ week: L.calculs.cleJour(new Date(jour(semaine(k)))), sleep: [5, 4, 3, 2, 1, 5, 4, 3, 2, 1][k] }));
  const r = L.analyser("sommeil", ctx(logs, { sport: null, points, sante: true }));
  assert.equal(r.etat, "net");
  assert.equal(r.cle, "sommeil.oppose");
  assert.equal(L.analyser("sommeil", ctx(logs, { sport: null, points: points.slice(0, 7), sante: true })).etat, "peu");
  assert.equal(L.analyser("sommeil", ctx(logs, { sport: null, points: [], sante: true })).manque.cle, "sommeil");
  assert.equal(L.analyser("sommeil", ctx(logs, { sport: null, points, sante: false })).manque.cle, "accord_sante");
});

/* ---------- L'équilibre ---------- */
test("l'équilibre : le temps par type de séance, et ce qui n'est pas rangé", () => {
  const t = (j, type, m) => seance(j, { sport: "tennis", unit: "min", val: m, duree: m, extras: type ? { session_type: type } : {} });
  const r = L.analyser("equilibre", ctx([t(3, "Technique", 60), t(10, "Competition", 90), t(17, "Technique", 90), t(20, "", 45)], { sport: "tennis" }));
  assert.deepEqual(r.dessin.parts.map((p) => [p.type, p.minutes, p.part]), [["Technique", 150, 63], ["Competition", 90, 38]]);
  assert.deepEqual(raisons(r), { sans_type: 1 });
});

/* ---------- Composer ---------- */
test("composer : un croisement sans sens est refusé, avec sa raison", () => {
  const refus = { "duree/duree": "meme", "duree/charge": "contient", "charge/ressenti": "contient", "allure/duree|": "un_sport", "ressenti/sport|running": "un_seul_groupe", "distance/allure|muscu_gym": "pas_ce_sport", "ressenti/inconnu": "inconnu" };
  for (const [cas, raison] of Object.entries(refus)) {
    const [xy, sport] = cas.split("|"), [y, x] = xy.split("/");
    assert.deepEqual(L.croisement({ x, y, filtres: sport ? { sport } : {} }), { possible: false, raison }, cas);
  }
  assert.deepEqual(L.croisement({ x: "duree", y: "ressenti", filtres: {} }), { possible: true, forme: "nuage" });
  assert.deepEqual(L.croisement({ x: "jour", y: "ressenti", filtres: {} }), { possible: true, forme: "groupes" });
  assert.deepEqual(L.croisement({ x: "temps", y: "ressenti", filtres: {} }), { possible: true, forme: "dates" });
});
test("composer : deux mesures vont souvent ensemble, à partir de huit points seulement", () => {
  const logs = Array.from({ length: 12 }, (_, i) => seance(5 + i * 5, { duree: 30 + i * 5, rpe: 3 + Math.floor(i / 2) }));
  const def = { x: "duree", y: "ressenti", filtres: { sport: "running" } };
  const r = L.composer(def, ctx(logs));
  assert.equal(r.cle, "composer.ensemble");
  assert.equal(r.n, 12);
  const peu = L.composer(def, ctx(logs.slice(0, 7)));
  assert.equal(peu.etat, "peu");
  assert.equal(peu.dessin.points.length, 7);
  assert.deepEqual(peu.manque, { cle: "seances", valeurs: { n: 1 } });
  assert.equal(L.composer({ x: "duree", y: "duree", filtres: {} }, ctx(logs)).etat, "refus");
});
test("composer : les filtres réduisent vraiment les séances", () => {
  const logs = [seance(semaine(1, 1), { duree: 30, rpe: 3, extras: { surface: "Piste" } }), seance(semaine(1, 2), { duree: 100, rpe: 6 }), seance(semaine(2, 1), { duree: 50, rpe: 5 }), seance(3, { sport: "tennis", unit: "min", val: 60, rpe: 7 })];
  const n = (filtres) => L.composer({ x: "temps", y: "ressenti", filtres }, ctx(logs)).n;
  assert.equal(n({}), 4);
  assert.equal(n({ sport: "running" }), 3);
  assert.equal(n({ sport: "running", duree: "longue" }), 1);
  assert.equal(n({ sport: "running", jour: 1 }), 2);
  assert.equal(n({ sport: "running", terrain: "Piste" }), 1);
});
test("composer : par groupe, la médiane et le nombre de séances de chacun", () => {
  const logs = [1, 2, 3, 4, 5].flatMap((k) => [seance(semaine(k, 0), { duree: 60, rpe: 4 }), seance(semaine(k, 5), { duree: 60, rpe: 8 })]);
  const r = L.composer({ x: "jour", y: "ressenti", filtres: {} }, ctx(logs));
  assert.deepEqual(r.dessin.groupes.map((g) => [g.cle, g.n, g.mediane]), [[0, 5, 4], [5, 5, 8]]);
  assert.equal(r.cle, "composer.groupes_net");
});

/* ---------- La disposition ---------- */
test("la disposition : une par sport, réparée si elle est abîmée", () => {
  const D = L.disposition;
  assert.deepEqual(D.lire(null), { v: 1, sports: {}, compositions: [], bilan: null, oubliees: [] });
  assert.deepEqual(D.lire({ v: 9, sports: { running: { ordre: ["coeur", "magie", "coeur", "pente"], semaines: 7 } }, compositions: "non" }), { v: 1, sports: { running: { ordre: ["coeur", "pente"], semaines: 26 } }, compositions: [], bilan: null, oubliees: [] });
  let d = D.lire(null);
  assert.deepEqual(D.ordre(d, "running", { plus: true }).slice(0, 3), ["coeur", "efforts", "pente"]);
  assert.ok(D.ordre(d, "running", { plus: false }).slice(0, 3).every((id) => L.ANALYSES[id].acces === "libre" || !L.pour("running").some((x) => L.ANALYSES[x].acces === "libre" && !D.ordre(d, "running", { plus: false }).slice(0, 3).includes(x))), "sans TITAN+, les analyses ouvertes d'abord");
  d = D.placer(d, "running", "pente", "monter", { plus: true });
  assert.deepEqual(D.ordre(d, "running", { plus: true }).slice(0, 3), ["coeur", "pente", "efforts"]);
  d = D.placer(d, "running", "rythme", "epingler", { plus: true });
  assert.equal(D.ordre(d, "running", { plus: true })[0], "rythme");
  assert.equal(D.ordre(d, "running", { plus: true }).length, L.pour("running").length, "aucune analyse ne se perd");
  assert.deepEqual(D.ordre(d, "cycling", { plus: true }), D.ordre(D.lire(null), "cycling", { plus: true }), "les autres sports ne bougent pas");
});
test("l'écran d'un sport : trois réponses, celles qui parlent d'abord, et une place gardée pour des sorties à lire", () => {
  const D = L.disposition, vide = D.lire(null), avec = (etats) => (id) => ({ id, etat: "rien", manque: { cle: "seance" }, ...etats[id] }), ids = (rs) => rs.map((r) => r.id);
  const parle = { etat: "net", manque: null }, attend = { etat: "rien", manque: { cle: "a_lire" } };
  const ordre = D.ordre(vide, "running", { plus: true });
  assert.deepEqual(ids(D.trois(vide, "running", { plus: true, calculer: avec({ rythme: parle, charge: parle }) })), [...ordre.filter((x) => ["rythme", "charge"].includes(x)), ordre[0]], "une réponse passe devant une analyse muette");
  const lire = ids(D.trois(vide, "running", { plus: true, calculer: avec({ rythme: parle, charge: parle, jours: parle, coeur: attend }) }));
  assert.equal(lire.length, 3);
  assert.equal(lire[2], "coeur", "les sorties à lire gardent la dernière place");
  const choisi = D.placer(vide, "running", "pente", "epingler", { plus: true });
  assert.equal(ids(D.trois(choisi, "running", { plus: true, calculer: avec({ rythme: parle }) }))[0], "pente", "un ordre choisi est respecté, même sans réponse");
  assert.ok(ids(D.trois(vide, "running", { plus: false, calculer: avec({}) })).every((id) => L.ANALYSES[id].acces === "libre"), "sans TITAN+, que ce qui est ouvert");
});
test("les terrains notés : chacun une fois, sans vide", () => {
  assert.deepEqual(L.terrains([seance(1, { extras: { surface: "Route" } }), seance(2, { extras: { terrain: "Salle" } }), seance(3, { extras: { surface: "Route" } }), seance(4, { extras: { surface: " " } }), {}]), ["Route", "Salle"]);
  assert.deepEqual(L.terrains(null), []);
});
test("la disposition : dix compositions au plus, un nom et un croisement justes", () => {
  const D = L.disposition;
  let d = D.lire(null);
  const def = { x: "duree", y: "ressenti", filtres: { sport: "running" }, semaines: 12 };
  for (let i = 0; i < 10; i++) d = D.garder(d, { id: `00000000-0000-4000-8000-00000000000${i}`, nom: `Vue ${i}`, def });
  assert.throws(() => D.garder(d, { id: "00000000-0000-4000-8000-0000000000ff", nom: "De trop", def }), /TROP_DE_VUES/);
  assert.throws(() => D.garder(D.lire(null), { id: "00000000-0000-4000-8000-0000000000ff", nom: "Sans sens", def: { x: "duree", y: "duree", filtres: {} } }), /CROISEMENT_REFUSE/);
  assert.deepEqual(D.lire(JSON.parse(JSON.stringify(d))), d);
  assert.equal(D.oublier(d, "00000000-0000-4000-8000-000000000003").compositions.length, 9);
});
test("la disposition : deux appareils réunis, la plus récente de chaque sport gagne", () => {
  const D = L.disposition;
  const a = D.placer(D.lire(null), "running", "rythme", "epingler", { plus: true, quand: 1000 }), b = D.placer(D.placer(D.lire(null), "running", "charge", "epingler", { plus: true, quand: 2000 }), "cycling", "charge", "epingler", { plus: true, quand: 500 });
  for (const r of [D.reunir(a, b), D.reunir(b, a)]) {
    assert.equal(D.ordre(r, "running", { plus: true })[0], "charge");
    assert.equal(D.ordre(r, "cycling", { plus: true })[0], "charge");
  }
});

test("la disposition : une composition effacée hors ligne ne revient pas de l'autre appareil", () => {
  const D = L.disposition, id = "00000000-0000-4000-8000-000000000001", d = D.garder(D.lire(null), { id, nom: "Vue", def: { x: "duree", y: "ressenti" } }), sans = D.oublier(d, id);
  for (const r of [D.reunir(d, sans), D.reunir(sans, d)]) assert.deepEqual(r.compositions, []);
  let plein = D.lire(null);
  for (let i = 0; i < 60; i++) plein = D.oublier(plein, `00000000-0000-4000-8000-0000000001${String(i).padStart(2, "0")}`);
  assert.equal(plein.oubliees.length, L.disposition.lire(plein).oubliees.length);
  assert.ok(plein.oubliees.length <= 40 && plein.oubliees.at(-1).endsWith("59"));
});

/* ---------- La place de F6 et les promesses ---------- */
test("le repère de progrès propre à chaque sport (F6) a sa place : un résultat neutre tant qu'il n'existe pas", () => {
  assert.deepEqual(L.repere("running", []), { etat: "absent" });
  globalThis.TitanRepere = { pour: (sport) => ({ etat: "lu", sport }) };
  assert.deepEqual(L.repere("running", []), { etat: "lu", sport: "running" });
  delete globalThis.TitanRepere;
});
test("ce que TITAN ne calcule pas : aucune blessure prédite, aucun score global, aucune charge maximale théorique", async () => {
  const { readFileSync } = await import("node:fs");
  const code = readFileSync(new URL("../js/core/laboratoire.js", import.meta.url), "utf8").toLowerCase();
  for (const mot of ["blessure", "injury", "1rm", "epley", "brzycki", "acwr", "vo2", "score global"]) assert.ok(!code.includes(mot), mot);
});
test("le laboratoire lit le journal sans jamais le changer", () => {
  const logs = [seance(3, { duree: 60, rpe: 5 }), muscu(4, [{ weight: 50, reps: 5 }]), bloc(5, "5 ×2", "5"), nage(6, null)], avant = JSON.stringify(logs);
  for (const sport of [null, "running", "muscu_gym", "bouldering", "swimming"]) for (const id of L.pour(sport)) L.analyser(id, ctx(logs, { sport, comparer: true }));
  assert.equal(JSON.stringify(logs), avant);
});

test("un niveau redevient une cotation, dans son échelle, et l'aller-retour ne perd rien", () => {
  const { grade } = globalThis.TitanInsights;
  for (const [echelle, cotes] of [["Français voie", ["5", "5b", "5c+", "6a", "6a+", "6b", "6c+", "7a", "8b+"]], ["Fontainebleau bloc", ["5", "6A", "6B+", "7C", "8A"]], ["V-scale bloc", ["VB", "V0", "V5", "V12"]]])
    for (const c of cotes) assert.equal(L.cotation(grade(c, echelle).score, echelle), c, `${c} (${echelle})`);
  assert.equal(L.cotation(69.6, "Français voie"), "7a", "entre 6c+ et 7a : le plus proche");
  assert.equal(L.cotation(null, "Français voie"), "");
});

test("composer : deux échelles de cotation ne se mélangent jamais, la moins notée est écartée et comptée", () => {
  const logs = [...Array.from({ length: 9 }, (_, k) => bloc(5 + k * 7, "6A×2", "6A")), ...Array.from({ length: 3 }, (_, k) => seance(8 + k * 7, { sport: "bouldering", unit: "min", val: 90, duree: 90, extras: { grade_system: "V-scale bloc", max_done: "V5" } }))];
  const r = L.composer({ x: "temps", y: "cotation", filtres: { sport: "bouldering" } }, ctx(logs, { sport: "bouldering" }));
  assert.equal(r.n, 9);
  assert.equal(raisons(r).autre_echelle, 3);
  assert.equal(r.dessin.echelle, "Fontainebleau bloc");
});

test("en bref : la période seule, le temps connu, et ce qui n'a pas de durée est compté à part", () => {
  const l = (date, duree, sport = "running", plus = {}) => ({ id: date + duree, client_event_id: date + duree, date: `${date}T08:00:00Z`, sport, val: 5, unit: "km", details: { timezone: "UTC", ...(duree ? { duration: duree } : {}) }, ...plus });
  const logs = [l("2026-12-01", 30), l("2026-12-01", 45, "cycling"), l("2026-12-24", 60), l("2026-11-30", 500), l("2026-12-10", 0), l("2026-12-12", 20, "running", { archived_at: "2026-12-13" })], o = { du: "2026-12-01", au: "2026-12-31", now: new Date("2026-12-24T12:00:00Z") };
  const tous = L.enBref(logs, o);
  assert.deepEqual([tous.seances, tous.jours, tous.sansDuree], [4, 3, 1]);
  assert.equal(tous.minutes, 135);
  assert.deepEqual(L.enBref(logs, { ...o, sport: "cycling" }), { seances: 1, minutes: 45, jours: 1, sansDuree: 0 });
  assert.deepEqual(L.enBref([], o), { seances: 0, minutes: 0, jours: 0, sansDuree: 0 });
});

test("l'étiquette d'un bout de courbe se pose hors de la courbe, du côté où elle bouge le moins", () => {
  const { etiquette } = L.calculs, ligne = (ys, pas = 10) => ys.map((y, k) => ({ x: k * pas, y }));
  assert.deepEqual(etiquette(ligne([50, 50, 50, 50]), true, 15), { y: 50, dessous: false }, "une courbe plate : juste au-dessus");
  assert.deepEqual(etiquette(ligne([50, 60, 40, 44]), true, 15), { y: 40, dessous: false }, "un pic juste avant la fin : l'étiquette passe au-dessus du pic");
  assert.deepEqual(etiquette(ligne([50, 50, 10, 48]), true, 10), { y: 48, dessous: true }, "un pic trop haut : elle passe dessous");
  assert.deepEqual(etiquette(ligne([50, 20, 50, 50]), false, 10), { y: 50, dessous: true }, "le début se règle sur ce qui suit");
  assert.deepEqual(etiquette(ligne([80, 30], 100), true, 25), { y: 30, dessous: false }, "une montée finale");
  assert.deepEqual(etiquette(ligne([30, 80], 100), true, 25), { y: 80, dessous: true }, "une descente finale : dessous, sinon elle couvrirait la pente");
  assert.deepEqual(etiquette(ligne([4, 4, 4, 4]), true, 15), { y: 4, dessous: true }, "tout en haut du dessin, il n'y a pas de place au-dessus");
});

/* ---------- Dire juste : ce qui change, ce qui manque, et ce qui est inventé ---------- */
test("la nage : une allure qui change avec la nage ou le bassin ne se dit ni stable, ni en progrès", () => {
  const de = (n, o = {}) => Array.from({ length: n }, (_, k) => nage(100 - k * 10, null, { duree: 44 - k * 0.8, ...o }));
  const melees = de(10).map((l, k) => ({ ...l, details: { ...l.details, extras: { ...l.details.extras, stroke: k % 2 ? "Brasse" : "Crawl" } } }));
  const r = L.analyser("nage", ctx(melees, { sport: "swimming" }));
  assert.ok(Math.abs(r.valeurs.ecart) > r.valeurs.variation, "le jeu d'essai dépasse bien la variation habituelle");
  assert.equal(r.cle, "nage.melange");
  assert.equal(r.etat, "lu");
  assert.equal(L.analyser("nage", ctx(de(10), { sport: "swimming" })).cle, "nage.plus_vite", "une seule nage : la réponse revient");
});
test("meilleurs efforts : la première durée jamais atteinte est nommée, et rien quand elles y sont toutes", () => {
  const de = (efforts, puissance = null) => { const a = sortie(10, { sport: "cycling" }); a.r.efforts = efforts; a.r.puissance = puissance; const d = lot([a]); return (o) => L.analyser("efforts", ctx(d.logs, { ...d, sport: "cycling", ...o })).valeurs; };
  assert.equal(de({ 1: 600, 5: 2800, 30: 15000 })().suivante, 60);
  assert.equal(de({ 1: 600, 60: 30000, 90: 44000 })().suivante, null);
  assert.equal(de({ 1: 600, 60: 30000 }, { 5: 260 })({ options: { mesure: "puissance" } }).suivante, 10, "chaque mesure a sa propre fin");
});
test("deux périodes : le côté où il manque des séances est nommé, pour chaque analyse qui compare", () => {
  const cote = (id, logs, o = {}) => L.analyser(id, ctx(logs, { comparer: true, ...o })).comparaison;
  const fer = (n, de) => Array.from({ length: n }, (_, k) => muscu(de - k * 8, [{ weight: 60 + k, reps: 8 }]));
  assert.equal(cote("force", fer(8, 80), { sport: "muscu_gym" }).manque, "avant");
  assert.equal(cote("force", [...fer(8, 300), ...fer(2, 20)], { sport: "muscu_gym" }).manque, "ici");
  assert.equal(cote("force", [...fer(8, 300), ...fer(8, 80)], { sport: "muscu_gym" }).manque, null);
  const d = lot([5, 15, 25, 35].map((j) => sortie(j)));
  for (const r of Object.values(d.resumes)) Object.assign(r, { efforts: { 5: 1400 }, pente: [[0, 6000, 2100], [4, 1500, 600]] });
  const e = L.analyser("efforts", ctx(d.logs, { ...d, comparer: true }));
  assert.deepEqual([e.comparaison.assez, e.comparaison.manque], [false, "avant"]);
  assert.equal(L.analyser("pente", ctx(d.logs, { ...d, comparer: true })).comparaison.manque, "avant");
  assert.equal(L.analyser("coeur", ctx(d.logs, { ...d, sante: true, comparer: true })).comparaison.manque, "ici");
});
test("deux périodes : sans aucune durée en commun, les efforts ne se comparent pas ; ils ne sont pas « pareils »", () => {
  const avec = (j, puissance) => { const x = sortie(j, { sport: "cycling" }); x.r.efforts = { 5: 3000 }; x.r.puissance = puissance; return x; };
  const d = lot([...[200, 210, 220].map((j) => avec(j, null)), ...[20, 30, 40].map((j) => avec(j, { 5: 250 }))]), lire = (mesure) => L.analyser("efforts", ctx(d.logs, { ...d, sport: "cycling", comparer: true, options: { mesure } })).comparaison;
  assert.deepEqual([lire("vitesse").assez, lire("vitesse").pareil], [true, [5]]);
  assert.deepEqual([lire("puissance").assez, lire("puissance").manque, lire("puissance").pareil], [false, "avant", []]);
});

test("l'exemple d'une analyse fermée est inventé, toujours le même, et n'annonce aucune réponse", () => {
  const fermees = Object.keys(L.ANALYSES).filter((id) => L.ANALYSES[id].acces === "plus");
  assert.deepEqual(fermees, ["coeur", "efforts", "pente", "muscles", "cycle", "jours", "sommeil"]);
  for (const id of [...fermees, "composer"]) for (const sport of ["running", "hiking", "cycling", "kayak", "muscu_gym", "swimming", "bouldering", "football", null]) {
    if (id !== "composer" && !L.pour(sport).includes(id)) continue;
    const r = L.exemple(id, { sport, now: NOW }), nom = `${id}, ${sport}`;
    assert.ok(r.dessin, nom);
    assert.deepEqual([r.exemple, r.id, r.sport, r.n, r.cle, r.etat, r.seances, r.ecartees, r.manque], [true, id, sport, 0, null, "exemple", [], [], null], nom);
    assert.deepEqual(L.exemple(id, { sport, now: NOW }), r, `${nom} : le même à chaque fois`);
    const chiffres = JSON.stringify(r.dessin);
    assert.doesNotMatch(chiffres, /"v":null|"mediane":null|NaN|"id"/, `${nom} : aucune séance à ouvrir`);
  }
  assert.throws(() => L.exemple("inconnue", { now: NOW }), "une analyse sans exemple se voit tout de suite");
});
