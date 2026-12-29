/* D3 (L5): the adventure starts by itself, once, before the first session is sent or when the Aventure tab opens. A start that fails or
   never answers holds no session back. Every call of the phone is counted here, in its order. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient } from "@tanstack/react-query";
import type { TrainingPayload } from "../src/core/types";

const mockCalls: string[] = [];
let mockSessionOwner = "a";
type Mode = "ok" | "refused" | "silent" | "elsewhere";
const mockServer = { chapter: 0, level: 1, xp: 0, start: "ok" as Mode, readFails: false, submitFails: false };
const mockSnapshot = (owner: string) => ({ version: 4, owner, revision: 1, level: mockServer.level, xp: mockServer.xp, selected_world: "aube", rewards: [], campaigns: [{ id: "aube", tier: "free", chapter: mockServer.chapter, evidence: { days: 0, effort: 0, source_ids: [] } }] });
jest.mock("../src/data/api", () => ({
  ...jest.requireActual("../src/data/api"),
  assertOwner: async (owner: string) => { if (owner !== mockSessionOwner) throw Object.assign(new Error("AUTH_REQUIRED"), { code: "AUTH_REQUIRED" }); return { user: { id: owner } }; },
  fetchAdventure: async (owner: string) => { mockCalls.push("read"); if (mockServer.readFails) throw new TypeError("Network request failed"); return mockSnapshot(owner); },
  adventureAction: async (s: { owner: string }, action: string, p: { world: string; route: string }) => {
    mockCalls.push(`${action} ${p.world} ${p.route}`);
    if (mockServer.start === "silent") return new Promise(() => {});
    if (mockServer.start === "elsewhere") { mockServer.chapter = 1; throw new Error("ADVENTURE_CONFLICT"); }
    if (mockServer.start === "refused") throw new TypeError("Network request failed");
    mockServer.chapter = 1;
    return mockSnapshot(s.owner);
  },
  submitSession: async (_owner: string, p: TrainingPayload) => { mockCalls.push(`session ${p.details.client_event_id}`); if (mockServer.submitFails) throw new TypeError("Network request failed"); return { log_id: p.details.client_event_id, xp: 50, credits: 5 }; },
}));
/** N6: a server that does not know the Atlas yet. */
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: mockSessionOwner }, access_token: "t" } } }) }, rpc: () => ({ setHeader: async () => ({ data: null, error: { code: "PGRST202", message: "Could not find the function" } }) }) } }));

/* eslint-disable @typescript-eslint/no-require-imports */
const queue = require("../src/data/queue") as typeof import("../src/data/queue");
const { syncNow, adventureQuery, keys } = require("../src/data/hooks") as typeof import("../src/data/hooks");
const { atOpening, beforeFirstSend, WAIT_MS } = require("../src/data/depart") as typeof import("../src/data/depart");
const atlas = require("../src/data/atlas") as typeof import("../src/data/atlas"), { flagsKey } = require("../src/data/flags") as typeof import("../src/data/flags"), { queryClient } = require("../src/data/queryClient") as typeof import("../src/data/queryClient");
/* eslint-enable @typescript-eslint/no-require-imports */

const payload = (id: string): TrainingPayload => ({ sport: "running", category: "cardio", val: 5, unit: "km", date: new Date().toISOString(), details: { client_event_id: id, schemaVersion: 2 } });
const log = { id: "old", sport: "running", date: "2026-01-02T10:00:00Z" };
let qc: QueryClient;
const save = async (id: string) => { await queue.enqueue("a", payload(id)); return syncNow(qc, "a"); };
const mark = async () => JSON.parse((await AsyncStorage.getItem("titan.depart.v1:a")) ?? "null")?.state ?? null;

beforeEach(async () => {
  await AsyncStorage.clear();
  mockCalls.length = 0;
  mockSessionOwner = "a";
  Object.assign(mockServer, { chapter: 0, level: 1, xp: 0, start: "ok", readFails: false, submitFails: false });
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await queue.loadQueue("a");
});
afterEach(() => { jest.useRealTimers(); qc.clear(); });

test("a new account: read, start, then the session, in that order; afterwards a session leaves alone", async () => {
  await save("s1");
  expect(mockCalls).toEqual(["read", "start aube rhythm", "session s1"]);
  expect(qc.getQueryData<{ campaigns: { chapter: number }[] }>(keys.adventure("a"))?.campaigns[0].chapter).toBe(1);
  expect(await mark()).toBe("done");
  mockCalls.length = 0;
  await save("s2");
  expect(mockCalls).toEqual(["session s2"]);
});

