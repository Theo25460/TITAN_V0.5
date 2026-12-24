/* AUD-38: « Ce jour-là » on the QG — a session from exactly a month or a year ago, one tap to see it again. */
import { useNavigation } from "@react-navigation/native";
import { useMemo } from "react";
import { Sports } from "../core";
import type { TrainingLog } from "../core/types";
import { memoryOfTheDay } from "../lib/memories";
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
