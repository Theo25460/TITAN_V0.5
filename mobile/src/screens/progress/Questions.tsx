/* "Tes questions": the website's sport questions (js/app/semaine.js), same rules and wording, drawn natively. */
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { CadenceNotches } from "../../components/Cadence";
import { Card } from "../../components/Card";
import { BarChart, ShareBar } from "../../components/Charts";
import { T } from "../../components/Text";
import { Format, Progress, Questions, Sports, type Cadence } from "../../core";
import type { TrainingLog } from "../../core/types";
import { formatDate, formatNumber, getLocale, t, useLocale } from "../../i18n";
import { colors, familyColors, radius, space } from "../../theme/tokens";

const pace = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
/** The module's month label (« nov ») in French; the calendar's short month in English and German. */
const monthLabel = (x: { month: string; label: string }) => (getLocale() === "fr" ? x.label : formatDate(new Date(`${x.month}-15T12:00:00`), { month: "short" }).replace(".", ""));
/** A word inside a sentence: lower-case in French and English, as written in German (nouns keep their capital). */
const inSentence = (s: string) => (getLocale() === "de" ? s : s.toLowerCase());

function QuestionCard({ q, lead, answer, children, basis }: { q: string; lead?: string; answer: string; children?: ReactNode; basis?: string }) {
  return (
    <Card style={{ gap: space.s3 }}>
      <T variant="h3">{q}</T>
      <T variant="body" tone="default">
        {lead ? <T variant="bodyStrong">{lead} </T> : null}
        {answer}
      </T>
      {children}
      {basis ? (
        <T variant="caption" tone="faint">
          {basis}
        </T>
      ) : null}
    </Card>
  );
}

function Volume({ logs }: { logs: TrainingLog[] }) {
  const series = Questions.weeklySeries(logs, { weeks: 12 });
  if (!series.some((w) => w.sessions)) return null;
  const trend = Questions.volumeTrend(series);
  const [lead, answer] = !trend
    ? ["", t("progress.questions.volumeWait")]
    : trend.direction === "up"
      ? [t("progress.questions.yes"), t("progress.questions.volumeUp", { recent: Format.duration(trend.recent), before: Format.duration(trend.before) })]
      : trend.direction === "down"
        ? [t("progress.questions.volumeDownLead"), t("progress.questions.volumeDown", { recent: Format.duration(trend.recent), before: Format.duration(trend.before) })]
        : trend.direction === "new"
          ? ["", t("progress.questions.volumeNew")]
          : [t("progress.questions.volumeSameLead"), t("progress.questions.volumeSame", { recent: Format.duration(trend.recent) })];
  return (
    <QuestionCard q={t("progress.questions.volumeQ")} lead={lead} answer={answer} basis={t("progress.questions.volumeBasis")}>
      <BarChart
        data={series.map((w) => ({ label: w.current ? t("progress.main.weekShort") : formatDate(w.start, { day: "numeric", month: "numeric" }), detail: w.current ? t("progress.main.thisWeek") : t("progress.journal.weekOf", { date: formatDate(w.start, { day: "numeric", month: "long" }) }), value: w.minutes, highlight: w.current }))}
        format={(v) => Format.duration(v)}
        average
        height={140}
        accessibilityLabel={t("progress.questions.volumeChart")}
      />
    </QuestionCard>
  );
}

function Share({ logs }: { logs: TrainingLog[] }) {
  const f = Questions.familyShare(logs, { days: 84 });
  if (!f.sessions || !f.families.length) return null;
  const [first, second] = f.families;
  const label = (id: string) => Sports.FAMILY_LABEL[id as keyof typeof Sports.FAMILY_LABEL] ?? id;
  return (
    <QuestionCard
      q={t("progress.questions.shareQ")}
      lead={label(first.id)}
      answer={second ? t("progress.questions.shareAnswerSecond", { pct: Math.round(first.share * 100), second: inSentence(label(second.id)), pct2: Math.round(second.share * 100) }) : t("progress.questions.shareAnswer", { pct: Math.round(first.share * 100) })}
      basis={t("progress.questions.shareBasis")}
    >
      <ShareBar parts={f.families.map((x) => ({ id: x.id, label: `${label(x.id)} · ${Format.duration(x.minutes)}`, share: x.share, color: familyColors[x.id] ?? colors.tx3 }))} />
      <View style={{ gap: 6 }}>
        {f.sports.map((s) => (
          <View key={s.sport} style={styles.line}>
            <T variant="small" tone="default" style={{ flex: 1 }} numberOfLines={1}>
              {Sports.label(s.sport)}
            </T>
            <T variant="small">
              {t("common.sessions", { count: s.sessions })} · {Format.duration(s.minutes)}
            </T>
          </View>
        ))}
      </View>
    </QuestionCard>
  );
}

