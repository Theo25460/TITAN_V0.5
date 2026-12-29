/* Le temps de construction, à titre d'indication : « Environ deux semaines à ton rythme ». Une fourchette d'après les huit dernières semaines entières.
   Jamais une date, jamais « encore une séance et… ». Rien du tout quand on ne sait pas : rythme trop irrégulier, trop peu d'historique, chantier fermé.
   Gratuit pour tous. Rien ici n'accélère quoi que ce soit. Pur. */
import { Atlas, cle, nombre, piecesDe } from "../economie/regles.mjs";
import { etapesEnMain, ouvert, prochain } from "../progression/partie.mjs";
import { prixEtape } from "../progression/regles.mjs";
import { verse } from "../partage/partie.mjs";
import { TEMPS } from "./regles.mjs";
import { enLettres, grand } from "./mots.mjs";

const ETAPES_MAX = 5; // cinq jours comptés par semaine, comme dans les règles
const quart = (xs, p) => { const s = [...xs].sort((a, b) => a - b), i = (s.length - 1) * p, b = Math.floor(i); return s[b] + (s[Math.min(b + 1, s.length - 1)] - s[b]) * (i - b); };

/** Les semaines entières d'avant celle-ci, depuis l'ouverture : { etapes, pieces } chacune, de la plus récente à la plus ancienne. */
export function rythme(etat, seances) {
  const lundi = nombre(Atlas.lundi(etat.jour)), premier = nombre(etat.ouvert), out = [], jours = new Set(seances.map((s) => s.jour));
  for (let l = lundi - 7; l >= premier && out.length < TEMPS.semaines; l -= 7) {
    const n = Array.from({ length: 7 }, (_, d) => cle(l + d)).filter((j) => jours.has(j)).length;
    out.push({ etapes: Math.min(ETAPES_MAX, n), pieces: piecesDe(Atlas.elanDe(n)) });
  }
  return out;
}
/** Combien de semaines pour finir le niveau en cours : { min, max }, ou null quand on ne peut pas le dire honnêtement. */
export function semainesPour(etat, id, seances) {
  const p = prochain(etat, id);
  if (!p || etat.pause || etat.degats?.ferme || !ouvert(etat, id)) return null;
  const etapes = p.sur - p.etape + 1 - etapesEnMain(etat);
  let prix = p.prix;
  for (let k = p.etape + 1; k <= p.sur; k++) prix += prixEtape(id, p.niveau, k);
  const pieces = prix - etat.pieces;
  if (etapes <= 0 && pieces <= 0) return null; // on peut le finir maintenant : rien à estimer
  if (pieces > 0 && !verse(etat)) return null; // les séances ne donnent pas encore de pièces : on ne sait pas
  const r = rythme(etat, seances), jours = r.map((x) => x.etapes), moyenne = jours.reduce((a, b) => a + b, 0) / jours.length;
  if (r.length < TEMPS.historique || jours.filter((n) => !n).length > TEMPS.vides) return null;
  if (Math.sqrt(jours.reduce((t, n) => t + (n - moyenne) ** 2, 0) / jours.length) / moyenne > TEMPS.irregulier) return null;
  const pour = (q) => Math.max(etapes > 0 ? etapes / quart(jours, q) : 0, pieces > 0 ? pieces / quart(r.map((x) => x.pieces), q) : 0);
  // Une vague d'ombres ferme parfois le chantier quelques jours, ou coûte une réparation : la fourchette le compte d'avance.
  const min = Math.max(1, Math.round(pour(0.75) * TEMPS.visites[0])), max = Math.max(min, Math.ceil(pour(0.25) * TEMPS.visites[1]));
  return Number.isFinite(max) && max <= TEMPS.loin ? { min, max } : null;
}
/** La phrase à montrer sous un chantier, ou null. */
export function tempsDeConstruction(etat, id, seances) {
  const s = semainesPour(etat, id, seances);
  if (!s) return null;
  const mois = (n) => Math.max(1, Math.round(n / 4.35)), lettres = (n) => (n === 1 ? "un" : enLettres(n));
  if (s.max > 8) { const a = mois(s.min), b = mois(s.max); return a === b ? `Environ ${lettres(a)} mois à ton rythme` : `${grand(lettres(a))} à ${lettres(b)} mois à ton rythme`; }
  return s.min === s.max ? `Environ ${enLettres(s.min)} ${s.min > 1 ? "semaines" : "semaine"} à ton rythme` : `${grand(enLettres(s.min))} à ${enLettres(s.max)} semaines à ton rythme`;
}
