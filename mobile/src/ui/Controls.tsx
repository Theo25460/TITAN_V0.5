import { Children, useRef, useState, type ReactNode } from "react";
import { StyleSheet, TextInput, useWindowDimensions, View, type GestureResponderEvent, type TextInputProps } from "react-native";
import { Icon, type IconName } from "../components/Icon";
import { Tap } from "../components/Pressable";
import { t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { haptic } from "../lib/haptics";
import { useSpace } from "../theme/space";
import { colors, familyColors, layout, radius, textStyles } from "../theme/tokens";
import { TARGET } from "./Button";
import { LARGE, Txt } from "./Txt";

/** Two or three views of one subject, never more. The active one has a lighter ground and a line in the colour of the space. */
export function Segmented<V extends string>({ label, options, value, onChange, testID }: { label: string; options: { value: V; label: string }[]; value: V; onChange: (v: V) => void; /** Each view is found by `testID-value`. */ testID?: string }) {
  const space = useSpace();
  // With a very large text three words no longer fit side by side: they go one under the other instead of being cut.
  const { fontScale, width } = useWindowDimensions();
  const stacked = fontScale > 1.6;
  // Before that, equal shares would cut « Statistiques » in two on a small phone: each view is as wide as its word, on a second line if it must.
  const natural = !stacked && (fontScale > 1 || width < 360);
  return (
    <View style={[styles.segments, stacked && { flexDirection: "column" }]} accessibilityRole="tablist" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Tap key={o.value} testID={testID ? `${testID}-${o.value}` : undefined} haptics={false} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={o.label}
            onPress={() => { if (!on) { haptic("selection"); onChange(o.value); } }}
            style={[styles.segment, stacked && { flex: undefined }, natural && styles.natural, on && { backgroundColor: colors.bg4, borderBottomColor: space.accent }]}>
            <Txt as="label" color={on ? colors.tx : colors.tx2} center>{o.label}</Txt>
          </Tap>
        );
      })}
    </View>
  );
}

/** A filter: 40 points drawn, a full target around it, tinted when active. `opens`: a sheet of choices is behind it. */
export function Chip({ label, icon, selected = false, opens = false, onPress, testID }: { label: string; icon?: IconName; selected?: boolean; opens?: boolean; onPress?: () => void; testID?: string }) {
  const space = useSpace();
  const ink = selected ? space.accent : colors.tx;
  return (
    <Tap testID={testID} onPress={onPress} accessibilityLabel={label} accessibilityState={{ selected }} style={styles.chipTarget}>
      <View style={[styles.chip, selected && { backgroundColor: space.soft, borderColor: space.accent }]}>
        {icon ? <Icon name={icon} size={18} color={ink} /> : null}
        <Txt as="label" color={ink}>{label}</Txt>
        {opens ? <Icon name="chevronDown" size={18} color={ink} /> : null}
      </View>
    </Tap>
  );
}

/** A measure: a large underlined figure, its unit on the right, the keyboard of numbers. */
export function MeasureField({ label, unit, size = "mid", error, onFocus, onBlur, ...input }: Omit<TextInputProps, "style"> & { label: string; unit?: string; size?: "mid" | "big"; error?: string }) {
  const space = useSpace();
  const [focused, setFocused] = useState(false);
  const { fontScale } = useWindowDimensions();
  const { maxScale, ...face } = (size === "big" ? textStyles.figureBig : textStyles.figureMid) as typeof textStyles.figureMid & { maxScale?: number };
  const scale = Math.min(fontScale, maxScale ?? 2);
  return (
    <View style={{ gap: 2 }}>
      <Txt as="secondary">{label}</Txt>
      <View style={[styles.measure, { borderBottomColor: error ? colors.err : focused ? space.accent : colors.line4 }]}>
        <TextInput
          keyboardType="decimal-pad" selectTextOnFocus maxFontSizeMultiplier={maxScale ?? 2} placeholderTextColor={colors.tx2} selectionColor={space.accent} cursorColor={space.accent}
          {...input}
          accessibilityLabel={[label, unit].filter(Boolean).join(", ")} accessibilityHint={error}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }} onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          style={{ ...face, lineHeight: undefined, flex: 1, minWidth: 0, padding: 0, color: colors.tx, fontVariant: ["tabular-nums"], height: Math.round(face.fontSize * scale * 1.16) }}
        />
        {unit ? <Txt as="section" accessibilityRole="text" accessible={false}>{unit}</Txt> : null}
      </View>
      {error ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite">{error}</Txt> : null}
    </View>
  );
}

