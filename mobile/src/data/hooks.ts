/* React Query hooks: every key starts with [scope, owner] so cached data can never cross accounts. */
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { useMemo } from "react";
import { buildSession, toPayload, type SessionDraft } from "../core/session";
import { routinesOf, type Routine } from "../core/routines";
import type { Goal, Profile, TrainingLog } from "../core/types";
import { isOnline } from "../lib/network";
import { flushRoutes, pendingLinks } from "../lib/routeSync";
import { flushLibraryRoutes } from "../lib/routeLibrary";
import * as api from "./api";
import { atlasApresSeance } from "./atlas";
import { villageApresSeance } from "./village";
import { useOwner } from "./auth";
import { beforeFirstSend } from "./depart";
import { HistoryWindow, type Schedule } from "../core";
import { Prochaine } from "../core/planning";
import { historyViews } from "./history";
import { coverageOf, setCoverage, useCoverage } from "./historyCoverage";
import { saveLogsCache } from "./logsCache";
import { enqueue, flushQueue, provisionalLogs, useQueue } from "./queue";
import { listProfileCopies, protectPreferences, removeProfileCopy } from "./profileCopies";
import { saveScheduleMerging } from "../lib/weekDecisionSave";
import { rememberReceipt } from "./receipts";
import { t } from "../i18n";

export const keys = {
  profile: (o: string) => ["profile", o] as const,
  logs: (o: string) => ["logs", o] as const,
  goals: (o: string) => ["goals", o] as const,
  adventure: (o: string) => ["adventure", o] as const,
  journey: (o: string) => ["journey", o] as const,
  atelier: (o: string) => ["atelier", o] as const,
  social: (o: string) => ["social", o] as const,
  guild: (o: string) => ["guild", o] as const,
  card: (o: string) => ["card", o] as const,
};

/* The reads several screens share. Written once, so that a screen that only looks at what is already on the phone (data/inbox.ts, the
   portrait at the top of the tabs) names exactly the same read: it adds `enabled: false` and asks the server nothing. */
export const profileQuery = (o: string) => queryOptions({ queryKey: keys.profile(o), queryFn: () => api.fetchProfile(o) });
export const adventureQuery = (o: string) => queryOptions({ queryKey: keys.adventure(o), queryFn: () => api.fetchAdventure(o) });
export const socialQuery = (o: string) => queryOptions({ queryKey: keys.social(o), queryFn: () => api.fetchSocial(o), staleTime: 30_000 });
export const matchesQuery = (o: string) => queryOptions({ queryKey: ["session-matches", o, "recent"] as const, queryFn: () => api.sessionMatches(o), staleTime: 120_000 });

export function useProfile() {
  const owner = useOwner();
  return useQuery(profileQuery(owner));
}

export type Prefs = { /** Les jours visés ; null tant que la personne ne les a pas choisis (R8). */ weeklyGoalSessions: number | null; cadencePauses: string[]; favoriteSports: string[]; schedule: Record<string, { sport: string | null; minutes?: number | null; note?: string }>; onboardedAt: string | null; notifications: Record<string, unknown>; /** Strength routines, shared with the website; changed by data/routines.ts. */ routines: Routine[] };

export function prefsOf(profile: Profile | null | undefined): Prefs {
  const u = (profile?.game_state?.user ?? {}) as Record<string, unknown>;
  const pauses = Array.isArray(u.cadencePauses) ? (u.cadencePauses as string[]).filter((p) => /^\d{4}-\d{2}-\d{2}$/.test(p)) : [];
  const fav = Array.isArray(u.favoriteSports) ? (u.favoriteSports as string[]) : Array.isArray(u.preferredSports) ? (u.preferredSports as string[]) : [];
  return {
    weeklyGoalSessions: Prochaine.cible(u.weeklyGoalSessions),
    cadencePauses: pauses,
    favoriteSports: fav.filter((s) => typeof s === "string").slice(0, 12),
    schedule: (u.schedule && typeof u.schedule === "object" ? u.schedule : {}) as Prefs["schedule"],
    onboardedAt: typeof u.onboardedAt === "string" ? u.onboardedAt : u.onboardingComplete === true ? "legacy" : null,
    notifications: (u.notifications && typeof u.notifications === "object" ? u.notifications : {}) as Record<string, unknown>,
    routines: routinesOf(u.gymRoutines),
  };
}

export function usePrefs() {
  const q = useProfile();
  return useMemo(() => prefsOf(q.data), [q.data]);
}

