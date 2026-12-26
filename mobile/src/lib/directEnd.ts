/* What was written on « Terminer » and not saved yet, kept on this phone: a killed app gives it back. `saved` closes the last gap: the
   session is already in the outbox, so what measured it is only thrown away, never saved a second time. */
import type { DirectEnd } from "./directDraft";
import { ownerKey, readJSON, remove, writeJSON } from "./storage";

type Kept = { /** The session it belongs to. */ of: string; end?: DirectEnd; saved?: string };
const KEY = (owner: string) => ownerKey("direct-end", owner);

export const loadEnd = async (owner: string, of: string) => {
  const kept = await readJSON<Kept | null>(KEY(owner), null);
  return kept?.of === of ? kept : null;
};
export const keepEnd = (owner: string, kept: Kept) => writeJSON(KEY(owner), kept);
export const forgetEnd = (owner: string) => remove(KEY(owner));