/** A word to find in a long list. */
export function SearchField({ label, value, onChangeText, testID, ...input }: Omit<TextInputProps, "style"> & { label: string; value: string; onChangeText: (v: string) => void }) {
  const space = useSpace();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.search, focused && { borderColor: space.accent }]}>
      <Icon name="search" size={22} color={colors.tx2} />
      <TextInput
        testID={testID} value={value} onChangeText={onChangeText} accessibilityLabel={label} placeholder={label} placeholderTextColor={colors.tx2} selectionColor={space.accent} cursorColor={space.accent}
        autoCorrect={false} autoCapitalize="none" returnKeyType="search" maxFontSizeMultiplier={2} {...input}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={styles.searchInput}
      />
      {value ? <Tap onPress={() => onChangeText("")} accessibilityLabel={t("entry.all.clear")} borderless style={styles.searchClear}><Icon name="close" size={20} color={colors.tx2} /></Tap> : null}
    </View>
  );
}

/** Two fields side by side; with a large text, one under the other: half a screen is too narrow for a word. */
export function FieldRow({ children, testID }: { children: ReactNode; testID?: string }) {
  const large = useWindowDimensions().fontScale > LARGE;
  return (
    <View testID={testID} style={{ flexDirection: large ? "column" : "row", gap: 16 }}>
      {Children.map(children, (field) => <View style={large ? undefined : { flex: 1 }}>{field}</View>)}
    </View>
  );
}

/** 1 to 10: very easy, easy, steady, hard, maximum. */
// i18n-dynamic: "ui.effort."
export const effortName = (n: number) => t(`ui.effort.${Math.min(5, Math.max(1, Math.ceil(n / 2)))}` as MessageKey);
const effortText = (n: number) => t("ui.effort.value", { n, name: effortName(n) });

const KNOB = 32;
/** The effort slider. Nothing chosen: it waits in the middle, without colour. A touch, a drag, or the actions of a screen reader. */
export function EffortSlider({ value, onChange }: { value: number | null; onChange: (n: number) => void }) {
  const space = useSpace();
  const width = useRef(0);
  const last = useRef(value);
  last.current = value;
  const set = (n: number) => {
    const v = Math.min(10, Math.max(1, n));
    if (v === last.current) return;
    last.current = v;
    haptic("selection");
    onChange(v);
  };
  // locationX is relative to the element touched: every child of the track lets touches through, so it is always the track.
  const at = (e: GestureResponderEvent) => { if (width.current > KNOB) set(1 + Math.round(((e.nativeEvent.locationX - KNOB / 2) / (width.current - KNOB)) * 9)); };
  const share = ((value ?? 5.5) - 1) / 9;
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.effortHead} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Txt as="row">{t("ui.effort.title")}</Txt>
        <Txt as="row" color={value === null ? colors.tx2 : colors.tx}>{value === null ? t("ui.effort.unset") : effortText(value)}</Txt>
      </View>
      <View
        testID="effort" style={styles.effort} onLayout={(e) => { width.current = e.nativeEvent.layout.width; }}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false} onResponderGrant={at} onResponderMove={at}
        accessible accessibilityRole="adjustable" accessibilityLabel={t("ui.effort.title")} accessibilityValue={{ min: 1, max: 10, now: value ?? undefined, text: value === null ? t("ui.effort.unset") : effortText(value) }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]} onAccessibilityAction={(e) => set((value ?? 5) + (e.nativeEvent.actionName === "increment" ? 1 : -1))}
      >
        <View pointerEvents="none" style={styles.effortTrack}>{value === null ? null : <View style={{ height: "100%", width: `${share * 100}%`, backgroundColor: space.accent }} />}</View>
        <View pointerEvents="none" style={styles.effortRail}><View style={[styles.knob, { left: `${share * 100}%`, borderColor: value === null ? colors.massif : space.accent }]} /></View>
      </View>
    </View>
  );
}

