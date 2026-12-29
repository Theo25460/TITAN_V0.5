/* Route library: outbox that never duplicates and never blocks, list and detail screens (tile-less map, GPX export, deletion), private by design. */
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { buildPending, discardPendingRoute, flushRoutes, newRouteId, pendingLinks, pendingRoutes, queueRoute, queueRouteLink, _resetForTests } from "../src/lib/routeSync";
import { addFix, emptyTrack, type Fix, type Track } from "../src/lib/gpsTrack";

const T0 = Date.UTC(2026, 10, 2, 8, 0, 0);
const track = (n: number): Track => {
  let t = emptyTrack();
  for (let i = 0; i < n; i++) t = addFix(t, { lat: 48.85 + i * 0.000045, lon: 2.35 + i * 0.00002, alt: 100 + i * 0.4, altAcc: 5, acc: 5, t: T0 + i * 1000 } as Fix);
  return t;
};
const mk = (id?: string) => buildPending({ track: track(60), sport: "running", startedAt: T0, distanceKm: 0.3, activeSeconds: 59, ascent: 12, id })!;

beforeEach(() => { _resetForTests(); mockShare.mockClear(); });

test("a finished recording becomes one pending route with a stable id; ids look like the server expects", () => {
  const p = mk("route-test-0001");
  expect(p).toMatchObject({ clientRouteId: "route-test-0001", sport: "running", distanceM: 300, durationS: 59, ascentM: 12, attempts: 0 });
  expect(p.track.segs[0]).toHaveLength(60);
  expect(newRouteId()).toMatch(/^[A-Za-z0-9_.:-]{8,64}$/);
  expect(buildPending({ track: track(1), sport: "running", startedAt: T0, distanceKm: 0, activeSeconds: 0, ascent: null })).toBeNull();
});

test("the outbox sends oldest first, once, and keeps what failed; queueing the same id twice keeps one", async () => {
  await queueRoute("o1", mk("route-aaaa-0001"));
  await queueRoute("o1", mk("route-aaaa-0001"));
  await queueRoute("o1", mk("route-aaaa-0002"));
  expect(await pendingRoutes("o1")).toHaveLength(2);
  const sent: string[] = [];
  const save = jest.fn(async (r: { clientRouteId: string }) => {
    if (r.clientRouteId.endsWith("0002")) throw new Error("network");
    sent.push(r.clientRouteId);
  });
  expect(await flushRoutes("o1", save)).toEqual({ sent: 1, left: 1 });
  expect(sent).toEqual(["route-aaaa-0001"]);
  save.mockResolvedValue(undefined);
  expect(await flushRoutes("o1", save)).toEqual({ sent: 1, left: 0 });
  expect(await flushRoutes("o1", save)).toEqual({ sent: 0, left: 0 });
});

test("outboxes are per account; two flushes at once send once; a refused route stays recoverable after five tries", async () => {
  await queueRoute("a", mk("route-aaaa-0003"));
  expect(await pendingRoutes("b")).toHaveLength(0);
  let calls = 0;
  const slow = async () => { calls++; await new Promise((r) => setTimeout(r, 20)); };
  const [x, y] = await Promise.all([flushRoutes("a", slow), flushRoutes("a", slow)]);
  expect(calls).toBe(1);
  expect(x.sent + y.sent).toBe(1);
  await queueRoute("a", mk("route-aaaa-0004"));
  const refused = async () => { throw new Error("TRACK_TOO_LARGE"); };
  for (let i = 0; i < 4; i++) expect((await flushRoutes("a", refused)).left).toBe(1);
  expect((await flushRoutes("a", refused)).left).toBe(1);
});

test("a route association is idempotent and sent after the route itself", async () => {
  await queueRoute("l1", mk("route-link-0001"));
  await queueRouteLink("l1", "route-link-0001", "evt-session-0001");
  await queueRouteLink("l1", "route-link-0001", "evt-session-0001");
  expect(await pendingLinks("l1")).toEqual([{ clientRouteId: "route-link-0001", eventId: "evt-session-0001", attempts: 0 }]);
  const order: string[] = [];
  const save = async (r: { clientRouteId: string }) => void order.push(`save:${r.clientRouteId}`);
  const link = async (c: string, e: string) => void order.push(`link:${c}:${e}`);
  await flushRoutes("l1", save, link);
  expect(order).toEqual(["save:route-link-0001", "link:route-link-0001:evt-session-0001"]);
  expect(await pendingLinks("l1")).toEqual([]);
});

