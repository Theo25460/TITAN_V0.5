// L4 (PLA-02, PLA-06) : ce que la feuille « Prévoir » propose. Les mêmes tuiles que « Nouvelle séance », des mesures tirées du carnet,
// une phrase qui dit ce que le bouton va faire.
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
for (const f of ["core/sports-catalog", "core/sports", "training-store"]) vm.runInThisContext(readFileSync(`${ROOT}js/${f}.js`, "utf8"));
globalThis.TitanFormat = require("../js/core/format.js");
globalThis.TitanEffort = require("../js/core/effort.js");
globalThis.TitanProgress = require("../js/core/progress.js");
globalThis.TitanWeekPlan = require("../js/core/week-plan.js");
globalThis.TitanPrevision = require("../js/core/prevision.js");
TitanSports.ensure();
globalThis.TitanNouvelle = require("../js/app/nouvelle-seance.js");
const V = require("../js/app/prevoir-seance.js");
const plat = (h) => h.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const il = (jours) => new Date(Date.now() - jours * 86400000).toISOString();
const course = (jours, km, duree) => ({ id: `c${jours}`, sport: "running", unit: "km", val: km, date: il(jours), details: { duration: duree } });

test("les mesures proposées partent des séances du sport, sinon de valeurs courantes", () => {
  const de = (sport, logs = []) => V.mesures(sport, logs).map((m) => m.libelle.replace(/\s/g, " "));
  assert.deepEqual(de("running"), ["30 min", "45 min", "1 h", "8 km", "10 km"]);
  assert.deepEqual(de("yoga"), ["30 min", "45 min", "1 h"], "aucune distance pour un sport qui n'en a pas");
  assert.deepEqual(de("swimming"), ["30 min", "45 min", "1 h"], "les bassins ne se comptent pas en kilomètres");
  assert.deepEqual(de("running", [course(2, 15.8, 92), course(5, 14, 88), course(9, 16, 95)]), ["1 h 15", "1 h 30", "2 h", "15 km", "20 km"]);
  assert.equal(V.mesures("cycling", []).at(-1).km, 40);
  assert.equal(V.habituelle(V.mesures("running", [])).minutes, 45);
});

test("le bouton dit la séance entière, avec le bon petit mot", () => {
  assert.equal(plat(V.phrase({ sport: "running", minutes: 45 })), "Prévoir 45 min de course");
  assert.equal(plat(V.phrase({ sport: "running", km: 8 })), "Prévoir 8 km de course");
  assert.equal(plat(V.phrase({ sport: "rowing", minutes: 60 })), "Prévoir 1 h d’aviron");
  assert.match(plat(V.phrase({ sport: "yoga" })), /^Prévoir : Yoga$/);
  assert.equal(V.de("Yoga"), "de yoga");
  assert.equal(V.de("Escalade"), "d’escalade");
  assert.equal(V.de("Haltérophilie"), "d’haltérophilie");
  assert.equal(V.de("Handball"), "de handball");
  assert.equal(V.de("HIIT"), "de HIIT");
});

test("la feuille : sept sports et « Tous », une durée déjà choisie, aucun volet ni liste déroulante", () => {
  const h = V.contenu({ jour: "2026-12-25", sport: "running", minutes: 45, km: null, note: "", chaque: false, autre: false }, { logs: [], favoris: ["running", "yoga"], today: "2026-12-24" });
  assert.equal([...h.matchAll(/role="radio"/g)].length, 7);
  assert.match(h, /data-choix="running" aria-checked="true"/);
  assert.match(h, /data-tous/);
  assert.match(plat(h), /30 min 45 min 1 h 8 km 10 km Autre/);
  assert.match(h, /aria-pressed="true"[^>]*data-minutes="45"/);
  assert.match(plat(h), /Répéter chaque semaine Tous les vendredis/);
  assert.match(h, /type="date"[^>]*min="2026-12-24"/);
  assert.doesNotMatch(h, /<select|<details/);
});

test("une mesure écrite à la main se vérifie ; une mesure vide est permise", () => {
  assert.deepEqual(V.verifier({ sport: "running", jour: "2026-12-25", minutes: 45 }, "2026-12-24"), null);
  assert.deepEqual(V.verifier({ sport: "running", jour: "2026-12-25" }, "2026-12-24"), null);
  assert.equal(V.verifier({ sport: "", jour: "2026-12-25" }, "2026-12-24").champ, "sport");
  assert.equal(V.verifier({ sport: "running", jour: "2026-12-23" }, "2026-12-24").champ, "jour");
  assert.equal(V.verifier({ sport: "running", jour: "" }, "2026-12-24").champ, "jour");
  for (const minutes of [4, 601, NaN]) assert.equal(V.verifier({ sport: "running", jour: "2026-12-25", autre: true, minutes }, "2026-12-24").champ, "minutes");
  for (const km of [-1, 1000, NaN]) assert.equal(V.verifier({ sport: "running", jour: "2026-12-25", autre: true, km }, "2026-12-24").champ, "km");
});

test("les favoris ne changent que l'ordre des sports : une séance déjà prévue garde le sien, sa durée et sa note", () => {
  const v = { jour: "2026-12-25", sport: "running", minutes: 45, km: null, note: "Footing", chaque: false, autre: false }, o = { logs: [], today: "2026-12-24" };
  const lire = (favoris) => { const h = V.contenu(v, { ...o, favoris }); return { choisi: h.match(/data-choix="(\w+)" aria-checked="true"/)?.[1], minutes: h.match(/aria-pressed="true"[^>]*data-minutes="(\d+)"/)?.[1], note: /Footing/.test(h), ordre: [...h.matchAll(/data-choix="(\w+)"/g)].map((m) => m[1]) }; };
  const sans = lire([]), avec = lire(["yoga", "padel"]);
  for (const x of [sans, avec]) assert.deepEqual([x.choisi, x.minutes, x.note], ["running", "45", true]);
  assert.notDeepEqual(avec.ordre, sans.ordre);
  assert.ok(avec.ordre.indexOf("yoga") >= 0 && avec.ordre.indexOf("yoga") < 3);
});
