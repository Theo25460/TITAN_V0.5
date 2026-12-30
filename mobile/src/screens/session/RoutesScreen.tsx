import { routeKey } from "../../lib/routeKey";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { gpxRefusal, refusedFormat } from "../../lib/gpxFile";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Image, PanResponder, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Polyline, Rect } from "react-native-svg";
import { Button } from "../../components/Button";
import { Chip } from "../../components/Chip";
import { Alert } from "../../components/Dialog";
import { Field } from "../../components/Field";
import { Tap } from "../../components/Pressable";
import { Sheet } from "../../components/Sheet";
import { ToggleRow } from "../../components/Toggle";
import { Card } from "../../components/Card";
import { DrawMap, openingView } from "../../components/DrawMap";
import { OfflineBanner } from "../../components/OfflineBanner";
import { Screen } from "../../components/Screen";
import { ErrorState, LoadingCards } from "../../components/States";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Format, GpsEngine, GpsNav, GpsSession, Sports, type NavEncoded, type NavRoute } from "../../core";
import { gpsWebLine } from "../../components/GpsDashboard";
import { formatDate, formatNumber, getLocale, getLocaleTag, t } from "../../i18n";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { useCarte } from "../../data/carte";
import { useProfile } from "../../data/hooks";
import { errorMessage, isNetworkError } from "../../lib/errors";
import { shareTextFile } from "../../lib/exportFile";
import { suiteDe } from "../../lib/carte";
import { decodeTrack, projectTrack, toGpx, type EncodedTrack, type Track } from "../../lib/gpsTrack";
import { aPartager } from "../../lib/partage";
import { deuxParLigne } from "../../lib/lignes";
import { isOnline, useOnline } from "../../lib/network";
import { addPlace, fixedDecimal } from "../../lib/places";
import { fetchPois, POI_ALONG_M, POI_KINDS, POI_STATES, poiAsPlace, poisAlong, poiSourceLine, readPoiCache, thinRoute, writePoiCache, type Poi, type PoiAnswer, type PoiFailure } from "../../lib/poi";
import {
  addToLibrary, approxTimeNote, cleanRouteName, compareCandidates, compareOnCourse, currentRouteId, discardLibraryRoute, figuresOf, flushLibraryRoutes, isServerRouteId, listOfflineRoutes, loadRouteForFollow,
  pendingLibraryRoutes, removeRouteOffline, renamePendingLibraryRoute, routeNotes, routeToTrack, saveRouteOffline, setRouteNote,
  type CompareMeta, type CourseComparison, type OfflineRouteMeta, type PendingLibraryRoute, type RouteNote,
} from "../../lib/routeLibrary";
import { fitView, panBy, TILE, TILES_ATTRIBUTION, tilesConfigured, tilesFor, tileUrl, toScreen, zoomBy, type View as MapViewState } from "../../lib/tiles";
import { readJSON, writeJSON } from "../../lib/storage";
import { discardPendingRoute, newRouteId, pendingRoutes } from "../../lib/routeSync";
import type { RootParams } from "../../navigation/types";
import { colors, layout, radius, space } from "../../theme/tokens";
import { SpaceProvider } from "../../theme/space";
import { Button as MainButton } from "../../ui/Button";
import { Chip as Choice, SearchField, Segmented } from "../../ui/Controls";
import { ListRow, Section, Sport } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";
import { CarteSortie } from "./CarteSortie";
import { PoiRows, PointsList, usePoints } from "./Points";

