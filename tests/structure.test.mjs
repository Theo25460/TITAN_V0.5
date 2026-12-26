// N2 : la séance structurée (js/core/structure.js). Une cible reste une cible ; ce qui est fait se lit à part ; une séance combinée ne se
// compte jamais deux fois ; une ancienne séance se lit « réalisé sans plan ». Mêmes cas dans l'application et sur le serveur.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const S = require("../js/core/structure.js");
const cas = JSON.parse(readFileSync(new URL("./fixtures/seance-structuree.json", import.meta.url), "utf8"));
const copie = (v) => JSON.parse(JSON.stringify(v));

test("les cas communs : ce que le serveur accepte, le module l'accepte aussi, et rien d'autre", () => {
  for (const { nom, s } of cas.valides) assert.equal(S.valide(s), true, nom);
  for (const { nom, s } of cas.refuses) assert.equal(S.valide(s), false, nom);
});

test("nettoyer ne change pas une structure juste, et rend toujours une structure juste ou rien", () => {
  for (const { nom, s } of cas.valides) assert.deepEqual(S.nettoyer(copie(s)), s, nom);
  for (const { nom, s } of cas.refuses) { const n = S.nettoyer(copie(s)); assert.ok(n === null || S.valide(n), nom); }
  const sale = { v: 1, x: 1, parts: [{ sport: "muscu_gym", note: "x", blocks: [{ name: "  Squat \n lourd ", rest: 90.4, sets: [{ plan: { reps: "6", kg: "82,5" }, done: { reps: 0, kg: 80 } }, {}] }, { name: "", sets: [{ plan: { reps: 3 } }] }] }, { sport: "??" }] };
  assert.deepEqual(S.nettoyer(sale), { v: 1, parts: [{ sport: "muscu_gym", blocks: [{ name: "Squat lourd", rest: 90, sets: [{ plan: { reps: 6, kg: 82.5 } }] }] }] });
});

test("une structure trop grande est refusée des deux côtés", () => {
  const serie = { plan: { reps: 5, kg: 50 } }, bloc = (n) => ({ name: `Exercice ${n}`, sets: Array.from({ length: 30 }, () => ({ ...serie })) });
  assert.equal(S.valide({ v: 1, parts: [{ sport: "muscu_gym", blocks: Array.from({ length: 10 }, (_, n) => bloc(n)) }] }), true, "300 séries");
  assert.equal(S.valide({ v: 1, parts: [{ sport: "muscu_gym", blocks: Array.from({ length: 11 }, (_, n) => bloc(n)) }] }), false, "330 séries");
  assert.equal(S.valide({ v: 1, parts: Array.from({ length: 13 }, () => ({ sport: "running", plan: { min: 5 } })) }), false, "13 parties");
});

const seance = (plus = {}) => ({ sport: "muscu_gym", val: 1320, unit: "kg", details: { duration: 50, exercises: [{ name: "Squat", variant: "", kind: "weighted", setRows: [{ weight: 60, reps: 8, rir: null }, { weight: 60, reps: 8, rir: 1 }, { weight: 60, reps: 6, rir: 0 }] }] }, ...plus });

test("une ancienne séance se lit « réalisé sans plan »", () => {
  const lue = S.lire(seance());
  assert.deepEqual(lue.parts, [{ sport: "muscu_gym", done: { min: 50 }, blocks: [{ name: "Squat", kind: "weighted", sets: [{ done: { reps: 8, kg: 60 } }, { done: { reps: 8, kg: 60, rir: 1 } }, { done: { reps: 6, kg: 60, rir: 0 } }] }] }]);
  assert.equal(S.aUnPlan(lue), false);
  assert.deepEqual(S.lire({ sport: "running", val: 8.2, unit: "km", details: { duration: 45 } }).parts, [{ sport: "running", done: { min: 45, km: 8.2 } }]);
  assert.deepEqual(S.lire({ sport: "swimming", val: 1500, unit: "m", details: { duration: 30 } }).parts, [{ sport: "swimming", done: { min: 30, m: 1500 } }]);
});

