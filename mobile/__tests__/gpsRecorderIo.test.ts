/* D1 — storage traffic of the GPS recorder. A batch of fixes used to read and parse the whole stored recording before writing it
   again; the recorder now keeps the copy it last wrote. Durability is unchanged (every batch is still written to the device).
   With D1_BENCH_OUT=<file> the 2 h / 4 h measurements are written as JSON (docs/v2/performance/raw/gps-recorder-io.json). */
import { writeFileSync } from "fs";
import { createRecorder, recKey, type Deps, type RawFix, type Recording, type RecordingV1 } from "../src/lib/gpsRecorder";

const T0 = Date.UTC(2026, 11, 8, 8, 0, 0);
// A synthetic outing: one fix every 2 s, moving ~3 m/s with small jitter (no real person, no real place).
const fixAt = (i: number): RawFix => ({ lat: 45.0 + i * 0.000027 + ((i * 7919) % 5) * 1e-7, lon: 6.0 + ((i * 104729) % 7) * 1e-7, alt: 1000 + (i % 50), altAcc: 4, acc: 5, t: T0 + i * 2000, spd: 3, hdg: 0 });

function harness() {
  const store = new Map<string, string>();
  const io = { reads: 0, readBytes: 0, writes: 0, writeBytes: 0, failNextWrite: false };
  let clock = T0;
  const deps: Deps = {
    read: async (k) => {
      io.reads++;
      const raw = store.get(k);
      if (!raw) return null;
      io.readBytes += raw.length;
      return JSON.parse(raw) as Recording | RecordingV1;
    },
    write: async (k, v) => {
      if (io.failNextWrite) { io.failNextWrite = false; throw new Error("DISK"); }
      io.writes++;
      if (v === null) { store.delete(k); return; }
      const raw = JSON.stringify(v);
      io.writeBytes += raw.length;
      store.set(k, raw);
    },
    startUpdates: async () => {},
    stopUpdates: async () => {},
    updatesRunning: async () => true,
    now: () => clock,
  };
  return { rec: createRecorder(deps), store, io, setClock: (t: number) => (clock = t) };
}

async function outing(batches: number, legacy: boolean) {
  const h = harness();
  await h.rec.start("u1", "running");
  const t0 = Date.now();
  for (let i = 0; i < batches; i++) {
    h.setClock(T0 + i * 2000 + 500);
    if (legacy) h.rec.forget("u1"); // what every batch did before D1: read the device again
    await h.rec.append("u1", [fixAt(i)]);
  }
  const ms = Date.now() - t0;
  const stored = JSON.parse(h.store.get(recKey("u1"))!) as Recording;
  return { batches, reads: h.io.reads, readMB: +(h.io.readBytes / 1e6).toFixed(2), writes: h.io.writes, writeMB: +(h.io.writeBytes / 1e6).toFixed(2), points: stored.track.segs.reduce((n, s) => n + s.length, 0), finalKB: +(h.store.get(recKey("u1"))!.length / 1e3).toFixed(1), cpuMs: ms, stored };
}

test("one batch per fix no longer re-reads the stored recording, and the stored trace is identical", async () => {
  const before = await outing(600, true);
  const after = await outing(600, false);
  expect(before.reads).toBe(601); // start + every batch
  expect(after.reads).toBe(1); // start only
  expect(after.writes).toBe(before.writes); // still one durable write per batch
  expect(after.stored).toEqual(before.stored); // same trace, same totals
});

test("a failed write forgets the copy: the next batch reads the device again and nothing is lost", async () => {
  const h = harness();
  await h.rec.start("u1", "running");
  await h.rec.append("u1", [fixAt(0)]);
  const readsBefore = h.io.reads;
  h.io.failNextWrite = true;
  await expect(h.rec.append("u1", [fixAt(1)])).rejects.toThrow("DISK");
  await h.rec.append("u1", [fixAt(2)]);
  expect(h.io.reads).toBe(readsBefore + 1);
  const stored = JSON.parse(h.store.get(recKey("u1"))!) as Recording;
  expect(stored.track.segs.flat().map((f) => f.t)).toEqual([fixAt(0).t, fixAt(2).t]);
});

test("forget (account erased) makes the next operation read the device, so an erased recording is not written back", async () => {
  const h = harness();
  await h.rec.start("u1", "running");
  await h.rec.append("u1", [fixAt(0)]);
  h.store.delete(recKey("u1")); // forgetAccountCache removed the key
  h.rec.forget("u1");
  expect(await h.rec.append("u1", [fixAt(1)])).toBeNull();
  expect(h.store.has(recKey("u1"))).toBe(false);
});

test("D1 benchmark: 2 h and 4 h outings (one fix every 2 s)", async () => {
  const rows = [];
  for (const [label, batches] of [["2h", 3600], ["4h", 7200]] as const) {
    const b = await outing(batches, true);
    const a = await outing(batches, false);
    expect(a.stored).toEqual(b.stored);
    const strip = ({ stored: _s, ...rest }: typeof a) => rest;
    rows.push({ outing: label, before: strip(b), after: strip(a) });
  }
  const out = process.env.D1_BENCH_OUT;
  if (out) writeFileSync(out, JSON.stringify({ tool: "jest (node), in-memory store counting bytes", sha: process.env.D1_SHA ?? null, date: new Date().toISOString(), rows }, null, 2));
  for (const r of rows) expect(r.after.readMB).toBeLessThan(r.before.readMB / 100);
}, 300_000);
