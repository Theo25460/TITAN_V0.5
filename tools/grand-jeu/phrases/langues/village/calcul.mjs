/* Ce que disent les phrases du village, sans aucun mot : les nombres et les cas viennent des mêmes règles que le français. Une langue n'a plus qu'à écrire. Pur. */
import { note, prixTravail } from "../../../economie/partie.mjs";
import { CLOTURE, TRAVAUX_AVANT, prixPlusTard, prixReparation, prochain as huit, travaux } from "../../../economie/regles.mjs";
import { rempartFaible } from "../../../economie/phrases.mjs";
import { PLANCHES } from "../../../economie/caravane.mjs";
import { empeche, etapesEnMain, ouvert, prochain } from "../../../progression/partie.mjs";
import * as PARTIE from "../../../progression/partie.mjs";
import * as REGLES from "../../../progression/regles.mjs";
import { DETTE, GROUPE_MAX, NIVEAUX_AVANT, OUVRE, PHASES, PIEGES, niveaux } from "../../../progression/regles.mjs";
import { conseil, debord, parade, poses, prevision, vendus } from "../../../progression/vagues.mjs";

export { MALUS } from "../../../economie/malus.mjs";
export { SANS_PIECES } from "../../../progression/regles.mjs";
export { PLANCHES };
export const enMain = etapesEnMain, prixPiege = (id) => PIEGES[id].prix, avecPieges = (s) => poses(s).length > 0, vague = prevision;
/** La prochaine étape : { niveau, phase (0, 1, 2 ou null), etape, sur, prix }, ou null. */
export function etape(s, id) { const p = prochain(s, id); return p && { ...p, phase: p.sur > 1 ? PHASES.indexOf(p.phase) : null }; }
/** Pourquoi l'étape attend : { non, n, habitant, batiment }. */
export function attend(s, id, jour) {
  const non = empeche(s, id, jour);
  if (non === "PIECES") return { non, n: prochain(s, id).prix - s.pieces };
  if (non !== "TROP_TOT") return { non };
  return !(s.batiments[id] || ouvert(s, id)) ? { non: "OUVRE", ...OUVRE[id] } : { non, n: NIVEAUX_AVANT[s.batiments[id]] - niveaux(s.batiments) };
}
/** { pieges: [[id, combien]], prix, reste }, ou null. */
const ensemble = (c) => { const L = Object.entries(c.pieges.reduce((o, p) => ({ ...o, [p]: (o[p] || 0) + 1 }), {})); return L.length ? { ...c, pieges: L } : null; };
export const conseille = (s) => ensemble(conseil(s));
/** De même, pour que rien ne passe. null : rien à dire, ou rien n'y suffirait. */
export function pare(s) { const p = parade(s); return p?.prix && conseil(s).passent ? ensemble(p) : null; }
/** null : le piège est en vente. 0 : il faut d'abord la forge. Sinon, le niveau qu'il demande. */
export const manqueForge = (s, id) => (vendus(s).includes(id) ? null : s.batiments.forge ? PIEGES[id].forge : 0);
/** La vague vient-elle par petits groupes ? */
export const parGroupes = (v) => v.ombres > GROUPE_MAX;
/** null, "deja" ou "apres" : une vague ordinaire passe-t-elle ? */
export const fragile = (s, id = null) => (!debord(s, id) ? null : id && !debord(s) ? "apres" : "deja");
/* « EQUIPE », « fuient » et « aGarder » viennent des règles 754151eed de claude/grand-jeu-progression. Sans elles, les phrases sont celles d'avant. */
/** Des ombres resteront, et plus rien ne tiendra debout. */
export const toutTombe = (v) => v.fuient > 0 && !v.premiere && v.choses.length > 1;
/** Les pièces que « Tout réparer » garde pour la prochaine étape. 0 : rien à dire. */
export const garde = (s, jour) => (PARTIE.aGarder ? PARTIE.aGarder(s, jour) : 0);
/** Laisser faire : combien de choses, combien dès la prochaine semaine, et ce qui restera à payer. */
export const laisse = (s) => ({ choses: s.degats.choses.length, equipe: Math.ceil(s.degats.choses.length / (REGLES.EQUIPE || Infinity)) || 1, reste: s.degats.sansSuite ? 0 : s.degats.choses.filter((id) => id !== CLOTURE && !s.rafistoles[id]).reduce((t, id) => t + prixPlusTard(id, s.batiments, DETTE, s.tarif), 0) });
export const tout = (s) => ({ prix: Math.max(0, note(s) - (s.caravane.planches ? PLANCHES : 0)), planches: Boolean(s.caravane.planches), rouvre: Boolean(s.degats.ferme) });
export const une = (s, id) => ({ prix: prixReparation(id, s.batiments, s.tarif), rouvre: Boolean(s.degats.ferme), reste: s.degats.choses.length > 1 });
export function bati(s, id) { const p = huit(s.batiments, id), prix = prixTravail(s, id); return { niveau: p.niveau, prix, enPlus: prix - p.prix }; }
/** Le rempart est-il trop faible ? null, ou { apres, niveau, prix, encore }. */
export function rempart(s, id = null) {
  if (!rempartFaible(s, id)) return null;
  const p = huit(s.batiments, "remparts"), encore = p ? TRAVAUX_AVANT[p.niveau - 1] - travaux(s.batiments) : 0;
  return { apres: Boolean(id) && !rempartFaible(s), niveau: p?.niveau || null, prix: p && encore <= 0 ? prixTravail(s, "remparts") : 0, encore: Math.max(0, encore) };
}
/** Le rang d'une phase, que le jeu nomme en français : « les fondations » → 0. */
export function rangPhase(p) { const i = PHASES.indexOf(p); if (i < 0) throw new Error(`phase inconnue : ${p}`); return i; }
