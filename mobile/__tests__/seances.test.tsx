/* L3, Progrès, Séances (PRO-12, PRO-36, ACS-01, NAV-23, et B2 SIM-10 pour les filtres) : une rangée d'outils, des mois au total discret,
   une rangée par séance, le calendrier, les archives et les parcours dans le menu. Le vrai écran, des séances inventées. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { TrainingLog } from "../src/core/types";
import { setLocaleForTests } from "../src/i18n";
import { Format, Progress } from "../src/core";
import { Reponses } from "../src/core/reponses";
import { annee } from "../src/lib/annee";
import { choisirFiltre, oublierFiltres } from "../src/lib/progresFiltre";

const mockState: { logs: TrainingLog[]; archived: TrainingLog[] } = { logs: [], archived: [] };
const mockQ = (data: unknown) => ({ data, isLoading: false, isRefetching: false, isFetching: false, error: null, refetch: jest.fn() });
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => true, isOnline: () => true }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn() }) }));
jest.mock("../src/data/hooks", () => {
  const actual = jest.requireActual("../src/data/hooks");
  const { Progress } = jest.requireActual("../src/core");
  return {
    ...actual,
    useLogs: () => ({ ...mockQ(mockState.logs), logs: mockState.logs, active: Progress.activeLogs(mockState.logs), archived: mockState.archived, pending: [], confirmed: mockState.logs, coverage: null }),
    useProfile: () => mockQ({ id: "owner-a", is_elite: false }),
  };
});

/* eslint-disable @typescript-eslint/no-require-imports */
const { JournalScreen } = require("../src/screens/progress/JournalScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 412, height: 915 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const id = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
const row = (i: number, sport: string, date: string, o: Partial<TrainingLog> = {}): TrainingLog => ({
  id: id(i), user_id: "owner-a", sport, category: "cardio", unit: "min", val: 30, xp: 10, revision: 1, archived_at: null, date, details: { duration: 30 }, ...o,
}) as TrainingLog;
const nav = () => ({ navigate: jest.fn(), setParams: jest.fn(), setOptions: jest.fn() });
const show = async (navigation: object, params: object | null = null) => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SafeAreaProvider initialMetrics={metrics}>
        {params ? <JournalScreen navigation={navigation} route={{ key: "j", name: "Journal", params }} /> : <JournalScreen tab navigation={navigation} route={{ key: "p", name: "Progress", params: {} }} />}
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
  await act(async () => {});
};
const plat = (s: string) => s.replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "");
const lire = (x: unknown): string => (typeof x === "string" ? x : Array.isArray(x) ? x.map(lire).join(" ") : x && typeof x === "object" ? lire((x as { children?: unknown }).children) : "");
const textes = () => plat(lire(screen.toJSON()));
const rangees = () => screen.queryAllByTestId(/^seance-/).map((x) => plat(String(x.props.accessibilityLabel)));

