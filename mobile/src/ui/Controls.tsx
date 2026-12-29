import { Children, useRef, useState, type ReactNode, type Ref } from "react";
import { type GestureResponderEvent, Platform, Pressable, StyleSheet, TextInput, type TextInputProps, useWindowDimensions, View } from "react-native";
import { Icon, type IconName } from "../components/Icon";
import { Tap } from "../components/Pressable";
import { t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { haptic } from "../lib/haptics";
import { useSpace } from "../theme/space";
import { colors, familyColors, fonts, layout, radius, textStyles } from "../theme/tokens";
import { TARGET } from "./Button";
import { LARGE, Txt } from "./Txt";

/** Two or three views of one subject, never more. The active one is the ground of the screen, set in the hollow of the others. `tabs`: the
    views of a whole screen, under its title: words on a line, the open one underlined, as on the website (.asc-subnav). */
export function Segmented<V extends string>({ label, options, value, onChange, testID, tabs = false }: { label: string; tabs?: boolean; options: { value: V; label: string }[]; value: V; onChange: (v: V) => void; /** Each view is found by `testID-value`. */ testID?: string }) {
  // With a very large text three words no longer fit side by side: they go one under the other instead of being cut.
  const { fontScale, width } = useWindowDimensions();
  const stacked = fontScale > 1.6;
  // Before that, equal shares would cut « Statistiques » in two on a small phone, and one of four choices on any phone:
  // each view is as wide as its word, on a second line if it must.
  const natural = !stacked && (fontScale > 1 || width < 360 || options.length > 3);
  return (
    <View style={[styles.segments, tabs ? styles.tabs : styles.bloc, stacked && { flexDirection: "column", flexWrap: "nowrap" }]} accessibilityRole="tablist" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Tap key={o.value} testID={testID ? `${testID}-${o.value}` : undefined} haptics={false} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={o.label}
            onPress={() => { if (!on) { haptic("selection"); onChange(o.value); } }}
            style={[styles.segment, stacked && { flex: undefined }, natural && styles.natural, tabs ? [styles.tab, on && styles.tabOn] : [styles.arrondi, on && styles.segmentOn]]}>
            <Txt as="label" color={on ? colors.tx : colors.tx2} center style={on ? undefined : styles.quiet}>{o.label}</Txt>
          </Tap>
        );
      })}
    </View>
  );
}

/** A filter: 40 points drawn, a full target around it, tinted when active. `opens`: a sheet of choices is behind it. */
export function Chip({ label, icon, selected = false, opens = false, onPress, accessibilityLabel = label, testID }: { label: string; /** When a touch does more than the word says. */ accessibilityLabel?: string; icon?: IconName; selected?: boolean; opens?: boolean; onPress?: () => void; testID?: string }) {
  const space = useSpace();
  const ink = selected ? space.accent : colors.tx;
  return (
    <Tap testID={testID} onPress={onPress} accessibilityLabel={accessibilityLabel} accessibilityState={{ selected }} style={styles.chipTarget}>
      <View style={[styles.chip, opens && styles.chipOpens, selected && { backgroundColor: space.soft, borderColor: space.accent }]}>
        {icon ? <Icon name={icon} size={18} color={ink} /> : null}
        <Txt as="label" beside={2 * styles.chip.paddingHorizontal + (icon ? 24 : 0) + (opens ? 24 : 0)} color={ink} style={styles.chipWord}>{label}</Txt>
        {opens ? <Icon name="chevronDown" size={18} color={ink} /> : null}
      </View>
    </Tap>
  );
}

/** What was done last time, not typed yet: the secondary ink at 55 %, as on the website (css/titan/seance.css). */
const LAST_TIME = `${colors.tx2}8C`;
/** A measure: a large underlined figure, its unit on the right, the keyboard of numbers. `placeholder`: what was done last time, in grey. */
export function MeasureField({ label, unit, size = "mid", error, inputRef, onFocus, onBlur, ...input }: Omit<TextInputProps, "style"> & { label: string; unit?: string; size?: "mid" | "big"; error?: string; inputRef?: Ref<TextInput> }) {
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
          ref={inputRef} keyboardType="decimal-pad" selectTextOnFocus maxFontSizeMultiplier={maxScale ?? 2} placeholderTextColor={LAST_TIME} selectionColor={space.accent} cursorColor={space.accent}
          {...input}
          accessibilityLabel={[label, unit].filter(Boolean).join(", ")} accessibilityHint={error}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }} onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          style={{ ...face, lineHeight: undefined, flex: 1, minWidth: 0, padding: 0, color: colors.tx, fontVariant: ["tabular-nums"], height: Math.round(face.fontSize * scale * 1.16) }}
        />
        {unit ? <Txt as="section" accessibilityRole="text" accessible={false}>{unit}</Txt> : null}
      </View>
      {error ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite" testID={input.testID ? `${input.testID}-error` : undefined}>{error}</Txt> : null}
    </View>
  );
}

