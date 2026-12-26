// HUMAN DESIGN III, lot L0 : les six profils de démonstration, partagés par les captures, les relevés et les parcours.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { PROFILS, profil } from "../tools/visual/profils.mjs";
import { analysesDemo } from "../tools/visual/analyses-demo.mjs";
const require = createRequire(import.meta.url);

const maintenant = new Date("2026-11-18T10:00:00Z"), JOUR = 86400000;
const construire = (nom, now = maintenant) => profil(nom, { now });

test("les six profils existent, chacun se construit et reste un objet simple", () => {
  assert.deepEqual(PROFILS, ["nouveau", "occasionnel", "regulier", "avance", "abonne", "coach"]);
  for (const nom of PROFILS) { const d = construire(nom); assert.deepEqual(JSON.parse(JSON.stringify(d)).history.length, d.history.length); }
  assert.throws(() => profil("inconnu"), /Profil inconnu/);
});

test("chaque profil raconte une situation différente", () => {
  const n = Object.fromEntries(PROFILS.map((nom) => [nom, construire(nom)]));
  assert.equal(n.nouveau.history.length, 0);
  assert.ok(n.occasionnel.history.length >= 5 && n.occasionnel.history.length <= 10);
  assert.ok(n.regulier.history.length >= 100);
  assert.ok(n.avance.history.length >= 500);
  assert.equal(new Set(n.avance.history.map((l) => l.id)).size, n.avance.history.length, "aucun identifiant en double");
  assert.equal(n.abonne.profile.is_elite, true);
  for (const nom of ["nouveau", "occasionnel", "regulier", "avance"]) assert.ok(!n[nom].profile.is_elite, nom);
  for (const nom of ["nouveau", "occasionnel"]) assert.deepEqual(n[nom].rpc.titan_club_my_v1, [], nom);
});

test("le nombre de séances annoncé est celui de l'historique, pour chaque profil", () => {
  for (const nom of PROFILS) {
    const d = construire(nom), s = d.rpc.titan_get_progression_snapshot[0], depuis = (j) => d.history.filter((l) => maintenant - new Date(l.date) < j * JOUR).length;
    assert.equal(s.training_total, d.history.length, nom);
    assert.equal(s.training_7d, depuis(7), nom);
    assert.equal(s.training_30d, depuis(30), nom);
    assert.equal(s.last_training_at, d.history[0]?.date ?? null, nom);
    assert.equal(s.level, d.profile.level, nom);
    assert.equal(s.xp, d.profile.xp, nom);
  }
});

test("un nouveau compte est vraiment neuf : aucun pas, aucun ami, aucun monde, aucun niveau hérité", () => {
  const { rpc: r, goals } = construire("nouveau");
  assert.equal(r.titan_adventure_snapshot.level, 1); assert.equal(r.titan_adventure_snapshot.xp, 0);
  assert.ok(r.titan_adventure_snapshot.next_level_xp > 0 && r.titan_adventure_snapshot.next_level_xp < 2000);
  for (const c of r.titan_adventure_snapshot.campaigns) assert.equal(c.chapter, 0);
  assert.deepEqual(r.titan_adventure_snapshot.rewards, []); assert.deepEqual(r.titan_adventure_snapshot.quest_rewards, []);
  assert.equal(r.titan_journey_snapshot_v1.totalSteps, 0); assert.deepEqual(r.titan_daily_activity_v1.__rows, []); assert.deepEqual(r.titan_sources_v1, []);
  assert.ok(r.titan_journey_snapshot_v1.discoveries.every((x) => x.earnedAt === null));
  assert.deepEqual(r.titan_social_overview.friends, []); assert.deepEqual(r.titan_social_overview.guild ?? null, null);
  assert.equal(r.titan_intents_v1.mine, null); assert.equal(r.titan_season_v1.current.joined, false); assert.equal(r.titan_ranking_v1.optedIn, false);
  assert.deepEqual(r.titan_coach_portal.cases.snapshot.links, []); assert.deepEqual(goals, []);
});

test("le niveau suit la règle de l'application, pour chaque profil", () => {
  const E = createRequire(import.meta.url)("../js/core/effort.js");
  for (const nom of PROFILS) { const d = construire(nom); assert.equal(d.rpc.titan_adventure_snapshot.level, d.profile.level, nom); assert.equal(d.rpc.titan_adventure_snapshot.next_level_xp, E.levelRequirement(d.profile.level), nom); assert.ok(d.profile.xp < E.levelRequirement(d.profile.level), nom); }
});

