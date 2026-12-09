/* E3 — keeps the iPhone advertising clock honest (src/ads/iosCadence.ts): active time only counts in the foreground, and an app
   start or another account starts a full window. Mounted once, only in an iPhone build that carries ads; renders nothing. */
import { useEffect } from "react";
import { AppState } from "react-native";
import { useAuth } from "../data/auth";
import { IOS_ADS_BUILD } from "./iosAdIds";
import { iosCadence, type Cadence } from "./iosCadence";

export function IosAdsClock({ enabled = IOS_ADS_BUILD, cadence = iosCadence }: { enabled?: boolean; cadence?: Cadence }) {
  const { owner } = useAuth();
  useEffect(() => {
    if (!enabled) return;
    cadence.reset();
    if (AppState.currentState === "active") cadence.resume();
    const sub = AppState.addEventListener("change", (s) => (s === "active" ? cadence.resume() : cadence.pause()));
    return () => {
      sub.remove();
      cadence.pause();
    };
  }, [enabled, owner, cadence]);
  return null;
}
