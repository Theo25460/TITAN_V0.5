// L4 (PLA-04, PLA-05, PLA-08) : l'écran d'un programme. Trois questions pour le créer, une rangée par semaine, les étapes, et chaque
// changement dit ce qu'il va faire avant d'être écrit.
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
globalThis.TitanFormat = require("../js/core/format.js");
require("../js/ui/graphiques.js");
for (const f of ["core/sports-catalog", "core/sports", "training-store"]) vm.runInThisContext(readFileSync(`${ROOT}js/${f}.js`, "utf8"));
globalThis.TitanEffort = require("../js/core/effort.js");
globalThis.TitanProgress = require("../js/core/progress.js");
const W = (globalThis.TitanWeekPlan = require("../js/core/week-plan.js"));
globalThis.TitanPrevision = require("../js/core/prevision.js");
const TB = (globalThis.TitanTrainingBlock = require("../js/core/training-block.js"));
globalThis.TitanProgrammes = require("../js/core/programme.js");
TitanSports.ensure();
globalThis.TitanNouvelle = require("../js/app/nouvelle-seance.js");
globalThis.TitanMoment = require("../js/app/moment.js");
globalThis.TitanFiche = require("../js/app/fiche.js");
globalThis.TitanPrevoir = require("../js/app/prevoir-seance.js");
const V = require("../js/app/programme.js");

const plat = (h) => h.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const CREE = "2026-12-24", LUNDI = "2026-12-28";
const proposer = (r = {}, o = {}) => TitanProgrammes.proposer({ sport: "running", date: "2027-02-07", fois: 3, titre: "Course, 20 km", but: { metric: "distance", target: 20 }, ...r }, { schedule: {}, logs: [], today: CREE, ...o });
const creer = (r = {}) => TB.create({}, proposer(r).input, { today: CREE, at: `${CREE}T10:00:00.000Z` });
const voir = (schedule, id, today, logs = []) => TB.view(schedule, logs, id, { today, logs });
const course = (jour, km = 8, min = 45) => ({ id: `c${jour}`, sport: "running", unit: "km", val: km, date: `${jour}T10:00:00.000Z`, details: { duration: min } });

test("créer : trois questions, une proposition, un bouton", () => {
  const v = { sport: "running", date: "2027-02-07", fois: 3 }, h = V.nouveauHtml(v, { p: proposer(), logs: [], favoris: [], schedule: {}, today: CREE }), t = plat(h);
  assert.match(t, /Quel sport/);
  assert.match(t, /Pour quand/);
  assert.match(t, /Combien de fois par semaine/);
  assert.match(t, /6 semaines, du 28 décembre au 7 février/);
  assert.equal([...h.matchAll(/class="bt[^"]* p[^"]*"|data-creer/g)].filter((m) => /data-creer/.test(m[0])).length, 1);
  assert.equal([...h.matchAll(/role="radio"/g)].length, 7 + 4 + 7, "sept sports, quatre durées, sept réponses");
  assert.match(h, /data-choix="6"[^>]*aria-checked="true"/, "la date tombe dans six semaines");
  assert.match(t, /4 sem\. 6 sem\. 8 sem\. 12 sem\./, "quatre réponses courtes sur une ligne");
  assert.doesNotMatch(h, /<select|<details/);
});

test("une date refusée le dit à la place de la proposition, et rien ne se crée", () => {
  const h = V.nouveauHtml({ sport: "running", date: "2027-01-01", fois: 3 }, { p: null, faute: "DATE_PROCHE", logs: [], favoris: [], schedule: {}, today: CREE });
  assert.match(plat(h), /Choisis une date dans deux semaines au moins\./);
  assert.match(h, /data-creer[^>]*disabled|disabled[^>]*data-creer/);
});

test("la page : où j'en suis, le but, chaque semaine sur une rangée, les étapes", () => {
  const { schedule, block } = creer(), logs = [course("2026-12-29"), course("2026-12-31"), course("2027-01-05")];
  const h = V.pageHtml(voir(schedule, block.id, "2027-01-06", logs), { today: "2027-01-06" }), t = plat(h);
  assert.match(t, /Semaine 2 sur 6/);
  assert.match(t, /20 km, le 7 février/);
  assert.equal([...h.matchAll(/data-semaine="\d"/g)].length, 6);
  assert.match(h, /data-semaine="0"[^]*?href="\/prevoir\?vue=semaine&amp;semaine=1"|href="\/prevoir\?vue=semaine&amp;semaine=1"[^>]*data-semaine="0"/, "une semaine passée s'ouvre dans le Planning");
  assert.match(plat(h.slice(h.indexOf('data-semaine="0"'), h.indexOf('data-semaine="1"'))), /2 sur 3/);
  assert.match(h, /<button[^>]*data-semaine="2"/, "une semaine à venir se modifie");
  assert.match(t, /Semaine 4 .*allégée/);
  assert.match(t, /Étapes/);
  assert.match(t, /Sortie de 12 km/);
  assert.match(t, /Ajouter une étape/);
  assert.match(t, /Comparer deux versions/);
  assert.doesNotMatch(t, /bloc|jalon|scénario|semaine type|variante| · /i, "les mots du modèle ne sortent pas");
});

