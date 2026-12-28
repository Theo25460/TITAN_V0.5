/* LE GRAND JEU, les malus. Proposition du 28/12/2026, branchée nulle part. Pur : le jour est toujours donné.
   Un malus vient du jeu, jamais du corps ni d'une absence. Un seul à la fois, chacun avec un geste pour le lever, aucun pendant les quatre premières semaines actives.
   Sa fin est une date du calendrier, jamais un nombre de jours actifs : il ne pousse à aucune séance, et une absence le laisse finir seul. */
import { plus } from "./regles.mjs";

export const SEMAINES_SANS = 4;
/** jours : la durée la plus longue. */
export const MALUS = Object.freeze({
  arret: { jours: 14 }, // un bâtiment que les habitants font tenir perd l'avantage de son dernier niveau. Lever : le réparer pour de bon
  brume: { jours: 14, balise: 2 }, // un géant a passé une mauvaise défense : chaque chemin coûte un Élan de plus. Lever : rallumer la balise, deux Élan
  rancune: { jours: 28, force: 1.25 }, // un Effacé mal reçu revient une fois, plus fort. Éviter ou lever : rallumer son lieu
  pacte: { jours: 21, ecart: 56 }, // choisi : un rempart de moins pendant trois semaines, contre une page rare. Lever : le rompre, sans page
});
export const TOUS = Object.freeze(Object.keys(MALUS));

const semainesActives = (s) => Object.values(s.comptes).filter((n) => n > 0).length;
export const peut = (s, quoi) => !s.malus && s.permis.includes(quoi) && semainesActives(s) > SEMAINES_SANS;
/** Pose un malus si la place est libre. Modifie l'état donné : à n'appeler que sur une copie. */
export function poser(s, quoi, jour, o = {}) {
  if (!peut(s, quoi)) return false;
  s.malus = { quoi, fin: plus(jour, MALUS[quoi].jours), ...o };
  return true;
}
export const actif = (s, quoi) => (s.malus?.quoi === quoi ? s.malus : null);
/** Les niveaux qui comptent aujourd'hui. Aucun niveau n'est perdu : l'avantage revient à la fin. */
export function effectifs(s) {
  const id = actif(s, "arret")?.id || (actif(s, "pacte") ? "remparts" : null);
  return id && s.batiments[id] ? { ...s.batiments, [id]: s.batiments[id] - 1 } : s.batiments;
}
