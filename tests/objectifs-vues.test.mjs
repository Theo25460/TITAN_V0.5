// L4 (PLA-08 à PLA-11) : les objectifs. Un reste à faire concret, un modèle dans le sport le plus pratiqué, aucune règle d'XP.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const ROOT = new URL("..", import.meta.url).pathname;
globalThis.titanIcon = (n, c = "") => `<svg class="t-icon ${c}" data-i="${n}"></svg>`;
globalThis.window = globalThis;
require("../js/textes/fr.js");
Object.assign(globalThis.TitanUI = globalThis.TitanUI || {}, require("../js/ui/base.js"), require("../js/ui/commandes.js"));
Object.assign(globalThis.TitanUI, require("../js/ui/graphiques.js"));
for (const f of ["core/sports-catalog", "core/sports", "training-store", "sport-insights"]) vm.runInThisContext(readFileSync(`${ROOT}js/${f}.js`, "utf8"));
globalThis.TitanFormat = require("../js/core/format.js");
globalThis.TitanEffort = require("../js/core/effort.js");
globalThis.TitanProgress = require("../js/core/progress.js");
globalThis.TitanWeekPlan = require("../js/core/week-plan.js");
TitanSports.ensure();
globalThis.TitanAccueil = require("../js/core/accueil.js");
globalThis.TitanMoment = require("../js/app/moment.js");
globalThis.TitanFiche = require("../js/app/fiche.js");
globalThis.TitanNouvelle = require("../js/app/nouvelle-seance.js");
globalThis.TitanPrevoir = require("../js/app/prevoir-seance.js");
globalThis.TitanObjectif = require("../js/app/objectif.js");
const V = require("../js/app/objectifs.js");
const plat = (h) => h.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const NOW = new Date("2026-12-24T12:00:00");
const course = (jour, km, sport = "running") => ({ id: `s${jour}${km}`, client_event_id: `s${jour}${km}`, sport, unit: "km", val: km, date: `2026-12-${jour}T10:00:00Z`, details: { duration: km * 5.5 } });
const LOGS = [course("02", 12), course("06", 9), course("10", 14), course("15", 10), course("20", 15.8), course("22", 11.2)];
const goal = (plus = {}) => ({ id: "g1", title: "100 km en décembre", metric: "distance", target: 100, sport: "running", start_date: "2026-12-01", end_date: "2026-12-31", archived_at: null, revision: 1, ...plus });

test("la courbe cumulée : un point par jour, rien après aujourd'hui, le rythme attendu en face", () => {
  const c = TitanAccueil.cumul(goal(), LOGS, { now: NOW });
  assert.equal(c.jours.length, 31);
  assert.equal(c.valeurs[0], 0);
  assert.equal(c.valeurs[1], 12);
  assert.equal(c.valeurs[23], 72);
  assert.equal(c.valeurs[24], null, "demain n'a pas encore de valeur");
  assert.equal(c.attendu.at(-1), 100);
  assert.equal(Math.round(c.aujourdhui), 77);
  assert.equal(c.rythme, "dedans");
  assert.equal(TitanAccueil.cumul(goal({ target: 60 }), LOGS, { now: NOW }).rythme, "avance");
  assert.equal(TitanAccueil.cumul(goal({ target: 200 }), LOGS, { now: NOW }).rythme, "apres");
  const jours = TitanAccueil.cumul(goal({ metric: "days", target: 12, sport: null }), [...LOGS, course("22", 3, "walking")], { now: NOW });
  assert.equal(jours.valeurs[23], 6, "deux séances le même jour n'en font qu'un");
  assert.ok(TitanAccueil.cumul(goal({ start_date: "2026-01-01", end_date: "2026-12-31" }), LOGS, { now: NOW }).jours.length <= 62, "une longue période se lit par semaines");
});

