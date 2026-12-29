/* L'arbre de la place : un souvenir, une lanterne. Douze au plus. Le premier jour y est toujours, les trois derniers aussi ; entre les deux, les plus grands.
   On voit gratuitement la lanterne, sa date et le nom du souvenir. La page derrière suit acces.mjs. Pur. */
import { LANTERNES } from "./regles.mjs";

const RECENTS = 3;
/** Les grands jours dont on se souvient d'abord : les années, le village entier, une première distance, un compte rond, une arrivée. */
const FORCE = [/^(ouverture|complet|an-)/, /^(premiere|seuil)$/, /^compte$/, /^(retour|efface)$/, /^arrive-/, /^bati-.*-1$/];
const force = (s) => { const i = FORCE.findIndex((f) => f.test(s.sujet)); return i < 0 ? 0 : FORCE.length - i; };

/**
 * @param {object[]} souvenirs  La liste de souvenirs.mjs.
 * @returns {{ jour: string, titre: string, branche: number }[]}  Du plus ancien au plus récent. branche : sa place, de 0 à 11.
 */
export function lanternes(souvenirs) {
  if (souvenirs.length <= LANTERNES) return souvenirs.map(allumer);
  const [premier, ...reste] = souvenirs, recents = reste.filter((s) => s.sujet !== "ordinaire").slice(-RECENTS), autres = reste.filter((s) => !recents.includes(s));
  const grands = [...autres].sort((a, b) => b.poids - a.poids || force(b) - force(a) || (a.jour < b.jour ? 1 : -1)).slice(0, LANTERNES - 1 - RECENTS);
  return [premier, ...grands, ...recents].sort((a, b) => (a.jour < b.jour ? -1 : 1)).map(allumer);
}
const allumer = (s, branche) => ({ jour: s.jour, titre: s.titre, branche });
