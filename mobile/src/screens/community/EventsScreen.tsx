/* « Événements »: a week that was held gives its credits, then what all of TITAN moves forward together. The quests of the week and of the
   month, the season and the titles are in Aventure (L5). Every rule stays on the server: this screen reads, explains and asks. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { StyleSheet, View } from "react-native";
import { Card } from "../../components/Card";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { cadenceClaim } from "../../data/api";
import { useOwner } from "../../data/auth";
import { t, useLocale } from "../../i18n";
import type { RootParams } from "../../navigation/types";
import { layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Block, Empty } from "../../ui/Rows";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { Failed, Notes } from "./parts";
import { cadenceKey, useFlagsState, useHeldWeeks, useShared } from "./reads";
import { SharedOne, sharedOnes, useShareds } from "./TogetherSheet";
import { useAct } from "./useAct";

/** What can be collected now, then what can be joined: only the first of them has the full button. */
export function EventsScreen({ navigation }: NativeStackScreenProps<RootParams, "Events">) {
  useLocale();
  const owner = useOwner();
  const held = useHeldWeeks(owner), shared = useShared(owner), flags = useFlagsState(owner);
  const { take, busy, notice } = useShareds(owner);
  const claim = useAct(owner);
  const all = sharedOnes(shared.quest, shared.goal, null);
  const first = held.weeks.length ? null : all.find((k) => k.open && !k.joined), any = held.weeks.length + all.length > 0;
  return (
    <Screen padded={false} space="cercle" refreshing={false} onRefresh={() => { void held.refetch(); void shared.refetch(); }} testID="events">
      <View style={styles.body}>
        {held.weeks.map((w, i) => (
          <Block key={w.week}>
            <View style={styles.week} testID={`held-${w.week}`}>
              <Txt as="section">{t(w.now ? "community.events.weekHeld" : "community.events.lastWeekHeld")}</Txt>
              <Txt>{t("community.events.heldDays", { count: w.days, goal: w.target })}</Txt>
              <Button kind={i ? "secondary" : "primary"} label={t("community.events.claimCredits", { reward: w.reward })} loading={claim.busy === w.week} disabled={!!claim.busy} testID={`claim-held-${w.week}`}
                onPress={() => void claim.act(w.week, () => cadenceClaim(owner, w.week), { social: false, read: [cadenceKey(owner)], done: t("community.events.creditsToast", { reward: w.reward }) })} />
            </View>
          </Block>
        ))}
        {all.length ? <View>{all.map((k, i) => <SharedOne key={k.id} k={k} full={k === first} line={i > 0} busy={busy} onTake={(on) => void take(k, on, false)} />)}</View> : null}
        {held.failed ? <Failed text={t("community.events.error")} onRetry={() => { void held.refetch(); }} /> : null}
        {shared.failed ? <Failed text={t("community.together.error")} onRetry={() => { void shared.refetch(); }} /> : null}
        {notice ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite">{notice}</Txt> : null}
        {any || held.failed || shared.failed ? null : held.loading || shared.loading || flags.loading ? <Skeleton rows={4} />
          : <Empty sentence={t("community.events.none")} action={t("community.events.toChallenges")} onAction={() => navigation.navigate("Tabs", { screen: "Community", params: { vue: "defis" } })} />}
        {all.length ? <Notes lines={[t("community.common.ninety"), t("community.together.own")]} /> : null}
      </View>
    </Screen>
  );
}

/** The one thing worth knowing about events right now, or null: a week to collect, else a common quest to join. Only what the page shows. */
export function useEventsTeaser(): { line: string; tone: "amber" | undefined } | null {
  useLocale();
  const owner = useOwner();
  const [week] = useHeldWeeks(owner).weeks, { quest } = useShared(owner);
  if (week) return { line: t("community.events.teaserHeld", { reward: week.reward }), tone: "amber" };
  return quest && !quest.joined && quest.state === "open" ? { line: t("community.events.teaserCommon", { title: quest.title }), tone: undefined } : null;
}

/** Compact entry for the Accueil. */
export function EventsTeaser({ onPress }: { onPress: () => void }) {
  const teaser = useEventsTeaser();
  if (!teaser) return null;
  return (
    <Card onPress={onPress} tone={teaser.tone} accessibilityLabel={t("community.events.teaserLabel", { line: teaser.line })} testID="events-teaser">
      <T variant="eyebrow" tone="accent">{t("community.events.title")}</T>
      <T variant="bodyStrong">{teaser.line}</T>
    </Card>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.margin, paddingTop: 16, paddingBottom: 32, gap: 24 },
  week: { gap: 12 },
});
