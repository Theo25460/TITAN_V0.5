// F3 : après une séance, « C'est la séance de ton coach ? ». Ce fichier vérifie quelles séances du coach peuvent être proposées, et que
// rien ne se relie sans un oui. L'application mobile lit la même règle (mobile/src/core/web/).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
globalThis.TitanFormat = require("../js/core/format.js");
const A = require("../js/app/coach-apres.js");
const now = new Date("2027-01-14T19:00:00Z"), log = { id: "s1", sport: "running", date: "2027-01-14T17:00:00Z" };
const tache = (plus = {}) => ({ id: "t1", title: "Côtes courtes", sport: "running", planned_date: "2027-01-14", status: "accepted", revision: 2, created_at: "2027-01-10T08:00:00Z", ...plus });
const ids = (rows, l = log) => A.candidates(rows, l, now).map((t) => t.id);

test("la séance acceptée du même sport, le jour prévu ou à un jour près, la plus proche d'abord", () => {
  assert.deepEqual(ids([tache()]), ["t1"]);
  assert.deepEqual(ids([tache({ id: "demain", planned_date: "2027-01-15" }), tache(), tache({ id: "loin", planned_date: "2027-01-16" }), tache({ id: "avant", planned_date: "2027-01-12" })]), ["t1", "demain"]);
  assert.deepEqual(ids([tache({ planned_date: "2027-01-20", moved_date: "2027-01-13" })]), ["t1"], "le jour où la personne l'a déplacée compte");
  assert.deepEqual(ids([tache({ moved_date: "2027-01-20" })]), []);
});
test("ni un autre sport, ni une séance sans réponse, refusée, annulée ou déjà faite, ni ce que le serveur refuserait", () => {
  for (const plus of [{ sport: "cycling" }, { status: "proposed" }, { status: "declined" }, { status: "cancelled" }, { status: "completed" }, { created_at: "2027-01-22T08:00:00Z" }, { planned_date: "hier" }]) assert.deepEqual(ids([tache(plus)]), [], JSON.stringify(plus));
  assert.deepEqual(ids([tache()], { ...log, date: "2027-01-14T21:00:00Z" }), [], "une séance datée plus tard que maintenant");
  assert.deepEqual(ids([tache()], { ...log, date: "n'importe quoi" }), []);
  assert.deepEqual(A.candidates(null, log, now), []); assert.deepEqual(A.candidates([null], log, now), []);
});

/** Un compte suivi par un coach, et un serveur qui note ses appels. */
function serveur({ rows = [tache()], coachs = [{ id: "l1", nom: "Hélène" }], suivi = false, refus = null } = {}) {
  const appels = [];
  globalThis.state = { user: { id: "a1" } }; globalThis.titanAccountTransition = null;
  globalThis.TitanCoachMemoire = { coachs: (id) => (id === "a1" ? coachs : []), faite: (id, t) => appels.push(["memoire", id, t]) };
  globalThis.titanFlags = { enabled: (nom) => nom === "screens.coach_followup" && suivi };
  globalThis.titanClient = { rpc: async (nom, a) => { appels.push([nom, a.p_action, a.p_data]); if (refus) return { data: refus.data ?? null, error: refus.error ?? null }; return { data: a.p_action === "assignments" ? { rows, total: rows.length, revision: 1 } : { ok: true }, error: null }; } };
  return appels;
}
test("chercher ne fait que lire ; sans coach, rien n'est demandé", async () => {
  let appels = serveur();
  const [t] = await A.chercher(log, { now });
  assert.deepEqual([t.id, t.lien, t.coach], ["t1", "l1", "Hélène"]); assert.deepEqual(appels.map((x) => x[1]), ["assignments"]);
  appels = serveur({ coachs: [] }); assert.deepEqual(await A.chercher(log, { now }), []); assert.deepEqual(appels, []);
  serveur({ refus: { error: Error("x") } }); assert.deepEqual(await A.chercher(log, { now }), [], "une panne ne pose pas de question");
  serveur(); const demande = A.chercher(log, { now }); globalThis.state = { user: { id: "a2" } }; assert.deepEqual(await demande, [], "un autre compte");
});
test("oui relie cette séance-là, par la même porte que Coaching ; un refus se dit et ne change rien", async () => {
  let appels = serveur();
  const [t] = await A.chercher(log, { now }); appels.length = 0;
  await A.relier(t, log);
  assert.deepEqual(appels, [["titan_coach_portal", "assignment_status", { id: "t1", revision: 2, status: "completed", session_id: "s1" }], ["memoire", "a1", "t1"]]);
  appels = serveur({ suivi: true }); await A.relier(t, log);
  assert.deepEqual(appels[0], ["titan_coach_followup_v1", "link", { id: "t1", revision: 2, session_id: "s1" }]);
  for (const refus of [{ error: Error("COACH_CONFLICT") }, { data: { ok: false, code: "SESSION_ALREADY_LINKED" } }]) { appels = serveur({ refus }); await assert.rejects(A.relier(t, log)); assert.equal(appels.some((x) => x[0] === "memoire"), false); }
});
