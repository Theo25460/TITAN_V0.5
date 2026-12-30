import { EffortRules, Sports } from "../src/core";
import { buildSession, freshDraft, sanitizeExercises, toPayload } from "../src/core/session";

const NOW = new Date("2026-10-21T18:30:00");
const ID = "11111111-2222-4333-8444-555555555555";

describe("session payload (same contract as js/app/seance.js + logActivity)", () => {
  test("distance session: km, val1/val2/duration, client_event_id, schemaVersion 2", () => {
    const d = { ...freshDraft("running", NOW), distance: "10,5", durM: "55", rpe: 6 };
    const b = buildSession(d, NOW);
    expect(b.errors).toEqual([]);
    const p = toPayload(b, "running", ID, "Europe/Paris", false, NOW.getTime());
    expect(p).toMatchObject({ sport: "running", unit: "km", val: 10.5, category: Sports.conf("running")!.cat });
    expect(p.details).toMatchObject({ val1: 10.5, val2: 55, duration: 55, bio: { rpe: 6 }, client_event_id: ID, schemaVersion: 2, timezone: "Europe/Paris" });
    // « Maintenant » is saved right after the effort: the session starts 55 minutes earlier (same rule as the website).
    expect(p.date).toBe(new Date(NOW.getTime() - 55 * 60000).toISOString());
  });

  test("Lot A: a session saved « now » after midnight stays on the day it started", () => {
    const late = new Date("2026-11-16T00:12:00");
    const b = buildSession({ ...freshDraft("running", late), distance: "9", durM: "55" }, late);
    expect(b.errors).toEqual([]);
    expect(b.at!.getDate()).toBe(15);
  });

  test("F38: a measured file without a distance is recorded by its duration, like on the website; a route without any time is still refused", () => {
    const file = { name: "yoga.tcx", points: 0, movingMinutes: 19.48, elapsedMinutes: 19.48, ascent: null, descent: null } as never;
    const kept = buildSession({ ...freshDraft("running", NOW), durM: "19", durS: "29", gpx: file }, NOW);
    expect(kept.errors).toEqual([]);
    expect(kept.unit).toBe("min");
    expect((kept.details.extras as Record<string, unknown>).distance_unknown).toBe(true);
    const route = { name: "trace.gpx", points: 9, movingMinutes: null, elapsedMinutes: null, ascent: null, descent: null, kind: "route" } as never;
    expect(buildSession({ ...freshDraft("running", NOW), durM: "19", gpx: route }, NOW).errors.map((e) => e.field)).toEqual(["duration"]);
  });

  test("Lot A: shared bounds — implausible speed, ultra-distance without duration, 1000 km cap, unknown distance", () => {
    expect(buildSession({ ...freshDraft("running", NOW), distance: "21,1", durM: "7" }, NOW).errors[0].message).toMatch(/vitesse moyenne/);
    expect(buildSession({ ...freshDraft("cycling", NOW), distance: "350" }, NOW).errors[0].message).toMatch(/au-delà de 300 km/i);
    expect(buildSession({ ...freshDraft("cycling", NOW), distance: "350", durH: "14" }, NOW).errors).toEqual([]);
    expect(buildSession({ ...freshDraft("cycling", NOW), distance: "1200", durH: "23" }, NOW).errors[0].message).toMatch(/1000 km/);
    const unknown = buildSession({ ...freshDraft("running", NOW), durM: "40" }, NOW);
    expect(unknown.errors).toEqual([]);
    expect(unknown.unit).toBe("min");
    expect((unknown.details.extras as Record<string, unknown>).distance_unknown).toBe(true);
    // Audit: the sanitizer keeps it in the payload sent to the server, like the website's (js/titan_features.js).
    const sent = toPayload(unknown, "running", ID, "UTC", false, NOW.getTime());
    expect(sent).toMatchObject({ unit: "min", val: 40 });
    expect(sent.details.extras).toEqual({ distance_unknown: true });
    // A session redone from that one (« Refaire cette séance » copies its extras) with a distance this time is not marked unknown.
    const redone = buildSession({ ...freshDraft("running", NOW), distance: "8", durM: "40", extras: { distance_unknown: true } }, NOW);
    expect(toPayload(redone, "running", ID, "UTC", false, NOW.getTime()).details.extras).toEqual({});
    expect(buildSession({ ...freshDraft("swimming", NOW), meters: "400000", durM: "60" }, NOW).errors[0].message).toMatch(/nagée/);
  });

  test("Lot A: a climbing grade must be read in its own system (a V-scale grade under Fontainebleau is refused)", () => {
    const base = freshDraft("bouldering", NOW);
    const bad = buildSession({ ...base, durM: "60", climbing: { ...base.climbing, system: "Fontainebleau bloc", best: "V5" } }, NOW);
    expect(bad.errors[0].message).toMatch(/non reconnue/);
    const good = buildSession({ ...base, durM: "60", climbing: { ...base.climbing, system: "Fontainebleau bloc", best: "6B+" } }, NOW);
    expect(good.errors).toEqual([]);
  });

  test("strength session: per-set rows, volume as value in kg", () => {
    const d = freshDraft("muscu_gym", NOW);
    d.exercises = [{ name: "Squat", variant: "", kind: "weighted", sets: [{ weight: "100", reps: "5", rir: "2", seconds: "" }, { weight: "100", reps: "5", rir: "", seconds: "" }] }];
    const p = toPayload(buildSession(d, NOW), "muscu_gym", ID, "Europe/Paris");
    expect(p.unit).toBe("kg");
    expect(p.val).toBe(1000);
    expect(p.details.exercises?.[0]).toMatchObject({ name: "Squat", sets: 2, totalReps: 10, volume: 1000, weight: 100, setRows: [{ weight: 100, reps: 5, rir: 2 }, { weight: 100, reps: 5, rir: null }] });
  });

  test("bodyweight session counts repetitions", () => {
    const d = freshDraft("bodyweight", NOW);
    d.exercises = [{ name: "Pompes", variant: "", kind: "bodyweight", sets: [{ weight: "", reps: "20", rir: "", seconds: "" }, { weight: "", reps: "15", rir: "", seconds: "" }] }];
    const p = toPayload(buildSession(d, NOW), "bodyweight", ID, "Europe/Paris");
    expect(p.unit).toBe("reps");
    expect(p.val).toBe(35);
  });

  test("climbing requires a duration and keeps grade context", () => {
    const d = freshDraft("bouldering", NOW);
    expect(buildSession(d, NOW).errors[0].message).toMatch(/durée/);
    d.durH = "1";
    d.durM = "30";
    d.climbing = { ...d.climbing, attempts: "8", successes: "5", best: "6b+" };
    const p = toPayload(buildSession(d, NOW), "bouldering", ID, "Europe/Paris");
    expect(p.unit).toBe("min");
    expect(p.val).toBe(90);
    expect(p.details.extras).toMatchObject({ climbing_discipline: "Bloc", location: "Salle", grade_system: "Fontainebleau bloc", attempts: 8, successful_routes: 5, max_done: "6b+" });
  });

  test("validation: future date, distance limit, successes above attempts", () => {
    const future = { ...freshDraft("running", NOW), when: "other" as const, date: "2026-10-25", distance: "5" };
    expect(buildSession(future, NOW).errors[0].message).toMatch(/futur/);
    expect(buildSession({ ...freshDraft("running", NOW), distance: "301" }, NOW).errors[0].message).toMatch(/300 km/);
    const c = freshDraft("bouldering", NOW);
    c.durM = "60";
    c.climbing = { ...c.climbing, attempts: "2", successes: "3" };
    expect(buildSession(c, NOW).errors[0].message).toMatch(/réussites/);
  });

  test("note limit follows the website (180, 600 with TITAN+)", () => {
    const d = { ...freshDraft("yoga", NOW), durM: "30", note: "x".repeat(400) };
    expect(toPayload(buildSession(d, NOW), "yoga", ID, "UTC").details.note).toHaveLength(180);
    expect(toPayload(buildSession(d, NOW), "yoga", ID, "UTC", true).details.note).toHaveLength(400);
  });

  test("sanitizer drops empty exercises and clamps values like titanSanitizeSessionDetails", () => {
    const out = sanitizeExercises([{ name: "  Développé   couché ", setRows: [{ weight: 2000, reps: 900, rir: 50 }] }, { name: "", setRows: [{ weight: 10, reps: 5 }] }]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ name: "Développé couché", weight: 1000, reps: 500, setRows: [{ weight: 1000, reps: 500, rir: 10 }] });
  });
});

