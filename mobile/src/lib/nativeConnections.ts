import { assertOwner, ownerRpc } from "../data/api";
import { SITE_URL } from "./config";
import { t } from "../i18n";
import type { MessageKey } from "../i18n/messages";

type Network = typeof fetch;
type Current = () => boolean;
const valid = (current: Current) => { if (!current()) throw new Error("AUTH_REQUIRED"); };
/** Four things that are never confused: authorised (the person said yes), connected (the Garmin account is linked), received (an activity arrived), integrated (it is in the journal). */
export type GarminState = { enabled: boolean; dailiesEnabled: boolean; linked: boolean; dailies_authorized?: boolean; linked_at?: string; last_event_at?: string; authorized: boolean; imported: number; attached: number; last_import_at?: string };
type SourceRow = { source?: string; granted?: boolean; imported?: number; linked?: number; last_import_at?: string };
export async function readGarmin(owner: string): Promise<GarminState> {
  const [flags, status, sources] = await Promise.all([
    ownerRpc<{ flags?: Record<string, boolean> }>(owner, "titan_feature_flags_v1", {}),
    ownerRpc<{ linked: boolean; dailies_authorized?: boolean; linked_at?: string; last_event_at?: string }>(owner, "titan_garmin_status_v1", {}),
    // The consent and the counters are a second reading: when it fails the screen still tells the truth about the link itself.
    ownerRpc<SourceRow[]>(owner, "titan_sources_v1", {}).catch(() => null),
  ]);
  if (typeof status?.linked !== "boolean") throw new Error("GARMIN_UNAVAILABLE");
  const row = Array.isArray(sources) ? sources.find((x) => x?.source === "garmin") : undefined;
  return { ...status, enabled: flags?.flags?.["screens.garmin"] === true, dailiesEnabled: flags?.flags?.["screens.garmin_dailies"] === true, authorized: row?.granted === true, imported: Number(row?.imported) || 0, attached: Number(row?.linked) || 0, last_import_at: row?.last_import_at ?? undefined };
}
async function provider(owner: string, action: "start" | "disconnect" | "complete", network: Network, current: Current,
  { handoff, signal, dailies = false }: { handoff?: string; signal?: AbortSignal; dailies?: boolean } = {}) {
  const session = await assertOwner(owner); valid(current);
  if (signal?.aborted) throw new Error("AUTH_REQUIRED");
  const abort = new AbortController();
  const cancel = () => abort.abort();
  signal?.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(cancel, 15000);
  try {
    const start = action === "start" ? `&client=android&flow=handoff${dailies ? "&dailies=1" : ""}` : "";
    const response = await network(`${SITE_URL}/.netlify/functions/garmin?action=${action}${start}`, {
      method: "POST", headers: { Authorization: `Bearer ${session!.access_token}`, ...(handoff ? { "Content-Type": "application/json" } : {}) },
      ...(handoff ? { body: JSON.stringify({ handoff }) } : {}), signal: abort.signal,
    });
    if (response.status === 401) throw new Error("AUTH_REQUIRED");
    const body = await response.json().catch(() => null);
    valid(current);
    if (action === "complete" && body?.garmin === "error" && (response.status === 400 || response.status === 403)) return body;
    if (!response.ok) {
      throw new Error(body?.error === "GARMIN_CONFIGURATION" ? "GARMIN_CONFIGURATION" : body?.error === "consent_required" ? "CONSENT_REQUIRED" : "GARMIN_UNAVAILABLE");
    }
    return body;
  } finally { clearTimeout(timer); signal?.removeEventListener("abort", cancel); }
}
/** Opening Garmin is an explicit athlete action; server credentials and PKCE remain on the server. */
export async function connectGarmin(owner: string, consent: boolean, open: (url: string) => Promise<unknown>, network: Network = fetch, current: Current = () => true, dailies = false) {
  if (!consent && !dailies) throw new Error("CONSENT_REQUIRED");
  const state = await readGarmin(owner); valid(current);
  if (!state.enabled || (dailies && !state.dailiesEnabled)) throw new Error("GARMIN_UNAVAILABLE");
  if (!consent && !(state.linked && state.authorized)) throw new Error("CONSENT_REQUIRED");
  if (!state.authorized) {
    await ownerRpc(owner, "titan_set_source_consent_v1", { p_source: "garmin", p_granted: true }); valid(current);
  }
  const result = await provider(owner, "start", network, current, { dailies });
  const url = new URL(String(result?.url ?? ""));
  if (url.protocol !== "https:" || url.username || url.password || !(url.hostname === "garmin.com" || url.hostname.endsWith(".garmin.com"))) throw new Error("GARMIN_REDIRECT_INVALID");
  await assertOwner(owner); valid(current);
  await open(url.toString());
}
/** "withdrawn": Garmin confirmed that TITAN was removed on its side. "unconfirmed": the link and the authorisation ended in TITAN,
    but Garmin did not confirm (outage, refusal, expired access): TITAN may still be listed in the athlete's Garmin account. */
export type GarminWithdrawal = "withdrawn" | "unconfirmed";
/** A provider outage never prevents withdrawal in TITAN. A database failure remains visible to the athlete.
    The answer says whether Garmin confirmed its side, so the screen never claims more than what happened. */
