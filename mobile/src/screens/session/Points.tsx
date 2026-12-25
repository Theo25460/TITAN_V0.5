/* SEA-31: « Mes points » is a layer of the map of my routes, and the list under it. Private, on the phone first, sent to the account when it can
   be. A point is added where I am, with coordinates, or with a touch on the enlarged map; it is renamed, noted, removed from the same sheet.
   And — only when asked — the useful points the map of OpenStreetMap knows nearby. Shared by « Mes parcours » and by the route « Places ». */
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Chip } from "../../components/Chip";
import { Alert, ask } from "../../components/Dialog";
import { Icon } from "../../components/Icon";
import { Segmented } from "../../components/Segmented";
import { LoadingCards } from "../../components/States";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import * as api from "../../data/api";
import { getLocale, getLocaleTag, t } from "../../i18n";
import {
  addPlace, coordsOf, distanceBetween, distanceLabel, lastKnownPosition, listPlaces, LOCATE_FAILURES, locateOnce, parseCoordinates, PLACE_KINDS, placesLocalNote, removePlace, syncPlaces, updatePlace,
  type Place, type PlaceKind, type PlacesRemote, type PlacesSync,
} from "../../lib/places";
import { fetchPois, POI_KINDS, POI_LABELS, POI_RADII, POI_STATES, poiAsPlace, poiExtras, poiFreshness, poiHours, poiKindLabel, poiSourceLine, poiTitle, readPoiCache, writePoiCache, type Poi, type PoiAnswer, type PoiFailure, type PoiKind } from "../../lib/poi";
import { colors, space } from "../../theme/tokens";
import { Button as MainButton } from "../../ui/Button";
import { Chip as Choice, TextField } from "../../ui/Controls";
import { ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";

type Where = { lat: number; lon: number };
/** One position, asked at the moment it is needed, after TITAN's own explanation (the same pattern as the other permissions,
    lib/permissionCopy.ts). The last sentence names the system that asks (Android, or iOS). */
export const askPosition = () =>
  locateOnce(() => ask(t("live.planner.locateTitle"), t(Platform.OS === "ios" ? "live.placesScreen.locateMessageIos" : "live.placesScreen.locateMessage"), { confirmLabel: t("live.rec.noticeConfirm") }));
export const placesRemote = (owner: string): PlacesRemote => ({ list: () => api.placesList(owner), save: (p) => api.placeSave(owner, p), remove: (id) => api.placeDelete(owner, id) });
export const placesKey = (owner: string) => ["places", owner] as const;

/** Points read from the map, one card each: where, what the source says (quoted, never interpreted), how fresh, and a way to keep one. */
export function PoiRows({ rows, fetchedAt, saved, onSave }: { rows: { poi: Poi; lead: string }[]; fetchedAt: string; saved: Set<string>; onSave: (poi: Poi, fetchedAt: string) => void }) {
  return (
    <View style={{ gap: space.s2 }}>
      {rows.map(({ poi, lead }) => {
        const hours = poiHours(poi), extras = poiExtras(poi);
        return (
          <Card key={poi.id} tone="flat" style={{ gap: 4 }} testID={`poi-${poi.id}`}>
            <T variant="bodyStrong">{poiTitle(poi)}</T>
            <T variant="small" tone="muted">{lead}{poi.name ? ` · ${poiKindLabel(poi.kind)}` : ""} · {poiFreshness(poi)}</T>
            {hours ? <T variant="small" tone="muted">{hours}</T> : null}
            {extras ? <T variant="small" tone="muted">{extras}</T> : null}
            {saved.has(poi.id)
              ? <T variant="caption" tone="ok">{t("live.placesScreen.poiSaved")}</T>
              : <Button small kind="secondary" icon="pin" label={t("live.placesScreen.poiSave")} onPress={() => onSave(poi, fetchedAt)} testID={`poi-save-${poi.id}`} />}
          </Card>
        );
      })}
    </View>
  );
}

/** `at`: where the map was touched, or my position with its announced precision. */
type Editor = { id: string | null; name: string; kind: PlaceKind; note: string; coords: string; at: (Where & { accuracyM: number | null; touched?: boolean }) | null; error: string | null };
const emptyEditor = (at: Where | null = null): Editor => ({ id: null, name: "", kind: "water", note: "", coords: "", at: at ? { ...at, accuracyM: null, touched: true } : null, error: null });

/** My points, nearest first when a position is known (read before, never asked for here), and the sheet that adds or changes one. */
export function usePoints(owner: string) {
  const toast = useToast();
  const q = useQuery({ queryKey: placesKey(owner), queryFn: () => listPlaces(owner) });
  const [sync, setSync] = useState<PlacesSync | null>(null);
  const [here, setHere] = useState<Where | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { lastKnownPosition().then((p) => { if (p && mounted.current) setHere(p); }).catch(() => {}); }, []);

  const refetch = q.refetch;
  const runSync = useCallback(async () => {
    const result = await syncPlaces(owner, placesRemote(owner)).catch(() => null);
    if (!mounted.current) return;
    if (result) setSync(result);
    await refetch();
  }, [owner, refetch]);

  const list = useMemo(() => {
    const all = [...(q.data ?? [])];
    return here ? all.sort((a, b) => distanceBetween(here, a) - distanceBetween(here, b)) : all.sort((a, b) => a.name.localeCompare(b.name, getLocale() === "fr" ? "fr" : getLocaleTag()));
  }, [q.data, here]);

  const locate = async () => {
    setBusy(true);
    const got = await askPosition();
    if (!mounted.current) return;
    setBusy(false);
    if (!got.ok) return setEditor((e) => (e ? { ...e, error: LOCATE_FAILURES[got.reason] } : e));
    setHere({ lat: got.lat, lon: got.lon });
    setEditor((e) => (e ? { ...e, at: { lat: got.lat, lon: got.lon, accuracyM: got.accuracyM }, coords: "", error: null } : e));
  };
  const save = async () => {
    if (!editor || busy) return;
    const name = editor.name.replace(/\s+/g, " ").trim();
    if (!name) return setEditor({ ...editor, error: t("live.placesScreen.errName") });
    setBusy(true);
    try {
      if (editor.id) await updatePlace(owner, editor.id, { name, kind: editor.kind, note: editor.note });
      else {
        const at = editor.at ?? parseCoordinates(editor.coords);
        if (!at) return setEditor({ ...editor, error: t("live.placesScreen.errWhere") });
        await addPlace(owner, { name, kind: editor.kind, lat: at.lat, lon: at.lon, note: editor.note });
      }
      if (!mounted.current) return;
      setEditor(null);
      toast({ kind: "ok", title: editor.id ? t("live.placesScreen.edited") : t("live.placesScreen.saved") });
      void runSync();
    } catch (e) {
      const code = String((e as Error)?.message);
      if (mounted.current) setEditor({ ...editor, error: code === "PLACE_LIMIT" ? t("live.placesScreen.errLimit") : code === "PLACE_POSITION" ? t("live.placesScreen.errPosition") : t("live.placesScreen.errSave") });
    } finally {
      if (mounted.current) setBusy(false);
    }
  };
  const confirmRemove = (p: Place) => Alert.alert(t("live.placesScreen.removeTitle"), t("live.placesScreen.removeMessage", { name: p.name }), [
    { text: t("live.placesScreen.cancel"), style: "cancel" },
    { text: t("live.placesScreen.remove"), style: "destructive", onPress: async () => {
      try {
        await removePlace(owner, p.id);
        if (!mounted.current) return;
        setEditor(null);
        toast({ kind: "ok", title: t("live.placesScreen.removed") });
        void runSync();
      } catch {
        if (mounted.current) toast({ kind: "err", title: t("live.placesScreen.removeFailed"), message: t("live.placesScreen.removeFailedMessage") });
      }
    } },
  ]);

  const edited = editor?.id ? (q.data ?? []).find((x) => x.id === editor.id) : undefined;
  const sheet = (
    <LocalSheet visible={!!editor} onClose={() => setEditor(null)} tall title={editor?.id ? t("live.placesScreen.editTitle") : t("live.placesScreen.add")}
      footer={<View style={{ gap: 8 }}>
        {editor?.error ? <Txt as="secondary" tone="error" accessibilityRole="alert" accessibilityLiveRegion="assertive" testID="place-error">{editor.error}</Txt> : null}
        <MainButton label={t("live.placesScreen.save")} loading={busy} onPress={save} testID="place-save" />
      </View>}>
      {editor ? (
        <View style={{ gap: 16 }}>
          <TextField label={t("live.placesScreen.name")} value={editor.name} onChangeText={(name) => setEditor({ ...editor, name, error: null })} maxLength={60} placeholder={t("live.sheet.placeNameHint")} testID="place-name" />
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>
            {(Object.keys(PLACE_KINDS) as PlaceKind[]).map((k) => <Choice key={k} label={PLACE_KINDS[k]} selected={editor.kind === k} onPress={() => setEditor({ ...editor, kind: k })} testID={`place-kind-${k}`} />)}
          </View>
          {editor.id ? (edited ? <Txt as="secondary" testID="place-where">{coordsOf(edited)}{here ? ` · ${t("live.placesScreen.at", { distance: distanceLabel(distanceBetween(here, edited)) })}` : ""}</Txt> : null) : (
            <View style={{ gap: 12 }}>
              {editor.at
                ? <Txt as="secondary" testID="place-here-read">{editor.at.touched ? coordsOf(editor.at) : editor.at.accuracyM !== null ? t("live.placesScreen.readAcc", { coords: coordsOf(editor.at), acc: Math.round(editor.at.accuracyM) }) : t("live.placesScreen.read", { coords: coordsOf(editor.at) })}</Txt>
                : <TextField label={t("live.placesScreen.orCoords")} value={editor.coords} onChangeText={(c) => setEditor({ ...editor, coords: c, error: null })} placeholder="48.5839, 7.7455" autoCapitalize="none" autoCorrect={false} testID="place-coords" />}
              <MainButton kind="secondary" icon="pin" label={editor.at && !editor.at.touched ? t("live.placesScreen.reread") : t("live.placesScreen.here")} loading={busy && !editor.at && !editor.coords} onPress={locate} testID="place-here" />
            </View>
          )}
          <TextField label={t("live.placesScreen.note")} value={editor.note} onChangeText={(note) => setEditor({ ...editor, note })} maxLength={200} placeholder={t("live.placesScreen.noteHint")} testID="place-note" />
          {edited ? <MainButton kind="danger" label={t("live.placesScreen.removePoint")} onPress={() => confirmRemove(edited)} testID="place-delete" /> : null}
        </View>
      ) : null}
    </LocalSheet>
  );
  return {
    list, here, setHere, sync, runSync, sheet, loading: q.isLoading && !q.data, refreshing: q.isRefetching,
    create: (at?: Where) => setEditor(emptyEditor(at)),
    edit: (p: Place) => setEditor({ id: p.id, name: p.name, kind: p.kind, note: p.note, coords: "", at: null, error: null }),
  };
}

