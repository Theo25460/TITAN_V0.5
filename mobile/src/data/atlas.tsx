/* N5 — the Atlas on the phone. What the server confirmed and the actions still to send, kept per account; an action shows at once, leaves
   in order, and waits when there is no network. The server plays every action again (titan_atlas_v1, titan_atlas_act_v1): when it refuses
   one, that one disappears with what followed from it, and its Élan comes back by itself. Nothing of this exists while the server flag
   « screens.atlas » is closed, or while the server does not know these functions.
   N6: the server carries the old Adventure into the Atlas at the first reading. A server that says nothing about it is not ready: the old
   map stays. This phone only remembers that the screen of the passage was read. */
import { useQuery } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { AtlasPartie, aujourdhui, idSeance, seancesDe, type AtlasAction, type AtlasAttente, type AtlasBase, type AtlasEtatJeu, type AtlasEvent, type AtlasNote, type AtlasPack, type AtlasPartieGardee, type AtlasRepris } from "../core/atlas";
import type { TrainingLog } from "../core/types";
import { isOnline, onReconnect } from "../lib/network";
import { onAccountErased, ownerKey, readJSON, writeJSON } from "../lib/storage";
import { ownerRpc } from "./api";
import { useAuth, useOwner } from "./auth";
import { flagIn, flagsKey, flagsQuery } from "./flags";
import { queryClient } from "./queryClient";

export const ATLAS_FLAG = "screens.atlas";
/** Two copies: the account's own answer, erased at sign-out like every other; the actions not sent yet, kept because they exist nowhere else. */
export const atlasKey = (owner: string) => ownerKey("atlas", owner);
export const atlasFileKey = (owner: string) => ownerKey("atlas-outbox", owner);
const RETRY_MS = 30_000;

