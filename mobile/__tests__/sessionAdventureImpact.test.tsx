/* The result of a session (L2, SEA-21 to SEA-25): the sport first, only what the server confirmed, one filled button, and the beacon that
   lights up once, after « Terminer ». */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { flagsKey } from "../src/data/flags";
import { queryClient } from "../src/data/queryClient";

type Send = { action: string; params: Record<string, unknown> };
const mockState = {
  auto: false,
  fresh: true, status: "confirmed", held: false, source: "session-1", active: true, hasLog: true, discovery: false, online: true, days: 1, item: null as null | Record<string, unknown>, details: {} as Record<string, unknown>, ageDays: 0,
  claim: jest.fn(async (_: Send) => ({})), reduced: false,
};
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ isDiscovery: mockState.discovery }) }));
const mockShare = jest.fn(async (_: unknown) => ({}));
jest.mock("../src/data/api", () => ({ momentShare: (x: unknown) => mockShare(x), routeForEvent: jest.fn(async () => null), routeGet: jest.fn(async () => null) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: mockState.item ? [mockState.item] : [] }) }));
jest.mock("../src/data/receipts", () => ({ useReceipt: () => (mockState.status === "confirmed" ? { log_id: "session-1", xp: mockState.held ? 0 : 312, requested_xp: 312, level_after: 14, xp_after: 4797, credits: 31, reward_held: mockState.held, held_xp: 312 } : undefined) }));
const mockSettle = jest.fn();
jest.mock("../src/data/live", () => ({ useLiveSettlement: (...a: unknown[]) => mockSettle(...a) }));
const mockAd = { shown: false, calls: [] as unknown[] };
const mockReview = jest.fn(async () => true);
jest.mock("../src/ads/useSessionInterstitial", () => ({ useSessionInterstitial: () => async (opts: unknown) => { mockAd.calls.push(opts); return mockAd.shown; } }));
jest.mock("../src/lib/review", () => ({ maybeAskForReview: (...a: unknown[]) => mockReview(...(a as [])) }));
const mockToast = jest.fn();
jest.mock("../src/components/Toast", () => ({ useToast: () => mockToast }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("../src/lib/motion", () => ({ useReducedMotion: () => mockState.reduced, reducedMotion: () => mockState.reduced }));
jest.mock("../src/lib/community", () => ({ readAutoShare: async () => mockState.auto }));
/** ENT-02: what « Choisir ton nom » answers (its own tests: choisirNom). */
const mockNommer = jest.fn((): boolean | Promise<boolean> => true);
jest.mock("../src/components/ChoisirNom", () => ({ useNomAvant: () => mockNommer }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockState.online, isOnline: () => mockState.online }));
let mockHameau: object | null = null;
jest.mock("../src/data/hameauMoment", () => ({ useMomentHameau: (log: unknown) => (log ? mockHameau : null) }));
jest.mock("../src/data/hooks", () => ({
  usePrefs: () => ({ weeklyGoalSessions: 3, cadencePauses: [] }), useProfile: () => ({ data: { level: 1, xp: 0 } }),
  useAdventureAction: () => ({ mutateAsync: (x: Send) => mockState.claim(x) }),
  useLogs: () => { const log = { id: "session-1", client_event_id: "event-1", sport: "yoga", unit: "min", val: 30, date: new Date(Date.now() - mockState.ageDays * 86400000).toISOString(), xp: 0, syncStatus: mockState.status, details: { duration: 30, ...mockState.details } }; const logs = mockState.hasLog ? [log] : []; return { logs, active: logs }; },
  useAdventure: () => ({ data: { owner: "owner-a", selected_world: "aube", level: 1, xp: 0, campaigns: mockState.active ? [{ id: "aube", chapter: 2, target: 2, evidence: { days: mockState.days, source_ids: [mockState.source] } }] : [] }, isFetchedAfterMount: mockState.fresh, isFetching: false, isError: false }),
}));
/* eslint-disable @typescript-eslint/no-require-imports */
const { SessionResultScreen } = require("../src/screens/session/SessionResultScreen");
const { openCarte } = require("../src/data/carte");
const mockRoutes = require("../src/data/api") as { routeForEvent: jest.Mock; routeGet: jest.Mock };
/* eslint-enable @typescript-eslint/no-require-imports */
const nav = { navigate: jest.fn(), replace: jest.fn() };
const refused = { key: "owner-a:event-1", ownerId: "owner-a", status: "error", code: "INVALID_SESSION_VALUE", reason: "Distance trop grande", payload: { sport: "yoga", category: "training", val: 30, unit: "min", date: new Date().toISOString(), details: { duration: 30, client_event_id: "event-1" } } };
/** The result has been on screen for a second: the second touch of a double touch is ignored just after it opens. */
let shift = 0;
const clock = Date.now;
const show = (params: Record<string, unknown> = {}) => { const view = open(params); shift += 1000; return view; };
/** The question about the session of a coach (F3, coachQuestion.test) reads what this phone remembers: the screen has the cache of the app. */
const qc = new QueryClient();
const open = (params: Record<string, unknown> = {}) => render(<QueryClientProvider client={qc}><SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, bottom: 0, left: 0, right: 0 } }}><SessionResultScreen navigation={nav as never} route={{ params: { eventId: "event-1", ...params } } as never} /></SafeAreaProvider></QueryClientProvider>);
const press = async (id: string) => { const target = await screen.findByTestId(id); await act(async () => { fireEvent.press(target); }); };
beforeEach(() => {
  jest.spyOn(Date, "now").mockImplementation(() => clock() + shift);
  Object.assign(mockAd, { shown: false, calls: [] });
  Object.assign(mockState, { fresh: true, status: "confirmed", held: false, source: "session-1", active: true, hasLog: true, discovery: false, online: true, days: 1, item: null, details: {}, ageDays: 0, reduced: false, auto: false });
  mockState.claim = jest.fn(async (_: Send) => ({}));
  jest.clearAllMocks();
});

