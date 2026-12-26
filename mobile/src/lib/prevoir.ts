/* Prévoir une séance (L4 : PLA-02, PLA-06) : les mesures proposées, les mots, ce qui est refusé. Les mêmes choix que le site
   (js/app/prevoir-seance.js) ; ce qui s'écrit dans le planning est décidé par core/planning.ts. */
import { Format, Progress, Sports, Structure } from "../core";
import type { Mesure } from "../core/planning";
import type { TrainingLog } from "../core/types";
import { formatDate, getLocale, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { deNom, minuscule } from "./progresPhrases";
import { shortSport } from "./repeat";

type Seance = Mesure & { sport: string };
export const dateDe = (jour: string) => new Date(`${jour}T12:00:00`);
export const connu = (sport: string | null | undefined): sport is string => Boolean(sport && Sports.conf(sport));

/* ---------- Les jours ---------- */
/** « vendredi 25 décembre » ; « vendredi 1er janvier ». */
export const jourLong = (jour: string) => { const dit = formatDate(dateDe(jour), { weekday: "long", day: "numeric", month: "long" }); return getLocale() === "fr" ? dit.replace(/ 1 /, " 1er ") : dit; };
/** « 7 février », « 1er janvier » ; `court` : « 7 févr. ». */
export const jourMois = (jour: string, court = false) => { const dit = formatDate(dateDe(jour), { day: "numeric", month: court ? "short" : "long" }); return getLocale() === "fr" ? dit.replace(/^1 /, "1er ") : dit; };
/** « vendredi » */
export const jourNom = (jour: string) => formatDate(dateDe(jour), { weekday: "long" });
export const majuscule = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

/* ---------- Les mots ---------- */
/** « 8 km » ou « 45 min » ; vide sans mesure. */
export const mesureDite = (p: { minutes: number | null; km: number | null }) => (p.km ? Format.distance(p.km) : p.minutes ? Format.duration(p.minutes) : "");
export const nomPrevue = (p: Seance) => p.note || Sports.label(p.sport);
/** « course à pied », ou le nom que la personne a donné, dans une phrase. */
export const nomDansPhrase = (p: Seance) => p.note || minuscule(Sports.label(p.sport));
export const detailPrevue = (p: Seance) => [mesureDite(p), p.note ? minuscule(Sports.label(p.sport)) : ""].filter(Boolean).join(", ");
/** Le bouton dit ce qu'il fait : « Prévoir 45 min de course ». */
export function phrasePoser(v: { sport: string; minutes: number | null; km: number | null }): string {
  if (!connu(v.sport)) return t("planning.prevoirSeance");
  const mesure = mesureDite(v);
  return mesure ? t("planning.prevoirQuoi", { mesure, de: deNom(shortSport(v.sport)) }) : t("planning.prevoirSport", { sport: shortSport(v.sport) });
}

/* ---------- Les mesures proposées ---------- */
export type Choix = { minutes: number | null; km: number | null; libelle: string; habitude: boolean };
const DUREES = [15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300, 360], KMS = [3, 5, 8, 10, 15, 20, 30, 40, 50, 60, 80, 100, 120, 150, 200];
const AU_DEPART: Record<string, number> = { running: 8, trail: 10, walking: 5, hiking: 10, cycling: 30, gravel: 30, mountain_bike: 20 };
const proche = (liste: number[], v: number) => liste.reduce((b, x, i) => (Math.abs(x - v) < Math.abs(liste[b]! - v) ? i : b), 0);
const milieu = (liste: number[]) => (liste.length ? [...liste].sort((a, b) => a - b)[Math.floor(liste.length / 2)]! : 0);
const entre = (i: number, a: number, b: number) => Math.min(b, Math.max(a, i));

/** Trois durées autour de celle d'habitude ; deux distances pour un sport qui se compte en kilomètres. */
export function mesures(sport: string, logs: TrainingLog[] = []): Choix[] {
  const siennes = Structure.duSport(logs, sport).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 8);
  const temps = siennes.map((l) => Progress.minutesOf(l)).filter((m) => m.minutes && !m.estimated).map((m) => m.minutes);
  const i = entre(proche(DUREES, milieu(temps) || 45), 1, DUREES.length - 2);
  const liste = [i - 1, i, i + 1].map((k): Choix => ({ minutes: DUREES[k]!, km: null, libelle: Format.duration(DUREES[k]!), habitude: k === i }));
  if (Sports.unitOf(sport) !== "km") return liste;
  const j = entre(proche(KMS, milieu(siennes.map((l) => (l.unit === "km" ? Number(l.val) : 0)).filter((v) => v > 0)) || AU_DEPART[sport] || 10), 0, KMS.length - 2);
  return [...liste, ...[j, j + 1].map((k): Choix => ({ minutes: null, km: KMS[k]!, libelle: Format.distance(KMS[k]!), habitude: false }))];
}
export const habituelle = (liste: Choix[]) => liste.find((m) => m.habitude) ?? liste[0]!;