test("un but sans mesure dit sa date et les jours qui restent, sans répéter le nom du programme", () => {
  const p = proposer({ but: null, titre: "Course, avant le 7 février" }), { schedule, block } = TB.create({}, p.input, { today: CREE, at: `${CREE}T10:00:00.000Z` });
  const dire = (today) => plat(V.pageHtml(voir(schedule, block.id, today), { today }).split("pr-semaines")[0]);
  assert.match(dire(CREE), /Le 7 février Dans 45 jours/);
  assert.doesNotMatch(dire(CREE), /avant le|C’est aujourd’hui|C’est fait/);
  assert.match(dire("2027-02-07"), /Le 7 février C’est aujourd’hui C’est fait/);
});

test("la proposition compte le sport du programme, la page dit qu'elle compte tous les sports", () => {
  const schedule = { tuesday: { sport: "muscu_gym", minutes: 60, note: "" } }, p = proposer({}, { schedule }), h = V.propositionHtml(p, "", { sport: "running" });
  const seule = p.input.weeks[0].days.reduce((n, d) => n + (d?.sport === "running" ? d.minutes : 0), 0);
  assert.match(plat(h), new RegExp(`${TitanFormat.duration(seule).replace(/\s/g, "\\s")} la première semaine`));
  assert.ok(h.includes(TitanFormat.duration(seule)) || plat(h).includes(plat(TitanFormat.duration(seule))));
  assert.deepEqual(p.minutes[0], seule);
  const { schedule: ecrit, block } = TB.create(schedule, p.input, { today: CREE, at: `${CREE}T10:00:00.000Z` });
  assert.match(plat(V.pageHtml(voir(ecrit, block.id, LUNDI), { today: LUNDI })), /en tout, tous sports/);
});

test("une étape à cocher se coche, une étape mesurée se lit", () => {
  let { schedule, block } = creer({ but: null });
  schedule = TB.setMilestone(schedule, block.id, { title: "Repérer le parcours", week: 1, kind: "declared" }, { today: CREE, at: `${CREE}T11:00:00.000Z` }).schedule;
  const id = Object.keys(schedule.blocks[block.id].milestones)[0], avant = V.pageHtml(voir(schedule, block.id, LUNDI), { today: LUNDI });
  assert.match(avant, new RegExp(`data-fait="${id}"`));
  schedule = TB.declare(schedule, block.id, { milestone: id, done: true }, { today: LUNDI, at: `${LUNDI}T09:00:00.000Z` }).schedule;
  const apres = V.pageHtml(voir(schedule, block.id, LUNDI), { today: LUNDI });
  assert.doesNotMatch(apres, new RegExp(`data-fait="${id}"`));
  assert.match(plat(apres), /Repérer le parcours Fait le 28 décembre/);
});

test("un programme retiré ou terminé se lit et se refait, sans rien proposer d'autre", () => {
  const { schedule, block } = creer(), r = TB.remove(schedule, block.id, { today: LUNDI, at: `${LUNDI}T09:00:00.000Z` });
  const h = V.pageHtml(voir(r.schedule, block.id, LUNDI), { today: LUNDI });
  assert.match(plat(h), /Retiré le 28 décembre/);
  assert.doesNotMatch(h, /data-etape-nouvelle|data-comparer|<button[^>]*data-semaine/);
  assert.match(h, /data-refaire/);
  assert.match(plat(V.pageHtml(voir(schedule, block.id, "2027-03-01"), { today: "2027-03-01" })), /Terminé le 7 février/);
});

test("chaque changement s'annonce en phrases courtes", () => {
  const { schedule, block } = creer(), o = { today: LUNDI, at: `${LUNDI}T09:00:00.000Z` }, dit = (r) => V.apercu(r.preview).map((x) => plat(x));
  const decale = dit(TB.shift(schedule, block.id, { from: 2, weeks: 1 }, o));
  assert.match(decale[0], /^\d semaines changent à partir du 11 janvier\.$/);
  assert.ok(decale.some((x) => /étapes? change/.test(x)), decale.join(" | "));
  assert.ok(decale.some((x) => /Le programme finit après ta date\./.test(x)), decale.join(" | "));
  const retire = dit(TB.remove(schedule, block.id, o));
  assert.match(retire[0], /semaines changent à partir du 4 janvier\./);
  for (const x of [...decale, ...retire]) assert.ok(x.split(/\s+/).length <= 14, x);
});

test("la semaine vide propose trois programmes prêts à l'emploi", () => {
  const h = V.modelesHtml({ logs: [course("2026-12-20")], favoris: [], schedule: {}, today: CREE }), t = plat(h);
  assert.equal([...h.matchAll(/href="\/prevoir\?programme=nouveau&amp;modele=(\w+)"/g)].map((m) => m[1]).join(), "endurance,routine,reprise");
  assert.match(t, /Préparer une sortie longue/);
  assert.match(t, /Course, 6 semaines/);
});

test("tous mes programmes : en cours, à venir, puis passés", () => {
  const { schedule, block } = creer(), h = V.listeHtml([voir(schedule, block.id, "2027-03-01")], []);
  assert.match(plat(h), /Passés .*Course, 20 km/);
  assert.match(plat(V.listeHtml([], [])), /Aucun programme/);
  assert.match(plat(V.listeHtml([], [{ id: "s1", title: "Course ou vélo", start: LUNDI, count: 4 }])), /Comparaisons .*Course ou vélo/);
});

test("les favoris ne changent que les modèles proposés : un programme enregistré ne les lit pas", () => {
  assert.notEqual(plat(V.modelesHtml({ logs: [], favoris: ["cycling"], schedule: {}, today: CREE })), plat(V.modelesHtml({ logs: [], favoris: [], schedule: {}, today: CREE })));
  assert.doesNotMatch(V.pageHtml.toString() + V.listeHtml.toString() + TB.view.toString() + TB.create.toString(), /favori/i);
});
