// L3 (PRO-02, PRO-03, PRO-12, PRO-13) : les faits derrière l'écran Statistiques. Un seul calcul pour le site et l'application :
// ce module range des nombres déjà définis ailleurs (TitanProgress, TitanQuestions, TitanProgression, TitanProgram, TitanCareer),
// il n'en invente aucun et n'écrit aucune phrase.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "sport-insights", "core/progress", "core/progression", "core/questions", "core/program-grid", "core/career"]) require(`../js/${f}.js`);
globalThis.TitanSports.ensure();
const R = require("../js/core/reponses.js");

const MAINTENANT = new Date(2026, 11, 23, 20); // un mercredi : la semaine en cours commence le lundi 21
const jour = (recul, h = 12) => { const d = new Date(2026, 11, 23, h); d.setDate(d.getDate() - recul); return d.toISOString(); };
let n = 0;
const course = (recul, km, min, plus = {}) => ({ id: `c${n++}`, sport: "running", unit: "km", val: km, date: jour(recul), details: { duration: min, ...plus } });
const muscu = (recul, kg, plus = {}) => ({ id: `m${n++}`, sport: "muscu_gym", unit: "kg", val: 1, date: jour(recul), details: { duration: 60, exercises: [{ name: "Squat", setRows: [{ weight: kg, reps: 5 }, { weight: kg, reps: 5 }] }], ...plus } });
const semaines = (nb, faire) => Array.from({ length: nb }, (_, k) => faire(k * 7 + 1, k)).flat();
const lire = (logs, o = {}) => R.construire(logs, { now: MAINTENANT, ...o });
const de = (r, id) => r.reponses.find((x) => x.id === id);

test("les périodes : semaines jusqu'à six mois, mois au-delà, la tranche en cours en dernier", () => {
  const logs = semaines(60, (r) => course(r, 8, 44));
  assert.deepEqual(["4s", "3m", "6m", "1a"].map((p) => lire(logs, { sport: "running", periode: p }).tranches.length), [4, 12, 26, 12]);
  const trois = lire(logs, { sport: "running", periode: "3m" });
  assert.equal(trois.pas, "semaine");
  assert.equal(trois.tranches.at(-1).enCours, true);
  assert.equal(trois.tranches.at(-1).debut.getDate(), 21);
  assert.equal(lire(logs, { sport: "running", periode: "1a" }).pas, "mois");
  assert.equal(lire(logs, { sport: "running", periode: "tout" }).tranches.length, 14, "de novembre 2025 à décembre 2026");
  assert.equal(lire(logs, { periode: "inconnue" }).periode, "3m");
});

test("course : le volume est une somme de kilomètres par semaine, la tendance est celle des questions", () => {
  // Cinq dernières semaines (dont celle en cours) à 18 km, les sept d'avant à 13.
  const logs = semaines(12, (r, k) => [course(r, k < 5 ? 10 : 7, 55), course(r + 1, k < 5 ? 8 : 6, 44)]);
  const v = de(lire(logs, { sport: "running" }), "volume");
  assert.deepEqual([v.forme, v.mesure], ["barres", "km"]);
  assert.equal(v.valeurs.length, 12);
  assert.equal(v.valeurs.at(-1), 18);
  assert.deepEqual([v.tendance.sens, v.tendance.recent, v.tendance.avant], ["plus", 18, 13]);
  assert.equal(v.moyenne, 18, "le repère pointillé est le nombre de la phrase");
});

