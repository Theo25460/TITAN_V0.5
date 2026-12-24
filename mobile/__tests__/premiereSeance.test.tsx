/* L9 (NAV-12): from the first opening of a new account to its first session, with the real navigator, the real first screen and the real
   form. Every touch is counted; a field counts for one, the digits typed do not (docs/human-design-iii/06-parcours-utilisateurs.md). */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createNavigationContainerRef, getActionFromState as defaultAction, NavigationContainer } from "@react-navigation/native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

jest.setTimeout(60000);
type Auth = { status: string; owner: string | null; notice: null; clearNotice: jest.Mock; startDiscovery: () => Promise<void> };
let mockAuth: Auth;
let mockUser: Record<string, unknown> = {};
let mockRender: () => void = () => undefined;
const mockSent: unknown[] = [];
let mockRefused = false;
const mockRecord = jest.fn(async (d: unknown) => ({ details: { client_event_id: "e1" }, d }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => mockAuth.owner ?? "a", useAuth: () => mockAuth }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), fetchPublicFlags: async () => ({ "auth.anonymous": true }) }));
jest.mock("../src/data/ReminderSync", () => ({ ReminderSync: () => null }));
jest.mock("../src/lib/reminders", () => ({}));
jest.mock("expo-splash-screen", () => ({ hideAsync: async () => undefined }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "a", items: [] }) }));
jest.mock("../src/data/live", () => ({ useLiveFlag: () => true, useSavedLive: () => null }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => null }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock("../src/data/hooks", () => {
  const actual = jest.requireActual("../src/data/hooks");
  return {
    ...actual,
    useProfile: () => ({ data: { game_state: { user: mockUser } } }),
    usePrefs: () => actual.prefsOf({ game_state: { user: mockUser } }),
    useLogs: () => ({ logs: [], active: [], confirmed: [] }),
    useSavePrefs: () => ({ isPending: false, mutateAsync: async (v: { prefs: object }) => { mockSent.push(v); if (mockRefused) throw new Error("PROFILE_VERSION_CONFLICT"); mockUser = { ...mockUser, ...v.prefs }; } }),
    useRecordSession: () => ({ mutateAsync: mockRecord, isPending: false }),
  };
});
/* eslint-disable @typescript-eslint/no-require-imports */
function mockStandIn(name: string) {
  return function StandIn({ route }: { route?: { params?: object } }) {
    const { Text } = require("react-native");
    return <Text testID={`screen-${name}`}>{JSON.stringify(route?.params ?? null)}</Text>;
  };
}
jest.mock("../src/screens/home/HomeScreen", () => ({ HomeScreen: mockStandIn("home") }));
jest.mock("../src/screens/community/CommunityScreen", () => ({ CommunityScreen: mockStandIn("community") }));
jest.mock("../src/screens/session/SessionResultScreen", () => ({ SessionResultScreen: mockStandIn("result") }));
const { RootNavigator } = require("../src/navigation/RootNavigator");
const { linking } = require("../src/navigation/linking");
const { ToastProvider } = require("../src/components/Toast");
const drafts = require("../src/data/drafts");
const { usePutOff } = require("../src/lib/premierEcran");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = createNavigationContainerRef();
let client: QueryClient;
const tree = (start?: unknown) => (
  <QueryClientProvider client={client}><SafeAreaProvider initialMetrics={metrics}><ToastProvider>
    <NavigationContainer ref={nav} initialState={start as never}><RootNavigator /></NavigationContainer>
  </ToastProvider></SafeAreaProvider></QueryClientProvider>
);
const openApp = async (link?: string) => {
  const start = link ? linking.getStateFromPath(link, linking.config) : undefined;
  const view = render(tree(start));
  mockRender = () => view.rerender(tree(start));
  await act(async () => {});
  return view;
};
/** Data reaches the phone, and what listens to it has been told: React Query tells its listeners on the next turn, never during a render. */
const receive = (arrived: () => void) => act(async () => { arrived(); await new Promise((r) => setTimeout(r, 0)); });
const arrive = (path: string) => act(async () => {
  const state = linking.getStateFromPath(path, linking.config);
  nav.dispatch((linking.getActionFromState ?? defaultAction)(state, linking.config));
});
let touches = 0;
const touch = async (id: string) => { touches += 1; await act(async () => { fireEvent.press(await screen.findByTestId(id)); }); };
const type = async (id: string, digits: string) => { touches += 1; await act(async () => { fireEvent.changeText(await screen.findByTestId(id), digits); }); };
const writeTheSession = async () => {
  await touch("sport-running");
  await type("distance", "5");
  await type("duration-m", "30");
  await touch("session-save");
  await waitFor(() => expect(mockRecord).toHaveBeenCalledTimes(1));
};
const stack = () => nav.getRootState()!.routes.map((r) => r.name);

/** React's « Cannot update a component while rendering a different component »: listening to the data must never redraw the navigator while
    one of its screens is being drawn. Every test of this file fails if it comes back. */
let duringRender: string[] = [];
const consoleError = console.error;
beforeEach(async () => {
  jest.clearAllMocks();
  duringRender = [];
  jest.spyOn(console, "error").mockImplementation((...said: unknown[]) => {
    if (String(said[0]).startsWith("Cannot update a component")) duringRender.push(said.map(String).join(" ").slice(0, 200));
    consoleError(...said);
  });
  touches = 0; mockUser = {}; mockSent.length = 0; mockRefused = false;
  mockAuth = { status: "signedIn", owner: "a", notice: null, clearNotice: jest.fn(), startDiscovery: async () => { mockAuth = { ...mockAuth, status: "signedIn", owner: "a" }; mockRender(); } };
  client = new QueryClient({ defaultOptions: { queries: { enabled: false, gcTime: Infinity } } });
  await AsyncStorage.clear();
  await drafts.loadDrafts("a");
});
afterEach(async () => {
  await drafts.discardDraft("a");
  jest.mocked(console.error).mockRestore();
  expect(duringRender).toEqual([]);
});

describe("NAV-12: the first session in seven touches at most after the opening", () => {
  test("a new account: a sport, two fields, « Enregistrer »: four", async () => {
    await openApp();
    await writeTheSession();
    expect(mockRecord.mock.calls[0]![0]).toMatchObject({ sport: "running" });
    expect(touches).toBe(4);
  });

  test("from Bienvenue without an account: five", async () => {
    mockAuth = { ...mockAuth, status: "signedOut", owner: null };
    await openApp();
    await touch("welcome-discovery");
    await writeTheSession();
    expect(touches).toBe(5);
    expect(touches).toBeLessThanOrEqual(7);
  });
});

describe("« Plus tard »", () => {
  test("opens an empty Accueil, sends nothing, and the question does not come back for this account on this phone", async () => {
    const view = await openApp();
    await touch("onboarding-later");
    expect(stack()).toEqual(["Tabs"]);
    expect(screen.getByTestId("screen-home")).toBeTruthy();
    expect(mockSent).toEqual([]);
    view.unmount();
    await openApp();
    expect(screen.queryByTestId("onboarding-later")).toBeNull();
    expect(screen.getByTestId("screen-home")).toBeTruthy();
  });

  test("another account of the same phone is still asked", async () => {
    const view = await openApp();
    await touch("onboarding-later");
    view.unmount();
    mockAuth = { ...mockAuth, owner: "b" };
    await openApp();
    expect(screen.getByTestId("onboarding-later")).toBeTruthy();
  });
});

describe("without network, right after the account is created", () => {
  test("« Course » opens the form, the session is written, and the question does not come back at the next opening", async () => {
    mockRefused = true;
    const view = await openApp();
    await writeTheSession();
    expect(mockRecord.mock.calls[0]![0]).toMatchObject({ sport: "running" });
    expect(touches).toBe(4);
    expect(mockUser.onboardedAt).toBeUndefined();
    view.unmount();
    await openApp();
    expect(screen.queryByTestId("onboarding-later")).toBeNull();
    expect(screen.getByTestId("screen-home")).toBeTruthy();
  });

  test("the account is told once the network is back and that session is confirmed", async () => {
    mockRefused = true;
    await openApp();
    await writeTheSession();
    mockRefused = false; mockSent.length = 0;
    await receive(() => { client.setQueryData(["profile", "a"], { id: "a", game_state: { user: mockUser } }); client.setQueryData(["logs", "a"], [{ id: "l1", sport: "running", syncStatus: "confirmed" }]); });
    expect(mockSent).toEqual([{ prefs: { onboardedAt: expect.any(String) } }]);
  });
});

describe("the first confirmed session answers the question for good", () => {
  const profile = () => ({ id: "a", game_state: { user: mockUser } });
  const log = (syncStatus?: string) => ({ id: "l1", sport: "running", syncStatus });
  test("put off, then a session: onboardedAt is written once, and nothing else", async () => {
    await openApp();
    await touch("onboarding-later");
    await receive(() => { client.setQueryData(["profile", "a"], profile()); });
    expect(mockSent).toEqual([]);
    await receive(() => { client.setQueryData(["logs", "a"], [log("confirmed")]); });
    expect(mockSent).toEqual([{ prefs: { onboardedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/) } }]);
    await receive(() => { client.setQueryData(["logs", "a"], [log("confirmed"), { ...log("confirmed"), id: "l2" }]); });
    expect(mockSent).toHaveLength(1);
  });

  test("a refused write is not repeated in a loop: it is tried again the next time the application opens", async () => {
    client.setQueryData(["profile", "a"], profile());
    client.setQueryData(["logs", "a"], [log("confirmed")]);
    mockRefused = true;
    const view = await openApp();
    await receive(() => { client.setQueryData(["logs", "a"], [log("confirmed"), { ...log("confirmed"), id: "l2" }]); });
    expect(mockSent).toHaveLength(1);
    view.unmount();
    mockRefused = false;
    await openApp();
    expect(mockSent).toHaveLength(2);
    expect(mockUser.onboardedAt).toEqual(expect.any(String));
  });

  test("the sessions of one account never answer for another on the same phone", async () => {
    client.setQueryData(["profile", "b"], { ...profile(), id: "b" });
    client.setQueryData(["logs", "a"], [log("confirmed")]);
    mockAuth = { ...mockAuth, owner: "b" };
    await openApp();
    expect(mockSent).toEqual([]);
    expect(screen.getByTestId("onboarding-later")).toBeTruthy();
    await receive(() => { client.setQueryData(["logs", "b"], [log("confirmed")]); });
    expect(mockSent).toHaveLength(1);
  });

  test("two accounts one after the other without closing the application: each is written once", async () => {
    for (const id of ["a", "b"]) { client.setQueryData(["profile", id], { ...profile(), id }); client.setQueryData(["logs", id], [log("confirmed")]); }
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const hook = renderHook(({ owner }: { owner: string }) => usePutOff(owner), { wrapper, initialProps: { owner: "a" } });
    await act(async () => {});
    expect(mockSent).toHaveLength(1);
    mockAuth = { ...mockAuth, owner: "b" };
    hook.rerender({ owner: "b" });
    await act(async () => {});
    expect(mockSent).toHaveLength(2);
    hook.rerender({ owner: "b" });
    await act(async () => {});
    expect(mockSent).toHaveLength(2);
  });

  test("a session still waiting on the phone, or an account that already answered: nothing is written", async () => {
    await openApp();
    await receive(() => { client.setQueryData(["profile", "a"], profile()); client.setQueryData(["logs", "a"], [log("error")]); });
    expect(mockSent).toEqual([]);
    mockUser = { onboardedAt: "2026-01-01T08:00:00.000Z" };
    await receive(() => { client.setQueryData(["profile", "a"], profile()); client.setQueryData(["logs", "a"], [log("confirmed")]); });
    expect(mockSent).toEqual([]);
  });
});

describe("an invitation to a challenge comes first", () => {
  const TOKEN = "ab".repeat(32);
  test("the application opened by the link shows the challenge, not the question", async () => {
    await openApp(`/defi?t=${TOKEN}`);
    expect(stack()).toEqual(["Tabs"]);
    expect(screen.getByTestId("screen-community")).toHaveTextContent(new RegExp(TOKEN));
    expect(screen.queryByTestId("onboarding-later")).toBeNull();
  });

  test("a link received while the question is on the screen opens the challenge above it", async () => {
    await openApp();
    expect(screen.getByTestId("onboarding-later")).toBeTruthy();
    await arrive(`/defi?t=${TOKEN}`);
    expect(nav.getCurrentRoute()?.name).toBe("Community");
    expect(screen.getByTestId("screen-community")).toHaveTextContent(new RegExp(TOKEN));
    expect(mockSent).toEqual([]);
  });
});
