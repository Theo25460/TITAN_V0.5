/* SEA-30, SEA-31 — the map one touches: my routes in the colour of the massif, my points, the line being drawn. The same engine as the map of
   an outing (lib/tiles.ts, react-native-svg): no server is contacted unless a tile provider is in the build AND the person turned it on.
   A touch gives a position; a held point follows the finger; a drag moves the map; two fingers zoom and never draw: a point being moved goes
   back to its place as soon as the second one comes. The 24 dp of each side stay to the back gesture of the phone. Everything done here can be
   done without touching it: the lists of both screens. */
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Image, PanResponder, StyleSheet, View, type GestureResponderEvent } from "react-native";
import Svg, { Circle, Line, Polygon, Polyline } from "react-native-svg";
import { fitView, fromWorldPx, MAX_ZOOM, MIN_ZOOM, panBy, TILE, TILES_ATTRIBUTION, tilesConfigured, tilesFor, tileUrl, toScreen, worldPx, zoomBy, type View as MapView } from "../lib/tiles";
import { GpsEngine } from "../core";
import { t } from "../i18n";
import { useSpace } from "../theme/space";
import { feuille } from "../theme/mode";
import { colors, layout } from "../theme/tokens";
import { Txt } from "../ui/Txt";
import { groundGrid, MapButton, MapScale, scaleBar, visibleRuns, type MapPlace } from "./GpsLiveMap";

type Pt = { lat: number; lon: number };
/** Left to the back gesture on each side. */
export const EDGE = 24;
/** Under this movement a touch is a touch; around a point, what the finger may miss. */
const STILL = 8, REACH = 26;

/** The position under a place of the box. */
export const fromScreen = (x: number, y: number, view: MapView, w: number, h: number): Pt => {
  const c = worldPx(view.lat, view.lon, view.z);
  return fromWorldPx(c.x + x - w / 2, c.y + y - h / 2, view.z);
};
/** The view that shows everything given, never closer than a walk around the block. `foot`: left free at the bottom, for a button laid there. */
export const viewOf = (points: Pt[], w = 360, h = 480, foot = 0): MapView | null => {
  if (!points.length) return null;
  const fit = fitView(points, w, h - foot, 48), v = { ...fit, z: Math.min(16, fit.z) };
  return foot ? { ...v, ...fromScreen(w / 2, (h + foot) / 2, v, w, h) } : v;
};
/** What is shown first, without asking anything: what is around the last known position, else around the latest route, else around a point. */
export function openingView(routes: Pt[][], places: Pt[], here: Pt | null, w?: number, h?: number, foot?: number): MapView | null {
  const near = (a: Pt, b: Pt) => GpsEngine.haversine(a, b) < 30_000;
  const around = (from: Pt) => [...routes.filter((r) => r[0] && near(from, r[0])).flat(), ...places.filter((p) => near(from, p))];
  if (here) {
    const mine = around(here);
    if (mine.length) return viewOf([here, ...mine], w, h, foot);
  }
  const from = routes[0]?.[0] ?? places[0];
  return from ? viewOf(around(from), w, h, foot) : null;
}

