/* SEA-30: one point of a route, chosen without touching the map: my position (asked when it is touched, never before), typed coordinates, one of
   my points, the start or the end of a route. The same list answers « Où commence ton parcours ? ». */
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { ask } from "../../components/Dialog";
import { Icon } from "../../components/Icon";
import { Format, GpsNav, Sports, type NavEncoded } from "../../core";
import * as api from "../../data/api";
import { t } from "../../i18n";
import type { DrawnPoint } from "../../lib/drawnRoute";
import { coordsOf, listPlaces, LOCATE_FAILURES, locateOnce, parseCoordinates, PLACE_KINDS, type Place } from "../../lib/places";
import { listOfflineRoutes, loadRouteForFollow } from "../../lib/routeLibrary";
import { colors } from "../../theme/tokens";
import { Button, ButtonRow } from "../../ui/Button";
import { TextField } from "../../ui/Controls";
import { ListRow, Section } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";
import { libraryKey, loadLibrary, type LibraryRow } from "./RoutesScreen";

/** One position, read once, after TITAN's own explanation (the same pattern as the other permissions, lib/permissionCopy.ts). */
export const askStart = () =>
  locateOnce(() => ask(t("live.planner.locateTitle"), t(Platform.OS === "ios" ? "live.planner.locateMessageIos" : "live.planner.locateMessage"), { confirmLabel: t("live.rec.noticeConfirm") }));
type RouteChoice = { id: string; title: string; distanceM: number };
const rowsOf = (routes: LibraryRow[]): RouteChoice[] => routes.map((r) => ({ id: r.id, title: r.title, distanceM: r.distanceM }));

/** `read`: the list of my routes may be asked of the server. The first question of the screen only shows what the phone already knows. */
export function PointChooser({ owner, onPick, read = true }: { owner: string; onPick: (p: DrawnPoint) => void; read?: boolean }) {
  const qc = useQueryClient();
  const [places, setPlaces] = useState<Place[]>([]);
  const [routes, setRoutes] = useState<RouteChoice[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    listPlaces(owner).then((list) => { if (mounted.current) setPlaces(list); }).catch(() => {});
    // The library when it answers; otherwise the routes copied on this phone.
    const known = qc.getQueryData<{ routes: LibraryRow[] }>(libraryKey(owner));
    (read ? qc.fetchQuery({ queryKey: libraryKey(owner), queryFn: () => loadLibrary(owner), staleTime: 60_000 }) : known ? Promise.resolve(known) : Promise.reject(new Error("PHONE_ONLY")))
      .then((lib) => rowsOf(lib.routes))
      .catch(async () => (await listOfflineRoutes(owner)).map((c) => ({ id: c.id, title: c.name || (c.sport ? Sports.label(c.sport) : t("live.gps.follow.route")), distanceM: c.distanceM })))
      .then((list) => { if (mounted.current) setRoutes(list.slice(0, 40)); })
      .catch(() => {});
    return () => { mounted.current = false; };
  }, [owner, qc, read]);

  const here = async () => {
    setLocating(true); setError(null);
    const got = await askStart();
    if (!mounted.current) return;
    setLocating(false);
    if (!got.ok) return setError(LOCATE_FAILURES[got.reason]);
    onPick({ lat: got.lat, lon: got.lon, label: t("live.planner.myPosition") });
  };
  const useTyped = () => {
    const at = parseCoordinates(typed);
    if (!at) return setError(t("live.planner.coordsBad"));
    onPick({ ...at, label: coordsOf(at) });
  };
  const useEnd = async (choice: RouteChoice, end: "start" | "end") => {
    setError(null);
    try {
      let r = await loadRouteForFollow(owner, choice.id);
      if (!r) {
        const full = await api.routeGetV2(owner, choice.id);
        r = GpsNav.decode(full.track as NavEncoded, { sport: full.sport });
      }
      const points = r?.segs.flat() ?? [], p = end === "start" ? points[0] : points[points.length - 1];
      if (!p) throw new Error("EMPTY");
      if (mounted.current) onPick({ lat: p.lat, lon: p.lon, label: t(end === "start" ? "live.planner.startOf" : "live.planner.endOf", { name: choice.title }) });
    } catch {
      if (mounted.current) setError(t("live.planner.routeUnreadable"));
    }
  };
  const mark = (icon: "pin" | "edit") => <Icon name={icon} size={22} color={colors.tx2} />;
  return (
    <View>
      <ListRow visual={mark("pin")} title={t("live.planner.myPosition")} detail={locating ? t("live.planner.locating") : undefined} onPress={() => void here()} testID="point-here" />
      <ListRow visual={mark("edit")} title={t("live.draw.coords")} onPress={() => { setTyping((v) => !v); setError(null); }} last testID="point-coords-open" />
      {typing ? (
        <View style={{ gap: 12, paddingBottom: 8 }}>
          <TextField label={t("live.planner.coords")} value={typed} onChangeText={(v) => { setTyped(v); setError(null); }} placeholder="48.5839, 7.7455" autoCapitalize="none" autoCorrect={false} testID="point-coords" />
          <Button kind="secondary" label={t("live.planner.coordsUse")} onPress={useTyped} testID="point-coords-use" />
        </View>
      ) : null}
      {error ? <Txt as="secondary" tone="error" accessibilityRole="alert" testID="point-error">{error}</Txt> : null}
      {places.length ? (
        <Section title={t("live.planner.myPlaces")}>
          {places.map((p, i) => (
            <ListRow key={p.id} title={p.name} detail={PLACE_KINDS[p.kind]} onPress={() => onPick({ lat: p.lat, lon: p.lon, label: p.name })} last={i === places.length - 1} testID={`point-place-${p.id}`} />
          ))}
        </Section>
      ) : null}
      {routes.length ? (
        <Section title={t("live.planner.routeEnds")}>
          {routes.map((r, i) => (
            <View key={r.id}>
              <ListRow title={r.title} detail={Format.distance(r.distanceM / 1000)} onPress={() => setOpen(open === r.id ? null : r.id)} chevron={false} last={i === routes.length - 1 || open === r.id} testID={`point-route-${r.id}`} />
              {open === r.id ? (
                <View style={{ paddingBottom: 12 }}>
                  <ButtonRow buttons={[
                    { label: t("live.planner.itsStart"), kind: "secondary", onPress: () => useEnd(r, "start"), testID: `point-route-start-${r.id}` },
                    { label: t("live.planner.itsEnd"), kind: "secondary", onPress: () => useEnd(r, "end"), testID: `point-route-end-${r.id}` },
                  ]} />
                </View>
              ) : null}
            </View>
          ))}
        </Section>
      ) : null}
    </View>
  );
}