/** La largeur d'un chiffre aligné de TitanNumber, en part de sa taille : 543 millièmes, lue dans la police. */
const CHIFFRE = 0.543;
type Time = { h: string; m: string; s: string };
/** Hours, minutes and seconds on one line, under one name. The seconds wait, invisible, until there are minutes: their place is kept, so
    nothing moves. `last`: the last time, in grey. */
export function DurationField({ label, value, last, seconds = true, size = "mid", error, inputRef, onChange, onFocus, testID = "duration" }: {
  label: string; value: Time; onFocus?: () => void; last?: Time | null; /** false: the sport is not timed to the second. « always »: they are there from the start (a transition). */ seconds?: boolean | "always"; size?: "mid" | "big"; error?: string; inputRef?: Ref<TextInput>; onChange: (patch: Partial<Time>) => void; testID?: string;
}) {
  const space = useSpace();
  const [focused, setFocused] = useState(false);
  const { fontScale } = useWindowDimensions();
  const { maxScale, ...face } = (size === "big" ? textStyles.figureBig : textStyles.figureMid) as typeof textStyles.figureMid & { maxScale?: number };
  const cap = maxScale ?? 1.6;
  const digits = Math.round(face.fontSize * Math.min(fontScale, cap));
  const typed = !!(value.h || value.m || value.s);
  const fields = useRef<Partial<Record<keyof Time, TextInput | null>>>({});
  // The figure is as wide as its digits, its unit right behind it; both, together, are the target.
  // Android keeps `selectTextOnFocus` for the first layout after the focus. This field changes its width with its digits: the first digit
  // typed was selected, and the second replaced it (« 20 » became « 0 »). There, the selection is asked here, once.
  const android = Platform.OS === "android";
  const part = (key: keyof Time, name: string, unit: string, ref?: Ref<TextInput>, shown = true) => {
    const grey = (typed ? "" : last?.[key]) || (key === "h" ? "0" : "00");
    return (
      <Pressable accessible={false} disabled={!shown} onPress={() => fields.current[key]?.focus()} style={[styles.time, !shown && { opacity: 0 }]} accessibilityElementsHidden={!shown} importantForAccessibility={shown ? "auto" : "no-hide-descendants"}>
        <TextInput
          ref={(node) => { fields.current[key] = node; if (typeof ref === "function") ref(node); else if (ref) ref.current = node; }}
          testID={`${testID}-${key}`} editable={shown} value={value[key]} onChangeText={(v) => onChange({ [key]: v })} keyboardType="number-pad" maxLength={key === "m" ? 4 : 2} selectTextOnFocus={!android}
          placeholder={grey} placeholderTextColor={LAST_TIME} maxFontSizeMultiplier={cap} selectionColor={space.accent} cursorColor={space.accent}
          accessibilityLabel={`${label}, ${name}`} accessibilityHint={error} onFocus={() => { setFocused(true); if (android && value[key]) fields.current[key]?.setSelection(0, value[key].length); onFocus?.(); }} onBlur={() => setFocused(false)}
          style={{ ...face, lineHeight: undefined, width: Math.ceil((value[key] || grey).length * digits * CHIFFRE) + 3, padding: 0, color: colors.tx, fontVariant: ["tabular-nums"], height: Math.round(digits * 1.16) }}
        />
        <Txt as="secondary" accessible={false} maxFontSizeMultiplier={cap}>{unit}</Txt>
      </Pressable>
    );
  };
  return (
    <View style={{ gap: 2 }}>
      <Txt as="secondary">{label}</Txt>
      <View style={[styles.measure, { gap: 12, borderBottomColor: error ? colors.err : focused ? space.accent : colors.line4 }]}>
        {part("h", t("ui.duration.hours"), "h")}
        {part("m", t("ui.duration.minutes"), "min", inputRef)}
        {seconds ? part("s", t("ui.duration.seconds"), "s", undefined, seconds === "always" || !!(value.h || value.m || value.s)) : null}
      </View>
      {error ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite" testID={`${testID}-error`}>{error}</Txt> : null}
    </View>
  );
}

const GROWN = 176;
/** Words: a note, a grade, a technique. */
export function TextField({ label, error, inputRef, multiline, inline = false, ...input }: Omit<TextInputProps, "style"> & { label: string; error?: string; inputRef?: Ref<TextInput>; /** In the bar of a conversation: the label is the placeholder, one line that grows. */ inline?: boolean }) {
  const space = useSpace();
  const [focused, setFocused] = useState(false);
  /* The bar of a conversation follows its words, a prepared message included: seven lines are seen, then it scrolls. */
  const [words, setWords] = useState(0), grown = inline && multiline && words ? { minHeight: Math.min(GROWN, Math.max(layout.button, Math.ceil(words) + 4)) } : null;
  return (
    <View style={{ gap: 6 }}>
      {inline ? null : <Txt as="secondary">{label}</Txt>}
      <TextInput
        ref={inputRef} accessibilityLabel={label} accessibilityHint={error} placeholderTextColor={colors.tx2} selectionColor={space.accent} cursorColor={space.accent} maxFontSizeMultiplier={2} multiline={multiline} placeholder={inline ? label : undefined} {...input}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onContentSizeChange={inline ? (e) => setWords(e.nativeEvent.contentSize.height) : undefined}
        style={[styles.words, multiline && (inline ? styles.grows : styles.lines), grown, { borderColor: error ? colors.err : focused ? space.accent : "transparent" }]}
      />
      {error ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite" testID={input.testID ? `${input.testID}-error` : undefined}>{error}</Txt> : null}
    </View>
  );
}

/** How many of one thing: − n +. The two buttons are full targets and say what they count. */
export function CountRow({ label, value, onChange, max = 200, last = false, testID }: { label: string; value: number; onChange: (n: number) => void; max?: number; last?: boolean; testID?: string }) {
  const button = (icon: IconName, name: string, next: number, off: boolean, id: string) => (
    <Tap testID={testID ? `${testID}-${id}` : undefined} disabled={off} onPress={off ? undefined : () => { haptic("selection"); onChange(next); }} accessibilityLabel={name} accessibilityState={{ disabled: off }} style={[styles.countButton, off && { opacity: 0.4 }]}>
      <Icon name={icon} size={22} color={colors.tx} strokeWidth={2} />
    </Tap>
  );
  return (
    <View style={[styles.count, !last && styles.countLine]}>
      <Txt as="row" style={{ flex: 1 }}>{label}</Txt>
      {button("minus", t("ui.count.less", { name: label }), value - 1, value <= 0, "less")}
      <Txt as="section" center style={{ minWidth: 36 }} color={value ? colors.tx : colors.tx2} accessibilityRole="text" accessibilityLabel={`${label}, ${value}`} accessibilityLiveRegion="polite" testID={testID}>{value}</Txt>
      {button("plus", t("ui.count.more", { name: label }), value + 1, value >= max, "more")}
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

/** One set: what was done last time (a touch copies it), the load, the reps, a tick. `hold`: held for some seconds, one field. Without
    `onDone` there is no tick: the set belongs to a session already saved. A large text sends « last time » above the fields. `column` and
    `copy`: another name for that first column, and what a touch on it says (« Prévu », N2). */
export function SeriesRow({ n, last, column = t("ui.series.last"), copy, load = "", reps, hold = false, done = false, active = false, repsRef, onLast, onLoad, onReps, onDone, testID }: {
  n: number; last?: string; column?: string; copy?: string; load?: string; reps: string; hold?: boolean; done?: boolean; active?: boolean; repsRef?: Ref<TextInput>; onLast?: () => void; onLoad?: (v: string) => void; onReps?: (v: string) => void; onDone?: (v: boolean) => void; testID?: string;
}) {
  const space = useSpace();
  const large = useWindowDimensions().fontScale > LARGE;
  const field = (label: string, value: string, change: ((v: string) => void) | undefined, decimal: boolean, id: string, ref?: Ref<TextInput>) => (
    <TextInput ref={ref} testID={testID ? `${testID}-${id}` : undefined} accessibilityLabel={label} value={value} onChangeText={change} keyboardType={decimal ? "decimal-pad" : "number-pad"} selectTextOnFocus selectionColor={space.accent} cursorColor={space.accent} maxFontSizeMultiplier={2}
      placeholder="–" placeholderTextColor={colors.tx2} style={[styles.seriesField, { borderColor: active ? space.accent : "transparent", color: done ? colors.tx2 : colors.tx }]} />
  );
  const words = last ? <Txt as="secondary">{large ? `${column} ${last}` : last}</Txt> : null;
  const before = last && onLast
    ? <Tap testID={testID ? `${testID}-last` : undefined} onPress={onLast} accessibilityLabel={copy ?? t("ui.series.copy", { n, last })} style={styles.seriesLast}>{words}</Tap>
    : words;
  return (
    <View style={{ paddingVertical: 4 }}>
      {large ? before : null}
      <View style={styles.series}>
        <Txt as="label" style={styles.seriesNumber} accessibilityLabel={t("ui.series.name", { n })}>{n}</Txt>
        {large ? null : <View style={{ flex: 1.2 }}>{before}</View>}
        {hold ? null : field(t("ui.series.load", { n }), load, onLoad, true, "weight")}
        {field(t(hold ? "ui.series.held" : "ui.series.count", { n }), reps, onReps, false, "reps", repsRef)}
        {onDone ? (
          <Tap testID={testID ? `${testID}-done` : undefined} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={t("ui.series.done", { n })} onPress={() => onDone(!done)} style={[styles.tick, done && { backgroundColor: space.accent, borderColor: space.accent }]}>
            {done ? <Icon name="check" size={22} color={space.ink} strokeWidth={2.4} /> : null}
          </Tap>
        ) : null}
      </View>
    </View>
  );
}

/** The words above the columns of the sets. Hidden from screen readers: each field already says its name. */
export function SeriesHead({ hold = false, tick = true, load = t("ui.series.kilos"), column = t("ui.series.last") }: { hold?: boolean; tick?: boolean; load?: string; column?: string }) {
  if (useWindowDimensions().fontScale > LARGE) return null;
  return (
    <View style={styles.series} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.seriesNumber} />
      <Txt as="legend" style={{ flex: 1.2 }}>{column}</Txt>
      {hold ? null : <Txt as="legend" center style={{ flex: 1 }}>{load}</Txt>}
      <Txt as="legend" center style={{ flex: 1 }}>{t(hold ? "ui.series.seconds" : "ui.series.reps")}</Txt>
      {tick ? <View style={{ width: TARGET }} /> : null}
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
  segments: { flexDirection: "row", flexWrap: "wrap", padding: 4, gap: 4 },
  bloc: { borderRadius: radius.r2, backgroundColor: colors.bg2 },
  natural: { flex: undefined, flexGrow: 1, flexShrink: 1, flexBasis: "auto" },
  segment: { flex: 1, minHeight: TARGET, paddingHorizontal: 6, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "transparent", overflow: "hidden" },
  arrondi: { borderRadius: radius.r1 },
  segmentOn: { backgroundColor: colors.bg, borderColor: colors.line4 },
  tabs: { padding: 0, gap: 0, borderBottomWidth: 1, borderBottomColor: colors.line2 },
  tab: { borderWidth: 0, borderBottomWidth: 2, marginBottom: -1 },
  tabOn: { borderBottomColor: colors.cy },
  quiet: { fontFamily: fonts.textMedium },
  /* Un grand texte passe à la ligne dans son étiquette, au lieu de la pousser hors de l'écran. */
  // What opens a choice is a filled label, as on the site; what is a choice keeps its outline.
  chipOpens: { backgroundColor: colors.bg2, borderColor: colors.bg2 },
  chipWord: { flexShrink: 1 },
  chipTarget: { maxWidth: "100%", minHeight: TARGET, paddingVertical: (TARGET - layout.chip) / 2, justifyContent: "center" },
  chip: { minHeight: layout.chip, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, borderRadius: radius.r2, borderWidth: 1, borderColor: colors.line4 },
  measure: { flexDirection: "row", alignItems: "baseline", gap: 8, borderBottomWidth: 2, paddingBottom: 6 },
  time: { flexDirection: "row", alignItems: "baseline", gap: 3, minWidth: TARGET },
  words: { minHeight: layout.button, borderRadius: radius.r2, borderWidth: 2, backgroundColor: colors.bg2, paddingHorizontal: 14, paddingVertical: 10, color: colors.tx, fontFamily: textStyles.text.fontFamily, fontSize: textStyles.text.fontSize },
  lines: { minHeight: 84, textAlignVertical: "top" },
  grows: { maxHeight: GROWN },
  count: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: layout.tableRow, paddingVertical: 4 },
  countLine: { borderBottomWidth: 1, borderBottomColor: colors.line2 },
  countButton: { width: 48, height: 48, borderRadius: radius.r2, backgroundColor: colors.bg2, alignItems: "center", justifyContent: "center", overflow: "hidden" },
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
  seriesLast: { minHeight: TARGET, justifyContent: "center" },
  seriesField: { flex: 1, minWidth: 0, minHeight: TARGET, borderRadius: radius.r2, borderWidth: 2, backgroundColor: colors.bg2, textAlign: "center", fontFamily: textStyles.section.fontFamily, fontSize: textStyles.section.fontSize, padding: 0, fontVariant: ["tabular-nums"] },
  tick: { width: TARGET, height: TARGET, borderRadius: radius.r2, borderWidth: 1, borderColor: colors.line4, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  week: { flexDirection: "row", justifyContent: "space-between" },
  dayTarget: { flexGrow: 1, flexBasis: 0, minHeight: TARGET, alignItems: "center", gap: 8 },
  day: { width: "88%", maxWidth: layout.day, aspectRatio: 1, borderRadius: radius.r2, alignItems: "center", justifyContent: "center" },
  planned: { borderWidth: 1, borderStyle: "dashed", borderColor: colors.line4 },
});
