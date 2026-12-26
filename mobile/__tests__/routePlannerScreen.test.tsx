/* SEA-30 — « Créer un parcours »: a loop of three points placed with the finger, the same loop from the list without touching the map, every
   action undone, a drawing that belongs to one account; and, on a server that has a routing service (V1.7.7), the line that follows the
   paths, every failure rendered with what to do next, a result saved as a planned route or followed at once. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { drag, fingers, surface, touch } from "../test-fixtures/carte";
import { DrawMap } from "../src/components/DrawMap";
import { GpsNav } from "../src/core";
import { keepDrawing, keptDrawing } from "../src/lib/drawnRoute";
import { addPlace } from "../src/lib/places";
import { saveBasemap } from "../src/lib/gpsPrefs";
import * as tiles from "../src/lib/tiles";
import { toScreen, type View as MapView } from "../src/lib/tiles";
import { listOfflineRoutes, loadRouteForFollow, pendingLibraryRoutes, saveRouteOffline, _resetLibraryForTests } from "../src/lib/routeLibrary";

const mockApi = { siteFunction: jest.fn(), routeSaveV2: jest.fn(), routesLibrary: jest.fn(), routeGetV2: jest.fn(), routeRename: jest.fn() } as Record<string, jest.Mock>;
jest.mock("../src/data/api", () => ({
  siteFunction: (...a: unknown[]) => mockApi.siteFunction(...a), routeSaveV2: (...a: unknown[]) => mockApi.routeSaveV2(...a), routesLibrary: (...a: unknown[]) => mockApi.routesLibrary(...a),
  routeGetV2: (...a: unknown[]) => mockApi.routeGetV2(...a), routeRename: (...a: unknown[]) => mockApi.routeRename(...a),
  assertOwner: async (owner: string) => { if (owner !== mockOwner) throw new Error("AUTH_REQUIRED"); },
}));
let mockOwner = "o1";
jest.mock("../src/data/auth", () => ({ useOwner: () => mockOwner, useAuth: () => ({ owner: mockOwner }) }));
jest.mock("../src/lib/exportFile", () => ({ shareTextFile: jest.fn(async () => undefined) }));
const mockLocation = { granted: true, reads: 0, last: null as null | { coords: { latitude: number; longitude: number }; timestamp: number } };
jest.mock("expo-location", () => ({
  Accuracy: { High: 4 }, hasServicesEnabledAsync: async () => true,
  getForegroundPermissionsAsync: async () => ({ granted: mockLocation.granted, canAskAgain: false }),
  requestForegroundPermissionsAsync: async () => ({ granted: false, canAskAgain: false }),
  getCurrentPositionAsync: async () => { mockLocation.reads++; return { coords: { latitude: 48.58392, longitude: 7.74553, accuracy: 8 }, timestamp: 1 }; },
  getLastKnownPositionAsync: async () => mockLocation.last,
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
const { RoutePlannerScreen } = require("../src/screens/session/RoutePlannerScreen");
const { RouteDetailScreen, RoutesScreen, sendLibrary } = require("../src/screens/session/RoutesScreen");
const { DialogHost, resetDialogs } = require("../src/components/Dialog");
/* eslint-enable @typescript-eslint/no-require-imports */
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn() };
const page = (el: React.ReactElement) => <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}><SafeAreaProvider initialMetrics={metrics}><ToastProvider>{el}<DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>;
const wrap = (params?: { sport?: string }) => render(page(<RoutePlannerScreen navigation={nav} route={{ params }} />));

type Body = { profile: string; points?: number[][]; loop?: { start: number[]; distanceM: number; seed?: number }; prefer?: Record<string, boolean> };
const refuse = (status: number, code: string) => ({ status, body: { ok: false, code } });
const plan = (body: Body, over: Record<string, unknown> = {}) => ({ status: 200, body: {
  ok: true, provider: "openrouteservice", attribution: "© openrouteservice.org, © les contributeurs d’OpenStreetMap", profile: body.profile, profileNote: null,
  distanceM: body.loop ? 21400 + (body.loop.seed ?? 0) * 100 : 6200, durationS: 4320, ascentM: 240, descentM: 238,
  segs: [Array.from({ length: 40 }, (_, i) => [48.58 + i * 0.001, 7.74 + i * 0.001, 140 + i])],
  surface: [{ key: "asphalt", label: "Asphalte", share: 0.7 }, { key: "unknown", label: "Non renseigné", share: 0.3 }], waytype: null,
  warnings: ["Préférence « voies calmes » non prise en charge par le fournisseur pour ce profil : elle n’a pas été appliquée."],
  requested: { profile: body.profile, ...(body.loop ? { loop: { ...body.loop, seed: body.loop.seed ?? 0 } } : { points: body.points }), prefer: body.prefer ?? {} }, ...over,
} });
/** What the server answers to a computation; the probe sent when the screen opens (no position) is answered apart. */
let compute: (body: Body) => unknown = (body) => plan(body);
let probe: () => unknown = () => refuse(400, "BAD_REQUEST");
const computations = () => mockApi.siteFunction.mock.calls.map((c) => c[2] as Body).filter((b) => b.points || b.loop);
/* ---- The finger on the map ---- */
/** The box of the map before it is measured: 360 × 480. */
const W = 360;
const map = () => screen.UNSAFE_getByType(DrawMap).props as { vertices: { lat: number; lon: number }[]; selected: number | null; line: { lat: number; lon: number }[][]; view: { lat: number; lon: number; z: number } };
/** The sentences keep a non-breaking space before their unit: compared as plain ones. */
const flat = (id: string) => [screen.getByTestId(id).props.children].flat().join("").replace(/\s/g, " ");
const reading = () => screen.UNSAFE_getByProps({ testID: "draw-reading" }).findAll((n) => typeof n.type === "string" && (n.type as string) === "Text").map((n) => [n.props.children].flat().filter((c: unknown) => typeof c === "string").join("")).join(" ").replace(/\s/g, " ");
/** One route of this phone gives the map something to show, and a place to start from. */
const R1 = "11111111-1111-4111-8111-111111111111";
const withRoute = () => saveRouteOffline("o1", R1, { ...GpsNav.makeRoute([[{ lat: 48.58, lon: 7.74 }, { lat: 48.6, lon: 7.76 }]], { sport: "running", origin: "recorded" })!, name: "Tour du lac" });

