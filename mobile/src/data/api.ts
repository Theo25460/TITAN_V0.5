/* Every server call of the Android app. Same tables, RPCs and rules as the website (production schema v300):
   rewards, credits, possession and progression are only ever written by SECURITY DEFINER functions on the server. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import { Platform } from "react-native";
import type { ClubAgendaAction, ClubAgendaSlot, ClubAgendaView } from "../core/clubAgenda";
import type { ClubMatchView } from "../core/clubMatch";
import type { ClubSeasonAction, ClubSeasonView } from "../core/clubSeason";
import { supabase } from "../lib/supabase";
import type { AdventureSnapshot, Goal, Privacy, Profile, TrainingLog, TrainingPayload } from "../core/types";
import type { HistoryCoverage, ImportBatch, ImportBatchRow, MigrationCall } from "../core";
import { Accords, Fuseau, HistoryWindow } from "../core";
import { completionToSend, detailsToSend, patchToSend, trackToSend } from "./accords";
import { heartRateHere } from "../lib/fileTrace";
import { trace } from "../lib/trace";
import { coupeTrace } from "../lib/coupeTrace";

import { listProfileCopies, preferenceBase, preferenceSignature, protectPreferences, removeProfileCopy } from "./profileCopies";
import { isOnline } from "../lib/network";
import { toAppError } from "../lib/errors";
import { t } from "../i18n";

const TIMEOUT_MS = 20000;

/** Rejects after the timeout so a stalled request never freezes a screen. */
export async function withTimeout<T>(promise: PromiseLike<T>, ms = TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Object.assign(new Error("Request timed out"), { name: "TimeoutError" })), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function rpc<T>(name: string, params?: Record<string, unknown>, ms?: number): Promise<T> {
  const { data, error } = await withTimeout(supabase.rpc(name, params ?? {}), ms);
  if (error) throw error;
  return data as T;
}

/** Public feature flags, readable before any sign-in (titan_feature_flags_v1 answers visitors too). Unknown = off. */
export async function fetchPublicFlags(): Promise<Record<string, boolean>> {
  try {
    const r = await rpc<{ flags?: Record<string, boolean> }>("titan_feature_flags_v1", {}, 6000);
    return r?.flags ?? {};
  } catch {
    return {};
  }
}

/** One more in the anonymous counter of broken screens (lib/appErrors.ts): never called without a touch on « Envoyer un rapport ». */
export const reportAppError = (r: { platform: string; version: string; screen: string; code: string }) =>
  rpc<{ counted?: boolean }>("titan_report_app_error_v1", { p_platform: r.platform, p_version: r.version, p_screen: r.screen, p_code: r.code }, 8000);

/** Ensures the request runs for the account that asked for it (no cross-account leak after a switch). */
export async function assertOwner(owner: string) {
  const { data } = await supabase.auth.getSession();
  if (data.session?.user.id !== owner) throw Object.assign(new Error("AUTH_REQUIRED"), { code: "AUTH_REQUIRED" });
  return data.session;
}

/* ---------- Profile ---------- */
export async function fetchProfile(owner: string): Promise<Profile | null> {
  const { data, error } = await withTimeout(supabase.from("profiles").select("*").eq("id", owner).maybeSingle());
  if (error) throw error;
  if (data && data.id !== owner) throw new Error("PROFILE_MISMATCH");
  return (data as Profile) ?? null;
}

/** Creates the profile row for a brand-new account, exactly like the website's first sync. */
export async function createProfile(owner: string, name: string): Promise<void> {
  await ownerRpc(owner, "titan_save_profile_state", {
    p_state: { user: { name }, meta: {} },
    p_username: name || "Agent",
    p_avatar: null,
    p_inventory: {},
    p_privacy: { publicProfile: false, showStats: false, socialPresence: false, friendRankings: false },
    p_streak_count: 0,
    p_last_week_id: "",
    p_last_seen_news_version: null,
  });
}

/** Preferences live in game_state.user; the server merges only its whitelisted keys and checks the profile version. */
export type Preferences = {
  weeklyGoalSessions?: number;
  cadencePauses?: string[];
  schedule?: Record<string, { sport: string | null; minutes?: number | null; note?: string }>;
  favoriteSports?: string[];
  onboardedAt?: string;
  onboardingComplete?: boolean;
  notifications?: Record<string, unknown>;
  name?: string;
  /** Written by data/routines.ts only: the server keeps the stored list when this one is longer than the offer allows. */
  gymRoutines?: Record<string, unknown>[];
};

// Reserve synchronously: a second intent must not be mistaken for an unchanged profile.
const preferenceFlights = new Map<string, Promise<Profile>>();
export function savePreferences(profile: Profile, prefs: Preferences, opts: { username?: string; privacy?: Privacy } = {}): Promise<Profile> {
  const edit = JSON.parse(JSON.stringify({ prefs, ...opts }));
  const previous = preferenceFlights.get(profile.id);
  const sending = Promise.resolve().then(async () => {
    const session = await assertOwner(profile.id);
    const uncertain = !!previous || (await listProfileCopies(profile.id)).length > 0;
    const base = preferenceBase(profile, edit);
    if (!uncertain && preferenceSignature(base) === preferenceSignature(edit)) return profile;
    const copy = await protectPreferences(profile.id, edit, uncertain ? null : base);
    if (previous) throw new Error("PROFILE_SAVE_IN_PROGRESS");
    if (!Number.isInteger(profile.state_version)) throw new Error("PROFILE_READ_REQUIRED");
    if (!isOnline()) throw new Error("Network offline; preferences preserved");
    await assertOwner(profile.id);
    const { data, error } = await withTimeout(supabase.rpc("titan_save_profile_state", {
      p_state: { user: edit.prefs, meta: { profileVersion: profile.state_version } },
      p_username: edit.username ?? profile.username ?? "Agent",
      p_avatar: null, p_inventory: {},
      p_privacy: edit.privacy ?? profile.privacy ?? {},
      p_streak_count: null, p_last_week_id: profile.last_week_id ?? "", p_last_seen_news_version: null,
    }).setHeader("Authorization", `Bearer ${session.access_token}`));
    if (error) throw error;
    if (!data || data.id !== profile.id || !Number.isInteger(data.state_version)) throw new Error("PROFILE_RECEIPT_INVALID");
    await assertOwner(profile.id);
    await removeProfileCopy(profile.id, copy.key);
    return { ...profile, ...data } as Profile;
  }).finally(() => { if (preferenceFlights.get(profile.id) === sending) preferenceFlights.delete(profile.id); });
  if (!previous) preferenceFlights.set(profile.id, sending);
  return sending;
}

/* ---------- Training log ---------- */
/** A server row as the app holds it. */
export const toClientLog = (l: TrainingLog): TrainingLog => ({ ...l, cat: l.category ?? l.cat, client_event_id: l.client_event_id ?? l.details?.client_event_id, syncStatus: "confirmed" as const });

/* F14: what the phone needs to compare its copy with the stamp of the journal. A server without the function is asked once a day at most. */
const STAMP_ABSENT = "titan.journal-stamp-absent.v1";
const journalStamp = {
  digest: (text: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text),
  memory: {
    get: () => AsyncStorage.getItem(STAMP_ABSENT),
    set: (at: number) => (at ? AsyncStorage.setItem(STAMP_ABSENT, String(at)) : AsyncStorage.removeItem(STAMP_ABSENT)),
  },
};

/** V1.6.6 — the account history for this phone (src/core/web/history-window.js): with a complete copy, the stamp alone when nothing changed
    (F14), otherwise the manifest and the changed rows; without one, every row, page by page by key, onPage publishing the first page. */
export async function refreshLogs(owner: string, cached: { rows: TrainingLog[]; coverage: HistoryCoverage } | null, onPage?: (rows: TrainingLog[], coverage: HistoryCoverage) => unknown) {
  const r = await HistoryWindow.refresh(supabase, owner, cached, { stamp: journalStamp, timeout: (p) => withTimeout(p, 30000), onPage: onPage ? (rows, cov) => onPage(rows.map(toClientLog), cov) : undefined });
  return { ...r, rows: r.rows.map(toClientLog) };
}

