/* Keeps the device and the server in step: sends waiting sessions at start-up, when the app comes back to the
   foreground and when the connection returns; then refreshes what those sessions changed. */
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { AppState } from "react-native";
import { isOnline, onReconnect } from "../lib/network";
import { useAuth } from "./auth";
import { useCairn, useCairnCourt, useEnvoiCairn } from "./cairn";
import { keys, syncNow, useLogs } from "./hooks";

export function SyncManager() {
  const { owner } = useAuth();
  const qc = useQueryClient(), court = useCairnCourt(owner);
  useEffect(() => {
    if (!owner) return;
    const run = () => {
      if (isOnline()) void syncNow(qc, owner).catch(() => {});
    };
    run();
    const off = onReconnect(() => {
      run();
      qc.invalidateQueries({ queryKey: keys.logs(owner) });
    });
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        run();
        qc.invalidateQueries({ queryKey: keys.adventure(owner) });
      }
    });
    return () => {
      off();
      sub.remove();
    };
  }, [owner, qc]);
  // F15 : une mesure choisie, une séance que le serveur vient de recevoir : sa pierre se pose sans rouvrir le cairn.
  return court && owner ? <SuiteCairn owner={owner} /> : null;
}
function SuiteCairn({ owner }: { owner: string }) {
  const lu = useCairn(owner), { logs } = useLogs();
  useEnvoiCairn(owner, lu.data, logs);
  return null;
}
