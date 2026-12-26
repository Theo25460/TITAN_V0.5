/* Preview only: what the server would answer to « Mon coach » and « Espace coach ». #MyCoach: a coach follows this account;
   #MyCoach?qui=personne: nobody; #MyCoach?qui=deux: two coaches; #Coach: this account follows eight athletes; #Coach?qui=pause: an offer that ended.
   `drapeaux=tous` opens the six coaching flags closed in production. The same invented people as the website's fixture. */
import { previewState } from "./state";

const MINE = ["MyCoach", "Coach", "CoachTalk"];
const p = previewState.params;
export const coaching = MINE.includes(previewState.route) || !!p.coach;
const tous = p.drapeaux === "tous";
export const drapeauxCoach = coaching ? Object.fromEntries([["screens.coachtools", true], ["screens.coachanalysis", true], ...["followup", "feedback", "programs", "cycle_report", "groups", "review"].map((f) => [`screens.coach_${f}`, tous])]) : {};
const at = (days: number, h = 9, m = 12) => { const d = new Date(Date.now() + days * 86_400_000); d.setHours(h, m, 0, 0); return d.toISOString(); };
const day = (days: number) => at(days, 12).slice(0, 10);
const lundi = -((new Date().getDay() + 6) % 7);
const ME = "owner-a";

const lien = (id: string, over: object) => ({ id, athlete_id: ME, athlete_name: "Camille R.", coach_id: `coach-${id}`, coach_name: "", paused: false, sport: null, since_date: day(-60), accepted_at: at(-60), revision: 4, share_details: true, share_notes: true, ...over });
const mien = lien("helene", { coach_name: "Hélène Marchetti" });
const second = lien("karim", { coach_name: "Karim Benali", sport: "bouldering", accepted_at: at(-12), share_details: false, share_notes: false });
const SPORTIFS: [string, string | null][] = [["Inès Belkacem", null], ["Maximilien de La Rochefoucauld", "bouldering"], ["Théo Marchand", "running"], ["Anne-Sophie Lefèvre-Dumoulin", null], ["Yanis O.", "cycling"], ["Clémence Aubert", "swimming"], ["Baptiste Roussel", "muscu_gym"], ["Sélène Karaca", null]];
const pause = p.qui === "pause";
const suivis = SPORTIFS.map(([athlete_name, sport], i) => lien(`s${i}`, { athlete_id: `sportif-${i}`, athlete_name, sport, coach_id: ME, coach_name: "Camille R.", paused: pause ? i > 2 : false, accepted_at: at(-20 - i), share_effort: i === 0 }));
const task = (id: string, status: string, title: string, sport: string, offset: number, instructions = "") => ({ id, status, title, sport, planned_date: day(offset), created_at: at(offset - 6), revision: 1, instructions });
const taches = [
  task("t1", "proposed", "Sortie longue vallonnée, 1 h 45", "trail", 5, "Reste en endurance fondamentale : tu dois pouvoir parler. Marche dans les montées raides, relance en haut. Emporte 500 ml d’eau."),
  task("t2", "accepted", "Fractionné court 10 × 300 m", "running", 2, "Échauffement 20 min, puis 10 × 300 m, récupération 1 min 15 en trottinant."),
  task("t3", "completed", "Renforcement jambes et gainage", "muscu_gym", -3),
  task("t4", "declined", "Côtes longues 6 × 3 min", "running", -8),
  task("t5", "completed", "Footing de récupération 40 min", "running", -10),
  ...(previewState.route === "SessionResult" ? [task("t6", "accepted", "Côtes courtes", "running", 0), ...(p.deux ? [task("t7", "accepted", "Footing facile", "running", -1)] : [])] : []),
];
/** F9: what the coach suggested to the first athlete last week and this week; « Reprendre sa semaine » sends it seven days later. */
const reprises = [["Footing", "running", 0, "completed"], ["Côtes 8 × 1 min", "running", 2, "completed"], ["Piste", "running", 3, "declined"], ["Sortie longue", "trail", 5, "accepted"]].flatMap(([titre, sport, n, etat], i) =>
  [task(`r${i}`, String(etat), String(titre), String(sport), lundi - 7 + Number(n), i ? "" : "Souple, 45 minutes."), ...(i === 1 ? [task(`c${i}`, "accepted", "Fractionné court", "running", lundi + Number(n))] : [])]);
