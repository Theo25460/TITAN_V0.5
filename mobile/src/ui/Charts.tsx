/* The charts of the charter and no other: ridge, bars (standing or lying), line, programme. The same geometry as the website (js/ui/graphiques.js),
   checked by __tests__/uiCharts.test.tsx. Each has a sentence that answers, three axis marks at most, its value under the finger, and is
   read period by period with a screen reader. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from "react-native";
import Svg, { Circle, Line as SvgLine, Path, Polyline, Rect } from "react-native-svg";
import { Icon, type IconName } from "../components/Icon";
import { Format } from "../core";
import { haptic } from "../lib/haptics";
import { useReducedMotion } from "../lib/motion";
import { useSpace } from "../theme/space";
import { colors, familyColors, layout, motion, radius } from "../theme/tokens";
import { TARGET } from "./Button";
import { Txt } from "./Txt";

export type Mark = { index: number; text: string };
const r1 = (n: number) => Math.round(n * 10) / 10;

/** The top of the scale: a round number at least equal to the maximum. `whole`: the middle mark stays a whole number. */
export function niceTop(max: number, whole = false): number {
  if (!(max > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(max));
  for (const k of [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10, 12]) {
    const top = Number((k * p).toPrecision(3));
    if (top >= max - 1e-9 && (!whole || top <= 1 || Number.isInteger(top / 2))) return top;
  }
  return 10 * p;
}

/** One thin bar per week in a box of `width` × `height`; a week of rest is a dot on the ground. The same paths as the website (js/ui/graphiques.js). */
export function ridge(minutes: number[], width: number, height: number, recent = 1): { d: string; now: boolean; rest: boolean }[] {
  const step = width / Math.max(1, minutes.length), top = Math.max(0, ...minutes);
  return minutes.map((m, k) => {
    const x = r1(step * (k + 0.5)), now = k >= minutes.length - recent;
    return m > 0 ? { d: `M${x} ${height}V${r1(height - (m / top) * height * 0.94)}`, now, rest: false } : { d: `M${x} ${r1(height * 0.98)}v0`, now, rest: true };
  });
}
export const ridgeAt = (k: number, n: number) => (k + 0.5) / Math.max(1, n);
/** 48 % of the place of a week, 2 to 14 points. */
const thick = (width: number, n: number) => Math.min(14, Math.max(2, (0.48 * width) / Math.max(1, n)));

/** 74 % of the place of a period, flat at the top: the great course of « Statistiques », the current period in the accent. */
const LargeBars = ({ minutes, width, height, average, format }: { minutes: number[]; width: number; height: number; average: number; format: (m: number) => string }) => {
  const scale = Math.min(1.6, useWindowDimensions().fontScale), n = minutes.length, top = Math.max(0, ...minutes), high = minutes.indexOf(top), low = height - r1((average / top) * height * 0.94);
  const x = ridgeAt(high, n) * width, side = x < 48 ? { left: 0 } : x > width - 48 ? { right: 0 } : { left: x - 60, width: 120 };
  return (
    <>
      <Svg width={width} height={height}>
        {ridge(minutes, width, height).map((m, k) => <Path key={k} d={m.d} fill="none" stroke={m.rest ? colors.line4 : m.now ? colors.cy : colors.massif} strokeWidth={m.rest ? 3 : Math.min(72, Math.max(3, (0.74 * width) / n))} strokeLinecap={m.rest ? "round" : "butt"} />)}
        <SvgLine x1={0} x2={width} y1={low} y2={low} stroke={colors.tx2} strokeWidth={1.5} strokeDasharray="4 4" />
        <SvgLine x1={0} x2={width} y1={height - 0.5} y2={height - 0.5} stroke={colors.line2} strokeWidth={1} />
      </Svg>
      {/* The value of the highest bar gives the scale. */}
      <Txt as="label" maxFontSizeMultiplier={1.6} numberOfLines={1} center={x >= 48 && x <= width - 48} style={[styles.told, side, { top: height * 0.06 - 24 * scale }]}>{format(top)}</Txt>
    </>
  );
};

/** The bars, inside a drawing: the current period in the accent, several `recent` ones in ink, the others in the grey of the past, a week of rest as a dot. */
export const RidgeBars = ({ minutes, width, height, recent = 1 }: { minutes: number[]; width: number; height: number; recent?: number }) => (
  <>{ridge(minutes, width, height, recent).map((m, k) => <Path key={k} d={m.d} fill="none" stroke={m.rest ? colors.line4 : m.now ? colors.cy : colors.massif} strokeWidth={m.rest ? 3 : thick(width, minutes.length)} strokeLinecap="round" />)}</>
);

/** La phrase d'un graphique, la mesure dont elle parle, et à droite le bouton qui ouvre ses valeurs (ACS-02). */
export type Title = { sentence: string; detail?: string; /** Which way to read the drawing: « Plus haut, c’est mieux ». */ sense?: string; action?: ReactNode };
export function Heading({ sentence, detail, sense, action }: Title) {
  return (
    <View style={styles.heading}>
      <View style={{ flex: 1, gap: 4 }}>
        <Txt as="section" beside={action ? 56 : 0}>{sentence}</Txt>
        {detail ? <Txt as="secondary" beside={action ? 56 : 0}>{detail}</Txt> : null}
        {sense ? <Txt as="legend">{sense}</Txt> : null}
      </View>
      {action ? <View testID="bouton-valeurs" style={styles.action}>{action}</View> : null}
    </View>
  );
}

/** The part every chart shares: the sentence, the reading under the finger, the axis. `at` gives the place of a period, 0 to 1. */
export function Frame({ sentence, detail, sense, action, labels, values, marks, at, height: tall, right = 0, children }: Title & {
  labels: string[]; values: string[]; marks: Mark[]; at: (k: number) => number; /** or what the width makes of it */ height: number | ((width: number) => number); right?: number; children: (width: number, picked: number | null) => ReactNode;
}) {
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const plot = Math.max(0, width - right), n = labels.length, height = typeof tall === "number" ? tall : tall(plot);
  const seen = useRef<number | null>(null);
  const pick = (k: number) => { if (k !== seen.current) { seen.current = k; haptic("selection"); setPicked(k); } };
  const touch = (e: GestureResponderEvent) => {
    if (!plot || !n) return;
    const x = e.nativeEvent.locationX / plot;
    let best = 0;
    for (let k = 1; k < n; k++) if (Math.abs(at(k) - x) < Math.abs(at(best) - x)) best = k;
    pick(best);
  };
  const said = (k: number) => `${labels[k]}, ${values[k]}`;
  return (
    <View style={{ gap: 4 }}>
      <Heading sentence={sentence} detail={detail} sense={sense} action={action} />
      {/* The value read under the finger has its own line, so that nothing moves and nothing is hidden by the hand. */}
      <View style={styles.reading} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {picked === null ? null : <Txt as="label" center style={{ left: `${(Math.min(0.8, Math.max(0.2, at(picked))) - 0.5) * 100}%` }}>{values[picked]} <Txt as="secondary">{labels[picked]}</Txt></Txt>}
      </View>
      <View
        testID="chart" style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={touch} onResponderMove={touch}
        accessible accessibilityRole="adjustable" accessibilityLabel={sentence} accessibilityValue={n ? { text: said(picked ?? n - 1) } : undefined}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => pick(Math.min(n - 1, Math.max(0, (picked ?? n - 1) + (e.nativeEvent.actionName === "increment" ? 1 : -1))))}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>{plot ? children(plot, picked) : null}</View>
      </View>
      <Axis marks={marks} at={at} right={right} />
    </View>
  );
}