/** Sept sports, celui qui est choisi compris ; la huitième case ouvre tous les autres. */
export function septSports(choisi: string, { logs = [], favoris = [] }: { logs?: TrainingLog[]; favoris?: string[] }): string[] {
  const recents = [...logs].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).map((l) => l.sport);
  const huit = [...new Set([...favoris, ...recents, ...Sports.POPULAR])].filter(connu);
  return (choisi && !huit.slice(0, 7).includes(choisi) ? [choisi, ...huit] : huit).slice(0, 7);
}

/* ---------- La réponse en cours ---------- */
export type Reponse = { jour: string; sport: string; minutes: number | null; km: number | null; note: string; chaque: boolean; /** La mesure est écrite à la main. */ autre: boolean };

/** Ce que la feuille montre au départ : la séance prévue qu'on change (ou le modèle qu'on prévoit), sinon la dernière habitude. */
export function depart({ jour, prevue = null, sport = "", logs = [], favoris = [], chaque = false }: { jour: string; prevue?: Seance | null; sport?: string; logs?: TrainingLog[]; favoris?: string[]; chaque?: boolean }): Reponse {
  const voulu = prevue?.sport || sport, choisi = connu(voulu) ? voulu : septSports("", { logs, favoris })[0] ?? "";
  const v: Reponse = { jour, sport: choisi, minutes: prevue?.minutes ?? null, km: prevue?.km ?? null, note: prevue?.note ?? "", chaque, autre: false };
  const liste = connu(choisi) ? mesures(choisi, logs) : [];
  if (!prevue && liste.length) return { ...v, minutes: habituelle(liste).minutes, km: null };
  if ((v.minutes || v.km) && !liste.some((m) => m.minutes === v.minutes && m.km === v.km)) return { ...v, autre: true };
  return v;
}

export type Champ = "sport" | "minutes" | "km" | "jour";
/** Le premier refus, et le champ qu'il concerne. `today` vide : le jour est fixé ailleurs (un programme). */
export function verifier(v: { sport: string; minutes: number | null; km: number | null; jour: string; autre: boolean }, today: string): { champ: Champ; phrase: string } | null {
  // i18n-dynamic: "planning.erreurs."
  const non = (champ: Champ, cle: string) => ({ champ, phrase: t(`planning.erreurs.${cle}` as MessageKey) });
  if (!connu(v.sport)) return non("sport", "sport");
  if (v.autre && v.minutes !== null && !(v.minutes >= 5 && v.minutes <= 600)) return non("minutes", "minutes");
  if (v.autre && v.km !== null && !(v.km >= 0.1 && v.km <= 999)) return non("km", "distance");
  return !today || (/^\d{4}-\d{2}-\d{2}$/.test(v.jour) && v.jour >= today) ? null : non("jour", "jour");
}
