// LE GRAND JEU, l'économie : les règles, les buts du plan, et les façons de tricher. Rien n'est branché : voir docs/human-design-iii/grand-jeu/economie.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as R from "../tools/grand-jeu/economie/regles.mjs";
import * as C from "../tools/grand-jeu/economie/caravane.mjs";
import * as M from "../tools/grand-jeu/economie/malus.mjs";
import * as P from "../tools/grand-jeu/economie/phrases.mjs";
import { agir, approche, avancer, complet, empeche, note, nouvelle, prixTravail } from "../tools/grand-jeu/economie/partie.mjs";
import { DEBUT, GRAINE, MARCHES, PROFILS, creditsAujourdhui, essai, milieu, partie, rapport, toutes } from "../tools/grand-jeu/economie/simulation.mjs";
import { AUBE, hasard } from "../tools/atlas/robot.mjs";

const parties = toutes(), de = (id) => parties.find((p) => p.profil.id === id).bilan;
const jour = (n) => R.plus(DEBUT, n);
const seance = (n, cree = n, minutes = 30) => ({ jour: jour(n), minutes, cree: jour(cree) });
const semaines = (n, positions, debut = 0) => Array.from({ length: n }, (_, s) => positions.map((j) => seance((debut + s) * 7 + j))).flat();
const refuse = (s, a, n, code) => assert.throws(() => agir(s, a, { jour: jour(n) }), (e) => e.code === code, `${JSON.stringify(a)} devait donner ${code}`);
const fait = (s, a, n, habitants = 0) => agir(s, a, { jour: jour(n), habitants }).etat;

/* ---------------------------------------------------------------- les règles */
test("les gains : les jours de l'Élan, le premier à 160, rien après le cinquième", () => {
  assert.deepEqual(R.BAREME, [160, 40, 40, 20, 20]);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(R.semaineDe), [0, 160, 200, 240, 260, 280, 280, 280]);
  const paie = (positions, minutes) => avancer(nouvelle({ ouvert: DEBUT }), semaines(1, positions).map((x) => ({ ...x, minutes })), jour(6)).etat;
  assert.equal(paie([0, 1, 2, 3, 4], 30).pieces, paie([0, 1, 2, 3, 4, 5, 6], 30).pieces);
  assert.equal(paie([0, 1, 2, 3, 4], 30).avance, paie([0, 1, 2, 3, 4, 5, 6], 30).avance, "ni attaque, ni quête, ni expédition plus vite");
  assert.equal(paie([0, 2], 10).pieces, paie([0, 2], 600).pieces, "la durée ne change rien");
  assert.equal(paie([0, 2], 9).pieces, R.BIENVENUE, "moins de dix minutes : pas un jour actif");
});

