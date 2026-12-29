/* L4, l'Accueil (ACC-01 à ACC-21) : de haut en bas, la semaine en un chiffre et ses sept jours ; la dernière séance racontée (F39) ; une seule
   proposition pour aujourd'hui ; un objectif ; la mission de l'aventure ; une séance d'avant ; un ami. Les vrais écrans et les vraies règles, sur des données inventées. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { Image } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { onlineManager, QueryClient, QueryClientProvider, QueryObserver } from "@tanstack/react-query";
import { Format, Sports } from "../src/core";
import type { Goal, TrainingLog } from "../src/core/types";
import { ancien } from "../test-fixtures/atlas";
import { ATLAS_IMAGES } from "../src/core/atlasImages.generated";
import { worldImages } from "../src/core/images";
import { atlasKey, oublierAtlasPourLesEssais, relireAtlas } from "../src/data/atlas";
import { flagsKey } from "../src/data/flags";
import { queryClient } from "../src/data/queryClient";
import { setLocaleForTests } from "../src/i18n";
import { enPanne } from "../src/ui/Panne";

const mockNav = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), addListener: () => () => {}, isFocused: () => true };
type Etat = { logs: TrainingLog[]; charge: boolean; /** Le carnet n'a rien rendu : refusé, ou en attente du réseau. */ panne: Error | "reseau" | null; goals: Goal[]; aventure: object | null; amis: object | null; prefs: object; sortie: object | null; direct: object | null; brouillon: object | null; avecDirect: boolean; decouverte: boolean; avis: object | null };
const mockState: Etat = { logs: [], charge: false, panne: null, goals: [], aventure: null, amis: null, prefs: {}, sortie: null, direct: null, brouillon: null, avecDirect: true, decouverte: false, avis: null };
const mockRelire = jest.fn(async () => {});
const mockTenue = jest.fn((): object | null => null);
/** Ce que le serveur dit du coaching (F3) ; rien par défaut. */
const mockCoach = jest.fn((_nom: string, _action?: string): unknown => null);
const mockCheer = jest.fn(async (_id: string): Promise<unknown> => ({ cheered: true, count: 1 })), mockDiscard = jest.fn(async (..._a: unknown[]) => {});
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", isDiscovery: mockState.decouverte }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => mockState.panne !== "reseau", isOnline: () => true }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), momentCheer: (id: string) => mockCheer(id), ownerRpc: async (_o: string, nom: string, p?: { p_action?: string }) => (nom === "titan_my_review_state_v1" ? mockState.avis : nom === "titan_cadence_week_status_v1" ? mockTenue() : mockCoach(nom, p?.p_action) ?? null) }));
jest.mock("../src/data/steps", () => ({ useSteps: () => ({ connected: false, refresh: jest.fn(async () => {}) }) }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => ({ rec: mockState.sortie }) }));
jest.mock("../src/data/live", () => ({ ...jest.requireActual("../src/data/live"), useLiveFlag: () => mockState.avecDirect, useSavedLive: () => mockState.direct }));
jest.mock("../src/data/drafts", () => ({ ...jest.requireActual("../src/data/drafts"), useDrafts: () => ({ stored: mockState.brouillon, timer: { elapsed: 0, started: null } }), discardDraft: (...a: unknown[]) => mockDiscard(...a) }));
jest.mock("../src/components/AdBanner", () => ({ AdBanner: () => null, AdVisible: { Provider: ({ children }: { children: unknown }) => children } }));
jest.mock("../src/data/hooks", () => {
  const actual = jest.requireActual("../src/data/hooks"), { Progress } = jest.requireActual("../src/core");
  const vus = new WeakMap(), actives = (l: object) => { if (!vus.has(l)) vus.set(l, Progress.activeLogs(l)); return vus.get(l); };
  const rien = { isLoading: false, isRefetching: false, isFetching: false, error: null, refetch: jest.fn() };
  return {
    ...actual,
    useLogs: () => ({ ...rien, data: mockState.charge ? undefined : mockState.logs, isLoading: mockState.charge, ...(mockState.panne ? { data: undefined, error: mockState.panne === "reseau" ? null : mockState.panne, fetchStatus: mockState.panne === "reseau" ? "paused" : "idle", refetch: mockRelire } : {}), logs: mockState.logs, active: actives(mockState.logs), archived: [], coverage: null }),
    usePrefs: () => ({ weeklyGoalSessions: 4, cadencePauses: [], favoriteSports: [], schedule: {}, onboardedAt: "x", notifications: {}, routines: [], ...mockState.prefs }),
    useProfile: () => ({ ...rien, data: { game_state: { user: {} } } }),
    useGoals: () => ({ ...rien, data: mockState.goals }),
    useAdventure: () => ({ ...rien, data: mockState.aventure }),
    useSocial: () => ({ ...rien, data: mockState.amis }),
  };
});
/* eslint-disable @typescript-eslint/no-require-imports */
const { HomeScreen } = require("../src/screens/home/HomeScreen");
const { TabFrame } = require("../src/navigation/TabTop");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
/** Un jeudi à midi : lundi et mardi sont faits, il reste trois jours. */
const JEUDI = new Date(2026, 11, 24, 12);
const jour = (recul: number) => { const d = new Date(JEUDI); d.setHours(9, 0, 0, 0); d.setDate(d.getDate() - recul); return d.toISOString(); };
let n = 0;
const log = (l: object) => ({ user_id: "owner-a", archived_at: null, revision: 1, xp: 300, syncStatus: "confirmed", ...l }) as unknown as TrainingLog;
const course = (recul: number, km = 8, min = 44) => log({ id: `c${++n}`, sport: "running", unit: "km", val: km, date: jour(recul), details: { duration: min } });
const muscu = (recul: number) => log({ id: `m${++n}`, sport: "muscu_gym", unit: "min", val: 65, date: jour(recul), details: { duration: 65 } });
const REGULIER = () => [course(2, 11.3, 62), muscu(3), ...Array.from({ length: 10 }, (_, k) => [course(k * 7 + 8), muscu(k * 7 + 10)]).flat()];
const plat = (s: unknown) => String(s).replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "");
const lire = (x: unknown, out: string[] = []): string[] => { if (typeof x === "string") out.push(x); else if (Array.isArray(x)) x.forEach((y) => lire(y, out)); else if (x && typeof x === "object") lire((x as { children?: unknown }).children, out); return out; };
const textes = () => plat(lire(screen.toJSON()).join(" ")).replace(/ +/g, " ");
const dit = (id: string) => plat(screen.getByTestId(id).props.accessibilityLabel);
const ouvrir = async () => {
  const garde = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={garde}><SafeAreaProvider initialMetrics={metrics}><HomeScreen navigation={mockNav} /></SafeAreaProvider></QueryClientProvider>);
  await act(async () => { jest.advanceTimersByTime(50); });
  return garde;
};
const CAMPAGNE = { id: "aube", chapter: 4, route: "effort", target: 3, effort_target: 180, evidence: { days: 2, effort: 95 } };