const dit = (id: string, body: string, quand: string, mine: boolean, read = true) => ({ id, body, at: quand, mine, read });
const messages: Record<string, object[]> = {
  helene: [
    dit("m1", "Bravo pour le 10 km de dimanche, belle gestion de course. On garde une semaine légère avant de relancer.", at(-2, 9), false),
    dit("m2", "Merci ! Les jambes étaient lourdes sur la fin. Je peux déplacer le fractionné à jeudi ?", at(-2, 12), true),
    dit("m3", "Oui, jeudi c’est très bien. Pense à dormir.", at(-1, 8), false),
    dit("m4", "Noté, je me couche plus tôt cette semaine.", at(-1, 20), true, false),
  ],
  s0: [dit("n1", "Le fractionné de jeudi passe bien ?", at(-2, 18), true), dit("n2", "Oui, jambes légères. Je le garde.", at(-1, 19), false, false)],
};
const seance = (id: string, sport: string, days: number, minutes: number, unit = "min", val = minutes, rpe = 0) => ({ id, sport, date: at(days, 18), val, unit, details: { duration: minutes, ...(rpe ? { bio: { rpe } } : {}) } });
const seances = [seance("a", "running", -1, 46, "km", 8.4, 5), seance("b", "muscu_gym", -3, 60, "min", 60, 7), seance("c", "trail", -5, 105, "km", 14.2, 8), seance("d", "running", -8, 38, "km", 7), seance("e", "bouldering", -11, 90)];
/** `coach=1` on any other screen: what this phone remembers of the coach (Planning, Accueil, Profil, bell, a session just saved, Confidentialité).
    `coach=2`: this account is the coach. */
export const memoire = p.coach ? { coaches: p.coach === "2" ? [] : [{ id: "helene", name: "Hélène Marchetti" }], space: p.coach === "2", sessions: p.coach === "2" ? [] : taches.slice(0, 2).map((x) => ({ id: x.id, link: "helene", title: x.title, sport: x.sport, day: x.planned_date, state: x.status as "proposed" | "accepted" })) } : null;
const suite = (r: { id: string }, over: object = {}) => ({ ...r, link_id: "helene", coach_name: "Hélène Marchetti", state: "awaiting", moved_date: null, effective_date: day(5), done_date: null, gap_days: null, done_declared_at: null, accepted_version: null, pending_change: null, linked: null, history: [{ k: "proposed", at: at(-1) }], candidates: null, link_state: "active", can_act: true, state_key: "x", ...over });

/** coach_assignments: what is planned with the athletes; the fifth one declined. */
export const prevuesCoach = () => suivis.flatMap((l, i) => [-6, -4, 2].map((n, k) => ({ link_id: l.id, title: "Côtes courtes", sport: l.sport ?? "running", planned_date: day(n), status: k === 0 ? "completed" : k === 2 && i === 4 ? "declined" : "accepted" })));

export function reponseCoach(name: string, args: { p_action?: string; p_data?: { link_id?: string }; p_link?: string }): unknown {
  const moi = p.coach === "2" || previewState.route === "Coach" || (previewState.route === "CoachTalk" && String(p.suivi).startsWith("s"));
  const links = moi ? suivis : p.qui === "personne" ? [] : p.qui === "deux" ? [mien, second] : [mien];
  switch (name) {
    case "titan_feature_flags_v1": return { flags: { "screens.live": true, "screens.seasons": true, ...drapeauxCoach } };
    case "titan_coach_portal":
      if (args.p_action === "snapshot") return { owner: ME, capacity: moi ? (pause ? 3 : 15) : 3, seatsUsed: moi ? 8 : 0, plan: moi && !pause ? { plan: "coach_pro", seats: 15 } : null, invites: [], links, effort: true };
      if (args.p_action === "assignments") return args.p_data?.link_id === "helene" ? { revision: 4, total: taches.length, rows: taches } : args.p_data?.link_id === "s0" ? { revision: 4, total: reprises.length, rows: reprises } : { revision: 4, total: 0, rows: [] };
      // The effort is there only when the athlete opened it: the first one did.
      if (args.p_action === "sessions") return { revision: 4, total: seances.length, rows: args.p_data?.link_id === "s0" ? seances : seances.map(({ details: { duration }, ...x }) => ({ ...x, details: { duration } })) };
      if (args.p_action === "preview") return { coach_name: "Hélène Marchetti" };
      return { ok: true };
    case "titan_coach_messages_v1": return { more: args.p_link === "helene", rows: messages[args.p_link ?? ""] ?? [] };
    case "titan_coach_unread_v1": return p.coach === "1" ? { helene: 1 } : { s0: 1 };
    case "titan_coach_last_sessions_v1": return Object.fromEntries(suivis.map((l, i) => [l.id, i === 3 ? null : at(i === 5 ? -23 : -1 - (i % 3), 18)]));
    case "titan_coach_checkins_v1": return { rows: [{ week: day(lundi - 7), scores: { fatigue: 4, energy: 3, sleep: 2, motivation: 4 }, note: null, shared: true }, { week: day(lundi - 14), scores: { fatigue: 2, energy: 4, sleep: 4, motivation: 4 }, note: "Bonne récupération.", shared: false }] };
    case "titan_coach_followup_v1":
      if (args.p_action === "queue") return { owner: ME, rows: [{ id: "q1", link_id: "s1", athlete_name: "Maximilien de La Rochefoucauld", title: "Cinq blocs à travailler", sport: "bouldering", state: "awaiting", status: "proposed", coach_next: "wait" }], paused: 0 };
      return { owner: ME, today: day(0), links: [], rows: [suite(taches[0]!), suite(taches[1]!, { state: "planned", effective_date: day(2) })] };
    case "titan_coach_feedback_v1": return { owner: ME, rows: [] };
    case "titan_coach_program_v1": return { owner: ME, plans: [] };
    case "titan_coach_cycle_v1": return { owner: ME, reports: [] };
    default: return null;
  }
}
