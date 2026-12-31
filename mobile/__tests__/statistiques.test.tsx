/* L3, Progrès, Statistiques : deux étiquettes, trois réponses au plus, quatre totaux, le reste à un toucher (PRO-09, 10, 12, 13, 14, 15,
   30, 31, 32, 37, ACS-02, NAV-23). Les vrais écrans et les vraies règles, sur des séances inventées. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { TrainingLog } from "../src/core/types";
import { setLocaleForTests } from "../src/i18n";
import { wordOf } from "../src/ui/Txt";
import { choisirFiltre, oublierFiltres } from "../src/lib/progresFiltre";
import { Reponses } from "../src/core/reponses";
import { oublierTotaux, totauxKey } from "../src/lib/totauxChoisis";

const mockNav = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), addListener: () => () => {}, isFocused: () => true };
const mockState: { logs: TrainingLog[]; isLoading: boolean; abonne: boolean; coverage: object | null } = { logs: [], isLoading: false, abonne: false, coverage: null };
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
let mockVend = true;
jest.mock("../src/lib/offreVisible", () => ({ offreVisible: (plus: boolean) => plus || mockVend }));
let mockOwner = "owner-a";
jest.mock("../src/data/auth", () => ({ useOwner: () => mockOwner, useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => true, isOnline: () => true }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav }));
jest.mock("../src/data/career", () => ({ useCareer: () => ({ career: jest.requireActual("../src/core").CareerRules.build(mockState.logs, { range: "all" }), loading: false, stepsLoading: false, error: null }) }));
jest.mock("../src/data/hooks", () => {
  const actual = jest.requireActual("../src/data/hooks"), { Progress } = jest.requireActual("../src/core");
  // Comme le vrai useLogs : le même tableau tant que le carnet ne change pas.
  const vus = new WeakMap(), actives = (l: object) => { if (!vus.has(l)) vus.set(l, Progress.activeLogs(l)); return vus.get(l); };
  return {
    ...actual,
    useLogs: () => ({ data: mockState.isLoading ? undefined : mockState.logs, isLoading: mockState.isLoading, isRefetching: false, isFetching: false, error: null, refetch: jest.fn(), logs: mockState.logs, active: actives(mockState.logs), archived: [], pending: [], confirmed: mockState.logs, coverage: mockState.coverage }),
    useProfile: () => ({ data: { is_elite: mockState.abonne } }),
    usePrefs: () => ({ weeklyGoalSessions: 3, cadencePauses: [], favoriteSports: [], schedule: {}, onboardedAt: "x", notifications: {}, routines: [] }),
  };
});
/* eslint-disable @typescript-eslint/no-require-imports */
const { ProgressScreen } = require("../src/screens/progress/ProgressScreen");
const { MeasureScreen } = require("../src/screens/progress/MeasureScreen");
const { CompareScreen } = require("../src/screens/progress/CompareScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 412, height: 915 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const jour = (recul: number) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - recul); return d.toISOString(); };
let n = 0;
const log = (l: object) => ({ user_id: "owner-a", archived_at: null, revision: 1, xp: 300, ...l }) as unknown as TrainingLog;
const course = (recul: number, km = 8, min = 44) => log({ id: `c${++n}`, sport: "running", unit: "km", val: km, date: jour(recul), details: { duration: min, bio: { rpe: 6 } } });
const muscu = (recul: number, kg = 60) => log({ id: `m${++n}`, sport: "muscu_gym", unit: "kg", val: kg, date: jour(recul), details: { duration: 60, exercises: [{ name: "Squat", kind: "weighted", setRows: [{ weight: kg, reps: 5 }] }] } });
const REGULIER = () => Array.from({ length: 11 }, (_, k) => [course(k * 7 + 1, k < 5 ? 10 : 6, k < 5 ? 53 : 34), course(k * 7 + 3), muscu(k * 7 + 2, 80 - k)]).flat();
const plat = (s: string) => s.replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "");
const mots = (s: string) => (plat(s).match(/[\p{L}\p{N}]+(?:[’',.:/][\p{L}\p{N}]+)*/gu) || []).length;
const textes = () => { const out: string[] = []; const lire = (x: unknown) => { if (typeof x === "string") out.push(x); else if (Array.isArray(x)) x.forEach(lire); else if (x && typeof x === "object") lire((x as { children?: unknown }).children); }; lire(screen.toJSON()); return plat(out.join(" ")); };
const ouvrir = async (Ecran: React.ComponentType<object>, params?: object) => {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><SafeAreaProvider initialMetrics={metrics}><Ecran {...{ navigation: mockNav, route: { key: "x", name: "x", params } }} /></SafeAreaProvider></QueryClientProvider>);
  await act(async () => {});
};

beforeEach(async () => { setLocaleForTests("fr"); jest.clearAllMocks(); oublierFiltres(); oublierTotaux(); await AsyncStorage.clear(); mockState.isLoading = false; mockState.abonne = false; mockState.coverage = null; mockState.logs = REGULIER(); });

test("PRO-13, PRO-14 : trois réponses au plus, chacune une phrase courte et une courbe ; quatre totaux", async () => {
  await ouvrir(ProgressScreen);
  const courbes = screen.getAllByTestId(/^reponse-/);
  expect(courbes.length).toBeGreaterThan(0);
  expect(courbes.length).toBeLessThanOrEqual(3);
  for (const c of screen.getAllByTestId("chart")) expect(mots(String(c.props.accessibilityLabel))).toBeLessThanOrEqual(12);
  expect(screen.getAllByTestId(/^total-/)).toHaveLength(4);
  expect(plat(String(screen.getByTestId("total-seances").props.accessibilityLabel))).toBe("33 séances");
});

test("Quatre totaux sur une ligne : en allemand, aucun mot ni aucune unité n'est coupé", async () => {
  // Captures du magasin, 412 points : « Einheite-n » et « k-m », parce que toutes les colonnes cédaient du même pourcentage.
  const taille = jest.spyOn(require("react-native"), "useWindowDimensions").mockReturnValue({ width: 412, height: 824, scale: 3, fontScale: 1 });
  try {
    setLocaleForTests("de");
    mockState.logs = Array.from({ length: 16 }, (_, k) => course(k * 5 + 1, 9.75, 53.5));
    await ouvrir(ProgressScreen);
    const colonnes = screen.getAllByTestId(/^total-/).map((c) => StyleSheet.flatten(c.props.style));
    expect(colonnes).toHaveLength(4);
    expect(colonnes.map((c) => c.flexBasis)).toEqual([undefined, undefined, undefined, undefined]);
    expect(colonnes[0].minWidth).toBeGreaterThanOrEqual(Math.floor(wordOf("secondary", "Einheiten")));
    expect(colonnes[2].minWidth).toBeGreaterThan(61.3);
    // Et tout tient : 412 moins les marges, le réglage et les trois espaces.
    expect(colonnes.reduce((n, c) => n + c.minWidth, 0)).toBeLessThanOrEqual(412 - 40 - 37 - 24);
  } finally { taille.mockRestore(); }
});

test("ABO-04 : un abonné voit la période d'avant à l'ouverture ; sans TITAN+ ou sur un carnet incomplet, rien ne prend sa place", async () => {
  mockState.logs = Array.from({ length: 26 }, (_, k) => [course(k * 7 + 8, 8, k < 12 ? 60 : 40), ...(k < 12 ? [course(k * 7 + 10)] : [])]).flat();
  mockState.abonne = true;
  await ouvrir(ProgressScreen);
  const c = Reponses.comparaison(mockState.logs, { periode: "3m" })!;
  expect([c.semaines, c.recent.seances > c.avant.seances, c.avant.seances > 0]).toEqual([12, true, true]);
  expect(screen.getByText("12 semaines entières, contre les 12 d’avant")).toBeTruthy();
  expect(screen.getByText("TITAN+")).toBeTruthy();
  expect(plat(screen.getByTestId("total-seances").props.accessibilityLabel)).toBe(`${c.recent.seances} séances, contre ${c.avant.seances}`);
  for (const total of screen.getAllByTestId(/^total-/)) expect(plat(total.props.accessibilityLabel)).toMatch(/, contre /);
  screen.unmount();
  mockState.coverage = { complete: false, oldest: jour(60) };
  await ouvrir(ProgressScreen);
  expect(screen.queryByTestId("progres-avant")).toBeNull();
  expect(plat(screen.getByTestId("total-seances").props.accessibilityLabel)).not.toMatch(/contre/);
  screen.unmount();
  mockState.coverage = null; mockState.abonne = false;
  await ouvrir(ProgressScreen);
  expect(screen.queryByTestId("progres-avant")).toBeNull();
  // F38 : sur 4 semaines, elle est gratuite et ne porte pas « TITAN+ ».
  fireEvent.press(screen.getByTestId("progres-periode"));
  fireEvent.press(screen.getByTestId("progres-periode-4s"));
  expect(screen.getByText("4 semaines entières, contre les 4 d’avant")).toBeTruthy();
  expect(plat(screen.getByTestId("total-seances").props.accessibilityLabel)).toMatch(/, contre /);
  expect(screen.queryByText("TITAN+")).toBeNull();
});

test("NAV-23, PRO-10, PRO-31, PRO-32 : ni sous-onglet, ni aventure, ni méthode, ni maîtrise", async () => {
  await ouvrir(ProgressScreen);
  expect(screen.queryAllByRole("tab")).toHaveLength(0);
  expect(textes()).not.toMatch(/Maîtrise|DNA|Carrière|Tendances|chapitre|Méthode|médiane|\{|\}/i);
});

test("PRO-12 : le sport et la période s'ouvrent dans une feuille et restent choisis", async () => {
  await ouvrir(ProgressScreen);
  fireEvent.press(screen.getByTestId("progres-sport"));
  expect(screen.getAllByRole("radio").map((r) => plat(String(r.props.accessibilityLabel)).split(",")[0])).toEqual(["Tous les sports", "Course à pied", "Musculation en salle"]);
  fireEvent.press(screen.getByTestId("progres-sport-running"));
  expect(screen.getByTestId("progres-sport")).toHaveProp("accessibilityLabel", "Course à pied");
  expect(textes()).toMatch(/Tu cours plus : \d+/);
  expect(plat(String(screen.getByTestId("total-distance").props.accessibilityLabel))).toMatch(/^\d+ km parcourus$/);
  fireEvent.press(screen.getByTestId("progres-periode"));
  expect(screen.getAllByRole("radio")).toHaveLength(5);
  fireEvent.press(screen.getByTestId("progres-periode-tout"));
  await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem("titan.progress-filter.v1:owner-a"))!)).toEqual({ sport: "running", periode: "tout" }));
  screen.unmount();
  await ouvrir(ProgressScreen);
  expect(screen.getByTestId("progres-periode")).toHaveProp("accessibilityLabel", "Depuis le début");
});

