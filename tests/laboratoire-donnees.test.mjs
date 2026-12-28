// N7 : ce que le laboratoire lit et garde sur le site. Rien ne passe d'un compte à l'autre, rien ne se perd sans réseau ni sans la migration,
// une trace n'est lue qu'une fois, et la fréquence cardiaque ne reste nulle part sans accord.
process.env.TZ = "UTC";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
for (const f of ["core/offres", "core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "sport-insights", "core/progress", "core/progression", "core/structure", "core/week-plan", "core/trace", "core/resume-trace", "core/laboratoire", "core/gps-engine"]) require(`../js/${f}.js`);
TitanSports.ensure();
const memoire = new Map();
globalThis.localStorage = { getItem: (k) => memoire.get(k) ?? null, setItem: (k, v) => { if (globalThis.pleine) throw new Error("quota"); memoire.set(k, String(v)); }, removeItem: (k) => memoire.delete(k) };
const absente = () => Object.assign(new Error("Could not find the function"), { code: "PGRST202" });
let sante = true, appels = [], serveur = {};
globalThis.TitanAccordsCompte = { accordee: () => sante };
globalThis.TitanData = { isGuest: () => String(state.user.id).startsWith("guest_"), weekPlan: () => null, blocks: () => [{ id: "a", title: "A", start: "2026-08-03", end: "2026-09-06" }, { id: "b", title: "B", start: "2026-10-05", end: "2026-11-29" }, { id: "c", title: "C", start: "2027-01-04", end: "2027-02-07" }] };
globalThis.TitanAnalyses = {
  contexte: () => ({ de: state.user.id }), encore: (c) => c.de === state.user.id, absente: (e) => e?.code === "PGRST202",
  appeler: async (nom, args, arret) => { appels.push([nom, args]); if (arret?.signal.aborted) throw new Error("ANNULE"); const f = serveur[nom]; if (!f) throw absente(); return f(args); },
};
const M = require("../js/app/laboratoire-donnees.js"), L = TitanLaboratoire;
const A = "00000000-0000-4000-8000-000000000901", B = "00000000-0000-4000-8000-000000000902", VUE = "00000000-0000-4000-8000-000000000001";
const NOW = new Date("2026-12-24T12:00:00Z"), jour = (n) => new Date(NOW.getTime() - n * 86400000).toISOString();
const course = (id, recul) => ({ id, client_event_id: id, date: jour(recul), sport: "running", val: 10, unit: "km", details: { timezone: "UTC", duration: 50, elevation: 20, bio: { rpe: 4 } } });
function compte(id, { enLigne = true, logs = [] } = {}) {
  memoire.clear(); appels = []; serveur = {}; sante = true; globalThis.pleine = false;
  globalThis.state = { user: { id: "autre" }, history: [] };
  M.resumes(); // la page vient d'un autre compte : rien ne reste en mémoire
  globalThis.state = { user: { id, is_elite: true }, history: logs };
  globalThis.titanClient = { rpc: () => {} };
  Object.defineProperty(globalThis, "navigator", { value: { onLine: enLigne }, configurable: true, writable: true });
}
/** Une trace de 40 minutes, un point toutes les 5 secondes, à 3 m/s, avec un cœur qui suit l'effort. */
const trace = () => ({ v: 2, t0: Date.parse("2026-12-01T08:00:00Z"), segs: [Array.from({ length: 480 }, (_, i) => [4500000 + Math.round((i * 15 / 111195) * 1e5), 500000, i * 5, 1000])], hr: Array.from({ length: 480 }, (_, i) => 140 + (i % 40 > 20 ? 6 : 0)) });
const avecTraces = (ids) => { serveur.titan_routes_v1 = () => ids.map((id) => ({ id: `r-${id}`, eventId: id, startedAt: jour(1) })); serveur.titan_route_get_v1 = () => ({ track: trace() }); };
const demandes = (nom) => appels.filter(([n]) => n === nom).length;
const ctx = (o = {}) => M.contexte({ sport: "running", semaines: 26, now: NOW, ...o });

test("l'essai d'une analyse (N10) : un par compte, rien avant le geste, rien pour un autre compte", () => {
  compte(A);
  assert.equal(M.essai.possible(), true);
  assert.equal(M.essai.ouvre("coeur"), false);
  assert.equal(memoire.size, 0, "regarder n'écrit rien");
  assert.equal(M.essai.commencer("coeur"), true);
  M.essai.constater("pente");
  assert.deepEqual([M.essai.ouvre("coeur"), M.essai.ouvre("pente"), M.essai.possible(), M.essai.fin()], [true, false, true, null], "sans résultat, l'essai reste entier");
  M.essai.constater("coeur");
  assert.deepEqual([M.essai.ouvre("coeur"), M.essai.possible()], [true, false]);
  const fin = M.essai.fin();
  M.essai.constater("coeur"); M.essai.commencer("pente");
  assert.deepEqual([M.essai.fin(), M.essai.ouvre("pente")], [fin, false], "ni prolongé, ni déplacé");
  globalThis.state = { user: { id: B }, history: [] };
  assert.equal(M.essai.possible(), true);
  globalThis.pleine = true;
  assert.equal(M.essai.commencer("coeur"), false, "un appareil plein le dit");
  assert.equal(M.essai.ouvre("coeur"), false);
  compte(A);
  memoire.set(`titan_labo_essai_v1:${A}`, JSON.stringify({ id: "coeur", a: Date.now() - 25 * 3600000 }));
  assert.deepEqual([M.essai.ouvre("coeur"), M.essai.possible()], [false, false]);
});
test("la disposition vit sur l'appareil, par compte, même sans la migration", async () => {
  compte(A);
  M.changer((d) => L.disposition.placer(d, "running", "rythme", "epingler", { plus: true }));
  await M.accorder({ relire: true });
  assert.equal(L.disposition.ordre(M.disposition(), "running", { plus: true })[0], "rythme");
  const garde = memoire.get(`titan_labo_v1:${A}`);
  assert.ok(garde.includes("\"attend\":true"), "elle partira le jour où le serveur la connaîtra");
  state.user.id = B;
  assert.notEqual(L.disposition.ordre(M.disposition(), "running", { plus: true })[0], "rythme");
  globalThis.pleine = true;
  assert.throws(() => M.changer((d) => d), /APPAREIL_PLEIN/);
});

test("avec la migration : deux appareils se réunissent, un envoi refusé recommence sur la dernière version", async () => {
  compte(A);
  let enBase = L.disposition.placer(L.disposition.lire(null), "cycling", "charge", "epingler", { plus: true, quand: 5 }), revision = 3, refuse = 1;
  serveur.titan_lab_state_v1 = () => ({ layout: enBase, revision, points: [{ week: "2026-12-14", sleep: 4 }, { week: "x", sleep: 9 }] });
  serveur.titan_lab_layout_save_v1 = ({ p_layout, p_revision }) => { if (refuse-- > 0) { revision++; return { saved: false }; } assert.equal(p_revision, revision); enBase = p_layout; return { saved: true, revision: ++revision }; };
  M.changer((d) => L.disposition.garder(d, { id: VUE, nom: "Durée et ressenti", def: { x: "duree", y: "ressenti" } }));
  await M.accorder(); await M.accorder({ relire: true });
  assert.equal(demandes("titan_lab_layout_save_v1"), 2);
  assert.equal(enBase.compositions[0].nom, "Durée et ressenti");
  assert.equal(L.disposition.ordre(M.disposition(), "cycling", { plus: true })[0], "charge");
  assert.ok(memoire.get(`titan_labo_v1:${A}`).includes("\"attend\":false"));
  assert.deepEqual(ctx().points, [{ week: "2026-12-14", sleep: 4 }], "le sommeil déjà noté, et seulement lui");
  const avant = appels.length;
  await M.accorder();
  assert.equal(appels.length, avant, "rien n'est redemandé tout de suite");
});

test("une trace est lue une fois ; une séance sans trace n'est pas redemandée", async () => {
  compte(A, { logs: [course("s1", 3), course("s2", 10), course("s3", 20)] });
  avecTraces(["s1", "s3"]);
  assert.equal(L.aLire(ctx()).length, 3);
  const reste = await M.preparer(ctx());
  assert.deepEqual(reste.map((x) => x.id), ["s1", "s3"]);
  const vues = [];
  assert.deepEqual(await M.lireTraces(reste, { surUne: (n, t) => vues.push([n, t]) }), { faites: 2, restent: [] });
  assert.deepEqual(vues, [[1, 2], [2, 2]]);
  assert.equal(L.aLire(ctx()).length, 0);
  assert.ok(M.resumes().s1.coeur && M.resumes().s2 === null);
  // L'heure de « sans trace » est à part : ses millisecondes contiennent parfois 4500 (vu : 1798445001698).
  const garde = JSON.parse(memoire.get(`titan_labo_traces_v1:${A}`));
  assert.ok(Math.abs(Date.now() - garde.sans.s2) < 60000, "l'heure, rien d'autre"); garde.sans.s2 = 0;
  assert.doesNotMatch(JSON.stringify(garde), /45\.\d|4500|lat|lon/, "aucune position ne reste");
  assert.deepEqual(await M.preparer(ctx()), []);
  assert.equal(demandes("titan_route_get_v1"), 2);
  assert.equal(demandes("titan_routes_v1"), 1);
  assert.equal(L.analyser("coeur", ctx()).n, 2);
  // La page se recharge : « sans trace » se retient jusqu'au lendemain, puis se redemande.
  state.user.id = B; M.resumes(); state.user.id = A;
  assert.deepEqual(await M.preparer(ctx()), []);
  assert.equal(demandes("titan_routes_v1"), 1);
  const v = JSON.parse(memoire.get(`titan_labo_traces_v1:${A}`));
  v.sans.s2 -= 25 * 3600000; memoire.set(`titan_labo_traces_v1:${A}`, JSON.stringify(v));
  assert.equal(L.aLire(ctx()).length, 1);
});
test("un serveur qui ne connaît pas encore le laboratoire n'est redemandé qu'une heure plus tard", async () => {
  compte(A);
  await M.accorder({ relire: true });
  state.user.id = B; M.resumes(); state.user.id = A;
  await M.accorder(); await M.accorder({ relire: true });
  assert.equal(demandes("titan_lab_state_v1"), 1);
});

test("sans accord sur la santé, le cœur n'est ni gardé, ni envoyé, ni rendu ; il est relu quand l'accord arrive", async () => {
  compte(A, { logs: [course("s1", 3)] });
  avecTraces(["s1"]);
  serveur.titan_lab_state_v1 = () => ({ layout: null, revision: 0, points: [] });
  serveur.titan_lab_summaries_v1 = () => ({});
  const recus = [];
  serveur.titan_lab_summaries_save_v1 = ({ p_items }) => { recus.push(...p_items); return { saved: p_items.length }; };
  sante = false;
  await M.accorder({ relire: true });
  await M.lireTraces(await M.preparer(ctx()));
  assert.equal("coeur" in recus[0].resume, false);
  assert.doesNotMatch(memoire.get(`titan_labo_traces_v1:${A}`), /coeur/);
  assert.equal("coeur" in M.resumes().s1, false);
  sante = true;
  M.oublierCoeur();
  assert.equal(L.aLire(ctx()).length, 1);
});
test("l'accord retiré efface le cœur de cet appareil, et garde le reste", async () => {
  compte(A, { logs: [course("s1", 3)] });
  avecTraces(["s1"]);
  await M.lireTraces(await M.preparer(ctx()));
  assert.match(memoire.get(`titan_labo_traces_v1:${A}`), /coeur/);
  sante = false;
  M.oublierCoeur();
  assert.doesNotMatch(memoire.get(`titan_labo_traces_v1:${A}`), /coeur/);
  assert.ok(M.resumes().s1.metres > 0);
});

test("les résumés du compte évitent de relire les traces, et un résumé faux n'entre pas", async () => {
  compte(A, { logs: [course("s1", 3), course("s2", 10)] });
  avecTraces(["s1"]);
  await M.lireTraces(await M.preparer(ctx()));
  const bon = M.resumes().s1;
  compte(B, { logs: [course("s1", 3), course("s2", 10)] });
  serveur.titan_lab_summaries_v1 = () => ({ s1: bon, s2: { v: 1, secondes: "beaucoup" } });
  avecTraces(["s2"]);
  const reste = await M.preparer(ctx());
  assert.deepEqual(reste.map((x) => x.id), ["s2"]);
  assert.deepEqual(M.resumes().s1, bon);
});

test("arrêter garde ce qui est lu ; le réseau perdu se dit ; un autre compte arrête tout", async () => {
  compte(A, { logs: Array.from({ length: 6 }, (_, i) => course(`s${i}`, 3 + i)) });
  avecTraces(["s0", "s1", "s2", "s3", "s4", "s5"]);
  const liste = await M.preparer(ctx()), arret = new AbortController();
  const r = await M.lireTraces(liste, { arret, surUne: (n) => { if (n === 2) arret.abort(); } });
  assert.deepEqual(r, { faites: 2, restent: liste.slice(2) });
  assert.equal(L.aLire(ctx()).length, 4);
  serveur.titan_route_get_v1 = () => { throw new Error("Failed to fetch"); };
  await assert.rejects(M.lireTraces(await M.preparer(ctx())), /RESEAU/);
  assert.equal(L.aLire(ctx()).length, 4, "une panne n'est pas une trace absente");
  serveur.titan_route_get_v1 = () => { state.user.id = B; return { track: trace() }; };
  assert.deepEqual((await M.lireTraces(liste.slice(2))).restent, liste.slice(2));
  assert.equal(memoire.has(`titan_labo_traces_v1:${B}`), false);
  navigator.onLine = false; state.user.id = A; state.history = [course("neuve", 1)];
  await assert.rejects(M.preparer(ctx()), /RESEAU/);
});

test("les cycles commencés, le plus récent d'abord ; un cycle à venir ne se compare pas", () => {
  compte(A);
  assert.deepEqual(M.cycles(NOW).map((c) => c.id), ["b", "a"]);
  assert.equal(ctx().cycle.id, "b");
  assert.equal(ctx({ cycle: "a" }).cycle.id, "a");
});
