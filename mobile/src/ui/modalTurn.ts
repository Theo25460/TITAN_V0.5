/* iOS shows one modal at a time: a sheet asked for while another is still closing would never appear (UIKit refuses the presentation and
   says nothing). What opens waits for the end the system announces, or for `closingMs` when the closed sheet left with its screen and
   nothing is announced any more. Android shows them one over the other and never waits. */
export const timing = { closingMs: 600 };
const closing = new Set<object>(), waiting = new Set<() => void>();

/** The system says that this sheet is gone. */
export function closed(sheet: object) {
  if (closing.delete(sheet) && !closing.size) for (const go of [...waiting]) go();
}
export function closes(sheet: object) {
  if (!timing.closingMs) return;
  closing.add(sheet);
  setTimeout(() => closed(sheet), timing.closingMs);
}
/** Calls `go` once nothing closes any more: at once when it is already so. Returns what gives the turn up. */
export function whenFree(go: () => void): () => void {
  const turn = () => { waiting.delete(turn); go(); };
  if (closing.size) waiting.add(turn); else turn();
  return () => { waiting.delete(turn); };
}
/** Before a window of the system (a file to choose) opens from a sheet that has just been closed. One turn later, the sheet has left the
    state of the screen and is counted among those that close. */
export const sheetsClosed = () => new Promise<void>((go) => { setTimeout(() => { whenFree(go); }, 0); });
