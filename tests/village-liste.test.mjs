// La liste du village : ce qu'elle propose est toujours permis par les règles, ses nombres sont les leurs, et chaque chose a son mot.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { catalogue, contenu, sortie } from "../tools/build-atlas-textes.mjs";

const require = createRequire(import.meta.url), lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
globalThis.TitanAtlas ||= require("../js/core/atlas-moteur.js");
const V = globalThis.TitanVillageMoteur = require("../js/core/village-moteur.js"), W = globalThis.TitanVillageVie = require("../js/core/village-vie.js"), L = require("../js/core/village-liste.js"), langues = catalogue("village");

/** Une partie au hasard : chaque jour, on joue ce que la liste propose. Rend tous les écrans vus. */
function* parties(n) {
  for (let g = 1; g <= n; g++) {
    let x = g * 7919;
    const de = () => ((x = (x * 48271) % 2147483647) / 2147483647), rythme = 0.2 + de() * 0.6, seances = [];
    let s = V.nouvelle({ ouvert: "2027-01-04", graine: g, pieces: 200, paye: g % 3 ? "2027-01-04" : null });
    for (let d = 0; d < 260; d++) {
      const jour = V.plus("2027-01-04", d);
      if (de() < rythme) seances.push({ jour, minutes: 30, cree: jour });
      s = V.avancer(s, seances, jour).etat;
      for (let i = 0; i < 3; i++) {
        const ecran = L.ecran(s, jour, { moment: W.aVoir({ partie: s, memoire: {}, changes: {} }, { jour }).moment }), possibles = [];
        const { geste: q } = ecran;
        if (q.genre === "batir") possibles.push({ v: "batir", id: q.id });
        if (q.genre === "reprendre") possibles.push({ v: "reprendre" });
        if (q.genre === "defendre") possibles.push({ v: "regarder", defenses: [ecran.attaque.indices[Math.floor(de() * ecran.attaque.indices.length)]] });
        for (const b of ecran.batiments) if (!b.non) possibles.push({ v: "batir", id: b.id });
        for (const r of ecran.finir) if (!r.manque) possibles.push({ v: "finir", id: r.id });
        for (const c of ecran.degats?.choses || []) if (!c.manque) possibles.push({ v: "reparer", id: c.id });
        if (ecran.degats && !ecran.degats.laisse) possibles.push({ v: "laisser" });
        if (ecran.degats?.possible) possibles.push({ v: "reparer" });
        if (ecran.expedition?.libre) possibles.push({ v: "partir" });
        if (ecran.quete?.etat === "offerte") possibles.push({ v: "accepter" }, { v: "refuser" });
        if (ecran.pacte) possibles.push({ v: "pactiser" });
        if (ecran.annuler) possibles.push({ v: "annuler" });
        if (ecran.moment) possibles.push({ v: "vivre", id: ecran.moment.id });
        possibles.push({ v: ecran.pause ? "reprendre" : "pause" });
        yield { s, jour, ecran, possibles };
        const utiles = possibles.filter((a) => !["annuler", "pause", "pactiser"].includes(a.v) || de() < 0.03);
        if (!utiles.length) break;
        s = V.agir(s, utiles[Math.floor(de() * utiles.length)]).etat;
      }
    }
  }
}

test("douze parties de neuf mois : chaque geste proposé passe, chaque prix est le bon, chaque bouton existe", () => {
  const genres = new Set(), vus = { expedition: 0, degats: 0, finir: 0, quete: 0, attaque: 0, pacte: 0, moment: 0 };
  for (const { s, jour, ecran, possibles } of parties(12)) {
    const avant = JSON.stringify(s);
    genres.add(ecran.geste.genre);
    for (const a of possibles) assert.equal(L.refus(s, a), null, `${jour} ${JSON.stringify(a)}`);
    for (const b of ecran.batiments) if (b.non === null) assert.equal(V.agir(s, { v: "batir", id: b.id }).etat.pieces, s.pieces - b.prix);
    for (const r of ecran.finir) if (!r.manque) assert.equal(V.agir(s, { v: "finir", id: r.id }).etat.pieces, s.pieces - r.prix);
    for (const c of ecran.degats?.choses || []) if (!c.manque) assert.equal(V.agir(s, { v: "reparer", id: c.id }).etat.pieces, s.pieces - c.prix);
    if (ecran.degats && ecran.degats.total <= s.pieces) assert.equal(V.agir(s, { v: "reparer" }).etat.pieces, s.pieces - ecran.degats.total);
    if (ecran.attaque) assert.ok(ecran.attaque.indices.includes(V.approche(s).faible), "un indice ne trompe jamais");
    if (s.attaque.arrive && !ecran.attaque) assert.ok(s.attaque.arrive > jour, "un Effacé pas encore annoncé n'est pas montré");
    for (const k of Object.keys(vus)) { const x = ecran[k]; if (Array.isArray(x) ? x.length : x) vus[k]++; }
    assert.equal(JSON.stringify(s), avant, "lire ne change rien");
  }
  assert.deepEqual([...genres].sort(), ["batir", "choisir", "defendre", "reparer", "reprendre", "seance"]);
  for (const [k, n] of Object.entries(vus)) assert.ok(n > 5, `${k} : ${n}`);
});

test("le site lit le français de l'application ; chaque mot existe en trois langues, et chaque mot écrit sert", () => {
  assert.equal(lire(sortie("village")), contenu(langues.fr, "village"), "lance « node tools/build-atlas-textes.mjs »");
  for (const l of ["en", "de"]) assert.deepEqual(Object.keys(langues[l]), Object.keys(langues.fr), l);
  const cles = Object.keys(langues.fr).map((c) => c.slice(8)), code = lire("js/app/village.js");
  const demandees = new Set([...code.matchAll(/T\("([\w.]+)"/g)].map((m) => m[1]));
  for (const m of code.matchAll(/T\([^()]*?\? "([\w.]+)" : "([\w.]+)"/g)) { demandees.add(m[1]); demandees.add(m[2]); }
  for (const m of code.matchAll(/\bl\("(\w+)", "\w+"\)/g)) { demandees.add(`autres.${m[1]}`); demandees.add(`autres.${m[1]}Detail`); }
  const calculees = [...Object.keys(V.BATIMENTS).flatMap((id) => [`nom.${id}`, `sert.${id}`]), "nom.cloture", ...V.FAIBLESSES.map((f) => `defense.${f}`), ...["arret", "rancune", "pacte"].map((m) => `malus.${m}`)];
  assert.deepEqual([...demandees, ...calculees].filter((c) => !cles.includes(c)), [], "un mot demandé manque");
  assert.deepEqual(cles.filter((c) => !demandees.has(c) && !calculees.includes(c)), [], "un mot ne sert à rien");
});

test("une phrase tient en douze mots en français, vingt ailleurs ; aucun reproche, aucune vente, aucun compte à rebours", () => {
  for (const [l, max] of [["fr", 12], ["en", 20], ["de", 20]]) for (const [c, t] of Object.entries(langues[l])) for (const x of typeof t === "string" ? [t] : Object.values(t)) {
    for (const phrase of x.split(/(?<=[.!?…])\s+/)) assert.ok(phrase.split(/\s+/).filter((m) => /[\p{L}\p{N}{]/u.test(m)).length <= max, `${l} ${c} : ${phrase}`);
    assert.doesNotMatch(x, /TITAN\+|abonn|achet|offre|vite|dépêche|dernière chance|hurry|buy|subscri|kaufen|beeil|calorie|poids/i, `${l} ${c}`);
  }
});