beforeEach(async () => {
  _resetLibraryForTests();
  resetDialogs();
  keepDrawing("o1", null);
  mockOwner = "o1";
  await AsyncStorage.clear();
  Object.values(mockApi).forEach((m) => m.mockReset());
  nav.navigate.mockClear();
  Object.assign(mockLocation, { granted: true, reads: 0, last: null });
  compute = (body) => plan(body);
  probe = () => refuse(503, "ROUTING_NOT_CONFIGURED"); // the server of today
  mockApi.siteFunction.mockImplementation(async (_owner: string, name: string, body: Body) => {
    expect(name).toBe("route-plan");
    return body.points || body.loop ? compute(body) : probe();
  });
  mockApi.routesLibrary.mockResolvedValue({ routes: [], legacy: false });
});

test("SEA-30: a loop of three points with the finger, no coordinate typed, saved and read back as it was drawn", async () => {
  await withRoute();
  mockApi.routeSaveV2.mockRejectedValue(new Error("Network request failed"));
  wrap();
  await screen.findByTestId("draw-map-surface");
  expect(reading()).toBe("Touche la carte pour poser le départ.");
  expect(screen.getByTestId("draw-save").props.accessibilityState.disabled).toBe(true);
  expect(touch(80, 300)).toBe(true);
  expect(reading()).toBe("Touche la carte pour tracer la suite.");
  expect(touch(180, 120)).toBe(true);
  expect(reading()).toMatch(/^\d.* en ligne droite$/);
  expect(screen.queryByTestId("draw-close")).toBeNull();
  touch(280, 300);
  expect(map().vertices).toHaveLength(3);
  const open = map().line[0]!.length;
  // Touching the first point closes the loop.
  touch(82, 298);
  expect(map().vertices).toHaveLength(3);
  expect(map().line[0]).toHaveLength(open + 1);
  expect(map().line[0]![3]).toEqual(map().line[0]![0]);
  const line = map().line[0]!.map((p) => [p.lat, p.lon]);

  fireEvent.press(screen.getByTestId("draw-save"));
  expect((await screen.findByTestId("plan-name")).props.value).toMatch(/^Boucle [\d,]+\s?km$/);
  expect(flat("draw-straight")).toBe("Tracé en ligne droite : il ne suit pas les chemins.");
  fireEvent.changeText(screen.getByTestId("plan-name"), "Ma boucle");
  fireEvent.press(screen.getByTestId("gps-sport-trail"));
  fireEvent.press(screen.getByTestId("plan-save"));
  await waitFor(() => expect(nav.navigate).toHaveBeenCalledWith("Routes"));
  // No network: it waits on this phone, and it is already there for the list and for the outing.
  const [waiting] = await pendingLibraryRoutes("o1");
  expect(waiting).toMatchObject({ name: "Ma boucle", sport: "trail", origin: "planned", ascentM: null, durationS: 0 });
  const back = (await loadRouteForFollow("o1", waiting!.clientRouteId))!;
  expect(back.segs).toHaveLength(1);
  expect(back.segs[0]!.map((p) => [p.lat, p.lon])).toEqual(line);
  expect(back).toMatchObject({ name: "Ma boucle", sport: "trail", origin: "planned" });
  expect(mockApi.routeSaveV2).toHaveBeenCalledWith("o1", expect.objectContaining({ name: "Ma boucle", origin: "planned", track: GpsNav.encode(GpsNav.fit(back)) }));
  // The outing follows it: halfway along the first straight line, between two points that are far apart, the person is on the route.
  const course = GpsNav.course(back), [from, to] = back.segs[0]!;
  const half = { lat: (from!.lat + to!.lat) / 2, lon: (from!.lon + to!.lon) / 2, acc: 5, t: 1000 };
  const following = GpsNav.follow(course, GpsNav.startFollow(), half, { sport: "trail" });
  expect(following).toMatchObject({ joined: true, off: false });
  expect(following.offM).toBeLessThan(2);
  expect(GpsNav.follow(course, GpsNav.startFollow(), { ...half, lat: half.lat + 0.02 }, { sport: "trail" }).joined).toBe(false);
  expect(mockLocation.reads).toBe(0);
  expect(computations()).toEqual([]);
  // The list of my routes shows it, and its screen opens it.
  screen.unmount();
  const list = render(page(<RoutesScreen navigation={nav} />));
  expect(within(await screen.findByTestId(`waiting-${waiting!.clientRouteId}`)).getByText("Ma boucle")).toBeTruthy();
  list.unmount();
  render(page(<RouteDetailScreen navigation={nav} route={{ params: { id: waiting!.clientRouteId } }} />));
  expect((await screen.findByTestId("route-title")).props.children).toBe("Ma boucle");
});

