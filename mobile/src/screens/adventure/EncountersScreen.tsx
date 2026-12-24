/* The encounters of a world (L5): the optional stories with all their gestures, away from the map. Same order as the website: the
   encounter in progress, the answer to give, the trails between two worlds, the chronicles of the group. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useRef, useState } from "react";
import { type ScrollView, View } from "react-native";
import { AdventureChronicles } from "../../components/AdventureChronicles";
import { AdventureConsequence } from "../../components/AdventureConsequence";
import { AdventureEncounters } from "../../components/AdventureEncounters";
import { AdventureQuests } from "../../components/AdventureQuests";
import { Screen } from "../../components/Screen";
import { useOwner } from "../../data/auth";
import type { AdventureWorld } from "../../data/adventureRpg";
import { useAdventure } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { localWorlds } from "../../lib/adventureAccess";
import type { RootParams } from "../../navigation/types";
import { layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Chip } from "../../ui/Controls";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";

export function EncountersScreen({ navigation, route }: NativeStackScreenProps<RootParams, "Rencontres">) {
  useLocale();
  const owner = useOwner(), q = useAdventure(), s = q.data ?? null, worlds = localWorlds();
  const asked = route.params?.id, focus = route.params?.focus;
  const begun = worlds.filter((w) => (s?.campaigns.find((c) => c.id === w.id)?.chapter ?? 0) > 0);
  const world = worlds.find((w) => w.id === (asked ?? s?.selected_world)) ?? worlds[0]!, open = begun.some((w) => w.id === world.id);
  const scroller = useRef<ScrollView>(null), [goal, setGoal] = useState(focus ?? null);
  useEffect(() => setGoal(focus ?? null), [focus, world.id]);
  /** A link names one part: the page goes to it once it has its place. */
  const here = (part: string) => (e: { nativeEvent: { layout: { y: number } } }) => { if (goal === part) scroller.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y), animated: false }); };
  if (!s) return (
    <Screen>{q.isLoading && !q.isPaused ? <Skeleton rows={4} /> : <View style={{ gap: 16 }}><Txt accessibilityRole="alert">{t("adventure.map.missing")}</Txt><Button kind="secondary" label={t("common.retry")} onPress={() => void q.refetch()} /></View>}</Screen>
  );
  return (
    <Screen ref={scroller} onScrollBeginDrag={() => setGoal(null)}>
      <View testID="encounters-page">
        <View style={{ gap: layout.section }}>
          {begun.length > 1 ? (
            <View accessibilityRole="radiogroup" accessibilityLabel={t("adventure.meet.worlds")} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {begun.map((w) => <Chip key={w.id} label={w.name} selected={w.id === world.id} onPress={() => navigation.setParams({ id: w.id, focus: undefined })} testID={`encounters-world-${w.id}`} />)}
            </View>
          ) : null}
          {open ? <AdventureEncounters owner={owner} world={world.id as AdventureWorld} /> : <Txt testID="encounters-none">{t("adventure.meet.none")}</Txt>}
        </View>
        {/* Each part brings its own space above it: a part with nothing to say leaves no hole. */}
        <View onLayout={here("retour")}><AdventureConsequence owner={owner} world={world.id as AdventureWorld} /></View>
        <View onLayout={here("indices")}><AdventureQuests owner={owner} world={world.id} onGo={(id) => navigation.setParams({ id, focus: "indices" })} /></View>
        <View onLayout={here("chroniques")}><AdventureChronicles owner={owner} world={world.id} /></View>
      </View>
    </Screen>
  );
}
