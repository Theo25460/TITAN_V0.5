/* Offline copy of the account's training log, stored in chunks (one AsyncStorage entry per 150 sessions) so a long
   history never exceeds Android's per-entry size limit. Read at start-up: the journal and statistics are usable
   offline and appear instantly, then the server copy replaces them.
   V1.6.6 — Journal longue durée: the rows are kept sorted by id, so a correction, an archive or a confirmation changes one chunk and
   only the chunks that changed are written again (a 10 000-session history was rewritten whole, 18 MB of JSON, on every refresh).
   The meta entry keeps the coverage of the copy (src/core/web/history-window.js): complete or not, from which date, checked when. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { HistoryCoverage } from "../core";
import type { TrainingLog } from "../core/types";

const CHUNK = 150;
// Cache generations are local identifiers, independent of the platform bridge.
const processId = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
let nextBlock = 0;
const metaKey = (owner: string) => `titan.logs.v1:${owner}`;
const chunkKey = (owner: string, i: number) => `titan.logs.v1.${i}:${owner}`;
type Meta = { chunks: number; savedAt: number; count: number; coverage?: HistoryCoverage | null; sorted?: boolean; tokens?: string[] };
type Block = { token: string; rows: TrainingLog[] };

const byId = (a: TrainingLog, b: TrainingLog) => (String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0);
const rowSig = (r: TrainingLog & { status?: string; is_suspicious?: boolean }) =>
  `${r.id}~${r.revision ?? ""}~${r.syncStatus ?? ""}~${r.archived_at ?? ""}~${r.status ?? ""}~${r.is_suspicious ? 1 : 0}~${r.date ?? ""}~${r.val ?? ""}~${r.xp ?? ""}`;
/** What this process last wrote or read for each owner, chunk by chunk. */
const written = new Map<string, string[]>();
export let lastWrite = { chunks: 0, wrote: 0 };

async function persistLogsCache(owner: string, logs: TrainingLog[], coverage?: HistoryCoverage | null) {
  const rows = [...logs].sort(byId);
  const blocks: TrainingLog[][] = [];
  for (let i = 0; i * CHUNK < rows.length; i++) blocks.push(rows.slice(i * CHUNK, (i + 1) * CHUNK));
  const sigs = blocks.map((b) => b.map(rowSig).join("|"));
  const previous = await readMeta(owner);
  const known = previous?.tokens ? written.get(owner) : undefined;
  const tokens: string[] = [];
  const chunks: [string, string][] = [];
  blocks.forEach((b, i) => {
    const priorToken = previous?.tokens?.[i];
    if (priorToken && known?.[i] === sigs[i]) {
      tokens.push(priorToken);
      return;
    }
    const token = processId + "-" + (++nextBlock).toString(36);
    tokens.push(token);
    chunks.push([chunkKey(owner, i), JSON.stringify({ token, rows: b })]);
  });
  written.delete(owner);
  if (chunks.length) await AsyncStorage.multiSet(chunks);
  const meta: Meta = { chunks: blocks.length, savedAt: Date.now(), count: rows.length, coverage: coverage === undefined ? previous?.coverage ?? null : coverage, sorted: true, tokens };
  await AsyncStorage.setItem(metaKey(owner), JSON.stringify(meta));
  const stale = [];
  for (let i = blocks.length; i < (previous?.chunks ?? 0); i++) stale.push(chunkKey(owner, i));
  if (stale.length) await AsyncStorage.multiRemove(stale);
  written.set(owner, sigs);
  lastWrite = { chunks: blocks.length, wrote: chunks.length };
}

/* E4.1 — DATA-03: a full disk (Android SQLITE_FULL, iOS/other "disk is full" / quota errors) must not leave the journal copy
   half-written nor starve drafts and the offline queue. These copies are recoverable (the next refresh rebuilds them from the
   server), so they are freed first: other accounts' copies, then a retry; if the disk is still full, this account's own copy. */
