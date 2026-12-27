// F9, « Le coach va plus vite » : les règles de « Reprendre sa semaine » et de « Écrire à partir du bilan ». Le site et l'application lisent le
// même fichier. Une coupure pendant l'envoi ne crée jamais de doublon : c'est l'essai le plus important d'ici.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.TitanFormat = require("../js/core/format.js");
globalThis.TitanTraining = require("../js/training-store.js");
globalThis.TitanCoachTableau = require("../js/app/coach-tableau.js");
const R = require("../js/core/coach-reprise.js");

const LUNDI = new Date(2027, 0, 18, 8), JEUDI = new Date(2027, 0, 21, 10); // lundi 18 et jeudi 21 janvier 2027
let n = 0;
const t = (planned_date, title = "Footing", plus = {}) => ({ id: `t${++n}`, title, sport: "running", planned_date, status: "completed", instructions: "Échauffement 15 min", ...plus });
const PASSEE = [t("2027-01-11"), t("2027-01-13", "Côtes"), t("2027-01-16", "Sortie longue", { status: "accepted" })];
const dit = (l) => l.map((s) => [s.title, s.planned_date, s.choisie]);

test("lundi et mardi, la semaine finie se reprend sur celle qui commence ; ensuite, celle en cours sur la suivante", () => {
  const cette = [t("2027-01-19", "Fractionné")];
  assert.deepEqual(R.semaines(LUNDI), { passee: { du: "2027-01-11", au: "2027-01-17" }, cette: { du: "2027-01-18", au: "2027-01-24" } });
  assert.equal(R.choisir([...PASSEE, ...cette], LUNDI), "passee");
  assert.equal(R.choisir([...PASSEE, ...cette], JEUDI), "cette");
  assert.equal(R.choisir(PASSEE, JEUDI), "passee", "rien cette semaine : la semaine passée");
  assert.equal(R.choisir([t("2026-12-01")], JEUDI), "", "rien à reprendre");
  assert.equal(R.choisir(null, JEUDI), "");
});

test("chaque séance revient sept jours plus tard, avec ses mots ; l'annulée ne revient pas, la refusée attend qu'on la choisisse", () => {
  const l = R.reprendre([...PASSEE, t("2027-01-15", "Vélo", { status: "cancelled" }), t("2027-01-14", "Piste", { status: "declined" }), t("2027-01-20", "Autre semaine")], "passee", LUNDI);
  assert.deepEqual(dit(l), [["Footing", "2027-01-18", true], ["Côtes", "2027-01-20", true], ["Piste", "2027-01-21", false], ["Sortie longue", "2027-01-23", true]]);
  assert.equal(l[0].instructions, "Échauffement 15 min");
  assert.equal(l[0].venue, "2027-01-11");
  assert.deepEqual(l.map((s) => s.refusee), [false, false, true, false]);
});

test("sept jours restent sept jours au passage de l'heure d'été et d'une année à l'autre", () => {
  assert.equal(R.reprendre([t("2027-03-26")], "cette", new Date(2027, 2, 25, 10))[0].planned_date, "2027-04-02");
  assert.equal(R.reprendre([t("2026-12-29")], "cette", new Date(2026, 11, 30, 10))[0].planned_date, "2027-01-05");
});

test("un jour déjà passé n'est pas coché d'avance", () => {
  const mercredi = new Date(2027, 0, 20, 9), l = R.reprendre(PASSEE, "passee", mercredi);
  assert.deepEqual(dit(l), [["Footing", "2027-01-18", false], ["Côtes", "2027-01-20", true], ["Sortie longue", "2027-01-23", true]]);
  assert.deepEqual(l.map((s) => R.passe(s, mercredi)), [true, false, false]);
});