test("exemple d'Astra : 3 × 8 à 60 kg prévus, 8, 8 et 6 faits, soit 22 répétitions et 1 320 kg", () => {
  const plan = { v: 1, parts: [{ sport: "muscu_gym", blocks: [{ ex: "squat", name: "Squat", rest: 120, sets: [1, 2, 3].map(() => ({ plan: { reps: 8, kg: 60 } })) }] }] };
  assert.deepEqual(S.bilan(plan), { prevues: 3, faites: 0, reps: 0, kilos: 0, repsPrevues: 24, kilosPrevus: 1440 }, "une cible n'est jamais comptée comme faite");
  const log = seance(); log.details.structure = plan;
  assert.deepEqual(S.bilan(S.lire(log)), { prevues: 3, faites: 3, reps: 22, kilos: 1320, repsPrevues: 24, kilosPrevus: 1440 });
});

test("une correction de la séance se voit : le fait vient des exercices, le prévu de la structure", () => {
  const log = seance();
  log.details.structure = { v: 1, parts: [{ sport: "muscu_gym", blocks: [{ name: "Squat", sets: [{ plan: { reps: 8, kg: 60 }, done: { reps: 1, kg: 1 } }, { plan: { reps: 8, kg: 60 } }] }, { name: "Fentes", sets: [{ plan: { reps: 10 }, done: { reps: 10 } }] }] }] };
  const [squat, fentes] = S.lire(log).parts[0].blocks;
  assert.deepEqual(squat.sets.map((s) => [s.plan?.reps, s.done?.reps]), [[8, 8], [8, 8], [undefined, 6]], "une série de plus se garde, sans plan");
  assert.deepEqual(fentes.sets, [{ plan: { reps: 10 } }], "un exercice retiré à la correction redevient prévu, non fait");
  log.details.exercises.push({ name: "Mollets", variant: "", kind: "weighted", setRows: [{ weight: 40, reps: 15 }] });
  assert.deepEqual(S.lire(log).parts[0].blocks[2], { name: "Mollets", kind: "weighted", sets: [{ done: { reps: 15, kg: 40 } }] }, "un exercice ajouté");
});

test("de la structure à la saisie : les cibles sont là, rien n'est rempli", () => {
  const saisie = S.versSaisie(cas.valides[1].s.parts[0]);
  assert.equal(saisie.length, 1);
  assert.deepEqual(saisie[0].sets.map((s) => [s.weight, s.reps, s.rir, s.seconds]), [["", "", "", ""], ["", "", "", ""], ["", "", "", ""]]);
  assert.deepEqual(saisie[0].sets[2].prevu, { reps: 8, kg: 60, rir: 2 });
  assert.equal(saisie[0].repos, 120);
  assert.equal(saisie[0].ex, "squat");
});

test("de la saisie à la structure : prévu et fait côte à côte, série sautée comprise", () => {
  const exercices = [{ name: "Presse", variant: "", kind: "weighted", ex: "presse-a-cuisses", remplace: "Squat", repos: 90, sets: [
    { weight: "82,5", reps: "6", rir: "", seconds: "", prevu: { reps: 6, kg: 80 } }, { weight: "", reps: "", rir: "", seconds: "", prevu: { reps: 6, kg: 80 } }, { weight: "60", reps: "12", rir: "1", seconds: "" }] },
  { name: "Gainage", variant: "", kind: "hold", sets: [{ weight: "", reps: "", rir: "", seconds: "40" }] }];
  assert.deepEqual(S.deSaisie({ sport: "muscu_gym", exercices, origine: "7d444840-9dc0-41d1-b245-5ffdce74fad2" }), {
    v: 1, from: "7d444840-9dc0-41d1-b245-5ffdce74fad2", parts: [{ sport: "muscu_gym", blocks: [
      { ex: "presse-a-cuisses", name: "Presse", kind: "weighted", rest: 90, swap: "Squat", sets: [{ plan: { reps: 6, kg: 80 }, done: { reps: 6, kg: 82.5 } }, { plan: { reps: 6, kg: 80 } }, { done: { reps: 12, kg: 60, rir: 1 } }] },
      { name: "Gainage", kind: "hold", sets: [{ done: { s: 40 } }] }] }],
  });
  assert.equal(S.deSaisie({ sport: "muscu_gym", exercices: [exercices[1]] }), null, "sans plan et sans autre partie, il n'y a rien à garder : la séance se lit déjà");
});

