/* Preview only: twelve weeks of a plausible multisport athlete, deterministic (no Math.random). */
import type { TrainingLog } from "../src/core/types";
import { adventure as baseAdventure, archived, atelier as baseAtelier, goals as baseGoals, profile as baseProfile, social as baseSocial } from "../test-fixtures/data";
import { pieces } from "./soin";
import { JOURS, MAGASIN, OWNER, previewState, REPERES, SPORTS_JOURS } from "./state";

const at = (daysAgo: number, hour: number) => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 15, 0, 0);
  return d.toISOString();
};

let n = 0;
function session(daysAgo: number, sport: string, val: number, unit: string, minutes: number, details: TrainingLog["details"] = {}): TrainingLog {
  n += 1;
  const xp = Math.round(minutes * 10.5);
  return {
    id: `p0000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    client_event_id: `p1000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    user_id: "owner-a",
    sport,
    category: "cardio",
    val,
    unit,
    xp,
    date: at(daysAgo, 7 + (n % 12)),
    details: { duration: minutes, ...details, credits: Math.floor(xp / 10) },
    revision: 1,
    syncStatus: "confirmed",
    created_at: at(daysAgo, 20),
  };
}

const list: TrainingLog[] = [];
// A runner who builds up over twelve weeks, lifts twice a week and climbs on weekends; one lighter week (week 5).
for (let week = 11; week >= 0; week -= 1) {
  const base = week * 7;
  const light = week === 5;
  const km = 6 + (11 - week) * 0.45;
  list.push(session(base + 1, "running", Math.round(km * 10) / 10, "km", Math.round(km * 5.6), { bio: { rpe: 6 } }));
  if (!light) list.push(session(base + 3, "muscu_gym", 2400 + (11 - week) * 120, "kg", 50, { exercises: [{ name: "Tractions", kind: "weighted", setRows: [10, 9, 8, 7].map((reps) => ({ weight: 0, reps, rir: 2 })) }, { name: "Squat", kind: "weighted", setRows: [{ weight: 80 + (11 - week) * 2, reps: 5, rir: 2 }], sets: 3, reps: 5, totalReps: 15, volume: 1500, weight: 80 + (11 - week) * 2 }] }));
  if (!light && week % 2 === 0) list.push(session(base + 5, "bouldering", 90, "min", 90, { extras: { grade_system: "Fontainebleau bloc", max_done: week < 4 ? "6b" : "6a+", successful_routes: 6 } }));
  if (week % 3 === 1) list.push(session(base + 6, "swimming", 1500, "m", 38));
  if (week < 4) list.push(session(base + 4, "running", 12 + (3 - week), "km", 64 + (3 - week) * 5, { note: "Sortie longue" }));
}
list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