test("comparaison : des semaines entières contre autant d'avant, sans celle en cours, et rien d'inventé", () => {
  // Une sortie par semaine depuis 24 semaines : 60 min dans les douze dernières entières, 40 dans les douze d'avant ; plus une ce mercredi.
  const logs = [course(0, 20, 200), ...Array.from({ length: 24 }, (_, k) => course(k * 7 + 3, 10, k < 12 ? 60 : 40))];
  const c = R.comparaison(logs, { now: MAINTENANT });
  assert.deepEqual([c.semaines, c.recent.seances, c.recent.minutes, c.recent.jours], [12, 12, 720, 12], "la sortie de cette semaine ne compte pas");
  assert.deepEqual([c.avant.seances, c.avant.minutes, c.avant.jours], [12, 480, 12]);
  assert.equal(c.debut.getTime(), new Date(2026, 6, 6).getTime(), "24 semaines avant le lundi 21 décembre");
  assert.deepEqual([4, 12, 26], ["4s", "3m", "6m"].map((periode) => R.comparaison([...logs, course(300, 5, 30)], { periode, now: MAINTENANT }).semaines), "les longueurs de « Comparer »");
  assert.equal(R.comparaison(logs, { sport: "muscu_gym", now: MAINTENANT }), null, "un autre sport");
  for (const periode of ["1a", "tout"]) assert.equal(R.comparaison(logs, { periode, now: MAINTENANT }), null, periode);
  assert.equal(R.comparaison(logs.slice(0, 8), { now: MAINTENANT }), null, "un carnet plus jeune que la période d'avant");
  assert.equal(R.comparaison([course(3, 10, 60), course(300, 5, 30)], { now: MAINTENANT }).avant.seances, 0, "après une longue pause, zéro est vrai");
});

test("sans assez de recul, il n'y a pas de tendance mais une moyenne des semaines complètes", () => {
  const v = de(lire([course(1, 5, 30), course(8, 10, 55), course(15, 8, 44)], { sport: "running", periode: "4s" }), "volume");
  assert.equal(v.tendance, null);
  assert.equal(v.moyenne, 9, "les semaines d'avant la première séance ne comptent pas comme des zéros");
});

test("une distance inconnue n'est jamais comptée", () => {
  const logs = [course(1, 5, 30), course(2, 6, 33), course(3, 12, 60, { extras: { distance_unknown: true } })];
  assert.equal(de(lire(logs, { sport: "running" }), "volume").valeurs.at(-1) + de(lire(logs, { sport: "running" }), "volume").valeurs.at(-2), 11);
});

test("course : l'allure ne compare que des sorties comparables, et donne leur fourchette", () => {
  const logs = semaines(10, (r, k) => [course(r, 10, k < 5 ? 54 : 58), course(r + 2, 3, 15)]);
  const a = de(lire(logs, { sport: "running" }), "allure");
  assert.deepEqual([a.forme, a.mesure, a.inverse], ["ligne", "min/km", true]);
  assert.equal(a.valeurs.length, 10, "les 3 km ne se mêlent pas aux 10 km");
  assert.deepEqual([a.de, a.a], [10, 10]);
  assert.equal(a.tendance.sens, "mieux");
  assert.equal(a.tendance.recent, 5.4);
});

test("vélo : une vitesse, plus haut c'est mieux", () => {
  const logs = semaines(8, (r) => ({ ...course(r, 40, 96), sport: "cycling" }));
  const a = de(lire(logs, { sport: "cycling" }), "allure");
  assert.deepEqual([a.mesure, a.inverse], ["km/h", false]);
  assert.equal(a.valeurs.at(-1), 25);
});

test("musculation : la charge de l'exercice le plus fait, puis le volume", () => {
  const logs = semaines(8, (r, k) => muscu(r, k < 4 ? 105 : 100));
  const r = lire(logs, { sport: "muscu_gym" }), c = de(r, "charge");
  assert.deepEqual([c.forme, c.mesure, c.nom], ["ligne", "kg", "Squat"]);
  assert.equal(c.valeurs.at(-1), 105);
  assert.equal(c.tendance.sens, "mieux");
  assert.equal(de(r, "volume").mesure, "kg");
  assert.equal(de(r, "volume").valeurs.at(-1), 1050);
});

test("escalade : la meilleure cotation, dans une seule échelle", () => {
  const c = de(lire([bloc(1, "6C"), bloc(8, "6B"), bloc(15, "6B"), bloc(16, "V4", "V-scale bloc"), bloc(40, "6A")], { sport: "bouldering" }), "cotation");
  assert.equal(c.textes.at(-1), "6C");
  assert.ok(!c.textes.includes("V4"));
});