/** Persist the intent even offline; a conflict is recovered explicitly, never blindly replayed. */
export function useSavePrefs() {
  const owner = useOwner();
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: async ({ prefs, username, privacy }: { prefs: api.Preferences; username?: string; privacy?: Profile["privacy"] }) => {
      await api.assertOwner(owner);
      const profile = qc.getQueryData<Profile | null>(keys.profile(owner));
      if (!profile) {
        await protectPreferences(owner, { prefs, username, privacy }, null);
        throw new Error("PROFILE_READ_REQUIRED");
      }
      // E4.1 (V172-04): a planning write refused because another device saved the profile meanwhile (PROFILE_VERSION_CONFLICT) is
      // merged with the server's planning occurrence by occurrence, as the website does (week-plan.js merge()), and sent once more.
      if (Object.keys(prefs).join() === "schedule" && username === undefined && privacy === undefined && prefs.schedule) {
        let base: Profile = profile, receipt: Profile = profile;
        const r = await saveScheduleMerging(prefs.schedule as Schedule, {
          save: async (schedule) => { receipt = await api.savePreferences(base, { schedule: schedule as api.Preferences["schedule"] }); },
          fetchProfile: () => api.fetchProfile(owner),
          useProfile: (fresh) => { base = fresh; },
          listCopies: () => listProfileCopies(owner),
          removeCopy: (key) => removeProfileCopy(owner, key),
        }, ((profile.game_state?.user as { schedule?: Schedule } | undefined)?.schedule ?? {}) as Schedule); // E4.2 (RO-E42-08): the planning the edit started from
        await api.assertOwner(owner);
        qc.setQueryData(keys.profile(owner), receipt);
        return r.merged ? { ...receipt, scheduleMerged: true } : receipt;
      }
      const receipt = await api.savePreferences(profile, prefs, { username, privacy });
      await api.assertOwner(owner);
      qc.setQueryData(keys.profile(owner), receipt);
      return receipt;
    },
    onSettled: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: keys.profile(owner) }),
        qc.invalidateQueries({ queryKey: ["profile-copies", owner] }),
      ]);
    },
  });
}

/** Confirmed sessions from the server + sessions still waiting on this device.
    V1.6.6 — Journal longue durée (src/core/web/history-window.js): with a complete copy on the phone a refresh reads the manifest and
    the changed rows only; otherwise the rows come page by page and the first page is shown at once, marked partial. A correction
    confirmed while a refresh was reading keeps its newer revision. */
export function useLogs() {
  const owner = useOwner();
  const queue = useQueue();
  const qc = useQueryClient();
  const coverage = useCoverage(owner);
  const q = useQuery({
    queryKey: keys.logs(owner),
    queryFn: async () => {
      const shown = () => (qc.getQueryData<TrainingLog[]>(keys.logs(owner)) ?? []).filter((l) => !l.syncStatus || l.syncStatus === "confirmed");
      const startedFrom = shown();
      const known = coverageOf(owner);
      const cached = known?.complete && startedFrom.length ? { rows: startedFrom, coverage: known } : null;
      let partial = false;
      const r = await api.refreshLogs(owner, cached, (rows, cov) => {
        if (partial || coverageOf(owner)?.complete) return;
        partial = true;
        const first = HistoryWindow.reconcile(shown(), rows, [], startedFrom);
        setCoverage(owner, cov);
        qc.setQueryData(keys.logs(owner), first);
        saveLogsCache(owner, first, cov).catch(() => {});
      });
      const logs = HistoryWindow.reconcile(shown(), r.rows, r.removed, startedFrom);
      setCoverage(owner, r.coverage);
      saveLogsCache(owner, logs, r.coverage).catch(() => {});
      return logs;
    },
    staleTime: 30_000,
  });
  const value = useMemo(() => {
    const confirmed = q.data ?? [];
    const ids = new Set(confirmed.map((l) => l.client_event_id || l.details?.client_event_id || l.id));
    const pending = queue.owner === owner ? provisionalLogs(queue.items, ids) : [];
    // Statistics never count a session the server refused (« error » in the queue): it stays listed in the journal with its
    // reason, but it is not a measure. A session still waiting to be sent does count, shown as pending (V1.6.3 matrix).
    const { logs, active, archived } = historyViews(confirmed, pending);
    return { logs, active, archived, pending, confirmed };
  }, [q.data, queue, owner]);
  return { ...q, ...value, coverage };
}

export function useGoals() {
  const owner = useOwner();
  return useQuery({ queryKey: keys.goals(owner), queryFn: () => api.fetchGoals(owner) });
}

export function useSaveGoal() {
  const owner = useOwner();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ fields, old }: { fields: Partial<api.GoalFields>; old?: Goal | null }) => api.saveGoal(owner, fields, old),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.goals(owner) }),
  });
}

export function useAdventure() {
  const owner = useOwner();
  return useQuery({ ...adventureQuery(owner), select: (s) => (s && s.owner === owner ? s : null) });
}

export function useAtelier() {
  const owner = useOwner();
  return useQuery({ queryKey: keys.atelier(owner), queryFn: () => api.fetchAtelier(owner) });
}

export function useSocial(enabled = true) {
  const owner = useOwner();
  return useQuery({ ...socialQuery(owner), enabled });
}

export function useCardSettings() {
  const owner = useOwner();
  return useQuery({ queryKey: keys.card(owner), queryFn: () => api.fetchCardSettings(owner) });
}

