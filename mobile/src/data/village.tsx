/* The village on the phone: what the server confirmed, the actions still to send, and what the person has already seen, kept per account. The same
   behaviour as js/app/village-etat.js on the website. An action shows at once, leaves in order with its day, and waits without a network. When the
   server refuses one it disappears, and its coins never left the account. Sessions leave before actions: an action may need the day they give.
   Nothing of this exists while the flag « screens.village » is closed, or while the server does not know these functions. */
import { useQuery } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { jourVillage, seancesVillage, VillageListe, VillageMoteur, VillagePartie, VillageVies, type VillageAction, type VillageEcran, type VillageEtatJeu, type VillageEvent, type VillageNouvelles, type VillagePartieGardee, type VillageVie } from "../core/village";
import type { TrainingLog } from "../core/types";
import { isOnline, onReconnect } from "../lib/network";
import { onAccountErased, ownerKey, readJSON, writeJSON } from "../lib/storage";
import { ownerRpc } from "./api";
import { useAuth, useOwner } from "./auth";
import { flagsKey, flagsQuery } from "./flags";
import { queryClient } from "./queryClient";
import { queueSnapshot } from "./queue";

export const VILLAGE_FLAG = "screens.village";
/** Two copies: the account's answer, erased at sign-out; the actions not sent yet, kept because they exist nowhere else. */
export const villageKey = (owner: string) => ownerKey("village", owner);
export const villageFileKey = (owner: string) => ownerKey("village-outbox", owner);
const RETRY_MS = 30_000;
/** « Une blessure ? » (data/convalescence.tsx): its answer also comes with each one of the village. In memory only. */
export const convalescenceKey = (owner: string) => ["convalescence", owner] as const;
export type ReponseConvalescence = { convalescence?: string | null; told?: { type: string; pieces?: string }[] };

