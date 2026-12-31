// Le village : les modules communs au site et à l'application sont produits depuis tools/grand-jeu/. Ici, on refuse une copie en retard, une règle oubliée
// par l'outil, et on éprouve la mince couche ajoutée aux règles : la forme des gestes, « laisser faire », les moments de vie et le jour des pièces.
import test from "node:test";
import ts from "typescript";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { AILLEURS, MIGRATION, MODULES, avecRegles, regles, tout } from "../tools/build-village.mjs";
const require = createRequire(import.meta.url), lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
globalThis.TitanAtlas = require("../js/core/atlas-moteur.js");
const V = require("../js/core/village-moteur.js"), W = require("../js/core/village-vie.js"), P = require("../js/core/village-phrases.js");
const S = require("../js/core/village-souvenirs.js"), L = require("../js/core/village-souvenirs-langues.js");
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

/** Une puissance n'a pas le même dernier chiffre sous Node 22 et sous Node 24 (24,881393640178782 et …786) : un tel nombre donnait un autre fichier chez GitHub,
    et peut-être une autre vague sur un téléphone. Tout nombre à virgule des règles s'arrête donc au millionième. */
test("aucun nombre des règles ne dépend de la machine : six chiffres après la virgule au plus", () => {
  const longs = [], voir = (x, ou) => {
    if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) voir(v, `${ou}.${k}`);
    else if (typeof x === "number" && Math.round(x * 1e6) / 1e6 !== x) longs.push(`${ou} = ${x}`);
  };
  const r = regles(), { taille } = V.M["progression/vagues.mjs"];
  voir(r, "regles");
  assert.deepEqual(longs, []);
  // Le téléphone et le site partent du nombre que le serveur lit, pas d'un voisin.
  assert.deepEqual(r.tailles.map((_, n) => taille({ tour: n })), r.tailles);
});

/** En anglais, « fetch » et « window » sont aussi des mots : dans le module des langues, ce contrôle lit le programme sans ses phrases. */
function sansTextes(m) {
  const js = lire(m.fichier), source = ts.createSourceFile("m.js", js, ts.ScriptTarget.Latest), hors = [];
  if (m.nom !== "TitanVillageLangues") return js;
  const voir = (n) => void (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddleOrTemplateTail(n) ? hors.push([n.getStart(source), n.end]) : ts.forEachChild(n, voir));
  voir(source);
  return hors.reverse().reduce((t, [de, a]) => t.slice(0, de) + t.slice(a), js);
}
test("rien n'est perdu en route : chaque export des sources est dans le module, avec la même valeur", async () => {
  const M = { ...W.M, ...P.M, ...S.M, ...L.M };
  assert.ok(Object.keys(M).length >= 18);
  for (const [chemin, exports] of Object.entries(M)) {
    const source = await import(`../tools/grand-jeu/${chemin}`);
    const ailleurs = AILLEURS[chemin] || [];
    assert.deepEqual(Object.keys(exports).sort(), Object.keys(source).filter((nom) => !ailleurs.includes(nom)).sort(), chemin);
    for (const nom of ailleurs) assert.ok(nom in source && nom in M["progression/phrases.mjs"], `${chemin} : ${nom} est redit dans progression/phrases.mjs`);
    for (const [nom, v] of Object.entries(source)) if (!ailleurs.includes(nom) && nom !== "Atlas") (chemin.startsWith("memoire/langues/") ? assert.deepEqual(JSON.parse(plat(exports[nom])), JSON.parse(plat(v)), `${chemin} : ${nom}`) /* un module entier : ses clés n'ont pas d'ordre */ : assert.equal(plat(exports[nom]), plat(v), `${chemin} : ${nom}`));
  }
  assert.ok(MODULES.every((m) => !/\b(document|window\.|fetch|localStorage|Date\.now|Math\.random)\b/.test(sansTextes(m).replace(/typeof window[^\n]*/g, ""))), "ni page, ni réseau, ni horloge, ni hasard");
});

test("un geste a une forme exacte ; le reste est refusé, et ce qui n'est pas ouvert le dit", () => {
  const { s } = vivreJusqua(neuf(), 1);
  for (const x of [null, undefined, [], "batir", {}, { v: 3 }, { v: "constructor" }, { v: "batir" }, { v: "batir", id: "chateau" }, { v: "batir", id: "constructor" }, { v: "batir", id: "tour", prix: 0 }, { v: "visite", jour: "2030-01-01" }, { v: "regarder", defenses: ["eau"] },
    { v: "poser" }, { v: "poser", piege: "filet" }, { v: "poser", piege: ["lanternes"] }, { v: "retirer", piege: "constructor" }, { v: "poser", id: "lanternes" }, { v: "acheter", style: "cos_card_chalk" }, { v: "vivre", id: "joren-99" }]) assert.equal(code(() => V.agir(s, x)), "INCONNU", JSON.stringify(x));
  for (const v of V.FERMES) assert.equal(code(() => V.agir(s, { v })), "FERME", v);
  assert.equal(code(() => V.agir(s, { v: "batir", id: "tour" })), "ok");
});

