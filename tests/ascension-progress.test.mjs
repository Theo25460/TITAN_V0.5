import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

function load() {
  const window = { SPORTS_CONFIG: {
    running: { label: "Course à pied", unit: "km", balanceProfile: "running" },
    muscu_gym: { label: "Musculation", unit: "kg", balanceProfile: "strength" },
    bouldering: { label: "Escalade bloc", unit: "min", balanceProfile: "climbing" },
    yoga: { label: "Yoga", unit: "min", balanceProfile: "mobility" },
  } };
  const context = { window, console, Date, Intl, Math, Number, String, Set, Map, JSON, Array, Object, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, sessionStorage: { clear() {} } };
  vm.createContext(context);
  for (const file of ["training-store", "sport-insights", "core/format", "core/effort", "core/progress"])
    vm.runInContext(readFileSync(new URL(`../js/${file}.js`, import.meta.url), "utf8"), context);
  return window;
}
const W = load();
const P = W.TitanProgress;
const NOW = new Date("2026-10-07T18:00:00"); // Wednesday
let n = 0;
// The zone is recorded with each session, as the website and the applications do: here, this machine's.
const log = (date, fields = {}) => ({ id: `l${++n}`, sport: "running", unit: "km", val: 5, date, details: { duration: 30, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }, xp: 300, ...fields });

test("cadence holds a week by active days, ignores rest and pause weeks", () => {
  const logs = [
    // previous week (Sept 28 – Oct 4): three active days -> held
    log("2026-09-28T07:00:00"), log("2026-09-30T07:00:00"), log("2026-10-02T07:00:00"), log("2026-10-02T18:00:00"),
    // two weeks ago: one day -> partial
    log("2026-09-22T07:00:00"),
    // current week: two days so far
    log("2026-10-05T07:00:00"), log("2026-10-06T07:00:00"),
  ];
  const c = P.cadence(logs, { target: 3, now: NOW, pauses: ["2026-09-14"] });
  const byStart = Object.fromEntries(c.weeks.map((w) => [w.start, w]));
  assert.equal(byStart["2026-09-28"].state, "held");
  assert.equal(byStart["2026-09-21"].state, "partial");
  assert.equal(byStart["2026-09-14"].state, "pause");
  assert.equal(byStart["2026-10-05"].state, "current");
  assert.equal(c.held, 1);
  assert.equal(c.window, 7, "the paused week leaves the window");
  assert.equal(c.remaining, 1);
  assert.equal(c.reachable, true);
  assert.equal(c.weeks.length, 8);
});

