/* SEA-30: what a routing service adds to a drawn route, on a server that has one: the line that follows the paths between the points, or a loop
   of so many kilometres from the first one. Everything it answers is said (distance asked and obtained, climb, time, surface, warnings), and
   every refusal names what to do next. Without the service none of this is shown: the drawing does not need it. */
import { useState } from "react";
import { View } from "react-native";
import { ToggleRow } from "../../components/Toggle";
import { Format, Sports } from "../../core";
import { getLocale, t } from "../../i18n";
import type { DrawnPoint } from "../../lib/drawnRoute";
import {
  buildPlanRequest, loopReading, NO_ADDRESS_SEARCH, PLAN_INDICATIVE, PLAN_PROFILE_IDS, PLAN_PROFILES, PLAN_STATES, planDuration,
  type PlanBody, type PlanFailure, type PlanProfile, type PlanResult, type PlanShare,
} from "../../lib/routePlanner";
import { colors } from "../../theme/tokens";
import { useSpace } from "../../theme/space";
import { Button } from "../../ui/Button";
import { Chip, MeasureField, Segmented } from "../../ui/Controls";
import { Section } from "../../ui/Rows";
import { Figure, Txt } from "../../ui/Txt";

const km = (m: number) => Format.distance(m / 1000);
/** A sport's name inside a sentence: French and English lower it; German nouns keep their capital. */
export const lowerSport = (name: string) => (getLocale() === "de" ? name : name.toLowerCase());
/** What is asked: it stays while the screen is open, so « Autre proposition » and « Modifier » start from it. */
export type PathsWish = { profile: PlanProfile; mode: "ab" | "loop"; km: string; flat: boolean; quiet: boolean };
export type PathsStatus = { kind: "form" } | { kind: "loading" } | { kind: "failed"; code: PlanFailure };

/** The request for these points, or the sentence that says what is missing. */
export const wishRequest = (line: DrawnPoint[], w: PathsWish, seed = 0) =>
  buildPlanRequest(w.mode === "ab" ? { mode: "ab", profile: w.profile, points: line } : { mode: "loop", profile: w.profile, start: line[0] ?? null, distanceKm: w.km, seed, prefs: { flat: w.flat, quiet: w.quiet } });

export function PathsForm({ line, wish, onWish, sport, fits, status, onCompute }: { line: DrawnPoint[]; wish: PathsWish; onWish: (w: PathsWish) => void; sport: string | null; fits: boolean; status: PathsStatus; onCompute: (body: PlanBody) => void }) {
  const [error, setError] = useState<string | null>(null);
  const change = (patch: Partial<PathsWish>) => { onWish({ ...wish, ...patch }); setError(null); };
  const compute = () => {
    const built = wishRequest(line, wish);
    if (!built.ok) return setError(built.error);
    setError(null);
    onCompute(built.body);
  };
  const failed = status.kind === "failed" ? PLAN_STATES[status.code] : null;
  return (
    <View style={{ gap: 16 }}>
      {failed && status.kind === "failed" ? (
        <View style={{ gap: 4 }} accessibilityRole="alert" testID={`planner-state-${status.code}`}>
          <Txt as="row">{failed.title}</Txt>
          <Txt as="secondary">{failed.text}</Txt>
        </View>
      ) : null}
      <Segmented value={wish.mode} onChange={(mode) => change({ mode })} options={[{ value: "ab", label: t("live.draw.byPoints") }, { value: "loop", label: t("live.planner.loop") }]} label={t("live.planner.modeA11y")} testID="paths" />
      <View style={{ gap: 4 }}>
        <Txt as="secondary">{sport ? t("live.planner.profileFor", { sport: lowerSport(Sports.label(sport)) }) : t("live.planner.profile")}</Txt>
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>
          {PLAN_PROFILE_IDS.map((id) => <Chip key={id} label={PLAN_PROFILES[id]} selected={wish.profile === id} onPress={() => change({ profile: id })} testID={`profile-${id}`} />)}
        </View>
        {sport && !fits ? <Txt as="secondary" tone="attention">{t("live.planner.noProfile")}</Txt> : null}
      </View>
      {wish.mode === "loop" ? (
        <View>
          <MeasureField label={t("live.planner.loopKm")} unit="km" value={wish.km} onChangeText={(v) => change({ km: v })} keyboardType="decimal-pad" testID="loop-distance" />
          <View style={{ marginHorizontal: -16 }}>
            <ToggleRow label={t("live.planner.flat")} hint={t("live.planner.flatHint")} value={wish.flat} onChange={(flat) => change({ flat })} testID="loop-flat" />
            <ToggleRow label={t("live.planner.quiet")} hint={t("live.planner.quietHint")} value={wish.quiet} onChange={(quiet) => change({ quiet })} last testID="loop-quiet" />
          </View>
        </View>
      ) : null}
      {error ? <Txt as="secondary" tone="error" accessibilityRole="alert" testID="planner-form-error">{error}</Txt> : null}
      <Button label={status.kind === "loading" ? t("live.planner.computing") : failed?.retry ? t("live.rec.retry") : t("live.planner.compute")} loading={status.kind === "loading"} onPress={compute} testID="planner-compute" />
      {status.kind === "loading" ? <Txt as="secondary" accessibilityLiveRegion="polite">{t("live.planner.computingNote")}</Txt> : null}
      <Txt as="secondary">{t("live.planner.sentNote", { noAddress: NO_ADDRESS_SEARCH() })}</Txt>
    </View>
  );
}

