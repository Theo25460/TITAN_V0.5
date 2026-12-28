/* AUD-26: « TITAN Rétro » — the year in story cards, computed on the phone; a card without data is left out. */
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Format, Progress } from "../src/core";
import type { TrainingLog } from "../src/core/types";
import { buildRetro, compareWithPrevious, periodBounds, retroMonth, retroYear } from "../src/lib/retro";

const mockShare = jest.fn(async (_ref: unknown, _t?: string) => undefined);
jest.mock("../src/lib/shareImage", () => ({ shareCardImage: (r: unknown, t?: string) => mockShare(r, t) }));
// A year that is over: with the current one, on 1 January the sessions below would still be to come, and the story rightly shows none.
const year = 2025;
const at = (month: number, day: number) => new Date(year, month, day, 18).toISOString();
const log = (id: string, sport: string, date: string, minutes: number, extra: Partial<TrainingLog> = {}): TrainingLog =>
  ({ id, client_event_id: id, sport, cat: "training", date, val: minutes, unit: "min", xp: 300, details: { duration: minutes }, ...extra }) as TrainingLog;
const mockLogs: TrainingLog[] = [
  log("a", "running", at(0, 10), 50, { val: 10, unit: "km", details: { duration: 50 } }),
  log("b", "muscu_gym", at(0, 12), 60),
  log("c", "running", at(0, 14), 40, { val: 8, unit: "km", details: { duration: 40 } }),
  log("d", "bouldering", at(1, 3), 90),
];
jest.mock("../src/data/hooks", () => ({
  useLogs: () => ({ active: mockLogs }),
  usePrefs: () => ({ weeklyGoalSessions: 3, cadencePauses: [] }),
  useProfile: () => ({ data: { level: 7 } }),
}));
jest.mock("../src/components/Toast", () => ({ useToast: () => jest.fn() }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: jest.fn() }) }));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { RetroScreen } = require("../src/screens/progress/RetroScreen");

test("offered in December for this year and in January for the year before, not otherwise", () => {
  expect(retroYear(new Date(2026, 11, 3))).toBe(2026);
  expect(retroYear(new Date(2027, 0, 20))).toBe(2026);
  expect(retroYear(new Date(2026, 5, 1))).toBeNull();
});

test("the cards tell the real year: total effort, DNA, biggest week, regularity", () => {
  const cards = buildRetro(Progress.activeLogs(mockLogs), { year, cadence: null, rank: { name: "Sentinelle", level: 7 } });
  expect(cards[0]).toMatchObject({ eyebrow: `TITAN Rétro, ${year}`, value: "4 h" });
  expect(cards[0].caption).toContain("4 séances");
  expect(cards.map((c) => c.eyebrow)).toEqual(expect.arrayContaining(["Mes sports", "Ma plus grosse semaine", "Ma régularité"]));
});

test("an empty year gives no card at all", () => {
  expect(buildRetro([], { year })).toEqual([]);
});

test("each card can be shared as a picture", async () => {
  render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}><RetroScreen route={{ params: { year } }} /></SafeAreaProvider>);
  expect(screen.getByText(`Mon année ${year}`)).toBeTruthy();
  fireEvent.press(screen.getByTestId("retro-share-0"));
  await waitFor(() => expect(mockShare).toHaveBeenCalledWith(expect.anything(), `TITAN Rétro, ${year}`));
});

test("the monthly Rétro is offered the first week of a month, for the month before (AUD-37)", () => {
  expect(retroMonth(new Date(2026, 11, 3))).toEqual({ year: 2026, month: 10 });
  expect(retroMonth(new Date(2027, 0, 5))).toEqual({ year: 2026, month: 11 });
  expect(retroMonth(new Date(2026, 11, 12))).toBeNull();
  expect(periodBounds({ year: 2026, month: 10 }).label).toBe("novembre 2026");
});

test("a month tells its own sessions and compares itself with the month before (AUD-37)", () => {
  const jan = buildRetro(Progress.activeLogs(mockLogs), { year, month: 0 });
  expect(jan[0]).toMatchObject({ eyebrow: `TITAN Rétro, janvier ${year}` });
  expect(jan[0].caption).toContain("3 séances");
  const feb = compareWithPrevious(Progress.activeLogs(mockLogs), { year, month: 1 });
  expect(feb).toMatch(/% d’effort qu’en janvier/);
  expect(compareWithPrevious(Progress.activeLogs(mockLogs), { year, month: 0 })).toBeNull();
});

