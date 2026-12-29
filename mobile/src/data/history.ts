/* V1.6.3 — the views of the account history, pure: server rows + this device's provisional entries, one entry per canonical id
   (src/core/web/history-ledger.js split, the same as the website), and the set totals and records count (TitanTraining.counted:
   a refused entry stays listed with its reason but is not a measure; a session still waiting to be sent counts, shown as pending). */
import { Format, Ledger, Progress, SyncState, type SyncView } from "../core";
import { t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import type { TrainingLog } from "../core/types";

export function historyViews(confirmed: TrainingLog[], pending: TrainingLog[], now: number = Date.now()) {
  const { logs, archived } = Ledger.split(confirmed, pending);
  const active = Progress.activeLogs(logs.filter((l) => (l as { syncStatus?: string }).syncStatus !== "error"), now);
  return { logs, active, archived };
}

export type SyncFactId = "queued" | "lastAttempt" | "reason" | "refusalReason";
export type LocalSyncView = Omit<SyncView, "facts"> & { facts: { id: SyncFactId; label: string; value: string }[] };

type SyncInput = Parameters<typeof SyncState.describe>[0];
/* L'état et les actions viennent du module du site (src/core/web/sync-state.js) ; les mots sont ceux de l'application, dans sa langue,
   sans parler de serveur ni montrer d'identifiant (PRO-22, PRO-23). Un fait porte un nom : aucun écran ne compare un libellé. */
// i18n-dynamic: "session.sync."
export function describeSync(input: SyncInput): LocalSyncView {
  const view = SyncState.describe(input);
  const { item = null, online = true, now = Date.now() } = input;
  const refused = view.state === "refused", facts: LocalSyncView["facts"] = [];
  const when = (iso: string | undefined) => {
    const d = iso ? new Date(iso) : null;
    return d && !Number.isNaN(d.getTime()) ? t("session.sync.when", { day: Format.relativeDay(d, new Date(now)), time: Format.time(d) }) : "";
  };
  const say = (id: SyncFactId, value: string) => { if (value) facts.push({ id, label: t(`session.sync.fact.${id}` as MessageKey), value }); };
  if (view.state !== "confirmed") {
    const attempts = Number(item?.attempts) || 0, last = when(item?.lastAttemptAt);
    say("queued", when(item?.queuedAt));
    say("lastAttempt", last && attempts > 1 ? t("session.sync.attempts", { when: last, count: attempts }) : last);
    say(refused ? "refusalReason" : "reason", String(item?.reason ?? ""));
  }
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
    facts,
    actions: view.actions.map((a) => ({ ...a, label: t(`session.sync.action.${a.id}` as MessageKey) })),
  };
}

/** Où en est l'envoi d'une séance du carnet, en deux mots (« Sur cet appareil ») ; rien quand le serveur l'a. */
export const envoiCourt = (log: TrainingLog) => (log.syncStatus && log.syncStatus !== "confirmed"
  ? describeSync({ log, item: { status: log.syncStatus === "error" ? "error" : "pending", attempts: log.syncAttempts, reason: log.syncReason, code: log.syncCode } }).short : "");
