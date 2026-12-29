import { Children, isValidElement, useContext, type ReactNode } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { Icon, type IconName } from "../components/Icon";
import { Tap } from "../components/Pressable";
import { useSpace } from "../theme/space";
import { teinte } from "../theme/teintes";
import { colors, layout, radius } from "../theme/tokens";
import { Button, FillContext, TARGET } from "./Button";
import { Figure, fits, InkContext, InsetContext, LARGE, lineOf, Txt, wordOf } from "./Txt";

/** The mark of a sport, in ink. `framed`: on the pale ground of its family. The colour never speaks alone: the name of the sport is always beside it. */
export function Sport({ icon, family, framed = false, large = false, ink }: { icon: IconName; family: string; framed?: boolean; /** Alone at the head of a screen, on its own colour. */ large?: boolean; /** On a colour: its ink. */ ink?: string }) {
  const fill = useContext(FillContext) ?? colors.bg2;
  if (large) return <Icon name={icon} size={96} color={ink ?? colors.tx} />;
  return (
    <View style={[styles.sport, framed && [styles.framed, { backgroundColor: teinte(family) ?? fill }]]}>
      <Icon name={icon} size={24} color={ink ?? colors.tx} />
    </View>
  );
}

/** A row: a mark, a name, one detail, a value or a chevron. The whole row is the target. With a large text the value goes under the
    name instead of being cut; a short text (`note`) does so as soon as it no longer fits beside the name. */
export function ListRow({ visual, visualWidth = 44, title, mark, detail, alert, alertTone = "attention", value, unit, under, note, control, danger = false, onPress, selected, circle = false, chevron = selected === undefined, last = false, dense = false, accessibilityLabel, testID }: {
  visual?: ReactNode; /** Its width, when it is wider than a mark or a face. */ visualWidth?: number; title: string; /** Un petit signe à côté du nom, et son mot pour l'oreille. */ mark?: { icon: IconName; label: string }; detail?: string; /** Ce qui attend la personne, sous le détail. */ alert?: string; /** « space » pour une nouvelle, « default » au village : l’ambre reste aux records. */ alertTone?: "attention" | "space" | "default";
  value?: string; unit?: string; /** La seconde mesure, sous la première. */ under?: string; /** A short text at the end, instead of a figure. */ note?: string;
  /** A switch at the end: it is the target, not the row. */ control?: ReactNode; /** What cannot be undone. */ danger?: boolean;
  onPress?: () => void; /** true or false: one choice of a list. */ selected?: boolean; /** The list opens without an answer (an agreement): an empty circle shows where it goes. */ circle?: boolean; chevron?: boolean; last?: boolean; /** Une longue liste de deux lignes par rangée, sans icône. */ dense?: boolean; accessibilityLabel?: string; testID?: string;
}) {
  const space = useSpace();
  const { width, fontScale } = useWindowDimensions(), inset = useContext(InsetContext);
  // What the mark, the switch, the tick or the chevron take on the line: the rest is for the name, whose words stay whole.
  const beside = (visual ? visualWidth + 14 : 0) + (mark ? 26 : 0) + (control ? (isValidElement(control) && control.type === Button ? 120 : 66) : selected || (onPress && chevron) ? 32 : 0);
  // The name keeps 45 % of the row. A figure too long for the rest takes what the longest word of the name leaves; if that is not enough, it
  // goes under the name, as with a large text. Without this the edge cut it: « 8 Std. 36 Min. » on a phone of 360 points.
  const row = width - 2 * layout.margin - inset, free = row - beside - 14, words = Math.max(wordOf("row", title, fontScale), wordOf("secondary", detail ?? "", fontScale), wordOf("secondary", alert ?? "", fontScale));
  const long = value ? Math.ceil(Math.max(lineOf("figureRow", value, fontScale) + (unit ? lineOf("secondary", ` ${unit}`, fontScale) : 0), lineOf("secondary", under ?? "", fontScale))) : 0;
  const large = fontScale > LARGE || long > free - words, tight = !large && long > free - row * 0.45;
  const figure = !value ? null : under ? <View style={large ? undefined : styles.figures} testID="row-figure"><Figure value={value} unit={unit} /><Txt as="secondary">{under}</Txt></View> : <Figure value={value} unit={unit} />;
  const word = <Txt as="row" beside={beside} tone={danger ? "error" : undefined} style={mark ? styles.shrink : note && !value ? styles.name : undefined}>{title}</Txt>;
  const name = mark ? <View style={styles.marked}>{word}<View testID="row-mark"><Icon name={mark.icon} size={18} color={colors.am} /></View></View> : word;
  const body = (
    <>
      {visual}
      <View style={[styles.main, tight && { minWidth: Math.floor(free - long) }]} testID="row-main">
        {note && !value ? <View style={styles.names} testID="row-names">{name}<Txt as="secondary" beside={beside}>{note}</Txt></View> : name}
        {detail ? <Txt as="secondary" beside={beside}>{detail}</Txt> : null}
        {alert ? <Txt as="secondary" beside={beside} tone={alertTone}>{alert}</Txt> : null}
        {large ? figure : null}
      </View>
      {large ? null : figure}
      {control}
      {selected ? <Icon name="check" size={22} color={space.accent} strokeWidth={2} /> : circle && selected === false ? <View style={styles.circle} testID="row-circle" /> : onPress && chevron ? <Icon name="chevron" size={20} color={colors.tx2} /> : null}
    </>
  );
  const box = [styles.row, dense && styles.dense, !last && styles.line];
  if (!onPress) return <View accessible={!control} accessibilityLabel={accessibilityLabel} style={box} testID={testID}>{body}</View>;
  const said = accessibilityLabel ?? [title, mark?.label, detail, value ? `${value}${unit ? ` ${unit}` : ""}` : note, under, alert].filter(Boolean).join(", ");
  return (
    <Tap onPress={onPress} testID={testID} style={box} accessibilityLabel={said} accessibilityRole={selected === undefined ? "button" : "radio"} accessibilityState={selected === undefined ? undefined : { checked: selected }}>
      {body}
    </Tap>
  );
}

