/* The pieces the views of Communauté share: faces, a progress made of steps, the one tinted block, an answer to give, lines to read. */
import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { Avatar } from "../../components/Avatar";
import { Signe } from "../../components/Crest";
import { Icon, type IconName } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { Cime } from "../../core";
import { useSpace } from "../../theme/space";
import { colors, layout, radius } from "../../theme/tokens";
import { ButtonRow, TARGET } from "../../ui/Button";
import { Banner, Block, Progress } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";
import { t } from "../../i18n";

/** My portrait, read from what this phone already holds: a face never costs a call. */
export const useMyFace = (owner: string) => useQueryClient().getQueryData<{ avatar?: string }>(["adventure", owner])?.avatar ?? "scout";

/** What a sheet showed stays drawn while it slides away. */
export function useLast<V>(value: V | null | undefined): V | null {
  const last = useRef<V | null>(null);
  if (value !== null && value !== undefined) last.current = value;
  return value ?? last.current;
}

/** Somebody: the portrait they chose (`id`), else the mountain of their identifier (`who`); with neither, their initial, never the face of another. */
export type Somebody = { id?: string | null; who?: string | null; name?: string | null };
export function Face({ id, who, name, size = 44 }: Somebody & { size?: number }) {
  if (who || Cime.choisi(id)) return <Avatar id={id} person={who} size={size} />;
  return <View style={[styles.initial, { width: size, height: size, borderRadius: size / 2 }]}><Txt as={size > 40 ? "row" : "label"} maxFontSizeMultiplier={1.2} accessible={false}>{(name?.trim() || "?").charAt(0).toUpperCase()}</Txt></View>;
}

/** The hollow square of what is not a person: everybody, a finished challenge, a club. */
/** `dessin` : l'insigne que la nouvelle annonce, à la place du signe. */
export const Mark = ({ icon, dessin, framed = true }: { icon: IconName; dessin?: string; framed?: boolean }) => (
  <View style={[styles.mark, framed && styles.framed]}>{dessin ? <Signe cle={dessin} /> : <Icon name={icon} size={24} color={colors.tx} />}</View>
);

function Faces({ people }: { people: Somebody[] }) {
  return <View style={styles.faces} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{people.slice(0, 3).map((p, i) => <View key={i} style={[styles.face, i > 0 && { marginLeft: -12 }]}><Face {...p} size={36} /></View>)}</View>;
}

/** Cut into steps while they can be counted, full beyond. */
export function Steps({ value, max, label, tone = "space", height = 12 }: { value: number; max: number; label: string; tone?: "space" | "other"; height?: number }) {
  const space = useSpace();
  if (max > 14 || max % 1 || max < 1) return <Progress value={value} max={max} label={label} tone={tone} />;
  const done = Math.min(max, Math.floor(value));
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max, now: done }} style={styles.steps}>
      {Array.from({ length: max }, (_, i) => <View key={i} style={[styles.step, { height, backgroundColor: i < done ? (tone === "space" ? space.accent : colors.tx) : colors.bg4 }]} />)}
    </View>
  );
}

/** What we move forward together: one block on the screen, the rest is in rows. */
export function GroupBlock({ title, left, faces, value, max, label, sentence, onPress, testID }: { title: string; left: string; faces: Somebody[]; value: number; max: number; label: string; sentence: string; onPress: () => void; testID?: string }) {
  return (
    <Tap onPress={onPress} accessibilityLabel={[title, left, sentence].join(", ")} testID={testID} style={styles.tap}>
      <Block>
        <View style={styles.head}><Txt as="section" style={styles.grow}>{title}</Txt><Txt as="secondary">{left}</Txt></View>
        <View style={styles.together}><Faces people={faces} /><View style={styles.grow}><Steps value={value} max={max} label={label} /></View></View>
        <Txt style={{ marginTop: 8 }}>{sentence}</Txt>
      </Block>
    </Tap>
  );
}