test("un modèle ne garde que des cibles ; refaire une séance reprend sa structure, jamais son ressenti", () => {
  const log = seance(); log.details.bio = { rpe: 8 };
  const m = S.enModele(S.lire(log));
  assert.deepEqual(m.parts, [{ sport: "muscu_gym", plan: { min: 50 }, blocks: [{ name: "Squat", kind: "weighted", sets: [{ plan: { reps: 8, kg: 60 } }, { plan: { reps: 8, kg: 60, rir: 1 } }, { plan: { reps: 6, kg: 60, rir: 0 } }] }] }]);
  assert.doesNotMatch(JSON.stringify(m), /done|rpe|from/);
  const mixte = { v: 1, parts: [{ sport: "muscu_gym", blocks: [{ name: "Presse", swap: "Squat", sets: [{ plan: { reps: 6, kg: 80 }, done: { reps: 6, kg: 90 } }] }] }] };
  assert.deepEqual(S.enModele(mixte).parts[0].blocks[0], { name: "Presse", sets: [{ plan: { reps: 6, kg: 80 } }] }, "le prévu passe avant le fait");
});

const triathlon = () => ({ id: "t1", sport: "triathlon", val: 51.7, unit: "km", date: "2026-12-20T08:00:00Z", details: { duration: 155, structure: copie(cas.valides[3].s) } });

test("une séance combinée : une ligne, une journée, et chaque partie dans son sport", () => {
  const parties = S.enSeances(triathlon());
  assert.deepEqual(parties.map((p) => [p.sport, p.val, p.unit, p.details.duration]), [["swimming", 1500, "m", 31.5], ["cycling_road", 40.2, "km", 72], ["running", 10, "km", 48]]);
  assert.ok(parties.every((p) => p.partieDe === "t1" && p.date === "2026-12-20T08:00:00Z" && !p.details.structure));
  const course = { id: "c1", sport: "running", val: 8, unit: "km", details: { duration: 40 } };
  assert.deepEqual(S.duSport([triathlon(), course], "running").map((l) => l.val), [10, 8]);
  assert.deepEqual(S.duSport([triathlon(), course], "triathlon").map((l) => l.id), ["t1"], "l'épreuve garde sa propre ligne");
  assert.deepEqual(S.duSport([triathlon(), course], "").map((l) => l.id), ["t1", "c1"], "tous sports : jamais le parent et ses parties");
  assert.equal(S.estCombinee(triathlon()), true);
  assert.equal(S.estCombinee(seance()), false);
});

test("les exercices d'une partie de force suivent leur partie", () => {
  const log = { id: "b", sport: "running", val: 65, unit: "min", details: { duration: 65, exercises: [{ name: "Squat", kind: "weighted", setRows: [{ weight: 60, reps: 8 }] }],
    structure: { v: 1, parts: [{ sport: "running", done: { min: 40, km: 7.5 } }, { sport: "muscu_gym", done: { min: 25 }, blocks: [{ name: "Squat", sets: [{ done: { reps: 8, kg: 60 } }] }] }] } } };
  const [course, muscu] = S.enSeances(log);
  assert.deepEqual([course.val, course.unit, course.details.exercises], [7.5, "km", undefined]);
  assert.deepEqual([muscu.val, muscu.unit, muscu.details.exercises.length], [25, "min", 1]);
  // La même séance corrigée : le fait vient toujours des exercices.
  log.details.exercises[0].setRows[0].reps = 10;
  assert.equal(S.lire(log).parts[1].blocks[0].sets[0].done.reps, 10);
});

