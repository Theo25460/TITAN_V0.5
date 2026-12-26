// F4 (audit 05), site : une panne du serveur ne fige plus les séances en « refusées », et une séance en erreur ne bloque plus les
// suivantes. Le vrai js/main.js et la vraie base locale (fake-indexeddb) tournent face à un serveur simulé que l'essai casse, puis répare.
// L'application a le même tableau : mobile/__tests__/queue.test.ts.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { IDBFactory } from "fake-indexeddb";

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const T = createRequire(import.meta.url)("../js/training-store.js");
const COMPTE = "00000000-0000-4000-8000-0000000000aa";

function appareil() {
  const memoire = new Map();
  const localStorage = { get length() { return memoire.size; }, key: (i) => [...memoire.keys()][i], getItem: (k) => memoire.get(k) ?? null, setItem: (k, v) => memoire.set(k, String(v)), removeItem: (k) => memoire.delete(k) };
  const srv = { repond: null, envois: [], recus: new Map() }, ecoutes = [];
  const json = (status, corps) => ({ ok: status < 400, status, json: async () => corps });
  const w = {
    console: { log() {}, warn() {}, error() {}, info() {} }, crypto, structuredClone, CustomEvent, AbortSignal, TypeError, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {},
    localStorage, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {}, clear() {} }, indexedDB: new IDBFactory(), navigator: { onLine: true },
    location: { pathname: "/journal", search: "", href: "http://127.0.0.1/journal", hostname: "127.0.0.1" },
    document: { addEventListener() {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], readyState: "loading", body: { classList: { add() {}, remove() {}, toggle() {} } }, documentElement: { dataset: {} } },
    addEventListener(nom, faire) { ecoutes.push([nom, faire]); }, dispatchEvent() {}, TITAN_SUPABASE_URL: "http://serveur.simule", TITAN_SUPABASE_ANON_KEY: "cle",
    state: { user: { id: COMPTE }, history: [], archivedHistory: [] }, titanAccountTransition: { active: false, owner: COMPTE, epoch: 1 }, saveState() {},
    fetch: async (url, options) => {
      const corps = JSON.parse(options.body), id = corps.p_details.client_event_id;
      srv.envois.push(id);
      const panne = srv.repond?.(id, srv);
      if (panne) return panne;
      return srv.accepte(id);
    },
  };
  srv.json = json;
  srv.accepte = (id) => { if (!srv.recus.has(id)) srv.recus.set(id, { log_id: `srv-${id}`, xp: 20 }); return json(200, [srv.recus.get(id)]); };
  w.window = w;
  w.titanClient = { auth: { getSession: async () => ({ data: { session: { access_token: "jeton", user: { id: COMPTE } } }, error: null }), onAuthStateChange() {} } };
  vm.createContext(w);
  for (const f of ["js/training-store.js", "js/main.js"]) vm.runInContext(lire(f), w, { filename: f });
  const ajouter = async (...ids) => {
    for (const id of ids) {
      w.state.history.push({ id, client_event_id: id, syncStatus: "pending", details: { client_event_id: id } });
      await w.TitanQueue.put({ key: `${COMPTE}:${id}`, ownerId: COMPTE, status: "pending", queuedAt: new Date().toISOString(), payload: { sport: "running", category: "cardio", val: 5, unit: "km", date: new Date().toISOString(), details: { client_event_id: id } } });
    }
  };
  const etat = () => Object.fromEntries(w.TitanQueue.list().map((i) => [i.payload.details.client_event_id, i.status]));
  const enLigne = () => ecoutes.filter(([nom]) => nom === "online").forEach(([, faire]) => faire());
  return { w, srv, ajouter, etat, enLigne, envoyer: (o = {}) => w.flushPendingTrainingLogs({ progressionLater: true, ...o }) };
}

