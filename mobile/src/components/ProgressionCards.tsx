/* Lot D (sport excellence): two answers built on js/core/progression.js, shared with the website's stats page.
   « Ces 4 semaines par rapport aux 4 précédentes » — sessions, active days and declared minutes per discipline (estimates apart);
   « Quelles disciplines progressent ? » — each discipline on the figure it progresses on, with the sessions behind each value.
   Plain cards and text: the final visual treatment belongs to the UX pass (docs/SPORT_EXCELLENCE.md § interface). */
import { useMemo } from "react";
import { View } from "react-native";
import { Format, Progression, Sports, type ProgressionItem } from "../core";
import type { TrainingLog } from "../core/types";
import { formatNumber, getLocale, hasMessage, t, useLocale } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { space } from "../theme/tokens";
import { Card } from "./Card";
import { T } from "./Text";

/* C2 — the shared module (src/core/web/progression.js) writes its closed vocabulary in French: measure labels, direction words,
   reasons why a session is set aside. French shows the module's words unchanged; English and German rebuild them here. */
const FIGURE_LABELS: Record<string, string> = { "Allure": "pace", "Vitesse moyenne": "speed", "Allure aux 100 m": "swimPace", "Meilleure cotation réussie": "grade", "Durée": "duration", "Dénivelé positif": "elevation" };
/** A measure label of the module (« Allure », « Développé couché · meilleure série »…) in the app language. */
export function progressionLabel(label: string): string {
  if (getLocale() === "fr") return label;
  // i18n-dynamic: "progress.figure."
  const id = FIGURE_LABELS[label];
  if (id) return t(`progress.figure.${id}` as MessageKey);
  const m = /^(.*) · (meilleure série|volume|répétitions)$/.exec(label);
  if (m) return t(m[2] === "meilleure série" ? "progress.figure.topSet" : m[2] === "volume" ? "progress.figure.volume" : "progress.figure.reps", { name: m[1] });
  return label;
}
/** « en progrès », « en retrait », « stable » in the app language (empty for a neutral measure). */
export function directionText(direction: ProgressionItem["direction"] | undefined): string {
  if (!direction) return "";
  const fr = Progression.DIRECTION_TEXT[direction] || "";
  if (getLocale() === "fr" || !fr) return fr;
  // i18n-dynamic: "progress.direction."
  return hasMessage(`progress.direction.${direction}`) ? t(`progress.direction.${direction}` as MessageKey) : fr;
}
/** Why a session is set aside (« autre parcours »…), from the module's reason id. */
export function reasonText(reason: string): string {
  const fr = Progression.REASONS[reason] || reason;
  if (getLocale() === "fr") return fr;
  // i18n-dynamic: "progress.reason."
  return hasMessage(`progress.reason.${reason}`) ? t(`progress.reason.${reason}` as MessageKey) : fr;
}
/** Progression.formatValue with local digits and words (« 5:12 /km », « 12 reps »). */
export function formatProgressionValue(item: Partial<ProgressionItem> & { unit: string }, which: "current" | "previous" = "current"): string {
  if (getLocale() === "fr") return Progression.formatValue(item, which);
  const v = item[which];
  if (v === null || v === undefined) return "—";
  const display = item[`${which}Display` as "currentDisplay"];
  if (display) return display;
  if (item.unit === "min/km" || item.unit === "min/100 m") {
    const total = Math.round(v * 60);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")} ${item.unit === "min/km" ? "/km" : "/100 m"}`;
  }
  const digits = item.unit === "km/h" ? 1 : Number.isInteger(v) ? 0 : 1;
  const unit = item.unit === "rép." ? t("progress.figure.repsUnit") : item.unit;
  return `${formatNumber(Number(v), digits)}${unit ? ` ${unit}` : ""}`;
}

export function PeriodsCard({ logs, now = new Date() }: { logs: TrainingLog[]; now?: Date }) {
  useLocale();
  const p = useMemo(() => Progression.periods(logs, { now, days: 28 }), [logs]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p.current.sessions) return null;
  const fmt = (x: { sessions: number; minutes: number; distanceKm: number } | null) => (x ? `${x.sessions} · ${x.minutes ? Format.duration(x.minutes) : t("progress.periods.noDuration")}${x.distanceKm ? ` · ${Format.distance(x.distanceKm)}` : ""}` : "—");
  return <Card style={{ gap: space.s2 }} testID="progression-periods">
    <T variant="bodyStrong">{t("progress.periods.title")}</T>
    <T variant="small">{p.delta
      ? t("progress.periods.delta", { count: p.current.activeDays, previous: p.previous.activeDays, minutes: Format.duration(p.current.minutes), previousMinutes: Format.duration(p.previous.minutes) })
      : t("progress.periods.noComparison", { count: p.current.sessions })}</T>
    {p.sports.slice(0, 6).map((x) => <View key={x.sport} style={{ gap: 2 }}>
      <T variant="caption" tone="muted">{Sports.label(x.sport)}</T>
      <T variant="small">{t("progress.periods.versus", { current: fmt(x.current), previous: fmt(x.previous) })}</T>
    </View>)}
    <T variant="caption" tone="faint">{t("progress.periods.declared")}{p.current.unmeasuredSessions ? ` ${t("progress.periods.unmeasured", { count: p.current.unmeasuredSessions, minutes: Format.duration(p.current.estimatedMinutes) })}` : ""}</T>
  </Card>;
}

export function DisciplinesCard({ logs, now = new Date() }: { logs: TrainingLog[]; now?: Date }) {
  useLocale();
  const rows = useMemo(() => Progression.disciplines(logs, { now, weeks: 12 }).filter((r) => r.trend), [logs]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!rows.length) return null;
  const value = (tr: NonNullable<(typeof rows)[number]["trend"]>, which: "before" | "after") => formatProgressionValue({ unit: tr.unit, current: tr[which], currentDisplay: tr[`${which}Display`] });
  const better = rows.filter((r) => r.trend?.enough && r.trend.direction === "better");
  return <Card style={{ gap: space.s2 }} testID="progression-disciplines">
    <T variant="bodyStrong">{t("progress.disciplines.title")}</T>
    <T variant="small">{!rows.some((r) => r.trend?.enough) ? t("progress.disciplines.notEnough") : better.length ? t("progress.disciplines.better", { count: better.length, sports: better.map((r) => Sports.label(r.sport)).join(", ") }) : t("progress.disciplines.stable")}</T>
    {rows.slice(0, 6).map((r) => <View key={r.sport} style={{ gap: 2 }}>
      <T variant="caption" tone="muted">{Sports.label(r.sport)} · {progressionLabel(r.trend!.label)}</T>
      <T variant="small">{r.trend!.enough ? `${value(r.trend!, "before")} → ${value(r.trend!, "after")} · ${directionText(r.trend!.direction)}` : t("progress.disciplines.measured", { count: r.trend!.sessions || 0 })}</T>
    </View>)}
    <T variant="caption" tone="faint">{t("progress.disciplines.footer")}</T>
  </Card>;
}
