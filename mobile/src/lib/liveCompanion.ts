/* TITAN LIVE companion delivery on Android. The engine decides *whether* to speak (rules, quiet periods, safety); this
   file only decides *how*: one replaceable notification on the silent "recording" channel when the app is not in the
   foreground, a short voice line when the athlete chose the audio level, a haptic on rest ends. Never a sound
   notification, never a stack of notifications.
   C2: the engine (src/core/web/live-engine.js) writes its lines in French. A fixed line is shown and spoken in the app's
   language (looked up by its French text in the « live.cue » keys); a line built with figures or names stays French, and is
   then spoken with the French voice, never read out by an English or German voice. */
import * as Notifications from "expo-notifications";
import { AppState } from "react-native";
import type { LiveCue, LiveOut } from "../core/live";
import { getLocale, speechLanguage, t } from "../i18n";
import { CATALOGS, type MessageKey } from "../i18n/messages";
import { haptic } from "./haptics";
import { engineSentence } from "./liveEngineText";
import { ACCENT, CHANNELS, ensureChannels } from "./notificationChannels";

const NOTIFICATION_ID = "titan-live";

// expo-speech is optional at runtime: a build without the native module (preview, tests) simply stays silent.
type Speech = { speak(text: string, opts?: Record<string, unknown>): void; stop(): void; isSpeakingAsync(): Promise<boolean> };
let speech: Speech | null | undefined;
function voice(): Speech | null {
  if (speech !== undefined) return speech;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    speech = require("expo-speech") as Speech;
  } catch {
    speech = null;
  }
  return speech;
}

/* i18n-dynamic: "live.cue." — keys found from the engine's French sentence. */
let cueIndex: Map<string, string> | null = null;
/** A line of the engine in the app's language: `french` is true when it has no translation (built with figures or names). */
export function liveLine(text: string): { text: string; french: boolean } {
  if (getLocale() === "fr") return { text, french: false };
  if (!cueIndex) {
    cueIndex = new Map();
    for (const [k, v] of Object.entries(CATALOGS.fr)) if (k.startsWith("live.cue.") && typeof v === "string") cueIndex.set(v, k);
  }
  const key = cueIndex.get(text);
  if (key) return { text: t(key as MessageKey), french: false };
  // E4.1 (E4-10): a sentence the engine built around figures or names, rebuilt from its template.
  const built = engineSentence(text, getLocale() as "en" | "de");
  return built ? { text: built, french: false } : { text, french: true };
}

export async function speak(text: string, language: string = speechLanguage()) {
  const s = voice();
  if (!s) return;
  try {
    if (await s.isSpeakingAsync()) return; // never talk over itself
    s.speak(text, { language, rate: 1, pitch: 1 });
  } catch {
    /* voice unavailable: the screen still shows the cue */
  }
}

/** The notification opens the live session it speaks about (B2: the old `titan://seance-live` matched no screen and opened the QG). */
export const liveUrl = (sport: string) => `titan://seance-live/${encodeURIComponent(sport)}`;

export async function notify(title: string, body: string, sport: string) {
  try {
    await ensureChannels();
    await Notifications.scheduleNotificationAsync({
      identifier: NOTIFICATION_ID,
      content: { title, body, color: ACCENT, data: { url: liveUrl(sport) } },
      trigger: { channelId: CHANNELS.recording.id },
    });
  } catch {
    /* notifications refused: nothing else to do */
  }
}

export function clearLiveNotification() {
  void Notifications.dismissNotificationAsync(NOTIFICATION_ID).catch(() => {});
}

/** Delivers the engine's outputs. Returns the cues that the screen should show (always shown, whatever the level). */
export function deliver(outs: LiveOut[], context: { title: string; level: number; sport: string }): LiveCue[] {
  const shown: LiveCue[] = [];
  const background = AppState.currentState !== "active";
  for (const o of outs) {
    if (o.type === "cue") {
      const line = liveLine(o.cue.text);
      const why = liveLine(o.cue.why);
      shown.push({ ...o.cue, text: line.text, why: why.text });
      if (o.cue.id === "rest_over") haptic("success");
      if (o.cue.channels.includes("notification") && background) void notify(context.title, line.text, context.sport);
      if (o.cue.channels.includes("audio")) void speak(line.text, line.french ? "fr-FR" : speechLanguage());
    } else if (o.type === "event" && o.narrate) {
      // Events of a Voie are written by the engine in French only: the French voice reads them.
      if (context.level >= 3) void speak(o.event.text, getLocale() === "fr" ? speechLanguage() : "fr-FR");
      if (background && context.level >= 1) void notify(context.title, o.event.text, context.sport);
    } else if (o.type === "mission_done") {
      haptic("success");
      if (context.level >= 2) void speak(t("live.companion.missionDone", { label: o.mission.label }));
    }
  }
  return shown;
}
