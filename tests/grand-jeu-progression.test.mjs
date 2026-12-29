// LE GRAND JEU, la progression : un essai par exigence. Rien n'est branché : voir docs/human-design-iii/grand-jeu/progression.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as E from "../tools/grand-jeu/economie/regles.mjs";
import * as R from "../tools/grand-jeu/progression/regles.mjs";
import * as S from "../tools/grand-jeu/progression/simulation.mjs";
import { agir, avancer, choix, empeche, etapesEnMain, nouvelle } from "../tools/grand-jeu/progression/partie.mjs";
import { note } from "../tools/grand-jeu/economie/partie.mjs";
import { laisserFaire } from "../tools/grand-jeu/economie/phrases.mjs";
import { HABITANTS, MOMENTS, momentPret, vivre } from "../tools/grand-jeu/progression/habitants.mjs";
import { FAMILLES, SURPRISES, ecrire } from "../tools/grand-jeu/progression/bibliotheque.mjs";
import { DISTANCE, possible, retenir, saisonDe, surprises, tempsDe } from "../tools/grand-jeu/progression/surprises.mjs";
import { aVoir, village, vu } from "../tools/grand-jeu/progression/visite.mjs";
import * as P from "../tools/grand-jeu/progression/phrases.mjs";
import { FETES, SAISONS, TEMPS_QUI_PASSE, change } from "../tools/grand-jeu/progression/annee.mjs";
import { GESTES, OBJETS, aDessiner } from "../tools/grand-jeu/progression/dessins.mjs";
import { BANNIES, phrasesLongues } from "../tools/ecriture.mjs";

const GRAINES = [0, 101, 202].map((x) => S.GRAINE + x), IDS = S.PROFILS.map((p) => p.id), toutes = (id) => GRAINES.map((g) => S.essai(id, g)), SEPT = (id) => Array.from({ length: 7 }, (_, i) => S.essai(id, S.GRAINE + i * 101));
const chacun = (ids, f) => { for (const id of ids) for (const [i, p] of toutes(id).entries()) f(p, `${id}, graine ${i + 1}`); };
const jour = (n) => E.plus(S.DEBUT, n), seance = (n) => ({ jour: jour(n), minutes: 45, cree: jour(n) });
const quand = (p, quoi, id) => p.faits.find((f) => f.quoi === quoi && (!id || f.id === id))?.d ?? Infinity;
const SOUVENT = ["regulier", "tres-actif", "constructeur", "interruption"];

