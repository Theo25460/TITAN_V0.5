/* SEA-30: « Créer un parcours » is a map over the whole screen. A touch places a point, linked to the one before by a straight line; three
   points and a touch on the first one close a loop. One big figure, three commands: undo, the points, save. No service is needed, nothing is
   sent, no position is asked. The list behind « Points » does everything the finger does on the map, for who does not see it or cannot touch
   it. A server that has a routing service adds « Suivre les chemins » (RoutePaths.tsx). */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DrawMap, openingView, viewOf } from "../../components/DrawMap";
import { OfflineBanner } from "../../components/OfflineBanner";
import { Screen, SHORT_WINDOW } from "../../components/Screen";
import { useToast } from "../../components/Toast";
import { Format, GpsEngine, GpsNav, Sports, type NavRoute } from "../../core";
import { assertOwner } from "../../data/api";
import { useOwner } from "../../data/auth";
import { t } from "../../i18n";
import { DIRECTIONS, draw, keepDrawing, keptDrawing, lineOf, pointBeside, routeOf, type Direction, type DrawAction, type Drawing, type DrawnPoint } from "../../lib/drawnRoute";
import { useOnline } from "../../lib/network";
import { coordsOf, distanceBetween, distanceLabel, lastKnownPosition, listPlaces, type Place } from "../../lib/places";
import { addToLibrary, listOfflineRoutes, loadRouteForFollow, saveRouteOffline } from "../../lib/routeLibrary";
import { PLAN_PROFILES, planRoute, probePlanner, profileOf, sportForProfile, type PlanBody, type PlanResult } from "../../lib/routePlanner";
import { newRouteId } from "../../lib/routeSync";
import { readJSON } from "../../lib/storage";
import { tilesConfigured, type View as MapView } from "../../lib/tiles";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider } from "../../theme/space";
import { feuille } from "../../theme/mode";
import { colors, layout } from "../../theme/tokens";
import { Button, ButtonRow, IconButton } from "../../ui/Button";
import { Chip, MeasureField, TextField } from "../../ui/Controls";
import { ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Figure, LARGE, Txt } from "../../ui/Txt";
import { PointChooser } from "./PointChooser";
import { lowerSport, PathsForm, PlanDetails, type PathsStatus, type PathsWish } from "./RoutePaths";
import { GpsSportPicker, saveFailure, savedToast, sendLibrary } from "./RoutesScreen";

type Props = NativeStackScreenProps<RootParams, "RoutePlanner">;
type Panel = { name: "list" | "add" | "paths" | "save" } | { name: "point" | "change"; index: number } | null;
type Planned = { plan: PlanResult; route: NavRoute; body: PlanBody };
/** My routes behind the drawing: the ones this phone already holds, the latest first. */
const KNOWN_ROUTES = 12;
const km = (m: number) => Format.distance(m / 1000);

/** Another account on the same phone: another drawing, nothing of the first one stays or arrives late. */
export function RoutePlannerScreen(props: Props) {
  const owner = useOwner();
  return <SpaceProvider space="seance"><Planner key={owner} owner={owner} {...props} /></SpaceProvider>;
}