afterEach(() => { queryClient.removeQueries({ queryKey: flagsKey("owner-a") }); oublierAtlasPourLesEssais(); });
beforeEach(async () => {
  jest.useFakeTimers({ now: JEUDI, doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
  setLocaleForTests("fr"); jest.clearAllMocks(); mockTenue.mockReturnValue(null); mockCoach.mockImplementation(() => null); mockCheer.mockImplementation(async () => ({ cheered: true, count: 1 })); await AsyncStorage.clear();
  Object.assign(mockState, { logs: REGULIER(), charge: false, panne: null, goals: [], aventure: null, amis: null, prefs: {}, sortie: null, direct: null, brouillon: null, avecDirect: true, decouverte: false, avis: null });
});
afterEach(() => jest.useRealTimers());

test("ACC-01, ACC-02 : la semaine en un chiffre, son temps, qui ouvre les Statistiques ; toucher le chiffre règle les jours visés", async () => {
  await ouvrir();
  expect(textes()).toMatch(/2 jours sur 4/);
  expect(textes()).toMatch(/2 h 07 cette semaine/);
  fireEvent.press(screen.getByTestId("accueil-jours"));
  expect(mockNav.navigate).toHaveBeenCalledWith("WeekGoal");
  expect(dit("accueil-temps")).toBe("2 h 07 cette semaine, voir les Statistiques");
  fireEvent.press(screen.getByTestId("accueil-temps"));
  expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "Progress", params: { tab: "stats" } });
});

/** Le 24 à 20 h, avec une course finie à 18 h. */
const ceSoir = () => { jest.setSystemTime(new Date(2026, 11, 24, 20)); return log({ id: "soir", sport: "running", unit: "km", val: 9, date: new Date(2026, 11, 24, 18).toISOString(), details: { duration: 50 } }); };
test("ACC-01, ACC-02, ACC-06 : une séance de 18 h compte à 20 h, dans les jours, le temps, l'image et l'objectif", async () => {
  mockState.logs = [ceSoir(), ...REGULIER()];
  mockState.goals = [{ id: "g1", title: "100 km en décembre", metric: "distance", sport: null, target: 100, start_date: "2026-12-01", end_date: "2026-12-31", archived_at: null } as unknown as Goal];
  await ouvrir();
  expect(textes()).toMatch(/3 jours sur 4/);
  expect(textes()).toMatch(/2 h 57 cette semaine/);
  expect(dit("publication-soir")).toMatch(/^Course à pied, Aujourd’hui, 18:00, Distance 9 km, /);
  expect(dit("accueil-objectif")).toMatch(/, 44,3 km, encore 56 en 8 jours$/);
});
test("un compte neuf dont la première séance est du soir voit sa première semaine, pas « 0 jour »", async () => {
  mockState.logs = [ceSoir()];
  await ouvrir();
  expect(textes()).toMatch(/Ta première semaine/);
  expect(textes()).toMatch(/^\s*1 jour /);
});

