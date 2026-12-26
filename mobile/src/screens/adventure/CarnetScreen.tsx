/* The notebook (L5, AVE-12): what has been lived. The rank, the four worlds with their lit beacons and stories, the faces met, then one
   line per collection, only when it exists. No condition here: the mission is on the map. */
import { useIsFocused } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useMemo, useRef, useState } from "react";
import { Image, StyleSheet, useWindowDimensions, View } from "react-native";
import { rankIdOf, RankCrest } from "../../components/Crest";
import { Icon } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { Carte, Codex, EffortRules, Format } from "../../core";
import { avatarImages, guardianImages } from "../../core/images";
import { useOwner } from "../../data/auth";
import type { AdventureWorld } from "../../data/adventureRpg";
import { useAtlasOuvert } from "../../data/atlas";
import { useAdventure, useLogs, usePrefs } from "../../data/hooks";
import { useJourney } from "../../data/journey";
import { useLiveFlag } from "../../data/live";
import { useSeason, useTitles } from "../../data/notebook";
import { t, useLocale } from "../../i18n";
import { localAvatar, localWorlds, rankName } from "../../lib/adventureAccess";
import { journalSteps } from "../../lib/badges";
import type { RootParams } from "../../navigation/types";
import { colors, layout, radius, spaces } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { ListRow, Progress, Section } from "../../ui/Rows";
import { Skeleton } from "../../ui/Skeleton";
import { LARGE, Txt } from "../../ui/Txt";
import { BadgesSheet, FaceSheet, RanksSheet, SeasonSheet, seasonLine, TaleSheet, type Face } from "./notebook";
import { LignesAtlas } from "../atlas/LignesAtlas";
import { Mark, PlacesSheet, QuestsSheet } from "./sheets";
import { useArrivals, useQuestLines, useReadyEncounter } from "./useNotebook";
import { useCapsules } from "../../data/capsules";

type Open = { name: "ranks" | "badges" | "season" | "places" | "quests" } | { name: "tale"; world: string } | { name: "face"; face: Face } | null;

