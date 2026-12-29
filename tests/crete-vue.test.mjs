// F20 : la crête sur la page d'un objectif. Avec elle, la courbe du rythme et le « comme d'habitude » s'effacent ; sans elle, rien ne change.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url), ROOT = new URL("..", import.meta.url).pathname;
globalThis.titanIcon = () => "<svg></svg>";
globalThis.window = globalThis;
require("../js/textes/fr.js");
require("../js/textes/crete.js");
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
globalThis.TitanCretePlan = require("../js/core/crete-plan.js");
globalThis.TitanChaine = require("../js/core/chaine.js");
const O = require("../js/app/objectifs.js"), V = require("../js/app/crete-vue.js");

const plat = (h) => h.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const NOW = new Date("2026-12-24T12:00:00"), OBJECTIF = { id: "g1", title: "Semi", metric: "distance", target: 100, sport: "running", start_date: "2026-12-07", end_date: "2027-01-03", archived_at: null, revision: 1 };
const LIGNES = [["07", 1], ["09", 1], ["14", 1], ["16", 0], ["21", 1], ["26", 0], ["28", 0], ["30", 0]].map(([j, faite], i) => ({ id: `a${i}`, link_id: "lea", planned_date: `2026-12-${j}`, moved_date: null, status: faite ? "completed" : "accepted", session_id: faite ? `s${i}` : null }));
const LOGS = LIGNES.filter((l) => l.session_id).map((l) => ({ id: l.session_id, client_event_id: l.session_id, sport: "running", unit: "km", val: 9, date: `${l.planned_date}T10:00:00Z`, details: { duration: 50 } }));
const LU = { rows: LIGNES, liens: { lea: "active" }, noms: { lea: "Léa" } }, crete = (o = {}) => V.html(OBJECTIF, LOGS, { lu: LU, now: NOW, ...o });

test("la crête dit la semaine, ce qui est fait, ce qui reste et avec qui", () => {
  const h = crete(), dit = plat(h);
  assert.match(dit, /^Semaine 3 sur 4 1 séance faite, encore 1 avec Léa /);
  assert.doesNotMatch(h, /t-legende">[^<]*(neige|haut)/i, "pas de légende : chaque sommet se lit au doigt et au clavier");
  assert.match(h, /<svg viewBox="0 0 350 \d+"[^>]*aria-hidden="true"/, "un dessin muet, dit autrement");
});

test("chaque semaine se lit : curseur sur la semaine en cours, et tableau", () => {
  const h = crete(), rangs = [...h.matchAll(/<th scope="row">(.*?)<\/th><td>(.*?)<\/td>/g)].map((m) => `${m[1]} | ${m[2]}`);
  assert.deepEqual(rangs, ["Semaine 1, du 7 déc. au 13 déc. | 2 séances faites, semaine complète", "Semaine 2, du 14 déc. au 20 déc. | 1 séance faite", "Semaine 3, du 21 déc. au 27 déc. | 1 séance faite, encore 1", "Semaine 4, du 28 déc. au 3 janv. | 2 séances prévues"]);
  assert.match(h, /<input type="range" class="gr-lecture" min="0" max="3" step="1" value="2"[^>]*aria-valuetext="Semaine 3/);
});

test("les repères : la semaine en cours, et les dates qui ne la touchent pas", () => {
  const lire = (o) => [...crete(o).matchAll(/<div class="gr-x.*?<\/div>/gs)][0][0].replace(/<[^>]+>/g, "|").split("|").filter(Boolean);
  assert.deepEqual(lire(), ["7 déc.", "Semaine 3"]);
  assert.deepEqual(lire({ now: new Date("2026-12-08T12:00:00") }), ["Semaine 1", "3 janv."]);
  assert.deepEqual(lire({ now: new Date("2027-02-01T12:00:00") }), ["7 déc.", "3 janv."]);
});

test("pas de coach, pas de programme, pas de dates utiles : pas de crête", () => {
  assert.equal(V.html(OBJECTIF, LOGS, { now: NOW }), "");
  assert.equal(V.html({ ...OBJECTIF, end_date: "2026-12-08" }, LOGS, { lu: LU, now: NOW }), "");
});

test("avec la crête, la courbe et le « comme d'habitude » s'effacent ; sans elle, la page est celle d'avant", () => {
  const avec = O.pageHtml(OBJECTIF, LOGS, { now: NOW, crete: crete() }), sans = O.pageHtml(OBJECTIF, LOGS, { now: NOW });
  assert.doesNotMatch(avec, /oj-courbe/);
  assert.match(plat(avec), /Encore 64 km en 11 jours\. Prévoir une séance Semaine 3 sur 4/);
  assert.match(plat(avec), /Séances comptées/);
  assert.match(sans, /oj-courbe/);
  assert.match(plat(sans), /comme d’habitude\./);
  assert.equal(O.pageHtml(OBJECTIF, LOGS, { now: NOW, crete: "" }), sans);
});

test("un visiteur n'a pas de coach : rien n'est demandé au serveur", async () => {
  assert.deepEqual(await V.lire({ moi: "guest_1", visiteur: true, client: { rpc: () => assert.fail("aucun appel") } }), { rows: [], liens: {}, noms: {} });
});

test("un refus du serveur remonte : la page garde alors sa courbe", async () => {
  await assert.rejects(V.lire({ moi: "a", visiteur: false, client: { rpc: async () => ({ error: new Error("500") }) } }), /500/);
  await assert.rejects(V.lire({ moi: "a", visiteur: false, client: null }), /UNAVAILABLE/);
});