test("le total d'une séance combinée se propose à partir de ses parties, transitions comprises", () => {
  assert.deepEqual(S.total(cas.valides[3].s.parts), { min: 155, km: 51.7 });
  assert.deepEqual(S.total([{ sport: "running", done: { min: 30 } }, { sport: "muscu_gym", done: { min: 20 } }]), { min: 50, km: 0 });
});

test("ce qu'une partie prévoit se dit en peu de nombres", () => {
  assert.deepEqual(S.groupes(cas.valides[1].s.parts[0].blocks[0]), [{ n: 3, plan: { reps: 8, kg: 60 } }], "la réserve ne fait pas un groupe à part");
  assert.deepEqual(S.groupes({ name: "x", sets: [{ plan: { reps: 8, kg: 60 } }, { plan: { reps: 6, kg: 70 } }, { plan: { reps: 6, kg: 70 } }] }), [{ n: 1, plan: { reps: 8, kg: 60 } }, { n: 2, plan: { reps: 6, kg: 70 } }]);
  assert.deepEqual(S.compter(cas.valides[1].s), { parties: 1, exercices: 1, series: 3, min: 0 });
});

test("les parties disent l'épreuve ; sinon la séance porte le premier sport et se compte en minutes", () => {
  const p = (sport, done) => ({ sport, done }), epreuves = { triathlon: "swimming transition cycling_road transition running", duathlon: "running cycling transition trail", aquathlon: "open_water_swimming running", swimrun: "running swimming running swimming running" };
  for (const [nom, suite] of Object.entries(epreuves)) assert.equal(S.epreuve(suite.split(" ").map((x) => p(x))), nom);
  assert.equal(S.epreuve([p("cycling"), p("running")]), "", "un enchaînement n'est pas une épreuve");
  assert.equal(S.epreuve([p("running"), p("muscu_gym")]), "");
  assert.deepEqual(S.composer(cas.valides[3].s.parts), { sport: "triathlon", val: 51.7, unit: "km", minutes: 155, extras: { run_km: 10, bike_km: 40.2, swim_m: 1500, transitions_s: 210 } });
  assert.deepEqual(S.composer([p("running", { min: 40, km: 7.5 }), p("muscu_gym", { min: 25 })]), { sport: "running", val: 65, unit: "min", minutes: 65, extras: {} }, "ni allure ni distance fausses pour l'ensemble");
  assert.equal(S.composer([p("transition", { min: 1 }), p("yoga", { min: 20 }), p("running", { min: 30, km: 5 })]).sport, "yoga");
  assert.deepEqual(S.composer([p("running", { min: 40 }), p("cycling", { min: 60 })], "adventure_racing"), { sport: "adventure_racing", val: 100, unit: "min", minutes: 100, extras: {} }, "une épreuve choisie reste, même sans distance");
  assert.equal(S.composer([p("cycling", { min: 60, km: 30 }), p("running", { min: 20, km: 4 })], "triathlon").sport, "triathlon");
});

test("les sports d'une séance, une fois chacun et sans les transitions", () => {
  assert.deepEqual(S.sportsDe(triathlon()), ["swimming", "cycling_road", "running"]);
  assert.deepEqual(S.sportsDe(seance()), ["muscu_gym"]);
});

