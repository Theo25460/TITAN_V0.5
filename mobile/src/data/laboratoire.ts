/* N7 : ce que le laboratoire lit et garde sur le téléphone, avec les mêmes règles que le site (js/app/laboratoire-donnees.js). Trois choses : la
   disposition de chaque sport, les résumés des traces, et ce que le Planning et le compte savent déjà. Le téléphone montre sa copie la première ;
   le compte la reçoit ensuite, quand son serveur connaît le laboratoire. Une trace est lue une fois : seul son résumé reste, sans aucune position.
   Trois clés par compte : la disposition et les résumés, effacés à la déconnexion, et le réglage pas encore parti, qui reste. */
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { Structure, TrainingBlock, WeekPlan, type Schedule } from "../core";
import { Laboratoire, lireTrace, ResumeTrace, vitesseMax, type ALire, type Contexte, type Cycle, type Demande, type Disposition, type Resume } from "../core/laboratoire";
import type { TrainingLog } from "../core/types";
import { isOnline } from "../lib/network";
import { bibliotheque } from "../lib/bibliotheque";
import { onAccountErased, ownerKey, readJSON, remove, writeJSON } from "../lib/storage";
import { deviceZone, todayKey } from "../lib/weekPlan";
import { accords } from "./accords";
import { ownerRpc, rpcMissing } from "./api";
import { useOwner } from "./auth";
import { useLogs, usePrefs } from "./hooks";
import { useModeles } from "./modeles";

const JOUR = 86_400_000, FRAIS = 5 * 60_000, INCONNU = 3_600_000, TOURS = 3, GARDES = 800, PAR_ENVOI = 40;
/** Jusqu'à cinq sorties se lisent toutes seules ; au-delà, la personne choisit le moment. */
export const SEULES = 5;
export const clesLabo = { copie: (owner: string) => ownerKey("lab", owner), attente: (owner: string) => ownerKey("lab-pending", owner), traces: (owner: string) => ownerKey("lab-traces", owner) };

export type Labo = {
  owner: string; d: Disposition; revision: number; /** le compte n'a pas encore ce réglage */ attend: boolean; points: { week: string; sleep: number }[];
  resumes: Record<string, Resume>; /** les séances que le compte dit sans trace, et quand */ sans: Record<string, number>;
  /** la dernière lecture du compte */ lu: number; /** null : pas encore demandé */ connu: boolean | null; absent: number; resumesLus: number;
  traces: { depuis: string; a: number; par: Map<string, string> } | null;
};
export const accordSante = (owner: string) => accords.get().owner === owner && accords.get().healthAgreed;

let memoire: Labo | null = null;
const abonnes = new Set<() => void>();
const suivre = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; };
const lue = (owner: string) => (memoire?.owner === owner ? memoire : null);
/** Un nouvel objet à chaque changement : les écrans se redessinent. */
const changer = (owner: string, v: Partial<Labo>) => { if (memoire?.owner === owner) { memoire = { ...memoire, ...v }; abonnes.forEach((f) => f()); } };

let ecritures: Promise<unknown> = Promise.resolve();
const range = <T,>(tache: () => Promise<T>): Promise<T> => { const suite = ecritures.then(tache, tache); ecritures = suite.catch(() => {}); return suite; };
const poserDisposition = (owner: string) => range(async () => {
  const m = lue(owner);
  if (!m) return;
  // Ce qui n'est qu'ici d'abord : si le téléphone s'arrête entre les deux, le réglage n'est pas perdu.
  if (m.attend) await writeJSON(clesLabo.attente(owner), m.d);
  await writeJSON(clesLabo.copie(owner), { d: m.d, revision: m.revision, absent: m.absent });
  if (!m.attend) await remove(clesLabo.attente(owner));
});
const poserResumes = (owner: string) => range(async () => {
  const m = lue(owner);
  if (m) await writeJSON(clesLabo.traces(owner), { r: Object.fromEntries(Object.entries(m.resumes).slice(-GARDES)), sans: Object.fromEntries(Object.entries(m.sans).slice(-2 * GARDES)) });
});

