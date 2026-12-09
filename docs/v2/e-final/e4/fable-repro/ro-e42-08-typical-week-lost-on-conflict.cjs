// E4.2 (RO-E42-08) — reproduction. A typical-week edit made on the phone meets a profile version conflict.
// V172-04 merges with WeekPlan.merge(local, remote): the seven day keys come from `remote`, so the edit is dropped,
// while the toast says « les deux sont gardés, ce choix compris ». Run: node docs/v2/e-final/e4/fable-repro/ro-e42-08-typical-week-lost-on-conflict.cjs
const W = require("../../../../../mobile/src/core/web/week-plan.js");
const today = "2026-12-09", current = W.weekOf(today), next = W.addDays(current, 7);
const base = { monday: { sport: "run", minutes: 45, note: "" }, tuesday: { sport: "run", minutes: 30, note: "" } };
// The phone changes Tuesday from running to cycling (PlanScreen.setDay → WeekPlan.editType).
const local = W.editType(base, "tuesday", { sport: "bike", minutes: 60, note: "" }, { today, at: "2026-12-09T10:00:00.000Z" }).schedule;
// Meanwhile the other device recorded a decision on Monday's occurrence (same base).
const remote = W.decide(base, `${current}/0`, { kind: "skip" }, { today, at: "2026-12-09T09:00:00.000Z" });
const merged = W.merge(local, remote);
const plan = W.reference(merged, next, { current }).days[1];
console.log("phone wrote   :", JSON.stringify(W.reference(local, next, { current }).days[1]));
console.log("after merge() :", JSON.stringify(plan));
console.log(plan && plan.sport === "bike" ? "merge() alone keeps the edit" : "merge() alone drops the typical-week edit (this was sent as is on bd48661d, with a success toast)");
// Fixed in mobile/src/lib/weekDecisionSave.ts (keepEditedDays): the days this edit changed are put back after merge().
// Regression test: mobile/__tests__/weekDecisionConflict.test.ts, « a typical-week edit that meets a conflict is kept ».
