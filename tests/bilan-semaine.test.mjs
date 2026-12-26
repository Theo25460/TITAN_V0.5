// L4 (PLA-07) : le bilan de la semaine dernière. Deux nombres, une phrase seulement si une séance bouge toujours, trois choix ; rien ne
// s'écrit avant « Enregistrer ».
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
globalThis.TitanWeekPlan = require("../js/core/week-plan.js");
TitanSports.ensure();
globalThis.TitanNouvelle = require("../js/app/nouvelle-seance.js");
const V = require("../js/app/bilan-semaine.js");
const plat = (h) => h.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const LUNDI = "2026-12-14";
const jours = (o) => Array.from({ length: 7 }, (_, i) => (o[i] ? { sport: o[i], minutes: 45, note: "" } : null));
const obs = (plus = {}) => ({ kind: "regular", followed: 3, slot: null, suggestion: { kind: "keep" }, ...plus });
const actions = (plus = {}) => ({ open: true, keep: true, move: { from: [3], to: [2, 4] }, pause: true, decided: null, target: "2026-12-21", ...plus });
const r = (plus = {}) => ({ week: LUNDI, target: "2026-12-21", observation: obs(), actions: actions(), followUp: null, ...plus });

test("deux nombres et trois choix, aucun coché d'avance", () => {
  const h = V.contenu(r(), { faites: 3, sur: 4, minutes: 190 }, { kind: "" }, { jours: jours({ 0: "muscu_gym", 3: "running" }) });
  assert.match(plat(h), /^3 sur 4 séances faites 3 h 10 de sport Et cette semaine \? Je garde ma semaine Je déplace une séance Je fais une pause/);
  assert.equal([...h.matchAll(/role="radio"/g)].length, 3);
  assert.doesNotMatch(h, /aria-checked="true"/);
});

test("aucune réponse d'avance : des cercles vides montrent où elle se pose, et l'autre garde le sien quand on répond", () => {
  const dessin = (kind) => V.contenu(r(), { faites: 3, sur: 4, minutes: 190 }, { kind }, { jours: jours({ 0: "muscu_gym", 3: "running" }) });
  for (const kind of ["", "keep"]) assert.match(dessin(kind), /class="choix liste cercles" role="radiogroup"/);
});

test("une phrase seulement quand une séance bouge ou manque plusieurs fois", () => {
  assert.equal(V.constat(obs()), "");
  assert.equal(V.constat(obs({ kind: "mixed" })), "");
  assert.equal(V.constat(obs({ kind: "short" })), "");
  const slot = { index: 3, sport: "running", moved: 2, missed: 0, days: [{ day: 2, n: 2 }] };
  assert.equal(V.constat(obs({ kind: "moved", slot })), "Course du jeudi : déplacée 2 fois en 3 semaines.");
  assert.equal(V.constat(obs({ kind: "missed", slot: { ...slot, moved: 0, missed: 2 } })), "Course du jeudi : non faite 2 fois en 3 semaines.");
});

test("déplacer : la séance, les jours libres, « Répéter chaque semaine » ; la proposition est celle du constat", () => {
  const choix = V.depart(r({ observation: obs({ kind: "moved", slot: { index: 3, sport: "running", moved: 2, missed: 0, days: [] }, suggestion: { kind: "move", from: 3, to: 2, scope: "next" } }) }), "move");
  assert.deepEqual(choix, { kind: "move", from: 3, to: 2, scope: "next" });
  const h = V.contenu(r(), { faites: 3, sur: 4, minutes: 0 }, choix, { jours: jours({ 0: "muscu_gym", 3: "running" }), apercu: "x" });
  assert.match(plat(h), /Séance Course, jeudi Vers Mercredi Vendredi Répéter chaque semaine/);
  assert.match(h, /data-vers="2"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-vers="2"/);
  assert.deepEqual(V.depart(r(), "move"), { kind: "move", from: 3, to: 2, scope: "next" }, "sans proposition, le premier jour libre");
  assert.deepEqual(V.depart(r(), "pause"), { kind: "pause" });
});

test("ce qui n'est pas possible n'est pas proposé", () => {
  const h = plat(V.contenu(r({ actions: actions({ move: null, pause: false }) }), { faites: 1, sur: 1, minutes: 30 }, { kind: "" }, { jours: jours({}) }));
  assert.doesNotMatch(h, /déplace|pause/);
  assert.doesNotMatch(plat(V.contenu(r({ actions: actions({ open: false }) }), { faites: 1, sur: 1, minutes: 30 }, { kind: "" }, { jours: jours({}) })), /Et cette semaine/);
});