test("une séance déjà proposée ce jour-là se reconnaît, une fois par séance ; une annulée ne compte pas", () => {
  const deux = R.reprendre([t("2027-01-11"), t("2027-01-11"), t("2027-01-13", "Côtes")], "passee", LUNDI);
  const vu = R.pointer(deux, [t("2027-01-18", " Footing ", { status: "proposed" }), t("2027-01-20", "Côtes", { status: "cancelled" })]);
  assert.deepEqual(vu.map((s) => s.deja), [true, false, false], "deux Footing prévus, un seul déjà là : l'autre reste à envoyer");
  assert.deepEqual(R.restantes(vu).map((s) => s.title), ["Footing", "Côtes"]);
  assert.deepEqual(R.pointer(deux, [t("2027-01-18", "Footing", { status: "declined" })]).map((s) => s.deja), [true, false, false], "refusée depuis : elle ne repart pas toute seule");
  assert.deepEqual(R.pointer(deux, [t("2027-01-18", "Footing", { sport: "cycling" }), t("2027-01-19", "Footing")]).map((s) => s.deja), [false, false, false], "un autre sport ou un autre jour n'est pas la même séance");
});

/** Un serveur simulé : il garde ce qu'il reçoit. coupe(n) : au n-ième envoi, « avant » que le serveur le reçoive, ou « après », la réponse se perd. */
function serveur(deja = []) {
  const rows = [...deja], s = { rows, recus: 0, lectures: 0, panne: null, horsLigne: false,
    lire: async () => { s.lectures++; if (s.horsLigne) throw Error("Failed to fetch"); return rows.map((x) => ({ ...x })); },
    assigner: async (x) => {
      const quand = s.panne?.[++s.recus];
      if (quand === "avant") throw Error("Failed to fetch");
      rows.push({ id: `s${s.recus}`, title: x.title.trim(), sport: x.sport, planned_date: x.planned_date, instructions: x.instructions, status: "proposed" });
      if (quand === "apres") throw Error("signal timed out");
    } };
  return s;
}
const envoyer = (l, s) => R.envoyer(l, { relire: s.lire, assigner: s.assigner });
const noms = (s) => s.rows.map((x) => `${x.title} ${x.planned_date}`);

test("trois séances partent l'une après l'autre, une seule fois", async () => {
  const s = serveur(), r = await envoyer(R.reprendre(PASSEE, "passee", LUNDI), s);
  assert.equal(r.erreur, null);
  assert.equal(r.parties, 3);
  assert.deepEqual(noms(s), ["Footing 2027-01-18", "Côtes 2027-01-20", "Sortie longue 2027-01-23"]);
  const encore = await envoyer(r.liste, s);
  assert.equal(encore.parties, 0, "un second envoi ne crée rien");
  assert.equal(s.rows.length, 3);
});

for (const quand of ["avant", "apres"]) for (const rang of [1, 2, 3]) test(`une coupure ${quand === "avant" ? "avant l'arrivée" : "après l'arrivée"} de la séance ${rang}, puis un nouvel essai : trois séances, aucune en double`, async () => {
  const s = serveur(); s.panne = { [rang]: quand };
  const r = await envoyer(R.reprendre(PASSEE, "passee", LUNDI), s);
  assert.match(r.erreur.message, /fetch|timed out/);
  assert.equal(r.parties, rang - 1, "on n'annonce que ce que le serveur a confirmé");
  const suite = await envoyer(r.liste, s);
  assert.equal(suite.erreur, null);
  assert.equal(R.restantes(suite.liste).length, 0);
  assert.deepEqual(noms(s).sort(), ["Côtes 2027-01-20", "Footing 2027-01-18", "Sortie longue 2027-01-23"]);
});

test("sans réseau, rien ne part : la relecture vient toujours avant l'envoi", async () => {
  const s = serveur(); s.horsLigne = true;
  const r = await envoyer(R.reprendre(PASSEE, "passee", LUNDI), s);
  assert.ok(r.erreur); assert.equal(s.recus, 0); assert.equal(r.parties, 0);
  s.horsLigne = false;
  assert.equal((await envoyer(r.liste, s)).parties, 3);
});

