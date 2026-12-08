/* D1 — device store of the GPS recording, without re-reading the whole trace for every batch of fixes.

   Before D1 each batch (one fix every 2 s) read and parsed the full stored recording, then wrote it back: over a 2 h outing that
   is ~3 600 reads of a trace growing to ~300 kB. The recording is still written to the device after every batch (durability is
   unchanged), but together with a small revision stamp, in one multiSet. A read first reads that stamp (a few bytes): when it is the
   one this process wrote last, the copy kept in memory IS what the device holds and is returned without reading the trace.

   Any other change of the device value makes the stamps differ, so the trace is read again as before:
   - another JS runtime or an older app version wrote the recording (different or missing stamp);
   - the account's keys were removed (sign-out keeps both keys, account deletion removes both: the stamp key carries the same
     « titan.gps.v1 » prefix and « :owner » suffix as the recording);
   - a write failed (the copy is dropped before writing, so a failure leaves no trusted copy).
   Recordings are never mutated in place by the recorder (every step builds a new object), so the kept reference is safe. */
import type { Recording, RecordingV1 } from "./gpsRecorder";

export type KeyValueStore = {
  getItem(key: string): Promise<string | null>;
  multiSet(pairs: [string, string][]): Promise<void>;
  multiRemove(keys: string[]): Promise<void>;
};

/** `titan.gps.v1:<owner>` → `titan.gps.v1.rev:<owner>`: same lifetime rules as the recording in forgetAccountCache. */
export const revKeyOf = (key: string) => key.replace(/^titan\.gps\.v1:/, "titan.gps.v1.rev:");

export function createRecordingStore(store: KeyValueStore, makeRev: () => string = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`) {
  const kept = new Map<string, { rev: string; value: Recording }>();
  return {
    async read(key: string): Promise<Recording | RecordingV1 | null> {
      const copy = kept.get(key);
      if (copy) {
        const rev = await store.getItem(revKeyOf(key));
        if (rev === copy.rev) return copy.value;
        kept.delete(key);
      }
      const raw = await store.getItem(key);
      // A recording that cannot be read throws (JSON.parse or the store): never treated as absent.
      return raw ? (JSON.parse(raw) as Recording | RecordingV1) : null;
    },
    async write(key: string, value: Recording | null): Promise<void> {
      kept.delete(key);
      if (value === null) {
        await store.multiRemove([key, revKeyOf(key)]);
        return;
      }
      const rev = makeRev();
      await store.multiSet([[key, JSON.stringify(value)], [revKeyOf(key), rev]]);
      kept.set(key, { rev, value });
    },
    /** Drops every kept copy (tests: a new process). */
    reset: () => kept.clear(),
  };
}