test("les pièces : rien avant leur jour, une fois après, et jamais deux fois la même semaine", () => {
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
  const faire = (s) => (s.attaque.arrive && s.attaque.arrive <= s.jour ? { v: "regarder" } : null);
  // Un village grand et sans tour : les ombres passent.
  const grand = (o) => ({ ...neuf(o), batiments: { auberge: 2, forge: 2, marche: 2, infirmerie: 1 } });
  let { s } = vivreJusqua(grand(), 60, (d) => d % 2 === 0, (x) => (x.degats ? null : faire(x)));
  for (let g = 8; !s.degats && g < 60; g++) s = vivreJusqua(grand({ graine: g }), 40, (d) => d % 2 === 0, (x) => (x.degats ? null : faire(x))).s;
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
  const s = { ...neuf(), batiments: { auberge: 1, ecurie: 1, tour: 3, remparts: 3 }, avance: 10, trouvailles: 3, expeditions: [5], quete: { etat: "prise", but: 1, depuis: 5 }, visite: "2027-06-01" };
  const primes = (x) => { const r = V.avancer(x, [], x.jour); return [r.etat.pieces - x.pieces, r.evenements.filter((e) => ["quete", "page"].includes(e.type)).map((e) => [e.type, e.n]), r.etat.trouvailles, r.etat.quete]; };
  assert.deepEqual(primes(s), [0, [["quete", 0], ["page", 0]], 4, null]);
  assert.deepEqual(primes({ ...s, paye: "2027-01-11" }), [0, [["quete", 0], ["page", 0]], 4, null], "la veille non plus");
  assert.deepEqual(primes({ ...s, paye: "2027-01-04" }), [100, [["quete", 60], ["page", 40]], 4, null]);
  const attaquee = { ...s, attaque: { ...s.attaque, arrive: s.jour } }, defendre = (x, v = "regarder") => { const r = V.agir(x, { v }); return [r.etat.pieces - x.pieces, r.evenements[0].type, r.evenements[0].passent, r.evenements[0].n]; };
  assert.deepEqual([defendre(attaquee), defendre({ ...attaquee, paye: "2027-01-04" })], [[0, "regarder", 0, 0], [V.GAGNEE, "regarder", 0, V.GAGNEE]]);
  assert.deepEqual([defendre(attaquee, "pause"), defendre({ ...attaquee, paye: "2027-01-04" }, "pause")], [[0, "regarder", 0, 0], [V.GAGNEE, "regarder", 0, V.GAGNEE]], "se mettre au repos quand les ombres sont là les fait passer d'abord");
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

test("les phrases disent les nombres des règles, jamais un trou", () => {
  const dit = V.M["progression/phrases.mjs"], nombres = (t) => (t.match(/\d+(?: \d{3})*|1er/g) || []).sort(), batiments = { tour: 3, forge: 2, marche: 1, remparts: 2 };
  {
    const s = { ...neuf(), batiments, malus: { quoi: "pacte", fin: "2027-02-01" } }, phrase = dit.malus(s);
    assert.ok(phrase.includes("1er février"), phrase);
    assert.doesNotMatch(phrase, /undefined|NaN|null/);
  }
  assert.equal(dit.malus(neuf()), null);
  // Une partie commencée avant peut porter un bâtiment à l'arrêt : il s'efface à la première lecture.
  assert.equal(V.avancer({ ...neuf(), malus: { quoi: "arret", id: "tour", fin: "2027-12-01" } }, [], neuf().jour).etat.malus, null);
  assert.deepEqual(nombres(dit.signerPacte()), [String(V.M["economie/malus.mjs"].MALUS.pacte.jours / 7)]);
  // Trois vagues : sans rien, avec une tour, avec des pièges. La phrase, la prévision et ce que joue la règle sont d'accord.
  for (const [b, pieges] of [[{ auberge: 2, forge: 1 }, []], [{ tour: 3, remparts: 3 }, []], [{ auberge: 3, forge: 3, marche: 2 }, ["braises", "lanternes"]]]) {
    const n = neuf(), s = { ...n, batiments: b, attaque: { ...n.attaque, faites: 4, arrive: n.jour }, progres: { ...n.progres, pieges } }, p = V.prevision(s), e = V.agir(s, { v: "regarder" }).evenements.find((x) => x.type === "regarder");
    assert.deepEqual([e.ombres, e.passent, e.choses], [p.ombres, p.passent, p.choses]);
    assert.ok(dit.approche(s).startsWith(String(p.ombres)), dit.approche(s));
    assert.equal(nombres(dit.prevue(s)).join(), p.cout ? String(p.cout) : "", dit.prevue(s));
  }
});

test("les nombres des phrases sont ceux que les règles appliquent ensuite", () => {
  const dit = V.M["progression/phrases.mjs"], nombres = (t) => (t.match(/\d+(?: \d{3})*/g) || []).map((n) => Number(n.replace(/ /g, "")));
  const batiments = { tour: 3, forge: 2, marche: 1, remparts: 2 };
  for (const casses of [["tour"], ["marche", "tour", "forge"], ["cloture"]]) {
    const s = { ...neuf({ pieces: 9000 }), batiments, degats: { choses: casses, semaine: "2027-01-04", reste: 1, ferme: false } }, plusTard = nombres(dit.laisserFaire(s)), laisse = V.agir(s, { v: "laisser" }).etat;
    assert.equal(9000 - V.agir(s, { v: "reparer" }).etat.pieces, V.note(s), "tout réparer coûte la note");
    assert.equal(laisse.pieces, 9000, "laisser faire est gratuit");
    // Rien ne ferme : on bâtit pendant que les habitants réparent. Une chose par semaine où l'on bouge, et tout finit par tenir debout.
    assert.notEqual(V.empeche(V.avancer(laisse, [{ jour: laisse.jour, minutes: 30, cree: laisse.jour }], laisse.jour).etat, "auberge", laisse.jour), "ABIME");
    const seances = [];
    let s2 = laisse, semaines = 0;
    for (let n = 7; s2.degats && n < 120; n += 7) { const jour = jourN("2027-01-04", n); seances.push({ jour, minutes: 30, cree: jour }); semaines++; s2 = V.avancer({ ...s2, attaque: { ...s2.attaque, arrive: null } }, seances, jour).etat; }
    assert.equal(s2.degats, null);
    assert.equal(semaines, casses.length);
    // Remettre à neuf coûte alors le prix annoncé.
    let remis = { ...s2, pieces: 9000, attaque: { ...s2.attaque, arrive: null } };
    for (const id of Object.keys(remis.rafistoles)) remis = V.agir(remis, { v: "finir", id }).etat;
    assert.equal(9000 - remis.pieces, plusTard.at(-1) || 0);
  }
  // Le pacte : la durée annoncée est celle que la règle écrit.
  const { s } = vivreJusqua(neuf(), 70, (d) => d % 3 === 0), jour = jourN(s.ouvert, 69);
  const pacte = V.agir({ ...s, malus: null, degats: null, attaque: { ...s.attaque, arrive: null }, batiments: { tour: 1, auberge: 1, remparts: 2 } }, { v: "pactiser" }).etat;
  assert.equal(nombre(pacte.malus.fin) - nombre(jour), nombres(dit.signerPacte())[0] * 7);
});

/* Le village s'ouvre n'importe quel jour : la date dépend de Google et d'Apple, pas de nous. */
const LUNDI = "2027-02-01", seance = (j, o = {}) => ({ jour: j, minutes: 30, cree: j, ...o }), semaine = [0, 1, 2, 3, 4, 5, 6];
test("ouvrir chacun des sept jours : chaque jour payé une fois, cinq par semaine en tout, et toujours 160 pour le premier", () => {
  for (const d of semaine) {
    const paye = jourN(LUNDI, d), jours = semaine.map((n) => seance(jourN(LUNDI, n))), fin = jourN(LUNDI, 6), pieces = (l, o = {}) => V.avancer(neuf({ ouvert: "2027-01-20", pieces: 0, paye, ...o }), l, fin).etat;
    assert.deepEqual(pieces(jours).livre, { [LUNDI]: [280, 260, 240, 200, 160, 160, 160][d] }, `ouvert le jour ${d + 1}, sept séances`);
    // Quelqu'un qui a bougé lundi, puis le jour de l'ouverture : ce jour-là vaut un premier jour, 160 pièces.
    if (d) assert.equal(pieces([jours[0], jours[d]]).pieces, 160);
    // Jamais entré dans Aventure : son village s'ouvre ce jour-là, et les jours d'avant restent payés en crédits.
    assert.equal(pieces(jours, { ouvert: paye }).pieces, [280, 260, 240, 200, 160, 160, 160][d]);
    // La semaine d'après est une semaine comme les autres ; relire ne change rien ; retirer une séance ne reprend que la sienne.
    const apres = [...jours, ...semaine.map((n) => seance(jourN(LUNDI, 7 + n)))], s = V.avancer(pieces(jours), apres, jourN(LUNDI, 13)).etat;
    assert.equal(s.livre[jourN(LUNDI, 7)], 280); assert.deepEqual(V.avancer(s, apres, s.jour).evenements.filter((e) => e.type === "gain"), []);
    assert.equal(V.avancer(s, apres.filter((x) => x.jour !== jourN(LUNDI, 13) && x.jour !== jourN(LUNDI, 12) && x.jour !== jourN(LUNDI, 11)), s.jour).etat.pieces, s.pieces - 20);
  }
});
test("qui a payé une séance : le compte le sait mieux que l'horloge", () => {
  const paye = jourN(LUNDI, 2), s = (l) => V.avancer(neuf({ ouvert: LUNDI, pieces: 0, paye }), l, paye).etat.pieces;
  assert.equal(s([seance(paye)]), 160);
  assert.equal(s([seance(paye, { avant: true })]), 0, "enregistrée ce matin, avant que la date soit écrite");
  assert.equal(s([seance(paye, { avant: true }), seance(paye, { avant: false })]), 0, "le même jour n'est pas payé deux fois");
  assert.equal(s([seance(jourN(paye, -1), { avant: false })]), 160, "une horloge reculée ne fait rien perdre");
  assert.equal(s([seance(jourN(paye, -1), { cree: paye })]), 160, "un jour d'avant, noté depuis, entre dans l'accueil");
  assert.equal(s(semaine.flatMap((n) => [seance(jourN(paye, -1 - n * 3), { cree: paye })])), 280, "une semaine pleine au plus");
});
test("ouvrir chacun des sept jours : la première attaque vient au même moment, puis une par semaine au plus, et la quête suit la date", () => {
  for (const d of semaine) {
    const ouvert = jourN(LUNDI, d), vues = [];
    vivreJusqua(neuf({ ouvert, paye: ouvert }), 70, (n) => n % 2 === 0, (s) => {
      if (!s.attaque.arrive || s.attaque.arrive > s.jour) return null;
      vues.push(s.jour); return { v: "regarder" };
    });
    assert.equal(nombre(vues[0]) - nombre(ouvert), 6 + V.PREAVIS, `le quatrième jour actif, puis deux jours d'annonce : ${ouvert}`);
    const lundis = vues.map((j) => V.lundi(j)); assert.equal(new Set(lundis).size, lundis.length, `une par semaine : ${vues}`); assert.ok(vues.length >= 7);
    // La quête prise avant se paie si elle finit ce jour-là ou après.
    const quete = (paye) => V.avancer({ ...neuf({ ouvert, pieces: 0, paye }), quete: { etat: "prise", but: 1, depuis: 0 } }, [seance(ouvert)], ouvert).evenements.find((e) => e.type === "quete").n;
    assert.deepEqual([quete(jourN(ouvert, 1)), quete(ouvert), quete(jourN(ouvert, -3))], [0, 60, 60]);
  }
});
test("le premier jour depuis l'ouverture vaut 160 une seule fois, seulement dans la semaine coupée", () => {
  const verse = (d, bouge, o = {}) => V.avancer(neuf({ ouvert: "2027-01-20", pieces: 0, paye: jourN(LUNDI, d), ...o }), bouge.map((n) => (typeof n === "number" ? seance(jourN(LUNDI, n)) : n)), jourN(LUNDI, 13)).etat.pieces;
  const cinq = [0, 1, 2, 3, 4];
  assert.equal(verse(5, [...cinq, 5]), 160, "samedi"); assert.equal(verse(5, [...cinq, 6]), 160, "ouvert samedi, bougé dimanche"); assert.equal(verse(6, [...cinq, 6]), 160, "dimanche");
  assert.equal(verse(5, [...cinq, 5, 6]), 160, "dimanche est le septième jour : le maximum s'applique");
  assert.equal(verse(5, cinq), 0, "rien depuis l'ouverture : rien"); assert.equal(verse(5, [...cinq, 7]), 160, "la semaine d'après commence comme les autres");
  assert.equal(verse(5, [...cinq, 5, 7, 8, 9, 10, 11, 12]), 160 + 280, "cinq jours au plus la semaine d'après");
  // Un jour d'avant noté depuis va dans l'accueil ; il ne retire rien au premier jour.
  const tard = seance(jourN(LUNDI, 1), { cree: jourN(LUNDI, 5) });
  assert.equal(verse(5, [0, tard, 5]), 160 + 160); assert.equal(verse(5, [0, tard, 5, 6]), 160 + 160 + 40, "le suivant garde son rang");
  // Retirer la séance reprend ses pièces, la remettre les rend : jamais deux fois.
  const tout = [...cinq, 5].map((n) => seance(jourN(LUNDI, n))), fin = jourN(LUNDI, 6), a = V.avancer(neuf({ ouvert: "2027-01-20", pieces: 0, paye: jourN(LUNDI, 5) }), tout, fin).etat, b = V.avancer(a, tout.slice(0, 5), fin).etat;
  assert.deepEqual([a.pieces, b.pieces, V.avancer(b, tout, fin).etat.pieces], [160, 0, 160]);
});