test("deux appareils ouverts en même temps : le second retrouve ce que le premier vient d'envoyer", async () => {
  const s = serveur(), a = R.reprendre(PASSEE, "passee", LUNDI), b = R.reprendre(PASSEE, "passee", LUNDI);
  await envoyer(a, s);
  const r = await envoyer(b, s);
  assert.equal(r.parties, 0); assert.equal(s.rows.length, 3); assert.ok(r.liste.every((x) => x.deja));
});

test("une séance changée part avec ses nouveaux mots, et se reconnaît après une coupure", async () => {
  const s = serveur(); s.panne = { 1: "apres" };
  const l = R.changer(R.reprendre(PASSEE, "passee", LUNDI), PASSEE[0].id, { title: "  Footing lent ", planned_date: "2027-01-19", instructions: "Très doucement" });
  const r = await envoyer(l, s), suite = await envoyer(r.liste, s);
  assert.equal(suite.erreur, null);
  assert.deepEqual(noms(s).sort(), ["Côtes 2027-01-20", "Footing lent 2027-01-19", "Sortie longue 2027-01-23"]);
  assert.equal(s.rows[0].instructions, "Très doucement");
});

test("changer une séance la choisit ; ce qui n'est pas choisi ne part pas", async () => {
  const mercredi = new Date(2027, 0, 20, 9);
  let l = R.reprendre(PASSEE, "passee", mercredi);
  l = R.changer(l, PASSEE[0].id, { planned_date: "2027-01-22" });
  assert.equal(l[0].choisie, true);
  l = R.changer(l, PASSEE[1].id, { choisie: false });
  const s = serveur(); await envoyer(l, s);
  assert.deepEqual(noms(s), ["Footing 2027-01-22", "Sortie longue 2027-01-23"]);
});

test("un refus du serveur s'arrête là, et le dit", async () => {
  const s = serveur(), r = await R.envoyer(R.reprendre(PASSEE, "passee", LUNDI), { relire: s.lire, assigner: async () => { throw Error("COACH_CAPACITY_PAUSED"); } });
  assert.equal(r.erreur.message, "COACH_CAPACITY_PAUSED"); assert.equal(r.parties, 0);
});

test("toutes les propositions se lisent, page après page, et une page vide arrête la lecture", async () => {
  const tout = Array.from({ length: 230 }, (_, i) => ({ id: `p${i}` })), pages = [];
  const page = async (offset) => { pages.push(offset); return { total: 230, rows: tout.slice(offset, offset + 100) }; };
  assert.equal((await R.toutes(page)).length, 230);
  assert.deepEqual(pages, [0, 100, 200]);
  assert.equal((await R.toutes(async () => ({ total: 9, rows: [] }))).length, 0);
});