test("musculation : la tendance est celle de l'exercice nommé, jamais celle d'un autre", () => {
  const exo = (recul, name, kg) => ({ id: `x${n++}`, sport: "muscu_gym", unit: "kg", val: 1, date: jour(recul), details: { duration: 60, exercises: [{ name, setRows: [{ weight: kg, reps: 5 }] }] } });
  // Depuis le début, le développé couché est l'exercice le plus fait ; sur les douze derniers mois, ce sont les squats.
  const anciens = Array.from({ length: 14 }, (_, k) => exo(380 + k * 7, "Développé couché", 60)), recents = [2, 30, 200, 300].map((r, k) => exo(r, "Développé couché", k < 2 ? 70 : 65));
  const squats = Array.from({ length: 10 }, (_, k) => exo(3 + k * 34, "Squat", k < 5 ? 134 : 124));
  const c = de(lire([...anciens, ...recents, ...squats], { sport: "muscu_gym", periode: "tout" }), "charge");
  assert.equal(c.nom, "Développé couché");
  assert.deepEqual([c.tendance.recent, c.tendance.avant], [70, 65]);
});

const bloc = (recul, max, system = "Fontainebleau bloc") => ({ id: `b${n++}`, sport: "bouldering", unit: "min", val: 90, date: jour(recul), details: { duration: 90, extras: { max_done: max, grade_system: system, climbing_discipline: "Bloc" } } });
test("escalade : la meilleure cotation est la plus haute de la période, même si la dernière est plus basse", () => {
  const lue = (...logs) => de(lire(logs, { sport: "bouldering" }), "cotation").tendance;
  const redescendue = lue(bloc(1, "6A"), bloc(50, "7A"), bloc(70, "6A"));
  assert.deepEqual([redescendue.sens, redescendue.recentTexte], ["pareil", "7A"]);
  const pic = lue(bloc(1, "6B"), bloc(50, "7C"), bloc(70, "6A"));
  assert.deepEqual([pic.sens, pic.recentTexte], ["pareil", "7C"]);
  // Une cotation jamais atteinte, dans la seconde moitié de la période : elle monte, contre la meilleure d'avant.
  const montee = lue(bloc(1, "6B"), bloc(10, "7A"), bloc(60, "6A"), bloc(70, "6B"));
  assert.deepEqual([montee.sens, montee.recentTexte, montee.avantTexte], ["mieux", "7A", "6B"]);
});

test("une première semaine : pas de moyenne inventée, et rien qui ressemble à zéro", () => {
  const v = de(lire([course(0, 5, 30), course(1, 6, 33), course(2, 7, 40)], { sport: "running" }), "volume");
  assert.equal(v.moyenne, null);
  assert.equal(v.valeurs.at(-1), 18, "le total de la semaine en cours est là");
});

test("deux moyennes qui s'arrondissent au même kilomètre gardent leur décimale", () => {
  const logs = semaines(12, (r, k) => course(r, k < 5 ? 5.4 : 4.6, 30));
  const { tendance } = de(lire(logs, { sport: "running" }), "volume");
  assert.deepEqual([tendance.sens, tendance.recent, tendance.avant], ["plus", 5.4, 4.6]);
});

test("tous les sports : régularité, temps par sport, programme", () => {
  const logs = semaines(12, (r, k) => (k === 3 ? [] : [course(r, 8, 44), muscu(r + 1, 100)]));
  const r = lire(logs);
  assert.deepEqual(r.reponses.map((x) => [x.id, x.forme]), [["regularite", "crete"], ["temps", "parts"], ["programme", "programme"]]);
  assert.deepEqual([de(r, "regularite").actives, de(r, "regularite").sur], [11, 12]);
  assert.deepEqual(de(r, "temps").parts.map((p) => [p.sport, p.minutes]), [["muscu_gym", 660], ["running", 484]]);
  assert.deepEqual(de(r, "programme").lignes.map((l) => [l.sport, l.actives, l.sur]), [["muscu_gym", 11, 12], ["running", 11, 12]]);
});

test("un sport : trois réponses au plus, le programme ferme la vue et nomme l'autre sport le plus tenu", () => {
  const logs = semaines(12, (r, k) => [course(r, 10, 55), ...(k % 2 ? [] : [muscu(r + 1, 100)])]);
  const r = lire(logs, { sport: "running" });
  assert.deepEqual(r.reponses.map((x) => x.id), ["volume", "allure", "programme"]);
  assert.deepEqual([de(r, "programme").autre.sport, de(r, "programme").autre.actives], ["muscu_gym", 6]);
});

