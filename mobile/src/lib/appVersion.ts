/* The version of this application: what a report names, and what the server may declare too old. */
import * as Application from "expo-application";
import { Platform } from "react-native";

export const PLAY_URL = "https://play.google.com/store/apps/details?id=fr.titanapp.app";

/** « 2.1.0 (431) », as Réglages › À propos shows it. */
export const versionLine = () => `${Application.nativeApplicationVersion ?? "0"} (${Application.nativeBuildVersion ?? "0"})`;

/** Audit 05, F11: the lowest Android build the server still understands is a flag whose NAME carries the number, `min_android_version.431`:
    the flags only hold yes or no, and the owner opens it in titan-app.fr/admin › Drapeaux, without a migration. Several may exist, the highest
    open one counts. Unknown, closed, unreadable or on an iPhone (no published version yet): nothing is asked. */
export function updateNeeded(flags: Record<string, boolean> | undefined): boolean {
  if (Platform.OS !== "android") return false;
  const build = Number(Application.nativeBuildVersion);
  if (!Number.isSafeInteger(build) || build <= 0) return false;
  return Object.entries(flags ?? {}).some(([key, open]) => {
    const minimum = open === true ? /^min_android_version\.(\d{1,9})$/.exec(key) : null;
    return minimum !== null && build < Number(minimum[1]);
  });
}
