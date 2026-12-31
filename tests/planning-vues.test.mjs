// L4 (PLA-01 à PLA-04, PLA-06, PLA-07, PLA-12, NAV-17) : ce que le Planning écrit. Le fait et le prévu sur la même ligne, une séance
// manquée sans commentaire, un mois en tableau.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const ROOT = new URL("..", import.meta.url).pathname;
globalThis.titanIcon = (n, c = "") => `<svg class="t-icon ${c}" data-i="${n}"></svg>`;
globalThis.window = globalThis;
require("../js/textes/fr.js");
Object.assign(globalThis.TitanUI = globalThis.TitanUI || {}, require("../js/ui/base.js"), require("../js/ui/commandes.js"));
for (const f of ["core/sports-catalog", "core/sports", "training-store"]) vm.runInThisContext(readFileSync(`${ROOT}js/${f}.js`, "utf8"));
globalThis.TitanFormat = require("../js/core/format.js");
globalThis.TitanEffort = require("../js/core/effort.js");
globalThis.TitanProgress = require("../js/core/progress.js");
globalThis.TitanWeekPlan = require("../js/core/week-plan.js");
globalThis.TitanPrevision = require("../js/core/prevision.js");
TitanSports.ensure();
globalThis.TitanNouvelle = require("../js/app/nouvelle-seance.js");
globalThis.TitanObjectif = require("../js/app/objectif.js");
globalThis.TitanPrevoir = require("../js/app/prevoir-seance.js");
const V = require("../js/app/planning.js");
const plat = (h) => h.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const LUNDI = "2026-12-21", AUJ = "2026-12-24", zone = "Europe/Paris";
const jour = (i, plus = {}) => ({ jour: TitanWeekPlan.addDays(LUNDI, i), index: i, aujourdhui: i === 3, passe: i < 3, faites: [], prevues: [], ...plus });
const log = (id, sport, plus = {}) => ({ id, client_event_id: id, sport, unit: "km", val: 11.3, date: "2026-12-22T17:00:00Z", details: { duration: 62 }, ...plus });
const prevue = (i, plus = {}) => ({ id: `${LUNDI}/${i}`, jour: TitanWeekPlan.addDays(LUNDI, i), sport: "running", minutes: 45, km: null, note: "Footing", titre: "Footing", etat: i === 3 ? "aujourdhui" : "avenir", candidats: [], ...plus });
const semaine = (jours, plus = {}) => ({ lundi: LUNDI, zone, jours, faites: 2, prevues: 4, restantes: 2, enPlus: 0, ...plus });

