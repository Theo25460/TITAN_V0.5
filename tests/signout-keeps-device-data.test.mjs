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
  vm.runInNewContext(source, { window, indexedDB: factory, CustomEvent, crypto, structuredClone, setTimeout, clearTimeout, localStorage: store, sessionStorage: { clear() { sessionCleared = true; } } });
  return { window, store, factory, cleared: () => sessionCleared };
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
    // R10: what that choice covered goes with it, otherwise signing out would ask the question again.
    titan_ga4_scope_v1: "2",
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

// R6 (F5) : la fin de session vide l'appareil dans tous les onglets (js/state.js titanEndLostSession). Ce qui n'existe que là doit y survivre.
const SEUL_ICI = (id) => ({
  [`titan_live_v1:${id}`]: "{\"state\":{}}", [`titan_live_settle_v1:${id}`]: "[]", [`titan.gps.marker.v1:${id}`]: "{}", [`titan.gps.rec.v2:${id}`]: "{}",
  [`titan.gps.follow.v1:${id}`]: "{}", [`titan.routes.meta.v1:${id}`]: "{}", [`titan.places.v1:${id}`]: "[{\"id\":\"p\",\"dirty\":true}]",
  [`titan_library_v1:${id}`]: "{\"v\":1}", [`titan.routes.offline.v1:${id}`]: "{\"items\":[{\"id\":\"r\",\"queued\":true}]}", [`titan.routes.offline.v1:${id}:r`]: "{}",
  [`titan_labo_v1:${id}`]: "{\"attend\":true}", // N7 : les réglages du laboratoire que le compte n'a pas encore
  [`titan_hameau_v1:${id}`]: "{\"village\":{\"nom\":\"Val Clair\"}}", // F24 : le nom du village et ses décors, gardés sur l'appareil
});
const COPIES = (id) => ({ [`titan.gps.prefs.v1:${id}`]: "{}", [`titan_goals_v1:${id}`]: "[]", titan_data_cache_v2: "{}" });

test("la fin de session garde la séance en direct, la sortie GPS et ce que le serveur n'a pas reçu, pour chaque compte de l'appareil", () => {
  const gardes = { ...SEUL_ICI("user-a"), ...SEUL_ICI("user-b"), titan_pending_training_logs_v1_aside_17: "[]", "titan_goals_v1:guest_1": "[]", "titan_adventure_v1:guest_1": "{}" };
  const { window, store } = device({ ...gardes, ...COPIES("user-a"), titan_supabase_auth_v1: "token" });
  window.titanSafeClearCache();
  assert.deepEqual(Object.keys(store).sort(), Object.keys(gardes).sort());
});

test("vider le cache d'un compte ne garde que ses données à lui ; un point ou un réglage déjà envoyé n'est qu'une copie", () => {
  const envoye = { "titan.places.v1:user-a": "[{\"id\":\"p\",\"serverId\":\"s\"}]", "titan_labo_v1:user-a": "{\"attend\":false}", "titan_labo_traces_v1:user-a": "{}" };
  const { window, store } = device({ ...SEUL_ICI("user-a"), ...SEUL_ICI("user-b"), ...envoye });
  window.titanSafeClearCache({ only: "user-a" });
  const attendu = Object.keys(SEUL_ICI("user-a")).filter((k) => !(k in envoye));
  assert.deepEqual(Object.keys(store).sort(), attendu.sort());
});

test("effacer un compte supprime aussi sa séance en direct, sa sortie GPS et sa trace, et rien d'un autre compte", async () => {
  const autres = { ...SEUL_ICI("user-b"), ...SEUL_ICI("user-a2") };
  const { window, store, factory } = device({ ...SEUL_ICI("user-a"), ...COPIES("user-a"), ...autres,
    titan_pending_training_logs_v1_aside_17: JSON.stringify([{ ownerId: "user-a" }, { ownerId: "user-b" }]), titan_pending_training_logs_v1_aside_18: "{illisible" });
  const traces = await ouvrirTraces(factory);
  for (const owner of ["user-a", "user-b"]) await fini(traces.transaction("recordings", "readwrite").objectStore("recordings").put({ owner, rec: { v: 2 } }));
  await window.TitanQueue.deleteOwner("user-a");
  window.titanSafeClearCache();
  assert.deepEqual(Object.keys(store).filter((k) => k.endsWith(":user-a") || k.includes(":user-a:")), []);
  for (const cle of Object.keys(autres)) assert.equal(store[cle], autres[cle], cle);
  assert.deepEqual(JSON.parse(store.titan_pending_training_logs_v1_aside_17), [{ ownerId: "user-b" }]);
  assert.equal(store.titan_pending_training_logs_v1_aside_18, undefined, "illisible : elle peut contenir le compte effacé");
  assert.deepEqual((await fini(traces.transaction("recordings").objectStore("recordings").getAll())).map((r) => r.owner), ["user-b"]);
});