/** One set: what was done last time, the load, the reps, a tick. A large text sends « last time » above the fields. */
export function SeriesRow({ n, last, load, reps, done, active = false, onLoad, onReps, onDone }: {
  n: number; last?: string; load: string; reps: string; done: boolean; active?: boolean; onLoad?: (v: string) => void; onReps?: (v: string) => void; onDone: (v: boolean) => void;
}) {
  const space = useSpace();
  const large = useWindowDimensions().fontScale > 1.3;
  const field = (label: string, value: string, change: ((v: string) => void) | undefined, decimal: boolean) => (
    <TextInput accessibilityLabel={label} value={value} onChangeText={change} keyboardType={decimal ? "decimal-pad" : "number-pad"} selectTextOnFocus selectionColor={space.accent} cursorColor={space.accent} maxFontSizeMultiplier={2}
      style={[styles.seriesField, { borderColor: active ? space.accent : "transparent", color: done ? colors.tx2 : colors.tx }]} />
  );
  const before = last ? <Txt as="secondary">{large ? `${t("ui.series.last")} ${last}` : last}</Txt> : null;
  return (
    <View style={{ paddingVertical: 4 }}>
      {large ? before : null}
      <View style={styles.series}>
        <Txt as="label" style={styles.seriesNumber} accessibilityLabel={t("ui.series.name", { n })}>{n}</Txt>
        {large ? null : <View style={{ flex: 1.2 }}>{before}</View>}
        {field(t("ui.series.load", { n }), load, onLoad, true)}
        {field(t("ui.series.count", { n }), reps, onReps, false)}
        <Tap accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={t("ui.series.done", { n })} onPress={() => onDone(!done)} style={[styles.tick, done && { backgroundColor: space.accent, borderColor: space.accent }]}>
          {done ? <Icon name="check" size={22} color={space.ink} strokeWidth={2.4} /> : null}
        </Tap>
      </View>
    </View>
  );
}

/** The words above the columns of the sets. Hidden from screen readers: each field already says its name. */
export function SeriesHead() {
  if (useWindowDimensions().fontScale > 1.3) return null;
  return (
    <View style={styles.series} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.seriesNumber} />
      <Txt as="legend" style={{ flex: 1.2 }}>{t("ui.series.last")}</Txt>
      <Txt as="legend" center style={{ flex: 1 }}>{t("ui.series.kilos")}</Txt>
      <Txt as="legend" center style={{ flex: 1 }}>{t("ui.series.reps")}</Txt>
      <View style={{ width: TARGET }} />
    </View>
  );
}

