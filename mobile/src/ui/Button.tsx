import { createContext, useContext, useRef, type ComponentProps } from "react";
import { ActivityIndicator, Platform, type StyleProp, StyleSheet, useWindowDimensions, View, type ViewStyle } from "react-native";
import { Icon, type IconName } from "../components/Icon";
import { Tap } from "../components/Pressable";
import { t } from "../i18n";
import { useSpace } from "../theme/space";
import { colors, layout, radius, spaces } from "../theme/tokens";
import { LARGE, Txt } from "./Txt";

/** 44 pt on iOS, 48 dp on Android. */
export const TARGET = Platform.OS === "android" ? layout.targetAndroid : layout.target;

/** What a quiet button or a hollow square is filled with. On a tinted block, the page shows through it, as on the website (.bloc .bt.c). */
export const FillContext = createContext<string | null>(null);

/** While an asynchronous action started here still runs, a second press is a double tap, not a second intention (V12-41). */
function useOnce(onPress?: () => void | Promise<unknown>) {
  const running = useRef(false);
  if (!onPress) return undefined;
  return () => {
    if (running.current) return;
    const result = onPress() as unknown;
    if (!result || typeof (result as Promise<unknown>).then !== "function") return;
    running.current = true;
    const done = () => { running.current = false; };
    (result as Promise<unknown>).then(done, done);
  };
}

/** One primary button per screen: lime when it starts or saves a session, otherwise the colour of the space. Verb and object. */
export function Button({ label, onPress, kind = "primary", session = false, icon, loading = false, disabled = false, expanded, style, accessibilityLabel, accessibilityHint, testID }: {
  label: string; /** When the word alone does not say what it acts on, in a list: it starts with that word. */ accessibilityLabel?: string; onPress?: () => void | Promise<unknown>; kind?: "primary" | "secondary" | "text" | "danger"; session?: boolean; icon?: IconName;
  loading?: boolean; disabled?: boolean; /** The button opens and closes a part of the screen. */ expanded?: boolean; style?: StyleProp<ViewStyle>; accessibilityHint?: string; testID?: string;
}) {
  const here = useSpace();
  const space = session ? spaces.seance : here;
  const press = useOnce(onPress);
  const fill = useContext(FillContext) ?? colors.bg2;
  const off = loading || disabled;
  const { bg, fg } = {
    primary: session ? { bg: colors.signal, fg: colors.signalInk } : { bg: space.accent, fg: space.ink },
    secondary: { bg: fill, fg: colors.tx },
    text: { bg: "transparent", fg: space.accent },
    danger: { bg: colors.errSoft, fg: colors.err },
  }[kind];
  return (
    <Tap testID={testID} onPress={off ? undefined : press} disabled={off} accessibilityLabel={accessibilityLabel ?? label} accessibilityHint={accessibilityHint} accessibilityState={{ disabled: off, busy: loading, ...(expanded === undefined ? {} : { expanded }) }}
      style={[styles.button, kind === "text" && styles.text, { backgroundColor: bg }, style]}>
      {loading ? <ActivityIndicator color={fg} size="small" /> : icon ? <Icon name={icon} size={20} color={fg} strokeWidth={2} /> : null}
      <Txt as="button" beside={2 * (kind === "text" ? styles.text : styles.button).paddingHorizontal + (loading || icon ? 28 : 0)} color={fg} center style={styles.label}>{label}</Txt>
    </Tap>
  );
}

/** Two buttons of the same weight, side by side; one under the other with a large text. */
export function ButtonRow({ buttons, testID }: { buttons: readonly Omit<ComponentProps<typeof Button>, "style">[]; testID?: string }) {
  const large = useWindowDimensions().fontScale > LARGE;
  return (
    <View testID={testID} style={{ flexDirection: large ? "column" : "row", gap: large ? 10 : 12 }}>
      {buttons.map((b) => <Button key={b.label} {...b} style={large ? undefined : { flex: 1 }} />)}
    </View>
  );
}

/** An icon alone always has a name. `dot`: something is waiting behind it, and the name says so. */
export function IconButton({ icon, label, onPress, dot = false, disabled = false, color = colors.tx, testID, dotTestID }: { icon: IconName; label: string; onPress?: () => void; dot?: boolean; disabled?: boolean; color?: string; testID?: string; dotTestID?: string }) {
  const space = useSpace();
  return (
    <Tap testID={testID} onPress={onPress} disabled={disabled} accessibilityLabel={label} accessibilityState={disabled ? { disabled } : undefined} borderless style={styles.icon}>
      <Icon name={icon} size={24} color={disabled ? colors.tx4 : color} />
      {dot ? <View testID={dotTestID} style={[styles.dot, { backgroundColor: space.accent }]} /> : null}
    </Tap>
  );
}

/** The way back of a page that draws its own bar: the sign the system puts on the other pages, a chevron on iPhone, an arrow on Android (F38). */
export function BackButton({ onPress, testID }: { onPress: () => void; testID?: string }) {
  return (
    <Tap testID={testID} onPress={onPress} accessibilityRole="button" accessibilityLabel={t("common.back")} borderless style={styles.icon}>
      {Platform.OS === "ios" ? <Icon name="chevronLeft" size={24} color={colors.tx} /> : <View style={styles.turned}><Icon name="arrow" size={24} color={colors.tx} /></View>}
    </Tap>
  );
}

const styles = StyleSheet.create({
  turned: { transform: [{ scaleX: -1 }] },
  button: { minHeight: layout.button, borderRadius: radius.r2, paddingHorizontal: 18, paddingVertical: 8, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, overflow: "hidden" },
  text: { minHeight: TARGET, paddingHorizontal: 12, paddingVertical: 4 },
  label: { flexShrink: 1 },
  icon: { width: TARGET, height: TARGET, alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", top: 8, right: 8, width: 12, height: 12, borderRadius: 12 / 2, borderWidth: 2, borderColor: colors.bg },
});