const PANNES = {
  "hors ligne": () => { throw new TypeError("Failed to fetch"); },
  "service arrêté, 503": (id, s) => s.json(503, { message: "upstream unavailable" }),
  "jeton expiré": (id, s) => s.json(401, { code: "PGRST301", message: "JWT expired" }),
  "jeton refusé par la fonction": (id, s) => s.json(401, { code: "42501", message: "AUTH_REQUIRED" }),
  "fonction introuvable, PGRST202": (id, s) => s.json(404, { code: "PGRST202", message: "Could not find the function public.titan_submit_training_session in the schema cache" }),
  "droit retiré, 42501": (id, s) => s.json(403, { code: "42501", message: "permission denied for function titan_submit_training_session" }),
  "erreur sans nom connu, P0001": (id, s) => s.json(400, { code: "P0001", message: "something new" }),
  "erreur interne, 500": (id, s) => s.json(500, { code: "XX000", message: "TRAINING_REJECTED while reading a broken index" }),
};
for (const [nom, panne] of Object.entries(PANNES)) {
  test(`${nom} : les trois séances attendent, puis repartent seules après la réparation`, async () => {
    const a = appareil();
    await a.ajouter("e1", "e2", "e3");
    a.srv.repond = panne;
    for (let i = 0; i < 2; i++) assert.equal((await a.envoyer()).sent, 0);
    assert.deepEqual(a.etat(), { e1: "pending", e2: "pending", e3: "pending" });
    assert.ok(a.w.state.history.every((l) => l.syncStatus === "pending"), "le journal ne dit pas « refusée »");
    a.srv.repond = null;
    assert.deepEqual({ ...(await a.envoyer()) }, { sent: 3, remaining: 0 });
    assert.deepEqual([...a.srv.recus.keys()].sort(), ["e1", "e2", "e3"]);
  });
}

test("une panne qui touche tout le monde arrête l'envoi : une seule demande par passage", async () => {
  for (const nom of ["hors ligne", "service arrêté, 503", "jeton expiré", "fonction introuvable, PGRST202"]) {
    const a = appareil();
    await a.ajouter("e1", "e2", "e3");
    a.srv.repond = PANNES[nom];
    await a.envoyer();
    assert.equal(a.srv.envois.length, 1, nom);
  }
});

test("le réseau revient pendant une tentative qui échoue : la séance repart tout de suite, une seule fois de plus", async () => {
  for (const reparee of [true, false]) {
    const a = appareil();
    await a.ajouter("e1", "e2");
    let echouer, commencee;
    const partie = new Promise((ok) => { commencee = ok; });
    a.srv.repond = () => { commencee(); return new Promise((_, non) => { echouer = () => non(new TypeError("Failed to fetch")); }); };
    const envoi = a.envoyer();
    await partie;
    a.srv.repond = reparee ? null : PANNES["hors ligne"];
    a.enLigne();
    echouer();
    assert.deepEqual({ ...(await envoi) }, reparee ? { sent: 2, remaining: 0 } : { sent: 0, remaining: 2 });
    assert.equal(a.srv.envois.length, reparee ? 3 : 2, "un seul passage de plus, même si le réseau retombe");
    assert.equal(a.srv.recus.size, reparee ? 2 : 0);
  }
});

test("une séance en erreur 500 ne bloque plus les deux suivantes, et repart après la réparation", async () => {
  const a = appareil();
  await a.ajouter("e1", "e2", "e3");
  a.srv.repond = (id, s) => id === "e1" ? s.json(500, { code: "XX000", message: "internal error" }) : null;
  assert.deepEqual({ ...(await a.envoyer()) }, { sent: 2, remaining: 1 });
  assert.deepEqual(a.etat(), { e1: "pending" });
  a.srv.repond = null;
  assert.equal((await a.envoyer()).sent, 1);
});

test("une réponse perdue : le second envoi porte le même numéro, le serveur ne compte qu'une séance", async () => {
  const a = appareil();
  await a.ajouter("e1");
  a.srv.repond = (id, s) => { s.accepte(id); throw new TypeError("Failed to fetch"); };
  await a.envoyer();
  assert.deepEqual(a.etat(), { e1: "pending" });
  a.srv.repond = null;
  assert.equal((await a.envoyer()).sent, 1);
  assert.deepEqual([a.srv.envois, a.srv.recus.size], [["e1", "e1"], 1]);
});

test("un refus nommé par TITAN reste définitif, garde sa raison et laisse passer les autres", async () => {
  const REFUS = [["23514", "TRAINING_REJECTED"], ["22023", "TRAINING_VALUE_OUT_OF_RANGE"], ["22023", "TRAINING_DURATION_OUT_OF_RANGE"], ["22023", "TRAINING_DATE_OUT_OF_RANGE"],
    ["23505", "EVENT_CONTENT_CONFLICT"], ["42501", "ACCOUNT_SUSPENDED"], ["42501", "PROFILE_UNAVAILABLE"], ["42501", "TRAINING_USER_MISMATCH"], ["22023", "Valeur invalide"]];
  for (const [code, message] of REFUS) {
    const a = appareil();
    await a.ajouter("e1", "e2");
    a.srv.repond = (id, s) => id === "e1" ? s.json(code === "42501" ? 403 : 400, { code, message }) : null;
    assert.equal((await a.envoyer()).sent, 1, message);
    assert.deepEqual(a.etat(), { e1: "error" }, message);
    assert.ok(a.w.TitanQueue.list()[0].reason, message);
    a.srv.repond = null;
    assert.equal((await a.envoyer()).sent, 0, `${message} : ne repart pas seule`);
    assert.equal((await a.envoyer({ retry: true })).sent, 1, `${message} : « Réessayer » la renvoie`);
  }
});