test("aucun prix de l'Atelier ne change : ceux de la base, à l'identique", () => {
  const lire = (f) => readFileSync(new URL(`../supabase/migrations/${f}`, import.meta.url), "utf8"), prix = {};
  for (const [, id, n] of lire("20261005210000_ascension_atelier.sql").matchAll(/\('(cos_\w+)', '[^']*', '[^']*', (\d+), 'cosmetic'.*"unlock":"credits"/g)) prix[id] = Number(n);
  for (const [, id, n] of lire("20261008120931_web_cosmetic_fairness.sql").matchAll(/\('(cos_\w+)', (\d+), '/g)) prix[id] = Number(n);
  assert.deepEqual({ ...R.ATELIER }, prix);
});

test("les prix demandés par Théo : un cinquième de plus, à la dizaine, sauf l'Atelier", () => {
  const avant = { tour: [60, 480, 920], remparts: [90, 540, 1060], auberge: [110, 520, 880], forge: [130, 620, 1080], ecurie: [150, 580, 960], infirmerie: [170, 560, 900], renard: [190, 520, 860], marche: [210, 600, 940] };
  const plus = (n) => Math.round((n * 1.2) / 10) * 10;
  for (const [id, prix] of Object.entries(avant)) assert.deepEqual(R.BATIMENTS[id].prix, prix.map(plus), id);
  assert.deepEqual(Object.values(R.GENRES).map((g) => g[0]), [80, 120, 180, 240, 360, 600].map(plus));
});

test("réparer suit le niveau du bâtiment touché, et l'infirmerie en retire jusqu'à la moitié", () => {
  assert.deepEqual([0, 1, 2, 3].map((n) => R.prixReparation("tour", { tour: n })), [40, 50, 90, 120]);
  assert.deepEqual([0, 1, 2, 3].map((n) => R.prixReparation("tour", { tour: 3, infirmerie: n })), [120, 96, 78, 60]);
  for (let n = 1; n < 40; n++) for (let crans = 0; crans <= R.CRANS_MAX; crans++) {
    const la = R.touches(GRAINE, n, crans, { tour: 2, forge: 1 });
    assert.deepEqual(la, R.touches(GRAINE, n, crans, { tour: 2, forge: 1 }), "décidé d'avance");
    assert.ok(la.length === crans && la.every((id) => ["tour", "forge", R.CLOTURE].includes(id)) && new Set(la.slice(0, 2)).size === Math.min(2, crans));
  }
});

test("une bonne défense se sent nettement, à chaque moment du village", () => {
  for (let n = 0; n <= R.TRAVAUX_TOTAL; n++) {
    // Un village moyen à n travaux, avec le rempart que ses travaux ouvrent.
    const remparts = n > 15 ? 3 : n > 6 ? 2 : n > 1 ? 1 : 0, batiments = { remparts };
    let reste = n - remparts;
    for (const id of ["tour", "auberge", "ecurie", "infirmerie", "renard", "marche", "forge"]) { batiments[id] = Math.min(3, reste); reste -= batiments[id]; }
    assert.equal(R.travaux(batiments), n);
    for (const geant of [false, true]) {
      const o = { batiments, faible: "eau", geant, habitants: n > 3 ? 4 : 2 }, bien = R.resoudre({ ...o, defenses: ["eau"] }), mal = R.resoudre({ ...o, defenses: ["bruit"] });
      assert.equal(bien.crans, geant ? R.TRACE_GEANT : 0, `${n} travaux${geant ? ", géant" : ""} : la bonne défense tient`);
      assert.ok(mal.crans <= R.CRANS_MAX && mal.reste <= bien.reste && mal.crans >= bien.crans);
      if (n === R.TRAVAUX_TOTAL) assert.ok(mal.crans > bien.crans, "un village fini a encore besoin de bien choisir");
    }
  }
  assert.ok(de("malchance").reparations > 3 * de("trois").reparations && de("malchance").complet > de("trois").complet + 20);
});

test("les Effacés sont décidés d'avance : jamais deux fois le même de suite, un géant sur quatre, et la tour dit vrai", () => {
  for (const graine of [1, 7, 20261228]) for (let n = 1; n <= 60; n++) {
    const qui = R.quiVient(graine, n), avant = n > 1 && R.quiVient(graine, n - 1);
    assert.deepEqual(qui, R.quiVient(graine, n));
    assert.equal(qui.geant, n % 4 === 0);
    if (avant) assert.notEqual(qui.id, avant.id);
    for (let tour = 0; tour <= 3; tour++) assert.ok(R.indices({ batiments: { tour } }, qui).includes(qui.faible));
    assert.deepEqual(R.indices({ batiments: { tour: 3 } }, qui), [qui.faible]);
  }
});

test("le marché : rien n'est manqué, tout revient", () => {
  for (const niveau of [1, 2, 3]) {
    const vus = new Set();
    for (let s = 0; s < R.TOUR_COMPLET[niveau]; s++) for (const x of R.etal(jour(s * 7), niveau)) vus.add(x);
    assert.deepEqual([...vus].sort(), Object.keys(R.STYLES).filter((x) => /^(cape|renard)-/.test(x)).sort());
    assert.equal(vus.size, 8);
    assert.deepEqual(R.etal(jour(0), niveau), R.etal(jour(7 * R.TOUR_COMPLET[niveau]), niveau));
  }
  assert.ok(R.enVente("cos_frame_neon", jour(0), 0) && R.enVente("couleur-1", jour(0), 0) && !R.enVente("cape-1", jour(0), 0));
});

test("la quête suit l'habitude, au plus trois jours, et la refuser ne coûte rien", () => {
  const c = (...n) => Object.fromEntries(n.map((x, i) => [jour(i * 7), x]));
  assert.deepEqual([R.demande({}, jour(70)), R.demande(c(1, 1, 1), jour(70)), R.demande(c(2, 0, 2, 1), jour(70)), R.demande(c(5, 5, 5), jour(70))], [1, 1, 2, 3]);
  const s = { ...nouvelle({ ouvert: DEBUT }), batiments: { auberge: 1 } }, offerte = avancer(s, [seance(0)], jour(0)).etat;
  assert.equal(offerte.quete.etat, "offerte");
  const non = fait(offerte, { v: "refuser" }, 0);
  assert.equal(non.pieces, offerte.pieces);
  assert.equal(avancer(non, [seance(0)], jour(13)).etat.quete, null);
  assert.equal(avancer(non, [seance(0)], jour(14)).etat.quete.etat, "offerte");
});

test("le cadeau d'Isaure : quatre Élan, le puits et le premier chemin, avant toute séance", () => {
  const { etat, evenements } = agir(nouvelle({ ouvert: DEBUT }), { v: "accueillir" }, { jour: jour(0) });
  assert.deepEqual([evenements[0].elan, etat.pieces, etat.avance], [4, R.BIENVENUE, 0]);
  let a = { ...R.Atlas.nouveau(AUBE), elan: evenements[0].elan };
  for (const action of [{ v: "construire", ouvrage: "puits" }, { v: "voyager", chemin: "hameau~pont" }]) a = R.Atlas.agir(AUBE, a, action).etat;
  assert.equal(a.elan, 0);
});

test("faille, le cadeau d'Isaure : une fois par compte, quoi qu'il arrive ensuite, et sans effet sur l'équilibre", () => {
  const seances = semaines(4, [0, 2]);
  let s = fait(nouvelle({ ouvert: DEBUT }), { v: "accueillir" }, 0);
  refuse(s, { v: "accueillir" }, 0, "DEJA_RECU");
  for (const [v, n] of [["pause", 1], ["reprendre", 3]]) s = fait(s, { v }, n);
  s = avancer(avancer(JSON.parse(JSON.stringify(s)), seances, jour(20)).etat, [], jour(27)).etat;
  refuse(s, { v: "accueillir" }, 27, "DEJA_RECU");
  // Écrit dans le livre des semaines, il serait repris à la première relecture : à garder à part.
  assert.equal(R.Atlas.solder({ isaure: 4 }, {}, 4, jour(1)).elan, 0);
  for (const id of ["une", "trois"]) {
    const p = PROFILS.find((x) => x.id === id), [avec, sans] = [true, false].map((isaure) => partie(p, { isaure }).bilan);
    assert.ok(Math.abs(avec.complet - sans.complet) <= 1 && Math.abs(avec.gains - sans.gains) <= 40, id);
    assert.ok(sans.porte - avec.porte >= 0 && sans.porte - avec.porte <= 2, `${id} : la porte s'ouvre au plus deux semaines plus tôt`);
  }
});

/* ---------------------------------------------------------------- la caravane */
const marche = (n, pas, minutes = 0) => ({ jour: jour(n), pas, minutes });
const etape = (s, combien) => ({ ...s, caravane: { ...s.caravane, total: s.caravane.total + combien * C.ETAPE } });

test("la caravane : les pas ne donnent ni pièce, ni Élan, ni jour actif", () => {
  const s = nouvelle({ ouvert: DEBUT }), { etat, evenements } = avancer(s, [], jour(6), Array.from({ length: 7 }, (_, i) => marche(i, 8000)));
  assert.deepEqual([etat.pieces, etat.avance, etat.comptes, evenements], [s.pieces, 0, {}, []]);
  assert.deepEqual([etat.caravane.total, C.arrivees(etat.caravane)], [56000, 1]);
  for (const quoi of C.offre(etat.caravane)) assert.equal(fait(etat, { v: "choisir", quoi }, 6).pieces, s.pieces);
});

test("la caravane : le plus grand des deux, jamais la somme, et un plafond par jour", () => {
  assert.equal(C.journee({ pas: 1 }), 1, "dès le premier pas");
  assert.equal(C.journee({ pas: [3000, 5200] }), 5200, "téléphone et montre : le plus grand");
  assert.equal(C.journee({ pas: 6500, minutes: 30 }), 6500, "une course de trente minutes est déjà dans les pas");
  assert.equal(C.journee({ minutes: 20 }), 4000, "sans capteur, les minutes suffisent");
  assert.equal(C.journee({ pas: 40000, minutes: 300 }), C.PLAFOND_JOUR);
  assert.deepEqual([{}, { pas: NaN }, { pas: -5 }, { pas: 1e9 }, { minutes: 1e9 }].map(C.journee), [0, 0, 0, 0, 0]);
});

test("la caravane : relire n'ajoute rien, rien ne recule, et une absence attend", () => {
  const o = (n) => ({ ouvert: DEBUT, aujourdhui: jour(n) });
  let c = C.marcher(C.neuve(), [marche(-1, 8000), marche(0, 5000), marche(9, 8000)], o(1));
  assert.equal(c.total, 5000, "ni avant l'ouverture, ni dans le futur");
  for (let i = 0; i < 5; i++) c = C.marcher(c, [marche(0, 5000)], o(1));
  assert.equal(c.total, 5000);
  assert.equal(C.marcher(c, [marche(0, 6000)], o(1)).total, 6000);
  assert.equal(C.marcher(c, [marche(0, 100)], o(1)).total, 5000);
  const loin = C.marcher(c, [], o(200));
  assert.deepEqual([loin.total, Object.keys(loin.livre).length], [5000, 0]);
  assert.equal(C.marcher(loin, [marche(0, 8000)], o(200)).total, 5000, "un jour trop ancien ne se compte pas une seconde fois");
});

test("la caravane : une chose à la fois, trois au choix, et une aide au village une fois sur deux", () => {
  let s = etape(nouvelle({ ouvert: DEBUT }), 120), aides = 0;
  for (let n = 1; n <= 120; n++) {
    const la = C.offre(s.caravane);
    assert.ok(new Set(la).size === la.length && (la.length === 3 || la.includes("recit")), `${n} : ${la}`);
    assert.deepEqual(la, C.offre(s.caravane), "sans hasard");
    refuse(s, { v: "choisir", quoi: "pieces" }, 0, "PAS_PROPOSE");
    const aide = la.find((x) => C.AIDES.includes(x));
    if (aide) { aides++; assert.equal(n % C.AIDE_TOUS, 0); }
    s = fait(s, { v: "choisir", quoi: la[n % la.length] }, 0);
  }
  assert.ok(aides <= 60);
  assert.deepEqual([C.enAttente(s.caravane), C.couleurs(s.caravane).length], [0, C.ROUTES.length]);
  refuse(s, { v: "choisir", quoi: "voyageur" }, 0, "PAS_PROPOSE");
});

test("la caravane : une route garde ses couleurs, et les planches comme le renseignement servent une fois", () => {
  const s = nouvelle({ ouvert: DEBUT, pieces: 500 });
  assert.deepEqual([2, 3, 6, 7].map((n) => C.couleurs(etape(s, n).caravane).length), [0, 1, 1, 2]);
  const abime = { ...s, batiments: { tour: 1 }, degats: { choses: ["tour"], semaine: DEBUT, ferme: true, reste: 1 }, caravane: { ...s.caravane, planches: 1 } }, repare = fait(abime, { v: "reparer", planches: true }, 0);
  assert.deepEqual([repare.pieces, repare.degats, repare.caravane.planches], [500 - (50 - C.PLANCHES), null, 0]);
  refuse({ ...repare, degats: abime.degats }, { v: "reparer", planches: true }, 0, "PAS_DE_PLANCHES");
  assert.equal(note(abime), 50);
  const attaque = { ...s, attaque: { ...s.attaque, arrive: jour(0) }, caravane: { ...s.caravane, renseigne: true } }, qui = approche(attaque);
  assert.deepEqual(R.indices(attaque, qui), [qui.faible]);
  assert.equal(fait(attaque, { v: "regarder", defenses: [qui.faible] }, 0).caravane.renseigne, false);
});

test("but : la caravane ne raccourcit pas le village de plus de deux semaines, et chacun peut la faire avancer", () => {
  const fin = (choix) => milieu("trois", "complet", { choix }), sans = fin(null);
  for (const choix of ["varie", "planches", "renseignement"]) assert.ok(sans - fin(choix) <= 2, choix);
  const par = Object.fromEntries(MARCHES.map(({ nom, ...m }) => [nom, partie({ ...PROFILS.find((x) => x.id === m.id), ...m }, { semaines: 52 }).bilan.arrivees / 52]));
  for (const nom of ["3 séances, 4 500 pas par jour", "3 séances, 2 500 pas par jour", "1 séance, 4 500 pas par jour", "1 séance, en fauteuil, 20 minutes notées par jour"]) assert.ok(par[nom] >= 0.85 && par[nom] <= 1.3, `${nom} : ${par[nom]}`);
  assert.ok(par["3 séances, 12 000 pas par jour"] <= 1.65, "marcher beaucoup n'emballe rien");
});

test("la caravane reprend les Sentiers : un monde déjà atteint a sa route en couleurs, sans rien donner d'autre", () => {
  // Les quatre mondes des Sentiers ont chacun leur première route.
  const mondes = [...new Set([...readFileSync(new URL("../supabase/migrations/20261105213712_journey_v13.sql", import.meta.url), "utf8").matchAll(/^ \(\d+(?:::bigint)?,'(\w+)','/gm)].map((m) => m[1]))];
  assert.deepEqual(mondes, ["aube", "marees", "forge", "aurores"]);
  assert.equal(C.couleurs(C.neuve(mondes)).length, 4);
  const s = nouvelle({ ouvert: DEBUT, mondes: ["aube", "marees"] }), neuf = nouvelle({ ouvert: DEBUT });
  assert.deepEqual(C.couleurs(s.caravane), ["aube-1", "marees-1"]);
  assert.deepEqual([s.pieces, C.enAttente(s.caravane), C.lieu(1).route], [neuf.pieces, 0, "aube-1"]);
  assert.deepEqual(C.couleurs(etape(s, 7).caravane), ["aube-1", "aube-2", "marees-1"], "la caravane passe partout, une route ne compte qu'une fois");
});

/* ---------------------------------------------------------------- les malus */
const ancien = { [jour(-35)]: 1, [jour(-28)]: 1, [jour(-21)]: 1, [jour(-14)]: 1, [jour(-7)]: 1 }; // cinq semaines actives derrière soi
const attaquee = (o = {}) => ({ ...nouvelle({ ouvert: DEBUT, pieces: 1000 }), comptes: ancien, attaque: { faites: 0, depuis: 0, arrive: jour(0), finie: null }, ...o });
const rate = (s) => R.FAIBLESSES.find((f) => f !== approche(s).faible);

test("les malus : une mauvaise défense laisse de la rancune ou de la brume, une bonne jamais", () => {
  const s = attaquee(), geant = attaquee({ attaque: { ...s.attaque, faites: 3 } });
  assert.ok(approche(geant).geant);
  const [r, b] = [s, geant].map((x) => fait(x, { v: "regarder", defenses: [rate(x)] }, 0));
  assert.deepEqual([r.malus.quoi, r.malus.id, r.malus.fin], ["rancune", approche(s).id, jour(28)]);
  assert.deepEqual([b.malus.quoi, b.malus.fin], ["brume", jour(14)]);
  for (const x of [s, geant]) assert.equal(fait(x, { v: "regarder", defenses: [approche(x).faible] }, 0).malus, null);
  assert.equal(agir(s, { v: "regarder", defenses: [rate(s)] }, { jour: jour(0), rallumes: [approche(s).id] }).etat.malus, null, "son lieu est rallumé : pas de rancune");
  assert.equal(fait(r, { v: "lever" }, 1).malus, null);
  assert.equal(agir(b, { v: "lever" }, { jour: jour(1) }).evenements[0].elan, -2);
  refuse(s, { v: "lever" }, 0, "RIEN_A_LEVER");
});

test("les malus : la rancune frappe plus fort une fois, puis s'éteint", () => {
  const s = attaquee(), qui = approche(s), enColere = { ...s, malus: { quoi: "rancune", id: qui.id, fin: jour(10) } }, a = { v: "regarder", defenses: [rate(s)] };
  const [calme, colere] = [s, enColere].map((x) => agir(x, a, { jour: jour(0) }));
  assert.ok(colere.evenements[0].coup > calme.evenements[0].coup && colere.evenements[0].colere);
  assert.equal(colere.etat.malus, null);
});

test("les malus : un seul à la fois, aucun pendant quatre semaines actives, et une fin au calendrier même absent", () => {
  const jeune = attaquee({ comptes: Object.fromEntries(Object.entries(ancien).slice(0, 4)) });
  assert.equal(fait(jeune, { v: "regarder", defenses: [rate(jeune)] }, 0).malus, null);
  const pris = attaquee({ malus: { quoi: "brume", fin: jour(9) } });
  assert.equal(fait(pris, { v: "regarder", defenses: [rate(pris)] }, 0).malus.quoi, "brume");
  for (const quoi of M.TOUS) {
    const s = attaquee({ attaque: nouvelle({ ouvert: DEBUT }).attaque });
    assert.ok(M.poser(s, quoi, jour(0), { id: "tour" }) && !M.poser(s, "brume", jour(0)));
    assert.ok(M.MALUS[quoi].jours <= 28);
    assert.ok(avancer(s, [], jour(M.MALUS[quoi].jours - 1)).etat.malus, quoi);
    const fin = avancer(s, [], jour(M.MALUS[quoi].jours)).etat;
    assert.deepEqual([fin.malus, fin.pieces, fin.batiments], [null, s.pieces, s.batiments], `${quoi} : sans une séance, sans rien perdre`);
  }
  const depuis = { une: 5, trois: 5, irregulier: 5 };
  for (const [id, n] of Object.entries(depuis)) assert.ok(parties.find((p) => p.profil.id === id).semaines.filter((x) => x.jours).slice(0, n - 1).every((x) => !x.malus), id);
});

test("les malus : un bâtiment que les habitants font tenir perd un avantage, jamais un niveau", () => {
  const s = attaquee({ batiments: { tour: 2, forge: 1 }, attaque: nouvelle({ ouvert: DEBUT }).attaque, degats: { choses: ["tour"], semaine: jour(-7), ferme: true, reste: 1 } });
  const tenu = avancer(s, [seance(0)], jour(0)).etat;
  assert.deepEqual([tenu.malus.quoi, tenu.batiments, M.effectifs(tenu)], ["arret", { tour: 2, forge: 1 }, { tour: 1, forge: 1 }]);
  assert.equal(fait(tenu, { v: "finir", id: "tour" }, 0).malus, null);
});

test("les malus : le pacte se choisit, se rompt, et une absence n'en tire aucune page", () => {
  const s = attaquee({ batiments: { auberge: 1, remparts: 2 } }), signe = fait(s, { v: "pactiser" }, 0);
  assert.deepEqual([M.effectifs(signe).remparts, signe.batiments.remparts], [1, 2]);
  refuse(signe, { v: "pactiser" }, 0, "PAS_DE_PACTE");
  assert.equal(avancer(signe, [], jour(21)).etat.pages, 0);
  const tenu = fait(signe, { v: "regarder", defenses: [approche(signe).faible] }, 0);
  assert.equal(avancer(tenu, [], jour(21)).etat.pages, 1);
  const rompu = fait(tenu, { v: "lever" }, 1);
  assert.deepEqual([rompu.malus, avancer(rompu, [], jour(21)).etat.pages], [null, 0]);
  refuse(rompu, { v: "pactiser" }, 30, "PAS_DE_PACTE");
});

test("but : les malus restent rares sans pacte, et tous ensemble n'ajoutent pas plus de trois semaines", () => {
  assert.ok(milieu("trois", "complet") - milieu("trois", "complet", { permis: [] }) <= 3);
  assert.ok(milieu("trois", "sousMalus", { permis: M.TOUS.filter((x) => x !== "pacte") }) <= 13, "moins d'une semaine sur quatre");
});

/* ---------------------------------------------------------------- les buts du plan */
const casse = (choses, batiments = {}, semaine = R.lundi(jour(0))) => ({ choses, semaine, ferme: true, reste: Math.max(...choses.map((id) => R.ENTRAIDE[batiments[id] || 0])) });

test("but : personne ne reste bloqué plus de trois semaines actives, même sans une pièce, et aucun niveau n'est perdu", () => {
  for (const { profil, bilan } of parties) { assert.ok(bilan.blocageMax <= 2 || profil.paie === "rien", profil.nom); assert.ok(bilan.fermeMax <= 3, profil.nom); }
  // Le pire : trois bâtiments touchés, et jamais une pièce. Le niveau 3 d'abord, trois semaines, et le village rouvre ; puis le niveau 2, puis le niveau 1. Une absence ne compte pas.
  const batiments = { tour: 3, forge: 2, marche: 1 };
  let s = { ...nouvelle({ ouvert: DEBUT, pieces: 0 }), batiments, degats: casse(["marche", "tour", "forge"], batiments), attaque: { faites: 1, depuis: 0, arrive: jour(400), finie: null } };
  const seances = [2, 9, 16, 44, 51, 58, 65].map((n) => seance(n));
  const vue = (n) => { s = { ...avancer(s, seances, jour(n)).etat, pieces: 0 }; return `${s.degats?.choses.length || 0}${s.degats?.ferme ? " fermé" : ""}`; };
  assert.deepEqual([2, 9, 16, 40, 44, 51, 58, 65].map(vue), ["3 fermé", "3 fermé", "3 fermé", "3 fermé", "2", "2", "1", "0"]);
  assert.deepEqual([s.batiments, s.rafistoles], [batiments, { tour: 1, forge: 1, marche: 1 }]);
  // Ouvrir l'application une seule fois après trois semaines actives revient au même.
  const tard = avancer({ ...nouvelle({ ouvert: DEBUT }), batiments, degats: casse(["tour"], batiments) }, seances, jour(44)).etat;
  assert.equal(tard.degats, null);
});

test("payer, même en partie, rouvre tout de suite ; une nouvelle attaque s'ajoute à ce qui attendait", () => {
  const batiments = { tour: 3, forge: 1 }, s = { ...nouvelle({ ouvert: DEBUT, pieces: 60 }), batiments, degats: casse(["tour", "forge"], batiments) };
  const paye = fait(s, { v: "reparer", id: "forge" }, 0);
  assert.deepEqual([paye.pieces, paye.degats.choses, paye.degats.ferme, paye.degats.reste], [10, ["tour"], false, 3]);
  assert.deepEqual(fait(s, { v: "reparer" }, 0), paye, "sans rien choisir : ce que la bourse permet, du moins cher au plus cher");
  refuse(s, { v: "reparer", id: "marche" }, 0, "RIEN_A_REPARER");
  refuse({ ...s, pieces: 60 }, { v: "reparer", id: "tour" }, 0, "PIECES");
  const attaque = { ...paye, attaque: { faites: 0, depuis: 0, arrive: jour(0), finie: null } };
  const apres = fait(attaque, { v: "regarder", defenses: [R.FAIBLESSES.find((f) => f !== approche(attaque).faible)] }, 0);
  assert.ok(apres.degats.ferme && apres.degats.choses.includes("tour") && apres.degats.choses.length >= 2);
});

test("ce que les habitants réparent tient debout, et se paie le double plus tard : quand on veut, ou avant le niveau suivant", () => {
  let s = { ...nouvelle({ ouvert: DEBUT, pieces: 3000 }), batiments: { tour: 1, forge: 1, auberge: 1, remparts: 1, ecurie: 1 }, degats: casse(["tour"], { tour: 1 }) };
  s = avancer(s, [seance(2), seance(9)], jour(9)).etat;
  assert.deepEqual([s.degats, s.rafistoles], [null, { tour: 1 }]);
  assert.deepEqual([prixTravail(s, "tour"), prixTravail(s, "forge")], [580 + 100, 740]);
  const bati = fait(s, { v: "batir", id: "tour" }, 9);
  assert.deepEqual([bati.pieces, bati.rafistoles, prixTravail(bati, "tour")], [s.pieces - 680, {}, 1100]);
  const rendu = fait(bati, { v: "annuler" }, 9);
  assert.deepEqual([rendu.pieces, rendu.rafistoles], [s.pieces, { tour: 1 }]);
  const solide = fait(s, { v: "finir", id: "tour" }, 9);
  assert.deepEqual([solide.pieces, solide.rafistoles], [s.pieces - 100, {}]);
  refuse(solide, { v: "finir", id: "tour" }, 9, "RIEN_A_REPARER");
  const plein = { ...solide, batiments: Object.fromEntries(Object.keys(R.BATIMENTS).map((id) => [id, 3])) };
  assert.deepEqual([complet(plein), complet({ ...plein, rafistoles: { tour: 1 } })], [true, false]);
  // Les fois s'ajoutent, trois au plus : le prix ne s'emballe pas.
  let las = { ...s, rafistoles: {} };
  for (let i = 0; i < 6; i++) las = avancer({ ...las, degats: casse(["tour"], { tour: 1 }, jour(7 * i + 7)) }, Array.from({ length: 8 }, (_, k) => seance(7 * k)), jour(7 * i + 14)).etat;
  assert.deepEqual([las.rafistoles.tour, prixTravail(las, "tour")], [3, 580 + 300]);
  // Bâtir sur un bâtiment encore abîmé paie sa réparation au prix du jour ; annuler rend les dégâts.
  const ouvert = { ...solide, degats: { ...casse(["tour"], { tour: 1 }), ferme: false } }, monte = fait(ouvert, { v: "batir", id: "tour" }, 9);
  assert.deepEqual([ouvert.pieces - monte.pieces, monte.degats, fait(monte, { v: "annuler" }, 9).degats], [630, null, ouvert.degats]);
});

test("un village fermé met le reste en attente, mais les jours restent payés et l'Effacé suivant approche", () => {
  const seances = semaines(1, [0, 1, 2, 3, 4]), sain = nouvelle({ ouvert: DEBUT }), abime = { ...sain, degats: casse(["cloture"]) };
  const [a, b] = [sain, abime].map((s) => avancer(s, seances, jour(4)).etat);
  assert.deepEqual([a.pieces, a.avance, b.pieces, b.avance], [b.pieces, 5, a.pieces, 0]);
  refuse(b, { v: "batir", id: "tour" }, 4, "ABIME");
  assert.equal(b.attaque.arrive, null, "jamais dans un village fermé");
  assert.ok(fait(b, { v: "reparer" }, 4) && avancer(fait(b, { v: "reparer" }, 4), seances, jour(4)).etat.attaque.arrive, "ne pas payer n'est pas une trêve");
});

test("but : ne jamais payer coûte du temps, autant à une séance qu'aux autres rythmes", () => {
  for (const id of ["une", "trois", "cinq"]) {
    const [tout, un, rien] = ["tout", "une", "rien"].map((paie) => milieu(id, "complet", { paie }));
    assert.ok(rien - tout >= 3 && rien - tout <= 7, `${id} : ${rien - tout} semaines`);
    assert.ok(un >= tout && un <= rien, `${id} : payer un peu se place entre les deux`);
  }
});

/* ---------------------------------------------------------------- les phrases de l'écran */
const uneFois = (t) => assert.ok(t.length <= 200 && /^[A-ZÀÉÊ].*[^.]\.$/.test(t) && !/\. |undefined|NaN|null/.test(t), t);

test("les phrases : chaque choix dit ce qu'il coûte, et dit vrai", () => {
  const batiments = { tour: 3, forge: 2, marche: 1, remparts: 2 }, s = { ...nouvelle({ ouvert: DEBUT, pieces: 5000 }), batiments, degats: casse(["marche", "tour", "forge"], batiments) };
  assert.equal(P.reparerTout(s), "Tout réparer : 260 pièces, et le village rouvre tout de suite.");
  assert.equal(P.reparerUne(s, "marche"), "Réparer le marché seulement : 50 pièces, et le village rouvre tout de suite ; les habitants s'occupent du reste.");
  assert.equal(P.laisserFaire(s), "Laisser faire les habitants : rien à payer aujourd'hui, mais le village reste fermé 3 semaines où tu bouges, et les remettre à neuf coûtera ensuite 520 pièces au lieu de 260, quand tu voudras.");
  assert.equal(s.pieces - fait(s, { v: "reparer" }, 0).pieces, 260);
  const laisse = avancer(s, [7, 14, 21, 28, 35, 42].map((n) => seance(n)), jour(42)).etat;
  assert.equal(Object.keys(laisse.rafistoles).reduce((t, id) => t + laisse.pieces - fait(laisse, { v: "finir", id }, 42).pieces, 0), 520);
  assert.equal(P.batir(laisse, "forge"), "La forge, niveau 3 : 1 480 pièces, dont 180 pour finir ses réparations.");
  for (const quoi of M.TOUS) uneFois(P.malus({ ...laisse, malus: { quoi, id: "tour", fin: jour(28) } }));
  assert.equal(P.malus(s), null);
  uneFois(P.signerPacte());
  for (const x of [...C.AIDES, "voyageur", "trouvaille", "recit"]) uneFois(P.CARAVANE[x]);
});

test("laisser faire : le délai et le prix annoncés sont ceux qu'on trouve ensuite, et ce n'est jamais une dette", () => {
  const seances = Array.from({ length: 9 }, (_, i) => seance(7 * i + 7));
  for (const batiments of [{ tour: 1 }, { tour: 2, forge: 1 }, { tour: 3, forge: 3, marche: 3, infirmerie: 1 }]) {
    const ids = Object.keys(batiments).filter((id) => id !== "infirmerie"), s = { ...nouvelle({ ouvert: DEBUT, pieces: 0 }), batiments, degats: casse(ids, batiments), attaque: { faites: 1, depuis: 0, arrive: jour(400), finie: null } };
    const dit = P.laisserFaire(s), [, delai, prix] = dit.match(/fermé (\d+) semaines? où tu bouges, .* (\d+) pièces au lieu/).map(Number);
    uneFois(dit);
    assert.ok(avancer(s, seances, jour(7 * delai - 7)).etat.degats?.ferme ?? delai === 1, "fermé jusque-là");
    assert.ok(!avancer(s, seances, jour(7 * delai)).etat.degats?.ferme, "ouvert le jour dit");
    const apres = avancer(s, seances, jour(63)).etat, du = (x) => Object.keys(x.rafistoles).reduce((t, id) => t + R.prixPlusTard(id, x.batiments, x.rafistoles[id]), 0);
    assert.equal(du(apres), prix);
    assert.ok(du({ ...apres, batiments: { ...apres.batiments, infirmerie: 3 } }) <= prix, "jamais plus que le prix annoncé");
    // Rien n'est prélevé : les pièces gagnées restent entières, et sans assez de pièces le geste est refusé, pas débité.
    assert.equal(apres.pieces, 9 * R.PREMIER);
    refuse({ ...apres, pieces: 10 }, { v: "finir", id: ids[0] }, 63, "PIECES");
    assert.equal(empeche({ ...apres, batiments: { ...apres.batiments, auberge: 0 } }, "auberge", jour(63)), null, "les autres bâtiments restent libres");
  }
});

test("les phrases : l'écran prévient avant que le rempart ne devienne trop faible", () => {
  const s = { ...nouvelle({ ouvert: DEBUT }), batiments: { tour: 1, auberge: 1, forge: 0, ecurie: 1, renard: 1 } };
  assert.equal(P.rempart(s), null);
  assert.equal(P.rempart(s, "marche"), "Si tu bâtis le marché d'abord, ton rempart deviendra trop faible : une vague de monstres laissera un dégât ; le monter au niveau 1 coûte 110 pièces.");
  assert.equal(P.rempart(s, "remparts"), null);
  // Elle dit vrai : l'attaque du lendemain, bien défendue, abîme le village averti et pas l'autre.
  for (const [b, crans] of [[s.batiments, false], [{ ...s.batiments, marche: 1 }, true]]) assert.equal(R.resoudre({ batiments: b, faible: "eau", defenses: ["eau"] }).crans > 0, crans);
  assert.match(P.rempart({ ...s, batiments: { ...s.batiments, marche: 1 } }), /^Ton rempart est trop faible/);
});

test("but : réparer pèse 8 à 10 % des gains à trois séances, et reste sous une semaine de gains", () => {
  const part = milieu("trois", "part");
  assert.ok(part >= 0.08 && part <= 0.1, `au milieu : ${(part * 100).toFixed(1)} %`);
  for (const id of ["deux", "trois", "cinq", "sept", "arret", "avance"]) assert.ok(de(id).reparationMax < R.semaineDe(PROFILS.find((x) => x.id === id).jours(0).length), id);
});

test("but : le village complet demande 60 à 65 semaines à trois séances", () => {
  assert.ok(de("trois").complet >= 60 && de("trois").complet <= 65, `semaine ${de("trois").complet}`);
  assert.ok(de("deux").complet <= 80 && de("cinq").complet >= 50);
  assert.ok(de("sept").complet >= de("cinq").complet, "sept jours ne finissent pas plus tôt que cinq");
});

test("la semaine à un seul jour : une séance finit sous deux ans, et les rythmes réguliers ne vont pas plus vite", () => {
  assert.deepEqual([6, 10, 12, 13, 14].map((e) => R.piecesDe(e)), [160, 200, 240, 260, 280]);
  const sans = (id) => essai(id, { premier: R.SANS_CORRECTIF, semaines: 130, bref: true }).complet;
  assert.ok(sans("une") > 104 && de("une").complet <= 95);
  for (const id of ["deux", "trois", "cinq"]) assert.ok(de(id).complet >= sans(id), id);
});

test("but : une nouveauté presque chaque semaine pendant les trois premiers mois", () => {
  for (const id of ["une", "deux", "trois", "cinq", "irregulier"]) assert.ok(de(id).neuves12 / de(id).actives12 >= 0.8, `${id} : ${de(id).neuves12} sur ${de(id).actives12}`);
});

test("but : un arrêt de huit semaines retarde de huit semaines et n'efface rien, avec ou sans le bouton pause", () => {
  assert.ok(Math.abs(de("arret").complet - de("trois").complet - 8) <= 2);
  assert.equal(de("arret").complet, de("pause").complet);
  const l = parties.find((p) => p.profil.id === "arret").semaines;
  assert.ok(l.slice(12, 20).every((x) => x.solde === l[11].solde && x.travaux === l[11].travaux && !x.attaques));
});

test("but : le joueur avancé garde tout son solde, et n'achète pas le village en un soir", () => {
  const six = creditsAujourdhui({ jours: 3, minutes: 45, ressenti: 6, semaines: 26 }).total;
  assert.equal(de("avance").depart, R.BIENVENUE + six);
  assert.ok(de("avance").complet >= R.TRAVAUX_TOTAL);
});

test("les comptes tombent juste : solde = départ + gains - dépenses, chaque semaine", () => {
  for (const { profil, bilan, semaines: l } of parties) {
    let solde = bilan.depart;
    for (const x of l) { solde += x.gains - x.village - x.style - x.reparations; assert.equal(x.solde, solde, `${profil.nom}, semaine ${x.semaine}`); assert.ok(solde >= 0); }
  }
});

test("d'autres graines, et un joueur qui achète le plus cher d'abord, tiennent les mêmes promesses", () => {
  for (const id of ["une", "trois", "malchance-une"]) for (const [graine, ordre] of [[11, "cher"], [12, "prix"]]) {
    const { bilan } = partie(PROFILS.find((p) => p.id === id), { graine, ordre, semaines: 60 });
    assert.ok(bilan.blocageMax <= 2 && bilan.fermeMax <= 3 && bilan.reparationMax <= R.CRANS_MAX * R.REPARER[3], `${id}, ${graine}, ${ordre}`);
  }
});

test("les règles définitives : la page dit les mêmes nombres que le code", () => {
  const page = readFileSync(new URL("../docs/human-design-iii/grand-jeu/regles-definitives.md", import.meta.url), "utf8"), fr = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, " "), dit = (t) => assert.ok(page.includes(t), t);
  const lignes = Object.values(R.BATIMENTS).map((b) => `| ${b.prix.map(fr).join(" | ")} |`);
  for (const l of lignes) dit(l);
  dit(`**${R.BAREME.join(", ")}** pièces`);
  dit(`niveau 2 s'ouvre après ${R.TRAVAUX_AVANT[1]} travaux, le niveau 3 après ${R.TRAVAUX_AVANT[2]}`);
  dit(Object.entries(R.GENRES).map(([g, [prix]]) => `${g} ${prix}`).join(", "));
  dit(`${R.PRIME_DEFENSE} pour un Effacé bien reçu, ${R.PRIME_QUETE} pour une quête, ${R.PRIME_PAGE} par page`);
  dit(`${R.PREMIERE_ATTAQUE} jours actifs. Les suivants : ${R.JOURS_ENTRE} jours actifs et ${R.ECART_ATTAQUES} jours`);
  dit(`Son coup : ${R.COUP_DEBUT}, plus ${R.COUP_PAR_TRAVAIL} par travail`);
  R.REPARER.forEach((prix, n) => dit(`| ${n ? `Niveau ${n}` : "Clôture"} | ${prix} | ${R.ENTRAIDE[n]} semaine${R.ENTRAIDE[n] > 1 ? "s actives" : " active"} | ${n ? prix * R.PLUS_TARD : "rien"} |`));
  for (const [quoi, titre] of [["arret", "Bâtiment à l'arrêt"], ["brume", "Brume"], ["rancune", "Rancune"], ["pacte", "Pacte"]]) assert.match(page, new RegExp(`\\| ${titre} \\|.*\\| ${M.MALUS[quoi].jours} jours`));
  dit(`Un pacte tous les ${M.MALUS.pacte.ecart} jours`);
  dit(`pas ou minutes × ${C.PAS_PAR_MINUTE}**, jamais la somme, jusqu'à ${fr(C.PLAFOND_JOUR)}. Une étape fait ${fr(C.ETAPE)}`);
  dit(`planches, ${C.PLANCHES} pièces de moins`);
  dit(`tous les ${R.QUETE_ECART} jours`);
  dit(`dure ${R.EXPEDITION_JOURS} jours actifs`);
});

test("resultats.md est celui des règles d'aujourd'hui", () => {
  assert.equal(readFileSync(new URL("../tools/grand-jeu/economie/resultats.md", import.meta.url), "utf8"), rapport(parties), "relancer : node tools/grand-jeu/economie/simulation.mjs --ecrire");
});

/* ---------------------------------------------------------------- les failles */
test("faille, séances inventées : jamais plus qu'une personne active, et jamais plus d'un travail par semaine", () => {
  // Trente jours remplis d'un coup, le soir de l'inscription : une seule semaine pleine est payée.
  const passe = Array.from({ length: 30 }, (_, i) => seance(-1 - i, 0));
  assert.equal(avancer(nouvelle({ ouvert: DEBUT }), passe, jour(0)).etat.pieces, R.BIENVENUE + 280);
  // Un mois plus tard, tout le mois d'un coup : ce qu'une personne à cinq jours aurait eu, pas une pièce de plus.
  const mois = Array.from({ length: 28 }, (_, i) => seance(i, 27));
  assert.equal(avancer(nouvelle({ ouvert: DEBUT }), mois, jour(27)).etat.pieces, R.BIENVENUE + 4 * 280);
  // Une fortune ne va pas plus vite que le calendrier.
  let s = nouvelle({ ouvert: DEBUT, pieces: 1e6 }), n = 0;
  const seances = semaines(30, [0, 1, 2, 3, 4]);
  while (R.travaux(s.batiments) < R.TRAVAUX_TOTAL) {
    s = avancer(s, seances, jour(n)).etat;
    if (approche(s) && s.attaque.arrive <= jour(n)) s = fait(s, { v: "regarder", defenses: [approche(s).faible] }, n);
    if (s.degats) s = fait(s, { v: "reparer" }, n);
    const id = Object.keys(R.BATIMENTS).find((x) => !empeche(s, x, jour(n)));
    if (id) s = fait(s, { v: "batir", id }, n);
    n++;
  }
  assert.ok(n > (R.TRAVAUX_TOTAL - 1) * 7, `${n} jours`);
});

test("faille, séances supprimées : rien n'est payé deux fois, aucune dette, ce qui est bâti reste", () => {
  const trois = [seance(0), seance(2), seance(4)], p = nouvelle({ ouvert: DEBUT, pieces: 0 });
  // Supprimer puis remettre, dix fois.
  let s = p;
  for (let i = 0; i < 10; i++) { s = avancer(s, trois, jour(5)).etat; assert.equal(s.pieces, 240); s = avancer(s, [], jour(5)).etat; assert.equal(s.pieces, 0); }
  assert.equal(avancer(s, trois, jour(5)).etat.avance, 3, "les jours ne comptent qu'une fois non plus");
  // Dépenser puis supprimer.
  s = avancer({ ...p, pieces: 60 }, trois, jour(5)).etat;
  for (const style of ["couleur-1", "couleur-2", "couleur-3"]) s = fait(s, { v: "acheter", style }, 5);
  s = avancer(s, [], jour(5)).etat;
  assert.deepEqual([s.pieces, Object.keys(s.styles).length], [0, 3]);
  assert.equal(avancer(s, trois, jour(5)).etat.pieces, 0, "remettre les séances ne repaie pas");
  for (let i = 0; i < 3; i++) s = avancer(s, [seance(7)], jour(8 + i)).etat;
  assert.equal(s.pieces, 160, "la semaine suivante est à soi, relecture après relecture");
});

test("faille, séances déjà payées en crédits : pas payées une seconde fois à la bascule", () => {
  const avant = [seance(-3, -3), seance(-2, -2)];
  assert.equal(avancer(nouvelle({ ouvert: DEBUT, pieces: 5000 }), avant, jour(0)).etat.pieces, 5000);
  assert.equal(avancer(nouvelle({ ouvert: DEBUT, pieces: 5000 }), [...avant, seance(-1, 0)], jour(0)).etat.pieces, 5160, "faite dimanche, notée lundi : payée");
});

test("faille, pause détournée : elle n'évite pas l'Effacé, ne donne rien et ne bâtit rien", () => {
  const seances = semaines(8, [0, 1, 2]);
  let s = avancer(nouvelle({ ouvert: DEBUT, pieces: 5000 }), seances, jour(8)).etat;
  const qui = approche(s);
  assert.ok(qui);
  s = fait(s, { v: "pause" }, 9);
  for (const a of [{ v: "batir", id: "tour" }, { v: "regarder" }, { v: "partir" }, { v: "accepter" }]) refuse(s, a, 14, "PAUSE");
  const pendant = avancer(s, seances, jour(30)).etat;
  assert.equal(pendant.avance, s.avance, "ni quête, ni expédition, ni attaque n'avancent");
  assert.ok(pendant.pieces > s.pieces, "bouger pendant une pause reste payé");
  const reprise = fait(pendant, { v: "reprendre" }, 30);
  assert.deepEqual(approche(reprise), qui, "le même attend");
  assert.equal(reprise.attaque.arrive, jour(32), "deux jours pour se préparer");
});

test("faille, attaque ignorée : on ne bâtit pas tant qu'on n'a pas regardé, et une seule attend", () => {
  const seances = semaines(20, [0, 1, 2]);
  let s = avancer(nouvelle({ ouvert: DEBUT, pieces: 5000 }), seances, jour(8)).etat;
  s = avancer(s, seances, jour(130)).etat;
  refuse(s, { v: "batir", id: "tour" }, 130, "ATTAQUE");
  s = fait(s, { v: "regarder", defenses: [approche(s).faible] }, 130);
  assert.equal(s.attaque.arrive, null);
  s = avancer(s, seances, jour(131)).etat;
  assert.ok(!s.attaque.arrive, "quatre mois d'absence : aucune autre derrière");
});

test("dépense regrettée : le dernier travail s'annule le jour même, un style se rend une fois en sept jours", () => {
  const debut = avancer(nouvelle({ ouvert: DEBUT, pieces: 1000 }), [seance(0)], jour(0)).etat;
  const bati = fait(debut, { v: "batir", id: "marche" }, 0);
  refuse(bati, { v: "batir", id: "tour" }, 0, "UN_PAR_SEMAINE");
  const rendu = fait(bati, { v: "annuler" }, 0);
  assert.deepEqual([rendu.pieces, R.travaux(rendu.batiments), rendu.chantier], [debut.pieces, 0, null]);
  refuse(bati, { v: "annuler" }, 1, "TROP_TARD");
  refuse(fait(bati, { v: "acheter", style: "couleur-1" }, 0), { v: "annuler" }, 0, "TROP_TARD");
  const habille = fait(debut, { v: "acheter", style: "couleur-1" }, 0), nu = fait(habille, { v: "rendre", style: "couleur-1" }, 7);
  assert.equal(nu.pieces, debut.pieces);
  refuse(habille, { v: "rendre", style: "couleur-1" }, 8, "TROP_TARD");
  refuse(fait(nu, { v: "acheter", style: "couleur-1" }, 7), { v: "rendre", style: "couleur-1" }, 8, "TROP_TARD");
});

test("accumulation : aucun bâtiment ne rapporte, et il reste à acheter pour plus de deux ans", () => {
  const sans = nouvelle({ ouvert: DEBUT }), plein = { ...sans, batiments: Object.fromEntries(Object.keys(R.BATIMENTS).map((id) => [id, 3])) }, seances = semaines(1, [0, 1, 2]);
  assert.equal(avancer(plein, seances, jour(2)).etat.pieces, avancer(sans, seances, jour(2)).etat.pieces);
  // Avec les vingt styles de l'ouverture (décision du 29/12/2026) : un an et demi. Plus de deux ans avec tous ceux qui étaient prévus.
  assert.ok((R.PRIX_VILLAGE + R.PRIX_STYLES_PREVUS) / (de("trois").parSemaine * 52) > 2);
  assert.ok((R.PRIX_VILLAGE + R.PRIX_STYLES) / (de("trois").parSemaine * 52) > 1.5);
});

test("un joueur qui fait n'importe quoi ne casse rien : ni solde négatif, ni niveau perdu, ni village coincé", () => {
  for (const graine of [3, 4, 5]) {
    const alea = hasard(graine), au = (l) => l[Math.floor(alea() * l.length)], ids = Object.keys(R.BATIMENTS), styles = Object.keys(R.STYLES);
    let s = nouvelle({ ouvert: DEBUT, graine }), seances = [], abime = 0;
    for (let n = 0; n < 200; n++) {
      if (alea() < 0.4) seances.push(seance(n));
      if (alea() < 0.05) seances = seances.filter(() => alea() < 0.9);
      s = avancer(s, seances, jour(n), [marche(n, Math.floor(alea() * 15000), Math.floor(alea() * 60))]).etat;
      for (let k = 0; k < 5; k++) {
        const avant = R.travaux(s.batiments), v = au(["batir", "annuler", "regarder", "reparer", "pause", "reprendre", "reprendre", "accepter", "refuser", "partir", "acheter", "rendre", "choisir", "finir", "lever", "pactiser"]);
        try { s = fait(s, { v, id: au(ids), style: au(styles), defenses: [au(R.FAIBLESSES)], planches: alea() < 0.5, quoi: au(C.offre(s.caravane)) }, n); } catch (e) { assert.ok(e.code, e.stack); }
        assert.ok(v === "annuler" || R.travaux(s.batiments) >= avant);
        assert.ok(s.pieces >= 0 && Number.isInteger(s.pieces));
        for (const t of [s.degats && P.reparerTout(s), s.degats && P.laisserFaire(s), s.degats && P.reparerUne(s, s.degats.choses[0]), P.malus(s), P.rempart(s), P.rempart(s, "tour")]) if (t) uneFois(t);
      }
      abime = s.degats && !s.pause ? abime + 1 : 0;
      assert.ok(abime < 45, "abîmé trop longtemps");
    }
  }
});
test("le marché annonce le nombre de styles qu'il vend vraiment", () => {
  const mots = { 2: "deux", 4: "quatre", 8: "huit" };
  R.BATIMENTS.marche.effets.forEach((t, i) => { assert.ok(t.startsWith(`${mots[R.ETAL[i + 1]]} styles`), t); assert.equal(R.etal("2027-01-04", i + 1).length, R.ETAL[i + 1]); });
});
