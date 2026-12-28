/* L1 (PRF-06, PRF-07, NAV-03, NAV-19): Réglages. Four groups in the order of the mission, the current value at the end of each row, nothing
   that does not work on the phone in hand, and the choices as native sheets. */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { getLocalePreference, setLocaleForTests, setLocalePreference } from "../src/i18n";
import fs from "node:fs";
import path from "node:path";

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
const mockNav = { navigate: mockNavigate, goBack: mockGoBack };
const mockAlert = jest.fn();
const mockSignOut = jest.fn(async () => undefined);
const mockSave = jest.fn(async (_v: unknown) => ({}));
let mockPrefs: { cadencePauses?: string[]; favoriteSports?: string[] } = {};
let mockAuth: Record<string, unknown> = {};
let mockItems: unknown[] = [];
let mockOnline = true;
let mockPlus: boolean | undefined = false;
let mockReduced = false;
let mockStored: Record<string, unknown> = {};
let mockProfile: Record<string, unknown> | undefined;
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav }));
jest.mock("../src/components/Dialog", () => ({ Alert: { alert: (...a: unknown[]) => mockAlert(...a) } }));
const mockToast = jest.fn();
jest.mock("../src/components/Toast", () => ({ useToast: () => mockToast }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "a", useAuth: () => ({ owner: "a", email: "camille@example.test", isDiscovery: false, signOut: mockSignOut, ...mockAuth }) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "a", items: mockItems }) }));
jest.mock("../src/data/logsCache", () => ({ readLogsCache: async () => ({ logs: [1, 2, 3] }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));
jest.mock("../src/lib/motion", () => ({ useReducedMotion: () => mockReduced, reducedMotion: () => mockReduced }));
jest.mock("../src/lib/storage", () => ({ ...jest.requireActual("../src/lib/storage"), readJSON: async (k: string, fallback: unknown) => mockStored[k] ?? fallback }));
jest.mock("../src/data/hooks", () => ({
  useProfile: () => ({ data: mockProfile }),
  usePrefs: () => ({ weeklyGoalSessions: 4, cadencePauses: [], favoriteSports: ["running", "climbing"], ...mockPrefs }),
  useAtelier: () => ({ data: mockPlus === undefined ? undefined : { plus: { active: mockPlus } } }),
  useSavePrefs: () => ({ mutateAsync: mockSave, isPending: false }),
}));
/* eslint-disable @typescript-eslint/no-require-imports */
const { SettingsScreen } = require("../src/screens/settings/SettingsScreen");
const { LanguageSheet, WeekGoalSheet } = require("../src/screens/settings/ChoiceSheets");
const { SportsScreen } = require("../src/screens/settings/SportsScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const show = async (el: React.ReactElement = <SettingsScreen />, garmin?: object) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  if (garmin) qc.setQueryData(["garmin", "a"], garmin);
  render(<QueryClientProvider client={qc}><SafeAreaProvider initialMetrics={metrics}>{el}</SafeAreaProvider></QueryClientProvider>);
  await act(async () => {});
  return qc;
};
const rows = (group: string) => within(screen.getByTestId(`settings-${group}`)).getAllByTestId(/^set-/).map((r) => r.props.testID.slice(4));
const said = (id: string) => screen.getByTestId(`set-${id}`).props.accessibilityLabel as string;

beforeEach(() => {
  jest.clearAllMocks();
  mockAuth = {}; mockPrefs = {}; mockItems = []; mockOnline = true; mockPlus = false; mockReduced = false; mockStored = {};
  mockProfile = { username: "Camille", privacy: { publicProfile: true } };
});
afterEach(() => setLocaleForTests("fr"));

test("four groups, in the order of the mission", async () => {
  await show();
  expect(screen.getAllByRole("header").map((h) => h.props.children)).toEqual(["Sport", "Application", "Mes données", "Compte"]);
  expect(rows("sport")).toEqual(["sports", "week-goal", "sources"]);
  expect(rows("app")).toEqual(["notifications", "language", "appearance", "animations", "haptics"]);
  expect(rows("data")).toEqual(["import", "export", "privacy", "refresh"]);
  expect(rows("account")).toEqual(["account", "password", "subscription", "help", "legal", "logout", "delete"]);
});

test("sessions that wait have their row, only while there are some", async () => {
  mockItems = [{}, {}];
  await show();
  expect(rows("data")).toEqual(["import", "export", "pending", "privacy", "refresh"]);
  expect(said("pending")).toBe("Envois en attente, 2");
  fireEvent.press(screen.getByTestId("set-pending"));
  expect(mockNavigate).toHaveBeenLastCalledWith("Pending");
});

test("each row says its current value", async () => {
  mockStored = { "titan.reminders.v1:a": { weeklyRecap: true, training: false, days: [], hour: 18, minute: 0 }, "titan.pedometer-on.v1:a": true };
  mockPlus = true;
  mockReduced = true;
  await show(undefined, { linked: true, enabled: true });
  expect(said("sports")).toBe("Mes sports, Course à pied et 1 de plus");
  expect(said("week-goal")).toBe("Jours visés par semaine, 4 jours");
  expect(said("sources")).toBe("Sources, Garmin, Compteur TITAN");
  expect(said("notifications")).toBe("Notifications, Activées");
  expect(said("language")).toBe("Langue, Français");
  expect(screen.getByText("Réduites")).toBeTruthy();
  expect(said("export")).toBe("Exporter, 3 séances");
  expect(said("privacy")).toBe("Confidentialité, Profil trouvable");
  expect(said("account")).toBe("Nom et e-mail, Camille");
  expect(said("subscription")).toBe("Abonnement, TITAN+ actif");
});

test("a value that is not known yet is not invented", async () => {
  mockPlus = undefined;
  mockProfile = undefined;
  await show();
  expect(said("sports")).toBe("Mes sports");
  expect(said("week-goal")).toBe("Jours visés par semaine");
  expect(said("subscription")).toBe("Abonnement");
  expect(said("privacy")).toBe("Confidentialité");
  expect(said("sources")).toBe("Sources, Voir l’état");
  expect(said("notifications")).toBe("Notifications, Désactivées");
});

test.each([
  ["sports", "Sports"], ["week-goal", "WeekGoal"], ["sources", "Sources"], ["notifications", "Notifications"], ["language", "Language"],
  ["import", "HistoryImport"], ["export", "DataExport"], ["privacy", "Privacy"], ["account", "Account"], ["password", "Password"],
  ["subscription", "TitanPlus"], ["help", "Help"], ["legal", "Legal"], ["delete", "DeleteAccount"],
])("« %s » opens %s: the portrait, the gear, the row, three touches from Accueil", async (id, route) => {
  await show();
  fireEvent.press(screen.getByTestId(`set-${id}`));
  expect(mockNavigate).toHaveBeenLastCalledWith(route);
});

test("signing out asks first; with sessions that wait it says they stay on the phone", async () => {
  mockItems = [{}];
  await show();
  fireEvent.press(screen.getByTestId("set-logout"));
  expect(mockSignOut).not.toHaveBeenCalled();
  const [title, text, buttons] = mockAlert.mock.calls[0] as [string, string, { text: string; style?: string; onPress?: () => void }[]];
  expect(title).toMatch(/^Se déconnecter/);
  expect(text).toMatch(/1 séance n’a pas encore été envoyée/);
  buttons.find((b) => b.style === "destructive")!.onPress!();
  expect(mockSignOut).toHaveBeenCalledTimes(1);
});

test("AUD-33: a trial account is offered to be saved first; it has no password to change", async () => {
  mockAuth = { isDiscovery: true, email: null };
  await show();
  expect(rows("account")).toEqual(["save-account", "account", "subscription", "help", "legal", "logout", "delete"]);
  fireEvent.press(screen.getByTestId("set-save-account"));
  expect(mockNavigate).toHaveBeenLastCalledWith("SaveAccount");
  fireEvent.press(screen.getByTestId("set-logout"));
  expect(mockAlert.mock.calls[0][0]).toBe("Ton compte d’essai sera perdu");
});

test("offline, reading the server again is not offered as possible", async () => {
  mockOnline = false;
  await show();
  fireEvent.press(screen.getByTestId("set-refresh"));
  expect(screen.getByText("Disponible avec une connexion.")).toBeTruthy();
});

test.each([["ios", /android|google play|santé connect|health connect/i], ["android", /iphone|ios\b|app store/i]] as const)("on %s, no row names another device", async (os, other) => {
  const real = Platform.OS;
  Object.defineProperty(Platform, "OS", { value: os, configurable: true });
  try {
    for (const locale of ["fr", "en", "de"] as const) {
      setLocaleForTests(locale);
      await show();
      expect(JSON.stringify(screen.toJSON())).not.toMatch(other);
      screen.unmount();
    }
  } finally { Object.defineProperty(Platform, "OS", { value: real, configurable: true }); }
});

test("Langue is a sheet of choices; choosing applies at once and closes it", async () => {
  await setLocalePreference("fr").catch(() => {}); // the storage is not there under jest; the choice itself is applied
  await show(<LanguageSheet navigation={mockNav} />);
  expect(screen.getAllByRole("radio").map((r) => r.props.testID)).toEqual(["language-system", "language-fr", "language-en", "language-de"]);
  expect(screen.getByTestId("language-fr").props.accessibilityState.checked).toBe(true);
  await act(async () => { fireEvent.press(screen.getByTestId("language-de")); });
  expect(mockGoBack).toHaveBeenCalledTimes(1); // the sheet leaves first (aboveWork.test.tsx plays it with the real navigation)
  await waitFor(() => expect(getLocalePreference()).toBe("de"));
  await setLocalePreference("fr").catch(() => {});
});

test("Jours visés: one to seven, saved with the same preference as the planning", async () => {
  await show(<WeekGoalSheet navigation={mockNav} />);
  expect(screen.getAllByRole("radio")).toHaveLength(7);
  expect(screen.getByTestId("week-goal-4").props.accessibilityState.checked).toBe(true);
  await act(async () => { fireEvent.press(screen.getByTestId("week-goal-5")); });
  expect(mockSave).toHaveBeenCalledWith({ prefs: { weeklyGoalSessions: 5 } });
  expect(mockGoBack).toHaveBeenCalledTimes(1);
});

test("Jours visés: this week on pause, and back; the other weeks on pause are kept", async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 24, 12), doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
  mockPrefs = { cadencePauses: ["2026-11-02"] };
  await show(<WeekGoalSheet navigation={mockNav} />);
  const pause = () => screen.getByTestId("week-pause");
  expect(pause().props.accessibilityState).toMatchObject({ checked: false });
  await act(async () => { fireEvent.press(pause()); });
  expect(mockSave).toHaveBeenCalledWith({ prefs: { cadencePauses: ["2026-11-02", "2026-12-21"] } });
  expect(mockGoBack).not.toHaveBeenCalled();
  screen.unmount();
  mockPrefs = { cadencePauses: ["2026-11-02", "2026-12-21"] };
  await show(<WeekGoalSheet navigation={mockNav} />);
  expect(pause().props.accessibilityState).toMatchObject({ checked: true });
  await act(async () => { fireEvent.press(pause()); });
  expect(mockSave).toHaveBeenLastCalledWith({ prefs: { cadencePauses: ["2026-11-02"] } });
  jest.useRealTimers();
});