/** Every row of the account, read page by page by key (V1.6.6; the offset pages were read again from the start by the server). */
export async function fetchAllLogs(owner: string): Promise<TrainingLog[]> {
  return (await refreshLogs(owner, null)).rows;
}

export type SubmitReceipt = {
  log_id: string;
  xp: number;
  credits: number;
  credits_after: number;
  xp_after: number;
  level_after: number;
  level_bonus: number;
  leveled_up: number;
  requested_xp: number;
  requested_credits: number;
  weekly_xp_remaining: number;
  weekly_credits_remaining: number;
  server_version: string;
  /* Since migration 20261020000000_reward_holds (not yet in production): a high-risk session's reward waits 24 h at most. */
  reward_held?: boolean;
  held_xp?: number;
  held_credits?: number;
  release_at?: string;
};

/** Idempotent: the server keeps a receipt per client_event_id and replays it for an identical retry. */
export async function submitSession(owner: string, payload: TrainingPayload): Promise<SubmitReceipt> {
  // R7: heart rate and discomfort leave with the agreement of the account only (data/accords.ts).
  const details = Accords.porteSante(payload.details) ? await detailsToSend(owner, (await assertOwner(owner)).user.user_metadata, payload.details) : payload.details;
  const data = await ownerRpc<SubmitReceipt[] | SubmitReceipt>(owner, "titan_submit_training_session", {
    p_sport: payload.sport,
    p_category: payload.category,
    p_val: payload.val,
    p_unit: payload.unit,
    p_details: details,
    p_date: payload.date,
  });
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.log_id) throw new Error("SERVER_AUTHORITY_REQUIRED");
  return row;
}

export type SessionPatch = { val?: number; date?: string; note?: string; duration?: number | null; elevation?: number | null; exercises?: unknown[]; extras?: Record<string, unknown>; archived?: boolean };

export async function updateSession(log: TrainingLog, asked: SessionPatch): Promise<TrainingLog> {
  let patch = asked;
  if (Accords.porteSante({ extras: asked.extras })) {
    const user = (await supabase.auth.getSession()).data.session?.user;
    if (user) patch = await patchToSend(user.id, user.user_metadata, asked);
  }
  const data = await rpc<TrainingLog>("titan_update_training_session", { p_id: log.id, p_revision: log.revision || 1, p_patch: patch });
  return { ...data, cat: data.category, syncStatus: "confirmed" };
}

/* ---------- Goals ---------- */
export async function fetchGoals(owner: string): Promise<Goal[]> {
  const { data, error } = await withTimeout(supabase.from("sport_goals").select("*").eq("user_id", owner).order("id").limit(500));
  if (error) throw error;
  return (data ?? []) as Goal[];
}

export type GoalFields = Pick<Goal, "title" | "metric" | "sport" | "target" | "start_date" | "end_date"> & { archived_at?: string | null };

export async function saveGoal(owner: string, fields: Partial<GoalFields>, old?: Goal | null): Promise<Goal> {
  const q = old
    ? supabase.from("sport_goals").update(fields).eq("id", old.id).eq("user_id", owner).eq("revision", old.revision)
    : supabase.from("sport_goals").insert({ ...fields, user_id: owner });
  const { data, error } = await withTimeout(q.select().single());
  if (error) {
    if (error.code === "PGRST116") throw Object.assign(new Error(t("session.api.goalConflict")), { code: "CONFLICT" });
    if (String(error.message).includes("GOAL_LIMIT")) throw new Error(t("session.api.goalLimit"));
    throw error;
  }
  if (!data || data.user_id !== owner) throw new Error(t("session.api.goalUnverified"));
  return data as Goal;
}

/* ---------- Adventure ---------- */
export const fetchAdventure = (owner: string) => ownerRpc<AdventureSnapshot>(owner, "titan_adventure_snapshot", {}, undefined, 15000);

export function adventureAction(snapshot: AdventureSnapshot, action: "start" | "claim" | "avatar" | "select", params: { world?: string; route?: string; avatar?: string; chapter?: number }, timezone: string) {
  return ownerRpc<AdventureSnapshot>(snapshot.owner, "titan_adventure_action", {
    p_action: action,
    p_world: params.world ?? null,
    p_route: params.route ?? "rhythm",
    p_avatar: params.avatar ?? null,
    p_revision: snapshot.revision,
    p_chapter: params.chapter ?? null,
    p_timezone: timezone,
  });
}

/* ---------- Atelier (cosmetics only, bought with credits earned by training) ---------- */
export type AtelierItem = { id: string; cosmetic: string; slot: "frame" | "map" | "card"; unlock: string; name: string; description: string | null; price: number; min_level: number; owned: boolean; /** false : prêté tant que TITAN+ est actif. */ permanent?: boolean; plus_access?: boolean };
export type Atelier = { credits: number; level: number; week_credits: number; week_credit_cap: number; plus: { active: boolean; status?: string; renews_at?: string | null; ends_at?: string | null }; appearance: Record<string, string>; items: AtelierItem[] };
export const fetchAtelier = (owner: string) => ownerRpc<Atelier>(owner, "titan_atelier", {});
export async function purchaseItem(owner: string, itemId: string) {
  const data = await ownerRpc<{ item_id: string; cost: number; credits_after: number }[]>(owner, "titan_purchase_shop_item", { p_item_id: itemId });
  return Array.isArray(data) ? data[0] : data;
}
export const setAppearance = (owner: string, slot: string, item: string | null) => ownerRpc<Record<string, string>>(owner, "titan_set_appearance", { p_slot: slot, p_item: item });

/* ---------- Community ---------- */
export type Friend = { id: string; name: string; avatar: string; level: number | null; week_days: number | null; last_active: string | null };
export type Moment = { id: string; kind: string; title: string; detail: string | null; sport: string | null; created_at: string; mine: boolean; visibility: string; author: { id: string; name: string; avatar: string }; cheers: number; cheered: boolean };
export type Challenge = { id: string; title: string; metric: "effort_minutes" | "active_days" | "distance_km" | "sessions"; sport: string | null; target: number; starts_at: string; ends_at: string; mine: boolean; my_status: "joined" | "invited"; status: "active" | "ended"; members: { id: string | null; name: string; status: string; progress: number | null }[] };
export type GuildWeek = { guild_id: string; week_start: string; target: number; minutes: number; members: { id: string; name: string; role: string; minutes: number; days: number }[] } | null;
export type SocialOverview = {
  me: { id: string; friend_code: string; findable: boolean };
  friends: Friend[];
  requests_in: { id: string; name: string; avatar: string; at: string }[];
  requests_out: { id: string; name: string; at: string; expires_at?: string }[];
  moments: Moment[];
  challenges: Challenge[];
  expedition: unknown;
  guild: GuildWeek;
};
export const fetchSocial = (owner: string) => ownerRpc<SocialOverview>(owner, "titan_social_overview", {});
export const friendRequest = (code: string) => rpc<{ status: string }>("titan_social_request", { p_code: code });
export const friendRespond = (user: string, accept: boolean) => rpc<{ status: string }>("titan_social_respond", { p_user: user, p_accept: accept });
export const friendRemove = (user: string) => rpc("titan_social_remove", { p_user: user });
/* The reason records where the block was made (free text, server side): the platform, so an iPhone block is not filed as Android. */
export const blockUser = (user: string) => rpc("titan_block_user", { p_blocked_id: user, p_reason: Platform.OS === "ios" ? "ios" : "android" });
/* Social lot A: personal invitation links (one use, 7 days, revocable) and one's own blocks. */
export type FriendLinkPreview = { valid: boolean; expiresAt?: string; own?: boolean; friends?: boolean; inviter?: { name: string; avatar: string } };
export const friendLinkCreate = (owner: string) => ownerRpc<{ id: string; token: string; expiresAt: string }>(owner, "titan_friend_link_create_v1", {});
export const friendLinkPreview = (owner: string, token: string) => ownerRpc<FriendLinkPreview>(owner, "titan_friend_link_preview_v1", { p_token: token });
export const friendLinkAccept = (owner: string, token: string) => ownerRpc<{ status: "friends"; id: string; name: string; spent: boolean }>(owner, "titan_friend_link_accept_v1", { p_token: token });
export type BlockedAccount = { id: string; name: string; at: string };
export const fetchBlocks = (owner: string) => ownerRpc<BlockedAccount[]>(owner, "titan_blocks_v1", {});
export const unblockUser = (owner: string, user: string) => ownerRpc<boolean>(owner, "titan_unblock_user", { p_blocked_id: user });
/* The server toggles: a second cheer takes the first one back. */
export const momentCheer = (id: string) => rpc<{ cheered?: boolean; count?: number } | null>("titan_moment_cheer", { p_id: id });
export const momentDelete = (id: string) => rpc("titan_moment_delete", { p_id: id });
export const momentShare = (p: { kind: string; title: string; detail?: string | null; sport?: string | null; logId?: string | null; visibility?: "friends" | "private" }) =>
  rpc("titan_moment_share", { p_kind: p.kind, p_title: p.title, p_detail: p.detail ?? null, p_sport: p.sport ?? null, p_log_id: p.logId ?? null, p_visibility: p.visibility ?? "friends" });
