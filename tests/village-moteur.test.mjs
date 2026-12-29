// Le village : les modules communs au site et à l'application sont produits depuis tools/grand-jeu/. Ici, on refuse une copie en retard, une règle oubliée
// par l'outil, et on éprouve la mince couche ajoutée aux règles : la forme des gestes, « laisser faire », les moments de vie et le lundi des pièces.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { AILLEURS, MIGRATION, MODULES, avecRegles, tout } from "../tools/build-village.mjs";
const require = createRequire(import.meta.url), lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
globalThis.TitanAtlas = require("../js/core/atlas-moteur.js");
const V = require("../js/core/village-moteur.js"), W = require("../js/core/village-vie.js"), P = require("../js/core/village-phrases.js");
const { cle, nombre } = V, jourN = (j, n) => cle(nombre(j) + n);
/** Une valeur, ses fonctions comprises, en texte. */
const plat = (v) => JSON.stringify(v instanceof Function ? String(v) : v, (_, x) => (x instanceof Function ? String(x) : x));
const code = (faire) => { try { faire(); return "ok"; } catch (e) { return e.code || e.message; } };
/** Une partie avec une séance chaque jour donné, relue jour après jour. */
function vivreJusqua(s, jours, bouge = () => true, geste = () => null) {
  const seances = [];
  for (let d = 0; d < jours; d++) {
    const jour = jourN(s.ouvert, d);
    if (bouge(d)) seances.push({ jour, minutes: 30, cree: jour });
    s = V.avancer(s, seances, jour).etat;
    for (let x = geste(s); x; x = geste(s)) s = V.agir(s, x).etat;
  }
  return { s, seances };
}
const neuf = (o = {}) => V.nouvelle({ ouvert: "2027-01-04", graine: 7, pieces: 200, ...o });

test("les modules et les règles du serveur sont à jour", () => {
  for (const [f, js] of Object.entries(tout())) assert.equal(lire(f), js, `${f} : node tools/build-village.mjs`);
  assert.equal(avecRegles(lire(MIGRATION)), lire(MIGRATION), "node tools/build-village.mjs");
});

test("rien n'est perdu en route : chaque export des sources est dans le module, avec la même valeur", async () => {
  const M = { ...W.M, ...P.M };
  assert.ok(Object.keys(M).length >= 18);
  for (const [chemin, exports] of Object.entries(M)) {
    const source = await import(`../tools/grand-jeu/${chemin}`);
    const ailleurs = AILLEURS[chemin] || [];
    assert.deepEqual(Object.keys(exports).sort(), Object.keys(source).filter((nom) => !ailleurs.includes(nom)).sort(), chemin);
    for (const nom of ailleurs) assert.ok(nom in source && nom in M["partage/phrases.mjs"], `${chemin} : ${nom} est redit dans partage/phrases.mjs`);
    for (const [nom, v] of Object.entries(source)) if (!ailleurs.includes(nom) && nom !== "Atlas") assert.equal(plat(exports[nom]), plat(v), `${chemin} : ${nom}`);
  }
  assert.ok(MODULES.every((m) => !/\b(document|window\.|fetch|localStorage|Date\.now|Math\.random)\b/.test(lire(m.fichier).replace(/typeof window[^\n]*/g, ""))), "ni page, ni réseau, ni horloge, ni hasard");
});

test("un geste a une forme exacte ; le reste est refusé, et ce qui n'est pas ouvert le dit", () => {
  const { s } = vivreJusqua(neuf(), 1);
  for (const x of [null, undefined, [], "batir", {}, { v: 3 }, { v: "constructor" }, { v: "batir" }, { v: "batir", id: "chateau" }, { v: "batir", id: "constructor" }, { v: "batir", id: "tour", prix: 0 }, { v: "visite", jour: "2030-01-01" }, { v: "regarder" },
    { v: "regarder", defenses: ["feu"] }, { v: "regarder", defenses: ["eau", "eau", "eau"] }, { v: "acheter", style: "cos_card_chalk" }, { v: "vivre", id: "joren-99" }]) assert.equal(code(() => V.agir(s, x)), "INCONNU", JSON.stringify(x));
  for (const v of V.FERMES) assert.equal(code(() => V.agir(s, { v })), "FERME", v);
  assert.equal(code(() => V.agir(s, { v: "batir", id: "tour" })), "ok");
});

test("les pièces : rien avant leur lundi, une fois après, et jamais deux fois la même semaine", () => {
  const quatre = (d) => d % 7 < 2; // deux jours par semaine
  assert.equal(vivreJusqua(neuf(), 28, quatre).s.pieces, 200, "sans date, une séance donne une étape et pas de pièce");
  assert.equal(V.M["progression/partie.mjs"].joursComptes(vivreJusqua(neuf(), 28, quatre).s), 8);
  assert.equal(vivreJusqua(neuf({ paye: "2027-01-04" }), 28, quatre).s.pieces, 200 + 4 * 200);
  const { s, seances } = vivreJusqua(neuf({ paye: "2027-01-18" }), 28, quatre);
  assert.equal(s.pieces, 200 + 2 * 200, "les deux semaines d'avant ne sont pas payées");
  // La date change après coup : ce qui est payé le reste, sans deuxième fois.
  let t = V.avancer({ ...s, paye: "2027-01-25" }, seances, s.jour).etat;
  assert.equal(t.pieces, s.pieces);
  t = V.avancer({ ...t, paye: "2027-01-18" }, seances, s.jour).etat;
  assert.equal(t.pieces, s.pieces);
  t = V.avancer({ ...t, paye: null }, seances, s.jour).etat;
  assert.equal(t.pieces, s.pieces);
});

