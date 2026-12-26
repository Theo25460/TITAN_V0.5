/* Un serveur simulé pour les analyses de TITAN+ : les mêmes réponses et les mêmes refus que les fonctions de supabase/migrations
   (titan_compare_periods, titan_practice_report, titan_analysis_views, titan_mutate_analysis_view). Aucun appel ne sort. */
import type { Vue } from "../src/core/analyses";

export const COMPTE = "00000000-0000-4000-8000-000000000123";
type Demande = Record<string, unknown>;
export const serveur = { plus: true, enLigne: true, vide: false, vues: [] as Vue[], appels: [] as [string, Demande][], /** la prochaine réponse de cette fonction */ panne: null as null | ((nom: string) => { data: unknown; error: unknown } | "reseau" | null) };
export const remettre = () => Object.assign(serveur, { plus: true, enLigne: true, vide: false, vues: [], appels: [], panne: null });

const plus = (cle: string, n: number, mois = false) => { const d = new Date(`${cle}T12:00:00Z`); if (mois) d.setUTCMonth(d.getUTCMonth() + n); else d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const REFUS = { version: 1, owner: COMPTE, available: false, reason: "premium_required" };

function comparer({ p_weeks, p_sport, p_timezone }: Demande) {
  const semaines = Number(p_weeks), lundi = "2026-12-21";
  const partie = (from: string, sessions: number, minutes: number) => ({ from, to: plus(from, semaines * 7), sessions, active_days: Math.min(sessions, 5), minutes, estimated_sessions: sessions ? 1 : 0, sources: [],
    series: Array.from({ length: semaines }, (_, k) => ({ from: plus(from, k * 7), to: plus(from, k * 7 + 7), sessions: k ? 0 : sessions, active_days: k ? 0 : Math.min(sessions, 5), minutes: k ? 0 : minutes })) });
  const v = serveur.vide ? 0 : 1;
  return { version: 1, owner: COMPTE, available: true, day_rule: 2, as_of: "2026-12-26T06:00:00Z", timezone: p_timezone, weeks: semaines, sport: p_sport,
    recent: partie(plus(lundi, -semaines * 7), 8 * v, 420 * v), previous: partie(plus(lundi, -semaines * 14), 6 * v, 300 * v) };
}
function bilan({ p_period, p_offset, p_timezone }: Demande) {
  const an = p_period === "year", avant = p_offset === 1;
  const from = an ? (avant ? "2025-01-01" : "2026-01-01") : avant ? "2026-11-01" : "2026-12-01", to = plus(from, an ? 12 : 1, true);
  const taille = an ? 12 : avant ? 30 : 26, v = serveur.vide ? 0 : 1;
  const j = { sessions: 3 * v, active_days: 2 * v, minutes: 150 * v, estimated_sessions: v };
  const series = Array.from({ length: taille }, (_, k) => ({ from: plus(from, k, an), to: plus(from, k + 1, an), sessions: 0, active_days: 0, minutes: 0, estimated_sessions: 0 }));
  if (v) { Object.assign(series[1]!, { sessions: 2, active_days: 1, minutes: 110, estimated_sessions: 1 }); Object.assign(series[3]!, { sessions: 1, active_days: 1, minutes: 40 }); }
  const source = (n: number, sport: string, minutes: number, estimated: boolean, jour: number) => ({ id: `00000000-0000-4000-8000-00000000099${n}`, sport, date: `${series[jour]!.from}T1${n}:00:00Z`, minutes, estimated });
  return { version: 1, owner: COMPTE, available: true, period: p_period, offset: p_offset, timezone: p_timezone, as_of: "2026-12-26T06:00:00Z", from, to, current: !avant, ...j,
    sports: v ? [{ sport: "running", sessions: 2, active_days: 2, minutes: 100, estimated_sessions: 0 }, { sport: "yoga", sessions: 1, active_days: 1, minutes: 50, estimated_sessions: 1 }] : [],
    series, sources: v ? [source(3, "running", 40, false, 3), source(2, "running", 60, false, 1), source(1, "yoga", 50, true, 1)] : [] };
}
const lireVues = () => ({ version: 1, owner: COMPTE, available: serveur.plus, limit: 10, count: serveur.vues.length, views: serveur.vues, ...(serveur.plus ? {} : { reason: "premium_required" }) });
let horloge = 0;
const erreur = (message: string, code = "23514") => ({ data: null, error: { message, code } });
function ecrire(p: Demande) {
  const la = serveur.vues.find((v) => v.id === p.p_id), at = `2026-12-26T06:00:00.${String(++horloge).padStart(6, "0")}Z`;
  if (p.p_action === "delete") {
    if (!la) return erreur("VIEW_NOT_FOUND", "P0002");
    if (la.revision !== p.p_expected_revision) return erreur("VIEW_VERSION_CONFLICT", "PT409");
    serveur.vues = serveur.vues.filter((v) => v !== la);
    return { data: { version: 1, owner: COMPTE, action: "delete", deleted_id: p.p_id }, error: null };
  }
  if (!serveur.plus) return erreur("PREMIUM_REQUIRED", "42501");
  if (serveur.vues.some((v) => v !== la && v.name.toLowerCase() === String(p.p_name).toLowerCase())) return erreur("VIEW_NAME_TAKEN", "23505");
  if (!la && serveur.vues.length >= 10) return erreur("VIEW_LIMIT");
  if (la && la.revision !== p.p_expected_revision) return erreur("VIEW_VERSION_CONFLICT", "PT409");
  const vue = { id: String(p.p_id), name: String(p.p_name), kind: p.p_kind, options: p.p_options, revision: (la?.revision ?? 0) + 1, created_at: la?.created_at ?? at, updated_at: at } as Vue;
  serveur.vues = [vue, ...serveur.vues.filter((v) => v !== la)];
  return { data: { version: 1, owner: COMPTE, action: "save", view: vue }, error: null };
}
export function repondre(nom: string, p: Demande): { data: unknown; error: unknown } {
  serveur.appels.push([nom, p]);
  const panne = serveur.panne?.(nom);
  if (panne === "reseau") throw new TypeError("Network request failed");
  if (panne) return panne;
  if (nom === "titan_analysis_views") return { data: lireVues(), error: null };
  if (nom === "titan_mutate_analysis_view") return ecrire(p);
  if (nom !== "titan_compare_periods" && nom !== "titan_practice_report") return { data: null, error: null };
  if (!serveur.plus) return { data: REFUS, error: null };
  return { data: nom === "titan_compare_periods" ? comparer(p) : bilan(p), error: null };
}
export const vue = (k: number, kind: "comparison" | "report", options: object, name = `Vue ${k}`): Vue => ({ id: `00000000-0000-4000-8000-0000000001${String(k).padStart(2, "0")}`, name, kind, options, revision: 1, created_at: "2026-12-01T06:00:00Z", updated_at: `2026-12-${String(25 - k).padStart(2, "0")}T06:00:00Z` }) as Vue;
