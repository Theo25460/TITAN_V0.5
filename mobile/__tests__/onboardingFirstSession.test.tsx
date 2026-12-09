import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { BackHandler } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "../src/components/Toast";
import { OnboardingScreen } from "../src/screens/auth/OnboardingScreen";

const mockSave = jest.fn();
const mockReset = jest.fn();
const mockPrefs = { favoriteSports: [] as string[], weeklyGoalSessions: 3 };
jest.mock("../src/data/hooks", () => ({
  usePrefs: () => mockPrefs,
  useSavePrefs: () => ({ mutateAsync: mockSave, isPending: false }),
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({ reset: mockReset }),
}));

const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
function open() {
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ToastProvider><OnboardingScreen /></ToastProvider>
    </SafeAreaProvider>,
  );
}
// B2 SIM-03 (changed on purpose): the screen opens on « Par quoi commences-tu ? »; the former steps are one touch away.
function start() {
  open();
  fireEvent.press(screen.getByTestId("onboarding-customize"));
}

describe("B2 SIM-03: the first screen is what the person came to do", () => {
  test("it opens on the intents, without the steps of preferences", () => {
    open();
    expect(screen.getByText("Par quoi commences-tu ?")).toBeTruthy();
    expect(screen.getByText("J’ai fini une séance")).toBeTruthy();
    expect(screen.getByTestId("onboarding-intent-start")).toBeTruthy();
    expect(screen.getByTestId("onboarding-intent-import")).toBeTruthy();
    expect(screen.queryByText("Combien de jours actifs par semaine ?")).toBeNull();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  test("a finished session: one sport, then the real form; favourites and rhythm are kept as they are", async () => {
    open();
    await act(async () => fireEvent.press(screen.getByTestId("sport-running")));
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect(mockSave).toHaveBeenCalledWith({ prefs: { favoriteSports: [], weeklyGoalSessions: 3, onboardedAt: expect.any(String) } });
    expect(mockReset).toHaveBeenCalledWith({ index: 1, routes: [{ name: "Tabs" }, { name: "SessionForm", params: { sport: "running" } }] });
  });

  test("the search finds a sport and opens its form", async () => {
    open();
    fireEvent.changeText(screen.getByTestId("sport-search"), "padel");
    await act(async () => fireEvent.press(screen.getByTestId("sport-result-padel")));
    expect(mockReset).toHaveBeenCalledWith({ index: 1, routes: [{ name: "Tabs" }, { name: "SessionForm", params: { sport: "padel" } }] });
  });

  test("start opens the Séance tab; import opens the history import", async () => {
    open();
    await act(async () => fireEvent.press(screen.getByTestId("onboarding-intent-start")));
    expect(mockReset).toHaveBeenLastCalledWith({ index: 0, routes: [{ name: "Tabs", params: { screen: "Record" } }] });
    await act(async () => fireEvent.press(screen.getByTestId("onboarding-intent-import")));
    expect(mockReset).toHaveBeenLastCalledWith({ index: 1, routes: [{ name: "Tabs" }, { name: "HistoryImport" }] });
  });

  test("C2-01: « Démarrer une séance » writes onboardedAt before it opens Séance, with nothing else (no consent)", async () => {
    open();
    await act(async () => fireEvent.press(screen.getByTestId("onboarding-intent-start")));
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect(mockSave.mock.calls[0]![0]).toEqual({ prefs: { favoriteSports: [], weeklyGoalSessions: 3, onboardedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/) } });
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

  test("two quick touches never start two destinations", async () => {
    let release!: () => void;
    mockSave.mockReturnValueOnce(new Promise<void>((resolve) => { release = resolve; }));
    open();
    act(() => {
      fireEvent.press(screen.getByTestId("sport-running"));
      fireEvent.press(screen.getByTestId("onboarding-intent-import"));
    });
    expect(mockSave).toHaveBeenCalledTimes(1);
    await act(async () => release());
    expect(mockReset).toHaveBeenCalledTimes(1);
    expect(mockReset).toHaveBeenCalledWith({ index: 1, routes: [{ name: "Tabs" }, { name: "SessionForm", params: { sport: "running" } }] });
  });

  test("a failed save keeps the person on the screen with a message, nothing opens", async () => {
    mockSave.mockRejectedValueOnce(new Error("Pas de réseau"));
    open();
    await act(async () => fireEvent.press(screen.getByTestId("sport-running")));
    expect(mockReset).not.toHaveBeenCalled();
    expect(screen.getByText("Préférences non enregistrées")).toBeTruthy();
    expect(screen.getByText("Par quoi commences-tu ?")).toBeTruthy();
  });

  test("Android back from the steps returns to the intents; on the intents it is left to the system", () => {
    const back = jest.spyOn(BackHandler, "addEventListener");
    try {
      open();
      act(() => { expect(back.mock.calls.at(-1)?.[1]({ type: "hardwareBackPress", timeStamp: Date.now() })).toBe(false); });
      fireEvent.press(screen.getByTestId("onboarding-customize"));
      expect(screen.getByText("Qu’est-ce que tu pratiques ?")).toBeTruthy();
      act(() => { expect(back.mock.calls.at(-1)?.[1]({ type: "hardwareBackPress", timeStamp: Date.now() })).toBe(true); });
      expect(screen.getByText("Par quoi commences-tu ?")).toBeTruthy();
    } finally {
      back.mockRestore();
    }
  });
});

beforeEach(() => {
  mockSave.mockReset().mockResolvedValue(undefined);
  mockReset.mockClear();
});

test("a short preview opens the real form for the sport shown", async () => {
  start();
  fireEvent.press(screen.getByTestId("sport-swimming"));
  fireEvent.press(screen.getByTestId("sport-running"));
  fireEvent.press(screen.getByTestId("onboarding-preview"));

  const preview = screen.getByTestId("onboarding-adventure-demo");
  // A preview, announced as one: it explains what a session triggers and claims no gain before the server check.
  expect(preview).toHaveTextContent(/Aperçu/);
  expect(preview).toHaveTextContent(/Rien n’est gagné avant cette vérification/);
  expect(preview).not.toHaveTextContent(/éligible|quête/);
  expect(preview).toHaveTextContent(/Natation/);
  expect(mockSave).not.toHaveBeenCalled();
  expect(mockReset).not.toHaveBeenCalled();

  await act(async () => fireEvent.press(screen.getByRole("button", { name: /saisir.*natation/i })));
  expect(mockSave).toHaveBeenCalledWith({ prefs: { favoriteSports: ["swimming", "running"], weeklyGoalSessions: 3, onboardedAt: expect.any(String), onboardingComplete: true } });
  expect(mockReset).toHaveBeenCalledWith({ index: 1, routes: [{ name: "Tabs" }, { name: "SessionForm", params: { sport: "swimming" } }] });
});

test("QG remains available after choosing a sport and skips the session", async () => {
  start();
  fireEvent.press(screen.getByTestId("sport-running"));
  fireEvent.press(screen.getByTestId("onboarding-preview"));
  await act(async () => fireEvent.press(screen.getByTestId("onboarding-later")));

  expect(mockSave).toHaveBeenCalledWith({ prefs: { favoriteSports: ["running"], weeklyGoalSessions: 3, onboardedAt: expect.any(String), onboardingComplete: true } });
  expect(mockReset).toHaveBeenCalledWith({ index: 0, routes: [{ name: "Tabs" }] });
});

test("without a chosen sport the session action opens the sport picker", async () => {
  start();
  fireEvent.press(screen.getByTestId("onboarding-next"));
  fireEvent.press(screen.getByTestId("onboarding-next"));
  expect(screen.queryByTestId("onboarding-adventure-demo")).toBeNull();
  await act(async () => fireEvent.press(screen.getByTestId("onboarding-finish")));

  expect(mockReset).toHaveBeenCalledWith({ index: 0, routes: [{ name: "Tabs", params: { screen: "Record" } }] });
});

test("a competing destination cannot replace a session launch already being saved", async () => {
  let finish!: () => void;
  mockSave.mockReturnValueOnce(new Promise<void>((resolve) => { finish = resolve; }));
  start();
  fireEvent.press(screen.getByTestId("sport-running"));
  fireEvent.press(screen.getByTestId("onboarding-preview"));
  act(() => {
    fireEvent.press(screen.getByTestId("onboarding-finish"));
    fireEvent.press(screen.getByTestId("onboarding-later"));
  });
  expect(mockSave).toHaveBeenCalledTimes(1);
  await act(async () => finish());

  expect(mockReset).toHaveBeenCalledTimes(1);
  expect(mockReset).toHaveBeenCalledWith({ index: 1, routes: [{ name: "Tabs" }, { name: "SessionForm", params: { sport: "running" } }] });
});

test("Android back returns from the shortcut preview with the chosen sport intact", () => {
  const back = jest.spyOn(BackHandler, "addEventListener");
  try {
    start();
    fireEvent.press(screen.getByTestId("sport-running"));
    fireEvent.press(screen.getByTestId("onboarding-preview"));
    act(() => { expect(back.mock.calls.at(-1)?.[1]({ type: "hardwareBackPress", timeStamp: Date.now() })).toBe(true); });
    expect(screen.getByTestId("sport-running").props.accessibilityState.selected).toBe(true);
    expect(mockReset).not.toHaveBeenCalled();
  } finally {
    back.mockRestore();
  }
});