test("nothing waits in the queue: no reading, no start", async () => {
  await syncNow(qc, "a");
  expect(mockCalls).toEqual([]);
});

test("a refused start: the session leaves anyway, once; the start is made again at the next send", async () => {
  mockServer.start = "refused";
  const r = await save("s1");
  expect(r.sent).toBe(1);
  expect(mockCalls.filter((c) => c.startsWith("session"))).toEqual(["session s1"]);
  expect(await mark()).toBe("again");
  mockCalls.length = 0;
  mockServer.start = "ok";
  // The history is now known: the noted start is still owed.
  qc.setQueryData(keys.logs("a"), [log]);
  await save("s2");
  expect(mockCalls).toEqual(expect.arrayContaining(["start aube rhythm", "session s2"]));
  expect(mockCalls.indexOf("start aube rhythm")).toBeLessThan(mockCalls.indexOf("session s2"));
  expect(await mark()).toBe("done");
});

test("a refused start is one reading and one start: nothing is read again to learn the same thing", async () => {
  mockServer.start = "refused";
  expect(await atOpening(qc, "a", adventureQuery("a"))).toBe("failed");
  expect(mockCalls).toEqual(["read", "start aube rhythm"]);
});

test("a start that never answers: the session leaves after six seconds, once, and is not sent again", async () => {
  mockServer.start = "silent";
  await queue.enqueue("a", payload("s1"));
  jest.useFakeTimers();
  const sent = syncNow(qc, "a");
  await jest.advanceTimersByTimeAsync(WAIT_MS - 100);
  expect(mockCalls).toEqual(["read", "start aube rhythm"]);
  await jest.advanceTimersByTimeAsync(200);
  expect((await sent).sent).toBe(1);
  expect(mockCalls).toEqual(["read", "start aube rhythm", "session s1"]);
  jest.useRealTimers();
  // The next send does not wait for the same silent call: it asks again.
  mockCalls.length = 0;
  mockServer.start = "ok";
  await save("s2");
  expect(mockCalls.filter((c) => c !== "read")).toEqual(["start aube rhythm", "session s2"]);
});

test("a server that cannot be read: the session is still tried, the start is owed", async () => {
  mockServer.readFails = true;
  await save("s1");
  expect(mockCalls).toEqual(["read", "session s1"]);
  expect(await mark()).toBe("again");
});

test("started at the same moment on another device: said by the next reading, never asked twice", async () => {
  mockServer.start = "elsewhere";
  await save("s1");
  expect(mockCalls).toEqual(["read", "start aube rhythm", "read", "session s1"]);
  expect(await mark()).toBe("done");
});

test("an account with a history whose adventure never opened: nothing at the send, the start when the tab opens", async () => {
  qc.setQueryData(keys.logs("a"), [log]);
  await save("s1");
  expect(mockCalls).toEqual(["session s1"]);
  mockCalls.length = 0;
  expect(await atOpening(qc, "a", adventureQuery("a"))).toBe("started");
  expect(mockCalls).toEqual(["read", "start aube rhythm"]);
});

test("the same account on a new phone, before its history is read: the level says it, no start at the send", async () => {
  Object.assign(mockServer, { level: 6, xp: 4000 });
  await save("s1");
  expect(mockCalls).toEqual(["read", "session s1"]);
});

test("an adventure already under way: no start, neither at the send nor at the opening", async () => {
  mockServer.chapter = 3;
  await save("s1");
  expect(mockCalls).toEqual(["read", "session s1"]);
  mockCalls.length = 0;
  qc.setQueryData(keys.adventure("a"), mockSnapshot("a"));
  expect(await atOpening(qc, "a", adventureQuery("a"))).toBe("already");
  expect(mockCalls).toEqual([]);
});

test("the account changes while the snapshot is read: no start for anyone", async () => {
  await queue.enqueue("a", payload("s1"));
  const sent = syncNow(qc, "a");
  mockSessionOwner = "b";
  await queue.loadQueue("b");
  await sent;
  expect(mockCalls.filter((c) => c.startsWith("start"))).toEqual([]);
  expect(mockCalls.filter((c) => c.startsWith("session"))).toEqual([]);
});

test("the tab and the send at the same time: one start", async () => {
  await queue.enqueue("a", payload("s1"));
  await Promise.all([atOpening(qc, "a", adventureQuery("a")), syncNow(qc, "a")]);
  expect(mockCalls.filter((c) => c.startsWith("start"))).toHaveLength(1);
  expect(mockCalls.filter((c) => c.startsWith("session"))).toHaveLength(1);
});