test("PLA-09 : la page d'un objectif dit ce qu'il reste en séances ; PLA-10 : jamais d'XP", () => {
  const h = V.pageHtml(goal(), LOGS, { now: NOW });
  assert.match(plat(h), /^72 km sur 100 Encore 28 km en 8 jours : 3 séances comme d’habitude\./);
  assert.match(plat(h), /Séances comptées Course à pied/);
  // Règle changée par F39 : le geste suit la phrase au lieu de rester collé au bas de l'écran, où il couvrait une séance.
  assert.match(plat(h), /comme d’habitude\. Prévoir une séance /);
  assert.equal([...h.matchAll(/href="\/journal\?session=/g)].length, 5);
  assert.match(plat(h), /Toutes les séances/);
  assert.doesNotMatch(plat(h), /XP|crédit/i);
});

test("au départ d'un objectif, un écart qui s'arrondit à zéro se dit « Dans le rythme », jamais « 0 séance »", () => {
  const debut = (plus, logs, now) => plat(V.pageHtml(goal({ title: "Un objectif", sport: null, ...plus }), logs, { now: new Date(`2026-12-${now}T12:00:00`) }));
  // Douze séances en un mois : le premier jour, 0,4 séance attendue. Le deuxième, 0,8.
  const seances = { metric: "sessions", target: 12 };
  const rien = debut(seances, [], "01");
  assert.match(rien, /Dans le rythme/); assert.doesNotMatch(rien, /serait à/);
  assert.match(debut(seances, [], "02"), /Un rythme régulier serait à 1 séance/);
  const une = debut(seances, [course("02", 5)], "02");
  assert.match(une, /Dans le rythme/); assert.doesNotMatch(une, /0 séance d’avance/);
  // Un nombre attendu déjà atteint n'est pas un retard : 2 séances faites, 2,3 attendues.
  assert.match(debut(seances, [course("02", 5), course("03", 5)], "06"), /Dans le rythme/);
  assert.match(debut({ metric: "distance", target: 31 }, [course("02", 2.1)], "02"), /0,1 km d’avance|100 m d’avance/, "cent mètres d'avance restent dits");
});

test("une cible à virgule se lit entière : 21 km sur 21,1, jamais « 21 km sur 21 »", () => {
  const semi = goal({ title: "Un semi en décembre", target: 21.1 }), logs = [course("02", 12), course("06", 9)];
  assert.match(plat(V.pageHtml(semi, logs, { now: NOW })), /^21 km sur 21,1 Encore 100 m/);
  assert.match(plat(V.listeHtml([{ ...semi, end_date: "2026-12-20" }], logs, { now: NOW })), /21 km sur 21,1/);
  assert.match(plat(V.pageHtml(goal(), LOGS, { now: NOW })), /^72 km sur 100 /, "une cible ronde reste ronde");
});

test("un objectif atteint, terminé ou à venir garde une phrase et un geste", () => {
  assert.match(plat(V.pageHtml(goal({ target: 60 }), LOGS, { now: NOW })), /72 km sur 60 Objectif atteint\. Nouvel objectif/);
  assert.match(plat(V.pageHtml(goal({ end_date: "2026-12-20" }), LOGS, { now: NOW })), /60,8 km sur 100 Terminé le 20 décembre\. Recommencer/);
  assert.match(plat(V.pageHtml(goal({ start_date: "2026-12-28", end_date: "2027-01-28" }), LOGS, { now: NOW })), /Commence le 28 décembre\. Prévoir une séance/);
  assert.doesNotMatch(V.pageHtml(goal({ start_date: "2026-12-28", end_date: "2027-01-28" }), LOGS, { now: NOW }), /data-graphique/);
  assert.match(plat(V.pageHtml(goal({ archived_at: "2026-12-20T00:00:00Z" }), LOGS, { now: NOW })), /Archivé\S* Restaurer/);
});

test("PLA-11 : la première proposition est dans le sport le plus pratiqué", () => {
  const noms = (logs, favoris) => V.modeles({ logs, favoris, now: NOW }).map((m) => m.title.replace(/\s/g, " "));
  assert.equal(noms(LOGS)[0], "100 km de course");
  assert.equal(noms([course("02", 30, "cycling"), course("03", 40, "cycling"), course("04", 8)])[0], "300 km de vélo");
  assert.equal(noms([{ ...course("02", 0, "muscu_gym"), unit: "kg", val: 5000 }])[0], "12 séances de muscu");
  assert.equal(noms([], ["yoga"])[0], "12 séances de yoga");
  assert.equal(noms([]).length, 3, "sans aucun sport connu, seulement les propositions pour tous les sports");
  for (const m of V.modeles({ logs: LOGS, favoris: [], now: NOW })) assert.ok(m.target > 0 && m.days >= 7);
});

test("le nom proposé suit la mesure, le sport et le mois", () => {
  const n = (v) => V.nomPropose(v).replace(/\s/g, " ");
  assert.equal(n({ metric: "distance", target: 100, sport: "running", start_date: "2026-12-01", end_date: "2026-12-31" }), "100 km de course en décembre");
  assert.equal(n({ metric: "days", target: 12, sport: "", start_date: "2026-12-24", end_date: "2027-01-20" }), "12 jours de sport");
  assert.equal(n({ metric: "minutes", target: 600, sport: "yoga", start_date: "2026-12-24", end_date: "2027-01-20" }), "10 h de yoga");
  assert.equal(n({ metric: "sessions", target: 1, sport: "", start_date: "2026-12-24", end_date: "2027-01-20" }), "1 séance de sport");
});

test("une valeur refusée nomme son champ et dit quoi écrire", () => {
  const bon = { title: "x", metric: "distance", target: 100, sport: null, start_date: "2026-12-01", end_date: "2026-12-31" };
  assert.equal(V.verifier(bon), null);
  for (const [plus, champ] of [[{ title: " " }, "title"], [{ target: 0 }, "target"], [{ target: NaN }, "target"], [{ target: 1000001 }, "target"], [{ metric: "days", target: 2.5 }, "target"], [{ metric: "sessions", target: 2.5 }, "target"], [{ start_date: "" }, "start_date"], [{ end_date: "" }, "end_date"], [{ end_date: "2026-11-30" }, "end_date"], [{ end_date: "2028-12-31" }, "end_date"]]) {
    const r = V.verifier({ ...bon, ...plus });
    assert.equal(r?.champ, champ, JSON.stringify(plus));
    assert.ok(r.phrase.length > 8);
  }
});

test("la liste : en cours, terminés, archivés d'un toucher ; vide, quatre propositions", () => {
  const h = V.listeHtml([goal(), goal({ id: "g2", title: "Fini", end_date: "2026-12-20" }), goal({ id: "g3", title: "Rangé", archived_at: "2026-12-01T00:00:00Z" })], LOGS, { now: NOW });
  assert.match(plat(h), /100 km en décembre 72 km sur 100 Encore 28 km en 8 jours Terminés Fini Pas atteint : 60,8 km sur 100 Archivés 1 objectif/);
  assert.match(h, /href="\/objectifs\?archives"/);
  assert.doesNotMatch(plat(h), /Rangé/);
  const vide = V.listeHtml([], LOGS, { now: NOW });
  assert.equal([...vide.matchAll(/data-modele="/g)].length, 4);
  assert.match(plat(V.listeHtml([goal({ archived_at: "2026-12-01T00:00:00Z" })], LOGS, { now: NOW, archives: true })), /^100 km en décembre/);
});

test("la période choisie remplit les dates, et des dates connues retrouvent leur période", () => {
  assert.deepEqual(V.datesDe("mois", NOW), { start_date: "2026-12-01", end_date: "2026-12-31" });
  assert.deepEqual(V.datesDe("mois4", NOW), { start_date: "2026-12-24", end_date: "2027-01-20" });
  for (const id of ["semaine", "mois4", "mois", "trimestre"]) assert.equal(V.periodeDe(V.datesDe(id, NOW), NOW), id);
  assert.equal(V.periodeDe({ start_date: "2026-12-03", end_date: "2026-12-09" }, NOW), "");
});

test("PLA-09 : un objectif qui commence dit « 0 km » ou « 0 min », jamais un tiret", () => {
  const DEBUT = new Date(2026, 11, 2, 12);
  for (const [metric, target, attendu] of [["distance", 100, /^0 km sur 100 Encore 100 km/], ["minutes", 600, /^0 min sur 10 h Encore 10 h/], ["days", 12, /^0 sur 12 jours Encore 12 jours/]]) {
    const h = plat(V.pageHtml(goal({ metric, target }), [], { now: DEBUT }));
    assert.match(h, attendu);
    assert.doesNotMatch(h.split("Encore")[0], /—/);
    assert.match(h, new RegExp(`Encore .*régulier serait à [^—]*? 0 `), "l'axe part de zéro");
  }
  assert.match(plat(V.listeHtml([goal({ target: 100 })], [], { now: DEBUT })), /0 km sur 100 Encore 100 km en 30 jours$/);
  // F20 : la même page à huit jours de la fin. Cent kilomètres ne se réclament plus, ni dans la liste.
  const tard = plat(V.pageHtml(goal({ metric: "distance", target: 100 }), [], { now: NOW }));
  assert.match(tard, /^0 km sur 100 Encore 8 jours\. Prévoir une séance Un rythme/);
  assert.doesNotMatch(tard, /Encore 100/);
  assert.match(plat(V.listeHtml([goal({ target: 100 })], [], { now: NOW })), /0 km sur 100 Encore 8 jours$/);
});

test("les favoris ne changent que ce qui est proposé : un objectif enregistré se lit à l'identique", () => {
  const liste = (favoris) => V.listeHtml([goal()], LOGS, { now: NOW, favoris });
  assert.equal(liste(["yoga", "padel"]), liste([]));
  assert.notEqual(V.listeHtml([], [], { now: NOW, favoris: ["yoga"] }), V.listeHtml([], [], { now: NOW, favoris: [] }), "sans objectif, les propositions suivent les favoris");
});