export async function disconnectGarmin(owner: string, network: Network = fetch, current: Current = () => true): Promise<GarminWithdrawal> {
  let confirmed = false;
  try { confirmed = (await provider(owner, "disconnect", network, current))?.provider === "withdrawn"; } catch { /* local withdrawal remains required */ }
  valid(current);
  await ownerRpc(owner, "titan_set_source_consent_v1", { p_source: "garmin", p_granted: false });
  valid(current);
  await ownerRpc(owner, "titan_garmin_unlink_v1", {});
  return confirmed ? "withdrawn" : "unconfirmed";
}
/** What the athlete is told after « Déconnecter ». The tokens are erased with the link, so TITAN cannot retry the Garmin side later. */
export function garminWithdrawalMessage(result: GarminWithdrawal): string {
  return result === "withdrawn" ? t("settings.garmin.withdrawn") : t("settings.garmin.unconfirmed");
}

/** Only public diagnostic codes are shown. Provider bodies and tokens never enter the UI. */
export function garminFailureMessage(error: unknown): string {
  const code = error instanceof Error ? error.message : "";
  if (code === "AUTH_REQUIRED") return t("settings.garmin.authRequired");
  if (code === "CONSENT_REQUIRED") return t("settings.garmin.consentRequired");
  if (code === "GARMIN_CONFIGURATION") return t("settings.garmin.configuration");
  if (code === "GARMIN_REDIRECT_INVALID") return t("settings.garmin.redirectInvalid");
  return t("settings.garmin.unavailable");
}
// Server reason → message key. The map is read at display time, so the notice follows the chosen language.
const garminStages = new Map<string, MessageKey>([
  ["state", "settings.garmin.stageState"],
  ["code", "settings.garmin.stageCode"],
  ["token", "settings.garmin.stageToken"],
  ["identity", "settings.garmin.stageIdentity"],
  ["permissions", "settings.garmin.stagePermissions"],
  ["link", "settings.garmin.stageLink"],
  ["storage", "settings.garmin.stageStorage"],
]);
/** Evaluated when shown, so the notice is in the athlete’s language. */
export const garminChecking = () => t("settings.garmin.checking");
const GARMIN_HANDOFF = /^[A-Za-z0-9_-]{32,4096}$/;

function garminNotice(status: string, reason?: string | null): string {
  if (status === "ok") return garminChecking();
  if (status === "refused") return t("settings.garmin.refused");
  if (status === "permission") return t("settings.garmin.permission");
  if (status === "conflict") return t("settings.garmin.conflict");
  if (status === "consent") return t("settings.garmin.consent");
  const stage = garminStages.get(reason ?? "");
  return stage ? t(stage) : garminFailureMessage(null);
}

export function parseGarminReturn(value: string | null): { notice: string; handoff: string | null } | null {
  if (!value) return null;
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== "titan:" || url.hostname !== "garmin" || url.pathname || url.username || url.password || url.port) return null;
  const status = url.searchParams.get("garmin");
  if (!status) return null;
  if (status === "complete") {
    const handoff = url.hash.startsWith("#handoff=") ? url.hash.slice("#handoff=".length) : "";
    return GARMIN_HANDOFF.test(handoff) ? { notice: garminChecking(), handoff } : null;
  }
  if (url.hash) return null;
  return { notice: garminNotice(status, url.searchParams.get("garmin_reason")), handoff: null };
}

export function garminReturnMessage(value: string | null): string | null {
  return parseGarminReturn(value)?.notice ?? null;
}

export async function completeGarmin(owner: string, handoff: string, network: Network = fetch, current: Current = () => true, signal?: AbortSignal) {
  if (!GARMIN_HANDOFF.test(handoff)) throw new Error("GARMIN_UNAVAILABLE");
  const result = await provider(owner, "complete", network, current, { handoff, signal });
  return garminNotice(typeof result?.garmin === "string" ? result.garmin : "", typeof result?.garmin_reason === "string" ? result.garmin_reason : null);
}

export type GuildMessage = { id: string; guild_id: string; sender_id: string; sender_name: string; content: string; created_at: string };
export async function loadGuildChat(owner: string) {
  const [messages, limits] = await Promise.all([
    ownerRpc<GuildMessage[]>(owner, "titan_list_guild_messages", {}),
    ownerRpc<{ messageMaxLength: number; chatGuildCost: number }>(owner, "titan_economy_limits", { p_user_id: owner }),
  ]);
  if (!Array.isArray(messages) || !Number.isInteger(limits?.messageMaxLength) || limits.messageMaxLength < 1 || limits.messageMaxLength > 2000 || !Number.isInteger(limits.chatGuildCost) || limits.chatGuildCost < 0) throw new Error("CHAT_UNAVAILABLE");
  return { messages, maxLength: limits.messageMaxLength, cost: limits.chatGuildCost };
}
export async function postGuildMessage(owner: string, text: string, maxLength: number) {
  const content = text.trim();
  if (!content || !Number.isInteger(maxLength) || maxLength < 1 || [...content].length > maxLength) throw new Error("MESSAGE_INVALID");
  const receipt = await ownerRpc<GuildMessage>(owner, "titan_send_guild_message", { p_content: content });
  if (!receipt?.id) throw new Error("CHAT_UNCONFIRMED");
  return receipt;
}