test("les totaux ne comptent que la période et le sport choisis", () => {
  const logs = [course(1, 10, 55, { elevation: 120 }), course(8, 15.8, 90), course(200, 21.1, 120), muscu(2, 100)];
  const t = lire(logs, { sport: "running" }).totaux;
  assert.deepEqual([t.seances, t.minutes, t.km, t.denivele, t.plusLongue], [2, 145, 25.8, 120, 15.8]);
  assert.equal(lire(logs, { sport: "running", periode: "tout" }).totaux.seances, 3);
});

test("trop peu de séances : combien il en manque, et aucune courbe", () => {
  const vide = lire([], { sport: "running" });
  assert.deepEqual([vide.manque, vide.reponses.length], [3, 0]);
  assert.deepEqual(lire([course(1, 8, 44), course(4, 8, 50)], { sport: "running" }).premieres.map((x) => x.minutes), [50, 44], "la plus ancienne d'abord");
  assert.equal(lire([course(1, 8, 44), course(4, 8, 44)], { sport: "running" }).manque, 1);
  const ancien = lire(semaines(5, (r) => course(r + 100, 8, 44)), { sport: "running", periode: "4s" });
  assert.deepEqual([ancien.manque, ancien.periodeVide], [0, true], "le carnet n'est pas vide : seule la période l'est");
});

test("les sports proposés : ceux du carnet, le plus pratiqué d'abord ; une séance archivée ne compte pas", () => {
  const logs = [course(1, 8, 44), course(3, 8, 44), muscu(2, 100), { ...muscu(5, 100), sport: "yoga", archived_at: jour(1) }];
  assert.deepEqual(R.sports(logs, MAINTENANT).map((s) => s.sport), ["running", "muscu_gym"]);
});

test("un sport sorti du catalogue reste dans le filtre de Progrès, avec son nom, tant que le carnet le connaît", () => {
  const logs = [course(1, 8, 44), { ...muscu(2, 100), sport: "vieux_sport" }, { ...muscu(3, 100), sport: "vieux_sport" }];
  assert.deepEqual(R.sports(logs, MAINTENANT).map((s) => [s.sport, s.nom, s.seances]), [["vieux_sport", "vieux sport", 2], ["running", "Course à pied", 1]]);
});

test("le module ne modifie pas le carnet et rend le même résultat deux fois", () => {
  const logs = semaines(12, (r) => [course(r, 8, 44), muscu(r + 1, 100)]), avant = JSON.stringify(logs);
  assert.deepEqual(lire(logs), lire(logs));
  assert.equal(JSON.stringify(logs), avant);
});

/* ---------- Records ---------- */
const recordsDe = (logs, sport = "running") => R.records(logs, { sport, now: MAINTENANT });
const reussite = (recul, max) => ({ id: `b${n++}`, sport: "bouldering", unit: "min", val: 90, date: jour(recul), details: { duration: 90, extras: { climbing_discipline: "Bloc", location: "Salle", grade_system: "Fontainebleau bloc", attempts: 10, successful_routes: 6, max_done: max } } });

test("PRO-25 : chaque record porte sa valeur, celle d'avant et le gain, toujours strictement positif", () => {
  const r = recordsDe([course(200, 5, 27), course(120, 5, 26), course(60, 5, 26), course(30, 5, 26.5), course(10, 5, 25.5), course(5, 14.2, 80), course(2, 15.8, 90)]);
  const cinq = r.liste.find((x) => x.id === "time:running:5");
  assert.deepEqual([cinq.valeur, cinq.avant.valeur, cinq.gain], [25.5, 26, 0.5]);
  assert.equal(cinq.avant.date.getTime(), new Date(jour(120)).getTime(), "l'ancien record date de sa première fois, pas de la séance qui l'a égalé");
  assert.deepEqual(cinq.suite.map((s) => s.valeur), [27, 26, 25.5]);
  assert.ok(r.liste.every((x) => x.gain === null || x.gain > 0));
  const loin = r.liste.find((x) => x.id === "distance:running");
  assert.deepEqual([loin.valeur, loin.avant.valeur, loin.gain], [15.8, 14.2, 1.6]);
});

test("PRO-24 : égaler une marque ne la rajeunit pas ; sa date et sa séance sont celles du jour où elle est tombée", () => {
  const logs = [course(0, 15.8, 91), course(60, 15.8, 90), course(20, 5, 25.5), course(30, 5, 26), course(200, 14.2, 80)]; // comme le carnet : la plus récente d'abord
  const r = recordsDe(logs), loin = r.liste.find((x) => x.id === "distance:running");
  assert.equal(loin.date.getTime(), new Date(jour(60)).getTime());
  assert.equal(loin.log.id, logs[1].id);
  assert.equal(r.dernier.id, "time:running:5", "la séance d'aujourd'hui n'a rien battu");
});