test("effacer un compte qui n'a jamais enregistré de sortie ne crée pas la base des traces", async () => {
  const { window, factory } = device({});
  await window.TitanQueue.deleteOwner("user-a");
  assert.equal((await factory.databases()).some((b) => b.name === "titan_gps_web_v1"), false);
});

// N5 : l'Atlas joué sans compte n'est qu'ici ; celui d'un compte n'est qu'une copie, sauf les actions qui attendent encore de partir.
test("l'Atlas : la partie sans compte et les actions en attente survivent à la fin de session, la copie d'un compte non", async () => {
  const p = (...file) => JSON.stringify({ base: { etat: { regions: {} } }, file, actes: [] });
  const gardes = { "titan_atlas_v1:guest_1": p(), "titan_atlas_v1:user-a": p({ id: "x" }) };
  const { window, store } = device({ ...gardes, "titan_atlas_v1:user-b": p(), "titan_atlas_v1:user-c": "{illisible" });
  window.titanSafeClearCache();
  assert.deepEqual(Object.keys(store).sort(), Object.keys(gardes).sort());
  await window.TitanQueue.deleteOwner("user-a");
  assert.deepEqual(Object.keys(store), ["titan_atlas_v1:guest_1"], "effacer le compte emporte aussi ce qui attendait");
});

test("le village : la même règle, pour la partie sans compte et les gestes en attente", () => {
  const p = (...file) => JSON.stringify({ base: { etat: {} }, file, actes: [] });
  const { window, store } = device({ "titan_village_v1:guest_1": p(), "titan_village_v1:user-a": p({ id: "x" }), "titan_village_v1:user-b": p() });
  window.titanSafeClearCache();
  assert.deepEqual(Object.keys(store).sort(), ["titan_village_v1:guest_1", "titan_village_v1:user-a"]);
});

// F37 : le journal gardé dans le navigateur n'est qu'une copie du compte. Il part avec la session ; ce qui attend l'envoi et la découverte restent.
test("se déconnecter retire la copie du journal de chaque compte, et garde les séances à envoyer et la découverte", async () => {
  const { window, store } = device({ titan_supabase_auth_v1: "token" }), file = window.TitanQueue;
  const seances = (n) => Array.from({ length: n }, (_, i) => ({ id: `s${String(i).padStart(4, "0")}`, sport: "running", val: 5, date: "2026-12-01" }));
  await file.saveHistory("user-a", seances(1100), { complete: true });
  await file.saveHistory("user-b", seances(3), null);
  await file.saveHistory("guest_1", seances(2), null);
  await file.put({ key: "user-a:op", ownerId: "user-a", status: "pending", payload: { details: {} } });
  await window.titanQuitterAppareil();
  assert.equal(store.titan_supabase_auth_v1, undefined);
  assert.equal(await file.readHistoryEntry("user-a"), null);
  assert.equal(await file.readHistoryEntry("user-b"), null);
  assert.equal((await file.readHistory("guest_1")).length, 2, "la découverte n'existe qu'ici");
  assert.deepEqual((await base(window.indexedDB, "historyChunks")).length, 0, "aucun bloc ne reste");
  assert.deepEqual((await base(window.indexedDB, "operations")).map((o) => o.key), ["user-a:op"], "la séance à envoyer partira à la prochaine connexion");
  // Une lecture partie avant la déconnexion et qui répond après ne remet rien.
  await file.saveHistory("user-a", seances(2), null);
  assert.equal(await file.readHistoryEntry("user-a"), null);
});

test("un compte supprimé garde sa marque après une déconnexion : rien ne peut le réécrire", async () => {
  const { window } = device({});
  await window.TitanQueue.deleteOwner("user-a");
  await window.titanQuitterAppareil();
  assert.deepEqual(JSON.parse(JSON.stringify(await base(window.indexedDB, "history"))), [{ ownerId: "user-a", erased: true }]);
});

test("une base locale qui ne répond pas ne retient pas la déconnexion", async () => {
  const { window, store, factory } = device({ titan_supabase_auth_v1: "token" });
  factory.open = () => ({});
  await window.titanQuitterAppareil({ attente: 20 });
  assert.equal(store.titan_supabase_auth_v1, undefined);
});

async function base(factory, magasin) {
  const db = await fini(factory.open("titan-training"));
  const lignes = await fini(db.transaction(magasin).objectStore(magasin).getAll());
  db.close();
  return lignes;
}
const fini = (demande) => new Promise((oui, non) => { demande.onsuccess = () => oui(demande.result); demande.onerror = () => non(demande.error); });
function ouvrirTraces(factory) {
  const demande = factory.open("titan_gps_web_v1", 1);
  demande.onupgradeneeded = () => demande.result.createObjectStore("recordings", { keyPath: "owner" });
  return fini(demande);
}
