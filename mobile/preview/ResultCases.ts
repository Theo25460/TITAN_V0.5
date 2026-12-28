/* Preview only: the result of a session in each of its states, opened by #SessionResult?eventId=<case>. Imported before the screens.
   record, levelup, held: the longest run, confirmed. route: today's run with its route. beacon: the same, and it lights a beacon.
   pending, refused: a session still on the phone (without network, the browser says so). visitor: without an account; guest: the same before the server
   has the session. old: more than 30 days ago. gym, climb: other sports. derniere: the last one of `jours` (state.ts). F7: ordinary, first (the only session), week (the goal of the week is
   reached today), lifted (a heavier bench press), timed (a faster 10 km), traced (the longest run, with its route). */
import { rememberReceipt } from "../src/data/receipts";
import { loadQueue } from "../src/data/queue";
import type { TrainingLog, TrainingPayload } from "../src/core/types";
import { encodeTrack, type Track } from "../src/lib/gpsTrack";
import { ownerKey } from "../src/lib/storage";
import { adventure, logs, profile } from "./fixtures";
import { previewState } from "./state";

const OWNER = "owner-a";
const id = previewState.params.eventId;
const receipt = (log: TrainingLog, more: object = {}) => rememberReceipt(OWNER, log.client_event_id ?? log.id, { log_id: log.id, xp: log.xp, credits: Math.floor(log.xp / 10), credits_after: 2380, xp_after: 1850, level_after: 7, level_bonus: 0, leveled_up: 0, requested_xp: log.xp, requested_credits: Math.floor(log.xp / 10), weekly_xp_remaining: 4000, weekly_credits_remaining: 400, server_version: "preview", ...more } as never);
const store = (scope: string, value: unknown) => window.localStorage.setItem(ownerKey(scope, OWNER), JSON.stringify(value));

/** A loop of 8.2 km by a river: a plausible shape, on no real road. */
function loop(): Track {
  const points: [number, number][] = [[0, 0], [180, 420], [120, 900], [420, 1300], [900, 1420], [1350, 1250], [1700, 1500], [2150, 1380], [2320, 950], [2050, 620], [1600, 700], [1250, 420], [820, 520], [560, 200], [260, -120], [0, 0]];
  const t0 = Date.now() - 50 * 60000;
  const fix = (x: number, y: number, i: number) => ({ lat: 45 + y / 110574, lon: 5 + x / 78715, t: t0 + i * 20000, alt: 210, altAcc: 5, acc: 5 });
  const seg = points.slice(1).flatMap(([x, y], i) => [0, 1, 2, 3, 4, 5].map((k) => { const [a, b] = points[i]!, r = k / 6, bend = Math.sin(r * Math.PI) * 60 * (i % 2 ? 1 : -1); return fix(a + (x - a) * r + bend * 0.4, b + (y - b) * r + bend, i * 6 + k); }));
  return { rejected: 0, segs: [seg] };
}
const today = (sport: string, val: number, unit: string, details: Record<string, unknown>, xp: number): TrainingLog => {
  const date = new Date(); date.setHours(18, 30, 0, 0);
  return { id: "q0000000-0000-4000-8000-000000000001", client_event_id: "q1000000-0000-4000-8000-000000000001", user_id: OWNER, sport, category: "cardio", val, unit, xp, date: date.toISOString(), details: { client_event_id: "q1000000-0000-4000-8000-000000000001", ...details }, revision: 1, syncStatus: "confirmed", created_at: date.toISOString() } as TrainingLog;
};

