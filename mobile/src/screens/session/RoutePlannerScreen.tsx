import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Chip } from "../../components/Chip";
import { ask } from "../../components/Dialog";
import { Field } from "../../components/Field";
import { Screen } from "../../components/Screen";
import { Segmented } from "../../components/Segmented";
import { Sheet } from "../../components/Sheet";
import { T } from "../../components/Text";
import { ToggleRow } from "../../components/Toggle";
import { useToast } from "../../components/Toast";
import { Format, GpsNav, Sports, type NavEncoded, type NavRoute } from "../../core";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { getLocale, t } from "../../i18n";
import { useOnline } from "../../lib/network";
import { listPlaces, LOCATE_FAILURES, locateOnce, parseCoordinates, PLACE_KINDS, type Place } from "../../lib/places";
import { addToLibrary, listOfflineRoutes, loadRouteForFollow, routeToTrack, saveRouteOffline } from "../../lib/routeLibrary";
import {
  buildPlanRequest, loopReading, MAX_PLAN_POINTS, NO_ADDRESS_SEARCH, PLAN_INDICATIVE, PLAN_NOT_CONFIGURED, PLAN_PROFILE_IDS, PLAN_PROFILES, PLAN_STATES, planDuration, planRoute, probePlanner, profileOf, sportForProfile,
  type PlanBody, type PlanFailure, type PlanPoint, type PlanProfile, type PlanResult, type PlanShare,
} from "../../lib/routePlanner";
import { newRouteId } from "../../lib/routeSync";
import type { RootParams } from "../../navigation/types";
import { colors, radius, space } from "../../theme/tokens";
import { libraryKey, loadLibrary, RouteMap, savedToast, sendLibrary } from "./RoutesScreen";

/* Before the system asks: what is read, once, and where it goes (the same pattern as the other permissions, lib/permissionCopy.ts).
   The last sentence names the system that asks (Android, or iOS). */
const locateCopy = () => ({
  title: t("live.planner.locateTitle"),
  message: t(Platform.OS === "ios" ? "live.planner.locateMessageIos" : "live.planner.locateMessage"),
  confirmLabel: t("live.rec.noticeConfirm"),
});
const km = (m: number) => Format.distance(m / 1000);
const coords = (p: { lat: number; lon: number }) => `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`;
/** A sport's name inside a sentence: French and English lower it; German nouns keep their capital. */
const lowerSport = (name: string) => (getLocale() === "de" ? name : name.toLowerCase());
type Status = { kind: "form" } | { kind: "loading" } | { kind: "failed"; code: PlanFailure } | { kind: "done"; plan: PlanResult; route: NavRoute; body: PlanBody };
type RouteChoice = { id: string; title: string; distanceM: number };

