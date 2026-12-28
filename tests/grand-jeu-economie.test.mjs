// LE GRAND JEU, l'économie : les règles, les buts du plan, et les façons de tricher. Rien n'est branché : voir docs/human-design-iii/grand-jeu/economie.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as R from "../tools/grand-jeu/economie/regles.mjs";
import { agir, approche, avancer, empeche, nouvelle } from "../tools/grand-jeu/economie/partie.mjs";
import { DEBUT, PROFILS, creditsAujourdhui, partie, rapport, toutes } from "../tools/grand-jeu/economie/simulation.mjs";
import { AUBE, hasard } from "../tools/atlas/robot.mjs";

const parties = toutes(), de = (id) => parties.find((p) => p.profil.id === id).bilan;
const jour = (n) => R.plus(DEBUT, n);
const seance = (n, cree = n, minutes = 30) => ({ jour: jour(n), minutes, cree: jour(cree) });
const semaines = (n, positions, debut = 0) => Array.from({ length: n }, (_, s) => positions.map((j) => seance((debut + s) * 7 + j))).flat();
const refuse = (s, a, n, code) => assert.throws(() => agir(s, a, { jour: jour(n) }), (e) => e.code === code, `${JSON.stringify(a)} devait donner ${code}`);
const fait = (s, a, n, habitants = 0) => agir(s, a, { jour: jour(n), habitants }).etat;

