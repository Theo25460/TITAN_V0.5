/* Les nombres et les dates en anglais britannique. Pur. */
import { nombre } from "../../../economie/regles.mjs";

export const MOIS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const JOURS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const UNITES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const DIZAINES = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
/** « twenty-one ». Au-delà de cent, en chiffres, comme en français. */
export function enLettres(n) {
  if (!Number.isInteger(n) || n < 0) throw new TypeError("un entier attendu");
  if (n < 20) return UNITES[n];
  if (n < 100) return DIZAINES[Math.floor(n / 10)] + (n % 10 ? `-${UNITES[n % 10]}` : "");
  return n === 100 ? "a hundred" : n === 200 ? "two hundred" : enChiffres(n);
}
/** « 1,200 », « 12.4 ». */
export const enChiffres = (n, d = 1) => { const [a, b] = String(Math.round(n * 10 ** d) / 10 ** d).split("."); return a.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (b ? `.${b}` : ""); };
export const grand = (t) => t[0].toUpperCase() + t.slice(1);
export const moisDe = (jour) => MOIS[Number(jour.slice(5, 7)) - 1];
/** « 5 March » : la phrase dit « on 5 March », « since 5 March ». */
export const dateDe = (jour) => `${Number(jour.slice(8))} ${moisDe(jour)}`;
export const depuisMois = (de, jour) => (nombre(jour) - nombre(de) > 300 ? `${moisDe(de)} ${de.slice(0, 4)}` : moisDe(de));
export const nomDuJour = (jour) => JOURS[(nombre(jour) + 3) % 7];
/** « the 1st », « the 22nd ». */
export const rang = (n) => `${n}${n > 10 && n < 14 ? "th" : { 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"}`;
/** « a 12 km run », mais « an 8 km run », « an 18 km run ». valeur : le nombre écrit, tel qu'on le lit. */
export const un = (valeur) => `${/^(?:8|1[18](?![\d,]))/.test(valeur) ? "an" : "a"} ${valeur}`;