export type AtlasStatut = "attente" | "pret" | "attend" | "erreur" | "ferme";
export type AtlasVue = { pack: AtlasPack; etat: AtlasEtatJeu; journal: AtlasNote[]; base: AtlasBase; /** What came from the old Adventure. */ passage: AtlasRepris | null; /** It was not told to the person yet. */ aDire: boolean; /** Actions still to send. */ attend: number };
type Store = { owner: string | null; partie: AtlasPartieGardee | null; statut: AtlasStatut; vue: AtlasVue | null; /** An action was refused for good: said once. */ annule: number };
const empty = (owner: string | null): Store => ({ owner, partie: null, statut: "attente", vue: null, annule: 0 });
let store = empty(null), missing = false, retry: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const publish = (next: Partial<Store>) => { store = { ...store, ...next }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/* ---------- What the phone keeps ---------- */
const readable = (base: AtlasBase | null) => (AtlasPartie.lisible(base?.etat) && base!.passage !== undefined ? base : null);
function vueDe(partie: AtlasPartieGardee): AtlasVue {
  const v = AtlasPartie.projeter(partie), passage = partie.base.passage ?? null;
  return { pack: v.pack, etat: v.etat, journal: v.journal, base: partie.base, passage, aDire: !!passage && !passage.vu && !partie.lu, attend: v.gardees.length };
}
/** The answer first, then the actions: cut between the two, an action is sent twice and the server answers the same thing twice. */
let writing: Promise<unknown> = Promise.resolve();
function keep(owner: string, next: AtlasPartieGardee, more: Partial<Store> = {}) {
  const lu = next.lu || (store.owner === owner && store.partie?.lu) || undefined, partie = lu ? { ...next, lu } : next;
  if (store.owner === owner) publish({ partie, vue: vueDe(partie), ...more });
  const write = async () => { await writeJSON(atlasKey(owner), lu ? { ...partie.base, lu } : partie.base); await writeJSON(atlasFileKey(owner), partie.file); };
  writing = writing.then(write, write).catch(() => undefined);
  return writing;
}
async function load(owner: string) {
  if (store.owner === owner && store.partie) return;
  if (store.owner !== owner) { clearTimeout(retry); publish(empty(owner)); }
  await writing;
  const copy = await readJSON<(AtlasBase & { lu?: boolean }) | null>(atlasKey(owner), null), { lu, ...rest } = copy ?? {}, base = readable(copy && (rest as AtlasBase)), file = await readJSON<AtlasAttente[]>(atlasFileKey(owner), []);
  if (store.owner !== owner || store.partie || !base) return;
  const partie = { base, file: Array.isArray(file) ? file : [], ...(lu ? { lu } : {}) };
  publish({ partie, vue: vueDe(partie), statut: "pret" });
}

/* ---------- The server ---------- */
const front = (owner: string) => store.owner === owner;
async function ask(owner: string, name: string, params: Record<string, unknown>) {
  const base = AtlasPartie.lireServeur(await ownerRpc<unknown>(owner, name, params, () => front(owner)));
  if (!base) throw new Error("ANSWER_UNREADABLE"); // not a refusal: the action waits
  if (base.passage === undefined) throw Object.assign(new Error("FEATURE_DISABLED"), { code: "PGRST202" }); // the server does not have the passage yet
  return base;
}
/** Sends what waits, one at a time and in order; reads the account when nothing does and `read` asks for it. */
async function empties(owner: string, read: boolean) {
  let known = false;
  // The first reading of this account on this phone: what an earlier sign-out left waiting goes on after it.
  if (!store.partie) {
    const base = await ask(owner, "titan_atlas_v1", {}), file = await readJSON<AtlasAttente[]>(atlasFileKey(owner), []);
    if (!front(owner)) return;
    known = true;
    void keep(owner, { base, file: AtlasPartie.projeter({ base, file: Array.isArray(file) ? file : [] }).gardees });
  }
  for (let turn = 0; turn < 500 && front(owner); turn++) {
    const x = store.partie!.file[0];
    if (!x) {
      if (known || !read) return;
      known = true;
      const base = await ask(owner, "titan_atlas_v1", {});
      if (front(owner)) void keep(owner, { base, file: store.partie!.file });
      continue;
    }
    const rest = () => store.partie!.file.filter((y) => y.id !== x.id);
    try {
      const base = await ask(owner, "titan_atlas_act_v1", { p_action_id: x.id, p_action: x.action });
      if (front(owner)) void keep(owner, { base, file: rest() });
    } catch (e) {
      if (AtlasPartie.verdict(e) !== "jeter") throw e;
      // Refused for good: the truth of the account, then only what is still possible after it.
      const base = await ask(owner, "titan_atlas_v1", {});
      if (front(owner)) void keep(owner, { base, file: AtlasPartie.projeter({ base, file: rest() }).gardees }, { annule: store.annule + 1 });
    }
    known = true;
  }
}
let sending: { owner: string; again: { read: boolean } | null; done: Promise<void> } | null = null;
function send(owner: string, read = false): Promise<void> {
  if (sending?.owner === owner) { sending.again = { read: read || !!sending.again?.read }; return sending.done; }
  const me = { owner, again: null as { read: boolean } | null, done: Promise.resolve() };
  sending = me;
  me.done = empties(owner, read).then(() => { if (front(owner)) publish({ statut: "pret" }); }, (e) => {
    if (!front(owner)) return;
    if (AtlasPartie.verdict(e) === "ferme") { missing = (e as { code?: string })?.code === "PGRST202"; publish({ statut: "ferme" }); return; }
    publish({ statut: store.partie ? "attend" : "erreur" });
    clearTimeout(retry);
    if (store.partie?.file.length) retry = setTimeout(() => { if (front(owner)) void send(owner); }, RETRY_MS);
  }).finally(() => {
    if (sending === me) sending = null;
    if (me.again && front(owner) && store.statut === "pret") void send(owner, me.again.read);
  });
  return me.done;
}

/* ---------- What the screens use ---------- */
const openFor = (owner: string) => !missing && flagIn(queryClient.getQueryData<{ flags?: Record<string, boolean> }>(flagsKey(owner))?.flags, ATLAS_FLAG);
/** An account never read on this phone, and no answer: the old map stays for a player the phone knows (its copy: `keys.adventure`, data/hooks.ts). */
const unreachable = (owner: string) => front(owner) && store.statut === "erreur" && !store.partie
  && !!queryClient.getQueryData<{ campaigns?: { chapter: number }[] } | null>(["adventure", owner])?.campaigns?.some((c) => c.chapter > 0);
/** The Atlas has taken the place of the old Adventure for this account (N6): the old one does not start by itself any more. */
export const atlasOuvertPour = (owner: string) => openFor(owner) && !unreachable(owner);
/** The phone's copy at once, then the account. Never rejects: `statut` says where it stands. */
export async function relireAtlas(owner: string): Promise<void> {
  await load(owner);
  if (!front(owner)) return;
  if (isOnline()) await send(owner, true); else if (!store.partie) publish({ statut: "erreur" });
}
/** After a session is confirmed: its active day may have given Élan. Asks nothing while the Atlas is closed or was never opened here. */
export function atlasApresSeance(owner: string) { if (openFor(owner) && store.owner === owner) void relireAtlas(owner); }
/** Plays an action on what is shown. Throws the engine's refusal (ATLAS_…): the screen says it. */
export function agirAtlas(owner: string, action: AtlasAction): AtlasEvent[] {
  if (!front(owner) || !store.partie) throw new Error("AUTH_REQUIRED");
  const r = AtlasPartie.jouer(store.partie, action, { id: Crypto.randomUUID(), le: aujourdhui(), compte: true });
  void keep(owner, r.partie);
  if (isOnline()) void send(owner);
  return r.evenements;
}

/** The person has just read what the passage kept. */
export function passageLu(owner: string) { if (front(owner) && store.partie && !store.partie.lu) void keep(owner, { ...store.partie, lu: true }); }

/** What the Atlas shows right now: an action just played is already in it, before any screen is drawn again. */
export const vueAtlas = (owner: string) => (front(owner) ? store.vue : null);
/** The server opens it for this account; it reads the answer the app already has and asks for nothing more. */
function useAtlasPermis(): boolean {
  const owner = useOwner(), q = useQuery({ ...flagsQuery(owner), enabled: false }, queryClient);
  useSyncExternalStore(subscribe, () => store.statut);
  return flagIn(q.data?.flags, ATLAS_FLAG) && !missing;
}
/** The screens show the Atlas: it is open, and there is something to show or no old map to keep. */
export function useAtlasOuvert(): boolean {
  const owner = useOwner(), permis = useAtlasPermis();
  return !useSyncExternalStore(subscribe, () => unreachable(owner)) && permis;
}
/** What the Atlas shows for this account, and where it stands with the server. */
export function useAtlas(): { vue: AtlasVue | null; statut: AtlasStatut; annule: number } {
  const owner = useOwner(), s = useSyncExternalStore(subscribe, () => store);
  return s.owner === owner ? s : { vue: null, statut: "attente", annule: 0 };
}
/** The line of the result: the Élan this session gave, and where it can serve from here. Null while the server has not counted it. */
export function useAtlasBilan(ouvert: boolean, log: TrainingLog | null | undefined, logs: TrainingLog[]) {
  const { vue } = useAtlas(), id = log ? idSeance(log) : "";
  return useMemo(() => {
    const n = ouvert && vue && id ? AtlasPartie.gain(vue.base, seancesDe(logs), id, aujourdhui()) : null;
    return n ? { n, quoi: AtlasPartie.idee(vue!.pack, vue!.etat) } : null;
  }, [ouvert, vue, id, logs]);
}

/** Mounted once: the copy of the phone at start, the account at each return to the app and when the network comes back. */
export function AtlasSync() {
  const { owner } = useAuth();
  return owner ? <Sync key={owner} owner={owner} /> : null;
}
function Sync({ owner }: { owner: string }) {
  const open = useAtlasPermis();
  useEffect(() => {
    if (!open) return;
    const again = () => { void relireAtlas(owner); };
    again();
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") again(); }), off = onReconnect(again);
    return () => { sub.remove(); off(); clearTimeout(retry); };
  }, [open, owner]);
  // Signed out: a late answer must not write the account back on the phone.
  useEffect(() => () => leave(owner), [owner]);
  return null;
}

/** Same thing when the account is erased. */
const leave = (owner: string) => { if (store.owner === owner) { clearTimeout(retry); publish(empty(null)); } };
onAccountErased(leave);
/** Tests only. */
export const oublierAtlasPourLesEssais = () => { clearTimeout(retry); missing = false; sending = null; store = empty(null); writing = Promise.resolve(); };
