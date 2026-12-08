/* D1 — storage traffic of the GPS recording. A batch of fixes used to read and parse the whole stored recording before writing it
   again; the device store now writes a revision stamp with it and reads only the stamp while this process holds the same copy.
   Durability is unchanged (every batch is still written to the device). With D1_BENCH_OUT=<file> the 2 h / 4 h measurements are
   written as JSON (docs/v2/performance/raw/gps-recorder-io.json). */
import { writeFileSync } from "fs";
import { createRecorder, recKey, type Deps, type RawFix, type Recording, type RecordingV1 } from "../src/lib/gpsRecorder";
import { createRecordingStore, revKeyOf, type KeyValueStore } from "../src/lib/gpsStore";

const T0 = Date.UTC(2026, 11, 8, 8, 0, 0);
// A synthetic outing: one fix every 2 s, moving ~3 m/s with small jitter (no real person, no real place).
const fixAt = (i: number): RawFix => ({ lat: 45.0 + i * 0.000027 + ((i * 7919) % 5) * 1e-7, lon: 6.0 + ((i * 104729) % 7) * 1e-7, alt: 1000 + (i % 50), altAcc: 4, acc: 5, t: T0 + i * 2000, spd: 3, hdg: 0 });

/** A key-value store that counts what crosses it, like AsyncStorage would (strings in, strings out). */
function countingStore() {
  const data = new Map<string, string>();
  const io = { reads: 0, readBytes: 0, writes: 0, writeBytes: 0, failNextWrite: false };
  const kv: KeyValueStore & { setItem(k: string, v: string): Promise<void>; removeItem(k: string): Promise<void> } = {
    getItem: async (k) => { io.reads++; const v = data.get(k) ?? null; io.readBytes += v?.length ?? 0; return v; },
    setItem: async (k, v) => { io.writes++; io.writeBytes += v.length; data.set(k, v); },
    removeItem: async (k) => void data.delete(k),
    multiSet: async (pairs) => {
      if (io.failNextWrite) { io.failNextWrite = false; throw new Error("DISK"); }
      for (const [k, v] of pairs) { io.writes++; io.writeBytes += v.length; data.set(k, v); }
    },
    multiRemove: async (keys) => keys.forEach((k) => data.delete(k)),
  };
  return { kv, data, io };
}

function harness(mode: "before" | "after") {
  const { kv, data, io } = countingStore();
  let clock = T0;
  // « before »: exactly what gpsNative.ts did until D1 (getItem + JSON.parse, setItem of the whole recording).
  const legacy = {
    read: async (k: string) => { const raw = await kv.getItem(k); return raw ? (JSON.parse(raw) as Recording | RecordingV1) : null; },
    write: async (k: string, v: Recording | null) => (v === null ? kv.removeItem(k) : kv.setItem(k, JSON.stringify(v))),
  };
  const store = mode === "before" ? legacy : createRecordingStore(kv);
  const deps: Deps = { read: store.read, write: store.write, startUpdates: async () => {}, stopUpdates: async () => {}, updatesRunning: async () => true, now: () => clock };
  return { rec: createRecorder(deps), store, data, io, setClock: (t: number) => (clock = t) };
}

async function outing(batches: number, mode: "before" | "after") {
  const h = harness(mode);
  await h.rec.start("u1", "running");
  const t0 = Date.now();
  for (let i = 0; i < batches; i++) {
    h.setClock(T0 + i * 2000 + 500);
    await h.rec.append("u1", [fixAt(i)]);
  }
  const ms = Date.now() - t0;
  const stored = JSON.parse(h.data.get(recKey("u1"))!) as Recording;
  return { batches, reads: h.io.reads, readMB: +(h.io.readBytes / 1e6).toFixed(2), writes: h.io.writes, writeMB: +(h.io.writeBytes / 1e6).toFixed(2), points: stored.track.segs.reduce((n, s) => n + s.length, 0), finalKB: +(h.data.get(recKey("u1"))!.length / 1e3).toFixed(1), cpuMs: ms, stored };
}

test("a batch reads a few bytes of stamp instead of the whole recording, and the stored trace is identical", async () => {
  const before = await outing(600, "before");
  const after = await outing(600, "after");
  expect(before.readMB).toBeGreaterThan(10);
  expect(after.readMB).toBeLessThan(0.05);
  expect(after.stored).toEqual(before.stored); // same trace, same totals
});

test("a value changed on the device by someone else (other runtime, older version) is read again, never shadowed", async () => {
  const h = harness("after");
  await h.rec.start("u1", "running");
  await h.rec.append("u1", [fixAt(0)]);
  const other = JSON.parse(h.data.get(recKey("u1"))!) as Recording;
  h.data.set(recKey("u1"), JSON.stringify({ ...other, status: "paused" })); // written elsewhere, stamp left as it was…
  h.data.set(revKeyOf(recKey("u1")), "written-elsewhere"); // …or changed: here changed
  expect((await h.rec.load("u1"))?.status).toBe("paused");
  expect(await h.rec.append("u1", [fixAt(1)])).toMatchObject({ status: "paused" }); // ignored: not overwritten with « recording »
});

test("a failed write drops the copy: the next batch reads the device and nothing is lost", async () => {
  const h = harness("after");
  await h.rec.start("u1", "running");
  await h.rec.append("u1", [fixAt(0)]);
  h.io.failNextWrite = true;
  await expect(h.rec.append("u1", [fixAt(1)])).rejects.toThrow("DISK");
  await h.rec.append("u1", [fixAt(2)]);
  const stored = JSON.parse(h.data.get(recKey("u1"))!) as Recording;
  expect(stored.track.segs.flat().map((f) => f.t)).toEqual([fixAt(0).t, fixAt(2).t]);
});

test("keys removed from the device (account erased) are seen: an erased recording is not written back", async () => {
  const h = harness("after");
  await h.rec.start("u1", "running");
  await h.rec.append("u1", [fixAt(0)]);
  h.data.delete(recKey("u1"));
  h.data.delete(revKeyOf(recKey("u1")));
  expect(await h.rec.append("u1", [fixAt(1)])).toBeNull();
  expect(h.data.has(recKey("u1"))).toBe(false);
});

test("the stamp key follows the recording in forgetAccountCache (same prefix kept on sign-out, same owner suffix)", () => {
  expect(revKeyOf(recKey("abc"))).toBe("titan.gps.v1.rev:abc");
  expect(revKeyOf(recKey("abc")).startsWith("titan.gps.v1")).toBe(true);
  expect(revKeyOf(recKey("abc")).endsWith(":abc")).toBe(true);
});

test("D1 benchmark: 2 h and 4 h outings (one fix every 2 s)", async () => {
  const rows = [];
  for (const [label, batches] of [["2h", 3600], ["4h", 7200]] as const) {
    const b = await outing(batches, "before");
    const a = await outing(batches, "after");
    expect(a.stored).toEqual(b.stored);
    const strip = ({ stored: _s, ...rest }: typeof a) => rest;
    rows.push({ outing: label, before: strip(b), after: strip(a) });
  }
  const out = process.env.D1_BENCH_OUT;
  if (out) writeFileSync(out, JSON.stringify({ tool: "mobile/__tests__/gpsRecorderIo.test.ts — jest (node), counting in-memory key-value store; cpuMs is node on the CI/sandbox CPU, not a phone", sha: process.env.D1_SHA ?? null, date: new Date().toISOString(), rows }, null, 2));
  for (const r of rows) expect(r.after.readMB).toBeLessThan(r.before.readMB / 100);
}, 300_000);