export function DrawMap({ view, onView, line = [], vertices = [], selected = null, others = [], places = [], here = null, basemap, still = false, onTouch, onVertex, onDrag, onPutBack, onPlace, accessibilityLabel, accessibilityHint, children }: {
  view: MapView;
  onView?: (v: MapView) => void;
  /** The line being drawn, or the proposal that follows the paths. */
  line?: Pt[][];
  vertices?: Pt[];
  selected?: number | null;
  /** My routes, behind. */
  others?: Pt[][];
  places?: MapPlace[];
  here?: Pt | null;
  basemap: boolean;
  /** Inside a page that scrolls: the finger scrolls the page, a touch still opens a point. */
  still?: boolean;
  onTouch?: (p: Pt) => void;
  onVertex?: (index: number) => void;
  onDrag?: (index: number, p: Pt, first: boolean) => void;
  /** The drag is given up: the point goes back where it was. */
  onPutBack?: () => void;
  onPlace?: (id: string) => void;
  accessibilityLabel: string;
  accessibilityHint?: string;
  children?: ReactNode;
}) {
  const accent = useSpace().accent;
  const [size, setSize] = useState({ w: 360, h: 480 });
  const { w, h } = size, tiles = basemap && tilesConfigured();
  // The gesture lives as long as the screen: it reads what is true now.
  const now = useRef({ view, w, h, vertices, selected, places, onView, onTouch, onVertex, onDrag, onPutBack, onPlace, still });
  now.current = { view, w, h, vertices, selected, places, onView, onTouch, onVertex, onDrag, onPutBack, onPlace, still };
  const pan = useMemo(() => {
    let from = { x: 0, y: 0 }, last = { x: 0, y: 0 }, held: number | null = null, dragging = false, several = false, moved = false, spread = 0;
    const inside = (e: GestureResponderEvent) => e.nativeEvent.locationX >= EDGE && e.nativeEvent.locationX <= now.current.w - EDGE;
    /** The nearest thing of a list under the finger. */
    const under = (list: Pt[]) => {
      const { view: v, w: ww, h: hh } = now.current;
      let best = -1, reach = REACH;
      list.forEach((p, i) => { const q = toScreen(p, v, ww, hh), d = Math.hypot(q.x - from.x, q.y - from.y); if (d < reach) { best = i; reach = d; } });
      return best;
    };
    /** A second finger: until every finger is lifted, this gesture only moves or zooms the map. */
    const second = (e: GestureResponderEvent, g: { dx: number; dy: number }) => {
      if (several || (e.nativeEvent.touches ?? []).length < 2) return;
      several = true;
      last = { x: g.dx, y: g.dy };
      if (dragging) now.current.onPutBack?.();
      held = null; dragging = false;
    };
    const at = (x: number, y: number) => fromScreen(x, y, now.current.view, now.current.w, now.current.h);
    return PanResponder.create({
      onStartShouldSetPanResponder: inside,
      onMoveShouldSetPanResponder: (e) => !now.current.still && inside(e),
      onPanResponderTerminationRequest: () => now.current.still,
      onPanResponderGrant: (e, g) => {
        from = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY };
        last = { x: 0, y: 0 }; dragging = several = moved = false; spread = 0;
        const { vertices: v, selected: s } = now.current;
        held = s !== null && under([v[s]!]) === 0 ? s : null;
        second(e, g);
      },
      onPanResponderStart: second,
      onPanResponderMove: (e, g) => {
        second(e, g);
        const { view: v, still: fixed, onView: show, onDrag: drag } = now.current;
        const fingers = e.nativeEvent.touches ?? [];
        if (!fixed && fingers.length > 1) {
          const gap = Math.hypot(fingers[0]!.pageX - fingers[1]!.pageX, fingers[0]!.pageY - fingers[1]!.pageY);
          moved = true;
          if (!spread) spread = gap;
          else if (gap > spread * 1.5 || gap < spread / 1.5) { show?.(zoomBy(v, gap > spread ? 1 : -1)); spread = gap; }
          last = { x: g.dx, y: g.dy };
          return;
        }
        if (!moved && Math.hypot(g.dx, g.dy) < STILL) return;
        moved = true;
        if (fixed) return;
        if (held !== null && drag) {
          const first = !dragging;
          dragging = true;
          return drag(held, at(from.x + g.dx, from.y + g.dy), first);
        }
        show?.(panBy(v, g.dx - last.x, g.dy - last.y));
        last = { x: g.dx, y: g.dy };
      },
      onPanResponderRelease: () => {
        if (moved || several) return;
        const { vertices: v, places: p, onVertex: vertex, onPlace: place, onTouch: touch } = now.current;
        const point = vertex ? under(v) : -1;
        if (point >= 0) return vertex!(point);
        const mine = place ? under(p) : -1;
        if (mine >= 0) return place!(p[mine]!.id);
        touch?.(at(from.x, from.y));
      },
    });
  }, []);

  const drawn = useMemo(() => {
    const at = (p: Pt) => toScreen(p, view, w, h), text = (s: Pt[]) => s.map((p) => { const q = at(p); return `${q.x.toFixed(1)},${q.y.toFixed(1)}`; }).join(" ");
    const near = (q: { x: number; y: number }) => q.x > -12 && q.x < w + 12 && q.y > -12 && q.y < h + 12;
    return {
      others: visibleRuns(others, view, w, h).filter((s) => s.length > 1).map(text),
      line: visibleRuns(line, view, w, h).filter((s) => s.length > 1).map(text),
      points: vertices.map(at),
      places: places.map((p) => ({ id: p.id, ...at(p) })).filter(near).slice(0, 80),
      here: here ? at(here) : null,
    };
  }, [view, w, h, others, line, vertices, places, here]);
  const grid = useMemo(() => (tiles ? [] : groundGrid(view, w, h)), [tiles, view, w, h]);
  const bar = scaleBar(view.lat, view.z);
  return (
    <View style={styles.box} onLayout={(e) => setSize({ w: Math.max(120, Math.round(e.nativeEvent.layout.width)), h: Math.max(120, Math.round(e.nativeEvent.layout.height)) })} testID="draw-map">
      <View style={StyleSheet.absoluteFill} pointerEvents="box-only" accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} accessibilityHint={accessibilityHint} testID="draw-map-surface" {...pan.panHandlers}>
        {tiles ? tilesFor(view, w, h).map((x) => <Image key={x.key} source={{ uri: tileUrl(x) }} style={{ position: "absolute", left: x.left, top: x.top, width: TILE, height: TILE }} />) : null}
        <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
          {grid.map((g) => <Line key={g.key} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke={colors.line} strokeWidth={1} />)}
          {drawn.others.map((p, i) => <Polyline key={`o${i}`} points={p} fill="none" stroke={colors.massif} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />)}
          {drawn.line.map((p, i) => <Polyline key={`l${i}`} points={p} fill="none" stroke={accent} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />)}
          {drawn.places.map((p) => <Polygon key={p.id} points={`${p.x},${p.y - 9} ${p.x + 9},${p.y} ${p.x},${p.y + 9} ${p.x - 9},${p.y}`} fill={colors.tx} stroke={colors.bg} strokeWidth={2} />)}
          {drawn.points.map((p, i) => (
            <Circle key={i} cx={p.x} cy={p.y} r={i === selected ? 13 : i === 0 ? 10 : 8} fill={i === 0 ? accent : colors.bg} stroke={i === selected ? colors.tx : accent} strokeWidth={i === selected ? 4 : 3} />
          ))}
          {drawn.here ? <Circle cx={drawn.here.x} cy={drawn.here.y} r={8} fill={colors.tx} stroke={colors.bg} strokeWidth={3} /> : null}
        </Svg>
      </View>
      {still ? null : (
        <View style={styles.zoom}>
          <MapButton label="+" hint={t("live.map.zoomIn")} disabled={view.z >= MAX_ZOOM} onPress={() => onView?.(zoomBy(view, 1))} testID="draw-map-zoom-in" />
          <MapButton label="−" hint={t("live.map.zoomOut")} disabled={view.z <= MIN_ZOOM} onPress={() => onView?.(zoomBy(view, -1))} testID="draw-map-zoom-out" />
        </View>
      )}
      <View style={styles.scale} pointerEvents="none">
        <MapScale bar={bar} />
        {tiles ? <Txt as="legend">{TILES_ATTRIBUTION}</Txt> : null}
      </View>
      {children}
    </View>
  );
}

const styles = feuille(() => ({
  box: { flex: 1, overflow: "hidden", backgroundColor: colors.bg1 },
  zoom: { position: "absolute", right: 12, top: 12, gap: 8 },
  scale: { position: "absolute", left: layout.margin, bottom: 12, right: 120, gap: 4 },
}));
