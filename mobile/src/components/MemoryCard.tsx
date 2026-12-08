/* AUD-38: « Ce jour-là » on the QG — a session from exactly a month or a year ago, one tap to see it again. */
import { useNavigation } from "@react-navigation/native";
import { useMemo } from "react";
import { Sports } from "../core";
import type { TrainingLog } from "../core/types";
import { memoryOfTheDay, selfVsLastYear } from "../lib/memories";
import { Card } from "./Card";
import { sessionHeadline } from "./SessionRow";
import { T } from "./Text";
import { t } from "../i18n";

export function MemoryCard({ logs }: { logs: TrainingLog[] }) {
  const navigation = useNavigation();
  const memory = useMemo(() => memoryOfTheDay(logs), [logs]);
  if (!memory) return null;
  const { log } = memory;
  return (
    <Card onPress={() => navigation.navigate("SessionDetail", { id: log.id })} accessibilityLabel={t("home.memory.a11y", { label: memory.label, sport: Sports.label(log.sport), headline: sessionHeadline(log) })} testID="qg-memory">
      <T variant="eyebrow" tone="amber">{memory.label}</T>
      <T variant="bodyStrong">{Sports.label(log.sport)} · {sessionHeadline(log)}</T>
      <T variant="small">{memory.yearsAgo ? t("home.memory.yearsText") : t("home.memory.monthText")}</T>
    </Card>
  );
}

/** AUD-39: « Toi contre toi » — the last 30 days against the same 30 days a year earlier. */
export function SelfComparisonCard({ logs }: { logs: TrainingLog[] }) {
  const c = useMemo(() => selfVsLastYear(logs), [logs]);
  if (!c) return null;
  const pct = Math.round(c.ratio * 100);
  const line = Math.abs(pct) < 3 ? t("home.memory.selfSame") : pct > 0 ? t("home.memory.selfUp", { pct }) : t("home.memory.selfDown", { pct });
  return (
    <Card tone="ruled" style={{ gap: 6 }} testID="self-vs-last-year">
      <T variant="title">{t("home.memory.selfTitle")}</T>
      <T variant="bodyStrong">{line}</T>
      <T variant="small">
        {t("home.memory.selfSessions", { count: c.sessions[0], before: c.sessions[1] })} · {t("home.memory.selfDays", { count: c.activeDays[0], before: c.activeDays[1] })} · {t("home.memory.selfHours", { now: Math.round(c.minutes[0] / 60), before: Math.round(c.minutes[1] / 60) })}
      </T>
    </Card>
  );
}