test("a link waits while its route is still waiting and remains recoverable after any refusal", async () => {
  await queueRoute("l2", mk("route-link-0002"));
  await queueRouteLink("l2", "route-link-0002", "evt-session-0003");
  const link = jest.fn(async () => undefined);
  await flushRoutes("l2", async () => { throw new Error("network"); }, link);
  expect(link).not.toHaveBeenCalled();
  expect((await pendingLinks("l2")).length).toBe(1);
  await flushRoutes("l2", async () => undefined, async () => { throw new Error("network"); });
  expect((await pendingLinks("l2"))[0]!.attempts).toBe(1);
  await flushRoutes("l2", async () => undefined, async () => { throw new Error("ROUTE_ALREADY_LINKED"); });
  expect(await pendingLinks("l2")).toEqual([expect.objectContaining({ eventId: "evt-session-0003", attempts: 2 })]);
});

/* ---- screens ---- */
const mockApi = { routesLibrary: jest.fn(), routeGetV2: jest.fn(), routeDelete: jest.fn(), routeSaveV2: jest.fn(), routeRename: jest.fn() } as Record<string, jest.Mock>;
const mockShare = jest.fn(async (..._a: unknown[]) => undefined);
jest.mock("../src/data/api", () => ({
  routesLibrary: (...a: unknown[]) => mockApi.routesLibrary(...a), routeGetV2: (...a: unknown[]) => mockApi.routeGetV2(...a), routeDelete: (...a: unknown[]) => mockApi.routeDelete(...a),
  routeSaveV2: (...a: unknown[]) => mockApi.routeSaveV2(...a), routeRename: (...a: unknown[]) => mockApi.routeRename(...a),
  // N4: this server does not have the function yet, the phone cuts the shared trace itself.
  routeShared: async () => null, cleDeCoupe: async () => "0b9d2f4e-51c6-4c7a-8a3d-6f20e4b7c915",
}));
jest.mock("../src/data/auth", () => ({ useOwner: () => "o1", useAuth: () => ({ owner: "o1" }) }));
jest.mock("../src/lib/exportFile", () => ({ shareTextFile: (...a: unknown[]) => mockShare(...a) }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
const { RoutesScreen, RouteDetailScreen } = require("../src/screens/session/RoutesScreen");
const { DialogHost } = require("../src/components/Dialog");
const { encodeTrack } = require("../src/lib/gpsTrack");
/* eslint-enable @typescript-eslint/no-require-imports */
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn() };
const wrap = (ui: React.ReactElement) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}><SafeAreaProvider initialMetrics={metrics}><ToastProvider>{ui}</ToastProvider></SafeAreaProvider></QueryClientProvider>);
const meta = { id: "r-1", sport: "running", startedAt: new Date(T0).toISOString(), distanceM: 5300, durationS: 1800, ascentM: 42, points: 60, name: null, origin: "recorded", summary: null };
const library = (routes: unknown[], legacy = false) => ({ routes, legacy });
/** A server route id (the server's ids are UUIDs; any other id is one made on the phone). */
const R1 = "11111111-1111-4111-8111-111111111111";

test("library: lists the athlete's routes, opens one, says clearly that nothing is shared", async () => {
  mockApi.routesLibrary.mockResolvedValue(library([meta]));
  wrap(<RoutesScreen navigation={nav} />);
  expect(await screen.findByText(/jamais partagées ni publiées/)).toBeTruthy();
  fireEvent.press(await screen.findByTestId("route-r-1"));
  expect(nav.navigate).toHaveBeenCalledWith("Route", { id: "r-1" });
});

test("library: empty state invites to record; a pending upload is announced", async () => {
  mockApi.routesLibrary.mockResolvedValue(library([]));
  await queueRoute("o1", mk("route-aaaa-0009"));
  wrap(<RoutesScreen navigation={nav} />);
  expect(await screen.findByText(/1 parcours en attente d’envoi/)).toBeTruthy();
});

test("library: an unsent trace remains exportable while the server is unavailable", async () => {
  mockShare.mockClear();
  mockApi.routesLibrary.mockRejectedValue(new Error("offline"));
  await queueRoute("o1", mk("route-offline-0001"));
  wrap(<RoutesScreen navigation={nav} />);
  fireEvent.press(await screen.findByTestId("pending-export-route-offline-0001"));
  await waitFor(() => expect(mockShare).toHaveBeenCalledWith(expect.stringMatching(/\.gpx$/), expect.stringContaining("<trkpt"), "application/gpx+xml"));
});

