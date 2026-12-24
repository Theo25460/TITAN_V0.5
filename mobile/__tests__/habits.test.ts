/* Lot 8 « habitudes », what is still read: usual hour, plan of the day, comeback, year, Sunday reminder. L4 took the cards off the Accueil. */
import type { TrainingLog } from "../src/core/types";
import { comebackDates, plannedFor, usualHour, yearProjection } from "../src/lib/habits";
import { Prevision } from "../src/core/planning";
import { nextSundayEvening } from "../src/lib/reminders";

const now = new Date(2026, 10, 18, 12);
const log = (d: Date, minutes = 45, sport = "running"): TrainingLog => ({ id: d.toISOString(), sport, date: d.toISOString(), val: minutes, unit: "min", details: { duration: minutes } }) as TrainingLog;

test("H3: the usual hour needs a clear habit", () => {
  const evening = Array.from({ length: 8 }, (_, i) => log(new Date(2026, 10, 1 + i, 18, 10)));
  expect(usualHour(evening)).toBe(18);
  expect(usualHour(evening.slice(0, 3))).toBeNull();
});

test("H2: the weekly plan names the sport of the day", () => {
  expect(plannedFor({ wednesday: { sport: "running", minutes: 45 } }, now, () => "Course à pied", now)).toBe("Course à pied · 45 min");
  expect(plannedFor({}, now, String)).toBeNull();
  // A session planned once, one that starts later, one taken out: the reminder reads the Planning, not only the usual week.
  const today = "2026-11-18", at = "2026-11-18T08:00:00.000Z", jeudi = new Date(2026, 10, 19, 12), jeudiSuivant = new Date(2026, 10, 26, 12);
  const once = Prevision.prevoir({}, { jour: "2026-11-19", sport: "yoga", minutes: 30 }, { today, at }).schedule;
  expect([plannedFor(once, jeudi, (s) => s, now), plannedFor(once, jeudiSuivant, (s) => s, now)]).toEqual(["yoga · 30 min", null]);
  const later = Prevision.prevoir({}, { jour: "2026-11-26", sport: "yoga", minutes: 30, chaque: true }, { today, at }).schedule;
  expect([plannedFor(later, jeudi, (s) => s, now), plannedFor(later, jeudiSuivant, (s) => s, now)]).toEqual([null, "yoga · 30 min"]);
  expect(plannedFor(Prevision.retirer(once, "2026-11-16/3", { today, at: "2026-11-18T09:00:00.000Z" }).schedule, jeudi, (s) => s, now)).toBeNull();
});

test("H6: gentle comeback 5 and 10 days after the last session, only in the future", () => {
  expect(comebackDates([log(new Date(2026, 10, 15, 9))], now).map((d) => d.getDate())).toEqual([20, 25]);
  expect(comebackDates([log(new Date(2026, 10, 1, 9))], now)).toEqual([]);
});

test("H10: hours this year and the projection to 31 December", () => {
  const p = yearProjection([log(new Date(2026, 0, 10), 600), log(new Date(2026, 5, 1), 600)], now)!;
  expect(p.hours).toBe(20);
  expect(p.projected).toBeGreaterThan(20);
});


test("H7: the Sunday reminder is planned for the next Sunday evening", () => {
  expect(nextSundayEvening(now).getDay()).toBe(0);
  expect(nextSundayEvening(now).getHours()).toBe(18);
});
