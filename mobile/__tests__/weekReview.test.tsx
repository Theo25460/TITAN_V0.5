/* V1.7.3 — Bilan et ajustements on Android: the shared test set of the website (tests/fixtures/week-review-v173.json), replayed through
   the copied modules, gives exactly the website's bilans (tests/fixtures/week-review-v173.expected.json): same observation, sources,
   actions, preview, programme, follow-up and words. The sheet of the Monday review is tried in prevoirFeuille.test.tsx (PLA-07) and, with
   these same cases, in planningSite.test.tsx. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Sports, WeekPlan, WeekReview, type ReviewAction, type Schedule } from "../src/core";
import type { TrainingLog } from "../src/core/types";

const read = (p: string) => JSON.parse(readFileSync(join(__dirname, p), "utf8"));
type Op = { op: "edit" | "decide" | "apply" | "undo"; day?: string; value?: { sport: string; minutes?: number }; id?: string; decision?: Parameters<typeof WeekPlan.decide>[2]; week?: string; action?: ReviewAction; today: string; at?: string };
type Case = { name: string; journal: string[]; ops: Op[]; remote?: Op[]; type?: Schedule; preview?: ReviewAction; read: { week: string; today: string; program?: string } };
const FIXTURE = read("../../tests/fixtures/week-review-v173.json") as { zone: string; type: Schedule; logs: TrainingLog[]; cases: Case[] };
const EXPECTED = read("../../tests/fixtures/week-review-v173.expected.json") as { version: number; cases: Record<string, unknown> };
const label = (s: string) => Sports.label(s);
const dayLong = (k: string) => k;

/* Same replay and projection as tools/week-review/replay.mjs (the website side). */
type St = { schedule: Schedule; pauses: string[] };
function replay(c: Case) {
  const journal = FIXTURE.logs.filter((l) => c.journal.includes(l.id));
  const until = (at?: string) => journal.filter((l) => !at || new Date(l.date).getTime() <= new Date(at).getTime());
  const run = (start: St, ops: Op[]) => ops.reduce<St>((st, op) => {
    const o = { today: op.today, zone: FIXTURE.zone, pauses: st.pauses, at: op.at };
    if (op.op === "edit") return { ...st, schedule: WeekPlan.editType(st.schedule, op.day!, op.value!, { today: op.today, at: op.at }).schedule };
    if (op.op === "decide") return { ...st, schedule: WeekPlan.decide(st.schedule, op.id!, op.decision!, { today: op.today, at: op.at }) };
    if (op.op === "apply") { const r = WeekReview.apply(st.schedule, until(op.at), { ...o, week: op.week }, op.action!); return { schedule: r.schedule, pauses: r.pauses }; }
    const r = WeekReview.undo(st.schedule, st.pauses, { week: op.week!, today: op.today, at: op.at });
    return { schedule: r.schedule, pauses: r.pauses };
  }, start);
  const start: St = { schedule: JSON.parse(JSON.stringify(c.type || FIXTURE.type)), pauses: [] };
  let st = run(start, c.ops || []);
  if (c.remote) {
    const other = run(st, c.remote);
    st = { schedule: WeekPlan.merge(st.schedule, other.schedule), pauses: [...new Set([...st.pauses, ...other.pauses])] };
  }
  const opts = { week: c.read.week, today: c.read.today, zone: FIXTURE.zone, pauses: st.pauses, at: "2026-11-22T17:59:00.000Z" };
  const before = JSON.stringify(st);
  const view = WeekReview.review(st.schedule, journal, opts);
  const preview = c.preview ? WeekReview.preview(st.schedule, journal, opts, c.preview) : null;
  const unchanged = JSON.stringify(st) === before;
  const program = c.read.program ? WeekPlan.week(st.schedule, journal, { week: c.read.program, today: c.read.today, zone: FIXTURE.zone, pauses: st.pauses }) : null;
  return { ...st, journal, view, preview, program, unchanged, opts };
}
function project(res: ReturnType<typeof replay>) {
  return {
    review: WeekReview.snapshot(res.view),
    words: { observation: WeekReview.describeObservation(res.view.observation, { label }), followUp: WeekReview.describeFollowUp(res.view.followUp, { label, dayLong }) },
    preview: res.preview ? { changes: res.preview.changes, appliesFrom: res.preview.appliesFrom, scope: res.preview.scope, words: WeekReview.describePreview(res.preview, { label, dayLong }) } : null,
    program: res.program ? { paused: res.program.paused, occurrences: res.program.occurrences.map((o) => ({ id: o.id, effective: o.effective, status: o.status, decision: o.decision ? o.decision.kind : null, origin: o.decision?.origin || null })), adjustments: WeekReview.adjustments(res.schedule, { week: res.program.week, today: res.opts.today }).map((a) => ({ week: a.week, action: a.action })) } : null,
    pauses: res.pauses,
    type: WeekPlan.typeDays(res.schedule).map((d) => (d ? d.sport : null)),
    measure: WeekReview.measure(res.schedule, res.journal, res.opts),
  };
}

test("the Android copy of the modules is the website's, with the same rules version", () => {
  for (const f of ["week-review.js", "week-plan.js"]) expect(readFileSync(join(__dirname, `../src/core/web/${f}`), "utf8")).toBe(readFileSync(join(__dirname, `../../js/core/${f}`), "utf8"));
  expect(WeekReview.VERSION).toBe(EXPECTED.version);
});

test.each(FIXTURE.cases.map((c) => [c.name, c] as const))("same bilan as the website — %s", (_name, c) => {
  expect(project(replay(c))).toEqual(EXPECTED.cases[c.name]);
});
