/* Les nombres, les dates et les espaces, en français. Pur. */
import { nombre } from "../economie/regles.mjs";
import { remplir as poser } from "../phrases/choisir.mjs";

export const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const UNITES = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize"];
const DIZAINES = { 2: "vingt", 3: "trente", 4: "quarante", 5: "cinquante", 6: "soixante" };
/** « vingt et une » : tout ce qui se compte ici en lettres est féminin (séances, semaines, fois, sorties). Au-delà de cent, en chiffres. */
export function enLettres(n) {
  if (!Number.isInteger(n) || n < 0) throw new TypeError("un entier attendu");
  if (n === 1) return "une";
  if (n <= 16) return UNITES[n];
  if (n < 20) return `dix-${UNITES[n - 10]}`;
  if (n < 70) { const d = DIZAINES[Math.floor(n / 10)], u = n % 10; return u === 0 ? d : u === 1 ? `${d} et une` : `${d}-${UNITES[u]}`; }
  if (n < 80) return n === 71 ? "soixante et onze" : `soixante-${enLettres(n - 60)}`;
  if (n === 80) return "quatre-vingts";
  if (n < 100) return `quatre-vingt-${enLettres(n - 80)}`;
  return n === 100 ? "cent" : n === 200 ? "deux cents" : enChiffres(n);
}
export const enChiffres = (n, d = 1) => String(Math.round(n * 10 ** d) / 10 ** d).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
export const grand = (t) => t[0].toUpperCase() + t.slice(1);
export const moisDe = (jour) => MOIS[Number(jour.slice(5, 7)) - 1];
/** « 1er mars ». */
export const dateDe = (jour) => `${jour.endsWith("-01") ? "1er" : Number(jour.slice(8))} ${moisDe(jour)}`;
/** « janvier », ou « janvier 2027 » quand on peut hésiter. */
export const depuisMois = (de, jour) => (nombre(jour) - nombre(de) > 300 ? `${moisDe(de)} ${de.slice(0, 4)}` : moisDe(de));
/** « de mars », « d’avril ». */
export const deMois = (m) => (/^[aeiouéâ]/.test(m) ? `d’${m}` : `de ${m}`);
export const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
export const nomDuJour = (jour) => JOURS[(nombre(jour) + 3) % 7];
/** Remplit un texte et pose les espaces qui ne se coupent pas. Une valeur qui manque est une erreur, jamais un trou. */
export function remplir(modele, v) {
  for (const [, nom] of modele.matchAll(/\{(\w+)\}/g)) if (v[nom] === undefined || v[nom] === null) throw new Error(`valeur manquante : ${nom}`);
  return poser(modele, v).replace(/(\d) (?=(?:kg|m|km|h|°C|g)(?!\p{L}))/gu, "$1\u00a0");
}
export const trous = (modele) => [...new Set([...modele.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))];
/** Un tirage rejouable : même texte, même nombre. */
export const empreinte = (t) => { let h = 2166136261; for (const c of String(t)) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
