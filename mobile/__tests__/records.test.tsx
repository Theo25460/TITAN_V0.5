/* L3, Progrès, Records : le dernier record en grand, la liste compacte avec son gain et sa date, une page par record (PRO-08, PRO-12,
   PRO-25, PRO-26, PRO-29, PRO-31). Les vraies règles (Reponses.records), des séances inventées. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Reponses, type RecordLu } from "../src/core/reponses";
import type { TrainingLog } from "../src/core/types";
import { setLocaleForTests } from "../src/i18n";
import { choisirFiltre, oublierFiltres } from "../src/lib/progresFiltre";
import { dernierRecord, ecrireMarque, nomMarque, precision, quandEtGain, recordsSeance, seancesRecord } from "../src/lib/recordPhrases";

const mockNav = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), isFocused: () => true };
const mockState: { logs: TrainingLog[] } = { logs: [] };
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav }));
jest.mock("../src/data/hooks", () => {
  const actual = jest.requireActual("../src/data/hooks"), { Progress } = jest.requireActual("../src/core");
  return { ...actual, useProfile: () => ({ data: { username: "Ada" } }), useLogs: () => ({ data: mockState.logs, isLoading: false, isRefetching: false, isFetching: false, error: null, refetch: jest.fn(), logs: mockState.logs, active: Progress.activeLogs(mockState.logs), archived: [], coverage: null }) };
});
/* eslint-disable @typescript-eslint/no-require-imports */
const { RecordsScreen } = require("../src/screens/progress/RecordsScreen");
const { RecordPageScreen } = require("../src/screens/progress/RecordPageScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 412, height: 915 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const AUJOURDHUI = new Date(2026, 11, 24, 12);
const jour = (mois: number, j: number, an = 2026) => new Date(an, mois - 1, j, 9).toISOString();
let n = 0;
const log = (l: object) => ({ id: `s${++n}`, user_id: "owner-a", archived_at: null, revision: 1, xp: 300, ...l }) as unknown as TrainingLog;
const course = (date: string, km: number, min: number) => log({ sport: "running", unit: "km", val: km, date, details: { duration: min } });
const plat = (s: string) => s.replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "");
const lire = (x: unknown): string => (typeof x === "string" ? x : Array.isArray(x) ? x.map(lire).join(" ") : x && typeof x === "object" ? lire((x as { children?: unknown }).children) : "");
const textes = () => plat(lire(screen.toJSON()));
const dit = (id: string) => plat(String(screen.getByTestId(id).props.accessibilityLabel));
const ouvrir = async (Ecran: React.ComponentType<object>, params?: object) => {
  const vue = render(<QueryClientProvider client={new QueryClient()}><SafeAreaProvider initialMetrics={metrics}><Ecran {...{ navigation: mockNav, route: { key: "x", name: "x", params } }} /></SafeAreaProvider></QueryClientProvider>);
  await act(async () => {});
  return vue;
};