test("PRO-24 et PRO-11 : le dernier record est le plus récent qui en bat un autre, jamais une première fois ni la durée seule", () => {
  assert.equal(recordsDe([course(60, 5, 27), course(20, 5, 26), course(3, 8, 44)]).dernier.id, "distance:running");
  assert.equal(recordsDe([course(20, 5, 26)]).dernier, null);
  const durees = recordsDe([course(20, 9, 50), course(3, 8, 70)]);
  assert.equal(durees.liste.find((x) => x.kind === "duration").gain, 20);
  assert.equal(durees.dernier, null);
});

test("PRO-11 : un progrès qui s'écrit comme l'ancien n'est pas un nouveau record, donc jamais « −0 s »", () => {
  const cinq = recordsDe([course(40, 5, 25), course(20, 5, 24.7), course(5, 5, 24.698)]).liste.find((r) => r.km === 5);
  assert.deepEqual([cinq.valeur, cinq.suite.length, cinq.date.getTime()], [24.698, 2, new Date(jour(20)).getTime()]);
  assert.equal(Math.round(cinq.gain * 60), 18);
  const loin = recordsDe([course(40, 9, 50), course(20, 11.3, 66), course(5, 11.31, 66)]).liste.find((r) => r.kind === "distance");
  assert.deepEqual([loin.suite.length, loin.date.getTime()], [2, new Date(jour(20)).getTime()]);
});

test("le signe d'une rangée et la fiche suivent la même règle : ni une première distance, ni la durée", () => {
  const ids = (logs, sport = "running") => R.marques(logs, { sport, now: MAINTENANT }).map((r) => r.id);
  assert.deepEqual(ids([course(9, 8, 50)]), [], "une première séance n'a rien battu");
  assert.deepEqual(ids([course(20, 8, 50), course(9, 8, 75)]), [], "la durée ne se fête pas");
  assert.deepEqual(ids([course(20, 8, 50), course(9, 9, 55)]), ["distance:running"]);
  assert.deepEqual(ids([course(20, 5, 26)]), ["time:running:5"], "un premier temps sur une distance reste une marque");
  assert.deepEqual(ids([muscu(3, 80)], "muscu_gym").length, 1);
});

// F39 (changé exprès) : une distance jamais courue ne prend plus une ligne vide ; une boucle à soi garde sa page, sans rangée dans Records.
test("PRO-26 : 5 km et 10 km en premier quand ils sont courus ; aucune ligne vide, aucune distance que personne ne connaît", () => {
  const r = recordsDe([course(20, 5, 26), course(9, 1, 4.5), course(3, 15.8, 90)]);
  assert.deepEqual(r.liste.map((x) => x.id), ["time:running:5", "time:running:1", "distance:running", "duration:running"]);
  assert.ok(r.liste.every((x) => x.valeur !== null));
  const boucle = recordsDe([course(40, 12.2, 66), course(30, 12.2, 65), course(20, 12.2, 64), course(10, 12.2, 63), course(200, 14, 80)]);
  const sienne = boucle.liste.find((x) => x.km === 12.2);
  assert.ok(sienne?.avant, "elle est toujours lue, avec ce qu'elle a battu");
  assert.ok(!boucle.connues.includes(sienne)); assert.equal(boucle.dernier, null);
  assert.deepEqual(boucle.connues.map((x) => x.kind), ["distance", "duration"]);
});

test("F39 : un mètre de dénivelé de plus reste une rangée, il ne passe pas en grand", () => {
  const monte = (recul, m) => { const l = course(recul, 8, 50); l.details.elevation = m; return l; };
  const r = recordsDe([monte(20, 138), monte(3, 139)]);
  assert.equal(r.connues.find((x) => x.kind === "elevation").gain, 1); assert.equal(r.dernier, null);
});

