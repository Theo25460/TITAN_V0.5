import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useMemo, useState } from "react";
import { Image, StyleSheet, useWindowDimensions, View } from "react-native";
import { WorldPathMap } from "../../components/WorldPathMap";
import { WorldStory } from "../../components/WorldStory";
import { AdventureEncounters } from "../../components/AdventureEncounters";
import { AdventureConsequence } from "../../components/AdventureConsequence";
import { AdventureQuests, QuestMapButton } from "../../components/AdventureQuests";
import { AdventureChronicles, ChronicleMapButton } from "../../components/AdventureChronicles";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Icon } from "../../components/Icon";
import { Reveal } from "../../components/Motion";
import { Tap } from "../../components/Pressable";
import { ProgressBar } from "../../components/Progress";
import { RewardReveal, type RevealContent } from "../../components/RewardReveal";
import { Screen } from "../../components/Screen";
import { Shade } from "../../components/Shade";
import { ErrorState, LoadingCards } from "../../components/States";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Codex, Format, Progress, type Chapter } from "../../core";
import { guardianImages, worldImages } from "../../core/images";
import { useAdventure, useAdventureAction } from "../../data/hooks";
import { useOwner } from "../../data/auth";
import type { AdventureWorld } from "../../data/adventureRpg";
import { localEncounter, localRoute, localWorld, objectiveTarget, worldAccess } from "../../lib/adventureAccess";
import { t, useLocale } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import type { RootParams } from "../../navigation/types";
import { colors, radius, space, spaces } from "../../theme/tokens";

