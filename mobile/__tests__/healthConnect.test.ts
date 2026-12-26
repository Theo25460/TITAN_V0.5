import { availabilityOf, createHealthConnect, kilometres, localDay, sportOf, SPORT_BY_EXERCISE, toCandidate, windowOf, type HcLib } from "../src/lib/healthConnect";

const NOW = new Date(2026, 10, 2, 9, 30); // Monday 2 November 2026, 09:30 (phone time)
const iso = (y: number, m: number, d: number, h = 0, mi = 0) => new Date(y, m, d, h, mi).toISOString();

function fakeLib(over: Partial<HcLib> = {}): HcLib & { calls: string[] } {
  const calls: string[] = [];
  const lib: HcLib = {
    getSdkStatus: async () => 3,
    initialize: async () => { calls.push("initialize"); return true; },
    requestPermission: async (p) => { calls.push("request:" + p.map((x) => x.recordType).join(",")); return p; },
    getGrantedPermissions: async () => [{ accessType: "read", recordType: "Steps" }],
    revokeAllPermissions: async () => { calls.push("revoke"); },
    openHealthConnectSettings: () => { calls.push("settings"); },
    aggregateGroupByPeriod: async () => [],
    readRecords: async () => ({ records: [] }),
    ...over,
  };
  return Object.assign(lib, { calls });
}