if (typeof window !== "undefined" && previewState.route === "SessionResult" && id) {
  const open = (log: TrainingLog) => { previewState.params.eventId = log.client_event_id ?? log.id; };
  if (["record", "levelup", "held"].includes(id)) {
    const run = logs.filter((l) => l.sport === "running").sort((a, b) => Number(b.val) - Number(a.val))[0]!;
    const up = id === "levelup";
    receipt(run, id === "held" ? { reward_held: true, held_xp: run.xp, held_credits: Math.floor(run.xp / 10), release_at: new Date(Date.now() + 6 * 3600000).toISOString() } : up ? { xp_after: 240, level_after: 8, leveled_up: 1 } : {});
    open(run);
  } else if (["ordinary", "first", "week", "lifted", "timed", "traced"].includes(id)) {
    const past = (n: number, log: TrainingLog): TrainingLog => { const d = new Date(log.date); d.setDate(d.getDate() - n); const key = `f7-${n}`; return { ...log, id: key, client_event_id: key, date: d.toISOString(), details: { ...log.details, client_event_id: key } }; };
    const run = (km: number, min: number) => today("running", km, "km", { duration: min, elevation: Math.round(km * 9), bio: { rpe: 6 } }, 312);
    const lift = (kg: number) => today("weightlifting", 50, "min", { duration: 50, exercises: [{ name: "Développé couché", kind: "weighted", setRows: [8, 8, 6].map((reps) => ({ weight: kg, reps })), volume: kg * 22, totalReps: 22 }] }, 240);
    const before = ([[60, 14.2, 86], [46, 10, 57], [39, 9.4, 56], [32, 8, 46], [25, 11.5, 68], [18, 6.2, 37]] as const).map(([d, km, min]) => past(d, run(km, min)));
    const log = id === "first" ? run(5, 31) : id === "lifted" ? lift(82.5) : id === "timed" ? run(10, 51.7) : id === "week" ? run(7.4, 46) : id === "traced" ? run(15.8, 93) : run(8.2, 52);
    const week = Array.from({ length: (new Date().getDay() + 6) % 7 }, (_, i) => past(i + 1, run(6 + i / 5, 38)));
    logs.splice(0, logs.length, log, ...(id === "first" ? [] : id === "lifted" ? [70, 72.5, 80, 77.5].map((kg, i) => past(40 - i * 8, lift(kg))) : [...(id === "week" ? week : []), ...before]));
    if (id === "traced") {
      log.details = { ...log.details, gpxStats: { movingMinutes: 93, elapsedMinutes: 94, ascent: 142, descent: 140, points: 300 } };
      store("routes-outbox", [{ clientRouteId: "r-preview", sport: "running", startedAt: log.date, distanceM: 15800, durationS: 5580, ascentM: 142, track: encodeTrack(loop()), attempts: 0 }]);
      store("routes-links", [{ clientRouteId: "r-preview", eventId: log.client_event_id, attempts: 0 }]);
    }
    if (id === "week") Object.assign((profile.game_state as { user: object }).user, { weeklyGoalSessions: week.length + 1 });
    receipt(log);
    open(log);
  } else if (id === "derniere") {
    receipt(logs[0]!);
    open(logs[0]!);
  } else if (id === "gym" || id === "climb") {
    const log = logs.find((l) => l.sport === (id === "gym" ? "muscu_gym" : "bouldering"))!;
    receipt(log);
    open(log);
  } else if (["route", "beacon", "visitor", "guest", "old", "pending", "refused"].includes(id)) {
    const run = today("running", 8.2, "km", { duration: 45, extras: { average_heart_rate: 152 }, bio: { rpe: 6 }, gpxStats: { movingMinutes: 45, elapsedMinutes: 46, ascent: 86, descent: 84, points: 300 } }, 312);
    const queued = ["pending", "refused", "guest"].includes(id);
    if (id === "old") run.date = new Date(Date.now() - 41 * 86400000).toISOString();
    store("routes-outbox", [{ clientRouteId: "r-preview", sport: "running", startedAt: run.date, distanceM: 8200, durationS: 2700, ascentM: 86, track: encodeTrack(loop()), attempts: 0 }]);
    store("routes-links", [{ clientRouteId: "r-preview", eventId: run.client_event_id, attempts: 0 }]);
    if (queued) {
      const { val, unit, date, sport, details } = run;
      store("queue", [{ key: `${OWNER}:${run.client_event_id}`, ownerId: OWNER, payload: { sport, category: "cardio", val, unit, date, details } as TrainingPayload, gpsRouteId: "r-preview", status: id === "refused" ? "error" : "pending", ...(id === "refused" ? { reason: "Durée trop courte pour cette distance.", code: "INVALID_SESSION_VALUE" } : {}), queuedAt: run.date, attempts: 1 }]);
      void loadQueue(OWNER);
    } else {
      logs.unshift(run);
      receipt(run);
      const world = adventure.campaigns.find((c) => c.id === "aube")!;
      Object.assign(world, { chapter: 4, target: 3, evidence: { days: id === "beacon" ? 3 : 2, effort: 160, source_ids: [run.id] } });
      Object.assign(adventure, { selected_world: "aube" });
    }
    open(run);
  }
}
