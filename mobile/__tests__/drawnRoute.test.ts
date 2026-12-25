/* SEA-30: the drawing alone. A route is points linked by straight lines; one « Annuler » per action, whatever the action; what is saved is
   read back exactly as it was drawn. */
import { GpsNav } from "../src/core";
import { DIRECTIONS, draw, type DrawAction, emptyDrawing, lineOf, MAX_DRAWN_POINTS, pointBeside, routeOf } from "../src/lib/drawnRoute";
import { distanceBetween } from "../src/lib/places";

const A = { lat: 48.58, lon: 7.74 }, B = { lat: 48.59, lon: 7.74 }, C = { lat: 48.59, lon: 7.755 };
const after = (...actions: DrawAction[]) => actions.reduce(draw, emptyDrawing());
const abc: DrawAction[] = [{ type: "add", point: A }, { type: "add", point: B }, { type: "add", point: C }];
const drawn = (s: ReturnType<typeof emptyDrawing>) => ({ points: s.points, closed: s.closed });

test("three points and a loop: the distance is the sum of the straight lines, and it comes back to the start", () => {
  const open = after(...abc), loop = draw(open, { type: "close" });
  expect(lineOf(loop)).toHaveLength(4);
  expect(lineOf(loop)[3]).toEqual(loop.points[0]);
  expect(routeOf(open)!.distanceM).toBeCloseTo(distanceBetween(A, B) + distanceBetween(B, C), 0);
  expect(routeOf(loop)!.distanceM).toBeCloseTo(distanceBetween(A, B) + distanceBetween(B, C) + distanceBetween(C, A), 0);
  expect(routeOf(loop)).toMatchObject({ origin: "planned", ascentM: null });
  // Two points do not make a loop; one point is not a route yet.
  expect(after({ type: "add", point: A }, { type: "add", point: B }, { type: "close" }).closed).toBe(false);
  expect(routeOf(after({ type: "add", point: A }))).toBeNull();
});

test.each<[string, DrawAction]>([
  ["ajouter", { type: "add", point: { lat: 48.6, lon: 7.76 } }],
  ["déplacer", { type: "drag", index: 1, point: { lat: 48.6, lon: 7.76 }, first: true }],
  ["changer", { type: "replace", index: 1, point: { lat: 48.6, lon: 7.76 } }],
  ["retirer", { type: "remove", index: 1 }],
  ["monter", { type: "shift", index: 1, by: -1 }],
  ["descendre", { type: "shift", index: 1, by: 1 }],
  ["fermer la boucle", { type: "close" }],
  ["tout effacer", { type: "clear" }],
])("annuler revient au dessin d'avant : %s", (_name, action) => {
  const before = after(...abc), changed = draw(before, action);
  expect(drawn(changed)).not.toEqual(drawn(before));
  expect(drawn(draw(changed, { type: "undo" }))).toEqual(drawn(before));
});

test("annuler : rouvrir une boucle, un long glissé compte pour un seul geste, et rien à annuler ne change rien", () => {
  const loop = after(...abc, { type: "close" });
  expect(draw(draw(loop, { type: "open" }), { type: "undo" }).closed).toBe(true);
  const dragged = [1, 2, 3, 4].reduce((s, i) => draw(s, { type: "drag", index: 0, point: { lat: 48.5 + i / 100, lon: 7.7 }, first: i === 1 }), after(...abc));
  expect(dragged.points[0]).toEqual({ lat: 48.54, lon: 7.7 });
  expect(drawn(draw(dragged, { type: "undo" }))).toEqual(drawn(after(...abc)));
  // Given up halfway (a second finger): the point is back, still chosen, and « Annuler » still speaks of the action before.
  const putBack = draw(dragged, { type: "putBack" });
  expect(putBack).toEqual({ ...after(...abc), selected: 0 });
  expect(draw(emptyDrawing(), { type: "putBack" })).toEqual(emptyDrawing());
  expect(draw(emptyDrawing(), { type: "undo" })).toEqual(emptyDrawing());
  // Removing a point from a loop of three opens it: two points are a line.
  expect(draw(loop, { type: "remove", index: 0 })).toMatchObject({ closed: false, points: [B, C] });
  // Choosing a point is not an action: the undo that follows takes back the last change.
  expect(draw(draw(after(...abc), { type: "select", index: 1 }), { type: "undo" }).points).toEqual([A, B]);
});

test("a drawing never exceeds what a stored route holds, and the same place twice is one point", () => {
  let s = emptyDrawing();
  for (let i = 0; i < MAX_DRAWN_POINTS + 5; i++) s = draw(s, { type: "add", point: { lat: 40 + i / 1000, lon: 5 } });
  expect(s.points).toHaveLength(MAX_DRAWN_POINTS);
  expect(lineOf(draw(s, { type: "close" }))).toHaveLength(GpsNav.MAX_ROUTE_POINTS);
  expect(after({ type: "add", point: A }, { type: "add", point: { lat: A.lat + 1e-7, lon: A.lon } }).points).toHaveLength(1);
});

test("what is saved is read back exactly as drawn", () => {
  const s = after({ type: "add", point: { lat: 48.583921234, lon: 7.745534567 } }, { type: "add", point: { lat: 48.6, lon: 7.8 } }, { type: "add", point: { lat: 48.61, lon: 7.7 } }, { type: "close" });
  const route = routeOf(s)!, back = GpsNav.decode(JSON.parse(JSON.stringify(GpsNav.encode(GpsNav.fit(route)))), { origin: "planned" })!;
  expect(back.segs[0]!.map((p) => [p.lat, p.lon])).toEqual(lineOf(s).map((p) => [p.lat, p.lon]));
  expect(back.distanceM).toBeCloseTo(route.distanceM, 6);
});

test("« à 500 m au nord du dernier »: eight directions, the distance asked", () => {
  for (const d of DIRECTIONS) expect(Math.abs(distanceBetween(A, pointBeside(A, 500, d)) - 500)).toBeLessThan(2);
  expect(pointBeside(A, 500, "n").lat).toBeGreaterThan(A.lat);
  expect(pointBeside(A, 500, "n").lon).toBe(A.lon);
  expect(pointBeside(A, 500, "sw")).toMatchObject({ lat: expect.any(Number), lon: expect.any(Number) });
  expect(pointBeside(A, 500, "sw").lat).toBeLessThan(A.lat);
  expect(pointBeside(A, 500, "sw").lon).toBeLessThan(A.lon);
  // Across the date line the longitude stays a longitude.
  expect(pointBeside({ lat: 0, lon: 179.999 }, 5000, "e").lon).toBeLessThan(-179.9);
});
