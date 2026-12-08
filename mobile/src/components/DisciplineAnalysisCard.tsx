/* V1.7.5 — Analyse avancée par discipline on Android (Progrès › Tendances), the same three depth views as the website's Progrès ›
   Semaine: endurance on a comparable route and distance, force per exercise and variant, escalade per grade scale. Each metric shows
   its value beside the reference (the period before, a V1.7.4 training block or one session), its coverage, and on demand its
   rule, its source and its sessions (each opens its sheet). A missing value stays « — », a session without it stays « non mesurée »:
   nothing is interpolated. The plain-text reading comes from the shared module (src/core/web/discipline-analysis.js). */
import { useMemo, useState } from "react";
import { View } from "react-native";
import { DisciplineAnalysis, Sports, type AnalysisDiscipline, type AnalysisReference, type AnalysisRow, type AnalysisSide } from "../core";
import type { TrainingLog } from "../core/types";
import { formatDate, formatNumber, getLocale, t, useLocale } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { space } from "../theme/tokens";
import { Button } from "./Button";
import { Card } from "./Card";
import { Chip } from "./Chip";
import { Tap } from "./Pressable";
import { Segmented } from "./Segmented";
import { T } from "./Text";

export type AnalysisBlock = { id: string; title: string; start: string; end: string };
const dir = (d: string) => (d === "better" || d === "worse" || d === "stable" ? t(`progress.direction.${d}`) : "");

/* C2 — the metric names of the shared module (src/core/web/discipline-analysis.js) are a closed list: English and German show
   them from the catalogue, French keeps the module's words. Rules, sources, readings and limits stay the module's French. */
const ROW_LABELS: Record<string, string> = {
  "Sorties comparables": "outings", "Distance (médiane)": "distance", "Allure (médiane)": "pace", "Vitesse moyenne (médiane)": "speed", "Meilleure allure": "bestPace",
  "Meilleure vitesse moyenne": "bestSpeed", "Tenue de l’effort": "hold", "Écart entre kilomètres": "regularity", "Dénivelé positif par km (médiane)": "elevation",
  "Fréquence cardiaque moyenne (médiane)": "avgHr", "Séances avec cet exercice": "exerciseSessions", "Série de référence": "referenceSet",
  "Meilleure série par séance (médiane)": "topSet", "Volume par séance (médiane)": "volume", "Meilleure série (répétitions)": "bestSetReps",
  "Séries par séance (médiane)": "sets", "Répétitions par séance (médiane)": "reps", "RIR (médiane)": "rir", "Séances": "sessions", "Essais": "attempts",
  "Réussites": "successes", "Taux de réussite": "successRate", "Flashs": "flashes", "Meilleure réussite": "bestDone", "Meilleure tentative": "bestTried",
};
// i18n-dynamic: "progress.analysis.row."
const rowLabel = (label: string) => (getLocale() === "fr" || !ROW_LABELS[label] ? label : t(`progress.analysis.row.${ROW_LABELS[label]}` as MessageKey));

/** A figure the module wrote in French: as-is in French; in English and German the session count and « non mesurée » come from the
    catalogue, and French numbers (« 1 234,5 ») take the language's separators. Units (km, min, kg, %) are the same in the three languages. */
export function localDisplay(display: string): string {
  if (getLocale() === "fr") return display;
  const count = /^(\d+) séances?$/.exec(display);
  if (count) return t("common.sessions", { count: Number(count[1]) });
  if (display === "non mesurée") return t("progress.analysis.unmeasured");
  return display.replace(/\d{1,3}(?:[\u202f\u00a0 ]\d{3})+(?:,\d+)?|\d+,\d+/g, (n) => {
    const [int, dec = ""] = n.split(",");
    return formatNumber(Number(`${int!.replace(/[\u202f\u00a0 ]/g, "")}.${dec || "0"}`), dec.length);
  });
}

function side(s: AnalysisSide | null) {
  if (!s) return "—";
  return t("progress.analysis.side", { value: localDisplay(s.display), measured: s.measured, count: s.total });
}

