// E3: App Store Server Notifications V2 for the TITAN subscriptions (renewal, failed payment, grace, expiry, refund, revocation, plan
// change, a purchase finished while the app was closed). Apple posts { "signedPayload": "<JWS>" }.
// Authentication is Apple's signature itself (certificate chain pinned to Apple Root CA - G3, functions/apple-jws.mjs): no shared
// secret, and a forged or altered notification is refused with 401. The content is still never trusted for the access: it only names
// a subscription, whose state is re-read from the App Store Server API for the existing owner, or — first purchase only — for the
// TITAN account Apple itself binds to it (appAccountToken).
// Same lesson as the Google Play incident of 18 November 2026: every notification is first KEPT in a private inbox (deduplicated by
// Apple's notificationUUID) and answered 200, so Apple never re-sends in a loop; it is processed at once when billing is ready,
// otherwise by the hourly apple-reconcile job. A 5xx is only returned when it could not be kept (that retry is useful).
import { appleConfig, APPLE_ACCOUNT_ID, APPLE_TRANSACTION_ID, syncAppleSubscription } from './apple-api.mjs';
import { verifyAppleJws } from './apple-jws.mjs';
import { readBoundedBytes } from './request-body.mjs';

const MAX_BODY = 131_072;
const UUID = /^[0-9A-Fa-f-]{16,64}$/;
const NAME = /^[A-Z_]{1,60}$/;
/** Notification types that can mean "this subscription is paid now" for a transaction the ledger has never seen. */
const FIRST_PURCHASE_TYPES = new Set(['SUBSCRIBED', 'DID_RENEW', 'DID_CHANGE_RENEWAL_PREF', 'OFFER_REDEEMED', 'RENEWAL_EXTENDED']);
const reply = (status, body = '') => new Response(body, { status, headers: { 'Cache-Control': 'no-store' } });
// One short line per notification: enough to count outcomes in the Netlify log, never a transaction id or an account.
const trace = fields => { try { console.log(JSON.stringify({ fn: 'apple-notifications', ...fields })); } catch (_) { /* never fail on logging */ } };

/** Processes one kept notification. Returns { outcome, final }. */
export async function processAppleNotification(item, config) {
    const { originalTransactionId, environment, notificationType, boundAccount = null } = item;
    const owner = await config.rpc('titan_entitlement_owner_v1', { p_source: 'app_store', p_external_id: originalTransactionId });
    if (!owner.ok) return { outcome: 'database-unavailable', final: false };
    const firstPurchase = owner.data === null;
    if (!firstPurchase && (typeof owner.data !== 'string' || !APPLE_ACCOUNT_ID.test(owner.data))) return { outcome: 'owner-unreadable', final: false };
    if (firstPurchase && !FIRST_PURCHASE_TYPES.has(notificationType)) return { outcome: 'unknown-transaction-ignored', final: true };
    // A first purchase is only granted to the account Apple names: the one of the verified notification, or (a kept notification retried
    // later) the one of Apple's fresh answer. Without any, the player's app sends the transaction itself (apple-billing) or restores.
    const userId = firstPurchase ? boundAccount : owner.data;
    const result = await syncAppleSubscription({
        userId, originalTransactionId, environment, eventName: `asn:${notificationType}`, knownOwner: !firstPurchase
    }, config);
    return { outcome: result.outcome, final: result.final };
}

export default async function handler(request) {
    if (request.method !== 'POST') return reply(405);
    const config = appleConfig();
    let notification, transaction;
    try {
        const raw = await readBoundedBytes(request, MAX_BODY);
        if (raw === null) return reply(413);
        const envelope = JSON.parse(raw.toString('utf8'));
        if (typeof envelope?.signedPayload !== 'string') return reply(400);
        try { notification = verifyAppleJws(envelope.signedPayload); } catch (_) { return reply(401); }
    } catch (_) { return reply(400); }
    const notificationType = String(notification.notificationType || ''), subtype = notification.subtype ? String(notification.subtype) : null;
    const uuid = String(notification.notificationUUID || '');
    const data = notification.data;
    // Anything that is not a subscription event of our app is acknowledged and ignored, so Apple stops re-sending it
    // (the TEST notification of App Store Connect, summaries without transaction, another bundle).
    if (!NAME.test(notificationType) || (subtype && !NAME.test(subtype)) || !UUID.test(uuid)) return reply(200);
    if (!data || typeof data !== 'object' || data.bundleId !== config.bundleId || typeof data.signedTransactionInfo !== 'string') {
        trace({ outcome: 'ignored', type: notificationType });
        return reply(200);
    }
    const environment = data.environment;
    if (!['Production', 'Sandbox'].includes(environment)) return reply(200);
    // The inner transaction is signed too: it names the subscription and, for a purchase made in the app, the TITAN account.
    try { transaction = verifyAppleJws(data.signedTransactionInfo); } catch (_) { return reply(401); }
    const originalTransactionId = String(transaction.originalTransactionId || '');
    if (transaction.bundleId !== config.bundleId || transaction.environment !== environment || !APPLE_TRANSACTION_ID.test(originalTransactionId)) return reply(200);
    if (environment === 'Sandbox' && !config.allowSandbox) { trace({ outcome: 'sandbox-ignored', type: notificationType }); return reply(200); }
    const boundAccount = typeof transaction.appAccountToken === 'string' && APPLE_ACCOUNT_ID.test(transaction.appAccountToken) ? transaction.appAccountToken.toLowerCase() : null;

    // Nothing can be kept: the database itself is not configured. A real misconfiguration, and the only 503 besides a database outage.
    if (!config.store) { trace({ outcome: 'not-configured', type: notificationType }); return reply(503); }
    let kept;
    try {
        kept = await config.rpc('titan_record_apple_notification_v1', {
            p_notification_uuid: uuid, p_original_transaction_id: originalTransactionId, p_notification_type: notificationType, p_subtype: subtype, p_environment: environment
        });
    } catch (_) { kept = { ok: false }; }
    if (!kept.ok || typeof kept.data !== 'string') { trace({ outcome: 'inbox-unavailable', type: notificationType }); return reply(503); }
    if (kept.data === 'done') return reply(200, 'duplicate');
    // Kept. Without billing ready, the hourly job processes it later: Apple can stop re-sending now.
    if (!config.ready) { trace({ outcome: 'kept-billing-off', type: notificationType, dup: kept.data === 'duplicate' }); return reply(200, 'kept'); }

    let result;
    try { result = await processAppleNotification({ originalTransactionId, environment, notificationType, boundAccount }, config); }
    catch (_) { result = { outcome: 'exception', final: false }; }
    try { await config.rpc('titan_finish_apple_notification_v1', { p_notification_uuid: uuid, p_outcome: result.outcome, p_final: result.final }); }
    catch (_) { /* the row stays pending: apple-reconcile retries it */ }
    trace({ outcome: result.outcome, final: result.final, type: notificationType, dup: kept.data === 'duplicate' });
    // A transient failure is retried by apple-reconcile from the inbox (bounded back-off), not by Apple.
    return reply(200, result.final ? '' : 'kept');
}
