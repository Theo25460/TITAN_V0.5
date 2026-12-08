import { useState } from "react";
import { View } from "react-native";
import { Button } from "../../components/Button";
import { Chip } from "../../components/Chip";
import { Field } from "../../components/Field";
import { Section } from "../../components/Section";
import { T } from "../../components/Text";
import { formatNumber, getLocale, t } from "../../i18n";

/** « 0 à 300 bpm »: the bounds of a number field (French: the catalogue's raw numbers, as before). */
function rangeHint(f: MetricField): string {
  const n = (v: number) => (getLocale() === "fr" ? String(v) : formatNumber(v, 2));
  const range = { min: n(f.min ?? 0), max: n(f.max ?? 1000000) };
  return f.unit ? t("session.metrics.rangeUnit", { ...range, unit: metricUnitLabel(f.unit) }) : t("session.metrics.range", range);
}
import { entryMetricFields, metricLabel, metricOptionLabel, metricUnitLabel, metricVisible, structuredMetricKeys, type MetricField, type MetricValues } from "../../core/sportMetrics";

export function SportMetricsEditor({ sport, values = {}, onChange, plus = false, error, skip = structuredMetricKeys(sport) }: { sport: string; values?: MetricValues; onChange: (values: MetricValues) => void; plus?: boolean; error?: string | null; skip?: string[] }) {
  const [expanded, setExpanded] = useState(false);
  const fields = entryMetricFields(sport, plus, values, skip).filter((f) => metricVisible(f, values));
  const primary = fields.filter((f) => f.type !== "text" && !f.eliteOnly).slice(0, 3);
  const rest = fields.filter((f) => !primary.includes(f));
  const update = (f: MetricField, value: unknown) => onChange({ ...values, [f.id]: value });
  const render = (f: MetricField) => (
    <View key={f.id} style={{ gap: 6 }}>
      {f.type === "select" || f.type === "checkbox" ? <>
        <T variant="caption" tone="muted">{f.unit ? t("session.metrics.labelUnit", { label: metricLabel(f), unit: metricUnitLabel(f.unit) }) : metricLabel(f)}</T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {(f.type === "checkbox" ? [{ label: t("common.yes"), value: true }, { label: t("common.no"), value: false }] : (f.options || []).map((value) => ({ label: metricOptionLabel(value), value }))).map((o) => <Chip key={String(o.value)} label={o.label} selected={values[f.id] === o.value} onPress={() => update(f, values[f.id] === o.value ? "" : o.value)} />)}
        </View>
      </> : <Field label={metricLabel(f)} value={values[f.id] == null ? "" : String(values[f.id])} onChangeText={(v) => update(f, v)} keyboardType={f.type === "number" ? "decimal-pad" : "default"} suffix={metricUnitLabel(f.unit) || undefined} maxLength={f.type === "text" ? 120 : 24} hint={f.type === "number" ? rangeHint(f) : undefined} testID={`metric-${f.id}`} />}
    </View>
  );
  if (!fields.length) return null;
  return <Section title={t("session.metrics.title")}>
    <T variant="caption" tone="faint">{t("session.metrics.intro")}</T>
    {primary.map(render)}
    {rest.length ? <Button kind="ghost" small label={expanded ? t("session.metrics.hideMore") : t("session.metrics.showMore")} onPress={() => setExpanded(!expanded)} /> : null}
    {rest.filter((f) => expanded || (values[f.id] !== undefined && values[f.id] !== null && values[f.id] !== "")).map(render)}
    {error ? <T variant="small" tone="err" accessibilityRole="alert">{error}</T> : null}
  </Section>;
}