function Row({ r, reference, rules, onOpen, label }: { r: AnalysisRow; reference: boolean; rules: boolean; onOpen: (id: string) => void; label: (id: string) => string }) {
  const verdict = dir(r.direction) || (r.reason === "short" ? t("progress.analysis.noVerdict") : "");
  return (
    <View style={{ gap: 2 }} testID={`analysis-row-${r.id}`} accessibilityLabel={`${t("progress.analysis.rowA11y", { label: rowLabel(r.label), value: localDisplay(r.current.display) })}${reference && r.reference ? `, ${t("progress.analysis.reference", { value: localDisplay(r.reference.display) })}` : ""}${verdict ? `, ${verdict}` : ""}`}>
      <T variant="caption" tone="muted">{rowLabel(r.label)}</T>
      <T variant="small" testID={`analysis-value-${r.id}`}>{side(r.current)}{reference ? ` · ${t("progress.analysis.reference", { value: side(r.reference) })}` : ""}{verdict ? ` · ${verdict}` : ""}</T>
      {r.current.missing ? <T variant="caption" tone="faint">{r.current.missing}</T> : null}
      {rules ? <View style={{ gap: 2 }}>
        <T variant="caption" tone="faint">{t("progress.analysis.rule", { rule: r.rule })}</T>
        <T variant="caption" tone="faint">{t("progress.analysis.source", { source: r.provenance })}</T>
        {r.current.sessions.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s1 }}>
          {r.current.sessions.map((id) => <Tap key={id} onPress={() => onOpen(id)} accessibilityRole="link" accessibilityLabel={t("progress.analysis.openSession", { date: label(id) })} testID={`analysis-source-${r.id}-${id}`} style={{ minHeight: 44, justifyContent: "center" }}>
            <T variant="caption" tone="default">{label(id)}</T>
          </Tap>)}
        </View> : null}
      </View> : null}
    </View>
  );
}

