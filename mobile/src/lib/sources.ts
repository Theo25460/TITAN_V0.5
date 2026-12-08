/* "Sources et capteurs" (V12-43): one vocabulary for every way data reaches TITAN. Three things are never confused:
   authorised (the person said yes), received (data really arrived), integrated (it is in the journal). A consent alone is never "synchronisé".
   C2: the words follow the app language (settings.sourceStatus.*), dates the app locale. */
import { getLocaleTag, t } from "../i18n";

export type SourceStatus = { label: string; tone: "ok" | "warn" | "default" | "err"; detail: string };

type Own = { supported: boolean; enabled: boolean; permission: string; live: boolean };

export function ownCounterStatus(o: Own): SourceStatus {
  if (!o.supported) return { label: t("settings.sourceStatus.unavailable"), tone: "default", detail: t("settings.sourceStatus.noSensor") };
  if (o.enabled && o.permission !== "granted") return { label: t("settings.sourceStatus.toFix"), tone: "warn", detail: t("settings.sourceStatus.missingPermission") };
  if (o.enabled) return { label: o.live ? t("settings.sourceStatus.live") : t("settings.sourceStatus.active"), tone: "ok", detail: o.live ? t("settings.sourceStatus.liveDetail") : t("settings.sourceStatus.activeDetail") };
  return { label: t("settings.sourceStatus.notEnabled"), tone: "default", detail: t("settings.sourceStatus.ownDetail") };
}

export function healthConnectStatus(connected: boolean | null, lastUpdate: string | null): SourceStatus {
  if (connected === null) return { label: t("settings.sourceStatus.checking"), tone: "default", detail: t("settings.sourceStatus.checkingAndroid") };
  if (!connected) return { label: t("settings.sourceStatus.notConnected"), tone: "default", detail: t("settings.sourceStatus.hcOptional") };
  const when = lastUpdate ? new Date(lastUpdate).toLocaleString(getLocaleTag(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null;
  return { label: t("settings.sourceStatus.connected"), tone: "ok", detail: when ? t("settings.sourceStatus.lastSteps", { when }) : t("settings.sourceStatus.noStepsYet") };
}

type GarminView = { enabled: boolean; linked: boolean; last_event_at?: string; authorized?: boolean; imported?: number; attached?: number; last_import_at?: string };
const when = (iso?: string) => (iso ? new Date(iso).toLocaleString(getLocaleTag(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null);

/** The label says how far the chain went; the detail says what really arrived. "Connecté" is only said for a linked account. */
export function garminStatus(g: GarminView | null | undefined, failed: boolean): SourceStatus {
  if (failed) return { label: t("settings.sourceStatus.unavailable"), tone: "warn", detail: t("settings.sourceStatus.readFailed") };
  if (!g) return { label: t("settings.sourceStatus.checking"), tone: "default", detail: t("settings.sourceStatus.readingLink") };
  if (!g.linked) {
    if (g.authorized) return { label: t("settings.sourceStatus.toFinish"), tone: "warn", detail: t("settings.sourceStatus.garminUnfinished") };
    return g.enabled ? { label: t("settings.sourceStatus.notConnected"), tone: "default", detail: t("settings.sourceStatus.garminOffer") } : { label: t("settings.sourceStatus.soon"), tone: "default", detail: t("settings.sourceStatus.notInVersion") };
  }
  const received = when(g.last_event_at);
  const integrated = Number(g.imported) || 0;
  const tail = integrated > 0 ? ` ${t("settings.sourceStatus.garminActivities", { count: integrated })}` : "";
  return { label: t("settings.sourceStatus.connected"), tone: "ok", detail: (received ? t("settings.sourceStatus.lastActivity", { when: received }) : t("settings.sourceStatus.linkedNoActivity")) + tail };
}
