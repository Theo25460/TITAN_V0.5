/* B2 R-8 (decision D-2): up to three functions of « Toutes les fonctions » pinned on this phone, per account, never synchronised —
   the Android side of the website's TitanPins (js/app/fonctions.js: titan_pins_v1:<account>, three at most, in the order pinned, only
   ids the directory still lists for this account). The directory itself is the shared module (src/core/web/directory.js): nothing is
   duplicated here but the three-id list. Shown first in Fonctions and, with the navigation of B1 (screens.nav_b1), on the QG. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Directory, type DirectoryEntry } from "../core";
import { ownerKey, readJSON, writeJSON } from "../lib/storage";
import { useOwner } from "./auth";
import { useServerFlags } from "./flags";

export const MAX_PINS = 3;
export const PINS_FULL = "Trois raccourcis au plus : retire-en un pour en épingler un autre.";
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
      if (!memory.has(owner)) memory.set(owner, Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string").slice(0, MAX_PINS) : []);
      setReady(true);
      emit();
    });
    return () => { live = false; };
  }, [owner]);
  // An id whose flag closed (or that left the directory) is not shown, and does not count towards the three.
  const ids = cleanPins(memory.get(owner) ?? [], known);
  const entries = ids.map((id) => listed.find((e) => e.id === id)).filter((e): e is DirectoryEntry => !!e);
  const toggle = useCallback((id: string) => {
    const next = togglePin(cleanPins(memory.get(owner) ?? [], known), id);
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