export function DisciplineAnalysisCard({ logs, blocks = [], now = new Date(), onOpen }: { logs: TrainingLog[]; blocks?: AnalysisBlock[]; now?: Date; onOpen: (id: string) => void }) {
  useLocale();
  const [discipline, setDiscipline] = useState<AnalysisDiscipline>("endurance");
  const [sport, setSport] = useState<string | null>(null);
  const [group, setGroup] = useState<string | null>(null);
  const [weeks, setWeeks] = useState<"6" | "12" | "26">("12");
  const [ref, setRef] = useState<string>("period");
  const [rules, setRules] = useState(false);
  const nowT = now.getTime();

  const sports = useMemo(() => (discipline === "endurance" ? DisciplineAnalysis.sports(logs, "endurance") : []), [logs, discipline]);
  const chosenSport = discipline === "endurance" ? (sports.some((s) => s.sport === sport) ? sport : sports[0]?.sport) || undefined : undefined;
  const groups = useMemo(() => DisciplineAnalysis.groups(logs, discipline, { sport: chosenSport }), [logs, discipline, chosenSport]);
  const chosenGroup = groups.some((g) => g.id === group) ? group! : groups[0]?.id;
  const reference: AnalysisReference = ref === "none" ? null
    : ref.startsWith("block:") ? (() => { const b = blocks.find((x) => `block:${x.id}` === ref); return b ? { kind: "block", id: b.id, title: b.title, start: b.start, end: b.end } : { kind: "period" }; })()
    : ref.startsWith("session:") ? { kind: "session", id: ref.slice(8) } : { kind: "period" };
  const v = useMemo(() => DisciplineAnalysis.view(logs, { discipline, sport: chosenSport, group: chosenGroup, now, weeks: Number(weeks), reference }), [logs, discipline, chosenSport, chosenGroup, weeks, ref, blocks]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!logs.length || !v) return null;

  const pick = (d: AnalysisDiscipline) => { setDiscipline(d); setGroup(null); setRef("period"); };
  const refChips: [string, string][] = [["period", t("progress.analysis.refPeriod", { weeks })], ...blocks.map((b): [string, string] => [`block:${b.id}`, t("progress.analysis.refBlock", { title: b.title })]), ["none", t("progress.analysis.refNone")]];
  const showRef = !!v.reference && v.reference.status === "ok";
  const date = (iso: string) => {
    if (getLocale() === "fr") return DisciplineAnalysis.dateText(new Date(iso).getTime(), nowT);
    const d = new Date(iso);
    return formatDate(d, d.getFullYear() === now.getFullYear() ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
  };

  return (
    <Card style={{ gap: space.s3 }} testID="discipline-analysis">
      <T variant="bodyStrong">{t("progress.analysis.title")}</T>
      <T variant="caption" tone="muted">{t("progress.analysis.intro")}</T>
      <Segmented value={discipline} onChange={pick} options={[{ value: "endurance", label: t("progress.analysis.endurance") }, { value: "strength", label: t("progress.records.kind.strength") }, { value: "climbing", label: t("progress.records.kind.climbing") }]} accessibilityLabel={t("progress.analysis.discipline")} />
      {sports.length > 1 ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s1 }}>
        {sports.map((s) => <Chip key={s.sport} label={`${Sports.label(s.sport)} (${s.sessions})`} selected={s.sport === chosenSport} onPress={() => { setSport(s.sport); setGroup(null); setRef("period"); }} testID={`analysis-sport-${s.sport}`} />)}
      </View> : null}
      {groups.length ? <View style={{ gap: space.s1 }}>
        <T variant="caption" tone="muted">{discipline === "endurance" ? t("progress.analysis.groupEndurance") : discipline === "strength" ? t("progress.analysis.groupStrength") : t("progress.analysis.groupClimbing")}</T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s1 }}>
          {groups.slice(0, 8).map((g) => <Chip key={g.id} label={`${g.label} · ${g.sessions}`} selected={g.id === chosenGroup} onPress={() => { setGroup(g.id); setRef("period"); }} testID={`analysis-group-${g.id}`} />)}
        </View>
      </View> : null}
      <Segmented value={weeks} onChange={setWeeks} options={[{ value: "6", label: t("progress.analysis.weeksShort", { weeks: 6 }) }, { value: "12", label: t("progress.analysis.weeksShort", { weeks: 12 }) }, { value: "26", label: t("progress.analysis.weeksShort", { weeks: 26 }) }]} accessibilityLabel={t("progress.main.period")} />
      {v.group ? <View style={{ gap: space.s1 }}>
        <T variant="caption" tone="muted">{t("progress.analysis.compareWith")}</T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s1 }}>
          {refChips.map(([k, label]) => <Chip key={k} label={label} selected={ref === k} onPress={() => setRef(k)} testID={`analysis-ref-${k}`} />)}
          {ref.startsWith("session:") ? <Chip label={v.reference?.label || t("progress.analysis.session")} selected onPress={() => setRef("period")} testID="analysis-ref-session" /> : null}
        </View>
      </View> : null}

      {!v.group ? <T variant="small" testID="analysis-empty">{v.limits.join(" ")}</T> : <>
        <T variant="small" tone="default" testID="analysis-title">{v.group.label}</T>
        <T variant="caption" tone="muted" testID="analysis-sides">{v.current.label}{v.reference ? ` · ${t("progress.analysis.referenceLabel", { label: v.reference.label })}` : ""}</T>
        {v.status !== "ok" ? <T variant="caption" testID="analysis-status">{v.status === "limited" ? t("progress.analysis.limited") : t("progress.analysis.insufficient")}</T> : null}
        {v.reference?.note ? <T variant="small" testID="analysis-reference-note">{v.reference.note}</T> : null}
        {v.rows.map((r) => <Row key={r.id} r={r} reference={showRef} rules={rules} onOpen={onOpen} label={(id) => { const l = logs.find((x) => String(x.id) === id); return l ? date(l.date) : id; }} />)}
        <Button kind="ghost" small label={rules ? t("progress.analysis.hideRules") : t("progress.analysis.showRules")} onPress={() => setRules((o) => !o)} testID="analysis-rules-toggle" />
        <View style={{ gap: 2 }} testID="analysis-series">
          <T variant="eyebrow">{t("progress.analysis.series")}</T>
          {v.series.map((p) => <View key={p.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.s2 }}>
            <Tap onPress={() => onOpen(p.id)} accessibilityRole="link" accessibilityLabel={t("progress.comparison.openRetained", { date: date(p.date), summary: localDisplay(p.display) })} testID={`analysis-point-${p.id}`} style={{ minHeight: 44, justifyContent: "center", flex: 1 }}>
              <T variant="small" tone={p.value === null ? "faint" : "default"}>{date(p.date)} · {localDisplay(p.display)}{p.side === "reference" ? ` ${t("progress.analysis.referenceTag")}` : ""}</T>
            </Tap>
            {p.side === "current" ? null : <Tap onPress={() => setRef(`session:${p.id}`)} accessibilityRole="button" accessibilityLabel={t("progress.analysis.compareA11y", { date: date(p.date) })} testID={`analysis-compare-${p.id}`} style={{ minHeight: 44, justifyContent: "center" }}>
              <T variant="caption" tone="muted">{t("progress.analysis.compare")}</T>
            </Tap>}
          </View>)}
        </View>
        {v.levels?.current ? <View style={{ gap: 2 }} testID="analysis-levels">
          <T variant="eyebrow">{t("progress.analysis.byLevel")}</T>
          {v.levels.current.map((l) => <T key={l.grade} variant="small">{l.grade} · {t("progress.analysis.done", { count: l.done })} · {t("progress.analysis.tried", { count: l.tried })}{l.measured ? ` · ${t("progress.analysis.ratio", { successes: l.successes, attempts: l.attempts })}` : ""}</T>)}
        </View> : null}
        <View style={{ gap: 4 }} testID="analysis-reading">
          <T variant="eyebrow">{t("progress.analysis.reading")}</T>
          {DisciplineAnalysis.reading(v).map((line, i) => <T key={i} variant="caption" testID={`analysis-line-${i}`}>• {line}</T>)}
        </View>
      </>}
    </Card>
  );
}