test("ACS-02 : chaque courbe ouvre ses valeurs en tableau", async () => {
  choisirFiltre("owner-a", { sport: "running" });
  await ouvrir(ProgressScreen);
  for (const id of ["volume", "allure", "programme"]) {
    fireEvent.press(screen.getByTestId(`valeurs-${id}`));
    const lignes = within(screen.getByTestId("valeurs")).getAllByTestId("row-names");
    expect(lignes.length).toBeGreaterThan(10);
    fireEvent.press(screen.getByTestId("sheet-close"));
  }
  expect(String(screen.getByTestId("valeurs-volume").props.accessibilityLabel)).toMatch(/^Voir les valeurs : Tu cours plus/);
});

test("PRO-15 : une seule icône Partager, qui propose la semaine, le mois ou l'année", async () => {
  await ouvrir(ProgressScreen);
  expect(screen.getAllByLabelText(/^Partager/)).toHaveLength(1);
  fireEvent.press(screen.getByTestId("progres-partager"));
  fireEvent.press(screen.getByTestId("partager-semaine"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Retro", expect.objectContaining({ week: expect.any(Number) }));
  fireEvent.press(screen.getByTestId("progres-partager"));
  fireEvent.press(screen.getByTestId("partager-mois"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Retro", { year: new Date().getFullYear(), month: new Date().getMonth() });
  fireEvent.press(screen.getByTestId("progres-partager"));
  fireEvent.press(screen.getByTestId("partager-annee"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Retro", { year: new Date().getFullYear() });
});

test("PRO-37 et les autres mesures : à un toucher, une rangée vers une page chacune, les pas compris", async () => {
  await ouvrir(ProgressScreen);
  fireEvent.press(screen.getByTestId("mesure-comparer"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Compare");
  expect(screen.queryByTestId("mesure-pas")).toBeNull();
  for (const [rangee, ...ou] of [["mesure-pas", "Steps"], ["mesure-charge", "Measure", { id: "charge" }], ["mesure-discipline", "Discipline"], ["mesure-moments", "Moments"]] as const) {
    fireEvent.press(screen.getByTestId("progres-autres"));
    expect(plat(String(screen.getByTestId("mesure-charge").props.accessibilityLabel))).toMatch(/^Charge d’entraînement, [\d ]+ points$/);
    fireEvent.press(screen.getByTestId(rangee));
    expect(mockNav.navigate).toHaveBeenLastCalledWith(...ou);
    expect(screen.queryByTestId(rangee)).toBeNull();
  }
});

test("F39 : le bilan s'ouvre depuis Statistiques, comme sur le site ; un iPhone qui ne vend rien ne le montre qu'à qui a TITAN+", async () => {
  await ouvrir(ProgressScreen);
  expect(plat(String(screen.getByTestId("mesure-bilan").props.accessibilityLabel))).toBe("Bilan du mois ou de l’année, TITAN+");
  fireEvent.press(screen.getByTestId("mesure-bilan"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Analyse", { kind: "report" });
  screen.unmount();
  mockVend = false;
  try {
    await ouvrir(ProgressScreen);
    expect(screen.queryByTestId("mesure-bilan")).toBeNull();
    screen.unmount();
    mockState.abonne = true;
    await ouvrir(ProgressScreen);
    expect(plat(String(screen.getByTestId("mesure-bilan").props.accessibilityLabel))).toBe("Bilan du mois ou de l’année");
  } finally { mockVend = true; }
});

test("TXT-01 : tous les sports ensemble, l'écran dit 80 mots au plus, titre et vues compris ; les noms longs s'écrivent court", async () => {
  const autre = (sport: string, recul: number, min: number) => log({ id: `${sport}${++n}`, sport, unit: "min", val: min, date: jour(recul), details: { duration: min } });
  mockState.logs = [...REGULIER(), ...Array.from({ length: 6 }, (_, k) => [autre("bouldering", k * 14 + 4, 90), autre("hiking", k * 14 + 6, 40), autre("swimming", k * 14 + 5, 20)]).flat()];
  await ouvrir(ProgressScreen);
  expect(screen.getAllByTestId(/^reponse-/)).toHaveLength(3);
  // « Progrès », puis « Séances », « Statistiques » et « Records » sont au-dessus, dans l'onglet.
  const dits = textes();
  expect({ mots: mots(dits) + 4 <= 80, dits: mots(dits) + 4 <= 80 ? "" : `${mots(dits) + 4} : ${dits}` }).toEqual({ mots: true, dits: "" });
  expect(dits).toMatch(/Course en tête/);
  expect(dits).toMatch(/Muscu/);
  expect(dits).not.toMatch(/Musculation en salle|Course à pied/);
});

test("la page d'une mesure : sa courbe, son tableau, le même filtre", async () => {
  choisirFiltre("owner-a", { sport: "running", periode: "3m" });
  await ouvrir(MeasureScreen, { id: "distance" });
  expect(mockNav.setOptions).toHaveBeenCalledWith({ title: "Distance" });
  expect(screen.getByTestId("progres-sport")).toHaveProp("accessibilityLabel", "Course à pied");
  expect(screen.getAllByTestId("chart")).toHaveLength(1);
  expect(within(screen.getByTestId("valeurs")).getAllByTestId("row-names").length).toBeGreaterThan(10);
  screen.unmount();
  await ouvrir(MeasureScreen, { id: "inconnue" });
  expect(screen.getAllByTestId("chart")).toHaveLength(1);
});

test("Comparer : les quatre dernières semaines, l'an dernier et les disciplines, sans jugement ni règle affichée", async () => {
  await ouvrir(CompareScreen);
  expect(screen.getByTestId("progression-periods")).toBeTruthy();
  expect(screen.getByTestId("progression-disciplines")).toBeTruthy();
  expect(textes()).not.toMatch(/retrait|médiane|seuil|Méthode|ressenti déclaré/i);
});

// F39 (changé exprès) : dès la première séance, ses vraies barres ; l'exemple reste pour un carnet vide.
test("trop peu de séances : les vraies barres, ce qu'il manque, un bouton ; un carnet vide garde l'exemple marqué", async () => {
  mockState.logs = [course(1, 5, 30), course(4, 9, 85)];
  await ouvrir(ProgressScreen);
  expect(screen.queryByText("Exemple")).toBeNull();
  expect(screen.getByTestId("chart-places")).toHaveTextContent(/1 h 25.*30 min/);
  expect(textes()).toContain("2 séances, 1 h 55");
  expect(textes()).toContain("Encore une séance pour ta première courbe");
  fireEvent.press(screen.getByTestId("progres-noter"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("NewSession");
  expect(screen.queryAllByTestId(/^total-/)).toHaveLength(0);
  expect(screen.queryByTestId("progres-partager")).toBeNull();
  // Le reste de Progrès s'ouvre dès la première séance.
  expect(screen.getByTestId("mesure-comparer")).toBeTruthy();
  fireEvent.press(screen.getByTestId("progres-autres"));
  for (const x of ["mesure-pas", "mesure-discipline", "mesure-moments"]) expect(screen.getByTestId(x)).toBeTruthy();
});

test("F38 : « Autres mesures » dit sur quelles semaines elle compte ; avec TITAN+, les totaux d'à côté laissent celle en cours", async () => {
  mockState.logs = REGULIER();
  for (const [langue, dit] of [["fr", "12 semaines, celle en cours comprise"], ["en", "12 weeks, the current one included"], ["de", "12 Wochen, die laufende mitgezählt"]] as const) {
    setLocaleForTests(langue);
    await ouvrir(ProgressScreen);
    fireEvent.press(screen.getByTestId("progres-autres"));
    expect(plat(screen.getByTestId("autres-periode").props.children)).toBe(dit);
    screen.unmount();
  }
  setLocaleForTests("fr");
});

test("une durée estimée se dit, comme sur le site", async () => {
  const sansDuree = (r: number) => ({ ...course(r), id: `sd${r}`, details: {} }) as TrainingLog;
  mockState.logs = [sansDuree(1), sansDuree(2)];
  await ouvrir(ProgressScreen);
  expect(textes()).toMatch(/2 séances, (.+?) \1 estimées, faute de durée notée/);
  screen.unmount();
  mockState.logs = [sansDuree(1), sansDuree(2), course(3), course(4)];
  await ouvrir(ProgressScreen);
  expect(textes()).toMatch(/estimées, faute de durée notée/);
  screen.unmount();
  await ouvrir(MeasureScreen, { id: "temps" });
  expect(textes()).toMatch(/estimées, faute de durée notée/);
  screen.unmount();
  mockState.logs = REGULIER();
  await ouvrir(ProgressScreen);
  expect(textes()).not.toMatch(/estimée/);
});

test("un filtre trop étroit ne ferme pas les autres mesures", async () => {
  choisirFiltre("owner-a", { sport: "muscu_gym", periode: "4s" });
  mockState.logs = [...REGULIER().filter((l) => l.sport === "running"), muscu(200)];
  await ouvrir(ProgressScreen);
  expect(screen.getByTestId("progres-vide")).toBeTruthy();
  expect(screen.getByTestId("mesure-comparer")).toBeTruthy();
  expect(screen.getByTestId("progres-autres")).toBeTruthy();
});

test("ouvrir une feuille ne refait pas les calculs des autres mesures", async () => {
  await ouvrir(ProgressScreen);
  const calculs = jest.spyOn(Reponses, "mesure");
  fireEvent.press(screen.getByTestId("progres-partager"));
  expect(calculs).not.toHaveBeenCalled();
  calculs.mockRestore();
});

test("la charge se compare aux semaines du sport choisi ; une semaine sans séance n'annonce pas « 0 % »", async () => {
  // Seule la date est posée : les attentes de l'écran gardent leur horloge.
  const le = (quand: string) => jest.useFakeTimers({ now: new Date(quand), doNotFake: ["hrtime", "nextTick", "performance", "queueMicrotask", "setImmediate", "clearImmediate", "setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
  const phrase = async (sport: string) => { choisirFiltre("owner-a", { sport, periode: "3m" }); await ouvrir(MeasureScreen, { id: "charge" }); const vu = textes(); screen.unmount(); return /Jusqu’à [^.]*?habitude|Cette semaine : [\d ]+ points?/.exec(vu)?.[0] ?? (vu.includes("Pas encore de charge cette semaine") ? "attend" : "rien"); };
  try {
    // Un jeudi. La course continue, le trail s'est arrêté il y a dix jours.
    le("2026-12-24T12:00:00");
    const trail = [10, 11, 12, 13, 17, 18].map((r) => ({ ...course(r), sport: "trail" }) as TrainingLog);
    mockState.logs = [course(0), ...REGULIER(), ...trail];
    expect(await phrase("trail")).toBe("attend");
    expect(await phrase("running")).toMatch(/^Jusqu’à jeudi, [1-9][\d ]* points, (comme|contre [1-9][\d ]*) d’habitude$/);
    // Le lundi suivant, à minuit vingt : la semaine vient de commencer, puis la première séance arrive.
    le("2026-12-28T00:20:00");
    expect(await phrase("running")).toBe("attend");
    const avant = mockState.logs;
    mockState.logs = [{ ...course(0), date: new Date("2026-12-28T00:10:00").toISOString() } as TrainingLog, ...mockState.logs];
    expect(await phrase("running")).toMatch(/^Jusqu’à lundi, [1-9][\d ]* points, (comme|contre [1-9][\d ]*) d’habitude$/);
    expect(avant.length).toBe(mockState.logs.length - 1);
  } finally { jest.useRealTimers(); }
});

test("R3 : la charge se compare aux mêmes jours des semaines d'avant, sans conseil, dans les trois langues", async () => {
  jest.useFakeTimers({ now: new Date("2026-12-23T21:00:00"), doNotFake: ["hrtime", "nextTick", "performance", "queueMicrotask", "setImmediate", "clearImmediate", "setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
  // Des semaines identiques, lundi, mercredi et samedi : 60 min à 6 sur 10. Un mercredi soir.
  const semaines = (combien: number, minutes = 60) => Array.from({ length: combien }, (_, k) => [21, 23, 26].map((j) => new Date(2026, 11, j - 7 * k, 18)).filter((d) => d <= new Date())
    .map((d, i) => ({ ...course(0), id: `c${k}-${i}`, client_event_id: `c${k}-${i}`, date: d.toISOString(), details: { duration: k ? 60 : minutes, bio: { rpe: 6 } } }) as TrainingLog)).flat();
  const lire = async (logs: TrainingLog[], langue: "fr" | "en" | "de" = "fr") => {
    setLocaleForTests(langue); choisirFiltre("owner-a", { sport: "running", periode: "3m" }); mockState.logs = logs;
    await ouvrir(MeasureScreen, { id: "charge" }); const vu = textes(); screen.unmount();
    expect(vu).not.toMatch(/repos|récup|allège|\brest\b|recover|erhol|Ruhe/i);
    return vu;
  };
  try {
    expect(await lire(semaines(5))).toContain("Jusqu’à mercredi, 720 points, comme d’habitude");
    expect(await lire(semaines(5, 30))).toContain("Jusqu’à mercredi, 360 points, contre 720 d’habitude");
    expect(await lire(semaines(3))).toContain("Cette semaine : 720 points");
    expect(await lire(semaines(5), "en")).toContain("Up to Wednesday, 720 points, as usual");
    expect(await lire(semaines(5, 30), "de")).toContain("Bis Mittwoch 360 Punkte, sonst 720");
  } finally { setLocaleForTests("fr"); jest.useRealTimers(); }
});

test("Comparer sans rien à comparer le dit", async () => {
  mockState.logs = [40, 41, 43].map((r) => log({ id: `y${r}`, sport: "yoga", unit: "min", val: 40, date: jour(r), details: { duration: 40 } }));
  await ouvrir(CompareScreen);
  expect(textes()).toContain("Encore quelques semaines avant de pouvoir comparer.");
});

test("un journal vide garde le même exemple, sans chiffre inventé ; une période vide propose tout l'historique", async () => {
  mockState.logs = [];
  await ouvrir(ProgressScreen);
  expect(textes()).toContain("Encore 3 séances pour ta première courbe");
  expect(textes()).not.toMatch(/0 séance/);
  screen.unmount();
  mockState.logs = Array.from({ length: 6 }, (_, k) => course(200 + k * 7));
  choisirFiltre("owner-a", { periode: "4s" });
  await ouvrir(ProgressScreen);
  fireEvent.press(screen.getByTestId("progres-tout"));
  expect(screen.getByTestId("progres-periode")).toHaveProp("accessibilityLabel", "Depuis le début");
  expect(screen.getAllByTestId("chart").length).toBeGreaterThan(0);
});

test("les chiffres des totaux se choisissent, quatre au plus, et restent choisis ; ceux de l'ancien Profil valent au départ", async () => {
  const montres = () => screen.getAllByTestId(/^total-/).map((x) => x.props.testID);
  await ouvrir(ProgressScreen);
  expect(montres()).toEqual(["total-seances", "total-temps", "total-distance", "total-souleve"]);
  fireEvent.press(screen.getByTestId("choisir-totaux"));
  expect(screen.getByTestId("choix-total-jours")).toBeDisabled();
  fireEvent(screen.getByTestId("choix-total-souleve"), "valueChange", false);
  fireEvent(screen.getByTestId("choix-total-jours"), "valueChange", true);
  expect(montres()).toEqual(["total-seances", "total-temps", "total-distance", "total-jours"]);
  await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem(totauxKey("owner-a")))!)).toEqual(["seances", "temps", "distance", "jours"]));
  screen.unmount();
  oublierTotaux();
  await ouvrir(ProgressScreen);
  await waitFor(() => expect(montres()).toEqual(["total-seances", "total-temps", "total-distance", "total-jours"]));
  screen.unmount();
  oublierTotaux();
  await AsyncStorage.removeItem(totauxKey("owner-a"));
  await AsyncStorage.setItem("titan.profile-metrics.v1:owner-a", JSON.stringify(["favorite", "weeks", "time"]));
  await ouvrir(ProgressScreen);
  await waitFor(() => expect(montres()).toEqual(["total-jours", "total-temps"]));
});

test("les chiffres choisis sont ceux du compte ouvert : l'autre compte ne les voit pas et n'y écrit pas", async () => {
  const montres = () => screen.getAllByTestId(/^total-/).map((x) => x.props.testID);
  const garde = async (o: string) => JSON.parse((await AsyncStorage.getItem(totauxKey(o))) ?? "null");
  await AsyncStorage.setItem(totauxKey("owner-a"), JSON.stringify(["jours"]));
  const Page = () => <QueryClientProvider client={client}><SafeAreaProvider initialMetrics={metrics}><ProgressScreen navigation={mockNav} route={{ key: "x", name: "x" }} /></SafeAreaProvider></QueryClientProvider>;
  const client = new QueryClient();
  const vue = render(<Page />);
  try {
    await waitFor(() => expect(montres()).toEqual(["total-jours"]));
    fireEvent.press(screen.getByTestId("choisir-totaux"));
    expect(screen.getByTestId("choix-total-jours")).toBeTruthy();
    mockOwner = "owner-b";
    vue.rerender(<Page />);
    // Dès le premier dessin : les quatre chiffres de départ, et la feuille ouverte par l'autre compte est fermée.
    expect(montres()).toEqual(["total-seances", "total-temps", "total-distance", "total-souleve"]);
    await waitFor(() => expect(screen.queryByTestId("choix-total-jours")).toBeNull());
    fireEvent.press(screen.getByTestId("choisir-totaux"));
    fireEvent(screen.getByTestId("choix-total-temps"), "valueChange", false);
    await waitFor(async () => expect(await garde("owner-b")).toEqual(["seances", "distance", "souleve"]));
    expect(await garde("owner-a")).toEqual(["jours"]);
    mockOwner = "owner-a";
    vue.rerender(<Page />);
    expect(montres()).toEqual(["total-jours"]);
  } finally { mockOwner = "owner-a"; }
});

test("un ancien choix illisible, inconnu ou d'une autre forme rend les quatre chiffres d'aujourd'hui", async () => {
  for (const ancien of ["{pas du json", '"sessions"', "{}", "42", "null", '["favorite"]', '[null, 7, "inconnu"]']) {
    oublierTotaux();
    await AsyncStorage.clear();
    await AsyncStorage.setItem("titan.profile-metrics.v1:owner-a", ancien);
    await AsyncStorage.setItem(totauxKey("owner-a"), '["rien de connu"]');
    await ouvrir(ProgressScreen);
    expect(screen.getAllByTestId(/^total-/).map((x) => x.props.testID)).toEqual(["total-seances", "total-temps", "total-distance", "total-souleve"]);
    screen.unmount();
  }
});

test("la roue des totaux se nomme dans les trois langues et se touche sans viser (44 points au moins)", async () => {
  for (const [langue, nom] of [["fr", "Choisir les chiffres"], ["en", "Choose the figures"], ["de", "Zahlen auswählen"]] as const) {
    setLocaleForTests(langue);
    await ouvrir(ProgressScreen);
    const roue = screen.getByRole("button", { name: nom });
    expect(roue.props.testID).toBe("choisir-totaux");
    const { width, height } = StyleSheet.flatten(roue.props.style);
    expect(Math.min(Number(width), Number(height))).toBeGreaterThanOrEqual(44);
    screen.unmount();
  }
});

test("trois langues : aucune accolade, aucun mot français resté", async () => {
  for (const langue of ["en", "de"] as const) {
    setLocaleForTests(langue);
    await ouvrir(ProgressScreen);
    expect(textes()).not.toMatch(/[{}]|séance|semaine|Autres|undefined|NaN/);
    screen.unmount();
  }
});