test("N4: with the map open, the route of the session is drawn in colour; closed, the drawing before it", async () => {
  const track = { v: 1, t0: 1_760_000_000_000, segs: [Array.from({ length: 60 }, (_, i) => [i ? 0 : 4_500_000, i ? 30 : 570_000, i ? 10 : 0, 0])] };
  mockState.details = { gpxStats: { movingMinutes: 30, points: 60 } };
  for (const ouverte of [true, false]) {
    mockRoutes.routeForEvent.mockResolvedValueOnce({ id: "route-1" }); mockRoutes.routeGet.mockResolvedValueOnce({ id: "route-1", track });
    act(() => openCarte(ouverte));
    const view = show();
    await waitFor(() => expect(screen.getByTestId(ouverte ? "carte-apercu" : "result-route")).toBeTruthy());
    expect(screen.queryByTestId(ouverte ? "result-route" : "carte-apercu")).toBeNull();
    view.unmount();
  }
  act(() => openCarte(false));
});

test("SEA-21: the first figure read is a measure of the sport, before any XP", () => {
  show();
  const said = screen.getAllByText(/\d/).map((n) => String([n.props.children].flat(3).join("")));
  expect(screen.getByLabelText("Durée, 30 min")).toBe(screen.getByTestId("result-measure"));
  expect(said.findIndex((x) => /30/.test(x))).toBeLessThan(said.findIndex((x) => /312/.test(x)));
  expect(within(screen.getByTestId("result-xp")).getByText("+312 XP")).toBeTruthy();
  expect(within(screen.getByTestId("result-xp")).getByText(/^Niveau 14, encore/)).toBeTruthy();
});

