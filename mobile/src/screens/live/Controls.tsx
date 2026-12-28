/* The three buttons of a session in progress, 72 high, reachable with one hand and with gloves (L2, SEA-15): stop, pause, and what the
   sport counts. Stopping is held for 600 ms; a short touch asks instead, so that a screen reader or an unsteady hand can stop too. */
import { useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { ask } from "../../components/Dialog";
import { Icon, type IconName } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { t } from "../../i18n";
import { haptic } from "../../lib/haptics";
import { useReducedMotion } from "../../lib/motion";
import { feuille } from "../../theme/mode";
import { colors, radius } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Txt } from "../../ui/Txt";

export const CONTROL_MIN = 72;
export const HOLD_MS = 600;

const Side = ({ icon, label }: { icon: IconName; label: string }) => (
  <>
    <Icon name={icon} size={24} color={colors.tx} />
    <Txt as="legend" color={colors.tx} numberOfLines={1} maxFontSizeMultiplier={1.3}>{label}</Txt>
  </>
);

export function StopButton({ onStop, disabled = false }: { onStop: () => void; disabled?: boolean }) {
  const reduced = useReducedMotion();
  const fill = useRef(new Animated.Value(0)).current;
  const held = useRef(false);
  const release = () => { fill.stopAnimation(); fill.setValue(0); };
  return (
    <Tap testID="live-finish" style={styles.side} disabled={disabled} haptics={false} delayLongPress={HOLD_MS}
      accessibilityLabel={t("live.go.stop")} accessibilityHint={t("live.go.stopHint")}
      onPressIn={() => { held.current = false; if (!reduced) Animated.timing(fill, { toValue: 1, duration: HOLD_MS, useNativeDriver: true }).start(); }}
      onPressOut={release}
      onLongPress={() => { held.current = true; haptic("success"); onStop(); }}
      onPress={async () => {
        if (held.current) return;
        haptic("light");
        if (await ask(t("live.go.stopTitle"), t("live.go.stopText"), { confirmLabel: t("live.go.stop"), cancelLabel: t("live.go.continue") })) onStop();
      }}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.fill, { transform: [{ scaleX: fill }] }]} />
      <Side icon="stop" label={t("live.go.stop")} />
    </Tap>
  );
}

export type SideAction = { label: string; icon: IconName; onPress: () => void; disabled?: boolean; testID: string; accessibilityLabel?: string; accessibilityHint?: string };

export function EffortControls({ running, busy, onStop, onToggle, action }: { running: boolean; busy: boolean; onStop: () => void; onToggle: () => void; action: SideAction | null }) {
  return (
    <View style={styles.row}>
      <StopButton onStop={onStop} disabled={busy} />
      <Button session icon={running ? "pause" : "play"} label={running ? t("live.go.pause") : t("live.go.resume")} disabled={busy} onPress={onToggle} style={styles.main} testID="live-toggle" />
      {action ? (
        <Tap testID={action.testID} style={styles.side} disabled={action.disabled} onPress={action.onPress} accessibilityLabel={action.accessibilityLabel ?? action.label} accessibilityHint={action.accessibilityHint} accessibilityState={{ disabled: !!action.disabled }}>
          <Side icon={action.icon} label={action.label} />
        </Tap>
      ) : null}
    </View>
  );
}

const styles = feuille(() => ({
  row: { flexDirection: "row", alignItems: "stretch", gap: 12 },
  main: { flex: 1, minHeight: CONTROL_MIN, borderRadius: radius.r3 },
  side: { width: 84, minHeight: CONTROL_MIN, borderRadius: radius.r3, backgroundColor: colors.bg2, alignItems: "center", justifyContent: "center", gap: 4, paddingHorizontal: 4, overflow: "hidden" },
  fill: { backgroundColor: colors.bg4, transformOrigin: "left" },
}));
