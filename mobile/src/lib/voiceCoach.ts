/* AUD-30: a spoken split at every kilometre of a GPS outing (« 3 kilomètres, en 16 minutes 40, allure 5 minutes 33 au kilomètre »),
   in the app's language (C2: French, English or German, the voice of that language), through the phone's own text-to-speech (no network, nothing recorded). On by default, one tap to mute, remembered on
   this phone. Limit (to check on device): Android may delay JavaScript while the screen is off, so a split can be announced late. */
import * as Speech from "expo-speech";
import { formatNumber, getLocale, speechLanguage, t } from "../i18n";
import { readJSON, writeJSON } from "./storage";

const KEY = "titan.gps.voice.v1";

const spokenDuration = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return [h ? t("live.voice.hours", { count: h }) : "", m ? t("live.voice.minutes", { count: m }) : "", !h && r ? t("live.voice.seconds", { count: r }) : ""].filter(Boolean).join(" ");
};

/** The sentence for a crossed kilometre, or null when no new whole kilometre was reached. */
export function splitAnnouncement(prevKm: number, km: number, activeSeconds: number, paceMode: "pace" | "speed"): string | null {
  const whole = Math.floor(km);
  if (whole < 1 || whole <= Math.floor(prevKm)) return null;
  const head = t("live.voice.head", { distance: t("live.voice.kilometres", { count: whole }), time: spokenDuration(activeSeconds) });
  if (km <= 0 || activeSeconds <= 0) return t("live.voice.split", { head });
  if (paceMode === "pace") return t("live.voice.splitPace", { head, pace: spokenDuration(activeSeconds / km) });
  // The number is said with the language's own decimal mark (« 24,3 » in French and German, « 24.3 » in English).
  const speed = Math.round((km / activeSeconds) * 3600 * 10) / 10;
  return t("live.voice.splitSpeed", { head, speed: getLocale() === "fr" ? String(speed).replace(".", ",") : formatNumber(speed, 1) });
}

export const voiceEnabled = () => readJSON<boolean>(KEY, true);
export const setVoiceEnabled = (on: boolean) => writeJSON(KEY, on);

export function speak(text: string) {
  try {
    Speech.stop();
    // The voice of the app's language (fr-FR, en-GB, de-DE): the sentence was written in that language.
    Speech.speak(text, { language: speechLanguage(), rate: 1.0 });
  } catch {
    // Text-to-speech missing on the phone: the screen still shows everything.
  }
}