const entrees = (v: unknown): [string, unknown][] => Object.entries(v && typeof v === "object" ? v : {});
const taire = (owner: string, r: Record<string, Resume>) => (accordSante(owner) ? r : Object.fromEntries(Object.entries(r).map(([id, x]) => [id, ResumeTrace.sansSante(x)])));
const lectures = new Map<string, Promise<Labo>>();
export function chargerLabo(owner: string): Promise<Labo> {
  const deja = lue(owner);
  if (deja) return Promise.resolve(deja);
  const enCours = lectures.get(owner);
  if (enCours) return enCours;
  const lecture = range(async () => {
    const [copie, attente, traces] = await Promise.all([readJSON<{ d?: unknown; revision?: number; absent?: number } | null>(clesLabo.copie(owner), null), readJSON<unknown>(clesLabo.attente(owner), null), readJSON<{ r?: unknown; sans?: unknown } | null>(clesLabo.traces(owner), null)]);
    if (!lue(owner)) {
      const d = Laboratoire.disposition.lire(copie?.d);
      memoire = {
        owner, d: attente ? Laboratoire.disposition.reunir(d, Laboratoire.disposition.lire(attente)) : d, revision: copie?.revision ?? 0, attend: !!attente, points: [],
        resumes: taire(owner, Object.fromEntries(entrees(traces?.r).filter(([, r]) => ResumeTrace.juste(r))) as Record<string, Resume>),
        sans: Object.fromEntries(entrees(traces?.sans).filter(([, a]) => Number.isFinite(a))) as Record<string, number>,
        lu: 0, connu: null, absent: copie?.absent ?? 0, resumesLus: 0, traces: null,
      };
      abonnes.forEach((f) => f());
    }
    return lue(owner)!;
  }).finally(() => lectures.delete(owner));
  lectures.set(owner, lecture);
  return lecture;
}
/** Le compte change : ce qu'il gardait quitte la mémoire. */
export function oublierLabo(owner?: string) { if (!owner || memoire?.owner === owner) { memoire = null; abonnes.forEach((f) => f()); } }
onAccountErased(oublierLabo);

/* ---------- La disposition ---------- */
/** faire(d) rend la disposition suivante, ou lève l'erreur qui dit pourquoi elle ne peut pas être gardée. */
export async function changerLabo(owner: string, faire: (d: Disposition) => Disposition): Promise<void> {
  const avant = await chargerLabo(owner), d = faire(avant.d);
  changer(owner, { d, attend: true });
  try { await poserDisposition(owner); } catch (e) {
    if (lue(owner)?.d === d) changer(owner, { d: avant.d, attend: avant.attend });
    throw e;
  }
  void accorderLabo(owner, { relire: true });
}

