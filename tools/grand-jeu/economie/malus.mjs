/* LE GRAND JEU, les malus. Proposition du 28/12/2026, branchée nulle part. Pur : le jour est toujours donné.
   Un malus vient du jeu, jamais du corps ni d'une absence. Un seul à la fois, aucun pendant les quatre premières semaines actives.
   Sa fin est une date du calendrier, jamais un nombre de jours actifs : il ne pousse à aucune séance, et une absence le laisse finir seul. */
import { nombre, plus, tirage } from "./regles.mjs";

export const SEMAINES_SANS = 4;
/** Tous ceux essayés. jours : la durée la plus longue. */
export const ESSAYES = Object.freeze({
  arret: { jours: 14 }, // un bâtiment réparé par les habitants perd l'avantage de son dernier niveau. Lever : le réparer pour de bon
  brume: { jours: 14, balise: 2 }, // un géant a passé la mauvaise défense : chaque chemin coûte un Élan de plus. Lever : rallumer la balise, deux Élan
  gel: { jours: 7, abri: 30, chance: 0.2 }, // une tempête annoncée ferme les travaux une semaine. Éviter : payer l'abri la semaine d'avant
  rancune: { jours: 28, force: 1.25 }, // un Effacé mal reçu revient une fois, plus fort. Éviter ou lever : rallumer son lieu
  usure: { fois: 3, reste: 0.5 }, // une défense posée trois fois de suite perd la moitié de son effet. Éviter : varier
  eboulement: { jours: 5, tous: 6 }, // la caravane attend devant un éboulement. Lever : ses planches
  pacte: { jours: 21, ecart: 56 }, // choisi : un rempart de moins pendant trois semaines, contre une page rare. Lever : le rompre, sans page
});
export const RETENUS = Object.freeze(["arret", "brume", "rancune", "pacte"]);

const semainesActives = (s) => Object.values(s.comptes).filter((n) => n > 0).length;
export const peut = (s, quoi) => !s.malus && s.permis.includes(quoi) && semainesActives(s) > SEMAINES_SANS;
/** Pose un malus si la place est libre. Modifie l'état donné : à n'appeler que sur une copie. */
export function poser(s, quoi, jour, o = {}) {
  if (!peut(s, quoi)) return false;
  s.malus = { quoi, fin: plus(jour, ESSAYES[quoi].jours), ...o };
  return true;
}
export const actif = (s, quoi) => (s.malus?.quoi === quoi ? s.malus : null);
/** Les niveaux qui comptent aujourd'hui. Aucun niveau n'est perdu : l'avantage revient à la fin. */
export function effectifs(s) {
  const id = actif(s, "arret")?.id || (actif(s, "pacte") ? "remparts" : null);
  return id && s.batiments[id] ? { ...s.batiments, [id]: s.batiments[id] - 1 } : s.batiments;
}
/** La semaine d'un lundi est-elle une semaine de tempête ? Connu d'avance : le jeu l'annonce la semaine d'avant. */
export const tempete = (graine, semaine) => tirage(graine ^ 0x7e3b1, Math.floor(nombre(semaine) / 7)) < ESSAYES.gel.chance;