test("laisser faire les habitants ne coûte rien, et l'écran ne repose plus la question", () => {
  const faire = (s) => (s.attaque.arrive && s.attaque.arrive <= s.jour ? { v: "regarder", defenses: [] } : null);
  let { s } = vivreJusqua(neuf(), 60, (d) => d % 2 === 0, (x) => (x.degats ? null : faire(x)));
  for (let g = 8; !s.degats && g < 60; g++) s = vivreJusqua(neuf({ graine: g }), 40, (d) => d % 2 === 0, (x) => (x.degats ? null : faire(x))).s;
  assert.ok(s.degats, "il faut des dégâts pour l'essai");
  const avant = s.pieces, r = V.agir(s, { v: "laisser" }).etat;
  assert.equal(r.pieces, avant);
  assert.equal(r.degats.laisse, true);
  assert.deepEqual(V.agir(r, { v: "laisser" }).etat, r, "le redire ne change rien");
  assert.equal(code(() => V.agir(neuf(), { v: "laisser" })), "RIEN_A_REPARER");
});

test("un moment de vie se vit à son tour, une fois", () => {
  let { s } = vivreJusqua(neuf(), 12);
  const m = W.momentPret(s, s.jour);
  assert.ok(m);
  assert.equal(code(() => V.agir(s, { v: "vivre", id: "anselme-1" })), "PAS_ENCORE");
  s = V.agir(s, { v: "vivre", id: m.id }).etat;
  assert.equal(code(() => V.agir(s, { v: "vivre", id: m.id })), "PAS_ENCORE");
});

test("le temps du village ne recule pas, et l'ordre des habitants survit à un aller-retour par le serveur", () => {
  const { s, seances } = vivreJusqua(neuf(), 50);
  assert.equal(V.avancer(s, seances, "2027-01-10").etat.jour, s.jour);
  const melange = { ...s, progres: { ...s.progres, habitants: Object.fromEntries(Object.entries(s.progres.habitants).sort()) } };
  assert.notDeepEqual(Object.keys(melange.progres.habitants), Object.keys(s.progres.habitants));
  assert.deepEqual(Object.keys(V.ranger(melange).progres.habitants), Object.keys(s.progres.habitants));
});

test("ce qu'on raconte au retour : une arrivée, des pièces, un Effacé annoncé, jamais un reproche", () => {
  const a = neuf({ paye: "2027-01-04" }), b = V.avancer(a, [{ jour: "2027-01-04", minutes: 30, cree: "2027-01-04" }], "2027-01-04").etat;
  assert.deepEqual(V.nouvelles(a, b), { arrivees: ["isaure", "joren"], gain: 160, annonce: null, quete: false, reparees: [] });
  assert.deepEqual(V.nouvelles(b, b), { arrivees: [], gain: 0, annonce: null, quete: false, reparees: [] });
});

test("les primes attendent la même date que les pièces : le geste réussit, rien n'est versé", () => {
  const s = { ...neuf(), batiments: { auberge: 1, ecurie: 1, remparts: 3, forge: 3 }, avance: 10, trouvailles: 3, expeditions: [5], quete: { etat: "prise", but: 1, depuis: 5 }, visite: "2027-06-01" };
  const primes = (x) => { const r = V.avancer(x, [], x.jour); return [r.etat.pieces - x.pieces, r.evenements.filter((e) => ["quete", "page"].includes(e.type)).map((e) => [e.type, e.n]), r.etat.trouvailles, r.etat.quete]; };
  assert.deepEqual(primes(s), [0, [["quete", 0], ["page", 0]], 4, null]);
  assert.deepEqual(primes({ ...s, paye: "2027-01-11" }), [0, [["quete", 0], ["page", 0]], 4, null], "la veille non plus");
  assert.deepEqual(primes({ ...s, paye: "2027-01-04" }), [100, [["quete", 60], ["page", 40]], 4, null]);
  const attaquee = { ...s, attaque: { ...s.attaque, arrive: s.jour } }, defendre = (x) => V.agir(x, { v: "regarder", defenses: [V.approche(x).faible] }).etat.pieces - x.pieces;
  assert.deepEqual([defendre(attaquee), defendre({ ...attaquee, paye: "2027-01-04" })], [0, 20]);
});

