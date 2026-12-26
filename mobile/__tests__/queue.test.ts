/* Offline queue: durable before sending, idempotent retries, account isolation, no silent loss. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { TrainingPayload } from "../src/core/types";
import { pendingLinks } from "../src/lib/routeSync";

const mockSubmit = jest.fn();
let mockSessionOwner: string | null = "owner-a";
jest.mock("../src/data/api", () => ({
  submitSession: (owner: string, p: unknown) => mockSubmit(owner, p),
  assertOwner: async (owner: string) => {
    if (mockSessionOwner !== owner) throw Object.assign(new Error("AUTH_REQUIRED"), { code: "AUTH_REQUIRED" });
    return { user: { id: owner } };
  },
}));
jest.mock("../src/lib/supabase", () => ({ supabase: {} }));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const queue = require("../src/data/queue") as typeof import("../src/data/queue");

const payload = (id: string): TrainingPayload => ({ sport: "running", category: "cardio", val: 5, unit: "km", date: "2026-10-20T10:00:00.000Z", details: { client_event_id: id, schemaVersion: 2 } });
const receipt = (id: string) => ({ log_id: id, xp: 300, credits: 30, credits_after: 530, xp_after: 300, level_after: 2, level_bonus: 0, leveled_up: 0, requested_xp: 300, requested_credits: 30, weekly_xp_remaining: 9300, weekly_credits_remaining: 900, server_version: "sport-effort-v300" });

beforeEach(async () => {
  await AsyncStorage.clear();
  mockSubmit.mockReset();
  mockSessionOwner = "owner-a";
  await queue.loadQueue("owner-a");
});

test("a session is stored on the device before sending, and survives a restart", async () => {
  await queue.enqueue("owner-a", payload("e1"));
  expect(JSON.parse((await AsyncStorage.getItem("titan.queue.v1:owner-a"))!)).toHaveLength(1);
  await queue.loadQueue(null);
  await queue.loadQueue("owner-a");
  expect(queue.queueSnapshot().items.map((i) => i.payload.details.client_event_id)).toEqual(["e1"]);
});

test("successful send removes the session and returns the server receipt", async () => {
  mockSubmit.mockResolvedValue(receipt("srv-1"));
  await queue.enqueue("owner-a", payload("e1"));
  const r = await queue.flushQueue("owner-a");
  expect(r.sent).toBe(1);
  expect(r.receipts.e1.xp).toBe(300);
  expect(queue.queueSnapshot().items).toHaveLength(0);
  // The exact frozen payload is what the server receives (idempotent receipt per client_event_id).
  expect(mockSubmit).toHaveBeenCalledWith("owner-a", payload("e1"));
});

test("network failure keeps the session pending and stops the run", async () => {
  mockSubmit.mockRejectedValue(new TypeError("Network request failed"));
  await queue.enqueue("owner-a", payload("e1"));
  await queue.enqueue("owner-a", payload("e2"));
  const r = await queue.flushQueue("owner-a");
  expect(r).toMatchObject({ sent: 0, offline: true, remaining: 2 });
  expect(mockSubmit).toHaveBeenCalledTimes(1);
  expect(queue.queueSnapshot().items.every((i) => i.status === "pending")).toBe(true);
});

test("a validation refusal is kept with its reason, the others continue", async () => {
  mockSubmit.mockRejectedValueOnce(Object.assign(new Error("TRAINING_VALUE_OUT_OF_RANGE"), { code: "22023" })).mockResolvedValueOnce(receipt("srv-2"));
  await queue.enqueue("owner-a", payload("bad"));
  await queue.enqueue("owner-a", payload("good"));
  const r = await queue.flushQueue("owner-a");
  expect(r.sent).toBe(1);
  const [kept] = queue.queueSnapshot().items;
  expect(kept.payload.details.client_event_id).toBe("bad");
  expect(kept.status).toBe("error");
  expect(kept.reason).toMatch(/hors des limites/);
});

test("another account's session is never sent", async () => {
  await queue.enqueue("owner-a", payload("e1"));
  mockSessionOwner = "owner-b";
  const r = await queue.flushQueue("owner-a");
  expect(r.sent).toBe(0);
  expect(mockSubmit).not.toHaveBeenCalled();
  await queue.loadQueue("owner-b");
  expect(queue.queueSnapshot().items).toHaveLength(0);
});

test("switching accounts lets the new account send without sharing the previous receipt", async () => {
  let releaseOld!: (value: ReturnType<typeof receipt>) => void;
  mockSubmit.mockImplementationOnce(() => new Promise((resolve) => { releaseOld = resolve; }));
  mockSubmit.mockResolvedValueOnce(receipt("server-b"));
  await queue.enqueue("owner-a", payload("event-a"));
  const old = queue.flushQueue("owner-a");
  await Promise.resolve();
  await Promise.resolve();
  mockSessionOwner = "owner-b";
  await queue.loadQueue("owner-b");
  await queue.enqueue("owner-b", payload("event-b"));
  const next = queue.flushQueue("owner-b");
  releaseOld(receipt("server-a"));
  expect((await old).receipts).toEqual({ "event-a": receipt("server-a") });
  expect((await next).receipts).toEqual({ "event-b": receipt("server-b") });
  expect(queue.queueSnapshot()).toMatchObject({ owner: "owner-b", items: [], sending: false });
});

test("a save queued during a send is included in the shared flush result", async () => {
  let releaseFirst!: (value: ReturnType<typeof receipt>) => void;
  mockSubmit.mockImplementationOnce(() => new Promise((resolve) => { releaseFirst = resolve; }));
  mockSubmit.mockResolvedValueOnce(receipt("server-2"));
  await queue.enqueue("owner-a", payload("event-1"));
  const first = queue.flushQueue("owner-a");
  await Promise.resolve();
  await Promise.resolve();
  await queue.enqueue("owner-a", payload("event-2"));
  const second = queue.flushQueue("owner-a");
  releaseFirst(receipt("server-1"));
  expect(second).toBe(first);
  expect(await second).toMatchObject({ sent: 2, remaining: 0, receipts: { "event-1": receipt("server-1"), "event-2": receipt("server-2") } });
});

test("only the session carrying a GPS route id queues an association, even after a restart", async () => {
  await queue.enqueue("owner-a", payload("manual-event"));
  await queue.enqueue("owner-a", payload("gps-event"), "gps-explicit-route");
  await queue.loadQueue(null);
  await queue.loadQueue("owner-a");
  mockSubmit.mockResolvedValueOnce(receipt("manual")).mockResolvedValueOnce(receipt("gps"));
  expect((await queue.flushQueue("owner-a")).sent).toBe(2);
  expect(await pendingLinks("owner-a")).toEqual([{ clientRouteId: "gps-explicit-route", eventId: "gps-event", attempts: 0 }]);
});

test("provisional journal entries hide sessions already confirmed", () => {
  const items = [{ key: "a:e1", ownerId: "a", payload: payload("e1"), status: "pending" as const, queuedAt: "2026-10-20T10:00:00Z", attempts: 0 }];
  expect(queue.provisionalLogs(items, new Set(["e1"]))).toHaveLength(0);
  expect(queue.provisionalLogs(items, new Set())[0]).toMatchObject({ id: "e1", syncStatus: "pending", xp: 0 });
});

test("a delayed account load cannot put the previous account's sessions in the new queue", async () => {
  await queue.enqueue("owner-a", payload("private-a"));
  const original = (AsyncStorage.getItem as jest.Mock).getMockImplementation()!;
  let release!: (value: string | null) => void;
  const saved = await AsyncStorage.getItem("titan.queue.v1:owner-a");
  (AsyncStorage.getItem as jest.Mock).mockImplementationOnce(() => new Promise<string | null>((r) => { release = r; }));
  const old = queue.loadQueue("owner-a");
  await Promise.resolve();
  const next = queue.loadQueue("owner-b");
  release(saved);
  await Promise.all([old, next]);
  expect(queue.queueSnapshot()).toMatchObject({ owner: "owner-b", items: [] });
  await queue.enqueue("owner-b", payload("new-b"));
  expect(JSON.parse((await AsyncStorage.getItem("titan.queue.v1:owner-b"))!).map((i: { ownerId: string }) => i.ownerId)).toEqual(["owner-b"]);
  (AsyncStorage.getItem as jest.Mock).mockImplementation(original);
});

test("a failed queue load cannot let a new save overwrite the unread sessions", async () => {
  await queue.enqueue("owner-a", payload("keep-a"));
  await queue.loadQueue(null);
  (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error("disk-unavailable"));
  await expect(queue.loadQueue("owner-a")).rejects.toThrow("disk-unavailable");
  await expect(queue.enqueue("owner-a", payload("new-a"))).rejects.toThrow();
  expect(JSON.parse((await AsyncStorage.getItem("titan.queue.v1:owner-a"))!).map((i: { payload: TrainingPayload }) => i.payload.details.client_event_id)).toEqual(["keep-a"]);
});

/* F4 (audit 05, mission R6): a fault of the server never freezes sessions as « refused », and one session in error never blocks the next
   ones. The website replays the same table on its own files (tests/file-attente.test.mjs); the rule is shared (TitanTraining.sendFailure). */
