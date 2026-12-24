/* « En direct », one mode for every sport (L2, SEA-19, SEA-20): what it starts with, and what stands in its way. The engine, the GPS
   recorder and the rules of the server do not change: these are the settings they already accept. */
import { LiveText, LiveVoies, type Intent, type LiveConfig } from "../core/live";
import { GpsEngine, type GpsStep } from "../core";
import { hasMessage, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";

export type DirectSettings = {
  /** « atteindre » without a goal is what a session has always started with. */
  intent: Intent;
  goal: { kind: "time" | "distance" | "beats"; value: number } | null;
  /** Sets, rounds or laps planned; undefined: the usual number of the sport. */
  count?: number;
  /** Steps to follow with the GPS (warm-up, repeats, recovery). */
  plan: { steps: GpsStep[]; alerts: boolean } | null;
  /** undefined: the usual choice of this phone. */
  voice?: boolean;
  /** A route kept on this phone (« Mes parcours »), to follow with the GPS. */
  follow?: string;
};
export const DEFAULT_DIRECT: DirectSettings = { intent: "atteindre", goal: null, plan: null };

export type Outing = { status: "recording" | "paused" | "ended" };
/** Why a second session cannot start now, in the product's words; null when nothing stands in the way. An outing or a live session
    kept on this phone is finished first; writing a session down stays possible. */
export function directBlocked(outing: Outing | null, live: { status: string } | null): string | null {
  const waiting = outing?.status ?? live?.status;
  if (!waiting) return null;
  return t(waiting === "ended" ? "entry.live.blockedEnded" : waiting === "paused" ? "entry.live.blockedPaused" : "entry.live.blockedRunning");
}

/** The position is worth recording: a sport of the GPS engine, or one the live engine has always followed with it (dragon boat, rogaining…). */
export const usesGps = (sport: string) => GpsEngine.isGpsSport(sport) || !!LiveVoies.resolve(sport).data?.gps;

/** The voice belongs to the sport: where the hands and the eyes are busy it stays rare, and some practices stay silent. */
export const canSpeak = (sport: string) => LiveVoies.resolve(sport).maxImmersion >= LiveVoies.IMMERSION.audio.level;

export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** What is counted, in the words of the sport (a set, an attempt, a round): the engine also has words of its own world for some of them. */
// i18n-dynamic: "entry.beat."
export function beatWord(beat: LiveConfig["beat"], many: boolean): string {
  const key = `entry.beat.${beat.id}.${many ? "many" : "one"}`;
  return hasMessage(key) ? t(key as MessageKey) : LiveText.beat(beat, many);
}
