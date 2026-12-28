/* F24 : la fin d'une vraie séance, du vrai écran de résultat au vrai village. Un état nouveau prend la grande scène ; un petit changement n'a que sa
   ligne ; le personnage passe devant ; drapeau fermé, rien. Le contrat avec un faux hameau est tenu par personnage.test.tsx. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { flagsKey } from "../src/data/flags";
import { setLocaleForTests } from "../src/i18n";

const mock = { logs: [] as Record<string, unknown>[] }, mockNav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn() };
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), usePreventRemove: jest.fn(), useNavigation: () => mockNav }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", isDiscovery: false }) }));
jest.mock("../src/data/atlas", () => ({ ...jest.requireActual("../src/data/atlas"), useAtlasOuvert: () => false, useAtlasBilan: () => null, useAtlas: () => ({ vue: null }) }));
jest.mock("../src/data/hooks", () => ({
  ...jest.requireActual("../src/data/hooks"),
  useLogs: () => ({ logs: mock.logs, active: mock.logs, confirmed: mock.logs, archived: [], coverage: { complete: true } }),
  useProfile: () => ({ data: { level: 1, xp: 0, username: null } }),
  usePrefs: () => ({ weeklyGoalSessions: 7, cadencePauses: [] }),
  useSocial: () => ({ data: undefined }),
  useAdventure: () => ({ data: { owner: "owner-a", selected_world: null, level: 1, xp: 0, campaigns: [] }, isFetchedAfterMount: true, isFetching: false, isError: false }),
  useAdventureAction: () => ({ mutateAsync: jest.fn(async () => ({})) }),
  syncNow: jest.fn(async () => undefined),
}));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [], sending: false }), discard: jest.fn(), retryItem: jest.fn() }));
jest.mock("../src/data/receipts", () => ({ useReceipt: () => ({ log_id: "now", xp: 0, credits: 0, requested_xp: 0, level_after: 1, xp_after: 0, leveled_up: 0, reward_held: false }) }));
jest.mock("../src/ads/useSessionInterstitial", () => ({ useSessionInterstitial: () => async () => false }));
jest.mock("../src/lib/review", () => ({ maybeAskForReview: jest.fn(async () => false) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("../src/lib/motion", () => ({ useReducedMotion: () => true, reducedMotion: () => true }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => true }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { SessionResultScreen } = require("../src/screens/session/SessionResultScreen");
const { oublierHameauPourLesEssais } = require("../src/data/hameau");
const { oublierPersonnagePourLesEssais } = require("../src/data/personnage");
/* eslint-enable @typescript-eslint/no-require-imports */

const cache = { includeHiddenElements: true };
const memoire = async () => JSON.parse((await AsyncStorage.getItem("titan.hameau.v1:owner-a")) ?? "{}").memoire;
/** `n` jours actifs, un sur deux ; la séance qui vient d'être faite s'appelle « now ». */
const jours = (n: number) => Array.from({ length: n }, (_, i) => { const d = new Date(Date.now() - i * 2 * 864e5 - 6e4).toISOString(), id = i ? `d${i}` : "now"; return { id, client_event_id: id, sport: "running", date: d, created_at: d, val: 8, unit: "km", xp: 100, syncStatus: "confirmed", details: { duration: 40, distance: 8 } }; });
const finir = async (n: number, flags: Record<string, boolean>) => {
  mock.logs = jours(n);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  qc.setQueryData(flagsKey("owner-a"), { flags });
  render(<QueryClientProvider client={qc}><SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }}><ToastProvider><SessionResultScreen navigation={mockNav} route={{ key: "r", name: "SessionResult", params: { eventId: "now" } }} /></ToastProvider></SafeAreaProvider></QueryClientProvider>);
  await act(async () => {}); await act(async () => {});
};
const terminer = async () => { const t = Date.now(), horloge = jest.spyOn(Date, "now").mockReturnValue(t + 2000); await act(async () => { fireEvent.press(screen.getByTestId("result-done")); }); horloge.mockRestore(); };

beforeEach(async () => { await AsyncStorage.clear(); oublierHameauPourLesEssais(); oublierPersonnagePourLesEssais(); setLocaleForTests("fr"); jest.clearAllMocks(); });

test("un état nouveau : sa ligne, sa grande scène, puis l'écran se ferme ; l'état est vu", async () => {
  await finir(20, { "screens.hameau": true });
  expect(screen.getByTestId("result-hameau")).toBeTruthy();
  await terminer();
  expect(screen.getByTestId("hameau-etat-5", cache)).toBeTruthy();
  expect(mockNav.navigate).not.toHaveBeenCalled();
  await act(async () => { fireEvent.press(screen.getByTestId("hameau-continuer", cache)); });
  expect(screen.queryByTestId("hameau-scene", cache)).toBeNull();
  expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "QG" });
  expect((await memoire()).vu).toBe(5);
});

test("un petit changement : sa ligne, aucune grande scène", async () => {
  await finir(25, { "screens.hameau": true });
  expect(screen.getByTestId("result-hameau")).toBeTruthy();
  await terminer();
  expect(screen.queryByTestId("hameau-scene", cache)).toBeNull();
  expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "QG" });
});

test("le même jour qu'une pièce du personnage : lui en grand, le village en une ligne et encore à découvrir", async () => {
  await finir(100, { "screens.hameau": true, "screens.personnage": true });
  expect(screen.getByTestId("result-hameau")).toBeTruthy();
  await terminer();
  expect(screen.getByTestId("personnage-scene", cache)).toBeTruthy();
  expect(screen.queryByTestId("hameau-scene", cache)).toBeNull();
  expect((await memoire())?.vu ?? 1).toBeLessThan(9);
});

test("drapeau fermé : rien du village", async () => {
  await finir(20, {});
  expect(screen.queryByTestId("result-hameau")).toBeNull();
  await terminer();
  expect(screen.queryByTestId("hameau-scene", cache)).toBeNull();
  expect(await AsyncStorage.getItem("titan.hameau.v1:owner-a")).toBeNull();
});