function Planner({ owner, navigation, route: nav }: Props & { owner: string }) {
  const qc = useQueryClient(), toast = useToast(), online = useOnline(), insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const chosenSport = nav?.params?.sport ?? null, first = profileOf(chosenSport ?? "running");
  const [drawing, act] = useReducer(draw, owner, keptDrawing);
  const [view, setView] = useState<MapView | null>(null);
  const [known, setKnown] = useState<{ routes: { lat: number; lon: number }[][]; places: Place[]; here: { lat: number; lon: number } | null; basemap: boolean } | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [name, setName] = useState<string | null>(null);
  const [sport, setSport] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [service, setService] = useState<"checking" | "unknown" | "unavailable" | "offline">("checking");
  const [wish, setWish] = useState<PathsWish>({ profile: first.profile, mode: "ab", km: "10", flat: false, quiet: false });
  const [seed, setSeed] = useState(0);
  const [paths, setPaths] = useState<PathsStatus>({ kind: "form" });
  const [planned, setPlanned] = useState<Planned | null>(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  /** What « Enregistrer » has taken is not kept a second time: left and opened again meanwhile, the screen would save the same route twice. */
  const taken = useRef<Drawing | null>(null);
  useEffect(() => { keepDrawing(owner, taken.current?.points === drawing.points && taken.current.closed === drawing.closed ? null : drawing); }, [owner, drawing]);

  // What the phone already knows, and nothing else: no request, no question about the position.
  useEffect(() => {
    void (async () => {
      const [copies, places, here, basemap] = await Promise.all([listOfflineRoutes(owner).catch(() => []), listPlaces(owner).catch(() => []), lastKnownPosition(), readJSON<boolean>("titan.basemap.v1", false)]);
      const routes = (await Promise.all(copies.slice(0, KNOWN_ROUTES).map((c) => loadRouteForFollow(owner, c.id).catch(() => null)))).flatMap((r) => r?.segs ?? []).filter((s) => s.length > 1);
      if (!mounted.current) return;
      setKnown({ routes, places, here, basemap });
      setView(viewOf(keptDrawing(owner).points) ?? (here && basemap && tilesConfigured() ? { ...here, z: 14 } : openingView(routes, places, here)));
    })();
  }, [owner]);

  // One question without any position when the screen opens: does this server have a routing service? Offline, it waits for the network.
  const asked = service === "unknown" || service === "unavailable";
  useEffect(() => {
    if (asked) return;
    void probePlanner(owner).then((answer) => { if (mounted.current) setService(answer); }).catch(() => { if (mounted.current) setService("unknown"); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, online]);

  const { points, closed, selected } = drawing;
  const route = useMemo(() => planned?.route ?? routeOf({ points, closed }), [planned, points, closed]);
  const last = points[points.length - 1];
  const canClose = points.length >= 3 && !closed && !planned;
  /** Every change of the points drops the line that followed the paths: it was calculated for the old ones. */
  const change = (a: DrawAction) => { if (a.type !== "select") setPlanned(null); act(a); };
  /** What a drag replaces, given back if a second finger stops it. */
  const proposal = useRef<Planned | null>(null);
  const undo = () => (planned ? setPlanned(null) : change({ type: "undo" }));
  /** A point that comes from the list is brought into sight. */
  const show = (p: DrawnPoint, all: DrawnPoint[]) => setView((v) => {
    if (!v) return viewOf([p]);
    const fit = viewOf([...all, p]);
    return fit && fit.z < v.z ? fit : { ...p, z: v.z };
  });
  const add = (p: DrawnPoint) => { change({ type: "add", point: p }); show(p, points); setPanel((x) => (x ? { name: "list" } : null)); };
  const replace = (index: number, p: DrawnPoint) => { change({ type: "replace", index, point: p }); show(p, points.filter((_, i) => i !== index)); setPanel({ name: "list" }); };
  const touchPoint = (i: number) => (i === 0 && canClose ? change({ type: "close" }) : act({ type: "select", index: selected === i ? null : i }));
  const nameOf = (i: number) => (i === 0 ? t("live.planner.start") : i === points.length - 1 && !closed ? t("live.planner.end") : t("live.draw.pointN", { n: i + 1 }));

  const compute = async (body: PlanBody) => {
    setPaths({ kind: "loading" });
    const answer = await planRoute(owner, body);
    if (!mounted.current) return;
    if (!answer.ok) {
      if (answer.code === "ROUTING_NOT_CONFIGURED") setService("unavailable");
      return setPaths({ kind: "failed", code: answer.code });
    }
    setPaths({ kind: "form" });
    setPlanned({ plan: answer.plan, route: answer.route, body });
    setView(viewOf(answer.route.segs.flat()));
    setName(null);
    setPanel(null);
  };
  /** Another loop from the same wish: the server answers a different one for each number. */
  const another = () => {
    if (!planned?.body.loop) return;
    const next = (seed + 1) % 100;
    setSeed(next);
    const { seed: _old, ...loop } = planned.body.loop;
    return compute({ ...planned.body, loop: next ? { ...loop, seed: next } : loop });
  };

  const distance = planned ? km(planned.plan.distanceM) : route ? km(route.distanceM) : null;
  const plannedSport = planned ? sportForProfile(planned.plan.profile, chosenSport) : chosenSport;
  const chosen = sport ?? (plannedSport && GpsEngine.GPS_SPORTS.includes(plannedSport) ? plannedSport : "running");
  const proposed = !distance ? "" : planned ? t(planned.body.loop ? "live.planner.nameLoop" : "live.planner.nameRoute", { km: distance, profile: PLAN_PROFILES[planned.plan.profile] })
    : t(closed ? "live.draw.nameLoop" : "live.planner.nameDefault", { km: distance });
  const save = async () => {
    if (!route || busy) return;
    setBusy(true);
    taken.current = drawing;
    keepDrawing(owner, null);
    /** The screen may be closed before the answer: it is said all the same, unless another account is there. */
    const say = async (message: Parameters<typeof toast>[0]) => { if (mounted.current || (await assertOwner(owner).then(() => true, () => false))) toast(message); };
    try {
      // Written on the phone first, under an id of its own: a lost answer sends the same route again, never a second one.
      await addToLibrary(owner, route, { name: (name ?? proposed).trim() || proposed, sport: chosen, origin: "planned" });
      const said = savedToast(await sendLibrary(owner, qc));
      if (!mounted.current) return void say(said);
      setPanel(null);
      toast(said);
      navigation.navigate("Routes");
      act({ type: "reset" });
    } catch (e) {
      // Not even on the phone: the drawing is kept again, unless another one was begun.
      taken.current = null;
      if (!keptDrawing(owner).points.length) keepDrawing(owner, drawing);
      void say({ kind: "err", title: t("live.planner.saveFailed"), message: saveFailure(e) });
    } finally {
      if (mounted.current) setBusy(false);
    }
  };
  const follow = async () => {
    if (!route || busy) return;
    setBusy(true);
    try {
      // Followed without entering the library: the outing reads this copy from the phone.
      const id = newRouteId();
      await saveRouteOffline(owner, id, { ...GpsNav.fit(route), name: (name ?? proposed).trim() || t("live.planner.namePlanned"), sport: chosen, origin: "planned" });
      if (!mounted.current) return;
      setPanel(null);
      navigation.navigate("GpsRecord", { sport: chosen, follow: id });
    } catch {
      if (mounted.current) toast({ kind: "err", title: t("live.planner.copyFailed"), message: t("live.planner.copyFailedMessage") });
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  if (!known) return <View style={styles.page} />;
  // Nothing to look at yet: the first question, not an empty map.
  if (!view || !(points.length || known.routes.length || known.places.length || (known.basemap && tilesConfigured()))) return (
    <Screen space="seance">
      <Txt as="screen" style={{ paddingVertical: 8 }} testID="planner-question">{t("live.draw.question")}</Txt>
      <PointChooser owner={owner} read={false} onPick={add} />
      <Button kind="text" icon="upload" label={t("live.planner.importGpx")} onPress={() => navigation.navigate("Routes", { importGpx: true })} testID="planner-import" />
    </Screen>
  );

  const large = fontScale > LARGE, beside = height < SHORT_WINDOW && width > height;
  const panelTitle = !panel ? "" : panel.name === "point" ? nameOf(panel.index) : { list: t("live.draw.points"), add: t("live.draw.add"), change: t("live.planner.change"), paths: t("live.draw.followPaths"), save: t("live.draw.saveTitle") }[panel.name];
  const close = () => setPanel((p) => (p && p.name !== "list" && p.name !== "save" ? { name: "list" } : null));
  return (
    <View style={styles.page}>
      <OfflineBanner />
      <View style={{ flex: 1, flexDirection: beside ? "row" : "column" }}>
        <View style={{ flex: 1 }}>
          <DrawMap
            view={view} onView={setView} line={route ? (planned ? planned.route.segs : [lineOf(drawing)]) : []} vertices={points} selected={selected} others={known.routes} places={known.places} here={known.here} basemap={known.basemap}
            onTouch={(p) => change({ type: "add", point: p })} onVertex={touchPoint}
            onDrag={(index, point, start) => { if (start) proposal.current = planned; change({ type: "drag", index, point, first: start }); }} onPutBack={() => { act({ type: "putBack" }); setPlanned(proposal.current); }}
            onPlace={(id) => { const p = known.places.find((x) => x.id === id); if (p) change({ type: "add", point: { lat: p.lat, lon: p.lon, label: p.name } }); }}
            accessibilityLabel={points.length ? t("live.draw.mapA11y", { count: points.length, distance: distance ?? "0 m" }) : t("live.draw.mapEmptyA11y")} accessibilityHint={t("live.draw.mapHint")}
          >
            {selected !== null || canClose ? (
              <View style={styles.context} pointerEvents="box-none">
                {selected !== null ? <Button kind="secondary" icon="trash" label={t("live.planner.remove")} accessibilityLabel={`${t("live.planner.remove")}, ${nameOf(selected)}`} onPress={() => change({ type: "remove", index: selected })} testID="draw-remove" />
                  : <Button kind="secondary" label={t("live.draw.close")} onPress={() => change({ type: "close" })} testID="draw-close" />}
              </View>
            ) : null}
          </DrawMap>
        </View>
        <View style={[styles.foot, beside && styles.beside, { paddingBottom: Math.max(12, insets.bottom) }]}>
          <View style={styles.reading} accessibilityLiveRegion="polite" testID="draw-reading">
            {route && distance ? (
              <>
                <Figure value={distance.replace(/\s\S+$/, "")} unit={distance.match(/\S+$/)![0]} size="big" />
                <Txt as="secondary">{t(planned ? "live.draw.paths" : "live.draw.straight")}</Txt>
              </>
            ) : <Txt>{t(points.length ? "live.draw.second" : "live.draw.first")}</Txt>}
          </View>
          {planned || (known.basemap && tilesConfigured()) ? null : <Txt as="secondary" testID="draw-no-ground">{t("live.draw.noGround")}</Txt>}
          <View style={{ flexDirection: large ? "column" : "row", gap: large ? 8 : 12, alignItems: large ? "stretch" : "center" }}>
            <View style={{ flexDirection: "row", gap: 12, alignItems: "center", flex: large ? undefined : 1 }}>
              <IconButton icon="restore" label={t("live.draw.undo")} disabled={!planned && !drawing.before.length} onPress={undo} testID="draw-undo" />
              <Button kind="secondary" label={t("live.draw.points")} onPress={() => setPanel({ name: "list" })} style={{ flex: 1 }} testID="draw-points" />
            </View>
            <Button session label={t("live.draw.save")} disabled={!route} onPress={() => setPanel({ name: "save" })} style={large ? undefined : { flex: 1 }} testID="draw-save" />
          </View>
        </View>
      </View>

      <LocalSheet visible={!!panel} onClose={close} title={panelTitle} tall={panel?.name !== "point"}
        footer={panel?.name === "save" ? <Button session label={t("live.draw.save")} loading={busy} onPress={save} testID="plan-save" /> : panel?.name === "list" ? <Button label={t("live.draw.add")} onPress={() => setPanel({ name: "add" })} testID="point-add" /> : undefined}>
        {panel?.name === "list" ? (
          <View style={{ gap: 16 }}>
            {points.length ? (
              <View>
                {points.map((p, i) => {
                  const leg = i ? distanceLabel(distanceBetween(points[i - 1]!, p)) : undefined, where = p.label ?? coordsOf(p);
                  return <ListRow key={i} title={nameOf(i)} detail={where} note={leg} accessibilityLabel={[nameOf(i), where, leg ? t("live.draw.fromPrevious", { distance: leg }) : null].filter(Boolean).join(", ")}
                    onPress={() => setPanel({ name: "point", index: i })} last={i === points.length - 1} testID={`draw-point-${i}`} />;
                })}
              </View>
            ) : <Txt tone="secondary">{t("live.draw.noPoints")}</Txt>}
            {route && distance ? <Txt as="secondary" testID="draw-total">{distance}, {t(planned ? "live.draw.paths" : "live.draw.straight")}</Txt> : null}
            {points.length ? (
              <View style={{ gap: 8 }}>
                {points.length >= 3 ? <Button kind="secondary" label={t(closed ? "live.draw.open" : "live.draw.close")} onPress={() => change({ type: closed ? "open" : "close" })} testID="list-close" /> : null}
                {service === "unknown" ? <Button kind="secondary" icon="route" label={t("live.draw.followPaths")} onPress={() => { setPaths({ kind: "form" }); setPanel({ name: "paths" }); }} testID="draw-paths" /> : null}
                <Button kind="text" label={t("live.draw.clear")} onPress={() => change({ type: "clear" })} testID="draw-clear" />
              </View>
            ) : null}
          </View>
        ) : panel?.name === "point" && points[panel.index] ? (
          <View>
            <Txt as="secondary" testID="draw-point-where">{points[panel.index]!.label ? `${points[panel.index]!.label}, ${coordsOf(points[panel.index]!)}` : coordsOf(points[panel.index]!)}</Txt>
            <ListRow title={t("live.planner.change")} onPress={() => setPanel({ name: "change", index: panel.index })} testID="point-change" />
            {panel.index > 0 ? <ListRow title={t("live.planner.up")} chevron={false} onPress={() => { change({ type: "shift", index: panel.index, by: -1 }); setPanel({ name: "point", index: panel.index - 1 }); }} testID="point-up" /> : null}
            {panel.index < points.length - 1 ? <ListRow title={t("live.planner.down")} chevron={false} onPress={() => { change({ type: "shift", index: panel.index, by: 1 }); setPanel({ name: "point", index: panel.index + 1 }); }} testID="point-down" /> : null}
            <ListRow title={t("live.planner.remove")} danger chevron={false} last onPress={() => { change({ type: "remove", index: panel.index }); setPanel({ name: "list" }); }} testID="point-remove" />
          </View>
        ) : panel?.name === "add" || panel?.name === "change" ? (
          <View>
            <PointChooser owner={owner} onPick={(p) => (panel.name === "change" ? replace(panel.index, p) : add(p))} />
            {panel.name === "add" && last ? <Beside from={last} onPick={add} /> : null}
          </View>
        ) : panel?.name === "paths" ? (
          <PathsForm line={lineOf(drawing)} wish={wish} onWish={(w) => { setWish(w); setSeed(0); }} sport={chosenSport} fits={first.fits} status={paths} onCompute={compute} />
        ) : panel?.name === "save" && route ? (
          <View style={{ gap: 16 }}>
            <TextField label={t("live.planner.name")} value={name ?? proposed} onChangeText={setName} maxLength={80} testID="plan-name" />
            <GpsSportPicker value={chosen} onChange={setSport} />
            {planned ? <PlanDetails plan={planned.plan} body={planned.body} /> : <Txt as="secondary" testID="draw-straight">{t("live.draw.straightNote")}</Txt>}
            {planned ? (
              <ButtonRow buttons={[
                ...(planned.body.loop ? [{ label: t("live.planner.another"), kind: "secondary" as const, disabled: paths.kind === "loading", onPress: another, testID: "plan-another" }] : []),
                { label: t("live.planner.edit"), kind: "secondary" as const, onPress: () => setPanel({ name: "paths" }), testID: "plan-edit" },
              ]} />
            ) : null}
            <Button kind="secondary" icon="play" label={t("live.planner.followNow", { sport: lowerSport(Sports.label(chosen)) })} disabled={busy} onPress={follow} testID="plan-follow" />
          </View>
        ) : null}
      </LocalSheet>
    </View>
  );
}

/** « À 500 m au nord du dernier point »: a way to go on for who does not touch the map. */
function Beside({ from, onPick }: { from: DrawnPoint; onPick: (p: DrawnPoint) => void }) {
  const [metres, setMetres] = useState("500");
  const [direction, setDirection] = useState<Direction>("n");
  const [wrong, setWrong] = useState(false);
  const use = () => {
    const m = Number(metres.trim().replace(",", "."));
    if (!(m >= 10 && m <= 50_000)) return setWrong(true);
    onPick(pointBeside(from, m, direction));
  };
  return (
    <Section title={t("live.draw.beside")}>
      <View style={{ gap: 12 }}>
        <MeasureField label={t("live.session.goalDistance")} unit="m" value={metres} onChangeText={(v) => { setMetres(v); setWrong(false); }} keyboardType="decimal-pad" error={wrong ? t("live.draw.besideError") : undefined} testID="beside-distance" />
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={t("live.draw.direction")}>
          {/* i18n-dynamic: "live.draw.to." */ DIRECTIONS.map((d) => <Chip key={d} label={t(`live.draw.to.${d}`)} selected={direction === d} onPress={() => setDirection(d)} testID={`beside-${d}`} />)}
        </View>
        <Button kind="secondary" label={t("live.draw.besideAdd")} onPress={use} testID="beside-add" />
      </View>
    </Section>
  );
}

const styles = feuille(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  context: { position: "absolute", right: layout.margin, bottom: 12, maxWidth: "60%" },
  foot: { paddingHorizontal: layout.margin, paddingTop: 12, gap: 12, backgroundColor: colors.bg },
  beside: { width: 320, justifyContent: "center" },
  // One height whatever it says, so that the map never moves under the finger.
  reading: { minHeight: 64, justifyContent: "center" },
}));