let envoi: { owner: string; suite: Promise<void> } | null = null;
/** Lit le compte, réunit les deux dispositions, puis envoie la nôtre si elle dit autre chose. Ne lève rien : ce qui n'est pas parti attend. */
export function accorderLabo(owner: string, { relire = false }: { relire?: boolean } = {}): Promise<void> {
  // Un réglage changé pendant un envoi repart juste après lui.
  if (envoi?.owner === owner) return relire ? envoi.suite.then(() => (lue(owner)?.attend ? accorderLabo(owner, { relire }) : undefined)) : envoi.suite;
  const suite = (async () => {
    const m = await chargerLabo(owner);
    if (!isOnline() || (!relire && Date.now() - m.lu < FRAIS)) return;
    // Un serveur sans le laboratoire n'est pas redemandé à chaque écran.
    if (Date.now() - m.absent < INCONNU) { if (m.connu !== false) changer(owner, { connu: false }); return; }
    try {
      for (let n = 0; n < TOURS; n++) {
        const r = await ownerRpc<{ layout?: unknown; revision?: number; points?: { week?: string; sleep?: number }[] } | null>(owner, "titan_lab_state_v1", {}), ici = lue(owner);
        if (!ici) return;
        const compte = Laboratoire.disposition.lire(r?.layout), d = Laboratoire.disposition.reunir(r?.layout, ici.d), change = JSON.stringify(d) !== JSON.stringify(compte);
        const points = (Array.isArray(r?.points) ? r.points : []).filter((p): p is { week: string; sleep: number } => /^\d{4}-\d{2}-\d{2}$/.test(p?.week ?? "") && p.sleep! >= 1 && p.sleep! <= 5);
        changer(owner, { d, revision: r?.revision ?? 0, attend: change, points, lu: Date.now(), connu: true, absent: 0 });
        await poserDisposition(owner);
        if (!change) return;
        const s = await ownerRpc<{ saved?: boolean; revision?: number } | null>(owner, "titan_lab_layout_save_v1", { p_layout: d, p_revision: r?.revision ?? 0 });
        if (!lue(owner)) return;
        if (s?.saved === true && lue(owner)!.d === d) { changer(owner, { revision: s.revision ?? 0, attend: false }); await poserDisposition(owner); return; }
      }
    } catch (e) { if (rpcMissing(e) && lue(owner)) { changer(owner, { connu: false, absent: Date.now() }); await poserDisposition(owner).catch(() => {}); } }
  })().catch(() => {}).finally(() => { envoi = null; });
  envoi = { owner, suite };
  return suite;
}

/* ---------- Les résumés des traces ---------- */
/** Ce qui est connu des traces : un résumé, ou null pour une séance que le compte dit sans trace depuis moins d'un jour. */
export function resumesDe(owner: string): Record<string, Resume | null> {
  const m = lue(owner), a = Date.now();
  return m ? { ...Object.fromEntries(Object.entries(m.sans).filter(([, t]) => a - t < JOUR).map(([id]) => [id, null])), ...taire(owner, m.resumes) } : {};
}
async function garderResumes(owner: string, nouveaux: Record<string, Resume>, sans: string[] = []) {
  const m = lue(owner), a = Date.now();
  if (!m) return;
  changer(owner, { resumes: { ...m.resumes, ...taire(owner, nouveaux) }, sans: Object.fromEntries([...Object.entries(m.sans).filter(([id, t]) => a - t < JOUR && !(id in nouveaux)), ...sans.map((id) => [id, a] as const)]) });
  // Un téléphone plein ne garde rien de plus : la trace sera relue.
  await poserResumes(owner).catch(() => {});
}
/** L'accord retiré : le cœur quitte aussi ce téléphone. */
export async function oublierCoeur(owner: string) {
  const m = lue(owner);
  if (!m || accordSante(owner) || !Object.values(m.resumes).some((r) => "coeur" in r)) return;
  changer(owner, { resumes: taire(owner, m.resumes) });
  await poserResumes(owner).catch(() => {});
}

/** Les traces du compte, de la plus récente à la première séance demandée. */
async function listerTraces(owner: string, depuis: string, arret?: AbortController): Promise<Map<string, string>> {
  const m = lue(owner);
  if (m?.traces && m.traces.depuis <= depuis && Date.now() - m.traces.a < FRAIS) return m.traces.par;
  const par = new Map<string, string>();
  let avant: string | null = null;
  for (let page = 0; page < 40; page++) {
    const lignes: { id: string; eventId?: string | null; startedAt: string }[] = await demander(owner, "titan_routes_v1", { p_limit: 100, ...(avant ? { p_before: avant } : {}) }, arret);
    if (!Array.isArray(lignes) || !lignes.length) break;
    for (const l of lignes) if (l.eventId && !par.has(l.eventId)) par.set(l.eventId, l.id);
    const dernier = lignes[lignes.length - 1]!.startedAt;
    if (lignes.length < 100 || dernier === avant || Date.parse(dernier) < Date.parse(depuis)) break;
    avant = dernier;
  }
  changer(owner, { traces: { a: Date.now(), depuis, par } });
  return par;
}
/** Une réponse arrivée après un changement de compte, ou après un arrêt, n'est pas lue. */
async function demander<T>(owner: string, nom: string, params: Record<string, unknown>, arret?: AbortController): Promise<T> {
  const r = await ownerRpc<T>(owner, nom, params);
  if (!lue(owner) || arret?.signal.aborted) throw new Error("ANNULE");
  return r;
}