describe("effort and level rules (mirror of titan_effort_v300)", () => {
  test("documented examples", () => {
    expect(EffortRules.effort({ sport: "running", unit: "km", val: 10, details: { duration: 55, bio: { rpe: 6 } } }).xp).toBe(594);
    expect(EffortRules.effort({ sport: "swimming", profile: "swimming", unit: "m", val: 1500, details: { duration: 40 } }).xp).toBe(400);
    expect(EffortRules.effort({ sport: "muscu_gym", unit: "kg", val: 1000, details: { duration: 45, bio: { rpe: 7 } } }).xp).toBe(522);
  });
  test("level curve 500 × L^1.3", () => {
    expect(EffortRules.levelRequirement(1)).toBe(500);
    expect(EffortRules.totalForLevel(3)).toBe(1731);
    expect(EffortRules.rank(10).name).toBe("Gardien");
  });
});

describe("native discipline metrics", () => {
  test("typed metric values survive build and payload serialization", () => {
    const draft = { ...freshDraft("cycling", NOW), distance: "32", extras: { cadence: "88", avg_power: "185,5", surface: "Route", unknown: 42 } };
    const payload = toPayload(buildSession(draft, NOW), "cycling", ID, "UTC", false, NOW.getTime());
    expect(JSON.parse(JSON.stringify(payload)).details.extras).toEqual({ cadence: 88, avg_power: 185.5, surface: "Route" });
  });
  test("blank, malformed, extreme and hidden metrics never become invented measurements", () => {
    for (const value of ["", "12oops", Infinity, -1, 999999, true, {}, []]) {
      const d = { ...freshDraft("cycling", NOW), distance: "10", extras: { cadence: value } };
      expect(toPayload(buildSession(d, NOW), "cycling", ID, "UTC", false, NOW.getTime()).details.extras).toEqual({});
    }
    const d = { ...freshDraft("football", NOW), durM: "60", extras: { position: "Défenseur", saves: 3, goals: 0 } };
    expect(toPayload(buildSession(d, NOW), "football", ID, "UTC", false, NOW.getTime()).details.extras).toEqual({ position: "Défenseur", goals: 0 });
  });
  test("hold-only practice uses the recorded seconds and retains every hold", () => {
    const d = freshDraft("bodyweight", NOW);
    d.exercises = [{ name: "Gainage", variant: "", kind: "hold", sets: [{ weight: "", reps: "", rir: "", seconds: "45" }, { weight: "", reps: "", rir: "", seconds: "30" }] }];
    const b = buildSession(d, NOW);
    expect(b.errors).toEqual([]);
    const p = toPayload(b, "bodyweight", ID, "UTC", false, NOW.getTime());
    expect(p).toMatchObject({ val: 1.25, unit: "min" });
    expect(p.details.exercises?.[0]).toMatchObject({ kind: "hold", holdSeconds: 75, setRows: [{ seconds: 45 }, { seconds: 30 }] });
  });
});

test.each(["1.5", "3601", "-5", "oops"])("invalid timed sets (%s) are blocked before payload sanitation", (seconds) => {
  const d = freshDraft("bodyweight", NOW);
  d.exercises = [{ name: "Gainage", variant: "", kind: "hold", sets: [{ weight: "", reps: "", rir: "", seconds }] }];
  expect(buildSession({ ...d, durM: "10" }, NOW).errors.some((e) => e.field === "exercises")).toBe(true);
});

test("holds never count as repetitions or lifted volume, including loaded holds", () => {
  const d = freshDraft("muscu_gym", NOW);
  d.exercises = [{ name: "Gainage lesté", variant: "", kind: "hold", sets: [{ weight: "10", reps: "", rir: "", seconds: "60" }] }];
  const p = toPayload(buildSession(d, NOW), "muscu_gym", ID, "UTC");
  expect(p).toMatchObject({ val: 1, unit: "min" });
  expect(p.details.exercises?.[0]).toMatchObject({ kind: "hold", totalReps: 0, volume: 0, holdSeconds: 60 });
  expect(p.details.exercises?.[0].setRows[0]).not.toHaveProperty("reps");
});
