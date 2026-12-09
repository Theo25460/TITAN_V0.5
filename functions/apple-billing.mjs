// E3 (owner decision A1): verify an App Store subscription purchase on the server, then record it as an access source.
// The app sends the product id and the transaction StoreKit 2 signed for it (a JWS). This function
//   1. authenticates the TITAN account (Supabase session);
//   2. verifies Apple's signature and certificate chain on the transaction (functions/apple-jws.mjs);
//   3. requires the transaction to name THIS account (appAccountToken, set by the app when it opens the payment sheet): a leaked or
//      replayed transaction cannot be attached to another player;
//   4. re-reads the subscription from the App Store Server API and decides from that answer alone (a refunded, expired or revoked
//      subscription whose old transaction is replayed grants nothing);
//   5. records the answer (titan_apply_apple_entitlement_v1: idempotent, ordered, one account per transaction).
// GET ?product_id=… is the checkout readiness check the app calls BEFORE opening the payment sheet.
// APPLE_BILLING_ENABLED controls everything. The tests simulate Apple with a throwaway certificate chain; a Sandbox purchase from a
// TestFlight build is the final proof and has not been made (no Apple Developer account in the E3 session).
import { appleConfig, APPLE_ACCOUNT_ID, APPLE_TRANSACTION_ID, network, probeAppStoreCredentials, syncAppleSubscription } from './apple-api.mjs';
import { AppleJwsError, verifyAppleJws } from './apple-jws.mjs';
import { readBoundedBytes } from './request-body.mjs';

const PRODUCT = /^[A-Za-z0-9._-]{1,100}$/;
const MAX_BODY = 24_576;

const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
function unavailable(stage, details = {}) {
    // Only fixed labels, variable names and upstream HTTP statuses. Never log URLs, bodies, transactions or exceptions.
    console.warn('[apple-billing] unavailable', { stage, ...details });
    return reply(503, { error: 'unavailable' });
}

