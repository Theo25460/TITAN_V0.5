/* The base camp (L5): what the live sessions rebuild. It opens from the notebook of the adventure and keeps its rules and its server
   (titan_live_world_v1, titan_live_build_v1). What can be rebuilt now comes first, then what is the nearest; the rest is one touch away.
   Nothing here gives XP or credits, and nothing expires. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { consequences } from "../../components/AdventureConsequence";
import { Screen } from "../../components/Screen";
import { Format } from "../../core";
import { worldImages } from "../../core/images";
import { LiveVoies, LiveWorld } from "../../core/live";
import { useConsequences } from "../../data/adventureConsequence";
import { useOwner } from "../../data/auth";
import { flushSettlements, useLiveBuild, useLiveWorld } from "../../data/live";
import { getLocale, t, useLocale } from "../../i18n";
import type { RootParams } from "../../navigation/types";
import { feuille } from "../../theme/mode";
import { colors, layout, radius, spaces } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { ListRow, Section } from "../../ui/Rows";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { AdventureSheet, Mark } from "../adventure/sheets";

const BUILDINGS = ["observatoire", "halle", "atelier", "arene", "jardin", "phare"] as const;
type Building = (typeof BUILDINGS)[number];
// i18n-dynamic: "adventure.camp.building."
// i18n-dynamic: "adventure.camp.stage."
const known = (id: string): id is Building => (BUILDINGS as readonly string[]).includes(id);
const nameOf = (id: string) => (known(id) ? t(`adventure.camp.building.${id}`) : LiveWorld.BUILDINGS[id]?.name ?? id);
const noteOf = (id: string) => (known(id) ? t(`adventure.camp.building.${id}Note`) : LiveWorld.BUILDINGS[id]?.text ?? "");
// i18n-dynamic: "adventure.camp.essence."
const ESSENCES = ["souffle", "acier", "prisme", "ardeur", "seve"] as const;
const essenceName = (id: string | null) => { const known = ESSENCES.find((x) => x === id); return known ? t(`adventure.camp.essence.${known}`) : ""; };
/** Inside a sentence; a German noun keeps its capital. */
const inSentence = (word: string) => (getLocale() === "de" ? word : word.toLowerCase());
const STAGES = [0, 1, 2, 3, 4, 5] as const;
const stageOf = (level: number) => { const n = STAGES.find((x) => x === level); return n === undefined ? "" : t(`adventure.camp.stage.${n}`); };
type Sheet = "resources" | "story" | "lands" | "finds" | null;

