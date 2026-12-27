/* F14 — A calm outage, on the phone. The rule is shared with the website (core/web/serveur-calme.js): after three server errors in a row the
   secondary readings wait for a random time; a session, a write and signing in always go. Here: the way in for the Supabase client, and
   what is worth an immediate try. data/queryClient.ts reads the screens again. Nothing is written on the phone. */
import { onlineManager } from "@tanstack/react-query";
import { AppState } from "react-native";
import { ServeurCalmeRules } from "../core";

const listeners = new Set<() => void>();
const say = () => listeners.forEach((f) => f());

export const serveurCalme = ServeurCalmeRules.creer({
  // Read at each call: a test replaces it, and React Native installs it late.
  fetch: ((...a: Parameters<typeof fetch>) => fetch(...a)) as typeof fetch,
  enLigne: () => onlineManager.isOnline(), // fed by lib/network.ts
  surEssai: say,
  surRetour: say,
});

/** The wait is over, or the server answers again: what was refused may be read. */
export function onServeurEssai(f: () => void) {
  listeners.add(f);
  return () => { listeners.delete(f); };
}

/** For the root view (onStartShouldSetResponderCapture): any touch allows one try, as a click does on the website. Never takes the touch. */
export const toucher = () => { serveurCalme.geste(); return false; };

AppState.addEventListener("change", (state) => { if (state === "active") serveurCalme.geste(); });
onlineManager.subscribe((online) => { if (online) serveurCalme.geste(); });
