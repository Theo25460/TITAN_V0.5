// B2 (SIM-04, REC-03/REC-04) — the QG resumes what is really in progress: an outing first, then a draft that holds something.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require("../js/core/format.js");
require("../js/training-store.js");
require("../js/core/sports-catalog.js");
require("../js/core/sports.js");
require("../js/core/effort.js");
require("../js/sport-insights.js");
require("../js/core/progress.js");
const P = globalThis.TitanProgress;
const NOW = new Date("2026-11-30T10:00:00");

const empty = { sport: "running", when: "now", date: "2026-11-30", time: "09:00", distance: "", meters: "", value: "", durH: "", durM: "", durS: "", elevation: "", pool: "25", exercises: [{ name: "", variant: "", kind: "weighted", sets: [{ weight: "", reps: "", rir: "" }] }], climbing: { discipline: "Bloc", location: "Salle", system: "Fontainebleau bloc", belay: "", attempts: "", successes: "", best: "" }, extras: {}, rpe: null, note: "", gpx: null };

test("opening a sport is not a draft: defaults and an empty exercise row hold nothing", () => {
  assert.equal(P.draftHasContent(empty), false);
  assert.equal(P.draftHasContent(empty, { elapsed: 0, started: null }), false);
  assert.equal(P.draftHasContent(null), false);
});

test("a measure, a note, a set, a climbing count, a trace or a started stopwatch makes a draft", () => {
  for (const patch of [{ distance: "5" }, { durM: "30" }, { note: "jambes lourdes" }, { rpe: 6 }, { gpx: { points: 10 } }, { gpsRouteId: "r1" },
    { exercises: [{ name: "", variant: "", kind: "weighted", sets: [{ weight: "60", reps: "", rir: "" }] }] },
    { climbing: { ...empty.climbing, attempts: "3" } }, { extras: { avg_hr: "142" } }])
    assert.equal(P.draftHasContent({ ...empty, ...patch }), true, JSON.stringify(patch));
  assert.equal(P.draftHasContent(empty, { elapsed: 4000, started: null }), true);
  assert.equal(P.draftHasContent(empty, { elapsed: 0, started: Date.now() }), true);
});

test("a running or paused outing comes before a draft, a plan and the queue", () => {
  const outing = { sport: "running", status: "recording", startedAt: NOW.getTime() - 600000 };
  const a = P.nextAction({ now: NOW, outing, draft: { ...empty, distance: "5" }, plan: { sport: "yoga" }, pending: [{ status: "pending" }] });
  assert.equal(a.id, "outing-active");
  assert.equal(a.cta.href, "/sortie?sport=running");
  // On the website the page holds the GPS: away from it, a « recording » outing is not measuring and is never called « en cours ».
  assert.match(a.title, /n’est pas terminée/);
  assert.doesNotMatch(a.text, /continue/);
  const live = P.nextAction({ now: NOW, outing: { ...outing, live: true } });
  assert.match(live.title, /en cours/);
  assert.equal(live.cta.label, "Revenir à la sortie");
  assert.match(P.nextAction({ now: NOW, outing: { ...outing, status: "paused" } }).cta.label, /Reprendre/);
});

test("an outing stopped but not saved asks to be checked and saved, never says it is in the journal", () => {
  const a = P.nextAction({ now: NOW, outing: { sport: "cycling", status: "ended", startedAt: NOW.getTime() } });
  assert.equal(a.id, "outing-unsaved");
  assert.match(a.text, /pas encore dans ton journal/);
});

test("a real draft says its sport, its day and its last change, with an explicit way to set it aside", () => {
  const a = P.nextAction({ now: NOW, draft: { ...empty, sport: "swimming", meters: "1500", updatedAt: new Date("2026-11-30T09:42:00").getTime() } });
  assert.equal(a.id, "session-draft");
  assert.equal(a.cta.href, "/training?sport=swimming");
  assert.match(a.title, /natation/);
  assert.match(a.text, /30 novembre/);
  assert.match(a.text, /09:42|9 h 42|09 h 42/);
  assert.deepEqual(a.secondary, { label: "Écarter ce brouillon", action: "discard-draft" });
});

test("the older draftSport field keeps working for clients not yet updated", () => {
  assert.equal(P.nextAction({ now: NOW, draftSport: "yoga" }).cta.href, "/training?sport=yoga");
  assert.notEqual(P.nextAction({ now: NOW, outing: { sport: "running", status: "saved" } }).id, "outing-active", "a saved outing is not announced");
});

// B2 R-2 (P0-2, B1 § 6.1): the sport comes before a ready chapter on the QG; the chapter leads only when no sport action applies.
const session = (date) => ({ id: date, sport: "running", unit: "km", val: 5, date, details: { duration: 30 }, xp: 300 });
const ready = { campaigns: [{ id: "valley", chapter: 2, target: 2, evidence: { days: 2 } }] };

test("today's plan comes before a ready chapter", () => {
  const a = P.nextAction({ now: NOW, logs: [session("2026-11-27T08:00:00")], plan: { sport: "yoga" }, adventure: ready });
  assert.equal(a.id, "plan-today");
  assert.equal(a.cta.href, "/training?sport=yoga");
});

test("the active day missing to hold the week comes before a ready chapter", () => {
  const a = P.nextAction({ now: NOW, logs: [session("2026-11-30T08:00:00")], cadenceTarget: 2, adventure: ready });
  assert.equal(a.id, "cadence");
});

test("coming back after a pause comes before a ready chapter", () => {
  assert.equal(P.nextAction({ now: NOW, logs: [session("2026-11-10T08:00:00")], cadenceTarget: 1, adventure: ready }).id, "return");
});

test("once the sport of the day is done and the week held, the ready chapter leads", () => {
  const a = P.nextAction({ now: NOW, logs: [session("2026-11-30T08:00:00")], cadenceTarget: 1, adventure: ready });
  assert.equal(a.id, "chapter-valley");
  assert.equal(a.cta.href, "/adventure?world=valley");
});

test("an outing, a draft and a failed send still come before everything else", () => {
  const ctx = { now: NOW, logs: [session("2026-11-27T08:00:00")], plan: { sport: "yoga" }, adventure: ready };
  assert.equal(P.nextAction({ ...ctx, outing: { sport: "running", status: "ended" } }).id, "outing-unsaved");
  assert.equal(P.nextAction({ ...ctx, draftSport: "yoga" }).id, "session-draft");
  assert.equal(P.nextAction({ ...ctx, pending: [{ status: "error" }] }).id, "sync-error");
});