const fr = () => getLocale() === "fr";
/** A whole number as French has always shown it (no separator), in the current language elsewhere. */
const int = (v: number) => (fr() ? String(v) : formatNumber(v));
const when = (iso: string) => new Date(iso).toLocaleDateString(fr() ? "fr-FR" : getLocaleTag(), { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const dur = (s: number) => Format.duration(Math.round(s / 60));
export { routeKey };

/** The route on a plain panel, or on a base map when the athlete turned it on (and the build carries a tile provider). Without the base map no map
    server is contacted, so looking at a route reveals nothing about where it is. With it: pan by dragging, zoom with + / −, one tap to fit the trace again. */
export function RouteMap({ track, height = 240, basemap = false, accessibilityLabel }: { track: Parameters<typeof projectTrack>[0]; height?: number; basemap?: boolean; accessibilityLabel: string }) {
  const [w, setW] = useState(320);
  const pts = track.segs.flat();
  const useTiles = basemap && tilesConfigured() && pts.length > 1;
  const fitted = useMemo(() => (useTiles ? fitView(pts, w, height) : null), [useTiles, pts, w, height]);
  const [view, setView] = useState<MapViewState | null>(null);
  const v = view ?? fitted;
  const pan = useMemo(
    () => {
      let last = { x: 0, y: 0 };
      return PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) + Math.abs(g.dy) > 4,
        onPanResponderGrant: () => (last = { x: 0, y: 0 }),
        onPanResponderMove: (_e, g) => {
          const dx = g.dx - last.x, dy = g.dy - last.y;
          last = { x: g.dx, y: g.dy };
          setView((cur) => panBy(cur ?? fitted ?? { lat: 0, lon: 0, z: 2 }, dx, dy));
        },
      });
    },
    [fitted],
  );
  const flat = projectTrack(track, w, height);
  const project = (p: { lat: number; lon: number }) => (useTiles && v ? toScreen(p, v, w, height) : null);
  const line = (s: { lat: number; lon: number }[]) => s.map((q) => { const o = project(q)!; return `${o.x.toFixed(1)},${o.y.toFixed(1)}`; }).join(" ");
  const first = pts[0], last = pts[pts.length - 1];
  return (
    <View style={{ borderRadius: radius.r3, overflow: "hidden", backgroundColor: colors.bg2 }}>
      <View onLayout={(e) => setW(Math.max(120, Math.round(e.nativeEvent.layout.width)))} style={{ height }} accessible accessibilityLabel={accessibilityLabel} accessibilityRole="image" {...(useTiles ? pan.panHandlers : {})}>
        {useTiles && v ? tilesFor(v, w, height).map((t) => <Image key={t.key} source={{ uri: tileUrl(t) }} style={{ position: "absolute", left: t.left, top: t.top, width: TILE, height: TILE }} />) : null}
        <Svg width={w} height={height} style={{ position: "absolute", left: 0, top: 0 }}>
          {useTiles && v ? null : <Rect x={0} y={0} width={w} height={height} fill={colors.bg2} />}
          {useTiles && v
            ? track.segs.filter((s) => s.length).map((s, i) => <Polyline key={i} points={line(s)} fill="none" stroke={colors.cy} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />)
            : flat.segs.map((s, i) => <Polyline key={i} points={s.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(" ")} fill="none" stroke={colors.cy} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />)}
          {(() => {
            const a = useTiles && v && first ? project(first) : flat.start;
            const b = useTiles && v && last ? project(last) : flat.end;
            return (
              <>
                {a ? <Circle cx={a.x} cy={a.y} r={7} fill={colors.ok} stroke={colors.bg} strokeWidth={2} /> : null}
                {b ? <Circle cx={b.x} cy={b.y} r={7} fill={colors.am} stroke={colors.bg} strokeWidth={2} /> : null}
              </>
            );
          })()}
        </Svg>
        {useTiles && v ? (
          <View style={{ position: "absolute", right: 8, top: 8, gap: 6 }}>
            <MapButton label="+" hint={t("live.map.zoomIn")} onPress={() => setView(zoomBy(v, 1))} />
            <MapButton label="−" hint={t("live.map.zoomOut")} onPress={() => setView(zoomBy(v, -1))} />
            <MapButton label="◎" hint={t("live.routes.recenter")} onPress={() => setView(null)} />
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", gap: space.s3, padding: space.s2 }}>
        <T variant="small" tone="faint">{t("live.routes.start")}</T>
        <T variant="small" tone="amber">{t("live.routes.finish")}</T>
        {useTiles ? <T variant="small" tone="faint" style={{ flex: 1, textAlign: "right" }}>{TILES_ATTRIBUTION}</T> : null}
      </View>
    </View>
  );
}

function MapButton({ label, hint, onPress }: { label: string; hint: string; onPress: () => void }) {
  return (
    <Tap onPress={onPress} accessibilityLabel={hint} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bg3, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" }}>
      <T variant="bodyStrong">{label}</T>
    </Tap>
  );
}

/** Server-side limit of the private route library. */
const ROUTE_LIMIT = 200;
const GPX_MAX_BYTES = 15 * 1024 * 1024;
/** French reference (kept for the tests); screens use `nameKeptOnPhone()`, in the current language. */
export const NAME_KEPT_ON_PHONE = "Nom gardé sur ce téléphone : ta bibliothèque en ligne ne prend pas encore les noms";
const nameKeptOnPhone = () => t("live.routes.nameKept");
const fullLibrary = () => t("live.routes.fullLibrary", { limit: ROUTE_LIMIT });
type Origin = api.RouteOrigin;
// i18n-dynamic: "live.routes.origin."
const originLabel = (o: Origin) => t(`live.routes.origin.${o}`);
const originOf = (o: string | null | undefined): Origin => (o === "imported" || o === "planned" ? o : "recorded");
/** A library route as the screens read it: the phone's notes (a name or an origin the server cannot keep yet) already applied. */
export type LibraryRow = Omit<api.LibraryRoute, "origin"> & { origin: Origin; title: string; /** the name lives on this phone only, for now */ nameOnPhone: boolean };
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const titleOf = (r: { name?: string | null; sport: string; startedAt?: string | null }) => r.name?.trim() || `${Sports.label(r.sport)}${r.startedAt ? `, ${when(r.startedAt)}` : ""}`;
/** N4: one outing carries the same title everywhere, here and on the site: its sport, then its day. */
const titreSortie = (sport: string, iso: string) => `${Sports.label(sport)}, ${formatDate(iso, { day: "numeric", month: "long", ...(new Date(iso).getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) })}`;
const km = (m: number) => Format.distance(m / 1000);
/** Two facts at most on the line of a route (DES-10): its length, then its climb, or its time when it has none. The mark says the sport, the page of the route the rest. */
const mesures = (r: { distanceM: number; ascentM: number | null; durationS?: number }) => [km(r.distanceM), r.ascentM ? `D+ ${int(r.ascentM)} m` : r.durationS ? dur(r.durationS) : null].filter(Boolean).join(", ");
export const libraryKey = (o: string) => [...routeKey(o), "library"] as const;
const localKey = (o: string) => ["routes-local", o] as const;

function asRow(r: api.LibraryRoute, note: RouteNote | undefined): LibraryRow {
  const noted = !!note?.name && (note.unsent === true || !r.name);
  const name = noted ? note!.name! : r.name;
  return { ...r, name, origin: note?.origin ?? originOf(r.origin), title: titleOf({ ...r, name }), nameOnPhone: noted };
}
/** The library with the phone's notes applied. A name that waited on the phone leaves for the account as soon as the server can keep it. */
export async function loadLibrary(owner: string): Promise<{ routes: LibraryRow[]; legacy: boolean }> {
  const { routes, legacy } = await api.routesLibrary(owner);
  const notes = await routeNotes(owner).catch(() => ({}) as Record<string, RouteNote>);
  if (!legacy) {
    for (const r of routes) {
      const note = notes[r.id];
      if (!note?.name || note.name === r.name || !(note.unsent || !r.name)) continue;
      try {
        if ((await api.routeRename(owner, r.id, note.name)) !== "server") continue;
        r.name = note.name;
        notes[r.id] = { origin: note.origin };
        await setRouteNote(owner, r.id, { name: undefined, unsent: undefined });
      } catch { /* the name stays noted on the phone and is tried again at the next reading */ }
    }
  }
  return { routes: routes.map((r) => asRow(r, notes[r.id])), legacy };
}
/** Sends the imported and planned routes that wait on this phone (nothing without a network), then refreshes what the lists read. */
export async function sendLibrary(owner: string, qc?: QueryClient): Promise<{ sent: number; left: number; legacy: boolean } | null> {
  if (!isOnline()) return null;
  const result = await flushLibraryRoutes(owner, (r) => api.routeSaveV2(owner, r)).catch(() => null);
  if (qc && result && (result.sent || result.left)) {
    if (result.sent) qc.invalidateQueries({ queryKey: routeKey(owner) });
    qc.invalidateQueries({ queryKey: localKey(owner) });
  }
  return result;
}
/** What the athlete reads after a route was put in the library, whatever the network and the server could do. */
export function savedToast(sent: { sent: number; legacy: boolean } | null): { kind: "ok" | "info"; title: string; message?: string } {
  if (sent?.sent && sent.legacy) return { kind: "info", title: t("live.routes.savedTitle"), message: t("live.routes.nameKeptDot") };
  if (sent?.sent) return { kind: "ok", title: t("live.routes.savedInLibrary") };
  return { kind: "info", title: t("live.routes.savedOnPhone"), message: t("live.routes.savedOnPhoneText") };
}
export const saveFailure = (e: unknown) => {
  const code = String((e as Error)?.message ?? "");
  return code === "ROUTE_OUTBOX_FULL" ? t("live.routes.errOutbox")
    : code === "ROUTE_TOO_LONG" ? t("live.routes.errTooLong")
    : code === "ROUTE_NAME" ? t("live.routes.errName")
    : t("live.routes.errSave");
};

const COMMON_GPS_SPORTS = ["running", "trail", "walking", "hiking", "cycling", "cycling_road", "gravel", "mountain_bike"];
/** The sport of an outing that follows a route: only sports the GPS records. */
export function GpsSportPicker({ value, onChange }: { value: string | null; onChange: (id: string) => void }) {
  const [all, setAll] = useState(false);
  const wide = all || (!!value && !COMMON_GPS_SPORTS.includes(value));
  return (
    <View style={{ gap: space.s2 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: space.s2 }}>
        {(wide ? GpsEngine.GPS_SPORTS : COMMON_GPS_SPORTS).map((id) => <Choice key={id} label={Sports.label(id)} icon={Sports.iconOf(id)} selected={value === id} onPress={() => onChange(id)} testID={`gps-sport-${id}`} />)}
      </View>
      {wide ? null : <Button small kind="ghost" label={t("live.routes.moreSports")} onPress={() => setAll(true)} testID="gps-sport-more" />}
    </View>
  );
}

type Picked = { ok: true; text: string; name: string } | { ok: false; reason: string } | null;
/** Lets the athlete choose a file and reads it, refusing one over 15 MB before it is read. Null when nothing was chosen. */
async function pickGpxFile(): Promise<Picked> {
  const pick = await DocumentPicker.getDocumentAsync({ type: ["application/gpx+xml", "application/xml", "text/xml", "application/octet-stream"], copyToCacheDirectory: true });
  if (pick.canceled || !pick.assets?.[0]) return null;
  const file = pick.assets[0];
  // E4.1 (E2 R-27): the same check of the name as the session form, before anything is measured or read.
  if (refusedFormat(file.name)) return { ok: false, reason: gpxRefusal(file.name) };
  try {
    // Some document providers give no size: the cached copy is measured instead, so a huge file is refused before it is read.
    const size = file.size ?? (await FileSystem.getInfoAsync(file.uri).then((info) => (info.exists ? info.size : null)).catch(() => null));
    if (size == null) return { ok: false, reason: t("live.routes.errSize") };
    if (size > GPX_MAX_BYTES) return { ok: false, reason: t("live.gpsWeb.gpxTooBig") };
    return { ok: true, text: await FileSystem.readAsStringAsync(file.uri), name: String(file.name ?? "") };
  } finally {
    // DocumentPicker makes its own cache copy. Never delete the source supplied by a document provider.
    if (FileSystem.cacheDirectory && file.uri.startsWith(`${FileSystem.cacheDirectory}DocumentPicker/`)) void FileSystem.deleteAsync(file.uri, { idempotent: true }).catch(() => {});
  }
}
type GpxFacts = { points: number; ignoredPoints: number; segments: number; hasAltitude: boolean; cut: number };
type ImportState = null | { step: "reading" } | { step: "error"; reason: string } | { step: "preview"; route: NavRoute; facts: GpxFacts };

type NavLine = { lat: number; lon: number }[];
const NO_LINES: NavLine[] = [];
const sportMark = (id: string) => <Sport icon={Sports.iconOf(id)} family={Sports.familyOf(id)} />;
/** The latest routes kept on this phone are drawn behind the list: no request, the lines are already here. */
const MAP_ROUTES = 12;
type RoutesProps = { navigation: NativeStackScreenProps<RootParams, "Routes">["navigation"] | NativeStackScreenProps<RootParams, "Places">["navigation"]; route?: { params?: { importGpx?: boolean } }; /** « Mes points » first. */ points?: boolean };
/** The athlete's private routes and points on one map, then their list. Nothing here is shared with anyone. Another account: another screen. */
export function RoutesScreen(props: RoutesProps) {
  const owner = useOwner();
  return <SpaceProvider space="seance"><Library key={owner} owner={owner} {...props} /></SpaceProvider>;
}

function Library({ owner, navigation: nav, route, points: onPoints = false }: RoutesProps & { owner: string }) {
  const navigation = nav as NativeStackScreenProps<RootParams, "Routes">["navigation"];
  const [tab, setTab] = useState<"routes" | "points">(onPoints ? "points" : "routes");
  // The library is asked for when its list is shown: opening « Mes points » alone asks the server for the points alone.
  const [asked, setAsked] = useState(!onPoints);
  const toast = useToast();
  const qc = useQueryClient();
  const online = useOnline();
  const insets = useSafeAreaInsets();
  const [exporting, setExporting] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const q = useQuery({ queryKey: libraryKey(owner), queryFn: () => loadLibrary(owner), enabled: asked });
  const waiting = useQuery({ queryKey: ["routes-outbox", owner], queryFn: () => pendingRoutes(owner) });
  const local = useQuery({ queryKey: localKey(owner), queryFn: async () => ({ pending: await pendingLibraryRoutes(owner), copies: await listOfflineRoutes(owner) }) });
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  // Coming (back) to the library: what waits on the phone is sent, then the lists are read again.
  const refetchAll = useRef(() => {});
  refetchAll.current = () => { q.refetch(); waiting.refetch(); local.refetch(); };
  useEffect(() => {
    if (!asked) return;
    let last = Date.now();
    void sendLibrary(owner, qc);
    return navigation?.addListener?.("focus", () => {
      if (Date.now() - last < 1500) return;
      last = Date.now();
      refetchAll.current();
      void sendLibrary(owner, qc);
    });
  }, [navigation, owner, qc, asked]);

  /* ---- The map: my routes of this phone, my points. Nothing to draw, no map ---- */
  const points = usePoints(owner);
  const { height } = useWindowDimensions();
  const kept = (local.data?.copies ?? []).slice(0, MAP_ROUTES).map((c) => c.id);
  const lines = useQuery({ queryKey: [...localKey(owner), "lines", kept.join()], enabled: kept.length > 0, placeholderData: (old: NavLine[] | undefined) => old,
    queryFn: async () => (await Promise.all(kept.map((id) => loadRouteForFollow(owner, id).catch(() => null)))).flatMap((r) => r?.segs ?? []).filter((x) => x.length > 1) as NavLine[] });
  const basemap = useQuery({ queryKey: ["basemap"], queryFn: () => readJSON<boolean>("titan.basemap.v1", false), staleTime: 0 }).data ?? false;
  const [wide, setWide] = useState(false);
  const [view, setView] = useState<MapViewState | null>(null);
  const mapHeight = Math.min(320, Math.max(176, Math.round(height / 3)));
  const drawn = kept.length ? lines.data ?? NO_LINES : NO_LINES;
  const opening = useMemo(() => openingView(drawn, points.list, points.here, 350, mapHeight, 40), [drawn, points.list, points.here, mapHeight]);
  const seen = view ?? opening;
  useEffect(() => {
    if (!wide) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => { setWide(false); return true; });
    return () => back.remove();
  }, [wide]);
  const map = seen ? (
    <DrawMap view={seen} onView={setView} others={drawn} places={points.list} here={points.here} basemap={basemap} still={!wide}
      onPlace={(id) => { const p = points.list.find((x) => x.id === id); if (p) points.edit(p); }} onTouch={wide ? points.create : undefined}
      accessibilityLabel={t("live.routes.mapA11y")} accessibilityHint={t("live.routes.mapHint")}>
      <View style={{ position: "absolute", right: 12, bottom: 12 }}>
        <MainButton kind="secondary" label={t(wide ? "live.routes.mapReduce" : "live.routes.mapEnlarge")} onPress={() => { setView(wide ? null : opening); setWide(!wide); }} testID="routes-map-size" />
      </View>
    </DrawMap>
  ) : null;

  /* ---- Import of a GPX file: read, previewed, then an explicit choice ---- */
  const [imp, setImp] = useState<ImportState>(null);
  const [impName, setImpName] = useState("");
  const [impSport, setImpSport] = useState<string | null>(null);
  const [impError, setImpError] = useState<string | null>(null);
  const [impBusy, setImpBusy] = useState(false);
  const importGpx = useCallback(async () => {
    setImpError(null);
    let picked: Picked;
    try {
      picked = await pickGpxFile();
    } catch {
      picked = { ok: false, reason: t("live.routes.errRead") };
    }
    if (!picked || !mounted.current) return;
    if (!picked.ok) return setImp({ step: "error", reason: picked.reason });
    setImp({ step: "reading" });
    // The analysis is synchronous: let « Lecture du fichier… » reach the screen before it starts.
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (!mounted.current) return;
    let read: ReturnType<typeof GpsNav.importGpx>;
    try {
      read = GpsNav.importGpx(picked.text, (globalThis as unknown as { TitanGpx: unknown }).TitanGpx);
    } catch {
      read = { ok: false, error: t("live.gpsWeb.gpxBad") };
    }
    if (!read.ok) return setImp({ step: "error", reason: gpsWebLine(read.error) });
    setImpName(cleanRouteName(read.route.name || picked.name.replace(/\.gpx$/i, "")));
    setImpSport(null);
    // Thinned to what a stored route may hold (3 000 points): the same line is previewed, followed and saved.
    setImp({ step: "preview", route: GpsNav.fit(read.route), facts: read.facts });
  }, []);
  const wantsImport = route?.params?.importGpx === true;
  useEffect(() => {
    if (!wantsImport) return;
    navigation?.setParams?.({ importGpx: undefined });
    void importGpx();
  }, [wantsImport, navigation, importGpx]);
  const finishImport = async (follow: boolean) => {
    if (imp?.step !== "preview" || impBusy) return;
    const name = cleanRouteName(impName);
    if (!name) return setImpError(t("live.routes.errName"));
    if (!impSport) return setImpError(t("live.routes.errSport"));
    setImpBusy(true);
    setImpError(null);
    try {
      if (follow) {
        // Followed without entering the library: the copy on this phone is all there is, and the outing reads it from there.
        const id = newRouteId();
        await saveRouteOffline(owner, id, { ...imp.route, name, sport: impSport, origin: "imported" });
        setImp(null);
        local.refetch();
        navigation.navigate("GpsRecord", { sport: impSport, follow: id });
      } else {
        await addToLibrary(owner, imp.route, { name, sport: impSport, origin: "imported" });
        setImp(null);
        local.refetch();
        toast(savedToast(await sendLibrary(owner, qc)));
      }
    } catch (e) {
      if (mounted.current) setImpError(saveFailure(e));
    } finally {
      if (mounted.current) setImpBusy(false);
    }
  };

  const pendingLib = local.data?.pending ?? [];
  const pendingIds = new Set(pendingLib.map((p) => p.clientRouteId));
  const copies = (local.data?.copies ?? []).filter((c) => !pendingIds.has(c.id));
  const hasLocal = !!waiting.data?.length || pendingLib.length > 0 || copies.length > 0;
  // No answer from the library and nothing read before: the phone shows what it holds itself.
  const offlineMode = !!q.error && !q.data;
  const network = offlineMode && (!online || isNetworkError(q.error));
  if (wide && map) return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <OfflineBanner />
      {map}
      <Txt style={{ paddingHorizontal: layout.margin, paddingTop: 12, paddingBottom: Math.max(12, insets.bottom) }}>{t("live.routes.mapTouch")}</Txt>
      {points.sheet}
    </View>
  );
  const list = q.data?.routes ?? [];
  const needle = fold(search.trim());
  const shown = needle ? list.filter((r) => fold(r.title).includes(needle) || fold(Sports.label(r.sport)).includes(needle)) : list;
  // Copies that exist on this phone only (a file followed without being saved); offline, every copy is listed.
  const phoneCopies = offlineMode ? copies : copies.filter((c) => !isServerRouteId(c.id));
  // The server keeps at most 200 routes per account (migration 20261102120000_routes.sql): a full library is said as such, with the way out.
  const libraryFull = list.length >= ROUTE_LIMIT;
  const nothing = !offlineMode && list.length === 0 && !hasLocal;
  const copyRow = (c: OfflineRouteMeta, last: boolean) => (
    <ListRow key={c.id} visual={sportMark(c.sport ?? "running")} title={c.name || (c.sport ? Sports.label(c.sport) : t("live.routes.route"))} note={originLabel(originOf(c.origin))} last={last}
      detail={mesures(c)}
      onPress={() => navigation.navigate("Route", { id: c.id })} accessibilityLabel={[titleOf({ name: c.name, sport: c.sport ?? "running" }), c.sport ? Sports.label(c.sport) : null, mesures(c)].filter(Boolean).join(", ")} testID={`copy-${c.id}`} />
  );
  return (
    <Screen space="seance" refreshing={tab === "points" ? points.refreshing : q.isRefetching} onRefresh={() => { if (tab === "points") return void points.runSync(); refetchAll.current(); void sendLibrary(owner, qc); }}>
      {map ? <View style={{ height: mapHeight, borderRadius: radius.r3, overflow: "hidden" }}>{map}</View> : null}
      <Segmented value={tab} onChange={(v) => { setTab(v); if (v === "routes") setAsked(true); }} options={[{ value: "routes", label: t("live.routes.tab") }, { value: "points", label: t("live.routes.tabPoints") }]} label={t("live.routes.title")} testID="routes-view" />
      {tab === "points" ? <PointsList owner={owner} navigation={navigation} points={points} /> : <>
      <MainButton session label={t("live.routes.plan")} onPress={() => navigation.navigate("RoutePlanner")} testID="routes-plan" />
      <MainButton kind="secondary" icon="upload" label={t("live.routes.import")} loading={imp?.step === "reading"} onPress={importGpx} testID="routes-import" />
      {q.isLoading && !q.data && !hasLocal ? <LoadingCards count={2} /> : offlineMode && !network && !hasLocal ? <ErrorState error={q.error} onRetry={() => refetchAll.current()} /> : <>
      {network ? <T tone="warn" accessibilityRole="alert" testID="routes-offline">{t("live.routes.offline")}</T>
        : q.error ? <T tone="warn">{t("live.routes.libraryDown")}</T> : null}
      {offlineMode ? <Button small kind="secondary" icon="restore" label={t("common.retry")} onPress={() => refetchAll.current()} testID="routes-retry" /> : null}
      {libraryFull ? <T variant="small" tone="warn" accessibilityRole="alert" testID="routes-full">{fullLibrary()}</T> : null}
      {list.length > 0 ? <SearchField label={t("live.routes.search")} value={search} onChangeText={setSearch} autoCorrect={false} returnKeyType="search" testID="routes-search" /> : null}
      {waiting.data?.length ? <T variant="small" tone="warn">{t("live.routes.waiting", { count: waiting.data.length, n: int(waiting.data.length) })}</T> : null}
      {waiting.data?.map((r) => (
        <Card key={r.clientRouteId}>
          <T variant="bodyStrong">{Sports.label(r.sport)}, {when(r.startedAt)}</T>
          <T variant="small" tone={r.rejected ? "warn" : "muted"}>{r.rejected && libraryFull ? t("live.routes.rejectedFull", { limit: ROUTE_LIMIT }) : r.rejected ? t("live.routes.rejected") : t("live.routes.retryLater")}</T>
          <Button small kind="secondary" label={t("live.routes.exportPending")} testID={`pending-export-${r.clientRouteId}`} loading={exporting === r.clientRouteId} onPress={async () => {
            if (exporting) return;
            setExporting(r.clientRouteId);
            try {
              await shareTextFile(`titan-${r.sport}-${r.startedAt.slice(0, 10)}.gpx`, toGpx(decodeTrack(r.track), Sports.label(r.sport)), "application/gpx+xml");
            } catch {
              toast({ kind: "err", title: t("live.routes.exportFailed"), message: t("live.routes.exportFailedText") });
            } finally { setExporting(null); }
          }} />
          <Button small kind="ghost" label={t("live.routes.discard")} testID={`pending-discard-${r.clientRouteId}`} disabled={!!exporting} onPress={() => Alert.alert(
            t("live.routes.discardTitle"),
            t("live.routes.discardText"),
            [
              { text: t("common.cancel"), style: "cancel" },
              { text: t("live.routes.discardConfirm"), style: "destructive", onPress: async () => {
                try {
                  await discardPendingRoute(owner, r.clientRouteId);
                  await waiting.refetch();
                  toast({ kind: "ok", title: t("live.routes.discarded") });
                } catch {
                  toast({ kind: "err", title: t("live.routes.discardFailed"), message: t("live.routes.discardFailedText") });
                }
              } },
            ],
          )} />
        </Card>
      ))}
      {pendingLib.length ? (
        <View>
          {pendingLib.map((p: PendingLibraryRoute, i) => (
            <ListRow key={p.clientRouteId} visual={sportMark(p.sport)} title={p.name} note={originLabel(p.origin)} last={i === pendingLib.length - 1}
              detail={mesures(p)}
              alert={p.rejected && p.reason === "ROUTE_LIMIT" ? t("live.routes.pendingFull", { limit: ROUTE_LIMIT }) : p.rejected ? t("live.routes.pendingRejected") : t("live.routes.pendingText")}
              onPress={() => navigation.navigate("Route", { id: p.clientRouteId })} accessibilityLabel={t("live.routes.pendingA11y", { name: p.name, distance: km(p.distanceM) })} testID={`waiting-${p.clientRouteId}`} />
          ))}
        </View>
      ) : null}
      {nothing ? (
        <View style={{ gap: 4 }}>
          <Txt as="row">{t("live.routes.empty")}</Txt>
          <Txt as="secondary">{t("live.routes.emptyText")}</Txt>
        </View>
      ) : (
        <View>
          {shown.map((r, i) => (
            <ListRow key={r.id} visual={sportMark(r.sport)} title={r.title} note={originLabel(r.origin)} last={i === shown.length - 1} onPress={() => navigation.navigate("Route", { id: r.id })}
              detail={mesures(r.origin === "recorded" ? r : { ...r, durationS: 0 }) + (r.nameOnPhone ? `\n${nameKeptOnPhone()}` : "")}
              accessibilityLabel={[r.title, r.name ? Sports.label(r.sport) : null, originLabel(r.origin), mesures(r)].filter(Boolean).join(", ")} testID={`route-${r.id}`} />
          ))}
        </View>
      )}
      {needle && list.length > 0 && shown.length === 0 ? <Txt as="secondary" testID="routes-no-match">{t("live.routes.noMatch")}</Txt> : null}
      {phoneCopies.length ? (
        <Section title={offlineMode ? t("live.routes.copiesKept") : t("live.routes.phoneOnly")}>
          {offlineMode ? null : <Txt as="secondary">{t("live.routes.phoneOnlyText")}</Txt>}
          {phoneCopies.map((c, i) => copyRow(c, i === phoneCopies.length - 1))}
        </Section>
      ) : offlineMode && !hasLocal ? <Txt as="secondary">{t("live.routes.noCopies")}</Txt> : null}
      <Txt as="secondary">{t("live.routes.intro")}</Txt>
      </>}
      </>}
      {points.sheet}

      <Sheet visible={imp?.step === "error" || imp?.step === "preview"} onClose={() => { if (!impBusy) setImp(null); }} title={imp?.step === "error" ? t("live.routes.gpxUnreadable") : t("live.routes.gpxPreview")}>
        {imp?.step === "error" ? (
          <>
            <T accessibilityRole="alert" testID="import-error">{imp.reason}</T>
            <T variant="small" tone="muted">{t("live.routes.nothingSaved")}</T>
            <Button kind="secondary" label={t("live.routes.otherFile")} onPress={() => { setImp(null); void importGpx(); }} />
            <Button kind="ghost" label={t("common.cancel")} onPress={() => setImp(null)} testID="import-cancel" />
          </>
        ) : imp?.step === "preview" ? (
          <>
            <RouteMap track={routeToTrack(imp.route)} height={180} accessibilityLabel={t("live.routes.previewA11y", { distance: km(imp.route.distanceM) })} />
            <View style={{ gap: 2 }} testID="import-facts">
              <T variant="bodyStrong">{t("live.routes.distanceIs", { distance: km(imp.route.distanceM) })}</T>
              <T variant="small" tone="muted">{imp.facts.hasAltitude && imp.route.ascentM !== null ? t("live.routes.ascentIs", { m: int(imp.route.ascentM) }) : t("live.routes.ascentUnknown")}</T>
              <T variant="small" tone="muted">{t("live.routes.pointsRead", { count: imp.facts.points, n: int(imp.facts.points) })}, {t("live.routes.pointsIgnored", { count: imp.facts.ignoredPoints, n: int(imp.facts.ignoredPoints) })}{imp.route.points < imp.facts.points ? `\n${t("live.routes.thinned", { n: int(imp.route.points) })}` : ""}</T>
              <T variant="small" tone="muted">{t("live.routes.segments", { count: imp.facts.segments, n: int(imp.facts.segments) })}{imp.facts.cut > 0 ? `, ${t("live.routes.cuts", { count: imp.facts.cut, n: int(imp.facts.cut) })}` : ""}</T>
            </View>
            <Field label={t("live.routes.nameLabel")} value={impName} onChangeText={(v) => { setImpName(v); setImpError(null); }} maxLength={80} placeholder={t("live.routes.nameHint")} testID="import-name" />
            <T variant="small" tone="muted">{t("live.routes.sport")}</T>
            <GpsSportPicker value={impSport} onChange={(id) => { setImpSport(id); setImpError(null); }} />
            {impError ? <T variant="small" tone="err" accessibilityRole="alert" testID="import-problem">{impError}</T> : null}
            {libraryFull
              ? <T variant="small" tone="warn">{t("live.routes.fullLibraryFollow", { limit: ROUTE_LIMIT })}</T>
              : <Button icon="check" label={t("live.routes.saveToLibrary")} loading={impBusy} onPress={() => finishImport(false)} testID="import-save" />}
            <Button kind="secondary" icon="play" label={t("live.routes.followNow")} disabled={impBusy} onPress={() => finishImport(true)} testID="import-follow" />
            <Button kind="ghost" label={t("common.cancel")} disabled={impBusy} onPress={() => setImp(null)} testID="import-cancel" />
            <T variant="small" tone="faint">{t("live.routes.importNote")}</T>
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

type Detail = {
  id: string; /** "phone": read from the copy kept here (the server does not have it, or could not be reached: `stale`) */ source: "server" | "phone"; stale: boolean; pending: boolean;
  sport: string; startedAt: string | null; distanceM: number; durationS: number; ascentM: number | null; name: string; nameOnPhone: boolean; origin: Origin; summary: api.RouteSummary | null;
  nav: NavRoute; track: Track; /** N4: the trace as the account holds it (heart rate, laps, pauses); null for a copy kept to be followed. */ doc: EncodedTrack | null;
};
/** One route, from the account when it can be read, else from the copy kept on this phone (a route followed offline stays readable). */
async function loadDetail(owner: string, asked: string): Promise<Detail> {
  const id = await currentRouteId(owner, asked).catch(() => asked);
  const fromPhone = async (stale: boolean): Promise<Detail | null> => {
    const local = await loadRouteForFollow(owner, id);
    if (!local) return null;
    const pending = (await pendingLibraryRoutes(owner).catch(() => [])).some((p) => p.clientRouteId === id);
    return { id, source: "phone", stale, pending, sport: local.sport ?? "running", startedAt: null, distanceM: local.distanceM, durationS: 0, ascentM: local.ascentM, name: local.name ?? "", nameOnPhone: false,
      origin: originOf(local.origin), summary: null, nav: local, track: routeToTrack(local), doc: null };
  };
  if (!isServerRouteId(id)) {
    const d = await fromPhone(false);
    if (!d) throw Object.assign(new Error("ROUTE_NOT_ON_PHONE"), { code: "ROUTE_NOT_ON_PHONE" });
    return d;
  }
  try {
    const r = await api.routeGetV2(owner, id);
    const row = asRow(r, (await routeNotes(owner).catch(() => ({}) as Record<string, RouteNote>))[id]);
    const nav = GpsNav.decode(r.track as NavEncoded, { name: row.name ?? "", sport: r.sport, origin: row.origin });
    if (!nav) throw new Error("BAD_TRACK");
    return { id, source: "server", stale: false, pending: false, sport: r.sport, startedAt: r.startedAt, distanceM: r.distanceM, durationS: r.durationS, ascentM: r.ascentM, name: row.name ?? "", nameOnPhone: row.nameOnPhone,
      origin: row.origin, summary: r.summary, nav, track: decodeTrack(r.track), doc: r.track };
  } catch (e) {
    const d = await fromPhone(true);
    if (!d) throw e;
    return d;
  }
}
const slug = (s: string) => fold(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "parcours";
const metaOf = (d: Detail): CompareMeta => ({ id: d.id, sport: d.sport, startedAt: d.startedAt ?? "", distanceM: d.distanceM, durationS: d.durationS, ascentM: d.ascentM, origin: d.origin, name: d.name, summary: d.summary });
const speedText = (sport: string, distanceM: number, seconds: number) =>
  Sports.paceMode(sport) === "pace" ? Format.pace(distanceM / 1000, seconds / 60) : `${fixedDecimal((distanceM / seconds) * 3.6, 1)} km/h`;
type Compare = { state: "idle" } | { state: "running"; done: number; total: number } | { state: "done"; result: CourseComparison } | { state: "failed" };

export function RouteDetailScreen({ navigation, route }: NativeStackScreenProps<RootParams, "Route">) {
  const owner = useOwner();
  const qc = useQueryClient();
  const toast = useToast();
  const asked = route.params.id;
  const q = useQuery({ queryKey: [...routeKey(owner), "detail", asked], queryFn: () => loadDetail(owner, asked) });
  const d = q.data;
  const sortie = d && d.origin === "recorded" && d.startedAt ? titreSortie(d.sport, d.startedAt) : null;
  useLayoutEffect(() => { if (sortie) navigation.setOptions({ title: sortie }); }, [navigation, sortie]);
  // N4: the map of the outing takes the place of the bare trace; closed, or on a trace it cannot read, the screen is the one before.
  const mapped = useCarte(), elite = useProfile().data?.is_elite === true;
  const suite = useMemo(() => (mapped && d ? suiteDe(d.doc, d.track) : null), [mapped, d]);
  const [busy, setBusy] = useState(false);
  const [basemap, setBasemap] = useState(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  useEffect(() => {
    readJSON<boolean>("titan.basemap.v1", false).then(setBasemap);
  }, []);

  /* ---- The copy on this phone: made when the route is opened, so it can be followed without a network ---- */
  const [copy, setCopy] = useState<OfflineRouteMeta | null>(null);
  const keptOff = useRef(false);
  useEffect(() => {
    if (!d) return;
    let live = true;
    (async () => {
      let meta = (await listOfflineRoutes(owner)).find((m) => m.id === d.id) ?? null;
      // Never again in this view once the athlete removed the copy by hand.
      if (!meta && d.source === "server" && !keptOff.current) meta = await saveRouteOffline(owner, d.id, d.nav).catch(() => null);
      if (live) setCopy(meta);
    })().catch(() => {});
    return () => { live = false; };
  }, [d, owner]);

  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [followSport, setFollowSport] = useState<string | null | undefined>(undefined);
  const [cmp, setCmp] = useState<Compare>({ state: "idle" });
  const stop = useRef(false);
  const [others, setOthers] = useState<LibraryRow[] | null>(null);
  const [versus, setVersus] = useState<LibraryRow | null>(null);
  const [picking, setPicking] = useState(false);
  const [poi, setPoi] = useState<{ answer: PoiAnswer; cached: boolean } | null>(null);
  const [poiFailure, setPoiFailure] = useState<PoiFailure | null>(null);
  const [poiBusy, setPoiBusy] = useState(false);
  const [savedPois, setSavedPois] = useState<Set<string>>(new Set());
  const cacheSlot = d ? `route:${d.id}` : null;
  useEffect(() => {
    if (!cacheSlot) return;
    let live = true;
    readPoiCache(owner, cacheSlot).then((c) => { if (c && live) setPoi((cur) => cur ?? { answer: c.answer, cached: true }); }).catch(() => {});
    return () => { live = false; };
  }, [cacheSlot, owner]);
  const along = useMemo(() => (d && poi ? poisAlong(poi.answer.pois, d.nav, POI_ALONG_M).map((p) => ({ poi: p as Poi, lead: t("live.routes.alongLead", { km: p.km, m: int(p.offM) }) })) : []), [d, poi]);

  if (q.isLoading && !d) return <Screen><LoadingCards count={2} /></Screen>;
  if (!d) {
    if ((q.error as { code?: string } | null)?.code === "ROUTE_NOT_ON_PHONE") return (
      <Screen>
        <Card>
          <T variant="bodyStrong">{t("live.routes.goneTitle")}</T>
          <T variant="small" tone="muted">{t("live.routes.goneText")}</T>
        </Card>
        <Button kind="secondary" label={t("live.routes.goneBack")} onPress={() => navigation.goBack()} />
      </Screen>
    );
    return <Screen><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;
  }

  const onServer = isServerRouteId(d.id);
  const recorded = d.origin === "recorded" && d.durationS > 0;
  const title = d.name || titleOf({ sport: d.sport, startedAt: d.startedAt });
  const day = d.startedAt ? new Date(d.startedAt).toISOString().slice(0, 10) : null;
  const timed = d.track.segs.flat().every((f) => f.t > 0);
  const refreshLists = () => {
    // Every list that reads the library, but not this very route: it is still on screen (or about to leave it).
    qc.invalidateQueries({ queryKey: routeKey(owner), predicate: (query) => !(query.queryKey[2] === "detail" && query.queryKey[3] === asked) });
    qc.invalidateQueries({ queryKey: localKey(owner) });
  };

  const exportGpx = async () => {
    setBusy(true);
    try {
      const file = recorded && day ? `titan-${d.sport}-${day}.gpx` : `titan-parcours-${slug(title)}.gpx`;
      await shareTextFile(file, toGpx(d.track, recorded && day && !d.name ? `${Sports.label(d.sport)} ${day}` : title, timed ? {} : { time: false }), "application/gpx+xml");
    } catch (e) {
      toast({ kind: "err", title: t("live.routes.exportFailed"), message: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };
  const share = async () => {
    setBusy(true);
    try {
      // N4: the server cuts, the private zones first. Nothing leaves when it cannot answer (lib/partage.ts).
      const out = await aPartager(owner, onServer ? d.id : null, d.track), trimmed = out.track;
      if (!trimmed) return toast(out.raison === "court" ? { kind: "warn", title: t("live.routes.tooShort"), message: t("live.routes.tooShortText") } : { kind: "warn", title: t("live.routes.shareFailed"), message: t(`carte.partage.${out.raison}`) });
      await shareTextFile(recorded && day ? `titan-parcours-${day}.gpx` : `titan-parcours-${slug(title)}-partage.gpx`, toGpx(trimmed, `${Sports.label(d.sport)}`, { time: false, ele: false }), "application/gpx+xml");
    } catch (e) {
      toast({ kind: "err", title: t("live.routes.shareFailed"), message: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  const rename = async () => {
    const name = cleanRouteName(renaming ?? "");
    if (!name) return setRenameError(t("live.routes.errRename"));
    setBusy(true);
    try {
      let message: string | undefined;
      if (!onServer) await renamePendingLibraryRoute(owner, d.id, name);
      else {
        let kept: "server" | "local" | "later";
        try {
          kept = await api.routeRename(owner, d.id, name);
        } catch (e) {
          if (!isNetworkError(e)) throw e;
          kept = "later";
        }
        if (kept === "server") await setRouteNote(owner, d.id, { name: undefined, unsent: undefined });
        else await setRouteNote(owner, d.id, { name, unsent: true });
        message = kept === "local" ? t("live.routes.nameKeptDot") : kept === "later" ? t("live.routes.renameLater") : undefined;
      }
      // The copy on the phone carries the name too: an outing that follows it shows the same title.
      const local = await loadRouteForFollow(owner, d.id);
      if (local) setCopy(await saveRouteOffline(owner, d.id, { ...local, name }));
      setRenaming(null);
      refreshLists();
      await q.refetch();
      toast({ kind: message ? "info" : "ok", title: t("live.routes.renamed"), message });
    } catch (e) {
      setRenameError(errorMessage(e));
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const startFollow = async () => {
    if (!followSport) return;
    setBusy(true);
    try {
      // The outing reads the route from this phone only: the copy must exist before the screen changes.
      if (!(await loadRouteForFollow(owner, d.id))) setCopy(await saveRouteOffline(owner, d.id, d.nav));
      const sport = followSport;
      setFollowSport(undefined);
      navigation.navigate("GpsRecord", { sport, follow: d.id });
    } catch {
      toast({ kind: "err", title: t("live.routes.copyFailed"), message: t("live.routes.copyFailedText") });
    } finally {
      if (mounted.current) setBusy(false);
    }
  };
  const removeCopy = async () => {
    keptOff.current = true;
    await removeRouteOffline(owner, d.id).catch(() => {});
    setCopy(null);
    qc.invalidateQueries({ queryKey: localKey(owner) });
  };
  const keepCopy = async () => {
    keptOff.current = false;
    setCopy(await saveRouteOffline(owner, d.id, d.nav).catch(() => null));
    qc.invalidateQueries({ queryKey: localKey(owner) });
  };
  const addPhoneRoute = async () => {
    setBusy(true);
    try {
      await addToLibrary(owner, d.nav, { name: d.name || title, sport: d.sport, origin: d.origin === "planned" ? "planned" : "imported", id: d.id });
      toast(savedToast(await sendLibrary(owner, qc)));
      refreshLists();
      await q.refetch();
    } catch (e) {
      toast({ kind: "err", title: t("live.routes.notSaved"), message: saveFailure(e) });
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      if (onServer) await api.routeDelete(owner, d.id);
      else await discardLibraryRoute(owner, d.id);
      await removeRouteOffline(owner, d.id).catch(() => {});
      await setRouteNote(owner, d.id, null).catch(() => {});
      refreshLists();
      navigation.goBack();
    } catch (e) {
      toast({ kind: "err", title: t("live.routes.deleteFailed"), message: errorMessage(e) });
      if (mounted.current) setBusy(false);
    }
  };
  const confirmRemove = () => Alert.alert(
    t("live.routes.deleteTitle"),
    onServer ? t("live.routes.deleteServer")
      : d.pending ? t("live.routes.deletePending")
      : t("live.routes.deletePhone"),
    [{ text: t("common.cancel"), style: "cancel" }, { text: t("common.delete"), style: "destructive", onPress: remove }],
  );

  // The copy on the phone when there is one (no request), else the account's trace, read once and not kept.
  const routeOf = async (id: string) => {
    const local = await loadRouteForFollow(owner, id);
    if (local) return local;
    const r = await api.routeGetV2(owner, id);
    return GpsNav.decode(r.track as NavEncoded, { sport: r.sport, origin: "recorded" });
  };
  /** N4: the trace of another outing of the account, with its times; null when it is gone. */
  const traceOf = (id: string) => api.routeGetV2(owner, id).then((r) => r.track, (e) => { if (/ROUTE_NOT_FOUND/.test(String((e as Error)?.message))) return null; throw e; });
  const planned = async () => (await library()).routes.filter((r) => r.origin !== "recorded" && r.id !== d.id).slice(0, 60).map((r) => ({ id: r.id, nom: r.title, distanceM: r.distanceM }));

  /* ---- The same course, other days ---- */
  const library = () => qc.fetchQuery({ queryKey: libraryKey(owner), queryFn: () => loadLibrary(owner), staleTime: 60_000 });
  const compare = async () => {
    stop.current = false;
    setVersus(null);
    setCmp({ state: "running", done: 0, total: 0 });
    try {
      const rows = (await library()).routes;
      setOthers(rows.filter((r) => r.id !== d.id));
      const candidates = compareCandidates(metaOf(d), rows);
      setCmp({ state: "running", done: 0, total: candidates.length });
      const result = await compareOnCourse({ meta: metaOf(d), route: d.nav }, candidates, routeOf, { onProgress: (done, total) => { if (mounted.current) setCmp({ state: "running", done, total }); }, shouldStop: () => stop.current || !mounted.current });
      if (mounted.current) setCmp({ state: "done", result });
    } catch {
      if (mounted.current) setCmp({ state: "failed" });
    }
  };
  const openVersus = async () => {
    try {
      setOthers((await library()).routes.filter((r) => r.id !== d.id));
    } catch {
      setOthers([]);
      toast({ kind: "warn", title: t("live.routes.libraryUnavailable"), message: t("live.routes.libraryUnavailableText") });
    }
  };

  /* ---- Useful points along the line: asked only on a tap ---- */
  const searchPoi = async () => {
    if (poiBusy) return;
    setPoiBusy(true);
    setPoiFailure(null);
    try {
      const result = await fetchPois(owner, { kinds: POI_KINDS, along: { points: thinRoute(d.nav), radiusM: POI_ALONG_M } });
      if (!mounted.current) return;
      if (!result.ok) return setPoiFailure(result.code);
      const { ok: _ok, ...answer } = result;
      void _ok;
      setPoi({ answer, cached: false });
      writePoiCache(owner, `route:${d.id}`, { answer, kinds: [...POI_KINDS], radiusM: POI_ALONG_M }).catch(() => {});
    } finally {
      if (mounted.current) setPoiBusy(false);
    }
  };
  const savePoi = async (p: Poi, fetchedAt: string) => {
    try {
      await addPlace(owner, poiAsPlace(p, fetchedAt));
      setSavedPois((s) => new Set(s).add(p.id));
      toast({ kind: "ok", title: t("live.placesScreen.added") });
    } catch (e) {
      toast({ kind: "err", title: t("live.placesScreen.notSaved"), message: String((e as Error)?.message) === "PLACE_LIMIT" ? t("live.placesScreen.errLimit") : t("live.placesScreen.retrySoon") });
    }
  };

  const result = cmp.state === "done" ? cmp.result : null;
  const found = result ? result.comparable.filter((e) => !e.self).length + result.excluded.filter((e) => !e.self).length : 0;
  const mine = figuresOf(metaOf(d));
  const theirs = versus ? figuresOf(versus) : null;
  const figureRows = theirs ? [
    { label: t("live.routes.figDistance"), a: km(mine.distanceM), b: km(theirs.distanceM) },
    { label: t("live.routes.figAscent"), a: mine.ascentM === null ? "–" : `${int(mine.ascentM)} m`, b: theirs.ascentM === null ? "–" : `${int(theirs.ascentM)} m` },
    { label: t("live.routes.figTime"), a: mine.timeS === null ? "–" : `${GpsSession.chrono(mine.timeS)}${mine.approx ? " *" : ""}`, b: theirs.timeS === null ? "–" : `${GpsSession.chrono(theirs.timeS)}${theirs.approx ? " *" : ""}` },
    { label: t("live.routes.figAverage"), a: mine.timeS ? speedText(d.sport, mine.distanceM, mine.timeS) : "–", b: theirs.timeS && versus ? speedText(versus.sport, theirs.distanceM, theirs.timeS) : "–" },
  ] : [];
  return (
    <Screen>
      <View style={{ gap: space.s2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.s2 }}>
          {sortie && !d.name?.trim() ? null : <T variant="h2" style={{ flex: 1 }} testID="route-title">{title}</T>}
          <Chip label={originLabel(d.origin)} />
        </View>
        {d.name?.trim() && !sortie ? <T variant="small" testID="route-sport">{titleOf({ sport: d.sport, startedAt: d.startedAt })}</T> : null}
        <Button small kind="ghost" icon="edit" label={t("live.routes.rename")} disabled={busy} onPress={() => { setRenameError(null); setRenaming(d.name); }} style={{ alignSelf: "flex-start" }} testID="route-rename" />
        {d.nameOnPhone ? <T variant="small" tone="faint" testID="route-name-local">{nameKeptOnPhone()}</T> : null}
        {d.stale ? <T variant="small" tone="warn" accessibilityRole="alert" testID="route-stale">{t("live.routes.stale")}</T>
          : d.pending ? <T variant="small" tone="warn" testID="route-pending">{t("live.routes.pendingDetail")}</T>
          : !onServer ? <T variant="small" tone="warn" testID="route-phone-only">{t("live.routes.phoneOnlyDetail")}</T> : null}
        {!onServer && !d.pending ? <Button small kind="secondary" icon="check" label={t("live.routes.saveToLibrary")} loading={busy} onPress={addPhoneRoute} testID="route-add" /> : null}
      </View>
      {suite ? (
        <CarteSortie
          key={d.id} owner={owner} suite={suite} sport={d.sport} id={onServer ? d.id : null} quand={d.startedAt ? Date.parse(d.startedAt) : null} distanceM={d.distanceM} dureeS={d.durationS} ascentM={d.ascentM} abonne={elite}
          lireTrace={traceOf} itineraires={planned} itineraire={(id) => routeOf(id).then((r) => r?.segs ?? null)} onPlus={() => navigation.navigate("TitanPlus")} onZones={() => navigation.navigate("PrivateZones")}
        />
      ) : <RouteMap track={d.track} basemap={basemap} accessibilityLabel={t("live.routes.trackOf", { distance: km(d.distanceM) })} />}
      {suite && recorded && !(Number(d.summary?.movingS) > 0) ? null : <Card style={{ gap: 6 }}>
        {suite ? null : <>
        <View style={{ flexDirection: "row", gap: space.s4 }}>
          <View style={{ flex: 1 }}><T variant="h2">{km(d.distanceM)}</T><T variant="small" tone="faint">{t("live.routes.figDistance")}</T></View>
          {recorded
            ? <View style={{ flex: 1 }}><T variant="h2">{dur(d.durationS)}</T><T variant="small" tone="faint">{t("live.routes.activeTime")}</T></View>
            : <View style={{ flex: 1 }}><T variant="h2">{d.ascentM === null ? "–" : `${int(d.ascentM)} m`}</T><T variant="small" tone="faint">{d.ascentM === null ? t("live.routes.ascentNoAlt") : t("live.routes.figAscent")}</T></View>}
        </View>
        {recorded ? (
          <View style={{ flexDirection: "row", gap: space.s4 }}>
            <View style={{ flex: 1 }}><T variant="h3">{d.durationS > 30 && d.distanceM > 50 ? speedText(d.sport, d.distanceM, d.durationS) : "–"}</T><T variant="small" tone="faint">{Sports.paceMode(d.sport) === "pace" ? t("live.routes.avgPace") : t("live.routes.avgSpeed")}</T></View>
            <View style={{ flex: 1 }}><T variant="h3">{d.ascentM === null ? "–" : `${int(d.ascentM)} m`}</T><T variant="small" tone="faint">{d.ascentM === null ? t("live.routes.ascentUnreliable") : t("live.routes.figAscent")}</T></View>
          </View>
        ) : null}
        </>}
        {recorded ? null : <T variant="small" tone="faint">{d.origin === "planned" ? t("live.routes.noChronoPlanned") : t("live.routes.noChronoImported")}</T>}
        {recorded && Number(d.summary?.movingS) > 0 ? (
          <T variant="small" tone="muted" testID="route-summary">
            {t("live.routes.moving", { time: GpsSession.chrono(Number(d.summary!.movingS)) })}
            {Number(d.summary!.elapsedS) > 0 ? `\n${t("live.routes.totalTime", { time: GpsSession.chrono(Number(d.summary!.elapsedS)) })}` : ""}
            {Number.isFinite(Number(d.summary!.stoppedS)) && d.summary!.stoppedS !== undefined ? `\n${t("live.routes.stopped", { time: GpsSession.chrono(Number(d.summary!.stoppedS)) })}` : ""}
          </T>
        ) : null}
      </Card>}

      <Button icon="play" label={t("live.routes.follow")} disabled={busy} onPress={() => setFollowSport(GpsEngine.isGpsSport(d.sport) ? d.sport : null)} testID="route-follow" />
      <T variant="small" tone="faint">{t("live.routes.followNote")}</T>
      {copy ? (
        <View style={{ gap: space.s2 }} testID="route-copy">
          <T variant="small" tone="muted">{t("live.routes.copyKept", { n: int(Math.max(1, Math.round(copy.bytes / 1024))) })}</T>
          {onServer ? <Button small kind="ghost" label={t("live.routes.copyRemove")} onPress={removeCopy} style={{ alignSelf: "flex-start" }} testID="route-copy-remove" /> : null}
        </View>
      ) : onServer && d.source === "server" ? (
        <Button small kind="secondary" icon="download" label={t("live.routes.copyKeep")} onPress={keepCopy} testID="route-copy-keep" />
      ) : null}

      <Button kind="secondary" icon="route" label={t("live.routes.exportGpx")} loading={busy} onPress={exportGpx} testID="route-export" />
      <Button kind="secondary" icon="share" label={t("live.routes.shareTrimmed")} disabled={busy} onPress={share} testID="route-share" />
      <T variant="small" tone="faint">{t(mapped ? "live.routes.shareNoteZones" : "live.routes.shareNote")}</T>
      {tilesConfigured() && !suite ? (
        <ToggleRow
          label={t("live.routes.basemap")}
          hint={t("live.routes.basemapHint", { provider: TILES_ATTRIBUTION })}
          value={basemap}
          onChange={(v) => { setBasemap(v); writeJSON("titan.basemap.v1", v).catch(() => {}); }}
          last
        />
      ) : null}

      <View style={{ gap: space.s3 }}>
        <T variant="h3">{t("live.routes.compareTitle")}</T>
        {cmp.state === "idle" ? (
          <>
            <T variant="small" tone="muted">{t("live.routes.compareIntro")}</T>
            <Button kind="secondary" icon="search" label={t("live.routes.compareStart")} onPress={compare} testID="compare-start" />
          </>
        ) : cmp.state === "running" ? (
          <>
            <T variant="small" tone="muted" accessibilityLiveRegion="polite" testID="compare-progress">{cmp.total ? t("live.routes.compareProgress", { done: cmp.done, total: cmp.total }) : t("live.routes.compareReading")}</T>
            <Button small kind="secondary" label={t("live.routes.compareStop")} onPress={() => { stop.current = true; }} testID="compare-stop" />
          </>
        ) : cmp.state === "failed" ? (
          <>
            <T variant="small" tone="warn" accessibilityRole="alert">{t("live.routes.compareFailed")}</T>
            <Button small kind="secondary" icon="restore" label={t("common.retry")} onPress={compare} />
          </>
        ) : result ? (
          <View style={{ gap: space.s2 }} testID="compare-result">
            <T variant="small" tone="faint">{gpsWebLine(result.criteria)}</T>
            {found === 0 ? <T variant="bodyStrong" testID="compare-none">{t("live.routes.compareNone")}</T> : null}
            {found > 0 && result.comparable.length ? (
              <Card tone="flat" style={{ gap: 4 }}>
                <T variant="bodyStrong">{t("live.routes.comparable")}</T>
                {result.comparable.map((e, i) => (
                  <T key={e.id} variant="small" tone="muted" testID={`compare-row-${e.id}`}>
                    {i + 1}. {e.self ? t("live.routes.thisOuting") : e.date ? when(e.date) : t("live.routes.outing")}, {GpsSession.chrono(e.movingS)}{"\n"}{speedText(d.sport, e.distanceM, e.movingS)}{e.approx ? `, ${approxTimeNote()}` : ""}
                  </T>
                ))}
                {result.best
                  ? <T variant="small" tone="ok" testID="compare-best">{t("live.routes.best", { time: GpsSession.chrono(result.best.movingS) })}{result.best.self ? ` ${t("live.routes.bestSelf")}` : result.best.date ? `, ${when(result.best.date)}` : ""}</T>
                  : <T variant="small" tone="muted" testID="compare-no-best">{result.comparable.some((e) => e.approx) ? t("live.routes.noBest", { note: approxTimeNote() }) : gpsWebLine(result.note)}</T>}
                {result.best ? <T variant="small" tone="faint">{gpsWebLine(result.note)}</T> : null}
              </Card>
            ) : null}
            {result.excluded.length ? (
              <Card tone="flat" style={{ gap: 4 }}>
                <T variant="bodyStrong">{t("live.routes.excluded")}</T>
                {result.excluded.map((e) => <T key={e.id} variant="small" tone="muted" testID={`compare-out-${e.id}`}>{[t("live.routes.excludedRow", { who: e.self ? t("live.routes.thisOuting") : e.date ? when(e.date) : t("live.routes.outing"), reason: gpsWebLine(e.reason) })]}</T>)}
              </Card>
            ) : null}
            <T variant="small" tone="faint">
              {t(result.stopped ? "live.routes.examinedStopped" : "live.routes.examined", { count: result.examined, n: int(result.examined), total: int(result.total) })}
              {result.different.length ? `\n${t("live.routes.different", { count: result.different.length, n: int(result.different.length) })}` : ""}
              {result.unreadable ? `\n${t("live.routes.unreadable", { count: result.unreadable, n: int(result.unreadable) })}` : ""}
            </T>
            <Button small kind="ghost" icon="restore" label={t("live.routes.rerun")} onPress={compare} style={{ alignSelf: "flex-start" }} />
            {found === 0 ? <Button small kind="secondary" icon="swap" label={t("live.routes.compareWith")} onPress={async () => { await openVersus(); setPicking(true); }} testID="compare-manual" /> : null}
          </View>
        ) : null}
        {versus && theirs ? (
          <Card tone="amber" style={{ gap: 6 }} testID="compare-versus">
            <T variant="bodyStrong" tone="warn">{t("live.routes.versusTitle")}</T>
            <View style={{ flexDirection: "row", gap: space.s2 }}>
              <T variant="small" tone="faint" style={{ flex: 1.2 }}> </T>
              <T variant="small" style={{ flex: 1 }} numberOfLines={2}>{title}</T>
              <T variant="small" style={{ flex: 1 }} numberOfLines={2}>{versus.title}</T>
            </View>
            {figureRows.map((r) => (
              <View key={r.label} style={{ flexDirection: "row", gap: space.s2 }}>
                <T variant="small" tone="muted" style={{ flex: 1.2 }}>{r.label}</T>
                <T variant="small" style={{ flex: 1 }}>{r.a}</T>
                <T variant="small" style={{ flex: 1 }}>{r.b}</T>
              </View>
            ))}
            {mine.approx || theirs.approx ? <T variant="small" tone="faint">* {approxTimeNote()}</T> : null}
            <T variant="small" tone="faint">{t("live.routes.versusNote")}</T>
          </Card>
        ) : null}
      </View>

      <View style={{ gap: space.s3 }}>
        <T variant="h3">{t("live.routes.alongTitle")}</T>
        <T variant="small" tone="muted">{t("live.routes.alongIntro", { m: int(POI_ALONG_M) })}</T>
        <Button kind="secondary" icon="search" label={poiBusy ? t("live.placesScreen.searching") : poi ? t("live.routes.alongAgain") : t("live.routes.alongSearch")} loading={poiBusy} onPress={searchPoi} testID="along-search" />
        {poiFailure ? (
          <Card tone="amber" style={{ gap: 4 }} accessibilityRole="alert" testID="along-state">
            <T variant="bodyStrong">{POI_STATES[poiFailure].title}</T>
            <T variant="small" tone="muted">{POI_STATES[poiFailure].text}</T>
          </Card>
        ) : null}
        {poi ? (
          <>
            {poi.cached ? <T variant="small" tone="warn" testID="along-cached">{t("live.routes.alongCached")}</T> : null}
            <T variant="small" tone="faint" testID="along-source">{poiSourceLine(poi.answer)}</T>
            {along.length === 0
              ? <T variant="small" tone="muted" testID="along-empty">{t("live.routes.alongEmpty")}</T>
              : <PoiRows rows={along} fetchedAt={poi.answer.fetchedAt} saved={savedPois} onSave={savePoi} />}
            {poi.answer.truncated ? <T variant="small" tone="warn">{t("live.routes.alongTruncated")}</T> : null}
            <T variant="small" tone="faint">{t("live.placesScreen.attribution", { attribution: poi.answer.attribution })}</T>
          </>
        ) : null}
      </View>

      <Button kind="ghost" label={t("live.routes.delete")} disabled={busy} onPress={confirmRemove} testID="route-delete" />
      {suite ? null : <T variant="small" tone="faint">{t("live.routes.privacy")}</T>}

      <Sheet visible={renaming !== null} onClose={() => { if (!busy) setRenaming(null); }} title={t("live.routes.renameTitle")}>
        <Field label={t("live.routes.renameLabel")} value={renaming ?? ""} onChangeText={(v) => { setRenaming(v); setRenameError(null); }} maxLength={80} autoFocus error={renameError} testID="rename-field" />
        <Button label={t("live.routes.renameSave")} loading={busy} onPress={rename} testID="rename-save" />
        <Button kind="ghost" label={t("common.cancel")} disabled={busy} onPress={() => setRenaming(null)} />
      </Sheet>
      <Sheet visible={followSport !== undefined} onClose={() => setFollowSport(undefined)} title={t("live.routes.follow")}>
        <T variant="small" tone="muted">{t("live.routes.followText")}</T>
        <GpsSportPicker value={followSport ?? null} onChange={setFollowSport} />
        <Button icon="play" label={followSport ? t("live.routes.followIn", { sport: getLocale() === "de" ? Sports.label(followSport) : Sports.label(followSport).toLowerCase() }) : t("live.routes.chooseSport")} disabled={!followSport} loading={busy} onPress={startFollow} testID="follow-go" />
      </Sheet>
      <Sheet visible={picking} onClose={() => setPicking(false)} title={t("live.routes.compareWith")}>
        {(others ?? []).length === 0 ? <T variant="small" tone="muted">{t("live.routes.noOthers")}</T> : (others ?? []).map((r) => (
          <Card key={r.id} tone="flat" onPress={() => { setVersus(r); setPicking(false); }} accessibilityLabel={`${r.title}, ${km(r.distanceM)}`} testID={`versus-${r.id}`} style={{ gap: 2 }}>
            <T variant="bodyStrong">{r.title}</T>
            <T variant="small" tone="muted">{deuxParLigne([km(r.distanceM), Sports.label(r.sport), originLabel(r.origin)])}</T>
          </Card>
        ))}
      </Sheet>
    </Screen>
  );
}
