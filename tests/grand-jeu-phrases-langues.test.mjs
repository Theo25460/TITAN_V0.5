// Le grand jeu, préparation : ce que disent les habitants (tools/grand-jeu/phrases), en anglais et en allemand.
// La langue change le texte, jamais le choix : même phrase, même identifiant, mêmes valeurs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SITUATIONS } from "../tools/grand-jeu/phrases/situations.mjs";
import { VOIX, COMMUN } from "../tools/grand-jeu/phrases/voix/index.mjs";
import { LANGUES } from "../tools/grand-jeu/phrases/langues/index.mjs";
import { lire, phrase, possibles, remplir, traduire } from "../tools/grand-jeu/phrases/choisir.mjs";
import { faits } from "../tools/grand-jeu/phrases/faits.mjs";
import { seanceDeTitan } from "../tools/grand-jeu/phrases/depuis-titan.mjs";
import { pageLangues } from "../tools/grand-jeu/phrases/lecture.mjs";
import { produire } from "../tools/build-village.mjs";

const VOIX_TOUTES = [...Object.values(VOIX), COMMUN], AUTRES = Object.values(LANGUES);
const trous = (t) => [...new Set([...t.matchAll(/\{(\w+)\}/g)].map(([, nom]) => (nom === "deQuand" ? "quand" : nom)))].sort();
const toutes = VOIX_TOUTES.flatMap((v) => Object.entries(v.phrases).flatMap(([situation, l]) => l.map((p, i) => ({ habitant: v.id, situation, i, modele: lire(p).modele }))));
const net = (t) => t.replace(/\u00a0/g, " ");

test("aucune phrase sans traduction, aucune en trop, les mêmes valeurs", () => {
  assert.ok(toutes.length > 900);
  for (const L of AUTRES) {
    assert.deepEqual(Object.keys(L.textes).sort(), VOIX_TOUTES.map((v) => v.id).sort(), L.code);
    for (const v of VOIX_TOUTES) {
      assert.deepEqual(Object.keys(L.textes[v.id]).sort(), Object.keys(v.phrases).sort(), `${L.code} ${v.id}`);
      for (const [s, l] of Object.entries(v.phrases)) assert.equal(L.textes[v.id][s].length, l.length, `${L.code} ${v.id}/${s}`);
    }
    for (const p of toutes) {
      const t = L.textes[p.habitant][p.situation][p.i], ou = `${L.code} ${p.habitant}/${p.situation}/${p.i} : ${t}`;
      assert.ok(typeof t === "string" && t.trim() === t && t.length > 3, ou);
      assert.deepEqual(trous(t), trous(p.modele), ou);
      assert.notEqual(t, p.modele, ou);
    }
  }
  assert.throws(() => traduire(LANGUES.en, { habitant: "gil", situation: "calme", i: 99 }, {}), /sans traduction/);
});

// Les valeurs qui prennent le plus de place, pour chaque valeur séparément : le jour le plus long, une heure du soir, une grande distance.
const BRUTS = [{ age: 3, nomDuJour: "mercredi" }, { age: 3, nomDuJour: "jeudi" }, { age: 8, nomDuJour: "mercredi" }, { age: 1, nomDuJour: "lundi" }].flatMap((q) => [105, 48].map((enMinutes) => ({ ...q, enMinutes, enKm: 102.5, enMetres: 1500, monte: 1240, debut: 1335 })));
const FR = BRUTS.map((b) => ({ ...b, quand: b.age === 1 ? "hier" : b.age === 8 ? "la semaine dernière" : b.nomDuJour, deQuand: b.age === 1 ? "d’hier" : b.age === 8 ? "de la semaine dernière" : `de ${b.nomDuJour}`, km: "102,5", metres: "1 500", denivele: "1 240", minutes: "48", duree: b.enMinutes === 105 ? "1 h 45" : "48 minutes", heure: "22 h 15" }));
test("les bulles : 90 signes au plus dans les trois langues, avec les valeurs les plus longues", () => {
  for (const p of toutes) for (const f of FR) {
    for (const t of [remplir(p.modele, f), ...AUTRES.map((L) => traduire(L, p, f))]) assert.ok([...t].length <= 90, `${[...t].length} signes. ${p.habitant}/${p.situation} : ${t}`);
  }
});

