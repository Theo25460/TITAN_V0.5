/* Les nombres et les dates en allemand. Pur. */
import { nombre } from "../../../economie/regles.mjs";

export const MOIS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
export const JOURS = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
const UNITES = ["null", "eine", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf", "dreizehn", "vierzehn", "fünfzehn", "sechzehn", "siebzehn", "achtzehn", "neunzehn"];
const DIZAINES = ["", "", "zwanzig", "dreißig", "vierzig", "fünfzig", "sechzig", "siebzig", "achtzig", "neunzig"];
/** « einundzwanzig ». Seul, un se dit « eine » : on compte des Einheiten, des Wochen. Au-delà de cent, en chiffres, comme en français. */
export function enLettres(n) {
  if (!Number.isInteger(n) || n < 0) throw new TypeError("un entier attendu");
  if (n < 20) return UNITES[n];
  if (n < 100) return `${n % 10 ? `${n % 10 === 1 ? "ein" : UNITES[n % 10]}und` : ""}${DIZAINES[Math.floor(n / 10)]}`;
  return n === 100 ? "hundert" : n === 200 ? "zweihundert" : enChiffres(n);
}
/** « 1.200 », « 12,4 ». */
export const enChiffres = (n, d = 1) => { const [a, b] = String(Math.round(n * 10 ** d) / 10 ** d).split("."); return a.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (b ? `,${b}` : ""); };
export const grand = (t) => t[0].toUpperCase() + t.slice(1);
export const moisDe = (jour) => MOIS[Number(jour.slice(5, 7)) - 1];
/** « 5. März » : la phrase dit « am 5. März », « seit dem 5. März ». */
export const dateDe = (jour) => `${Number(jour.slice(8))}. ${moisDe(jour)}`;
export const depuisMois = (de, jour) => (nombre(jour) - nombre(de) > 300 ? `${moisDe(de)} ${de.slice(0, 4)}` : moisDe(de));
export const nomDuJour = (jour) => JOURS[(nombre(jour) + 3) % 7];