test("the athlete can remove a route waiting on the phone; its session link goes with it, the others stay", async () => {
  await queueRoute("o-discard", mk("route-keep-0001"));
  await queueRoute("o-discard", mk("route-drop-0001"));
  await queueRouteLink("o-discard", "route-drop-0001", "evt-drop");
  await queueRouteLink("o-discard", "route-keep-0001", "evt-keep");
  expect(await discardPendingRoute("o-discard", "route-drop-0001")).toBe(true);
  expect((await pendingRoutes("o-discard")).map((r) => r.clientRouteId)).toEqual(["route-keep-0001"]);
  expect((await pendingLinks("o-discard")).map((l) => l.clientRouteId)).toEqual(["route-keep-0001"]);
  expect(await discardPendingRoute("o-discard", "route-drop-0001")).toBe(false);
  // Another account's outbox is untouched.
  await queueRoute("o-other", mk("route-drop-0001"));
  expect(await discardPendingRoute("o-discard", "route-drop-0001")).toBe(false);
  expect(await pendingRoutes("o-other")).toHaveLength(1);
});

test("library: a refused route can be removed from the phone after a confirmation, which frees the outbox", async () => {
  mockApi.routesLibrary.mockResolvedValue(library([]));
  for (const r of await pendingRoutes("o1")) await discardPendingRoute("o1", r.clientRouteId);
  await queueRoute("o1", mk("route-refused-0001"));
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}><SafeAreaProvider initialMetrics={metrics}><ToastProvider><RoutesScreen navigation={nav} /><DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>);
  fireEvent.press(await screen.findByTestId("pending-discard-route-refused-0001"));
  expect(await screen.findByText("Retirer ce parcours en attente ?")).toBeTruthy();
  expect(await pendingRoutes("o1")).toHaveLength(1);
  fireEvent.press(screen.getByText("Retirer"));
  await waitFor(async () => expect(await pendingRoutes("o1")).toHaveLength(0));
  expect(await screen.findByText("Parcours retiré de ce téléphone")).toBeTruthy();
  await waitFor(() => expect(screen.queryByTestId("pending-discard-route-refused-0001")).toBeNull());
});

test("detail: map, figures, GPX export and deletion; no map server is contacted", async () => {
  mockApi.routeGetV2.mockResolvedValue({ ...meta, id: R1, legacy: false, track: encodeTrack(track(800)) });
  mockApi.routeDelete.mockResolvedValue(true);
  const fetchSpy = jest.spyOn(global, "fetch");
  wrap(<><RouteDetailScreen navigation={nav} route={{ params: { id: R1 } }} /><DialogHost /></>);
  expect(await screen.findByText(/5,3\s?km|5\.3\s?km/)).toBeTruthy();
  expect(screen.getByText("42 m")).toBeTruthy();
  fireEvent.press(screen.getByTestId("route-export"));
  await waitFor(() => expect(mockShare).toHaveBeenCalled());
  expect(mockShare.mock.calls[0]).toEqual([expect.stringMatching(/^titan-running-2026-11-02\.gpx$/), expect.stringContaining("<trkpt"), "application/gpx+xml"]);
  fireEvent.press(screen.getByTestId("route-share"));
  await waitFor(() => expect(mockShare.mock.calls.length).toBe(2));
  const shared = mockShare.mock.calls[1] as unknown[];
  expect(shared[0]).toBe("titan-parcours-2026-11-02.gpx");
  expect(String(shared[1])).not.toContain("<time>");
  expect(String(shared[1])).not.toContain("<ele>");
  // Deleting asks first: nothing is removed until the athlete confirms.
  fireEvent.press(screen.getByTestId("route-delete"));
  expect(await screen.findByText("Supprimer ce parcours ?")).toBeTruthy();
  expect(mockApi.routeDelete).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText("Supprimer"));
  await waitFor(() => expect(mockApi.routeDelete).toHaveBeenCalledWith("o1", R1));
  await waitFor(() => expect(nav.goBack).toHaveBeenCalled());
  expect(fetchSpy).not.toHaveBeenCalled();
});