export const challengeCreate = (p: { title: string; metric: Challenge["metric"]; sport: string | null; target: number; days: number; invitees: string[] }) =>
  rpc<{ id: string; invited: number }>("titan_challenge_create", { p_title: p.title, p_metric: p.metric, p_sport: p.sport, p_target: p.target, p_days: p.days, p_invitees: p.invitees });
/** AUD-22: a challenge open to anyone holding its one-use link (no friend needed), and a fresh link for an existing own challenge. */
export const challengeOpenCreate = (p: { title: string; metric: Challenge["metric"]; sport: string | null; target: number; days: number }) =>
  rpc<{ id: string; token: string; expiresAt: string }>("titan_challenge_open_create_v1", { p_title: p.title, p_metric: p.metric, p_sport: p.sport, p_target: p.target, p_days: p.days });
export const challengeLinkCreate = (id: string) => rpc<{ id: string; token: string; expiresAt: string }>("titan_challenge_link_create_v1", { p_challenge: id });
export const challengeRespond = (id: string, action: "join" | "decline" | "leave") => rpc("titan_challenge_respond", { p_id: id, p_action: action });
/* Social lot C: La Grande Cordée (a cooperative mode of the friends' challenge). The server counts longueurs, summit and title. */
export type CordeeList = { cordees: import("../core/cordee").CordeeState[]; titles: string[] };
export const fetchCordees = (owner: string) => ownerRpc<CordeeList>(owner, "titan_cordees_v1", {});
export const cordeeCreate = (owner: string, p: { route: string; pace: string; days: number; invitees: string[] }) =>
  ownerRpc<{ id: string; invited: number }>(owner, "titan_cordee_create_v1", { p_route: p.route, p_pace: p.pace, p_days: p.days, p_invitees: p.invitees });
/** V1.8.1: transmit or confirm the relay of a pilot cordée. The server checks membership, the confirmed session, the other member and
    the other day; a repeated call answers changed: false. */
export const cordeeRelay = (owner: string, id: string, action: "transmit" | "confirm") =>
  ownerRpc<import("../core/cordee").CordeeRelay & { changed: boolean }>(owner, "titan_cordee_relay_v1", { p_id: id, p_action: action });
/** V1.8.2: take, hand over (to one member or, with no `to`, to the whole cordée), withdraw or accept the relay. No reason is ever sent. */
export const cordeeRelayTurn = (owner: string, id: string, action: import("../core/cordee").CordeeTurn, to: string | null = null) =>
  ownerRpc<import("../core/cordee").CordeeRelay & { changed: boolean }>(owner, "titan_cordee_relay_turn_v1", { p_id: id, p_action: action, p_to: to });
/** The public preview of a challenge or cordée invitation link (never a name), and accepting it on an explicit tap. */
/** V1.8.3: propose a new route to the group of a finished cordée, accept, decline or withdraw (the server decides who may). */
export const cordeeSuite = (owner: string, from: string, action: "propose" | import("../core/cordee").CordeeSuiteAction,
  p: { suite?: string | null; route?: string | null; pace?: string | null; days?: number | null } = {}) =>
  ownerRpc<import("../core/cordee").CordeeSuiteAnswer>(owner, "titan_cordee_suite_v1",
    { p_from: from, p_action: action, p_suite: p.suite ?? null, p_route: p.route ?? null, p_pace: p.pace ?? null, p_days: p.days ?? null });
export type ChallengeLinkPreview = { valid: boolean; title?: string; metric?: string; sport?: string | null; target?: number; endsAt?: string; kind?: "individual" | "cordee"; route?: string | null; pace?: string | null; participants?: number };
export const challengeLinkPreview = (token: string) => rpc<ChallengeLinkPreview>("titan_challenge_link_preview_v1", { p_token: token });
export const challengeLinkAccept = (owner: string, token: string) => ownerRpc<unknown>(owner, "titan_challenge_link_accept_v1", { p_token: token });
/** Social lot D: what happened in one's circle since a moment (the server clamps it to 1 hour .. 30 days). */
/** V1.9.1 — the athlete's side of the coach follow-up (titan_coach_followup_v1, behind screens.coach_followup). */
export const coachFollowup = <T = unknown>(owner: string, action: string, data: Record<string, unknown> = {}) =>
  ownerRpc<T>(owner, "titan_coach_followup_v1", { p_action: action, p_data: data });
/** V1.9.2 — Retour sur la séance: the athlete's feedback (all, or one session's), answer, « compris ». Behind screens.coach_feedback. */
export const coachFeedback = <T = unknown>(owner: string, action: string, data: Record<string, unknown> = {}) =>
  ownerRpc<T>(owner, "titan_coach_feedback_v1", { p_action: action, p_data: data });
/** V1.9.4 — Programmation multi-semaines: the athlete's programmes, their detail and the answers (titan_coach_program_v1, behind screens.coach_programs). */
export const coachProgram = <T = unknown>(owner: string, action: string, data: Record<string, unknown> = {}) =>
  ownerRpc<T>(owner, "titan_coach_program_v1", { p_action: action, p_data: data });
/** V1.9.5 — Bilans de cycle partageables: the athlete's reports, their detail, the validation, retractions, withdrawal and file (titan_coach_cycle_v1, behind screens.coach_cycle_report). */
export const coachCycle = <T = unknown>(owner: string, action: string, data: Record<string, unknown> = {}) =>
  ownerRpc<T>(owner, "titan_coach_cycle_v1", { p_action: action, p_data: data });
/** Answer a proposal through the existing portal (accepted / declined), as the website does. */
export const coachAnswer = (owner: string, id: string, revision: number, status: "accepted" | "declined") =>
  ownerRpc<unknown>(owner, "titan_coach_portal", { p_action: "assignment_status", p_data: { id, revision, status } });
export const fetchSocialDigest = (owner: string, since: string | null) => ownerRpc<import("../core/cordee").SocialDigest>(owner, "titan_social_digest_v1", { p_since: since });
export const wearTitle = (owner: string, key: string | null) => ownerRpc<{ key: string | null; label: string | null }>(owner, "titan_set_displayed_title", { p_key: key });
export const expeditionJoin = (id: string) => rpc("titan_expedition_join", { p_id: id });
type DuoFriend = { id: string; name: string };
type DuoPair = { id: string; role: "inviter" | "invitee"; partner: DuoFriend };
/** Social lot B: the frozen outcome of the last Duo that reached its end (14 days), the partner named only while still a friend. */
export type DuoLast = { id: string; endsOn: string; target: number; reached: boolean; myDays: number; together: number; partner: DuoFriend | null } | null;
export type DuoState = { status: "none"; friends: DuoFriend[]; last?: DuoLast }
  | (DuoPair & { status: "pending" })
  | (DuoPair & { status: "active"; daysLeft: number; target: number; myDays: number; /** null : une personne en pause dans sa Cordée. */ partnerDays: number | null; together: number; nudgedToday: boolean; nudgesReceived: number });