/** One world: where you are on its nine-chapter path, what stands in the way, and what your next real session does. */
export function WorldScreen({ navigation, route }: NativeStackScreenProps<RootParams, "World">) {
  useLocale();
  const owner = useOwner();
  const world = localWorld(Codex.worlds.find((w) => w.id === route.params.id) ?? Codex.worlds[0]);
  const q = useAdventure();
  const action = useAdventureAction();
  const toast = useToast();
  const online = useOnline();
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 360 || fontScale > 1.3;
  const [showChapters, setShowChapters] = useState(false);
  const [routeChoice, setRouteChoice] = useState("rhythm");
  const [reveal, setReveal] = useState<RevealContent | null>(null);
  useEffect(() => navigation.setOptions({ title: world.name }), [navigation, world.name]);
  const s = q.data;
  const c = s?.campaigns.find((x) => x.id === world.id);
  const cp = useMemo(() => (c ? Progress.campaignProgress(c) : null), [c]);
  const encounter = c && cp ? localEncounter(c, cp) : null;
  if (q.isLoading && !s) return <Screen><LoadingCards label={t("adventure.worldView.loading", { world: world.name })} /></Screen>;
  if (!s && q.isPaused) return <Screen><Card tone="flat"><T accessibilityLiveRegion="polite">{t("adventure.worldView.paused")}</T></Card></Screen>;
  if (!s) return <Screen><ErrorState title={t("adventure.worldView.unavailable")} error={q.error} onRetry={() => q.refetch()} /></Screen>;

  const chapter = c?.chapter ?? 0;
  const access = worldAccess(s, world.id);
  const locked = access.state !== "open";
  const done = chapter >= 10;
  const current = chapter > 0 && chapter < 10 ? world.chapters[chapter - 1] : null;
  const earned = new Set(s.rewards.filter((r) => r.world === world.id).map((r) => r.chapter));
  const badges = earned.size;

  async function start() {
    try {
      await action.mutateAsync({ action: "start", params: { world: world.id, route: routeChoice } });
      toast({ kind: "ok", title: t("adventure.worldView.started"), message: t("adventure.worldView.startedMessage") });
    } catch (e) {
      toast({ kind: "err", title: t("adventure.worldView.actionFailed"), message: errorMessage(e) });
    }
  }

  async function claim(ch: Chapter) {
    try {
      await action.mutateAsync({ action: "claim", params: { world: world.id, chapter: ch.index } });
      const next = world.chapters[ch.index];
      setReveal({
        color: world.color,
        eyebrow: ch.boss ? t("adventure.worldView.recognised", { guardian: world.guardian }) : t("adventure.worldView.beaconLit", { index: ch.index }),
        title: ch.name,
        insignia: ch.title,
        text: ch.boss ? world.ending : t("adventure.worldView.revealText"),
        next: next ? t("adventure.worldView.revealNext", { index: next.index, name: next.name }) : null,
      });
    } catch (e) {
      toast({ kind: "err", title: t("adventure.worldView.actionFailed"), message: errorMessage(e) });
    }
  }

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      {/* V1.5.2: arriving from the Camp de base, the access the Veilleur opened is the first thing on screen. */}
      {owner && route.params.focus === "retour" ? <AdventureConsequence owner={owner} world={world.id as AdventureWorld} /> : null}
      {/* V1.5.4: opened from the map (or from a clue's destination), the notebook of clues is the first thing on screen. */}
      {owner && route.params.focus === "indices" ? <AdventureQuests owner={owner} onGo={(id) => navigation.push("World", { id, focus: "indices" })} /> : null}
      {/* V1.5.5: opened from the map, the chronicle of this world's first arc is the first thing on screen. */}
      {owner && route.params.focus === "chroniques" ? <AdventureChronicles owner={owner} world={world.id} /> : null}
      <View style={styles.hero}>
        <Image source={worldImages[world.image]} style={styles.heroArt} resizeMode="cover" accessibilityIgnoresInvertColors />
        <View style={{ padding: space.s4, gap: 6 }}>
          {/* The scrim follows the text block: a dark plate with a soft upper edge, so the name, the pills and the bar read on
              the brightest painting (the archipelago's sky and sea); the top of the painting stays clear. */}
          <View style={styles.heroScrim} pointerEvents="none"><Shade from={0} start={0} end={0.3} to={0.84} /></View>
          <T variant="caption" color={world.color}>
            {world.subtitle}
          </T>
          <T variant="h1">{world.name}</T>
          <View style={styles.heroMeta}>
            <View style={styles.pill}>
              <Icon name="medal" size={14} color={world.color} />
              <T variant="caption" tone="default" style={styles.shrink}>
                {t("adventure.worldView.beacons", { badges })}
              </T>
            </View>
            <View style={styles.pill}>
              <Icon name="shield" size={14} color={colors.am} />
              <T variant="caption" tone="default" style={styles.shrink}>
                {world.guardian}
              </T>
            </View>
          </View>
          {chapter > 0 ? <ProgressBar value={Math.min(9, badges) / 9} color={world.color} height={4} accessibilityLabel={t("adventure.main.progressA11y", { world: world.name })} /> : null}
        </View>
      </View>
      <T tone="muted">{done ? world.ending : world.intro}</T>
      {q.isError || q.isPaused ? <T variant="caption" tone="warn" accessibilityLiveRegion="polite">
        {q.isPaused ? t("adventure.worldView.stalePaused") : t("adventure.worldView.staleError")}
      </T> : null}
      {locked ? (
        <Card style={{ gap: 6 }}>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <Icon name="cloud" color={colors.tx2} />
            <T variant="bodyStrong">{t("adventure.main.unconfirmed")}</T>
          </View>
          {/* The only non-open state the access rule knows is "not confirmed by the snapshot": no unlock condition exists, so none is stated. */}
          <T variant="small">{t("adventure.worldView.lockedText")}</T>
        </Card>
      ) : !chapter ? (
        <Reveal>
          <Card tone="accent" style={{ gap: space.s3 }}>
            <T variant="eyebrow" tone="accent">
              {t("adventure.worldView.newCampaign")}
            </T>
            <T variant="h3">{world.chapters[0].name}</T>
            <T variant="small" tone="default">
              {world.chapters[0].story}
            </T>
            <T variant="caption" tone="muted">
              {t("adventure.worldView.yourPath")}
            </T>
            {Codex.routes.map(localRoute).map((r) => (
              <Tap key={r.id} onPress={() => setRouteChoice(r.id)} accessibilityRole="radio" accessibilityState={{ checked: routeChoice === r.id }} accessibilityLabel={t("adventure.worldView.routeA11y", { name: r.name, description: r.description })} style={[styles.route, routeChoice === r.id && { borderColor: spaces.aventure.accent, backgroundColor: spaces.aventure.soft }]}>
                <Icon name={routeChoice === r.id ? "check" : r.id === "journal" ? "journal" : "route"} size={20} color={routeChoice === r.id ? spaces.aventure.accent : colors.tx3} />
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{r.name}</T>
                  <T variant="caption" tone="faint">
                    {r.id === "journal" ? t("adventure.worldView.routeJournal", { description: r.description }) : r.description}
                  </T>
                </View>
              </Tap>
            ))}
            <Button label={t("adventure.worldView.start")} icon="compass" loading={action.isPending} disabled={!online} onPress={start} testID="world-start" />
            <T variant="caption" tone="faint">
              {t("adventure.worldView.startNote")}
            </T>
          </Card>
        </Reveal>
      ) : current && cp ? (
        <Reveal>
          <Card tone={cp.ready ? "accent" : "default"} style={[{ gap: space.s4 }, current.boss && styles.bossCard]}>
            <View style={{ gap: 4 }}>
              <T variant="eyebrow" tone={current.boss ? "amber" : "accent"}>
                {current.boss ? t("adventure.worldView.chapterBoss", { chapter }) : t("adventure.worldView.chapter", { chapter })}
              </T>
              <T variant="h2">{current.name}</T>
              <T variant="small" tone="default" style={styles.story}>
                {current.story}
              </T>
            </View>

            {encounter ? (
              <View style={[styles.encounter, { borderColor: current.boss ? "rgba(244,187,84,0.35)" : colors.line2 }]}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.s3 }}>
                  {current.boss ? (
                    <Image source={guardianImages[world.id]} style={styles.guardian} resizeMode="contain" accessibilityLabel={world.guardian} accessibilityIgnoresInvertColors />
                  ) : (
                    <View style={[styles.obstacleIcon, { borderColor: `${world.color}66` }]}>
                      <Icon name={cp.ready ? "check" : "flag"} size={22} color={world.color} />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 2 }}>
                    <T variant="caption" tone="faint">
                      {current.boss ? t("adventure.worldView.guardian") : cp.ready ? t("adventure.worldView.obstacleCleared") : t("adventure.worldView.obstacle")}
                    </T>
                    <T variant="bodyStrong">{encounter.name}</T>
                  </View>
                </View>
                <T variant="small">{encounter.text}</T>
                {encounter.phases.map((p) => (
                  <View key={p.id} style={{ gap: 6 }}>
                    <View style={[styles.between, compact && styles.stacked]}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: compact ? 0 : 1 }}>
                        <Icon name={p.state === "done" ? "check" : p.state === "active" ? "flag" : "clock"} size={14} color={p.state === "done" ? world.color : p.state === "active" ? colors.tx : colors.tx4} />
                        <T variant="small" tone={p.state === "waiting" ? "faint" : "default"} style={{ flex: 1 }}>
                          {p.name}
                        </T>
                      </View>
                      <T variant="bodyStrong" tone={p.complete ? "default" : "muted"} style={styles.shrink}>
                        {Format.number(p.value)}/{Format.number(p.target)}
                      </T>
                    </View>
                    <ProgressBar value={p.target ? p.value / p.target : 0} color={current.boss ? colors.am : world.color} height={6} accessibilityLabel={t("adventure.worldView.phaseA11y", { name: p.name, value: p.value, goal: p.target, unit: p.unit })} />
                    <T variant="caption" tone="faint">
                      {p.unit}
                    </T>
                  </View>
                ))}
              </View>
            ) : null}

            {cp.ready ? (
              <Button label={t("adventure.worldView.claim", { chapter })} icon="check" loading={action.isPending} disabled={!online} onPress={() => claim(current)} testID="world-claim" />
            ) : (
              <View style={{ gap: space.s3 }}>
                <T variant="small">{current.practice}</T>
                <Button label={t("adventure.main.record")} kind="secondary" icon="plus" onPress={() => navigation.navigate("Tabs", { screen: "Record" })} />
                <T variant="caption" tone="faint">
                  {c?.route === "journal" ? t("adventure.worldView.pathJournal") : t("adventure.worldView.pathRhythm")}
                </T>
              </View>
            )}
          </Card>
        </Reveal>
      ) : (
        <Card tone="amber" style={{ gap: 6 }}>
          <T variant="h3">{t("adventure.main.worldDone")}</T>
          <T variant="small">{t("adventure.worldView.doneText", { guardian: world.guardian })}</T>
        </Card>
      )}

      <WorldStory snapshot={s} world={world.id} owner={owner} color={world.color} />

      <View style={{ gap: space.s2 }}>
        <T variant="eyebrow">{t("adventure.worldView.pathTitle")}</T>
        <WorldPathMap chapter={chapter} earned={earned} color={world.color} worldName={world.name} finished={done} />
        {owner && route.params.focus !== "indices" ? <QuestMapButton owner={owner} world={world.id} onOpen={() => navigation.push("World", { id: world.id, focus: "indices" })} /> : null}
        {owner && route.params.focus !== "chroniques" ? <ChronicleMapButton owner={owner} world={world.id} onOpen={() => navigation.push("World", { id: world.id, focus: "chroniques" })} /> : null}
        <Tap onPress={() => setShowChapters(value => !value)} accessibilityState={{ expanded: showChapters }} style={{ minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.s2 }}>
          <T variant="bodyStrong" style={{ flex: 1 }}>{t("adventure.worldView.detail")}</T><Icon name={showChapters ? "up" : "down"} />
        </Tap>
        {showChapters ? <View>
          {world.chapters.map((ch, i) => {
            const isDone = earned.has(ch.index) || ch.index < chapter;
            const isCurrent = ch.index === chapter && !done;
            const last = i === world.chapters.length - 1;
            return (
              <View key={ch.id} style={styles.step} accessible accessibilityLabel={isDone ? t("adventure.worldView.stepDoneA11y", { index: ch.index, name: ch.name, title: ch.title }) : isCurrent ? t("adventure.worldView.stepCurrentA11y", { index: ch.index, name: ch.name }) : t("adventure.worldView.stepNextA11y", { index: ch.index, name: ch.name })}>
                <View style={styles.rail}>
                  <View style={[styles.segment, { backgroundColor: i === 0 ? "transparent" : isDone && (earned.has(ch.index - 1) || ch.index - 1 < chapter) ? world.color : colors.line2 }]} />
                  {ch.boss ? (
                    <View style={[styles.bossNode, { borderColor: isDone ? world.color : isCurrent ? colors.am : colors.line3 }]}>
                      <Image source={guardianImages[world.id]} resizeMode="contain" style={[styles.bossImg, !isDone && !isCurrent && { opacity: 0.35 }]} />
                    </View>
                  ) : (
                    <View style={[styles.node, isDone && { backgroundColor: world.color, borderColor: world.color }, isCurrent && { borderColor: world.color, borderWidth: 3, width: 34, height: 34, borderRadius: 17 }]}>
                      {isDone ? <Icon name="check" size={15} color={colors.bg} strokeWidth={2.8} /> : <T variant="caption" tone={isCurrent ? "default" : "faint"}>{ch.index}</T>}
                    </View>
                  )}
                  <View style={[styles.segment, { backgroundColor: last ? "transparent" : isDone && (earned.has(ch.index + 1) || ch.index + 1 < chapter) ? world.color : colors.line2 }]} />
                </View>
                <View style={[styles.stepBody, isCurrent && { backgroundColor: colors.bg2, borderColor: `${world.color}55` }]}>
                  <T variant="bodyStrong" tone={isDone || isCurrent ? "default" : "faint"}>
                    {ch.name}
                  </T>
                  <T variant="caption" tone={isDone ? "default" : "faint"} color={isDone ? world.color : undefined}>
                    {isDone ? t("adventure.worldView.badge", { title: ch.title }) : isCurrent && cp ? cp.objectives.map(o => objectiveTarget(o.target, o.label, Format.number(o.target))).join(" · ") : s.version >= 4 ? t("adventure.worldView.targetFixed") : ch.boss ? t("adventure.worldView.bossTarget", { guardian: world.guardian, goal: ch.target }) : t("adventure.worldView.dayTarget", { count: ch.target })}
                  </T>
                </View>
              </View>
            );
          })}
        </View> : null}
      </View>
      {owner && route.params.focus !== "retour" ? <AdventureConsequence owner={owner} world={world.id as AdventureWorld} /> : null}
      {owner && !locked && chapter > 0 ? <AdventureEncounters owner={owner} world={world.id as AdventureWorld} revision={q.dataUpdatedAt} /> : null}
      {owner && route.params.focus !== "indices" ? <AdventureQuests owner={owner} onGo={(id) => navigation.push("World", { id, focus: "indices" })} /> : null}
      {owner && route.params.focus !== "chroniques" ? <AdventureChronicles owner={owner} world={world.id} /> : null}
      <RewardReveal content={reveal} onClose={() => setReveal(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { minHeight: 236, paddingTop: 44, borderRadius: radius.r3, overflow: "hidden", justifyContent: "flex-end", borderWidth: 1, borderColor: colors.line2 },
  // A bundled image carries its own pixel size in its style: without an explicit size the painting is not scaled to its box.
  heroArt: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  heroScrim: { position: "absolute", left: 0, right: 0, bottom: 0, top: -44 },
  heroMeta: { flexDirection: "row", gap: space.s2, flexWrap: "wrap" },
  pill: { flexDirection: "row", flexShrink: 1, alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: "rgba(5,7,10,0.65)", borderWidth: 1, borderColor: colors.line2 },
  shrink: { flexShrink: 1 },
  route: { flexDirection: "row", alignItems: "center", gap: space.s3, padding: space.s3, borderRadius: radius.r2, borderWidth: 1, borderColor: colors.line2, minHeight: 56 },
  bossCard: { borderColor: "rgba(244,187,84,0.45)" },
  story: { fontStyle: "italic" },
  encounter: { gap: space.s3, padding: space.s3, borderRadius: radius.r2, borderWidth: 1, backgroundColor: colors.bg1 },
  obstacleIcon: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg2 },
  guardian: { width: 72, height: 72, borderRadius: radius.r2, borderWidth: 2, borderColor: colors.am },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space.s2 },
  stacked: { flexDirection: "column", alignItems: "stretch" },
  step: { flexDirection: "row", alignItems: "stretch", gap: space.s3, minHeight: 64 },
  rail: { width: 44, alignItems: "center" },
  segment: { width: 3, flex: 1, borderRadius: 2 },
  node: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: colors.line3, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  bossNode: { width: 44, height: 44, borderRadius: radius.r2, borderWidth: 2, overflow: "hidden", backgroundColor: colors.bg },
  bossImg: { width: "100%", height: "100%" },
  stepBody: { flex: 1, justifyContent: "center", gap: 2, paddingHorizontal: space.s3, paddingVertical: space.s2, marginVertical: 4, borderRadius: radius.r2, borderWidth: 1, borderColor: "transparent" },
});