/** The top of a screen: the way back if there is one, the title, two icons at most. With a large text the title goes under them. */
export function ScreenHead({ title, before, children }: { title: string; before?: ReactNode; children?: ReactNode }) {
  const { fontScale, width } = useWindowDimensions();
  // Two targets of 48 points beside it, or three: what is left is for the title.
  const taken = layout.margin + 8 + TARGET * (Children.toArray(children).length + (before ? 1 : 0)) + 8;
  const large = fontScale > LARGE || fontScale > fits("screen", title, width - taken);
  if (!large) return <View style={[styles.head, before ? { paddingLeft: 8 } : null]}>{before}<Txt as="screen" style={{ flex: 1 }}>{title}</Txt>{children}</View>;
  return (
    <View>
      <View style={[styles.head, { paddingLeft: 8, justifyContent: "flex-end" }]}>{before}<View style={{ flex: 1 }} />{children}</View>
      <Txt as="screen" style={{ paddingHorizontal: layout.margin, paddingBottom: 8 }}>{title}</Txt>
    </View>
  );
}

/** A title and its content, laid on the ground of the screen: no card around it. */
export function Section({ title, first = false, children }: { title?: string; first?: boolean; children: ReactNode }) {
  return (
    <View style={[styles.section, first && { marginTop: 0 }]}>
      {title ? <Txt as="section">{title}</Txt> : null}
      {children}
    </View>
  );
}

/** A tinted block says « this is the priority », and two at most on a screen. Amber is kept for a record. */
export function Block({ tone = "quiet", children }: { tone?: "quiet" | "record"; children: ReactNode }) {
  const inset = useContext(InsetContext);
  return (
    <InkContext.Provider value={null}>
      <FillContext.Provider value={colors.bg}>
        <InsetContext.Provider value={inset + 2 * styles.block.padding}>
          <View style={[styles.block, { backgroundColor: colors.bg2 }]}>{children}</View>
        </InsetContext.Provider>
      </FillContext.Provider>
    </InkContext.Provider>
  );
}