test("SEA-30: the same loop without touching the map: coordinates, one of my points, « à 500 m »; the order changes, a point goes", async () => {
  await addPlace("o1", { name: "Fontaine du col", kind: "water", lat: 48.6, lon: 7.8 }, "pl-aaaaaaa1");
  wrap({ sport: "hiking" });
  fireEvent.press(await screen.findByTestId("draw-points"));
  expect(screen.getByText("Aucun point pour le moment.")).toBeTruthy();
  fireEvent.press(screen.getByTestId("point-add"));
  fireEvent.press(await screen.findByTestId("point-coords-open"));
  fireEvent.changeText(screen.getByTestId("point-coords"), "chez moi");
  fireEvent.press(screen.getByTestId("point-coords-use"));
  expect(await screen.findByTestId("point-error")).toBeTruthy();
  fireEvent.changeText(screen.getByTestId("point-coords"), "48.59, 7.77");
  fireEvent.press(screen.getByTestId("point-coords-use"));
  expect(within(await screen.findByTestId("draw-point-0")).getByText("Départ")).toBeTruthy();
  fireEvent.press(screen.getByTestId("point-add"));
  fireEvent.press(await screen.findByTestId("point-place-pl-aaaaaaa1"));
  const second = await screen.findByTestId("draw-point-1");
  expect(within(second).getByText("Fontaine du col")).toBeTruthy();
  expect(within(second).getByText(/^2,5\s?km$/)).toBeTruthy();
  expect(second.props.accessibilityLabel).toMatch(/^.+, Fontaine du col, à 2,5\s?km du précédent$/);
  fireEvent.press(screen.getByTestId("point-add"));
  fireEvent.changeText(await screen.findByTestId("beside-distance"), "5");
  fireEvent.press(screen.getByTestId("beside-add"));
  expect(await screen.findByText("Indique une distance de 10 m à 50 km.")).toBeTruthy();
  fireEvent.changeText(screen.getByTestId("beside-distance"), "500");
  fireEvent.press(screen.getByTestId("beside-s"));
  fireEvent.press(screen.getByTestId("beside-add"));
  expect(within(await screen.findByTestId("draw-point-2")).getByText(/^500\s?m$/)).toBeTruthy();
  fireEvent.press(screen.getByTestId("list-close"));
  expect(map().line[0]).toHaveLength(4);
  expect(flat("draw-total")).toMatch(/^\d.*, en ligne droite$/);
  expect(screen.getByLabelText(/^Carte de ton parcours : 3 points, /).props.accessibilityHint).toBe("Pour tracer sans toucher la carte, ouvre Points.");
  // The second becomes the first, then the last one goes: two points are a line again.
  fireEvent.press(screen.getByTestId("draw-point-1"));
  fireEvent.press(await screen.findByTestId("point-up"));
  expect(map().vertices[0]).toMatchObject({ lat: 48.6, lon: 7.8 });
  fireEvent.press(screen.getByTestId("sheet-close"));
  fireEvent.press(await screen.findByTestId("draw-point-2"));
  expect(screen.queryByTestId("point-down")).toBeNull();
  fireEvent.press(screen.getByTestId("point-remove"));
  await waitFor(() => expect(map().vertices).toHaveLength(2));
  expect(map().line[0]).toHaveLength(2);
  // Another place for the first one.
  fireEvent.press(screen.getByTestId("draw-point-0"));
  fireEvent.press(await screen.findByTestId("point-change"));
  fireEvent.press(await screen.findByTestId("point-here"));
  await waitFor(() => expect(map().vertices[0]).toMatchObject({ lat: 48.58392, lon: 7.74553, label: "Ma position" }));
  expect(mockLocation.reads).toBe(1);
  fireEvent.press(screen.getByTestId("draw-clear"));
  await waitFor(() => expect(map().vertices).toHaveLength(0));
});

test("every gesture is undone: a point moved with the finger, one removed, the loop, one of my points; the sides stay to the phone", async () => {
  await withRoute();
  await addPlace("o1", { name: "Fontaine du col", kind: "water", lat: 48.59, lon: 7.75 }, "pl-aaaaaaa1");
  wrap();
  await screen.findByTestId("draw-map-surface");
  expect(touch(10, 300)).toBe(false);
  expect(touch(W - 10, 300)).toBe(false);
  touch(80, 380);
  // The map is centred on the known route: my point is under its middle, and a touch near it takes its exact place and its name.
  touch(184, 244);
  expect(map().vertices[1]).toEqual({ lat: 48.59, lon: 7.75, label: "Fontaine du col" });
  touch(300, 380);
  const three = map().vertices;
  touch(300, 380);
  expect(map().selected).toBe(2);
  drag(300, 380, [[-10, -20], [-30, -60], [-40, -90]]);
  expect(map().vertices[2]!.lat).toBeGreaterThan(three[2]!.lat);
  expect(map().vertices.slice(0, 2)).toEqual(three.slice(0, 2));
  fireEvent.press(screen.getByTestId("draw-undo"));
  expect(map().vertices).toEqual(three);
  touch(300, 380);
  fireEvent.press(screen.getByLabelText("Retirer, Arrivée"));
  expect(map().vertices).toEqual(three.slice(0, 2));
  fireEvent.press(screen.getByTestId("draw-undo"));
  fireEvent.press(screen.getByTestId("draw-close"));
  expect(map().line[0]).toHaveLength(4);
  fireEvent.press(screen.getByTestId("draw-undo"));
  expect(map().line[0]).toHaveLength(3);
  // A drag from an empty place moves the map and places nothing.
  const { view } = map();
  drag(120, 100, [[20, 0], [60, 10]]);
  expect(map().vertices).toEqual(three);
  expect(map().view.lon).toBeLessThan(view.lon);
  [0, 1, 2].forEach(() => fireEvent.press(screen.getByTestId("draw-undo")));
  expect(map().vertices).toEqual([]);
  expect(screen.getByTestId("draw-undo").props.accessibilityState.disabled).toBe(true);
});