function Pace({ logs }: { logs: TrainingLog[] }) {
  const p = Questions.paceTrend(logs);
  if (!p || !p.points.length) return null;
  const q = t("progress.questions.paceQ", { sport: inSentence(Sports.label(p.sport)) });
  // E4.1 (V171-04): the medians cover only outings comparable with the latest one (shared versioned rule); the basis says so.
  const basis = p.basis ? t("progress.questions.paceBasisComparable", { km: formatNumber(p.basis.km, Number.isInteger(p.basis.km) ? 0 : 1), version: p.basis.version }) : t("progress.questions.paceBasis");
  if (!p.enough || !p.first || !p.last || p.delta === undefined) return <QuestionCard q={q} answer={t("progress.questions.paceWait")} basis={basis} />;
  const d = p.delta;
  const [lead, answer] =
    Math.abs(d) < 3
      ? [t("progress.questions.paceStableLead"), t("progress.questions.paceStable", { pace: pace(p.last.pace) })]
      : d < 0
        ? [t("progress.questions.yes"), t("progress.questions.paceFaster", { from: pace(p.first.pace), to: pace(p.last.pace), fromMonth: monthLabel(p.first), toMonth: monthLabel(p.last) })]
        : [t("progress.questions.paceSlowerLead"), t("progress.questions.paceSlower", { from: pace(p.first.pace), to: pace(p.last.pace) })];
  const max = Math.max(...p.points.map((x) => x.pace));
  const min = Math.min(...p.points.map((x) => x.pace));
  return (
    <QuestionCard q={q} lead={lead} answer={answer} basis={basis}>
      <BarChart
        data={p.points.map((x, i) => ({ label: monthLabel(x), detail: `${monthLabel(x)} · ${t("progress.questions.outings", { count: x.sessions })}`, display: `${pace(x.pace)} /km`, value: max === min ? 1 : 0.25 + (0.75 * (max - x.pace)) / (max - min), highlight: i === p.points.length - 1 }))}
        scale={false}
        height={120}
        accessibilityLabel={t("progress.questions.paceChart")}
      />
    </QuestionCard>
  );
}

function Strength({ logs }: { logs: TrainingLog[] }) {
  const s = Questions.strengthTrend(logs);
  if (!s || !s.points.length) return null;
  const firstW = s.points[0].weight;
  const lastW = s.points[s.points.length - 1].weight;
  const [lead, answer] = !s.enough
    ? ["", t("progress.questions.strengthWait", { name: s.name })]
    : (s.delta ?? 0) > 0
      ? [t("progress.questions.yes"), t("progress.questions.strengthUp", { name: s.name, from: Format.number(firstW), to: Format.number(lastW) })]
      : s.delta === 0
        ? [t("progress.questions.strengthStableLead"), t("progress.questions.strengthStable", { name: s.name, weight: Format.number(firstW) })]
        : ["", t("progress.questions.strengthDown", { name: s.name, from: Format.number(firstW), to: Format.number(lastW) })];
  return (
    <QuestionCard q={t("progress.questions.strengthQ")} lead={lead} answer={answer} basis={s.variant ? t("progress.questions.strengthBasisVariant", { name: s.name, variant: s.variant }) : t("progress.questions.strengthBasis", { name: s.name })}>
      <BarChart data={s.points.map((x, i) => ({ label: monthLabel(x), value: x.weight, highlight: i === s.points.length - 1 }))} format={(v) => `${Format.number(v)} kg`} height={120} accessibilityLabel={t("progress.questions.strengthChart", { name: s.name })} />
    </QuestionCard>
  );
}

