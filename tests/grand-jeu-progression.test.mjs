// LE GRAND JEU, la progression : un essai par exigence. Rien n'est branché : voir docs/human-design-iii/grand-jeu/progression.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as E from "../tools/grand-jeu/economie/regles.mjs";
import * as R from "../tools/grand-jeu/progression/regles.mjs";
import * as S from "../tools/grand-jeu/progression/simulation.mjs";
import { agir, avancer, choix, empeche, etapesEnMain, nouvelle, sansPieces } from "../tools/grand-jeu/progression/partie.mjs";
import { note } from "../tools/grand-jeu/economie/partie.mjs";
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
const personne = (n, o = {}) => ({ id: `${n}`, n: () => n, passe: 0.8, but: Math.min(3, n), ...o }), sept = (f) => Array.from({ length: 7 }, (_, i) => f(S.GRAINE + i * 101));
test("plusieurs séances par semaine : plus d'un an pour tout bâtir avec les pièces du village, même en ne faisant que ça", () => {
  for (const id of SOUVENT) for (const graine of GRAINES) { const p = S.partie(S.PROFILS.find((x) => x.id === id), { graine, quotidien: false, dehors: null }); assert.ok(p.fin > 7 * 56, `${id} : fini au jour ${p.fin}`); }
});
test("les durées annoncées dans progression.md, avec les gains de TITAN, sans et avec la pub : à trois jours par semaine et plus, la pub fait passer sous un an", () => {
  const page = readFileSync(new URL("../docs/human-design-iii/grand-jeu/progression.md", import.meta.url), "utf8");
  for (const [n, nom] of [[1, "Une"], [3, "Trois"], [5, "Cinq"]]) {
    const [sans, avec] = [false, true].map((pub) => S.milieu(sept((graine) => Math.ceil(S.partie(personne(n), { graine, quotidien: false, dehors: S.titan({ but: Math.min(3, n), pub }) }).fin / 7))));
    assert.match(page, new RegExp(`\\| ${nom} \\|[^\\n]*\\| \\*\\*${sans}\\*\\* \\| \\*\\*${avec}\\*\\* \\|`), `${nom} : ${sans} et ${avec}`);
  }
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
    for (let i = 0; i < 50; i++) { if ([0, 2, 4].includes(i % 7)) L.push(seance(i)); s = avancer(s, L, jour(i)).etat; if (s.attaque.arrive && s.attaque.arrive <= jour(i)) s = agir(s, { v: "regarder" }, { jour: jour(i) }).etat; if (s.attaque.arrive) break; }
    assert.ok(s.attaque.arrive, "une vague est annoncée");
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
/* ---------------------------------------------------------------- 3 bis. les vagues d'ombres */
const PLEIN = Object.fromEntries(Object.entries(R.BATIMENTS).map(([id, b]) => [id, b.prix.length])), prete = (o = {}) => { const s = nouvelle({ ouvert: S.DEBUT, graine: 3, pieces: 5000 }); return { ...s, ...o, attaque: { ...s.attaque, faites: 5, arrive: jour(0), ...o.attaque } }; };
test("une vague par semaine où l'on a bougé, jamais deux la même semaine, quatre jours au moins entre deux", () => {
  chacun(IDS, (p, qui) => {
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
test("la taille suit les travaux finis, jamais le sport : de trois à quarante, une grande ombre une fois sur quatre", () => {
  assert.equal(V.taille({}), 3);
  assert.equal(V.taille(PLEIN), 40);
  let avant = 0; const b = {};
  for (const id of Object.keys(PLEIN)) for (let n = 1; n <= PLEIN[id]; n++) { b[id] = n; assert.ok(V.taille(b) >= avant); avant = V.taille(b); }
  for (let n = 1; n <= 80; n++) { const s = { graine: 9, batiments: PLEIN }, v = V.vague(s, n); assert.ok(v.ombres >= 3 && v.ombres <= 40); assert.equal(v.grande, n % 4 === 0); assert.deepEqual(V.vague({ ...s, comptes: { x: 5 }, avance: 900 }, n), v); }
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
    assert.deepEqual([e.ombres, e.grande, e.passent, e.choses, e.note], [v.ombres, v.grande, v.passent, v.choses, v.cout]);
    assert.ok(e.crans <= (v.grande ? 3 : 2)); if (v.passent) abimees++;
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
test("une chose abîmée par vague en général, deux au plus, trois avec une grande ombre ; laisser faire ne prend jamais une pièce et ne s'accumule pas", () => {
  chacun(IDS.filter((x) => x !== "tricheur"), (p, qui) => {
    const v = p.vagues.filter((x) => x.crans);
    for (const x of v) assert.ok(x.crans <= (x.grande ? 3 : 2), qui);
    assert.ok(v.filter((x) => !x.grande).reduce((t, x) => t + x.crans, 0) / Math.max(1, v.filter((x) => !x.grande).length) <= 1.5, qui);
  });
  // Quelqu'un qui ne paie jamais rien et ne pose aucun piège, deux ans de suite.
  for (let g = 1; g <= 5; g++) {
    let s = nouvelle({ ouvert: S.DEBUT, graine: g }), pris = 0, avant = 0; const L = [];
    for (let i = 0; i < 728; i++) {
      if ([0, 2, 4].includes(i % 7)) L.push(seance(i));
      s = avancer(s, L.slice(-60), jour(i)).etat;
      if (s.attaque.arrive && s.attaque.arrive <= jour(i)) { const x = s.pieces; s = agir(s, { v: "regarder" }, { jour: jour(i) }).etat; if (s.pieces < x) pris++; }
      assert.ok((s.degats?.choses.length || 0) <= R.A_REPARER_MAX);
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
    assert.deepEqual([s.rafistoles, s.malus?.quoi === "arret"], [{}, false]);
    assert.equal(s.pieces - bourse, Object.values(s.livre).reduce((a, b) => a + b, 0) - avant, "rien n'a été pris");
  }
  assert.ok(vues >= 20, String(vues));
});
test("pièges et réparations ensemble : 12 à 18 % des gains sur deux ans, au milieu des graines, à trois séances ou plus ; jamais plus de 23 % pour personne", () => {
  for (const id of ["regulier", "tres-actif", "irregulier", "constructeur", "interruption"]) { const x = S.milieu(SEPT(id).map((p) => S.point(p, 730).part)); assert.ok(x >= 0.12 && x <= 0.18, `${id} : ${x}`); }
  chacun(IDS.filter((x) => x !== "tricheur"), (p, qui) => assert.ok(S.point(p, 730).part <= 0.23, `${qui} : ${S.point(p, 730).part}`));
  for (const p of toutes("regulier")) assert.ok(p.argent[729].pieges > 0 && p.argent[729].reparations > 0);
});

/* ---------------------------------------------------------------- 3 ter. l'arrêt : pause ou blessure */
const valeur = (p, d) => p.faits.filter((f) => f.quoi === "etape" && f.d <= d).reduce((t, f) => { const [id, x] = f.id.split(" "), [n, k] = x.split(".").map(Number); return t + R.prixEtape(id, n, k); }, 0);
test("tricher avec l'arrêt ralentit toujours : avant chaque vague, ou juste après chaque séance, à une, trois ou cinq séances", () => {
  const apres = (duree) => ({ quand, s, jour: j, bouge }) => (quand === "fin" ? !s.pause && bouge : s.pause && E.nombre(j) - E.nombre(s.pause) >= duree && bouge);
  for (const n of [1, 3, 5]) for (const graine of GRAINES.slice(0, 2)) {
    const joue = (arret) => S.partie(personne(n, { arret }), { graine, quotidien: false }), normal = joue(null);
    for (const [nom, arret] of [["avant la vague", S.esquive], ["1 jour", apres(1)], ["7 jours", apres(7)], ["14 jours", apres(14)]]) {
      const p = joue(arret);
      for (let d = 28; d <= S.JOURS; d += 14) if (valeur(normal, d) < R.PRIX_TOTAL) assert.ok(valeur(p, d) <= valeur(normal, d), `${n} séances, ${nom}, jour ${d} : ${valeur(p, d)} contre ${valeur(normal, d)}`);
      assert.equal(p.fin, null, `${n} séances, ${nom}`);
      assert.ok(p.argent.at(-1).gains <= 0.75 * normal.argent.at(-1).gains, `${n} séances, ${nom}`);
    }
  }
});
test("une blessure de six semaines : rien de perdu, rien qui attaque, une seule vague, sept jours au moins après le retour", () => {
  for (let g = 1; g <= 12; g++) {
    let s = nouvelle({ ouvert: S.DEBUT, graine: g }); const L = [], un = (i, bouge = [0, 2, 4].includes(i % 7)) => { if (bouge) L.push(seance(i)); s = avancer(s, L, jour(i), [{ jour: jour(i), pas: 6000, minutes: 30 }]).etat; };
    for (let i = 0; i < 100; i++) { un(i); if (s.attaque.arrive && s.attaque.arrive <= jour(i)) s = agir(s, { v: "regarder" }, { jour: jour(i) }).etat; for (const id of choix(s)) if (!empeche(s, id, jour(i))) { s = agir(s, { v: "batir", id }, { jour: jour(i) }).etat; break; } }
    const debut = s; s = agir(s, { v: "pause" }, { jour: jour(99) }).etat;
    for (let i = 100; i < 141; i++) un(i, i % 5 === 0); // de la rééducation : elle ne donne rien, et n'attire rien
    const garde = (x) => [x.pieces, x.batiments, x.degats, x.rafistoles, x.styles, x.comptes, x.trouvailles, x.progres.poses, x.progres.habitants, x.progres.pieges, x.attaque.faites];
    assert.deepEqual(garde(s), garde(debut), `graine ${g}`);
    assert.throws(() => agir(s, { v: "regarder" }, { jour: jour(140) }), (e) => e.code === "PAUSE");
    const r = agir(s, { v: "reprendre" }, { jour: jour(141) }), avant = r.etat.pieces; s = r.etat;
    assert.deepEqual([r.evenements[0].pieces, r.evenements[0].vague], [jour(141), jour(148)]);
    un(141, true);
    assert.equal(s.pieces - avant, 160, "la première séance du retour compte tout de suite");
    const vagues = [];
    for (let i = 142; i < 162; i++) { un(i); if (s.attaque.arrive && s.attaque.arrive <= jour(i)) { s = agir(s, { v: "regarder" }, { jour: jour(i) }).etat; vagues.push(i); } }
    assert.ok(vagues[0] >= 148 && vagues.length <= 2, String(vagues));
    assert.equal(new Set(vagues.map((i) => E.lundi(jour(i)))).size, vagues.length, "jamais deux pour rattraper");
  }
});
test("l'arrêt : quatorze jours sans pièces au moins, la vague trois jours après, et rien n'a changé si l'on se ravise le jour même", () => {
  const base = prete({ attaque: { arrive: jour(1) } }), p = agir(base, { v: "pause" }, { jour: jour(0) }).etat;
  const ravise = agir(p, { v: "reprendre" }, { jour: jour(0) }).etat;
  assert.deepEqual([ravise.attaque, ravise.pieces, ravise.progres.arrets], [base.attaque, base.pieces, []]);
  const tot = agir(p, { v: "reprendre" }, { jour: jour(3) }), s = tot.etat;
  assert.deepEqual([0, 1, 13, 14].map((i) => sansPieces(s, jour(i))), [false, true, true, false]);
  assert.equal(s.attaque.arrive, jour(17));
  assert.equal(avancer(s, [seance(4)], jour(4)).etat.pieces, s.pieces);
  assert.equal(agir(p, { v: "reprendre" }, { jour: jour(14) }).etat.attaque.arrive, jour(17));
  assert.equal(agir(p, { v: "reprendre" }, { jour: jour(15) }).etat.attaque.arrive, jour(22));
  assert.equal(empeche(s, choix(s)[0], jour(3)) === "PAUSE", false, "le village rouvre quand on veut");
  const pacte = { ...base, malus: { quoi: "pacte", fin: jour(10) } }, apres = agir(agir(pacte, { v: "pause" }, { jour: jour(2) }).etat, { v: "reprendre" }, { jour: jour(32) }).etat;
  assert.deepEqual(apres.malus, { quoi: "pacte", fin: jour(40) }, "un pacte signé attend aussi");
  assert.doesNotMatch(JSON.stringify(s), /bless/i, "la raison ne s'écrit pas");
  const profil = S.partie(S.PROFILS.find((x) => x.id === "blessure"), { quotidien: false });
  assert.equal(profil.argent[180].gains - profil.argent[140].gains, 0);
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
test("les phrases des vagues et de l'arrêt : courtes, sans reproche, avec les vrais nombres, et plus un mot de l'Effacé seul, du géant ni d'une défense à choisir", () => {
  const T = new Set([P.avantArret(), P.arrete(), P.rouvert({ pieces: jour(0) }, jour(0)), P.rouvert({ pieces: jour(14), vague: jour(17) }, jour(3)), P.signerPacte(), P.RENSEIGNEMENT, ...Object.keys(R.PIEGES).map(P.piege)]);
  for (let g = 1; g <= 40; g++) for (const batiments of [{}, { tour: 1, auberge: 2, ecurie: 1, forge: 1 }, { ...PLEIN, tour: 1 }, PLEIN]) for (const faites of [3, 5, 7]) {
    const s = { ...prete({ attaque: { faites } }), graine: g, batiments }, r = agir(s, { v: "regarder" }, { jour: jour(0) });
    for (const t of [P.approche(s), P.prevue(s), P.conseiller(s), P.fragile(s), P.fragile(s, "marche"), P.apres(r.evenements[0]), r.etat.degats && P.laisserFaire(r.etat), P.malus({ ...s, malus: { quoi: "pacte", fin: jour(9) } }), P.malus({ ...s, rafistoles: { auberge: R.DETTE }, malus: { quoi: "arret", id: "auberge", fin: jour(9) } })]) if (t) T.add(t);
  }
  assert.ok(T.size > 40);
  for (const t of T) { assert.equal(phrasesLongues(t).length, 0, t); for (const [nom, motif] of BANNIES) assert.equal(t.match(motif), null, `${nom} : ${t}`); assert.doesNotMatch(t, /undefined|NaN|Effacé|géant|défense|dois|faut que|retard|perdu/, t); }
  for (const f of ["phrases", "bibliotheque"]) assert.doesNotMatch(readFileSync(new URL(`../tools/grand-jeu/progression/${f}.mjs`, import.meta.url), "utf8"), /Effacé|géant/, f);
  const { tour, remparts, forge } = E.BATIMENTS;
  for (const n of [1, 2, 3]) { assert.match(tour.effets[n - 1], new RegExp(` ${R.TOUR[n]} ombres`)); assert.match(remparts.effets[n - 1], new RegExp(` ${R.REMPART[n]} ombres`)); assert.match(forge.effets[n - 1], new RegExp(`${Math.round((R.FORGE[n] - 1) * 100)} %`)); }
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
