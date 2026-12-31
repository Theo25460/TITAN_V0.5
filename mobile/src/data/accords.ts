/* R7: the age said at sign-up and the agreement on health data. Both live in the account (Supabase Auth metadata) with their date; the
   rules are js/core/accords.js, shared with the website (js/app/accords-compte.js does the same work there). Offline, the answer on health
   data waits on this phone, and reaches the account before any value it allows. At 13 and 14, a parent answers about the ads: a yes counts once
   the account holds it, a no counts at once and reaches the account when it can. */
import { useSyncExternalStore } from "react";
import { Accords, type AgeBand, type HealthAnswer } from "../core";
import { ownerKey, readJSON, remove, writeJSON } from "../lib/storage";
import type { EncodedTrack } from "../lib/gpsTrack";
import { trace } from "../lib/trace";
import { supabase } from "../lib/supabase";

type Meta = Record<string, unknown>;
export type Account = { id: string; created_at?: string; is_anonymous?: boolean; user_metadata?: Meta | null; app_metadata?: Meta | null };
type View = {
  owner: string | null;
  age: AgeBand | null;
  /** A regular account that never said its age: asked at once for a new one, whenever they like for an older one. */
  ageMissing: boolean; ageRequired: boolean;
  /** 15 or more: may be asked about advertising that follows them. Which accounts see an ad: ads/useAds.ts. */
  adsAge: boolean;
  /** 13 and 14: what a parent answered about the ads, null while nobody did. */
  parentAds: HealthAnswer | null; ageSaidAt: string | null;
  health: HealthAnswer | null; healthAgreed: boolean;
  /** A new health value: « yes » from 15 declared, « age » while the age is not said, « no » before 15. What is already noted stays visible,
      exportable and erasable. canNote: allowed, and agreed. */
  healthRight: HealthRight; canNote: boolean;
};
export type HealthRight = "yes" | "age" | "no";
const NOBODY: View = { owner: null, age: null, ageMissing: false, ageRequired: false, adsAge: false, parentAds: null, ageSaidAt: null, health: null, healthAgreed: false, healthRight: "age", canNote: false };
const TIMEOUT_MS = 15_000;
const key = (owner: string) => ownerKey("accords", owner), parentKey = (owner: string) => ownerKey("parent-ads", owner);

let account: Account | null = null, here: Meta | null = null, refused: Meta | null = null, view = NOBODY;
const listeners = new Set<() => void>();
const later = (a: HealthAnswer | null, b: HealthAnswer | null) => (a && b ? (Date.parse(b.at) >= Date.parse(a.at) ? b : a) : a ?? b);
function draw() {
  const meta = account?.user_metadata ?? {}, last = Accords.plusRecente(meta, here);
  const age = Accords.ageDe(meta), healthAgreed = Accords.santeAccordee(last), healthRight: HealthRight = Accords.santeSeul(meta) ? "yes" : age ? "no" : "age";
  view = !account ? NOBODY : {
    owner: account.id, age, ageMissing: Accords.ageManque(account), ageRequired: Accords.ageObligatoire(account),
    adsAge: Accords.suiviPermis(meta), parentAds: later(Accords.parentDe(meta), Accords.parentDe(refused)), ageSaidAt: age && typeof meta.age_declared_at === "string" ? meta.age_declared_at : null,
    health: Accords.santeDe(last), healthAgreed, healthRight, canNote: healthAgreed && healthRight === "yes",
  };
  listeners.forEach((l) => l());
}
export const accords = { get: () => view, subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; } };
export const useAccords = () => useSyncExternalStore(accords.subscribe, accords.get);

/** The account of the session, given by the AuthProvider each time it changes. */
export function holdAccount(next: Account | null) {
  if (next?.id !== account?.id) here = refused = null;
  account = next;
  draw();
}
/** What this phone kept for the account, read before its first screen. */
export async function loadAnswer(owner: string) {
  const [kept, no] = await Promise.all([readJSON<Meta | null>(key(owner), null), readJSON<Meta | null>(parentKey(owner), null)]);
  if (account?.id === owner && !(here && refused)) { here ??= kept; refused ??= no; draw(); }
}

/** A failure here is always one of the network: the session waits in its queue and leaves again (Training.sendFailure). */
async function write(owner: string, data: Meta): Promise<Meta> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error("timeout")), TIMEOUT_MS); });
    const { data: got, error } = await Promise.race([supabase.auth.updateUser({ data }), late]);
    if (error) throw error;
    const meta = { ...(account?.id === owner ? account.user_metadata : null), ...got?.user?.user_metadata, ...data };
    if (account?.id === owner) { account = { ...account, user_metadata: meta }; draw(); }
    return meta;
  } catch {
    throw new TypeError("Network request failed");
  } finally {
    clearTimeout(timer);
  }
}

