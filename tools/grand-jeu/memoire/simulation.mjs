// Six personnes fictives, jour après jour, pendant trois ans, avec les vraies règles du village. Ni horloge, ni hasard : une graine fixe.
//   node tools/grand-jeu/memoire/simulation.mjs            → le compte rendu
//   node tools/grand-jeu/memoire/simulation.mjs --ecrire   → resultats.md
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as R from "../economie/regles.mjs";
import * as Jeu from "../partage/partie.mjs";
import { approche } from "../economie/partie.mjs";
import { choix, empeche } from "../progression/partie.mjs";
import { BATIMENTS } from "../progression/regles.mjs";
import { change } from "../progression/annee.mjs";
import { momentPret } from "../progression/habitants.mjs";
import { lireJournal } from "./journal.mjs";
import { lettreDuJour } from "./choisir.mjs";

export const DEBUT = "2027-01-04", JOURS = 1096, GRAINE = 20261228;
const sorte = (sport, o) => ({ sport, ...o });
const marche = (km) => sorte("walking", { km }), course = (km, o) => sorte("running", { km, ...o }), velo = (km) => sorte("cycling_road", { km }), nage = (metres) => sorte("swimming", { metres });
const muscu = (charge) => sorte("muscu_gym", { minutes: 50, charge }), yoga = () => sorte("yoga", { minutes: 40 });
/** Une valeur qui monte doucement, avec des hauts et des bas : de « a » à « b » en trois ans. */
const monte = (a, b, t, h) => Math.round((a + (b - a) * Math.min(1, t * 1.4)) * (0.85 + 0.35 * h) * 10) / 10;
const TROIS = [0, 2, 4], CINQ = [0, 1, 2, 4, 5];
/** jours(semaine, tirage) : les jours où la personne bouge. seance(k, t, h, jour) : la k-ième séance, au temps t (0 à 1), avec un tirage h. passe : la part des autres jours où elle ouvre le jeu. */
export const PROFILS = [
  { id: "une", nom: "Une séance par semaine : marche, et natation l’été", passe: 0.35, heure: 620, jours: (s, h) => [h < 0.85 ? 6 : 5], seance: (k, t, h, jour) => (["06", "07", "08"].includes(jour.slice(5, 7)) && k % 2 ? nage(Math.round(monte(500, 1100, t, h) / 50) * 50) : marche(monte(5, 10, t, h))) },
  { id: "trois", nom: "Trois séances par semaine : course, musculation, vélo", passe: 0.8, heure: 1090, jours: () => TROIS, seance: (k, t, h) => [course(monte(5, 11, t, h), { ensemble: k % 4 === 0 }), muscu(Math.round(monte(40, 70, t, h) / 2.5) * 2.5), velo(monte(20, 55, t, h))][k % 3] },
  { id: "cinq", nom: "Cinq séances par semaine : vélo, course, natation, musculation, yoga", passe: 0.9, heure: 420, jours: () => CINQ, seance: (k, t, h) => [velo(monte(30, 80, t, h)), course(monte(7, 14, t, h)), yoga(), nage(Math.round(monte(1200, 2200, t, h) / 50) * 50), muscu(Math.round(monte(50, 80, t, h) / 2.5) * 2.5)][k % 5] },
  { id: "irregulier", nom: "Irrégulier, de zéro à quatre séances : tennis et danse", passe: 0.5, heure: 1230, jours: (s, h) => [[], [2], [1, 4], TROIS, [0, 2, 4, 5]][Math.floor(h * 5)], seance: (k) => sorte(k % 3 === 2 ? "dance" : "tennis", { minutes: 60, ensemble: true }) },
  { id: "pause", nom: "Trois séances, puis deux mois d’arrêt : course et yoga", passe: 0.8, heure: 1090, absent: [20, 29], jours: (s) => (s >= 20 && s < 29 ? [] : TROIS), seance: (k, t, h) => (k % 3 === 1 ? yoga() : course(monte(4, 9, t, h))) },
  { id: "debutant", nom: "Débutant : séances courtes, deux par semaine, puis la course", passe: 0.6, heure: 1140, jours: (s, h) => (h < 0.15 ? [2] : [1, 5]), seance: (k, t, h) => (t < 0.15 ? sorte("bodyweight", { minutes: 12 + Math.round(h * 8) }) : k % 3 ? course(monte(1.5, 6, t, h)) : marche(monte(3, 6, t, h))) },
];

