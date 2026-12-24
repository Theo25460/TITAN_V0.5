/* Lot D: progression answers on Android (shared module js/core/progression.js). */
import { render, screen } from "@testing-library/react-native";
import { Disciplines, Periodes } from "../src/screens/progress/CompareScreen";
import { Progression } from "../src/core";
import type { TrainingLog } from "../src/core/types";

const run = (id: string, date: string, km: number, min: number, extra: Partial<TrainingLog> = {}) => ({ id, client_event_id: id, sport: "running", unit: "km", val: km, date, details: { duration: min }, ...extra }) as unknown as TrainingLog;
const NOW = new Date("2026-10-30T12:00:00Z");
const LOGS = [run("r1", "2026-09-08T08:00:00Z", 10, 60), run("r2", "2026-09-15T08:00:00Z", 10, 59), run("r3", "2026-10-20T08:00:00Z", 10, 55), run("r4", "2026-10-27T08:00:00Z", 10.3, 54), run("held", "2026-10-26T08:00:00Z", 10, 40, { is_suspicious: true } as Partial<TrainingLog>)];

test("the detail screen's comparison: last comparable run, pace, held session ignored", () => {
  const c = Progression.compare(LOGS[3], LOGS)!;
  expect(c.previous.id).toBe("r3");
  expect(Progression.formatValue(c.items[0])).toBe("5:15 /km");
  expect(c.items[0].direction).toBe("better");
});

const plat = (s: unknown) => String(s).replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "");
const lire = (n: unknown): string => (typeof n === "string" ? n : Array.isArray(n) ? n.map(lire).join(" ") : n && typeof n === "object" ? lire((n as { children?: unknown }).children) : "");

test("par discipline : la course progresse sur son allure médiane, les deux valeurs côte à côte, sans seuil ni règle", () => {
  render(<Disciplines logs={LOGS} now={NOW} />);
  const dit = plat(lire(screen.toJSON()));
  expect(dit).toContain("Course à pied");
  expect(dit).toContain("Allure, en progrès");
  expect(dit).toMatch(/5:22 \/km avant 5:57 \/km/);
  expect(dit).not.toMatch(/seuil|médiane|2 %/);
});

test("PRO-18 : une discipline qui recule garde ses nombres, sans un mot", () => {
  const plusLent = LOGS.slice(0, 4).map((l, k) => ({ ...l, details: { duration: [50, 50, 60, 61][k] } })) as TrainingLog[];
  render(<Disciplines logs={plusLent} now={NOW} />);
  const dit = plat(lire(screen.toJSON()));
  expect(dit).toMatch(/avant 5:00 \/km/);
  expect(dit).not.toMatch(/retrait|progrès|moins|lent|baisse/i);
});

test("les 4 dernières semaines : un journal plus jeune que la période d'avant n'est pas comparé", () => {
  render(<Periodes logs={LOGS} now={NOW} />);
  const dit = plat(lire(screen.toJSON()));
  expect(dit).toContain("Encore quelques semaines avant de pouvoir comparer.");
  expect(dit).not.toContain("avant 0");
});

test("les 4 dernières semaines face aux 4 d'avant, sport par sport, une durée non saisie dite à part", () => {
  const vieux = [run("v0", "2026-06-02T08:00:00Z", 10, 60), run("v1", "2026-09-10T08:00:00Z", 8, 48), ...LOGS.slice(2, 4), { ...run("sans", "2026-10-22T08:00:00Z", 5, 0), details: {} } as TrainingLog];
  render(<Periodes logs={vieux} now={NOW} />);
  const dit = plat(lire(screen.toJSON()));
  expect(dit).toMatch(/Séances 3 avant 1/);
  expect(dit).toMatch(/Jours actifs 3 avant 1/);
  expect(dit).toMatch(/1 séance sans durée, estimée à /);
  expect(dit).toMatch(/3 séances, 25,3 km/);
});
