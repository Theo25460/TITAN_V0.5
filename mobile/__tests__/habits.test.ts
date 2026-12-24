/* Lot 8 « habitudes », what is still read: usual hour, plan of the day, comeback, year, Sunday reminder. L4 took the cards off the Accueil. */
import type { TrainingLog } from "../src/core/types";
import { comebackDates, plannedFor, usualHour, yearProjection } from "../src/lib/habits";
import { nextSundayEvening } from "../src/lib/reminders";

const now = new Date(2026, 10, 18, 12);
const log = (d: Date, minutes = 45, sport = "running"): TrainingLog => ({ id: d.toISOString(), sport, date: d.toISOString(), val: minutes, unit: "min", details: { duration: minutes } }) as TrainingLog;

test("H3: the usual hour needs a clear habit", () => {
  const evening = Array.from({ length: 8 }, (_, i) => log(new Date(2026, 10, 1 + i, 18, 10)));
  expect(usualHour(evening)).toBe(18);
  expect(usualHour(evening.slice(0, 3))).toBeNull();
});

test("H2: the weekly plan names the sport of the day", () => {
  expect(plannedFor({ wednesday: { sport: "running", minutes: 45 } }, now, () => "Course à pied")).toBe("Course à pied · 45 min");
  expect(plannedFor({}, now, String)).toBeNull();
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
