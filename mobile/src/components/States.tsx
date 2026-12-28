import { useEffect, useRef } from "react";
import { Animated, View, type DimensionValue } from "react-native";
import { errorMessage } from "../lib/errors";
import { useReducedMotion } from "../lib/motion";
import { feuille } from "../theme/mode";
import { colors, radius, space } from "../theme/tokens";
import { Mark } from "./Brand";
import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";
import { T } from "./Text";
import { t } from "../i18n";

/** `brand`: a first-time screen ("your journal starts here") wears the TITAN mark instead of a generic icon, so even an empty page feels like home. */
export function EmptyState({ icon = "compass", title, text, action, onAction, brand = false }: { icon?: IconName; title: string; text?: string; action?: string; onAction?: () => void; brand?: boolean }) {
  return (
    <View style={styles.box}>
      {brand ? <Mark size={56} testID="empty-brand" /> : <Icon name={icon} size={44} color={colors.tx} />}
      <T variant="h3">
        {title}
      </T>
      {text ? (
        <T variant="small">
          {text}
        </T>
      ) : null}
      {action && onAction ? <Button label={action} onPress={onAction} style={{ alignSelf: "stretch", marginTop: space.s2 }} /> : null}
    </View>
  );
}

export function ErrorState({ error, onRetry, title = t("common.loadError") }: { error: unknown; onRetry?: () => void; title?: string }) {
  return (
    <View style={styles.box} accessibilityRole="alert">
      <Icon name="alert" size={44} color={colors.err} />
      <T variant="h3">
        {title}
      </T>
      <T variant="small">
        {errorMessage(error)}
      </T>
      {onRetry ? <Button label={t("common.retry")} kind="secondary" icon="restore" onPress={onRetry} style={{ alignSelf: "stretch", marginTop: space.s2 }} /> : null}
    </View>
  );
}

export function Skeleton({ height = 18, width = "100%", style }: { height?: number; width?: DimensionValue; style?: object }) {
  const reduced = useReducedMotion();
  const pulse = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.sequence([Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }), Animated.timing(pulse, { toValue: 0.5, duration: 700, useNativeDriver: true })]));
    loop.start();
    return () => loop.stop();
  }, [pulse, reduced]);
  return <Animated.View style={[{ height, width, borderRadius: radius.r1, backgroundColor: colors.bg3, opacity: pulse }, style]} />;
}

export function LoadingCards({ count = 3, label = t("common.loadingLabel") }: { count?: number; label?: string }) {
  return (
    <View style={{ gap: space.s4 }} accessibilityLabel={label} accessibilityRole="progressbar">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={styles.card}>
          <Skeleton width="40%" height={12} />
          <Skeleton width="80%" height={22} />
          <Skeleton width="60%" height={14} />
        </View>
      ))}
    </View>
  );
}

const styles = feuille(() => ({
  box: { alignItems: "flex-start", gap: space.s2, padding: space.s5, borderRadius: radius.r3, backgroundColor: colors.bg2 },
  card: { gap: 10, padding: space.s4, borderRadius: radius.r3, backgroundColor: colors.bg2 },
}));
