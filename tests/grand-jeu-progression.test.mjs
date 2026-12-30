// LE GRAND JEU, la progression : un essai par exigence. Rien n'est branché : voir docs/human-design-iii/grand-jeu/progression.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as E from "../tools/grand-jeu/economie/regles.mjs";
import * as R from "../tools/grand-jeu/progression/regles.mjs";
import * as S from "../tools/grand-jeu/progression/simulation.mjs";
import { aGarder, agir, avancer, chantierDabord, choix, empeche, etapesEnMain, nouvelle, prochain, sansPieces } from "../tools/grand-jeu/progression/partie.mjs";
import { note } from "../tools/grand-jeu/economie/partie.mjs";
import * as Temoins from "../tools/grand-jeu/progression/temoins.mjs";
import * as V from "../tools/grand-jeu/progression/vagues.mjs";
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
test("à trois séances : cinq bâtiments à trente jours, le huitième entre le quatrième et le sixième mois, les trois petits entre six et douze mois", () => {
  chacun(["regulier", "constructeur"], (p, qui) => {
    assert.equal(S.point(p, 30).batiments, 5, qui);
    const huitieme = p.faits.filter((f) => f.quoi === "batiment")[7].d;
    assert.ok(huitieme >= 91 && huitieme <= 190, `${qui} : le huitième au jour ${huitieme}`);
    for (const id of Object.keys(R.PETITS)) { const d = quand(p, "batiment", `${id} 1`); assert.ok(d >= 170 && d <= 350, `${qui} : ${id} au jour ${d}`); }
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
const personne = (n, o = {}) => ({ id: `${n}`, n: () => n, passe: 0.8, but: Math.min(3, n), ...o }), sept = (f) => Array.from({ length: 7 }, (_, i) => f(S.GRAINE + i * 101));
test("plusieurs séances par semaine : plus d'un an pour tout bâtir avec les pièces du village, même en ne faisant que ça", () => {
  for (const id of SOUVENT) for (const graine of GRAINES) { const p = S.partie(S.PROFILS.find((x) => x.id === id), { graine, quotidien: false, dehors: null }); assert.ok((p.fin ?? Infinity) > 7 * 72, `${id} : fini au jour ${p.fin}`); }
});
test("les durées annoncées dans progression.md, avec les gains de TITAN, sans et avec la pub : plus d'un an, et pas avant la 52e semaine à cinq séances avec la pub", () => {
  const page = readFileSync(new URL("../docs/human-design-iii/grand-jeu/progression.md", import.meta.url), "utf8");
  for (const [n, nom] of [[1, "Une"], [3, "Trois"], [5, "Cinq"]]) {
    const [sans, avec] = [false, true].map((pub) => S.milieu(sept((graine) => Math.ceil(S.partie(personne(n), { graine, quotidien: false, jours: 1000, dehors: S.titan({ but: Math.min(3, n), pub }) }).fin / 7))));
    // Avec les vingt styles réels de l'ouverture, cinq séances avec la pub finissent pendant la 52e semaine : une année. Décision du 29/12/2026 : aucun prix ne monte pour cela.
    assert.ok(sans > 52 && (n === 5 ? avec >= 52 : avec > 52), `${nom} : ${sans} et ${avec}`);
    assert.match(page, new RegExp(`\\| ${nom} \\|[^\\n]*\\| \\*\\*${sans}\\*\\* \\| \\*\\*${avec}\\*\\* \\|`), `${nom} : ${sans} et ${avec}`);
  }
});
test("jamais bloqué : au moins deux bâtiments au choix, et peu d'attente entre deux étapes", () => {
  chacun(IDS, (p, qui) => assert.ok(p.moinsDeChoix >= 2, `${qui} : ${p.moinsDeChoix} choix`));
  chacun(SOUVENT, (p, qui) => assert.ok(S.attente(p) <= 14, `${qui} : ${S.attente(p)} jours sans étape`));
  for (const [id, max] of [["occasionnel", 14], ["irregulier", 35]]) for (const p of SEPT(id)) assert.ok(S.attente(p) <= max, `${id} : ${S.attente(p)} jours sans étape`);
  for (const graine of GRAINES) { const p = S.partie(S.PROFILS.find((x) => x.id === "occasionnel"), { graine, quotidien: false, dehors: S.titan({ but: 1, pub: true }) }); assert.ok(S.attente(p) <= 14, `avec la pub : ${S.attente(p)} jours sans étape`); }
});
test("les prix : le niveau 1 n'a pas bougé, les niveaux 2 et 3 coûtent 30 % de plus, et les étapes d'un niveau font son prix", () => {
  assert.deepEqual(Object.fromEntries(Object.entries(R.BATIMENTS).map(([id, b]) => [id, b.prix])), {
    tour: [70, 750, 1430], remparts: [110, 850, 1650], auberge: [130, 810, 1380], forge: [160, 960, 1690], ecurie: [180, 910, 1500], infirmerie: [200, 870, 1400], renard: [230, 810, 1340], marche: [250, 940, 1470],
    four: [320], moulin: [420], scene: [520] });
  assert.equal(R.PRIX_TOTAL, 21350);
  for (const [id, b] of Object.entries(E.BATIMENTS)) for (const [i, prix] of b.prix.entries()) assert.ok(i ? Math.abs(R.BATIMENTS[id].prix[i] - prix * 1.3) <= 5 : R.BATIMENTS[id].prix[0] === prix);
  for (const [id, b] of Object.entries(R.BATIMENTS)) for (const [i, prix] of b.prix.entries())
    assert.equal(Array.from({ length: R.etapesDe(id, i + 1) }, (_, k) => R.prixEtape(id, i + 1, k + 1)).reduce((a, x) => a + x, 0), prix, `${id} ${i + 1}`);
});

/* ---------------------------------------------------------------- 2. chaque jour */
test("moins de quatorze jours sans rien de neuf, la première année comme la seconde", () => {
  chacun(IDS.filter((x) => x !== "tricheur"), (p, qui) => { for (const [de, a] of [[1, 365], [366, 730]]) assert.ok(S.trou(p, de, a) < 14, `${qui} : ${S.trou(p, de, a)} jours, du jour ${de} au jour ${a}`); });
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
  assert.equal(etapesEnMain(s), 2);
  s = avancer(s, [seance(0)], jour(40)).etat;
  assert.equal(etapesEnMain(s), 2);
  s = agir(s, { v: "batir", id: "tour" }, { jour: jour(40) }).etat;
  assert.equal(s.batiments.tour, 1);
  assert.equal(empeche(s, "remparts", jour(40)), "BOUGER");
});
test("un jour de repos a toujours quelque chose à montrer", () => {
  chacun(IDS, (p, qui) => { assert.ok(p.repos.visites > 50, qui); assert.equal(p.repos.choses, p.repos.visites, qui); });
});
test("deux, quatre ou sept mois d'absence : rien de cassé, personne de parti, et deux jours pour se préparer au retour", () => {
  for (const absence of [60, 130, 200]) for (let g = 1; g <= 12; g++) {
    let s = nouvelle({ ouvert: S.DEBUT, graine: g }); const L = [];
    for (let i = 0; i < 50; i++) { if ([0, 2, 4].includes(i % 7)) L.push(seance(i)); s = avancer(s, L, jour(i)).etat; if (s.attaque.arrive && s.attaque.arrive <= jour(i)) s = agir(s, { v: "regarder" }, { jour: jour(i) }).etat; if (s.attaque.arrive) break; }
    assert.ok(s.attaque.arrive, "une vague est annoncée");
    const avant = s, dernier = E.nombre(L.at(-1).jour) - E.nombre(S.DEBUT), retour = dernier + absence;
    // Le serveur ne relit que 120 jours : après plus longtemps, il ne reste que la séance du retour.
    const r = avancer(s, [...L, seance(retour)].filter((x) => x.jour >= jour(retour - 120)), jour(retour)); s = r.etat;
    assert.ok(E.nombre(s.attaque.arrive) - E.nombre(jour(retour)) >= R.REPIT, `${absence} jours, graine ${g} : ${s.attaque.arrive}`);
    assert.deepEqual(s.batiments, avant.batiments);
    assert.deepEqual(s.degats, avant.degats);
    assert.equal(empeche(s, choix(s)[0], jour(retour)) === "ATTAQUE", false, "on peut bâtir le jour du retour");
    for (const h of Object.keys(avant.progres.habitants)) assert.ok(s.progres.habitants[h]);
    assert.ok(s.pieces >= avant.pieces);
  }
});
test("un piège se pose de l'annonce jusqu'au lancement de l'attaque, jamais avant ni après : un seul calcul, à ce moment", () => {
  const s = prete({ attaque: { faites: 7 }, pieces: 5000, batiments: { forge: 1 } }), tard = agir(s, { v: "poser", piege: "lanternes" }, { jour: jour(0) }).etat; // le jour même, avant de lancer
  assert.equal(s.attaque.arrive, jour(0));
  for (const i of [-4, -3]) assert.throws(() => agir(s, { v: "poser", piege: "lanternes" }, { jour: jour(i) }), { code: "PAS_ENCORE" });
  for (const i of [-2, -1]) {
    const tot = agir(s, { v: "poser", piege: "lanternes" }, { jour: jour(i) }).etat;
    assert.deepEqual(agir(tot, { v: "regarder" }, { jour: jour(0) }).evenements, agir(tard, { v: "regarder" }, { jour: jour(0) }).evenements, "le même résultat, posé tôt ou tard");
    assert.equal(agir(tot, { v: "retirer", piege: "lanternes" }, { jour: jour(0) }).etat.pieces, s.pieces, "et l'on peut se raviser jusqu'au bout");
  }
  const [sans, avec] = [s, tard].map((x) => agir(x, { v: "regarder" }, { jour: jour(0) }));
  assert.ok(avec.evenements[0].arretees > sans.evenements[0].arretees);
  assert.throws(() => agir(avec.etat, { v: "poser", piege: "lanternes" }, { jour: jour(0) }), { code: "PAS_ENCORE" });
  assert.throws(() => agir(avec.etat, { v: "regarder" }, { jour: jour(0) }), { code: "PAS_ENCORE" });
  // Les lanternes de la caravane sont là dès le début de la vague, sans rien payer ; elles restent si elles ne servent pas.
  for (const batiments of [{ ...PLEIN, tour: 1, remparts: 1 }, PLEIN]) {
    const offertes = { ...prete({ batiments }), caravane: { ...s.caravane, renseigne: true } }, r = agir(offertes, { v: "regarder" }, { jour: jour(0) }), utiles = V.prevision(offertes, []).passent > 0;
    assert.equal(utiles, batiments !== PLEIN);
    assert.deepEqual([r.evenements[0].pieges, Boolean(r.etat.caravane.renseigne)], [utiles ? ["lanternes"] : [], !utiles]);
  }
});
/* ---------------------------------------------------------------- 3 bis. les vagues d'ombres */
const PLEIN = Object.fromEntries(Object.entries(R.BATIMENTS).map(([id, b]) => [id, b.prix.length])), prete = (o = {}) => { const s = nouvelle({ ouvert: S.DEBUT, graine: 3, pieces: 5000 }); return { ...s, ...o, attaque: { ...s.attaque, faites: 5, arrive: jour(0), ...o.attaque } }; };
test("une vague par semaine où l'on a bougé, jamais deux la même semaine, quatre jours au moins entre deux", () => {
  chacun(IDS.filter((x) => x !== "tricheur"), (p, qui) => {
    const lundis = p.attaques.map((d) => E.lundi(jour(d - 1)));
    assert.equal(new Set(lundis).size, lundis.length, qui);
    for (const [i, d] of p.attaques.entries()) if (i) assert.ok(d - p.attaques[i - 1] >= R.SOUFFLE, qui);
    assert.ok(p.attaques.length <= Object.values(p.etat.comptes).filter(Boolean).length, `${qui} : une semaine sans bouger n'amène rien`);
  });
  const an = (id) => S.milieu(toutes(id).map((p) => p.attaques.filter((d) => d <= 365).length));
  assert.ok(an("regulier") >= 49 && an("occasionnel") >= 46, `${an("regulier")} et ${an("occasionnel")}`);
  assert.ok(an("tres-actif") <= an("regulier") + 2, "bouger plus n'attire pas plus de vagues");
});
test("la première vague : trois ombres, après quatre jours actifs, gagnée sans piège et sans rien avoir bâti", () => {
  for (let g = 1; g <= 40; g++) { const v = V.prevision({ ...nouvelle({ ouvert: S.DEBUT, graine: g }) }); assert.deepEqual([v.ombres, v.grande, v.passent], [3, false, 0]); }
  chacun(IDS.filter((x) => x !== "tricheur"), (p, qui) => { const v = p.vagues[0]; assert.ok(v.d >= (p.profil.id === "tres-actif" ? 7 : 8), qui); assert.deepEqual([v.ombres, v.crans, v.pieges.length], [3, 0, 0], qui); });
  const L = [0, 1, 2].map(seance), s = avancer(nouvelle({ ouvert: S.DEBUT, graine: 1 }), L, jour(2)).etat;
  assert.equal(s.attaque.arrive, null);
  assert.equal(avancer(s, [...L, seance(3)], jour(3)).etat.attaque.arrive, jour(3 + R.PREAVIS));
});
test("la taille suit les travaux finis, jamais le sport : de trois à quarante, une grande ombre une fois sur quatre, à partir de la huitième vague", () => {
  assert.equal(V.taille({}), 3);
  assert.equal(V.taille(PLEIN), 40);
  let avant = 0; const b = {};
  for (const id of Object.keys(PLEIN)) for (let n = 1; n <= PLEIN[id]; n++) { b[id] = n; assert.ok(V.taille(b) >= avant); avant = V.taille(b); }
  for (let n = 1; n <= 80; n++) { const s = { graine: 9, batiments: PLEIN }, v = V.vague(s, n); assert.ok(v.ombres >= 3 && v.ombres <= 40); assert.equal(v.grande, n % 4 === 0 && n >= 8); assert.deepEqual(V.vague({ ...s, comptes: { x: 5 }, avance: 900 }, n), v); }
});
test("la tour et le rempart finis arrêtent les quarante ombres sans piège, et la plupart des vagues passent sans piège", () => {
  assert.ok(V.arret(prete({ batiments: PLEIN })) >= 40);
  for (const id of ["regulier", "tres-actif", "constructeur"]) for (const [de, a, part] of [[1, 365, 0.55], [366, 730, 0.7]]) {
    const x = S.milieu(SEPT(id).map((p) => { const v = p.vagues.filter((y) => y.d >= de && y.d <= a); return v.filter((y) => !y.prevue.passent).length / v.length; }));
    assert.ok(x >= part, `${id}, jours ${de} à ${a} : ${x}`);
  }
});
test("la prévision dit vrai, avant : les ombres, ce qui passe, ce qui sera abîmé et le prix", () => {
  let abimees = 0;
  for (let g = 1; g <= 60; g++) for (const batiments of [{}, { tour: 1, auberge: 2, ecurie: 1 }, PLEIN]) for (const faites of [3, 5, 6, 7]) {
    const s = { ...prete({ attaque: { faites } }), graine: g, batiments }, v = V.prevision(s), r = agir(s, { v: "regarder" }, { jour: jour(0) }), [e] = r.evenements;
    assert.deepEqual([e.ombres, e.grande, e.passent, e.entrent, e.coups, e.fuient, e.choses, e.note], [v.ombres, v.grande, v.passent, v.entrent, v.coups, v.fuient, v.choses, v.cout]);
    assert.deepEqual([e.crans, Boolean(e.crans)], [e.coups.length, e.passent > 0]); if (v.passent) abimees++;
    assert.deepEqual(r.etat.batiments, batiments, "aucun niveau perdu");
    const t = P.prevue(s); assert.match(t, v.passent ? /trop forte/ : /suffiront/); if (v.cout) assert.ok(t.includes(`${v.cout} pièces`), t);
  }
  assert.ok(abimees > 50);
  assert.match(P.fragile(prete({ batiments: { auberge: 3, forge: 2, ecurie: 2 } })), /passe déjà/);
  assert.equal(P.fragile(prete({ batiments: PLEIN })), null);
});
test("trois pièges, à usage unique : payés en pièces, rendus à leur prix, trois au plus, jamais vendus pour rien", () => {
  const nu = prete({ batiments: { ...PLEIN, tour: 1, remparts: 1 } }), o = { jour: jour(0) }, fait = (s, v, piege) => agir(s, { v, piege }, o).etat, code = (f) => { try { f(); } catch (e) { return e.code; } return null; };
  assert.deepEqual(Object.keys(R.PIEGES), ["lanternes", "clochettes", "braises"]);
  for (const [id, { prix }] of Object.entries(R.PIEGES)) {
    const s = fait(nu, "poser", id);
    assert.equal(nu.pieces - s.pieces, prix);
    assert.ok(V.arret(s, V.poses(s)) > V.arret(nu));
    assert.deepEqual([fait(s, "retirer", id).pieces, fait(s, "retirer", id).progres.pieges], [nu.pieces, []]);
    assert.ok(P.piege(id).includes(`${prix} pièces`));
    const apres = agir(s, { v: "regarder" }, o).etat;
    assert.deepEqual(apres.progres.pieges, [], "un seul usage");
  }
  const trois = ["lanternes", "clochettes", "lanternes"].reduce((s, p) => fait(s, "poser", p), nu);
  assert.equal(code(() => fait(trois, "poser", "lanternes")), "COMPLET");
  assert.equal(code(() => fait({ ...nu, pieces: 10 }, "poser", "lanternes")), "PIECES");
  assert.equal(code(() => fait(prete({ batiments: PLEIN }), "poser", "lanternes")), "INUTILE");
  assert.equal(code(() => fait({ ...nu, attaque: { ...nu.attaque, arrive: null } }, "poser", "lanternes")), "PAS_ENCORE");
  assert.equal(code(() => fait(nu, "retirer", "braises")), "PAS_POSE");
  const c = V.conseil(nu), total = (L) => L.reduce((t, p) => t + R.PIEGES[p].prix, 0) + V.prevision(nu, L).cout;
  for (const L of [[], ["lanternes"], ["braises"], ["braises", "braises"], ["braises", "braises", "braises"]]) assert.ok(c.prix + c.reste <= total(L), "le conseil est le moins cher");
});
test("les pièges s'achètent à la forge de Thaïs : aucun avant, deux au niveau 1, le troisième au niveau 2", () => {
  const o = { jour: jour(0) }, a = (forge, plus = {}) => prete({ batiments: { auberge: 3, tour: 1, remparts: 1, ecurie: 2, ...(forge && { forge }) }, ...plus }), code = (s, piege) => { try { agir(s, { v: "poser", piege }, o); } catch (e) { return e.code; } return null; };
  for (const [forge, L] of [[0, []], [1, ["lanternes", "clochettes"]], [2, ["lanternes", "clochettes", "braises"]], [3, ["lanternes", "clochettes", "braises"]]]) {
    const s = a(forge);
    assert.ok(V.prevision(s).passent > 0);
    assert.deepEqual(V.vendus(s), L);
    for (const id of Object.keys(R.PIEGES)) { assert.equal(code(s, id) === "FORGE", !L.includes(id), `${id}, forge ${forge}`); assert.equal(P.pasEnVente(s, id) === null, L.includes(id)); }
    for (const x of [V.conseil(s), V.parade(s)]) for (const p of x?.pieges || []) assert.ok(L.includes(p), "le conseil ne parle que de ce qui se vend");
  }
  assert.equal(code({ ...a(1), degats: { choses: ["forge"], semaine: E.lundi(jour(0)), reste: 1, ferme: false } }, "clochettes"), null, "une forge abîmée vend toujours");
  // Les lanternes offertes par la caravane attendent la forge.
  const offertes = a(0, { caravane: { ...a(0).caravane, renseigne: true } });
  assert.deepEqual(V.poses(offertes), []);
  assert.equal(agir(offertes, { v: "regarder" }, o).etat.caravane.renseigne, true);
  assert.deepEqual(V.poses({ ...offertes, batiments: { ...offertes.batiments, forge: 1 } }), ["lanternes"]);
});
test("qui bâtit sa défense et garde de quoi acheter les bons pièges s'en sort sans dégât le plus souvent, grands monstres compris ; sans piège, l'attaque garde un enjeu", () => {
  const part = (L, f = () => true) => { const x = L.filter(f); return x.filter((v) => !v.passent).length / x.length; };
  for (const [n, grands] of [[2, 0.55], [3, 0.85], [5, 0.85]]) {
    const joue = (o) => Array.from({ length: 12 }, (_, i) => S.partie(personne(n, o), { graine: S.GRAINE + i * 101, quotidien: false })), avec = joue({ defend: true }).flatMap((p) => p.vagues), sans = joue({ soin: 0 }).flatMap((p) => p.vagues);
    for (const [quoi, f] of [["début", (v) => v.finis <= 8], ["milieu", (v) => v.finis > 8 && v.finis < 18], ["fin", (v) => v.finis >= 18], ["trente monstres ou plus", (v) => v.ombres >= 30]]) assert.ok(part(avec, f) >= 0.8, `${n} séances, ${quoi} : ${part(avec, f)}`);
    assert.ok(part(avec, (v) => v.grande) >= grands, `${n} séances, grands monstres : ${part(avec, (v) => v.grande)}`);
    assert.ok(avec.filter((v) => v.parade === null).length / avec.length <= 0.03, "presque jamais une vague que rien n'arrête");
    assert.ok(part(sans) >= 0.55 && part(sans) <= 0.75 && part(sans, (v) => v.grande) <= 0.1, `${n} séances, sans piège : ${part(sans)}`);
  }
});
test("à l'écran, des petits groupes de cinq au plus, le grand seul à la fin ; qui passe et ce qu'il abîme ne changent pas", () => {
  let vus = 0;
  for (let g = 1; g <= 40; g++) for (const batiments of [{}, { tour: 1, auberge: 2, ecurie: 1 }, { ...PLEIN, tour: 1, remparts: 1 }, { ...PLEIN, tour: 2, remparts: 0 }, PLEIN]) for (const faites of [4, 5, 6, 7]) {
    const s = { ...prete({ attaque: { faites } }), graine: g, batiments }, v = V.prevision(s), L = V.groupes(v), petits = L.filter((x) => !x.geant), dedans = L.flatMap((x) => x.passent);
    assert.equal(L.reduce((t, x) => t + x.nombre, 0), v.ombres);
    for (const x of petits) assert.ok(x.nombre <= R.GROUPE_MAX && x.nombre >= Math.min(3, v.ombres - Number(v.grande)) && x.passent.length <= x.nombre, `${v.ombres} : ${petits.map((y) => y.nombre)}`);
    assert.deepEqual(L.map((x) => x.geant), [...petits.map(() => false), ...(v.grande ? [true] : [])]);
    assert.deepEqual(dedans.map((x) => x.ombre), Array.from({ length: v.entrent }, (_, i) => v.entrent - i), "chacun une fois, le grand le dernier");
    for (const x of dedans) assert.deepEqual(x.choses, v.coups.filter((c) => c.ombre === x.ombre).map((c) => c.chose));
    assert.deepEqual(dedans.map((x) => x.fuit), dedans.map((_, i) => i >= dedans.length - v.fuient), "ceux qui s'enfuient sont les derniers");
    assert.deepEqual(V.groupes(agir(s, { v: "regarder" }, { jour: jour(0) }).evenements[0]), L, "l'événement suffit");
    vus += v.entrent;
  }
  assert.ok(vus > 500);
  assert.deepEqual(V.groupes({ ombres: 38, grande: false, entrent: 0, coups: [], fuient: 0 }).map((x) => x.nombre), [4, 5, 5, 5, 4, 5, 5, 5]);
});
const RUINE = { tour: 2, remparts: 2, auberge: 2, forge: 1, ecurie: 1, renard: 2, infirmerie: 1 }, deja = (s) => ({ ...s, progres: { ...s.progres, abime: true } });
test("l'assaut : chaque ombre qui passe abîme une chose, puis une autre, jusqu'à ce que la tour l'arrête ou que tout soit abîmé ; la grande tombe la dernière", () => {
  for (let g = 1; g <= 40; g++) for (const batiments of [{}, { auberge: 2, ecurie: 1, forge: 1 }, RUINE, { ...PLEIN, tour: 1, remparts: 0 }, { ...PLEIN, tour: 0, remparts: 0 }, PLEIN]) for (const faites of [3, 5]) {
    const s = deja({ ...prete({ attaque: { faites } }), graine: g, batiments }), v = V.prevision(s), debout = Object.keys(batiments).filter((id) => batiments[id]).length + 1;
    assert.deepEqual(V.prevision(s), v, "le même calcul, qu'on regarde ou qu'on passe");
    assert.equal(new Set(v.choses).size, v.choses.length, "une chose ne s'abîme qu'une fois");
    assert.ok(v.coups.length >= Math.min(v.entrent, debout), "chaque ombre qui passe abîme quelque chose, s'il reste quelque chose debout");
    assert.equal(v.fuient > 0, v.passent > 0 && v.coups.length === debout, "elles ne s'enfuient que lorsque tout est abîmé");
    let avant = Infinity;
    for (let tour = 1; tour <= (v.coups.at(-1)?.tour || 0); tour++) { const L = v.coups.filter((c) => c.tour === tour).map((c) => c.ombre); assert.deepEqual(L, L.map((_, i) => i + 1)); assert.ok(L.length <= avant); avant = L.length; }
    // Une meilleure tour n'aggrave jamais rien.
    if ((batiments.tour || 0) < 3 && batiments.tour) assert.ok(V.prevision({ ...s, batiments: { ...batiments, tour: 3 } }).coups.length <= v.coups.length);
  }
  const nu = deja(prete({ batiments: { ...PLEIN, tour: 0, remparts: 0 }, attaque: { faites: 5 } })), tout = V.prevision(nu), r = agir(nu, { v: "regarder" }, { jour: jour(0) });
  assert.equal(tout.choses.length, 10, "sans défense, tout le village : neuf bâtiments et la clôture");
  assert.match(P.prevue(nu), /Tout sera à réparer/);
  assert.match(P.apres(r.evenements[0]), /enfuis dans la forêt/);
  assert.deepEqual([r.etat.batiments, r.etat.progres.habitants], [nu.batiments, nu.progres.habitants], "aucun niveau perdu, personne de blessé");
  const encore = agir({ ...r.etat, attaque: { ...r.etat.attaque, arrive: jour(0) } }, { v: "regarder" }, { jour: jour(0) });
  assert.deepEqual([encore.evenements[0].coups, encore.etat.degats.choses.length], [[], 10], "rien de plus à abîmer : la note ne monte pas");
});
test("réparer après une vague : une à deux séances pour quelqu'un de régulier et bien défendu, un peu plus à cinq séances, et presque jamais tout le village", () => {
  // Les quatrième et cinquième séances de la semaine rapportent moins : 20 pièces.
  for (const [id, max] of [["regulier", 2], ["interruption", 2], ["constructeur", 2], ["tres-actif", 2.5]]) {
    const L = SEPT(id), seance = S.milieu(L.map((p) => p.argent[729].gains / p.seances.filter((x) => x.jour < jour(730)).length)), W = L.flatMap((p) => p.vagues), notes = W.filter((v) => v.crans).map((v) => v.note);
    assert.ok(S.milieu(notes) <= max * seance, `${id} : ${S.milieu(notes)} pièces pour ${seance} par séance`);
    assert.ok(W.filter((v) => v.crans && v.fuient && !v.premiere).length / W.length <= 0.02, id);
  }
});
test("tout le village abîmé et plus une pièce : jamais coincé ; la tour se répare d'abord, puis le rempart, une chose à la fois", () => {
  const choses = [...Object.keys(RUINE), E.CLOTURE], ruine = (n) => { const s = deja(prete({ batiments: RUINE, pieces: 0, comptes: Object.fromEntries(Array.from({ length: 40 }, (_, k) => [E.lundi(jour(-7 * (k + 1))), n])), attaque: { faites: 21, arrive: null, finie: jour(0) } })); return { ...s, degats: { choses, semaine: E.lundi(jour(0)), reste: 1, ferme: false }, progres: { ...s.progres, pose: jour(0) } }; };
  const paye = (pieces) => agir({ ...ruine(3), pieces }, { v: "reparer" }, { jour: jour(0) }).etat.degats?.choses || [];
  const cout = (id) => E.prixReparation(id, RUINE, R.REPARER), reste = (n) => ["tour", "remparts"].filter((id) => paye(n).includes(id));
  assert.deepEqual(reste(cout("tour") - 1), ["tour", "remparts"], "pas assez pour la tour");
  assert.ok(paye(cout("tour") - 1).length < choses.length, "ce qu'on peut payer se répare quand même");
  assert.deepEqual(reste(cout("tour")), ["remparts"]);
  assert.deepEqual(reste(cout("tour") + cout("remparts")), []);
  assert.deepEqual(paye(5000), []);
  assert.equal(agir({ ...ruine(3), pieces: cout("auberge") }, { v: "reparer", id: "auberge" }, { jour: jour(0) }).etat.degats.choses.includes("auberge"), false, "mais la personne choisit");
  assert.match(P.laisserFaire(ruine(3)), /Ils réparent trois choses la prochaine semaine/);
  const aide = avancer(ruine(3), [seance(7)], jour(7)).etat;
  assert.deepEqual([aide.degats.choses.length, aide.degats.choses.includes("tour"), aide.pieces >= 0], [5, false, true], "les habitants réparent plus vite quand c'est grave");
  // Avec les seules pièces du village, sans celles de TITAN. On bâtit de nouveau très vite ; tout remettre en état prend plus longtemps, car d'autres vagues passent.
  for (const [n, bati, milieu] of [[1, 21, 45], [3, 14, 21]]) { const fins = []; for (let g = 1; g <= 20; g++) {
    let s = { ...ruine(n), graine: g }, intact = null, etape = null; const L = [];
    for (let i = 1; i <= 400 && !(intact && etape); i++) {
      if ((n === 1 ? [2] : [0, 2, 4]).includes(i % 7)) L.push(seance(i));
      s = avancer(s, L, jour(i)).etat;
      if (s.attaque.arrive && s.attaque.arrive <= jour(i)) s = agir(s, { v: "regarder" }, { jour: jour(i) }).etat;
      const id = choix(s).sort((a, b) => prochain(s, a).prix - prochain(s, b).prix)[0];
      if (s.degats && !chantierDabord(s, id, jour(i))) try { s = agir(s, { v: "reparer" }, { jour: jour(i) }).etat; } catch (e) { assert.ok(["PIECES", "RESERVE"].includes(e.code), e.code); }
      if (!empeche(s, id, jour(i))) { s = agir(s, { v: "batir", id }, { jour: jour(i) }).etat; etape ??= i; }
      if (!s.degats) intact ??= i;
    }
    assert.ok(etape <= bati && intact, `${n} séance(s), graine ${g} : intact ${intact}, étape ${etape}`); fins.push(intact);
  } assert.ok(S.milieu(fins) <= milieu, `${n} séance(s) : ${fins}`); }
});
test("revenir après trois semaines : rien de plus d'abîmé, deux jours avant la vague, et une étape se pose dès le retour", () => {
  for (const sem of [10, 30]) for (const graine of GRAINES) {
    const p = S.partie(personne(3, { n: (s) => (s >= sem && s < sem + 3 ? 0 : 3), absent: [sem, sem + 3] }), { graine, quotidien: false, jours: (sem + 5) * 7 }), d = sem * 7;
    assert.equal(p.vagues.filter((v) => v.d > d + 7 && v.d <= d + 21).length, 0);
    assert.ok(p.vagues.find((v) => v.d > d + 21).d >= d + 21 + R.REPIT, `semaine ${sem}`);
    assert.ok(p.gestes.some(([i, a]) => a?.v === "batir" && i >= d + 21 && i <= d + 28));
  }
});
test("« Tout réparer » garde de quoi payer la prochaine étape quand la dernière date d'une semaine, et le dit ; une chose choisie se répare toujours", () => {
  const abime = (pieces, pose) => { const s = deja(prete({ batiments: RUINE, pieces, attaque: { faites: 21, arrive: null, finie: jour(0) } })); return { ...s, degats: { choses: ["tour", "auberge", E.CLOTURE], semaine: E.lundi(jour(0)), reste: 1, ferme: false }, progres: { ...s.progres, pose, poses: { forge: 2 } } }; };
  const s = abime(300, jour(-7)), etape = prochain(s, "forge").prix, { etat: e, evenements: [ev] } = agir(s, { v: "reparer" }, { jour: jour(0) });
  assert.equal(aGarder(s, jour(0)), etape, "l'étape du chantier en cours");
  assert.equal(P.onGarde(s, jour(0)), `On garde ${etape} pièces pour ton prochain chantier.`);
  assert.deepEqual([ev.garde, e.pieces, ev.prix > 0, e.degats.choses.includes("tour")], [etape, 300 - ev.prix, true, false]);
  assert.ok(e.pieces >= etape && !empeche({ ...e, progres: { ...e.progres, pose: jour(-7) } }, "forge", jour(0))?.includes("PIECES"));
  assert.deepEqual([aGarder(abime(300, jour(-6)), jour(0)), aGarder(abime(5000, jour(-7)), jour(0)), P.onGarde(abime(5000, jour(-7)), jour(0))], [0, 0, null], "rien à garder trop tôt, ni quand il y a de quoi tout payer");
  assert.throws(() => agir(abime(etape + 10, jour(-7)), { v: "reparer" }, { jour: jour(0) }), { code: "RESERVE" });
  assert.throws(() => agir(abime(10, jour(-6)), { v: "reparer" }, { jour: jour(0) }), { code: "PIECES" });
  assert.equal(agir(abime(etape + 10, jour(-7)), { v: "reparer", id: E.CLOTURE }, { jour: jour(0) }).etat.degats.choses.includes(E.CLOTURE), false);
});
test("réparer toujours tout avant de bâtir ne coince personne, même à une séance par semaine", () => {
  for (const n of [1, 3, 5]) {
    const L = Array.from({ length: 20 }, (_, i) => S.attente(S.partie(personne(n, { repare: "toujours" }), { graine: S.GRAINE + i * 101, quotidien: false }))).sort((a, b) => a - b);
    assert.ok(L[10] <= 14 && L.at(-1) <= (n === 1 ? 35 : 21), `${n} séance(s) : ${L}`);
  }
});
test("laisser faire les habitants ne prend jamais une pièce, ne s'accumule pas et n'arrête pas les travaux", () => {
  // Quelqu'un qui ne paie jamais rien et ne pose aucun piège, deux ans de suite.
  for (let g = 1; g <= 5; g++) {
    let s = nouvelle({ ouvert: S.DEBUT, graine: g }), pris = 0, avant = 0; const L = [];
    for (let i = 0; i < 728; i++) {
      if ([0, 2, 4].includes(i % 7)) L.push(seance(i));
      s = avancer(s, L.slice(-60), jour(i)).etat;
      if (s.attaque.arrive && s.attaque.arrive <= jour(i)) { const x = s.pieces; s = agir(s, { v: "regarder" }, { jour: jour(i) }).etat; if (s.pieces < x) pris++; }
      assert.ok((s.degats?.choses.length || 0) <= R.niveaux(s.batiments) + 1);
      assert.ok(Object.values(s.rafistoles).every((x) => x === R.DETTE), "la dette ne monte pas");
      for (const id of choix(s)) if (!empeche(s, id, jour(i))) { s = agir(s, { v: "batir", id }, { jour: jour(i) }).etat; break; }
      const n = R.niveaux(s.batiments); assert.ok(n >= avant, "jamais un niveau de moins"); avant = n;
    }
    assert.equal(pris, 0);
    assert.ok(avant >= 24, `graine ${g} : ${avant} niveaux sans jamais réparer`);
  }
});
test("la première attaque qui abîme : une seule chose, 80 pièces au plus, même sur un gros bâtiment ; laissée aux habitants, rien à payer ensuite", () => {
  let vues = 0;
  for (let g = 1; g <= 40; g++) {
    let s = nouvelle({ ouvert: S.DEBUT, graine: g, pieces: 500 }); const L = [];
    s.batiments = Object.fromEntries(Object.keys(E.BATIMENTS).filter((id) => !["infirmerie", "remparts", "tour"].includes(id)).map((id) => [id, 3]));
    const suite = (i) => { if ([0, 2, 4].includes(i % 7)) L.push(seance(i)); s = avancer(s, L, jour(i)).etat; };
    let i = 0;
    let r = null;
    for (; i < 90 && !r?.evenements[0].crans; i++) { suite(i); if (s.attaque.arrive && s.attaque.arrive <= jour(i)) { r = agir(s, { v: "regarder" }, { jour: jour(i) }); s = r.etat; } }
    if (!r?.evenements[0].crans) continue;
    vues++;
    s = r.etat;
    assert.equal(s.degats.choses.length, 1);
    assert.ok(r.evenements[0].note <= 80 && note(s) === r.evenements[0].note, String(r.evenements[0].note));
    const paye = agir(s, { v: "reparer" }, { jour: jour(i) }).etat;
    assert.equal(s.pieces - paye.pieces, r.evenements[0].note);
    assert.deepEqual([paye.degats, paye.tarif], [null, R.REPARER], "le tarif normal revient");
    assert.match(P.laisserFaire(s), /gratuit/);
    assert.doesNotMatch(P.laisserFaire(s), /il restera/);
    const bourse = s.pieces, avant = Object.values(s.livre).reduce((a, b) => a + b, 0);
    for (const fin = i + 35; s.degats && i < fin; i++) suite(i);
    assert.equal(s.degats, null, "les habitants ont fini");
    assert.deepEqual([s.rafistoles, s.malus], [{}, null]);
    assert.equal(s.pieces - bourse, Object.values(s.livre).reduce((a, b) => a + b, 0) - avant, "rien n'a été pris");
  }
  assert.ok(vues >= 20, String(vues));
});
test("pièges et réparations ensemble : 12 à 18 % des gains sur deux ans, au milieu des graines, à trois séances, 10 % au moins à cinq ; jamais plus de 23 % pour personne", () => {
  for (const id of ["regulier", "tres-actif", "irregulier", "constructeur", "interruption"]) { const x = S.milieu(SEPT(id).map((p) => S.point(p, 730).part)); assert.ok(Math.round(x * 100) >= (id === "tres-actif" ? 10 : 12) && x <= 0.18, `${id} : ${x}`); }
  chacun(IDS.filter((x) => x !== "tricheur"), (p, qui) => assert.ok(Math.round(S.point(p, 730).part * 100) <= 23, `${qui} : ${S.point(p, 730).part}`));
  for (const p of toutes("regulier")) assert.ok(p.argent[729].pieges > 0 && p.argent[729].reparations > 0);
});

/* ---------------------------------------------------------------- 3 ter. le repos : pause ou blessure */
const valeur = (p, d) => p.faits.filter((f) => f.quoi === "etape" && f.d <= d).reduce((t, f) => { const [id, x] = f.id.split(" "), [n, k] = x.split(".").map(Number); return t + R.prixEtape(id, n, k); }, 0);
const TRICHES = {
  "un jour, la veille de chaque vague": S.esquive,
  "cinq jours autour de chaque vague": ({ quand, s, jour: j }) => (s.pause ? quand === "debut" && E.nombre(j) - E.nombre(s.pause) >= 5 : S.esquive({ quand, s, jour: j })),
  "d'une séance à la suivante": ({ quand, s, jour: j, bouge }) => bouge && (quand === "fin" ? !s.pause : Boolean(s.pause) && s.pause < j),
};
test("se reposer exprès ne fait jamais avancer plus vite : autour des vagues ou entre les séances, à une, deux, trois ou cinq séances", () => {
  for (const n of [1, 2, 3, 5]) {
    const joue = (arret) => (n === 1 ? Array.from({ length: 21 }, (_, i) => S.GRAINE + i * 101) : GRAINES).map((graine) => S.partie(personne(n, { arret }), { graine, quotidien: false })), normal = joue(null), somme = (L, f) => L.reduce((t, p) => t + f(p), 0);
    for (const [nom, arret] of Object.entries(TRICHES)) {
      const L = joue(arret), qui = `${n} séances, ${nom}`;
      // Le jour d'une vague change un peu les dépenses : une étape d'écart, au milieu du chantier, n'est pas une avance.
      for (let d = 28; d <= S.JOURS; d += 28) { const x = somme(L, (p) => valeur(p, d)) / L.length, y = somme(normal, (p) => valeur(p, d)) / L.length; assert.ok(x <= y + 240, `${qui}, jour ${d} : ${x} contre ${y}`); }
      if (n > 1) for (const [k, p] of L.entries()) assert.ok((p.fin ?? Infinity) >= (normal[k].fin ?? 0), qui);
      const net = (p) => p.argent.at(-1).gains - p.argent.at(-1).pieges - p.argent.at(-1).reparations;
      assert.ok(somme(L, net) <= somme(normal, net) * 1.01, `${qui} : ${somme(L, net)} contre ${somme(normal, net)}`);
      if (somme(L, (p) => p.argent.at(-1).gains) > 0.95 * somme(normal, (p) => p.argent.at(-1).gains)) assert.ok(somme(L, (p) => p.attaques.length) >= somme(normal, (p) => p.attaques.length) - 2 * L.length, `${qui} : autant de vagues quand rien ne se perd`);
    }
  }
});
test("deux séances groupées : se reposer dans le grand vide de la semaine, sans perdre une séance, ne fait pas gagner de temps non plus", () => {
  const vide = ({ quand, s, jour: j, i, bouge }) => bouge && (quand === "fin" ? !s.pause && i % 7 === 1 : Boolean(s.pause) && s.pause < j), fins = (arret) => sept((graine) => S.partie(personne(2, { quand: [0, 1], arret }), { graine, quotidien: false }).fin ?? S.JOURS);
  const [triche, normal] = [vide, null].map((x) => fins(x).reduce((a, b) => a + b, 0) / 7);
  assert.ok(triche >= normal, `${triche} contre ${normal}`);
});
test("un chantier avance par petites étapes : deux par jour où l'on a bougé, et le jeu propose le chantier avant les réparations quand il attend depuis une semaine", () => {
  const s = { ...prete({ batiments: { tour: 1, remparts: 1, auberge: 1 } }), comptes: { [E.lundi(jour(0))]: 1 } }, un = agir(s, { v: "batir", id: "auberge" }, { jour: jour(-2) }).etat;
  assert.deepEqual([etapesEnMain(s), etapesEnMain(un), etapesEnMain(agir(un, { v: "batir", id: "auberge" }, { jour: jour(-2) }).etat)], [2, 1, 0]);
  assert.equal(empeche(un, "ecurie", jour(-2)) === null, false);
  assert.deepEqual([etapesEnMain(agir(un, { v: "annuler" }, { jour: jour(-2) }).etat), agir(un, { v: "annuler" }, { jour: jour(-2) }).etat.progres.pose], [2, null]);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map((k) => R.PHASES.indexOf(R.phase("auberge", 2, k))), [0, 0, 0, 1, 1, 1, 2, 2]);
  assert.equal(R.phase("auberge", 1, 1), null);
  const abime = { ...un, pieces: 150, degats: { choses: ["auberge"], semaine: E.lundi(jour(0)), reste: 1, ferme: false } }, note = R.prixEtape("tour", 2, 1);
  assert.deepEqual([4, 5].map((i) => chantierDabord(abime, "tour", jour(i))), [false, true]);
  assert.equal(chantierDabord({ ...abime, pieces: 1000 }, "tour", jour(12)), false, "de quoi faire les deux");
  assert.equal(chantierDabord({ ...abime, pieces: note - 1 }, "tour", jour(12)), false, "de quoi ne rien poser");
  assert.equal(phrasesLongues(P.etapeDabord()).length, 0);
});
test("une blessure de cinq jours ne coûte que ces cinq jours, et une de six semaines ne perd rien : aucune vague avant trois ou sept jours", () => {
  for (const [duree, attente] of [[5, 3], [41, 7]]) for (let g = 1; g <= 12; g++) {
    let s = nouvelle({ ouvert: S.DEBUT, graine: g }); const L = [], un = (i, bouge = [0, 2, 4].includes(i % 7)) => { if (bouge) L.push(seance(i)); s = avancer(s, L, jour(i), [{ jour: jour(i), pas: 6000, minutes: 30 }]).etat; };
    for (let i = 0; i < 101; i++) { un(i); if (s.attaque.arrive && s.attaque.arrive <= jour(i)) s = agir(s, { v: "regarder" }, { jour: jour(i) }).etat; for (const id of choix(s)) if (!empeche(s, id, jour(i))) { s = agir(s, { v: "batir", id }, { jour: jour(i) }).etat; break; } }
    const debut = s, retour = 100 + duree; s = agir(s, { v: "pause" }, { jour: jour(100) }).etat;
    for (let i = 101; i < retour; i++) un(i, i % 5 === 0); // de la rééducation : elle ne donne rien, et n'attire rien
    const garde = (x) => [x.pieces, x.batiments, x.degats, x.rafistoles, x.styles, x.comptes, x.trouvailles, x.progres.poses, x.progres.habitants, x.progres.pieges, x.attaque.faites];
    assert.deepEqual(garde(s), garde(debut), `graine ${g}`);
    assert.throws(() => agir(s, { v: "regarder" }, { jour: jour(retour - 1) }), (e) => e.code === "PAUSE");
    const r = agir(s, { v: "reprendre" }, { jour: jour(retour) }), avant = r.etat.pieces; s = r.etat;
    assert.equal(r.evenements[0].pieces, jour(retour), "les pièces reviennent le jour du retour");
    assert.ok(r.evenements[0].vague >= jour(retour + attente));
    un(retour, true);
    assert.ok(s.pieces > avant, "la première séance du retour compte tout de suite");
    const vagues = [];
    for (let i = retour + 1; i < retour + 21; i++) { un(i); if (s.attaque.arrive && s.attaque.arrive <= jour(i)) { s = agir(s, { v: "regarder" }, { jour: jour(i) }).etat; vagues.push(i); } }
    assert.ok(vagues[0] >= retour + attente && vagues.length <= 4, String(vagues));
    if (duree > R.LONG) assert.equal(new Set(vagues.map((i) => E.lundi(jour(i)))).size, vagues.length, "après un long repos, jamais deux pour rattraper");
  }
});
test("le repos, règle par règle : les jours sans pièces, la vague qui ne recule qu'une fois, et rien n'a changé si l'on se ravise le jour même", () => {
  const base = prete({ attaque: { arrive: jour(2) } }), au = (s, v, i) => agir(s, { v }, { jour: jour(i) }), p = au(base, "pause", 1).etat;
  const ravise = au(p, "reprendre", 1).etat;
  assert.deepEqual([ravise.attaque, ravise.pieces, ravise.progres.repos], [base.attaque, base.pieces, []]);
  // Cinq jours au moins sans pièces, le jour de l'appui compris si l'on n'avait pas encore bougé ; ensuite, le jour du retour paie.
  assert.deepEqual([0, 1, 5, 6].map((i) => sansPieces(au(p, "reprendre", 3).etat, jour(i))), [false, true, true, false]);
  assert.deepEqual([0, 1, 8, 9].map((i) => sansPieces(au(p, "reprendre", 9).etat, jour(i))), [false, true, true, false]);
  const bouge = au(avancer(base, [seance(1)], jour(1)).etat, "pause", 1).etat;
  assert.deepEqual([1, 2].map((i) => sansPieces(bouge, jour(i))), [false, true]);
  assert.equal(avancer(p, [seance(1)], jour(1)).etat.pieces, p.pieces, "bouger après l'appui ne paie pas");
  // La vague : trois jours après, sept après plus de quatorze jours, et sa date si elle est plus tardive.
  for (const [i, le] of [[3, 9], [6, 9], [15, 18], [16, 23]]) { const r = au(p, "reprendre", i); assert.equal(r.etat.attaque.arrive, jour(le), `retour au jour ${i}`); assert.equal(r.evenements[0].vague, jour(le)); }
  assert.equal(au(au(prete({ attaque: { arrive: jour(20) } }), "pause", 1).etat, "reprendre", 7).etat.attaque.arrive, jour(20));
  // Une deuxième fois : elle garde sa date, ou elle est là au retour.
  const encore = au(au(p, "reprendre", 6).etat, "pause", 7).etat;
  assert.equal(au(encore, "reprendre", 12).etat.attaque.arrive, jour(12));
  const tard = au(au(p, "reprendre", 16).etat, "pause", 17).etat;
  assert.equal(au(tard, "reprendre", 22).etat.attaque.arrive, jour(23));
  // La suivante garde sa date normale, cinq jours au moins après ; après un long repos, une seule.
  const suite = (s, i) => { const x = avancer(s, [seance(i)], jour(i)).etat; return au(x, "regarder", i).etat.attaque.arrive; };
  assert.equal(suite(au(p, "reprendre", 6).etat, 9), jour(14));
  assert.equal(suite(au(p, "reprendre", 16).etat, 23), null);
  // Les ombres déjà là : cette vague se termine d'abord.
  const la = au(base, "pause", 2);
  assert.deepEqual([la.evenements.map((e) => e.type), la.etat.pause, la.etat.attaque.faites], [["regarder", "pause"], jour(2), base.attaque.faites + 1]);
  // Ce qui est gagné se dépense ; les ombres, les pièges et les départs attendent.
  const riche = { ...p, comptes: { [E.lundi(jour(0))]: 3 }, degats: { choses: ["cloture"], semaine: E.lundi(jour(0)), reste: 1, ferme: false } }, i = { jour: jour(3) };
  assert.equal(agir(riche, { v: "batir", id: "tour" }, i).etat.pause, jour(1));
  assert.deepEqual([agir(riche, { v: "reparer" }, i).etat.degats, agir(riche, { v: "reparer" }, i).etat.pause], [null, jour(1)]);
  for (const a of [{ v: "poser", piege: "lanternes" }, { v: "partir" }, { v: "accepter" }]) assert.throws(() => agir(riche, a, i), (e) => e.code === "PAUSE", a.v);
  const pacte = { ...base, malus: { quoi: "pacte", fin: jour(10) } }, apres = au(au(pacte, "pause", 1).etat, "reprendre", 31).etat;
  assert.deepEqual(apres.malus, { quoi: "pacte", fin: jour(40) }, "un pacte signé attend aussi");
  assert.doesNotMatch(JSON.stringify(encore), /bless|pause":"[a-z]/i, "la raison ne s'écrit pas");
});
test("les parties témoins, pour comparer un autre moteur, sont à jour, et se rejouent sans la simulation", () => {
  const ecrit = readFileSync(new URL("../tools/grand-jeu/progression/temoins.json", import.meta.url), "utf8");
  assert.equal(ecrit, Temoins.texte());
  for (const { attendu, ...t } of JSON.parse(ecrit)) assert.deepEqual(JSON.parse(JSON.stringify(Temoins.rejouer(t))), attendu, t.nom);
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
  assert.equal(possible(x("ombre-lac"), c), false, "pas d'ombre avant la première vague");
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
  assert.equal(P.enMain(s), "Tu as bougé : 2 étapes à poser.");
  assert.equal(P.etape(s, "tour"), "La tour de guet, niveau 1 : les 2 étapes du jour, 70 pièces.");
  assert.equal(P.attend(s, "tour", jour(0)), "");
  const avant = s.pieces;
  s = agir(s, { v: "batir", id: "tour" }, { jour: jour(0) }).etat;
  assert.equal(avant - s.pieces, 70);
  s.batiments = { tour: 1, auberge: 1 }; s.pieces = 0;
  assert.equal(P.etape(s, "auberge"), "L'auberge, niveau 2 : les fondations, étape 1 sur 8, 100 pièces.");
  assert.deepEqual(Object.keys(R.BATIMENTS).filter((id) => !P.NOMS[id]), []);
  s.batiments = { tour: 3 };
  const T = [P.attend(s, "tour", jour(0)), P.attend(s, "remparts", jour(0)), P.attend(s, "four", jour(0)), P.attend(s, "moulin", jour(0)), P.attend({ ...s, batiments: { tour: 1 } }, "tour", jour(0)), P.attend({ ...s, progres: { ...s.progres, etapes: 0 } }, "remparts", jour(0))];
  for (const t of T) { assert.ok(t); assert.equal(phrasesLongues(t).length, 0, t); assert.doesNotMatch(t, /undefined|NaN|dois|faut|retard/, t); }
});
test("les phrases des vagues et de l'arrêt : courtes, sans reproche, avec les vrais nombres, et plus un mot de l'Effacé seul, du géant ni d'une défense à choisir", () => {
  const T = new Set([P.avantArret(), P.arrete(), P.rouvert({ pieces: jour(0) }, jour(0)), P.rouvert({ pieces: jour(5), vague: jour(8) }, jour(3)), P.rouvert({ pieces: jour(5), vague: jour(5) }, jour(5)), P.signerPacte(), P.RENSEIGNEMENT, ...Object.keys(R.PIEGES).map(P.piege)]);
  for (let g = 1; g <= 40; g++) for (const batiments of [{}, { tour: 1, auberge: 2, ecurie: 1, forge: 1 }, { ...PLEIN, tour: 1 }, PLEIN]) for (const faites of [3, 5, 7]) {
    const s = { ...prete({ attaque: { faites } }), graine: g, batiments }, r = agir(s, { v: "regarder" }, { jour: jour(0) });
    for (const t of [P.approche(s), P.prevue(s), P.conseiller(s), P.parer(s), ...Object.keys(R.PIEGES).map((id) => P.pasEnVente(s, id)), P.fragile(s), P.fragile(s, "marche"), P.apres(r.evenements[0]), r.etat.degats && P.laisserFaire(r.etat), P.malus({ ...s, malus: { quoi: "pacte", fin: jour(9) } })]) if (t) T.add(t);
  }
  assert.ok(T.size > 40);
  for (const t of T) { assert.equal(phrasesLongues(t).length, 0, t); for (const [nom, motif] of BANNIES) assert.equal(t.match(motif), null, `${nom} : ${t}`); assert.doesNotMatch(t, /undefined|NaN|Effacé|géant|défense|dois|faut que|retard|perdu/, t); }
  for (const f of ["phrases", "bibliotheque"]) assert.doesNotMatch(readFileSync(new URL(`../tools/grand-jeu/progression/${f}.mjs`, import.meta.url), "utf8"), /Effacé|géant/, f);
  const { tour, remparts, forge } = E.BATIMENTS;
  for (const n of [1, 2, 3]) { assert.match(tour.effets[n - 1], new RegExp(` ${R.TOUR[n]} monstres`)); assert.match(remparts.effets[n - 1], new RegExp(` ${R.REMPART[n]} monstres`)); assert.match(forge.effets[n - 1], new RegExp(`${Math.round((R.FORGE[n] - 1) * 100)} %`)); }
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
  for (const f of ["regles", "partie", "surprises", "bibliotheque", "annee", "habitants", "dessins", "visite", "phrases", "vagues"]) assert.doesNotMatch(readFileSync(new URL(`../tools/grand-jeu/progression/${f}.mjs`, import.meta.url), "utf8"), /Math\.random|Date\.now|new Date|fetch\(|geolocation|localStorage/, f);
});
test("resultats.md est à jour", () => {
  assert.equal(readFileSync(new URL("../tools/grand-jeu/progression/resultats.md", import.meta.url), "utf8"), S.rapport(S.PROFILS.map((p) => S.essai(p.id))));
});