export type WeekDay = { key: string; letter: string; name: string; number: number; state?: "done" | "planned"; family?: string; icon?: IconName; detail?: string; today?: boolean };
/** Seven squares: done is full in the colour of the family, planned is dashed, today has a ring in the colour of the space. */
export function WeekStrip({ days, onPress }: { days: WeekDay[]; onPress?: (key: string) => void }) {
  const space = useSpace();
  return (
    <View style={styles.week} accessibilityLabel={t("ui.week.name")}>
      {days.map((d) => {
        const family = familyColors[d.family ?? ""] ?? colors.tx2;
        const ink = d.state === "done" ? colors.bg : colors.tx;
        const said = [d.name, d.today ? t("ui.week.today") : "", d.state ? `${t(d.state === "done" ? "ui.week.done" : "ui.week.planned")}${d.detail ? ` : ${d.detail}` : ""}` : t("ui.week.rest")].filter(Boolean).join(", ");
        const body = (
          <>
            <Txt as="legend" maxFontSizeMultiplier={1.6}>{d.letter}</Txt>
            <View style={[styles.day, d.state === "done" && { backgroundColor: family }, d.state === "planned" && styles.planned, d.today && { borderWidth: 2, borderStyle: "solid", borderColor: space.accent }]}>
              {d.state && d.icon ? <Icon name={d.icon} size={22} color={ink} /> : <Txt as="label" color={d.state ? ink : colors.tx2} maxFontSizeMultiplier={1.4}>{d.number}</Txt>}
            </View>
          </>
        );
        return onPress
          ? <Tap key={d.key} onPress={() => onPress(d.key)} accessibilityLabel={said} style={styles.dayTarget}>{body}</Tap>
          : <View key={d.key} accessible accessibilityLabel={said} style={styles.dayTarget}>{body}</View>;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  segments: { flexDirection: "row", flexWrap: "wrap", padding: 4, gap: 4, borderRadius: radius.r2, backgroundColor: colors.bg2 },
  natural: { flex: undefined, flexGrow: 1, flexShrink: 1, flexBasis: "auto" },
  segment: { flex: 1, minHeight: TARGET, paddingHorizontal: 6, alignItems: "center", justifyContent: "center", borderRadius: radius.r1, borderBottomWidth: 2, borderBottomColor: "transparent", overflow: "hidden" },
  chipTarget: { minHeight: TARGET, paddingVertical: (TARGET - layout.chip) / 2, justifyContent: "center" },
  chip: { minHeight: layout.chip, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, borderRadius: radius.r2, borderWidth: 1, borderColor: colors.line4 },
  measure: { flexDirection: "row", alignItems: "baseline", gap: 8, borderBottomWidth: 2, paddingBottom: 6 },
  search: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: layout.button, paddingLeft: 14, borderRadius: radius.r2, borderWidth: 2, borderColor: "transparent", backgroundColor: colors.bg2 },
  searchInput: { flex: 1, minWidth: 0, minHeight: TARGET, padding: 0, color: colors.tx, fontFamily: textStyles.text.fontFamily, fontSize: textStyles.text.fontSize },
  searchClear: { width: TARGET, height: TARGET, alignItems: "center", justifyContent: "center" },
  effortHead: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: 12 },
  effort: { height: 48, justifyContent: "center" },
  effortTrack: { height: layout.bar, borderRadius: layout.bar / 2, backgroundColor: colors.bg4, overflow: "hidden" },
  effortRail: { position: "absolute", left: KNOB / 2, right: KNOB / 2, top: (48 - KNOB) / 2, height: KNOB },
  knob: { position: "absolute", width: KNOB, height: KNOB, marginLeft: -KNOB / 2, borderRadius: KNOB / 2, borderWidth: 3, backgroundColor: colors.bg },
  series: { flexDirection: "row", alignItems: "center", gap: 8 },
  seriesNumber: { width: 20 },
  seriesField: { flex: 1, minWidth: 0, minHeight: TARGET, borderRadius: radius.r2, borderWidth: 2, backgroundColor: colors.bg2, textAlign: "center", fontFamily: textStyles.section.fontFamily, fontSize: textStyles.section.fontSize, padding: 0, fontVariant: ["tabular-nums"] },
  tick: { width: TARGET, height: TARGET, borderRadius: radius.r2, borderWidth: 1, borderColor: colors.line4, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  week: { flexDirection: "row", justifyContent: "space-between" },
  dayTarget: { flexGrow: 1, flexBasis: 0, minHeight: TARGET, alignItems: "center", gap: 8 },
  day: { width: layout.day, height: layout.day, borderRadius: radius.r2, alignItems: "center", justifyContent: "center" },
  planned: { borderWidth: 1, borderStyle: "dashed", borderColor: colors.line4 },
});
