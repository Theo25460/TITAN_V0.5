// E4.1 — DATA-03 (E2, P1): AsyncStorage on Android is a SQLite file capped at 6 MiB by default. A 10 000-session journal is about
// 18 MB of JSON, so the offline copy hit SQLITE_FULL (code 13) and the failure was ignored, which also left no room for drafts and
// the offline queue. Two parts: the cap is raised to 32 MiB at build time, and when a save still fails the recoverable copies of the
// journal (rebuilt from the server at the next refresh) are freed first, other accounts' copies before the current one; drafts, the
// queue and GPS data are never touched.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { readLogsCache, saveLogsCache } from "../src/data/logsCache";
import type { TrainingLog } from "../src/core/types";

const { applyGradleProperties, DB_SIZE_MB } = require("../plugins/with-async-storage-size");

const rows = (owner: string, n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `${owner}-${String(i).padStart(5, "0")}`, user_id: owner, sport: "running", date: "2026-12-01", val: 5 }) as unknown as TrainingLog);

// The Jest AsyncStorage mock is already a jest.fn: keep its own implementation and put it back after each test.
const multiSet = AsyncStorage.multiSet as unknown as jest.Mock;
const realMultiSet = multiSet.getMockImplementation()!;
beforeEach(async () => {
  multiSet.mockImplementation(realMultiSet);
  await AsyncStorage.clear();
});
afterAll(() => multiSet.mockImplementation(realMultiSet));

test("the Android build raises AsyncStorage's database cap to 32 MiB, once, replacing any older value", () => {
  expect(DB_SIZE_MB).toBe(32);
  const fresh = applyGradleProperties([{ type: "property", key: "android.useAndroidX", value: "true" }]);
  expect(fresh.filter((p: { key?: string }) => p.key === "AsyncStorage_db_size_in_MB")).toEqual([{ type: "property", key: "AsyncStorage_db_size_in_MB", value: "32" }]);
  const again = applyGradleProperties(applyGradleProperties([{ type: "property", key: "AsyncStorage_db_size_in_MB", value: "6" }]));
  expect(again).toEqual([{ type: "property", key: "AsyncStorage_db_size_in_MB", value: "32" }]);
  const src = require("fs").readFileSync(require("path").join(__dirname, "../app.config.ts"), "utf8");
  expect(src).toContain("./plugins/with-async-storage-size");
});

test("storage full: other accounts' journal copies are freed first, then the save is retried; drafts and queue stay", async () => {
  await saveLogsCache("other", rows("other", 300));
  await AsyncStorage.setItem("titan.queue.v1:me", "[1]");
  await AsyncStorage.setItem("titan.draft.v1:me", "{}");
  await AsyncStorage.setItem("titan.queue.v1:other", "[2]");
  let refusals = 1;
  multiSet.mockImplementation(async (pairs: [string, string][]) => {
    if (refusals-- > 0) throw new Error("database or disk is full (code 13 SQLITE_FULL)");
    return realMultiSet(pairs);
  });
  await saveLogsCache("me", rows("me", 200));
  expect((await readLogsCache("me"))?.logs).toHaveLength(200);
  expect(await readLogsCache("other")).toBeNull();
  const keys = await AsyncStorage.getAllKeys();
  expect(keys.filter((k) => k.startsWith("titan.logs.v1") && k.endsWith(":other"))).toEqual([]);
  expect(await AsyncStorage.getItem("titan.queue.v1:me")).toBe("[1]");
  expect(await AsyncStorage.getItem("titan.draft.v1:me")).toBe("{}");
  expect(await AsyncStorage.getItem("titan.queue.v1:other")).toBe("[2]");
});

test("storage still full: the account's own copy is dropped (never half-written) and the error is reported", async () => {
  await saveLogsCache("me", rows("me", 300));
  await AsyncStorage.setItem("titan.queue.v1:me", "[1]");
  multiSet.mockImplementation(async () => { throw new Error("database or disk is full (code 13 SQLITE_FULL)"); });
  const changed = rows("me", 300).map((r, i) => (i === 0 ? ({ ...r, val: 99 } as TrainingLog) : r));
  await expect(saveLogsCache("me", changed)).rejects.toThrow(/SQLITE_FULL/);
  expect(await readLogsCache("me")).toBeNull();
  const keys = await AsyncStorage.getAllKeys();
  expect(keys.filter((k) => k.startsWith("titan.logs.v1"))).toEqual([]);
  expect(await AsyncStorage.getItem("titan.queue.v1:me")).toBe("[1]");
});

test("an ordinary failure that is not a full disk frees nothing", async () => {
  await saveLogsCache("other", rows("other", 10));
  await saveLogsCache("me", rows("me", 10));
  multiSet.mockImplementation(async () => { throw new Error("bridge timeout"); });
  await expect(saveLogsCache("me", rows("me", 11))).rejects.toThrow(/bridge timeout/);
  expect((await readLogsCache("other"))?.logs).toHaveLength(10);
  expect((await readLogsCache("me"))?.logs).toHaveLength(10);
});