export function CarnetScreen({ navigation, route }: NativeStackScreenProps<RootParams, "Carnet">) {
  useLocale();
  const owner = useOwner(), q = useAdventure(), s = q.data ?? null, prefs = usePrefs(), { active: logs } = useLogs();
  const { quests, reading, lines } = useQuestLines(), atlas = useAtlasOuvert(), titles = useTitles(owner), { season, join } = useSeason(owner), journey = useJourney(), live = useLiveFlag();
  const [open, setOpen] = useState<Open>(null), shut = () => setOpen(null);
  const [front, setFront] = useState(owner);
  if (front !== owner) { setFront(owner); setOpen(null); }
  const worlds = localWorlds(), partOf = (id: string) => s?.campaigns.find((c) => c.id === id);
  const world = worlds.find((w) => w.id === s?.selected_world) ?? worlds[0]!;
  const ready = useReadyEncounter(owner, world.id as AdventureWorld, (partOf(world.id)?.chapter ?? 0) > 0);
  const steps = useMemo(() => journalSteps(logs, { target: prefs.weeklyGoalSessions, pauses: prefs.cadencePauses }), [logs, prefs.weeklyGoalSessions, prefs.cadencePauses]);
  const model = useArrivals(owner, useIsFocused(), journey), line = seasonLine(season);
  // The letters to oneself open from here, the only way to them: the row stays without a letter, and says no number then.
  const mail = useCapsules().data, letters = mail ? mail.delivered.length + mail.waiting.length : 0;
  // A link may ask for one sheet: it opens once, as soon as what it shows is there.
  const asked = useRef(route.params?.sheet ?? null);
  useEffect(() => {
    if (!asked.current || !s || (asked.current === "season" && !line)) return;
    setOpen({ name: asked.current });
    asked.current = null;
  }, [s, line]);
  const { width, fontScale } = useWindowDimensions(), large = fontScale > LARGE, wide = width >= 700;

  if (!s) return (
    <Screen onRefresh={() => void q.refetch()} refreshing={q.isRefetching}>
      {q.isLoading && !q.isPaused ? <Skeleton rows={5} /> : (
        <View style={{ gap: 16 }}><Txt accessibilityRole="alert">{t("adventure.map.missing")}</Txt><Button kind="secondary" label={t("common.retry")} onPress={() => void q.refetch()} testID="carnet-retry" /></View>
      )}
    </Screen>
  );
  const rank = EffortRules.rank(s.level), next = EffortRules.RANKS.find((r) => r.level > s.level);
  const faces: Face[] = [
    ...worlds.filter((w) => (partOf(w.id)?.chapter ?? 0) >= 9).map((w) => ({ id: `guardian-${w.id}`, name: w.guardian, word: (partOf(w.id)?.chapter ?? 0) > 9 ? w.ending : w.chapters[8]!.story, image: guardianImages[w.id]!, character: false })),
    ...Codex.avatars.filter((a) => a.level <= s.level).map(localAvatar).map((a) => ({ id: a.id, name: a.name, word: a.role, image: avatarImages[a.id]!, character: true })),
  ];
  const badges = s.rewards.length + titles.length + steps.sessions.length + steps.hours.length;
  const encounters = (last = false) => <ListRow last={last} visual={<Mark name="compass" />} title={t("adventure.notebook.encounters")} detail={ready ? undefined : t("adventure.notebook.encountersHelp")} alert={ready ? t("adventure.notebook.encounterReady") : undefined} onPress={() => navigation.navigate("Rencontres", { id: world.id })} testID="carnet-encounters" />;
  return (
    <Screen onRefresh={() => void q.refetch()} refreshing={q.isRefetching}>
      <View style={{ gap: layout.section }} testID="carnet">
        <Tap onPress={() => setOpen({ name: "ranks" })} accessibilityLabel={`${t("adventure.notebook.grades")}. ${rankName(rank.level, rank.name)}. ${next ? t("adventure.notebook.level", { level: s.level, rank: rankName(next.level, next.name), next: next.level }) : t("adventure.notebook.levelLast", { level: s.level })}`} style={[styles.rank, large && styles.stacked]} testID="carnet-rank">
          <RankCrest rank={rankIdOf(s.level)} size={92} />
          <View style={large ? { gap: 6 } : styles.rankText}>
            <Txt as="screen" accessibilityRole="text">{rankName(rank.level, rank.name)}</Txt>
            <Txt as="secondary">{next ? t("adventure.notebook.level", { level: s.level, rank: rankName(next.level, next.name), next: next.level }) : t("adventure.notebook.levelLast", { level: s.level })}</Txt>
            <View style={{ marginTop: 6 }}><Progress value={s.xp} max={s.next_level_xp} label={t("adventure.notebook.xp", { n: Format.number(s.xp), total: Format.number(s.next_level_xp), next: s.level + 1 })} /></View>
          </View>
        </Tap>
        {ready ? encounters(true) : null}
        {atlas ? <LignesAtlas quetes={Carte.ouvertes(lines)} onQuetes={() => setOpen({ name: "quests" })} /> : null}
        <View style={wide ? styles.faces : { gap: 12 }}>
          {worlds.map((w) => {
            const n = Carte.allumees(partOf(w.id));
            const inside = (
              <>
                <Txt as="section" accessibilityRole="text" style={{ flexShrink: 1 }}>{w.name}</Txt>
                <Txt as="secondary">{t("adventure.notebook.of", { n, total: 9 })}</Txt>
                <View style={styles.rounds}>{Array.from({ length: 9 }, (_, i) => <View key={i} style={[styles.round, i < n && styles.done]}>{i < n ? <Icon name="ascent" size={14} color={spaces.aventure.ink} strokeWidth={2.2} /> : null}</View>)}</View>
              </>
            );
            return n ? <Tap key={w.id} onPress={() => setOpen({ name: "tale", world: w.id })} accessibilityLabel={t("adventure.notebook.stories", { world: w.name, count: n })} style={[styles.world, wide && styles.half]} testID={`carnet-world-${w.id}`}>{inside}</Tap>
              : <View key={w.id} accessible accessibilityLabel={`${w.name}, ${t("adventure.notebook.of", { n, total: 9 })}`} style={[styles.world, wide && styles.half]} testID={`carnet-world-${w.id}`}>{inside}</View>;
          })}
        </View>
        {faces.length ? (
          <Section first title={t("adventure.notebook.met")}>
            <View style={styles.faces}>
              {faces.map((f) => (
                <Tap key={f.id} onPress={() => setOpen({ name: "face", face: f })} accessibilityLabel={f.name} style={[styles.face, large ? { width: "47%" } : wide && { width: "15%" }]} testID={`carnet-face-${f.id}`}>
                  <View style={styles.portrait}><Image source={f.image} style={styles.whole} resizeMode="cover" accessible={false} accessibilityIgnoresInvertColors /></View>
                  <Txt as="label">{f.name}</Txt>
                </Tap>
              ))}
            </View>
          </Section>
        ) : null}
        <View testID="carnet-lines">
          {ready ? null : encounters()}
          {live ? <ListRow visual={<Mark name="mountain" />} title={t("adventure.notebook.camp")} detail={t("adventure.notebook.campHelp")} onPress={() => navigation.navigate("Camp")} testID="carnet-camp" /> : null}
          <ListRow visual={<Mark name="medal" />} title={t("adventure.notebook.badges")} note={Format.number(badges)} onPress={() => setOpen({ name: "badges" })} testID="carnet-badges" />
          {line ? <ListRow visual={<Mark name="calendar" />} title={t("adventure.notebook.season")} detail={line} onPress={() => setOpen({ name: "season" })} testID="carnet-season" /> : null}
          {model ? <ListRow visual={<Mark name="pin" />} title={t("adventure.notebook.places")} note={Format.number(model.earned.length)} onPress={() => setOpen({ name: "places" })} testID="carnet-places" /> : null}
          <ListRow last visual={<Mark name="send" />} title={t("common.nav.capsules")} note={letters ? Format.number(letters) : undefined} onPress={() => navigation.navigate("Capsules")} testID="carnet-letters" />
        </View>
      </View>
      {open?.name === "ranks" ? <RanksSheet level={s.level} xp={s.xp} total={s.next_level_xp} milestones={model?.careerEarned ?? []} onClose={shut} /> : null}
      {open?.name === "tale" ? <TaleSheet snapshot={s} owner={owner} world={worlds.find((w) => w.id === open.world)!} onClose={shut} onSession={(id) => { shut(); navigation.navigate("SessionDetail", { id }); }} /> : null}
      {open?.name === "face" ? <FaceSheet face={open.face} onClose={shut} onChoose={() => { shut(); navigation.navigate("Profile"); }} /> : null}
      {open?.name === "badges" ? <BadgesSheet snapshot={s} titles={titles} kept={quests?.souvenirs} steps={steps} onClose={shut} /> : null}
      {open?.name === "season" && season ? <SeasonSheet season={season} busy={join.isPending} failed={join.isError} onJoin={(id, on) => join.mutate({ id, on })} onClose={shut} /> : null}
      {open?.name === "quests" ? <QuestsSheet lines={lines} {...reading} onClose={shut} onSession={() => { shut(); navigation.navigate("NewSession"); }} /> : null}
      {open?.name === "places" ? <PlacesSheet model={model} loading={journey.loading} onRetry={journey.refresh} onClose={shut} onSources={() => { shut(); navigation.navigate("Sources"); }} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  rank: { flexDirection: "row", alignItems: "center", gap: 16 },
  stacked: { flexDirection: "column", alignItems: "flex-start" },
  rankText: { flex: 1, gap: 2 },
  world: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 12, rowGap: 12, padding: 16, borderRadius: radius.r3, backgroundColor: colors.bg2 },
  rounds: { width: "100%", flexDirection: "row", justifyContent: "space-between", gap: 4 },
  round: { flex: 1, maxWidth: 28, aspectRatio: 1, borderRadius: 28 / 2, borderWidth: 1.5, borderColor: colors.line3, alignItems: "center", justifyContent: "center" },
  done: { backgroundColor: spaces.aventure.accent, borderColor: spaces.aventure.accent },
  faces: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  face: { width: "30.5%", gap: 6 },
  half: { width: "48.9%" },
  // Written in full: a bundled image carries its own pixel size.
  whole: { width: "100%", height: "100%" },
  portrait: { width: "100%", aspectRatio: 0.82, borderRadius: radius.r2, backgroundColor: colors.bg2, overflow: "hidden" },
});
