/* Les mots d'un programme et de la comparaison de deux versions (L4 : PLA-01, PLA-05). Les mêmes phrases que le site (js/app/programme.js et
   js/app/comparer.js) ; ce qui change est calculé par core/web/training-block.js et core/web/block-scenario.js. */
import { Format, Sports, WeekPlan, type BlockMeasure, type BlockPreview, type BlockView, type PlanDay, type ScenarioPreview } from "../core";
import { Prevision, type But } from "../core/planning";
import { formatDate, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { dateDe, jourMois, jourNom } from "./prevoir";
import { deNom } from "./progresPhrases";
import { shortSport } from "./repeat";

export const DUREES = [4, 6, 8, 12];
export const MESURES_BUT = ["distance", "duration", "elevation", "sessions"] as const;
export type MesureBut = (typeof MESURES_BUT)[number];
/** Une distance ou un dénivelé ne se demandent que dans un sport qui en a. */
export const mesuresDe = (sport: string): MesureBut[] => { const u = Sports.unitOf(sport); return MESURES_BUT.filter((x) => (x !== "distance" || u === "km" || u === "m") && (x !== "elevation" || u === "km")); };

export const ouvert = (v: BlockView) => v.state === "active" || v.state === "upcoming";
export const lundiSuivant = (today: string) => (WeekPlan.dayIndex(today) === 0 ? today : WeekPlan.addDays(WeekPlan.weekOf(today), 7));
/** « lundi », d'après sa place dans la semaine. */
export const nomJour = (i: number) => jourNom(WeekPlan.addDays("2026-01-05", i));
/** « lundi, mercredi et dimanche » */
export const enListe = (mots: string[]) => (mots.length < 2 ? mots.join("") : t("programme.liste", { debut: mots.slice(0, -1).join(", "), fin: mots[mots.length - 1]! }));

const unite = (metric: MesureBut, v: number) => (metric === "distance" ? Format.distance(v) : metric === "duration" ? Format.duration(v) : metric === "elevation" ? `${Format.number(v)} m` : `${Format.number(v)} ${t("programme.unites.sessions")}`);
/** « 20 km », « 1 h 30 », « 12 séances ». */
export const but = (m: Pick<BlockMeasure, "metric" | "target">) => (m.metric && m.target ? unite(m.metric, m.target) : "");
/** Ce qu'une étape demande ; rien quand elle se coche. */
// i18n-dynamic: "programme.cible."
export const cible = (m: BlockMeasure) => (m.kind === "declared" || !m.metric ? "" : t(`programme.cible.${m.metric}` as MessageKey, { valeur: but(m), de: m.sport ? deNom(shortSport(m.sport)) : "" }).trim());
const quantieme = (k: string) => jourMois(k).startsWith("1er") ? "1er" : formatDate(dateDe(k), { day: "numeric" });
/** Le premier et le dernier jour d'une semaine : « 4 » et « 10 janv. ». */
export function intervalle(lundi: string): { du: string; au: string } {
  const fin = WeekPlan.addDays(lundi, 6);
  return { du: lundi.slice(0, 7) === fin.slice(0, 7) ? quantieme(lundi) : jourMois(lundi, true), au: jourMois(fin, true) };
}
export const nomPropose = (r: { sport: string; date: string; but: But | null }) => (r.but ? t("programme.nomBut", { sport: shortSport(r.sport), but: but(r.but) }) : t("programme.nomDate", { sport: shortSport(r.sport), jour: jourMois(r.date) }));
/** « Muscu, 1 h, Jambes et gainage » : un jour d'un programme ou d'une version. */
export function jourDit(d: PlanDay): string {
  if (!d) return t("programme.repos");
  const m = Prevision.lireMesure(d);
  return [shortSport(d.sport), m.km ? Format.distance(m.km) : "", d.minutes ? Format.duration(d.minutes) : "", m.note].filter(Boolean).join(", ");
}
/** Où en est un programme : « Semaine 3 sur 8 ». */
export const etatDit = (v: BlockView) => (v.state === "removed" ? t("programme.retire", { jour: jourMois(Format.dateKey(v.removed!)) }) : v.state === "finished" ? t("programme.termine", { jour: jourMois(v.end) }) : v.currentIndex >= 0 ? t("programme.ici", { n: v.currentIndex + 1, de: v.weeks.length }) : t("programme.commence", { jour: jourMois(v.start) }));

/** Ce qu'un changement va faire, en une à quatre phrases. */
export function apercu(pv: BlockPreview): string[] {
  const change = pv.weeks.filter((w) => w.changed && w.state !== "closed"), dites = [change.length ? t("programme.changent", { count: change.length, jour: jourMois(change[0]!.week) }) : t("programme.rien")];
  const bouge = pv.milestones.filter((m) => m.before && m.after).length, perdues = pv.exceptions.filter((e) => e.state === "gone").length;
  if (bouge) dites.push(t("programme.etapesChangent", { count: bouge }));
  if (pv.goal?.endsAfter && pv.kind !== "remove") dites.push(t("programme.apresDate"));
  if (perdues) dites.push(t("programme.deplacees", { count: perdues }));
  if (pv.pauses.length) dites.push(t("programme.pauseReste"));
  return dites;
}
/** Ce que le choix d'une version, ou son annulation, va faire. */
export function apercuVersion(pv: ScenarioPreview): string[] {
  const change = pv.weeks.filter((w) => w.applies && w.changed), perdues = pv.exceptions.filter((e) => e.state === "gone").length;
  return [change.length ? t("programme.changent", { count: change.length, jour: jourMois(change[0]!.week) }) : t("programme.rien"), ...(perdues ? [t("comparer.perdues", { count: perdues })] : [])];
}

/* ---------- Les refus : un code des modules communs, une phrase ---------- */
const REFUS: Record<string, string> = { IN_THE_PAST: "DATE", BAD_START: "DATE", OVERLAP: "OCCUPE", LIMIT: "LIMITE", BAD_GOAL: "BUT", TITLE_REQUIRED: "NOM", WEEK_STARTED: "COMMENCEE", BAD_LENGTH: "LONGUEUR", BAD_SHIFT: "LONGUEUR", BAD_MILESTONE: "ETAPE", MILESTONE_LIMIT: "ETAPES", MILESTONE_CLOSED: "ETAPE_FINIE" };
const REFUS_VERSION: Record<string, string> = { WEEK_STARTED: "FINI", UNDO_CLOSED: "FINI", BAD_FROM: "FINI", BAD_START: "DEBUT", LIMIT: "LIMITE", TITLE_REQUIRED: "NOM", BASE_CHANGED: "CHANGE", CHANGED_SINCE: "CHANGE", OUTSIDE_BLOCK: "CHANGE", BLOCK_OVERLAP: "OCCUPE", APPLIED: "CHOISIE", ALREADY_APPLIED: "CHOISIE" };
const DE_LA_QUESTION = new Set(["DATE", "DATE_PROCHE", "SPORT", "OCCUPE"]);
// i18n-dynamic: "programme.erreurs." i18n-dynamic: "comparer.erreurs."
export function refusProgramme(e: unknown): string {
  const code = String((e as Error)?.message ?? ""), propre = code.startsWith("PROGRAMME_") ? code.slice(10) : "";
  return t(`programme.erreurs.${DE_LA_QUESTION.has(propre) ? propre : REFUS[code.replace("TRAINING_BLOCK_", "")] ?? "NON"}` as MessageKey);
}
export const refusVersion = (e: unknown) => t(`comparer.erreurs.${REFUS_VERSION[String((e as Error)?.message ?? "").replace("SCENARIO_", "")] ?? "NON"}` as MessageKey);
