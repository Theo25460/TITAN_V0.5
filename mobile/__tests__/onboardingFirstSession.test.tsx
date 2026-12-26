/* « Par quoi commences-tu ? » in the application. L9 (ENT-03, NAV-12, changed on purpose): the screen of the website, nine sports, a search,
   an import; the three steps of settings before the first session are gone. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "../src/components/Toast";
import { ownerKey } from "../src/lib/storage";
import { OnboardingScreen } from "../src/screens/auth/OnboardingScreen";

const mockSave = jest.fn();
const mockReset = jest.fn();
const mockPrefs = { favoriteSports: [] as string[], weeklyGoalSessions: 3 };
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
jest.mock("../src/data/hooks", () => ({
  usePrefs: () => mockPrefs,
  useSavePrefs: () => ({ mutateAsync: mockSave, isPending: false }),
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ reset: mockReset }),
}));

const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const open = () => render(<SafeAreaProvider initialMetrics={metrics}><ToastProvider><OnboardingScreen /></ToastProvider></SafeAreaProvider>);
const press = (id: string) => act(async () => { fireEvent.press(screen.getByTestId(id)); });
const sports = () => screen.getAllByTestId(/^sport-/).map((x) => x.props.testID.slice(6));

beforeEach(async () => {
  mockSave.mockReset().mockResolvedValue(undefined);
  mockReset.mockClear();
  mockPrefs.favoriteSports = [];
  await AsyncStorage.clear();
});

// R8, changed on purpose: one more door, « Ma séance est prévue plus tard ».
test("one title, nine sports, a search, an import, a session planned for later, « Plus tard »: no paragraph, no step, no setting", () => {
  open();
  expect(screen.getByText("Par quoi commences-tu ?")).toBeTruthy();
  expect(sports()).toHaveLength(9);
  expect(screen.getAllByRole("button")).toHaveLength(13);
  expect(screen.getByText("Ma séance est prévue plus tard")).toBeTruthy();
  expect(screen.getByLabelText("Chercher un sport")).toBeTruthy();
  expect(screen.getByLabelText("Importer des séances")).toBeTruthy();
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(screen.queryByText(/semaine|rythme|favoris/i)).toBeNull();
});

test("the favourites of the account come first, once each", () => {
  mockPrefs.favoriteSports = ["padel", "running"];
  open();
  expect(sports().slice(0, 2)).toEqual(["padel", "running"]);
  expect(new Set(sports()).size).toBe(9);
});

test("one sport, then the real form; the sport joins the favourites as on the website, the rhythm is kept as it is", async () => {
  open();
  await press("sport-running");
  expect(mockSave).toHaveBeenCalledTimes(1);
  expect(mockSave).toHaveBeenCalledWith({ prefs: { favoriteSports: ["running"], weeklyGoalSessions: 3, onboardedAt: expect.any(String) } });
  expect(mockReset).toHaveBeenCalledWith({ index: 1, routes: [{ name: "Tabs" }, { name: "SessionForm", params: { sport: "running" } }] });
});

test.each([
  [["padel", "running"], ["padel", "running"]],
  [["padel"], ["padel", "running"]],
  [["padel", "yoga", "tennis", "hiking", "cycling"], ["padel", "yoga", "tennis", "hiking", "cycling"]],
])("favourites %j: none dropped, none twice, five at most", async (before, after) => {
  mockPrefs.favoriteSports = before;
  open();
  await press(screen.queryByTestId("sport-running") ? "sport-running" : "onboarding-search");
  expect(mockSave.mock.calls[0]![0].prefs.favoriteSports).toEqual(after);
});

test("the search opens every sport; import opens the history import: both over Accueil", async () => {
  open();
  await press("onboarding-search");
  expect(mockReset).toHaveBeenLastCalledWith({ index: 1, routes: [{ name: "Tabs" }, { name: "AllSports" }] });
  await press("onboarding-intent-import");
  expect(mockReset).toHaveBeenLastCalledWith({ index: 1, routes: [{ name: "Tabs" }, { name: "HistoryImport" }] });
});

test("R8: « Ma séance est prévue plus tard » opens the planning on tomorrow, over Accueil; days per week are never written for the person", async () => {
  (mockPrefs as { weeklyGoalSessions: number | null }).weeklyGoalSessions = null;
  try {
    open();
    await press("onboarding-plan");
    expect(mockReset).toHaveBeenCalledWith({ index: 1, routes: [{ name: "Tabs" }, { name: "Plan", params: { ouvrir: "demain" } }] });
    expect(mockSave).toHaveBeenCalledWith({ prefs: { favoriteSports: [], onboardedAt: expect.any(String) } });
  } finally { mockPrefs.weeklyGoalSessions = 3; }
});

test("C2-01: a door writes onboardedAt before it opens, with nothing else (no consent)", async () => {
  open();
  await press("sport-running");
  expect(mockSave.mock.calls[0]![0]).toEqual({ prefs: { favoriteSports: ["running"], weeklyGoalSessions: 3, onboardedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/) } });
  expect(mockReset).toHaveBeenCalledTimes(1);
  expect(mockSave.mock.invocationCallOrder[0]!).toBeLessThan(mockReset.mock.invocationCallOrder[0]!);
});

test("C2-01: the root asks for the first run only while game_state.user.onboardedAt is missing — the field the website writes", () => {
  // RootNavigator: needsOnboarding = !prefsOf(profile.data).onboardedAt. A first start on the website (mode « start ») that writes
  // onboardedAt is therefore not asked again on Android.
  const { prefsOf } = jest.requireActual("../src/data/hooks");
  expect(prefsOf({ game_state: { user: { onboardedAt: "2026-12-01T08:00:00.000Z" } } }).onboardedAt).toBe("2026-12-01T08:00:00.000Z");
  expect(prefsOf({ game_state: { user: { onboardingComplete: true } } }).onboardedAt).toBe("legacy");
  expect(prefsOf({ game_state: { user: {} } }).onboardedAt).toBeNull();
  const source = require("fs").readFileSync(require("path").join(__dirname, "../src/navigation/RootNavigator.tsx"), "utf8"); // eslint-disable-line @typescript-eslint/no-require-imports
  expect(source).toMatch(/needsOnboarding = profile\.data \? !prefsOf\(profile\.data\)\.onboardedAt : false;/);
});

test("« Plus tard » is kept on this phone for this account, sends nothing, and opens Accueil", async () => {
  open();
  await press("onboarding-later");
  expect(mockSave).not.toHaveBeenCalled();
  expect(await AsyncStorage.getAllKeys()).toEqual([ownerKey("onboarding-later", "owner-a")]);
  expect(mockReset).toHaveBeenCalledTimes(1);
  expect(mockReset).toHaveBeenCalledWith({ index: 0, routes: [{ name: "Tabs" }] });
});

test("« Plus tard » opens Accueil even when the phone cannot write it down", async () => {
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error("storage full"));
  open();
  await press("onboarding-later");
  expect(mockReset).toHaveBeenCalledWith({ index: 0, routes: [{ name: "Tabs" }] });
});

test("two quick touches never start two destinations", async () => {
  let release!: () => void;
  mockSave.mockReturnValueOnce(new Promise<void>((resolve) => { release = resolve; }));
  open();
  act(() => {
    fireEvent.press(screen.getByTestId("sport-running"));
    fireEvent.press(screen.getByTestId("onboarding-intent-import"));
    fireEvent.press(screen.getByTestId("onboarding-later"));
  });
  expect(mockSave).toHaveBeenCalledTimes(1);
  await act(async () => release());
  expect(mockReset).toHaveBeenCalledTimes(1);
  expect(mockReset).toHaveBeenCalledWith({ index: 1, routes: [{ name: "Tabs" }, { name: "SessionForm", params: { sport: "running" } }] });
});

// L9 (changed on purpose, « main »): a session is written without network, so a refused save never holds the door closed.
test.each([
  ["sport-running", { name: "SessionForm", params: { sport: "running" } }],
  ["onboarding-search", { name: "AllSports" }],
  ["onboarding-intent-import", { name: "HistoryImport" }],
])("without network, %s still opens its door, says no error, and the phone remembers that the question was asked", async (id, door) => {
  mockSave.mockRejectedValueOnce(new Error("Network offline; preferences preserved"));
  open();
  await press(id);
  expect(mockReset).toHaveBeenCalledTimes(1);
  expect(mockReset).toHaveBeenCalledWith({ index: 1, routes: [{ name: "Tabs" }, door] });
  expect(await AsyncStorage.getAllKeys()).toEqual([ownerKey("onboarding-later", "owner-a")]);
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a server that does not answer holds the door 2.5 s at most, as on the website", async () => {
  jest.useFakeTimers();
  try {
    mockSave.mockReturnValueOnce(new Promise<void>(() => undefined));
    open();
    await press("sport-running");
    await act(async () => { await jest.advanceTimersByTimeAsync(2499); });
    expect(mockReset).not.toHaveBeenCalled();
    await act(async () => { await jest.advanceTimersByTimeAsync(1); });
    expect(mockReset).toHaveBeenCalledWith({ index: 1, routes: [{ name: "Tabs" }, { name: "SessionForm", params: { sport: "running" } }] });
    expect(await AsyncStorage.getAllKeys()).toEqual([ownerKey("onboarding-later", "owner-a")]);
  } finally { jest.useRealTimers(); }
});

test("an answer that arrives leaves no mark on the phone", async () => {
  open();
  await press("sport-running");
  expect(await AsyncStorage.getAllKeys()).toEqual([]);
});