const FAULTS: [string, () => Error & { code?: string; status?: number }, number][] = [
  ["offline", () => new TypeError("Network request failed"), 1],
  ["service down, 503", () => Object.assign(new Error("upstream unavailable"), { status: 503 }), 1],
  ["expired token", () => Object.assign(new Error("JWT expired"), { code: "PGRST301", status: 401 }), 1],
  ["missing function, PGRST202", () => Object.assign(new Error("Could not find the function public.titan_submit_training_session in the schema cache"), { code: "PGRST202", status: 404 }), 1],
  ["right removed, 42501", () => Object.assign(new Error("permission denied for function titan_submit_training_session"), { code: "42501", status: 403 }), 3],
  ["unknown error, P0001", () => Object.assign(new Error("something new"), { code: "P0001", status: 400 }), 3],
  ["internal error, 500", () => Object.assign(new Error("TRAINING_REJECTED while reading a broken index"), { code: "XX000", status: 500 }), 3],
];
test.each(FAULTS)("%s: the three sessions wait, then leave by themselves once it is repaired", async (_name, fault, tries) => {
  for (const id of ["e1", "e2", "e3"]) await queue.enqueue("owner-a", payload(id));
  mockSubmit.mockImplementation(async () => { throw fault(); });
  expect((await queue.flushQueue("owner-a")).sent).toBe(0);
  // A fault that concerns everyone stops the pass; the others let the next session try.
  expect(mockSubmit).toHaveBeenCalledTimes(tries);
  await queue.flushQueue("owner-a");
  expect(queue.queueSnapshot().items.map((i) => i.status)).toEqual(["pending", "pending", "pending"]);
  mockSubmit.mockImplementation(async (_o: string, p: TrainingPayload) => receipt(p.details.client_event_id!));
  expect(await queue.flushQueue("owner-a")).toMatchObject({ sent: 3, remaining: 0 });
});

