/* R8, points 2 et 5 : la première semaine. Après une séance, une question à la fois, sans rien de choisi ; une date en une touche ; un refus
   vaut trente jours ; le rappel se propose après la date ; deux jours choisis après deux séances font une semaine tenue. Les vrais écrans, un
   compte simulé, un jeudi à midi. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { TrainingLog } from "../src/core/types";
import { setLocaleForTests } from "../src/i18n";
import { ownerKey, readJSON } from "../src/lib/storage";

const mockNav = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), addListener: () => () => {}, isFocused: () => true };
const mockEtat: { logs: TrainingLog[]; user: Record<string, unknown>; lu: boolean; relire: () => void } = { logs: [], user: {}, lu: true, relire: () => {} };
const mockEnvoi = jest.fn(async (v: { prefs: Record<string, unknown> }) => { mockEtat.user = { ...mockEtat.user, ...v.prefs }; mockEtat.relire(); return {}; });
const mockProgramme = jest.fn(async (..._a: unknown[]) => "x"), mockDroit = { granted: false, canAskAgain: true }, mockDemande = jest.fn(async () => ({ granted: true })), mockExplique = jest.fn(async (..._a: unknown[]) => true);
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(), SchedulableTriggerInputTypes: { DATE: "date" }, getPermissionsAsync: async () => mockDroit, requestPermissionsAsync: () => mockDemande(), getAllScheduledNotificationsAsync: async () => [], cancelScheduledNotificationAsync: jest.fn(), scheduleNotificationAsync: (r: unknown) => mockProgramme(r),
  setNotificationCategoryAsync: async () => {}, setNotificationChannelGroupAsync: async () => {}, setNotificationChannelAsync: async () => {}, AndroidImportance: {}, AndroidNotificationVisibility: {},
}));
jest.mock("../src/components/Dialog", () => ({ ask: (...a: unknown[]) => mockExplique(...a) }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", isDiscovery: false }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => true, isOnline: () => true }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), ownerRpc: async () => null }));
jest.mock("../src/data/steps", () => ({ useSteps: () => ({ connected: false, refresh: jest.fn(async () => {}) }) }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => ({ rec: null }) }));
jest.mock("../src/data/live", () => ({ ...jest.requireActual("../src/data/live"), useLiveFlag: () => false, useSavedLive: () => null }));
jest.mock("../src/data/drafts", () => ({ ...jest.requireActual("../src/data/drafts"), useDrafts: () => ({ stored: null, timer: { elapsed: 0, started: null } }) }));
jest.mock("../src/components/AdBanner", () => ({ AdBanner: () => null, AdVisible: { Provider: ({ children }: { children: unknown }) => children } }));
jest.mock("../src/data/hooks", () => {
  const actual = jest.requireActual("../src/data/hooks"), { Progress } = jest.requireActual("../src/core"), { useReducer, useEffect, useMemo } = jest.requireActual("react");
  const rien = { isLoading: false, isRefetching: false, isFetching: false, error: null, refetch: jest.fn() };
  // Un envoi redessine, comme le cache du vrai compte.
  const useCompte = () => { const [, voir] = useReducer((n: number) => n + 1, 0); useEffect(() => { const avant = mockEtat.relire; mockEtat.relire = () => { avant(); voir(); }; return () => { mockEtat.relire = avant; }; }, []); return mockEtat.lu ? { game_state: { user: mockEtat.user } } : undefined; };
  return {
    ...actual,
    useProfile: () => ({ ...rien, data: useCompte() }),
    usePrefs: () => { const p = useCompte(), cle = JSON.stringify(p ?? null); return useMemo(() => actual.prefsOf(JSON.parse(cle)), [cle]); },
    useSavePrefs: () => ({ mutateAsync: mockEnvoi, mutate: mockEnvoi, isPending: false }),
    useLogs: () => { const logs = mockEtat.logs; return { ...rien, data: logs, logs, active: useMemo(() => Progress.activeLogs(logs), [logs]), archived: [], coverage: null }; },
    useGoals: () => ({ ...rien, data: [] }), useAdventure: () => ({ ...rien, data: null }), useSocial: () => ({ ...rien, data: null }),
  };
});
/* eslint-disable @typescript-eslint/no-require-imports */
const { HomeScreen } = require("../src/screens/home/HomeScreen");
const { ToastProvider } = require("../src/components/Toast");
const { noter } = require("../src/lib/premiereSemaine");
const { WeekGoalSheet } = require("../src/screens/settings/ChoiceSheets");
/* eslint-enable @typescript-eslint/no-require-imports */

