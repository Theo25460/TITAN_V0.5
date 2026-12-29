import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { haptic } from "../lib/haptics";
import { useReducedMotion } from "../lib/motion";
import { colors, motion, radius, space, TOUCH } from "../theme/tokens";
import { MessageView } from "../ui/Message";
import { Icon } from "./Icon";
import { Tap } from "./Pressable";
import { T } from "./Text";

type Toast = { id: number; kind: "ok" | "err" | "info" | "warn"; title: string; message?: string; /** A reversible action says so: one tap undoes it, no "are you sure?" beforehand. */ action?: { label: string; onPress: () => void }; /** The short message of src/ui/Message: one sentence, five seconds. */ short?: boolean };
export const ToastContext = createContext<(t: Omit<Toast, "id">) => void>(() => {});
export const useToast = () => useContext(ToastContext);
/** A screen whose bottom sheet holds the next action gives the short message a place inside it: laid over the screen, the message would hide that action. */
const PlaceContext = createContext<{ toast: Toast | null; done: () => void; take: () => () => void }>({ toast: null, done: () => {}, take: () => () => {} });
export function MessagePlace({ active }: { active: boolean }) {
  const { toast, done, take } = useContext(PlaceContext);
  useEffect(() => (active ? take() : undefined), [active, take]);
  return active && toast?.short ? <ToastView key={toast.id} toast={toast} onDone={done} placed /> : null;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [places, setPlaces] = useState(0);
  const counter = useRef(0);
  const take = useCallback(() => { setPlaces((n) => n + 1); return () => setPlaces((n) => n - 1); }, []);
  const show = useCallback((t: Omit<Toast, "id">) => {
    counter.current += 1;
    setToast({ ...t, id: counter.current });
    haptic(t.kind === "ok" ? "success" : t.kind === "err" ? "error" : "light");
    AccessibilityInfo.announceForAccessibility([t.title, t.message].filter(Boolean).join(". "));
  }, []);
  const id = toast?.id, done = useCallback(() => setToast((c) => (c?.id === id ? null : c)), [id]);
  const place = useMemo(() => ({ toast, done, take }), [toast, done, take]);
  return (
    <ToastContext.Provider value={show}>
      <PlaceContext.Provider value={place}>{children}</PlaceContext.Provider>
      {toast && !(toast.short && places > 0) ? <ToastView key={toast.id} toast={toast} onDone={done} /> : null}
    </ToastContext.Provider>
  );
}

function ToastView({ toast, onDone, placed = false }: { toast: Toast; onDone: () => void; placed?: boolean }) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const y = useRef(new Animated.Value(reduced ? 0 : 40)).current;
  const o = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (!reduced) Animated.parallel([Animated.timing(y, { toValue: 0, duration: 220, useNativeDriver: true }), Animated.timing(o, { toValue: 1, duration: 220, useNativeDriver: true })]).start();
    let alive = true;
    let t: ReturnType<typeof setTimeout> | undefined;
    if (!toast.short) t = setTimeout(onDone, toast.action ? 6500 : toast.message ? 4200 : 2800);
    // Android lets a person ask for more time to read and act: the phone answers with the longer delay.
    else AccessibilityInfo.getRecommendedTimeoutMillis(motion.toast).catch(() => motion.toast).then((ms) => { if (alive) t = setTimeout(onDone, Math.max(motion.toast, ms)); });
    return () => { alive = false; clearTimeout(t); };
  }, [o, y, onDone, reduced, toast.message, toast.action, toast.short]);
  if (toast.short) return (
    <Animated.View pointerEvents="box-none" style={[placed ? styles.placed : [styles.wrap, { bottom: insets.bottom + 92 }], { opacity: o, transform: [{ translateY: y }] }]} testID={placed ? "message-placed" : "message-over"}>
      <MessageView text={toast.title} action={toast.action} onDone={onDone} />
    </Animated.View>
  );
  const tint = { ok: colors.ok, err: colors.err, info: colors.cy, warn: colors.warn }[toast.kind];
  return (
    <Animated.View pointerEvents={toast.action ? "box-none" : "none"} style={[styles.wrap, { bottom: insets.bottom + 92, opacity: o, transform: [{ translateY: y }] }]}>
      <View style={[styles.toast, { borderColor: tint }]}>
        <Icon name={toast.kind === "ok" ? "check" : toast.kind === "err" ? "alert" : "info"} size={20} color={tint} />
        <View style={{ flex: 1 }}>
          <T variant="bodyStrong">{toast.title}</T>
          {toast.message ? <T variant="small">{toast.message}</T> : null}
        </View>
        {toast.action ? (
          <Tap
            onPress={() => {
              toast.action!.onPress();
              onDone();
            }}
            accessibilityLabel={toast.action.label}
            style={styles.action}
            testID="toast-action"
          >
            <T variant="title" tone="accent">
              {toast.action.label}
            </T>
          </Tap>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: space.s4, right: space.s4 },
  placed: { flexShrink: 0, paddingHorizontal: 8, paddingTop: 8 },
  action: { minHeight: TOUCH, minWidth: TOUCH, paddingHorizontal: space.s3, alignItems: "center", justifyContent: "center", borderRadius: radius.r2 },
  toast: { flexDirection: "row", gap: space.s3, alignItems: "center", padding: space.s4, borderRadius: radius.r2, backgroundColor: colors.bg3, borderWidth: 1, elevation: 8, shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
});