export async function fetchDuo(owner: string): Promise<DuoState | null> {
  try {
    const flags = await ownerRpc<{ flags?: Record<string, boolean> }>(owner, "titan_feature_flags_v1", {});
    if (flags?.flags?.["screens.buddy"] !== true) return null;
    const state = await ownerRpc<DuoState>(owner, "titan_buddy_v1", {});
    if (state?.status === "none" || state?.status === "pending" || state?.status === "active") return state;
    throw new Error("DUO_UNAVAILABLE");
  } catch (error) {
    if (toAppError(error).code === "UNAVAILABLE") return null;
    throw error;
  }
}

export const duoInvite = (owner: string, friend: string) => ownerRpc(owner, "titan_buddy_invite_v1", { p_friend: friend });
export const duoRespond = (owner: string, id: string, accept: boolean) => ownerRpc(owner, "titan_buddy_respond_v1", { p_id: id, p_accept: accept });
export const duoNudge = (owner: string, id: string) => ownerRpc(owner, "titan_buddy_nudge_v1", { p_id: id });
export const duoEnd = (owner: string, id: string) => ownerRpc<boolean>(owner, "titan_buddy_end_v1", { p_id: id });

export const fetchGuild = () => rpc<Record<string, unknown> | null>("titan_get_my_guild");
/** AUD-44: the guild's chronicle — last weeks against the target, weeks held together, best streak (members only). */
export type GuildHistory = { target: number; weeks: { week: string; minutes: number; held: boolean }[]; held: number; bestStreak: number } | null;
export const fetchGuildHistory = (owner: string) => ownerRpc<GuildHistory>(owner, "titan_guild_history_v1", { p_weeks: 12 });
/** The guild's join code and name, read from the member-only RPC the website already uses (AUD-05): the weekly payload has no code. */
export type GuildIdentity = { id: string; code: string; name: string };
export async function fetchGuildIdentity(owner: string): Promise<GuildIdentity | null> {
  const g = await ownerRpc<Record<string, unknown> | null>(owner, "titan_get_my_guild", {});
  if (!g || typeof g.id !== "string") return null;
  return { id: g.id, code: typeof g.code === "string" ? g.code : "", name: typeof g.name === "string" ? g.name : "" };
}
export const guildCreate = (name: string, motto: string) => rpc("titan_create_guild", { p_name: name, p_motto: motto });
export const guildJoin = (code: string) => rpc("titan_join_guild", { p_code: code });
export const guildLeave = () => rpc("titan_leave_guild");
export const guildSend = (content: string) => rpc("titan_send_guild_message", { p_content: content });

/* ---------- Events (AUD-23): the server layer the website already shows ---------- */
export type PeriodicQuests = { version: number; week: unknown; month: unknown; souvenirs: { weeks: number; months: number } };
export type CommonQuest = { id: string; title: string; detail: string | null; weekStart: string; endsAt: string; target: number; minutes: number; members: number; joined: boolean; mine: number; state: "open" | "done" | "closed" } | null;
export type SeasonState = { current: { id: string; name: string; rules: string | null; startsOn: string; endsOn: string; state: "upcoming" | "running"; participants: number; joined: boolean; myMinutes: number; myDays: number } | null; archive: PastSeason[] };
export type PastSeason = { id: string; name: string; startsOn: string; endsOn: string; participants: number; minutes: number; mine: { minutes: number; days: number } | null };
export type WorldGoal = { id: string; title: string; detail: string | null; startsOn: string; endsOn: string; levels: number[]; minutes: number; members: number; joined: boolean; mine: number; level: number; state: "open" | "upcoming" | "closed" } | null;
export type CadenceWeek = { week: string; days: number; target: number; held: boolean; claimed: boolean; reward: number };
export type CadenceStatus = { current: CadenceWeek; previous: CadenceWeek } | null;
export type ExpeditionTitle = { id: string; title: string; expedition: string; ended_at: string };

/** The season alone, for the notebook of the adventure. An older server without it: none. */
export const fetchSeason = (owner: string) =>
  ownerRpc<SeasonState>(owner, "titan_season_v1", {}).catch((e) => (toAppError(e).code === "UNAVAILABLE" ? null : Promise.reject(e)));
/** The titles won on expeditions, for the badges of the notebook. */
export const fetchTitles = (owner: string) =>
  ownerRpc<ExpeditionTitle[]>(owner, "titan_expedition_titles", {}).then((list) => (Array.isArray(list) ? list : [])).catch((e) => (toAppError(e).code === "UNAVAILABLE" ? [] : Promise.reject(e)));
/** The quests of the week and of the month alone, for the Aventure tab. An older server without them: none. */
export const fetchPeriodicQuests = (owner: string) =>
  ownerRpc<PeriodicQuests>(owner, "titan_periodic_quests_v1", {}).catch((e) => (toAppError(e).code === "UNAVAILABLE" ? null : Promise.reject(e)));
/** AUD-25: +50 cosmetic credits for a held week (current or previous), once. */
export const cadenceClaim = (owner: string, week: string) => ownerRpc<{ week: string; credits: number; balance: number }>(owner, "titan_cadence_week_claim_v1", { p_week: week });
export const questClaim = (owner: string, scope: "week" | "month") => ownerRpc(owner, "titan_periodic_quest_claim_v1", { p_scope: scope });
export const commonQuestJoin = (owner: string, id: string, join: boolean) => ownerRpc(owner, "titan_common_quest_join_v1", { p_quest: id, p_join: join });
export const seasonJoin = (owner: string, id: string, join: boolean) => ownerRpc(owner, "titan_season_join_v1", { p_season: id, p_join: join });
export const worldGoalJoin = (owner: string, id: string, join: boolean) => ownerRpc(owner, "titan_world_goal_join_v1", { p_goal: id, p_join: join });

/* ---------- History import (AUD-43) ---------- */
/* V1.6.4 — Migration de l’historique: one batch per file, one result per row, resumable from the row the server expects. */
export const importBatchOpen = (owner: string, p: { format: string; hash: string; total: number; name: string }) =>
  ownerRpc<ImportBatch>(owner, "titan_import_batch_open_v1", { p_format: p.format, p_file_hash: p.hash, p_total: p.total, p_file_name: p.name });
export const importBatchRows = (owner: string, batch: string, items: Record<string, unknown>[]) =>
  ownerRpc<ImportBatch>(owner, "titan_import_batch_rows_v1", { p_batch: batch, p_items: items }, undefined, 60000);
/** F21: one of the two calls of a carnet (Migration.appels). */
export const importCall = (owner: string, [name, args]: MigrationCall) => ownerRpc<ImportBatch>(owner, name, args, undefined, 60000);
/** F21: the number of this account in its carnets. Null: a server without them, or their flag closed; a network failure is thrown as it is. */
export const carnetMark = (owner: string) => ownerRpc<string>(owner, "titan_carnet_mark_v1", {}).catch((e: unknown) => { if (rpcMissing(e) || /FEATURE_DISABLED/.test(String((e as Error)?.message))) return null; throw e; });
export const importBatchReport = (owner: string, batch: string, outcome: string | null = null, offset = 0) =>
  ownerRpc<ImportBatch & { rows: ImportBatchRow[] }>(owner, "titan_import_batch_v1", { p_batch: batch, p_outcome: outcome, p_offset: offset, p_limit: 200 });
export const importBatches = (owner: string) => ownerRpc<ImportBatch[]>(owner, "titan_import_batches_v1", {});
export const importBatchWithdraw = (owner: string, batch: string, apply: boolean) =>
  ownerRpc<ImportBatch & { applied: boolean; effects: Record<string, number> }>(owner, "titan_import_batch_withdraw_v1", { p_batch: batch, p_apply: apply }, undefined, 60000);

