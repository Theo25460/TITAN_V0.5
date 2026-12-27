/* The coaching under test (L8): an invented server that keeps what it is told, as the real one does, and the real screens above it. Only the
   network, the account and the training log are replaced. */
import { render } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DialogHost, resetDialogs } from "../src/components/Dialog";
import { ToastProvider } from "../src/components/Toast";
import { Format } from "../src/core";
import { setLocaleForTests } from "../src/i18n";

export const MOI = "owner-a";
export const jour = (n: number) => Format.dateKey(Format.addDays(new Date(), n));
export const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();
/** A follow where the account is the athlete, then one where it is the coach. */
export const suivi = (plus: object = {}) => ({ id: "l1", athlete_id: MOI, athlete_name: "Moi", coach_id: "coach-1", coach_name: "Hélène Marchetti", paused: false, sport: null, since_date: "2026-11-20", accepted_at: "2026-11-20T10:00:00Z", share_details: false, share_notes: true, revision: 3, ...plus });
export const sportif = (id: string, plus: object = {}) => suivi({ id, athlete_id: `ath-${id}`, athlete_name: `Sportif ${id}`, coach_id: MOI, coach_name: "Moi", sport: "running", ...plus });
export const tache = (id: string, plus: object = {}) => ({ id, status: "proposed", sport: "running", title: `Séance ${id}`, planned_date: jour(2), instructions: "Souple", revision: 1, created_at: minutesAgo(600), ...plus });
export const message = (id: string, plus: object = {}) => ({ id, body: `Message ${id}`, at: minutesAgo(60), mine: false, read: true, feedback_id: null, ...plus });

type Lien = ReturnType<typeof suivi>;
type Monde = {
  compte: string; enLigne: boolean; montre: boolean; flags: Record<string, boolean>; links: Lien[]; plus: object; taches: Record<string, ReturnType<typeof tache>[]>; messages: Record<string, { rows: ReturnType<typeof message>[]; more: boolean }>;
  /** The shared sessions of one follow. */ seances: Record<string, { id: string; date: string }[]>; /** titan_coach_last_sessions_v1; undefined: a server that does not have it yet. */ dernieres?: Record<string, string | null>;
  nonLus: Record<string, number>; points: object[]; apercu: object; file: object | null; /** titan_coach_board_v1 (N9); undefined: a server that does not have it yet. */ tableau?: object; /** titan_coach_followup_v1, detail: one suggested session by its id. */ dossiers?: Record<string, object>; /** What titan_coach_followup_v1 says to the athlete. */ propositions: object | null; /** The same for titan_coach_feedback_v1. */ retours: object | null; /** The refusal of one call, by its name or its action; said once when it is in a list. */ refus: Record<string, string | string[]>; /** Called before the answer of one call leaves. */ avant: Record<string, () => unknown>;
};
/** The flags open in production; the others, closed, do not exist. */
export const PRODUCTION = { "screens.coachtools": true, "screens.coachexport": true, "screens.coachanalysis": true, "screens.coachcalendar": true, "screens.coachworkspace": true };
export const FERMES = ["coach_programs", "coach_groups", "coach_cycle_report", "coach_followup", "coach_feedback", "coach_review"].map((x) => `screens.${x}`);
export const serveur = {} as Monde;
export const appels: { nom: string; params: Record<string, unknown> }[] = [];
export const envois = (nom: string) => appels.filter((a) => a.nom === nom).map((a) => a.params);
const lent = () => new Promise((r) => setTimeout(r, 5));