test("une série sautée ne décale pas les suivantes : la troisième faite reste en face de sa cible", () => {
  const cible = (reps) => ({ plan: { reps, kg: 60 } }), fait = (reps) => ({ weight: 60, reps });
  const log = { sport: "muscu_gym", details: { exercises: [{ name: "Squat", kind: "weighted", setRows: [fait(8), fait(4)] }],
    structure: { v: 1, parts: [{ sport: "muscu_gym", blocks: [{ name: "Squat", sets: [{ ...cible(8), done: { reps: 8, kg: 60 } }, cible(6), { ...cible(4), done: { reps: 4, kg: 60 } }] }] }] } } };
  const dites = (l) => S.lire(l).parts[0].blocks[0].sets.map((x) => [x.plan?.reps, x.done?.reps]);
  assert.deepEqual(dites(log), [[8, 8], [6, undefined], [4, 4]]);
  log.details.exercises[0].setRows = [fait(8), fait(5)];
  assert.deepEqual(dites(log), [[8, 8], [6, undefined], [4, 5]], "corrigée, elle garde sa place");
  log.details.exercises[0].setRows = [fait(8), fait(6), fait(4)];
  assert.deepEqual(dites(log), [[8, 8], [6, 6], [4, 4]], "une série ajoutée par une correction : plus aucune place à retrouver, l'ordre décide");
});

test("deux exercices du même nom : le fait va à celui qui a été fait", () => {
  const bloc = (done) => ({ name: "Pompes", kind: "bodyweight", sets: [{ plan: { reps: 20 }, ...(done ? { done: { reps: 20 } } : {}) }] }), pompes = { name: "Pompes", kind: "bodyweight", setRows: [{ weight: 0, reps: 20 }] };
  const log = (exercises, a, b) => ({ id: "p", sport: "hiit", val: 40, unit: "min", details: { duration: 40, exercises, structure: { v: 1, parts: [{ sport: "hiit", done: { min: 20 }, blocks: [bloc(a)] }, { sport: "bodyweight", done: { min: 20 }, blocks: [bloc(b)] }] } } });
  const ou = (l) => S.enSeances(l).map((p) => p.details.exercises?.length || 0);
  assert.deepEqual(ou(log([pompes], false, true)), [0, 1]);
  assert.deepEqual(ou(log([pompes], true, false)), [1, 0]);
  assert.deepEqual(ou(log([pompes, pompes], true, true)), [1, 1]);
  assert.deepEqual(S.lire(log([pompes], false, true)).parts.map((p) => p.blocks[0].sets[0].done?.reps), [undefined, 20]);
});

test("une épreuve réduite à un sport garde sa cible et ses efforts ; sans cible, il n'y a rien à garder", () => {
  const seule = { sport: "swimming", plan: { m: 1500 }, done: { min: 30, m: 1500 }, efforts: [{ name: "8 × 50 m", kind: "effort", sets: [{ plan: { m: 50 } }] }] };
  const s = S.deSaisie({ sport: "triathlon", parties: [seule] });
  assert.deepEqual(s.parts.map((p) => [p.sport, p.plan, p.done, p.blocks.length]), [["swimming", { m: 1500 }, { min: 30, m: 1500 }, 1]]);
  assert.ok(S.valide(s));
  assert.equal(S.deSaisie({ sport: "triathlon", parties: [{ sport: "swimming", done: { min: 30, m: 1500 } }] }), null);
  assert.equal(S.deSaisie({ sport: "triathlon", parties: [] }), null);
});

test("un total corrigé après coup vaut aussi pour les analyses : chaque sport en garde sa part", () => {
  const s = { id: "k", sport: "running", val: 60, unit: "min", details: { duration: 60, structure: { v: 1, parts: [{ sport: "running", done: { min: 60 } }, { sport: "muscu_gym", done: { min: 60 } }] } } };
  assert.deepEqual(S.enSeances(s).map((p) => p.details.duration), [30, 30]);
  assert.equal(S.partager([s]).reduce((n, p) => n + p.details.duration, 0), 60);
  assert.deepEqual(S.lire(s).parts.map((p) => p.done.min), [60, 60], "la page de la séance montre ce que la personne a écrit");
  const tri = { id: "t", sport: "triathlon", val: 40, unit: "km", details: { duration: 100, structure: { v: 1, parts: [{ sport: "cycling_road", done: { min: 70, km: 40 } }, { sport: "running", done: { min: 30, km: 10 } }] } } };
  assert.deepEqual(S.enSeances(tri).map((p) => [p.val, p.details.duration]), [[32, 70], [8, 30]]);
});
