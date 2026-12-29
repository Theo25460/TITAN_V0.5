/* La lettre du jour, ou rien. Une fonction pure : même entrée, même lettre. Elle ne lit ni l'horloge, ni le stockage, ni le réseau, et n'écrit nulle part.
   Une lettre ne part que sur un fait exact (situations.mjs). Sans fait, pas de lettre : il n'y a jamais de lettre de remplissage. Voir README.md. */
import { nombre } from "../economie/regles.mjs";
import { CADENCE, REGLES_DU_VILLAGE, VERSION } from "./regles.mjs";
import { empreinte, remplir } from "./mots.mjs";
import { SITUATIONS, contexte, vraie } from "./situations.mjs";
import { CONDITIONS, LETTRE, LETTRES } from "./lettres/index.mjs";
import { langue as parler } from "./langues/index.mjs";

const regles = () => ({ village: REGLES_DU_VILLAGE, memoire: VERSION });
const la = (v, qui, jour) => Boolean(v.arrivees[qui]) && v.arrivees[qui] <= jour;

/** Le fait d'une lettre, s'il est vrai et si celui qui écrit a pu le voir. */
function fait(l, c) {
  const { v } = c, f = vraie(l.situation, c, l.qui);
  if (!f || (l.si && !CONDITIONS[l.si](v, c)) || !l.avec.every((x) => la(v, x, f.temoin || c.jour))) return null;
  return f.temoin && !l.archives && !la(v, l.qui, f.temoin) ? null : f;
}
const ecrire = (l, f, jour, L) => ({ id: l.id, qui: l.qui, situation: l.situation, jour, texte: remplir(L.lettres[l.id].texte, f.v), choix: L.lettres[l.id].choix.map(({ id, reponse }) => ({ id, reponse })), regles: regles() });

/**
 * @param {object} o
 * @param {{ ouvert: string, graine?: number, evenements: object[], changes?: Record<string, string> }} o.village  evenements : lireJournal() de journal.mjs. graine : celle de la partie, un nombre fixe par personne.
 * @param {object[]} o.seances  Lues par ../phrases/depuis-titan.mjs.
 * @param {boolean} o.complet  La liste contient tout le journal. Dans le doute, faux : aucune lettre ne parle de sport.
 * @param {string} o.jour  Le jour de la personne, dans son fuseau.
 * @param {{ id: string, jour: string }[]} [o.recues]  Toutes les lettres déjà reçues, de la plus ancienne à la plus récente.
 * @param {boolean} [o.sansRepos]  Vrai : aucune lettre sur des jours sans séance. L'appelant sait pourquoi ; ici, on ne le demande pas et rien ne le garde.
 * @param {"fr"|"en"|"de"} [o.langue]  La langue du texte. Elle ne change jamais la lettre choisie.
 * @returns {{ id: string, qui: string, situation: string, jour: string, texte: string, choix: { id: string, reponse: string }[], regles: object } | null}  choix : vide, ou deux réponses courtes. On garde l'identifiant de celle qu'on touche, et rien d'autre.
 */
