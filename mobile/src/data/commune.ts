/* N8 — la Cordée de deux à dix, les sorties, les séances proposées, les défis communs, le profil sportif et les avis : ce que l'application
   lit et écrit. Tout est derrière le drapeau « screens.cordee_commune », fermé : rien n'est demandé. Un serveur qui ne connaît pas encore
   titan_crew_v1 (migration 20270105210100) garde les écrans d'avant.
   Rien de ceci ne reste sur le téléphone (data/queryClient.ts) : un lieu de rendez-vous ne se montre qu'aux personnes qui viennent, un message
   s'efface après 72 heures, et une amitié peut s'arrêter de l'autre côté à tout moment. */
import { queryOptions, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { Commune, type Allure, type Decor, type FormatDefi, type Mot, type Motif, type OuvrageId, type Trace } from "../core/commune";
import { Meme, type MemeSeance } from "../core/memeSeance";
import { t } from "../i18n";
import { useOnline } from "../lib/network";
import { refusal } from "../screens/community/reads";
import { useAct } from "../screens/community/useAct";
import { ownerRpc, rpcMissing, type Moment } from "./api";
import { useServerFlag } from "./flags";

export const COMMUNE_FLAG = "screens.cordee_commune";

/* ---------- Ce que le serveur rend ---------- */
/** `me` : la personne du compte. Sans identifiant : quelqu'un que le serveur ne nomme pas. */
export type Qui = { id: string | null; name: string | null; me: boolean };
export type Membre = Qui & { owner: boolean; resting: boolean; /** Sept jours, du lundi au dimanche ; absent au refuge. */ days: boolean[] | null };
export type Ouvrage = {
  id: string; work: OuvrageId; region: string; goal: number; weeks: number; startsOn: string; endsOn: string; stones: number; inscription: string | null; decor: Decor | null; fire: boolean;
  finishedAt: string | null; closedAt: string | null; names: Qui[]; others: number; inscribedByMe: boolean; week: number;
  mine: { stones: number; role: "inscription" | "decor" | "feu" | null; pausedUntil: string | null; week: number } | null;
};
export type MotDit = { id: string; at: string; text: string; who: Qui };
export type Cordee = {
  id: string; name: string; motto: string | null; code: string | null; owner: boolean; since: string; count: number; /** Plus de dix : la discussion reste, pas les ouvrages. */ big: boolean; /** Ma pause, lue aussi entre deux ouvrages. */ pausedUntil?: string | null;
  members: Membre[]; work: Ouvrage | null; invited: { id: string; name: string }[]; messages: MotDit[];
};
export type InvitationCordee = { crew: string; name: string; count: number; from: Qui };
export type VueCordee = { crew?: Cordee | null; monday?: string; built?: Ouvrage[]; invites?: InvitationCordee[]; duo?: Qui | null };
export type Sortie = {
  id: string; mine: boolean; host: Qui | null; sport: string; area: string; startsAt: string; minutes: number; pace: Allure; seats: number; left: number; going: number;
  me: "host" | "invited" | "going"; changed: ("heure" | "lieu" | "allure" | "parcours")[]; changedAt: string | null; cancelled: boolean; started: boolean; over: boolean; people: Qui[]; linked: boolean; linkedCount: number; hasRoute: boolean;
  /** Pour qui vient, seulement. */ place?: string; note?: string | null; line?: Trace; distanceM?: number | null; /** Pour qui propose. */ guests?: (Qui & { status: string })[];
};
export type Proposition = { id: string; mine: boolean; who: Qui; sport: string; day: string; minutes: number; status: "pending" | "accepted" | "declined" };
export type Reponse = { id: string; text: string; at: string; who: Qui };
export type Partage = Moment & { replies?: Reponse[] };
export type Fil = { moments: Partage[]; next: string | null };
export type MembreDefi = Qui & { status: "joined" | "invited"; /** Une personne en pause : présente, sans aucun compte. */ hidden?: boolean; resting?: boolean; progress?: number; day?: string | null; minutes?: number | null; outcome?: string | null; moves?: string[] | null };
export type DefiCommun = {
  id: string; format: FormatDefi; weeks: number; target: number; sport: string | null; trial: string | null; distanceM: number | null; line: Trace; startsAt: string; endsAt: string; ended: boolean; mine: boolean;
  me: "joined" | "invited"; from: Qui | null; members: MembreDefi[];
};
export type ProfilSportif = { sports?: string[]; level?: "debut" | "regulier" | "avance" | "" | null; seeks?: "compagnie" | "progresser" | "decouvrir" | "reprendre" | "" | null; area?: string | null; page?: string | null; visible?: boolean; regularity?: boolean };
export type Regularite = { mine: { now: number; before: number }; list: (Qui & { days: number })[] | null };
export type ReglagesAvis = Partial<Record<Motif, boolean>> & { perDay: number; devices: number };
export type Attente = { invites: { crew: string; name: string; from: Qui }[]; outings: { id: string; who: Qui; sport: string; area: string; startsAt: string }[]; proposals: { id: string; who: Qui; sport: string; day: string; minutes: number }[]; defis: { id: string; who: Qui; format: FormatDefi }[]; /** F18 : absent tant que ce serveur ne connaît pas la même séance, ou la garde fermée. */ shapes?: { id: string; who: Qui }[] };
export type CairnAmi = { place: string; kind: string; word: Mot | null; who: Qui };

/* ---------- Les lectures ---------- */
export type Part = "cordee" | "fil" | "sorties" | "propositions" | "defis" | "profil" | "regularite" | "avis" | "attente" | "refuge" | "cairns" | "parcours" | "cairn" | "memes";
export const communeKey = (owner: string, part?: Part, ...reste: string[]) => (part ? ["commune", owner, part, ...reste] : ["commune", owner]) as unknown as QueryKey;
/** null : ce serveur ne connaît pas encore la fonction. Ce n'est pas une panne, l'écran d'avant reste. */
export const ouRien = <V,>(owner: string, nom: string, params: Record<string, unknown> = {}) => ownerRpc<V>(owner, nom, params).then((v) => v ?? null).catch((e) => { if (rpcMissing(e)) return null; throw e; });
const TENUE = { retry: false, staleTime: 60_000, gcTime: 10 * 60_000 } as const;
const tableau = <V,>(v: V[] | null) => (v === null ? null : Array.isArray(v) ? v : []);

export const cordeeCommuneQuery = (owner: string) => queryOptions({ queryKey: communeKey(owner, "cordee"), queryFn: () => ouRien<VueCordee>(owner, "titan_crew_v1"), ...TENUE });
export const attenteQuery = (owner: string) => queryOptions({ queryKey: communeKey(owner, "attente"), queryFn: () => ouRien<Attente>(owner, "titan_waiting_v1"), ...TENUE });

/** Une lecture, son attente et sa panne. Hors ligne, ce qui n'a jamais été lu manque : ce n'est pas « rien ». */
export function useLecture<V>(owner: string, cle: QueryKey, lire: () => Promise<V | null>, active = true) {
  const online = useOnline(), open = useServerFlag(COMMUNE_FLAG) && active;
  const q = useQuery({ queryKey: cle, queryFn: lire, enabled: open && online, ...TENUE });
  return { data: open ? q.data ?? null : null, lue: open && q.data !== undefined, attend: open && online && q.isPending, panne: open && q.data === undefined && (q.isError || !online), relire: q.refetch };
}

/** La Cordée du compte. `ouverte` : le drapeau est ouvert et le serveur connaît la Cordée, ou ne l'a pas encore dit. */
export function useCordeeCommune(owner: string) {
  const drapeau = useServerFlag(COMMUNE_FLAG);
  const l = useLecture<VueCordee>(owner, communeKey(owner, "cordee"), () => ouRien<VueCordee>(owner, "titan_crew_v1"));
  const absente = l.lue && l.data === null, v = l.data ?? {};
  return { ...l, ouverte: drapeau && !absente, cordee: v.crew ?? null, ouvrage: v.crew?.work ?? null, bati: v.built ?? [], invitations: v.invites ?? [], duo: v.duo ?? null };
}
/** En pause dans la Cordée : ni compte de jours ni dernier jour, même gardés d'une lecture plus ancienne. */
export function useSansCompte<A extends { id: string; week_days?: number | null; last_active?: string | null }>(owner: string, amis: A[]): A[] {
  const c = useCordeeCommune(owner).cordee;
  return useMemo(() => { const repos = new Set((c?.members ?? []).filter((m) => m.resting).map((m) => m.id)); return repos.size ? amis.map((a) => (repos.has(a.id) ? { ...a, week_days: null, last_active: null } : a)) : amis; }, [c, amis]);
}
export const maPause = (c: Cordee | null) => c?.pausedUntil ?? c?.work?.mine?.pausedUntil ?? null;
export const useSorties = (owner: string) => useLecture(owner, communeKey(owner, "sorties"), () => ouRien<Sortie[]>(owner, "titan_outings_v1").then(tableau));
export const usePropositions = (owner: string) => useLecture(owner, communeKey(owner, "propositions"), () => ouRien<Proposition[]>(owner, "titan_proposals_v1").then(tableau));
export const useDefisCommuns = (owner: string) => useLecture(owner, communeKey(owner, "defis"), () => ouRien<DefiCommun[]>(owner, "titan_defis_v1").then(tableau));
/** Le fil, page par page. Relire la première page garde les suivantes, déjà ouvertes : la place ne saute pas. */
export function useFil(owner: string) {
  const qc = useQueryClient(), cle = communeKey(owner, "fil");
  return useLecture(owner, cle, async () => {
    const page = await ouRien<Fil>(owner, "titan_feed_v1");
    if (!page) return null;
    const borne = page.moments[page.moments.length - 1]?.created_at ?? "", avant = qc.getQueryData<Fil | null>(cle), anciens = page.next ? (avant?.moments ?? []).filter((m) => m.created_at < borne) : [];
    return { moments: [...page.moments, ...anciens], next: anciens.length ? avant!.next : page.next };
  });
}
export const filAvant = (owner: string, avant: string) => ownerRpc<Fil>(owner, "titan_feed_v1", { p_before: avant });
export const useProfilSportif = (owner: string, qui: string | null = null, active = true) => useLecture(owner, communeKey(owner, "profil", qui ?? "moi"), () => ouRien<ProfilSportif>(owner, "titan_sport_profile_v1", qui ? { p_user: qui } : {}), active);
export const useRegularite = (owner: string, active = true) => useLecture(owner, communeKey(owner, "regularite"), () => ouRien<Regularite>(owner, "titan_regularity_v1"), active);
export const useReglagesAvis = (owner: string, active = true) => useLecture(owner, communeKey(owner, "avis"), () => ouRien<ReglagesAvis>(owner, "titan_notice_prefs_v1", { p: null }), active);
export const useRefuge = (owner: string, club: string) => useLecture(owner, communeKey(owner, "refuge", club), () => ouRien<{ seasons: number }>(owner, "titan_club_refuge_v1", { p_club: club }));
export const useCairns = (owner: string, region: string, active = true) => useLecture(owner, communeKey(owner, "cairns", region), () => ouRien<CairnAmi[]>(owner, "titan_friend_cairns_v1", { p_region: region }).then(tableau), active);
/** Ce qui attend ma réponse, en une petite lecture : la cloche et l'Accueil n'en demandent pas d'autre. */
export const useAttente = (owner: string, active = true) => useLecture(owner, communeKey(owner, "attente"), () => ouRien<Attente>(owner, "titan_waiting_v1"), active);
export const MEME_FLAG = "screens.meme_seance";
/** Les séances communes du compte (F18). Une séance illisible ne se montre pas ; un serveur qui n'en connaît pas n'en rend aucune. */
export function useMemes(owner: string) {
  const open = useServerFlag(MEME_FLAG), l = useLecture<unknown[]>(owner, communeKey(owner, "memes"), () => ouRien<unknown[]>(owner, "titan_meme_seance_v1").then(tableau), open), recu = l.data;
  const data = useMemo(() => (Array.isArray(recu) ? recu : []).map(Meme.lire).filter((d): d is MemeSeance => !!d), [recu]);
  /** `connue` : le drapeau est ouvert et ce serveur sait en envoyer une. */
  return { ...l, data, active: open, connue: open && Array.isArray(recu) };
}
export type MonParcours = { id: string; name?: string | null; sport: string; startedAt: string; distanceM: number };
export const useMesParcours = (owner: string, active = true) => useLecture(owner, communeKey(owner, "parcours"), () => ouRien<MonParcours[]>(owner, "titan_routes_v1", { p_limit: 100 }).then(tableau), active);

/* ---------- Les gestes ---------- */
// i18n-dynamic: "commune.refus." i18n-dynamic: "cairn.refus." (une phrase par refus du serveur)
const REFUS_CAIRN = ["CAIRN_PERSON_GONE", "CAIRN_GONE", "CAIRN_CLOSED", "CAIRN_INVALID"] as const;
export function refusCommune(e: unknown): string {
  const cairn = REFUS_CAIRN.find((c) => String((e as { message?: string } | null)?.message ?? e).includes(c));
  if (cairn) return t(`cairn.refus.${cairn}`);
  const code = Commune.refus(e);
  return code ? t(`commune.refus.${code}` as "commune.refus.CREW_FULL") : refusal(e);
}
type Suite = { dit?: string; feuille?: boolean; /** Montre mon nom à quelqu'un : un nom que personne n'a choisi se demande d'abord. */ nomme?: boolean; relire?: Part[]; social?: boolean };
/** Un geste de la Cordée. Le serveur rend l'état entier de ce qu'il change : l'écran le montre sans relire. */
export function useGeste(owner: string) {
  const qc = useQueryClient(), { act, ...reste } = useAct(owner, refusCommune);
  const geste = useCallback(async <V,>(id: string, nom: string, params: Record<string, unknown>, part: Part | null, { dit, feuille = false, nomme = false, relire = [], social = false }: Suite = {}) => {
    const r = await act<V | null>(id, () => ownerRpc<V | null>(owner, nom, params), { done: dit, sheet: feuille, named: nomme, social, read: [...(relire.length || !part ? relire : []), "attente" as Part].map((p) => communeKey(owner, p)) });
    if (part) {
      if (r.ok && r.value !== null && r.value !== undefined) qc.setQueryData(communeKey(owner, part), r.value);
      // Un refus veut souvent dire que quelqu'un a bougé avant : l'écran montre où en sont les choses.
      else void qc.invalidateQueries({ queryKey: communeKey(owner, part) });
    }
    return r;
  }, [act, owner, qc]);
  return { geste, act, ...reste };
}
export type Geste = ReturnType<typeof useGeste>["geste"];
/** Une action de la Cordée (titan_crew_act_v1). */
export const agirCordee = (geste: Geste, action: string, p: Record<string, unknown>, suite?: Suite) => geste<VueCordee>(action, "titan_crew_act_v1", { p_action: action, p }, "cordee", suite);
