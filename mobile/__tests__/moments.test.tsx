/* L3 (PRO-30) : la page Carrière devient la période « Depuis le début » de Statistiques, et ce qu'elle seule montrait a sa page, Grands
   moments. Les vraies règles (CareerRules) sur des séances inventées. */
import { act, render, screen, within } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { TrainingLog } from "../src/core/types";
import { setLocaleForTests } from "../src/i18n";
import { yearProjection } from "../src/lib/habits";

const mockNavigate = jest.fn();
jest.mock("@react-navigation/native", () => { const nav = { navigate: (...a: unknown[]) => mockNavigate(...a), goBack: jest.fn() }; return { ...jest.requireActual("@react-navigation/native"), useNavigation: () => nav }; });
jest.mock("../src/components/LifeChapters", () => ({ LifeChapters: () => null }));

const NOW = new Date();
let id = 0;
const log = (sport: string, daysAgo: number, unit: string, val: number, details: object = {}) => ({ id: `s${++id}`, sport, unit, val, date: new Date(NOW.getTime() - daysAgo * 86400000).toISOString(), details });
let mockLogs: ReturnType<typeof log>[] = [];
let mockSteps: { day: string; steps: number }[] | null = null;
let mockLoading = false;
jest.mock("../src/data/career", () => ({
  useCareer: (range: string) => ({ career: jest.requireActual("../src/core").CareerRules.build(mockLogs, { range, stepDays: mockSteps }), loading: mockLoading, stepsLoading: false, error: null }),
}));

jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../src/data/hooks"), useLogs: () => ({ active: mockLogs }) }));

import { CareerScreen } from "../src/screens/progress/CareerScreen";
import { MomentsScreen, nomEtape } from "../src/screens/progress/MomentsScreen";
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const show = (E: () => React.JSX.Element | null = MomentsScreen) => render(<SafeAreaProvider initialMetrics={metrics}><E /></SafeAreaProvider>);
const plat = (s: string) => s.replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "");
const lire = (n: unknown): string => (typeof n === "string" ? n : Array.isArray(n) ? n.map(lire).join(" ") : n && typeof n === "object" ? lire((n as { children?: unknown }).children) : "");
const textes = () => plat(lire(screen.toJSON()));
beforeEach(() => { setLocaleForTests("fr"); mockNavigate.mockReset(); mockLogs = []; mockSteps = null; mockLoading = false; id = 0; });

test("l'ancienne page Carrière ouvre Statistiques, depuis le début", async () => {
  show(CareerScreen);
  await act(async () => {});
  expect(mockNavigate).toHaveBeenCalledWith("Tabs", { screen: "Progress", params: { tab: "stats", periode: "tout" } });
});

test("sans séance : une phrase, aucun chiffre", () => {
  show();
  expect(textes()).toBe("Tes grands moments s’écrivent avec tes séances.");
});

test("un coureur, un cycliste et de la musculation : distances par allure de déplacement, pas à part, étapes ; jamais de calories", () => {
  mockLogs = [
    log("running", 3, "km", 10.4, { duration: 55, elevation: 90 }),
    log("cycling", 5, "km", 105, { duration: 270, elevation: 900 }),
    log("muscu_gym", 7, "kg", 80, { duration: 60, exercises: [{ name: "Squat", kind: "weighted", setRows: [{ weight: 80, reps: 5 }, { weight: 80, reps: 5 }] }] }),
    log("swimming", 9, "m", 1500, { duration: 40 }),
  ];
  mockSteps = [{ day: new Date(NOW.getTime() - 86400000).toISOString().slice(0, 10), steps: 9000 }];
  show();
  const cumuls = within(screen.getByTestId("moments-cumuls"));
  for (const nom of ["À pied", "À vélo", "À la nage", "Dénivelé", "Poids soulevé", "Pas comptés"]) expect(cumuls.getByText(nom)).toBeTruthy();
  const dit = textes();
  for (const valeur of ["10,4 km", "105 km", "1,5 km", "990 m", "800 kg", "2 séries, 10 reps", "9 000", "Une estimation, sur 1 jour"]) expect(dit).toContain(valeur);
  expect(within(screen.getByTestId("moments-etapes")).getByText(/Premier 10 km/)).toBeTruthy();
  expect(within(screen.getByTestId("moments-etapes")).getByText(/Première sortie de 100 km/)).toBeTruthy();
  expect(dit).not.toMatch(/kcal|calorie|carrière|niveau|rang/i);
});

test("l'année en cours garde ses heures et ce qu'elles donneraient au 31 décembre", () => {
  mockLogs = [log("running", 0, "km", 10, { duration: 600 })];
  show();
  const an = new Date().getFullYear(), p = yearProjection(mockLogs as unknown as TrainingLog[])!;
  expect(textes()).toContain(`En ${an}`);
  expect(textes()).toContain("10 h");
  expect(textes()).toContain(`À ce rythme, ${p.projected} h au 31 décembre`);
});

test("un sport sans distance n'en reçoit jamais", () => {
  mockLogs = [log("yoga", 2, "min", 40, { duration: 40 })];
  show();
  expect(textes()).toContain(`En ${new Date().getFullYear()}`);
  expect(textes()).not.toMatch(/À pied|À vélo|À la nage|Dénivelé|km/);
  expect(within(screen.getByTestId("moments-etapes")).getAllByText(/./).length).toBeGreaterThan(0);
});

test("les étapes se disent en anglais et en allemand depuis leur identifiant", () => {
  const m = (cle: string) => ({ id: cle, title: "titre français" });
  setLocaleForTests("en");
  expect(["sessions:1", "sessions:50", "hours:100", "foot:500", "elevation:8848", "single:foot:21.1", "single:bike:100"].map((k) => plat(nomEtape(m(k)))).join("|")).not.toMatch(/titre français|[{}]/);
  setLocaleForTests("de");
  expect(["sessions:1", "sessions:50", "hours:100", "foot:500", "elevation:8848", "single:foot:21.1", "single:bike:100"].map((k) => plat(nomEtape(m(k)))).join("|")).not.toMatch(/titre français|[{}]/);
});
