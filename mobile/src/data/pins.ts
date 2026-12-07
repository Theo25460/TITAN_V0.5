/* B2 R-8 (decision D-2): up to three functions of « Toutes les fonctions » pinned on this phone, per account, never synchronised —
   the Android side of the website's TitanPins (js/app/fonctions.js: titan_pins_v1:<account>, three at most, in the order pinned, only
   ids the directory still lists for this account). The directory itself is the shared module (src/core/web/directory.js): nothing is
   duplicated here but the id list. C2-12: the filter is applied when showing; a pin whose flag is closed for a while stays stored. Shown first in Fonctions and, with the navigation of B1 (screens.nav_b1), on the QG. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Directory, type DirectoryEntry } from "../core";
import { ownerKey, readJSON, writeJSON } from "../lib/storage";
import { useOwner } from "./auth";
import { useServerFlags } from "./flags";
import { t } from "../i18n";

export const MAX_PINS = 3;
export const PINS_FULL = "Trois raccourcis au plus : retire-en un pour en épingler un autre.";
/** C2: the same notice in the app language (PINS_FULL stays the French reference read by tests). */
export const pinsFullText = () => t("home.pins.full");
export const pinsKey = (owner: string) => ownerKey("pins", owner);

/** The stored ids, cleaned: strings only, no repeat, at most three, and only the ones `known` still lists. */
export function cleanPins(raw: unknown, known: Set<string>): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const id of raw) if (typeof id === "string" && known.has(id) && !out.includes(id)) out.push(id);
  return out.slice(0, MAX_PINS);
}

/** What pressing the pin of `id` does to `pins`: removed if pinned, added if there is room, refused (« full ») otherwise. */
export function togglePin(pins: string[], id: string): { pins: string[]; result: "added" | "removed" | "full" } {
  if (pins.includes(id)) return { pins: pins.filter((x) => x !== id), result: "removed" };
  if (pins.length >= MAX_PINS) return { pins, result: "full" };
  return { pins: [...pins, id], result: "added" };
}

/** B2 C2-12: the list kept on the phone: strings, no repeat, in the order pinned, every id the app's directory holds whatever its flag.
    A pin whose function is closed for a while (its flag) stays stored, hidden, and comes back when the flag reopens; only an id the
    directory no longer holds at all is dropped. `catalogue` defaults to the app's whole directory. */
export function storedPins(raw: unknown, catalogue: Set<string> = appCatalogue()): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const id of raw) if (typeof id === "string" && catalogue.has(id) && !out.includes(id)) out.push(id);
  return out;
}

/** B2 C2-12: pressing the pin of `id`, decided on what is shown (`known`, three at most, togglePin) and written on the whole stored list,
    so the hidden pins are kept. */
export function togglePinStored(stored: string[], known: Set<string>, id: string): { pins: string[]; result: "added" | "removed" | "full" } {
  const next = togglePin(cleanPins(stored, known), id);
  if (next.result === "full") return { pins: stored, result: "full" };
  const rest = stored.filter((x) => x !== id);
  return { pins: next.result === "added" ? [...rest, id] : rest, result: next.result };
}

let catalogueIds: Set<string> | null = null;
/** Every id the app's directory lists when all its flags are open. */
function appCatalogue() {
  return (catalogueIds ??= new Set(Directory.list("app", () => true).map((e) => e.id)));
}

/* One copy in memory per account, shared by every screen that shows the pins (Fonctions and the QG stay in step). */
const memory = new Map<string, string[]>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function usePins() {
  const owner = useOwner();
  const enabled = useServerFlags();
  const listed = useMemo(() => Directory.list("app", enabled), [enabled]);
  const known = useMemo(() => new Set(listed.map((e) => e.id)), [listed]);
  const [, setTick] = useState(0);
  const [ready, setReady] = useState(memory.has(owner));
  useEffect(() => {
    const listener = () => setTick((n) => n + 1);
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, []);
  useEffect(() => {
    let live = true;
    if (memory.has(owner)) { setReady(true); return; }
    setReady(false);
    void readJSON<unknown>(pinsKey(owner), []).then((raw) => {
      if (!live) return;
      // C2-12: the whole stored list is kept in memory (hidden pins included); what is shown is cleaned below.
      if (!memory.has(owner)) memory.set(owner, storedPins(raw));
      setReady(true);
      emit();
    });
    return () => { live = false; };
  }, [owner]);
  // An id whose flag closed (or that left the directory) is not shown, and does not count towards the three; C2-12: it is not erased
  // either, so it comes back when its flag reopens (the three shown are then the first three, in the order pinned).
  const ids = cleanPins(memory.get(owner) ?? [], known);
  const entries = ids.map((id) => listed.find((e) => e.id === id)).filter((e): e is DirectoryEntry => !!e);
  const toggle = useCallback((id: string) => {
    const next = togglePinStored(storedPins(memory.get(owner) ?? []), known, id);
    if (next.result !== "full") {
      memory.set(owner, next.pins);
      emit();
      writeJSON(pinsKey(owner), next.pins).catch(() => {});
    }
    return next.result;
  }, [owner, known]);
  return { ready, ids, entries, full: ids.length >= MAX_PINS, toggle };
}

/** Tests only: forget the in-memory copies. */
export function resetPinsMemory() {
  memory.clear();
}
