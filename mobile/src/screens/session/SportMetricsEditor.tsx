import { useState, type Ref } from "react";
import { View, type TextInput } from "react-native";
import { entryMetricFields, metricLabel, metricOptionLabel, metricUnitLabel, metricVisible, structuredMetricKeys, withMetric, type MetricField, type MetricValues } from "../../core/sportMetrics";
import { Accords } from "../../core";
import { useAccords } from "../../data/accords";
import { t } from "../../i18n";
import { askHealth } from "../../lib/askHealth";
import { typed } from "../../lib/entry";
import { Chip, MeasureField, TextField } from "../../ui/Controls";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";

/** One measure of the contract of a sport. Its bounds are only said in the error, once a value is outside them (SEA-06). */
export function MetricControl({ field, value, last, onChange, error, inputRef }: { field: MetricField; value: unknown; /** The last time, in grey. */ last?: unknown; onChange: (v: unknown) => void; error?: string; inputRef?: Ref<TextInput> }) {
  const label = metricLabel(field);
  const unit = metricUnitLabel(field.unit) || undefined;
  const text = value == null ? "" : String(value);
  if (field.type === "number") return <MeasureField testID={`metric-${field.id}`} inputRef={inputRef} label={label} unit={unit} value={text} placeholder={last == null || last === "" ? undefined : typed(last)} onChangeText={onChange} maxLength={24} error={error} />;
  if (field.type === "text") return <TextField testID={`metric-${field.id}`} inputRef={inputRef} label={label} value={text} onChangeText={onChange} maxLength={120} error={error} />;
  const options = field.type === "checkbox" ? [{ label: t("common.yes"), value: true as unknown }, { label: t("common.no"), value: false as unknown }] : (field.options || []).map((o) => ({ label: metricOptionLabel(o), value: o as unknown }));
  return (
    <View testID={`metric-${field.id}`}>
      <Txt as="secondary">{label}</Txt>
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>
        {options.map((o) => <Chip key={String(o.value)} label={o.label} selected={value === o.value} onPress={() => onChange(value === o.value ? null : o.value)} />)}
      </View>
      {error ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite">{error}</Txt> : null}
    </View>
  );
}

/** The correction of a saved session: the measures it holds, and the others behind one button. */
export function SportMetricsEditor({ sport, values = {}, onChange, plus = false, error, skip = structuredMetricKeys(sport) }: { sport: string; values?: MetricValues; onChange: (values: MetricValues) => void; plus?: boolean; error?: string | null; skip?: string[] }) {
  const [opened, setOpened] = useState<string[]>([]);
  const [listing, setListing] = useState(false);
  const fields = entryMetricFields(sport, plus, values, skip).filter((f) => metricVisible(f, values));
  const shown = fields.filter((f) => opened.includes(f.id) || (values[f.id] !== undefined && values[f.id] !== null && values[f.id] !== ""));
  // R7: before 15 an empty health value is not offered; without an age, one line asks for it, then gives the fields back.
  const { healthRight } = useAccords();
  const held = healthRight === "yes" ? [] : fields.filter((f) => Accords.CHAMPS_SANTE.includes(f.id) && !shown.includes(f));
  const rest = fields.filter((f) => !shown.includes(f) && !held.includes(f)), asks = healthRight === "age" && held.length > 0;
  const open = (id: string) => setOpened((ids) => [...ids, id]);
  if (!fields.length) return null;
  return (
    <View style={{ gap: 16 }}>
      {shown.map((f) => <MetricControl key={f.id} field={f} value={values[f.id]} onChange={(v) => onChange(withMetric(sport, values, f.id, v))} />)}
      {rest.length || asks ? <Chip icon="plus" label={t("entry.add.other")} onPress={() => setListing(true)} testID="metrics-more" /> : null}
      {error ? <Txt as="secondary" tone="error" accessibilityRole="alert">{error}</Txt> : null}
      <LocalSheet visible={listing} onClose={() => setListing(false)} title={t("entry.add.title")}>
        {rest.map((f, i) => <ListRow key={f.id} testID={`add-${f.id}`} title={metricLabel(f)} chevron={false} last={!asks && i === rest.length - 1} onPress={() => { open(f.id); setListing(false); }} />)}
        {asks ? <ListRow testID="add-health" title={t("accords.health.setting")} chevron={false} last onPress={() => { setListing(false); void askHealth().then((yes) => { if (yes) open(held[0]!.id); }); }} /> : null}
      </LocalSheet>
    </View>
  );
}
