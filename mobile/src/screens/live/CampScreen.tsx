/* Le Camp de base: the persistent world fed by live sessions. Buildings rise with the essence of their family (or with
   universal éclats, so a specialist is never blocked), the Marches reveal one region per Voie, the Cordée tells the story.
   Everything shown comes from the server (titan_live_world_v1); nothing here gives XP or credits. */
import { View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ProgressBar } from "../../components/Progress";
import { Screen } from "../../components/Screen";
import { Section } from "../../components/Section";
import { ErrorState, LoadingCards } from "../../components/States";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { LiveText, LiveVoies, LiveWorld } from "../../core/live";
import { t } from "../../i18n";
import { useEffect } from "react";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { consequences } from "../../components/AdventureConsequence";
import { useConsequences } from "../../data/adventureConsequence";
import type { AdventureWorld } from "../../data/adventureRpg";
import type { RootParams } from "../../navigation/types";
import { useOwner } from "../../data/auth";
import { flushSettlements, useLiveBuild, useLiveWorld } from "../../data/live";
import { errorMessage } from "../../lib/errors";
import { colors, familyColors, radius, space } from "../../theme/tokens";

export function CampScreen({ navigation }: Partial<NativeStackScreenProps<RootParams, "Camp">> = {}) {
  const owner = useOwner();
  const world = useLiveWorld();
  // Sessions that were saved offline or held settle as soon as the camp opens.
  useEffect(() => { void flushSettlements(owner).then((r) => { if (r.some((x) => x.status === "settled")) void world.refetch(); }); }, [owner]); // eslint-disable-line react-hooks/exhaustive-deps
  const build = useLiveBuild();
  const toast = useToast();
  // V1.5.2: the Camp is the return point of the Vallée. What the Veilleur's outcome opened comes from the adventure server, never
  // from the LIVE world: it needs no resource, no find and no live session.
  const linked = useConsequences(owner);
  useEffect(() => { void linked.refetch(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const retour = linked.data?.owner === owner ? consequences.campEntries(linked.data) : [];
  const retourCards = retour.map((e) => (
    <Card key={e.outcome} tone="ruled" onPress={() => navigation?.navigate("World", { id: e.world as AdventureWorld, focus: "retour" })}
      accessibilityLabel={`${e.title}. ${e.text} ${e.cta}`} testID={`camp-retour-${e.outcome}`}>
      <View style={{ gap: 4, borderLeftWidth: 3, borderLeftColor: colors.cy, paddingLeft: space.s3 }}>
        <T variant="eyebrow" tone="accent">{e.eyebrow}</T>
        <T variant="title">{e.title}</T>
        <T variant="small">{e.text}</T>
        <T variant="bodyStrong" tone="accent">{e.cta}</T>
      </View>
    </Card>
  ));
  if (world.isLoading) return <Screen><LoadingCards /></Screen>;
  if (world.error || !world.data) return <Screen>{retourCards}<ErrorState error={world.error} onRetry={() => void world.refetch()} /></Screen>;
  const w = world.data;
  const cordee = LiveWorld.cordee({ days: w.days, voies: w.distinctVoies });
  const horizon = LiveWorld.horizon(w);
  const raise = (id: string) => build.mutate(id, {
    onSuccess: () => toast({ kind: "ok", title: t("live.camp.built"), message: LiveWorld.BUILDINGS[id].name }),
    onError: (e) => toast({ kind: "err", title: t("live.camp.buildFailed"), message: /LIVE_NOT_ENOUGH/.test(String((e as Error).message)) ? t("live.camp.notEnough") : errorMessage(e) }),
  });
  return (
    <Screen onRefresh={() => void world.refetch()} refreshing={world.isRefetching}>
      <View style={{ gap: 4 }}>
        <T variant="eyebrow" tone="accent">{t("live.camp.eyebrow")}</T>
        <T variant="h1">{cordee.unlocked ? cordee.chapters[cordee.chapters.length - 1].title : t("live.camp.snowTitle")}</T>
        <T tone="muted">{t("live.camp.lead")}</T>
      </View>
      {retourCards}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s2 }}>
        <Resource label={t("live.camp.eclats")} value={w.wallet.eclats} color={colors.cy} />
        {Object.values(LiveVoies.ESSENCES).map((e) => <Resource key={e.id} label={LiveText.essence(e.id)} value={w.wallet.essences[e.id] ?? 0} color={familyColors[e.family as keyof typeof familyColors] ?? colors.tx2} />)}
      </View>
      {/* A direction to walk in, nearest first: never a deadline, never a loss. */}
      <Section title={t("live.camp.horizon")}>
        <View style={{ gap: space.s2 }} testID="camp-horizon">
          {horizon.map((h) => (
            <View key={`${h.kind}:${h.id}`} style={{ padding: space.s3, borderRadius: radius.r2, backgroundColor: colors.bg2, gap: 2, borderLeftWidth: 3, borderLeftColor: h.ready ? colors.cy : colors.bg2 }}>
              <T variant="bodyStrong">{h.title}</T>
              <T variant="small" tone={h.ready ? "default" : "muted"}>{h.text}</T>
            </View>
          ))}
        </View>
        <T variant="small" tone="muted">{t("live.camp.horizonNote")}</T>
      </Section>
      <Section title={t("live.camp.buildings")}>
        <View style={{ gap: space.s2 }}>
          {Object.values(LiveWorld.BUILDINGS).map((b) => {
            const level = w.buildings[b.id] ?? 0;
            const plan = LiveWorld.buildPlan(b.id, level, w.wallet);
            return (
              <Card key={b.id}>
                {/* Reserved slot for the building illustration (docs/live/ASSETS.md · camp/<id>-<level>.webp). */}
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                  <T variant="bodyStrong">{b.name}</T>
                  <T variant="caption" tone="muted">{LiveWorld.LEVEL_NAMES[level]}</T>
                </View>
                <T variant="small" tone="muted">{b.text}</T>
                <ProgressBar value={level / LiveWorld.MAX_LEVEL} height={6} />
                {plan ? (
                  <Button small kind={plan.affordable ? "primary" : "secondary"} disabled={!plan.affordable || build.isPending} loading={build.isPending && build.variables === b.id}
                    label={t("live.camp.rebuild", { cost: [plan.useEssence ? `${plan.useEssence} ${LiveText.essence(plan.essence)}` : "", plan.useEclats ? t("live.camp.eclatsN", { n: plan.useEclats }) : ""].filter(Boolean).join(" + ") })}
                    onPress={() => raise(b.id)} />
                ) : <T variant="caption" tone="accent">{t("live.camp.maxLevel")}</T>}
              </Card>
            );
          })}
        </View>
      </Section>
      <Section title={t("live.camp.cordee", { n: cordee.unlocked, of: cordee.of })}>
        {cordee.chapters.length ? cordee.chapters.slice().reverse().map((c) => (
          <View key={c.index} style={{ gap: 2, paddingVertical: space.s2 }}>
            <T variant="bodyStrong">{c.index}. {c.title}</T>
            <T variant="small" tone="muted">{c.text}</T>
          </View>
        )) : <T tone="muted">{t("live.camp.cordeeEmpty")}</T>}
        {cordee.next ? <T variant="caption" tone="faint">{t("live.camp.cordeeNext")}</T> : null}
      </Section>
      <Section title={t("live.camp.marches")}>
        <View style={{ gap: space.s2 }}>
          {Object.keys(LiveVoies.VOIES).map((id) => {
            const r = LiveWorld.region(id, w.voies[id]);
            const arc = LiveWorld.arc(id, w.voies[id]);
            if (!r.lands) return null;
            return (
              <View key={id} style={{ padding: space.s3, borderRadius: radius.r2, backgroundColor: colors.bg2, gap: 4 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <T variant="bodyStrong">{r.name}</T>
                  <T variant="caption" tone="muted">{t("live.camp.lands", { n: r.lands, of: r.of })}</T>
                </View>
                <T variant="small" tone="muted">{arc[arc.length - 1]?.text}</T>
                {r.guardianReady ? <T variant="caption" tone="amber">{t("live.camp.guardianReady", { guardian: r.guardian })}</T> : null}
              </View>
            );
          })}
          {!Object.keys(w.voies).length ? <T tone="muted">{t("live.camp.marchesEmpty")}</T> : null}
        </View>
      </Section>
      <Section title={t("live.camp.finds", { n: w.collection.length })}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s2 }}>
          {w.collection.map((key) => {
            const [voie, idx] = key.split(":");
            const f = LiveWorld.FINDS[voie]?.[Number(idx)];
            return f ? <View key={key} style={{ paddingHorizontal: space.s3, paddingVertical: space.s2, borderRadius: radius.pill, borderWidth: 1, borderColor: Number(idx) >= 4 ? colors.amLine : colors.line2 }}><T variant="caption" tone={Number(idx) >= 4 ? "amber" : "default"}>{f[0]}</T></View> : null;
          })}
          {!w.collection.length ? <T tone="muted">{t("live.camp.findsEmpty")}</T> : null}
        </View>
      </Section>
    </Screen>
  );
}

function Resource({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={{ minWidth: 96, flexGrow: 1, padding: space.s3, borderRadius: radius.r2, backgroundColor: colors.bg2, borderTopWidth: 2, borderTopColor: color }}>
      <T variant="caption" tone="muted">{label}</T>
      <T variant="num">{value}</T>
    </View>
  );
}