test("SEA-23, SEA-24: one filled button, « Terminer », and the share as an icon with a name", async () => {
  show();
  expect(screen.getByTestId("result-done")).toBeTruthy();
  // Rien ne se demande après une séance, à personne : ni sport, ni jours visés (l'offre « Un cap pour la suite ? » est partie en L2).
  expect(screen.queryAllByRole("radio")).toEqual([]);
  expect(screen.getByLabelText("Partager")).toBe(screen.getByTestId("result-share"));
  await press("result-share");
  expect(await screen.findByTestId("share-friends")).toBeTruthy();
  await press("share-image");
  expect(nav.navigate).toHaveBeenCalledWith("ShareStory", expect.objectContaining({ kind: "session" }));
});

test("showing the session to friends keeps its call, only once the server confirmed it", async () => {
  show();
  await press("result-share");
  await press("share-friends");
  expect(mockShare).toHaveBeenCalledWith(expect.objectContaining({ kind: "session", sport: "yoga", logId: "session-1", visibility: "friends" }));
});

test("ENT-02: the friends see my name, so it is asked for first; closed, nothing leaves; what leaves by itself asks nothing", async () => {
  let answer: (yes: boolean) => void = () => {};
  mockNommer.mockImplementation(() => new Promise((go) => { answer = go; }));
  show();
  for (const yes of [false, true]) {
    await press("result-share");
    await press("share-friends");
    expect(mockShare).not.toHaveBeenCalled();
    await act(async () => { answer(yes); });
  }
  expect(mockShare).toHaveBeenCalledTimes(1);
  expect(mockNommer).toHaveBeenCalledTimes(2);
  screen.unmount();
  mockState.auto = true;
  mockShare.mockClear();
  show();
  await waitFor(() => expect(mockShare).toHaveBeenCalledTimes(1));
  expect(mockNommer).toHaveBeenCalledTimes(2);
});

test("a session not confirmed is shared as an image only", async () => {
  mockState.status = "pending";
  show();
  await press("result-share");
  expect(screen.queryByTestId("share-friends")).toBeNull();
  expect(nav.navigate).toHaveBeenCalledWith("ShareStory", expect.anything());
});

test("only fresh attributed evidence says that the beacon moved", () => {
  show();
  const row = within(screen.getByTestId("result-beacon"));
  expect(row.getByText("Balise 2")).toBeTruthy();
  expect(row.getByText(/1\sjour sur 2/)).toBeTruthy();
});

test.each(["pending", "held", "cached"])("%s: nothing is said of the beacon before the confirmation", (mode) => {
  mockState.status = mode === "pending" ? "pending" : "confirmed";
  mockState.held = mode === "held";
  mockState.fresh = mode !== "cached";
  mockState.days = 2;
  show();
  expect(screen.queryByTestId("result-beacon")).toBeNull();
  expect(mockState.claim).not.toHaveBeenCalled();
});

test("another session's evidence, or no world begun: no line at all, never a reproach", () => {
  mockState.source = "another-session";
  const view = show();
  expect(screen.queryByTestId("result-beacon")).toBeNull();
  view.unmount();
  mockState.active = false;
  show();
  expect(screen.queryByTestId("result-beacon")).toBeNull();
});

test("the session just stored on the phone is shown before the journal is read again; what waits stays one touch away", async () => {
  mockState.hasLog = false;
  mockState.status = "pending";
  show({ stored: { owner: "owner-a", payload: { sport: "yoga", category: "training", val: 30, unit: "min", date: new Date().toISOString(), details: { duration: 30, client_event_id: "event-1" } } } });
  expect(screen.getByLabelText("Durée, 30 min")).toBeTruthy();
  expect(screen.getByText(/^\d+\sXP à confirmer$/)).toBeTruthy();
  await press("result-xp");
  expect(nav.navigate).toHaveBeenCalledWith("Pending");
});

test("a pending session announces no gain: the amount is said « à confirmer », without a « + » or a level", () => {
  mockState.status = "pending";
  show();
  const row = within(screen.getByTestId("result-xp"));
  expect(row.getByText(/^\d+\sXP à confirmer$/)).toBeTruthy();
  expect(row.queryByText(/\+|Niveau/)).toBeNull();
});