test("le coach suit huit sportifs, chacun avec ses séances et ses propositions", () => {
  const d = construire("coach"), cas = d.rpc.titan_coach_portal.cases, suivis = cas.snapshot.links.filter((l) => l.coach_id === d.owner);
  assert.equal(suivis.length, 8);
  assert.equal(new Set(suivis.map((l) => l.id)).size, 8);
  assert.equal(new Set(suivis.map((l) => l.athlete_name)).size, 8);
  assert.ok(cas.snapshot.capacity >= 8 && cas.snapshot.plan, "une offre qui couvre huit places");
  assert.equal(cas.snapshot.seatsUsed, 8);
  for (const l of suivis) {
    const s = cas.sessions.cases[l.id], a = cas.assignments.cases[l.id];
    assert.equal(s.revision, l.revision); assert.equal(a.revision, l.revision);
    assert.ok(s.total >= s.rows.length); assert.equal(a.total, a.rows.length);
    if (l.sport) for (const r of s.rows) assert.equal(r.sport, l.sport, "un partage limité à un sport ne montre que ce sport");
  }
  const jours = suivis.map((l) => cas.sessions.cases[l.id].rows[0]).map((r) => (r ? Math.floor((maintenant - new Date(r.date)) / JOUR) : null));
  assert.ok(jours.includes(null), "un sportif sans séance"); assert.ok(jours.some((j) => j > 10), "un sportif absent depuis plus de dix jours"); assert.ok(jours.some((j) => j !== null && j <= 1), "un sportif actif");
});

test("les dates suivent le jour du test, jamais une date écrite", () => {
  for (const nom of PROFILS) {
    const plusTard = new Date(maintenant.getTime() + 40 * JOUR), a = construire(nom), b = construire(nom, plusTard);
    if (a.history.length) assert.equal(Math.round((new Date(b.history[0].date) - new Date(a.history[0].date)) / JOUR), 40, nom);
    for (const l of a.history) assert.ok(new Date(l.date) <= maintenant, `${nom} : une séance dans le futur`);
  }
});

test("aucune adresse réelle : les données sont inventées", () => {
  for (const nom of PROFILS) for (const m of JSON.stringify(construire(nom)).matchAll(/[\w.+-]+@([\w.-]+)/g)) assert.match(m[1], /example\.(test|com|org)$/, nom);
});

test("le serveur simulé pagine un long carnet comme le vrai : la plus récente d'abord, chaque séance une fois", async () => {
  const { installConnected } = await import("../tools/visual/fixture-connected.mjs");
  const { createRequire } = await import("node:module");
  const H = createRequire(import.meta.url)("../js/core/history-window.js");
  const donnees = profil("avance"), client = { auth: {} };
  globalThis.window = { titanClient: client, addEventListener() {}, fetch: async () => {}, setTimeout, location: { href: "http://127.0.0.1/" } };
  globalThis.localStorage ??= { getItem: () => null, setItem() {} };
  try { installConnected(donnees); } catch { /* la page elle-même n'existe pas ici : seul le client compte */ }
  const { rows, total } = await H.readAll(client, donnees.owner, { pageSize: 250 });
  assert.equal(total, donnees.history.length);
  assert.equal(new Set(rows.map((r) => r.id)).size, donnees.history.length);
  assert.deepEqual(rows.map((r) => r.date), rows.map((r) => r.date).sort().reverse());
});

test("un abonné reçoit des analyses que le site accepte : comparaison, bilans et vues", () => {
  const w = globalThis; w.window = w;
  const d = profil("abonne", { flags: "production" }), demo = analysesDemo({ owner: d.owner, history: d.history });
  require("../js/core/sports.js"); require("../js/core/reports.js"); require("../js/core/analysis-views.js");
  for (const [p_period, p_offset] of [["month", 0], ["month", 1], ["year", 0], ["year", 1]]) {
    const p = { p_period, p_offset, p_timezone: "Europe/Paris" }, { data } = demo.titan_practice_report(p);
    assert.equal(w.TitanReports.valid(data, p, d.owner), true, `${p_period} ${p_offset}`);
  }
  const c = demo.titan_compare_periods({ p_weeks: 12, p_sport: "running", p_timezone: "Europe/Paris" }).data;
  assert.equal(c.recent.series.length, 12); assert.ok(c.recent.sessions > 0); assert.equal(c.previous.to, c.recent.from);
  const p = { p_action: "save", p_id: "00000000-0000-4000-8000-000000000123", p_expected_revision: 0, p_name: "Ma vue", p_kind: "report", p_options: { period: "month", offset: 1 } };
  assert.equal(w.TitanAnalysisViews.validReceipt(demo.titan_mutate_analysis_view(p).data, d.owner, p), true);
  assert.equal(w.TitanAnalysisViews.validList(demo.titan_analysis_views({}).data, d.owner), true);
  assert.equal(profil("regulier").analyses, undefined, "les autres n'ont pas ces réponses");
});