/** Three marks at most, centred on their period without leaving the frame. */
function Axis({ marks, at, right = 0 }: { marks: Mark[]; at: (k: number) => number; right?: number }) {
  if (!marks.length) return null;
  return (
    <View style={[styles.axis, { marginRight: right }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Txt as="legend" maxFontSizeMultiplier={1.6} style={{ opacity: 0 }}> </Txt>
      {marks.slice(0, 3).map((m) => {
        const x = at(m.index);
        const place = x < 0.08 ? { left: 0 } : x > 0.92 ? { right: 0 } : { left: `${r1(x * 100) - 20}%` as const, width: "40%" as const };
        return <Txt key={m.index} as="legend" maxFontSizeMultiplier={1.6} numberOfLines={1} center={x >= 0.08 && x <= 0.92} style={[styles.mark, place]}>{m.text}</Txt>;
      })}
    </View>
  );
}

const AnimatedView = Animated.createAnimatedComponent(View);
/** The mountains alone, for a screen that says around them what they are. */
export function RidgeDrawing({ minutes, width, height = 96, grow = false }: { minutes: number[]; width: number; height?: number; /** Rises once, on the first opening of the day. */ grow?: boolean }) {
  const reduced = useReducedMotion();
  const space = useSpace();
  const rise = useRef(new Animated.Value(grow && !reduced ? 0 : 1)).current;
  useEffect(() => {
    if (reduced) { rise.setValue(1); return; }
    const a = Animated.timing(rise, { toValue: 1, duration: motion.ridge, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [reduced, rise]);
  return (
    <AnimatedView style={{ transformOrigin: "bottom", transform: [{ scaleY: rise }] }}>
      <Svg width={width} height={height}>
        <RidgeBars minutes={minutes} width={width} height={height} />
      </Svg>
    </AnimatedView>
  );
}

/** « Do I train regularly? » One bar per week, its height is the time spent. The current week takes the accent. */
export function Ridge({ sentence, detail, action, minutes, labels, marks = [], format = Format.duration, height = 96, grow = false, average = 0 }: Title & { minutes: number[]; labels: string[]; marks?: Mark[]; format?: (m: number) => string; height?: number; grow?: boolean; /** The mean of a finished period: the course takes the full height, with this mark and the value of its highest bar. */ average?: number }) {
  const { width: window } = useWindowDimensions(), large = average > 0 && minutes.some((m) => m > 0);
  return (
    <Frame sentence={sentence} detail={detail} action={action} labels={labels} values={minutes.map((m) => (m > 0 ? format(m) : "0"))} marks={marks} at={(k) => ridgeAt(k, minutes.length)} height={large ? chartHeight(window) : height}>
      {(width) => (large ? <LargeBars minutes={minutes} width={width} height={chartHeight(window)} average={average} format={format} /> : <RidgeDrawing minutes={minutes} width={width} height={height} grow={grow} />)}
    </Frame>
  );
}

/** The image of a course to come, for a screen that has nothing yet: the same bars, all in grey, read by nobody. */
export function GhostRidge({ minutes = [40, 70, 55, 90, 80, 120], height = 96 }: { minutes?: number[]; height?: number }) {
  const [width, setWidth] = useState(0);
  return (
    <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height}>{ridge(minutes, width, height).map((m, k) => <Path key={k} d={m.d} fill="none" stroke={colors.bg4} strokeWidth={thick(width, minutes.length)} strokeLinecap="round" />)}</Svg>
    </View>
  );
}

/** The first sessions, one bar each, then the place of the next ones, dashed. Each bar says its value and its day. */
export function Places({ done, left }: { done: { value: number; text: string; day: string }[]; left: number }) {
  const { width } = useWindowDimensions(), top = Math.max(1, ...done.map((x) => x.value)), height = chartHeight(width);
  return (
    <View style={{ flexDirection: "row", gap: 12 }} testID="chart-places">
      {done.map((x, k) => (
        <View key={k} accessible accessibilityLabel={`${x.day}, ${x.text}`} style={{ flex: 1, maxWidth: 140, gap: 6 }}>
          <Txt as="row">{x.text}</Txt>
          <View style={{ height, justifyContent: "flex-end" }}><View style={{ maxWidth: 72, height: Math.max(0.06, x.value / top) * height, borderTopLeftRadius: radius.r1, borderTopRightRadius: radius.r1, backgroundColor: k === done.length - 1 ? colors.cy : colors.bg4 }} /></View>
          <Txt as="secondary">{x.day}</Txt>
        </View>
      ))}
      {Array.from({ length: left }, (_, k) => (
        <View key={`left-${k}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flex: 1, maxWidth: 140, gap: 6 }}>
          <Txt as="row"> </Txt>
          <View style={{ height, justifyContent: "flex-end" }}><View style={{ maxWidth: 72, height: height / 2, borderRadius: radius.r1, borderWidth: 2, borderStyle: "dashed", borderColor: colors.line2 }} /></View>
        </View>
      ))}
    </View>
  );
}

export const chartHeight = (window: number) => (window >= 700 ? layout.chartWide : layout.chart);
const tint = (family?: string) => (family ? familyColors[family] ?? colors.tx : colors.tx);

/** « How much? » One bar per week or month, from zero, with a dashed mark for the average. Past periods at half strength. */
export function Bars({ sentence, detail, action, values, labels, marks = [], average, family, ink = tint(family), current = values.length - 1, format, said }: Title & { values: number[]; labels: string[]; marks?: Mark[]; average?: number; /** The period in progress, the one lit bar; -1: none is. */ current?: number; family?: string; /** Another colour than the one of a family. */ ink?: string; format: (v: number) => string; /** What is read for each bar, when it says more than its height. */ said?: string[] }) {
  const { width: window, fontScale } = useWindowDimensions();
  const height = chartHeight(window), n = values.length;
  const top = niceTop(Math.max(0, ...values, average ?? 0), values.every(Number.isInteger));
  const TOP = 8, y = (v: number) => TOP + (1 - v / top) * (height - TOP - 1);
  const right = Math.round(Math.max(34, 8 + 7 * Format.number(top, 1).length) * Math.min(1.6, fontScale));
  return (
    <Frame sentence={sentence} detail={detail} action={action} labels={labels} values={said ?? values.map((v) => format(v))} marks={marks} at={(k) => (k + 0.5) / Math.max(1, n)} height={height} right={right}>
      {(width, picked) => (
        <>
          <Svg width={width} height={height}>
            {[top, top / 2, 0].map((v) => <SvgLine key={v} x1={0} x2={width} y1={y(v)} y2={y(v)} stroke={colors.line2} strokeWidth={1} />)}
            {values.map((v, k) => {
              const w = (width / n) * 0.62, h = Math.max(0, y(0) - y(v)), x = (width / n) * (k + 0.19), r = Math.min(4, w / 2, h);
              return h > 0 ? <Path key={k} d={`M${r1(x)} ${r1(y(0))}v${-r1(h - r)}q0 ${-r} ${r} ${-r}h${r1(w - 2 * r)}q${r} 0 ${r} ${r}v${r1(h - r)}z`} fill={ink} fillOpacity={k === current || k === picked ? 1 : 0.5} /> : null;
            })}
            {average ? <SvgLine x1={0} x2={width} y1={y(average)} y2={y(average)} stroke={colors.tx2} strokeWidth={1} strokeDasharray="3 3" /> : null}
          </Svg>
          {[top, top / 2, 0].map((v) => <Txt key={v} as="legend" maxFontSizeMultiplier={1.6} style={[styles.scale, { top: y(v) - 8 * Math.min(1.6, fontScale), width: right, right: 0 }]}>{Format.number(v, 1)}</Txt>)}
        </>
      )}
    </Frame>
  );
}

/** « Faster, heavier? » One measure over time, first and last points labelled (`short`: how they are written, without the unit the
    sentence already gives). `inverse`: less is better (a pace), so it goes up. */
export function LineChart({ sentence, detail, sense, action, values, labels, marks = [], family, ink = tint(family), format, short = format, inverse = false }: Title & { values: number[]; labels: string[]; marks?: Mark[]; family?: string; ink?: string; format: (v: number) => string; short?: (v: number) => string; inverse?: boolean }) {
  const { width: window, fontScale } = useWindowDimensions();
  const height = chartHeight(window), n = values.length;
  const low = Math.min(...values), high = Math.max(...values), pad = (high - low) * 0.26 || 1; // room for the value written under the lowest point
  const y = (v: number) => { const p = (v - low + pad) / (high - low + 2 * pad); return r1((inverse ? p : 1 - p) * height); };
  const at = (k: number) => (n > 1 ? k / (n - 1) : 1);
  const scale = Math.min(1.6, fontScale), right = Math.round(48 * scale);
  return (
    <Frame sentence={sentence} detail={detail} sense={sense} action={action} labels={labels} values={values.map((v) => format(v))} marks={marks} at={at} height={height} right={right}>
      {(width, picked) => {
        // 7: the last point, 6 of radius and its dark ring, stays whole at both ends of the line.
        const x = (k: number) => r1(7 + at(k) * (width - 14));
        // The first value is written on the side the line does not take.
        const first = y(values[0]), falls = y(values.find((v) => v !== values[0]) ?? values[0]) > first;
        return n ? (
          <>
            <Svg width={width} height={height}>
              <SvgLine x1={0} x2={width} y1={height - 0.5} y2={height - 0.5} stroke={colors.line2} strokeWidth={1} />
              <Polyline points={values.map((v, k) => `${x(k)},${y(v)}`).join(" ")} fill="none" stroke={ink} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {values.map((v, k) => <Circle key={k} cx={x(k)} cy={y(v)} r={k === n - 1 || k === picked ? 6 : 4} fill={ink} stroke={colors.bg} strokeWidth={2} />)}
            </Svg>
            <Txt as="label" maxFontSizeMultiplier={1.6} style={[styles.scale, { top: y(values[n - 1]) - 10 * scale, width: right, right: 0 }]}>{short(values[n - 1])}</Txt>
            {n > 1 ? <Txt as="legend" maxFontSizeMultiplier={1.6} style={{ position: "absolute", left: 0, top: falls ? Math.max(0, first - 10 - 18 * scale) : Math.min(height - 18 * scale, first + 10) }}>{short(values[0])}</Txt> : null}
          </>
        ) : null;
      }}
    </Frame>
  );
}

/** The last results of a sport played against someone, the oldest first (F6): a square each, a letter, never a colour alone. */
export function Outcomes({ sentence, detail, sense, action, rows, family }: Title & { rows: { kind: "gagne" | "nul" | "perdu"; letter: string; /** « 6 December 2026, Win ». */ said: string }[]; family?: string }) {
  return (
    <View style={{ gap: 12 }}>
      <Heading sentence={sentence} detail={detail} action={action} />
      <View style={styles.outcomes} accessibilityRole="list" testID="bilan">
        {rows.map((r, k) => (
          <View key={k} accessible accessibilityLabel={r.said} testID={`resultat-${r.kind}`} style={[styles.outcome, r.kind === "gagne" ? { backgroundColor: tint(family), borderColor: tint(family) } : r.kind === "nul" ? styles.draw : null]}>
            <Txt as="row" color={r.kind === "gagne" ? colors.bg : colors.tx} maxFontSizeMultiplier={1.6}>{r.letter}</Txt>
          </View>
        ))}
      </View>
      {sense ? <Txt as="legend" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{sense}</Txt> : null}
    </View>
  );
}

const STRENGTH = [0, 0.34, 0.56, 0.78, 1];
export type ProgrammeRow = { name: string; family: string; /** The sport, in place of its name. */ icon?: IconName; strengths: number[] };
/** « Which sports, which weeks? » One line per sport, one column per week, four strengths of colour. Once only, in Statistiques. */
export function Programme({ sentence, detail, action, rows, labels, marks = [] }: Title & { rows: ProgrammeRow[]; labels: string[]; marks?: Mark[] }) {
  const [width, setWidth] = useState(0);
  const names = useWindowDimensions().fontScale > 1.3;
  const n = labels.length, gap = 3, size = width ? (width - gap * (n - 1)) / n : 0;
  const strength = (v: number) => Math.min(4, Math.max(0, Math.round(v)));
  return (
    <View style={{ gap: 8 }}>
      <Heading sentence={sentence} detail={detail} action={action} />
      {rows.map((r) => (
        <View key={r.name} accessible accessibilityLabel={`${r.name}, ${r.strengths.map((v, k) => (strength(v) ? `${labels[k]} ${strength(v)}/4` : "")).filter(Boolean).join(", ")}`} style={names && !r.icon ? { gap: 4 } : styles.programme}>
          {r.icon ? <View style={styles.programmeIcon}><Icon name={r.icon} size={24} color={colors.tx} /></View> : <Txt as="label" style={names ? undefined : styles.programmeName}>{r.name}</Txt>}
          <View style={names && !r.icon ? { height: 18 } : { flex: 1, height: 18 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
            {size > 0 ? (
              <Svg width={width} height={18}>
                {r.strengths.map((v, k) => strength(v)
                  ? <Rect key={k} x={r1(k * (size + gap))} y={0} width={r1(size)} height={18} rx={radius.r1} fill={familyColors[r.family] ?? colors.tx2} fillOpacity={STRENGTH[strength(v)]} />
                  : <Circle key={k} cx={r1(k * (size + gap) + size / 2)} cy={9} r={1.5} fill={colors.massif} />)}
              </Svg>
            ) : null}
          </View>
        </View>
      ))}
      <View testID="programme-axe" style={rows[0]?.icon ? { marginLeft: 24 + ECART } : names ? undefined : { marginLeft: NOM + ECART }}><Axis marks={marks.length > 2 && rows[0]?.icon ? [marks[0]!, marks.at(-1)!] : marks} at={(k) => (k + 0.5) / Math.max(1, n)} /></View>
    </View>
  );
}

/** « À quoi va ton temps ? » Une barre couchée par sport, depuis zéro : la plus longue prend toute la place. Le nom et la valeur sont écrits. */
export function Parts({ sentence, detail, action, rows, ink }: Title & { rows: { name: string; family?: string; /** The sport, before its name. */ icon?: IconName; value: number; text: string; /** What is read, when it says more. */ said?: string }[]; ink?: string }) {
  const under = useWindowDimensions().fontScale > 1.3;
  const top = Math.max(0, ...rows.map((r) => r.value));
  return (
    <View style={{ gap: layout.titleGap }}>
      <Heading sentence={sentence} detail={detail} action={action} />
      {rows.map((r) => (
        <View key={r.name} accessible accessibilityLabel={`${r.name}, ${r.said ?? r.text}`} style={{ gap: 4 }}>
          <View style={[styles.part, under && { flexWrap: "wrap" }]}>
            {r.icon ? <Icon name={r.icon} size={22} color={ink ?? tint(r.family)} /> : null}
            <Txt as="row" style={{ flexGrow: 1, flexShrink: 1 }}>{r.name}</Txt>
            <Txt as="row">{r.text}</Txt>
          </View>
          <View style={styles.rail}><View testID="part" style={[styles.length, r.value > 0 ? null : styles.none, { width: `${top ? r1((r.value / top) * 100) : 0}%`, backgroundColor: ink ?? tint(r.family) }]} /></View>
        </View>
      ))}
    </View>
  );
}

export type KilometreRow = { n: number; nom: string; dit: string; temps: string; vitesse: number; rapide: boolean };
/** « Kilomètre par kilomètre » : une barre par kilomètre, plus longue quand il est plus rapide, son temps et ce qu'il a fait monter. Le plus rapide
    prend l'accent, et le dit. */
export function Kilometres({ rows, montees = null }: { rows: KilometreRow[]; montees?: string[] | null }) {
  const { fontScale } = useWindowDimensions();
  const vitesses = rows.map((r) => r.vitesse), bas = Math.min(...vitesses), haut = Math.max(...vitesses);
  const nom = Math.max(20, Math.max(...rows.map((r) => r.nom.length)) * 8) * Math.min(fontScale, 2);
  return (
    <View accessibilityRole="list">
      {rows.map((r) => {
        const x = haut > bas ? r1(28 + Math.min(1, (r.vitesse - bas) / (haut - bas)) * 72) : 72;
        return (
          <View key={r.n} accessible accessibilityLabel={[r.dit, montees?.[r.n - 1]].filter(Boolean).join(", ")} style={styles.kilometre} testID={`km-${r.n}`}>
            <Txt as="secondary" style={{ minWidth: nom }}>{r.nom}</Txt>
            <View style={styles.piste}><View testID="km-barre" style={[styles.allure, { width: `${x}%`, backgroundColor: r.rapide ? colors.cy : colors.bg4 }]} /></View>
            {montees ? <Txt as="secondary" style={styles.temps}>{montees[r.n - 1]}</Txt> : null}
            <Txt as="label" style={styles.temps}>{r.temps}</Txt>
          </View>
        );
      })}
    </View>
  );
}

const NOM = 100, ECART = 12;
/** L'icône d'un bouton est centrée dans sa cible : ce bord la remet sur la marge, et la cible n'agrandit pas la ligne. */
const BORD = (24 - TARGET) / 2;
const styles = StyleSheet.create({
  kilometre: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 30 },
  piste: { flex: 1, height: 14 },
  allure: { height: 14, borderRadius: radius.r1 },
  temps: { minWidth: 44, textAlign: "right" },
  heading: { flexDirection: "row", alignItems: "flex-start", gap: 4 },
  action: { marginVertical: BORD, marginRight: BORD },
  rail: { height: 8, borderRadius: radius.r1, backgroundColor: colors.bg2, overflow: "hidden" },
  part: { flexDirection: "row", alignItems: "center", gap: ECART },
  told: { position: "absolute" },
  /** Zero has no bar: a sliver would read as a little. */
  none: { minWidth: 0 },
  length: { height: "100%", minWidth: 4, borderTopRightRadius: radius.r1, borderBottomRightRadius: radius.r1 },
  reading: { minHeight: 22, justifyContent: "flex-end" },
  axis: { marginTop: 2 },
  mark: { position: "absolute", top: 0 },
  scale: { position: "absolute", textAlign: "right" },
  programme: { flexDirection: "row", alignItems: "center", gap: ECART },
  programmeName: { width: NOM },
  programmeIcon: { width: 24 },
  outcomes: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  outcome: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line4, borderRadius: radius.r2 },
  draw: { backgroundColor: colors.bg4, borderColor: colors.bg4 },
});