/* ---------- Community lot 8 (C4 ranking, C5 intents, C7 clubs) ---------- */
export type Ranking = { optedIn: boolean; entries?: { rank: number; name: string; score: number; activeDays: number; progressPct: number | null; me: boolean }[]; me?: { score: number; activeDays: number; progressPct: number | null } | null };
export const fetchRanking = (owner: string) => ownerRpc<Ranking>(owner, "titan_ranking_v1", { p_sport: null });
export const rankingSet = (owner: string, on: boolean) => ownerRpc<boolean>(owner, "titan_ranking_set_v1", { p_on: on });
export type Intents = { mine: { intent: string; visibility: string; done: boolean; cheers: number } | null; friends: { userId: string; name: string; intent: string; done: boolean; cheered: boolean }[] };
export const fetchIntents = (owner: string, day: string) => ownerRpc<Intents>(owner, "titan_intents_v1", { p_day: day });
export const intentSet = (owner: string, day: string, text: string, friends: boolean) => ownerRpc(owner, "titan_intent_set_v1", { p_day: day, p_text: text, p_visibility: friends ? "friends" : "private" });
export const intentDone = (owner: string, day: string, done: boolean) => ownerRpc(owner, "titan_intent_done_v1", { p_day: day, p_done: done });
export const intentCheer = (owner: string, friend: string, day: string, on: boolean) => ownerRpc(owner, "titan_intent_cheer_v1", { p_owner: friend, p_day: day, p_on: on });
export type Club = { id: string; name: string; description: string | null; role: string; members: number; code: string | null; trophies?: { id: string; title: string; note: string | null; on: string }[]; announcements?: { id: string; body: string; at: string }[] };
export const fetchClubs = (owner: string) => ownerRpc<Club[] | null>(owner, "titan_club_my_v1", {});
export const clubJoin = (owner: string, code: string) => ownerRpc<string>(owner, "titan_club_join_v1", { p_code: code, p_club: null });
/** Social lot B: the common goal of the week, read by every member as a total (never a name). */
/** minutes and active are null below 3 members: the server never gives a total that would be another member's week. */
export type ClubWeek = { club: string; weekStart: string; goal: number | null; minutes: number | null; members: number; active: number | null; canSet: boolean };
export const fetchClubWeek = (owner: string, club: string) => ownerRpc<ClubWeek>(owner, "titan_club_week_v1", { p_club: club });
/** V1.8.4: a club's private season (current one and the last frozen report). Aggregates are null below 3 participants. */
export const fetchClubSeason = (owner: string, club: string) => ownerRpc<ClubSeasonView>(owner, "titan_club_season_v1", { p_club: club });
/** V1.8.4: join, pause, resume, leave (any member); postpone (7 or 14 days) and stop (administrators). Creation is on the website. */
export const clubSeasonAct = (owner: string, club: string, action: ClubSeasonAction, days: number | null = null) =>
  ownerRpc<ClubSeasonView>(owner, "titan_club_season_act_v1", { p_club: club, p_action: action, p_title: null, p_pace: null, p_weeks: null, p_starts_on: null, p_days: days });
/** V1.8.5: a club's meeting with another club (current one and the last frozen recap). The other club is a name, a number of
    participants and a rate; rates are null below 3 participants. */
export const fetchClubMatch = (owner: string, club: string) => ownerRpc<ClubMatchView>(owner, "titan_club_match_v1", { p_club: club });
/** V1.8.5: join, leave (any member), stop (administrators), feedback after the end. Proposing and answering a code are on the website. */
export const clubMatchAct = (owner: string, club: string, action: "join" | "leave" | "stop" | "feedback", answers: { clear: boolean; again: boolean } | null = null) =>
  ownerRpc<ClubMatchView>(owner, "titan_club_match_act_v1", { p_club: club, p_action: action, p_format: null, p_pace: null, p_weeks: null, p_starts_on: null,
    p_match: null, p_clear: answers ? answers.clear : null, p_again: answers ? answers.again : null });

/** V1.8.6: a club's agenda (meetings to come, cancelled ones included, and those finished in the last 30 days). A member reads counts of
    answers, never a name; the precise place only once they come, hesitate or wait; the group's totals from 3 linked sessions. */
export const fetchClubAgenda = (owner: string, club: string) => ownerRpc<ClubAgendaView>(owner, "titan_club_agenda_v1", { p_club: club });
/** B2 FF-07: what a meeting's invitation link (/social?rdv=CODE) opens, the same read as the website (clubs.js openInvite): the
    meeting of one of my clubs, or a status (unavailable, expired) that never says a title, a time or a place. Writes nothing. */
export type ClubAgendaInvite = { status?: string; club?: string; slot?: ClubAgendaSlot } | null;
export const clubAgendaInvite = (owner: string, code: string) => ownerRpc<ClubAgendaInvite>(owner, "titan_club_agenda_invite_v1", { p_code: code });
/** V1.8.6: answer, remind, attend, link or unlink one's own session (any member); fallback and cancel (administrators). Proposing,
    moving and managing a series are on the website. Nothing here ever writes a session. */
export const clubAgendaAct = (owner: string, club: string, action: ClubAgendaAction, args: { slot: string; answer?: "yes" | "maybe" | "no" | null; on?: boolean | null; log?: string | null }) =>
  ownerRpc<ClubAgendaView>(owner, "titan_club_agenda_act_v1", { p_club: club, p_action: action, p_slot: args.slot, p_event: null, p_answer: args.answer ?? null,
    p_on: args.on ?? null, p_starts_at: null, p_log: args.log ?? null, p_form: null });

/* ---------- Life chapters (AUD-48) ---------- */
export type LifeChapter = { id: string; title: string; startsOn: string; endsOn: string | null; open: boolean; days: number; minutes: number; sessions: number };
export const fetchChapters = (owner: string) => ownerRpc<LifeChapter[]>(owner, "titan_chapters_v1", {});
export const chapterStart = (owner: string, title: string) => ownerRpc<string>(owner, "titan_chapter_start_v1", { p_title: title, p_starts_on: null });
export const chapterClose = (owner: string, id: string) => ownerRpc<boolean>(owner, "titan_chapter_close_v1", { p_id: id, p_ends_on: null });

/* ---------- Time capsules (AUD-40) ---------- */
export type Practice = { minutes: number; days: number };
export type Capsules = {
  delivered: { id: string; message: string; months: number; writtenOn: string; deliverOn: string; opened: boolean; then: Practice; now: Practice }[];
  waiting: { id: string; months: number; deliverOn: string }[];
};
export const fetchCapsules = (owner: string) => ownerRpc<Capsules>(owner, "titan_capsules_v1", {});
export const capsuleCreate = (owner: string, message: string, months: 3 | 6 | 12) => ownerRpc<{ id: string; deliverOn: string }>(owner, "titan_capsule_create_v1", { p_message: message, p_months: months });
export const capsuleOpen = (owner: string, id: string) => ownerRpc<boolean>(owner, "titan_capsule_open_v1", { p_id: id });

/* ---------- Public card ---------- */
export type CardSettings = { enabled: boolean; slug: string | null; show: Record<string, boolean> } & Record<string, unknown>;
export const fetchCardSettings = (owner: string) => ownerRpc<CardSettings>(owner, "titan_public_card_settings", {});
export const saveCard = (owner: string, enabled: boolean, show: Record<string, boolean>, newLink = false) => ownerRpc<CardSettings>(owner, "titan_public_card_save", { p_enabled: enabled, p_show: show, p_new_link: newLink });

/* ---------- Account ---------- */
export const exportOwnData = (owner: string) => ownerRpc<Record<string, unknown>>(owner, "export_own_data", {}, undefined, 30000);
export const deleteOwnAccount = (owner: string) => ownerRpc(owner, "delete_own_account", {}, undefined, 30000);

