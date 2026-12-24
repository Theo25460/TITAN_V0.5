/* The time of the last visit stays on the phone, per account. The circle (screens/community/CircleDigestCard.tsx) reads what happened since. */
import { ownerKey, readJSON, writeJSON } from "./storage";

const key = (owner: string) => ownerKey("last-visit", owner);
export const loadLastVisit = (owner: string) => readJSON<number | null>(key(owner), null);
export const saveLastVisit = (owner: string, at: number) => writeJSON(key(owner), at).catch(() => {});