const ALLURE = { running: 6.4, walking: 12, cycling_road: 2.6 };
function seance(profil, k, i, jour) {
  const t = i / JOURS, h = R.tirage(GRAINE ^ 0x71, i), s = profil.seance(k, t, h, jour);
  const minutes = s.minutes ?? Math.round(s.km ? s.km * ALLURE[s.sport] * (1 - 0.12 * t) : s.metres / 40);
  return { id: `${profil.id}-${k}`, debut: R.nombre(jour) * 864e5 + profil.heure * 6e4, jour, minute: profil.heure, minutes, km: null, metres: null, denivele: null, terrain: "|", series: s.charge ? 12 : 0, charge: null, ensemble: false, dehors: Boolean(s.km), plusieurs: false, valable: true, ...s };
}
/** Le chantier commencé d'abord ; les remparts si un coup deviendrait trop fort ; sinon le moins cher. */
function voulu(s) {
  const c = choix(s);
  if (c.includes("remparts") && R.coup(R.travaux(s.batiments)) * 0.5 >= R.VIE[s.batiments.remparts || 0]) return "remparts";
  return c.find((id) => s.progres.poses[id]) || c.sort((a, b) => BATIMENTS[a].prix[s.batiments[a] || 0] - BATIMENTS[b].prix[s.batiments[b] || 0])[0] || null;
}

/** Trois ans d'une personne. pas(jour, { village, seances, etat }) est appelé à chaque visite, à la fin de la journée : c'est là qu'on lit la mémoire. */
export function vivreTroisAns(profil, { jours = JOURS, ouvert = DEBUT, graine = GRAINE + PROFILS.indexOf(profil), pas = () => {} } = {}) {
  let s = Jeu.nouvelle({ ouvert, graine, pieces: 200, paye: ouvert }), changes = {};
  const seances = [], lignes = [], visites = [];
  for (let i = 0; i < jours; i++) {
    const jour = R.plus(ouvert, i), sem = Math.floor(i / 7), bouge = profil.jours(sem, R.tirage(GRAINE ^ 0x51f, sem)).includes(i % 7);
    if (profil.absent && sem >= profil.absent[0] && sem < profil.absent[1]) continue;
    if (!(bouge || i === 0 || R.tirage(GRAINE ^ 0xace, i) < profil.passe)) continue;
    if (bouge) seances.push(seance(profil, seances.length, i, jour));
    visites.push(jour);
    const ecrire = (kind, told) => { if (told.length) lignes.push({ kind, told, day: jour }); };
    const faire = (a) => { const r = Jeu.agir(s, a); s = r.etat; ecrire("act", r.evenements); };
    const r = Jeu.avancer(s, seances.filter((x) => R.nombre(x.jour) > R.nombre(jour) - 130).map((x) => ({ jour: x.jour, minutes: x.minutes, cree: x.jour })), jour);
    s = r.etat; ecrire(i ? "day" : "start", r.evenements);
    if (s.attaque.arrive && s.attaque.arrive <= jour) {
      const pistes = R.tirage(GRAINE ^ 0x99, i) < 0.75 ? R.indices(s, approche(s)) : R.FAIBLESSES;
      faire({ v: "regarder", defenses: [pistes[Math.floor(R.tirage(GRAINE ^ 0x5, i) * pistes.length)]] });
    }
    if (s.degats) { try { faire({ v: "reparer" }); } catch (e) { if (e.code !== "PIECES") throw e; } }
    for (let id; (id = voulu(s)) && !empeche(s, id, jour);) faire({ v: "batir", id });
    const c = change({ ouvert, jour, habitants: s.progres.habitants, vus: changes });
    if (c) changes = { ...changes, [c.id]: jour };
    const m = momentPret(s, jour);
    if (m) faire({ v: "vivre", id: m.id });
    pas(jour, { village: { ouvert, graine, evenements: lireJournal(lignes), changes }, seances, etat: s });
  }
  return { profil, ouvert, seances, lignes, changes, visites, etat: s, village: { ouvert, graine, evenements: lireJournal(lignes), changes }, fin: R.plus(ouvert, jours - 1) };
}
/** La même vie, et les lettres reçues au fil des visites. */
export function courrier(profil, o) {
  const recues = [];
  const vie = vivreTroisAns(profil, { ...o, pas: (jour, { village, seances }) => { const l = lettreDuJour({ village, seances, complet: true, jour, recues }); if (l) recues.push(l); } });
  return { ...vie, recues };
}