export default async function handler(request) {
    const readiness = request.method === 'GET';
    if (!readiness && request.method !== 'POST') return reply(405, { error: 'method_not_allowed' });
    if (!readiness && !/^application\/json(?:\s*;.*)?$/i.test(request.headers.get('content-type') || '')) return reply(415, { error: 'json_required' });
    const requestUrl = new URL(request.url);
    const origin = request.headers.get('origin');
    if (origin && origin !== requestUrl.origin) return reply(403, { error: 'origin_refused' });

    const config = appleConfig();
    if (!config.ready) return unavailable('configuration', { variables: config.invalid });
    // A checkout pause keeps restoration, notifications and reconciliation available for existing purchases.
    if (readiness && config.checkoutPaused) return unavailable('checkout_paused');

    const bearer = request.headers.get('authorization') || '';
    if (!/^Bearer [A-Za-z0-9._~-]{20,8192}$/.test(bearer)) return reply(401, { error: 'authentication_required' });
    let productId = requestUrl.searchParams.get('product_id'), signedTransaction;
    if (!readiness) {
        let body;
        try {
            const raw = await readBoundedBytes(request, MAX_BODY);
            if (raw === null) return reply(413, { error: 'body_too_large' });
            body = JSON.parse(raw.toString('utf8'));
        } catch (_) { return reply(400, { error: 'invalid_request' }); }
        if (!body || typeof body !== 'object' || typeof body.signed_transaction !== 'string'
            || Object.keys(body).some(k => !['signed_transaction', 'product_id'].includes(k))) return reply(400, { error: 'invalid_request' });
        signedTransaction = body.signed_transaction;
        productId = body.product_id;
    }
    if (typeof productId !== 'string' || !PRODUCT.test(productId)) return reply(400, { error: 'invalid_request' });
    if (!config.allowedProducts.includes(productId)) return reply(422, { error: 'product_not_allowed' });

    let stage = 'supabase_auth';
    try {
        const auth = await network(`${config.url}/auth/v1/user`, { method: 'GET', headers: { apikey: config.publishable, Authorization: bearer, Accept: 'application/json' } });
        if (!auth.ok) return auth.status === 401 || auth.status === 403 ? reply(401, { error: 'authentication_required' }) : unavailable(stage, { status: auth.status });
        const owner = auth.data;
        if (!owner || typeof owner.id !== 'string' || !APPLE_ACCOUNT_ID.test(owner.id) || owner.is_anonymous !== false) return reply(401, { error: 'authentication_required' });

        if (readiness) {
            stage = 'supabase_checkout';
            const ready = await config.rpc('titan_apple_checkout_ready_v1', { p_user_id: owner.id });
            if (!ready.ok) return unavailable(stage, { status: ready.status });
            // The account already pays through Google Play or the website: it keeps its access on iPhone, and a second subscription is refused.
            if (ready.data === 'other_store') return reply(409, { error: 'other_store_active' });
            if (ready.data !== 'ready') return unavailable(stage);
            // Fail before opening the payment sheet if Apple rejects the key: Apple would take the payment and every verification would fail.
            stage = 'apple_credentials';
            const probe = await probeAppStoreCredentials(config.credentials);
            if (!probe.ok) return unavailable(stage, { status: probe.status });
            return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
        }

        stage = 'apple_signature';
        let transaction;
        try { transaction = verifyAppleJws(signedTransaction); }
        catch (error) {
            if (error instanceof AppleJwsError) return reply(422, { error: 'purchase_not_verified' });
            throw error;
        }
        const environment = transaction.environment;
        if (transaction.bundleId !== config.bundleId || !['Production', 'Sandbox'].includes(environment)
            || !APPLE_TRANSACTION_ID.test(String(transaction.originalTransactionId)) || transaction.type !== 'Auto-Renewable Subscription') {
            return reply(422, { error: 'subscription_invalid' });
        }
        if (transaction.productId !== productId) return reply(422, { error: 'purchase_product_mismatch' });
        // Apple's Sandbox (TestFlight, App Review, sandbox testers) is only accepted when the owner opened it; never silently.
        if (environment === 'Sandbox' && !config.allowSandbox) return reply(422, { error: 'test_purchase_refused' });
        const bound = typeof transaction.appAccountToken === 'string' && APPLE_ACCOUNT_ID.test(transaction.appAccountToken) ? transaction.appAccountToken.toLowerCase() : null;
        if (bound !== owner.id.toLowerCase()) return reply(409, { error: bound ? 'purchase_bound_to_other_account' : 'purchase_not_bound' });

        stage = 'apple_lookup';
        const result = await syncAppleSubscription({
            userId: owner.id, originalTransactionId: String(transaction.originalTransactionId), environment, eventName: 'verify', knownOwner: false
        }, config);
        if (!result.final) return unavailable(result.outcome.startsWith('apple-') ? stage : 'entitlement_write', { outcome: result.outcome });
        switch (result.outcome) {
            case 'unknown-at-apple': return reply(422, { error: 'purchase_not_found' });
            case 'not-applicable': return reply(422, { error: String(result.error || 'subscription_invalid').toLowerCase() });
            case 'account-mismatch': return reply(409, { error: 'purchase_bound_to_other_account' });
            case 'rejected:ENTITLEMENT_OWNED_BY_OTHER': return reply(409, { error: 'purchase_already_used' });
            case 'older-than-recorded': return unavailable('stale_entitlement_read');
            case 'inactive-first-purchase':
            case 'applied-active':
            case 'applied-inactive': {
                const s = result.subscription;
                // StoreKit has no server-side acknowledgement: the app finishes the transaction once this answer says the access is recorded.
                return reply(200, { active: s.active, status: s.status, ends_at: s.endsAt, product_id: s.productId, acknowledged: true, access_kind: s.accessKind });
            }
            default: return unavailable('entitlement_write', { outcome: result.outcome });
        }
    } catch (_) { return unavailable(stage); }
}
