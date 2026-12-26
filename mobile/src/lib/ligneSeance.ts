/* Une séance en une rangée : son jour, sa durée, sa mesure principale et la seconde (PRO-36). Les mesures sont celles du résultat
   (core/moment.ts) ; ici, seulement ce qui tient à droite d'un nom. */
import { Format, Progress, Sports } from "../core";
import { measuresOf } from "../core/moment";
import { climbLabel, exerciseKey as sansAccent, exerciseLabel } from "../core/session";
import type { TrainingLog } from "../core/types";
import { formatDate, getLocale, t } from "../i18n";
import { ecrireValeur } from "./progresPhrases";
import { nomSeance } from "./structure";

const majuscule = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

/** « Aujourd’hui », « Hier », puis « Mardi 3 » : le mois est déjà le titre de la liste. */
export function jourSeance(iso: string | Date, maintenant = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return t("progres.sansDate");
  const recul = Math.round((Format.startOfDay(maintenant).getTime() - Format.startOfDay(d).getTime()) / 86_400_000);
  if (recul === 0) return t("progres.jourAujourdhui");
  return recul === 1 ? t("progres.jourHier") : majuscule(formatDate(d, { weekday: "long", day: "numeric" })).replace(/ 1$/, getLocale() === "fr" ? " 1er" : " 1");
}

export function mesureSeance(log: TrainingLog): { valeur: string; sous?: string; duree: string } {
  const m = new Map(measuresOf(log)), { minutes, estimated } = Progress.minutesOf(log);
  const duree = minutes ? (estimated ? t("session.row.estimated", { duration: Format.duration(minutes) }) : Format.duration(minutes)) : "";
  const series = Number(m.get("sets")?.replace(/\D/g, "")) || 0;
  const sousSeries = series ? t("progres.series", { count: series }) : undefined;
  if (m.has("distance")) return { valeur: m.get("distance")!, sous: m.get("pace") ?? m.get("speed"), duree };
  if (m.has("volume")) return { valeur: m.get("volume")!, sous: sousSeries, duree };
  if (m.has("reps")) return { valeur: ecrireValeur("reps", (log.details.exercises ?? []).reduce((n, e) => n + (Number(e.totalReps) || 0), 0)), sous: sousSeries, duree };
  if (m.has("best")) { const reussies = parseInt(m.get("successes") ?? "", 10); return { valeur: m.get("best")!, sous: reussies > 0 ? t("progres.reussite", { count: reussies }) : undefined, duree }; }
  if (m.has("jumps")) return { valeur: t("session.row.jumps", { count: Number(log.val) }), duree };
  if (m.has("exercises")) return { valeur: t("session.row.exercises", { count: Number(m.get("exercises")!.replace(/\D/g, "")) }), sous: sousSeries, duree };
  // La durée est la mesure : elle ne se répète pas à gauche.
  return duree ? { valeur: duree, duree: "" } : { valeur: m.get("value") ?? "", duree: "" };
}

/** Ce qu'une recherche regarde : le sport, les exercices, la note, le lieu, la cotation. Sans accent ni majuscule, dans la langue
    de l'écran comme dans celle du carnet. */
export function correspond(log: TrainingLog, cherche: string): boolean {
  const mots = sansAccent(cherche).split(/\s+/).filter(Boolean);
  if (!mots.length) return true;
  const d = log.details ?? {}, x = d.extras ?? {};
  const texte = sansAccent([nomSeance(log), ...(d.exercises ?? []).flatMap((e) => (e?.name ? [e.name, exerciseLabel(e.name)] : [])), d.note, x.max_done, ...[x.location, x.climbing_discipline].flatMap((v) => (typeof v === "string" ? [v, climbLabel(v)] : []))].filter((v) => typeof v === "string").join(" "));
  return mots.every((mot) => texte.includes(mot));
}
