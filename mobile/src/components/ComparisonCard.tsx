/* V1.7.1 — Comparaisons justes, on the session sheet: the comparison with the last comparable session, then the selection
   behind it — the rule applied (versioned), its criteria, the sample, the sessions kept (each opens its own sheet), the sessions
   set aside and why, and the precise limit when the data is missing (« Comparaison · données insuffisantes »). The rule and the
   words come from the shared module (src/core/web/progression.js, copied unchanged from the website). */
import { useState } from "react";
import { View } from "react-native";
import { Progression, Sports, type Comparables, type ProgressionItem } from "../core";
import type { TrainingLog } from "../core/types";
import { formatDate, getLocale, t, useLocale } from "../i18n";
import { space } from "../theme/tokens";
import { Button } from "./Button";
import { Card } from "./Card";
import { directionText, formatProgressionValue, progressionLabel, reasonText } from "../lib/progressionText";
import { Tap } from "./Pressable";
import { Section } from "./Section";
import { T } from "./Text";

const shortDate = (iso: string) => formatDate(iso, { day: "numeric", month: "short", year: "numeric" });
const longDate = (iso: string) => formatDate(iso, { day: "numeric", month: "long" });

/* C2 — the module's rule names and its sentence on what makes two sessions comparable are French. French keeps them as they are;
   English and German rebuild them from the rule id and the values inside the sentence, or keep the French when the wording is unknown. */
function ruleLabel(rule: Comparables["rule"]): string {
  if (getLocale() === "fr") return rule.label;
  let m: RegExpExecArray | null;
  if (rule.id === "distance.taille") return t("progress.comparison.ruleDistance");
  if (rule.id === "distance.taille-parcours" && (m = /^Distance voisine et même parcours \((.*)\)$/.exec(rule.label))) return t("progress.comparison.ruleDistanceRoute", { route: m[1] });
  if (rule.id === "force.exercice-variante") return t("progress.comparison.ruleStrength");
  if (rule.id === "pratique.duree") return t("progress.comparison.ruleDuration");
  if (rule.id === "escalade.echelle-discipline" && (m = /^Même échelle \((.*?)\)(?: et même discipline \((.*)\))?$/.exec(rule.label))) return m[2] ? t("progress.comparison.ruleScaleDiscipline", { scale: m[1], discipline: m[2] }) : t("progress.comparison.ruleScale", { scale: m[1] });
  if (/\.indisponible$/.test(rule.id)) return t("progress.comparison.ruleNone");
  return rule.label;
}
function basisText(basis: string, log: TrainingLog, previous: TrainingLog): string {
  if (getLocale() === "fr") return basis;
  let m: RegExpExecArray | null;
  if ((m = /^Mêmes exercices \((.*)\) que ta séance du .+\.$/.exec(basis))) return t("progress.comparison.basisExercises", { exercises: m[1], date: formatDate(previous.date, { day: "numeric", month: "numeric", year: "numeric" }) });
  if ((m = /^Même système et même discipline \((.*)\)\.$/.exec(basis))) return t("progress.comparison.basisGrade", { context: m[1] });
  if (/^Dernière séance de .+ avec une durée déclarée\.$/.test(basis)) return t("progress.comparison.basisDuration", { sport: Sports.label(log.sport) });
  if ((m = /^Distance comparable \(à 25 % près\) : ([\d,]+) (m|km)(?:, même parcours \((.*)\))?\.$/.exec(basis))) {
    const size = m[2] === "m" ? `${m[1]} m` : `${m[1].replace(",", getLocale() === "en" ? "." : ",")} km`;
    return m[3] ? t("progress.comparison.basisDistanceRoute", { size, route: m[3] }) : t("progress.comparison.basisDistance", { size });
  }
  return basis;
}
/** An excluded session's reason: the module writes « reason (detail) »; the reason is rebuilt from its id, the detail kept. */
function excludedText(x: { reason: string; text: string }): string {
  if (getLocale() === "fr") return x.text;
  const fr = Progression.REASONS[x.reason];
  return fr && x.text.startsWith(fr) ? `${reasonText(x.reason)}${x.text.slice(fr.length)}` : x.text;
}

function Line({ i }: { i: ProgressionItem }) {
  const now = i.currentReps !== undefined ? `${formatProgressionValue(i)} × ${i.currentReps}` : formatProgressionValue(i);
  const before = i.currentReps !== undefined ? `${formatProgressionValue(i, "previous")} × ${i.previousReps}` : formatProgressionValue(i, "previous");
  const word = directionText(i.direction);
  return (
    <View style={{ gap: 2 }}>
      <T variant="caption" tone="muted">{progressionLabel(i.label)}</T>
      <T variant="small">{t("progress.periods.versus", { current: now, previous: before })}{word ? ` · ${word}` : ""}</T>
    </View>
  );
}