const JEUDI = new Date(2026, 11, 24, 12), JOUR = 86_400_000;
const velo = (recul: number) => ({ id: `v${recul}`, user_id: "owner-a", sport: "cycling", unit: "km", val: 12, date: new Date(JEUDI.getTime() - recul * JOUR - 3_600_000).toISOString(), details: { duration: 40 }, archived_at: null, revision: 1, xp: 100, syncStatus: "confirmed" }) as unknown as TrainingLog;
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const plat = (s: unknown) => String(s).replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "");
const lire = (x: unknown, out: string[] = []): string[] => { if (typeof x === "string") out.push(x); else if (Array.isArray(x)) x.forEach((y) => lire(y, out)); else if (x && typeof x === "object") lire((x as { children?: unknown }).children, out); return out; };
const textes = () => plat(lire(screen.toJSON()).join(" ")).replace(/ +/g, " ");
const laisser = () => act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); jest.advanceTimersByTime(60); });
async function ouvrir(garde = new QueryClient({ defaultOptions: { queries: { retry: false } } }), Ecran = HomeScreen) {
  render(<QueryClientProvider client={garde}><SafeAreaProvider initialMetrics={metrics}><ToastProvider><Ecran navigation={mockNav} /></ToastProvider></SafeAreaProvider></QueryClientProvider>);
  await laisser(); await laisser();
  return garde;
}
const toucher = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); await laisser(); };
const jours = () => Object.values((mockEtat.user.schedule as { weeks?: Record<string, unknown> })?.weeks ?? {});

