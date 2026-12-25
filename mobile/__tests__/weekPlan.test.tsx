/* V1.7.2 — Planifié et réalisé on Android: the shared test set of the website (tests/fixtures/week-plan-v172.json), replayed through the
   copied module, gives exactly the website's weeks (tests/fixtures/week-plan-v172.expected.json): same occurrences, same ties, same
   gaps, same words. What the Planning shows and writes from these weeks is tried in planningSite.test.tsx and prevoirFeuille.test.tsx. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Sports, WeekPlan, type Schedule } from "../src/core";
import type { TrainingLog } from "../src/core/types";

const read = (p: string) => JSON.parse(readFileSync(join(__dirname, p), "utf8"));
type Op = { op: "edit" | "decide"; day?: string; value?: { sport: string; minutes?: number }; id?: string; decision?: { kind: "move" | "replace" | "skip" | "link" | "none" | "reset"; day?: string; sport?: string; session?: string }; today?: string; at?: string };
type Case = { name: string; journal: string[]; ops: Op[]; remote?: Op[]; edits?: { id: string; patch: Partial<TrainingLog> }[]; read?: { week?: string; today?: string; zone?: string; pauses?: string[] } };
const FIXTURE = read("../../tests/fixtures/week-plan-v172.json") as { zone: string; today: string; type: Schedule; logs: TrainingLog[]; cases: Case[] };
const EXPECTED = read("../../tests/fixtures/week-plan-v172.expected.json") as { version: number; cases: Record<string, { view: unknown; words: unknown; bilan: unknown }> };

/* Same replay as tools/week-plan/replay.mjs (the website side). */
function replay(c: Case) {
  const run = (start: Schedule, ops: Op[]) => ops.reduce((s, op) => (op.op === "edit" ? WeekPlan.editType(s, op.day!, op.value!, { today: op.today || FIXTURE.today, at: op.at }).schedule : WeekPlan.decide(s, op.id!, op.decision!, { today: op.today || FIXTURE.today, at: op.at })), start);
  const start = JSON.parse(JSON.stringify(FIXTURE.type));
  let schedule = run(start, c.ops);
  if (c.remote) schedule = WeekPlan.merge(schedule, run(start, c.remote));
  const journal = FIXTURE.logs.filter((l) => c.journal.includes(l.id)).map((l) => {
    const e = (c.edits || []).find((x) => x.id === l.id);
    return e ? { ...l, ...e.patch } : l;
  });
  const r = c.read || {};
  return { schedule, journal, view: WeekPlan.week(schedule, journal, { week: r.week, today: r.today || FIXTURE.today, zone: r.zone || FIXTURE.zone, pauses: r.pauses || [] }) };
}
const label = (s: string) => Sports.label(s);

test("the Android copy of the module is the website's, with the same rules version", () => {
  expect(readFileSync(join(__dirname, "../src/core/web/week-plan.js"), "utf8")).toBe(readFileSync(join(__dirname, "../../js/core/week-plan.js"), "utf8"));
  expect(WeekPlan.VERSION).toBe(EXPECTED.version);
});

test.each(FIXTURE.cases.map((c) => [c.name, c] as const))("same week as the website — %s", (_name, c) => {
  const { view } = replay(c);
  const e = EXPECTED.cases[c.name];
  expect(WeekPlan.snapshot(view)).toEqual(e.view);
  expect(view.occurrences.map((o) => WeekPlan.describe(o, { label }))).toEqual(e.words);
  expect(WeekPlan.summarize(view)).toEqual(e.bilan);
});