test("PLA-01, PLA-03 : sept lignes, le fait et le prévu au même endroit, un seul « Démarrer »", () => {
  const h = V.joursHtml(semaine([jour(0, { faites: [{ log: log("a", "muscu_gym", { unit: "min", val: 65, details: { duration: 65 } }), prevue: "" }] }), jour(1, { faites: [{ log: log("b", "running"), prevue: "" }] }), jour(2), jour(3, { prevues: [prevue(3)] }), jour(4), jour(5, { prevues: [prevue(5, { note: "", minutes: null, km: 12 })] }), jour(6)]));
  assert.equal([...h.matchAll(/<li class="pl-jour/g)].length, 7);
  const lignes = h.split("<li ").slice(1).map(plat);
  assert.match(lignes[0], /Lun 21 , lundi 21 décembre Musculation en salle 1 h 05 , faite/i);
  assert.match(lignes[1], /Course à pied 11,3 km , faite/, "une séance faite montre une mesure, la première de son sport ; sa durée est sur sa fiche");
  assert.match(lignes[2], /Repos$/, "un jour passé sans séance n'appelle rien");
  assert.match(lignes[3], /Footing 45 min , course à pied, prévue Démarrer/, "l'icône montre le sport, le lecteur d'écran l'entend");
  assert.match(lignes[4], /Repos/);
  assert.match(h, /data-prevoir="2026-12-25"[^>]*aria-label="Prévoir une séance vendredi 25 décembre"/);
  assert.match(lignes[5], /Course à pied 12 km/);
  assert.equal([...h.matchAll(/class="bt j s/g)].length, 1, "un seul bouton citron");
  assert.match(h, /href="\/journal\?session=b"/);
  assert.match(h, /aria-current="date"/);
});

test("PLA-06 : une séance non faite reste en gris, sans phrase ; elle s'ouvre si la personne la touche", () => {
  const h = V.joursHtml(semaine([jour(0, { prevues: [prevue(0, { etat: "manquee", note: "", minutes: 60 })] }), jour(1), jour(2), jour(3), jour(4), jour(5), jour(6)]));
  assert.match(h, /class="lig pl-seance manquee"[^>]*data-manquee="2026-12-21\/0"/);
  assert.match(plat(h.split("<li ")[1]), /Course à pied 1 h , non faite$/);
  assert.doesNotMatch(plat(h.replace(/<span class="hors-ecran">.*?<\/span>/g, "")), /non|manqu|retard|dommage/i, "rien ne le dit à l'écran");
});

test("le compte de la semaine : fait sur prévu, sans zéro", () => {
  const compte = (s) => plat(V.compte(semaine([], s)));
  // Changé exprès (29/12/2026) : « 2 sur 4 » seul ne disait pas de quoi il parlait. Ce qui se dit se voit aussi.
  assert.equal(V.compte(semaine([], {})).replace(/\s/g, " "), "2 sur 4 faites");
  // Le lundi, sous « Semaine dernière : 5 sur 8 » : on voit « 2 sur 4 », on entend « 2 sur 4 faites ».
  assert.match(V.compte(semaine([], {}), true).replace(/\s/g, " "), /aria-hidden="true">2 sur 4<\/span><span class="hors-ecran">2 sur 4 faites</);
  assert.equal(compte({ faites: 3, prevues: 2, restantes: 0, enPlus: 1 }), "3 faites");
  assert.equal(compte({ faites: 3, prevues: 4, enPlus: 1 }), "3 sur 5 faites");
  assert.equal(compte({ faites: 0, prevues: 4, enPlus: 0 }), "4 prévues");
  assert.equal(compte({ faites: 0, prevues: 0, enPlus: 0 }), "");
  assert.equal(compte({ faites: 1, prevues: 0, enPlus: 1 }), "1 faite");
});

test("les noms des semaines et des mois", () => {
  const semaines = (k) => [plat(V.nomSemaine(k).match(/aria-hidden="true">(.*?)<\/span>/)[1]), plat(V.nomSemaine(k, true))];
  assert.deepEqual(semaines("2026-12-21"), ["21–27 décembre", "du 21 au 27 décembre"]);
  assert.deepEqual(semaines("2026-11-30"), ["30 novembre – 6 décembre", "du 30 novembre au 6 décembre"]);
  assert.deepEqual(semaines("2027-02-01"), ["1er–7 février", "du 1er au 7 février"]);
  assert.equal(plat(V.nomMois("2026-12", AUJ)), "Décembre");
  assert.equal(plat(V.nomMois("2027-01", AUJ)), "Janvier 2027");
});

test("en bas : l'objectif et où il mène, le programme et sa semaine ; sinon de quoi en créer un", () => {
  const goal = { id: "g1", title: "100 km en décembre", metric: "distance", sport: "running", end_date: "2026-12-31" }, etat = { etat: "encours", mesure: "distance", valeur: 72, cible: 100, reste: 28, jours: 8 };
  const h = V.basHtml({ objectifs: [{ objectif: goal, etat, mene: { seances: 2, valeur: 92 } }], programme: { id: "p1", title: "Bloc 10 km", state: "active", currentIndex: 2, weeks: [{}, {}, { days: ["running", null, "running", null, "running", "running", null] }, {}, {}, {}, {}, {}] } });
  assert.equal(plat(h), "100 km en décembre Ces 2 séances te mènent à 92 km Bloc 10 km, semaine 3 sur 8 4 séances par semaine Nouvel objectif");
  assert.match(h, /href="\/objectifs\?objectif=g1"/);
  assert.match(h, /href="\/prevoir\?programme=p1"/);
  assert.match(plat(V.basHtml({ objectifs: [{ objectif: goal, etat, mene: null }], programme: null })), /72 km, encore 28 en 8 jours Nouvel objectif Nouveau programme/);
  const trois = V.basHtml({ objectifs: [1, 2, 3].map((n) => ({ objectif: { ...goal, id: `g${n}` }, etat, mene: null })), programme: null });
  assert.match(trois, /<a class="lig" href="\/objectifs"[^>]*aria-label="100 km en décembre, .*, 2 autres objectifs"/, "plusieurs objectifs : la rangée ouvre leur liste");
  assert.equal(plat(trois), "100 km en décembre 72 km, encore 28 en 8 jours Nouvel objectif Nouveau programme");
});

test("PLA-07 : le lundi, une ligne sur la semaine dernière", () => {
  assert.equal(plat(V.lundiHtml({ faites: 3, sur: 4, minutes: 190 })), "Semaine dernière : 3 sur 4, 3 h 10");
  assert.equal(plat(V.lundiHtml({ faites: 3, sur: 0, minutes: 190 })), "Semaine dernière : 3 faites, 3 h 10");
  assert.equal(V.lundiHtml({ faites: 0, sur: 4, minutes: 0 }), "", "une semaine sans séance ne se commente pas");
  assert.equal(V.lundiHtml(null), "");
});

test("PLA-12 : le mois en tableau ; une séance prévue se déplace, un jour passé ne reçoit rien", () => {
  const j = (i, plus) => ({ ...jour(i, plus), dehors: false });
  const h = V.moisHtml({ mois: "2026-12", semaines: [[j(0, { faites: [{ log: log("a", "running"), prevue: "" }] }), j(1), j(2), j(3, { prevues: [prevue(3)] }), j(4), j(5, { prevues: [prevue(5), prevue(4, { id: "x/1" }), prevue(6, { id: "x/2" })] }), { ...j(6), dehors: true }]], faites: 13, prevues: 4 }, { today: AUJ, large: true });
  assert.equal([...h.matchAll(/<th scope="col"/g)].length, 7);
  assert.equal([...h.matchAll(/<td/g)].length, 7);
  assert.match(h, /data-seance="2026-12-21\/3" draggable="true"/);
  assert.match(plat(h), /Footing , Course à pied, prévue 2 autres/, "une case tient deux lignes : une séance, puis le compte du reste");
  assert.match(h, /data-jour="2026-12-25"[^>]*data-depot/);
  assert.doesNotMatch(h, /data-jour="2026-12-22"[^>]*data-depot/);
  assert.doesNotMatch(h, /data-prevoir="2026-12-22"/);
});

test("en bas, dans l'ordre : l'objectif, le programme, « Nouvel objectif », « Nouveau programme » quand il n'y en a pas ; aucune phrase dessous", () => {
  const goal = { id: "g1", title: "100 km en décembre" }, o = { objectif: goal, etat: { etat: "encours", mesure: "distance", valeur: 72, cible: 100, reste: 28, jours: 8 }, mene: null };
  const p = { id: "p1", title: "Bloc 10 km", state: "upcoming", currentIndex: -1, start: "2026-12-28", weeks: [{}] };
  const lignes = (q) => [...V.basHtml(q).matchAll(/<span class="t-ligne">(.*?)<\/span>/g)].map((x) => plat(x[1]));
  assert.deepEqual(lignes({ objectifs: [o], programme: p }), ["100 km en décembre", "Bloc 10 km", "Nouvel objectif"]);
  assert.deepEqual(lignes({ objectifs: [o] }), ["100 km en décembre", "Nouvel objectif", "Nouveau programme"]);
  assert.equal(plat(V.basHtml({})), "Nouvel objectif Nouveau programme");
  // PLA-04 : la semaine vide montre trois programmes prêts, qui ouvrent la même création.
  const vide = V.basHtml({ modeles: "<i data-modele></i>" });
  assert.match(vide, /data-modele.*data-nouvel-objectif/s);
  assert.doesNotMatch(vide, /data-nouveau-programme/);
  // Les objectifs ne se lisent pas : relire d'abord, rien ne laisse croire qu'il n'y en a pas.
  assert.doesNotMatch(V.basHtml({ illisibles: true }), /data-nouvel-objectif/);
});

test("PRO-33, NAV-17 : les anciens conseils et l'ancien Planning sont partis, aucune page ne les charge", () => {
  const racine = new URL("..", import.meta.url).pathname, partis = ["hints", "prevoir", "week-plan-view", "week-review-view", "training-block-view", "block-scenario-view", "qg", "rendez-vous"];
  for (const nom of partis) assert.equal(existsSync(`${racine}js/app/${nom}.js`), false, nom);
  const motif = new RegExp(`/js/app/(${partis.join("|")})\\.js`);
  for (const page of readdirSync(racine).filter((f) => f.endsWith(".html"))) assert.doesNotMatch(readFileSync(racine + page, "utf8"), motif, page);
});