/** In place of supabase.rpc. */
export function repondre(name: string, params: { p_action?: string; p_data?: Record<string, unknown> } & Record<string, unknown> = {}) {
  const nom = params.p_action ?? name, donnees = (params.p_action ? params.p_data : params) ?? {}, s = serveur;
  appels.push({ nom, params: donnees });
  const reponse = async () => {
    await lent();
    await s.avant[nom]?.();
    const r = s.refus[nom], code = Array.isArray(r) ? r.shift() : r;
    if (code) return { data: null, error: { message: code, code: "P0001" } };
    if (nom === "titan_coach_last_sessions_v1" && !s.dernieres) return { data: null, error: { message: "Could not find the function public.titan_coach_last_sessions_v1", code: "PGRST202" } };
    if (nom === "titan_coach_board_v1" && !s.tableau) return { data: null, error: { message: "Could not find the function public.titan_coach_board_v1", code: "PGRST202" } };
    const lien = String(donnees.link_id ?? donnees.p_link ?? "");
    return { data: { titan_feature_flags_v1: { flags: s.flags }, snapshot: { owner: s.compte, ...s.plus, links: s.links }, titan_coach_unread_v1: s.nonLus, titan_coach_messages_v1: s.messages[lien] ?? { rows: [], more: false }, titan_coach_checkins_v1: { rows: s.points },
      assignments: { revision: s.links.find((l) => l.id === lien)?.revision, total: (s.taches[lien] ?? []).length, rows: s.taches[lien] ?? [] }, sessions: { revision: s.links.find((l) => l.id === lien)?.revision, total: (s.seances[lien] ?? []).length, rows: s.seances[lien] ?? [] }, titan_coach_last_sessions_v1: s.dernieres, preview: s.apercu, accept: { id: "neuf" }, queue: s.file, titan_coach_board_v1: s.tableau, detail: s.dossiers?.[String(donnees.id)], athlete: name === "titan_coach_feedback_v1" ? s.retours : s.propositions }[nom] ?? { ok: true }, error: null };
  };
  const p = reponse();
  return { setHeader: () => p, then: (oui: (v: unknown) => unknown, non?: (e: unknown) => unknown) => p.then(oui, non) };
}
/** In place of supabase.from: what a coach planned with several athletes, in one read. */
export function lireTable(nom: string) {
  const filtre: { colonnes?: string; liens?: string[]; depuis?: string } = {};
  const q = {
    select: (c: string) => { filtre.colonnes = c; return q; }, in: (_c: string, v: string[]) => { filtre.liens = v; return q; }, gte: (_c: string, v: string) => { filtre.depuis = v; return q; }, order: () => q, abortSignal: () => q,
    then: (oui: (v: unknown) => unknown, non?: (e: unknown) => unknown) => {
      appels.push({ nom, params: { ...filtre } });
      const rows = (filtre.liens ?? []).flatMap((l) => (serveur.taches[l] ?? []).map(({ title, sport, planned_date, status }) => ({ link_id: l, title, sport, planned_date, status }))).filter((x) => x.planned_date >= (filtre.depuis ?? ""));
      return lent().then(() => (serveur.refus[nom] ? { data: null, error: { message: String(serveur.refus[nom]) } } : { data: rows, error: null })).then(oui, non);
    },
  };
  return q;
}
export function partir(plus: Partial<Monde> = {}) {
  setLocaleForTests("fr");
  resetDialogs();
  appels.length = 0;
  Object.assign(serveur, { compte: MOI, enLigne: true, montre: true, flags: { ...PRODUCTION }, links: [suivi()], plus: { capacity: 3, seatsUsed: 0, plan: null }, taches: {}, messages: {}, seances: {}, dernieres: undefined, tableau: undefined, dossiers: undefined, nonLus: {}, points: [], apercu: { coach_name: "Hélène Marchetti" }, file: null, propositions: null, retours: null, refus: {}, avant: {} }, plus);
  client.qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
}
export const client = { qc: new QueryClient() };
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const page = (ecran: ReactElement) => <QueryClientProvider client={client.qc}><SafeAreaProvider initialMetrics={metrics}><ToastProvider>{ecran}<DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>;
export const montrer = (ecran: ReactElement) => { const v = render(page(ecran)); return { ...v, encore: (autre: ReactElement = ecran) => v.rerender(page(autre)) }; };
