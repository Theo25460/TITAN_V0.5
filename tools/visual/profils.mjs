// Les six profils de démonstration (HUMAN DESIGN III, lot L0), partagés par les captures, les relevés de mesure et les parcours navigateur.
// Tout part de la personne régulière de fixture-connected.mjs. Données inventées seulement ; chaque date suit le jour du test.
//   import { profil } from "./profils.mjs"; const donnees = profil("coach");  puis connectedScript(donnees), voir fixture-connected.mjs.
import { createRequire } from "node:module";
import { buildConnectedData, buildHistory } from "./fixture-connected.mjs";

const effort = createRequire(import.meta.url)("../../js/core/effort.js");

export const PROFILS = ["nouveau", "occasionnel", "regulier", "avance", "abonne", "coach"];
/** Les noms employés par les relevés de l'audit. */
const ANCIENS = { new: "nouveau", occasional: "occasionnel", regular: "regulier", advanced: "avance", premium: "abonne" };
const JOUR = 86400000;

/** Tous les drapeaux ouverts : une reconstruction regarde aussi ce qui n'est pas encore ouvert en production. */
export const DRAPEAUX = Object.fromEntries("ads.android ads.android.interstitial auth.google screens.activityhub screens.buddy screens.clubs screens.coachanalysis screens.coachcalendar screens.coachexport screens.coachtools screens.coachworkspace screens.commonquest screens.consultations screens.cordee screens.digest screens.duels screens.factions screens.friendlinks screens.garmin screens.gpxterrain screens.intents screens.live screens.pantheon screens.ranking screens.routes screens.seasons screens.worldgoal".split(" ").map((k) => [k, true]));

const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** Le niveau suit la règle de l'application (js/core/effort.js), à partir de l'XP des séances livrées avec le profil. */
function niveau(d) {
  const { level, xp, next } = effort.levelFromTotal(d.history.reduce((n, l) => n + l.xp, 0));
  Object.assign(d.profile, { level, xp }); Object.assign(d.rpc.titan_get_progression_snapshot[0], { level, xp });
  Object.assign(d.rpc.titan_adventure_snapshot, { level, xp, next_level_xp: next }); d.rpc.titan_atelier.level = level;
  const carriere = d.rpc.titan_journey_snapshot_v1.career; carriere.level = level;
  for (const m of carriere.milestones) m.earnedAt = level >= m.level ? m.earnedAt || d.history.at(-1).date : null;
}

