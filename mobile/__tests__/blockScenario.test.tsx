/* V1.7.6 — Scénarios multisports on Android: the shared test set of the website (tests/fixtures/block-scenario-v176.json), replayed
   through the copied modules by the very same replay (tools/block-scenario/replay.cjs), gives exactly the website's calendars,
   comparisons, previews, refusals, bilan contexts, follow-ups and measure (tests/fixtures/block-scenario-v176.expected.json). What the
   comparison shows and writes from these same cases is tried in comparaison.test.tsx. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BlockScenario, Sports, TrainingBlock, WeekPlan, type Schedule } from "../src/core";
import type { TrainingLog } from "../src/core/types";

jest.setTimeout(30000);
const read = (p: string) => JSON.parse(readFileSync(join(__dirname, p), "utf8"));
type Case = { name: string; journal: string[]; ops: Record<string, unknown>[]; read: { today: string } };
const FIXTURE = read("../../tests/fixtures/block-scenario-v176.json") as { zone: string; type: Schedule; logs: TrainingLog[]; weeks: string[]; cases: Case[] };
const EXPECTED = read("../../tests/fixtures/block-scenario-v176.expected.json") as { version: number; cases: Record<string, { calendar: Record<string, (string | null)[]>; previews: { op: string; words: { lines: string[]; notes: string[]; where: string } }[] }> };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { replay, project } = require("../../tools/block-scenario/replay.cjs") as {
  replay: (W: unknown, B: unknown, S: unknown, f: unknown, c: unknown) => { schedule: Schedule; pauses: string[]; journal: TrainingLog[] };
  project: (W: unknown, B: unknown, S: unknown, res: unknown, label: (s: string) => string, dayLong: (k: string) => string) => unknown;
};
const label = (s: string) => Sports.label(s);

test("the Android copy of the modules is the website's, with the same rules version", () => {
  for (const f of ["block-scenario.js", "training-block.js", "week-plan.js"]) expect(readFileSync(join(__dirname, `../src/core/web/${f}`), "utf8")).toBe(readFileSync(join(__dirname, `../../js/core/${f}`), "utf8"));
  expect(BlockScenario.VERSION).toBe(EXPECTED.version);
});

test.each(FIXTURE.cases.map((c) => [c.name, c] as const))("same scenarios as the website — %s", (_name, c) => {
  expect(project(WeekPlan, TrainingBlock, BlockScenario, replay(WeekPlan, TrainingBlock, BlockScenario, FIXTURE, c), label, (k: string) => k)).toEqual(EXPECTED.cases[c.name]);
});