export type AReprendre = ALire & { trace: string };
/** Ce qui reste à lire pour ces analyses, une fois écarté ce que le compte connaît déjà. Lève RESEAU sans réseau, ANNULE après un arrêt. */
export async function preparerTraces(owner: string, contexte: Contexte, arret?: AbortController): Promise<AReprendre[]> {
  await chargerLabo(owner);
  const reste = () => Laboratoire.aLire({ ...contexte, resumes: resumesDe(owner) });
  let liste = reste();
  if (!liste.length) return [];
  if (!isOnline()) throw new Error("RESEAU");
  const m = lue(owner)!, depuis = liste[liste.length - 1]!.date;
  if (m.connu !== false && Date.now() - m.resumesLus > FRAIS) {
    try {
      const lus = await demander<unknown>(owner, "titan_lab_summaries_v1", { p_from: new Date(Date.parse(depuis) - JOUR).toISOString() }, arret);
      changer(owner, { resumesLus: Date.now() });
      const justes = Object.fromEntries(entrees(lus).filter(([, r]) => ResumeTrace.juste(r))) as Record<string, Resume>;
      if (Object.keys(justes).length) await garderResumes(owner, justes);
      liste = reste();
    } catch (e) { if ((e as Error)?.message === "ANNULE") throw e; if (rpcMissing(e)) changer(owner, { connu: false }); }
    if (!liste.length) return [];
  }
  const par = await listerTraces(owner, depuis, arret), sans = liste.filter((x) => !par.has(x.id)).map((x) => x.id);
  if (sans.length) await garderResumes(owner, {}, sans);
  return liste.filter((x) => par.has(x.id)).map((x) => ({ ...x, trace: par.get(x.id)! }));
}

/** Lit ces traces une par une. surUne(faites, toutes) suit l'avance ; arret.abort() garde ce qui est déjà lu. */
export async function lireTraces(owner: string, liste: AReprendre[], { surUne, arret = new AbortController() }: { surUne?: (faites: number, toutes: number) => void; arret?: AbortController } = {}): Promise<{ faites: number; /** ni lues, ni reconnues absentes */ restent: AReprendre[] }> {
  const restent = new Set(liste);
  let neufs: Record<string, Resume> = {}, vides: string[] = [], faites = 0, echecs = 0;
  const poser = async () => {
    const lot = neufs, sans = vides;
    neufs = {}; vides = [];
    if (Object.keys(lot).length || sans.length) await garderResumes(owner, lot, sans);
    if (lue(owner)?.connu !== true || !Object.keys(lot).length) return;
    try { await ownerRpc(owner, "titan_lab_summaries_save_v1", { p_items: Object.entries(taire(owner, lot)).map(([event, resume]) => ({ event, resume })) }); }
    catch { /* le compte les recevra d'une autre lecture : ce téléphone les a */ }
  };
  for (const x of liste) {
    if (arret.signal.aborted) break;
    try {
      const r = await demander<{ track?: unknown } | null>(owner, "titan_route_get_v1", { p_id: x.trace }, arret), trace = lireTrace(r?.track);
      const resume = trace ? ResumeTrace.resumer(trace, { metres: x.km ? x.km * 1000 : null, vmax: vitesseMax(x.sport) }) : null;
      if (resume) neufs[x.id] = resume; else vides.push(x.id);
      restent.delete(x);
      echecs = 0;
    } catch (e) {
      if (!lue(owner)) return { faites, restent: [...restent] };
      if (arret.signal.aborted) break;
      // Une trace absente ou refusée ne bloque pas les autres ; trois échecs de suite, c'est le réseau.
      if (/ROUTE_NOT_FOUND/.test(String((e as Error)?.message))) { vides.push(x.id); restent.delete(x); }
      else if (++echecs === 3) { await poser(); throw new Error("RESEAU"); }
    }
    surUne?.(++faites, liste.length);
    if (Object.keys(neufs).length >= PAR_ENVOI) await poser();
  }
  await poser();
  return { faites, restent: [...restent] };
}