describe("Health Connect (read only, on request)", () => {
  test("only the two read permissions are ever requested", async () => {
    const lib = fakeLib();
    const hc = createHealthConnect(lib);
    const access = await hc.request();
    expect(lib.calls).toContain("request:Steps,ExerciseSession");
    expect(access).toEqual({ steps: true, exercise: true });
  });
  test("a refused Android prompt grants nothing", async () => {
    const hc = createHealthConnect(fakeLib({ requestPermission: async () => [] }));
    expect(await hc.request()).toEqual({ steps: false, exercise: false });
  });
  test("availability: unsupported without the library, unavailable, update required, ready", async () => {
    expect(await createHealthConnect(null).availability()).toBe("unsupported");
    expect(availabilityOf(1)).toBe("unavailable");
    expect(availabilityOf(2)).toBe("update_required");
    expect(availabilityOf(3)).toBe("ready");
    expect(await createHealthConnect(fakeLib({ getSdkStatus: async () => { throw new Error("x"); } })).availability()).toBe("unavailable");
  });
  test("the window is seven local calendar days ending today, in phone time", () => {
    const w = windowOf(NOW);
    expect(w.days).toEqual(["2026-10-27", "2026-10-28", "2026-10-29", "2026-10-30", "2026-10-31", "2026-11-01", "2026-11-02"]);
    expect(w.days.length).toBe(7);
    expect(localDay(w.from)).toBe(w.days[0]);
  });
  test("steps are the Health Connect daily aggregate; a day without data is absent, never zero; out of window or absurd values are dropped", async () => {
    const w = windowOf(NOW);
    const lib = fakeLib({
      aggregateGroupByPeriod: async () => [
        { result: { COUNT_TOTAL: 8421 }, startTime: new Date(2026, 9, 30).toISOString(), endTime: new Date(2026, 9, 31).toISOString() },
        { result: { COUNT_TOTAL: 5200 }, startTime: new Date(2026, 10, 1).toISOString(), endTime: new Date(2026, 10, 2).toISOString() },
        { result: { COUNT_TOTAL: 999999 }, startTime: new Date(2026, 10, 2).toISOString(), endTime: new Date(2026, 10, 3).toISOString() },
        { result: { COUNT_TOTAL: 4000 }, startTime: new Date(2026, 8, 1).toISOString(), endTime: new Date(2026, 8, 2).toISOString() },
        { result: {}, startTime: new Date(2026, 9, 28).toISOString(), endTime: new Date(2026, 9, 29).toISOString() },
      ],
    });
    const days = await createHealthConnect(lib).readSteps(NOW);
    expect(days).toEqual([{ day: "2026-10-30", steps: 8421 }, { day: "2026-11-01", steps: 5200 }]);
    expect(days.every((d) => w.days.includes(d.day))).toBe(true);
  });
  test("Lot C: each exercise type maps to the sport the library names (CALISTHENICS is not dance, PLANK is not pilates)", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { ExerciseType } = require("react-native-health-connect/src/constants") as { ExerciseType: Record<string, number> };
    expect(sportOf(ExerciseType.DANCING)).toBe("dance");
    expect(sportOf(ExerciseType.PILATES)).toBe("pilates");
    expect(sportOf(ExerciseType.CALISTHENICS)).toBe("street_workout");
    expect(sportOf(ExerciseType.PLANK)).toBeNull();
    expect(sportOf(ExerciseType.RUNNING_TREADMILL)).toBe("treadmill");
    expect(sportOf(ExerciseType.ROWING_MACHINE)).toBe("rowing_machine");
    expect(sportOf(ExerciseType.SWIMMING_OPEN_WATER)).toBe("open_water_swimming");
    expect(sportOf(ExerciseType.SWIMMING_POOL)).toBe("swimming");
    expect(sportOf(ExerciseType.TENNIS)).toBe("tennis");
    for (const ambiguous of ["MARTIAL_ARTS", "SKIING", "PADDLING", "FRISBEE_DISC", "OTHER_WORKOUT"]) expect(sportOf(ExerciseType[ambiguous])).toBeNull();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require("../src/core");
    const g = globalThis as unknown as { TITAN_SPORTS_SNAPSHOT: unknown[][] };
    const ids = new Set(g.TITAN_SPORTS_SNAPSHOT.map((r) => r[0]));
    for (const sport of Object.values(SPORT_BY_EXERCISE)) expect([sport, ids.has(sport)]).toEqual([sport, true]);
  });
  test("only recognised sports become candidates, with a stable id, a bounded duration and a local start", () => {
    expect(sportOf(56)).toBe("running");
    expect(sportOf(999)).toBeNull();
    const ok = toCandidate({ startTime: iso(2026, 10, 1, 8, 0), endTime: iso(2026, 10, 1, 8, 45), exerciseType: 56, title: " Footing ", metadata: { id: "hc-abc_1" } });
    expect(ok).toMatchObject({ externalId: "hc-abc_1", sport: "running", minutes: 45, title: "Footing" });
    expect(toCandidate({ startTime: iso(2026, 10, 1, 8, 0), endTime: iso(2026, 10, 1, 8, 0), exerciseType: 56, metadata: { id: "x" } })).toBeNull();
    expect(toCandidate({ startTime: iso(2026, 10, 1, 8, 0), endTime: iso(2026, 10, 3, 8, 0), exerciseType: 56, metadata: { id: "x" } })).toBeNull();
    expect(toCandidate({ startTime: iso(2026, 10, 1, 8, 0), endTime: iso(2026, 10, 1, 9, 0), exerciseType: 999, metadata: { id: "x" } })).toBeNull();
    expect(toCandidate({ startTime: iso(2026, 10, 1, 8, 0), endTime: iso(2026, 10, 1, 9, 0), exerciseType: 56 })).toBeNull();
    expect(toCandidate({ startTime: iso(2026, 10, 1, 8, 0), endTime: iso(2026, 10, 1, 9, 0), exerciseType: 56, metadata: { id: "bad id !" } })).toBeNull();
  });
  test("sessions are read page by page, unreadable ones skipped, newest first, and the page loop is bounded", async () => {
    let page = 0;
    const lib = fakeLib({
      readRecords: async () => {
        page++;
        return { records: [{ startTime: iso(2026, 10, 1, page, 0), endTime: iso(2026, 10, 1, page, 30), exerciseType: 79, metadata: { id: `w${page}` } }, { startTime: iso(2026, 10, 1, 1, 0), endTime: iso(2026, 10, 1, 1, 30), exerciseType: 999, metadata: { id: "z" } }], pageToken: "next" };
      },
    });
    const list = await createHealthConnect(lib).readSessions(NOW);
    expect(page).toBe(10);
    expect(list.length).toBe(10);
    expect(list[0]!.startedAt > list[9]!.startedAt).toBe(true);
    expect(list.every((c) => c.sport === "walking")).toBe(true);
  });
  test("nothing is read without the library, and revoking goes through Android", async () => {
    const none = createHealthConnect(null);
    expect(await none.readSteps(NOW)).toEqual([]);
    expect(await none.readSessions(NOW)).toEqual([]);
    const lib = fakeLib();
    await createHealthConnect(lib).revoke();
    expect(lib.calls).toContain("revoke");
  });
});