/* ---------- Connected sources (Health Connect) ---------- */
export type SourceStatus = { source: string; granted: boolean };
export const sourceConsent = (owner: string, source: "health_connect", consent: boolean, current?: () => boolean) =>
  ownerRpc<{ granted: boolean }>(owner, "titan_set_source_consent_v1", { p_source: source, p_granted: consent }, current);
export const dailyActivity = (owner: string, from: string, to: string) =>
  ownerRpc<{ day: string; steps: number; sources?: string[]; updatedAt?: string }[]>(owner, "titan_daily_activity_v1", { p_from: from, p_to: to });
export const sourcesStatus = (owner: string) => ownerRpc<SourceStatus[]>(owner, "titan_sources_v1", {});
/* V1.6.5 — Centre des sources: the center read by its owner (bundle v24) and one Santé Connect run reported by the phone. */
export const sourceCenter = (owner: string, current?: () => boolean) =>
  ownerRpc<import("../core").SourceCenterData>(owner, "titan_source_center_v1", {}, current);
export const reportSourceRun = (owner: string, run: Record<string, unknown>, current?: () => boolean) =>
  ownerRpc<import("../core").SourceRun>(owner, "titan_source_run_v1", { p_source: "health_connect", p_run: run }, current);
export type ImportResult = { status: "imported" | "linked" | "duplicate"; log_id?: string; needs_review?: boolean };
export const importActivity = async (owner: string, p: { externalId: string; sport: string; startedAt: string; minutes: number; km?: number; offset?: number }, current?: () => boolean): Promise<ImportResult> => {
  const sent = { p_source: "health_connect", p_external_id: p.externalId, p_sport: p.sport, p_started_at: p.startedAt, p_duration_minutes: p.minutes, p_distance_km: p.km ?? null };
  // F27 (migration 20270105310100): the zone of the place, and whether the source wrote it. Without the migration, the call as before.
  const device = Fuseau.appareil(), { zone, source } = Fuseau.choisir({ ms: Date.parse(p.startedAt), decalage: p.offset, appareil: device });
  const r = await newerRpc<ImportResult>(owner, "titan_import_activity_v2", { ...sent, p_zone: { timezone: zone, zoneSource: source, ...(zone === device ? {} : { deviceZone: device }) } }, current);
  return r.ok ? r.data : ownerRpc<ImportResult>(owner, "titan_import_activity_v1", sent, current);
};
export async function importDailySteps(owner: string, day: string, steps: number, current?: () => boolean) {
  const result = await ownerRpc<{ day: string; steps: number }>(owner, "titan_import_daily_activity_v1", { p_source: "health_connect", p_day: day, p_steps: steps }, current);
  if (result?.day !== day || result.steps !== steps) throw new Error("STEPS_IMPORT_UNCONFIRMED");
  return result;
}
/** E4.1 (D1 #12): the days read on the phone in one call (supabase/migrations/20261209140000_e4_daily_activity_batch.sql). `null` when the
    server does not have the function yet: the caller then imports day by day, as before. Each day must come back as sent. */
let batchMissing = false;
export async function importDailyStepsBatch(owner: string, days: { day: string; steps: number }[], current?: () => boolean): Promise<boolean | null> {
  if (batchMissing || !days.length) return null;
  let result: { day: string; steps: number }[];
  try {
    result = await ownerRpc<{ day: string; steps: number }[]>(owner, "titan_import_daily_activity_batch_v1", { p_source: "health_connect", p_days: days.map((d) => ({ day: d.day, steps: d.steps })) }, current);
  } catch (e) {
    if (rpcMissing(e)) { batchMissing = true; return null; }
    throw e;
  }
  if (!Array.isArray(result) || result.length !== days.length || result.some((r, i) => r?.day !== days[i].day || r.steps !== days[i].steps)) throw new Error("STEPS_IMPORT_UNCONFIRMED");
  return true;
}
/** Tests only: forget that the server lacked the grouped import. */
export const resetStepsBatchForTests = () => { batchMissing = false; };
/* V1.6.2: the server links of one session (or the account's recent links) and the athlete's reversible decision. */
/** V1.6.3: what corrections, archives and restores changed on one session (titan_session_changes_v1, owner only, bundle v22). */
export const sessionChanges = (owner: string, logId: string, current?: () => boolean) =>
  ownerRpc<import("../core").SessionChangeEntry[]>(owner, "titan_session_changes_v1", { p_log_id: logId }, current);
export const sessionMatches = (owner: string, logId?: string, current?: () => boolean) =>
  ownerRpc<import("../core").SessionMatchRow[]>(owner, "titan_session_matches_v1", logId ? { p_log_id: logId } : {}, current);
export const resolveSessionMatch = (owner: string, source: string, ref: string, decision: import("../core").MatchDecision, current?: () => boolean) =>
  ownerRpc<import("../core").SessionMatchRow>(owner, "titan_resolve_session_match_v1", { p_source: source, p_external_id: ref, p_decision: decision }, current);
export const archiveImported = (owner: string, source: "health_connect" | "garmin", current?: () => boolean) =>
  ownerRpc<number>(owner, "titan_archive_imported_v1", { p_source: source }, current);

/* ---------- Route library (private GPS traces) ---------- */
export type RouteMeta = { id: string; eventId?: string | null; sport: string; startedAt: string; distanceM: number; durationS: number; ascentM: number | null; points: number };
export type RouteFull = RouteMeta & { track: import("../lib/gpsTrack").EncodedTrack };
/** Private data must use the token of the checked owner, including if Auth changes before fetch starts. */
export async function ownerRpc<T>(owner: string, name: string, params: Record<string, unknown>, current?: () => boolean, timeout?: number): Promise<T> {
  const session = await assertOwner(owner);
  if (current && !current()) throw Object.assign(new Error("AUTH_REQUIRED"), { code: "AUTH_REQUIRED" });
  const { data, error, status } = await withTimeout(supabase.rpc(name, params).setHeader("Authorization", `Bearer ${session.access_token}`), timeout);
  // The HTTP status travels with the error: it tells a service that is down (503) from one request in error (500).
  if (error) throw status ? Object.assign(error, { status }) : error;
  return data as T;
}
/** A recorded trace joins the private library. With the v2 library (V1.7.7) it carries the summary of the GPS engine, so outings on the
    same route can be compared on moving time; a server that only has v1 keeps the trace without it (same route, same id, no duplicate). */
export async function routeSave(owner: string, p: { clientRouteId: string; sport: string; startedAt: string; distanceM: number; durationS: number; ascentM: number | null; track: import("../lib/gpsTrack").EncodedTrack; summary?: Record<string, unknown> | null; name?: string }) {
  const track = p.track.hr ? await trackToSend(owner, (await assertOwner(owner)).user.user_metadata, p.track) : p.track;
  const save = (sent: typeof track) => routeSaveV2(owner, { clientRouteId: p.clientRouteId, sport: p.sport, startedAt: p.startedAt, distanceM: p.distanceM, durationS: p.durationS, ascentM: p.ascentM, track: sent, name: p.name, origin: "recorded", summary: (p.summary ?? null) as RouteSummary | null });
  try { return await save(track); }
  // N3: a server without its migration refuses a version 2 trace. The same positions leave as version 1.
  catch (e) { if (track.v !== 2 || (e as Error)?.message !== "BAD_TRACK") throw e; return save(trace().enV1(track)); }
}
/** R7 and N3: how many traces carry a heart rate, on the account and on this phone; `erase` removes it and keeps the traces. */
export async function routesHealth(owner: string, erase: boolean): Promise<number> {
  const here = await heartRateHere(owner, erase), there = await newerRpc<{ count: number }>(owner, "titan_routes_health_v1", { p_erase: erase });
  return here + (there.ok ? there.data?.count ?? 0 : 0);
}
export const routeLink = (owner: string, clientRouteId: string, eventId: string) => ownerRpc<boolean>(owner, "titan_route_link_v1", { p_client_route_id: clientRouteId, p_event_id: eventId });
export const routeForEvent = (owner: string, eventId: string) => ownerRpc<RouteMeta | null>(owner, "titan_route_for_event_v1", { p_event_id: eventId });
export const routesList = (owner: string) => ownerRpc<RouteMeta[]>(owner, "titan_routes_v1", { p_limit: 100 });
export const routeGet = (owner: string, id: string) => ownerRpc<RouteFull>(owner, "titan_route_get_v1", { p_id: id });
export const routeDelete = (owner: string, id: string) => ownerRpc<boolean>(owner, "titan_route_delete_v1", { p_id: id });