/** Peu ou pas d'histoire : ni réglage, ni achat, ni entourage. `garder` : le nombre de séances ; `commence` : le premier monde est ouvert. */
function debut(d, { garder, credits, commence }) {
  const r = d.rpc, a = r.titan_adventure_snapshot, premiere = () => d.history.at(-1).date;
  d.history = d.history.filter((_, i) => i % 6 === 1).slice(0, garder); niveau(d);
  d.profile.credits = r.titan_get_progression_snapshot[0].credits = r.titan_atelier.credits = a.credits = credits;
  d.profile.streak_count = 0; r.titan_atelier.week_credits = 0;
  Object.assign(d.profile.game_state.user, { weeklyGoalSessions: 2, schedule: {} }); d.profile.appearance = {}; r.titan_atelier.appearance = {};
  for (const i of r.titan_atelier.items) if (i.unlock !== "default") i.owned = i.permanent = false;
  d.goals = [];
  // L'aventure : rien, ou le premier monde à sa première balise.
  a.quest_rewards = []; a.rewards = []; a.selected_world = "aube";
  for (const c of a.campaigns) { const debute = commence && c.id === "aube"; Object.assign(c, { chapter: debute ? 1 : 0, started_at: debute ? premiere() : null, completed_at: null, evidence: { days: 0, effort: 0, source_ids: [] }, quests: null, target: debute ? 1 : 0, effort_target: 0, main_objective: debute ? { version: 1, days: 1, effort: 0, frozen_at: premiere() } : null }); }
  for (const c of Object.values(r.titan_adventure_rpg_snapshot_v1.cases)) Object.assign(c, { active: false, chapter: 0, target: 0, days: 0, effort: 0, familyTitles: [], rewards: [], milestones: [] });
  // Les pas : aucune source reliée.
  const j = r.titan_journey_snapshot_v1; j.totalSteps = 0; j.today = { ...j.today, steps: 0, sources: [] }; for (const x of j.discoveries) x.earnedAt = null;
  r.titan_daily_activity_v1.__rows = []; r.titan_sources_v1 = []; r.titan_garmin_status_v1 = { linked: false, dailies_authorized: false };
  const q = r.titan_periodic_quests_v1; Object.assign(q.week, { progress: { days: 0 }, complete: false }); Object.assign(q.month, { progress: { sports: 0 }, complete: false }); q.souvenirs = { weeks: 0, months: 0 };
  // Les autres : personne encore.
  const so = r.titan_social_overview; for (const k of Object.keys(so)) if (Array.isArray(so[k])) so[k] = []; so.guild = null;
  if (so.expedition) Object.assign(so.expedition, { me: { joined: false, minutes: 0, days: 0, personal_done: false } });
  r.titan_buddy_v1 = { status: "none" }; r.titan_get_my_guild = r.titan_displayed_title = null; r.titan_club_my_v1 = []; r.titan_showcase_v1 = []; r.titan_expedition_titles = [];
  r.titan_challenge_links_v1 = { mine: [], ended: [] }; Object.assign(r.titan_ranking_v1, { optedIn: false, entries: [] });
  r.titan_intents_v1 = { mine: null, friends: [] }; r.titan_faction_v1.mine = r.titan_faction_v1.joinedAt = r.titan_faction_v1.canChangeAt = null;
  Object.assign(r.titan_season_v1.current, { joined: false, myMinutes: 0, myDays: 0 }); for (const s of r.titan_season_v1.archive) s.mine = null;
  Object.assign(r.titan_common_quest_v1, { joined: false, mine: 0 }); Object.assign(r.titan_world_goal_v1, { joined: false, mine: 0 });
  r.titan_pantheon_v1.entries = r.titan_pantheon_v1.entries.filter((e) => !e.me); r.titan_pantheon_v1.mine = false; r.titan_pioneer_v1 = { granted: false };
  for (const p of r.titan_polls_v1) p.myVote = null; for (const p of r.titan_roadmap_v1) p.mine = false;
  Object.assign(r.titan_coach_portal.cases, { snapshot: { capacity: 3, seatsUsed: 0, plan: null, invites: [], links: [] }, sessions: { __by: "p_data.link_id", cases: {} }, assignments: { __by: "p_data.link_id", cases: {} } });
  r.titan_coach_templates_v1 = [];
}

/** Cinq périodes de six mois à la suite : environ six cents séances sur deux ans et demi. */
function longueHistoire(d) {
  const base = d.history;
  d.history = [0, 1, 2, 3, 4].flatMap((y) => base.map((l, i) => { const id = uid(200000 + y * 1000 + i), date = new Date(new Date(l.date).getTime() - y * 185 * JOUR).toISOString(); return { ...l, id, client_event_id: id, date, created_at: new Date(new Date(l.created_at).getTime() - y * 185 * JOUR).toISOString(), details: { ...l.details, client_event_id: id, performedAt: date } }; }));
  niveau(d);
}

function abonnement(d, now) {
  const fin = new Date(now.getTime() + 20 * JOUR).toISOString(), s = d.rpc.titan_get_progression_snapshot[0];
  d.analyses = true;
  d.profile.is_elite = s.is_elite = true; d.profile.elite_ends_at = fin;
  d.rpc.titan_atelier.plus = { active: true, status: "active", renews_at: fin, ends_at: null };
  for (const i of d.rpc.titan_atelier.items) if (i.unlock === "plus") i.owned = true;
}

/* Huit suivis : [nom, sport partagé (null = tous), jours depuis la dernière séance (null = aucune), séances, jours depuis le début du suivi,
   propositions [état, titre, sport, dans n jours]]. De la personne très active à celle qui vient d'arriver, avec des noms longs. */