export function CampScreen({ navigation }: Partial<NativeStackScreenProps<RootParams, "Camp">> = {}) {
  useLocale();
  const owner = useOwner(), world = useLiveWorld(), build = useLiveBuild(), say = useMessage(), linked = useConsequences(owner);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [front, setFront] = useState(owner);
  if (front !== owner) { setFront(owner); setSheet(null); }
  // Sessions that were saved offline or held settle as soon as the camp opens.
  useEffect(() => { void flushSettlements(owner).then((r) => { if (r.some((x) => x.status === "settled")) void world.refetch(); }); }, [owner]); // eslint-disable-line react-hooks/exhaustive-deps
  // What an encounter opened comes from the adventure server, never from the live world: it needs no resource and no live session.
  useEffect(() => { void linked.refetch(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const entries = linked.data?.owner === owner ? consequences.campEntries(linked.data) : [];
  const back = entries.length ? <View>{entries.map((e, i) => <ListRow key={e.outcome} last={i === entries.length - 1} visual={<Mark name="compass" />} title={e.title} detail={e.text} alert={e.cta} onPress={() => navigation?.navigate("Rencontres", { id: e.world, focus: "retour" })} testID={`camp-retour-${e.outcome}`} />)}</View> : null;

  if (world.isLoading && !world.data) return <Screen><Skeleton rows={6} /></Screen>;
  if (!world.data) return (
    <Screen>
      <View style={{ gap: 16 }}><Txt accessibilityRole="alert">{t("adventure.camp.error")}</Txt><Button kind="secondary" label={t("common.retry")} onPress={() => void world.refetch()} testID="camp-retry" /></View>
      {back}
    </Screen>
  );
  const w = world.data, story = LiveWorld.cordee({ days: w.days, voies: w.distinctVoies }), last = story.chapters[story.chapters.length - 1];
  const left = (plan: { useEclats: number } | null) => (plan ? Math.max(0, plan.useEclats - (w.wallet.eclats || 0)) : 1e9);
  const buildings = Object.values(LiveWorld.BUILDINGS).map((b) => ({ id: b.id, level: w.buildings[b.id] ?? 0, plan: LiveWorld.buildPlan(b.id, w.buildings[b.id] ?? 0, w.wallet) }));
  buildings.sort((x, y) => Number(!!y.plan?.affordable) - Number(!!x.plan?.affordable) || left(x.plan) - left(y.plan));
  const lands = Object.keys(LiveVoies.VOIES).map((id) => ({ id, region: LiveWorld.region(id, w.voies[id]) })).filter((x) => x.region.lands);
  const finds = w.collection.flatMap((key) => { const [way, i] = key.split(":"), f = LiveWorld.FINDS[way!]?.[Number(i)]; return f ? [{ key, name: f[0], text: f[1].replace(/^Rare\s: (.)/, (_, x: string) => x.toUpperCase()), rare: Number(i) >= 4 }] : []; });
  const essences = Object.values(LiveVoies.ESSENCES), all = [w.wallet.eclats, ...Object.values(w.wallet.essences)].reduce((n, x) => n + (Number(x) || 0), 0);
  const raise = (id: string) => build.mutate(id, {
    onSuccess: () => say({ text: t("adventure.camp.built", { name: nameOf(id) }) }),
    onError: (e) => say({ text: t(/LIVE_NOT_ENOUGH/.test(String((e as Error).message)) ? "adventure.camp.notEnough" : "adventure.camp.failed") }),
  });
  const shut = () => setSheet(null);
  return (
    <Screen onRefresh={() => void world.refetch()} refreshing={world.isRefetching}>
      <View style={{ gap: 8 }}>
        <Image source={worldImages.aurora} style={styles.art} resizeMode="cover" accessible={false} accessibilityIgnoresInvertColors />
        <Txt as="screen">{last?.title ?? t("adventure.camp.snow")}</Txt>
        <Txt>{last?.text ?? t("adventure.camp.snowText")}</Txt>
        {story.next ? <Txt as="secondary" testID="camp-next">{t("adventure.camp.next", { count: story.next - story.score })}</Txt> : null}
      </View>
      {back}
      <Section title={t("adventure.camp.build")}>
        <Txt as="secondary">{t("adventure.camp.help")}</Txt>
        <View style={{ gap: 12 }}>
          {buildings.map(({ id, level, plan }) => {
            const cost = plan ? [plan.useEssence ? `${plan.useEssence} ${inSentence(essenceName(plan.essence))}` : "", plan.useEclats ? t("adventure.camp.shards", { count: plan.useEclats }) : ""].filter(Boolean).join(", ") : "";
            return (
              <View key={id} style={styles.building} testID={`camp-building-${id}`}>
                <View style={styles.name}><Txt as="row" style={{ flexShrink: 1 }}>{nameOf(id)}</Txt><Txt as="secondary">{stageOf(level)}</Txt></View>
                <View style={styles.steps} accessible accessibilityRole="image" accessibilityLabel={t("adventure.camp.level", { n: level, total: LiveWorld.MAX_LEVEL })}>
                  {Array.from({ length: LiveWorld.MAX_LEVEL }, (_, i) => <View key={i} style={[styles.step, i < level && { backgroundColor: spaces.aventure.accent }]} />)}
                </View>
                <Txt as="secondary">{noteOf(id)}</Txt>
                {!plan ? <Txt as="secondary">{t("adventure.camp.complete")}</Txt> : plan.affordable ? (
                  <>
                    <Txt as="secondary">{cost}</Txt>
                    <Button kind="secondary" label={t("adventure.camp.rebuild")} accessibilityLabel={t("adventure.camp.rebuildName", { name: nameOf(id) })} disabled={build.isPending && build.variables !== id} loading={build.isPending && build.variables === id} onPress={() => raise(id)} testID={`camp-build-${id}`} style={styles.inside} />
                  </>
                ) : <Txt as="secondary" testID={`camp-missing-${id}`}>{t("adventure.camp.missing", { count: left(plan) })}</Txt>}
              </View>
            );
          })}
        </View>
      </Section>
      <View style={{ marginTop: layout.section }} testID="camp-lines">
        <ListRow visual={<Mark name="sparkle" />} title={t("adventure.camp.resources")} note={Format.number(all)} onPress={() => setSheet("resources")} testID="camp-resources" />
        <ListRow visual={<Mark name="mountain" />} title={t("adventure.camp.story")} note={t("adventure.notebook.of", { n: story.unlocked, total: story.of })} onPress={() => setSheet("story")} testID="camp-story" />
        <ListRow visual={<Mark name="flag" />} title={t("adventure.camp.lands")} note={Format.number(lands.length)} onPress={() => setSheet("lands")} testID="camp-lands" />
        <ListRow last visual={<Mark name="star" />} title={t("adventure.camp.finds")} note={Format.number(w.collection.length)} onPress={() => setSheet("finds")} testID="camp-finds" />
      </View>
      {sheet === "resources" ? (
        <AdventureSheet visible title={t("adventure.camp.resources")} onClose={shut}>
          <View testID="camp-sheet">
            <ListRow title={t("adventure.camp.shard")} detail={t("adventure.camp.everywhere")} note={Format.number(w.wallet.eclats || 0)} />
            {essences.map((e, i) => <ListRow key={e.id} last={i === essences.length - 1} title={essenceName(e.id)} detail={nameOf(Object.values(LiveWorld.BUILDINGS).find((b) => b.essence === e.id)?.id ?? "")} note={Format.number(w.wallet.essences[e.id] ?? 0)} />)}
          </View>
        </AdventureSheet>
      ) : null}
      {sheet === "story" ? (
        <AdventureSheet visible title={t("adventure.camp.story")} onClose={shut}>
          <View style={{ gap: 24 }} testID="camp-sheet">{story.chapters.length ? story.chapters.slice().reverse().map((c) => <View key={c.index} style={{ gap: 4 }}><Txt as="section">{c.title}</Txt><Txt>{c.text}</Txt></View>) : <Txt>{t("adventure.camp.snowText")}</Txt>}</View>
        </AdventureSheet>
      ) : null}
      {sheet === "lands" ? (
        <AdventureSheet visible title={t("adventure.camp.lands")} onClose={shut}>
          <View style={{ gap: 24 }} testID="camp-sheet">
            {lands.length ? lands.map(({ id, region: r }) => (
              <View key={id} style={{ gap: 4 }}>
                <Txt as="section">{r.name}</Txt>
                <Txt as="secondary">{r.lands === r.of ? t(r.guardianReady ? "adventure.camp.guardianHere" : "adventure.camp.guardian", { name: r.guardian }) : t("adventure.camp.landsOf", { count: r.lands, total: r.of })}</Txt>
                {LiveWorld.arc(id, w.voies[id]).map((x) => <Txt key={x.index}>{x.text}</Txt>)}
              </View>
            )) : <Txt>{t("adventure.camp.landsNone")}</Txt>}
          </View>
        </AdventureSheet>
      ) : null}
      {sheet === "finds" ? (
        <AdventureSheet visible title={t("adventure.camp.finds")} onClose={shut}>
          <View testID="camp-sheet">{finds.length ? finds.map((f, i) => <ListRow key={f.key} last={i === finds.length - 1} title={f.name} detail={f.text} note={f.rare ? t("adventure.camp.rare") : undefined} />) : <Txt>{t("adventure.camp.findsNone")}</Txt>}</View>
        </AdventureSheet>
      ) : null}
    </Screen>
  );
}

const styles = feuille(() => ({
  art: { width: "100%", height: 150, borderRadius: radius.r3, marginBottom: 8 },
  building: { gap: 6, padding: 16, borderRadius: radius.r3, backgroundColor: colors.bg2 },
  name: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 12 },
  /** On the ground of a card, the second button takes the next grey. */
  inside: { marginTop: 4, backgroundColor: colors.bg4 },
  steps: { flexDirection: "row", gap: 4, marginVertical: 4 },
  step: { flex: 1, height: layout.bar, borderRadius: layout.bar / 2, backgroundColor: colors.bg4 },
}));