describe("two fingers never draw", () => {
  /** Three points, the second one chosen: under a finger it would follow it. */
  const chosen = async () => {
    await withRoute();
    wrap();
    await screen.findByTestId("draw-map-surface");
    touch(80, 380); touch(180, 200); touch(300, 380);
    touch(180, 200);
    expect(map().selected).toBe(1);
    return map().vertices;
  };
  const undo = () => fireEvent.press(screen.getByTestId("draw-undo"));

  test("a pinch that begins on the chosen point zooms and moves nothing; the finger that stays moves the map, not the point", async () => {
    const was = await chosen(), z = map().view.z;
    fingers([180, 200], [[[180, 200], [220, 200]], [[160, 200], [240, 200]], [[120, 200], [280, 200]], [[120, 200]], [[60, 260]], [[40, 300]]]);
    expect(map().vertices).toEqual(was);
    expect(map().view.z).toBe(z + 1);
    // Nothing to undo in that gesture: « Annuler » takes back the last point placed.
    undo();
    expect(map().vertices).toEqual(was.slice(0, 2));
  });

  test("the second finger comes while the point is being moved: the point goes back to its place, still chosen", async () => {
    const was = await chosen();
    fingers([180, 200], [[[180, 230]], [[180, 260]], [[180, 260], [220, 260]], [[150, 260], [260, 260]], [[150, 260]], [[150, 330]]]);
    expect(map().vertices).toEqual(was);
    expect(map().selected).toBe(1);
    undo();
    expect(map().vertices).toEqual(was.slice(0, 2));
  });

  test("two fingers laid down and lifted without moving: no point is born, none is chosen", async () => {
    const was = await chosen();
    fingers([120, 100], [[[120, 100], [200, 100]]]);
    fingers([120, 100], [[[120, 100], [200, 100]], [[120, 100]]]);
    expect(map().vertices).toEqual(was);
    fingers([80, 380], [[[80, 380], [200, 100]]]);
    expect(map().selected).toBe(1);
  });

  test("one finger afterwards works as before, and « Annuler » puts the moved point back where it was", async () => {
    const was = await chosen();
    fingers([180, 200], [[[180, 200], [220, 200]]]);
    drag(180, 200, [[0, 20], [0, 60]]);
    expect(map().vertices[1]!.lat).toBeLessThan(was[1]!.lat);
    undo();
    expect(map().vertices).toEqual(was);
  });
});

test("zooming in between two distant points never makes the line disappear", async () => {
  await withRoute();
  wrap();
  await screen.findByTestId("draw-map-surface");
  touch(40, 240); touch(320, 240);
  const line = () => screen.UNSAFE_root.findAll((n) => (n.type as { displayName?: string })?.displayName === "Polyline" && n.props.strokeWidth === 5).length;
  expect(line()).toBe(1);
  const z = map().view.z;
  while (!screen.getByTestId("draw-map-zoom-in").props.accessibilityState?.disabled) { fireEvent.press(screen.getByTestId("draw-map-zoom-in")); expect(line()).toBe(1); }
  expect(map().view.z).toBeGreaterThanOrEqual(z + 3);
});

test("nothing to look at yet: « Où commence ton parcours ? » first, then the map around the answer; no position is asked before a touch", async () => {
  wrap();
  expect(await screen.findByText("Où commence ton parcours ?")).toBeTruthy();
  expect(screen.queryByTestId("draw-map")).toBeNull();
  expect(mockLocation.reads).toBe(0);
  expect(mockApi.routesLibrary).not.toHaveBeenCalled();
  fireEvent.press(screen.getByTestId("planner-import"));
  expect(nav.navigate).toHaveBeenCalledWith("Routes", { importGpx: true });
  fireEvent.press(screen.getByTestId("point-here"));
  await screen.findByTestId("draw-map-surface");
  expect(mockLocation.reads).toBe(1);
  expect(map().vertices).toEqual([{ lat: 48.58392, lon: 7.74553, label: "Ma position" }]);
  expect(map().view).toMatchObject({ lat: expect.closeTo(48.58392, 3), lon: expect.closeTo(7.74553, 3) });
  // One question to the server, without any position, as before.
  expect(mockApi.siteFunction).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId("planner-question")).toBeNull();
});

