/* Local D1 contract checks. Real mobile TS modules with a deterministic, in-memory
   AsyncStorage adapter and injected I/O errors. Requires Node >= 24. No network. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { registerHooks } from "node:module";
import { randomUUID } from "node:crypto";

const disk = new Map();
let readFailure = () => false;
let writeFailure = () => false;
const storage = {
  async getItem(key) {
    if (readFailure(key)) throw Error("synthetic read interruption");
    return disk.get(key) ?? null;
  },
  async setItem(key, value) {
    if (writeFailure(key)) throw Error("synthetic write interruption");
    disk.set(key, value);
  },
  async multiSet(pairs) { for (const [key, value] of pairs) disk.set(key, value); },
  async multiGet(keys) { return keys.map(key => [key, disk.get(key) ?? null]); },
  async multiRemove(keys) { for (const key of keys) disk.delete(key); },
  async removeItem(key) { disk.delete(key); },
  async getAllKeys() { return [...disk.keys()]; }
};
globalThis.__dataAudit = { storage, randomUUID };
const stubs = new Map([
  ["@react-native-async-storage/async-storage", "export default globalThis.__dataAudit.storage;"],
  ["expo-crypto", "export const randomUUID = globalThis.__dataAudit.randomUUID;"],
  ["react", "export function useEffect(){} export function useSyncExternalStore(){}"],
  ["./auth", "export function useAuth(){ throw Error('unneeded UI hook'); }"]
]);
registerHooks({ resolve(specifier, ctx, next) {
  if (stubs.has(specifier)) return { url: "data:text/javascript," + encodeURIComponent(stubs.get(specifier)), shortCircuit: true };
  if (specifier === "../lib/storage" && ctx.parentURL?.endsWith("/data/drafts.ts"))
    return next(specifier + ".ts", ctx);
  return next(specifier, ctx);
} });
const mobile = new URL("../../../../../mobile/src/", import.meta.url);
const { saveLogsCache, readLogsCache } = await import(new URL("data/logsCache.ts", mobile));
const { forgetAccountCache, ownerKey } = await import(new URL("lib/storage.ts", mobile));
const { loadDrafts, saveDraft } = await import(new URL("data/drafts.ts", mobile));
const { createRecordingStore } = await import(new URL("lib/gpsStore.ts", mobile));
const { createRequire } = await import("node:module");
const ledger = createRequire(import.meta.url)(new URL("core/web/history-ledger.js", mobile).pathname);

function fixtures(owner, count) {
  return Array.from({ length: count }, (_, n) => ({
    id: String(n).padStart(6, "0"), user_id: owner, revision: 1,
    client_event_id: owner + "-" + n, date: new Date(Date.UTC(2024, 1, 29, 0, n)).toISOString(),
    archived_at: n % 10 === 9 ? "2026-01-01T00:00:00Z" : null,
    xp: n % 17, sport: "test", val: n / 10, unit: "km"
  }));
}

for (const n of [0, 1, 100, 1000, 10000]) {
  test("history round trip, account separation and pending deduplication / " + n, async () => {
    const owner = "volume-" + n;
    const rows = fixtures(owner, n);
    await saveLogsCache(owner, rows, { complete: true, count: n });
    const cached = await readLogsCache(owner);
    assert.deepEqual(cached.logs, rows);
    assert.equal(cached.coverage.count, n);
    assert.equal(await readLogsCache("unrelated-" + owner), null);
    const { logs, archived } = ledger.split(cached.logs, rows.map(row => ({ ...row, xp: 0, syncStatus: "pending" })));
    assert.equal(archived.length, Math.floor(n / 10));
    assert.equal(logs.length, n - Math.floor(n / 10));
    assert.equal([...logs, ...archived].reduce((sum, r) => sum + r.xp, 0),
      rows.reduce((sum, r) => sum + r.xp, 0));
    await forgetAccountCache(owner, { keepQueue: false });
    assert.equal(await readLogsCache(owner), null);
  });
}

test("a failed cache rewrite cannot be read as a complete mixed generation", async () => {
  const owner = "interrupted-cache";
  const original = fixtures(owner, 151);
  await saveLogsCache(owner, original, { complete: true, count: original.length });
  const next = original.slice(1);
  writeFailure = key => key === "titan.logs.v1:" + owner;
  try {
    await assert.rejects(saveLogsCache(owner, next, { complete: true, count: next.length }));
  } finally { writeFailure = () => false; }
  const recovered = await readLogsCache(owner);
  if (!recovered?.coverage?.complete) return;
  const ids = recovered.logs.map(row => row.id);
  assert.equal(new Set(ids).size, ids.length, "cache labelled complete contains duplicate session ids");
  assert.ok([original, next].some(generation => generation.length === ids.length &&
    generation.every((row, i) => row.id === ids[i])), "complete cache must match a committed generation");
});

test("an unreadable pinned GPS draft stays on disk", async () => {
  const owner = "gps-draft";
  const key = ownerKey("draft", owner);
  const old = JSON.stringify({ draft: { gpsRouteId: "old-route", sport: "bike" },
    id: "pinned", updatedAt: 1 });
  disk.set(key, old);
  readFailure = lookup => lookup === key;
  try {
    try { await loadDrafts(owner); } catch { /* a retryable load failure is acceptable */ }
    try { await saveDraft(owner, { sport: "swim" }); } catch { /* a retryable save failure is acceptable */ }
  } finally { readFailure = () => false; }
  assert.equal(disk.get(key), old, "manual entry overwrote a recorded GPS draft after a transient read failure");
});

test("GPS persisted between independent current-version runtimes", async () => {
  const key = "titan.gps.v1:gps-test";
  const first = createRecordingStore(storage, randomUUID);
  const second = createRecordingStore(storage, randomUUID);
  const before = { v: 2, owner: "gps-test", status: "recording" };
  const after = { ...before, status: "ended" };
  await first.write(key, before);
  await second.write(key, after);
  assert.deepEqual(await first.read(key), after);
  await second.write(key, null);
  assert.equal(await first.read(key), null);
});