test("records de force et d'escalade : le gain d'une charge est un nombre, une cotation se compare dans son échelle", () => {
  const f = recordsDe([muscu(30, 80), muscu(10, 82.5), muscu(3, 80)], "muscu_gym");
  const squat = f.liste.find((x) => x.kind === "strength");
  assert.deepEqual([squat.nom, squat.valeur, squat.gain], ["Squat", 82.5, 2.5]);
  assert.equal(f.dernier.id, squat.id);
  const g = recordsDe([reussite(40, "6B"), reussite(20, "6A+"), reussite(5, "6C")], "bouldering").liste.find((x) => x.kind === "climbing");
  assert.deepEqual([g.valeur, g.avant.valeur, g.gain], ["6C", "6B", null]);
  assert.deepEqual(g.suite.map((s) => s.valeur), ["6B", "6C"]);
});

test("les records suivent les mêmes règles que le module des records, en une seule lecture du carnet", () => {
  const logs = semaines(40, (r, k) => [course(r, [5, 8, 10, 12][k % 4], 60 - (k % 7)), muscu(r + 2, 60 + (k % 9))]);
  for (const sport of ["running", "muscu_gym"]) {
    const attendus = globalThis.TitanInsights.records(logs, sport, MAINTENANT.getTime());
    const lus = recordsDe(logs, sport).liste.filter((x) => x.valeur !== null);
    assert.deepEqual(new Map(lus.map((x) => [x.id, x.valeur])), new Map(attendus.map((x) => [x.id, x.value])));
  }
  assert.deepEqual(recordsDe([{ ...course(3, 50, 200), archived_at: jour(1) }, course(-3, 40, 200)]).liste, [], "archivée ou à venir : pas un record");
});

/* ---------- Une séance face aux siennes ---------- */
const face = (derniere, avant) => R.seance(derniere, [...avant, derniere]);

test("PRO-17 : la meilleure depuis une date, quand elle bat au moins trois séances comparables d'affilée", () => {
  const avant = [course(100, 10, 50), course(60, 10, 56), course(40, 10, 57), course(20, 10, 55)];
  const r = face(course(1, 10, 53), avant);
  assert.deepEqual([r.id, r.sur, r.depuis.getTime(), r.toutes], ["meilleure", 3, new Date(jour(100)).getTime(), false]);
  const toujours = face(course(1, 10, 49), avant);
  assert.deepEqual([toujours.id, toujours.sur, toujours.toutes], ["meilleure", 4, true]);
});

test("PRO-17 et PRO-18 : plus vite que ses dernières, pareil, ou rien : jamais un mot sur ce qui recule", () => {
  const avant = [course(60, 10, 55), course(40, 10, 56), course(20, 10, 52)];
  const mieux = face(course(1, 10, 54), avant);
  assert.deepEqual([mieux.id, mieux.sens, mieux.sur], ["pareil", "pareil", 3]);
  const vite = face(course(1, 10, 52.5), avant);
  assert.deepEqual([vite.id, vite.sur, vite.ecart, vite.unite], ["mieux", 3, 0.25, "min/km"]);
  assert.equal(face(course(1, 10, 60), avant), null, "une allure plus lente se montre, elle ne se commente pas");
  assert.equal(face(course(1, 10, 50), [course(9, 3, 15)]), null, "rien de comparable, rien à dire");
  assert.equal(face({ ...course(1, 10, 50), details: {} }, avant), null, "sans durée, aucune allure");
});

test("force et escalade : la charge gagnée sur la séance d'avant, la cotation jamais atteinte", () => {
  const f = face(muscu(1, 82.5), [muscu(8, 80)]);
  assert.deepEqual([f.id, f.nom, f.ecart, f.unite], ["charge", "Squat", 2.5, "kg"]);
  assert.equal(face(muscu(1, 75), [muscu(8, 80)]), null);
  const g = face(reussite(1, "6C"), [reussite(9, "6B"), reussite(16, "6A")]);
  assert.deepEqual([g.id, g.valeur, g.avant], ["cotation", "6C", "6B"]);
  assert.equal(face(reussite(1, "6A"), [reussite(9, "6B"), reussite(16, "6A")]), null);
});

