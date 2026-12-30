import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useReducedMotion } from "../lib/motion";
import { SpaceProvider } from "../theme/space";
import { colors, radius, space, type SpaceTheme } from "../theme/tokens";
import { Button } from "../ui/Button";
import { Txt } from "../ui/Txt";
import { Icon } from "./Icon";
import { t } from "../i18n";

/* TITAN dialogs (V12-08). One drop-in replacement for the system alert so every confirmation looks and behaves like TITAN:
   dark card, primary action in the colour of the open screen, red only for what is really destructive, 48 dp buttons that wrap on large fonts, the Android back
   gesture and a tap outside both mean "cancel". The signature is the one of Alert.alert on purpose: `Alert.alert(title, message, buttons)`.
   Dialogs queue instead of replacing each other; a button runs once even if it is tapped twice. */

export type DialogButton = { text: string; style?: "default" | "cancel" | "destructive"; onPress?: () => unknown };
type Entry = { id: number; title: string; message?: string; buttons: DialogButton[]; onDismiss?: () => void; plain?: boolean };

let counter = 0;
let queue: Entry[] = [];
let listener: ((current: Entry | null) => void) | null = null;

const emit = () => listener?.(queue[0] ?? null);

/** The dialog API: same shape as the system Alert so call sites could be migrated mechanically. Nothing here ever opens a system dialog. */
export const Alert = {
  alert(title: string, message?: string, buttons?: DialogButton[], options?: { /** Closed without a button, when none of them means « cancel ». */ onDismiss?: () => void; /** No sign above the title: a friendly question, not a notice. */ plain?: boolean }) {
    const list = buttons?.length ? buttons : [{ text: t("common.ok"), style: "default" as const }];
    // No system fallback, ever: if the host is not mounted yet (very early start), the question waits and appears the moment it is.
    queue.push({ id: ++counter, title, message, buttons: list, onDismiss: options?.onDismiss, plain: options?.plain });
    if (queue.length === 1) emit();
  },
};

/** A yes/no question in a TITAN dialog, as a promise: `true` only when the confirm button was chosen (back, tap outside and cancel are `false`). */
export function ask(title: string, message: string, { confirmLabel = t("common.continue"), cancelLabel = t("common.notNow"), destructive = false, plain }: { plain?: boolean;  confirmLabel?: string; cancelLabel?: string; /** What is confirmed cannot be undone: in red. */ destructive?: boolean } = {}): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: cancelLabel, style: "cancel", onPress: () => resolve(false) },
      { text: confirmLabel, ...(destructive ? { style: "destructive" as const } : {}), onPress: () => resolve(true) },
    ], { plain });
  });
}

/** Test helper: forget every pending dialog. */
export function resetDialogs() {
  queue = [];
  emit();
}

function settle(id: number) {
  if (queue[0]?.id !== id) return false;
  queue = queue.slice(1);
  emit();
  return true;
}

type Etape = { index?: number; routes: { name: string; state?: unknown }[] };
/** The name of the screen in front, from the state the navigation gives: the last one of the last stack. */
export function openRoute(state: unknown): string | undefined {
  const s = state as Etape | undefined, route = s?.routes?.[s.index ?? s.routes.length - 1];
  return route ? openRoute(route.state) ?? route.name : undefined;
}

/** Mount once near the root (inside the safe area provider), outside any screen: `here` tells the space of the one that is open. */
export function DialogHost({ here }: { here?: () => SpaceTheme }) {
  const [current, setCurrent] = useState<Entry | null>(queue[0] ?? null);
  useEffect(() => {
    listener = setCurrent;
    setCurrent(queue[0] ?? null);
    return () => {
      if (listener === setCurrent) listener = null;
    };
  }, []);
  return current ? <SpaceProvider space={here?.() ?? "qg"}><DialogView key={current.id} entry={current} /></SpaceProvider> : null;
}

function DialogView({ entry }: { entry: Entry }) {
  const reduced = useReducedMotion();
  const done = useRef(false);
  const cancel = entry.buttons.find((b) => b.style === "cancel");
  const destructive = entry.buttons.some((b) => b.style === "destructive");
  // Actions first (in the given order), the cancel choice last: the safe way out is always the same place.
  const ordered = [...entry.buttons.filter((b) => b.style !== "cancel"), ...(cancel ? [cancel] : [])];

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility([entry.title, entry.message].filter(Boolean).join(". "));
  }, [entry.message, entry.title]);

  const choose = useCallback(
    (button?: DialogButton) => {
      if (done.current) return;
      done.current = true;
      settle(entry.id);
      // The handler runs after the dialog left, so a handler that opens another dialog or navigates never races with this one.
      const next = button ? button.onPress : entry.onDismiss;
      if (next) setTimeout(() => void Promise.resolve(next()).catch(() => {}), 0);
    },
    [entry.id, entry.onDismiss],
  );

  // Back gesture and tap outside: the cancel choice when there is one, otherwise simply close (a lone "OK" is a notice).
  const dismiss = useCallback(() => choose(cancel ?? (entry.buttons.length === 1 ? entry.buttons[0] : undefined)), [cancel, choose, entry.buttons]);

  return (
    <Modal visible transparent animationType={reduced ? "none" : "fade"} onRequestClose={dismiss} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.wrap} testID="titan-dialog">
        <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} accessibilityLabel={t("common.close")} accessibilityRole="button">
          <View style={styles.scrim} />
        </Pressable>
        <View style={[styles.card, destructive && styles.cardDanger]} accessibilityViewIsModal accessibilityRole="alert">
          {entry.plain ? null : <View style={[styles.badge, destructive && { backgroundColor: colors.errSoft }]}>
            <Icon name={destructive ? "alert" : "info"} size={22} color={destructive ? colors.err : colors.tx2} />
          </View>}
          <Txt as="section" center>{entry.title}</Txt>
          {entry.message ? (
            <ScrollView style={styles.body} contentContainerStyle={{ paddingVertical: 2 }}>
              <Txt as="secondary" center>{entry.message}</Txt>
            </ScrollView>
          ) : null}
          <View style={styles.actions}>
            {ordered.map((b, i) => {
              const kind = b.style === "cancel" ? (ordered.length === 1 ? "primary" : "text") : b.style === "destructive" ? "danger" : i === 0 ? "primary" : "secondary";
              return (
                <Button
                  key={`${b.text}-${i}`}
                  label={b.text}
                  kind={kind}
                  onPress={() => choose(b)}
                  testID={`dialog-${b.style ?? "default"}-${i}`}
                />
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: space.s5, paddingVertical: space.s6 },
  scrim: { flex: 1, backgroundColor: colors.scrim },
  card: { width: "100%", maxWidth: 420, maxHeight: "92%", gap: space.s3, padding: space.s5, borderRadius: radius.r3, backgroundColor: colors.bg2, borderWidth: 1, borderColor: colors.line2, elevation: 12, shadowColor: "#000", shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } },
  cardDanger: { borderColor: colors.err },
  badge: { alignSelf: "center", width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg3 },
  body: { flexGrow: 0 },
  actions: { gap: space.s2, marginTop: space.s2 },
});
