/* Ce qu'il y a à voir aujourd'hui, et ce qu'on a vu. Les trois moteurs (année, moments, surprises) derrière deux fonctions pures.
   Le village d'une personne : { partie, memoire, changes }. partie : voir partie.mjs. memoire et changes : ce qu'elle a déjà vu. Tout se range en JSON. */
import { nouvelle } from "./partie.mjs";
import { MOMENTS, momentPret, vivre } from "./habitants.mjs";
import { retenir, surprises } from "./surprises.mjs";
import { change } from "./annee.mjs";

export const village = (o) => ({ partie: nouvelle(o), memoire: {}, changes: {} });

/**
 * @param {{ jour: string, heure?: "matin"|"jour"|"soir"|"nuit", bouge?: boolean, dessine?: boolean }} o  bouge : une séance aujourd'hui. dessine : seulement ce que le prototype sait montrer.
 * @returns {{ change: object|null, moment: object|null, surprises: object[] }}  à montrer dans cet ordre : le changement, le moment, puis les surprises, au hasard d'une balade.
 */
export function aVoir({ partie: s, memoire, changes }, { jour, heure = "jour", bouge = false, dessine = false }) {
  const { habitants, moments } = s.progres;
  return {
    change: change({ ouvert: s.ouvert, jour, habitants, vus: changes }),
    moment: momentPret(s, jour),
    surprises: surprises({ graine: s.graine, ouvert: s.ouvert, jour, heure, habitants: Object.keys(habitants), batiments: s.batiments, moments: MOMENTS.filter((m) => (moments[m.qui[0]]?.vus || 0) > m.rang).map((m) => m.id), connus: s.connus.length > 0, bouge, memoire, dessine }),
  };
}
/** À appeler quand la personne a vraiment vu la chose. Ce qui n'est pas passé ici attend : rien ne se perd. */
export function vu(v, jour, { change: c, moment, surprises: p }) {
  return { partie: moment ? vivre(v.partie, moment, jour) : v.partie, memoire: p ? retenir(v.memoire, jour, p) : v.memoire, changes: c ? { ...v.changes, [c.id]: jour } : v.changes };
}