test("une limite d'envois reste une attente, même avec un code de refus", async () => {
  const a = appareil();
  await a.ajouter("e1", "e2");
  a.srv.repond = (id, s) => s.json(400, { code: "23514", message: "TRAINING_RATE_LIMIT" });
  await a.envoyer();
  assert.deepEqual([a.etat(), a.srv.envois.length], [{ e1: "pending", e2: "pending" }, 1]);
});

test("une séance figée par une ancienne version repart ; un vrai refus gardé de la même époque ne bouge pas", async () => {
  const a = appareil();
  await a.ajouter("e1", "e2");
  const [e1, e2] = a.w.TitanQueue.list();
  await a.w.TitanQueue.put({ ...e1, status: "error", attempts: 1, code: "permission denied for function titan_submit_training_session" });
  await a.w.TitanQueue.put({ ...e2, status: "error", attempts: 1, code: "TRAINING_REJECTED" });
  assert.equal((await a.envoyer()).sent, 1);
  assert.deepEqual(a.etat(), { e2: "error" });
});

test("chaque refus que le serveur peut nommer à l'envoi d'une séance est connu des deux clients", () => {
  // La dernière définition de titan_submit_training_session et des contrôles posés sur training_logs.
  const fichiers = [...readdirSync(new URL("../tools/db/baseline", import.meta.url)).filter((f) => f.endsWith(".sql")).map((f) => `tools/db/baseline/${f}`),
    ...readdirSync(new URL("../supabase/migrations", import.meta.url)).filter((f) => f >= "20261005").sort().map((f) => `supabase/migrations/${f}`)];
  const noms = new Set();
  for (const fonction of ["titan_submit_training_session", "titan_guard_training_log", "titan_reject_suspended_user_action", "titan_limit_training_mutation"]) {
    let corps = "";
    for (const f of fichiers) for (const m of lire(f).matchAll(new RegExp(`create (?:or replace )?function (?:public|private)\\.${fonction}\\b[^]*?as (\\$\\w*\\$)([^]*?)\\1`, "gi"))) corps = m[2];
    assert.ok(corps, fonction);
    for (const m of corps.matchAll(/raise exception '([A-Z_]+)'/gi)) noms.add(m[1]);
  }
  assert.ok(noms.size >= 9, [...noms].join());
  const attente = ["AUTH_REQUIRED", "TRAINING_RATE_LIMIT"];
  for (const nom of noms) assert.equal(T.sendFailure({ code: "42501", message: nom, status: 400 }).refused, !attente.includes(nom), nom);
});

test("un appui sur « Envoyer » pendant un envoi qui échoue n'est pas perdu : un nouveau passage part, et un seul", async () => {
  const a = appareil();
  await a.ajouter("e1", "e2");
  let coupe, demande;
  const partie = new Promise((r) => { demande = r; });
  a.srv.repond = () => { demande(); return new Promise((_, non) => { coupe = () => non(new TypeError("Failed to fetch")); }); };
  const automatique = a.envoyer();
  await partie;
  const appui = a.envoyer({ retry: true });
  a.srv.repond = null;
  coupe();
  await Promise.all([automatique, appui]);
  assert.deepEqual([a.etat(), a.srv.envois], [{}, ["e1", "e1", "e2"]], "le serveur répond de nouveau : tout part, avec le même numéro");

  // Le serveur est toujours en panne : l'appui donne un passage de plus, jamais une boucle.
  const b = appareil();
  await b.ajouter("e1", "e2");
  let premiere = true, lache, vue;
  const vu = new Promise((r) => { vue = r; });
  b.srv.repond = () => { if (!premiere) throw new TypeError("Failed to fetch"); premiere = false; vue(); return new Promise((_, non) => { lache = () => non(new TypeError("Failed to fetch")); }); };
  const seul = b.envoyer();
  await vu;
  const tape = b.envoyer({ retry: true });
  lache();
  await Promise.all([seul, tape]);
  assert.deepEqual([b.etat(), b.srv.envois.length], [{ e1: "pending", e2: "pending" }, 2]);
});
