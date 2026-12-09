/* Lot 8 « communauté » — small pure helpers and per-owner local options behind C3, C6 and C9. Nothing here grants anything. */
import { ownerRpc, type EventsState, type SocialOverview } from "../data/api";
import { t } from "../i18n";
import { ownerKey, readJSON, writeJSON } from "./storage";

/** C3: share each confirmed session with friends automatically (off by default, kept on this phone, per account). */
export const readAutoShare = (owner: string) => readJSON<boolean>(ownerKey("autoShare", owner), false);
export const writeAutoShare = (owner: string, on: boolean) => writeJSON(ownerKey("autoShare", owner), on);

/** C6: ready-made friendly challenges — one tap fills the form; never a stake. The title is read in the app language when used
    (it becomes the challenge's name, written by the player). */
export const CHALLENGE_TEMPLATES = [
  { id: "days", get title() { return t("community.templates.days"); }, metric: "active_days", target: 5, days: 7 },
  { id: "300", get title() { return t("community.templates.minutes300"); }, metric: "effort_minutes", target: 300, days: 7 },
  { id: "month", get title() { return t("community.templates.month"); }, metric: "sessions", target: 12, days: 30 },
  { id: "weekend", get title() { return t("community.templates.weekend"); }, metric: "active_days", target: 2, days: 3 },
] as const;

/** C9: everything a confirmed session also counts for, beyond the player — guild, joined quests, season, world goal, challenges. */
export function contributions(social: SocialOverview | null | undefined, events: EventsState | null | undefined): string[] {
  const out: string[] = [];
  if (social?.guild) out.push(t("community.contributions.guild", { minutes: social.guild.minutes, goal: social.guild.target }));
  const exp = social?.expedition as { title?: string; status?: string; me?: { joined?: boolean } } | null | undefined;
  if (exp?.me?.joined && exp.status === "active" && exp.title) out.push(t("community.contributions.expedition", { title: exp.title }));
  if (events?.common?.joined && events.common.state === "open") out.push(t("community.contributions.commonQuest", { title: events.common.title }));
  if (events?.season?.current?.joined && events.season.current.state === "running") out.push(t("community.contributions.season", { name: events.season.current.name }));
  if (events?.goal?.joined && events.goal.state === "open") out.push(t("community.contributions.worldGoal", { title: events.goal.title }));
  const ch = (social?.challenges ?? []).filter((c) => c.status === "active" && c.my_status === "joined").length;
  if (ch) out.push(t("community.contributions.challenges", { count: ch }));
  return out;
}

/* C2 (App Store rule 1.2, decision A7): moderation of the guild chat. The server flag says whether the report function exists on the
   server (migration 20261207110100_guild_message_report, applied only with the owner's agreement); absent or false = closed. */
export const GUILD_REPORT_FLAG = "guild_report_v1";
/** The reasons the server accepts (same list as titan_club_report_v1 and titan_coach_message_report_v1). Sent as is, never translated. */
export const GUILD_REPORT_REASONS = ["spam", "harassment", "inappropriate", "other"] as const;
export type GuildReportReason = (typeof GUILD_REPORT_REASONS)[number];

/** Reports one message of the player's guild to the TITAN team. The server checks membership, refuses one's own message, keeps one open
    report per message and limits the pace. */
export const reportGuildMessage = (owner: string, messageId: string, reason: GuildReportReason, details?: string | null) =>
  ownerRpc<boolean>(owner, "titan_guild_message_report_v1", { p_message: messageId, p_reason: reason, p_details: details?.trim() ? details.trim().slice(0, 300) : null });

/** Blocks the author of a guild message with the existing block (titan_block_user): listed and undone in « Comptes bloqués ». */
export const blockGuildAuthor = (owner: string, userId: string) => ownerRpc<boolean>(owner, "titan_block_user", { p_blocked_id: userId, p_reason: "guild_chat" });

/* E3 (App Store rule 1.2, decision A7): reporting a player or their content anywhere it shows, and blocking anyone (not only a friend).
   The server flag says whether the report function exists on the server (proposed migration 20261208220000_e3_content_moderation,
   applied only with the owner's agreement); absent or false = closed: « Signaler » is then not offered. Blocking needs no flag: the
   server function (titan_block_user) has always accepted any member. */
export const CONTENT_REPORT_FLAG = "content_report_v1";
export type ContentReportKind = "profile" | "moment" | "challenge" | "guild";

/** Reports a player (their name) or one of their contents to the TITAN team. The server finds the author and copies the text itself,
    refuses a report on oneself, keeps one open report per target and limits the pace. */
export const reportContent = (owner: string, target: { kind: ContentReportKind; userId?: string | null; targetId?: string | null }, reason: GuildReportReason, details?: string | null) =>
  ownerRpc<boolean>(owner, "titan_content_report_v1", {
    p_kind: target.kind, p_target_user: target.userId ?? null, p_target_id: target.kind === "profile" ? null : target.targetId ?? null,
    p_reason: reason, p_details: details?.trim() ? details.trim().slice(0, 300) : null,
  });

/** Blocks any player with the existing block: listed and undone in « Comptes bloqués ». `where` names the surface, for the team. */
export const blockPlayer = (owner: string, userId: string, where: string) => ownerRpc<boolean>(owner, "titan_block_user", { p_blocked_id: userId, p_reason: where.slice(0, 40) });

/** E3 (E3-12, rule 1.2): a club or one of its announcements reported to the team, with the server function already in production
    (migration 20261030100000_club_reports): members only, one open report per reporter and target, a bounded pace. */
export const reportClub = (owner: string, club: string, announcement: string | null, reason: GuildReportReason) =>
  ownerRpc<boolean>(owner, "titan_club_report_v1", { p_club: club, p_announcement: announcement, p_reason: reason, p_details: null });