test("offline: the same screen, and the XP is counted later", () => {
  mockState.status = "pending";
  mockState.online = false;
  show();
  expect(screen.getByText("XP comptée à la prochaine connexion")).toBeTruthy();
  expect(screen.getByTestId("result-measure")).toBeTruthy();
});

test("a held reward is said as such, without a « + »", () => {
  mockState.held = true;
  show();
  expect(screen.getByText(/^312\sXP en vérification$/)).toBeTruthy();
  expect(screen.queryByText(/\+/)).toBeNull();
});

test("refused by the server: the reason, « Corriger », and no XP, no sharing", async () => {
  Object.assign(mockState, { status: "error", hasLog: false, item: refused });
  show();
  expect(screen.getByText(/Cette séance a été refusée\. Motif\s: Distance trop grande/)).toBeTruthy();
  expect(screen.queryByTestId("result-xp")).toBeNull();
  expect(screen.queryByTestId("result-share")).toBeNull();
  await press("result-correct");
  expect(nav.navigate).toHaveBeenCalledWith("SessionForm", { sport: "yoga", duplicateOf: "event-1", replaces: "owner-a:event-1" });
});

test("a visitor reads one line and one button to create the account", async () => {
  mockState.discovery = true;
  show();
  expect(screen.getByText("Crée ton compte pour garder cette séance.")).toBeTruthy();
  await press("result-create");
  expect(nav.navigate).toHaveBeenCalledWith("SaveAccount");
});

test("a visitor offline: the XP stays on this phone, without a promise", () => {
  Object.assign(mockState, { discovery: true, status: "pending", online: false });
  show();
  const row = within(screen.getByTestId("result-xp"));
  expect(row.getByText(/^\d+\sXP$/)).toBeTruthy();
  expect(row.getByText("Sur cet appareil")).toBeTruthy();
});

test("no game word, no week, no advice: 45 words at most", () => {
  show();
  const words = screen.getAllByText(/./).flatMap((n) => String([n.props.children].flat(3).filter((x) => typeof x === "string").join(" ")).split(/\s+/)).filter(Boolean);
  expect(words.length).toBeLessThanOrEqual(45);
  expect(screen.queryByText(/chapitre|TITAN LIVE|synchronis|crédits|Et maintenant/i)).toBeNull();
});

test("a session made « En direct » is still settled by the server, without a word here", () => {
  mockState.details = { live: { voie: "x" } };
  show();
  expect(mockSettle).toHaveBeenLastCalledWith("owner-a", "event-1", true, true);
});

describe("the route of the session", () => {
  const { queueRoute, queueRouteLink } = jest.requireActual("../src/lib/routeSync") as typeof import("../src/lib/routeSync");
  test("without a route anywhere, the icon of the sport takes its place", async () => {
    mockState.details = { gpxStats: { movingMinutes: 30 } };
    show();
    expect(screen.getByTestId("result-route")).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId("result-route")).toBeNull());
  });
  test("a route still on this phone is drawn from the phone, nothing is asked from a map server", async () => {
    mockState.details = { gpxStats: { movingMinutes: 30 } };
    await queueRoute("owner-a", { clientRouteId: "r1", sport: "yoga", startedAt: new Date().toISOString(), distanceM: 900, durationS: 600, ascentM: null, attempts: 0, track: { v: 1, t0: 0, segs: [[[4500000, 500000, 0, null], [4500400, 500200, 60, null], [4500700, 500900, 120, null]]] } });
    await queueRouteLink("owner-a", "r1", "event-1");
    show();
    await waitFor(() => expect(screen.getByLabelText("Ton tracé")).toBeTruthy());
  });
});

