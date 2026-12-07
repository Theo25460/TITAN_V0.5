import { useNavigation } from "@react-navigation/native";
import { useMemo } from "react";
import { Image, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { JourneyPreview } from "../../components/JourneyCard";
import { useOwner } from "../../data/auth";
import { useLiveFlag } from "../../data/live";
import { localWorld, unitText, worldAccess } from "../../lib/adventureAccess";
import { AdventureHelp } from "../../components/AdventureHelp";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Icon } from "../../components/Icon";
import { ProgressBar } from "../../components/Progress";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { Shade } from "../../components/Shade";
import { Section } from "../../components/Section";
import { ErrorState, LoadingCards } from "../../components/States";
import { T } from "../../components/Text";
import { AdventureRules, Codex, Format, Progress, Sports } from "../../core";
import { getLocale, t, useLocale } from "../../i18n";
import { heroImage, worldImages } from "../../core/images";
import { useAdventure, useLogs, usePrefs } from "../../data/hooks";
import { useOnline } from "../../lib/network";
import { navigateHref } from "../../navigation/href";
import { colors, radius, space, TOUCH } from "../../theme/tokens";

/** Aventure: « where am I in my world ». The world being walked through is the header; then ONE chapter (what it asks, what it
    gives, one action), the four worlds, and what is optional (trails, quests, collection). The character lives in Profil and the
    figures in Progrès: neither is repeated here. Everything earned comes from the server snapshot. */
type WeeklyQuest = ReturnType<typeof AdventureRules.weeklyQuestPaths>["main"] & { sport?: string };
/** The weekly paths of the website (renaissance-engine.js) rebuilt from their ids, in the app language. */
function localQuest(q: WeeklyQuest): WeeklyQuest {
  if (q.id === "sport-rhythm" && q.sport) {
    const sport = Sports.label(q.sport);
    return { ...q, name: t("adventure.weekly.sportRhythm.name", { sport }), text: t("adventure.weekly.sportRhythm.text", { count: q.target ?? 1, sport }) };
  }
  const known: Record<string, [string, string]> = {
    perspective: [t("adventure.weekly.perspective.name"), t("adventure.weekly.perspective.text")],
    context: [t("adventure.weekly.context.name"), t("adventure.weekly.context.text")],
    return: [t("adventure.weekly.return.name"), t("adventure.weekly.return.text")],
    rest: [t("adventure.weekly.rest.name"), t("adventure.weekly.rest.text")],
  };
  return known[q.id] ? { ...q, name: known[q.id][0], text: known[q.id][1] } : q;
}

