// B2 SIM-18: links the registry found dead (docs/v2/b2/B2_REGISTRE_FONCTIONS.md § 5) now land where they say.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("FF-10: no link of the shared core points to the missing #maitrises section of the profile", () => {
  assert.doesNotMatch(read("js/core/progress.js"), /#maitrises\b/);
  // L7 : #maitrise ouvre la feuille du niveau, un niveau par sport (tests/e2e/profil.e2e.mjs, « Niveau »).
  assert.match(read("js/app/profil.js"), /"#maitrise"/);
});

// The two addresses are also played in a browser: tests/e2e/seances.e2e.mjs (the sport filter, the old links).
test("FF-10 / FF-03: Séances reads ?sport= (a sport this account knows) and ?log= (open that session)", () => {
  const j = read("js/app/seances.js");
  assert.match(j, /connu\(q\.get\("sport"\)\)/);
  assert.match(j, /q\.get\("session"\) \|\| q\.get\("log"\)/);
});

test("FF-02: /training?mode=hub (the Android doors) opens the same import hub as ?mode=import", () => {
  assert.match(read("js/app/seance.js"), /if \(\["import", "hub"\]\.includes\(params\.get\("mode"\)\) && drapeau\("screens\.activityhub"\)\)/);
});

/* B2 C2-04: a link to a session says only what was searched. js/app/sessions.js lookup() runs on a synthetic account. */
const OWNER = "00000000-0000-4000-8000-0000000c2040";
const SERVER_ID = "00000000-0000-4000-8000-0000000c2041";
const EVENT_ID = "00000000-0000-4000-8000-0000000c2042";
function sessions({ owner = OWNER, online = true, history = [], answer = { data: null, error: null } } = {}) {
  const calls = [];
  const builder = (table) => {
    const call = { table, filters: [] };
    calls.push(call);
    const b = {
      select() { return b; },
      or(expr) { call.filters.push(["or", expr]); return b; },
      eq(col, val) { call.filters.push(["eq", col, val]); return b; },
      limit(n) { call.filters.push(["limit", n]); return b; },
      maybeSingle() { call.filters.push(["maybeSingle"]); return b; },
      then(ok, ko) { return Promise.resolve(typeof answer === "function" ? answer(call) : answer).then(ok, ko); },
    };
    return b;
  };
  const window = { state: { user: { id: owner }, history, archivedHistory: [] }, titanClient: { from: builder }, titanAccountTransition: { epoch: 1 } };
  vm.runInNewContext(read("js/app/sessions.js"), { window, navigator: { onLine: online }, crypto, structuredClone });
  return { api: window.TitanSessions, calls };
}

test("C2-04: a session of this device is found by its client_event_id as by its id, without asking the server", async () => {
  const { api, calls } = sessions({ history: [{ id: "local-1", client_event_id: EVENT_ID, user_id: OWNER, sport: "running" }] });
  const found = await api.lookup(EVENT_ID);
  assert.equal(found.log.id, "local-1");
  assert.equal(found.checked, "device");
  assert.equal((await api.lookup("local-1")).log.client_event_id, EVENT_ID);
  assert.equal(calls.length, 0);
});

test("C2-04: the server is read on the id as before, then on the client_event_id of the row, for this owner only", async () => {
  const row = { id: SERVER_ID, client_event_id: EVENT_ID, user_id: OWNER, sport: "yoga", category: "zen" };
  const byColumn = (call) => ({ data: call.filters.some((f) => f[0] === "eq" && f[2] === row[f[1]] && f[1] !== "user_id") ? row : null, error: null });
  const { api, calls } = sessions({ answer: byColumn });
  const found = await api.lookup(EVENT_ID);
  assert.equal(found.log.id, SERVER_ID, "a link carrying the client_event_id opens the server row");
  assert.equal(found.log.syncStatus, "confirmed");
  assert.equal(found.checked, "account");
  assert.equal(calls.length, 2);
  assert.ok(calls.every((c) => c.table === "training_logs"));
  assert.deepEqual(calls[0].filters, [["eq", "id", EVENT_ID], ["eq", "user_id", OWNER], ["maybeSingle"]], "the former read, unchanged");
  assert.deepEqual(calls[1].filters, [["eq", "client_event_id", EVENT_ID], ["eq", "user_id", OWNER], ["maybeSingle"]]);
  assert.equal((await api.resolve(EVENT_ID)).id, SERVER_ID, "resolve() keeps its answer");
  const byId = sessions({ answer: byColumn });
  assert.equal((await byId.api.lookup(SERVER_ID)).log.id, SERVER_ID);
  assert.equal(byId.calls.length, 1, "found by its id: no second read");
});

test("C2-04: « not in the account » only after the server answered; offline and failures say so without deciding", async () => {
  const empty = sessions();
  assert.deepEqual({ ...(await empty.api.lookup(SERVER_ID)) }, { log: null, checked: "account" });
  assert.equal(empty.calls.length, 2, "both identifiers were asked before saying « not in the account »");
  const foreign = sessions({ answer: { data: { id: SERVER_ID, user_id: "someone-else" }, error: null } });
  assert.equal((await foreign.api.lookup(SERVER_ID)).log, null, "a row of another owner is never opened");
  const offline = sessions({ online: false });
  await assert.rejects(offline.api.lookup(SERVER_ID), (e) => e.code === "OFFLINE" && !/reste dans ton compte|introuvable/.test(e.message));
  assert.equal(offline.calls.length, 0);
  const failing = sessions({ answer: { data: null, error: { message: "boom" } } });
  await assert.rejects(failing.api.lookup(SERVER_ID), (e) => e.code === "SERVER");
  const guest = sessions({ owner: "guest_c204" });
  assert.deepEqual({ ...(await guest.api.lookup(SERVER_ID)) }, { log: null, checked: "device" }, "a discovery visitor has no account to search");
  assert.equal(guest.calls.length, 0);
  assert.deepEqual({ ...(await empty.api.lookup("not-a-uuid")) }, { log: null, checked: "device" }, "an id of another format is not sent");
});