/** Shares of the route as plain bars; the label of each bar is its legend. */
function ShareBars({ title, rows, missing }: { title: string; rows: PlanShare[] | null; missing: string }) {
  const accent = useSpace().accent;
  if (!rows) return <Txt as="secondary">{missing}</Txt>;
  return (
    <View style={{ gap: 6 }} accessible accessibilityLabel={t("live.gps.cellA11y", { label: title, value: rows.map((r) => t("live.planner.share", { label: r.label, pct: Math.round(r.share * 100) })).join(", ") })}>
      <Txt as="label">{title}</Txt>
      {rows.map((r) => (
        <View key={r.key} style={{ gap: 2 }}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Txt as="secondary" style={{ flex: 1 }}>{r.label}</Txt>
            <Txt as="secondary">{r.share < 0.01 ? t("live.planner.shareTiny") : t("live.planner.sharePct", { pct: Math.round(r.share * 100) })}</Txt>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.bg4, overflow: "hidden" }}>
            <View style={{ height: 6, width: `${Math.max(1, Math.round(r.share * 100))}%`, backgroundColor: r.key === "unknown" ? colors.massif : accent }} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** What the service answered, before the route is kept. */
export function PlanDetails({ plan, body }: { plan: PlanResult; body: PlanBody }) {
  const loop = loopReading(plan, body);
  return (
    <View style={{ gap: 12 }} testID="plan-result">
      <Txt as="secondary">{t(body.loop ? "live.planner.loopProposed" : "live.planner.routeProposed", { profile: PLAN_PROFILES[plan.profile] })}</Txt>
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 32, rowGap: 8 }}>
        <View><Txt as="figureMid" testID="plan-distance">{km(plan.distanceM)}</Txt><Txt as="legend">{t("live.session.goalDistance")}</Txt></View>
        <View>
          {plan.ascentM === null ? null : <Figure value={String(Math.round(plan.ascentM))} unit="m" size="mid" />}
          <Txt as="legend">{plan.ascentM === null ? t("live.planner.ascentNone") : plan.descentM === null ? t("live.planner.ascent") : t("live.planner.ascentDescent", { m: Math.round(plan.descentM) })}</Txt>
        </View>
      </View>
      <Txt as="secondary" testID="plan-duration">{plan.durationS === null ? t("live.planner.durationNone") : t("live.planner.duration", { time: planDuration(plan.durationS) })}</Txt>
      {loop ? <Txt as="secondary" testID="plan-loop">{loop.distance}</Txt> : null}
      {loop?.relief ? <Txt as="secondary" testID="plan-relief">{loop.relief}</Txt> : null}
      {plan.profileNote ? <Txt as="secondary" tone="attention" testID="plan-profile-note">{plan.profileNote}</Txt> : null}
      {plan.warnings.map((w) => <Txt key={w} as="secondary" tone="attention">{w}</Txt>)}
      <Section title={t("live.draw.ground")}>
        <View style={{ gap: 12 }}>
          <ShareBars title={t("live.planner.surface")} rows={plan.surface} missing={t("live.planner.surfaceNone")} />
          <ShareBars title={t("live.planner.waytype")} rows={plan.waytype} missing={t("live.planner.waytypeNone")} />
        </View>
      </Section>
      <Txt as="secondary">{PLAN_INDICATIVE()}</Txt>
      <Txt as="legend" testID="plan-attribution">{plan.attribution ? t("live.planner.byAttr", { provider: plan.provider, attribution: plan.attribution.replaceAll(" · ", ", ") }) : t("live.planner.by", { provider: plan.provider })}</Txt>
    </View>
  );
}