/* ---------- Trois faits ---------- */
const s = (jour, plus = {}) => ({ id: `s${++n}`, sport: "running", date: `${jour}T10:00:00Z`, val: 8, unit: "km", details: { duration: 50, ...plus } });
test("l'effort d'une séance : de 1 à 10, sinon rien", () => {
  assert.deepEqual([{ bio: { rpe: 8 } }, { bio: { rpe: "6.5" } }, { bio: { rpe: 11 } }, { bio: { rpe: 0 } }, { bio: {} }, null].map((details) => R.effort({ details })), [8, 6.5, null, null, null, null]);
});
test("trois faits au plus : les séances, le prévu, puis l'effort s'il est partagé, sinon la dernière séance", () => {
  const rows = [s("2027-01-11", { bio: { rpe: 8 } }), s("2027-01-13", { bio: { rpe: 5 } }), s("2027-01-16")];
  assert.deepEqual(R.faits({ rows, seances: 3, minutes: 150, sansDuree: 0, faites: 2, sur: 3 }), [{ quoi: "seances", n: 3, minutes: 150, notees: 3 }, { quoi: "prevu", faites: 2, sur: 3 }, { quoi: "effort", moyenne: 6.5, n: 2, de: 3 }]);
  const sans = rows.map((x) => ({ ...x, details: { duration: 50 } }));
  assert.deepEqual(R.faits({ rows: sans, seances: 3, minutes: 150, sansDuree: 0, faites: 2, sur: 3 }).map((f) => f.quoi), ["seances", "prevu", "derniere"]);
  assert.equal(R.faits({ rows: sans, seances: 3, minutes: 150, faites: 2, sur: 3 })[2].seance, sans[2]);
  assert.deepEqual(R.faits({ rows: sans, seances: 3, minutes: 150, faites: 0, sur: 0 }).map((f) => f.quoi), ["seances", "derniere", "jours"], "rien n'était prévu : on ne dit pas « 0 sur 0 »");
});
test("une période vide le dit ; une durée partielle dit sur combien de séances ; sans durée, elle se tait", () => {
  assert.deepEqual(R.faits({ rows: [], seances: 0, minutes: 0, faites: 0, sur: 2 }), [{ quoi: "seances", n: 0, minutes: null, notees: 0 }, { quoi: "prevu", faites: 0, sur: 2 }]);
  assert.deepEqual(R.faits({ rows: [], seances: 4, minutes: 90, sansDuree: 1, faites: null, sur: null })[0], { quoi: "seances", n: 4, minutes: 90, notees: 3 });
  assert.deepEqual(R.faits({ rows: [], seances: 1, minutes: null, sansDuree: 1 })[0], { quoi: "seances", n: 1, minutes: null, notees: 0 });
});
test("aucun conseil : le fichier ne rend que des nombres et des séances", () => {
  const mots = JSON.stringify(R.faits({ rows: [s("2027-01-11", { bio: { rpe: 10 } })], seances: 1, minutes: 50, faites: 1, sur: 3 }));
  assert.doesNotMatch(mots, /repos|attention|trop|devrait|conseil|risque|fatigue/i);
});

test("un message dont la réponse s'est perdue est reconnu à ses mots, et seulement s'il est nouveau et à moi", () => {
  const essai = { dit: "Bravo", le: Date.parse("2027-01-18T07:00:00Z"), sus: ["ancien"] }, m = (plus) => ({ id: "n", body: "Bravo", mine: true, at: "2027-01-18T07:00:02Z", ...plus });
  assert.equal(R.dejaParti(essai, [m()]), true);
  assert.equal(R.dejaParti(essai, [m({ body: " Bravo\n" })]), true, "le serveur garde les mots, pas les bords");
  assert.equal(R.dejaParti(essai, [m({ at: "2027-01-18T06:55:00Z" })]), true, "deux horloges à cinq minutes d'écart");
  assert.equal(R.dejaParti({ ...essai, dit: "Bravo\tà toi\n- 2 séances" }, [m({ body: "Bravoà toi\n- 2 séances" })]), true, "le serveur retire une tabulation, pas une fin de ligne");
  for (const [autre, pourquoi] of [[{ id: "ancien" }, "déjà là avant"], [{ mine: false }, "écrit par l'autre"], [{ body: "Bravo !" }, "d'autres mots"], [{ at: "2027-01-17T07:00:00Z" }, "la veille"], [{ body: null }, "sans mots"]]) assert.equal(R.dejaParti(essai, [m(autre)]), false, pourquoi);
  assert.equal(R.dejaParti(essai, null), false);
});

test("un nombre de séances que l'on ne connaît pas n'est pas dit, et ne devient jamais zéro", () => {
  const dits = R.faits({ rows: [], seances: null, faites: 2, sur: 3 });
  assert.deepEqual(dits, [{ quoi: "prevu", faites: 2, sur: 3 }]);
  assert.deepEqual(R.faits({ rows: [], seances: 0, faites: 0, sur: 2 }).map((f) => f.quoi), ["seances", "prevu"]);
});

test("une lecture par pages s'arrête au bout, ou à la limite demandée", async () => {
  const demandes = [], page = async (de) => { demandes.push(de); return { total: 1000, rows: Array.from({ length: 100 }, (_, i) => ({ id: String(de + i) })) }; };
  assert.equal((await R.toutes(page)).length, 600);
  assert.equal((await R.toutes(page, 13)).length, 1000);
  assert.deepEqual(demandes.slice(6), Array.from({ length: 10 }, (_, i) => i * 100));
});