test("L3, PRO-15 : la semaine se partage avec les mêmes cartes, comparée à celle d'avant", () => {
  const logs = Progress.activeLogs(mockLogs), lundi = Format.weekStart(new Date(year, 0, 12)).getTime();
  const cartes = buildRetro(logs, { week: lundi });
  const dedans = logs.filter((l) => new Date(l.date).getTime() >= lundi && new Date(l.date).getTime() < Format.addDays(new Date(lundi), 7).getTime());
  expect(cartes[0].eyebrow).toMatch(/^TITAN Rétro, semaine du \d/);
  expect(cartes[0].caption).toContain(`${dedans.length} séance`);
  expect(cartes.map((c) => c.eyebrow)).not.toContain("Ma plus grosse semaine");
  expect(buildRetro(logs, { week: new Date(year, 5, 1).getTime() })).toEqual([]);
  const deux = [log("x", "running", at(2, 10), 30), log("y", "running", at(2, 17), 60)], suivante = Format.weekStart(new Date(year, 2, 17)).getTime();
  expect(compareWithPrevious(deux, { week: suivante })).toMatch(/^\+100 % d’effort par rapport à la semaine d’avant/);
});

test("la semaine a son titre", () => {
  const lundi = Format.weekStart(new Date(year, 0, 12)).getTime();
  render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}><RetroScreen route={{ params: { week: lundi } }} /></SafeAreaProvider>);
  expect(screen.getByText(/^Ma semaine du \d/)).toBeTruthy();
});

test("les records de la semaine sont ceux du carnet entier : une course ordinaire n'en est pas un", () => {
  const course = (id: string, mois: number, j: number, km: number, min: number) => log(id, "running", at(mois, j), min, { val: km, unit: "km", details: { duration: min } });
  const lundi = Format.weekStart(new Date(year, 2, 18)).getTime(), dansLaSemaine = new Date(lundi); dansLaSemaine.setDate(dansLaSemaine.getDate() + 2);
  const ordinaire = { ...course("o", 2, 18, 5, 30), date: dansLaSemaine.toISOString() }, passe = [course("p1", 0, 10, 21, 125), course("p2", 0, 20, 5, 25)];
  expect(buildRetro([...passe, ordinaire], { week: lundi }).some((c) => c.record)).toBe(false);
  const battu = { ...course("b", 2, 18, 22, 128), date: dansLaSemaine.toISOString() };
  const carte = buildRetro([...passe, battu], { week: lundi }).find((c) => c.record)!;
  expect(carte).toMatchObject({ eyebrow: "1 record cette semaine", value: "22 km" });
  // Un record battu depuis reste un record de sa semaine.
  const plusTard = course("q", 5, 10, 30, 180);
  expect(buildRetro([...passe, battu, plusTard], { week: lundi }).find((c) => c.record)?.value).toBe("22 km");
});

test("R3 : la rétro compte les records battus, et les premiers repères à part", () => {
  const muscu = (id: string, mois: number, j: number, charges: Record<string, number>) => log(id, "muscu_gym", at(mois, j), 60, { val: 1000, unit: "kg", details: { duration: 60, exercises: Object.entries(charges).map(([name, weight]) => ({ name, setRows: [{ weight, reps: 5, rir: null }] })) } });
  const carte = (logs: TrainingLog[]) => buildRetro(logs, { year, month: 2 }).find((c) => c.record);
  const avant = muscu("m1", 0, 10, { Squat: 60, Tirage: 50 });
  expect(carte([avant, muscu("m2", 2, 10, { Squat: 62.5, Tirage: 52.5, Mollets: 90 })])).toMatchObject({ eyebrow: "2 records ce mois-ci", caption: "1 premier repère" });
  expect(carte([avant, muscu("m3", 2, 10, { Squat: 60, Tirage: 50 })])).toBeUndefined();
  expect(carte([avant, muscu("m4", 2, 10, { Mollets: 90, Fentes: 30 })])).toMatchObject({ eyebrow: "2 premiers repères" });
});

test("une semaine ou un mois en cours ne se compare pas à une période entière", () => {
  const maintenant = new Date(), lundi = Format.weekStart(maintenant).getTime(), avant = Format.addDays(new Date(lundi), -5);
  const logs = [log("a", "running", avant.toISOString(), 300), log("b", "running", new Date(Math.max(lundi, maintenant.getTime() - 60_000)).toISOString(), 30)];
  expect(compareWithPrevious(logs, { week: lundi })).toBeNull();
  expect(compareWithPrevious(logs, { year: maintenant.getFullYear(), month: maintenant.getMonth() })).toBeNull();
});