/* ---------- Les autres mesures ---------- */
test("les autres mesures : seulement celles qui ont une valeur, avec les sommes du module Carrière", () => {
  const logs = semaines(10, (r) => [course(r, 8, 44, { elevation: 120, bio: { rpe: 5 } }), muscu(r + 2, 80)]);
  assert.deepEqual(R.mesures(logs, { sport: null, periode: "3m", now: MAINTENANT }), ["seances", "temps", "distance", "denivele", "charge", "series"]);
  assert.deepEqual(R.mesures(logs, { sport: "muscu_gym", periode: "3m", now: MAINTENANT }), ["seances", "temps", "series"]);
  const tout = (id) => R.mesure(logs, id, { sport: null, periode: "3m", now: MAINTENANT });
  const c = globalThis.TitanCareer.build(logs, { now: MAINTENANT, range: "all" });
  const total = (m) => m.valeurs.reduce((a, b) => a + b, 0);
  assert.equal(total(tout("denivele")), c.elevation.meters);
  assert.equal(total(tout("series")), c.strength.sets);
  assert.equal(total(tout("seances")), 20);
  assert.equal(tout("charge").valeurs.at(-1), 44 * 5);
  assert.deepEqual([tout("denivele").forme, tout("denivele").mesure, tout("denivele").tranches.length], ["barres", "m", 12]);
  assert.equal(R.mesure(logs, "inconnue", {}), null);
});

test("PRO-03 : une sortie longue ne fait pas disparaître la courbe d'allure des sorties habituelles", () => {
  const logs = [course(3, 15.8, 88), course(10, 10, 52), course(17, 10, 55), course(24, 10, 56), course(31, 10, 57), course(38, 5, 27)];
  const a = de(lire(logs, { sport: "running" }), "allure");
  assert.deepEqual([a.valeurs.length, a.de, a.a, a.valeurs.at(-1)], [4, 10, 10, 5.2]);
  // La dernière sortie reste le repère dès qu'elle ressemble à deux autres.
  const b = de(lire([course(1, 5, 26), course(8, 5, 27), course(12, 5.2, 28), ...logs.slice(1, 5).map((l) => ({ ...l, id: `${l.id}b` }))], { sport: "running" }), "allure");
  assert.deepEqual([b.valeurs.length, b.de, b.a], [3, 5, 5.2]);
});

test("un carnet jeune : la régularité compte depuis la première séance, pas avant", () => {
  const logs = [1, 3, 8, 22].map((r) => course(r, 8, 44)); // quatre semaines, dont une vide
  for (const periode of ["3m", "6m"]) {
    const r = lire(logs, { periode });
    assert.deepEqual([de(r, "regularite").actives, de(r, "regularite").sur], [3, 4], periode);
    assert.deepEqual([de(r, "programme").lignes[0].actives, de(r, "programme").lignes[0].sur], [3, 4], periode);
  }
  assert.equal(de(lire(logs, { periode: "1a" }), "regularite").sur, 1, "les mois d'avant le carnet ne sont pas des mois manqués");
});

test("au-delà de six mois, le programme dit qu'il ne lit que les dernières semaines", () => {
  const logs = semaines(60, (r) => course(r, 8, 44));
  assert.deepEqual(["3m", "6m", "1a", "tout"].map((periode) => de(lire(logs, { periode }), "programme").dernieres), [false, false, true, true]);
  assert.equal(de(lire(logs, { periode: "1a" }), "programme").lignes[0].sur, 26);
});

test("les durées estimées sont comptées à part ; le temps de sport est la même somme partout", () => {
  const sans = (recul) => ({ ...course(recul, 10, 60), details: {} }), logs = [course(1, 10, 60), sans(8), sans(9), course(15, 10, 60)];
  const r = lire(logs, { sport: "running" }), attendu = globalThis.TitanProgress.minutesOf(sans(1)).minutes * 2;
  assert.ok(attendu > 0);
  assert.equal(r.estimees, Math.round(attendu));
  assert.equal(r.totaux.minutes, Math.round(120 + attendu));
  assert.equal(r.totaux.plusLongTemps, 60, "une estimation n'est jamais la plus longue");
  assert.equal(R.mesure(logs, "temps", { now: MAINTENANT }).estimees, Math.round(attendu));
  assert.equal(R.mesure(logs, "distance", { now: MAINTENANT }).estimees, 0);
  assert.equal(lire([course(1, 10, 60), course(2, 10, 60), course(3, 9, 50)]).estimees, 0);
  assert.equal(lire([sans(1), sans(2)]).estimees, Math.round(attendu), "avant la première courbe aussi");
});
