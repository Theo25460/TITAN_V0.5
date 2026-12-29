/* Le registre : une page par habitant, gratuite. Son nom, son métier, son caractère, « Au village depuis le 12 mars », et trois événements au plus. Pur. */
import { HABITANTS, MOMENTS } from "../progression/habitants.mjs";
import { villageAu } from "./journal.mjs";
import { dateDe } from "./mots.mjs";
import { ARRIVE, MOMENT } from "./textes-souvenirs.mjs";

export const EVENEMENTS = 3;
/** @returns {{ id, nom, metier, caractere, depuis, evenements: { jour, titre, phrase }[] }[]}  Ceux qui sont arrivés, dans l'ordre. */
export function registre(village, jour) {
  const v = villageAu(village, jour), an = jour.slice(0, 4);
  return Object.entries(v.arrivees).map(([id, le]) => {
    const h = HABITANTS[id], vecus = v.moments.map((m) => ({ ...MOMENTS.find((x) => x.id === m.id), jour: m.jour })).filter((m) => m.qui?.includes(id)).map((m) => ({ jour: m.jour, titre: MOMENT[m.qui[0]][m.rang], phrase: m.texte }));
    // Le jour de son arrivée, puis les deux derniers moments où on l'a vu.
    const premier = { jour: le, titre: id === "nine" ? "Nine arrive" : id === "isaure" ? "Le premier jour" : ARRIVE[id][0], phrase: ARRIVE[id][1] };
    return { id, nom: h.nom, metier: h.metier, caractere: h.manie, depuis: `Au village depuis le ${dateDe(le)}${le.startsWith(an) ? "" : ` ${le.slice(0, 4)}`}`, evenements: [premier, ...vecus.slice(-(EVENEMENTS - 1))] };
  });
}