export function AdventureScreen() {
  useLocale();
  const insets = useSafeAreaInsets();
  const owner = useOwner();
  const navigation = useNavigation();
  const q = useAdventure();
  const online = useOnline();
  const prefs = usePrefs();
  const { active } = useLogs();
  const liveEnabled = useLiveFlag();
  // The crest only appears where the text keeps its room: on a narrow phone it squeezed the name and broke words in the middle.
  const { width, fontScale } = useWindowDimensions();
  // One world per row when two columns would squeeze the names (narrow phone, large text).
  const wide = width < 340 || fontScale > 1.3;
  const s = q.data;
  const quests = useMemo(() => {
    const now = new Date();
    const cadence = Progress.cadence(active, { target: prefs.weeklyGoalSessions, pauses: prefs.cadencePauses, now });
    return AdventureRules.weeklyQuestPaths(active, prefs.weeklyGoalSessions, now, { favoriteSports: prefs.favoriteSports, cadencePaused: cadence.currentPaused });
  }, [active, prefs.weeklyGoalSessions, prefs.favoriteSports, prefs.cadencePauses]);

  // The chapter to follow: the selected world when it is running, otherwise any running world. Never guessed past the snapshot.
  const running = (c: { chapter: number }) => c.chapter > 0 && c.chapter < 10;
  const c = s ? s.campaigns.find((x) => x.id === s.selected_world && running(x)) ?? s.campaigns.find(running) : undefined;
  const found = c ? Codex.worlds.find((x) => x.id === c.id) : undefined;
  const w = found ? localWorld(found) : null;
  const cp = c && w ? Progress.campaignProgress(c) : null;
  const ch = c && w ? w.chapters[c.chapter - 1] : undefined;
  const ready = !!cp?.ready;
  const firstWorld = s && !(c && w) ? Codex.worlds.find((x) => worldAccess(s, x.id).state === "open" && !((s.campaigns.find((k) => k.id === x.id)?.chapter ?? 0) >= 10)) : undefined;
  const first = firstWorld ? localWorld(firstWorld) : undefined;
  const done = !!s?.campaigns.some((x) => x.chapter >= 10);
  const why = quests.main.id === "perspective" ? t("adventure.weekly.whyPaused") : quests.main.id === "sport-rhythm" ? t("adventure.weekly.whyFavorite") : quests.main.id === "return" ? t("adventure.weekly.whyDefault") : quests.why;
  const lower = (text: string) => (getLocale() === "de" ? text : text.toLowerCase()); // German nouns keep their capital

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen tab padded={false} refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
        {/* The world being walked through is the page's header: the painting runs edge to edge and dissolves into the ground. */}
        <View testID="adventure-main">
        <View style={[styles.hero, { paddingTop: insets.top + space.s3 }]} testID="adventure-hero">
          <Image source={w ? worldImages[w.image] : heroImage} style={styles.heroArt} resizeMode="cover" accessibilityIgnoresInvertColors />
          <Shade from={0.2} start={0.3} to={1} />
          <T variant="h3" accessibilityRole="header">{t("adventure.main.title")}</T>
          <View style={{ gap: space.s1 }}>
            {c && w ? (
              <>
                <T variant="title" color={w.color}>{t("adventure.main.heroChapter", { world: w.name, chapter: c.chapter })}</T>
                <T variant="display">{ch?.name ?? t("adventure.main.chapterFallback")}</T>
              </>
            ) : s ? (
              <T variant="display">{done ? t("adventure.main.chooseNext") : t("adventure.main.chooseFirst")}</T>
            ) : null}
          </View>
        </View>

        {s ? (
          <View style={styles.main}>
            {!(c && w && cp) ? (
              <>
                <T tone="muted">{t("adventure.main.intro")}</T>
                {first ? <Button label={t("adventure.main.discover", { world: first.name })} icon="compass" onPress={() => navigation.navigate("World", { id: first.id })} testID="adventure-main-cta" /> : null}
              </>
            ) : (
              <>
                {ready ? (
                  <T variant="title" tone="accent" accessibilityLiveRegion="polite">
                    {online ? t("adventure.main.readyOnline") : t("adventure.main.readyOffline")}
                  </T>
                ) : (
                  <T variant="small" tone="muted">{t("adventure.main.asks")}</T>
                )}
                {cp.objectives.map((o) => (
                  <View key={o.id} style={{ gap: 6 }}>
                    <View style={styles.between}>
                      <T variant="bodyStrong" style={{ flex: 1 }}>{unitText(o.label).charAt(0).toUpperCase() + unitText(o.label).slice(1)}</T>
                      <T variant="numLarge" color={o.ratio >= 1 ? colors.mousse : colors.tx}>
                        {Format.number(Math.round(o.value))}
                        <T variant="num" tone="faint"> /{Format.number(o.target)}</T>
                      </T>
                    </View>
                    <ProgressBar value={o.ratio} color={w.color} height={4} accessibilityLabel={t("adventure.main.objectiveA11y", { label: unitText(o.label), value: Math.round(o.value), goal: o.target })} />
                  </View>
                ))}
                <T variant="caption" tone="muted">
                  {ch?.boss ? t("adventure.main.rewardBoss") : t("adventure.main.rewardTitle", { title: ch?.title ?? t("adventure.main.rewardTitleFallback") })}
                </T>
                <Button
                  label={ready ? t("adventure.main.light") : t("adventure.main.record")}
                  icon={ready ? "check" : "plus"}
                  onPress={() => (ready ? navigation.navigate("World", { id: w.id }) : navigation.navigate("Tabs", { screen: "Record" }))}
                  testID="adventure-main-cta"
                />
                <Tap onPress={() => navigation.navigate("World", { id: w.id })} accessibilityLabel={t("adventure.main.seePathA11y", { world: w.name })} style={styles.mainLink}>
                  <T variant="small" tone="accent">{t("adventure.main.seePath")}</T>
                  <Icon name="chevron" size={16} color={colors.mousse} />
                </Tap>
              </>
            )}
          </View>
        ) : null}
        </View>

        <View style={styles.body}>
        {q.isLoading && !s ? (
          <LoadingCards />
        ) : !s ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} title={t("adventure.main.unavailable")} />
        ) : (
          <>
            {liveEnabled ? (
              <Card tone="ruled" onPress={() => navigation.navigate("Camp")} accessibilityLabel={t("adventure.main.campA11y")} testID="camp-entry">
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.s3 }}>
                  <Icon name="home" size={22} color={colors.mousse} />
                  <View style={{ flex: 1 }}>
                    <T variant="title">{t("adventure.main.campTitle")}</T>
                    <T variant="small">{t("adventure.main.campText")}</T>
                  </View>
                  <Icon name="chevron" color={colors.tx3} />
                </View>
              </Card>
            ) : null}

            <Section title={t("adventure.main.worldsTitle")}>
              {/* The painted worlds are TITAN's imagery: a 2 × 2 grid keeps them in view. Fixed order, so each world keeps its place;
                  the one in progress is underlined in its own colour. */}
              <View style={styles.worlds}>
                {Codex.worlds.map(localWorld).map((world) => {
                  const camp = s.campaigns.find((x) => x.id === world.id);
                  const unconfirmed = worldAccess(s, world.id).state !== "open";
                  const progress = camp ? Progress.campaignProgress(camp) : null;
                  const chapter = camp?.chapter ?? 0;
                  const current = chapter > 0 && chapter < 10 && world.id === s.selected_world;
                  const status = chapter >= 10 ? t("adventure.main.worldDone") : chapter ? (progress?.ready ? t("adventure.main.tileChapterReady", { chapter }) : t("adventure.main.tileChapter", { chapter })) : unconfirmed ? t("adventure.main.unconfirmed") : t("adventure.main.notStarted");
                  const spoken = chapter >= 10 ? t("adventure.main.worldDone") : chapter
                    ? t(progress?.ready ? (current ? "adventure.main.a11yChapterReadyCurrent" : "adventure.main.a11yChapterReady") : current ? "adventure.main.a11yChapterCurrent" : "adventure.main.a11yChapter", { chapter })
                    : unconfirmed ? t("adventure.main.unconfirmed") : t("adventure.main.notStarted");
                  return (
                    <Tap key={world.id} testID={`world-${world.id}`} onPress={() => navigation.navigate("World", { id: world.id })}
                      accessibilityLabel={`${world.name}, ${lower(world.subtitle)}. ${spoken}.`}
                      style={[styles.worldTile, wide && styles.worldTileWide]}>
                      <Image source={worldImages[world.image]} style={[styles.worldImg, unconfirmed && { opacity: 0.35 }]} resizeMode="cover" accessibilityIgnoresInvertColors />
                      {unconfirmed ? <View style={styles.worldLock}><Icon name="lock" size={16} color={colors.tx2} /></View> : null}
                      <View style={styles.worldBody}>
                        {/* The scrim follows the text, not the tile: a dark plate with a soft upper edge under the name and its
                            status, however many lines they take; the painting stays clear above it. */}
                        <View style={styles.worldScrim} pointerEvents="none"><Shade from={0} start={0} end={0.38} to={0.84} /></View>
                        <T variant="title">{world.name}</T>
                        <T variant="caption" tone={unconfirmed ? "muted" : "default"} color={progress?.ready ? colors.mousse : undefined}>
                          {status}
                        </T>
                        {chapter > 0 && chapter < 10 ? <ProgressBar value={(chapter - 1 + (progress?.percent ?? 0) / 100) / 9} color={world.color} height={3} track="rgba(238,243,247,0.2)" accessibilityLabel={t("adventure.main.progressA11y", { world: world.name })} /> : null}
                      </View>
                      {current ? <View style={[styles.worldCurrent, { backgroundColor: world.color }]} /> : null}
                    </Tap>
                  );
                })}
              </View>
            </Section>

            <AdventureHelp />
            <JourneyPreview owner={owner} />

            <Section title={t("adventure.main.questsTitle")}>
              <T variant="small">{why}</T>
              <View>
                {[quests.main, ...quests.alternatives].map((raw, i) => {
                  const qq = localQuest(raw);
                  const count = Math.min(qq.value ?? 0, qq.target ?? 0);
                  const progress = qq.target ? count / qq.target : null;
                  const finished = progress === 1;
                  const kind = i === 0 ? t("adventure.main.questMain") : t("adventure.main.questAlt");
                  return (
                    <Tap key={qq.id} onPress={() => navigateHref(navigation, qq.href)} accessibilityLabel={`${kind} · ${qq.name}${progress == null ? "" : ` · ${count}/${qq.target}`}`} style={styles.quest}>
                      <Icon name={finished ? "check" : "flag"} size={20} color={finished ? colors.mousse : i === 0 ? colors.tx : colors.tx3} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <T variant="caption" tone={i === 0 ? "accent" : "faint"}>{kind}</T>
                        <T variant="title">{qq.name}</T>
                        <T variant="caption" tone="faint">{qq.text}</T>
                      </View>
                      {progress != null ? <T variant="num" color={finished ? colors.mousse : colors.tx}>{count}<T variant="small" tone="faint">/{qq.target}</T></T> : null}
                    </Tap>
                  );
                })}
              </View>
              <T variant="caption" tone="faint">
                {t("adventure.main.questsNote")}
              </T>
            </Section>

            <Section title={t("adventure.main.collectionTitle")}>
              <View style={{ gap: space.s4 }}>
                <View style={styles.between}>
                  <T variant="bodyStrong">
                    {t("adventure.main.badges", { count: s.rewards.length, total: Codex.worlds.length * 9 })}
                  </T>
                  <Icon name="medal" size={20} color={colors.am} />
                </View>
                {Codex.worlds.map(localWorld).map((world) => {
                  const got = new Set(s.rewards.filter((r) => r.world === world.id).map((r) => r.chapter));
                  return (
                    <View key={world.id} style={{ gap: 6 }} accessible accessibilityLabel={t("adventure.main.worldBadgesA11y", { world: world.name, count: got.size })}>
                      <T variant="caption" tone={got.size ? "default" : "faint"}>
                        {world.name}
                      </T>
                      <View style={styles.medals}>
                        {world.chapters.map((chapter) => (
                          <View key={chapter.id} style={[styles.medal, got.has(chapter.index) ? { backgroundColor: world.color, borderColor: world.color } : null, chapter.boss && styles.medalBoss]}>
                            {got.has(chapter.index) ? <Icon name={chapter.boss ? "crown" : "medal"} size={14} color={colors.bg} /> : <View style={styles.medalDot} />}
                          </View>
                        ))}
                      </View>
                    </View>
                  );
                })}
                {!s.rewards.length ? <T variant="small">{t("adventure.main.collectionEmpty")}</T> : null}
              </View>
            </Section>
          </>
        )}
        </View>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { minHeight: 320, paddingHorizontal: space.s5, paddingBottom: space.s2, justifyContent: "space-between", backgroundColor: colors.bg },
  heroArt: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, width: "100%", height: "100%" },
  main: { paddingHorizontal: space.s5, paddingTop: space.s3, gap: space.s4 },
  body: { paddingHorizontal: space.s5, paddingTop: space.s5, gap: space.s5 },
  mainLink: { minHeight: TOUCH, flexDirection: "row", alignItems: "center", gap: 4 },
  worldImg: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  worlds: { flexDirection: "row", flexWrap: "wrap", gap: space.s2 },
  worldTile: { flexBasis: "45%", flexGrow: 1, minHeight: 148, borderRadius: radius.r1, overflow: "hidden", backgroundColor: colors.bg1, justifyContent: "flex-end" },
  worldTileWide: { flexBasis: "100%", minHeight: 112 },
  worldBody: { padding: space.s3, gap: 4 },
  worldScrim: { position: "absolute", left: 0, right: 0, bottom: 0, top: -36 },
  worldCurrent: { height: 4 },
  worldLock: { position: "absolute", top: space.s2, right: space.s2, width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.scrim },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  quest: { flexDirection: "row", alignItems: "center", gap: space.s3, minHeight: TOUCH + space.s5, paddingVertical: space.s3, borderBottomWidth: 1, borderBottomColor: colors.line },
  medals: { flexDirection: "row", gap: 6 },
  medal: { flex: 1, aspectRatio: 1, maxWidth: 34, borderRadius: 3, borderWidth: 1, borderColor: colors.line2, alignItems: "center", justifyContent: "center" },
  medalBoss: { borderStyle: "dashed" },
  medalDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.line3 },
});