function Climb({ logs }: { logs: TrainingLog[] }) {
  const c = Questions.climbingTrend(logs);
  if (!c || !c.points.length) return null;
  const last = c.points[c.points.length - 1];
  const [lead, answer] = !c.enough ? [t("progress.questions.climbRecentLead"), t("progress.questions.climbRecent", { grade: last.grade, system: c.system })] : c.up ? [t("progress.questions.yes"), t("progress.questions.climbUp", { from: c.points[0].grade, to: last.grade, system: c.system })] : ["", t("progress.questions.climbStable", { grade: last.grade, system: c.system })];
  return (
    <QuestionCard q={t("progress.questions.climbQ")} lead={lead} answer={answer} basis={t("progress.questions.climbBasis")}>
      <View style={styles.grades}>
        {c.points.map((p, i) => (
          <View key={p.month} style={[styles.grade, i === c.points.length - 1 && styles.gradeLast]}>
            <T variant="caption" tone="faint">
              {monthLabel(p)}
            </T>
            <T variant="num" tone={i === c.points.length - 1 ? "amber" : "default"}>
              {p.grade}
            </T>
          </View>
        ))}
      </View>
    </QuestionCard>
  );
}

function Load({ logs }: { logs: TrainingLog[] }) {
  const l = Questions.load(logs);
  const q = t("progress.questions.loadQ");
  if (!l.enough) return <QuestionCard q={q} answer={t("progress.questions.loadWait")} basis={t("progress.questions.loadWaitBasis")} />;
  const pct = Math.round(l.ratio * 100);
  const [lead, answer] = l.level === "high" ? [t("progress.questions.loadHighLead"), t("progress.questions.loadHigh", { pct })] : l.level === "low" ? [t("progress.questions.loadLowLead"), t("progress.questions.loadLow", { pct })] : [t("progress.questions.loadUsualLead"), t("progress.questions.loadUsual", { pct })];
  return (
    <QuestionCard q={q} lead={lead} answer={answer} basis={t("progress.questions.loadBasis")}>
      <View style={styles.gauge} accessible accessibilityLabel={t("progress.questions.loadA11y", { pct })}>
        <View style={[styles.gaugeFill, { width: `${Math.min(100, Math.round((l.ratio / 2) * 100))}%`, backgroundColor: l.level === "high" ? colors.am : colors.cy }]} />
        <View style={styles.gaugeMark} />
      </View>
    </QuestionCard>
  );
}

function Held({ cadence, target }: { cadence: Cadence; target: number }) {
  if (!cadence.lifetimeHeld && !cadence.currentDays) return null;
  return (
    <QuestionCard q={t("progress.questions.heldQ")} lead={t("progress.questions.heldLead", { held: cadence.held, window: cadence.window })} answer={t("progress.questions.heldAnswer", { lifetime: cadence.lifetimeHeld })} basis={t("progress.questions.heldBasis", { days: t("progress.recap.activeDays", { count: target }) })}>
      <CadenceNotches cadence={cadence} />
    </QuestionCard>
  );
}

export function SportQuestions({ logs, cadenceTarget, pauses }: { logs: TrainingLog[]; cadenceTarget: number; pauses: string[] }) {
  useLocale();
  const cadence = Progress.cadence(logs, { target: cadenceTarget, pauses });
  return (
    <View style={{ gap: space.s3 }}>
      <Volume logs={logs} />
      <Share logs={logs} />
      <Pace logs={logs} />
      <Strength logs={logs} />
      <Climb logs={logs} />
      <Load logs={logs} />
      <Held cadence={cadence} target={cadenceTarget} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: space.s2 },
  grades: { flexDirection: "row", flexWrap: "wrap", gap: space.s2 },
  grade: { minWidth: 64, gap: 2, padding: space.s2, borderRadius: radius.r1, backgroundColor: colors.bg1 },
  gradeLast: { borderColor: "rgba(244,187,84,0.5)" },
  gauge: { height: 12, borderRadius: 6, backgroundColor: colors.bg4, overflow: "hidden", justifyContent: "center" },
  gaugeFill: { height: 12, borderRadius: 6 },
  gaugeMark: { position: "absolute", left: "50%", width: 2, height: 16, backgroundColor: colors.tx2 },
});
