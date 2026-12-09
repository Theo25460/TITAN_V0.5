// AND08: signing out clears the account's cache but never the sessions still waiting to be sent or the drafts (the sign-out dialog promises it).
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { IDBFactory } from "fake-indexeddb";
const source = readFileSync(new URL("../js/training-store.js", import.meta.url), "utf8");
function device(initial) {
  const store = Object.create(null, {
    removeItem: { value(key) { delete this[key]; } },
    setItem: { value(key, value) { this[key] = String(value); } },
    getItem: { value(key) { return Object.hasOwn(this, key) ? this[key] : null; } },
  });
  for (const [key, value] of Object.entries(initial)) store[key] = value;
  let sessionCleared = false;
  const factory = new IDBFactory();
  const window = { state: { user: { id: "user-a" } }, indexedDB: factory, dispatchEvent() {} };
  vm.runInNewContext(source, { window, indexedDB: factory, CustomEvent, crypto, structuredClone, localStorage: store, sessionStorage: { clear() { sessionCleared = true; } } });
  return { window, store, cleared: () => sessionCleared };
}

test("sign-out cache cleaning keeps pending sessions, drafts and guest markers, and removes the rest", () => {
  const kept = {
    titan_pending_training_logs_v1: "[]",
    "titan_onboarding_draft_v1:user-a": "{\"step\":2}",
    "titan_seance_draft_v3:user-a": "{}",
    "titan_seance_timer_v3:user-a": "{}",
    titan_training_draft_user_a: "{}",
    titan_guest_device_id_v1: "guest-1",
    titan_guest_imported_v1: "1",
    titan_profile_control_v2_user_a: "{\"blocked\":true}",
    titan_profile_edits_v2_user_a_snapshot: "{\"preferences\":{}}",
    // E4.1 (M1-28): the browser's cookie choice is not account data: erasing the discovery or signing out never asks it again.
    titan_ga4_consent_v1: "denied",
  };
  const removed = {
    titan_supabase_auth_v1: "token",
    titan_os_v12_save: "{}",
    titan_data_cache_v2: "{}",
    "titan_goals_v1:user-a": "{}",
    "titan_checkout_started_v3:user-a": "1",
    titan_privacy_v1: "granted",
  };
  const { window, store, cleared } = device({ ...kept, ...removed });
  window.titanSafeClearCache();
  for (const key of Object.keys(kept)) assert.equal(store[key], kept[key], `${key} must survive a sign-out`);
  for (const key of Object.keys(removed)) assert.equal(Object.hasOwn(store, key), false, `${key} must be removed`);
  assert.equal(cleared(), true, "sessionStorage cleared");
});

test("explicit owner erasure removes only that owner's profile copies and circuit", () => {
  const own = {"titan_profile_control_v2_user-a":"{}","titan_profile_edits_v2_user-a_copy":"saved A"};
  const other = {"titan_profile_control_v2_user-ab":"{}","titan_profile_edits_v2_user-ab_copy":"saved B"};
  const {window,store} = device({...own,...other});
  let invalidated=null;window.titanInvalidateProfileWrites=owner=>{invalidated=owner;};
  window.titanForgetOwnerDrafts("user-a");
  assert.equal(invalidated,"user-a");
  for(const key of Object.keys(own))assert.equal(Object.hasOwn(store,key),false);
  for(const key of Object.keys(other))assert.equal(store[key],other[key]);
});

// B2 C2-13: the optional heading of /onboarding (« Plus tard », still offered) is remembered per account on this device; deleting the
// account erases it with that owner's other keys, signing out clears it with the rest of the cache, and another account keeps its own.
test("account erasure and sign-out remove the onboarding heading keys of that owner only", () => {
  const own = { "titan_onboarding_cap_later_v1:user-a": "1764000000000", "titan_onboarding_cap_offer_v1:user-a": "1764000000000" };
  const other = { "titan_onboarding_cap_later_v1:user-b": "1764000000000", "titan_onboarding_cap_offer_v1:user-b": "1764000000000" };
  const erased = device({ ...own, ...other });
  erased.window.titanForgetOwnerDrafts("user-a");
  for (const key of Object.keys(own)) assert.equal(Object.hasOwn(erased.store, key), false, `${key} is erased with the account`);
  for (const key of Object.keys(other)) assert.equal(erased.store[key], other[key], `${key} belongs to another account`);
  const signedOut = device({ ...own });
  signedOut.window.titanSafeClearCache();
  for (const key of Object.keys(own)) assert.equal(Object.hasOwn(signedOut.store, key), false, `${key} is cleared at sign-out`);
});
