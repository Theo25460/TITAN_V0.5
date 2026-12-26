/* Mission R9 — « Compléter la séance existante », as on the website (js/app/completer.js). Two sources tell the same session: if the athlete
   says so, the second one fills what the journal entry lacks (distance, elevation, average heart rate) and nothing else. The account says what
   is empty and keeps the source of each value; until it knows how (migration 20261226090100), or offline, completionFor answers null and the
   question stays the one of before. */
import { Format, SessionMatch, Sports, type Completion } from "../core";
import { num, type BuildResult, type SessionDraft } from "../core/session";
import type { TrainingLog } from "../core/types";
import * as api from "../data/api";
import { keys } from "../data/hooks";
import { queryClient } from "../data/queryClient";
import { getLocale, hasMessage, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import type { QueryClient } from "@tanstack/react-query";

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export type CompletionPlan = { values: Completion; ref: string | null };

/** What the account says is empty in this session, or null when completing cannot be offered. */
export async function gapsOf(owner: string, log: TrainingLog): Promise<string[] | null> {
  if (!owner || !UUID.test(String(log.id)) || log.archived_at || (log.syncStatus && log.syncStatus !== "confirmed")) return null;
  try {
    const gaps = await api.withTimeout(api.sessionGaps(owner, log.id), 1500);
    return Array.isArray(gaps) ? gaps : null;
  } catch {
    return null;
  }
}

/** What this entry can add to the session already there. A refused session being corrected replaces its own entry: never poured into another. */
export async function completionFor(owner: string, twin: TrainingLog, draft: SessionDraft, b: BuildResult): Promise<CompletionPlan | null> {
  const details = b.details as { elevation?: number; extras?: Record<string, unknown>; gpxFingerprint?: string }, extras = details.extras ?? {};
  const values = { distance: extras.distance_unknown ? null : SessionMatch.toKm(b.val, b.unit), elevation: details.elevation ?? null, avg_hr: num(extras.avg_hr as string | undefined) };
  if (draft.replaces || !Object.values(values).some((v) => Number(v) > 0)) return null;
  const f = draft.gpx?.filled ?? {}, meters = num(f.meters);
  const file = draft.gpx ? { format: draft.gpx.format ?? "gpx", distance: num(f.distance) ?? (meters ? meters / 1000 : null), elevation: num(f.elevation), avg_hr: num(f["extras.avg_hr"]) } : null;
  const found = SessionMatch.complement(await gapsOf(owner, twin), values, file);
  return found && { values: found, ref: (file && details.gpxFingerprint) || null };
}

/** The account fills the session; its answer takes the place of the entry on this phone. */
export async function completeSession(owner: string, log: TrainingLog, plan: CompletionPlan, qc: QueryClient = queryClient): Promise<TrainingLog> {
  const row = await api.completeSession(owner, log, plan.values, plan.ref);
  qc.setQueryData<TrainingLog[]>(keys.logs(owner), (prev) => (prev ? prev.map((l) => (l.id === row.id ? { ...l, ...row } : l)) : prev));
  void qc.invalidateQueries({ queryKey: keys.logs(owner) });
  for (const key of ["session-matches", "session-changes", "session-gaps"]) void qc.invalidateQueries({ queryKey: [key, owner] });
  return row;
}

// i18n-dynamic: "session.complete.error."
export function completionError(e: unknown): string {
  const key = `session.complete.error.${String((e as Error)?.message || "").trim()}`;
  return hasMessage(key) ? t(key as MessageKey) : t("session.complete.failedText");
}

// i18n-dynamic: "session.complete.name."
const nameOf = (field: string) => t(`session.complete.name.${field}` as MessageKey);
/** « distance 10,02 km, dénivelé 122 m » : what will be added. A pool reads in metres. */
export function completionText(values: Completion, sport: string): string {
  const said: Record<string, (v: number) => string> = {
    distance: (v) => (Sports.unitOf(sport) === "m" ? `${Format.number(Math.round(v * 1000))} m` : Format.distance(v)),
    elevation: (v) => `${Format.number(Math.round(v))} m`,
    avg_hr: (v) => `${Math.round(v)} bpm`,
  };
  return SessionMatch.FILL.filter((f) => values[f]).map((f) => `${nameOf(f)} ${said[f]!(values[f]!.value)}`).join(", ");
}

/** « Complétée depuis le fichier FIT : distance, dénivelé. » : one sentence per source. What the athlete typed is not said. */
export function completedNotes(log: TrainingLog): string[] {
  const by = new Map<string, string[]>();
  for (const { field, source } of SessionMatch.completed(log)) if (source !== "manual") by.set(source, [...(by.get(source) ?? []), nameOf(field)]);
  return [...by].map(([source, names]) => {
    const key = `session.dup.source.${source}`;
    const label = /^(gpx|fit|tcx)$/.test(source) ? t("session.complete.file", { format: source.toUpperCase() }) : getLocale() !== "fr" && hasMessage(key) ? t(key as MessageKey) : SessionMatch.SOURCES[source] ?? source;
    return t("session.complete.from", { source: label, what: names.join(", ") });
  });
}