const SPORTIFS = [
  ["Maximilien de La Rochefoucauld", "bouldering", 0, 9, 90, [["proposed", "Cinq blocs à travailler, quatre essais chacun", "bouldering", 3], ["completed", "Volume facile, quinze blocs", "bouldering", -6]]],
  ["Inès Belkacem", null, 1, 14, 210, [["accepted", "Fractionné 10 × 300 m", "running", 1], ["completed", "Footing 40 min", "running", -4], ["completed", "Renforcement des jambes", "muscu_gym", -9]]],
  ["Théo Marchand", "running", 2, 7, 45, [["accepted", "Sortie longue 1 h 20", "running", 4]]],
  ["Anne-Sophie Lefèvre-Dumoulin", null, 3, 11, 320, []],
  ["Yanis O.", "cycling", 13, 2, 60, [["proposed", "Reprise douce 45 min", "cycling", 0]]],
  ["Clémence Aubert", "swimming", 5, 4, 120, [["declined", "Technique, 12 × 50 m", "swimming", -2]]],
  ["Baptiste Roussel", "muscu_gym", 22, 1, 75, [["accepted", "Haut du corps", "muscu_gym", -15]]],
  ["Sélène Karaca", null, null, 0, 2, [["proposed", "Première séance, comme tu veux", "running", 2]]],
];
function huitSportifs(d, now) {
  const cas = d.rpc.titan_coach_portal.cases, iso = (j) => new Date(now.getTime() + j * JOUR).toISOString(), jour = (j) => iso(j).slice(0, 10), modele = buildHistory(now);
  const liens = SPORTIFS.map(([nom, sport, , , debutSuivi], k) => ({ id: uid(6100 + k), athlete_id: uid(6200 + k), coach_id: d.owner, coach_name: d.profile.username, athlete_name: nom, since_date: jour(-debutSuivi), accepted_at: iso(-debutSuivi), revision: 1 + (k % 3), sport, share_details: k % 2 === 0, share_notes: k === 1 }));
  cas.snapshot = { capacity: 15, seatsUsed: liens.length, plan: { plan: "coach_pro", seats: 15, endsAt: iso(24) }, invites: [{ id: uid(631), created_at: iso(-2), expires_at: iso(5) }], links: liens };
  cas.sessions.cases = {}; cas.assignments.cases = {};
  liens.forEach((l, k) => {
    const [, sport, dernier, combien, , propositions] = SPORTIFS[k], pratiques = modele.filter((s) => !sport || s.sport === sport);
    const rows = Array.from({ length: combien }, (_, i) => { const s = pratiques[(k * 3 + i) % pratiques.length]; return { id: uid(63000 + k * 100 + i), sport: s.sport, date: new Date(now.getTime() - (dernier + i * 2.5) * JOUR - 2 * 3600000).toISOString(), val: s.val, unit: s.unit, details: l.share_details ? { ...s.details, note: l.share_notes ? s.details.note : "" } : { duration: s.details.duration } }; });
    cas.sessions.cases[l.id] = { revision: l.revision, total: rows.length, rows: rows.slice(0, 20) };
    const taches = propositions.map(([status, title, pour, dans], i) => ({ id: uid(64000 + k * 10 + i), status, title, sport: pour, planned_date: jour(dans), created_at: iso(dans - 6), revision: 1, instructions: null }));
    cas.assignments.cases[l.id] = { revision: l.revision, total: taches.length, rows: taches };
  });
  const [, ines] = liens, dit = (n, body, jours, mine, read) => ({ id: uid(6500 + n), body, at: iso(jours), mine, read });
  d.rpc.titan_coach_messages_v1.cases = { [ines.id]: { more: false, rows: [dit(1, "Le fractionné de jeudi passe bien ?", -2, true, true), dit(2, "Oui, jambes légères. Je le garde.", -1, false, false)] } };
  d.rpc.titan_coach_unread_v1 = { [ines.id]: 1 };
  d.rpc.titan_coach_checkins_v1.cases = {}; d.rpc.titan_coach_checkins_v1.default = { rows: [] };
}

/** Les données d'un compte simulé et connecté. `flags: "production"` garde les drapeaux de la production ; par défaut, tous sont ouverts. */
export function profil(nom, { now = new Date(), flags = "tous" } = {}) {
  const cle = ANCIENS[nom] || nom;
  if (!PROFILS.includes(cle)) throw new Error(`Profil inconnu : ${nom} (${PROFILS.join(", ")})`);
  const d = buildConnectedData({ now, live: flags !== "production" });
  if (flags !== "production") { Object.assign(d.flags, DRAPEAUX); Object.assign(d.rpc.titan_feature_flags_v1.flags, DRAPEAUX); }
  if (cle === "nouveau") debut(d, { garder: 0, credits: 0, commence: false });
  if (cle === "occasionnel") debut(d, { garder: 7, credits: 140, commence: true });
  if (cle === "avance") longueHistoire(d);
  if (cle === "abonne") abonnement(d, now);
  if (cle === "coach") huitSportifs(d, now);
  // Les totaux annoncés par le serveur simulé sont ceux de l'historique livré avec.
  const s = d.rpc.titan_get_progression_snapshot[0], depuis = (j) => d.history.filter((l) => now - new Date(l.date) < j * JOUR).length;
  s.training_total = d.history.length; s.training_7d = depuis(7); s.training_30d = depuis(30); s.last_training_at = d.history[0]?.date ?? null;
  return d;
}