test("le ton : le même qu'en français, et rien d'oublié en route", () => {
  for (const L of AUTRES) {
    const vues = new Set();
    for (const p of toutes) {
      const t = L.textes[p.habitant][p.situation][p.i], dit = `${L.code} ${p.habitant}/${p.situation} : ${t}`;
      assert.doesNotMatch(t, /['"–—«»]|\.\.\.|\s-\s| {2}| [.,!?;:]/u, `ponctuation. ${dit}`);
      assert.match(t, /[.!?“”]$/u, `fin. ${dit}`);
      assert.doesNotMatch(t, /(?<!\p{L})(?:séances?|vous|tu|avec|dans|c’est|hier soir|aujourd’hui)(?!\p{L})/iu, `du français. ${dit}`);
      assert.doesNotMatch(t, /injur|wound|sick|(?<!\p{L})(?:hurt|pain|health|fitness|calori\p{L}*|premium|subscri\p{L}*|TITAN)(?!\p{L})|tired of|verletz|schmerz|krank|Gesundheit|Kalorie|Abo(?!\p{L})/iu, dit);
      assert.doesNotMatch(t, /[Ww]orkout|(?<!\p{L})Training(?!\p{L})|trainier/u, `un seul mot par chose. ${dit}`);
      assert.doesNotMatch(t, /you (?:should|must|need to) (?!have)|keep it up|well done|one more session|don’t give up|(?<!\p{L})du (?:musst|solltest)|weiter so/iu, `morale. ${dit}`);
      if (L.code === "de") assert.doesNotMatch(t, /(?<!\p{L})(?:Ihnen|Läufer|Sportler|Schwimmer|Radfahrer|Kletterer|Freund|Champion)(?!\p{L})/u, `tutoiement sans genre. ${dit}`);
      if (["isaure", "gil"].includes(p.habitant)) assert.doesNotMatch(t, /!/, `Isaure et Gil ne s'exclament pas. ${dit}`);
      assert.ok(!vues.has(t), `deux fois. ${dit}`); vues.add(t);
    }
  }
});

let n = 0;
const log = (sport, jour, o = {}) => ({ id: `l${++n}`, sport, unit: o.metres ? "m" : o.km ? "km" : "min", val: o.metres ?? o.km ?? o.minutes, date: `${jour}T${o.a || "10:00"}:00Z`, details: { duration: o.minutes, timezone: "Europe/Paris", ...(o.monte ? { elevation: o.monte } : {}), ...(o.a ? { zoneSource: "file" } : {}) } });
const entree = (logs, jour) => { const s = logs.map(seanceDeTitan).filter(Boolean); return { derniere: s[0] ?? null, historique: s.slice(1), complet: true, jour }; };
const JOURNAUX = [
  [], [log("running", "2026-12-28", { km: 12.5, minutes: 64, monte: 320, a: "04:40" })], [log("cycling", "2026-12-22", { km: 84, minutes: 190, monte: 1240 })],
  [log("swimming", "2026-12-24", { metres: 1500, minutes: 35 }), log("running", "2026-12-22", { km: 6, minutes: 34 })], [log("yoga", "2026-12-29", { minutes: 45 })],
  [log("running", "2026-12-22", { km: 10, minutes: 52 }), ...Array.from({ length: 12 }, (_, i) => log("running", new Date(Date.UTC(2026, 11, 14 - i * 6)).toISOString().slice(0, 10), { km: 9.5, minutes: 55 }))],
];
test("la langue ne choisit rien : même phrase, même identifiant, même suite, dans les trois langues", () => {
  let phrases = 0;
  for (const logs of JOURNAUX) for (const jour of ["2026-12-29", "2026-12-31"]) {
    const suites = [null, LANGUES.en, LANGUES.de].map((l) => {
      let dites = [];
      return Array.from({ length: 30 }, (_, k) => { const p = phrase({ ...entree(logs, jour), habitant: VOIX_TOUTES[k % VOIX_TOUTES.length].id, dites, langue: l }); dites = [...dites, p.id]; return p; });
    });
    const seule = phrase({ ...entree(logs, jour), habitant: "gil" });
    assert.deepEqual(phrase({ ...entree(logs, jour), habitant: "gil", langue: null }), seule);
    for (const s of suites.slice(1)) for (const [k, p] of s.entries()) {
      assert.equal(p.id, suites[0][k].id); assert.equal(p.situation, suites[0][k].situation);
      assert.notEqual(p.texte, suites[0][k].texte); assert.doesNotMatch(p.texte, /[{}]|undefined|null|NaN/); phrases++;
    }
  }
  assert.ok(phrases > 600);
  assert.throws(() => phrase({ ...entree([], "2026-12-29"), habitant: "gil", langue: "en" }), TypeError, "un nom de langue n'est pas un paquet");
});

test("les mêmes nombres, écrits comme là-bas", () => {
  const f = faits(entree(JOURNAUX[1], "2026-12-29")), v = (code, x = f) => Object.fromEntries(Object.entries(LANGUES[code].valeurs(x)).map(([k, t]) => [k, t && net(t)]));
  assert.deepEqual(v("en"), { quand: "yesterday", deQuand: "yesterday’s", km: "12.5", metres: null, denivele: "320", minutes: "64", duree: "1 h 4 min", heure: "5:40 am" });
  assert.deepEqual(v("de"), { quand: "gestern", deQuand: "von gestern", km: "12,5", metres: null, denivele: "320", minutes: "64", duree: "1 h 4 min", heure: "5:40 Uhr" });
  const velo = faits(entree(JOURNAUX[2], "2026-12-29"));
  assert.deepEqual([v("en", velo).quand, v("de", velo).deQuand, v("en", velo).denivele, v("de", velo).denivele, v("de", velo).duree], ["last week", "von letzter Woche", "1,240", "1.240", "3 h 10 min"]);
  for (const [debut, en, de] of [[0, "12 am", "0 Uhr"], [720, "12 pm", "12 Uhr"], [1335, "10:15 pm", "22:15 Uhr"], [300, "5 am", "5 Uhr"]]) assert.deepEqual([v("en", { ...f, debut, heure: "x" }).heure, v("de", { ...f, debut, heure: "x" }).heure], [en, de]);
  // Chaque valeur connue en français l'est dans les deux autres langues, et seulement elle.
  for (const logs of JOURNAUX) for (const jour of ["2026-12-29", "2027-01-20"]) { const x = faits(entree(logs, jour)); for (const code of ["en", "de"]) for (const [k, t] of Object.entries(LANGUES[code].valeurs(x))) assert.equal(Boolean(t), Boolean(x[k]), `${code} ${k}`); }
});

test("chaque phrase possible se dit dans les trois langues, une majuscule au début", () => {
  for (const logs of JOURNAUX) for (const jour of ["2026-12-29", "2026-12-31"]) {
    const f = faits(entree(logs, jour));
    for (const v of VOIX_TOUTES) for (const p of possibles(v.id, f)) for (const L of AUTRES) assert.match(traduire(L, p, f), /^[“„]?[\p{Lu}\d]/u, `${L.code} ${p.id}`);
  }
  assert.ok(SITUATIONS.length >= 50);
});

test("chaque langue peut devenir un module du site, chargé seul", () => {
  for (const L of AUTRES) {
    const { js } = produire({ fichier: "x.js", nom: "Essai", quoi: "essai", entrees: [`phrases/langues/${L.code}/index.mjs`] }), racine = {};
    assert.ok(js.length < 90000, `${js.length}`); assert.ok(!js.includes("phrases/voix/"), "le français n'y est pas");
    new Function("window", "globalThis", "module", js)(racine, racine, undefined);
    assert.equal(Object.values(racine)[0].default.textes.gil.calme[0], L.textes.gil.calme[0]);
  }
});

test("LANGUES.md contient toutes les phrases, à jour", () => {
  assert.equal(readFileSync(new URL("../tools/grand-jeu/phrases/LANGUES.md", import.meta.url), "utf8"), pageLangues(), "node tools/grand-jeu/phrases/lecture.mjs");
});