describe("R9: the distance of a session, in a build that declares it", () => {
  const all = async () => [{ accessType: "read", recordType: "Steps" }, { accessType: "read", recordType: "ExerciseSession" }, { accessType: "read", recordType: "Distance" }];
  const record = (exerciseType: number, id: string, dataOrigin?: string) => ({ startTime: iso(2026, 10, 1, 8, 0), endTime: iso(2026, 10, 1, 8, 45), exerciseType, metadata: { id, dataOrigin } });
  test("by default the distance is neither asked for nor read", async () => {
    const aggregateRecord = jest.fn(async () => ({ DISTANCE: { inKilometers: 8 } }));
    const lib = fakeLib({ getGrantedPermissions: all, aggregateRecord, readRecords: async () => ({ records: [record(56, "a", "com.watch")] }) });
    const hc = createHealthConnect(lib);
    await hc.request();
    expect(lib.calls).toContain("request:Steps,ExerciseSession");
    expect((await hc.readSessions(NOW))[0]).not.toHaveProperty("km");
    expect(aggregateRecord).not.toHaveBeenCalled();
  });
  test("it is the total of the session's own hours, for the app that recorded it alone", async () => {
    const aggregateRecord = jest.fn(async () => ({ DISTANCE: { inKilometers: 8.12345 } }));
    const lib = fakeLib({ getGrantedPermissions: all, aggregateRecord, readRecords: async () => ({ records: [record(56, "a", "com.watch")] }) });
    const hc = createHealthConnect(lib, { distance: true });
    expect(await hc.request()).toEqual({ steps: true, exercise: true, distance: true });
    expect(lib.calls).toContain("request:Steps,ExerciseSession,Distance");
    expect((await hc.readSessions(NOW))[0]).toMatchObject({ externalId: "a", minutes: 45, km: 8.123 });
    expect(aggregateRecord).toHaveBeenCalledWith({ recordType: "Distance", timeRangeFilter: { operator: "between", startTime: iso(2026, 10, 1, 8, 0), endTime: iso(2026, 10, 1, 8, 45) }, dataOriginFilter: ["com.watch"] });
  });
  test("no distance for a sport that does not count one, without a known origin, or refused in Android: the session is still offered", async () => {
    const aggregateRecord = jest.fn(async () => ({ DISTANCE: { inKilometers: 3 } }));
    const records = [record(83, "yoga", "com.watch"), record(51, "climb", "com.watch"), record(56, "unknown")];
    const read = async (granted: typeof all) => createHealthConnect(fakeLib({ getGrantedPermissions: granted, aggregateRecord, readRecords: async () => ({ records }) }), { distance: true }).readSessions(NOW);
    expect((await read(all)).map((c) => c.km)).toEqual([undefined, undefined, undefined]);
    records.push(record(74, "pool", "com.watch"));
    expect((await read(all)).find((c) => c.externalId === "pool")?.km).toBe(3);
    expect((await read(async () => (await all()).slice(0, 2))).every((c) => c.km === undefined)).toBe(true);
    expect(aggregateRecord).toHaveBeenCalledTimes(1);
  });
  test("a failing or absurd total is unknown, never zero, and never loses the session", async () => {
    const lib = fakeLib({ getGrantedPermissions: all, aggregateRecord: async () => { throw new Error("quota"); }, readRecords: async () => ({ records: [record(56, "a", "com.watch")] }) });
    expect(await createHealthConnect(lib, { distance: true }).readSessions(NOW)).toHaveLength(1);
    expect([0, -1, NaN, undefined, 1000.1, "x"].map(kilometres)).toEqual([undefined, undefined, undefined, undefined, undefined, undefined]);
    expect([0.0004, 0.001, 42.195, 1000].map(kilometres)).toEqual([undefined, 0.001, 42.195, 1000]);
  });
});
