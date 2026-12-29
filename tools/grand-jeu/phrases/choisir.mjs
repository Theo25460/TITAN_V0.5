/* Ce que dit un habitant quand on le touche. Une fonction pure : même entrée, même phrase. Elle ne lit ni l'horloge, ni le stockage, ni le
   réseau, et n'écrit nulle part. Voir README.md pour l'appel, faits.mjs pour ce qui a le droit d'être dit. */
import { faits } from "./faits.mjs";
import { SITUATIONS, SITUATION } from "./situations.mjs";
import { VOIX, COMMUN } from "./voix/index.mjs";

export const MEMOIRE = 40; // assez pour faire le tour du village sans réentendre une phrase
const empreinte = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
/** Une phrase s'écrit "texte", ou ["texte", "condition", …] quand elle demande plus que sa situation. */
export const lire = (p) => (Array.isArray(p) ? { modele: p[0], si: p.slice(1) } : { modele: p, si: [] });
const TROUS = /\{(\w+)\}/g;
/** L'espace qui ne se coupe pas : « 12 km », « 5 h 40 », « Impressionnante ! ». */
const insecable = (t) => t.replace(/(\d) (?=[\dhkm]|minutes)/g, "$1\u00a0").replace(/(h) (?=\d)/g, "$1\u00a0").replace(/ (?=[!?:»])/g, "\u00a0").replace(/« /g, "«\u00a0");
export const remplir = (modele, f) => insecable(modele.replace(TROUS, (_, nom) => f[nom]));

/** Toutes les phrases vraies pour cet habitant, à cet instant. Une phrase dont une valeur manque n'y est pas. */
export function possibles(habitant, f, voix = VOIX) {
  const v = voix[habitant] || COMMUN, liste = dansLaVoix(v, f);
  // Une voix toute neuve n'a que quelques phrases : le fonds commun complète.
  return liste.length > 1 || v === COMMUN ? liste : [...liste, ...dansLaVoix(COMMUN, f)];
}
function dansLaVoix(v, f) {
  const liste = [];
  for (const s of SITUATIONS) {
    const phrases = v.phrases[s.id];
    if (!phrases?.length || !s.vraie(f)) continue;
    for (const p of phrases) {
      const { modele, si } = lire(p);
      if (si.every((c) => f[c]) && [...modele.matchAll(TROUS)].every(([, nom]) => f[nom])) liste.push({ id: `${v.id}/${s.id}/${empreinte(modele).toString(36)}`, situation: s.id, rang: s.rang, modele });
    }
  }
  return liste;
}

/**
 * @param {object} entree
 * @param {string} entree.habitant « joren », « lison »… Un habitant sans voix à lui parle avec voix/commun.mjs.
 * @param {object|null} [entree.derniere] La dernière séance, lue par depuis-titan.mjs ; null s'il n'y en a pas.
 * @param {object[]} [entree.historique] Les séances d'avant, les plus récentes, sans trou.
 * @param {boolean} [entree.complet] Vrai seulement si l'historique contient tout le journal.
 * @param {string} entree.jour Le jour de la personne : « 2026-12-29 ».
 * @param {string[]} [entree.dites] Les « id » déjà rendus, du plus ancien au plus récent.
 * @returns {{id: string, situation: string, texte: string}}
 */
export function phrase({ habitant, derniere = null, historique = [], complet = false, jour, dites = [], voix = VOIX }) {
  const f = faits({ derniere, historique, complet, jour }), toutes = possibles(habitant, f, voix), recentes = dites.slice(-MEMOIRE);
  let reste = toutes.filter((p) => !recentes.includes(p.id));
  if (!reste.length) { // tout a été dit : la plus ancienne revient, jamais celle qu'on vient d'entendre
    const vieille = [...toutes].sort((a, b) => recentes.lastIndexOf(a.id) - recentes.lastIndexOf(b.id))[0];
    reste = [vieille];
  } else { // deux voisins ne commentent pas la même chose l'un après l'autre
    const sujet = String(recentes.at(-1) || "").split("/")[1], autres = reste.filter((p) => p.situation !== sujet || SITUATION[sujet].rang >= 4);
    if (autres.length) reste = autres;
    const rang = Math.min(...reste.map((p) => p.rang));
    reste = reste.filter((p) => p.rang === rang);
  }
  const p = reste[empreinte([habitant, jour, f.seance?.id || "", recentes.at(-1) || "", recentes.length].join("|")) % reste.length];
  return { id: p.id, situation: p.situation, texte: remplir(p.modele, f) };
}