beforeEach(async () => {
  jest.useFakeTimers({ now: JEUDI, doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
  setLocaleForTests("fr"); jest.clearAllMocks(); await AsyncStorage.clear();
  Object.assign(mockEtat, { logs: [velo(0)], user: { onboardedAt: "2026-12-24T08:00:00Z" }, lu: true, relire: () => {} });
  Object.assign(mockDroit, { granted: false, canAskAgain: true });
});
afterEach(() => jest.useRealTimers());

test("après la première séance : une question, quatre réponses, rien de choisi, aucune notification demandée", async () => {
  await ouvrir();
  expect(screen.getByText("Ta prochaine séance, c’est quand ?")).toBeTruthy();
  expect(["quand-1", "quand-2", "quand-autre", "quand-non"].map((id) => [plat(screen.getByTestId(id).props.accessibilityLabel), screen.getByTestId(id).props.accessibilityState?.selected])).toEqual([["Demain", false], ["Dans 2 jours", false], ["Autre jour", false], ["Je ne sais pas", false]]);
  expect(textes()).not.toMatch(/ sur \d/);
  expect(mockExplique).not.toHaveBeenCalled();
  expect(mockDemande).not.toHaveBeenCalled();
});

test("« Demain » prévoit la même séance en une touche ; le rappel se propose ensuite, à l'heure choisie", async () => {
  await ouvrir();
  await toucher("quand-1");
  expect(jours()).toHaveLength(1);
  expect(plat(screen.getByTestId("accueil-posee").props.accessibilityLabel ?? textes())).toMatch(/Vélo.*Prévue demain/);
  expect(mockDemande).not.toHaveBeenCalled();
  await toucher("accueil-rappel");
  expect(mockDemande).not.toHaveBeenCalled();
  await toucher("rappel-soir");
  expect(mockExplique).toHaveBeenCalledTimes(1);
  expect(mockDemande).toHaveBeenCalledTimes(1);
  const [n] = mockProgramme.mock.calls.at(-1) as unknown as [{ identifier: string; trigger: { date: Date } }];
  expect([n.identifier, n.trigger.date]).toEqual(["titan.seance-prevue", new Date(2026, 11, 25, 18)]);
  expect(textes()).toMatch(/Prévue demain, rappel à 18[: ]/);
  await toucher("accueil-rappel"); await toucher("rappel-non");
  expect(textes()).not.toMatch(/rappel à/);
  expect(await readJSON(ownerKey("session-reminder", "owner-a"), null)).toBeNull();
});

test("notifications refusées : la séance reste prévue et l'écran le dit", async () => {
  mockDemande.mockResolvedValueOnce({ granted: false });
  await ouvrir(); await toucher("quand-2"); await toucher("accueil-rappel"); await toucher("rappel-matin");
  expect(mockProgramme).not.toHaveBeenCalled();
  expect(textes()).toMatch(/Pas de rappel : les notifications sont coupées/);
  expect(textes()).toMatch(/Prévue samedi 26 décembre/);
});

test("« Je ne sais pas » se tait trente jours, puis la question peut revenir", async () => {
  await ouvrir(); await toucher("quand-non");
  expect(screen.queryByTestId("accueil-quand")).toBeNull();
  mockEtat.user = { ...mockEtat.user, weeklyGoalSessions: 2 };
  for (const [n, attendue] of [[0, false], [29, false], [31, true]] as const) {
    screen.unmount();
    jest.setSystemTime(new Date(JEUDI.getTime() + n * JOUR));
    mockEtat.logs = [{ ...velo(0), id: `n${n}`, date: new Date(Date.now() - 3_600_000).toISOString() }, ...(n ? [velo(0)] : [])] as TrainingLog[];
    await ouvrir();
    expect(Boolean(screen.queryByTestId("accueil-quand"))).toBe(attendue);
  }
});

test("une séance d'hier notée à l'instant ouvre aussi la question ; sans elle, l'Accueil propose de la refaire", async () => {
  mockEtat.logs = [velo(1)];
  const garde = await ouvrir();
  expect(screen.queryByTestId("accueil-quand")).toBeNull();
  await act(async () => noter(garde, "owner-a")); await laisser();
  expect(screen.getByTestId("accueil-quand")).toBeTruthy();
});

test("après la deuxième séance : deux jours d'abord ; les choisir fait une semaine tenue, dès la première", async () => {
  mockEtat.logs = [velo(0), velo(1)];
  await ouvrir();
  expect(textes()).toMatch(/2 jours/);
  expect(textes()).not.toMatch(/ sur \d/);
  expect(screen.getByText("Combien de jours par semaine te conviennent ?")).toBeTruthy();
  expect(["combien-2", "combien-3", "combien-4", "combien-autre", "combien-non"].map((id) => [plat(screen.getByTestId(id).props.accessibilityLabel), screen.getByTestId(id).props.accessibilityState?.selected])).toEqual([["2 jours", false], ["3 jours", false], ["4 jours", false], ["Autre", false], ["Plus tard", false]]);
  expect(mockEnvoi).not.toHaveBeenCalled();
  await toucher("combien-2");
  expect(mockEnvoi).toHaveBeenCalledWith({ prefs: { weeklyGoalSessions: 2 } });
  expect(textes()).toMatch(/2 jours sur 2/);
  expect(textes()).toMatch(/Semaine tenue/);
});

test("trois jours choisis aussi se montrent tout de suite ; « Plus tard » se tait trente jours", async () => {
  mockEtat.logs = [velo(0), velo(1)];
  await ouvrir(); await toucher("combien-3");
  expect(textes()).toMatch(/2 jours sur 3/);
  screen.unmount(); await AsyncStorage.clear(); mockEtat.user = { onboardedAt: "x" };
  await ouvrir(); await toucher("combien-non");
  expect(screen.queryByTestId("accueil-combien")).toBeNull();
  expect(mockEtat.user.weeklyGoalSessions).toBeUndefined();
  screen.unmount(); await ouvrir();
  expect(screen.queryByTestId("accueil-combien")).toBeNull();
});

test("un compte qui a déjà 3 jours le garde : la question ne se pose pas", async () => {
  mockEtat.logs = [velo(0), velo(1), velo(20)]; mockEtat.user = { onboardedAt: "x", weeklyGoalSessions: 3 };
  await ouvrir();
  expect(screen.queryByTestId("accueil-combien")).toBeNull();
  expect(textes()).toMatch(/2 jours sur 3/);
});

test("le compte n'est pas encore lu : aucune question", async () => {
  mockEtat.lu = false; mockEtat.logs = [velo(0), velo(1)];
  await ouvrir();
  expect(screen.queryByTestId("accueil-combien")).toBeNull();
});

test("la feuille des jours visés s'ouvre sans réponse cochée quand rien n'est choisi", async () => {
  await ouvrir(undefined, WeekGoalSheet);
  for (let n = 1; n <= 7; n++) expect(screen.getByTestId(`week-goal-${n}`).props.accessibilityState).toMatchObject({ checked: false });
  await toucher("week-goal-3");
  expect(mockEtat.user.weeklyGoalSessions).toBe(3);
  expect(await readJSON(ownerKey("first-week", "owner-a"), null)).toEqual({ choisie: true });
});