/** Shares of the route as plain bars; the label of each bar is its legend. */
function ShareBars({ title, rows, missing }: { title: string; rows: PlanShare[] | null; missing: string }) {
  if (!rows) return <T variant="small" tone="muted">{missing}</T>;
  return (
    <View style={{ gap: 6 }} accessibilityLabel={t("live.gps.cellA11y", { label: title, value: rows.map((r) => t("live.planner.share", { label: r.label, pct: Math.round(r.share * 100) })).join(", ") })}>
      <T variant="caption" tone="muted">{title}</T>
      {rows.map((r) => (
        <View key={r.key} style={{ gap: 2 }}>
          <View style={{ flexDirection: "row" }}>
            <T variant="small" style={{ flex: 1 }}>{r.label}</T>
            <T variant="small" tone="muted">{r.share < 0.01 ? t("live.planner.shareTiny") : t("live.planner.sharePct", { pct: Math.round(r.share * 100) })}</T>
          </View>
          <View style={{ height: 6, borderRadius: radius.r1, backgroundColor: colors.bg4, overflow: "hidden" }}>
            <View style={{ height: 6, width: `${Math.max(1, Math.round(r.share * 100))}%`, backgroundColor: r.key === "unknown" ? colors.tx3 : colors.cy }} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Planning a route: the form, the answer of the routing service, and — first of all — an honest word when no service can answer. */
export function RoutePlannerScreen({ navigation, route: nav }: NativeStackScreenProps<RootParams, "RoutePlanner">) {
  const owner = useOwner();
  const qc = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const chosenSport = nav?.params?.sport ?? null;
  const first = profileOf(chosenSport ?? "running");
  const [profile, setProfile] = useState<PlanProfile>(first.profile);
  const [mode, setMode] = useState<"ab" | "loop">("ab");
  const [points, setPoints] = useState<(PlanPoint | null)[]>([null, null]);
  const [loopStart, setLoopStart] = useState<PlanPoint | null>(null);
  const [distanceKm, setDistanceKm] = useState("10");
  const [flat, setFlat] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [seed, setSeed] = useState(0);
  const [status, setStatus] = useState<Status>({ kind: "form" });
  const [formError, setFormError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  // What is known before any form is filled: "unavailable" = the server has no routing service (nothing here can work yet).
  const [service, setService] = useState<"checking" | "unknown" | "unavailable" | "offline">("checking");
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  const probe = useCallback(async () => {
    setService("checking");
    const answer = await probePlanner(owner).catch(() => "unknown" as const);
    if (mounted.current) setService(answer);
  }, [owner]);
  useEffect(() => { void probe(); }, [probe]);

  /* ---- Choosing one point: my position, one of my points, an end of a route, or typed coordinates ---- */
  const [picker, setPicker] = useState<number | "loop" | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [routes, setRoutes] = useState<RouteChoice[]>([]);
  const [typed, setTyped] = useState("");
  const [pickError, setPickError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const openPicker = (target: number | "loop") => {
    setPicker(target);
    setTyped("");
    setPickError(null);
    listPlaces(owner).then((list) => { if (mounted.current) setPlaces(list); }).catch(() => {});
    // The library when it answers; otherwise the routes copied on this phone.
    qc.fetchQuery({ queryKey: libraryKey(owner), queryFn: () => loadLibrary(owner), staleTime: 60_000 })
      .then((lib) => lib.routes.map((r) => ({ id: r.id, title: r.title, distanceM: r.distanceM })))
      .catch(async () => (await listOfflineRoutes(owner)).map((c) => ({ id: c.id, title: c.name || (c.sport ? Sports.label(c.sport) : t("live.gps.follow.route")), distanceM: c.distanceM })))
      .then((list) => { if (mounted.current) setRoutes(list.slice(0, 40)); })
      .catch(() => {});
  };
  const place = (p: PlanPoint) => {
    if (picker === "loop") setLoopStart(p);
    else if (picker !== null) setPoints((cur) => cur.map((x, i) => (i === picker ? p : x)));
    setPicker(null);
    setFormError(null);
  };
  const pickHere = async () => {
    setLocating(true);
    const copy = locateCopy();
    const got = await locateOnce(() => ask(copy.title, copy.message, { confirmLabel: copy.confirmLabel }));
    if (!mounted.current) return;
    setLocating(false);
    if (!got.ok) return setPickError(LOCATE_FAILURES[got.reason]);
    place({ lat: got.lat, lon: got.lon, label: t("live.planner.myPosition") });
  };
  const pickTyped = () => {
    const at = parseCoordinates(typed);
    if (!at) return setPickError(t("live.planner.coordsBad"));
    place({ ...at, label: coords(at) });
  };
  const pickRouteEnd = async (choice: RouteChoice, end: "start" | "end") => {
    setPickError(null);
    try {
      let r = await loadRouteForFollow(owner, choice.id);
      if (!r) {
        const full = await api.routeGetV2(owner, choice.id);
        r = GpsNav.decode(full.track as NavEncoded, { sport: full.sport });
      }
      const flatPoints = r?.segs.flat() ?? [];
      const p = end === "start" ? flatPoints[0] : flatPoints[flatPoints.length - 1];
      if (!p) throw new Error("EMPTY");
      place({ lat: p.lat, lon: p.lon, label: t(end === "start" ? "live.planner.startOf" : "live.planner.endOf", { name: choice.title }) });
    } catch {
      setPickError(t("live.planner.routeUnreadable"));
    }
  };

  const compute = async (withSeed = seed) => {
    if (busy) return;
    const built = buildPlanRequest(mode === "ab" ? { mode, profile, points } : { mode, profile, start: loopStart, distanceKm, seed: withSeed, prefs: { flat, quiet } });
    if (!built.ok) return setFormError(built.error);
    setFormError(null);
    setBusy(true);
    setStatus({ kind: "loading" });
    const answer = await planRoute(owner, built.body);
    if (!mounted.current) return;
    setBusy(false);
    if (!answer.ok) {
      if (answer.code === "ROUTING_NOT_CONFIGURED") setService("unavailable");
      return setStatus({ kind: "failed", code: answer.code });
    }
    setName(t(built.body.loop ? "live.planner.nameLoop" : "live.planner.nameRoute", { km: km(answer.plan.distanceM), profile: PLAN_PROFILES[answer.plan.profile] }));
    setStatus({ kind: "done", plan: answer.plan, route: answer.route, body: built.body });
  };
  const another = () => {
    const next = (seed + 1) % 100;
    setSeed(next);
    void compute(next);
  };
  const sport = sportForProfile(profile, chosenSport);
  const save = async () => {
    if (status.kind !== "done" || busy) return;
    setBusy(true);
    try {
      await addToLibrary(owner, status.route, { name: name.trim() || t("live.planner.nameDefault", { km: km(status.plan.distanceM) }), sport, origin: "planned" });
      toast(savedToast(await sendLibrary(owner, qc)));
      navigation.navigate("Routes");
    } catch (e) {
      const code = String((e as Error)?.message);
      toast({ kind: "err", title: t("live.planner.saveFailed"), message: code === "ROUTE_OUTBOX_FULL" ? t("live.planner.saveOutbox") : t("live.planner.saveRetry") });
    } finally {
      if (mounted.current) setBusy(false);
    }
  };
  const follow = async () => {
    if (status.kind !== "done" || busy) return;
    setBusy(true);
    try {
      // Followed without entering the library: the outing reads this copy from the phone.
      const id = newRouteId();
      await saveRouteOffline(owner, id, { ...GpsNav.fit(status.route), name: name.trim() || t("live.planner.namePlanned"), sport, origin: "planned" });
      navigation.navigate("GpsRecord", { sport, follow: id });
    } catch {
      toast({ kind: "err", title: t("live.planner.copyFailed"), message: t("live.planner.copyFailedMessage") });
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const slot = (label: string, value: PlanPoint | null, target: number | "loop", extra?: React.ReactNode) => (
    <Card key={`${target}`} tone="flat" style={{ gap: space.s2 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.s2 }}>
        <View style={{ flex: 1 }}>
          <T variant="caption" tone="muted">{label}</T>
          <T variant="bodyStrong" tone={value ? "default" : "faint"} testID={`point-value-${target}`}>{value ? value.label ?? coords(value) : t("live.planner.toChoose")}</T>
          {value?.label && value.label !== coords(value) ? <T variant="caption" tone="faint">{coords(value)}</T> : null}
        </View>
        <Button small kind="secondary" icon="pin" label={value ? t("live.planner.change") : t("live.planner.choose")} onPress={() => openPicker(target)} testID={`point-pick-${target}`} />
      </View>
      {extra}
    </Card>
  );
  const move = (i: number, by: -1 | 1) => setPoints((cur) => {
    const next = [...cur], j = i + by;
    if (j < 0 || j >= next.length) return cur;
    [next[i], next[j]] = [next[j]!, next[i]!];
    return next;
  });

  const notConfigured = (
    <Card tone="amber" style={{ gap: space.s3 }} testID="planner-not-configured" accessibilityRole="alert">
      <T variant="h3">{PLAN_STATES.ROUTING_NOT_CONFIGURED.title}</T>
      <View style={{ gap: 4 }}>
        <T variant="bodyStrong">{t("live.planner.needs")}</T>
        {PLAN_NOT_CONFIGURED.needs.map((line) => <T key={line} variant="small" tone="muted">{line}</T>)}
      </View>
      <View style={{ gap: 4 }}>
        <T variant="bodyStrong">{t("live.planner.meanwhile")}</T>
        {PLAN_NOT_CONFIGURED.meanwhile.map((line) => <T key={line} variant="small" tone="muted">• {line}</T>)}
      </View>
      <Button icon="upload" label={t("live.planner.importGpx")} onPress={() => navigation.navigate("Routes", { importGpx: true })} testID="planner-import" />
      <Button kind="secondary" icon="route" label={t("live.planner.openLibrary")} onPress={() => navigation.navigate("Routes")} testID="planner-library" />
      <Button kind="ghost" icon="restore" label={t("live.planner.recheck")} onPress={probe} testID="planner-recheck" />
    </Card>
  );

  if (service === "unavailable") return (
    <Screen space="seance">
      <T variant="eyebrow" tone="accent">{t("live.planner.title")}</T>
      {notConfigured}
    </Screen>
  );

  if (status.kind === "done") {
    const { plan, route: line, body } = status;
    const loop = loopReading(plan, body);
    return (
      <Screen space="seance" keyboard>
        <T variant="eyebrow" tone="accent">{t(body.loop ? "live.planner.loopProposed" : "live.planner.routeProposed", { profile: PLAN_PROFILES[plan.profile] })}</T>
        <RouteMap track={routeToTrack(line)} height={220} accessibilityLabel={t("live.planner.previewA11y", { km: km(plan.distanceM) })} />
        <Card style={{ gap: 6 }} testID="plan-result">
          <View style={{ flexDirection: "row", gap: space.s4 }}>
            <View style={{ flex: 1 }}><T variant="h2">{km(plan.distanceM)}</T><T variant="caption" tone="faint">{t("live.session.goalDistance")}</T></View>
            <View style={{ flex: 1 }}>
              <T variant="h2">{plan.ascentM === null ? "–" : `${Math.round(plan.ascentM)} m`}</T>
              <T variant="caption" tone="faint">{plan.ascentM === null ? t("live.planner.ascentNone") : plan.descentM === null ? t("live.planner.ascent") : t("live.planner.ascentDescent", { m: Math.round(plan.descentM) })}</T>
            </View>
          </View>
          <T variant="small" tone="muted" testID="plan-duration">{plan.durationS === null ? t("live.planner.durationNone") : t("live.planner.duration", { time: planDuration(plan.durationS) })}</T>
          {loop ? <T variant="small" testID="plan-loop">{loop.distance}</T> : null}
          {loop?.relief ? <T variant="small" tone="muted" testID="plan-relief">{loop.relief}</T> : null}
        </Card>
        {plan.profileNote ? <T variant="small" tone="warn" testID="plan-profile-note">{plan.profileNote}</T> : null}
        {plan.warnings.length ? (
          <Card tone="amber" style={{ gap: 4 }} testID="plan-warnings">
            {plan.warnings.map((w) => <T key={w} variant="small" tone="muted">{w}</T>)}
          </Card>
        ) : null}
        <Card tone="flat" style={{ gap: space.s3 }}>
          <ShareBars title={t("live.planner.surface")} rows={plan.surface} missing={t("live.planner.surfaceNone")} />
          <ShareBars title={t("live.planner.waytype")} rows={plan.waytype} missing={t("live.planner.waytypeNone")} />
        </Card>
        <T variant="caption" tone="faint">{PLAN_INDICATIVE()}</T>
        <Field label={t("live.planner.name")} value={name} onChangeText={setName} maxLength={80} testID="plan-name" />
        <Button icon="check" label={t("live.planner.save")} loading={busy} onPress={save} testID="plan-save" />
        <Button kind="secondary" icon="play" label={t("live.planner.followNow", { sport: lowerSport(Sports.label(sport)) })} disabled={busy} onPress={follow} testID="plan-follow" />
        {body.loop ? <Button kind="secondary" icon="swap" label={t("live.planner.another")} disabled={busy} onPress={another} testID="plan-another" /> : null}
        <Button kind="ghost" icon="edit" label={t("live.planner.edit")} disabled={busy} onPress={() => setStatus({ kind: "form" })} testID="plan-edit" />
        <T variant="caption" tone="faint" testID="plan-attribution">{/* an array, as before: the line is read joined */ [plan.attribution ? t("live.planner.byAttr", { provider: plan.provider, attribution: plan.attribution }) : t("live.planner.by", { provider: plan.provider })]}</T>
      </Screen>
    );
  }

  const failed = status.kind === "failed" ? PLAN_STATES[status.code] : null;
  return (
    <Screen space="seance" keyboard>
      <T variant="eyebrow" tone="accent">{t("live.planner.title")}</T>
      <T tone="muted">{t("live.planner.intro")}</T>
      {!online || service === "offline" ? (
        <Card tone="amber" style={{ gap: 4 }} testID="planner-offline" accessibilityRole="alert">
          <T variant="bodyStrong">{PLAN_STATES.OFFLINE.title}</T>
          <T variant="small" tone="muted">{PLAN_STATES.OFFLINE.text}</T>
          <Button small kind="secondary" icon="route" label={t("live.planner.openLibrary")} onPress={() => navigation.navigate("Routes")} />
        </Card>
      ) : null}
      {failed && status.kind === "failed" ? (
        <Card tone="amber" style={{ gap: 4 }} testID={`planner-state-${status.code}`} accessibilityRole="alert">
          <T variant="bodyStrong">{failed.title}</T>
          <T variant="small" tone="muted">{failed.text}</T>
          {failed.retry ? <Button small kind="secondary" icon="restore" label={t("live.rec.retry")} onPress={() => compute()} testID="planner-retry" /> : null}
        </Card>
      ) : null}

      <View style={{ gap: space.s2 }}>
        <T variant="caption" tone="muted">{chosenSport ? t("live.planner.profileFor", { sport: lowerSport(Sports.label(chosenSport)) }) : t("live.planner.profile")}</T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s2 }}>
          {PLAN_PROFILE_IDS.map((id) => <Chip key={id} label={PLAN_PROFILES[id]} selected={profile === id} onPress={() => setProfile(id)} testID={`profile-${id}`} />)}
        </View>
        {chosenSport && !first.fits ? <T variant="small" tone="warn">{t("live.planner.noProfile")}</T> : null}
      </View>
      <Segmented value={mode} onChange={(v) => { setMode(v); setFormError(null); }} options={[{ value: "ab", label: t("live.planner.ab") }, { value: "loop", label: t("live.planner.loop") }]} accessibilityLabel={t("live.planner.modeA11y")} />

      {mode === "ab" ? (
        <View style={{ gap: space.s2 }}>
          {points.map((p, i) => slot(i === 0 ? t("live.planner.start") : i === points.length - 1 ? t("live.planner.end") : t("live.planner.via", { i }), p, i, (
            <View style={{ flexDirection: "row", gap: space.s2 }}>
              <Button small kind="ghost" icon="up" label={t("live.planner.up")} disabled={i === 0} onPress={() => move(i, -1)} testID={`point-up-${i}`} />
              <Button small kind="ghost" icon="down" label={t("live.planner.down")} disabled={i === points.length - 1} onPress={() => move(i, 1)} testID={`point-down-${i}`} />
              {points.length > 2 ? <Button small kind="ghost" icon="trash" label={t("live.planner.remove")} onPress={() => setPoints((cur) => cur.filter((_, j) => j !== i))} testID={`point-remove-${i}`} /> : null}
            </View>
          )))}
          {points.length < MAX_PLAN_POINTS
            ? <Button small kind="secondary" icon="plus" label={t("live.planner.addVia")} onPress={() => setPoints((cur) => [...cur.slice(0, -1), null, cur[cur.length - 1] ?? null])} testID="point-add" />
            : <T variant="small" tone="muted">{t("live.plan.err.tooMany", { n: MAX_PLAN_POINTS })}</T>}
        </View>
      ) : (
        <View style={{ gap: space.s2 }}>
          {slot(t("live.planner.loopStart"), loopStart, "loop")}
          <Field label={t("live.planner.loopKm")} value={distanceKm} onChangeText={(v) => { setDistanceKm(v); setFormError(null); }} keyboardType="decimal-pad" suffix="km" testID="loop-distance" />
          <ToggleRow label={t("live.planner.flat")} hint={t("live.planner.flatHint")} value={flat} onChange={setFlat} testID="loop-flat" />
          <ToggleRow label={t("live.planner.quiet")} hint={t("live.planner.quietHint")} value={quiet} onChange={setQuiet} last testID="loop-quiet" />
        </View>
      )}
      {formError ? <T variant="small" tone="err" accessibilityRole="alert" testID="planner-form-error">{formError}</T> : null}
      <Button icon="route" label={status.kind === "loading" ? t("live.planner.computing") : t("live.planner.compute")} loading={status.kind === "loading"} onPress={() => compute()} testID="planner-compute" />
      {status.kind === "loading" ? <T variant="caption" tone="faint" accessibilityLiveRegion="polite">{t("live.planner.computingNote")}</T> : null}
      <T variant="caption" tone="faint">{t("live.planner.sentNote", { noAddress: NO_ADDRESS_SEARCH() })}</T>

      <Sheet visible={picker !== null} onClose={() => setPicker(null)} title={t("live.planner.pickTitle")}>
        <T variant="small" tone="muted" testID="no-address">{NO_ADDRESS_SEARCH()}</T>
        <Button kind="secondary" icon="pin" label={locating ? t("live.planner.locating") : t("live.planner.myPosition")} loading={locating} onPress={pickHere} testID="point-here" />
        <Field label={t("live.planner.coords")} value={typed} onChangeText={(v) => { setTyped(v); setPickError(null); }} placeholder="48.5839, 7.7455" autoCapitalize="none" autoCorrect={false} testID="point-coords" />
        <Button small kind="secondary" label={t("live.planner.coordsUse")} onPress={pickTyped} testID="point-coords-use" />
        {pickError ? <T variant="small" tone="err" accessibilityRole="alert" testID="point-error">{pickError}</T> : null}
        <T variant="eyebrow">{t("live.planner.myPlaces")}</T>
        {places.length === 0 ? <T variant="small" tone="muted">{t("live.planner.noPlaces")}</T> : places.map((p) => (
          <Card key={p.id} tone="flat" onPress={() => place({ lat: p.lat, lon: p.lon, label: p.name })} accessibilityLabel={t("live.planner.placeA11y", { name: p.name, kind: PLACE_KINDS[p.kind] })} testID={`point-place-${p.id}`} style={{ gap: 2 }}>
            <T variant="bodyStrong">{p.name}</T>
            <T variant="small" tone="muted">{PLACE_KINDS[p.kind]}</T>
          </Card>
        ))}
        <T variant="eyebrow">{t("live.planner.routeEnds")}</T>
        {routes.length === 0 ? <T variant="small" tone="muted">{t("live.planner.noRoutes")}</T> : routes.map((r) => (
          <Card key={r.id} tone="flat" style={{ gap: space.s2 }}>
            <T variant="bodyStrong">{r.title}</T>
            <View style={{ flexDirection: "row", gap: space.s2 }}>
              <Button small kind="secondary" label={t("live.planner.itsStart")} onPress={() => pickRouteEnd(r, "start")} testID={`point-route-start-${r.id}`} />
              <Button small kind="secondary" label={t("live.planner.itsEnd")} onPress={() => pickRouteEnd(r, "end")} testID={`point-route-end-${r.id}`} />
            </View>
          </Card>
        ))}
      </Sheet>
    </Screen>
  );
}
