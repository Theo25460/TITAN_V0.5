/* V1.6.6 — what this phone holds of the account history, when it is offline or while the history is still arriving (the same
   sentence as the website, src/core/web/history-window.js describe). Nothing when the copy is complete and the phone online. */
import { View } from "react-native";
import { Format, HistoryWindow, type HistoryCoverage } from "../core";
import { formatDate, getLocale, t, useLocale } from "../i18n";
import { useOnline } from "../lib/network";
import { feuille } from "../theme/mode";
import { colors } from "../theme/tokens";
import { Icon } from "./Icon";
import { T } from "./Text";

/* C2 — the module (src/core/web/history-window.js describe) writes its sentence in French: French shows it unchanged; English and
   German rebuild it from the coverage itself (count, total, oldest session, last check), the same facts in the same order. */
function localText(c: HistoryCoverage, d: { state: string; text: string }, online: boolean, loading: boolean): string {
  if (getLocale() === "fr") return d.text;
  if (d.state === "complete") {
    const sessions = t("common.sessions", { count: c.count });
    return c.checkedAt ? t("progress.coverage.completeChecked", { sessions, date: formatDate(c.checkedAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) }) : t("progress.coverage.complete", { sessions });
  }
  if (d.state === "none") return online ? t("progress.coverage.loading") : t("progress.coverage.noneOffline");
  const date = c.oldest ? formatDate(c.oldest, { day: "numeric", month: "long", year: "numeric" }) : "—";
  const count = c.total !== null && c.total > c.count ? t("progress.coverage.countOf", { count: Format.number(c.count), total: Format.number(c.total) }) : Format.number(c.count);
  const head = online ? t("progress.coverage.partial", { date, count }) : t("progress.coverage.partialOffline", { date, count });
  const next = loading && online ? t("progress.coverage.nextLoading") : online ? t("progress.coverage.nextSync") : t("progress.coverage.nextNetwork");
  return `${head} ${next} ${t("progress.coverage.partialTotals", { date })}`;
}

export function CoverageNote({ coverage, loading = false }: { coverage: HistoryCoverage | null; loading?: boolean }) {
  const online = useOnline();
  useLocale();
  const d = HistoryWindow.describe(coverage, { online, loading });
  if (!d) return null;
  const tone = d.tone === "warn" ? colors.warn : colors.tx2;
  return (
    <View style={[styles.note, d.tone === "warn" ? styles.warn : null]} accessibilityRole="text" accessibilityLiveRegion="polite" testID={`coverage-${d.state}`}>
      <Icon name={online ? "cloud" : "offline"} size={16} color={tone} />
      <T variant="small" beside={44} color={tone} style={{ flex: 1 }}>
        {coverage ? localText(coverage, d, online, loading) : d.text}
      </T>
    </View>
  );
}
const styles = feuille(() => ({
  note: { flexDirection: "row", gap: 8, alignItems: "flex-start", padding: 10, borderRadius: 10, backgroundColor: colors.bg3 },
  warn: { backgroundColor: colors.warnSoft },
}));
