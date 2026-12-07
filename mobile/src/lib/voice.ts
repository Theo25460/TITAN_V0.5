/* TITAN's voice on the QG (immersion): one short line, direct and warm, that speaks of the player's own journey. Pure and deterministic.
   Rules of the house: it states what is true (a beacon is ready, the week is held), it never scolds, never counts missed days, never
   asks the player to come back, and never promises a reward that is not confirmed by the server. */
import { t } from "../i18n";

export type VoiceContext = {
  hour: number;
  /** Day of the year, to vary the quiet lines without randomness. */
  dayOfYear: number;
  sessions: number;
  sessionsToday: number;
  weekDays: number;
  weekTarget: number;
  chapterReady: boolean;
  worldName: string | null;
  stepsRatio: number | null;
  /** Whole days since the last visit, or null when unknown. */
  daysAway: number | null;
};

const pick = <T,>(list: readonly T[], day: number) => list[Math.abs(day) % list.length]!;

export function voiceLine(c: VoiceContext): string {
  if (c.sessions === 0) return t("live.qg.first");
  if (c.sessionsToday > 0) return pick([t("live.qg.today1"), t("live.qg.today2"), t("live.qg.today3")], c.dayOfYear);
  if (c.chapterReady) return c.worldName ? t("live.qg.chapterWorld", { world: c.worldName }) : t("live.qg.chapter");
  if (c.daysAway !== null && c.daysAway >= 3) return c.worldName ? t("live.qg.backWorld", { world: c.worldName }) : t("live.qg.back");
  if (c.weekTarget > 0 && c.weekDays >= c.weekTarget) return t("live.qg.weekHeld");
  if (c.stepsRatio !== null && c.stepsRatio >= 1) return t("live.qg.steps");
  if (c.hour < 5) return t("live.qg.late");
  if (c.hour < 12) return pick([t("live.qg.morning1"), t("live.qg.morning2"), t("live.qg.morning3")], c.dayOfYear);
  if (c.hour < 18) return pick([t("live.qg.afternoon1"), t("live.qg.afternoon2"), t("live.qg.afternoon3")], c.dayOfYear);
  return pick([t("live.qg.evening1"), t("live.qg.evening2"), t("live.qg.evening3")], c.dayOfYear);
}

export const dayOfYear = (d: Date) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 86_400_000);
