/* SEA-30: a route placed point by point, on the map or in the list. Pure: the screen only draws what this says. The line is straight from
   one point to the next, no service is asked; it becomes the same `NavRoute` as every other route, with the same distances. */
import { GpsNav, type NavRoute } from "../core";

export type DrawnPoint = { lat: number; lon: number; label?: string };
export type Drawing = { points: DrawnPoint[]; closed: boolean };
/** What is drawn, the point being held or read, and every earlier drawing: one « Annuler » per action. */
export type DrawState = Drawing & { selected: number | null; before: Drawing[] };
export type DrawAction =
  | { type: "add"; point: DrawnPoint }
  | { type: "replace"; index: number; point: DrawnPoint }
  /** The finger moves a point: the whole drag is one action (`first` when it begins). */
  | { type: "drag"; index: number; point: DrawnPoint; first: boolean }
  /** That drag is given up: the point is back where it was, and nothing is left to undo. */
  | { type: "putBack" }
  | { type: "remove"; index: number }
  | { type: "shift"; index: number; by: -1 | 1 }
  | { type: "close" } | { type: "open" } | { type: "clear" }
  | { type: "select"; index: number | null }
  | { type: "undo" }
  /** Saved: the next one starts from nothing. */
  | { type: "reset" };

/** A stored route holds 3 000 points, and closing the loop adds one. */
export const MAX_DRAWN_POINTS = GpsNav.MAX_ROUTE_POINTS - 1;
const MAX_UNDO = 200;
export const emptyDrawing = (): DrawState => ({ points: [], closed: false, selected: null, before: [] });

/** The precision of a stored route (1 m): what is saved is read back exactly as it was drawn. */
const exact = (p: DrawnPoint): DrawnPoint => ({ ...p, lat: Math.round(p.lat * 1e5) / 1e5, lon: Math.round((((p.lon + 540) % 360) - 180) * 1e5) / 1e5 });
const same = (a: DrawnPoint | undefined, b: DrawnPoint) => !!a && a.lat === b.lat && a.lon === b.lon;

export function draw(state: DrawState, action: DrawAction): DrawState {
  const { points, closed, selected, before } = state;
  /** A new drawing: the present one goes to the pile. A loop needs three points. */
  const next = (list: DrawnPoint[], shut = closed, held: number | null = null): DrawState =>
    ({ points: list, closed: shut && list.length >= 3, selected: held, before: [...before, { points, closed }].slice(-MAX_UNDO) });
  switch (action.type) {
    case "add": {
      const p = exact(action.point);
      return points.length >= MAX_DRAWN_POINTS || same(points[points.length - 1], p) ? state : next([...points, p]);
    }
    case "replace":
      return points[action.index] ? next(points.map((x, i) => (i === action.index ? exact(action.point) : x)), closed, action.index) : state;
    case "drag": {
      if (!points[action.index]) return state;
      const moved = points.map((x, i) => (i === action.index ? exact({ lat: action.point.lat, lon: action.point.lon }) : x));
      return action.first ? next(moved, closed, action.index) : { ...state, points: moved, selected: action.index };
    }
    case "remove":
      return points[action.index] ? next(points.filter((_, i) => i !== action.index)) : state;
    case "shift": {
      const j = action.index + action.by, list = [...points];
      if (!list[action.index] || !list[j]) return state;
      [list[action.index], list[j]] = [list[j]!, list[action.index]!];
      return next(list, closed, j);
    }
    case "close": return closed || points.length < 3 ? state : next(points, true);
    case "open": return closed ? next(points, false) : state;
    case "clear": return points.length ? next([], false) : state;
    case "select": return { ...state, selected: action.index !== null && points[action.index] ? action.index : null };
    case "reset": return emptyDrawing();
    case "undo":
    case "putBack": {
      const last = before[before.length - 1];
      return last ? { ...last, selected: action.type === "putBack" ? selected : null, before: before.slice(0, -1) } : state;
    }
  }
}

/** The line itself: back to the first point when the loop is closed. */
export const lineOf = ({ points, closed }: Drawing): DrawnPoint[] => (closed && points[0] ? [...points, points[0]] : points);
/** The route as the library, the outing and the GPX file know it. Null under two points. */
export const routeOf = (d: Drawing, meta: { name?: string; sport?: string | null } = {}): NavRoute | null =>
  GpsNav.makeRoute([lineOf(d).map((p) => ({ lat: p.lat, lon: p.lon, ele: null }))], { origin: "planned", ...meta });

const RAD = Math.PI / 180, R = 6371008.8;
/** The eight directions, clockwise from the north. */
export const DIRECTIONS = ["n", "ne", "e", "se", "s", "sw", "w", "nw"] as const;
export type Direction = (typeof DIRECTIONS)[number];
/** The point at this distance from another one: « à 500 m au nord du dernier », for who does not touch the map. */
export function pointBeside(from: DrawnPoint, metres: number, direction: Direction): DrawnPoint {
  const a = DIRECTIONS.indexOf(direction) * 45 * RAD, d = metres / R, lat = from.lat * RAD;
  const to = Math.asin(Math.sin(lat) * Math.cos(d) + Math.cos(lat) * Math.sin(d) * Math.cos(a));
  const lon = from.lon * RAD + Math.atan2(Math.sin(a) * Math.sin(d) * Math.cos(lat), Math.cos(d) - Math.sin(lat) * Math.sin(to));
  return exact({ lat: to / RAD, lon: lon / RAD });
}

/** Leaving the screen by mistake loses nothing: one drawing waits in memory, for the same account, until it is saved. Forgetting one's own
    never takes away another account's. */
let kept: { owner: string; state: DrawState } | null = null;
export const keepDrawing = (owner: string, state: DrawState | null): void => {
  if (state && (state.points.length || state.before.length)) kept = { owner, state: { ...state, selected: null } };
  else if (kept?.owner === owner) kept = null;
};
export const keptDrawing = (owner: string): DrawState => (kept?.owner === owner ? kept.state : emptyDrawing());
