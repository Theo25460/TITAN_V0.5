/* V1.6.3 — the views of the account history, pure: server rows + this device's provisional entries, one entry per canonical id
   (src/core/web/history-ledger.js split, the same as the website), and the set totals and records count (TitanTraining.counted:
   a refused entry stays listed with its reason but is not a measure; a session still waiting to be sent counts, shown as pending). */
import { Format, Ledger, Progress, SyncState, type SyncView } from "../core";
import { getLocale, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import type { TrainingLog } from "../core/types";

export function historyViews(confirmed: TrainingLog[], pending: TrainingLog[], now: number = Date.now()) {
  const { logs, archived } = Ledger.split(confirmed, pending);
  const active = Progress.activeLogs(logs.filter((l) => (l as { syncStatus?: string }).syncStatus !== "error"), now);
  return { logs, active, archived };
}

export type SyncFactId = "queued" | "lastAttempt" | "reason" | "refusalReason" | "receipt" | "ref";
export type LocalSyncView = Omit<SyncView, "facts"> & { facts: { id: SyncFactId; label: string; value: string }[] };
type SyncInput = Parameters<typeof SyncState.describe>[0];

/* C2 — the website's sync words (src/core/web/sync-state.js) are French. French keeps exactly the module's output; English and
   German are rebuilt from what it returns as identifiers (state, kind, action ids) and from the same queue fields, with the
   app's localized Format. The facts carry an id so screens never compare French labels. */
// i18n-dynamic: "session.sync."
export function describeSync(input: SyncInput): LocalSyncView {
  const view = SyncState.describe(input);
  const { log = null, item = null, guest = false, online = true, now = Date.now() } = input;
  const refused = view.state === "refused";
  // The facts, in the module's order and on its conditions (sync-state.js describe).
  const ids: SyncFactId[] = [];
  const at = (iso: string | undefined) => {
    const d = iso ? new Date(iso) : null;
    return d && !Number.isNaN(d.getTime()) ? d : null;
  };
  if (at(item?.queuedAt) && view.state !== "confirmed") ids.push("queued");
  if (at(item?.lastAttemptAt) && view.state !== "confirmed") ids.push("lastAttempt");
  if (item?.reason && view.state !== "confirmed") ids.push(refused ? "refusalReason" : "reason");
  if (view.state === "confirmed" && !guest) ids.push("receipt");
  const ref = String(item?.payload?.details?.client_event_id || log?.client_event_id || log?.details?.client_event_id || "");
  if (ref && view.state !== "local") ids.push("ref");
  if (ids.length !== view.facts.length) ids.splice(0, ids.length, ...view.facts.map((f): SyncFactId => (f.label === "Référence" ? "ref" : f.label.startsWith("Motif") ? (refused ? "refusalReason" : "reason") : "queued")));
  if (getLocale() === "fr") return { ...view, facts: view.facts.map((f, i) => ({ ...f, id: ids[i]! })) };
  const when = (d: Date) => t("session.sync.when", { day: Format.relativeDay(d, new Date(now)), time: Format.time(d) });
  const attempts = Number(item?.attempts) || 0;
  const value = (id: SyncFactId, i: number): string => {
    switch (id) {
      case "queued": return when(at(item?.queuedAt)!);
      case "lastAttempt": return attempts > 1 ? t("session.sync.attempts", { when: when(at(item?.lastAttemptAt)!), count: attempts }) : when(at(item?.lastAttemptAt)!);
      case "reason":
      case "refusalReason": return String(item?.reason ?? view.facts[i]?.value ?? "");
      case "receipt": {
        const r = log?.details?.serverReward as { xp?: number; reward_held?: boolean } | undefined;
        const receipt = r && typeof r === "object" ? r : {};
        return log?.details?.historical ? t("session.sync.receiptHistorical") : receipt.reward_held ? t("session.sync.receiptHeld") : t("session.sync.receiptXp", { xp: Format.number(Number(receipt.xp ?? log?.xp) || 0) });
      }
      default: return ref.slice(0, 8);
    }
  };
  const kind = view.kind;
  let text = t(`session.sync.state.${view.state}.text` as MessageKey);
  if (kind === "deferred") text = t("session.sync.deferred");
  if (refused) text = t(`session.sync.refusal.${kind === "conflict" || kind === "account" ? kind : "validation"}` as MessageKey);
  if (!online && view.actions.some((a) => a.id === "send") && !refused) text = t("session.sync.offlineText", { text });
  return {
    ...view,
    label: t(`session.sync.state.${view.state}.label` as MessageKey),
    short: t(`session.sync.state.${view.state}.short` as MessageKey),
    text,
    facts: ids.map((id, i) => ({ id, label: t(`session.sync.fact.${id}` as MessageKey), value: value(id, i) })),
    actions: view.actions.map((a) => ({ ...a, label: t(`session.sync.action.${a.id}` as MessageKey) })),
  };
}
