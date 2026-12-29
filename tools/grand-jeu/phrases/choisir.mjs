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

/** Le texte d'une phrase déjà choisie, dans une autre langue. Une traduction ou une valeur qui manque arrête tout : jamais du français en silence. */
export function traduire(langue, { habitant, situation, i }, f) {
  const modele = langue?.textes?.[habitant]?.[situation]?.[i], v = modele && langue.valeurs(f);
  if (!modele) throw new TypeError(`sans traduction (${langue?.code || langue}) : ${habitant}/${situation}/${i}`);
  return langue.finir(modele.replace(TROUS, (_, nom) => { if (!v[nom]) throw new TypeError(`valeur manquante (${langue.code}) : ${nom}`); return v[nom]; }));
}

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
    for (const [i, p] of phrases.entries()) {
      const { modele, si } = lire(p);
      if (si.every((c) => f[c]) && [...modele.matchAll(TROUS)].every(([, nom]) => f[nom])) liste.push({ id: `${v.id}/${s.id}/${empreinte(modele).toString(36)}`, situation: s.id, rang: s.rang, modele, habitant: v.id, i });
    }
  }
  return liste;
}

/** De quoi parle une phrase déjà dite : « km », « duree », « quand »… Deux phrases de suite ne citent pas le même chiffre ni le même jour. */
const reperes = (modele) => new Set([...[...modele.matchAll(TROUS)].map(([, nom]) => ({ minutes: "duree", deQuand: "quand" })[nom] || nom), ...(/\d km|ilom/.test(modele) ? ["km"] : [])]);
function modeleDe(id, voix) {
  const [v, s, h] = String(id || "").split("/");
  return ((v === COMMUN.id ? COMMUN : voix[v])?.phrases[s] || []).map((p) => lire(p).modele).find((m) => empreinte(m).toString(36) === h) || "";
}
/** Une préférence : elle s'efface si elle ne laisse plus rien à dire. */
const garder = (liste, test) => { const reste = liste.filter(test); return reste.length ? reste : liste; };

/**
 * @param {object} entree
 * @param {string} entree.habitant « joren », « lison »… Un habitant sans voix à lui parle avec voix/commun.mjs.
 * @param {object|null} [entree.derniere] La dernière séance, lue par depuis-titan.mjs ; null s'il n'y en a pas.
 * @param {object[]} [entree.historique] Les séances d'avant, les plus récentes, sans trou.
 * @param {boolean} [entree.complet] Vrai seulement si l'historique contient tout le journal.
 * @param {string} entree.jour Le jour de la personne : « 2026-12-29 ».
 * @param {string[]} [entree.dites] Les « id » déjà rendus, du plus ancien au plus récent. UNE liste pour tout le village, pas une par habitant.
 * @param {object|null} [entree.langue] Le paquet langues/en/index.mjs ou langues/de/index.mjs ; rien pour le français. Ne change que le texte, jamais l'identifiant.
 * @returns {{id: string, situation: string, texte: string}}
 */
export function phrase({ habitant, derniere = null, historique = [], complet = false, jour, dites = [], voix = VOIX, langue = null }) {
  const f = faits({ derniere, historique, complet, jour }), recentes = dites.slice(-MEMOIRE), avant = recentes.at(-1) || "", sujet = avant.split("/")[1];
  const cites = reperes(modeleDe(avant, voix)), tirage = (n, ...sel) => empreinte([habitant, jour, f.seance?.id || "", avant, recentes.length, ...sel].join("|")) % n;
  const rare = (p) => SITUATION[p.situation].rare, permis = !recentes.some((id) => SITUATION[id.split("/")[1]]?.rare) && tirage(4, "rare") === 0;
  let reste = garder(possibles(habitant, f, voix), (p) => p.id !== avant);
  reste = garder(reste, (p) => ![...reperes(p.modele)].some((r) => cites.has(r)));
  reste = garder(reste, (p) => permis || !rare(p));
  const neuves = reste.filter((p) => !recentes.includes(p.id));
  if (!neuves.length) reste = [[...reste].sort((a, b) => recentes.lastIndexOf(a.id) - recentes.lastIndexOf(b.id))[0]]; // tout a été dit : la plus ancienne revient
  else { // deux voisins ne commentent pas la même chose l'un après l'autre
    reste = garder(neuves, (p) => p.situation !== sujet || SITUATION[sujet].rang >= 4);
    const rang = Math.min(...reste.map((p) => p.rang));
    reste = reste.filter((p) => p.rang === rang);
  }
  const p = reste[tirage(reste.length)];
  return { id: p.id, situation: p.situation, texte: langue ? traduire(langue, p, f) : remplir(p.modele, f) };
}
