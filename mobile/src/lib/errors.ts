/* Turns Supabase, PostgREST, Postgres and network failures into short, honest messages in the app language (C2: common.error.*). */
import { t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
export type AppError = { code: string; message: string; network: boolean; permanent: boolean; raw?: unknown };

/** Server codes and auth messages → catalogue keys (common.error.*): the sentence is read in the app language when the error is shown. */
const MESSAGES: Record<string, MessageKey> = {
  "Invalid login credentials": "common.error.invalidCredentials",
  "Email not confirmed": "common.error.emailNotConfirmed",
  "User already registered": "common.error.userExists",
  AUTH_REQUIRED: "common.error.authRequired",
  PROFILE_SAVE_IN_PROGRESS: "common.error.profileSaveInProgress",
  PROFILE_READ_REQUIRED: "common.error.profileReadRequired",
  PROFILE_UNAVAILABLE: "common.error.accountUnavailable",
  ACCOUNT_UNAVAILABLE: "common.error.accountUnavailable",
  PROFILE_VERSION_CONFLICT: "common.error.profileVersionConflict",
  ADVENTURE_CONFLICT: "common.error.adventureConflict",
  QUEST_INCOMPLETE: "common.error.questIncomplete",
  GUARDIAN_EFFORT_INCOMPLETE: "common.error.guardianEffortIncomplete",
  AVATAR_LOCKED: "common.error.avatarLocked",
  TITAN_PLUS_REQUIRED: "common.error.titanPlusRequired",
  INSUFFICIENT_CREDITS: "common.error.insufficientCredits",
  NOT_ENOUGH_CREDITS: "common.error.insufficientCredits",
  PURCHASE_LIMIT_ONCE: "common.error.alreadyOwned",
  ITEM_NOT_OWNED: "common.error.itemNotOwned",
  TRAINING_DATE_OUT_OF_RANGE: "common.error.trainingDateOutOfRange",
  TRAINING_VALUE_OUT_OF_RANGE: "common.error.trainingValueOutOfRange",
  TRAINING_DURATION_OUT_OF_RANGE: "common.error.trainingDurationOutOfRange",
  EVENT_CONTENT_CONFLICT: "common.error.eventContentConflict",
  REVISION_CONFLICT: "common.error.revisionConflict",
  SESSION_MATCH_JOINED: "common.error.sessionMatchJoined",
  SESSION_VERSION_CONFLICT: "common.error.sessionVersionConflict",
  EXERCISE_VOLUME_READ_ONLY: "common.error.exerciseVolumeReadOnly",
  EXERCISES_INVALID: "common.error.exercisesInvalid",
  SETS_INVALID: "common.error.setsInvalid",
  SET_INVALID: "common.error.setInvalid",
  RIR_INVALID: "common.error.rirInvalid",
  DURATION_INVALID: "common.error.durationInvalid",
  EXTRAS_INVALID: "common.error.extrasInvalid",
  SESSION_INVALID: "common.error.sessionInvalid",
  ELEVATION_INVALID: "common.error.elevationInvalid",
  PATCH_INVALID: "common.error.patchInvalid",
  // A queued session cannot be edited (« Réessayer » resends the same values): say what really works, as the website does.
  TRAINING_REJECTED: "common.error.trainingRejected",
  TRAINING_RATE_LIMIT: "common.error.trainingRateLimit",
  FRIEND_CODE_NOT_FOUND: "common.error.friendCodeNotFound",
  INVALID_FRIEND_CODE: "common.error.invalidFriendCode",
  CANNOT_ADD_SELF: "common.error.cannotAddSelf",
  BUDDY_NOT_ALLOWED: "common.error.buddyNotAllowed",
  BUDDY_ALREADY_PAIRED: "common.error.buddyAlreadyPaired",
  BUDDY_NOT_FOUND: "common.error.buddyNotFound",
  SOCIAL_RATE_LIMIT: "common.error.socialRateLimit",
  CHALLENGE_INVALID: "common.error.challengeInvalid",
  CHALLENGE_INVITEES: "common.error.challengeInvitees",
  MOMENT_INVALID: "common.error.momentInvalid",
  NO_FUNDS: "common.error.insufficientCredits",
  NOT_FOR_SALE: "common.error.notForSale",
  NOT_OWNED: "common.error.itemNotOwned",
  ACCOUNT_SUSPENDED: "common.error.accountSuspended",
  TRAINING_REVISION_CONFLICT: "common.error.revisionConflict",
  RATE_LIMITED: "common.error.rateLimited",
};

function text(e: unknown): string {
  if (!e) return "";
  if (typeof e === "string") return e;
  const o = e as { message?: unknown; error_description?: unknown; msg?: unknown };
  return String(o.message ?? o.error_description ?? o.msg ?? "");
}

export function isNetworkError(e: unknown): boolean {
  const m = text(e);
  const name = (e as { name?: string })?.name;
  return (
    name === "AbortError" ||
    name === "TimeoutError" ||
    /Network request failed|Failed to fetch|NetworkError|network|timeout|timed out|AuthRetryableFetchError|fetch failed|ECONN|ENOTFOUND/i.test(m) ||
    (e as { status?: number })?.status === 0
  );
}

export function toAppError(e: unknown): AppError {
  const raw = e;
  const m = text(e);
  const code = String((e as { code?: unknown })?.code ?? "");
  if (isNetworkError(e)) return { code: "NETWORK", message: t("common.error.network"), network: true, permanent: false, raw };
  const status = (e as { status?: number })?.status;
  // Audit 05, F2: the e-mails of the whole service are refused (hourly limit of Supabase, or the sending service). The wait can last an
  // hour. « For security purposes, … after N seconds » is another refusal, about one address: it stays below.
  if (/email rate limit|error sending .*email/i.test(m) || (code === "over_email_send_rate_limit" && !/security purposes|only request this after/i.test(m)))
    return { code: "EMAIL_UNAVAILABLE", message: t("common.error.emailUnavailable"), network: false, permanent: false, raw };
  // A rate limit is temporary by nature, whatever its spelling (TRAINING_RATE_LIMIT is raised with SQLSTATE 23514): marking it
  // permanent left every queued session after the 12th of the hour « refused » until the athlete noticed and retried by hand.
  if (status === 429 || /rate[ _]?limit|too many/i.test(m)) {
    const key = Object.keys(MESSAGES).find((k) => /RATE_LIMIT/.test(k) && m.includes(k)) || "RATE_LIMITED";
    return { code: key, message: t(MESSAGES[key]), network: false, permanent: false, raw };
  }
  for (const key of Object.keys(MESSAGES)) if (m.includes(key)) return { code: key, message: t(MESSAGES[key]), network: false, permanent: true, raw };
  if (/JWT expired|invalid JWT|refresh token/i.test(m)) return { code: "AUTH_REQUIRED", message: t("common.error.authRequired"), network: false, permanent: false, raw };
  if (code === "PGRST202" || /Could not find the function/i.test(m)) return { code: "UNAVAILABLE", message: t("common.error.unavailable"), network: false, permanent: true, raw };
  if (/Password should be at least|weak password/i.test(m)) return { code: "WEAK_PASSWORD", message: t("common.error.weakPassword"), network: false, permanent: true, raw };
  const permanent = ["22023", "22P02", "23514", "23505", "42501", "P0001"].includes(code);
  return { code: code || "UNKNOWN", message: t("common.error.unknown"), network: false, permanent, raw };
}

export const errorMessage = (e: unknown) => toAppError(e).message;