/* ---------------------------------------------------------------- les règles */
test("les gains : les jours de l'Élan, vingt pièces chacun, rien après le cinquième", () => {
  assert.deepEqual(R.BAREME, [120, 80, 40, 20, 20]);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(R.semaineDe), [0, 120, 200, 240, 260, 280, 280, 280]);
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

test("réparer coûte moins que le premier jour actif d'une semaine, donc moins que toute semaine", () => {
  for (let crans = 1; crans <= R.CRANS_MAX; crans++) for (let i = 0; i <= 3; i++) assert.ok(R.prixReparation(crans, i) < R.BAREME[0]);
  assert.deepEqual([0, 1, 2, 3].map((i) => R.prixReparation(3, i)), [90, 72, 59, 45]);
});

test("la bonne défense compte plus que le rempart, à chaque moment du village", () => {
  for (let n = 0; n <= R.TRAVAUX_TOTAL; n++) {
    // Un village moyen à n travaux, avec le rempart que ses travaux ouvrent.
    const remparts = n > 15 ? 3 : n > 6 ? 2 : n > 1 ? 1 : 0, batiments = { remparts };
    let reste = n - remparts;
    for (const id of ["tour", "auberge", "ecurie", "infirmerie", "renard", "marche", "forge"]) { batiments[id] = Math.min(3, reste); reste -= batiments[id]; }
    assert.equal(R.travaux(batiments), n);
    for (const geant of [false, true]) {
      const o = { batiments, faible: "eau", geant, habitants: n > 3 ? 4 : 2 }, bien = R.resoudre({ ...o, defenses: ["eau"] }), mal = R.resoudre({ ...o, defenses: ["bruit"] });
      assert.equal(bien.crans, 0, `${n} travaux${geant ? ", géant" : ""} : la bonne défense tient`);
      assert.ok(mal.crans <= R.CRANS_MAX && mal.reste <= bien.reste);
      if (n === R.TRAVAUX_TOTAL) assert.ok(mal.crans > 0, "un village fini a encore besoin de bien choisir");
    }
  }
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
    assert.equal(vus.size, 36);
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

/* ---------------------------------------------------------------- les buts du plan */
test("but : personne ne reste bloqué, même en se trompant à chaque attaque", () => {
  for (const { profil, bilan } of parties) assert.equal(bilan.blocageMax, 0, `${profil.nom} : réparé la semaine même`);
  // Et sans une seule pièce : les habitants finissent le travail, une chose par semaine où l'on a bougé.
  let s = { ...nouvelle({ ouvert: DEBUT, pieces: 0 }), degats: { crans: 3, semaine: R.lundi(jour(0)) } };
  const seances = semaines(4, [2]);
  for (const n of [9, 16, 23]) s = { ...avancer(s, seances, jour(n)).etat, pieces: 0 };
  assert.equal(s.degats, null);
});

test("but : réparer coûte moins qu'une semaine normale, pour tous les profils", () => {
  for (const { profil, bilan, semaines: l } of parties) {
    const normale = profil.irregulier ? R.semaineDe(1) : R.semaineDe(profil.jours(0).length);
    assert.ok(bilan.reparationMax < normale && bilan.part < 0.12, profil.nom);
    assert.ok(l.every((x) => x.reparations < normale), profil.nom);
  }
});

test("but : le village complet demande environ un an à trois séances par semaine", () => {
  assert.ok(de("trois").complet >= 46 && de("trois").complet <= 58, `semaine ${de("trois").complet}`);
  assert.ok(de("deux").complet <= 70 && de("cinq").complet >= 40 && de("une").complet <= 104);
  assert.equal(de("sept").complet, de("cinq").complet, "sept jours ne finissent pas plus tôt que cinq");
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
    assert.ok(bilan.blocageMax <= 1 && bilan.reparationMax <= 90, `${id}, ${graine}, ${ordre}`);
  }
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
  s = avancer(p, trois, jour(5)).etat;
  for (const style of ["couleur-1", "couleur-2", "couleur-3"]) s = fait(s, { v: "acheter", style }, 5);
  s = avancer(s, [], jour(5)).etat;
  assert.deepEqual([s.pieces, Object.keys(s.styles).length], [0, 3]);
  assert.equal(avancer(s, trois, jour(5)).etat.pieces, 0, "remettre les séances ne repaie pas");
  for (let i = 0; i < 3; i++) s = avancer(s, [seance(7)], jour(8 + i)).etat;
  assert.equal(s.pieces, 120, "la semaine suivante est à soi, relecture après relecture");
});

test("faille, séances déjà payées en crédits : pas payées une seconde fois à la bascule", () => {
  const avant = [seance(-3, -3), seance(-2, -2)];
  assert.equal(avancer(nouvelle({ ouvert: DEBUT, pieces: 5000 }), avant, jour(0)).etat.pieces, 5000);
  assert.equal(avancer(nouvelle({ ouvert: DEBUT, pieces: 5000 }), [...avant, seance(-1, 0)], jour(0)).etat.pieces, 5120, "faite dimanche, notée lundi : payée");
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
  assert.ok((R.PRIX_VILLAGE + R.PRIX_STYLES) / (de("trois").parSemaine * 52) > 2);
});

test("un joueur qui fait n'importe quoi ne casse rien : ni solde négatif, ni niveau perdu, ni village coincé", () => {
  for (const graine of [3, 4, 5]) {
    const alea = hasard(graine), au = (l) => l[Math.floor(alea() * l.length)], ids = Object.keys(R.BATIMENTS), styles = Object.keys(R.STYLES);
    let s = nouvelle({ ouvert: DEBUT, graine }), seances = [], abime = 0;
    for (let n = 0; n < 200; n++) {
      if (alea() < 0.4) seances.push(seance(n));
      if (alea() < 0.05) seances = seances.filter(() => alea() < 0.9);
      s = avancer(s, seances, jour(n)).etat;
      for (let k = 0; k < 5; k++) {
        const avant = R.travaux(s.batiments), v = au(["batir", "annuler", "regarder", "reparer", "pause", "reprendre", "reprendre", "accepter", "refuser", "partir", "acheter", "rendre"]);
        try { s = fait(s, { v, id: au(ids), style: au(styles), defenses: [au(R.FAIBLESSES)] }, n); } catch (e) { assert.ok(e.code, e.stack); }
        assert.ok(v === "annuler" || R.travaux(s.batiments) >= avant);
        assert.ok(s.pieces >= 0 && Number.isInteger(s.pieces));
      }
      abime = s.degats && !s.pause ? abime + 1 : 0;
      assert.ok(abime < 45, "abîmé trop longtemps");
    }
  }
});