test("ACC-03 : les sept jours, faits ou prévus ; chacun ouvre le Planning", async () => {
  mockState.prefs = { schedule: { saturday: { sport: "trail", minutes: 120 } } };
  await ouvrir();
  const jours = within(screen.getByTestId("accueil-semaine")).getAllByRole("button").map((j) => plat(j.props.accessibilityLabel));
  expect(jours).toHaveLength(7);
  expect(jours[0]).toBe("lundi 21, fait : Musculation en salle");
  expect(jours[1]).toBe("mardi 22, fait : Course à pied");
  expect(jours[2]).toBe("mercredi 23, repos");
  expect(jours[3]).toMatch(/^jeudi 24, aujourd’hui/);
  expect(jours[5]).toMatch(/^samedi 26, prévu : Trail/);
  fireEvent.press(within(screen.getByTestId("accueil-semaine")).getAllByRole("button")[5]!);
  expect(mockNav.navigate).toHaveBeenCalledWith("Plan", undefined);
});

test("ACC-04 : la séance prévue aujourd'hui part en un toucher, ou se note avec ses mesures", async () => {
  mockState.prefs = { schedule: { thursday: { sport: "running", minutes: 90, note: "Footing" } } };
  await ouvrir();
  const bloc = screen.getByTestId("accueil-aujourdhui");
  expect(textes()).toMatch(/Footing, 1 h 30/);
  expect(textes()).toMatch(/Prévue aujourd’hui, course à pied/);
  fireEvent.press(within(bloc).getByTestId("accueil-demarrer"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("LiveSession", { sport: "running", start: expect.objectContaining({ goal: { kind: "time", value: 90 } }) });
  fireEvent.press(within(bloc).getByTestId("accueil-deja"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("SessionForm", { sport: "running", mode: "done", prevue: { minutes: 90, km: null } });
});

test("ACC-01 : rien de prévu, « Refaire » reprend la séance habituelle ; « 10 min » démarre le même sport, dix minutes pour but", async () => {
  await ouvrir();
  const bloc = screen.getByTestId("accueil-aujourdhui");
  fireEvent.press(within(bloc).getByTestId("accueil-refaire"));
  const [, refaite] = mockNav.navigate.mock.calls.at(-1)!;
  expect(refaite).toEqual({ sport: expect.any(String), duplicateOf: expect.any(String) });
  const court = within(bloc).getByTestId("accueil-court");
  expect(textes()).toMatch(/10 min/);
  expect(plat(court.props.accessibilityLabel)).toBe(`Juste 10 minutes, ${Sports.label(refaite.sport).toLocaleLowerCase("fr-FR")}`);
  fireEvent.press(court);
  expect(mockNav.navigate).toHaveBeenLastCalledWith("LiveSession", { sport: refaite.sport, start: expect.objectContaining({ goal: { kind: "time", value: 10 } }) });
});

test("ACC-04 : sans séance en direct, un sport de distance ouvre le GPS, les autres le chronomètre du formulaire", async () => {
  mockState.avecDirect = false;
  mockState.prefs = { schedule: { thursday: { sport: "running", minutes: 45 } } };
  await ouvrir();
  fireEvent.press(screen.getByTestId("accueil-demarrer"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("GpsRecord", { sport: "running", start: expect.objectContaining({ goal: { kind: "time", value: 45 } }) });
  screen.unmount();
  mockState.prefs = { schedule: { thursday: { sport: "yoga", minutes: 45 } } };
  await ouvrir();
  fireEvent.press(screen.getByTestId("accueil-demarrer"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("SessionForm", { sport: "yoga", chrono: true });
});

test("ACC-05 : une séance commencée passe avant tout ; un brouillon peut être effacé, après une confirmation", async () => {
  mockState.prefs = { schedule: { thursday: { sport: "running", minutes: 45 } } };
  mockState.brouillon = { draft: { sport: "muscu_gym", durM: "30", exercises: [] }, updatedAt: JEUDI.getTime() };
  await ouvrir();
  expect(textes()).toMatch(/Musculation en salle/);
  expect(screen.queryByTestId("accueil-demarrer")).toBeNull();
  fireEvent.press(screen.getByTestId("accueil-reprendre"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("SessionForm", { sport: "muscu_gym" });
  fireEvent.press(screen.getByTestId("accueil-effacer"));
  expect(mockDiscard).not.toHaveBeenCalled();
  screen.unmount();
  mockState.brouillon = null; mockState.sortie = { sport: "running", status: "paused", startedAt: jour(0) };
  await ouvrir();
  expect(screen.queryByTestId("accueil-effacer")).toBeNull();
  fireEvent.press(screen.getByTestId("accueil-reprendre"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("GpsRecord", { sport: "running" });
});

test("ACC-06, ACC-21 : un objectif, ce qui est fait et ce qu'il reste", async () => {
  mockState.goals = [{ id: "g1", title: "100 km en décembre", metric: "distance", sport: null, target: 100, start_date: "2026-12-01", end_date: "2026-12-31", archived_at: null } as unknown as Goal];
  await ouvrir();
  expect(dit("accueil-objectif")).toMatch(/^100 km en décembre, \d+(,\d)? km, encore \d+(,\d)? en 8 jours$/);
  fireEvent.press(screen.getByTestId("accueil-objectif"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Goals", { objectif: "g1" });
});

test("N6 : Atlas ouvert, la rangée suit la vallée ; refermé, l'ancienne mission revient", async () => {
  mockState.aventure = { owner: "owner-a", version: 1, level: 5, xp: 10, selected_world: "aube", campaigns: [CAMPAGNE] };
  const drapeau = (on: boolean) => act(async () => { queryClient.setQueryData(flagsKey("owner-a"), { flags: { "screens.atlas": on } }); jest.advanceTimersByTime(20); }), image = (id: string) => within(screen.getByTestId(id, { includeHiddenElements: true })).UNSAFE_getAllByType(Image)[0]!.props.source;
  await drapeau(true);
  await ouvrir();
  // Rien n'est encore lu sur ce téléphone : la rangée ouvre la carte, sans inventer un nombre.
  expect(dit("accueil-aventure")).toBe("Aventure, Ouvrir la carte");
  await AsyncStorage.setItem(atlasKey("owner-a"), JSON.stringify({ ouvert: "2026-12-01", livre: {}, ...ancien({ aube: { n: 4 } }) }));
  await act(async () => { await relireAtlas("owner-a"); });
  expect(dit("accueil-aventure")).toBe("La vallée de l’Aube, 4 balises allumées");
  expect(image("accueil-aventure")).toBe(ATLAS_IMAGES["monde/aube"]);
  fireEvent.press(screen.getByTestId("accueil-aventure"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Tabs", { screen: "Adventure" });
  await drapeau(false);
  expect(dit("accueil-aventure")).toMatch(/pour la balise 4\.$/);
  // F39 (changé exprès) : plus aucune image peinte pour la mission, un signe suffit.
  expect(within(screen.getByTestId("accueil-aventure", { includeHiddenElements: true })).UNSAFE_queryAllByType(Image)).toHaveLength(0);
  expect(screen.UNSAFE_queryAllByType(Image).filter((x) => x.props.source === worldImages.valley || x.props.source === ATLAS_IMAGES["scenes/belvedere"])).toHaveLength(0);
});

test("Village ouvert : la rangée y mène, sans l'ancienne mission ni l'Atlas, même si son drapeau restait ouvert", async () => {
  mockState.aventure = { owner: "owner-a", version: 1, level: 5, xp: 10, selected_world: "aube", campaigns: [CAMPAGNE] };
  await act(async () => { queryClient.setQueryData(flagsKey("owner-a"), { flags: { "screens.village": true, "screens.atlas": true, "screens.hameau": true } }); jest.advanceTimersByTime(20); });
  await ouvrir();
  expect(dit("accueil-village")).toBe("Ton village, Chaque séance rapporte des pièces pour construire");
  expect(screen.queryByTestId("accueil-aventure")).toBeNull();
  fireEvent.press(screen.getByTestId("accueil-village"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Tabs", { screen: "Adventure" });
});

test("ACC-07 : la mission dit la même balise que l'Aventure", async () => {
  mockState.aventure = { owner: "owner-a", version: 1, level: 5, xp: 10, selected_world: "aube", campaigns: [CAMPAGNE] };
  await ouvrir();
  expect(dit("accueil-aventure")).toMatch(/, Encore 85 min d’effort pour la balise 4\.$/);
  fireEvent.press(screen.getByTestId("accueil-aventure"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Tabs", { screen: "Adventure" });
});

test("ACC-08 : deux séances et « Toutes »", async () => {
  await ouvrir();
  const bloc = screen.getByTestId("accueil-dernieres");
  // La plus récente a son image ; celle d'avant, une rangée. Deux séances en tout, jamais la même deux fois.
  expect(screen.getAllByTestId(/^publication-/).map((x) => x.props.testID)).toEqual([`publication-${mockState.logs[0]!.id}`]);
  fireEvent.press(screen.getByTestId(`publication-${mockState.logs[0]!.id}`));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("SessionDetail", { id: mockState.logs[0]!.id });
  expect(within(bloc).getAllByTestId(/^seance-/)).toHaveLength(1);
  fireEvent.press(within(bloc).getAllByTestId(/^seance-/)[0]!);
  expect(mockNav.navigate).toHaveBeenLastCalledWith("SessionDetail", { id: mockState.logs[1]!.id });
  fireEvent.press(screen.getByTestId("accueil-tout"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Tabs", { screen: "Progress", params: { tab: "sessions" } });
});

test("F39 : la séance racontée dit qu'elle n'est pas encore partie du téléphone, puis se tait une fois confirmée", async () => {
  const yoga = (etat: string) => log({ id: "y", sport: "yoga", unit: "min", val: 20, date: jour(0), details: { duration: 20 }, syncStatus: etat });
  mockState.logs = [yoga("pending"), course(3)];
  await ouvrir();
  expect(plat(lire(screen.getByTestId("publication-envoi").props.children).join(""))).toBe("Sur cet appareil");
  // À voix haute aussi, en dernier : e2e/flows/03-offline.yaml lit cette fin de phrase.
  expect(dit("publication-y")).toMatch(/^Yoga, .*, Sur cet appareil$/);
  screen.unmount();
  mockState.logs = [yoga("confirmed"), course(3)];
  await ouvrir();
  expect(screen.queryByTestId("publication-envoi")).toBeNull();
  expect(dit("publication-y")).not.toMatch(/Sur cet appareil/);
});

test("F39 : une séance notée à la main dit une phrase vraie ; un tracé en colonnes a son titre et sa valeur ; sinon rien", async () => {
  const id = () => mockState.logs[0]!.id;
  mockState.logs = [course(0, 5, 27), course(6, 5, 29), course(12, 5, 30)];
  await ouvrir();
  expect(screen.getByTestId("phrase-publiee")).toBeTruthy();
  expect(dit(`publication-${id()}`)).toMatch(/Ton record sur 5 km : 27 min, contre 29 min avant\.$/);
  screen.unmount();
  mockState.logs = [course(0, 5, 29.5), course(6, 5, 29), course(12, 5, 30)];
  await ouvrir();
  expect(plat(lire(screen.toJSON()).join(""))).toContain("Même allure que tes 2 dernières sorties de cette distance.");
  screen.unmount();
  // Une note écrite raconte déjà la séance.
  mockState.logs = [{ ...course(0, 5, 27), details: { duration: 27, note: "Footing tranquille" } } as TrainingLog, course(6, 5, 29), course(12, 5, 30)];
  await ouvrir();
  expect(screen.queryByTestId("phrase-publiee")).toBeNull();
  screen.unmount();
  // Moins bien que d'habitude : ses chiffres, sans commentaire.
  mockState.logs = [course(0, 5, 34), course(6, 5, 29), course(12, 5, 30), course(20, 8, 50)];
  await ouvrir();
  expect(screen.queryByTestId("phrase-publiee")).toBeNull();
  expect(screen.queryByTestId("titre-colonnes")).toBeNull();
  screen.unmount();
  mockState.logs = [log({ id: "km", sport: "running", unit: "km", val: 4, date: jour(0), details: { duration: 22, gpxStats: { splits: [330, 315, 340, 335].map((durationSeconds) => ({ distanceKm: 1, durationSeconds })) } } })];
  await ouvrir();
  expect(within(screen.getByTestId("titre-colonnes")).getByText(/La vitesse de chaque/)).toBeTruthy();
  expect(dit("publication-km")).toMatch(/La vitesse de chaque kilomètre, 5:15 \/km au mieux$/);
});

test("ACC-09 : un ami, et un bravo qui part une fois", async () => {
  mockState.amis = { moments: [{ id: "p1", kind: "session", title: "12 km de trail", detail: "1 h 20 · record", sport: "trail", created_at: jour(0), mine: false, visibility: "friends", author: { id: "u2", name: "Hélène", avatar: "scout" }, cheers: 0, cheered: false }] };
  await ouvrir();
  expect(textes()).toMatch(/Hélène, 12 km de trail/);
  const b = screen.getByTestId("accueil-bravo");
  expect(plat(b.props.accessibilityLabel)).toBe("Bravo à Hélène");
  await act(async () => { fireEvent.press(b); fireEvent.press(b); });
  expect(mockCheer).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId("accueil-bravo")).toBeNull();
});

test("un bravo déjà donné dans la Communauté n'est pas retiré, et la Communauté apprend celui de l'Accueil", async () => {
  const amis = { moments: [{ id: "p1", kind: "session", title: "12 km de trail", detail: "1 h 20", sport: "trail", created_at: jour(0), mine: false, visibility: "friends", author: { id: "u2", name: "Hélène", avatar: "scout" }, cheers: 0, cheered: false }] };
  mockState.amis = amis;
  let donne = true;
  mockCheer.mockImplementation(async () => { donne = !donne; return { cheered: donne, count: donne ? 1 : 0 }; });
  const garde = await ouvrir();
  garde.setQueryData(["social", "owner-a"], amis);
  await act(async () => { fireEvent.press(screen.getByTestId("accueil-bravo")); });
  expect(donne).toBe(true);
  expect(mockCheer).toHaveBeenCalledTimes(2);
  expect(screen.queryByTestId("accueil-bravo")).toBeNull();
  expect(garde.getQueryData(["social", "owner-a"])).toEqual({ moments: [expect.objectContaining({ id: "p1", cheered: true, cheers: 1 })] });
});

test.each([["refusé par le serveur", new Error("panne")], ["sans réseau ni copie", "reseau" as const]])("le carnet ne se lit pas (%s) : une phrase, « Réessayer », et le reste vit ; rien d'un débutant, aucun chiffre inventé", async (_nom, panne) => {
  Object.assign(mockState, { logs: [], panne, aventure: { campaign: CAMPAGNE }, goals: [{ id: "g1", user_id: "owner-a", title: "100 km en décembre", metric: "distance", sport: "running", target: 100, start_date: "2026-12-01", end_date: "2026-12-31", archived_at: null, revision: 1 }] });
  await ouvrir();
  expect(textes()).toMatch(/Impossible de charger tes séances\./);
  expect(textes()).not.toMatch(/Commence par|0 jour|100 km|Dernières séances/);
  expect(screen.getByTestId("accueil-aventure")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Réessayer" }));
  expect(mockRelire).toHaveBeenCalledTimes(1);
});

test("une séance prévue aujourd'hui se lance même si le carnet ne se lit pas", async () => {
  Object.assign(mockState, { logs: [], panne: "reseau", prefs: { schedule: { thursday: { sport: "running", minutes: 45, note: "Footing" } } } });
  await ouvrir();
  expect(textes()).toMatch(/Footing/);
  expect(textes()).not.toMatch(/Commence par|sur 1/);
});

test("sans réseau ni copie, une lecture s'arrête sans erreur : c'est une panne, ni une attente ni une liste vide", async () => {
  onlineManager.setOnline(false);
  try {
    const garde = new QueryClient({ defaultOptions: queryClient.getDefaultOptions() }), lecture = new QueryObserver(garde, { queryKey: ["x"], queryFn: async () => { throw new TypeError("Network request failed"); } }), arreter = lecture.subscribe(() => {});
    expect(enPanne(lecture.getCurrentResult())).toBe(false);
    await act(async () => { await jest.advanceTimersByTimeAsync(5000); });
    expect(lecture.getCurrentResult()).toMatchObject({ data: undefined, error: null, isLoading: false, fetchStatus: "paused" });
    expect(enPanne(lecture.getCurrentResult())).toBe(true);
    arreter();
  } finally { onlineManager.setOnline(true); }
});

test("ACC-17 : première visite, une phrase, un bouton, un relief et un point de départ ; aucun chiffre inventé", async () => {
  mockState.logs = [];
  await ouvrir();
  expect(textes()).toMatch(/Commence par ta séance d’aujourd’hui/);
  expect(dit("image-depart")).toBe("Des courbes de niveau et un point de départ");
  expect(screen.queryByTestId("publication")).toBeNull();
  expect(screen.queryByTestId("accueil-dernieres")).toBeNull();
  expect(screen.queryByTestId("accueil-semaine")).toBeNull();
  fireEvent.press(screen.getByTestId("accueil-noter"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("NewSession");
});

test("après la première séance : « Ta première semaine », puis la suivante à prévoir", async () => {
  mockState.logs = [course(0, 5, 30)];
  await ouvrir();
  expect(textes()).toMatch(/Ta première semaine/);
  expect(screen.queryByTestId("accueil-tout")).toBeNull();
  // R8 (changé exprès) : la rangée « Prévoir la prochaine » est devenue une question à réponse en une touche ; « Autre jour » ouvre la même feuille.
  expect(textes()).toMatch(/Ta prochaine séance, c’est quand \?/);
  fireEvent.press(screen.getByTestId("quand-autre"));
  expect(screen.getByTestId("pv-poser")).toBeTruthy();
});

test("ACC-20 : pendant la lecture du carnet, aucun texte et aucun chiffre", async () => {
  mockState.charge = true; mockState.logs = [];
  await ouvrir();
  expect(textes().trim()).toBe("");
});

test("ACC-18, ACC-19 : ni pas, ni volet, ni conseil ; la séance d'il y a un an tient en une rangée", async () => {
  mockState.logs = [...REGULIER(), log({ id: "an", sport: "trail", unit: "km", val: 21, date: new Date(2025, 11, 24, 9).toISOString(), details: { duration: 130 } })];
  await ouvrir();
  expect(textes()).not.toMatch(/ pas |Voir plus|énergie|intention|conseil|niveau|XP|undefined|NaN|\{/i);
  expect(dit("accueil-echo")).toMatch(/^Il y a un an, Trail, 21 km/);
  fireEvent.press(screen.getByTestId("accueil-echo"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("SessionDetail", { id: "an" });
});

/** Ce que l'ancienne voix de l'Accueil promettait (immersion.test) : jamais un reproche, dans aucune langue. */
test("après une longue absence : une reprise courte, aucun reproche et aucun compte des jours vides", async () => {
  for (const langue of ["fr", "en", "de"] as const) {
    setLocaleForTests(langue);
    mockState.logs = [course(45), course(48), muscu(52)];
    await ouvrir();
    expect(screen.getByTestId("accueil-aujourdhui")).toBeTruthy();
    expect(textes()).not.toMatch(/manqu|rat[ée]|retard|série|perdu|absen|inactif|\b45\b|miss|late\b|behind|lost|streak|inactive|verpasst|versäumt|verloren|Rückstand|inaktiv|Serie\b/i);
    screen.unmount();
  }
});
test("sans compte : garder ses séances, à la place de l'ami", async () => {
  mockState.decouverte = true;
  mockState.amis = { moments: [{ id: "p1", title: "x", created_at: jour(0), mine: false, cheered: false, author: { name: "A", avatar: "scout" } }] };
  await ouvrir();
  expect(screen.queryByTestId("accueil-ami")).toBeNull();
  fireEvent.press(screen.getByTestId("accueil-compte"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("SaveAccount");
});

test("texte à 200 % : « Bravo » passe sous le nom de l'ami, qui n'est jamais coupé ; à la taille habituelle, il reste à côté", async () => {
  const natif = jest.requireActual<typeof import("react-native")>("react-native");
  mockState.amis = { moments: [{ id: "p1", title: "12 km de trail", detail: "1 h 20", created_at: jour(0), mine: false, cheered: false, cheers: 0, author: { id: "u", name: "Hélène", avatar: "scout" } }] };
  for (const [fontScale, sens] of [[2, "column"], [1, "row"]] as const) {
    const taille = jest.spyOn(natif, "useWindowDimensions").mockReturnValue({ width: 320, height: 640, scale: 2, fontScale });
    await ouvrir();
    expect(natif.StyleSheet.flatten(screen.getByTestId("accueil-ami").props.style).flexDirection).toBe(sens);
    screen.unmount();
    taille.mockRestore();
  }
});

test("F38 : à 130 % sur 360 points, le temps passe sous les jours, au lieu de couper « sur 4 » ; à 115 % et sur 412, il reste à côté", async () => {
  const natif = jest.requireActual<typeof import("react-native")>("react-native");
  mockState.logs = [ceSoir(), ...REGULIER()];
  for (const [width, fontScale, sens] of [[360, 1.3, "column"], [360, 1.15, "row"], [412, 1.3, "row"], [360, 1, "row"]] as const) {
    const taille = jest.spyOn(natif, "useWindowDimensions").mockReturnValue({ width, height: 800, scale: 2, fontScale });
    await ouvrir();
    let n = screen.getByTestId("accueil-jours").parent; while (n && !natif.StyleSheet.flatten(n.props.style)?.flexDirection) n = n.parent;
    expect([width, fontScale, natif.StyleSheet.flatten(n!.props.style).flexDirection]).toEqual([width, fontScale, sens]);
    screen.unmount();
    taille.mockRestore();
  }
});

test("l'essentiel tient en 120 mots et 22 commandes, dans les trois langues", async () => {
  mockState.prefs = { schedule: { thursday: { sport: "running", minutes: 45 }, saturday: { sport: "trail", minutes: 120 } } };
  mockState.goals = [{ id: "g1", title: "100 km en décembre", metric: "distance", sport: null, target: 100, start_date: "2026-12-01", end_date: "2026-12-31", archived_at: null } as unknown as Goal];
  mockState.aventure = { owner: "owner-a", version: 1, level: 5, xp: 10, selected_world: "aube", campaigns: [CAMPAGNE] };
  mockState.amis = { moments: [{ id: "p1", title: "12 km de trail", detail: "1 h 20", created_at: jour(0), mine: false, cheered: false, cheers: 0, author: { id: "u", name: "Hélène", avatar: "scout" } }] };
  for (const langue of ["fr", "en", "de"] as const) {
    setLocaleForTests(langue);
    await ouvrir();
    const mots = (textes().match(/[\p{L}\p{N}]+(?:[’',.:/][\p{L}\p{N}]+)*/gu) || []).length;
    expect(mots).toBeLessThanOrEqual(120);
    expect(screen.getAllByRole("button").length).toBeLessThanOrEqual(22);
    expect(textes()).not.toMatch(/\{\w+\}|undefined|NaN/);
    screen.unmount();
  }
  expect(Format.duration(127)).toBeTruthy();
});

test("une semaine tenue donne ses crédits par la cloche : l'Accueil le demande une fois, la cloche a son point, et rien ne s'ajoute à l'écran", async () => {
  const semaine = (held: boolean) => ({ week: "2026-12-21", days: 3, target: 3, held, claimed: false, reward: 50 });
  const dansLaBarre = async (tenue: boolean) => {
    mockTenue.mockClear(); mockTenue.mockReturnValue({ current: semaine(tenue), previous: { ...semaine(false), week: "2026-12-14" } });
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><SafeAreaProvider initialMetrics={metrics}><TabFrame title="Jeudi" navigation={mockNav} testID="cadre"><HomeScreen navigation={mockNav} /></TabFrame></SafeAreaProvider></QueryClientProvider>);
    // Après le premier affichage, puis quand la réponse est arrivée.
    for (let i = 0; i < 3; i++) await act(async () => { jest.advanceTimersByTime(300); });
    expect(mockTenue).toHaveBeenCalledTimes(1);
    const vu = { point: Boolean(screen.queryByTestId("inbox-dot")), textes: textes() };
    screen.unmount();
    return vu;
  };
  const sans = await dansLaBarre(false), avec = await dansLaBarre(true);
  expect([sans.point, avec.point]).toEqual([false, true]);
  expect(avec.textes).toBe(sans.textes);
});

/* ---------- F3 : une conversation du coaching attend ---------- */
const seul = (r: Record<string, unknown>) => mockCoach.mockImplementation((nom: string, action?: string) => r[action ?? nom] ?? null);
test("F3 : l'Accueil d'un coach compte les sportifs qui lui ont écrit et mène à l'espace coach ; celui d'un sportif nomme son coach", async () => {
  const lien = { id: "l1", athlete_id: "owner-a", coach_id: "c", coach_name: "Hélène", paused: true };
  seul({ titan_feature_flags_v1: { flags: { "screens.coachtools": true } }, titan_coach_unread_v1: { s1: 2, s2: 1, s3: 0 }, snapshot: { owner: "owner-a", plan: null, links: [{ id: "s1", coach_id: "owner-a", athlete_id: "x" }, { id: "s2", coach_id: "owner-a", athlete_id: "y" }] } });
  await ouvrir();
  fireEvent.press(await screen.findByTestId("accueil-sportifs"));
  expect(dit("accueil-sportifs")).toMatch(/^2 sportifs t’ont écrit/);
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Coach");
  screen.unmount();
  seul({ titan_feature_flags_v1: { flags: { "screens.coachtools": true } }, titan_coach_unread_v1: { l1: 1 }, snapshot: { owner: "owner-a", plan: null, links: [lien] } });
  await ouvrir();
  fireEvent.press(await screen.findByTestId("accueil-coach-l1"));
  expect(dit("accueil-coach-l1")).toMatch(/^Hélène t’a écrit/);
  expect(mockNav.navigate).toHaveBeenLastCalledWith("MyCoach");
});
test("F3 : sans suivi, l'Accueil demande une seule fois s'il y en a un, et jamais qui a écrit ; un message lu ne laisse pas de rangée", async () => {
  seul({ titan_feature_flags_v1: { flags: { "screens.coachtools": true } }, titan_coach_unread_v1: { s1: 4 }, snapshot: { owner: "owner-a", plan: null, links: [] } });
  await ouvrir(); await act(async () => { jest.advanceTimersByTime(3000); });
  expect(mockCoach.mock.calls.filter(([, a]) => a === "snapshot")).toHaveLength(1);
  expect(mockCoach.mock.calls.filter(([n]) => n === "titan_coach_unread_v1")).toHaveLength(0);
  expect(screen.queryByTestId("accueil-messages")).toBeNull();
});

/* ---------- F36 : la séance acceptée d'un coach, et l'écart de la semaine ---------- */
test("F36 : la séance acceptée d'un coach est celle du jour, et son jour n'est plus en repos ; une séance proposée attend", async () => {
  const lien = { id: "l1", athlete_id: "owner-a", coach_id: "c", coach_name: "Hélène" }, tache = (id: string, status: string, sport: string, title: string, planned_date: string) => ({ id, status, sport, title, planned_date });
  mockState.logs = REGULIER();
  seul({ snapshot: { owner: "owner-a", plan: null, links: [lien] }, assignments: { rows: [tache("t1", "accepted", "running", "Footing en côte", "2026-12-24"), tache("t2", "accepted", "rowing", "Rameur doux", "2026-12-26"), tache("t3", "proposed", "yoga", "Yoga", "2026-12-25")] } });
  await ouvrir();
  await screen.findByText("Footing en côte");
  expect(textes()).toContain("Prévue aujourd’hui par Hélène, course à pied");
  const jours = within(screen.getByTestId("accueil-semaine")).getAllByRole("button").map((j) => plat(j.props.accessibilityLabel));
  expect(jours[3]).toMatch(/[Cc]ourse à pied/);
  expect(jours[4]).not.toMatch(/[Yy]oga/);
  expect(jours[5]).toMatch(/[Rr]ameur|[Aa]viron/);
  fireEvent.press(screen.getByTestId("accueil-deja"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("SessionForm", expect.objectContaining({ sport: "running" }));
  screen.unmount();
  // Une autre séance est déjà faite aujourd'hui : rien à démarrer, mais celle du coach se dit encore.
  mockState.logs = [muscu(0), ...REGULIER()];
  await ouvrir();
  fireEvent.press(await screen.findByTestId("accueil-du-coach-0"));
  expect(screen.queryByTestId("accueil-aujourdhui")).toBeNull();
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Plan", undefined);
});
test("F36 : l'écart de la semaine dit qu'il compare le même moment, dans les trois langues", async () => {
  mockState.logs = [course(0, 8, 82), ...[1, 2, 3, 4, 5].map((k) => course(k * 7 + 1))];
  for (const [langue, dit] of [["fr", /^À ce stade de la semaine, .+ de plus que ta moyenne$/], ["en", /^.+ more than your average at this point in the week$/], ["de", /^.+ mehr als dein Schnitt zu diesem Zeitpunkt der Woche$/]] as const) {
    setLocaleForTests(langue);
    await ouvrir();
    expect(plat(lire(screen.getByTestId("accueil-habitude").children).join(""))).toMatch(dit);
    screen.unmount();
  }
  setLocaleForTests("fr");
});

test("lot K : pendant une convalescence, seulement ce qui est fait ; ni but, ni séance proposée, et « Je reprends » tout en haut", async () => {
  mockState.prefs = { schedule: { thursday: { sport: "running", minutes: 90 }, saturday: { sport: "trail", minutes: 120 } } };
  mockState.goals = [{ id: "g1", title: "100 km en décembre", metric: "distance", sport: null, target: 100, start_date: "2026-12-01", end_date: "2026-12-31", archived_at: null } as unknown as Goal];
  queryClient.setQueryData(flagsKey("owner-a"), { flags: { "screens.village": true } });
  queryClient.setQueryData(["convalescence", "owner-a"], { depuis: "2026-12-20" });
  await ouvrir();
  expect(textes()).toMatch(/^\s*Tu te reposes Je reprends 2 jours /);
  expect(textes()).not.toMatch(/sur 4|encore \d|que ta moyenne|Prévue/);
  for (const id of ["accueil-aujourdhui", "accueil-objectif", "accueil-habitude"]) expect(screen.queryByTestId(id)).toBeNull();
  expect(within(screen.getByTestId("accueil-semaine")).getAllByRole("button").map((j) => plat(j.props.accessibilityLabel)).join()).not.toMatch(/prévu/);
  // Une séance commencée reste à finir.
  mockState.direct = { sport: "running", status: "paused" };
  screen.unmount(); await ouvrir();
  expect(screen.getByTestId("accueil-aujourdhui")).toBeTruthy();
  queryClient.removeQueries({ queryKey: ["convalescence", "owner-a"] });
});