/** Invalidate what a confirmed session changes: journal, XP/credits, campaign evidence, social progress. */
export function invalidateAfterSession(qc: ReturnType<typeof useQueryClient>, owner: string) {
  for (const k of [keys.logs(owner), keys.profile(owner), keys.adventure(owner), keys.atelier(owner), keys.social(owner), keys.journey(owner)]) qc.invalidateQueries({ queryKey: k });
  atlasApresSeance(owner);
  villageApresSeance(owner);
  // F18 : la séance que l'on vient de faire peut être celle d'un groupe (data/commune.ts).
  qc.invalidateQueries({ queryKey: ["commune", owner, "memes"] });
  // Read again when the Aventure tab comes back in front, not now (data/periodicQuests.ts).
  qc.invalidateQueries({ queryKey: ["periodic-quests", owner], refetchType: "none" });
}

/** Records a session: durable write on the device first, then sending. Resolves once the session is safe locally. */
export function useRecordSession() {
  const owner = useOwner();
  const qc = useQueryClient();
  const profile = useProfile().data;
  return useMutation({
    networkMode: "always",
    mutationFn: async (draft: SessionDraft) => {
      const build = buildSession(draft);
      if (build.errors.length) throw Object.assign(new Error(build.errors[0].message), { field: build.errors[0].field });
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Paris";
      const payload = toPayload(build, draft.sport, Crypto.randomUUID(), timezone, profile?.is_elite === true);
      await enqueue(owner, payload, draft.gpsRouteId, draft.replaces);
      return payload;
    },
    onSuccess: () => {
      if (isOnline()) void syncNow(qc, owner).catch(() => {});
    },
  });
}

export function syncNow(qc: ReturnType<typeof useQueryClient>, owner: string) {
  // D3: the adventure starts by itself just before the first session is sent (data/depart.ts). It never fails and never waits more than six seconds.
  const known = (qc.getQueryData<TrainingLog[]>(keys.logs(owner)) ?? []).some((l) => !l.archived_at && (!l.syncStatus || l.syncStatus === "confirmed"));
  return beforeFirstSend(qc, owner, adventureQuery(owner), known).then(() => flushQueue(owner, (eventId, receipt) => rememberReceipt(owner, eventId, receipt))).then((r) => {
    if (r.sent > 0) invalidateAfterSession(qc, owner);
    // D1: the route lists (and every open route detail under the same prefix, with its full trace) are read again only when this
    // flush could have changed them: a route sent, one still waiting (its attempts moved), or a route-to-session link that was waiting.
    // An empty outbox no longer re-downloads them on every start, resume, reconnect and saved session.
    if (isOnline()) void pendingLinks(owner).catch(() => [null]).then((links) =>
      flushRoutes(owner, (route) => api.routeSave(owner, route), (id, event) => api.routeLink(owner, id, event)).then((done) => {
        if (done.sent === 0 && done.left === 0 && links.length === 0) return;
        qc.invalidateQueries({ queryKey: ["routes", owner] });
        qc.invalidateQueries({ queryKey: ["routes-outbox", owner] });
      })).catch(() => {});
    // Imported and planned routes waiting on this phone (V1.7.7) leave with the same synchronisation, not only when « Mes parcours » opens.
    if (isOnline()) void flushLibraryRoutes(owner, (route) => api.routeSaveV2(owner, route)).then((done) => {
      if (done.sent > 0) qc.invalidateQueries({ queryKey: ["routes", owner] });
    }).catch(() => {});
    return r;
  });
}

export function useUpdateSession() {
  const owner = useOwner();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ log, patch }: { log: TrainingLog; patch: api.SessionPatch }) => {
      if (log.syncStatus && log.syncStatus !== "confirmed") throw new Error(t("common.error.notSynced"));
      if (log.user_id && log.user_id !== owner) throw new Error(t("common.error.accountChanged"));
      return api.updateSession(log, patch);
    },
    onSuccess: (row) => {
      qc.setQueryData<TrainingLog[]>(keys.logs(owner), (prev) => (prev ? prev.map((l) => (l.id === row.id ? { ...l, ...row } : l)) : prev));
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: keys.logs(owner) });
      qc.invalidateQueries({ queryKey: keys.adventure(owner) });
      qc.invalidateQueries({ queryKey: ["session-changes", owner] });
    },
  });
}

/** Campaign actions (start, claim a chapter, choose a character): validated server-side with the snapshot revision. */
export function useAdventureAction() {
  const owner = useOwner();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ action, params }: { action: "start" | "claim" | "avatar" | "select"; params: { world?: string; route?: string; avatar?: string; chapter?: number } }) => {
      const snapshot = qc.getQueryData<import("../core/types").AdventureSnapshot>(keys.adventure(owner)) ?? (await api.fetchAdventure(owner));
      if (!snapshot || snapshot.owner !== owner) throw new Error("ADVENTURE_UNAVAILABLE");
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Paris";
      return api.adventureAction(snapshot, action, params, timezone);
    },
    onSuccess: (next) => {
      if (next?.owner === owner) qc.setQueryData(keys.adventure(owner), next);
      qc.invalidateQueries({ queryKey: keys.profile(owner) });
      qc.invalidateQueries({ queryKey: keys.atelier(owner) });
    },
    onError: () => qc.invalidateQueries({ queryKey: keys.adventure(owner) }),
  });
}
