// Le grand jeu : les vagues, le repos, les chantiers, les petites choses et les phrases du jeu, en anglais et en allemand.
// La langue change le texte, jamais le sens : mêmes cas, mêmes nombres, mêmes personnes.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { pageVillage } from "../tools/grand-jeu/phrases/lecture-village.mjs";
import * as FR from "../tools/grand-jeu/progression/phrases.mjs";
import * as ECO from "../tools/grand-jeu/economie/phrases.mjs";
import * as E from "../tools/grand-jeu/economie/regles.mjs";
import * as R from "../tools/grand-jeu/progression/regles.mjs";
import { agir, avancer, nouvelle } from "../tools/grand-jeu/progression/partie.mjs";
import { HABITANTS } from "../tools/grand-jeu/progression/habitants.mjs";
import { SURPRISES } from "../tools/grand-jeu/progression/bibliotheque.mjs";
import { surprises } from "../tools/grand-jeu/progression/surprises.mjs";
import * as JEU from "../tools/grand-jeu/village/jeu/textes.mjs";
import { LANGUES } from "../tools/grand-jeu/phrases/langues/village/index.mjs";
import { DE, poser } from "../tools/grand-jeu/phrases/langues/village/dire.mjs";

// Les fiches des bâtiments du jeu en 3D : là une fois claude/vrai-jeu réunie.
const FICHE = new URL("../tools/grand-jeu/village/jeu/batiments.mjs", import.meta.url), { FICHES } = existsSync(FICHE) ? await import(FICHE.href) : {};
const DEBUT = "2026-04-06", AUTRES = Object.values(LANGUES), GENS = Object.keys(HABITANTS), BATIMENTS = Object.keys(R.BATIMENTS);
const nombres = (t) => (t.match(/\d+(?:[ ,.]\d{3})*/g) || []).map((n) => Number(n.replace(/[ ,.]/g, ""))).sort((a, b) => a - b);
/** Ce qu'aucune phrase ne doit porter : un trou, un calcul raté, un guillemet droit, un tiret long, plus de douze mots. */
function propre(L, t, ou) {
  assert.ok(typeof t === "string" && t.trim() === t && t.length > 1, ou);
  assert.doesNotMatch(t, /\{|\}|undefined|null\b.*null|NaN|\[object|['"]|\.\.\.|—|–|  | [.,]/, `${ou} : ${t}`);
  for (const phrase of t.split(/(?<=[.!?:]) /)) assert.ok(phrase.split(/\s+/).length <= 12, `${ou}, plus de douze mots : ${phrase}`);
}
/** Les raisons d'un repos sont une donnée de santé : jamais dans une phrase. */
const RAISON = /injur|hurt|\bill\b|sick|pain\b|heal|recover|verletz|krank\b|schmerz|genes|erhol/i;

test("les mêmes noms, les mêmes fonctions qu'en français", () => {
  for (const L of AUTRES) {
    for (const [nom, v] of [...Object.entries(ECO), ...Object.entries(FR)]) {
      if (["plusTard", "rempartFaible"].includes(nom)) continue; // des calculs, pas des phrases
      assert.equal(typeof L.progression[nom], typeof v, `${L.code} ${nom}`);
      if (typeof v === "object") for (const k of Object.keys(v)) assert.ok(L.progression[nom][k], `${L.code} ${nom} ${k}`);
    }
    assert.equal(L.progression.PHASES.length, R.PHASES.length);
    assert.deepEqual(Object.keys(L.progression.EFFETS).sort(), Object.keys(E.BATIMENTS).sort());
    for (const [id, b] of Object.entries(E.BATIMENTS)) L.progression.EFFETS[id].forEach((t, i) => { propre(L, t, id); assert.deepEqual(nombres(t), nombres(b.effets[i]), `${L.code} ${id} ${i + 1}`); });
    for (const id of BATIMENTS) assert.ok(L.progression.NOMS[id], id);
  }
});

test("de vraies parties, jour après jour : mêmes cas et mêmes nombres dans les trois langues", () => {
  const vus = new Set();
  const comparer = (quoi, args, module = FR) => {
    const fr = module[quoi](...args);
    for (const L of AUTRES) {
      const t = L.progression[quoi](...args);
      assert.equal(Boolean(t), Boolean(fr), `${L.code} ${quoi} : « ${fr} » / « ${t} »`);
      if (!t) continue;
      propre(L, t, `${L.code} ${quoi}`);
      assert.deepEqual(nombres(t), nombres(fr.replace(/1er/g, "1")), `${L.code} ${quoi} : « ${fr} » / « ${t} »`);
    }
    if (fr) vus.add(quoi);
    if (/^La vague .* Tout sera/.test(fr || "")) { vus.add("tout tombe"); assert.match(LANGUES.en.progression[quoi](...args), /Everything/); assert.match(LANGUES.de.progression[quoi](...args), /Alles/); }
  };
  for (const graine of [3, 4, 5, 6]) {
    let s = nouvelle({ ouvert: DEBUT, graine }), k = graine * 7919; const L = [], au = (l) => l[(k = (k * 48271) % 2147483647) % l.length];
    for (let n = 0; n < 330; n++) {
      const jour = E.plus(DEBUT, n), faire = (action) => { try { s = agir(s, action, { jour }).etat; } catch (e) { assert.ok(e.code, e.stack); } };
      if (n % 7 < (graine === 3 ? 6 : 4)) L.push({ jour, minutes: 45, cree: jour });
      s = avancer(s, L, jour).etat;
      const dire = () => {
        comparer("enMain", [s]); comparer("malus", [s]); comparer("fragile", [s]); comparer("rempart", [s], ECO);
        for (const b of BATIMENTS) { comparer("etape", [s, b]); comparer("attend", [s, b, jour]); comparer("fragile", [s, b]); if (E.BATIMENTS[b]) { comparer("rempart", [s, b], ECO); if (E.prochain(s.batiments, b)) comparer("batir", [s, b], ECO); } }
        if (s.attaque.arrive) { for (const quoi of ["approche", "prevue", "conseiller", "parer"]) comparer(quoi, [s]); for (const id of ["lanternes", "clochettes", "braises"]) comparer("pasEnVente", [s, id]); }
        if (s.degats) { comparer("laisserFaire", [s]); if (FR.onGarde) comparer("onGarde", [s, jour]); comparer("reparerTout", [s], ECO); comparer("reparerTout", [{ ...s, caravane: { ...s.caravane, planches: true } }], ECO); comparer("reparerUne", [s, s.degats.choses[0]], ECO); }
      };
      dire();
      if (s.attaque.arrive) { if (graine % 2) for (const id of Object.keys(R.PIEGES)) { faire({ v: "piege", id }); dire(); } faire({ v: "regarder" }); dire(); }
      if (s.degats && n % 9 === 0) faire({ v: "reparer" });
      if (n % 60 === 40) faire({ v: "pause" }); if (n % 60 === 47) faire({ v: "reprendre" }); if (n % 90 === 50) faire({ v: "pactiser" });
      for (let i = 0; i < 2; i++) faire({ v: "batir", id: au(BATIMENTS) });
    }
  }
  // L'avertissement du rempart vient de l'économie : des villages à tous les stades, avec ou sans rempart.
  for (let k = 0; k <= 21; k++) for (const remparts of [0, 1, 2, 3]) {
    const autres = Object.keys(E.BATIMENTS).filter((b) => b !== "remparts"), batiments = { remparts, ...Object.fromEntries(autres.map((b, i) => [b, Math.min(3, Math.floor((k + i) / 7))])) }, s = { ...nouvelle({ ouvert: DEBUT, graine: 1 }), batiments };
    comparer("rempart", [s], ECO); for (const b of autres) if (batiments[b] < 3) comparer("rempart", [s, b], ECO);
  }
  for (const quoi of ["etapeDabord", "signerPacte", "avantArret", "arrete"]) comparer(quoi, []);
  for (const p of Object.keys(FR.NOMS_PIEGES)) comparer("piege", [p]);
  for (const e of [{ passent: 0, n: 60 }, { passent: 0, n: 1 }, { passent: 3, crans: 1 }, { passent: 3, crans: 3 }, { passent: 1, crans: 0 }, { passent: 40, crans: 3, fuient: 9 }, { passent: 5, crans: 0, fuient: 1 }]) comparer("apres", [e]);
  // Les nombres écrits en lettres, et les cas d'une vague bien trop forte : tout tombe, des ombres s'enfuient, les habitants réparent plusieurs choses à la fois.
  const LETTRES = { fr: "une deux trois quatre cinq six sept huit neuf dix onze douze", en: "one two three four five six seven eight nine ten eleven twelve", de: "ein zwei drei vier fünf sechs sieben acht neun zehn elf zwölf" };
  // Les règles 754151eed de claude/grand-jeu-progression : là une fois réunies. Avant, le français s'arrête à trois choses.
  const neuves = Boolean(R.EQUIPE);
  if (FR.onGarde) assert.ok(vus.has("onGarde"), "jamais dit : onGarde");
  for (let n = 1; n <= 12; n++) {
    const choses = [...BATIMENTS, E.CLOTURE].slice(0, n), s = { ...nouvelle({ ouvert: DEBUT, graine: 2 }), degats: { choses } }, equipe = neuves ? Math.ceil(choses.length / R.EQUIPE) : 1, lettre = (l, k) => new RegExp(`(?<!\\p{L})${LETTRES[l].split(" ")[k - 1]}(?!\\p{L})`, "iu");
    comparer("laisserFaire", [s]);
    if (neuves || n <= 3) assert.match(FR.apres({ passent: 9, crans: n }), lettre("fr", n));
    for (const L of AUTRES) { assert.match(L.progression.apres({ passent: 9, crans: n }), lettre(L.code, n)); if (equipe > 1) assert.match(L.progression.laisserFaire(s), lettre(L.code, equipe), `${L.code} ${n}`); }
  }
  assert.equal(vus.has("tout tombe"), neuves, "une vague qui abîme tout");
  for (const L of AUTRES) { const [avec, sans] = [1, 0].map((fuient) => L.progression.apres({ passent: 9, crans: 2, fuient })); assert.ok(avec.endsWith(sans) && avec.length > sans.length, L.code); }
  for (const e of [{}, { vague: "2027-01-05", pieces: "2027-01-03" }, { vague: "2027-01-01", pieces: "2027-01-01" }, { vague: "2026-12-29", pieces: "2026-12-29" }]) comparer("rouvert", [e, "2026-12-30"]);
  for (const L of AUTRES) for (const t of [L.progression.RENSEIGNEMENT, ...Object.values(L.progression.CARAVANE)]) propre(L, t, L.code);
  for (const quoi of ["enMain", "etape", "attend", "approche", "prevue", "conseiller", "parer", "pasEnVente", "laisserFaire", "reparerTout", "reparerUne", "apres", "rouvert", "fragile", "malus", "rempart", "batir"]) assert.ok(vus.has(quoi), `jamais dit : ${quoi}`);
});

test("le repos ne dit jamais pourquoi", () => {
  const P = "2026-12-30";
  for (const L of AUTRES) for (const t of [L.progression.avantArret(), L.progression.arrete(), L.progression.rouvert({}, P), L.progression.rouvert({ vague: "2027-01-05", pieces: "2027-01-03" }, P)]) assert.doesNotMatch(t, RAISON);
});

test("les petites choses : toutes traduites, avec les mêmes personnes", () => {
  const trous = (t) => [...new Set([...t.matchAll(/\{(?:de )?([ab])\}/g)].map((x) => x[1]))].sort();
  for (const L of AUTRES) {
    assert.deepEqual(Object.keys(L.surprises), SURPRISES.map((x) => x.id), L.code);
    for (const x of SURPRISES) {
      const t = L.surprises[x.id];
      assert.deepEqual(trous(t), trous(x.texte), `${L.code} ${x.id}`);
      for (const q of x.qui.filter((q) => q.length > 1)) if (x.texte.includes(HABITANTS[q].nom)) assert.ok(t.includes(HABITANTS[q].nom), `${L.code} ${x.id} : ${q}`);
      for (const nom of ["Isaure", "Thaïs"]) { const dit = poser(t, { a: nom, b: "Solène" }, DE[L.code]); propre(L, dit, `${L.code} ${x.id}`); assert.ok(dit.length <= 80, `${L.code} ${x.id}, ${dit.length} signes : ${dit}`); }
    }
    assert.equal(new Set(Object.values(L.surprises)).size, SURPRISES.length);
  }
});

test("une petite chose choisie en français se dit dans les trois langues", () => {
  let n = 0;
  for (let k = 0; k < 360; k++) {
    const jour = E.plus(DEBUT, k), prises = surprises({ graine: 7 + k, ouvert: DEBUT, jour, memoire: {}, habitants: GENS, batiments: Object.fromEntries(BATIMENTS.map((b) => [b, 1])), bouge: k % 2 === 0, heure: ["matin", "jour", "soir"][k % 3] }) || [];
    for (const p of prises) for (const L of AUTRES) {
      const t = L.surprise(p); n++;
      propre(L, t, `${L.code} ${p.id}`);
      for (const q of p.qui) if (p.texte.includes(HABITANTS[q].nom)) assert.ok(t.includes(HABITANTS[q].nom), `${p.texte} / ${t}`);
    }
  }
  assert.ok(n > 100, `${n}`);
  assert.throws(() => LANGUES.en.surprise({ id: "rien-de-tel", qui: [] }), /sans traduction/);
  assert.equal(LANGUES.en.surprise({ id: "chat", qui: ["thais"] }), "A cat nobody knows picks Thaïs’s lap.");
  assert.equal(LANGUES.de.surprise({ id: "chat", qui: ["thais"] }), "Eine fremde Katze sucht sich Thaïs’ Schoß aus.");
});

test("on ne donne pas de genre à une personne tirée au sort, ni à Sacha", () => {
  const genre = { en: /\b(?:he|she|his|her|him|hers|himself|herself)\b/i, de: /(?<!\p{L})(?:er|sein\p{L}*|ihn|ihm|ihr\p{L}*)(?!\p{L})/iu };
  // « er », « ihn » : dans ces phrases-là, c'est un objet ou une bête.
  const CHOSE = { en: [], de: ["perdu", "nid", "herisson", "champignon", "echange"] };
  for (const L of AUTRES) for (const x of SURPRISES) {
    if (CHOSE[L.code].includes(x.id) || x.qui.some((q) => q.length > 1 && q !== "sacha")) continue;
    if (/^(?:renard|cerf|ombre-lac|loin|heron|oie)/.test(x.id)) continue;
    assert.doesNotMatch(L.surprises[x.id], genre[L.code], `${L.code} ${x.id} : ${L.surprises[x.id]}`);
  }
});

test("les phrases du jeu : les mêmes formes partout, dans les deux langues et avec le français du jeu", () => {
  const forme = (v) => (Array.isArray(v) ? v.map(forme) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, forme(v[k])])) : typeof v);
  const { en, de } = LANGUES;
  for (const k of ["FICHES", "VIE", "T", "VAGUE", "PIEGE", "ABIME"]) assert.deepEqual(forme(en.jeu[k]), forme(de.jeu[k]), k);
  // Tant que claude/vrai-jeu n'est pas réunie, le français d'ici est celui d'avant la vague : on compare ce qui existe des deux côtés.
  const neuf = Boolean(JEU.VAGUE), AVANT = ["defense"];
  for (const L of AUTRES) {
    for (const k of ["VIE", "T"]) { const la = Object.keys(JEU[k]).filter((x) => !AVANT.includes(x)), ici = Object.keys(L.jeu[k]); assert.deepEqual(la.filter((x) => !ici.includes(x)), [], `${L.code} ${k}`); if (neuf) assert.deepEqual(ici.sort(), la.sort(), `${L.code} ${k}`); for (const x of la) assert.deepEqual(forme(L.jeu[k][x]), forme(JEU[k][x]), `${L.code} ${k} ${x}`); }
    if (neuf) for (const k of ["VAGUE", "PIEGE", "ABIME"]) assert.deepEqual(forme(L.jeu[k]), forme(JEU[k]), `${L.code} ${k}`);
    for (const [id, b] of Object.entries(FICHES || JEU.BATIMENTS)) for (const k of ["nom", "apporte", "fini", "travaux"]) { assert.ok(L.jeu.FICHES[id][k], `${L.code} ${id} ${k}`); if (FICHES) assert.deepEqual(forme(L.jeu.FICHES[id][k]), forme(b[k]), `${L.code} ${id} ${k}`); }
    const dire = (v, ou) => { if (typeof v === "string") { if (v !== "T") propre(L, v, `${L.code} ${ou}`); } else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) dire(x, `${ou} ${k}`); };
    dire(L.jeu.FICHES, "FICHES"); dire(L.jeu.VIE, "VIE"); dire(L.jeu.T, "T"); dire(L.jeu.VAGUE, "VAGUE"); dire(L.jeu.PIEGE, "PIEGE"); dire(L.jeu.ABIME, "ABIME");
    for (const g of ["isaure", "nine"]) propre(L, L.jeu.VIE.parle({ avec: g }), "parle");
    for (const n of [1, 3, 12, 21, 38]) { for (const geant of [false, true]) propre(L, L.jeu.VAGUE.arrive(n, geant), "arrive"); for (const entrent of [0, 1, n - 1, n]) for (const casses of [0, 1, 2, 12]) for (const tout of [false, true]) propre(L, L.jeu.VAGUE.risque({ ombres: n, entrent, tout }, casses), "risque"); }
    for (const x of [{ arrete: 1 }, { arrete: 7 }, { arrete: 0, affaiblit: true }, { arrete: 0 }]) propre(L, L.jeu.PIEGE.arrete(x), "arrete");
    const LOTS = [["lanternes"], ["clochettes", "clochettes"], ["lanternes", "clochettes", "braises"], ["braises", "braises", "braises"]];
    for (const pieges of LOTS) { for (const deja of [0, 1]) for (const x of [{ tout: true, casses: 0 }, { tout: false, casses: 0 }, { tout: false, casses: 1 }, { tout: false, casses: 5 }]) { const t = L.jeu.PIEGE.conseil({ pieges, prix: 135, ...x }, deja), lot = L.jeu.PIEGE.prets(pieges).split(": ")[1].slice(0, -1); assert.ok(t.includes(lot)); propre(L, t.replace(lot, "…"), "conseil"); } // la liste des pièges compte pour un mot
       propre(L, L.jeu.PIEGE.acheter(pieges), "acheter"); propre(L, L.jeu.PIEGE.prets(pieges), "prets"); }
    for (const n of [1, 2, 3]) { propre(L, L.jeu.PIEGE.deja(n), "deja"); propre(L, L.jeu.PIEGE.forge(n), "forge"); for (const plein of [false, true]) propre(L, L.jeu.PIEGE.manque(n * 20, n, plein), "manque"); for (const q of ["tour", "mur", "feu", "geant"]) propre(L, L.jeu.VAGUE.passe[q](n), q); }
    for (const id of ["lanternes", "clochettes", "braises"]) propre(L, L.jeu.PIEGE.image(id), "image");
    for (const id of Object.keys(L.jeu.FICHES)) propre(L, L.jeu.VAGUE.touche(id), "touche");
    for (const G of [["tour"], ["remparts"], ["four", "scene"], Object.keys(L.jeu.FICHES)]) for (const t of [...L.jeu.VAGUE.bilan(G, false), ...L.jeu.VAGUE.bilan(G, true), ...L.jeu.VAGUE.suite(G), L.jeu.VAGUE.reparer(G), L.jeu.VAGUE.reparer(G, false)]) propre(L, t, "après l'attaque");
    for (const n of [2, 3, 12]) for (const reste of [0, 1, 5]) { propre(L, L.jeu.ABIME.tous(n), "tous"); L.jeu.ABIME.seuls(n, reste).filter(Boolean).forEach((t) => propre(L, t, "seuls")); assert.equal(Boolean(L.jeu.ABIME.seuls(n, reste)[1]), reste > 0); propre(L, L.jeu.ABIME.laisserTous(n - 1), "laisserTous"); }
    assert.equal(L.jeu.ABIME.manque(60, false), L.jeu.T.manque(60)); assert.equal(L.jeu.ABIME.manque(60, true), L.jeu.T.manquePlein(60));
    for (const id of Object.keys(L.jeu.FICHES)) for (const t of [L.jeu.T.niveau(id, 1), L.jeu.T.niveau(id, 3), L.jeu.T.image(id), L.jeu.T.attend(id), L.jeu.T.apres(id, "tour"), L.jeu.T.apres(id, "forge")]) propre(L, t, id);
    for (const p of R.PHASES) for (const t of [L.jeu.T.etape(p, 2, 8), ...L.jeu.T.posee(p, 2, 8)]) propre(L, t, p);
    assert.throws(() => L.jeu.T.etape("la cave", 1, 8), /phase inconnue/);
    for (const n of [1, 3, 14]) { propre(L, L.jeu.T.encore(n), "T encore"); propre(L, L.jeu.VAGUE.encore(n), "VAGUE encore"); assert.ok(L.jeu.VAGUE.encore(n).length <= 9, "une petite étiquette"); }
    for (const G of [["Thaïs"], ["Ruben", "Nine"]]) { propre(L, L.jeu.T.arrive(G), "T arrive"); for (const g of G) assert.ok(L.jeu.T.arrive(G).includes(g)); }
    for (const n of [0, 1, 60]) { propre(L, L.jeu.ABIME.garde(n), "garde"); L.jeu.VAGUE.rien(n).forEach((t) => propre(L, t, "rien")); propre(L, L.jeu.T.manque(n), "manque"); }
  }
});

test("LANGUES-VILLAGE.md contient tout, à jour", () => {
  assert.equal(readFileSync(new URL("../tools/grand-jeu/phrases/LANGUES-VILLAGE.md", import.meta.url), "utf8"), pageVillage(), "node tools/grand-jeu/phrases/lecture.mjs");
});
