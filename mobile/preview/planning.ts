/* Preview only: the planning of the same athlete, built with the shared modules. A cycling programme begun three weeks ago (#Programme?id=cyclo),
   two versions of its next weeks (#Comparaison?id=versions), a named session tomorrow. The dates follow today. */
import { BlockScenario, Format, TrainingBlock, WeekPlan, type Schedule } from "../src/core";
import { Prevision, Programmes } from "../src/core/planning";
import { logs } from "./fixtures";

const jour = (k: string, n: number) => WeekPlan.addDays(k, n);
export function planning(): Schedule {
  const today = Format.dateKey(new Date()), lundi = WeekPlan.weekOf(today), debut = jour(lundi, -21), avant = jour(debut, -2);
  let s = { tuesday: { sport: "running", minutes: 45, note: "" }, thursday: { sport: "muscu_gym", minutes: 60, note: "" } } as Schedule;
  const p = Programmes.proposer({ sport: "cycling", date: jour(lundi, 34), fois: 2, titre: "Cyclo de 100 km", but: { metric: "distance", target: 100 } }, { schedule: s, logs: [], today: avant });
  s = TrainingBlock.create(s, { ...p.input, id: "cyclo" }, { today: avant, logs: [] }).schedule;
  s = TrainingBlock.setMilestone(s, "cyclo", { newId: "velo", title: "Réviser le vélo", week: 5, kind: "declared" }, { today, logs }).schedule;
  s = Prevision.prevoir(s, { jour: jour(today, 1), sport: "running", minutes: 40, note: "Fractionné" }, { today }).schedule;
  const o = { today, logs };
  s = BlockScenario.create(s, { id: "versions", title: "Une ou deux sorties", start: jour(lundi, 7), count: 3, names: { a: "Deux sorties", b: "Une longue" } }, o).schedule;
  for (const week of [0, 1, 2]) {
    s = BlockScenario.setDay(s, "versions", { variant: "b", week, day: 6, value: { sport: "cycling", minutes: 180, note: "" } }, o).schedule;
    s = BlockScenario.setDay(s, "versions", { variant: "b", week, day: 2, value: null }, o).schedule;
  }
  return BlockScenario.setAvailability(s, "versions", { week: 1, days: [true, false, true, true, true, true, true] }, o).schedule;
}
