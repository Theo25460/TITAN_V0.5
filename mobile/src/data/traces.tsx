/* N3: the server flag « screens.traces », read once for the whole app (App.tsx). Closed, nothing changes: an outing is kept as before, and
   the trace of a file is not offered. */
import { useEffect, useSyncExternalStore } from "react";
import { useAuth } from "./auth";
import { useServerFlag } from "./flags";

let open = false;
const listeners = new Set<() => void>();
export const openTraces = (v: boolean) => { if (v !== open) { open = v; listeners.forEach((l) => l()); } };
export const tracesOpen = () => open;
export const useTraces = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, tracesOpen);

export function TracesSync() {
  const { owner } = useAuth();
  return owner ? <Account key={owner} /> : null;
}
function Account() {
  const flag = useServerFlag("screens.traces");
  useEffect(() => { openTraces(flag); }, [flag]);
  useEffect(() => () => openTraces(false), []);
  return null;
}
