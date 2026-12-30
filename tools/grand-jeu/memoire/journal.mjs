/* Du journal du village à ce qui s'y est passé, jour par jour. Le journal n'est jamais réécrit : on le lit, on ne rejoue aucune règle.
   Un ancien jour se redessine donc pareil après un changement de prix ou de calendrier. Pur. */
import { NIVEAUX_TOTAL, niveaux } from "../progression/regles.mjs";
import { nombre } from "../economie/regles.mjs";
import { REGLES_DU_VILLAGE, VAGUES_ECART } from "./regles.mjs";

/**
 * Les lignes de private.village_events ({ kind, told, day }), dans l'ordre où elles ont été écrites, deviennent une seule liste d'événements datés.
 * @param {{ kind?: string, told?: object[], day: string }[]} lignes
 */
export function lireJournal(lignes) {
  const out = [];
  for (const l of lignes) for (const e of l.told || []) {
    if (e.type === "annuler") {
      // Seul le tout dernier chantier s'annule, et le jour même.
      const i = out.findLastIndex((x) => x.type === "batir");
      if (i >= 0) out.splice(i, 1);
    } else out.push({ ...e, jour: l.day });
  }
  return out;
}

/** Une vague de monstres vient chaque semaine : on ne raconte que la première, le premier grand monstre, la première casse, la première fois que tout tient ensuite,
    puis un grand monstre de temps en temps. avant : les vagues déjà passées. */
function marquante(avant, a) {
  const casse = (x) => x.crans > 0 && !x.grande, derniere = avant.findLast((x) => x.marquante);
  if (!avant.length) return true;
  if (a.grande) return !avant.some((x) => x.grande) || nombre(a.jour) - nombre(derniere.jour) >= VAGUES_ECART;
  return casse(a) ? !avant.some(casse) : avant.some(casse) && !avant.slice(avant.findIndex(casse)).some((x) => !x.grande && !casse(x));
}
/**
 * Le village à la fin d'un jour.
 * @param {{ ouvert: string, evenements: object[], changes?: Record<string, string> }} village  changes : { id: jour où on l'a vu }, gardé avec « seen ».
 */
export function villageAu({ ouvert, evenements, changes = {} }, jour) {
  const v = { ouvert, jour, regles: REGLES_DU_VILLAGE, arrivees: {}, batiments: {}, poses: {}, finis: [], attaques: [], moments: [], changes: {}, complet: null };
  for (const e of evenements) {
    if (e.jour > jour) continue;
    if (e.type === "habitant") v.arrivees[e.id] = e.jour;
    if (e.type === "vivre") v.moments.push({ id: e.id, jour: e.jour });
    if (e.type === "regarder") { const a = { grande: Boolean(e.grande ?? e.geant), choses: e.choses || [], crans: e.crans, jour: e.jour }; v.attaques.push({ ...a, marquante: marquante(v.attaques, a) }); }
    if (e.type === "batir") {
      if (!e.fini) { v.poses[e.id] = e.etape; continue; }
      delete v.poses[e.id];
      v.batiments[e.id] = e.niveau;
      v.finis.push({ id: e.id, niveau: e.niveau, jour: e.jour });
      if (!v.complet && niveaux(v.batiments) >= NIVEAUX_TOTAL) v.complet = e.jour;
    }
  }
  for (const [id, le] of Object.entries(changes)) if (le <= jour) v.changes[id] = le;
  return v;
}
