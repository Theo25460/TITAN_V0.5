/* Le registre : une page par habitant, gratuite. Son nom, son métier, son caractère, « Au village depuis le 12 mars », et trois événements au plus. Pur. */
import { HABITANTS, MOMENTS } from "../progression/habitants.mjs";
import { villageAu } from "./journal.mjs";
import { langue as parler } from "./langues/index.mjs";

export const EVENEMENTS = 3;
/** @returns {{ id, nom, metier, caractere, depuis, evenements: { jour, titre, phrase }[] }[]}  Ceux qui sont arrivés, dans l'ordre. */
export function registre(village, jour, langue) {
  const { mots: { dateDe }, souvenirs: { ARRIVE, MOMENT, MOMENT_TEXTE }, registre: R } = parler(langue), v = villageAu(village, jour), an = jour.slice(0, 4);
  return Object.entries(v.arrivees).map(([id, le]) => {
    const h = HABITANTS[id], vecus = v.moments.map((m) => ({ ...MOMENTS.find((x) => x.id === m.id), jour: m.jour })).filter((m) => m.qui?.includes(id)).map((m) => ({ jour: m.jour, titre: MOMENT[m.qui[0]][m.rang], phrase: MOMENT_TEXTE[m.id] }));
    // Le jour de son arrivée, puis les deux derniers moments où on l'a vu.
    const premier = { jour: le, titre: id === "nine" ? R.nine : ARRIVE[id][0], phrase: ARRIVE[id][1] };
    return { id, nom: h.nom, metier: R.metier[id], caractere: R.caractere[id], depuis: R.depuis(`${dateDe(le)}${le.startsWith(an) ? "" : ` ${le.slice(0, 4)}`}`), evenements: [premier, ...vecus.slice(-(EVENEMENTS - 1))] };
  });
}