describe("the beacon that lights up", () => {
  test("everything is there: the existing call is made once, then the moment follows « Terminer », once", async () => {
    mockState.days = 2;
    const view = show();
    await waitFor(() => expect(within(screen.getByTestId("result-beacon")).getByText("Balise 2 allumée")).toBeTruthy());
    view.rerender(<QueryClientProvider client={qc}><SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, bottom: 0, left: 0, right: 0 } }}><SessionResultScreen navigation={nav as never} route={{ params: { eventId: "event-1" } } as never} /></SafeAreaProvider></QueryClientProvider>);
    expect(mockState.claim.mock.calls).toEqual([[{ action: "claim", params: { world: "aube", chapter: 2 } }]]);
    expect(screen.queryByTestId("beacon-moment")).toBeNull();
    await press("result-done");
    expect(screen.getByTestId("beacon-moment")).toBeTruthy();
    expect(within(screen.getByTestId("beacon-moment")).getByText("Balise 2 allumée")).toBeTruthy();
    expect(screen.getByText(/^Insigne gagné\s: /)).toBeTruthy();
    expect(nav.navigate).not.toHaveBeenCalled();
    await press("beacon-continue");
    expect(screen.queryByTestId("beacon-moment")).toBeNull();
    expect(nav.navigate).toHaveBeenCalledWith("Tabs", { screen: "QG" });
    // One overlay at most: the moment is a celebration, no full-screen advertisement follows it.
    expect(mockAd.calls).toEqual([{ celebrate: true }]);
  });

  test("seen first by « Voir », it is not shown again by « Terminer »", async () => {
    mockState.days = 2;
    show();
    await waitFor(() => expect(screen.getByText("Voir")).toBeTruthy());
    await press("result-beacon");
    expect(screen.getByTestId("beacon-moment")).toBeTruthy();
    await press("beacon-continue");
    expect(nav.navigate).not.toHaveBeenCalled();
    await press("result-done");
    expect(screen.queryByTestId("beacon-moment")).toBeNull();
    expect(nav.navigate).toHaveBeenCalledWith("Tabs", { screen: "QG" });
  });

  test.each([["by « Terminer »", "result-done"], ["first by « Voir »", "result-beacon"]])("F23, F24: the beacon, seen %s, is the only big scene of the session; the hamlet keeps its line", async (_, first) => {
    mockState.days = 2;
    const vu = jest.fn();
    mockHameau = { ligne: "Le moulin tourne", vu, Scene: () => null };
    try {
      show();
      await waitFor(() => expect(screen.getByText("Voir")).toBeTruthy());
      expect(screen.getByTestId("result-hameau")).toBeTruthy();
      await press(first);
      expect(screen.getByTestId("beacon-moment")).toBeTruthy();
      await press("beacon-continue");
      if (first === "result-beacon") await press("result-done");
      expect(vu).not.toHaveBeenCalled();
      expect(nav.navigate).toHaveBeenCalledWith("Tabs", { screen: "QG" });
    } finally { mockHameau = null; }
  });

  test("« Terminer » leaves the answer a moment, never more than 2.5 s", async () => {
    mockState.days = 2;
    let answer!: (v: object) => void;
    mockState.claim = jest.fn((_: Send) => new Promise<object>((r) => { answer = r; }));
    show();
    await act(async () => { fireEvent.press(screen.getByTestId("result-done")); });
    expect(screen.getByTestId("result-done").props.accessibilityState).toMatchObject({ busy: true });
    expect(nav.navigate).not.toHaveBeenCalled();
    await act(async () => { answer({}); });
    await waitFor(() => expect(screen.getByTestId("beacon-moment")).toBeTruthy());
  });

  test("no answer: the athlete leaves without waiting for it", async () => {
    mockState.days = 2;
    mockState.claim = jest.fn((_: Send) => new Promise<object>(() => {}));
    show();
    await act(async () => { fireEvent.press(screen.getByTestId("result-done")); });
    await waitFor(() => expect(nav.navigate).toHaveBeenCalledWith("Tabs", { screen: "QG" }), { timeout: 4000 });
    expect(screen.queryByTestId("beacon-moment")).toBeNull();
  });

  test("the server refuses or was ahead (conflict): no error message, no moment, the beacon stays to be lit in its world", async () => {
    mockState.days = 2;
    mockState.claim = jest.fn(async (_: Send) => { throw new Error("ADVENTURE_CONFLICT"); });
    show();
    await waitFor(() => expect(screen.getByText("À allumer")).toBeTruthy());
    await press("result-beacon");
    expect(nav.navigate).toHaveBeenCalledWith("World", { id: "aube" });
    await press("result-done");
    expect(screen.queryByTestId("beacon-moment")).toBeNull();
    expect(mockToast).not.toHaveBeenCalled();
    expect(mockState.claim).toHaveBeenCalledTimes(1);
  });

  test("offline: nothing is asked, the beacon waits", () => {
    Object.assign(mockState, { days: 2, online: false });
    show();
    expect(mockState.claim).not.toHaveBeenCalled();
    expect(screen.getByText("À allumer")).toBeTruthy();
  });

  test.each([["said by the journal", { details: { historical: true } }], ["by its date", { ageDays: 31 }]])("a session of more than 30 days (%s) lights nothing and gives no XP", (_, how) => {
    Object.assign(mockState, { days: 2 }, how);
    show();
    expect(mockState.claim).not.toHaveBeenCalled();
    expect(screen.getByText("Sans XP")).toBeTruthy();
  });
});