export type VillageStatut = "attente" | "pret" | "attend" | "erreur" | "ferme";
type Store = { owner: string | null; partie: VillagePartieGardee | null; statut: VillageStatut; /** How many actions the account refused after they were shown. */ refuses: number; /** The phone could not keep the last change. */ plein: boolean };
const empty = (owner: string | null): Store => ({ owner, partie: null, statut: "attente", refuses: 0, plein: false });
let store = empty(null), missing = false, retry: ReturnType<typeof setTimeout> | undefined, writing: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();
const publish = (next: Partial<Store>) => { store = { ...store, ...next }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const front = (owner: string) => store.owner === owner;

/** The answer first, then the actions: cut between the two, an action is sent twice and the server answers the same thing twice. */
function keep(owner: string, partie: VillagePartieGardee, more: Partial<Store> = {}) {
  if (!front(owner)) return;
  publish({ partie, ...more });
  const { file, ...rest } = partie, write = async () => { await writeJSON(villageKey(owner), rest); await writeJSON(villageFileKey(owner), file); };
  const said = (plein: boolean) => () => { if (front(owner) && store.plein !== plein) publish({ plein }); };
  writing = writing.then(write, write).then(said(false), said(true));
}
const waiting = async (owner: string) => { const f = await readJSON<VillagePartieGardee["file"]>(villageFileKey(owner), []); return Array.isArray(f) ? f : []; };
async function load(owner: string) {
  if (front(owner) && store.partie) return;
  if (!front(owner)) { clearTimeout(retry); publish(empty(owner)); }
  await writing;
  const copy = await readJSON<Omit<VillagePartieGardee, "file"> | null>(villageKey(owner), null), file = await waiting(owner);
  if (!front(owner) || store.partie || !copy?.vu || !VillagePartie.lisible(copy.base?.etat)) return;
  publish({ partie: { ...copy, file }, statut: "pret" });
}

/* ---------- The server ---------- */
const sessionsFirst = (owner: string) => queueSnapshot().items.some((i) => i.ownerId === owner && i.status !== "error");
async function ask(owner: string, name: string, params: Record<string, unknown>) {
  const raw = await ownerRpc<ReponseConvalescence>(owner, name, params, () => front(owner)), answer = VillagePartie.lireServeur(raw);
  if (!answer) throw new Error("ANSWER_UNREADABLE"); // not a refusal: the action waits
  if ("convalescence" in raw) queryClient.setQueryData(convalescenceKey(owner), { depuis: raw.convalescence ?? null });
  return answer;
}
async function lay(owner: string, { base, vu }: Awaited<ReturnType<typeof ask>>, done = "") {
  const p = store.partie;
  if (p) return keep(owner, { ...p, base, vu: VillagePartie.joindre(p.vu, vu), file: p.file.filter((x) => x.id !== done) });
  // A village that has just been born is told from its beginning; one another device already knows, from today.
  const born = base.etat.ouvert === base.le && !base.etat.progres.etapes ? VillageMoteur.nouvelle({ ouvert: base.etat.ouvert, graine: 0, pieces: base.etat.pieces }) : base.etat;
  keep(owner, { base, file: await waiting(owner), actes: [], vu, montre: VillagePartie.trace(born) });
}
/** Sends what waits, one at a time and in order; reads the account when nothing does and `read` asks for it. */
async function empties(owner: string, read: boolean) {
  if (sessionsFirst(owner)) throw new Error("SESSIONS_FIRST");
  let known = false, spent = false;
  try {
    for (let turn = 0; turn < 500 && front(owner); turn++) {
      const p = store.partie, x = p?.file[0];
      if (x) {
        try { await lay(owner, await ask(owner, "titan_village_act_v1", { p_action_id: x.id, p_action: x.action, p_day: x.le }), x.id); spent = true; } catch (e) {
          if (VillagePartie.verdict(e) !== "jeter") throw e;
          if (!front(owner)) return;
          // Refused for good: it goes, and the truth of the account is read again once the queue is empty.
          keep(owner, { ...store.partie!, file: store.partie!.file.filter((y) => y.id !== x.id) }, x.action.v === "visite" ? {} : { refuses: store.refuses + 1 });
          read = true; known = false;
        }
        continue;
      }
      if (p?.vuAttend) {
        const part = VillagePartie.envoi(p.vu);
        try { await ownerRpc(owner, "titan_village_seen_v1", { p_seen: part }, () => front(owner)); } catch (e) { if (VillagePartie.verdict(e) !== "jeter") throw e; } // only a memory: it stays here
        if (front(owner) && JSON.stringify(VillagePartie.envoi(store.partie!.vu)) === JSON.stringify(part)) keep(owner, { ...store.partie!, vuAttend: false });
        continue;
      }
      if (known || (p && !read)) return;
      known = true;
      await lay(owner, await ask(owner, "titan_village_v1", {}));
    }
  } finally {
    // One currency: what other screens show follows.
    if (spent) for (const k of ["profile", "atelier"]) void queryClient.invalidateQueries({ queryKey: [k, owner] });
  }
}
let sending: { owner: string; again: { read: boolean } | null; done: Promise<void> } | null = null;
function send(owner: string, read = false): Promise<void> {
  if (sending?.owner === owner) { sending.again = { read: read || !!sending.again?.read }; return sending.done; }
  const me = { owner, again: null as { read: boolean } | null, done: Promise.resolve() };
  sending = me;
  me.done = empties(owner, read).then(() => { if (front(owner)) publish({ statut: "pret" }); }, (e) => {
    if (!front(owner)) return;
    if (VillagePartie.verdict(e) === "ferme") { missing = (e as { code?: string })?.code === "PGRST202"; publish({ statut: "ferme" }); return; }
    // Residents arrive one per day of visit: a visit without a network waits like an action, once a day.
    if (read && store.partie) keep(owner, VillagePartie.visiter(store.partie, { id: Crypto.randomUUID(), le: jourVillage() }));
    publish({ statut: store.partie ? "attend" : "erreur" });
    clearTimeout(retry);
    if (store.partie) retry = setTimeout(() => { if (front(owner) && isOnline()) void send(owner); }, RETRY_MS);
  }).finally(() => {
    if (sending === me) sending = null;
    if (me.again && front(owner) && store.statut === "pret") void send(owner, me.again.read);
  });
  return me.done;
}

/* ---------- What the screens use ---------- */
const openFor = (owner: string) => !missing && queryClient.getQueryData<{ flags?: Record<string, boolean> }>(flagsKey(owner))?.flags?.[VILLAGE_FLAG] === true;
/** The phone's copy at once, then the account. Never rejects: `statut` says where it stands. */
export async function relireVillage(owner: string): Promise<void> {
  await load(owner);
  if (!front(owner)) return;
  if (isOnline()) return send(owner, true);
  if (store.partie) keep(owner, VillagePartie.visiter(store.partie, { id: Crypto.randomUUID(), le: jourVillage() }), { statut: "attend" }); else publish({ statut: "erreur" });
}
/** After a session is confirmed. Asks nothing while the village is closed or was never opened here. */
export function villageApresSeance(owner: string) { if (openFor(owner) && front(owner)) void relireVillage(owner); }

/** For what is not a screen: the old Adventure no longer starts or advances by itself. */
export const villageOuvertPour = (owner: string) => openFor(owner);
/** The server opens it for this account; it reads the answer the app already has and asks for nothing more. */
export function useVillageOuvert(): boolean {
  const owner = useOwner(), q = useQuery({ ...flagsQuery(owner), enabled: false }, queryClient);
  useSyncExternalStore(subscribe, () => store.statut);
  return q.data?.flags?.[VILLAGE_FLAG] === true && !missing;
}
export type VueVillage = { etat: VillageEtatJeu; jour: string; attend: number; dites: string[]; nouvelles: VillageNouvelles; vie: VillageVie; ecran: VillageEcran };
export type Village = {
  vue: VueVillage | null; statut: VillageStatut; refuses: number; plein: boolean;
  /** Plays an action on what is shown. Throws the refusal of the rules, with its code. */ agir(a: VillageAction): { evenements: VillageEvent[]; etat: VillageEtatJeu };
  /** The person has just read what had changed. */ raconte(): void;
  aVu(o: { change?: VillageVie["change"]; surprises?: VillageVie["surprises"]; dite?: string }): void; relire(): void;
};
export function useVillage(logs: TrainingLog[]): Village {
  const owner = useOwner(), s = useSyncExternalStore(subscribe, () => store), mine = s.owner === owner, partie = mine ? s.partie : null;
  const seances = useMemo(() => seancesVillage(logs), [logs]), jour = jourVillage();
  const vue = useMemo<VueVillage | null>(() => {
    if (!partie) return null;
    const { etat, gardees } = VillagePartie.projeter(partie, seances, jour);
    const vie = VillageVies.aVoir({ partie: etat, memoire: partie.vu.memoire, changes: partie.vu.changes }, { jour, bouge: seances.some((x) => x.jour === jour) });
    return { etat, jour, attend: gardees.filter((x) => x.action.v !== "visite").length, dites: partie.vu.dites, nouvelles: VillageMoteur.nouvelles(partie.montre, etat), vie, ecran: VillageListe.ecran(etat, jour, { moment: vie.moment }) };
  }, [partie, seances, jour]);
  const last = useRef(vue);
  last.current = vue;
  const agir = useCallback((action: VillageAction) => {
    if (!front(owner) || !store.partie) throw new Error("AUTH_REQUIRED");
    const r = VillagePartie.jouer(store.partie, action, { id: Crypto.randomUUID(), le: jourVillage(), compte: true, seances });
    keep(owner, r.partie);
    if (isOnline()) void send(owner);
    return { evenements: r.evenements, etat: VillagePartie.projeter(r.partie, seances, jourVillage()).etat };
  }, [owner, seances]);
  const raconte = useCallback(() => { if (front(owner) && store.partie && last.current) keep(owner, { ...store.partie, montre: VillagePartie.trace(last.current.etat) }); }, [owner]);
  const aVu = useCallback<Village["aVu"]>(({ change, surprises, dite }) => {
    const p = store.partie, v = last.current;
    if (!front(owner) || !p || !v) return;
    const r = VillageVies.vu({ partie: v.etat, memoire: p.vu.memoire, changes: p.vu.changes }, v.jour, { change: change ?? undefined, surprises });
    keep(owner, { ...p, vu: { memoire: r.memoire, changes: r.changes, dites: dite ? [...p.vu.dites, dite].slice(-40) : p.vu.dites }, vuAttend: true });
  }, [owner]);
  const relire = useCallback(() => { void relireVillage(owner); }, [owner]);
  return { vue, statut: mine ? s.statut : "attente", refuses: mine ? s.refuses : 0, plein: mine && s.plein, agir, raconte, aVu, relire };
}

/** Mounted once: the copy of the phone at start, the account at each return to the app and when the network comes back. */
export function VillageSync() {
  const { owner } = useAuth();
  return owner ? <Sync key={owner} owner={owner} /> : null;
}
function Sync({ owner }: { owner: string }) {
  const open = useVillageOuvert();
  useEffect(() => {
    if (!open) return;
    const again = () => { void relireVillage(owner); };
    again();
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") again(); }), off = onReconnect(again);
    return () => { sub.remove(); off(); clearTimeout(retry); };
  }, [open, owner]);
  // Signed out: a late answer must not write the account back on the phone.
  useEffect(() => () => leave(owner), [owner]);
  return null;
}
const leave = (owner: string) => { if (front(owner)) { clearTimeout(retry); publish(empty(null)); } };
onAccountErased(leave);
/** Tests only. */
export const oublierVillagePourLesEssais = () => { clearTimeout(retry); missing = false; sending = null; store = empty(null); writing = Promise.resolve(); };
