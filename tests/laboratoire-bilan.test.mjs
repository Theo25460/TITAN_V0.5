// N7 : le bilan du mois ou du cycle, sur le site. La bonne période, la bonne question, le mot de l'athlète, et rien d'inventé.
process.env.TZ = "UTC";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
globalThis.titanIcon = () => "";
require("../js/textes/fr.js");
require("../js/textes/laboratoire.js");
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "sport-insights", "core/progress", "core/progression", "core/structure", "core/week-plan", "core/training-block", "core/reponses", "core/trace", "core/resume-trace", "core/laboratoire", "core/laboratoire-mots", "core/pdf", "core/bilan-pdf", "core/laboratoire-bilan"]) require(`../js/${f}.js`);
for (const f of ["base", "commandes", "graphiques", "graphiques-labo"]) require(`../js/ui/${f}.js`);
TitanSports.ensure();
const memoire = new Map();
globalThis.localStorage = { getItem: (k) => memoire.get(k) ?? null, setItem: (k, v) => memoire.set(k, String(v)), removeItem: (k) => memoire.delete(k) };
const CYCLE = { id: "00000000-0000-4000-8000-0000000000c1", title: "10 km de novembre", start: "2026-10-05", end: "2026-11-15" };
globalThis.TitanAccordsCompte = { accordee: () => false };
globalThis.TitanData = { isGuest: () => false, weekPlan: () => null, blocks: () => [CYCLE] };
globalThis.TitanAnalyses = { contexte: () => ({}), encore: () => true, absente: () => true, appeler: async () => { throw Object.assign(new Error("absente"), { code: "PGRST202" }); } };
require("../js/app/progres.js");
const M = require("../js/app/laboratoire-mots.js"), DO = require("../js/app/laboratoire-donnees.js"), B = require("../js/app/laboratoire-bilan.js"), L = TitanLaboratoire;
const NOW = new Date("2026-12-24T12:00:00Z");
const course = (recul, plus = {}) => { const d = new Date(NOW.getTime() - recul * 86400000).toISOString(); return { id: `c${recul}`, client_event_id: `c${recul}`, date: d, sport: "running", val: 10, unit: "km", details: { timezone: "UTC", duration: 55, bio: { rpe: 5 }, ...plus } }; };
globalThis.state = { user: { id: "00000000-0000-4000-8000-000000000001", is_elite: true }, history: Array.from({ length: 50 }, (_, k) => course(k * 3 + 1)) };
const ecrits = (octets) => [...Buffer.from(octets).toString("latin1").matchAll(/Td \(((?:\\.|[^\\)])*)\) Tj/g)].map((m) => m[1].replace(/\\(\d{3})/g, (_, o) => new TextDecoder("windows-1252").decode(Uint8Array.of(parseInt(o, 8)))).replace(/\\(.)/g, "$1").replace(/\u00a0/g, " "));
const garder = (faire) => DO.changer(faire);

test("les périodes : ce mois-ci, le mois dernier, les cycles, avec leurs jours exacts et leur élision", () => {
  const l = B.periodes(NOW);
  assert.deepEqual(l.map((p) => [p.du, p.au]), [["2026-12-01", "2026-12-31"], ["2026-11-01", "2026-11-30"], ["2026-10-05", "2026-11-15"]]);
  assert.equal(l[0].titre.replace(/\u00a0/g, " "), "Bilan de décembre 2026");
  assert.equal(B.periodes(new Date("2026-05-31T12:00:00Z"))[1].titre.replace(/\u00a0/g, " "), "Bilan d’avril 2026", "le 31 mai, le mois dernier est avril");
  assert.equal(B.periodes(new Date("2026-01-10T12:00:00Z"))[1].du, "2025-12-01");
  assert.match(l[2].titre, /10.km de novembre/);
  assert.deepEqual(l.map((p) => B.dates(p).replace(/\u00a0/g, " ")), ["Du 1er au 31 décembre 2026", "Du 1er au 30 novembre 2026", "Du 5 octobre au 15 novembre 2026"]);
  assert.equal(B.dates({ du: "2025-12-08", au: "2026-01-11" }).replace(/\u00a0/g, " "), "Du 8 décembre 2025 au 11 janvier 2026");
});

test("un bilan : ses trois nombres sont ceux de la période, la question passe devant, le mot est gardé", () => {
  const [mois] = B.periodes(NOW), f = B.faire({ sport: "running", periode: mois, question: "charge", mot: "J’ai mieux dormi.", ids: ["rythme", "charge", "jours"], now: NOW }), dit = ecrits(f.octets), tout = dit.join(" ");
  assert.equal(f.nom, "titan-bilan-2026-12.pdf");
  assert.equal(f.seances, 8);
  assert.equal(dit[dit.indexOf("Séances") - 1] === "8" || dit[dit.indexOf("Séances") + 1] === "8", true);
  assert.match(tout, /J’ai mieux dormi\./);
  assert.match(tout, /Aucun avis médical\./);
  const ordre = ["charge", "rythme", "jours"].map((id) => tout.indexOf(M.question(L.analyser(id, DO.contexte({ sport: "running", semaines: 26, pour: id, now: NOW }))).replace(/[\u00a0\u202f]/g, " ")));
  assert.ok(ordre.every((n) => n > 0) && ordre[0] < ordre[1] && ordre[1] < ordre[2], ordre.join(" "));
});