/* ---------- Ce que le compte sait déjà ---------- */
export type SourceLabo = { owner: string; logs: TrainingLog[]; schedule: Schedule; pauses: string[]; cycles: Cycle[]; /** le muscle des exercices à soi */ exercices: Record<string, string> };
/** Les programmes commencés, le plus récent d'abord : un programme à venir ne se compare pas. */
export function cyclesDe(schedule: Schedule, logs: TrainingLog[], now: Date): Cycle[] {
  try {
    return TrainingBlock.list(schedule, logs, { today: todayKey(now), zone: deviceZone(), logs }).filter((b) => b.state !== "removed" && b.start && b.end && Date.parse(b.start) <= now.getTime())
      .map(({ id, title, start, end }) => ({ id, title, start, end })).sort((a, b) => (a.start < b.start ? 1 : -1));
  } catch { return []; }
}
/** Les semaines du Planning, telles qu'elles étaient prévues. Une semaine reconstruite après coup ne prouve rien. */
function prevuDe({ schedule, logs, pauses }: SourceLabo, now: Date, semaines: number): unknown[] {
  if (!Object.keys(schedule).length) return [];
  return Array.from({ length: semaines }, (_, k) => { const d = new Date(now); d.setDate(d.getDate() - 7 * k); return WeekPlan.week(schedule, logs, { week: todayKey(d), today: todayKey(now), zone: deviceZone(), pauses }); })
    .filter((s) => s.occurrences.length && s.reference.source !== "reconstructed");
}
/** Tout ce qu'une analyse lit. */
export function contexteLabo(s: SourceLabo, { sport = null, semaines, options = {}, comparer = false, cycle = null, pour = "", now = new Date() }: Demande): Contexte {
  // Les muscles d'une séance viennent de la bibliothèque : elle est posée à la première demande.
  bibliotheque();
  return {
    logs: s.logs, now, sport, semaines, options, comparer, resumes: resumesDe(s.owner), sante: accordSante(s.owner) || (accords.get().healthRight === "no" ? "non" as const : false), points: lue(s.owner)?.points ?? [],
    prevu: pour === "jours" ? prevuDe(s, now, semaines) : [], cycles: s.cycles, cycle: s.cycles.find((c) => c.id === cycle) ?? s.cycles[0] ?? null, exercices: s.exercices,
  };
}

/* ---------- Ce que les écrans lisent ---------- */
/** Ce que le téléphone garde pour ce compte ; null le temps de le lire. */
export function useLabo(): Labo | null {
  const owner = useOwner(), m = useSyncExternalStore(suivre, () => lue(owner));
  useEffect(() => { if (!m) void chargerLabo(owner).catch(() => {}); }, [owner, m]);
  useEffect(() => { void accorderLabo(owner); }, [owner]);
  // Un accord retiré, ici ou sur un autre appareil.
  useEffect(() => { void oublierCoeur(owner); return accords.subscribe(() => void oublierCoeur(owner)); }, [owner]);
  return m;
}
export function useSourceLabo(): SourceLabo {
  const owner = useOwner(), { active } = useLogs(), prefs = usePrefs(), lib = useModeles();
  return useMemo(() => {
    const schedule = (prefs.schedule ?? {}) as Schedule;
    return { owner, logs: active, schedule, pauses: prefs.cadencePauses, cycles: cyclesDe(schedule, active, new Date()), exercices: Object.fromEntries((lib?.exercises ?? []).filter((e) => e.muscle).map((e) => [Structure.cle(e.name), e.muscle])) };
  }, [owner, active, prefs.schedule, prefs.cadencePauses, lib]);
}