/** Where the account's TITAN+ comes from, as the server sees it: its own source (a store subscription, an offered access) or only a seat
    included by a coach. A seat must never stop the athlete from buying their own offer (Coach included): it ends with the coach's plan. */
export type MyPlan = { titanPlus: boolean; own: boolean; viaCoach: boolean; /** Whose offer includes it, when it is a seat. */ coachName?: string; /** This account has a Coach offer: its follows pause with it. */ coach?: boolean; /** Which one. */ offer?: "coach" | "coach_pro"; /** The athletes it follows today, paused ones included. */ used?: number };
const coachOf = (p?: { plan?: unknown; used?: unknown } | null) => (p ? { coach: true, ...(p.plan === "coach" || p.plan === "coach_pro" ? { offer: p.plan as "coach" | "coach_pro" } : {}), ...(Number.isInteger(p.used) ? { used: p.used as number } : {}) } : {});
export async function fetchMyPlan(owner: string): Promise<MyPlan> {
  const data = await ownerRpc<Partial<MyPlan> | null>(owner, "titan_my_plan_v1", {});
  if (!data || typeof data.own !== "boolean" || typeof data.viaCoach !== "boolean") throw new Error("PLAN_UNREADABLE");
  return { titanPlus: data.titanPlus === true, own: data.own, viaCoach: data.viaCoach, ...(typeof data.coachName === "string" && data.coachName ? { coachName: data.coachName } : {}), ...coachOf((data as { coachPlan?: { plan?: unknown; used?: unknown } | null }).coachPlan) };
}

/** What a coach planned with several athletes since a day, in one read: only the columns of the list, never an instruction. The policy
    « coach_assignments_participants » lets each of the two read it. */
export async function coachPlanned(owner: string, links: string[], from: string) {
  await assertOwner(owner);
  const { data, error } = await withTimeout(supabase.from("coach_assignments").select("link_id,title,sport,planned_date,status").in("link_id", links).gte("planned_date", from).order("planned_date"));
  if (error) throw error;
  return (data ?? []) as { link_id: string; title: string; sport: string; planned_date: string; status: string }[];
}

/* ---------- V1.7.7 route library v2, personal points, outside services ---------- */
// eslint-disable-next-line import/first -- kept with the block that uses it (several branches add to this file)
import { SITE_URL } from "../lib/config";
/** True when the server does not know this function yet (migration not applied): PostgREST answers PGRST202 / HTTP 404.
    Every V1.7.7 call falls back on it instead of failing: the screens then say what stays on the phone. */
export function rpcMissing(e: unknown): boolean {
  const o = (e ?? {}) as { code?: unknown; status?: unknown; message?: unknown };
  return o.code === "PGRST202" || o.status === 404 || /Could not find the function/i.test(String(o.message ?? ""));
}
// A function found missing is not asked again for five minutes: one extra request per reading would be paid on every screen.
const MISSING_TTL_MS = 5 * 60 * 1000;
let missingAt = new Map<string, number>();
/** Test helper: forget which functions were found missing. */
export const _resetRpcMissing = () => { missingAt = new Map(); };
async function newerRpc<T>(owner: string, name: string, params: Record<string, unknown>, current?: () => boolean): Promise<{ ok: true; data: T } | { ok: false }> {
  const seen = missingAt.get(name);
  if (seen !== undefined && Date.now() - seen < MISSING_TTL_MS) return { ok: false };
  try {
    const data = await ownerRpc<T>(owner, name, params, current);
    missingAt.delete(name);
    return { ok: true, data };
  } catch (e) {
    if (!rpcMissing(e)) throw e;
    missingAt.set(name, Date.now());
    return { ok: false };
  }
}

/* ---------- R9: completing a session already in the journal ---------- */
/** What is empty in this session (« distance », « elevation », « avg_hr »); null when the server does not know how to complete one yet. */
export async function sessionGaps(owner: string, id: string): Promise<string[] | null> {
  const r = await newerRpc<string[] | null>(owner, "titan_session_gaps_v1", { p_id: id });
  return r.ok ? r.data : null;
}
/** Fills these values only, and keeps the source of each. The server refuses to replace a value that is there. */
export async function completeSession(owner: string, log: TrainingLog, values: import("../core").Completion, ref: string | null): Promise<TrainingLog> {
  // R7: the heart rate leaves with the agreement of the account only, whatever screen completes.
  const sent = Accords.porteSante({ extras: values }) ? await completionToSend(owner, (await assertOwner(owner)).user.user_metadata, values) : values;
  if (!Object.keys(sent).length) throw new Error("NOTHING_TO_COMPLETE");
  const data = await ownerRpc<TrainingLog>(owner, "titan_complete_session_v1", { p_id: log.id, p_revision: log.revision || 1, p_values: sent, p_ref: ref });
  if (data?.id !== log.id) throw new Error("SESSION_NOT_FOUND");
  return { ...data, cat: data.category, syncStatus: "confirmed" };
}