beforeAll(() => { jest.useFakeTimers({ now: new Date(2026, 10, 18, 12), doNotFake: ["nextTick", "setImmediate", "clearImmediate", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame", "requestIdleCallback", "cancelIdleCallback", "performance"] }); });
afterAll(() => jest.useRealTimers());
beforeEach(async () => {
  setLocaleForTests("fr"); oublierFiltres(); await AsyncStorage.clear();
  mockState.logs = [
    row(1, "running", "2026-11-18T08:00:00Z", { unit: "km", val: 8.2, details: { duration: 45.1 } }),
    row(2, "yoga", "2026-11-17T08:00:00Z", { val: 40, details: { duration: 40, note: "Étirements du dos" } }),
    row(3, "muscu_gym", "2026-11-03T08:00:00Z", { unit: "kg", val: 80, details: { duration: 65, exercises: [{ name: "Développé couché", kind: "weighted", volume: 1200, setRows: [{ weight: 80, reps: 5 }, { weight: 80, reps: 5 }, { weight: 80, reps: 5 }] }] } as never }),
    row(4, "bouldering", "2026-10-28T08:00:00Z", { val: 90, details: { duration: 90, extras: { climbing_discipline: "Bloc", grade_system: "Fontainebleau bloc", max_done: "6C", successful_routes: 5, attempts: 8 } } as never }),
  ];
  mockState.archived = [row(9, "cycling", "2026-10-01T08:00:00Z", { archived_at: "2026-11-01T08:00:00Z" })];
});

test("PRO-36 : une seule rangée d'outils ; les mois et leur total ; une rangée par séance, sans XP", async () => {
  await show(nav());
  expect(screen.getAllByTestId("rangee-filtres")).toHaveLength(1);
  const outils = within(screen.getByTestId("rangee-filtres"));
  expect(outils.getAllByRole("button").map((b) => b.props.testID)).toEqual(["progres-sport", "seances-chercher", "seances-calendrier", "seances-menu"]);
  expect(textes()).toMatch(/Novembre\s+3 séances, 2 h 30/);
  expect(textes()).toMatch(/Octobre\s+1 séance, 1 h 30/);
  expect(rangees()).toEqual([
    "Course à pied, Aujourd’hui, 45 min, 8,2 km, 5:30 /km", // une première distance n'est pas un record
    "Yoga, Hier, 40 min",
    "Musculation en salle, record, Mardi 3, 1 h 05, 1,2 t, 3 séries",
    "Escalade bloc, record, Mercredi 28, 1 h 30, 6C, 5 réussies",
  ]);
  expect(textes()).not.toMatch(/XP|journal|Archives|Mes parcours/i);
  // Le signe d'un record n'est pas qu'une couleur : il a une forme, et un mot pour l'oreille.
  expect(screen.getAllByTestId("row-mark")).toHaveLength(2);
});

test("F39 : le total du mois est celui de Statistiques et du Profil, même quand une musculation n'a pas de durée notée", async () => {
  mockState.logs = [
    row(1, "running", "2026-11-18T08:00:00Z", { unit: "km", val: 8.2, details: { duration: 45.1 } }),
    row(2, "muscu_gym", "2026-11-16T08:00:00Z", { unit: "kg", val: 1200, details: { exercises: [{ name: "Développé couché", kind: "weighted", volume: 1200, setRows: [{ weight: 80, reps: 8 }, { weight: 80, reps: 8 }] }] } }),
  ];
  const total = annee(mockState.logs).total, dit = plat(Format.duration(total));
  expect(total).toBeGreaterThan(46);
  await show(nav());
  expect(textes()).toContain(`2 séances, ${dit}`);
  const stats = Reponses.construire(Progress.activeLogs(mockState.logs), { sport: "", periode: "3m", now: new Date() });
  expect(plat(Format.duration(stats.totaux.minutes))).toBe(dit);
});

test("le signe d'un record reste au jour où la marque est tombée, pas à la dernière séance qui l'égale", async () => {
  const bloc = (i: number, date: string) => row(i, "bouldering", date, { val: 90, details: { duration: 90, extras: { climbing_discipline: "Bloc", grade_system: "Fontainebleau bloc", max_done: "6C", successful_routes: 5 } } as never });
  mockState.logs = [bloc(1, "2026-11-18T08:00:00Z"), bloc(2, "2026-11-11T08:00:00Z")];
  await show(nav());
  expect(rangees().map((r) => r.includes("record"))).toEqual([false, true]);
});

test("un mois d'une autre année porte son année", async () => {
  mockState.logs = [row(1, "yoga", "2025-12-04T08:00:00Z")];
  await show(nav());
  expect(textes()).toContain("Décembre 2025");
});

test("PRO-12 : le sport se choisit dans une feuille, reste nommé tant qu'il filtre, et se retire seul", async () => {
  await show(nav());
  fireEvent.press(screen.getByTestId("progres-sport"));
  fireEvent.press(screen.getByTestId("progres-sport-running"));
  expect(rangees()).toHaveLength(1);
  expect(screen.getByTestId("progres-sport")).toHaveProp("accessibilityLabel", "Course à pied");
  fireEvent.press(screen.getByTestId("progres-sport"));
  fireEvent.press(screen.getByTestId("progres-sport-tous"));
  expect(rangees()).toHaveLength(4);
  // Le choix fait dans Statistiques vaut ici.
  act(() => choisirFiltre("owner-a", { sport: "yoga" }));
  expect(rangees()).toHaveLength(1);
});

test("chercher : le nom du sport, un exercice, une note, sans accent ; fermer rend toute la liste", async () => {
  await show(nav());
  fireEvent.press(screen.getByTestId("seances-chercher"));
  const champ = () => screen.getByTestId("seances-recherche");
  for (const [mot, attendu] of [["developpe", "Musculation"], ["etirements", "Yoga"], ["course", "Course"]] as const) {
    fireEvent.changeText(champ(), mot);
    expect(rangees()).toHaveLength(1);
    expect(rangees()[0]).toContain(attendu);
  }
  fireEvent.changeText(champ(), "natation");
  expect(textes()).toContain("Aucune séance ne correspond.");
  fireEvent.press(screen.getByTestId("seances-fermer-recherche"));
  expect(rangees()).toHaveLength(4);
});

test("une recherche que le filtre du sport rend vide le dit, et cherche dans tous les sports en un toucher", async () => {
  await show(nav());
  act(() => choisirFiltre("owner-a", { sport: "running" }));
  fireEvent.press(screen.getByTestId("seances-chercher"));
  fireEvent.changeText(screen.getByTestId("seances-recherche"), "etirements");
  expect(textes()).toContain("Aucune séance de course à pied ne correspond.");
  fireEvent.press(screen.getByTestId("seances-tous"));
  expect(rangees()).toHaveLength(1);
  expect(rangees()[0]).toContain("Yoga");
});

test("Archives et Mes parcours sont dans le menu", async () => {
  const navigation = nav();
  await show(navigation);
  fireEvent.press(screen.getByTestId("seances-menu"));
  expect(screen.getByTestId("journal-archives")).toHaveProp("accessibilityLabel", "Archives, 1 séance");
  fireEvent.press(screen.getByTestId("journal-archives"));
  expect(navigation.navigate).toHaveBeenLastCalledWith("Journal", { archived: true });
  fireEvent.press(screen.getByTestId("seances-menu"));
  fireEvent.press(screen.getByTestId("journal-routes"));
  expect(navigation.navigate).toHaveBeenLastCalledWith("Routes");
});

test("toutes les séances archivées : le menu reste, avec les archives et les parcours", async () => {
  mockState.logs = [];
  const n = nav();
  await show(n);
  expect(within(screen.getByTestId("rangee-filtres")).getAllByRole("button").map((b) => b.props.testID)).toEqual(["seances-menu"]);
  fireEvent.press(screen.getByTestId("seances-menu"));
  fireEvent.press(screen.getByTestId("journal-archives"));
  expect(n.navigate).toHaveBeenCalledWith("Journal", { archived: true });
  // Un carnet archivé n'est pas un carnet neuf.
  expect(textes()).toContain("Toutes tes séances sont archivées.");
  expect(textes()).not.toContain("Ta première séance");
});

test("une semaine sans séance le dit, sans parler de première séance", async () => {
  await show(nav(), { weekStart: new Date(2026, 0, 5).getTime() });
  expect(textes()).toContain("Aucune séance sur cette période.");
  expect(textes()).not.toContain("Ta première séance");
});

test("« Semaine du 1er juin »", async () => {
  const navigation = nav();
  await show(navigation, { weekStart: new Date(2026, 5, 1).getTime() });
  expect(navigation.setOptions).toHaveBeenLastCalledWith({ title: "Semaine du 1er juin" });
});

test("les archives ont leur page et leur titre ; le retour ramène aux séances", async () => {
  const navigation = nav();
  await show(navigation, { archived: true });
  expect(navigation.setOptions).toHaveBeenLastCalledWith({ title: "Archives" });
  expect(rangees()).toHaveLength(1);
  expect(rangees()[0]).toContain("Vélo");
});

test("une semaine a sa page : seulement ses séances, et de quoi revenir à toutes", async () => {
  const navigation = nav();
  choisirFiltre("owner-a", { sport: "bouldering" }); // le filtre de l'onglet ne cache rien d'une semaine ouverte par un lien
  await show(navigation, { weekStart: new Date(2026, 10, 16).getTime() });
  expect(navigation.setOptions).toHaveBeenLastCalledWith({ title: expect.stringMatching(/^Semaine du 16 novembre$/) });
  expect(rangees()).toHaveLength(2);
  fireEvent.press(screen.getByText("Voir toutes les séances"));
  expect(navigation.navigate).toHaveBeenLastCalledWith("Tabs", { screen: "Progress", params: { tab: "sessions" } });
});

test("le calendrier : un mois, l'icône du sport dans la case, des zones de 48 px, un jour ouvre sa séance", async () => {
  const navigation = nav();
  mockState.logs = [...mockState.logs, row(5, "running", "2026-11-17T18:00:00Z", { unit: "km", val: 5, details: { duration: 30 } })];
  await show(navigation);
  fireEvent.press(screen.getByTestId("seances-calendrier"));
  expect(textes()).toContain("Novembre 2026");
  const jours = screen.getAllByTestId(/^jour-/);
  expect(jours).toHaveLength(30);
  for (const j of jours) expect(StyleSheet.flatten(j.props.style).height).toBe(48);
  expect(plat(String(screen.getByTestId("jour-2026-11-03").props.accessibilityLabel))).toBe("mardi 3 novembre, Musculation en salle");
  expect(screen.getByTestId("jour-2026-11-05").props.accessibilityRole).toBeUndefined();
  // Deux séances le même jour : le jour les montre, puis chacune s'ouvre.
  fireEvent.press(screen.getByTestId("jour-2026-11-17"));
  expect(navigation.navigate).not.toHaveBeenCalled();
  expect(screen.getAllByTestId(/^jour-seance-/)).toHaveLength(2);
  fireEvent.press(screen.getByTestId(`jour-seance-${id(5)}`));
  expect(navigation.navigate).toHaveBeenLastCalledWith("SessionDetail", { id: id(5) });
  fireEvent.press(screen.getByTestId("seances-calendrier"));
  fireEvent.press(screen.getByTestId("calendrier-avant"));
  fireEvent.press(screen.getByTestId("jour-2026-10-28"));
  expect(navigation.navigate).toHaveBeenLastCalledWith("SessionDetail", { id: id(4) });
});

test("rien encore : une phrase et un bouton ; un sport sans séance propose tous les sports", async () => {
  mockState.logs = []; mockState.archived = [];
  const navigation = nav();
  await show(navigation);
  expect(textes()).toContain("Ta première séance s’écrira ici.");
  fireEvent.press(screen.getByTestId("seances-noter"));
  expect(navigation.navigate).toHaveBeenLastCalledWith("NewSession");
  screen.unmount();
  mockState.logs = [row(1, "yoga", "2026-11-17T08:00:00Z")];
  choisirFiltre("owner-a", { sport: "running" });
  await show(navigation);
  expect(textes()).toContain("Aucune séance de course à pied pour l’instant.");
  fireEvent.press(screen.getByTestId("seances-tous"));
  expect(rangees()).toHaveLength(1);
});

test("une séance qui attend la personne le dit sur sa rangée", async () => {
  mockState.logs = [row(1, "yoga", "2026-11-17T08:00:00Z", { syncStatus: "error", syncReason: "Durée impossible" } as never), row(2, "yoga", "2026-11-16T08:00:00Z", { syncStatus: "pending" } as never)];
  await show(nav());
  expect(rangees()).toEqual(["Yoga, Hier, 30 min, À corriger", "Yoga, Lundi 16, 30 min, Sur cet appareil"]);
});

test("trois langues, sans mot français ni accolade ; un filtre appliqué n'est jamais coupé", async () => {
  for (const langue of ["en", "de"] as const) {
    setLocaleForTests(langue);
    choisirFiltre("owner-a", { sport: null });
    await show(nav());
    expect(textes()).not.toMatch(/\{|\}|séance|réussies|Aujourd|Hier|novembre|octobre/i);
    for (const x of screen.getByTestId("progres-sport").findAll((n: { type: unknown; props: { numberOfLines?: number } }) => n.type === "Text")) expect(x.props.numberOfLines).toBeUndefined();
    screen.unmount();
  }
});
