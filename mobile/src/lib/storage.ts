import AsyncStorage from "@react-native-async-storage/async-storage";

/* Local, per-account storage. Every key that holds account data carries the owner id so switching accounts on the
   same phone can never show or send another person's data. */
export async function readJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
/** E4.1 (E4-04): like readJSONStrict (a failing read still throws, so nothing is overwritten after an interrupted read), but a
    value that can never be parsed is moved to `asideKey`, byte for byte, instead of blocking every later write for good. */
export async function readJSONOrSetAside<T>(key: string, asideKey: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch (e) {
    if (!(e instanceof SyntaxError)) throw e;
    await AsyncStorage.setItem(asideKey, raw);
    await AsyncStorage.removeItem(key);
    return fallback;
  }
}
export async function writeJSON(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}
/** Durable outboxes must distinguish a missing key from an unreadable key before any read-modify-write. */
export async function readJSONStrict<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  return raw === null ? fallback : JSON.parse(raw) as T;
}
export async function remove(key: string) {
  await AsyncStorage.removeItem(key);
}
export const ownerKey = (scope: string, owner: string) => `titan.${scope}.v1:${owner}`;

/* What an ordinary sign-out keeps on the phone for the account, because it exists nowhere else: unsent sessions and preferences, drafts,
   the GPS recording and unsent routes, and TITAN's own step counter (the daily ledger, its on/off choice, the personal goal).
   Every key carries the owner id, so another account on the same phone never reads them. */
const KEPT_ON_SIGN_OUT = [
  "titan.preferences-pending.", "titan.queue.", "titan.draft.", "titan.trace-draft.", "titan.gps.v1", "titan.routes-outbox.", "titan.routes-links.", "titan.routes-await-session.",
  "titan.pedometer.", "titan.pedometer-on.", "titan.steps-goal.",
  // V1.7.7: personal points not yet on the account, imported or planned routes waiting to be sent, route names the server cannot keep yet.
  "titan.places.", "titan.routes-library-outbox.", "titan.route-names.",
  // R6 (F5): the live session under way and the settlement of a finished one, not yet received by the server.
  "titan.live.", "titan.live-settle.",
  // N2: session templates and own exercises changed on this phone and not yet on the account (the copy of the account itself is erased).
  "titan.models-pending.",
  // N5: what was done in the Atlas without a network (the copy of the account itself is erased).
  "titan.atlas-outbox.",
  // The village: actions played and not yet on the account.
  "titan.village-outbox.",
  // N7: the arrangement of the lab changed on this phone and not yet on the account.
  "titan.lab-pending.",
  // R7: the answer on health data, until the account has received it.
  "titan.accords.",
  // F24: the name of the village, what the person placed there and whom they met.
  "titan.hameau.",
  // F25: what was found and already seen, who goes along and in front of which landscape.
  "titan.trouvailles.",
];

type ErasureListener = (owner: string) => void;
const erasureListeners = new Set<ErasureListener>();
/** A store that keeps an account's data in memory and writes it back later (the step counter) registers here: once the account is
    erased, it must drop that memory at once, or a late save would put the erased data back on the phone. */
export function onAccountErased(listener: ErasureListener): () => void {
  erasureListeners.add(listener);
  return () => { erasureListeners.delete(listener); };
}

/** Sign-out (default): removes the account's cached copies and keeps what exists only on this phone (see KEPT_ON_SIGN_OUT).
    Account deletion (`keepQueue: false`): removes every local trace of the account, with nothing kept. */
export async function forgetAccountCache(owner: string, { keepQueue = true }: { keepQueue?: boolean } = {}) {
  if (!keepQueue) erasureListeners.forEach((listener) => { try { listener(owner); } catch { /* the keys are removed below in any case */ } });
  const keys = await AsyncStorage.getAllKeys();
  const mine = keys.filter((k) => k.endsWith(`:${owner}`) && !(keepQueue && KEPT_ON_SIGN_OUT.some((prefix) => k.startsWith(prefix))));
  if (mine.length) await AsyncStorage.multiRemove(mine);
}
