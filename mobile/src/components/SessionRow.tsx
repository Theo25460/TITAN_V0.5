import { StyleSheet, View } from "react-native";
import { Format, Progress, Sports } from "../core";
import type { TrainingLog } from "../core/types";
import { colors, familyColors, space } from "../theme/tokens";
import { Icon } from "./Icon";
import { Tap } from "./Pressable";
import { T } from "./Text";
import { describeSync } from "../data/history";
import { t } from "../i18n";
import type { MatchBadge } from "../lib/matchBadge";

export function sessionHeadline(log: TrainingLog) {
  const ex = log.details?.exercises;
  if (log.unit === "km") return Format.distance(Number(log.val));
  if (log.unit === "m") return `${Format.number(Number(log.val))} m`;
  if (ex?.length) return t("session.row.exercises", { count: ex.length });
  if (log.unit === "min") return Format.duration(Number(log.val));
  if (log.unit === "h") return Format.duration(Number(log.val) * 60);
  return `${Format.number(Number(log.val))} ${log.unit || ""}`.trim();
}

export function SessionRow({ log, onPress, record = false, match = null }: { log: TrainingLog; onPress: () => void; record?: boolean; match?: MatchBadge | null }) {
  const fam = Sports.familyOf(log.sport);
  const m = Progress.minutesOf(log);
  const pending = log.syncStatus && log.syncStatus !== "confirmed";
  // V1.6.1: the words of the website journal (src/core/web/sync-state.js), from what the provisional entry carries.
  const sync = pending ? describeSync({ log, item: { status: log.syncStatus === "error" ? "error" : "pending", attempts: log.syncAttempts, reason: log.syncReason, code: log.syncCode } }) : null;
  const detail = [m.minutes ? m.estimated ? t("session.row.estimated", { duration: Format.duration(m.minutes) }) : Format.duration(m.minutes) : null, log.syncStatus === "confirmed" && log.xp ? `+${log.xp} XP` : null, sync ? sync.short : null].filter(Boolean).join(" · ");
  return (
    <Tap onPress={onPress} accessibilityLabel={[Sports.label(log.sport), sessionHeadline(log), Format.relativeDay(log.date), record ? t("session.row.currentRecord") : null, match ? match.a11y : null, sync ? sync.label.toLowerCase() : null].filter(Boolean).join(", ")} style={styles.tap}>
      <View style={styles.row}>
        <View style={styles.icon}>
          <Icon name={Sports.iconOf(log.sport)} size={20} color={familyColors[fam]} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="bodyStrong" numberOfLines={1}>
            {Sports.label(log.sport)} · {sessionHeadline(log)}
          </T>
          <T variant="caption" tone="faint" numberOfLines={1}>
            {Format.relativeDay(log.date)} {Format.time(log.date)}
            {detail ? ` · ${detail}` : ""}
          </T>
        </View>
        {match ? (
          <View testID={`journal-match-${match.kind}`} style={[styles.badge, match.kind === "review" && styles.badgeReview]}>
            <T variant="caption" tone={match.kind === "review" ? "amber" : "muted"} numberOfLines={1}>{match.label}</T>
          </View>
        ) : null}
        {record ? <Icon name="trophy" size={18} color={colors.am} /> : null}
        {pending ? <Icon name={log.syncStatus === "error" ? "alert" : "offline"} size={18} color={log.syncStatus === "error" ? colors.err : colors.warn} /> : null}
        <Icon name="chevron" size={18} color={colors.tx4} />
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  tap: { borderRadius: 4 },
  badge: { paddingHorizontal: space.s2, paddingVertical: 2, borderRadius: 999, borderWidth: 1, borderColor: colors.line, maxWidth: 110 },
  badgeReview: { borderColor: colors.am, backgroundColor: colors.amSoft },
  row: { flexDirection: "row", alignItems: "center", gap: space.s3, paddingVertical: space.s3, minHeight: 60, borderBottomWidth: 1, borderBottomColor: colors.line },
  icon: { width: 28, height: 40, alignItems: "flex-start", justifyContent: "center" },
});