/** Something received: who, what, two answers. Only the first of the screen has the full button. */
export type Received = { id: string; face?: ReactNode; title: string; detail: string; yes: { label: string; name?: string; onPress: () => Promise<unknown>; testID?: string }; no: { label: string; name?: string; onPress: () => Promise<unknown>; testID?: string }; /** Report or block. */ control?: ReactNode; /** What it is made of, drawn under its words. */ drawing?: ReactNode; /** Read it before answering. */ open?: () => void };
export function Answer({ item, first, busy, testID }: { item: Received; first: boolean; busy: boolean; testID?: string }) {
  const beside = (item.face ? 58 : 0) + (item.control ? 58 : 0);
  const said = <>{item.face}<View style={styles.main}><Txt as="row" beside={beside}>{item.title}</Txt><Txt as="secondary" beside={beside}>{item.detail}</Txt></View></>;
  return (
    <View style={styles.answer} testID={testID}>
      <View style={styles.who}>
        {item.open ? <Tap onPress={item.open} accessibilityLabel={`${item.title}, ${item.detail}`} style={[styles.who, styles.grow]} testID={testID ? `${testID}-open` : undefined}>{said}</Tap> : said}
        {item.control}
      </View>
      {item.drawing}
      <ButtonRow buttons={[
        { label: item.yes.label, accessibilityLabel: item.yes.name, kind: first ? "primary" : "secondary", disabled: busy, onPress: item.yes.onPress, testID: item.yes.testID },
        { label: item.no.label, accessibilityLabel: item.no.name, kind: "secondary", disabled: busy, onPress: item.no.onPress, testID: item.no.testID },
      ]} />
    </View>
  );
}

/** One person and their part, in a list. Someone I do not know has no figure: no bar, that would read as zero. */
export function PartRow({ face, name, detail, value, max, amount, label, mine = false, last = false, control, testID }: { face?: ReactNode; name: string; detail?: string; value?: number | null; max?: number; amount?: string; label?: string; mine?: boolean; last?: boolean; control?: ReactNode; testID?: string }) {
  const beside = (face ? 58 : 0) + (amount ? 72 : 0) + (control ? 58 : 0);
  return (
    <View style={[styles.part, !last && styles.line]} testID={testID}>
      {face}
      <View style={styles.main}>
        <Txt as="row" beside={beside}>{name}</Txt>
        {detail ? <Txt as="secondary" beside={beside}>{detail}</Txt> : null}
        {value !== null && value !== undefined && max ? <Progress value={value} max={max} label={label ?? name} tone={mine ? "space" : "other"} /> : null}
      </View>
      {amount ? <Txt as="label">{amount}</Txt> : null}
      {control}
    </View>
  );
}

/** Rules, to read once: short lines, quiet. */
export function Notes({ lines, testID }: { lines: (string | null | undefined | false)[]; testID?: string }) {
  const said = lines.filter(Boolean) as string[];
  if (!said.length) return null;
  return <View style={styles.notes} testID={testID}>{said.map((l) => <View key={l} style={styles.note}><Txt as="secondary" accessible={false}>•</Txt><Txt as="secondary" style={styles.grow}>{l}</Txt></View>)}</View>;
}

/** A choice inside a form: its question, then the answers. */
export const Group = ({ title, children }: { title: string; children: ReactNode }) => <View style={styles.group}><Txt as="row">{title}</Txt>{children}</View>;
export const Chips = ({ label, children }: { label?: string; children: ReactNode }) => <View style={styles.chips} accessibilityLabel={label}>{children}</View>;

/** One reading failed: the rest of the screen lives. */
export const Failed = ({ text, onRetry }: { text: string; onRetry: () => void }) => <View style={styles.failed}><Banner text={text} action={t("common.retry")} onAction={onRetry} /></View>;

const styles = StyleSheet.create({
  initial: { alignItems: "center", justifyContent: "center", backgroundColor: colors.bg4 },
  mark: { width: 32, height: TARGET, alignItems: "center", justifyContent: "center" },
  framed: { width: 44, height: 44, borderRadius: radius.r2, backgroundColor: colors.bg2 },
  faces: { flexDirection: "row" },
  face: { borderRadius: 20, borderWidth: 2, borderColor: colors.bg2 },
  steps: { flexDirection: "row", gap: 4 },
  step: { flex: 1, borderRadius: radius.r1 },
  tap: { borderRadius: radius.r3 },
  head: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 12 },
  together: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8 },
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  answer: { gap: 12, paddingBottom: 16 },
  who: { flexDirection: "row", alignItems: "center", gap: 14 },
  main: { flex: 1, gap: 4 },
  part: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: layout.row, paddingVertical: 10 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line2 },
  notes: { gap: 6 },
  note: { flexDirection: "row", gap: 8 },
  group: { gap: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", columnGap: 8 },
  failed: { marginHorizontal: -layout.margin },
});