test("one session in error 500 no longer blocks the two healthy ones, and leaves after the repair", async () => {
  for (const id of ["e1", "e2", "e3"]) await queue.enqueue("owner-a", payload(id));
  mockSubmit.mockImplementation(async (_o: string, p: TrainingPayload) => {
    if (p.details.client_event_id === "e1") throw Object.assign(new Error("internal error"), { code: "XX000", status: 500 });
    return receipt(p.details.client_event_id!);
  });
  expect(await queue.flushQueue("owner-a")).toMatchObject({ sent: 2, remaining: 1, offline: false });
  expect(queue.queueSnapshot().items[0]).toMatchObject({ status: "pending", attempts: 1 });
  mockSubmit.mockImplementation(async (_o: string, p: TrainingPayload) => receipt(p.details.client_event_id!));
  expect((await queue.flushQueue("owner-a")).sent).toBe(1);
});

test("a lost answer: the second send carries the same event id", async () => {
  await queue.enqueue("owner-a", payload("e1"));
  mockSubmit.mockRejectedValueOnce(new TypeError("Network request failed")).mockResolvedValueOnce(receipt("srv-1"));
  await queue.flushQueue("owner-a");
  expect((await queue.flushQueue("owner-a")).sent).toBe(1);
  expect(mockSubmit.mock.calls.map(([, p]) => p.details.client_event_id)).toEqual(["e1", "e1"]);
});

test.each([["23514", "TRAINING_REJECTED"], ["22023", "TRAINING_DATE_OUT_OF_RANGE"], ["23505", "EVENT_CONTENT_CONFLICT"], ["42501", "ACCOUNT_SUSPENDED"], ["42501", "PROFILE_UNAVAILABLE"], ["22023", "Valeur invalide"]])(
  "a refusal the server names stays final (%s %s)", async (code, message) => {
    await queue.enqueue("owner-a", payload("e1"));
    await queue.enqueue("owner-a", payload("e2"));
    mockSubmit.mockRejectedValueOnce(Object.assign(new Error(message), { code, status: 400 })).mockResolvedValue(receipt("srv"));
    expect((await queue.flushQueue("owner-a")).sent).toBe(1);
    expect(queue.queueSnapshot().items).toMatchObject([{ status: "error" }]);
    expect(queue.queueSnapshot().items[0].reason).toBeTruthy();
    expect((await queue.flushQueue("owner-a")).sent).toBe(0);
  });

test("a session frozen by an older version leaves again; a real refusal of the same time stays", async () => {
  const old = (id: string, code: string) => ({ key: `owner-a:${id}`, ownerId: "owner-a", payload: payload(id), status: "error", code, reason: "x", queuedAt: "2026-12-20T10:00:00Z", attempts: 1 });
  await AsyncStorage.setItem("titan.queue.v1:owner-a", JSON.stringify([old("e1", "42501"), old("e2", "UNAVAILABLE"), old("e3", "TRAINING_REJECTED")]));
  await queue.loadQueue("owner-a");
  mockSubmit.mockImplementation(async (_o: string, p: TrainingPayload) => receipt(p.details.client_event_id!));
  expect((await queue.flushQueue("owner-a")).sent).toBe(2);
  expect(queue.queueSnapshot().items.map((i) => i.payload.details.client_event_id)).toEqual(["e3"]);
});