beforeAll(() => { jest.useFakeTimers({ now: AUJOURDHUI, doNotFake: ["nextTick", "setImmediate", "clearImmediate", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame", "requestIdleCallback", "cancelIdleCallback", "performance"] }); });
afterAll(() => jest.useRealTimers());
beforeEach(async () => { setLocaleForTests("fr"); jest.clearAllMocks(); oublierFiltres(); await AsyncStorage.clear(); n = 0; mockState.logs = []; });

const COUREUR = () => [
  course(jour(6, 10), 5, 24 + 49 / 60), course(jour(10, 14), 5, 24 + 31 / 60),
  course(jour(8, 3), 10, 52 + 12 / 60), course(jour(11, 2), 10, 51 + 2 / 60),
  course(jour(10, 20), 14.2, 82), course(jour(12, 20), 15.8, 112),
  course(jour(5, 1), 1, 5), course(jour(9, 6), 21.1, 118),
].map((l) => l);

test("PRO-25, PRO-26 : 5 km et 10 km en premier, le gain et la date sur chaque ligne, l'histoire en un toucher", async () => {
  mockState.logs = COUREUR().filter((l) => l.val !== 21.1);
  await ouvrir(RecordsScreen);
  const lignes = screen.getAllByTestId(/^record-(time|duration|distance)/).map((x) => String(x.props.testID));
  expect(lignes.slice(0, 2)).toEqual(["record-time:running:5", "record-time:running:10"]);
  expect(dit("record-time:running:5")).toBe("5 km, 14 oct., −18 s depuis juin, 24:31");
  expect(dit("record-time:running:10")).toBe("10 km, 2 nov., −1 min 10 depuis août, 51:02");
  for (const id of lignes) expect(dit(id)).toMatch(/\d+(?:er)? (janv\.|févr\.|mars|avr\.|mai|juin|juil\.|août|sept\.|oct\.|nov\.|déc\.)/);
  fireEvent.press(screen.getByTestId("record-time:running:10"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("RecordPage", { sport: "running", id: "time:running:10" });
});

test("le dernier record en grand : sa valeur, son gain, l'ancien, et Partager", async () => {
  mockState.logs = COUREUR().filter((l) => l.val !== 21.1);
  await ouvrir(RecordsScreen);
  expect(dit("dernier-record")).toBe("Nouveau, dimanche, 15,8 km. Plus longue distance. +1,6 km. Avant : 14,2 km en octobre.");
  fireEvent.press(screen.getByTestId("dernier-record"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("RecordPage", { sport: "running", id: "distance:running" });
  fireEvent.press(screen.getByTestId("record-partager"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("ShareStory", { kind: "achievement", input: expect.objectContaining({ type: "record", title: "Plus longue distance", name: "Ada" }) });
  const input = mockNav.navigate.mock.calls.at(-1)[1].input;
  expect([plat(input.value), plat(input.previous)]).toEqual(["15,8 km", "14,2 km"]);
  // Ce que le bloc dit n'est pas répété dans la liste.
  expect(screen.queryByTestId("record-distance:running")).toBeNull();
});

// F39 (changé exprès) : une distance jamais courue ne prend plus une ligne pour dire qu'elle est vide.
test("PRO-26 : un coureur sans course de 5 km ne voit ni ligne vide ni valeur inventée", async () => {
  mockState.logs = [course(jour(10, 1), 8, 45), course(jour(12, 1), 10, 55)];
  await ouvrir(RecordsScreen);
  expect(screen.queryByTestId("record-time:running:5")).toBeNull();
  expect(dit("record-time:running:10")).toBe("10 km, Premier, 1er déc., 55:00");
});

test("PRO-29 : des lignes de 64 px, six records visibles sur un téléphone de 915 px", async () => {
  mockState.logs = COUREUR();
  await ouvrir(RecordsScreen);
  const lignes = screen.getAllByTestId(/^record-(time|duration|distance)/);
  expect(lignes.length).toBeGreaterThanOrEqual(5);
  for (const l of lignes) expect(StyleSheet.flatten(l.props.style).minHeight).toBe(64);
});

test("PRO-31, PRO-08 : aucune règle de calcul, aucune accolade", async () => {
  mockState.logs = COUREUR();
  await ouvrir(RecordsScreen);
  expect(textes()).not.toMatch(/±|segment|1RM|recommandation|À savoir|historique|\{|\}/);
});

test("PRO-12 : le sport choisi vaut pour les autres vues ; sans choix, le plus pratiqué", async () => {
  mockState.logs = [...COUREUR(), log({ sport: "muscu_gym", unit: "kg", val: 80, date: jour(12, 1), details: { duration: 60, exercises: [{ name: "Squat", kind: "weighted", setRows: [{ weight: 80, reps: 5 }] }] } })];
  await ouvrir(RecordsScreen);
  expect(screen.getByTestId("progres-sport")).toHaveProp("accessibilityLabel", "Course à pied");
  fireEvent.press(screen.getByTestId("progres-sport"));
  expect(screen.queryByTestId("progres-sport-tous")).toBeNull();
  fireEvent.press(screen.getByTestId("progres-sport-muscu_gym"));
  expect(textes()).toContain("Squat");
  expect(dit("record-weight:squat||")).toMatch(/^Squat, Premier, 1er déc\., 80 kg$/);
  await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem("titan.progress-filter.v1:owner-a")) ?? "{}").sport).toBe("muscu_gym"));
});

test("la page d'un record : sa courbe, chaque fois qu'il est tombé, et chaque séance s'ouvre", async () => {
  const [a, b, c, d] = [course(jour(1, 10), 5.5, 30), course(jour(3, 3), 8, 45), course(jour(4, 1), 6, 33), course(jour(6, 20), 12, 70)];
  mockState.logs = [d, b, c, a];
  await ouvrir(RecordPageScreen, { sport: "running", id: "distance:running" });
  expect(mockNav.setOptions).toHaveBeenLastCalledWith({ title: "Plus longue distance" });
  expect(textes()).toContain("20 juin 2026, +4 km depuis mars");
  expect(plat(String(screen.getByTestId("chart").props.accessibilityLabel))).toBe("Plus longue distance : 12 km, contre 8 avant");
  // La séance de 6 km n'a rien battu : elle n'est pas une étape.
  expect(screen.getAllByTestId(/^etape-/).map((x) => x.props.testID)).toEqual([`etape-${d.id}`, `etape-${b.id}`, `etape-${a.id}`]);
  expect(dit(`etape-${b.id}`)).toBe("3 mars 2026, +2,5 km, 8 km");
  fireEvent.press(screen.getByTestId(`etape-${b.id}`));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("SessionDetail", { id: b.id });
  fireEvent.press(screen.getByTestId("record-partager"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("ShareStory", expect.objectContaining({ kind: "achievement" }));
});

test("la page d'une charge dit ses répétitions et sa variante, sans règle ; un record disparu ramène en arrière sans erreur", async () => {
  const squat = (date: string, kg: number) => log({ sport: "muscu_gym", unit: "kg", val: kg, date, details: { duration: 60, exercises: [{ name: "Squat", variant: "front", kind: "weighted", setRows: [{ weight: kg, reps: 5 }] }] } });
  mockState.logs = [squat(jour(2, 1), 60), squat(jour(5, 1), 72.5)];
  await ouvrir(RecordsScreen);
  const id = String(screen.getByTestId("dernier-record").props.accessibilityLabel);
  expect(plat(id)).toContain("72,5 kg. Squat. +12,5 kg. Avant : 60 kg en février.");
  fireEvent.press(screen.getByTestId("dernier-record"));
  const params = mockNav.navigate.mock.calls.at(-1)[1];
  screen.unmount();
  await ouvrir(RecordPageScreen, params);
  expect(textes()).toMatch(/5 reps/);
  expect(textes()).not.toMatch(/1RM|déclarée/);
  screen.unmount();
  await ouvrir(RecordPageScreen, { sport: "muscu_gym", id: "weight:rien" });
  expect(textes()).toContain("Ce record n’existe plus.");
});

test("une cotation n'a pas de gain en nombre : l'ancienne est dite", async () => {
  const bloc = (date: string, g: string) => log({ sport: "bouldering", unit: "min", val: 90, date, details: { duration: 90, extras: { max_done: g, climbing_discipline: "Bloc", grade_system: "Fontainebleau bloc", successful_routes: 3, attempts: 5 } } });
  mockState.logs = [bloc(jour(9, 1), "6B"), bloc(jour(11, 5), "6C")];
  await ouvrir(RecordsScreen);
  expect(dit("dernier-record")).toBe("Dernier record, 5 nov., 6C. Meilleure cotation. Avant : 6B en septembre.");
});

test("un seul point à la fin, même après un mois ou une unité abrégés, dans les trois langues", () => {
  const charge = (kg: number, date: Date) => ({ valeur: kg, points: kg, date, log: log({}) });
  const suite = [charge(80, new Date(2026, 10, 13)), charge(85, new Date(2026, 11, 20))];
  const r = { id: "weight:squat||", kind: "strength", sport: "muscu_gym", nom: "Squat", km: null, unite: "kg", valeur: 85, contexte: "", log: suite[1].log, date: suite[1].date, avant: suite[0], gain: 5, suite } as RecordLu;
  expect([dernierRecord(r, AUJOURDHUI).nom, plat(dernierRecord(r, AUJOURDHUI).suite)]).toEqual(["Squat", "+5 kg. Avant : 80 kg le 13 nov."]);
  for (const langue of ["fr", "en", "de"] as const) {
    setLocaleForTests(langue);
    for (const unite of ["kg", "rép."]) expect(dernierRecord({ ...r, unite }, AUJOURDHUI).suite).not.toMatch(/\.\./);
  }
});

test("un temps garde ses secondes, même rond ; une durée reste en heures et minutes", () => {
  const temps = { kind: "time", unite: "min" } as const;
  expect([25, 24.7, 62 + 14 / 60, 180, 59 + 59.7 / 60].map((min) => ecrireMarque(temps, min))).toEqual(["25:00", "24:42", "1:02:14", "3:00:00", "1:00:00"]);
  expect(plat(ecrireMarque({ kind: "duration", unite: "min" }, 180))).toBe("3 h");
});

test("sans record : une phrase, un bouton", async () => {
  await ouvrir(RecordsScreen);
  expect(textes()).toContain("Tes meilleures marques apparaîtront ici.");
  // F5 : la place des marques à venir, sans aucun faux résultat.
  expect(screen.getByTestId("records-a-venir", { includeHiddenElements: true })).toBeTruthy();
  fireEvent.press(screen.getByTestId("records-noter"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("NewSession");
});

test("trois langues : aucun mot français resté, aucune accolade", async () => {
  mockState.logs = COUREUR();
  for (const langue of ["en", "de"] as const) {
    setLocaleForTests(langue);
    choisirFiltre("owner-a", { sport: "running" });
    await ouvrir(RecordsScreen);
    expect(textes()).not.toMatch(/\{|\}|depuis|avant|Dernier|Nouveau|Encore|durée|distance :|juin|août/i);
    screen.unmount();
    await ouvrir(RecordPageScreen, { sport: "running", id: "time:running:5" });
    expect(textes()).not.toMatch(/\{|\}|depuis|avant|juin|août/i);
    screen.unmount();
  }
});

test("le signe de la liste et la fiche d'une séance suivent la même règle", () => {
  const premiere = course(jour(11, 2), 8, 50), longue = course(jour(11, 20), 8, 75), loin = course(jour(12, 1), 9, 55), pareil = course(jour(12, 10), 9.01, 55), logs = [premiere, longue, loin, pareil];
  expect([...seancesRecord(logs)]).toEqual([loin.id]);
  for (const l of logs) expect(recordsSeance(logs, l).length > 0).toBe(seancesRecord(logs).has(l.id));
});

test("PRO-11 : jamais « −0 s »", () => {
  const logs = [course(jour(10, 1), 5, 25), course(jour(11, 23), 5, 24.7), course(jour(12, 10), 5, 24.698)];
  const cinq = Reponses.records(logs, { sport: "running", now: AUJOURDHUI }).liste.find((r: RecordLu) => r.km === 5)!;
  expect(plat(quandEtGain(cinq, AUJOURDHUI))).toBe("23 nov., −18 s depuis octobre");
});

test("les noms d'exercice et de discipline suivent la langue", () => {
  setLocaleForTests("en");
  const banc = log({ sport: "muscu_gym", unit: "kg", val: 1, date: jour(12, 1), details: { duration: 60, exercises: [{ name: "Développé couché", setRows: [{ weight: 80, reps: 5 }] }] } });
  const force = Reponses.records([banc], { sport: "muscu_gym", now: AUJOURDHUI }).liste.find((r: RecordLu) => r.kind === "strength")!;
  expect(nomMarque(force)).toBe("Bench press");
  const bloc = log({ sport: "bouldering", unit: "min", val: 90, date: jour(12, 1), details: { duration: 90, extras: { max_done: "6B", grade_system: "Fontainebleau bloc", climbing_discipline: "Bloc", location: "Salle" } } });
  const cote = Reponses.records([bloc], { sport: "bouldering", now: AUJOURDHUI }).liste.find((r: RecordLu) => r.kind === "climbing")!;
  expect(precision(cote)).not.toMatch(/Bloc/);
});