/* ---------------------------------------------------------------- 1. la courbe */
test("la première semaine, à trois séances : trois bâtiments et quatre habitants", () => {
  chacun(["regulier", "tres-actif", "constructeur"], (p, qui) => { const x = S.point(p, 7); assert.deepEqual([x.habitants, x.batiments], [4, 3], qui); });
  chacun(IDS, (p, qui) => assert.equal(quand(p, "habitant", "joren"), 1, qui));
});
test("à trois séances : cinq bâtiments à trente jours, le huitième vers le quatrième ou le cinquième mois, les trois petits entre six et onze mois", () => {
  chacun(["regulier", "constructeur"], (p, qui) => {
    assert.equal(S.point(p, 30).batiments, 5, qui);
    const huitieme = p.faits.filter((f) => f.quoi === "batiment")[7].d;
    assert.ok(huitieme >= 91 && huitieme <= 152, `${qui} : le huitième au jour ${huitieme}`);
    for (const id of Object.keys(R.PETITS)) { const d = quand(p, "batiment", `${id} 1`); assert.ok(d >= 170 && d <= 335, `${qui} : ${id} au jour ${d}`); }
  });
});
test("le premier mois est plein : jamais plus de quatorze jours sans arrivée ni bâtiment pendant les 45 premiers jours, à trois séances", () => {
  chacun(["regulier", "constructeur"], (p, qui) => {
    const d = [1, ...p.faits.filter((f) => ["habitant", "batiment"].includes(f.quoi)).map((f) => f.d)].filter((x) => x <= 45);
    for (const [i, x] of [...d, 45].entries()) if (i) assert.ok(x - d[i - 1] <= 14, `${qui} : ${x - d[i - 1]} jours avant le jour ${x}`);
    assert.ok([11, 12].includes(quand(p, "habitant", "tomaz")), qui);
    assert.ok(quand(p, "habitant", "nine") >= 22 && quand(p, "habitant", "nine") <= 25, qui);
    assert.equal(quand(p, "habitant", "nine"), quand(p, "habitant", "ruben"), "Ruben et sa fille arrivent ensemble");
    assert.ok(quand(p, "batiment", "tour 1") < quand(p, "habitant", "ruben"), "la tour est debout avant le guetteur");
  });
});
test("ensuite, un nouvel habitant tous les 21 à 35 jours, jusqu'à la fin de la première année", () => {
  chacun(["regulier", "tres-actif", "constructeur"], (p, qui) => {
    const d = p.faits.filter((f) => f.quoi === "habitant").map((f) => f.d);
    assert.equal(d.length, 16, qui);
    assert.ok(d[15] >= 300 && d[15] <= 365, `${qui} : le dernier au jour ${d[15]}`);
    for (let i = 8; i < 16; i++) assert.ok(d[i] - d[i - 1] >= 21 && d[i] - d[i - 1] <= 35, `${qui} : ${d[i] - d[i - 1]} jours avant le ${i + 1}e`);
  });
});
test("plusieurs séances par semaine : plus d'un an pour tout bâtir, même en ne faisant que ça", () => {
  chacun(SOUVENT, (p, qui) => assert.ok(p.fin > 7 * 56, `${qui} : fini au jour ${p.fin}`));
});
test("jamais bloqué : au moins deux bâtiments au choix, et peu d'attente entre deux étapes", () => {
  chacun(IDS, (p, qui) => assert.ok(p.moinsDeChoix >= 2, `${qui} : ${p.moinsDeChoix} choix`));
  chacun(SOUVENT, (p, qui) => assert.ok(S.attente(p) <= 21, `${qui} : ${S.attente(p)} jours sans étape`));
  for (const id of ["occasionnel", "irregulier"]) for (const p of SEPT(id)) assert.ok(S.attente(p) <= 32, `${id} : ${S.attente(p)} jours sans étape`);
});
test("les prix des huit bâtiments n'ont pas bougé, et les étapes d'un niveau font son prix", () => {
  for (const [id, b] of Object.entries(E.BATIMENTS)) assert.deepEqual(R.BATIMENTS[id].prix, b.prix);
  for (const [id, b] of Object.entries(R.BATIMENTS)) for (const [i, prix] of b.prix.entries())
    assert.equal(Array.from({ length: R.etapesDe(id, i + 1) }, (_, k) => R.prixEtape(id, i + 1, k + 1)).reduce((a, x) => a + x, 0), prix, `${id} ${i + 1}`);
});

/* ---------------------------------------------------------------- 2. chaque jour */
test("moins de quatorze jours sans rien de neuf, la première année comme la seconde", () => {
  chacun(IDS, (p, qui) => { for (const [de, a] of [[1, 365], [366, 730]]) assert.ok(S.trou(p, de, a) < 14, `${qui} : ${S.trou(p, de, a)} jours, du jour ${de} au jour ${a}`); });
});
test("sans compter les petites surprises, les styles ni les étapes : dix jours la première année, quatorze la seconde, à trois séances ou plus", () => {
  chacun([...SOUVENT, "personnalisation"], (p, qui) => {
    assert.ok(S.trou(p, 1, 365, S.FORT) <= 10, `${qui}, première année : ${S.trou(p, 1, 365, S.FORT)}`);
    assert.ok(S.trou(p, 366, 730, S.FORT) < 14, `${qui}, seconde année : ${S.trou(p, 366, 730, S.FORT)}`);
  });
});
test("le village fini continue de vivre : des moments nouveaux jusqu'au bout des deux ans", () => {
  chacun(["regulier", "tres-actif", "constructeur"], (p, qui) => assert.ok(p.faits.findLast((f) => f.quoi === "moment").d > 690, qui));
  const [qui] = S.PROFILS.filter((p) => p.id === "constructeur"), nu = S.partie(qui, { quotidien: false });
  assert.ok(S.trou(nu, 366, 730, S.FORT) > 100, "sans les moments ni l'année qui change, la seconde année est vide : c'est bien eux qui la portent");
});
test("passer chaque jour ne rapporte pas de pièces, ne pas passer ne fait rien perdre", () => {
  const p = S.PROFILS.find((x) => x.id === "regulier"), [rare, souvent] = [0, 1].map((passe) => S.partie({ ...p, passe }));
  assert.ok(Math.abs(rare.argent[364].gains / souvent.argent[364].gains - 1) < 0.02, `${rare.argent[364].gains} et ${souvent.argent[364].gains}`);
  assert.equal(S.compte(rare, "habitant", 365), S.compte(souvent, "habitant", 365));
  assert.deepEqual(rare.faits.filter((f) => f.quoi === "moment").map((f) => f.id).slice(0, 40), souvent.faits.filter((f) => f.quoi === "moment").map((f) => f.id).slice(0, 40), "les mêmes moments, dans le même ordre");
});