type PoiPanel = { answer: PoiAnswer; center: Where | null; cached: boolean } | null;

/** The points of the list, then — behind one button — the useful points around me. Opening it brings the points of the account, once. */
export function PointsList({ owner, navigation, points }: { owner: string; navigation?: { addListener?: (e: "focus", f: () => void) => () => void }; points: ReturnType<typeof usePoints> }) {
  const toast = useToast();
  const { list, here, setHere, sync, runSync } = points;
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    void runSync();
    return navigation?.addListener?.("focus", () => { void runSync(); });
  }, [navigation, runSync]);

  /* ---- Useful points around me: nothing is asked, nothing is sent, until the athlete opens this and taps « Chercher » ---- */
  const [poiOpen, setPoiOpen] = useState(false);
  const [kinds, setKinds] = useState<PoiKind[]>([...POI_KINDS]);
  const [radius, setRadius] = useState<number>(1000);
  const [panel, setPanel] = useState<PoiPanel>(null);
  const [failure, setFailure] = useState<{ code: PoiFailure } | { locate: string } | null>(null);
  const [searching, setSearching] = useState(false);
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const openPoi = async () => {
    setPoiOpen(true);
    const cached = await readPoiCache(owner, "around").catch(() => null);
    if (cached && mounted.current) setPanel((cur) => cur ?? { answer: cached.answer, center: cached.center ?? null, cached: true });
  };
  const searchPoi = async () => {
    if (searching) return;
    if (!kinds.length) return setFailure({ locate: t("live.poi.err.kinds") });
    setSearching(true);
    setFailure(null);
    try {
      const got = await askPosition();
      if (!mounted.current) return;
      if (!got.ok) return setFailure({ locate: LOCATE_FAILURES[got.reason] });
      const center = { lat: got.lat, lon: got.lon };
      setHere(center);
      const result = await fetchPois(owner, { kinds, around: { ...center, radiusM: radius } });
      if (!mounted.current) return;
      if (!result.ok) return setFailure({ code: result.code });
      const { ok: _ok, ...answer } = result;
      void _ok;
      setPanel({ answer, center, cached: false });
      writePoiCache(owner, "around", { answer, kinds, center, radiusM: radius }).catch(() => {});
    } finally {
      if (mounted.current) setSearching(false);
    }
  };
  const savePoi = async (poi: Poi, fetchedAt: string) => {
    try {
      await addPlace(owner, poiAsPlace(poi, fetchedAt));
      setSaved((s) => new Set(s).add(poi.id));
      toast({ kind: "ok", title: t("live.placesScreen.added") });
      void runSync();
    } catch (e) {
      toast({ kind: "err", title: t("live.placesScreen.notSaved"), message: String((e as Error)?.message) === "PLACE_LIMIT" ? t("live.placesScreen.errLimit") : t("live.placesScreen.retrySoon") });
    }
  };
  const poiRows = useMemo(() => {
    if (!panel) return [];
    const from = panel.center;
    return panel.answer.pois
      .map((poi) => ({ poi, d: from ? distanceBetween(from, poi) : null }))
      .sort((a, b) => (a.d ?? 0) - (b.d ?? 0))
      .map(({ poi, d }) => ({ poi, lead: d === null ? t("live.placesScreen.distanceUnknown") : t("live.placesScreen.at", { distance: distanceLabel(d) }) }));
  }, [panel]);

  if (points.loading) return <LoadingCards count={2} />;
  const waiting = sync?.waiting ?? 0;
  const failureText = failure ? ("code" in failure ? POI_STATES[failure.code] : { title: t("live.placesScreen.positionUnavailable"), text: failure.locate, retry: true }) : null;
  return (
    <>
      <MainButton label={t("live.placesScreen.add")} onPress={() => points.create()} testID="place-add" />
      {list.length === 0 ? (
        <View style={{ gap: 4 }} testID="places-empty">
          <Txt as="row">{t("live.placesScreen.empty")}</Txt>
          <Txt as="secondary">{t("live.placesScreen.emptyText")}</Txt>
        </View>
      ) : (
        <View>
          {list.map((p, i) => (
            <ListRow key={p.id} visual={<Icon name="pin" size={22} color={colors.tx2} />} title={p.name} last={i === list.length - 1} onPress={() => points.edit(p)} testID={`place-${p.id}`}
              detail={`${here ? t("live.placesScreen.kindFrom", { kind: PLACE_KINDS[p.kind], distance: distanceLabel(distanceBetween(here, p)) }) : PLACE_KINDS[p.kind]}${p.note ? `\n${p.note}` : ""}`} />
          ))}
        </View>
      )}
      {sync?.state === "local" ? (
        <View style={{ gap: 4 }} testID="places-local">
          <Txt as="row">{placesLocalNote()}</Txt>
          <Txt as="secondary">{t("live.placesScreen.localText")}</Txt>
        </View>
      ) : sync?.state === "pending" && waiting > 0 ? (
        <Txt as="secondary" tone="attention" testID="places-pending">{t("live.placesScreen.pending", { count: waiting })}</Txt>
      ) : sync?.state === "synced" ? (
        <Txt as="secondary" testID="places-synced">{t("live.placesScreen.synced")}</Txt>
      ) : null}
      <Txt as="secondary">{t("live.placesScreen.intro")}</Txt>

      <Section title={t("live.placesScreen.poiTitle")}>
        <View style={{ gap: space.s3 }}>
        {!poiOpen ? (
          <>
            <T variant="small" tone="muted">{t("live.placesScreen.poiIntro")}</T>
            <Button kind="secondary" icon="search" label={t("live.placesScreen.poiOpen")} onPress={openPoi} testID="poi-open" />
          </>
        ) : (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s2 }}>
              {POI_KINDS.map((k) => <Chip key={k} label={POI_LABELS[k]} selected={kinds.includes(k)} onPress={() => setKinds((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]))} testID={`poi-kind-${k}`} />)}
            </View>
            <Segmented value={String(radius)} onChange={(v) => setRadius(Number(v))} options={POI_RADII.map((r) => ({ value: String(r), label: r < 1000 ? `${r} m` : `${r / 1000} km` }))} accessibilityLabel={t("live.placesScreen.radius")} />
            <T variant="caption" tone="faint">{t("live.placesScreen.searchNote")}</T>
            <Button icon="search" label={searching ? t("live.placesScreen.searching") : t("live.placesScreen.search")} loading={searching} onPress={searchPoi} testID="poi-search" />
            {failureText ? (
              <Card tone="amber" style={{ gap: 4 }} testID="poi-state" accessibilityRole="alert">
                <T variant="bodyStrong">{failureText.title}</T>
                <T variant="small" tone="muted">{failureText.text}</T>
                {failureText.retry ? <Button small kind="secondary" icon="restore" label={t("live.rec.retry")} onPress={searchPoi} testID="poi-retry" /> : null}
              </Card>
            ) : null}
            {panel ? (
              <>
                {panel.cached ? <T variant="small" tone="warn" testID="poi-cached">{t("live.placesScreen.cached")}</T> : null}
                <T variant="caption" tone="faint" testID="poi-source">{poiSourceLine(panel.answer)}</T>
                {poiRows.length === 0
                  ? <T variant="small" tone="muted" testID="poi-empty">{t("live.placesScreen.poiEmpty")}</T>
                  : <PoiRows rows={poiRows} fetchedAt={panel.answer.fetchedAt} saved={saved} onSave={savePoi} />}
                {panel.answer.truncated ? <T variant="small" tone="warn">{t("live.placesScreen.truncated")}</T> : null}
                <T variant="caption" tone="faint">{t("live.placesScreen.attribution", { attribution: panel.answer.attribution })}</T>
              </>
            ) : null}
          </>
        )}
        </View>
      </Section>
    </>
  );
}
