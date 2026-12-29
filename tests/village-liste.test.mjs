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
  const calculees = [...Object.entries(V.BATIMENTS).flatMap(([id, { prix }]) => [`nom.${id}`, `sert.${id}`, `le.${id}`, ...prix.map((_, i) => L.effet(id, i + 1))]), "geste.construire", "geste.continuer", "nom.cloture", ...V.FAIBLESSES.map((f) => `defense.${f}`), ...["arret", "rancune", "pacte"].map((m) => `malus.${m}`)];
  assert.deepEqual([...demandees, ...calculees].filter((c) => !cles.includes(c)), [], "un mot demandé manque");
  assert.deepEqual(cles.filter((c) => !demandees.has(c) && !calculees.includes(c)), [], "un mot ne sert à rien");
});

test("une phrase tient en douze mots en français, vingt ailleurs ; aucun reproche, aucune vente, aucun compte à rebours", () => {
  for (const [l, max] of [["fr", 12], ["en", 20], ["de", 20]]) for (const [c, t] of Object.entries(langues[l])) for (const x of typeof t === "string" ? [t] : Object.values(t)) {
    for (const phrase of x.split(/(?<=[.!?…])\s+/)) assert.ok(phrase.split(/\s+/).filter((m) => /[\p{L}\p{N}{]/u.test(m)).length <= max, `${l} ${c} : ${phrase}`);
    assert.doesNotMatch(x, /TITAN\+|abonn|achet|offre|vite|dépêche|dernière chance|hurry|buy|subscri|kaufen|beeil|calorie|poids/i, `${l} ${c}`);
  }
});

test("ce que dit la fiche d'un bâtiment est ce que les règles font", () => {
  const phrase = (id, n) => langues.fr[`village.${L.effet(id, n)}`], nombres = (t) => (t.match(/\d+/g) || []).map(Number), EN_LETTRES = { quatre: 4, six: 6, huit: 8, deux: 2 };
  const lettres = (t) => (t.toLowerCase().match(/quatre|six|huit|deux/g) || []).map((x) => EN_LETTRES[x]);
  const eff = { faible: "eau", id: "x", geant: false }, geant = { ...eff, geant: true }, vus = (tour, qui) => V.indices({ batiments: { tour } }, qui).length;
  assert.deepEqual([vus(0, eff), vus(1, eff), vus(2, eff), vus(2, geant), vus(3, geant)], [4, 2, 1, 2, 1]);
  assert.deepEqual(lettres(phrase("tour", 1)), [2, 4]);
  assert.deepEqual(lettres(phrase("tour", 3)), [V.PREAVIS[3]]);
  assert.deepEqual([1, 2, 3].map((n) => nombres(phrase("infirmerie", n))[0]), [1, 2, 3].map((n) => V.REMISE[n] * 100));
  assert.deepEqual([1, 2, 3].map((n) => lettres(phrase("marche", n))[0]), [1, 2, 3].map((n) => V.ETAL[n]));
  assert.ok(V.ARRETE[1] > V.ARRETE[0] && V.POSES[2] === 2 && V.POSES[1] === 1 && V.ARRETE[3] > V.ARRETE[2] && V.VIE.every((v, i) => !i || v > V.VIE[i - 1]));
  // « Rien d'autre ne change » : ces trois niveaux n'ouvrent vraiment rien dans les règles. Le jour où l'un d'eux ouvre quelque chose, sa phrase doit changer.
  const PARTIS = V.M["economie/regles.mjs"].PARTIS;
  assert.equal(PARTIS[1], PARTIS[2]);
  assert.equal(PARTIS[3], 2);
  assert.deepEqual(Object.keys(V.BATIMENTS).flatMap((id) => V.BATIMENTS[id].prix.map((_, i) => [id, i + 1])).filter(([id, n]) => L.effet(id, n) === "effet.beau").join(" "), "auberge,2 auberge,3 ecurie,2 renard,2 renard,3");
  // Deux parties pareilles, avec et sans le niveau de plus : au bout de cent jours, rien d'autre ne diffère.
  const suivre = (id, n) => {
    const seances = Array.from({ length: 40 }, (_, i) => { const jour = V.plus("2027-01-04", i * 2 + 1); return { jour, minutes: 30, cree: jour }; });
    let s = { ...V.nouvelle({ ouvert: "2027-01-04", graine: 7, pieces: 200 }), batiments: { tour: 1, [id]: n } };
    for (let d = 1; d < 100; d++) {
      s = V.avancer(s, seances, V.plus("2027-01-04", d)).etat;
      for (const v of ["accepter", "partir"]) if (L.refus(s, { v }) === null) s = V.agir(s, { v }).etat;
    }
    return { ...s, batiments: null };
  };
  for (const [id, a, b] of [["auberge", 1, 2], ["auberge", 1, 3], ["ecurie", 1, 2], ["renard", 1, 2], ["renard", 1, 3]]) assert.deepEqual(suivre(id, a), suivre(id, b), `${id} ${b}`);
  assert.notDeepEqual(suivre("ecurie", 1), suivre("ecurie", 3), "deux habitants dehors, cela se voit");
  // Le pacte : trois semaines, un rempart de moins, une page si une bête est venue.
  assert.equal(V.M["economie/malus.mjs"].MALUS.pacte.jours, nombres(langues.fr["village.autres.pacteDetail"])[0] * 7);
  // « Construire » une seule fois par bâtiment.
  assert.equal(L.verbe({ niveau: 0, etape: 1 }), "geste.construire");
  for (const b of [{ niveau: 0, etape: 2 }, { niveau: 1, etape: 1 }]) assert.equal(L.verbe(b), "geste.continuer");
});