/** Puts the answer of this phone on the account, unless the account holds a later one. */
async function carry(owner: string, meta: Meta): Promise<Meta> {
  const waiting = Accords.santeDe(await readJSON<Meta | null>(key(owner), null)), known = Accords.santeDe(meta);
  if (!waiting) return meta;
  const settle = async () => { await remove(key(owner)); if (account?.id === owner && Accords.santeDe(here)?.at === waiting.at) { here = null; draw(); } };
  if (known && Date.parse(known.at) >= Date.parse(waiting.at)) { await settle(); return meta; }
  const next = await write(owner, { health_consent: waiting });
  // Another answer may have been given meanwhile: it stays, and leaves in its turn.
  if (Accords.santeDe(await readJSON<Meta | null>(key(owner), null))?.at === waiting.at) await settle();
  return next;
}

export async function answerHealth(agreed: boolean): Promise<void> {
  const owner = account?.id;
  if (!owner) return;
  const said = Accords.repondreSante(agreed);
  await writeJSON(key(owner), said);
  if (account?.id !== owner) return;
  here = said;
  draw();
  await carry(owner, account.user_metadata ?? {}).catch(() => { /* offline: it leaves with the next session */ });
}
/** 13 and 14: the answer of a parent about the ads. A yes that the account did not take throws; a no stops the ads even offline. */
export async function answerParent(agreed: boolean): Promise<void> {
  const owner = account?.id;
  if (!owner) return;
  const said = Accords.repondreParent(agreed);
  if (agreed) {
    await write(owner, said);
    await remove(parentKey(owner));
    if (account?.id === owner) { refused = null; draw(); }
    return;
  }
  refused = said;
  draw();
  await writeJSON(parentKey(owner), said);
  await carryRefusal();
}
/** A no given offline leaves for the account when the network is back. */
export async function carryRefusal(): Promise<void> {
  const owner = account?.id, waiting = refused, no = Accords.parentDe(waiting);
  if (!owner || !waiting || !no) return;
  const known = Accords.parentDe(account?.user_metadata);
  try { if (!known || Date.parse(known.at) < Date.parse(no.at)) await write(owner, waiting); } catch { return; /* offline: it stays here, and counts */ }
  if (account?.id !== owner || refused !== waiting) return;
  await remove(parentKey(owner));
  refused = null;
  draw();
}
export async function declareAge(band: AgeBand): Promise<void> {
  const owner = account?.id;
  if (!owner) return;
  // Google sign-in says that using it accepts the terms: the version is kept with the age.
  await write(owner, { ...Accords.declarerAge(band), ...(account?.app_metadata?.provider === "google" && !account.user_metadata?.terms_version ? Accords.accepterConditions() : {}) });
}

/** The answer that counts for this account, written on it first when it allows something. */
async function answered(owner: string, meta: Meta): Promise<Meta> {
  const last = Accords.plusRecente(meta, await readJSON<Meta | null>(key(owner), null));
  return Accords.santeAccordee(last) ? carry(owner, meta) : last;
}
/** What leaves for a session: whole with the agreement of the account, without its health values otherwise. */
export async function detailsToSend<T>(owner: string, meta: Meta | null | undefined, details: T): Promise<T> {
  return Accords.porteSante(details) ? Accords.pourEnvoi(details, await answered(owner, meta ?? {})) : details;
}
export async function patchToSend<T extends { extras?: Record<string, unknown> }>(owner: string, meta: Meta | null | undefined, patch: T): Promise<T> {
  return Accords.porteSante({ extras: patch.extras }) ? Accords.patchPourEnvoi(patch, await answered(owner, meta ?? {})) : patch;
}
/** N3: the trace of a session. Its heart rate leaves with the agreement of the account only. */
export async function trackToSend(owner: string, meta: Meta | null | undefined, track: EncodedTrack): Promise<EncodedTrack> {
  return track.hr && !Accords.santeAccordee(await answered(owner, meta ?? {})) ? trace().sansSante(track) : track;
}
/** « Compléter la séance »: the values that may leave, possibly none. */
export async function completionToSend<T extends object>(owner: string, meta: Meta | null | undefined, values: T): Promise<Partial<T>> {
  return Accords.porteSante({ extras: values }) ? Accords.ajoutPourEnvoi(values, await answered(owner, meta ?? {})) : values;
}
/** « Le point de la semaine » is health data as a whole: it leaves with the agreement or not at all. */
export async function requireHealth(owner: string): Promise<void> {
  if (account?.id !== owner || !Accords.santeAccordee(await answered(owner, account.user_metadata ?? {}))) throw Object.assign(new Error("HEALTH_CONSENT_REQUIRED"), { code: "HEALTH_CONSENT_REQUIRED" });
}