test("the words of the screen: 45 at most with a loop drawn, one filled button", async () => {
  await withRoute();
  wrap();
  await screen.findByTestId("draw-map-surface");
  touch(80, 300); touch(180, 120); touch(280, 300);
  const said = screen.UNSAFE_root.findAll((n) => typeof n.type === "string" && (n.type as string) === "Text").map((n) => [n.props.children].flat().filter((c: unknown) => typeof c === "string").join("")).join(" ");
  expect(`Créer un parcours ${said}`.split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(45);
});

test("without a map background, one short sentence says it; with one, nothing more is said", async () => {
  await withRoute();
  const bare = wrap();
  await screen.findByTestId("draw-map-surface");
  expect(flat("draw-no-ground")).toBe("Sans fond de carte : place tes points à l’œil.");
  touch(80, 300); touch(180, 120); touch(280, 300);
  expect(screen.getByTestId("draw-no-ground")).toBeTruthy();
  bare.unmount();
  const configured = jest.spyOn(tiles, "tilesConfigured").mockReturnValue(true);
  try {
    const off = wrap(); // a provider in the build, and the person has not turned the background on
    await screen.findByTestId("draw-map-surface");
    expect(screen.getByTestId("draw-no-ground")).toBeTruthy();
    off.unmount();
    await saveBasemap(true);
    wrap();
    await screen.findByTestId("draw-map-surface");
    expect(screen.queryByTestId("draw-no-ground")).toBeNull();
  } finally { configured.mockRestore(); }
});

test("another account while the screen is open: nothing of the first drawing stays, and it is found again by its owner", async () => {
  await withRoute();
  await addPlace("o2", { name: "Atelier", kind: "bike_repair", lat: 45, lon: 5 }, "pl-bbbbbbb2");
  const el = () => page(<RoutePlannerScreen navigation={nav} route={{}} />);
  const view = render(el());
  await screen.findByTestId("draw-map-surface");
  touch(80, 300); touch(180, 120);
  expect(map().vertices).toHaveLength(2);
  mockOwner = "o2";
  view.rerender(el());
  await waitFor(() => expect(screen.queryByTestId("draw-map-surface")).toBeTruthy());
  expect(map().vertices).toEqual([]);
  expect(map().view.lat).toBeCloseTo(45, 1);
  expect(JSON.stringify(screen.UNSAFE_getByType(DrawMap).props.others)).toBe("[]");
  // The second account drew nothing: the first one finds its two points again.
  mockOwner = "o1";
  view.rerender(el());
  await waitFor(() => expect(map().vertices).toHaveLength(2));
  view.unmount();
});

test("leaving by mistake loses nothing: the drawing is there when the screen opens again, and gone once saved", async () => {
  await withRoute();
  mockApi.routeSaveV2.mockResolvedValue({ id: "22222222-2222-4222-8222-222222222222", created: true, legacy: false });
  const first = wrap();
  await screen.findByTestId("draw-map-surface");
  touch(80, 300); touch(180, 120);
  const two = map().vertices;
  first.unmount();
  const second = wrap();
  await screen.findByTestId("draw-map-surface");
  expect(map().vertices).toEqual(two);
  fireEvent.press(screen.getByTestId("draw-save"));
  fireEvent.press(await screen.findByTestId("plan-save"));
  await waitFor(() => expect(nav.navigate).toHaveBeenCalledWith("Routes"));
  second.unmount();
  wrap();
  await screen.findByTestId("draw-map-surface");
  expect(map().vertices).toEqual([]);
});

describe("left while the route is being sent", () => {
  const ID = "22222222-2222-4222-8222-222222222222";
  /** Three points, « Enregistrer », and the screen is closed before the server answers. */
  const leaveWhileSending = async () => {
    await withRoute();
    const answer: { ok(): void; lost(): void } = { ok: () => {}, lost: () => {} };
    mockApi.routeSaveV2.mockImplementationOnce(() => new Promise((resolve, reject) => {
      answer.ok = () => resolve({ id: ID, created: true, legacy: false });
      answer.lost = () => reject(new Error("Network request failed"));
    }));
    const app = (open: boolean) => page(open ? <RoutePlannerScreen navigation={nav} route={{}} /> : <></>);
    const view = render(app(true));
    await screen.findByTestId("draw-map-surface");
    touch(80, 300); touch(180, 120); touch(280, 300);
    fireEvent.press(screen.getByTestId("draw-save"));
    fireEvent.press(await screen.findByTestId("plan-save"));
    await waitFor(() => expect(mockApi.routeSaveV2).toHaveBeenCalledTimes(1));
    view.rerender(app(false));
    return { answer, reopen: async () => { view.rerender(app(true)); await screen.findByTestId("draw-map-surface"); }, view };
  };
  const settle = (f: () => void) => act(async () => { f(); await new Promise((r) => setTimeout(r, 0)); });

  test("the drawing is gone: coming back cannot save the same route twice, and what happened is said", async () => {
    const { answer, reopen } = await leaveWhileSending();
    await settle(answer.ok);
    expect(await screen.findByText(/Parcours enregistré/)).toBeTruthy();
    expect(nav.navigate).not.toHaveBeenCalled();
    await reopen();
    expect(map().vertices).toEqual([]);
    expect(await pendingLibraryRoutes("o1")).toEqual([]);
  });

  test("opened again before the answer, the screen is already empty, and what is drawn there is not taken away by the answer", async () => {
    const { answer, reopen } = await leaveWhileSending();
    await reopen();
    expect(map().vertices).toEqual([]);
    touch(120, 200);
    await settle(answer.ok);
    expect(map().vertices).toHaveLength(1);
    expect(keptDrawing("o1").points).toHaveLength(1);
  });

  test("the answer is lost: the route waits on the phone and leaves again under the same id", async () => {
    const { answer, reopen } = await leaveWhileSending();
    await settle(answer.lost);
    const [waiting] = await pendingLibraryRoutes("o1");
    expect(waiting).toBeTruthy();
    await reopen();
    expect(map().vertices).toEqual([]);
    mockApi.routeSaveV2.mockResolvedValue({ id: ID, created: false, legacy: false });
    await act(async () => { await sendLibrary("o1"); });
    expect(mockApi.routeSaveV2.mock.calls.map((c) => c[1].clientRouteId)).toEqual([waiting!.clientRouteId, waiting!.clientRouteId]);
    expect(await pendingLibraryRoutes("o1")).toEqual([]);
  });

  test("another account is there when the answer comes: it reads nothing, and its own drawing stays", async () => {
    const { answer } = await leaveWhileSending();
    mockOwner = "o2";
    keepDrawing("o2", { points: [{ lat: 45, lon: 5 }], closed: false, selected: null, before: [] });
    await settle(answer.ok);
    expect(screen.queryByText(/Parcours enregistré/)).toBeNull();
    expect(keptDrawing("o2").points).toHaveLength(1);
    expect(keptDrawing("o1").points).toEqual([]);
    keepDrawing("o2", null);
  });

  test("the phone itself refuses the route: the drawing is kept, and the reason is said", async () => {
    await withRoute();
    const app = (open: boolean) => page(open ? <RoutePlannerScreen navigation={nav} route={{}} /> : <></>);
    const view = render(app(true));
    await screen.findByTestId("draw-map-surface");
    touch(80, 300); touch(180, 120);
    fireEvent.press(screen.getByTestId("draw-save"));
    await screen.findByTestId("plan-save");
    let refuseWrite: () => void = () => {};
    const real = AsyncStorage.setItem;
    const write = jest.fn(() => new Promise<void>((_, reject) => { refuseWrite = () => reject(new Error("QuotaExceeded")); }));
    AsyncStorage.setItem = write;
    try {
      fireEvent.press(screen.getByTestId("plan-save"));
      await waitFor(() => expect(write).toHaveBeenCalled());
      view.rerender(app(false));
      await settle(refuseWrite);
    } finally { AsyncStorage.setItem = real; }
    expect(await screen.findByText("Parcours non enregistré")).toBeTruthy();
    view.rerender(app(true));
    await screen.findByTestId("draw-map-surface");
    expect(map().vertices).toHaveLength(2);
    expect(mockApi.routeSaveV2).not.toHaveBeenCalled();
  });
});

/* ---- A server with a routing service ---- */
const typedPoint = async (text: string) => {
  if (screen.queryByTestId("planner-question")) {
    if (!screen.queryByTestId("point-coords")) fireEvent.press(screen.getByTestId("point-coords-open"));
  } else {
    if (!screen.queryByTestId("point-add")) fireEvent.press(await screen.findByTestId("draw-points"));
    fireEvent.press(await screen.findByTestId("point-add"));
    fireEvent.press(await screen.findByTestId("point-coords-open"));
  }
  fireEvent.changeText(screen.getByTestId("point-coords"), text);
  fireEvent.press(screen.getByTestId("point-coords-use"));
  await waitFor(() => expect(screen.queryByTestId("point-coords")).toBeNull());
};
const openPaths = async (...points: string[]) => {
  await waitFor(() => expect(screen.queryByTestId("planner-question")).toBeTruthy());
  for (const p of points) await typedPoint(p);
  if (!screen.queryByTestId("point-add")) fireEvent.press(screen.getByTestId("draw-points"));
  fireEvent.press(await screen.findByTestId("draw-paths"));
  await screen.findByTestId("planner-compute");
};

test("no routing service on the server (today): nothing is promised, the drawing works all the same", async () => {
  wrap();
  await waitFor(() => expect(screen.queryByTestId("planner-question")).toBeTruthy());
  await typedPoint("48.58, 7.74");
  await typedPoint("48.6, 7.8");
  await waitFor(() => expect(mockApi.siteFunction).toHaveBeenCalledTimes(1));
  expect(screen.queryByTestId("draw-paths")).toBeNull();
  expect(screen.getByTestId("draw-save").props.accessibilityState.disabled).toBe(false);
});

test("along the paths: the points of the map or of the list, a profile proposed for the sport; the request follows them", async () => {
  probe = () => refuse(400, "BAD_REQUEST");
  await addPlace("o1", { name: "Fontaine du col", kind: "water", lat: 48.6, lon: 7.8 }, "pl-aaaaaaa1");
  mockLocation.last = null;
  wrap({ sport: "hiking" });
  fireEvent.press(await screen.findByTestId("draw-points"));
  fireEvent.press(screen.getByTestId("point-add"));
  fireEvent.press(await screen.findByTestId("point-here"));
  await screen.findByTestId("draw-point-0");
  fireEvent.press(await screen.findByTestId("draw-paths"));
  expect(await screen.findByText("Profil (proposé pour randonnée)")).toBeTruthy();
  expect(screen.getByTestId("profile-hike").props.accessibilityState.selected).toBe(true);
  // One point: the sentence says what is missing, and asks nothing of the server.
  fireEvent.press(screen.getByTestId("planner-compute"));
  expect(await screen.findByText("Il faut un départ et une arrivée.")).toBeTruthy();
  expect(screen.getByText(/Recherche d’adresse non disponible : choisis un point enregistré ou saisis des coordonnées/)).toBeTruthy();
  expect(computations()).toHaveLength(0);
  fireEvent.press(screen.getByTestId("sheet-close"));
  await typedPoint("48.59, 7.77");
  fireEvent.press(await screen.findByTestId("point-add"));
  fireEvent.press(await screen.findByTestId("point-place-pl-aaaaaaa1"));
  await screen.findByTestId("draw-point-2");
  fireEvent.press(screen.getByTestId("draw-paths"));
  fireEvent.press(await screen.findByTestId("profile-walk"));
  fireEvent.press(screen.getByTestId("planner-compute"));
  await waitFor(() => expect(reading()).toMatch(/suit les chemins$/));
  expect(computations()).toEqual([{ profile: "walk", points: [[48.58392, 7.74553], [48.59, 7.77], [48.6, 7.8]] }]);
  expect(map().line[0]).toHaveLength(40);
  // Undo gives the straight line back, with its points.
  fireEvent.press(screen.getByTestId("draw-undo"));
  expect(reading()).toMatch(/en ligne droite$/);
  expect(map().vertices).toHaveLength(3);
});

test("my position refused: the reason is said and the coordinates remain; a route's end can be a point", async () => {
  mockLocation.granted = false;
  await addPlace("o1", { name: "Fontaine du col", kind: "water", lat: 48.6, lon: 7.8 }, "pl-aaaaaaa1");
  mockApi.routesLibrary.mockResolvedValue({ legacy: false, routes: [{ id: R1, sport: "running", startedAt: "2026-11-02T08:00:00Z", distanceM: 5300, durationS: 1800, ascentM: 42, points: 60, name: "Tour du lac", origin: "recorded", summary: null }] });
  mockApi.routeGetV2.mockResolvedValue({ id: R1, sport: "running", legacy: false, track: { v: 1, t0: 0, segs: [[[4858000, 774000, 0, null], [4859000, 775000, 0, null], [4860000, 776000, 0, null]]] } });
  wrap();
  fireEvent.press(await screen.findByTestId("draw-points"));
  fireEvent.press(screen.getByTestId("point-add"));
  fireEvent.press(await screen.findByTestId("point-here"));
  // Jest runs as iOS: the iPhone path is named (C2); Android keeps « dans les réglages d’Android » (LOCATE_FAILURES, places.ts).
  expect(await screen.findByText(/La localisation est refusée pour TITAN\. Ouvre Réglages › TITAN › Position/)).toBeTruthy();
  fireEvent.press(await screen.findByTestId(`point-route-${R1}`));
  fireEvent.press(await screen.findByTestId(`point-route-end-${R1}`));
  await waitFor(() => expect(map().vertices).toEqual([{ lat: 48.6, lon: 7.76, label: "Arrivée de « Tour du lac »" }]));
});

test.each([
  ["NO_ROUTE", 422, "Aucun itinéraire trouvé", false],
  ["RATE_LIMITED", 429, "Trop de calculs", true],
  ["QUOTA_EXCEEDED", 503, "Quota atteint", false],
  ["UPSTREAM_UNAVAILABLE", 502, "Service d’itinéraire indisponible", true],
  ["AUTH_REQUIRED", 401, "Session expirée", false],
  ["BAD_REQUEST", 400, "Demande refusée", false],
])("a failed computation is explained and the form stays: %s", async (code, status, title, retry) => {
  probe = () => refuse(400, "BAD_REQUEST");
  compute = () => refuse(status as number, code as string);
  wrap();
  await openPaths("48.58, 7.74", "48.6, 7.8");
  fireEvent.press(screen.getByTestId("planner-compute"));
  expect(await screen.findByTestId(`planner-state-${code}`)).toBeTruthy();
  expect(screen.getByText(title as string)).toBeTruthy();
  expect(reading()).toMatch(/en ligne droite$/);
  expect(screen.getByTestId("planner-compute").props.accessibilityLabel).toBe(retry ? "Réessayer" : "Calculer l’itinéraire");
  expect(screen.getByTestId("planner-compute").props.accessibilityState.busy).toBe(false);
});

test("no network, an unreadable answer, then a retry that works; a service found missing at computation is no longer offered", async () => {
  probe = () => refuse(400, "BAD_REQUEST");
  compute = () => { throw new TypeError("Network request failed"); };
  const first = wrap();
  await openPaths("48.58, 7.74", "48.6, 7.8");
  fireEvent.press(screen.getByTestId("planner-compute"));
  expect(await screen.findByTestId("planner-state-OFFLINE")).toBeTruthy();
  expect(screen.getByText("Le calcul d’itinéraire demande une connexion. Tes parcours enregistrés restent utilisables.")).toBeTruthy();
  compute = () => ({ status: 200, body: { ok: true, segs: [] } });
  fireEvent.press(screen.getByTestId("planner-compute"));
  expect(await screen.findByTestId("planner-state-UNKNOWN")).toBeTruthy();
  compute = (body) => plan(body);
  fireEvent.press(screen.getByTestId("planner-compute"));
  await waitFor(() => expect(reading()).toMatch(/suit les chemins$/));
  first.unmount();

  keepDrawing("o1", null);
  compute = () => ({ status: 404, body: null });
  wrap();
  await openPaths("48.58, 7.74", "48.6, 7.8");
  fireEvent.press(screen.getByTestId("planner-compute"));
  expect(await screen.findByTestId("planner-state-ROUTING_NOT_CONFIGURED")).toBeTruthy();
  fireEvent.press(screen.getByTestId("sheet-close"));
  await screen.findByTestId("draw-point-0");
  expect(screen.queryByTestId("draw-paths")).toBeNull();
});

test("loop: asked against obtained, the provider's time named as such, shares as bars, warnings; another proposal changes the seed", async () => {
  probe = () => refuse(400, "BAD_REQUEST");
  wrap({ sport: "cycling" });
  await openPaths("48.58391, 7.74553");
  fireEvent.press(screen.getByText("Boucle"));
  fireEvent.changeText(screen.getByTestId("loop-distance"), "20");
  fireEvent.press(screen.getByTestId("loop-flat"));
  fireEvent.press(screen.getByTestId("loop-quiet"));
  fireEvent.press(screen.getByTestId("planner-compute"));
  await waitFor(() => expect(reading()).toMatch(/suit les chemins$/));
  expect(computations()).toEqual([{ profile: "bike", loop: { start: [48.58391, 7.74553], distanceM: 20000 }, prefer: { flat: true, quiet: true } }]);
  fireEvent.press(screen.getByTestId("draw-save"));
  expect(await screen.findByTestId("plan-result")).toBeTruthy();
  expect(flat("plan-loop")).toBe("Distance demandée : 20,0 km, obtenue : 21,4 km (+7 %)");
  expect(flat("plan-relief")).toBe("Tu as demandé plutôt plat. D+ obtenu : 240 m (préférence, pas garantie)");
  expect(flat("plan-duration")).toBe("Durée estimée par le fournisseur : 1 h 12. C’est son calcul, pas ton allure.");
  expect(screen.getByText(/^240/)).toBeTruthy();
  expect(screen.getByText("D+, D− 238 m")).toBeTruthy();
  expect(screen.getByLabelText("Revêtement : Asphalte 70 %, Non renseigné 30 %")).toBeTruthy();
  expect(screen.getByText("Type de voie : donnée non fournie")).toBeTruthy();
  expect(screen.getByText(/Préférence « voies calmes » non prise en charge/)).toBeTruthy();
  expect(flat("plan-attribution")).toBe("Calculé par openrouteservice, © openrouteservice.org, © les contributeurs d’OpenStreetMap");
  expect(screen.getByText(/Itinéraire indicatif : TITAN ne connaît ni l’état des chemins/)).toBeTruthy();
  fireEvent.press(screen.getByTestId("plan-another"));
  await waitFor(() => expect(computations()).toHaveLength(2));
  expect(computations()[1]!.loop).toEqual({ start: [48.58391, 7.74553], distanceM: 20000, seed: 1 });
  await waitFor(() => expect(screen.queryByTestId("plan-loop")).toBeNull());
  fireEvent.press(screen.getByTestId("draw-save"));
  await screen.findByTestId("plan-loop");
  expect(flat("plan-loop")).toBe("Distance demandée : 20,0 km, obtenue : 21,5 km (+8 %)");
  // « Modifier » comes back to the form with what was typed.
  fireEvent.press(screen.getByTestId("plan-edit"));
  expect((await screen.findByTestId("loop-distance")).props.value).toBe("20");
});

test("a drag given up by a second finger gives the proposal back too: its points did not change", async () => {
  probe = () => refuse(400, "BAD_REQUEST");
  wrap();
  await openPaths("48.58, 7.74", "48.60, 7.76");
  fireEvent.press(screen.getByTestId("planner-compute"));
  await waitFor(() => expect(map().line[0]).toHaveLength(40));
  const { x, y } = toScreen(map().vertices[1]!, map().view as MapView, W, 480), at: [number, number] = [Math.round(x), Math.round(y)];
  touch(...at);
  expect(map().selected).toBe(1);
  fingers(at, [[[at[0], at[1] + 40]], [[at[0], at[1] + 40], [at[0] + 40, at[1]]]]);
  expect(map().line[0]).toHaveLength(40);
  drag(...at, [[0, 20], [0, 40]]);
  expect(map().line[0]).toHaveLength(2);
});

test("a missing duration or surface is said as missing; the provider's note about the profile is shown", async () => {
  probe = () => refuse(400, "BAD_REQUEST");
  compute = (body) => plan(body, { durationS: null, ascentM: null, descentM: null, surface: null, profileNote: "Le fournisseur n’a pas de profil course à pied : calcul avec le profil marche, sans durée estimée.", warnings: [] });
  wrap({ sport: "running" });
  await openPaths("48.58, 7.74", "48.6, 7.8");
  fireEvent.press(screen.getByTestId("planner-compute"));
  await waitFor(() => expect(reading()).toMatch(/suit les chemins$/));
  fireEvent.press(screen.getByTestId("draw-save"));
  await screen.findByTestId("plan-duration");
  expect(flat("plan-duration")).toBe("Durée : non fournie par le fournisseur pour ce profil.");
  expect(screen.getByText("Revêtement : donnée non fournie")).toBeTruthy();
  expect(screen.getByText("D+ non fourni")).toBeTruthy();
  expect(flat("plan-profile-note")).toMatch(/sans durée estimée/);
  expect(screen.queryByTestId("plan-loop")).toBeNull();
  expect(screen.queryByTestId("plan-another")).toBeNull();
});

test("the result is saved as a planned route (name, sport, origin) through the offline-first path, or followed at once from the phone", async () => {
  probe = () => refuse(400, "BAD_REQUEST");
  mockApi.routeSaveV2.mockResolvedValue({ id: "22222222-2222-4222-8222-222222222222", created: true, legacy: false });
  const first = wrap({ sport: "gravel" });
  await openPaths("48.58, 7.74", "48.6, 7.8");
  fireEvent.press(screen.getByTestId("planner-compute"));
  await waitFor(() => expect(reading()).toMatch(/suit les chemins$/));
  fireEvent.press(screen.getByTestId("draw-save"));
  expect((await screen.findByTestId("plan-name")).props.value).toMatch(/^Itinéraire 6[,.]2\s?km, Gravel$/);
  fireEvent.changeText(screen.getByTestId("plan-name"), "Boucle du canal");
  fireEvent.press(screen.getByTestId("plan-save"));
  await waitFor(() => expect(mockApi.routeSaveV2).toHaveBeenCalledWith("o1", expect.objectContaining({ name: "Boucle du canal", sport: "gravel", origin: "planned", durationS: 0, ascentM: 39, track: expect.objectContaining({ v: 1 }) })));
  await waitFor(() => expect(nav.navigate).toHaveBeenCalledWith("Routes"));
  expect((await listOfflineRoutes("o1")).map((m) => m.id)).toEqual(["22222222-2222-4222-8222-222222222222"]);
  expect(await pendingLibraryRoutes("o1")).toEqual([]);
  first.unmount();

  mockApi.routeSaveV2.mockClear();
  await AsyncStorage.clear();
  wrap({ sport: "gravel" });
  await openPaths("48.58, 7.74", "48.6, 7.8");
  fireEvent.press(screen.getByTestId("planner-compute"));
  await waitFor(() => expect(reading()).toMatch(/suit les chemins$/));
  fireEvent.press(screen.getByTestId("draw-save"));
  fireEvent.press(await screen.findByTestId("plan-follow"));
  await waitFor(() => expect(nav.navigate).toHaveBeenCalledWith("GpsRecord", { sport: "gravel", follow: expect.any(String) }));
  const id = (nav.navigate.mock.calls.find((c) => c[0] === "GpsRecord")![1] as { follow: string }).follow;
  expect(await loadRouteForFollow("o1", id)).toMatchObject({ origin: "planned", sport: "gravel", points: 40 });
  expect(mockApi.routeSaveV2).not.toHaveBeenCalled();
});