export type RouteOrigin = "recorded" | "imported" | "planned";
/** The digest of the GPS engine saved with a recorded route (a flat object; every field may be absent on an older row). */
export type RouteSummary = { v?: number; elapsedS?: number; movingS?: number; stoppedS?: number; pausedS?: number; missingS?: number; distanceM?: number } & Record<string, unknown>;
/** `origin` is null when the server only has the v1 functions: the phone then knows it from its own notes, else the route was recorded. */
export type LibraryRoute = RouteMeta & { name: string | null; origin: RouteOrigin | null; summary: RouteSummary | null };
export type LibraryRouteFull = LibraryRoute & { track: import("../lib/gpsTrack").EncodedTrack };
export type RouteSaveInput = { clientRouteId: string; sport: string; startedAt: string; distanceM: number; durationS: number; ascentM: number | null; track: unknown; name?: string | null; origin?: RouteOrigin; summary?: RouteSummary | null };
const asLibrary = <R extends RouteMeta>(r: R, legacy: boolean): R & LibraryRoute => {
  const x = r as R & Partial<LibraryRoute>;
  return { ...r, name: legacy ? null : (x.name ?? null), origin: legacy ? null : (x.origin ?? "recorded"), summary: legacy ? null : (x.summary ?? null) };
};
/** Saves a route with its name, origin and summary. `legacy`: the server only has v1, the route is saved without them. */
export async function routeSaveV2(owner: string, p: RouteSaveInput): Promise<{ id: string; created: boolean; legacy: boolean }> {
  const base = { p_client_route_id: p.clientRouteId, p_sport: p.sport, p_started_at: p.startedAt, p_distance_m: p.distanceM, p_duration_s: p.durationS, p_ascent_m: p.ascentM, p_track: p.track };
  const v2 = await newerRpc<{ id: string; created: boolean }>(owner, "titan_route_save_v2", { ...base, p_name: p.name?.trim() || null, p_origin: p.origin ?? "recorded", p_summary: p.summary ?? null });
  if (v2.ok) return { ...v2.data, legacy: false };
  return { ...(await ownerRpc<{ id: string; created: boolean }>(owner, "titan_route_save_v1", base)), legacy: true };
}
/** The whole private library (the server gives 100 routes a page and keeps 200 at most: two pages). */
export async function routesLibrary(owner: string): Promise<{ routes: LibraryRoute[]; legacy: boolean }> {
  const page = async (before: string | null): Promise<{ rows: LibraryRoute[]; legacy: boolean }> => {
    const params = { p_limit: 100, p_before: before };
    const v2 = await newerRpc<LibraryRoute[]>(owner, "titan_routes_v2", params);
    if (v2.ok) return { rows: (v2.data ?? []).map((r) => asLibrary(r, false)), legacy: false };
    return { rows: ((await ownerRpc<RouteMeta[]>(owner, "titan_routes_v1", params)) ?? []).map((r) => asLibrary(r, true)), legacy: true };
  };
  const first = await page(null);
  if (first.rows.length < 100) return { routes: first.rows, legacy: first.legacy };
  const second = await page(first.rows[first.rows.length - 1]!.startedAt);
  const seen = new Set(first.rows.map((r) => r.id));
  return { routes: [...first.rows, ...second.rows.filter((r) => !seen.has(r.id))], legacy: first.legacy || second.legacy };
}
export async function routeGetV2(owner: string, id: string): Promise<LibraryRouteFull & { legacy: boolean }> {
  const v2 = await newerRpc<LibraryRouteFull>(owner, "titan_route_get_v2", { p_id: id });
  if (v2.ok) return { ...asLibrary(v2.data, false), legacy: false };
  return { ...asLibrary(await ownerRpc<RouteFull>(owner, "titan_route_get_v1", { p_id: id }), true), legacy: true };
}
/* ---------- N4: the map of an outing ---------- */
export type PrivateZone = { id: string; name: string; lat: number; lon: number; radiusM: number };
export type Stretch = { id: string; name: string; sport: string; line: [number, number][] };
export type NearRoute = { id: string; sport: string; startedAt: string };
const orNull = async <T,>(answer: Promise<{ ok: true; data: T } | { ok: false }>): Promise<T | null> => { const r = await answer; return r.ok ? r.data : null; };
const need = async <T,>(answer: Promise<{ ok: true; data: T } | { ok: false }>): Promise<T> => { const r = await answer; if (!r.ok) throw Object.assign(new Error("RPC_MISSING"), { missing: true }); return r.data; };
/** The private zones of the account; null when this server has none of them yet. */
export const privateZones = async (owner: string): Promise<PrivateZone[] | null> => { const r = await newerRpc<PrivateZone[] | null>(owner, "titan_private_zones_v1", {}); return r.ok ? r.data ?? [] : null; };
/** `outings`, `challenges`: how many of them lost a route already placed there because it goes through this zone (v2-42; absent before). */
export const privateZoneSave = (owner: string, z: { id: string | null; name: string; lat: number; lon: number; radiusM: number }) =>
  need(newerRpc<{ id: string; created: boolean; outings?: number; challenges?: number }>(owner, "titan_private_zone_save_v1", { p_id: z.id, p_name: z.name, p_lat: z.lat, p_lon: z.lon, p_radius_m: z.radiusM }));
export const privateZoneDelete = (owner: string, id: string) => need(newerRpc<boolean>(owner, "titan_private_zone_delete_v1", { p_id: id }));
/** The stretches the account follows; null when this server cannot keep any. */
export const stretches = async (owner: string): Promise<Stretch[] | null> => { const r = await newerRpc<Stretch[] | null>(owner, "titan_stretches_v1", {}); return r.ok ? r.data ?? [] : null; };
export const stretchSave = (owner: string, s: { clientId: string; name: string; sport: string; line: [number, number][] }) =>
  need(newerRpc<{ id: string }>(owner, "titan_stretch_save_v1", { p_client_id: s.clientId, p_name: s.name, p_sport: s.sport, p_line: s.line }));
export const stretchDelete = (owner: string, id: string) => need(newerRpc<boolean>(owner, "titan_stretch_delete_v1", { p_id: id }));
/** The routes of the account that go near both points (degrees × 100 000). */
export const routesNear = (owner: string, from: [number, number], to: [number, number]) =>
  need(newerRpc<NearRoute[]>(owner, "titan_routes_near_v1", { p_from_lat: from[0], p_from_lon: from[1], p_to_lat: to[0], p_to_lon: to[1] }));
/** Coupe des tracés renforcée : le secret avec lequel ce compte coupe, le même que celui du serveur, qui le garde et ne le donne qu'à lui. Un serveur
    qui ne le garde pas encore : la première identité de la session, demandée au serveur quand elle ne la porte pas. Null : aucun, et rien ne part. */
export async function cleDeCoupe(owner: string): Promise<string | null> {
  const garde = await newerRpc<string | null>(owner, "titan_my_place_key_v1", {}).catch((e: unknown) => { if ((e as { code?: string })?.code === "AUTH_REQUIRED") throw e; return { ok: true as const, data: null }; });
  if (garde.ok) return garde.data || null;
  const lue = coupeTrace().cleDe((await assertOwner(owner)).user);
  if (lue) return lue;
  const { data } = await supabase.auth.getUser();
  return data.user?.id === owner ? coupeTrace().cleDe(data.user) : null;
}
/** A route as the server lets it out: without the private zones, then without both ends unless `whole`; `distanceM`, `seconds`: of that part; `cut`:
    something is hidden. null: this server does not cut yet, or does not know the choice. */
export const routeShared = (owner: string, id: string, whole = false) =>
  orNull(newerRpc<{ segs: [number, number][][] | null; distanceM?: number; seconds?: number | null; cut?: boolean }>(owner, "titan_route_shared_v1", { p_id: id, ...(whole ? { p_hide_start: false } : {}) }));

/** "server": renamed on the account. "local": the server cannot rename yet, the caller keeps the name on the phone. */
export async function routeRename(owner: string, id: string, name: string): Promise<"server" | "local"> {
  const r = await newerRpc<boolean>(owner, "titan_route_rename_v1", { p_id: id, p_name: name });
  if (!r.ok) return "local";
  if (r.data === false) throw Object.assign(new Error("ROUTE_NOT_FOUND"), { code: "ROUTE_NOT_FOUND" });
  return "server";
}

export type ServerPlace = { id: string; clientPlaceId: string; name: string; kind: string; lat: number; lon: number; note: string; updatedAt: string };
/** Personal points on the account. Each answers `null` when the server does not have the function yet: the points then stay on the phone. */
export async function placesList(owner: string): Promise<ServerPlace[] | null> {
  const r = await newerRpc<ServerPlace[]>(owner, "titan_places_v1", {});
  return r.ok ? (r.data ?? []) : null;
}
export async function placeSave(owner: string, p: { clientPlaceId: string; name: string; kind: string; lat: number; lon: number; note: string }): Promise<{ id: string; created: boolean } | null> {
  const r = await newerRpc<{ id: string; created: boolean }>(owner, "titan_place_save_v1", { p_client_place_id: p.clientPlaceId, p_name: p.name, p_kind: p.kind, p_lat: p.lat, p_lon: p.lon, p_note: p.note });
  return r.ok ? r.data : null;
}
export async function placeDelete(owner: string, id: string): Promise<boolean | null> {
  const r = await newerRpc<boolean>(owner, "titan_place_delete_v1", { p_id: id });
  return r.ok ? r.data : null;
}

/** One of TITAN's own server functions on the website (route computation, points of interest), called with the checked owner's token.
    Never throws for an HTTP status: the caller reads `status` and the JSON body (null when the answer is not JSON, e.g. a function that
    is not deployed yet). A request that cannot leave or does not come back in time throws (network error). */
export async function siteFunction(owner: string, name: string, body: unknown, network: typeof fetch = fetch, timeoutMs = 25000): Promise<{ status: number; body: Record<string, unknown> | null }> {
  const session = await assertOwner(owner);
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const response = await network(`${SITE_URL}/.netlify/functions/${name}`, {
      method: "POST", headers: { Authorization: `Bearer ${session!.access_token}`, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: abort.signal,
    });
    const json = await response.json().catch(() => null);
    return { status: response.status, body: json && typeof json === "object" ? (json as Record<string, unknown>) : null };
  } finally {
    clearTimeout(timer);
  }
}