const FULL = /SQLITE_FULL|disk is full|database or disk|quota|ENOSPC|no space/i;
const isFull = (e: unknown) => FULL.test(String((e as { message?: string })?.message ?? e));
const isLogsKey = (k: string) => k.startsWith("titan.logs.v1:") || /^titan\.logs\.v1\.\d+:/.test(k);
async function dropLogsCaches(keep: (owner: string) => boolean) {
  const keys = (await AsyncStorage.getAllKeys()).filter(isLogsKey);
  const owners = new Set(keys.map((k) => k.slice(k.indexOf(":") + 1)));
  const drop: string[] = [];
  for (const o of owners) {
    if (keep(o)) continue;
    written.delete(o);
    // The meta entry goes first: without it the reader sees no copy, whatever chunks remain.
    await AsyncStorage.removeItem(metaKey(o));
    drop.push(...keys.filter((k) => k !== metaKey(o) && k.endsWith(":" + o)));
  }
  if (drop.length) await AsyncStorage.multiRemove(drop);
  return owners.size;
}
async function persistOrFree(owner: string, logs: TrainingLog[], coverage?: HistoryCoverage | null) {
  try {
    return await persistLogsCache(owner, logs, coverage);
  } catch (first) {
    if (!isFull(first)) throw first;
    try {
      await dropLogsCaches((o) => o === owner);
      return await persistLogsCache(owner, logs, coverage);
    } catch (second) {
      await dropLogsCaches((o) => o !== owner).catch(() => {});
      throw second;
    }
  }
}

const saves = new Map<string, Promise<void>>();
export function saveLogsCache(owner: string, logs: TrainingLog[], coverage?: HistoryCoverage | null) {
  const persist = () => persistOrFree(owner, logs, coverage);
  const next = (saves.get(owner) ?? Promise.resolve()).then(persist, persist);
  saves.set(owner, next);
  const release = () => { if (saves.get(owner) === next) saves.delete(owner); };
  void next.then(release, release);
  return next;
}

async function readMeta(owner: string): Promise<Meta | null> {
  try {
    const raw = await AsyncStorage.getItem(metaKey(owner));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** The copy and its coverage. A copy saved before V1.6.6 has none: it was only ever written after a complete read, so it is a
    complete copy whose check date is unknown (the next refresh verifies it by manifest). */
export async function readLogsCache(owner: string): Promise<{ logs: TrainingLog[]; savedAt: number; coverage: HistoryCoverage | null } | null> {
  const meta = await readMeta(owner);
  if (!meta) return null;
  try {
    const keys = Array.from({ length: meta.chunks }, (_, i) => chunkKey(owner, i));
    const rows = keys.length ? await AsyncStorage.multiGet(keys) : [];
    const logs: TrainingLog[] = [];
    const sigs: string[] = [];
    for (const [index, [, value]] of rows.entries()) {
      if (value === null) return null;
      const stored = JSON.parse(value) as Block | TrainingLog[];
      const token = meta.tokens?.[index];
      if (Array.isArray(stored) ? meta.tokens !== undefined : !token || stored.token !== token) return null;
      const block = Array.isArray(stored) ? stored : stored.rows;
      sigs.push(block.map(rowSig).join("|"));
      logs.push(...block);
    }
    if (logs.length !== meta.count || logs.some(log => log.user_id && log.user_id !== owner)) return null;
    if (new Set(logs.map(log => log.id)).size !== logs.length) return null;
    if (meta.sorted) written.set(owner, sigs);
    const coverage = meta.coverage ?? (logs.length ? { complete: true, count: logs.length, total: null, oldest: null, newest: null, checkedAt: null, mode: "legacy" } : null);
    return { logs: logs.filter((l) => !l.user_id || l.user_id === owner), savedAt: meta.savedAt, coverage };
  } catch {
    return null;
  }
}