test("Jours visés, while the profile has not been read: nothing is ticked, and the default of the application is a real choice", async () => {
  mockProfile = undefined;
  await show(<WeekGoalSheet navigation={mockNav} />);
  expect(screen.getAllByRole("radio").some((r) => r.props.accessibilityState.checked)).toBe(false);
  await act(async () => { fireEvent.press(screen.getByTestId("week-goal-4")); });
  expect(mockSave).toHaveBeenCalledWith({ prefs: { weeklyGoalSessions: 4 } });
});

test("Jours visés, offline or refused: the sheet stays open and says why", async () => {
  mockOnline = false;
  await show(<WeekGoalSheet navigation={mockNav} />);
  await act(async () => { fireEvent.press(screen.getByTestId("week-goal-5")); });
  expect(mockSave).not.toHaveBeenCalled();
  expect(screen.getByText("Ce choix demande une connexion.")).toBeTruthy();
  screen.unmount();
  mockOnline = true;
  mockSave.mockRejectedValueOnce(new Error("x"));
  await show(<WeekGoalSheet navigation={mockNav} />);
  await act(async () => { fireEvent.press(screen.getByTestId("week-goal-5")); });
  expect(screen.getByText("Choix non enregistré.")).toBeTruthy();
  expect(mockGoBack).not.toHaveBeenCalled();
});

