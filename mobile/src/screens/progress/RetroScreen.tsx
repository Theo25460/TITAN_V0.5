/* AUD-26: « TITAN Rétro » — the year in story cards, each shareable as a 1080×1920 picture. Computed on the phone. */
import { createRef, useMemo, useState, type RefObject } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { Button } from "../../components/Button";
import { Screen } from "../../components/Screen";
import { SHARE_CARD_SIZE, ShareCard } from "../../components/ShareCard";
import { EmptyState } from "../../components/States";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { EffortRules, Progress } from "../../core";
import { useLogs, usePrefs, useProfile } from "../../data/hooks";
import { useNavigation } from "@react-navigation/native";
import { formatDate, t, useLocale } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { buildRetro, periodBounds, retroYear } from "../../lib/retro";
import { shareCardImage } from "../../lib/shareImage";
import { colors, radius, space } from "../../theme/tokens";

export function RetroScreen({ route }: { route?: { params?: { year?: number; month?: number; week?: number } } } = {}) {
  const { active } = useLogs();
  const locale = useLocale();
  const navigation = useNavigation();
  const prefs = usePrefs();
  const profile = useProfile().data;
  const toast = useToast();
  const { width, height } = useWindowDimensions();
  const year = route?.params?.year ?? retroYear() ?? new Date().getFullYear();
  const month = route?.params?.month ?? null;
  const week = route?.params?.week;
  const period = useMemo(() => (week === undefined ? { year, month } : { week }), [week, year, month]);
  const { label, from } = periodBounds(period);
  const [busy, setBusy] = useState<number | null>(null);
  const cards = useMemo(() => {
    const cadence = prefs.weeklyGoalSessions ? Progress.cadence(active, { target: prefs.weeklyGoalSessions, pauses: prefs.cadencePauses }) : null;
    const level = Number(profile?.level) || 0;
    const rank = level ? { name: EffortRules.rank(level).name, level } : null;
    return buildRetro(active, { ...period, cadence, rank });
  }, [active, prefs, profile?.level, period, locale]);
  const refs = useMemo(() => cards.map(() => createRef<View>()), [cards]);
  // La carte et son bouton tiennent ensemble dans l'écran : on voit ce qu'on partage au moment de le partager.
  const scale = Math.min(1, (width - space.s4 * 2) / SHARE_CARD_SIZE.width, Math.max(0.5, (height - 352) / SHARE_CARD_SIZE.height));

  async function share(i: number) {
    setBusy(i);
    try {
      await shareCardImage(refs[i] as RefObject<unknown>, t("progress.retro.shareTitle", { period: label }));
    } catch (e) {
      toast({ kind: "err", title: t("progress.retro.shareError"), message: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  if (!cards.length)
    return (
      <Screen>
        <EmptyState icon="calendar" title={t("progress.retro.emptyTitle", { period: label })} text={t("progress.retro.emptyText")} action={t("progress.retro.import")} onAction={() => navigation.navigate("HistoryImport")} />
      </Screen>
    );
  return (
    <Screen>
      <T variant="h1">{week !== undefined ? t("progress.retro.myWeek", { date: formatDate(from, { day: "numeric", month: "long" }) }) : month == null ? t("progress.retro.myYear", { year }) : t("progress.retro.myMonth", { period: label })}</T>
      <T tone="muted">{t("progress.retro.intro")}</T>
      {cards.map((c, i) => (
        <View key={i} style={{ gap: space.s2, alignItems: "center" }} testID={`retro-card-${i}`}>
          <View style={{ width: SHARE_CARD_SIZE.width * scale, height: SHARE_CARD_SIZE.height * scale, overflow: "hidden", borderRadius: radius.r3, borderWidth: 1, borderColor: colors.line }}>
            <View style={{ transform: [{ scale }], transformOrigin: "top left" as never, width: SHARE_CARD_SIZE.width, height: SHARE_CARD_SIZE.height }}>
              <ShareCard data={c} />
            </View>
          </View>
          <Button small kind="secondary" icon="share" label={t("progress.retro.shareCard")} loading={busy === i} onPress={() => share(i)} testID={`retro-share-${i}`} />
        </View>
      ))}
      {/* Full-size copies, off-screen, are what gets captured at 1080×1920. */}
      <View style={styles.offscreen} pointerEvents="none">
        {cards.map((c, i) => (
          <ShareCard key={i} ref={refs[i]} data={c} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ offscreen: { position: "absolute", left: -10000, top: 0 } });