describe("a double touch has one effect", () => {
  test("the second touch of « Enregistrer » does not leave the result that has just opened", async () => {
    open();
    await press("result-done");
    expect(nav.navigate).not.toHaveBeenCalled();
    shift += 1000;
    await press("result-done");
    expect(nav.navigate).toHaveBeenCalledTimes(1);
  });
  test("« Terminer » twice: one departure, one decision about the advertisement; during the wait, one moment", async () => {
    const view = show();
    await act(async () => { fireEvent.press(screen.getByTestId("result-done")); fireEvent.press(screen.getByTestId("result-done")); });
    expect(nav.navigate).toHaveBeenCalledTimes(1);
    expect(mockAd.calls).toHaveLength(1);
    view.unmount();
    mockState.days = 2;
    let answer!: (v: object) => void;
    mockState.claim = jest.fn((_: Send) => new Promise<object>((r) => { answer = r; }));
    show();
    await act(async () => { fireEvent.press(screen.getByTestId("result-done")); fireEvent.press(screen.getByTestId("result-done")); });
    await act(async () => { answer({}); });
    await waitFor(() => expect(screen.getAllByTestId("beacon-moment")).toHaveLength(1));
    expect(nav.navigate).toHaveBeenCalledTimes(1);
  });
});

describe("« Terminer »: one overlay at most (V2.0 ads)", () => {
  test("an interstitial handed to the system means no Play rating request on the same tap; navigation is immediate", async () => {
    mockAd.shown = true;
    show();
    await press("result-done");
    expect(nav.navigate).toHaveBeenCalledWith("Tabs", { screen: "QG" });
    expect(mockAd.calls).toEqual([{ celebrate: false }]);
    expect(mockReview).not.toHaveBeenCalled();
  });
  test("no interstitial: the rating request keeps its own rules", async () => {
    show();
    await press("result-done");
    expect(mockReview).toHaveBeenCalledTimes(1);
  });
});

test.each([["Atlas", "screens.atlas"], ["village", "screens.village"]])("N6: while the %s is open, the ready beacon of the old Adventure is neither asked for nor shown", async (_nom, drapeau) => {
  mockState.days = 2;
  // The same beacon, with the Atlas closed: it is asked for. So nothing below is a session that was simply not ready.
  const closed = show();
  await waitFor(() => expect(mockState.claim).toHaveBeenCalledTimes(1));
  closed.unmount();
  mockState.claim.mockClear();
  act(() => { queryClient.setQueryData(flagsKey("owner-a"), { flags: { [drapeau]: true } }); });
  show();
  await screen.findByTestId("result-done");
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  expect(mockState.claim).not.toHaveBeenCalled();
  expect(screen.queryByTestId("result-beacon")).toBeNull();
  act(() => { queryClient.removeQueries({ queryKey: flagsKey("owner-a") }); });
});
