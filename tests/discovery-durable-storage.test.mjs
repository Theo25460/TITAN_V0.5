// Audit 05, point 8: without an account the sessions exist in this browser only, and a browser may erase them (Safari after seven days
// without a visit). Once a first one is written, the site asks for durable storage; an answer that never comes never holds the save.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { IDBFactory } from "fake-indexeddb";

const source = readFileSync(new URL("../js/training-store.js", import.meta.url), "utf8");
const { TEXTES } = createRequire(import.meta.url)("../js/textes/fr.js");
const log = { id: "one", client_event_id: "one", val: 5, syncStatus: "local" };
const tick = () => new Promise((r) => setTimeout(r, 5));

function device({ id = "guest_test", storage } = {}) {
  const indexedDB = new IDBFactory();
  const window = { state: { user: { id } }, indexedDB, dispatchEvent() {} };
  vm.runInNewContext(source, { window, indexedDB, CustomEvent, crypto, structuredClone, navigator: { storage },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, sessionStorage: { clear() {} } });
  return window.TitanQueue;
}
function browser({ granted = false, answer = true } = {}) {
  const calls = [];
  return { calls, persisted: async () => { calls.push("persisted"); return granted; }, persist: async () => { calls.push("persist"); granted = answer; return answer; } };
}

test("the first discovery session asks for durable storage, once it is written, and no more after a yes", async () => {
  const storage = browser(), queue = device({ storage });
  await tick();
  assert.deepEqual(storage.calls, [], "nothing is asked before a session exists");
  await queue.saveGuestSession("guest_test", log);
  await tick();
  assert.deepEqual(storage.calls, ["persisted", "persist"]);
  assert.equal((await queue.readHistory("guest_test")).length, 1);
  await queue.saveGuestSession("guest_test", { ...log, id: "two", client_event_id: "two" });
  await tick();
  assert.deepEqual(storage.calls, ["persisted", "persist", "persisted"]);
});

test("a browser that said no is asked again at the next session: it may accept a site it knows better", async () => {
  const storage = browser({ answer: false }), queue = device({ storage });
  for (const id of ["one", "two"]) { await queue.saveGuestSession("guest_test", { ...log, id, client_event_id: id }); await tick(); }
  assert.equal(storage.calls.filter((c) => c === "persist").length, 2);
});

test("absent, failing or silent, the request never holds nor breaks the save", async () => {
  const refuse = async () => { throw new Error("no"); };
  for (const storage of [undefined, {}, { persist: refuse }, { persisted: refuse, persist: refuse }, { persist: () => { throw new Error("sync"); } }, { persisted: () => new Promise(() => {}), persist: () => new Promise(() => {}) }]) {
    const queue = device({ storage });
    assert.equal((await queue.saveGuestSession("guest_test", log)).id, "one");
    await tick();
    assert.equal((await queue.readHistory("guest_test")).length, 1);
  }
});

test("an account is not asked anything: its sessions are on the server", async () => {
  const storage = browser(), queue = device({ id: "alice", storage });
  await queue.put({ key: "alice:one", ownerId: "alice", status: "pending", payload: { val: 5, details: { client_event_id: "one" } } });
  await queue.saveHistory("alice", [log]);
  await tick();
  assert.deepEqual(storage.calls, []);
});

test("the result says it: the session exists on this device only", () => {
  assert.match(TEXTES.resultat.compte, /n’existe que sur cet appareil/);
});
