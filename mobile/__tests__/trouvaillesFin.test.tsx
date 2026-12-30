/* F25 : la fin d'une vraie séance, du vrai écran de résultat au carnet. La trouvaille a sa ligne puis sa scène ; le personnage passe devant elle, elle
   passe devant le hameau ; une seule grande scène ; drapeau fermé ou séance ancienne, rien. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { flagsKey } from "../src/data/flags";
import { queryClient } from "../src/data/queryClient";
import { partieVillage } from "../test-fixtures/village";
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
const { oublierTrouvaillesPourLesEssais } = require("../src/data/trouvailles");
const { oublierPersonnagePourLesEssais } = require("../src/data/personnage");
const village = require("../src/data/village") as typeof import("../src/data/village");
const { TrouvaillesScreen } = require("../src/screens/trouvailles/Trouvailles");
/* eslint-enable @typescript-eslint/no-require-imports */

const cache = { includeHiddenElements: true };
const memoire = async () => JSON.parse((await AsyncStorage.getItem("titan.trouvailles.v1:owner-a")) ?? "{}");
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

beforeEach(async () => { await AsyncStorage.clear(); oublierHameauPourLesEssais(); oublierTrouvaillesPourLesEssais(); oublierPersonnagePourLesEssais(); setLocaleForTests("fr"); jest.clearAllMocks(); });

const F25 = { "screens.trouvailles": true }, dit = (id: string) => String([screen.getByTestId(id, cache).props.children].flat().join(""));

test("une trouvaille : sa ligne, sa scène, puis l'écran se ferme ; elle est vue", async () => {
  await finir(4, F25);
  expect(screen.getByTestId("result-trouvaille")).toBeTruthy();
  await terminer();
  expect(dit("scene-titre")).toBe("Gland");
  expect(dit("scene-rang").replace(/[\u00a0\u202f\u2060]/g, " ").replace(/ +/g, " ")).toBe("Le chemin : 4 sur 10");
  expect(mockNav.navigate).not.toHaveBeenCalled();
  await act(async () => { fireEvent.press(screen.getByTestId("trouvaille-continuer", cache)); });
  expect(screen.queryByTestId("trouvaille-scene", cache)).toBeNull();
  expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "QG" });
  expect((await memoire()).carnet.vues).toContain("gland");
});

test("la toute première séance : le renardeau arrive, et la première trouvaille est dans la même scène", async () => {
  await finir(1, F25);
  await terminer();
  expect(dit("scene-titre")).toBe("Un renardeau te suit");
  expect(screen.getByTestId("scene-gain-rougegorge", cache)).toBeTruthy();
});

test("le jour où le renard grandit : lui en grand, la trouvaille avec lui, et la page complète le dit", async () => {
  await finir(12, F25);
  await terminer();
  expect(dit("scene-titre")).toBe("Ton renard a grandi");
  expect(screen.getAllByTestId(/^scene-gain-/, cache).length).toBeGreaterThan(0);
  // Dans la ligne du résultat, et dans la scène.
  expect(screen.getAllByText(/Page complète/, cache)).toHaveLength(2);
});

test("une journée sans trouvaille : ni ligne ni scène, la séance se termine comme avant", async () => {
  await finir(13, F25);
  expect(screen.queryByTestId(/^result-(trouvaille|compagnon)$/)).toBeNull();
  await terminer();
  expect(screen.queryByTestId("trouvaille-scene", cache)).toBeNull();
  expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "QG" });
});

test("une seule grande scène : la trouvaille passe devant le hameau, qui garde sa ligne et sa nouveauté", async () => {
  await finir(20, { ...F25, "screens.hameau": true });
  expect(screen.getByTestId("result-hameau")).toBeTruthy();
  await terminer();
  expect(screen.getByTestId("trouvaille-scene", cache)).toBeTruthy();
  expect(screen.queryByTestId("hameau-scene", cache)).toBeNull();
  expect(JSON.parse((await AsyncStorage.getItem("titan.hameau.v1:owner-a")) ?? "{}").memoire?.vu ?? 1).toBeLessThan(5);
});

test("une seule grande scène : le personnage passe devant la trouvaille, qui garde sa ligne et reste à découvrir", async () => {
  await finir(100, { ...F25, "screens.personnage": true });
  expect(screen.getByTestId("result-trouvaille")).toBeTruthy();
  await terminer();
  expect(screen.getByTestId("personnage-scene", cache)).toBeTruthy();
  expect(screen.queryByTestId("trouvaille-scene", cache)).toBeNull();
});

test("drapeau fermé : rien, et rien de gardé", async () => {
  await finir(4, {});
  expect(screen.queryByTestId(/^result-(trouvaille|compagnon)$/)).toBeNull();
  await terminer();
  expect(screen.queryByTestId("trouvaille-scene", cache)).toBeNull();
  expect(await AsyncStorage.getItem("titan.trouvailles.v1:owner-a")).toBeNull();
});

/* Le village ouvert, c'est son renard qui rapporte, une fois sa tanière bâtie. « screens.trouvailles » ne change rien. */
describe("le renard du village", () => {
  const batir = async (renard: number) => {
    const { etat } = partieVillage({ fin: (s) => ({ ...s, batiments: { ...(s.batiments as object), ecurie: 1, renard } }) });
    await AsyncStorage.setItem(village.villageKey("owner-a"), JSON.stringify({ base: { etat, le: etat.jour }, actes: [], vu: { memoire: {}, changes: {}, dites: [] }, montre: null }));
    queryClient.setQueryData(flagsKey("owner-a"), { flags: { "screens.village": true } });
    await act(async () => { await village.relireVillage("owner-a").catch(() => undefined); });
  };
  beforeEach(() => { village.oublierVillagePourLesEssais(); });
  afterEach(() => { queryClient.clear(); });

  test("sans tanière, une séance ne rapporte rien à l'écran", async () => {
    await batir(0);
    await finir(4, { "screens.village": true, ...F25 });
    expect(screen.queryByTestId(/^result-(trouvaille|compagnon)$/)).toBeNull();
  });
  test("la tanière bâtie : sa ligne, puis sa scène avec le renard qui porte ; rien n'est noté pour le compagnon du jeu à part", async () => {
    await batir(1);
    await finir(12, { "screens.village": true });
    expect(screen.getByText(/^Ton renard rapporte\s:\s/)).toBeTruthy();
    await terminer();
    expect(dit("scene-titre")).toMatch(/^Ton renard te rapporte/);
    expect(screen.getByTestId("scene-compagnon", cache)).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByTestId("trouvaille-continuer", cache)); });
    const m = await memoire();
    expect(m.carnet.vues.length).toBeGreaterThan(0);
    expect(m.compagnon).toBeUndefined();
  });
  test("sa page : le titre de la tanière, un seul renard, et rien à choisir", async () => {
    await batir(1);
    mock.logs = jours(6);
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    qc.setQueryData(flagsKey("owner-a"), { flags: { "screens.village": true } });
    render(<QueryClientProvider client={qc}><SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }}><TrouvaillesScreen /></SafeAreaProvider></QueryClientProvider>);
    await act(async () => {}); await act(async () => {});
    expect(mockNav.setOptions).toHaveBeenCalledWith({ title: "Tanière du renard" });
    expect(screen.getByTestId("compagnon-renard-assis")).toBeTruthy();
    expect(screen.queryByTestId("compagnon-choisir")).toBeNull();
    expect(screen.queryByTestId("compagnon-reste")).toBeNull();
    expect(mockNav.navigate).not.toHaveBeenCalled();
  });
});
