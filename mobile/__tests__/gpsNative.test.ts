/* The Android glue of the GPS recorder, with the location service and the task manager faked and the real key-value store mock.
   What is proved here is what the pure recorder cannot see: a recording that cannot be READ is never treated as absent
   (a new start would overwrite it), what is stored for a fix is compact, and an account change always stops the service. */
import AsyncStorage from "@react-native-async-storage/async-storage";

const mockLocation = { running: false, started: 0, stopped: 0 };
let mockTask: ((body: { data?: unknown; error?: unknown }) => Promise<void>) | null = null;
jest.mock("expo-location", () => ({
  Accuracy: { BestForNavigation: 6 },
  ActivityType: { Fitness: 3 },
  startLocationUpdatesAsync: jest.fn(async () => { mockLocation.running = true; mockLocation.started++; }),
  stopLocationUpdatesAsync: jest.fn(async () => { mockLocation.running = false; mockLocation.stopped++; }),
  hasStartedLocationUpdatesAsync: jest.fn(async () => mockLocation.running),
  hasServicesEnabledAsync: jest.fn(async () => true),
  getForegroundPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
}));
jest.mock("expo-task-manager", () => ({
  isTaskDefined: () => false,
  defineTask: (_name: string, fn: (body: { data?: unknown; error?: unknown }) => Promise<void>) => { mockTask = fn; },
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const { recorder, setActiveOwner, getActiveOwner, guardAccount, toFix } = require("../src/lib/gpsNative") as typeof import("../src/lib/gpsNative");
const { recKey } = require("../src/lib/gpsRecorder") as typeof import("../src/lib/gpsRecorder");
/* eslint-enable @typescript-eslint/no-require-imports */

const T0 = Date.now();
const location = (i: number) => ({ timestamp: T0 + i * 2000 + 0.4, coords: { latitude: 48.85 + i * 0.00009123456789, longitude: 2.3522198765432, altitude: Math.fround(100.2), altitudeAccuracy: Math.fround(1.3333334), accuracy: Math.fround(4.288), heading: 0, speed: 3 } });
const getItem = AsyncStorage.getItem as jest.Mock;
const stored = async (owner: string) => JSON.parse((await AsyncStorage.getItem(recKey(owner))) as string);

beforeEach(async () => {
  await AsyncStorage.clear();
  // D1: the recorder keeps the copy it last wrote; a cleared store is a new process for these tests.
  recorder.forget("owner-a");
  recorder.forget("owner-b");
  mockLocation.running = false;
  mockLocation.started = 0;
  mockLocation.stopped = 0;
});

test("the background task writes compact fixes under the account that started the recording", async () => {
  await setActiveOwner("owner-a");
  await recorder.start("owner-a", "running");
  await mockTask!({ data: { locations: [location(1), location(2)] } });
  const rec = await stored("owner-a");
  expect(rec.track.segs[0]).toEqual([
    { lat: 48.850091, lon: 2.35222, alt: 100.2, altAcc: 1.3, acc: 4.3, t: T0 + 2000 },
    { lat: 48.850182, lon: 2.35222, alt: 100.2, altAcc: 1.3, acc: 4.3, t: T0 + 4000 },
  ]);
  expect(toFix(location(1) as never)).toEqual(rec.track.segs[0][0]);
});

test("a recording the phone cannot read back is not an absent recording: nothing starts over it, nothing is overwritten", async () => {
  await setActiveOwner("owner-a");
  await recorder.start("owner-a", "running");
  await mockTask!({ data: { locations: [location(1), location(2), location(3)] } });
  const before = await AsyncStorage.getItem(recKey("owner-a"));
  const real = getItem.getMockImplementation()!;
  // What Android answers for a row larger than its read window, or for a store that is briefly unavailable.
  getItem.mockImplementation(async (key: string) => {
    if (key === recKey("owner-a")) throw new Error("Row too big to fit into CursorWindow");
    return real(key);
  });
  try {
    // D1: in the process that wrote it, the recorder answers with the copy it confirmed on the device (never « absent »)…
    expect((await recorder.load("owner-a"))?.track.segs[0]).toHaveLength(3);
    // …and a new process (the JS side restarted) has to read the device: the same guarantees as before apply.
    recorder.forget("owner-a");
    await expect(recorder.load("owner-a")).rejects.toThrow("CursorWindow");
    await expect(recorder.reconcile("owner-a")).rejects.toThrow("CursorWindow");
    await expect(recorder.start("owner-a", "cycling")).rejects.toThrow("CursorWindow");
    // The background batch is dropped without an unhandled failure, and without writing anything over the trace.
    await expect(mockTask!({ data: { locations: [location(4)] } })).resolves.toBeUndefined();
  } finally {
    getItem.mockImplementation(real);
  }
  expect(await AsyncStorage.getItem(recKey("owner-a"))).toBe(before);
  expect((await recorder.load("owner-a"))?.track.segs[0]).toHaveLength(3);
  expect(mockLocation.started).toBe(1);
});

test("a damaged recording is reported, never replaced by a fresh one", async () => {
  await AsyncStorage.setItem(recKey("owner-a"), "{\"v\":1,\"owner\":\"owner-a\",\"status\":\"recor");
  await expect(recorder.start("owner-a", "running")).rejects.toThrow();
  expect(await AsyncStorage.getItem(recKey("owner-a"))).toContain("recor");
  expect(mockLocation.started).toBe(0);
});

test("an account change stops the location service even when the previous recording cannot be read", async () => {
  await setActiveOwner("owner-a");
  await recorder.start("owner-a", "running");
  expect(mockLocation.running).toBe(true);
  const real = getItem.getMockImplementation()!;
  getItem.mockImplementation(async (key: string) => {
    if (key === recKey("owner-a")) throw new Error("store unavailable");
    return real(key);
  });
  try {
    await guardAccount("owner-b");
  } finally {
    getItem.mockImplementation(real);
  }
  expect(mockLocation.running).toBe(false);
  expect(await getActiveOwner()).toBeNull();
  // The trace of the first account is still there for its owner.
  expect((await stored("owner-a")).owner).toBe("owner-a");
});

test("an account change pauses a readable recording and leaves the same account alone", async () => {
  await setActiveOwner("owner-a");
  await recorder.start("owner-a", "running");
  await guardAccount("owner-a");
  expect(mockLocation.running).toBe(true);
  await guardAccount(null);
  expect(mockLocation.running).toBe(false);
  expect((await stored("owner-a")).status).toBe("paused");
  expect(await getActiveOwner()).toBeNull();
});

/* ---- V1.7.7 ---- */
/* eslint-disable @typescript-eslint/no-require-imports */
const Location = require("expo-location");
const { Vibration } = require("react-native");
const { toRaw, ALERT_STEP, ALERT_OFF } = require("../src/lib/gpsNative") as typeof import("../src/lib/gpsNative");
const { saveRouteOffline } = require("../src/lib/routeLibrary") as typeof import("../src/lib/routeLibrary");
const { GpsNav, GpsSession } = require("../src/core") as typeof import("../src/core");
/* eslint-enable @typescript-eslint/no-require-imports */

test("V1.7.7: updates are time-based (a standstill keeps delivering), still a user-started foreground service", async () => {
  await setActiveOwner("owner-a");
  await recorder.start("owner-a", "running");
  const [task, options] = (Location.startLocationUpdatesAsync as jest.Mock).mock.calls.at(-1)!;
  expect(task).toBe("titan-gps-recording");
  expect(options).toMatchObject({ timeInterval: 2000, distanceInterval: 0, pausesUpdatesAutomatically: false });
  expect(options.foregroundService.notificationTitle).toMatch(/TITAN enregistre/);
});

test("V1.7.7: the raw location feeds the heartbeat (speed, course, altitude) while the stored fix stays compact; a stored v1 recording is upgraded on read", async () => {
  expect(toRaw({ timestamp: T0, coords: { latitude: 48.85, longitude: 2.35, altitude: 35, altitudeAccuracy: 3, accuracy: 6, heading: 181.6, speed: 2.9 } } as never)).toEqual({ lat: 48.85, lon: 2.35, alt: 35, altAcc: 3, acc: 6, t: T0, spd: 2.9, hdg: 181.6 });
  await setActiveOwner("owner-a");
  await recorder.start("owner-a", "running");
  await mockTask!({ data: { locations: [location(1), { ...location(2), coords: { ...location(2).coords, heading: 90.4, accuracy: 55 } }] } });
  const rec = await stored("owner-a");
  expect(rec.v).toBe(2);
  expect(rec.track.segs[0]).toHaveLength(1); // the second position is too imprecise for the trace…
  expect(rec.live).toMatchObject({ t: T0 + 4000, acc: 55, spd: 3, hdg: 90 }); // …but it is the heartbeat of the signal
  expect(JSON.stringify(rec.track)).not.toContain("spd");
  await recorder.discard("owner-a");
  recorder.forget("owner-a"); // D1: a recording stored by an older version is found by a new process
  await AsyncStorage.setItem(recKey("owner-a"), JSON.stringify({ v: 1, owner: "owner-a", sport: "cycling", status: "paused", startedAt: T0, activeMs: 4000, runStart: null, newSegment: true, interrupted: false, track: { segs: [[toFix(location(0) as never), toFix(location(2) as never)]], rejected: 0 } }));
  const old = (await recorder.load("owner-a"))!;
  expect([old.v, old.stretches.length, old.track.segs[0]!.length]).toEqual([2, 1, 2]);
});

test("V1.7.7: a route kept on the phone is followed from the background task, and a change of step or a route left vibrates — nothing is spoken", async () => {
  const vibrate = jest.spyOn(Vibration, "vibrate").mockImplementation(() => {});
  const north = (i: number) => ({ lat: 48.85 + i * 0.00009, lon: 2.35222 });
  await saveRouteOffline("owner-a", "route-1", GpsNav.makeRoute([Array.from({ length: 200 }, (_, i) => north(i))], { name: "Canal" })!);
  await setActiveOwner("owner-a");
  await recorder.start("owner-a", "running", { follow: { id: "route-1", name: "Canal" }, plan: { steps: GpsSession.buildPlan({ warmup: { by: "distance", value: 100 }, work: { by: "manual" }, reps: 1 }), alerts: true } });
  // 16 positions along the route (10 m every 2 s): joined, and the 100 m warm-up ends.
  await mockTask!({ data: { locations: Array.from({ length: 16 }, (_, i) => location(i + 1)) } });
  let rec = await stored("owner-a");
  expect(rec.follow.state).toMatchObject({ joined: true, off: false });
  expect(rec.plan.cursor.index).toBe(1);
  expect(vibrate).toHaveBeenCalledTimes(1);
  expect(vibrate).toHaveBeenLastCalledWith(ALERT_STEP);
  // Then straight east, away from the line.
  const east = (k: number) => ({ timestamp: T0 + (16 + k) * 2000, coords: { ...location(16).coords, longitude: 2.3522198765432 + k * 0.00012 } });
  await mockTask!({ data: { locations: Array.from({ length: 12 }, (_, k) => east(k + 1)) } });
  rec = await stored("owner-a");
  expect(rec.follow.state.off).toBe(true);
  expect(vibrate).toHaveBeenCalledTimes(2);
  expect(vibrate).toHaveBeenLastCalledWith(ALERT_OFF);
  expect(JSON.stringify(rec)).not.toContain("Canal\",\"sport"); // the route is not copied into the recording
  vibrate.mockRestore();
});