export function lettreDuJour({ village, seances, complet, jour, recues = [], sansRepos = false, langue }) {
  const n = nombre(jour), age = (r) => n - nombre(r.jour), derniere = recues.at(-1), depuis = derniere ? age(derniere) : Infinity;
  if (n - nombre(village.ouvert) < CADENCE.debut || depuis < CADENCE.ecart || recues.filter((r) => r.jour.slice(0, 7) === jour.slice(0, 7)).length >= CADENCE.parMois) return null;
  const c = contexte({ village, seances, complet, jour, accueil: !recues.length, langue }), deja = recues.map((r) => ({ ...LETTRE[r.id], age: age(r) })).filter((r) => r.id);
  const relu = deja.at(-1) || null, voisins = deja.slice(-CADENCE.auteur).map((r) => r.qui), prets = [];
  let passe = null;
  for (const l of LETTRES) {
    // La toute première est un accueil. Sans le journal entier, on ne sait rien du sport : c'est alors le village qui parle.
    if (!recues.length && c.c.sur && l.situation !== "debut") continue;
    if (l.situation === "repos" && (sansRepos || recues.length < CADENCE.repos)) continue;
    const reponse = l.apres && deja.findLast((r) => r.id === l.apres);
    if (l.apres && !(reponse?.age <= CADENCE.reponse)) continue;
    if (!c.v.arrivees[l.qui] || n - nombre(c.v.arrivees[l.qui]) < CADENCE.installe || (l.chute && relu?.chute)) continue;
    if (deja.some((r) => r.id === l.id && r.age < CADENCE.relire) || (!reponse && voisins.includes(l.qui)) || relu?.qui === l.qui) continue;
    if (!reponse && deja.some((r) => r.situation === l.situation && r.age < CADENCE.situation)) continue;
    if (l.ton === "recette" && deja.some((r) => r.ton === "recette" && r.age < CADENCE.recette)) continue;
    const s = SITUATIONS[l.situation];
    const apresVillage = relu && !SITUATIONS[relu.situation].sport;
    const ecart = apresVillage && !s.sport ? CADENCE.ecartVillage : s.rang < 3 ? CADENCE.ecart : apresVillage ? CADENCE.ecartSport : CADENCE.ecartOrdinaire;
    if (!reponse && depuis < (n - nombre(village.ouvert) < 365 ? ecart : Math.min(CADENCE.mois, ecart + CADENCE.ensuite))) continue;
    const f = fait(l, reponse ? (passe ??= contexte({ village, seances, complet, jour, relire: true, langue })) : c);
    if (f && (reponse || s.rang > 1 || !f.temoin || n - nombre(f.temoin) >= l.attendre)) prets.push({ l, f, s, reponse: Boolean(reponse) });
  }
  if (!prets.length) return null;
  // Le sport d'abord après une lettre du village, ou tant qu'il fait moins de la moitié ; puis ce qui vient d'arriver ; puis la voix qu'on n'a pas entendue depuis longtemps ; puis la graine, pour que deux personnes au même rythme ne lisent pas les mêmes.
  const sport = (relu && !SITUATIONS[relu.situation].sport) || deja.filter((r) => SITUATIONS[r.situation].sport).length * 2 <= deja.length, silence = (qui) => deja.findLast((r) => r.qui === qui)?.age ?? 9999;
  const ordre = (p) => [p.reponse ? 0 : 1, sport && !p.s.sport ? 1 : 0, p.s.rang, p.l.ton === relu?.ton ? 1 : 0, -Math.min(CADENCE.situation, silence(p.l.qui)), empreinte(`${village.graine ?? village.ouvert} ${p.l.id}`)];
  const [{ l, f }] = prets.map((p) => ({ ...p, o: ordre(p) })).sort((a, b) => { const i = a.o.findIndex((x, k) => x !== b.o[k]); return i < 0 ? 0 : a.o[i] - b.o[i]; });
  return ecrire(l, f, jour, c.parler);
}

/** Toutes les lettres vraies ce jour-là, sans regarder celles qu'on a reçues : pour les essais, et pour relire. */
export function possibles({ village, seances, complet, jour, langue }) {
  const c = contexte({ village, seances, complet, jour, langue });
  return LETTRES.filter((l) => c.v.arrivees[l.qui]).map((l) => ({ l, f: fait(l, c) })).filter((x) => x.f).map(({ l, f }) => ecrire(l, f, jour, c.parler));
}

/**
 * Une lettre déjà reçue, relue avec les séances d'aujourd'hui. Une séance supprimée corrige un chiffre, ou retire la lettre : null, sans message.
 * Si la liste des séances n'est pas entière, on ne retire rien : on ne sait pas.
 */
export function encoreVraie(recue, { village, seances, complet, langue }) {
  const l = LETTRE[recue.id];
  if (!l || (!complet && SITUATIONS[l.situation].sport)) return recue;
  const f = fait(l, contexte({ village, seances, complet, jour: recue.jour, relire: true, langue }));
  return f && { ...recue, texte: remplir(parler(langue).lettres[l.id].texte, f.v) };
}

/** Le mot que chacun laisse le jour où il arrive. Gratuit, pour tous. */
export const motsDuJour = ({ evenements }, jour, langue) => evenements.filter((e) => e.type === "habitant" && e.jour === jour).map((e) => ({ id: `mot/${e.id}`, qui: e.id, jour, texte: remplir(parler(langue).arrivee[e.id], {}), regles: regles() }));
