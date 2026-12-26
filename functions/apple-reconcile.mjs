// E3: hourly safety net for App Store subscriptions. A lost server notification must not leave an ended subscription with access,
// nor a paying player without it. Two jobs, both bounded:
//   1. the notifications kept in the private inbox while billing was off or while a try failed (bounded back-off decided by the database);
//   2. the few subscriptions the database names as due (close to their end, not read for three days, or in Apple's billing retry),
//      re-read from the App Store Server API.
// A kept notification of a purchase the ledger has never seen (the app was closed before it could send the transaction) is granted
// to the account Apple itself binds to the subscription (appAccountToken of Apple's fresh, signed answer) and to no other.
// A run that leaves something behind answers 503, never 200, and writes its figures in the log (no transaction, no account), as play-reconcile.
// Disabled unless APPLE_BILLING_ENABLED=true. Trusts nothing but Apple's answer.
import { appleConfig, syncAppleSubscription } from './apple-api.mjs';
import { processAppleNotification } from './apple-notifications.mjs';

const env = name => String(globalThis.Netlify?.env?.get(name) || '');

export default async function handler(_request, { budgetMs = 20_000, now = () => Date.now() } = {}) {
    const summary = (status, extra = {}) => new Response(JSON.stringify({ checked: 0, updated: 0, failed: 0, ...extra }), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    /** The end of a run: a success only when nothing was left behind. */
    const report = figures => {
        if (!figures.failed && !figures.notificationsFailed) return summary(200, figures);
        console.error(JSON.stringify({ fn: 'apple-reconcile', ...figures }));
        return summary(503, figures);
    };
    // Switched off on purpose (iOS billing not opened yet): "disabled" with 200, so Netlify's error log is not polluted by an expected state.
    if (env('APPLE_BILLING_ENABLED') !== 'true') return summary(200, { disabled: true });
    const config = appleConfig();
    // Switched ON but misconfigured stays a 503: that one is a real alert.
    if (!config.ready) return summary(503);
    const started = now();
    let checked = 0, updated = 0, failed = 0;
    const inbox = { notifications: 0, notificationsFailed: 0 };
    try {
        const due = await config.rpc('titan_apple_entitlements_due_v1', { p_limit: 50 });
        if (!due.ok || !Array.isArray(due.data)) return summary(503);
        // Kept notifications first (half the budget at most): one row is claimed at a time, so a row is only charged an attempt when processed.
        for (let i = 0; i < 25 && now() - started <= budgetMs / 2; i++) {
            const rows = await config.rpc('titan_apple_notifications_due_v1', { p_limit: 1 });
            if (rows.status !== 404 && !(rows.ok && Array.isArray(rows.data))) inbox.notificationsFailed++;
            if (!rows.ok || !Array.isArray(rows.data) || rows.data.length === 0) break;
            const row = rows.data[0];
            inbox.notifications++;
            let result;
            try {
                result = await processAppleNotification({ originalTransactionId: row.original_transaction_id, environment: row.environment, notificationType: row.notification_type }, config);
            } catch (_) { result = { outcome: 'exception', final: false }; }
            let written = false;
            try { written = (await config.rpc('titan_finish_apple_notification_v1', { p_notification_uuid: row.notification_uuid, p_outcome: result.outcome, p_final: result.final })).ok; }
            catch (_) { /* counted below: the row stays pending */ }
            if (!result.final || !written) inbox.notificationsFailed++;
        }
        const extra = inbox.notifications || inbox.notificationsFailed ? inbox : {};
        for (const row of due.data) {
            if (now() - started > budgetMs) break; // the rest is picked up by the next run
            checked++;
            try {
                const environment = row.is_test ? 'Sandbox' : 'Production';
                // A Sandbox subscription recorded while the Sandbox was open is still closed properly once the Sandbox is shut.
                const result = await syncAppleSubscription({ userId: row.user_id, originalTransactionId: row.external_id, environment, eventName: 'reconcile', knownOwner: true }, config);
                if (!result.final) { failed++; continue; }
                if (['applied-active', 'applied-inactive', 'gone', 'invalid'].includes(result.outcome)) updated++;
            } catch (_) { failed++; }
        }
        return report({ checked, updated, failed, ...extra });
    } catch (_) { return summary(503, { checked, updated, failed }); }
}