test("le bilan d'un mois passé s'arrête à la fin de ce mois : la suite n'y entre pas", () => {
  const [, novembre] = B.periodes(NOW), f = B.faire({ sport: "running", periode: novembre, question: "rythme", now: NOW }), tout = ecrits(f.octets).join(" ");
  assert.equal(f.seances, 10);
  const alors = L.analyser("rythme", DO.contexte({ sport: "running", semaines: 26, now: new Date("2026-11-30T23:59:59Z") })), maintenant = L.analyser("rythme", DO.contexte({ sport: "running", semaines: 26, now: NOW }));
  assert.notEqual(alors.n, maintenant.n);
  assert.ok(tout.includes(M.dire(alors).chiffre.replace(/\u00a0/g, " ")));
});

test("chaque analyse dit les jours qu'elle regarde : le bilan annonce un mois, une analyse en lit six", () => {
  const [mois, novembre, programme] = B.periodes(NOW), dit = (periode, question, ids = []) => ecrits(B.faire({ sport: "running", periode, question, ids, now: NOW }).octets).join(" ").replace(/[\u00a0\u202f]/g, " ");
  const jours = (question, now) => B.dates({ du: L.analyser(question, DO.contexte({ sport: "running", semaines: 26, pour: question, now })).du, au: now.toISOString().slice(0, 10) }).replace(/[\u00a0\u202f]/g, " ");
  const papier = dit(mois, "charge", ["jours", "rythme"]), fenetre = jours("charge", NOW);
  assert.match(fenetre, /^Du 29 juin au 24 décembre 2026$/);
  assert.equal(papier.split(`${fenetre}.`).length - 1, 2, "une fois par analyse");
  assert.ok(papier.includes("Du 29 juillet au 24 décembre 2026. Sur 50 séances."), "le rythme de l'année part de la première séance, pas d'un an plus tôt");
  assert.ok(dit(novembre, "rythme").includes(`${jours("rythme", new Date("2026-11-30T23:59:59Z"))}.`), "un mois passé s'arrête à sa fin");
  assert.ok(!dit(mois, "coeur").includes(`${fenetre}.`), "sans réponse, aucune période n'est annoncée");
  assert.ok(!dit(programme, "cycle").includes("au 15 novembre 2026."), "un programme a ses propres jours, déjà nommés");
});

test("une analyse sans réponse ne remplit pas le papier ; la question choisie, elle, dit ce qui manque", () => {
  const [mois] = B.periodes(NOW), dit = (question, ids) => ecrits(B.faire({ sport: "running", periode: mois, question, ids, now: NOW }).octets).join(" ");
  const coeur = M.question(L.analyser("coeur", DO.contexte({ sport: "running", semaines: 26, now: NOW }))).replace(/[\u00a0\u202f]/g, " ");
  assert.ok(!dit("rythme", ["coeur"]).includes(coeur));
  assert.ok(dit("coeur", []).includes(coeur));
  assert.ok(dit("coeur", []).includes("accord"), "le manque est écrit, jamais une fréquence cardiaque");
});

test("une séance sans durée est annoncée : le temps n'est pas présenté comme complet", () => {
  const avant = state.history;
  state.history = [course(1), course(2, { duration: 0 })];
  const [mois] = B.periodes(NOW);
  assert.match(ecrits(B.faire({ sport: "running", periode: mois, question: "rythme", now: NOW }).octets).join(" "), /Une séance n’a pas de durée\./);
  state.history = avant;
});

test("le bilan suivant s'ouvre sur la même question ; une question disparue ne revient pas", () => {
  const [mois, , cycle] = B.periodes(NOW), ids = ["rythme", "charge"];
  assert.equal(B.questionDe("running", mois, ids), "rythme");
  assert.equal(B.questionDe("running", cycle, ids), "cycle", "un cycle demande d'abord ce qui a changé après lui");
  garder((d) => L.disposition.noterBilan(d, { question: "charge", sport: "running", commentaire: "x", le: mois.du }));
  assert.equal(B.questionDe("running", mois, ids), "charge");
  assert.equal(B.questionDe("running", cycle, ids), "charge");
  assert.equal(B.questionDe("cycling", mois, ids), "rythme", "un autre sport garde ses propres questions");
  const VUE = "00000000-0000-4000-8000-000000000abc";
  garder((d) => L.disposition.garder(d, { id: VUE, nom: "Durée et jour", def: { x: "jour", y: "duree", filtres: {}, semaines: 26 } }, { quand: 1 }));
  garder((d) => L.disposition.noterBilan(d, { question: VUE, sport: "running", commentaire: "", le: mois.du }));
  assert.equal(B.questionDe("running", mois, ids), VUE);
  assert.ok(ecrits(B.faire({ sport: "running", periode: mois, question: VUE, now: NOW }).octets).join(" ").includes("Durée et jour"));
  garder((d) => L.disposition.oublier(d, VUE));
  assert.equal(B.questionDe("running", mois, ids), "rythme");
});
