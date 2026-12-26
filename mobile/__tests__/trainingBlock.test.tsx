/* V1.7.4 — Objectifs et blocs d’entraînement on Android: the shared test set of the website (tests/fixtures/training-block-v174.json),
   replayed through the copied modules by the very same replay (tools/training-block/replay.cjs), gives exactly the website's blocks,
   weeks, previews, refusals, bilan contexts and measure (tests/fixtures/training-block-v174.expected.json). What the screens
   of a programme show and write from these same cases is tried in programmes.test.tsx. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Sports, TrainingBlock, WeekPlan, type Schedule } from "../src/core";
import type { TrainingLog } from "../src/core/types";

jest.setTimeout(30000);
const read = (p: string) => JSON.parse(readFileSync(join(__dirname, p), "utf8"));
type Case = { name: string; journal: string[]; ops: Record<string, unknown>[]; read: { today: string } };
const FIXTURE = read("../../tests/fixtures/training-block-v174.json") as { zone: string; type: Schedule; logs: TrainingLog[]; cases: Case[] };
const EXPECTED = read("../../tests/fixtures/training-block-v174.expected.json") as { version: number; cases: Record<string, { blocks: ({ id: string; words: unknown; conflict: boolean } & Record<string, unknown>)[]; previews: { op: string; words: { lines: string[]; notes: string[]; where: string } }[] }> };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { replay, project } = require("../../tools/training-block/replay.cjs") as {
  replay: (W: unknown, B: unknown, f: unknown, c: unknown) => { schedule: Schedule; pauses: string[]; journal: TrainingLog[] };
  project: (W: unknown, B: unknown, res: unknown, label: (s: string) => string, dayLong: (k: string) => string) => unknown;
};
const label = (s: string) => Sports.label(s);

test("the Android copy of the modules is the website's, with the same rules version", () => {
  for (const f of ["training-block.js", "week-plan.js"]) expect(readFileSync(join(__dirname, `../src/core/web/${f}`), "utf8")).toBe(readFileSync(join(__dirname, `../../js/core/${f}`), "utf8"));
  expect(TrainingBlock.VERSION).toBe(EXPECTED.version);
});

test.each(FIXTURE.cases.map((c) => [c.name, c] as const))("same blocks as the website — %s", (_name, c) => {
  expect(project(WeekPlan, TrainingBlock, replay(WeekPlan, TrainingBlock, FIXTURE, c), label, (k: string) => k)).toEqual(EXPECTED.cases[c.name]);
});
