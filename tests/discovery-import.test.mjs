// B3 (REC-12, REC-27, MREC-08/10): sessions saved in discovery on this device join an account once, through the regular queue,
// with their own client_event_id; a double tap, a retry or a second account on the same device never queues them twice, archived
// or empty sessions are not offered, and a guest cannot import. js/app/data.js runs unchanged in a VM with a recording queue.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../js/app/data.js", import.meta.url), "utf8");
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function device({ user = "user-a", guestHistory = [] } = {}) {
  const store = Object.create(null, {
    removeItem: { value(key) { delete this[key]; } },
    setItem: { value(key, value) { this[key] = String(value); } },
    getItem: { value(key) { return Object.hasOwn(this, key) ? this[key] : null; } },
  });
  store.titan_guest_device_id_v1 = "guest_device-1";
  const queue = new Map();
  const window = {
    state: { user: { id: user } },
    addEventListener() {},
    dispatchEvent() {},
    TitanEffort: { isHistorical: () => false, levelRequirement: () => 500, totalForLevel: () => 0, rank: () => "", nextRank: () => "" },
    TitanAdventure: { snapshot: { owner: user, local: false, version: 2 } },
    TitanQueue: {
      async readHistory(id) { return id === "guest_device-1" ? structuredClone(guestHistory) : []; },
      async put(row) { await new Promise((r) => setTimeout(r, 1)); queue.set(row.key, row); },
      list: () => [...queue.values()],
    },
    async flushPendingTrainingLogs() {},
    async syncWithSupabase() {},
  };
  vm.runInNewContext(source, { window, localStorage: store, CustomEvent: class { constructor(t) { this.type = t; } }, structuredClone });
  return { window, store, queue, as(id) { window.state.user.id = id; window.TitanAdventure.snapshot.owner = id; } };
}

const sessions = [
  { id: "a", client_event_id: uuid(1), sport: "swimming", val: 1500, unit: "m", date: "2026-12-04T10:00:00Z", details: { duration: 45, serverReward: { xp: 9999 } } },
  { id: "b", client_event_id: uuid(2), sport: "running", val: 5, unit: "km", date: "2026-12-05T10:00:00Z", details: { duration: 30 } },
  { id: "c", client_event_id: uuid(3), sport: "running", val: 5, unit: "km", date: "2026-12-05T11:00:00Z", archived_at: "2026-12-06T00:00:00Z" },
  { id: "d", client_event_id: uuid(4), sport: "running", val: 0, unit: "km", date: "2026-12-05T12:00:00Z" },
];

test("discovery sessions are queued once with their own event id; nothing local is presented as a server reward", async () => {
  const { window, queue } = device({ guestHistory: sessions });
  assert.deepEqual((await window.TitanData.guestCandidates()).map((l) => l.id), ["a", "b"], "archived and empty sessions are not offered");
  assert.equal(await window.TitanData.importGuestSessions(), 2);
  assert.deepEqual([...queue.keys()].sort(), [`user-a:${uuid(1)}`, `user-a:${uuid(2)}`]);
  const swim = queue.get(`user-a:${uuid(1)}`);
  assert.equal(swim.ownerId, "user-a");
  assert.equal(swim.payload.details.client_event_id, uuid(1), "the server's idempotency key is the discovery event id");
  assert.equal(swim.payload.details.importedFromDiscovery, true);
  assert.equal(Object.hasOwn(swim.payload.details, "serverReward"), false, "a locally estimated reward is never sent as if confirmed");
  assert.equal(await window.TitanData.importGuestSessions(), 0, "a second import finds nothing left");
  assert.equal(queue.size, 2);
});

test("a double tap (two imports in flight) still leaves one queue row per session", async () => {
  const { window, queue } = device({ guestHistory: sessions });
  await Promise.all([window.TitanData.importGuestSessions(), window.TitanData.importGuestSessions()]);
  assert.equal(queue.size, 2, "same key, same row: the queue cannot hold a duplicate");
  assert.equal((await window.TitanData.guestCandidates()).length, 0);
});

test("a second account on the same device is not offered sessions already imported into the first", async () => {
  const d = device({ guestHistory: sessions });
  await d.window.TitanData.importGuestSessions();
  d.as("user-b");
  assert.equal((await d.window.TitanData.guestCandidates()).length, 0, "imported once, for one account only");
  assert.equal(await d.window.TitanData.importGuestSessions(), 0);
  assert.equal([...d.queue.values()].every((r) => r.ownerId === "user-a"), true, "nothing attributed to the second account");
});

test("a guest cannot import, and a session without a valid event id is skipped rather than invented", async () => {
  const g = device({ user: "guest_abc", guestHistory: sessions });
  await assert.rejects(g.window.TitanData.importGuestSessions(), /ACCOUNT_REQUIRED/);
  const d = device({ guestHistory: [{ id: "legacy", sport: "running", val: 3, unit: "km", date: "2026-12-05T10:00:00Z" }] });
  assert.equal(await d.window.TitanData.importGuestSessions(), 0, "the count announced is what joined the queue");
  assert.equal(d.queue.size, 0, "no client_event_id is made up for a session that never had one");
});