function Limits({ s, testID }: { s: Comparables; testID: string }) {
  if (!s.limits.length) return null;
  return (
    <View style={{ gap: 4 }} testID={testID}>
      {s.limits.map((l) => <T key={l} variant="small">• {l}</T>)}
    </View>
  );
}

function Selection({ s, onOpen, limits }: { s: Comparables; onOpen: (id: string) => void; limits: boolean }) {
  const [open, setOpen] = useState(false);
  const n = s.sample;
  const counts = Object.entries(s.counts).map(([k, v]) => `${v} ${reasonText(k)}`).join(", ");
  const excluded = counts ? ` ${t("progress.comparison.excludedCounts", { counts })}` : "";
  return (
    <View style={{ gap: space.s2 }}>
      <Button kind="ghost" small label={open ? t("progress.comparison.hide") : n ? t("progress.comparison.seeCompared", { count: n }) : t("progress.comparison.seeRule")} onPress={() => setOpen((o) => !o)} testID="comparables-toggle" />
      {open ? (
        <View style={{ gap: space.s2 }} testID="comparables">
          {/* Two children (sentence, null): the tests read this line as an array of children. */}
          <T variant="small" tone="default" testID="comparables-rule">{t("progress.comparison.rule", { rule: ruleLabel(s.rule), version: s.rule.version })}{null}</T>
          {s.rule.criteria.map((c) => <T key={c} variant="caption">• {c}</T>)}
          <T variant="small" tone="default" testID="comparables-sample">
            {t(s.considered > 1 ? "progress.comparison.sampleOfMany" : "progress.comparison.sampleOfOne", { count: n, considered: s.considered, excluded })}{null}
          </T>
          {s.retained.length ? <T variant="eyebrow">{t("progress.comparison.retained")}</T> : null}
          {s.retained.map((r) => (
            <Tap key={r.id} onPress={() => onOpen(r.id)} accessibilityRole="link" accessibilityLabel={t("progress.comparison.openRetained", { date: shortDate(r.date), summary: r.summary })} testID={`comparable-${r.id}`} style={{ minHeight: 44, justifyContent: "center" }}>
              <T variant="small" tone="default">{shortDate(r.date)} · <T variant="small" tone="muted">{r.summary}</T></T>
            </Tap>
          ))}
          {s.excluded.length ? <T variant="eyebrow">{t("progress.comparison.excluded")}</T> : null}
          {s.excluded.map((x) => (
            <Tap key={x.id} onPress={() => onOpen(x.id)} accessibilityRole="link" accessibilityLabel={t("progress.comparison.openExcluded", { date: shortDate(x.date), reason: excludedText(x) })} testID={`excluded-${x.id}`} style={{ minHeight: 44, justifyContent: "center" }}>
              <T variant="small" tone="default">{shortDate(x.date)} · <T variant="small" tone="muted">{excludedText(x)}</T></T>
            </Tap>
          ))}
          {limits && s.limits.length ? <T variant="eyebrow">{t("progress.comparison.limits")}</T> : null}
          {limits ? <Limits s={s} testID="comparison-limit" /> : null}
        </View>
      ) : null}
    </View>
  );
}

export function ComparisonCard({ log, logs, onOpen }: { log: TrainingLog; logs: TrainingLog[]; onOpen: (id: string) => void }) {
  useLocale();
  if (log.archived_at) return null;
  const s = Progression.comparables(log, logs);
  if (!s) return null;
  if (s.status === "insufficient")
    return (
      <Section title={t("progress.comparison.insufficient")}>
        <Card tone="flat" style={{ gap: 8 }} testID="session-comparison-insufficient">
          <Limits s={s} testID="comparison-limit" />
          <Selection s={s} onOpen={onOpen} limits={false} />
        </Card>
      </Section>
    );
  const c = Progression.compare(log, logs);
  if (!c || !c.items.length) return null;
  return (
    <Section title={t("progress.comparison.versus", { date: longDate(c.previous.date) })}>
      <Card tone="flat" style={{ gap: 8 }} testID="session-comparison">
        {c.items.slice(0, 6).map((i) => <Line key={i.id} i={i} />)}
        <T variant="caption" tone="faint">{t("progress.comparison.basis", { basis: basisText(c.basis, log, c.previous) })}</T>
        {s.reference ? <T variant="small" testID="comparison-reference">{t(s.reference.kind === "best" ? "progress.comparison.referenceBest" : "progress.comparison.referenceMedian", { sessions: s.reference.sessions, value: s.reference.kind === "best" || getLocale() === "fr" ? s.reference.display : formatProgressionValue({ unit: s.reference.unit, current: s.reference.value }) })}{null}</T> : null}
        {s.status === "limited" ? <T variant="small" tone="warn">{t("progress.comparison.limited")}</T> : null}
        {s.status === "limited" ? <Limits s={s} testID="comparison-limit" /> : null}
        <Selection s={s} onOpen={onOpen} limits={s.status !== "limited"} />
      </Card>
    </Section>
  );
}