test("two sends at the same time share one start, and no session leaves twice", async () => {
  await queue.enqueue("a", payload("s1"));
  const both = [syncNow(qc, "a"), syncNow(qc, "a")];
  await queue.enqueue("a", payload("s2"));
  await Promise.all([...both, syncNow(qc, "a")]);
  expect(mockCalls).toEqual(["read", "start aube rhythm", "session s1", "session s2"]);
  expect(queue.queueSnapshot().items).toEqual([]);
});

test("a start that breaks in any way never reaches the caller: the send answers as the queue alone does", async () => {
  await queue.enqueue("a", payload("s1"));
  const getItem = AsyncStorage.getItem as jest.Mock, real = getItem.getMockImplementation()!;
  getItem.mockImplementation(async () => { throw new Error("STORAGE"); });
  const broken = { get queryKey(): never { throw new Error("BROKEN"); } } as unknown as Parameters<typeof beforeFirstSend>[2];
  await expect(beforeFirstSend(qc, "a", broken, false)).resolves.toBe("failed");
  getItem.mockImplementation(real);
  expect(await syncNow(qc, "a")).toEqual({ sent: 1, remaining: 0, receipts: { s1: { log_id: "s1", xp: 50, credits: 5 } }, offline: false });
  mockServer.submitFails = true;
  await queue.enqueue("a", payload("s2"));
  expect(await syncNow(qc, "a")).toEqual({ sent: 0, remaining: 1, receipts: {}, offline: true });
});

test("a queue that cannot be written: the send is rejected with the same error as before", async () => {
  await queue.enqueue("a", payload("s1"));
  const setItem = AsyncStorage.setItem as jest.Mock, real = setItem.getMockImplementation()!;
  setItem.mockImplementation((key: string, value: string) => (key.startsWith("titan.queue") ? Promise.reject(new Error("DISK_FULL")) : real(key, value)));
  await expect(queue.flushQueue("a")).rejects.toThrow("DISK_FULL");
  await expect(syncNow(qc, "a")).rejects.toThrow("DISK_FULL");
  setItem.mockImplementation(real);
});

test("the account changes during the six seconds: nothing leaves for the first one, its session waits for it", async () => {
  mockServer.start = "silent";
  await queue.enqueue("a", payload("s1"));
  jest.useFakeTimers();
  const sent = syncNow(qc, "a");
  await jest.advanceTimersByTimeAsync(WAIT_MS / 2);
  mockSessionOwner = "b";
  await queue.loadQueue("b");
  await jest.advanceTimersByTimeAsync(WAIT_MS);
  expect((await sent).sent).toBe(0);
  expect(mockCalls).toEqual(["read", "start aube rhythm"]);
  mockSessionOwner = "a";
  await queue.loadQueue("a");
  expect(queue.queueSnapshot().items.map((i) => i.payload.details.client_event_id)).toEqual(["s1"]);
});

test("with the village open the old Adventure no longer starts, and nothing is noted as done", async () => {
  queryClient.setQueryData(flagsKey("a"), { flags: { "screens.village": true, "screens.atlas": true } });
  try {
    await save("s1");
    expect(await atOpening(qc, "a", adventureQuery("a"))).toBe("village");
    expect(mockCalls).toEqual(["session s1"]);
    expect(await mark()).toBeNull();
  } finally { queryClient.removeQueries({ queryKey: flagsKey("a") }); }
});

test("N6: with the Atlas open the old Adventure no longer starts, neither at the send nor at the opening", async () => {
  queryClient.setQueryData(flagsKey("a"), { flags: { "screens.atlas": true } });
  try {
    await save("s1");
    expect(mockCalls).toEqual(["session s1"]);
    expect(await atOpening(qc, "a", adventureQuery("a"))).toBe("atlas");
    expect(mockCalls).toEqual(["session s1"]);
    // Nothing is noted as done: a server that does not have the Atlas yet gives the old start back.
    expect(await mark()).toBeNull();
    await atlas.relireAtlas("a");
    expect(await atOpening(qc, "a", adventureQuery("a"))).toBe("started");
    expect(mockCalls).toEqual(["session s1", "read", "start aube rhythm"]);
  } finally { queryClient.removeQueries({ queryKey: flagsKey("a") }); atlas.oublierAtlasPourLesEssais(); }
});
