import { useEffect, useRef } from "react";
import { AccessibilityInfo, View } from "react-native";
import { useQueue } from "../data/queue";
import { t } from "../i18n";
import { useOnline } from "../lib/network";
import { feuille } from "../theme/mode";
import { colors, radius } from "../theme/tokens";
import { Icon } from "./Icon";
import { T } from "./Text";

/** The same three sentences as the website (js/app/shell.js): what waits, what will be sent, or, without an account, what stays here. */
function useOfflineText() {
  const { owner, items } = useQueue();
  return items.length ? t("common.offlineBannerWaiting", { count: items.length }) : owner ? t("common.offlineBanner") : t("common.offlineBannerHere");
}

/** `compact` (B2, GPS outing): one line that never wraps, for the fixed state slot of a screen whose figures must not move;
    a screen reader still hears the whole sentence. */
export function OfflineBanner({ compact = false }: { compact?: boolean } = {}) {
  const online = useOnline(), said = useOfflineText();
  if (online) return null;
  if (compact)
    return (
      <View style={styles.chip} accessible accessibilityLabel={said} testID="offline-banner">
        <Icon name="offline" size={14} color={colors.warn} />
        <T variant="label" color={colors.warn} numberOfLines={1}>{t("common.offline")}</T>
      </View>
    );
  return (
    <View style={styles.bar} testID="offline-banner">
      <Icon name="offline" size={16} color={colors.warn} />
      <T variant="label" color={colors.warn} style={{ flex: 1 }}>
        {said}
      </T>
    </View>
  );
}

/** Mounted once: what the screen reader hears when the network goes, and when it comes back. Several screens keep their banner alive under
    the one that is open, and a view that has just appeared is not read: the sentence is said from here, once. */
export function OfflineVoice() {
  const online = useOnline(), said = useOfflineText(), before = useRef(online);
  useEffect(() => {
    if (before.current === online) return;
    before.current = online;
    AccessibilityInfo.announceForAccessibility(online ? t("common.backOnline") : said);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);
  return null;
}

const styles = feuille(() => ({
  bar: { flexDirection: "row", gap: 8, alignItems: "center", paddingHorizontal: 16, paddingVertical: 8, backgroundColor: colors.warnSoft, borderBottomWidth: 1, borderBottomColor: "rgba(240,162,74,0.3)" },
  chip: { flexDirection: "row", gap: 6, alignItems: "center", paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.r1, backgroundColor: colors.warnSoft, flexShrink: 0 },
}));