// eslint-disable-next-line @typescript-eslint/no-require-imports
const huitSports = () => { const { SPORTS, journal } = require("../../tests/fixtures/reperes.cjs"); return (SPORTS as string[]).flatMap((s) => journal(s, new Date()) as TrainingLog[]).map((l) => ({ ...l, user_id: OWNER })).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()); };
const journees = (n: number) => Array.from({ length: n }, (_, i) => session(i, SPORTS_JOURS[(n - 1 - i) % SPORTS_JOURS.length]!, 45, "min", 45));
export const logs = JOURS !== null ? journees(JOURS) : REPERES ? huitSports() : list;
export { archived };
/** Un ami a partagé une séance il y a deux heures : la dernière rangée de l'Accueil. */
const partages = { ...baseSocial, moments: [{ id: "m9", kind: "session", title: "12 km de trail", detail: "1 h 24", sport: "trail", created_at: new Date(Date.now() - 2 * 3_600_000).toISOString(), mine: false, visibility: "friends", author: { id: "f9", name: "Hélène", avatar: "campfire" }, cheers: 0, cheered: false }, ...baseSocial.moments] };
/** The pictures of the stores: the same friends, alive this week, and the words they wrote in the language of the picture. */
const magasin = () => {
  const mots = { fr: ["12 km de trail", "Course à pied, 10 km", "55 min d’effort"], en: ["12 km trail run", "Running, 10 km", "55 min of effort"], de: ["12 km Trail", "Laufen, 10 km", "55 Min. Einsatz"] }, langue = (/[?&]lang=(en|de)/.exec(location.hash)?.[1] ?? "fr") as keyof typeof mots;
  const [trail, course, effort] = mots[langue], il_y_a = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString(), [m9, m1, m2] = partages.moments, [lea, max] = baseSocial.friends;
  return { ...partages,
    friends: [{ ...lea!, avatar: "memory_tree", last_active: il_y_a(20).slice(0, 10) }, { ...max!, level: 9, week_days: 2, last_active: il_y_a(1).slice(0, 10) }, { ...max!, id: "f9", name: "Hélène", avatar: "campfire", level: 12, week_days: 4, last_active: il_y_a(1).slice(0, 10) }],
    moments: [{ ...m9!, title: trail!, cheers: 3 }, { ...m1!, title: course!, detail: effort!, created_at: il_y_a(17) }, { ...m2!, created_at: il_y_a(41), author: { ...m2!.author, avatar: "memory_tree" } }] };
};
export const social: typeof partages = MAGASIN ? magasin() as typeof partages : partages;
/* One account, the same figures on every screen: level 7 and 2 380 credits on the QG, the profile, the career and the Atelier; with a village, its coins. */
const LEVEL = 7, CREDITS = pieces ?? 2380;
// One strength routine, as the website keeps it: the form opens on it with #SessionForm?sport=muscu_gym&routine=haut.
const gymRoutines = [{ id: "haut", label: "Haut du corps", exercises: [
  { name: "Squat", kind: "weighted", setRows: Array.from({ length: 4 }, () => ({ weight: "", reps: "" })) },
  { name: "Tractions", kind: "weighted", setRows: Array.from({ length: 4 }, () => ({ weight: "", reps: "" })) },
  { name: "Rowing barre", kind: "weighted", setRows: Array.from({ length: 3 }, () => ({ weight: "", reps: "" })) },
] }];
// Sans cadre acheté : le portrait des captures est celui d'un compte qui commence.
export const profile = { ...baseProfile, appearance: { frame: "frame-standard" }, is_elite: previewState.params.plus === "1", username: "Camille", level: LEVEL, xp: 1850, credits: CREDITS, game_state: { ...baseProfile.game_state, user: { ...baseProfile.game_state?.user, gymRoutines } } };
export const adventure = {
  ...baseAdventure, level: LEVEL, xp: 1850, next_level_xp: 6275, credits: CREDITS,
  // The archipelago is at chapter 9: its first eight beacons are lit (the test fixture only lights the valley's).
  rewards: [...baseAdventure.rewards, ...Array.from({ length: 8 }, (_, i) => ({ world: "marees", chapter: i + 1, earned_at: at(40 - i * 4, 19) }))],
};
/** `plus=1`: TITAN+ is on, renewed in twelve days (the offer, and the sheet that says how to stop it). */
const PLUS = previewState.params.plus === "1";
export const atelier = { ...baseAtelier, credits: CREDITS, level: LEVEL, ...(PLUS ? { plus: { active: true, status: "active", renews_at: new Date(Date.now() + 12 * 86_400_000).toISOString(), ends_at: null } } : {}) };
/* The test fixtures are dated around a fixed week; here the goals follow today, so a goal listed « En cours » has not ended. */
const dayKey = (daysAgo: number) => at(daysAgo, 12).slice(0, 10);
export const goals = baseGoals.map((g) => ({ ...g, start_date: dayKey(10), end_date: dayKey(g.archived_at ? -20 : -18), archived_at: g.archived_at ? at(2, 18) : null }));
