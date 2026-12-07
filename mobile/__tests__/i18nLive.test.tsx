/* C2 — the live domain in English and German: the GPS recording screen, the route library and the voice coach (its sentence and
   the voice it asks the phone for). French stays the reference: the other tests of these screens still read it byte for byte. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { render, screen } from "@testing-library/react-native";
import { setLocaleForTests } from "../src/i18n";

jest.mock("expo-speech", () => ({ speak: jest.fn(), stop: jest.fn() }));
jest.mock("../src/lib/gpsNative", () => {
  const { createRecorder } = jest.requireActual("../src/lib/gpsRecorder");
  const store = new Map<string, unknown>();
  const recorder = createRecorder({
    read: async (k: string) => store.get(k) ?? null,
    write: async (k: string, v: unknown) => void store.set(k, v),
    startUpdates: async () => {},
    stopUpdates: async () => {},
    updatesRunning: async () => false,
    now: () => Date.now(),
  });
  return { recorder, ensureLocationPermission: async () => "ok", getActiveOwner: async () => null, setActiveOwner: async () => {}, guardAccount: async () => {} };
});
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ status: "signedIn", owner: "owner-a" }) }));
jest.mock("../src/data/drafts", () => ({ saveDraft: jest.fn(async () => true) }));
jest.mock("../src/lib/exportFile", () => ({ shareTextFile: jest.fn(async () => undefined) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("../src/lib/reminders", () => ({ ensurePermission: async () => true }));
jest.mock("../src/lib/weekPlan", () => ({ useWeekPlan: () => ({ occurrences: [] }) }));
const mockLibrary = jest.fn();
jest.mock("../src/data/api", () => ({ routesLibrary: (...a: unknown[]) => mockLibrary(...a), routeGetV2: jest.fn(), routeDelete: jest.fn(), routeSaveV2: jest.fn(), routeRename: jest.fn() }));

/* eslint-disable @typescript-eslint/no-require-imports */
const Speech = require("expo-speech");
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { DialogHost, resetDialogs } = require("../src/components/Dialog");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
const { GpsRecordScreen } = require("../src/screens/session/GpsRecordScreen");
const { RoutesScreen } = require("../src/screens/session/RoutesScreen");
const { speak, splitAnnouncement } = require("../src/lib/voiceCoach");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { replace: jest.fn(), goBack: jest.fn(), navigate: jest.fn(), addListener: jest.fn(() => () => {}) };
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
    <SafeAreaProvider initialMetrics={metrics}><ToastProvider>{ui}<DialogHost /></ToastProvider></SafeAreaProvider>
  </QueryClientProvider>,
);
/** Every text on screen, joined (labels of buttons included). */
const said = () => screen.UNSAFE_root.findAll((n) => typeof n.type === "string" && (n.type as string) === "Text").map((n) => [n.props.children].flat().join("")).join("\n");
const ROUTE = { id: "11111111-1111-4111-8111-111111111111", sport: "running", startedAt: "2026-11-02T08:00:00.000Z", distanceM: 5300, durationS: 1800, ascentM: 42, points: 60, name: "Canal loop", origin: "recorded", summary: null };

beforeEach(async () => {
  resetDialogs();
  await AsyncStorage.clear();
  mockLibrary.mockReset();
  mockLibrary.mockResolvedValue({ routes: [ROUTE], legacy: false });
  (Speech.speak as jest.Mock).mockClear();
});
afterEach(() => setLocaleForTests("fr"));

describe.each([
  ["en", { why: "Why TITAN asks for your location", manual: /Enter the session by hand/, routes: "My routes", recorded: "Recorded", voice: "en-GB", km: /^1 kilometre in 5 minutes 33 seconds, pace 5 minutes 33 seconds per kilometre\.$/ }],
  ["de", { why: "Warum TITAN deinen Standort braucht", manual: /Einheit von Hand eingeben/, routes: "Meine Strecken", recorded: "Aufgezeichnet", voice: "de-DE", km: /^1 Kilometer in 5 Minuten 33 Sekunden, Pace 5 Minuten 33 Sekunden pro Kilometer\.$/ }],
] as const)("%s", (locale, want) => {
  beforeEach(() => setLocaleForTests(locale));

  test("the GPS recording screen speaks the language, with no French left", async () => {
    wrap(<GpsRecordScreen navigation={nav} route={{ params: { sport: "running" } }} />);
    expect(await screen.findByText(want.why)).toBeTruthy();
    const text = said();
    expect(text).toMatch(want.manual);
    expect(text).not.toMatch(/Pourquoi TITAN|Saisir la séance|Démarrer|Position GPS|Enregistrement|ta position/);
  });

  test("the route library speaks the language; the athlete's own route name is kept as typed", async () => {
    wrap(<RoutesScreen navigation={nav} route={{ params: {} }} />);
    expect(await screen.findByText("Canal loop")).toBeTruthy();
    const text = said();
    expect(text).toContain(want.routes);
    expect(text).toContain(want.recorded);
    expect(text).not.toMatch(/Mes parcours|Importer un GPX|Créer un parcours|Tes traces GPS|Enregistré\b|gardées pour toi/);
  });

  test("the voice coach says the split in the language, with that language's voice", () => {
    const line = splitAnnouncement(0.99, 1.0, 333, "pace");
    expect(line).toMatch(want.km);
    speak(line);
    expect(Speech.speak).toHaveBeenCalledWith(line, expect.objectContaining({ language: want.voice }));
  });
});

test("French is unchanged, with the French voice", () => {
  const line = splitAnnouncement(0.99, 1.0, 333, "pace");
  expect(line).toBe("1 kilomètre, en 5 minutes 33, allure 5 minutes 33 au kilomètre.");
  speak(line);
  expect(Speech.speak).toHaveBeenCalledWith(line, expect.objectContaining({ language: "fr-FR" }));
});