/* Ce que gardait l'offre « Un cap pour la suite ? » après une séance (retirée en L2) : un sport, des jours, un refus dit. */
test("Mes sports, Jours visés : rien ne s'enregistre sans un choix ; les sports partent dans l'ordre choisi ; un refus se dit et le choix reste", async () => {
  await show(<WeekGoalSheet navigation={mockNav} />);
  screen.unmount();
  mockPrefs = { favoriteSports: ["yoga"] };
  await show(<SportsScreen />);
  const garder = () => screen.getByLabelText("Enregistrer mes sports");
  expect(garder().props.accessibilityState.disabled).toBe(true);
  expect(mockSave).not.toHaveBeenCalled();
  await act(async () => { fireEvent.press(screen.getByTestId("sport-yoga")); });
  await act(async () => { fireEvent.press(screen.getByTestId("sport-running")); });
  await act(async () => { fireEvent.press(screen.getByTestId("sport-yoga")); });
  mockSave.mockRejectedValueOnce(new Error("Network offline"));
  await act(async () => { fireEvent.press(garder()); });
  expect(mockSave).toHaveBeenCalledWith({ prefs: { favoriteSports: ["running", "yoga"] } });
  expect(mockToast).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "err", title: "Non enregistré" }));
  expect(garder().props.accessibilityState.disabled).toBe(false);
  await act(async () => { fireEvent.press(garder()); });
  expect(mockSave).toHaveBeenCalledTimes(2);
  expect(mockToast).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "ok" }));
});

test("NAV-14: a row and the screen it opens carry the same words", async () => {
  // Read from the source: both sides use the same key of the catalogue.
  const settings = fs.readFileSync(path.join(__dirname, "../src/screens/settings/SettingsScreen.tsx"), "utf8");
  const root = fs.readFileSync(path.join(__dirname, "../src/navigation/RootNavigator.tsx"), "utf8");
  const pairs = [...settings.matchAll(/title=\{t\("(common\.nav\.\w+)"\)\}[^\n]*?navigate\("(\w+)"\)/g)].map((m) => [m[2], m[1]]);
  expect(pairs.length).toBeGreaterThan(8);
  // These three open as a sheet, which writes its own title.
  const sheets = fs.readFileSync(path.join(__dirname, "../src/screens/settings/ChoiceSheets.tsx"), "utf8");
  expect(sheets).toMatch(/AppearanceSheet[\s\S]*title=\{t\("common\.nav\.appearance"\)\}/);
  for (const [route, key] of pairs) if (!["Language", "Appearance", "WeekGoal"].includes(route!)) expect(root).toMatch(new RegExp(`name="${route}"[^\\n]*t\\("${key}"\\)`));
});