test("les expéditions : l'écurie les ouvre, trois jours actifs les ramènent, sans pas ni lieu", () => {
  assert.equal(code(() => V.agir(neuf(), { v: "partir" })), "PERSONNE_DE_LIBRE", "sans écurie, personne ne part");
  assert.equal(code(() => V.agir(neuf(), { v: "partir", ou: "nord" })), "INCONNU");
  let s = V.agir({ ...neuf(), batiments: { ecurie: 1 } }, { v: "partir" }).etat;
  assert.equal(code(() => V.agir(s, { v: "partir" })), "PERSONNE_DE_LIBRE");
  assert.equal(code(() => V.agir(V.agir({ ...s, batiments: { ecurie: 3 } }, { v: "partir" }).etat, { v: "partir" })), "PERSONNE_DE_LIBRE", "deux à la fois au plus");
  const seances = [];
  for (let d = 0; d < 4; d++) {
    const jour = jourN(s.ouvert, d);
    if (d !== 1) seances.push({ jour, minutes: 30, cree: jour });
    const r = V.avancer(s, seances, jour);
    s = r.etat;
    assert.deepEqual(r.evenements.filter((e) => e.type === "retour"), d === 3 ? [{ type: "retour", trouve: true }] : [], `jour ${d}`);
  }
  assert.deepEqual([s.expeditions, s.trouvailles], [[], 1]);
});

test("les phrases courtes disent les mêmes nombres que les longues", async () => {
  const longues = await import("../tools/grand-jeu/economie/phrases.mjs"), courtes = V.M["partage/phrases.mjs"];
  const nombres = (t) => (t.match(/\d+(?: \d{3})*|1er/g) || []).sort();
  const batiments = { tour: 3, forge: 2, marche: 1, remparts: 2 };
  for (const casses of [["tour"], ["marche", "tour", "forge"]]) for (const ferme of [true, false]) {
    const s = { ...neuf(), batiments, degats: { choses: casses, reste: 3, ferme } };
    assert.deepEqual(nombres(courtes.laisserFaire(s)), nombres(longues.laisserFaire(s)));
  }
  for (const quoi of ["arret", "brume", "rancune", "pacte"]) {
    const s = { ...neuf(), batiments, rafistoles: { tour: 1 }, malus: { quoi, id: "tour", fin: "2027-02-01" } }, dit = courtes.malus(s);
    // La brume et sa balise se paient en Élan, un mot que seul l'Atlas affiche : la phrase courte dit la date.
    assert.deepEqual(nombres(dit), quoi === "brume" ? ["1"] : nombres(longues.malus(s)), dit);
    assert.doesNotMatch(dit, /undefined|NaN|null/);
  }
  assert.equal(courtes.malus(neuf()), null);
  assert.deepEqual(nombres(courtes.signerPacte()), nombres(longues.signerPacte()));
});

test("les nombres des phrases courtes sont ceux que les règles appliquent ensuite", () => {
  const courtes = V.M["partage/phrases.mjs"], nombres = (t) => (t.match(/\d+(?: \d{3})*/g) || []).map((n) => Number(n.replace(/ /g, "")));
  const depart = (casses, ferme) => ({ ...neuf({ pieces: 9000 }), batiments: { tour: 3, forge: 2, marche: 1, remparts: 2 }, degats: { choses: casses, semaine: "2027-01-04", reste: 3, ferme } });
  for (const casses of [["tour"], ["marche", "tour", "forge"]]) for (const ferme of [true, false]) {
    const s = depart(casses, ferme), dit = nombres(courtes.laisserFaire(s));
    const repare = V.agir(s, { v: "reparer" }).etat, laisse = V.agir(s, { v: "laisser" }).etat;
    // Payer tout de suite coûte le second prix annoncé ; laisser faire ne coûte rien ce jour-là.
    assert.equal(9000 - repare.pieces, dit.at(-1));
    assert.equal(laisse.pieces, 9000);
    // Le village rouvre après le nombre annoncé de semaines où l'on bouge, celle des dégâts non comprise ; tout finit par tenir debout.
    const seances = [];
    let s2 = laisse, fermees = 0;
    for (let n = 7; s2.degats && n < 120; n += 7) { const jour = jourN("2027-01-04", n); seances.push({ jour, minutes: 30, cree: jour }); if (s2.degats.ferme) fermees++; s2 = V.avancer(s2, seances, jour).etat; }
    assert.equal(s2.degats, null);
    assert.equal(fermees, ferme ? dit[0] : 0);
    // Remettre à neuf coûte alors le premier prix annoncé.
    let remis = { ...s2, pieces: 9000, attaque: { ...s2.attaque, arrive: null }, degats: null };
    for (const id of Object.keys(remis.rafistoles)) remis = V.agir(remis, { v: "finir", id }).etat;
    assert.equal(9000 - remis.pieces, dit.at(-2));
  }
  // Le pacte : la durée annoncée est celle que la règle écrit.
  const { s } = vivreJusqua(neuf(), 70, (d) => d % 3 === 0), jour = jourN(s.ouvert, 69);
  const pacte = V.agir({ ...s, malus: null, degats: null, attaque: { ...s.attaque, arrive: null }, batiments: { tour: 1, auberge: 1, remparts: 2 } }, { v: "pactiser" }).etat;
  assert.equal(nombre(pacte.malus.fin) - nombre(jour), nombres(courtes.signerPacte())[0] * 7);
});