test("soft streak (IDEA06): rest days inside a week cost nothing, and a missed week never takes back weeks already held", () => {
  // Three held weeks, a fully empty week, then two more held weeks: the lifetime count only ever grows.
  const week = (monday) => [0, 2, 4].map((d) => { const x = new Date(`${monday}T07:00:00`); x.setDate(x.getDate() + d); return log(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}T07:00:00`); });
  const held = ["2026-08-31", "2026-09-07", "2026-09-14", "2026-09-28"].flatMap(week);
  const before = P.cadence(held, { target: 3, now: new Date("2026-09-20T12:00:00") });
  const after = P.cadence([...held, ...week("2026-10-05")], { target: 3, now: new Date("2026-10-11T12:00:00") });
  assert.equal(before.lifetimeHeld, 3);
  assert.equal(after.lifetimeHeld, 5, "the empty week between did not reset anything");
  const gap = after.weeks.find((w) => w.start === "2026-09-21");
  assert.equal(gap.state, "missed");
  // The target counts days, not a chain: 3 active days with 4 rest days hold the week.
  assert.equal(after.weeks.find((w) => w.start === "2026-10-05").state, "held");
  // A week the player puts on pause is not counted as missed.
  const paused = P.cadence(held, { target: 3, now: new Date("2026-10-11T12:00:00"), pauses: ["2026-09-21"] });
  assert.equal(paused.weeks.find((w) => w.start === "2026-09-21").state, "pause");
});

test("cadence pauses the current target without losing journal days or past held weeks", () => {
  const logs = [log("2026-09-29T08:00:00"), log("2026-10-01T08:00:00"), log("2026-10-05T08:00:00")];
  const opts = { now: NOW, target: 2, pauses: ["2026-10-05"] };
  const paused = P.cadence(logs, opts);
  assert.equal(paused.weeks.at(-1).state, "pause");
  assert.equal(paused.currentPaused, true);
  assert.equal(paused.currentDays, 1);
  assert.equal(paused.remaining, 0);
  assert.equal(paused.held, 1);
  assert.equal(paused.lifetimeHeld, 1);
  assert.equal(P.insights({ logs, now: NOW, cadenceTarget: 2, pauses: opts.pauses }).some((i) => i.id === "cadence"), false);
  assert.equal(P.cadence(logs, { ...opts, pauses: [] }).remaining, 1);
});

test("progressive discovery (ACT06): screens are introduced when they become concrete, last in line, and never for ever", () => {
  const day = (d) => `2026-09-${String(d).padStart(2, "0")}T07:00:00`;
  const base = [1, 3, 5, 8, 10].map((d, i) => log(day(d), { val: 5 + i, details: { duration: 30 + i } }));
  const ids = (logs, extra = {}) => P.insights({ logs, now: new Date("2026-09-12T12:00:00"), ...extra }).map((i) => i.id);
  assert.ok(!ids(base.slice(0, 2)).some((id) => id.startsWith("discover")), "nothing in the first sessions");
  const five = P.insights({ logs: base, now: new Date("2026-09-12T12:00:00") });
  assert.ok(five.some((i) => i.id === "discover-goals"), "a goal is suggested once there are five sessions and none set");
  assert.ok(five.some((i) => i.id === "discover-records"), "records are introduced once one exists");
  assert.ok(!P.insights({ logs: base, now: new Date("2026-09-12T12:00:00"), goals: [{ id: "g" }] }).some((i) => i.id === "discover-goals"), "not when a goal already exists");
  assert.ok(five.filter((i) => i.id.startsWith("discover")).every((i) => i.priority < 40), "always below a real recommendation");
  assert.ok(P.nextAction({ logs: base, now: new Date("2026-09-12T12:00:00") }).priority === undefined || P.nextAction({ logs: base, now: new Date("2026-09-12T12:00:00") }).priority >= 0, "the hero still resolves");
  // After the first weeks the introductions stop on their own.
  const late = P.insights({ logs: base, now: new Date("2026-12-12T12:00:00") });
  assert.ok(!late.some((i) => i.id.startsWith("discover")), "no discovery after sixty days");
  const many = Array.from({ length: 45 }, (_, i) => log(`2026-09-${String(1 + (i % 28)).padStart(2, "0")}T0${i % 9}:00:00`, { val: 5 + (i % 4) }));
  assert.ok(!P.insights({ logs: many, now: new Date("2026-09-30T12:00:00") }).some((i) => i.id.startsWith("discover")), "no discovery for an established player");
});

test("cadence keeps every local week across spring clock changes", () => {
  for (const anchor of ["2026-03-30T12:00:00", "2026-03-09T12:00:00"]) {
    const now = new Date(anchor);
    const previous = new Date(now);
    previous.setDate(previous.getDate() - 7);
    const paused = new Date(now);
    paused.setDate(paused.getDate() - 14);
    const key = (d) => W.TitanFormat.dateKey(d);
    const c = P.cadence([log(previous.toISOString())], { now, target: 1, pauses: [key(paused)], window: 3 });
    assert.deepEqual(Array.from(c.weeks, (w) => w.start), [key(paused), key(previous), key(now)]);
    assert.equal(c.weeks[0].state, "pause");
    assert.equal(c.weeks[1].state, "held");
  }
});

test("cadence calendar regressions pass in UTC, Paris and American time zones", () => {
  for (const TZ of ["UTC", "Europe/Paris", "America/New_York", "America/Sao_Paulo"]) {
    execFileSync(process.execPath, ["--test", "--test-name-pattern=^cadence holds|^cadence keeps", new URL(import.meta.url).pathname], { env: { ...process.env, TZ }, stdio: "pipe" });
  }
});

test("weekly recap keeps Sunday and excludes Monday across clock changes", () => {
  for (const [now, monday, sunday, next] of [
    ["2026-03-30T12:00:00", "2026-03-23", "2026-03-29", "2026-03-30"],
    ["2026-10-26T12:00:00", "2026-10-19", "2026-10-25", "2026-10-26"],
    ["2026-03-09T12:00:00", "2026-03-02", "2026-03-08", "2026-03-09"],
    ["2026-11-02T12:00:00", "2026-10-26", "2026-11-01", "2026-11-02"],
  ]) {
    const logs = [log(`${monday}T00:00:00`), log(`${sunday}T23:30:00`), log(`${next}T00:00:00`)];
    const r = P.recap(logs, { now: new Date(now) });
    assert.equal(W.TitanFormat.dateKey(r.from), monday);
    assert.equal(W.TitanFormat.dateKey(r.to), sunday);
    assert.equal(r.week.sessions, 2, `${now}: the two sessions belong to the completed week`);
  }
});

test("weekly recap compares the same local weekday and hour", () => {
  const logs = [log("2026-03-25T17:30:00"), log("2026-03-25T18:30:00")];
  const r = P.recap(logs, { now: new Date("2026-04-01T18:00:00"), current: true });
  assert.equal(r.baseline.weeks, 1);
  assert.equal(r.baseline.sessions, 1, "18:30 last Wednesday is later than 18:00 this Wednesday");
});

test("weekly recap calendar boundaries pass in four time zones", () => {
  for (const TZ of ["UTC", "Europe/Paris", "America/New_York", "America/Sao_Paulo"]) {
    execFileSync(process.execPath, ["--test", "--test-name-pattern=^weekly recap keeps|^weekly recap compares", new URL(import.meta.url).pathname], { env: { ...process.env, TZ }, stdio: "pipe" });
  }
});

test("weekly chapter compares declared minutes for the same sport at the same local cutoff", () => {
  const logs = [
    log("2026-10-05T10:00:00", { details: { duration: 35 } }),
    log("2026-10-06T10:00:00", { sport: "yoga", details: { duration: 90 } }),
    log("2026-10-07T17:00:00", { syncStatus: "pending" }),
    log("2026-10-07T18:05:00"),
    log("2026-10-07T11:00:00", { archived_at: "2026-10-07T11:15:00" }),
    log("2026-09-29T10:00:00", { details: { duration: 25 } }),
    log("2026-09-30T19:00:00", { details: { duration: 100 } }),
  ];
  const chapter = P.weekChapter(logs, { now: NOW });
  assert.equal(chapter.sessions, 2);
  assert.equal(chapter.activeDays, 2);
  assert.equal(chapter.comparison.sport, "running");
  assert.equal(chapter.comparison.minutes, 35);
  assert.equal(chapter.comparison.previousMinutes, 25);
  assert.equal(chapter.comparison.partial, true);
  assert.equal(P.weekChapter([...logs, log("2026-10-06T08:00:00", { details: {} })], { now: NOW }).comparison, null, "estimated time cannot stand in for a declared comparison");
  const local = [...logs, log("2026-10-07T10:00:00", { syncStatus: "local" })];
  assert.equal(P.weekChapter(local, { now: NOW, owner: "guest_123456" }).sessions, 3);
  assert.equal(P.weekChapter(local, { now: NOW, owner: "a" }).sessions, 2);
});

test("weekly chapter only tells a story from the owner's server snapshot in the selected period", () => {
  const adventure = { owner: "a", rewards: [
    { world: "aube", chapter: 1, earned_at: "2026-10-06T10:00:00" },
    { world: "forge", chapter: 2, earned_at: "2026-10-07T18:05:00" },
  ] };
  const opts = { now: NOW, adventure, owner: "a" };
  assert.equal(P.weekChapter([], opts).story.chapter, 1);
  assert.equal(P.weekChapter([], { ...opts, owner: "b" }).story, null);
  assert.equal(P.weekChapter([], { ...opts, adventure: { ...adventure, local: true } }).story, null);
  assert.equal(P.weekChapter([], { ...opts, start: new Date("2026-09-28T00:00:00") }).story, null);
  assert.equal(P.weekChapter([], { ...opts, paused: true }).next.href, "/prevoir");
});

test("mastery needs both practice hours and practised weeks", () => {
  assert.equal(P.masteryLevel(13, 9).name, "Régularité");
  assert.equal(P.masteryLevel(40, 9).name, "Régularité", "hours alone are not enough");
  assert.equal(P.masteryLevel(0, 0).name, "Découverte");
  const logs = Array.from({ length: 12 }, (_, i) => log(new Date(Date.parse("2026-07-06T07:00:00") + i * 7 * 86400000).toISOString(), { details: { duration: 60 } }));
  const m = P.mastery(logs, NOW).find((x) => x.sport === "running");
  assert.equal(m.hours, 12);
  assert.equal(m.weeks, 12);
  assert.equal(m.level, 4);
  assert.equal(m.next.name, "Solidité");
});

test("next action: first session, pending corrections, goals, return after a pause", () => {
  assert.equal(P.nextAction({ logs: [], now: NOW }).id, "first");
  const logs = [log("2026-09-20T07:00:00", { val: 8 }), log("2026-09-22T07:00:00", { val: 8 }), log("2026-09-24T07:00:00", { val: 9 })];
  const goal = { id: "g1", title: "30 km", metric: "distance", target: 30, start_date: "2026-09-01", end_date: "2026-10-31" };
  const pending = [{ status: "error", payload: {} }];
  assert.equal(P.nextAction({ logs, goals: [goal], pending, now: NOW }).id, "sync-error");
  const g = P.nextAction({ logs, goals: [goal], now: NOW });
  assert.equal(g.id, "goal-g1");
  assert.match(g.title, /Encore 5 km pour « 30 km »/);
  assert.ok(g.why.includes("séances contributrices"));
  const back = P.nextAction({ logs, now: NOW });
  assert.equal(back.id, "return");
  assert.ok(back.why.includes("13 jours"));
});

test("QG resumes a draft before sending a queued session or opening today's plan", () => {
  const plan = { sport: "running", minutes: 45 };
  const pending = [{ status: "pending" }];
  const draft = P.nextAction({ now: NOW, plan, pending, draftSport: "yoga" });
  assert.equal(draft.id, "session-draft");
  assert.equal(draft.cta.href, "/training?sport=yoga");
  assert.equal(P.nextAction({ now: NOW, plan, pending }).cta.href, "/journal#attente");
});

test("QG shows rejected submissions even when the confirmed journal is empty", () => {
  const action = P.nextAction({ now: NOW, pending: [{ status: "error" }] });
  assert.equal(action.id, "sync-error");
  assert.equal(action.cta.href, "/journal#attente");
});

test("QG favours today's plan over a recent record", () => {
  const logs = [log("2026-09-10T07:00:00", { val: 10 }), log("2026-10-06T07:00:00", { val: 12.4 })];
  const action = P.nextAction({ logs, now: NOW, plan: { sport: "yoga" } });
  assert.equal(action.id, "plan-today");
  assert.equal(action.cta.href, "/training?sport=yoga");
});

test("QG offers a locally playable chapter in discovery and falls back when account history is unavailable offline", () => {
  const adventure = { campaigns: [{ id: "valley", chapter: 1, target: 1, evidence: { days: 1 } }] };
  assert.equal(P.nextAction({ now: NOW, adventure }).cta.href, "/adventure?world=valley");
  const guest = P.nextAction({ now: NOW, adventure, guest: true, online: false });
  assert.equal(guest.cta.href, "/adventure?world=valley");
  assert.equal(guest.eyebrow, "Découverte");
  const offline = P.nextAction({ now: NOW, adventure, online: false, historyAvailable: false });
  assert.equal(offline.id, "record");
  assert.equal(offline.cta.href, "/training");
});

test("insights explain records with the previous mark and never invent one for a first session", () => {
  const logs = [log("2026-09-10T07:00:00", { val: 10, details: { duration: 55 } }), log("2026-10-06T07:00:00", { val: 12.4, details: { duration: 70 } })];
  const records = P.insights({ logs, now: NOW }).filter((i) => i.id.startsWith("record-"));
  const ids = records.map((r) => r.id).sort();
  assert.equal(ids.join(","), "record-distance:running,record-duration:running", "longest distance and longest duration both improved");
  const dist = records.find((r) => r.id === "record-distance:running");
  assert.equal(dist.title, "Course à pied : plus longue distance");
  assert.match(dist.value, /12,4\skm/);
  assert.match(dist.why, /Précédent repère : 10\skm/);
  const first = P.insights({ logs: [log("2026-10-06T07:00:00")], now: NOW }).filter((i) => i.id.startsWith("record-"));
  assert.equal(first.length, 0);
});

test("weekly recap compares with the four previous weeks and finds the week's records", () => {
  const logs = [
    log("2026-09-08T07:00:00", { details: { duration: 30 } }),
    log("2026-09-15T07:00:00", { details: { duration: 30 } }),
    log("2026-09-22T07:00:00", { details: { duration: 30 } }),
    log("2026-09-29T07:00:00", { val: 8, details: { duration: 45 } }),
    log("2026-10-01T07:00:00", { sport: "yoga", unit: "min", val: 40, details: {} }),
  ];
  const r = P.recap(logs, { now: NOW });
  assert.equal(r.week.sessions, 2);
  assert.equal(r.week.minutes, 85);
  assert.equal(r.baseline.minutes, 30);
  assert.equal(r.deltaMinutes, 55);
  assert.equal(r.topSport.sport, "running");
  assert.ok(r.records.some((x) => x.kind === "distance"), "longest distance improved this week");
  assert.equal(r.bestOfRecentWeeks, true);
});

test("DNA describes real practice by family, without invented scores", () => {
  const logs = [
    log("2026-09-01T07:00:00", { details: { duration: 60 } }),
    log("2026-09-03T07:00:00", { details: { duration: 60 } }),
    log("2026-09-05T19:00:00", { sport: "muscu_gym", unit: "kg", val: 3000, details: { duration: 60 } }),
    log("2026-09-07T19:00:00", { sport: "bouldering", unit: "min", val: 60, details: {} }),
    log("2026-09-09T07:00:00", { details: { duration: 60 } }),
  ];
  const d = P.dna(logs, NOW);
  assert.equal(d.sessions, 5);
  assert.equal(d.families[0].id, "endurance");
  assert.equal(Math.round(d.families[0].share * 100), 60);
  assert.equal(d.timeOfDay, "matin");
  assert.equal(d.enough, true);
  assert.equal(d.topSports[0].sport, "running");
});

test("offline catalog: core sports exist without the network and search ranks the obvious answer first", () => {
  const window = { SPORTS_CONFIG: {} };
  const context = { window, console, Intl };
  vm.createContext(context);
  for (const file of ["core/sports-catalog", "core/sports"])
    vm.runInContext(readFileSync(new URL(`../js/${file}.js`, import.meta.url), "utf8"), context);
  const S = window.TitanSports;
  assert.ok(S.ensure() > 200);
  for (const id of ["running", "walking", "hiking", "trail", "muscu_gym", "yoga", "swimming", "bouldering"])
    assert.ok(window.SPORTS_CONFIG[id], `${id} available offline`);
  assert.equal(S.search("course")[0].id, "running");
  assert.equal(S.search("course a pied")[0].id, "running");
  assert.equal(S.search("Course à pied")[0].id, "running");
  assert.equal(S.search("velo")[0].id, "cycling");
  assert.equal(S.search("muscu")[0].id, "muscu_gym");
  assert.equal(S.search("bloc")[0].id, "bouldering");
  assert.equal(S.label("running"), "Course à pied");
  assert.equal(S.formOf("running"), "distance");
  assert.equal(S.formOf("swimming"), "swim");
  assert.equal(S.formOf("muscu_gym"), "strength");
  assert.equal(S.formOf("tractions"), "bodyweight");
  assert.equal(S.formOf("bouldering"), "climbing");
  assert.equal(S.formOf("football"), "practice");
  assert.equal(S.paceMode("running"), "pace");
  assert.equal(S.paceMode("cycling"), "speed");
  window.SPORTS_CONFIG.running = { label: "Course (Route)", unit: "km", balanceProfile: "running", extraFields: [{ id: "avg_hr" }] };
  S.ensure();
  assert.equal(window.SPORTS_CONFIG.running.extraFields.length, 1, "online entries are never overridden");
  assert.equal(S.label("running"), "Course à pied");
});

test("a planned session for today becomes a recommendation until something is recorded", () => {
  const plan = { sport: "running", minutes: 45, note: "" };
  const ins = P.insights({ logs: [log("2026-10-01T07:00:00")], now: NOW, plan });
  const p = ins.find((i) => i.id === "plan-today");
  assert.ok(p, "plan insight present");
  assert.equal(p.cta.href, "/training?sport=running");
  assert.match(p.why, /semaine type/);
  const done = P.insights({ logs: [log("2026-10-07T07:00:00", { sport: "yoga", unit: "min", val: 30 })], now: NOW, plan });
  assert.equal(done.find((i) => i.id === "plan-today"), undefined);
});

test('campaign objectives require both active days and guardian effort', () => {
  assert.equal(typeof P.campaignProgress, 'function', 'shared campaign objective reader exists');
  const c = { chapter: 9, target: 3, effort_target: 150, evidence: { days: 3, effort: 40 } };
  const p = P.campaignProgress(c);
  assert.equal(p.ready, false);
  assert.equal(p.percent, 27);
  assert.equal(p.objectives[1].remaining, 110);
  assert.equal(P.campaignProgress({ ...c, evidence: { days: 2, effort: 150 } }).ready, false);
  assert.equal(P.campaignProgress({ ...c, evidence: { days: 3, effort: 150 } }).ready, true);
});
test('campaign objectives preserve legacy day-only and annotated routes', () => {
  assert.equal(typeof P.campaignProgress, 'function');
  const p = P.campaignProgress({ chapter: 9, target: 3, route: 'journal', evidence: { days: 3 } });
  assert.equal(p.ready, true);
  assert.equal(p.objectives.length, 1);
  assert.match(p.objectives[0].label, /annotée/);
});
test('campaign objectives distinguish departure and completion without phantom targets', () => {
  assert.equal(typeof P.campaignProgress, 'function');
  assert.equal(P.campaignProgress({ chapter: 0 }).status, 'not_started');
  assert.equal(P.campaignProgress({ chapter: 10 }).status, 'complete');
  assert.equal(P.campaignProgress({ chapter: 1, target: 0 }).ready, false);
  const p = P.campaignProgress({ chapter: 1, target: 2, evidence: { days: 9 } });
  assert.equal(p.objectives[0].value, 2);
  assert.equal(p.percent, 100);
});

test("a goal counted in active days says « jours actifs » in the plural, « jour actif » for one", () => {
  const days = ["2026-09-20", "2026-09-22", "2026-09-24", "2026-09-25", "2026-09-26"].map((d) => log(`${d}T07:00:00`, { val: 8 }));
  const mk = (target) => ({ id: "gd", title: "Mes jours", metric: "days", target, start_date: "2026-09-01", end_date: "2026-10-31" });
  const two = P.insights({ logs: days, goals: [mk(7)], now: NOW }).find((i) => i.id === "goal-gd");
  assert.match(two.title, /Encore 2 jours actifs pour/);
  const one = P.insights({ logs: days, goals: [mk(6)], now: NOW }).find((i) => i.id === "goal-gd");
  assert.match(one.title, /Encore 1 jour actif pour/);
});

test("E4.1 (E1-R-07): on a Sunday already active, one more active day is out of reach this week", () => {
  const sunday = new Date("2026-10-11T18:00:00");
  const logs = [log("2026-10-07T08:00:00"), log("2026-10-11T08:00:00")];
  const c = P.cadence(logs, { target: 3, now: sunday });
  assert.equal(c.remaining, 1);
  assert.equal(c.daysLeftInWeek, 0, "today already counts");
  assert.equal(c.reachable, false);
  const saturday = P.cadence([log("2026-10-07T08:00:00"), log("2026-10-10T08:00:00")], { target: 3, now: new Date("2026-10-10T18:00:00") });
  assert.deepEqual([saturday.daysLeftInWeek, saturday.reachable], [1, true], "Saturday active: Sunday is still free");
});

test("R4 : une correction recalcule l'effort, garde l'XP reçue, et passe avant la durée du fichier", () => {
  const T = W.TitanTraining, E = W.TitanEffort;
  const donnee = (details, minutes, plus = {}) => ({ id: "x", sport: "hiking", unit: "km", val: 12, xp: 900, date: "2026-12-20T10:00:00Z", revision: 1, ...plus,
    details: { ...details, effort: { minutes, estimated: false, effort_minutes: 135, xp: 1350 } } });
  // Sortie de 180 minutes lue dans un fichier, corrigée à 120 : le compte qui n'a pas encore la migration garde l'ancien effort.
  const corrigee = donnee({ duration: 120, val2: 120, gpxStats: { movingMinutes: 180 } }, 180, { revision: 2 });
  const juste = E.effort({ sport: "hiking", profile: "hiking", unit: "km", val: 12, details: { duration: 120 } });
  assert.equal(T.duration(corrigee), 120);
  assert.equal(P.minutesOf(corrigee).minutes, 120);
  assert.deepEqual([P.effortOf(corrigee).minutes, P.effortOf(corrigee).effortMinutes, P.effortOf(corrigee).xp], [120, juste.effortMinutes, 1350]);
  // Une séance jamais corrigée : ce que le compte a écrit, tel quel.
  assert.deepEqual({ ...P.effortOf(donnee({ duration: 180 }, 180)) }, { minutes: 180, estimated: false, effortMinutes: 135, xp: 1350 });
  // Pas encore envoyée : les minutes disent la durée notée, l'XP annoncée reste celle de la formule du compte.
  const locale = { sport: "hiking", unit: "km", val: 12, date: "2026-12-20T10:00:00Z", details: { duration: 120, gpxStats: { movingMinutes: 180 } } };
  assert.equal(P.effortOf(locale).minutes, 120);
  assert.equal(P.effortOf(locale).xp, E.effort({ sport: "hiking", profile: "hiking", unit: "km", val: 12, details: locale.details }).xp);
  assert.equal(T.declared({ details: { duration: 0, val2: "45" } }), 45);
  assert.equal(T.declared({ details: { gpxStats: { movingMinutes: 30 } } }), null);
});