/* ---------------------------------------------------------------- 3. la régularité, le repos, l'absence */
test("la sixième et la septième séance de la semaine n'apportent rien : ni pièce, ni étape, ni habitant", () => {
  const joue = (positions) => { let s = nouvelle({ ouvert: S.DEBUT, graine: 1 }); const L = []; for (let i = 0; i < 28; i++) { if (positions.includes(i % 7)) L.push(seance(i)); if (i % 7 === 6) s = avancer(s, L, jour(i)).etat; } return s; };
  const cinq = joue([0, 1, 2, 3, 4]), sept = joue([0, 1, 2, 3, 4, 5, 6]);
  assert.equal(cinq.pieces, sept.pieces);
  assert.equal(etapesEnMain(cinq), etapesEnMain(sept));
  assert.deepEqual(Object.keys(cinq.progres.habitants), Object.keys(sept.progres.habitants));
});
test("une séance ou six par semaine : le même village d'habitants au bout d'un an", () => {
  for (const id of ["occasionnel", "tres-actif"]) for (const p of toutes(id)) assert.equal(S.compte(p, "habitant", 365), 16, id);
});
test("une étape gagnée ne se perd pas, et se pose un jour de repos", () => {
  let s = avancer(nouvelle({ ouvert: S.DEBUT, graine: 1 }), [seance(0)], jour(0)).etat;
  assert.equal(etapesEnMain(s), 1);
  s = avancer(s, [seance(0)], jour(40)).etat;
  assert.equal(etapesEnMain(s), 1);
  s = agir(s, { v: "batir", id: "tour" }, { jour: jour(40) }).etat;
  assert.equal(s.batiments.tour, 1);
  assert.equal(empeche(s, "remparts", jour(40)), "BOUGER");
});
test("un jour de repos a toujours quelque chose à montrer", () => {
  chacun(IDS, (p, qui) => { assert.ok(p.repos.visites > 50, qui); assert.equal(p.repos.choses, p.repos.visites, qui); });
});
test("soixante jours d'absence : rien de cassé, personne de parti, et deux jours pour se préparer au retour", () => {
  for (let g = 1; g <= 12; g++) {
    let s = nouvelle({ ouvert: S.DEBUT, graine: g }); const L = [];
    for (let i = 0; i < 50; i++) { if ([0, 2, 4].includes(i % 7)) L.push(seance(i)); s = avancer(s, L, jour(i)).etat; if (s.attaque.arrive && s.attaque.arrive <= jour(i)) s = agir(s, { v: "regarder", defenses: [] }, { jour: jour(i) }).etat; if (s.attaque.arrive) break; }
    assert.ok(s.attaque.arrive, "un Effacé est annoncé");
    const avant = s, dernier = E.nombre(L.at(-1).jour) - E.nombre(S.DEBUT), retour = dernier + 60;
    const r = avancer(s, [...L, seance(retour)], jour(retour)); s = r.etat;
    assert.ok(E.nombre(s.attaque.arrive) - E.nombre(jour(retour)) >= R.REPIT, `graine ${g} : ${s.attaque.arrive}`);
    assert.deepEqual(s.batiments, avant.batiments);
    assert.deepEqual(s.degats, avant.degats);
    assert.equal(empeche(s, choix(s)[0], jour(retour)) === "ATTAQUE", false, "on peut bâtir le jour du retour");
    for (const h of Object.keys(avant.progres.habitants)) assert.ok(s.progres.habitants[h]);
    assert.ok(s.pieces >= avant.pieces);
  }
});
test("les Effacés : dix jours au moins entre deux, deux au plus en trente jours, et pas plus d'ennuis pour qui bouge plus", () => {
  chacun(IDS, (p, qui) => { for (const [i, d] of p.attaques.entries()) { if (i) assert.ok(d - p.attaques[i - 1] >= 10, qui); if (i > 1) assert.ok(d - p.attaques[i - 2] >= 30, qui); } });
  const an = (id) => S.milieu(toutes(id).map((p) => p.attaques.filter((d) => d <= 365).length));
  assert.ok(an("tres-actif") <= an("regulier") + 2);
});
test("la première attaque qui abîme : une seule chose, 80 pièces au plus, même sur un gros bâtiment ; laissée aux habitants, rien à payer ensuite", () => {
  let vues = 0;
  for (let g = 1; g <= 40; g++) {
    let s = nouvelle({ ouvert: S.DEBUT, graine: g, pieces: 500 }); const L = [];
    s.batiments = Object.fromEntries(Object.keys(E.BATIMENTS).filter((id) => id !== "infirmerie" && id !== "remparts").map((id) => [id, 3]));
    const suite = (i) => { if ([0, 2, 4].includes(i % 7)) L.push(seance(i)); s = avancer(s, L, jour(i)).etat; };
    let i = 0;
    for (; i < 60 && !(s.attaque.arrive && s.attaque.arrive <= jour(i)); i++) suite(i);
    const r = agir(s, { v: "regarder", defenses: [] }, { jour: s.attaque.arrive });
    if (!r.evenements[0].crans) continue;
    vues++;
    s = r.etat;
    assert.equal(s.degats.choses.length, 1);
    assert.ok(r.evenements[0].note <= 80 && note(s) === r.evenements[0].note, String(r.evenements[0].note));
    const paye = agir(s, { v: "reparer" }, { jour: jour(i) }).etat;
    assert.equal(s.pieces - paye.pieces, r.evenements[0].note);
    assert.deepEqual([paye.degats, paye.tarif], [null, R.REPARER], "le tarif normal revient");
    assert.match(laisserFaire(s), /rien à payer aujourd'hui/);
    assert.doesNotMatch(laisserFaire(s), /ensuite/);
    const bourse = s.pieces, avant = Object.values(s.livre).reduce((a, b) => a + b, 0);
    for (const fin = i + 35; s.degats && i < fin; i++) suite(i);
    assert.equal(s.degats, null, "les habitants ont fini");
    assert.deepEqual([s.rafistoles, s.malus?.quoi === "arret"], [{}, false]);
    assert.equal(s.pieces - bourse, Object.values(s.livre).reduce((a, b) => a + b, 0) - avant, "rien n'a été pris");
  }
  assert.ok(vues >= 20, String(vues));
});
test("les réparations : 7 à 10 % des gains au milieu des graines, à trois séances ou plus ; jamais plus de 13 %", () => {
  for (const id of ["regulier", "tres-actif", "constructeur"]) { const x = S.milieu(SEPT(id).map((p) => S.point(p, 365).part)); assert.ok(Math.round(x * 100) >= 7 && Math.round(x * 100) <= 10, `${id} : ${x}`); }
  chacun(IDS, (p, qui) => assert.ok(S.point(p, 365).part <= 0.13, `${qui} : ${S.point(p, 365).part}`));
});

/* ---------------------------------------------------------------- 4. les habitants */
test("seize habitants, six moments chacun, qui attendent la personne et se vivent dans l'ordre", () => {
  assert.deepEqual(Object.keys(HABITANTS).sort(), R.ARRIVEES.map((a) => a.id).sort());
  assert.equal(R.ARRIVEES.length, 16);
  for (const h of Object.values(HABITANTS)) {
    assert.equal(h.moments.length, R.MOMENTS_PAR_HABITANT, h.nom);
    for (const cle of ["metier", "manie", "manque", "arrive"]) assert.ok(h[cle], `${h.nom} : ${cle}`);
    assert.ok(Object.keys(h.liens).length >= 2 && Object.keys(h.liens).every((x) => HABITANTS[x]), h.nom);
    assert.equal(h.fil.length, 3, h.nom);
  }
  chacun(IDS, (p, qui) => { const vus = {}; for (const f of p.faits.filter((x) => x.quoi === "moment")) { const [h, n] = f.id.split("-"); assert.equal(Number(n), (vus[h] || 0) + 1, qui); vus[h] = Number(n); assert.ok(quand(p, "habitant", h) <= f.d, qui); } });
  let s = nouvelle({ ouvert: S.DEBUT, graine: 1 });
  s = avancer(s, [seance(0)], jour(0)).etat;
  const m = momentPret(s, jour(20));
  assert.deepEqual(momentPret(s, jour(500)), m, "il attend, aussi longtemps qu'il faut");
  assert.throws(() => vivre(s, MOMENTS.find((x) => x.rang === 2), jour(20)), (e) => e.code === "DANS_L_ORDRE");
});

/* ---------------------------------------------------------------- 5. les surprises */
test("la bibliothèque : cent vingt choses au moins, sans doublon, faites de gestes et d'objets connus ou signalées à dessiner", () => {
  assert.ok(SURPRISES.length >= 120, String(SURPRISES.length));
  assert.equal(new Set(SURPRISES.map((x) => x.id)).size, SURPRISES.length);
  assert.equal(new Set(SURPRISES.map((x) => x.texte)).size, SURPRISES.length);
  assert.ok(FAMILLES.length >= 8);
  for (const x of [...SURPRISES, ...MOMENTS]) {
    for (const g of x.gestes) assert.ok(GESTES.includes(g), `${x.id} : ${g}`);
    for (const o of x.objets) assert.ok(OBJETS.includes(o), `${x.id} : ${o}`);
    for (const q of x.qui) assert.ok(HABITANTS[q] || ["a", "b"].includes(q), `${x.id} : ${q}`);
    if (x.batiment) assert.ok(R.BATIMENTS[x.batiment], x.id);
    if (x.apres) assert.ok(MOMENTS.some((m) => m.id === x.apres), `${x.id} : ${x.apres}`);
  }
  assert.ok(SURPRISES.filter((x) => !aDessiner(x, x.qui.filter((q) => q.length > 1)).length).length >= 90, "faisables tout de suite");
});
test("les surprises : une ou deux par jour, toujours les mêmes pour le même jour, sans mémoire abîmée", () => {
  const base = { graine: 7, ouvert: S.DEBUT, habitants: ["isaure", "joren", "marthe", "lison"], batiments: { tour: 1 } };
  let memoire = {}; const nombres = new Set();
  for (let i = 0; i < 400; i++) {
    const o = { ...base, jour: jour(i), heure: ["matin", "jour", "soir", "nuit"][i % 4], memoire, bouge: i % 2 === 0 }, gele = JSON.stringify(o), p = surprises(o);
    assert.equal(JSON.stringify(o), gele);
    nombres.add(p.length);
    memoire = retenir(memoire, jour(i), p);
    assert.deepEqual(surprises({ ...o, heure: "nuit", memoire: JSON.parse(JSON.stringify(memoire)) }), p, "rouvrir le jeu le même jour montre la même chose");
    for (const x of p) { assert.equal(x.qui.length, new Set(x.qui).size); assert.ok(x.qui.every((q) => base.habitants.includes(q))); assert.doesNotMatch(x.texte, /[{}]/); }
  }
  assert.deepEqual([...nombres].sort(), [1, 2]);
  assert.notDeepEqual(surprises({ ...base, jour: jour(3) }), surprises({ ...base, jour: jour(3), graine: 8 }), "deux villages ne montrent pas la même chose");
});
test("pas de répétition visible : jamais la même chose à moins de quatorze jours", () => {
  chacun(IDS, (p, qui) => assert.ok(Math.min(...p.revues) >= DISTANCE, `${qui} : ${Math.min(...p.revues)} jours`));
});
test("une surprise respecte la saison, l'heure, le temps, les bâtiments et les personnes présentes", () => {
  const c = { jour: "2027-07-05", heure: "jour", temps: "soleil", habitants: ["isaure", "nine"], batiments: {}, moments: [], connus: false, bouge: false, age: 10 }, x = (id) => SURPRISES.find((y) => y.id === id);
  assert.equal(possible(x("bonhomme"), c), false);
  assert.equal(possible(x("etincelles"), c), false);
  assert.equal(possible(x("etincelles"), { ...c, batiments: { forge: 1 } }), true);
  assert.equal(possible(x("poutre"), c), false, "Nine ne porte pas de poutre");
  assert.equal(possible(x("nine-feu"), c), false);
  assert.equal(possible(x("nine-feu"), { ...c, moments: ["isaure-6"] }), true);
  assert.equal(possible(x("ombre-lac"), c), false, "pas d'ombre avant le premier Effacé");
  for (let i = 0; i < 730; i++) if (tempsDe(3, jour(i)) === "neige") assert.equal(saisonDe(jour(i)), "hiver");
});
test("montrer seulement ce qui est déjà dessiné : il reste de quoi faire", () => {
  let memoire = {}, vide = 0;
  for (let i = 0; i < 90; i++) { const p = surprises({ graine: 5, ouvert: S.DEBUT, jour: jour(i), habitants: ["isaure", "joren", "marthe", "lison", "tomaz", "odile"], batiments: { tour: 1, auberge: 1 }, memoire, dessine: true, bouge: i % 2 === 0 }); for (const x of p) assert.deepEqual(aDessiner(SURPRISES.find((y) => y.id === x.id), x.qui), []); memoire = retenir(memoire, jour(i), p); vide += !p.length; }
  assert.equal(vide, 0);
});

/* ---------------------------------------------------------------- 6. l'année qui change */
test("les fêtes et les saisons : elles attendent la personne, et ne reviennent pas pareilles", () => {
  assert.ok(FETES.length >= 6);
  const habitants = { isaure: S.DEBUT };
  let vus = {}; const textes = [];
  for (let i = 0; i < 730; i += 9) { const c = change({ ouvert: S.DEBUT, jour: jour(i), habitants, vus }); if (c) { assert.ok(!vus[c.id]); vus[c.id] = jour(i); textes.push(c.texte); assert.equal(change({ ouvert: S.DEBUT, jour: jour(i), habitants, vus }), null, "une seule par jour"); } }
  assert.equal(new Set(textes).size, textes.length, "deux ans sans revoir la même");
  assert.ok(Object.keys(vus).filter((x) => x.startsWith("fete")).length >= 16, "même en passant tous les neuf jours, on ne manque pas une fête");
  assert.equal(Object.keys(vus).some((x) => x.startsWith("taille")), false, "Nine ne grandit pas avant d'être là");
});

/* ---------------------------------------------------------------- 7. les textes */
test("les textes du village : courts, sans reproche, sans compte à rebours, sans pousser à s'entraîner", () => {
  const T = [...SURPRISES.map((x) => ecrire(x.texte, { a: "Isaure", b: "Joren" })), ...MOMENTS.map((x) => x.texte), ...FETES.flatMap((f) => f.ans), ...Object.values(SAISONS).flat(), ...TEMPS_QUI_PASSE.map((x) => x.texte), ...Object.values(HABITANTS).map((h) => h.arrive)];
  for (const t of T) {
    assert.equal(phrasesLongues(t).length, 0, `trop long : ${t}`);
    for (const [nom, motif] of BANNIES) assert.equal(t.match(motif), null, `${nom} : ${t}`);
    assert.doesNotMatch(t, /'|—|absent|oublié|manqu[ée]s? (hier|ta|ton)|dernière chance|plus que \d|d'affilée|à la suite|pièces|entraîne|séance|effort/i, t);
  }
  assert.equal(ecrire("La soupe {de a} et {de b}", { a: "Odile", b: "Marthe" }), "La soupe d’Odile et de Marthe");
});
test("les phrases des étapes : le vrai prix, avant l'appui, et jamais un reproche", () => {
  let s = nouvelle({ ouvert: S.DEBUT, graine: 1 });
  assert.equal(P.enMain(s), "");
  s = avancer(s, [seance(0)], jour(0)).etat;
  assert.equal(P.enMain(s), "Tu as bougé : une étape à poser.");
  assert.equal(P.etape(s, "tour"), "La tour de guet, niveau 1 : 70 pièces.");
  assert.equal(P.attend(s, "tour", jour(0)), "");
  const avant = s.pieces;
  s = agir(s, { v: "batir", id: "tour" }, { jour: jour(0) }).etat;
  assert.equal(avant - s.pieces, 70);
  s.batiments = { tour: 1, auberge: 1 }; s.pieces = 0;
  assert.equal(P.etape(s, "auberge"), "L'auberge, niveau 2 : étape 1 sur 4, 160 pièces.");
  assert.deepEqual(Object.keys(R.BATIMENTS).filter((id) => !P.NOMS[id]), []);
  s.batiments = { tour: 3 };
  const T = [P.attend(s, "tour", jour(0)), P.attend(s, "remparts", jour(0)), P.attend(s, "four", jour(0)), P.attend(s, "moulin", jour(0)), P.attend({ ...s, batiments: { tour: 1 } }, "tour", jour(0)), P.attend({ ...s, progres: { ...s.progres, etapes: 0 } }, "remparts", jour(0))];
  for (const t of T) { assert.ok(t); assert.equal(phrasesLongues(t).length, 0, t); assert.doesNotMatch(t, /undefined|NaN|dois|faut|retard/, t); }
});
test("une visite : ce qui n'a pas été vu attend, ce qui l'a été ne revient pas, et tout se range en JSON", () => {
  let v = village({ ouvert: S.DEBUT, graine: 3 }); const L = [];
  for (let i = 0; i < 40; i++) { if ([0, 2, 4].includes(i % 7)) L.push(seance(i)); v = { ...v, partie: avancer(v.partie, L, jour(i)).etat }; }
  const o = { jour: jour(40) }, la = aVoir(v, o);
  assert.ok(la.change && la.moment && la.surprises.length);
  assert.deepEqual(aVoir(v, { jour: jour(41) }).moment, la.moment);
  const apres = JSON.parse(JSON.stringify(vu(v, jour(40), la))), encore = aVoir(apres, o);
  assert.deepEqual([encore.change, encore.moment], [null, null]);
  assert.deepEqual(encore.surprises, la.surprises);
  assert.deepEqual(vu(v, jour(40), {}), v, "rien vu, rien retenu");
});
test("l'exemple du mode d'emploi marche tel quel, et ses noms existent", async () => {
  const la = new URL("../tools/grand-jeu/progression/", import.meta.url), page = readFileSync(new URL("LISEZMOI.md", la), "utf8"), [, code] = page.match(/```js\n([\s\S]*?)```/);
  const m = await import(`data:text/javascript,${encodeURIComponent(code.replace(/from "\.\/([a-z]+\.mjs)"/g, (_, f) => `from "${new URL(f, la)}"`).concat("\nexport { v, la };"))}`);
  assert.equal(m.v.partie.batiments.tour, 1);
  assert.ok(m.la.surprises.length && Object.keys(m.v.memoire.vues).length);
  assert.deepEqual(m.v, JSON.parse(JSON.stringify(m.v)));
});
test("les moteurs ne lisent ni l'heure, ni le hasard, ni le réseau, ni le lieu", () => {
  for (const f of ["regles", "partie", "surprises", "bibliotheque", "annee", "habitants", "dessins", "visite", "phrases"]) assert.doesNotMatch(readFileSync(new URL(`../tools/grand-jeu/progression/${f}.mjs`, import.meta.url), "utf8"), /Math\.random|Date\.now|new Date|fetch\(|geolocation|localStorage/, f);
});
test("resultats.md est à jour", () => {
  assert.equal(readFileSync(new URL("../tools/grand-jeu/progression/resultats.md", import.meta.url), "utf8"), S.rapport(S.PROFILS.map((p) => S.essai(p.id))));
});