/** Un petit tableau à lire : la première colonne nomme la ligne, les autres sont alignées à droite. Une ligne se lit d'un trait. */
export function Table({ head, rows, testID }: { head: string[]; rows: string[][]; testID?: string }) {
  const cell = (text: string, k: number, as: "legend" | "label" | "secondary") => <Txt key={k} as={as} style={[styles.cell, k > 0 && styles.right]}>{text}</Txt>;
  return (
    <View accessibilityRole="list">
      <View style={styles.tableRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{head.map((h, k) => cell(h, k, "legend"))}</View>
      {rows.map((r, i) => (
        <View key={i} accessible accessibilityLabel={r.map((v, k) => (v ? `${head[k]} ${v}` : "")).filter(Boolean).join(", ")} style={styles.tableRow} testID={testID ? `${testID}-${i + 1}` : undefined}>
          {r.map((v, k) => cell(v, k, k ? "label" : "secondary"))}
        </View>
      ))}
    </View>
  );
}

/** Progress, 8 points high. Cyan for the level and a goal, the colour of the space for a mission or a challenge, grey for others. */
export function Progress({ value, max, label, tone = "progress" }: { value: number; max: number; label: string; tone?: "progress" | "space" | "other" }) {
  const space = useSpace();
  const share = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }} style={styles.track}>
      <View style={[styles.fill, { width: `${share * 100}%`, backgroundColor: { progress: colors.cy, space: space.accent, other: colors.tx2 }[tone] }]} />
    </View>
  );
}

/** One line under the header: offline, or something that waits. Nothing when all is well. */
export function Banner({ text, action, onAction }: { text: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.banner} accessibilityLiveRegion="polite">
      <View style={styles.pin} />
      <Txt as="secondary" beside={18} color={colors.tx} style={{ flex: 1, paddingVertical: 8 }}>{text}</Txt>
      {action ? <Button kind="text" label={action} onPress={onAction} /> : null}
    </View>
  );
}

/** Nothing yet: an image of what will be there, one sentence, one button. */
export function Empty({ image, sentence, action, onAction }: { image?: ReactNode; sentence: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ gap: 16 }}>
      {image}
      <Txt>{sentence}</Txt>
      {action ? <Button kind="secondary" label={action} onPress={onAction} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sport: { width: 32, height: TARGET, alignItems: "center", justifyContent: "center" },
  framed: { width: 44, height: 44, borderRadius: radius.r2 },
  head: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 56, paddingLeft: layout.margin, paddingRight: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: layout.row, paddingVertical: 10, overflow: "hidden" },
  dense: { minHeight: 64, paddingVertical: 8 },
  circle: { width: 22, height: 22, borderRadius: 22 / 2, borderWidth: 2, borderColor: colors.tx2 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line2 },
  main: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: "45%", gap: 2 },
  names: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 14, rowGap: 2 },
  name: { flexGrow: 1 },
  marked: { flexDirection: "row", alignItems: "center", gap: 6 },
  shrink: { flexShrink: 1 },
  figures: { alignItems: "flex-end", gap: 2 },
  section: { marginTop: layout.section, gap: layout.titleGap },
  block: { borderRadius: radius.r3, padding: 20, gap: 4 },
  tableRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 30 },
  cell: { flex: 1 },
  right: { textAlign: "right" },
  track: { height: layout.bar, borderRadius: layout.bar / 2, backgroundColor: colors.bg4, overflow: "hidden" },
  fill: { height: "100%", borderRadius: layout.bar / 2 },
  banner: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: TARGET, paddingLeft: layout.margin, paddingRight: 8, backgroundColor: colors.bg2 },
  pin: { width: 8, height: 8, borderRadius: 8 / 2, backgroundColor: colors.warn },
});
