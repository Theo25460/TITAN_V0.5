/* What a live session says. The engine decides *whether* to speak (rules, quiet periods, safety); this file decides *what* and *how*: a
   plain sentence of this app (live.say.*, L2), one replaceable notification on the silent "recording" channel when the app is not in
   the foreground, the voice when the athlete asked for it, a haptic on rest ends. Never a sound notification, never a stack of them.
   C2: a sentence of the engine still shown as it is (the last comparable set) is found in the app's language by its French text. */
import * as Notifications from "expo-notifications";
import { AppState } from "react-native";
import { LiveEngine, LiveVoies, type LiveOut, type LiveState } from "../core/live";
import { getLocale, hasMessage, speechLanguage, t } from "../i18n";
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

/** What is worth saying during the effort, in plain words (SEA-16), by the rule of the engine that asked for it. The story of the world,
    its events and its missions wait for the result: they are neither shown, nor spoken, nor notified. */
// i18n-dynamic: "live.say."
export function plainLine(id: string, state: LiveState): string | null {
  if (id === "stage") {
    // The usual plan of a sport is nobody's promise: only the number the athlete chose is announced, once it is reached.
    const chosen = state.plan.count && state.plan.count !== LiveVoies.resolve(state.sport).plan.count;
    const stages = chosen ? LiveEngine.stages(state, Date.now()) : null;
    return stages && stages.reached >= stages.of ? t("live.say.planned") : null;
  }
  const key = `live.say.${id}`;
  return hasMessage(key) ? t(key as MessageKey) : null;
}

/** Delivers the engine's outputs: a vibration, one silent notification when the app is behind, the voice when it was asked for. Returns
    the lines the screen shows. */
export function deliver(outs: LiveOut[], context: { title: string; state: LiveState }): string[] {
  const shown: string[] = [];
  const background = AppState.currentState !== "active";
  for (const o of outs) {
    if (o.type !== "cue") continue;
    const line = plainLine(o.cue.id, context.state);
    if (!line) continue;
    shown.push(line);
    if (o.cue.id === "rest_over") haptic("success");
    if (o.cue.channels.includes("notification") && background) void notify(context.title, line, context.state.sport);
    if (o.cue.channels.includes("audio")) void speak(line);
  }
  return shown;
}
