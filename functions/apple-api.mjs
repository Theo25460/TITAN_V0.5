// E3: what the three Apple functions share (apple-billing, apple-notifications, apple-reconcile): configuration, the App Store
// Server API client and the one rule that turns Apple's answer into an access. As for Google Play, the access is decided from the
// store's own server answer, never from what the app or a notification says.
//   Netlify variables (none is a default, all are the owner's; docs/v2/e-final/e3/IOS_OWNER_HANDOFF.md):
//     APPLE_BILLING_ENABLED=true        master switch: verification, restoration, notifications, reconciliation
//     APPLE_CHECKOUT_ENABLED=false      pauses new sales only (existing subscriptions keep being verified)
//     APPLE_BUNDLE_ID                   defaults to fr.titanapp.app
//     APPLE_PRODUCT_IDS                 comma-separated App Store product ids that TITAN sells
//     APPLE_IAP_ISSUER_ID / APPLE_IAP_KEY_ID / APPLE_IAP_PRIVATE_KEY   In-App Purchase key of App Store Connect (.p8, PEM)
//     APPLE_ALLOW_SANDBOX=true          accepts Apple's Sandbox (TestFlight, App Review, sandbox testers); such access is flagged "test"
import crypto from 'node:crypto';
import { AppleJwsError, verifyAppleJws } from './apple-jws.mjs';

export const APPLE_ACCOUNT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const APPLE_TRANSACTION_ID = /^[0-9]{1,32}$/;
const PRODUCT = /^[A-Za-z0-9._-]{1,100}$/;
const HOSTS = { Production: 'https://api.storekit.itunes.apple.com', Sandbox: 'https://api.storekit-sandbox.itunes.apple.com' };
/** Apple's subscription status codes (App Store Server API, "status"). Anything else fails closed. */
const STATUS = { 1: 'active', 2: 'expired', 3: 'billing_retry', 4: 'grace_period', 5: 'revoked' };
/** The only App Store Server API errors that mean "this transaction does not exist" (TransactionIdNotFoundError,
    OriginalTransactionIdNotFoundError, InvalidTransactionIdError, InvalidOriginalTransactionIdError). E4.2 (RO-E42-02): Apple also
    answers 404 with errors it asks to RETRY (4040002 account, 4040004 app, 4040006 original transaction) and 404/400 for a wrong app
    or key (4040003, 4000002). Read as "unknown subscription" they ended the access of a paying player, so every other code, and a
    body without a code, is an outage: nothing is written and the read is tried again. */
const UNKNOWN_TRANSACTION = new Set([4040010, 4040005, 4000006, 4000008]);
const unknownTransaction = result => (result.status === 404 || result.status === 400) && UNKNOWN_TRANSACTION.has(Number(result.data?.errorCode));

const env = name => String(globalThis.Netlify?.env?.get(name) || '');

export async function network(url, init) {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });
    let data = null;
    try { data = await response.json(); } catch (_) { /* Upstream bodies are never reflected. */ }
    return { ok: response.ok, status: response.status, data };
}

/** Reads and validates the configuration. `store` = the database can be written; `ready` = Apple can be asked and access granted. */
export function appleConfig() {
    const url = env('SUPABASE_URL').trim().replace(/\/+$/, '');
    const key = env('SUPABASE_SECRET_KEY').trim(), publishable = env('SUPABASE_PUBLISHABLE_KEY').trim();
    const bundleId = env('APPLE_BUNDLE_ID') || 'fr.titanapp.app';
    const allowedProducts = env('APPLE_PRODUCT_IDS').split(',').map(v => v.trim()).filter(Boolean);
    const issuerId = env('APPLE_IAP_ISSUER_ID').trim(), keyId = env('APPLE_IAP_KEY_ID').trim();
    let privateKey = null;
    try {
        // Netlify stores a multi-line secret as is, with literal "\n", or (pasted in a single-line field) with spaces instead of line
        // breaks (E5). Decode the PKCS#8 body directly without constructing a second PEM string.
        const body = env('APPLE_IAP_PRIVATE_KEY').replace(/\\n/g, '\n').replace(/-----(BEGIN|END) [A-Z ]*PRIVATE KEY-----/g, '').replace(/\s+/g, '');
        if (body && /^[A-Za-z0-9+/]+={0,2}$/.test(body)) {
            privateKey = crypto.createPrivateKey({ key: Buffer.from(body, 'base64'), format: 'der', type: 'pkcs8' });
        }
    } catch (_) { /* Fail closed below. */ }
    let validUrl = false;
    try { const parsed = new URL(url); validUrl = parsed.protocol === 'https:' && !parsed.username && !parsed.password && parsed.pathname === '/' && !parsed.search && !parsed.hash; } catch (_) { /* Fail closed. */ }
    const invalid = [];
    if (env('APPLE_BILLING_ENABLED') !== 'true') invalid.push('APPLE_BILLING_ENABLED');
    if (!validUrl) invalid.push('SUPABASE_URL');
    if (!key) invalid.push('SUPABASE_SECRET_KEY');
    if (!publishable) invalid.push('SUPABASE_PUBLISHABLE_KEY');
    if (!/^[A-Za-z0-9.-]{3,155}$/.test(bundleId)) invalid.push('APPLE_BUNDLE_ID');
    if (!allowedProducts.length || allowedProducts.some(product => !PRODUCT.test(product))) invalid.push('APPLE_PRODUCT_IDS');
    if (!/^[0-9a-f-]{36}$/i.test(issuerId)) invalid.push('APPLE_IAP_ISSUER_ID');
    if (!/^[A-Z0-9]{8,12}$/.test(keyId)) invalid.push('APPLE_IAP_KEY_ID');
    if (privateKey?.asymmetricKeyType !== 'ec') invalid.push('APPLE_IAP_PRIVATE_KEY');
    const databaseHeaders = { apikey: key, 'Content-Type': 'application/json', Accept: 'application/json' };
    if (key && !key.startsWith('sb_secret_')) databaseHeaders.Authorization = `Bearer ${key}`;
    const rpc = (name, payload) => network(`${url}/rest/v1/rpc/${name}`, { method: 'POST', headers: databaseHeaders, body: JSON.stringify(payload) });
    return {
        url, publishable, bundleId, allowedProducts, invalid, rpc,
        store: validUrl && Boolean(key),
        ready: invalid.length === 0,
        allowSandbox: env('APPLE_ALLOW_SANDBOX') === 'true',
        checkoutPaused: env('APPLE_CHECKOUT_ENABLED') === 'false',
        credentials: { issuerId, keyId, privateKey, bundleId }
    };
}

const base64url = value => Buffer.from(value).toString('base64url');

/** Short-lived ES256 token for the App Store Server API, signed with the In-App Purchase key kept only as a Netlify secret. */
export function appStoreToken({ issuerId, keyId, privateKey, bundleId }, now = Date.now()) {
    const issuedAt = Math.floor(now / 1000);
    const unsigned = `${base64url(JSON.stringify({ alg: 'ES256', kid: keyId, typ: 'JWT' }))}.${base64url(JSON.stringify({ iss: issuerId, iat: issuedAt, exp: issuedAt + 300, aud: 'appstoreconnect-v1', bid: bundleId }))}`;
    const signature = crypto.sign('sha256', Buffer.from(unsigned), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
    return `${unsigned}.${signature}`;
}

/** Asks Apple for the current state of one subscription. Returns
    { found: true, status, transaction, renewal } with Apple-signed, verified payloads; { found: false } when Apple does not know the id;
    or { unavailable: true, status } on any failure worth retrying (outage, refused credential, unreadable or badly signed answer). */
export async function fetchAppleSubscription(originalTransactionId, environment, credentials) {
    const host = HOSTS[environment];
    if (!host || !APPLE_TRANSACTION_ID.test(String(originalTransactionId))) return { found: false };
    let result;
    try {
        result = await network(`${host}/inApps/v1/subscriptions/${encodeURIComponent(originalTransactionId)}`, {
            method: 'GET', headers: { Authorization: `Bearer ${appStoreToken(credentials)}`, Accept: 'application/json' }
        });
    } catch (_) { return { unavailable: true, status: 0 }; }
    // "Nothing to grant" only when Apple itself says the transaction does not exist; any other refusal is an outage worth retrying.
    if (unknownTransaction(result)) return { found: false };
    if (!result.ok) return { unavailable: true, status: result.status };
    if (result.data?.bundleId !== credentials.bundleId || result.data?.environment !== environment) return { unavailable: true, status: 200 };
    for (const group of Array.isArray(result.data?.data) ? result.data.data : []) {
        for (const item of Array.isArray(group?.lastTransactions) ? group.lastTransactions : []) {
            if (String(item?.originalTransactionId) !== String(originalTransactionId)) continue;
            try {
                const transaction = verifyAppleJws(item.signedTransactionInfo);
                const renewal = item.signedRenewalInfo ? verifyAppleJws(item.signedRenewalInfo) : null;
                return { found: true, status: Number(item.status), transaction, renewal };
            } catch (error) {
                return { unavailable: true, status: 200, reason: error instanceof AppleJwsError ? error.code : 'JWS' };
            }
        }
    }
    return { found: false };
}

/** A credential check that touches no purchase: Apple must answer "unknown transaction", not refuse the token nor say that it does
    not know the app (then it would take the payment and no verification could follow). */
export async function probeAppStoreCredentials(credentials) {
    try {
        const probe = await network(`${HOSTS.Production}/inApps/v1/subscriptions/0`, {
            method: 'GET', headers: { Authorization: `Bearer ${appStoreToken(credentials)}`, Accept: 'application/json' }
        });
        return { ok: unknownTransaction(probe), status: probe.status };
    } catch (_) { return { ok: false, status: 0 }; }
}

const iso = milliseconds => (Number.isFinite(Number(milliseconds)) && Number(milliseconds) > 0 ? new Date(Number(milliseconds)).toISOString() : null);

/** Decide from Apple's answer alone. Anything unknown fails closed (no access). */
export function interpretAppleSubscription({ status, transaction, renewal }, { allowedProducts, bundleId, environment, originalTransactionId, now = Date.now() }) {
    if (!transaction || typeof transaction !== 'object') return { error: 'SUBSCRIPTION_INVALID' };
    if (transaction.bundleId !== bundleId || transaction.environment !== environment) return { error: 'SUBSCRIPTION_INVALID' };
    if (String(transaction.originalTransactionId) !== String(originalTransactionId) || !APPLE_TRANSACTION_ID.test(String(transaction.transactionId))) return { error: 'SUBSCRIPTION_INVALID' };
    if (transaction.type !== 'Auto-Renewable Subscription') return { error: 'SUBSCRIPTION_INVALID' };
    if (typeof transaction.productId !== 'string' || !allowedProducts.includes(transaction.productId)) return { error: 'PRODUCT_NOT_ALLOWED' };
    // Family Sharing gives no account to bind the purchase to: TITAN's products are not shareable, and a shared copy grants nothing.
    if (transaction.inAppOwnershipType && transaction.inAppOwnershipType !== 'PURCHASED') return { error: 'SUBSCRIPTION_INVALID' };
    const name = STATUS[status];
    if (!name) return { error: 'SUBSCRIPTION_INVALID' };
    const revokedAt = iso(transaction.revocationDate);
    // In grace Apple keeps the service open until gracePeriodExpiresDate while it retries the payment.
    const end = name === 'grace_period' ? Number(renewal?.gracePeriodExpiresDate ?? transaction.expiresDate) : Number(transaction.expiresDate);
    const endsAt = iso(end);
    const active = (name === 'active' || name === 'grace_period') && !revokedAt && Number.isFinite(end) && end > now;
    const token = typeof transaction.appAccountToken === 'string' && APPLE_ACCOUNT_ID.test(transaction.appAccountToken) ? transaction.appAccountToken.toLowerCase() : null;
    return {
        active,
        // An access that Apple reports as active but whose end is already past is recorded as expired: the ledger never grants beyond Apple's date.
        status: revokedAt ? 'revoked' : (!active && (name === 'active' || name === 'grace_period') ? 'expired' : name),
        accessKind: environment === 'Sandbox' ? 'test' : 'verified_purchase',
        productId: transaction.productId,
        transactionId: String(transaction.transactionId),
        endsAt: active ? endsAt : (endsAt ?? new Date(now).toISOString()),
        renewsAt: active && Number(renewal?.autoRenewStatus) === 1 ? endsAt : null,
        refundedAt: revokedAt,
        boundAccount: token
    };
}

export function appleEntitlementPayload(subscription) {
    return {
        p_is_active: subscription.active,
        p_status: subscription.status,
        p_is_test: subscription.accessKind === 'test',
        p_transaction_id: subscription.transactionId,
        p_product_id: subscription.productId,
        p_renews_at: subscription.renewsAt,
        p_ends_at: subscription.endsAt,
        p_refunded_at: subscription.refundedAt
    };
}

/** Re-reads one subscription from Apple and records the answer for `userId` (null = the account Apple binds, first purchase only).
    Shared by the three functions.
    Returns { outcome, final, subscription? }: final = false means a transient failure worth retrying later. */
export async function syncAppleSubscription({ userId, originalTransactionId, environment, eventName, knownOwner }, config) {
    // Capture before awaiting Apple so an older delayed response cannot outrank a newer read.
    const eventAt = new Date().toISOString();
    const read = await fetchAppleSubscription(originalTransactionId, environment, config.credentials);
    if (read.unavailable) return { outcome: `apple-${read.status || 'unreachable'}`, final: false };
    if (!read.found) {
        // Apple no longer knows a subscription it once sold: the account keeps no access from it. A never-recorded id grants nothing.
        if (!knownOwner) return { outcome: 'unknown-at-apple', final: true };
        const gone = await config.rpc('titan_apply_apple_entitlement_v1', {
            p_user_id: userId, p_external_id: String(originalTransactionId), p_is_active: false, p_status: 'gone',
            p_event_name: eventName, p_event_at: eventAt, p_is_test: null, p_ends_at: eventAt
        });
        return gone.ok ? { outcome: 'gone', final: true } : { outcome: 'database-unavailable', final: false };
    }
    const subscription = interpretAppleSubscription(read, { allowedProducts: config.allowedProducts, bundleId: config.bundleId, environment, originalTransactionId });
    if (subscription.error) {
        if (!knownOwner) return { outcome: 'not-applicable', final: true, error: subscription.error };
        const invalid = await config.rpc('titan_apply_apple_entitlement_v1', {
            p_user_id: userId, p_external_id: String(originalTransactionId), p_is_active: false, p_status: 'invalid',
            p_event_name: eventName, p_event_at: eventAt, p_is_test: null, p_ends_at: eventAt
        });
        return invalid.ok ? { outcome: 'invalid', final: true, error: subscription.error } : { outcome: 'database-unavailable', final: false };
    }
    // Apple names the TITAN account the purchase was made for (appAccountToken of its fresh, signed answer).
    // Without a caller-provided account (a kept notification of a never-recorded purchase), Apple's own binding is the only one accepted.
    const bound = subscription.boundAccount;
    // E4.2 (RO-E42-01): Apple keeps one originalTransactionId per Apple ID and subscription group, even after a lapse. When the ledger
    // records the subscription for one account and Apple now names another (the same person subscribed again, or changed plan, from
    // another TITAN account), the subscription follows the account Apple names; it is never left paid for and granted to nobody.
    const target = knownOwner && bound ? bound : (userId ?? bound);
    if (typeof target !== 'string' || !APPLE_ACCOUNT_ID.test(target)) return { outcome: 'unbound', final: true, subscription };
    // The caller (the app of a signed-in account, or a first notification) is not the account Apple names: it gets nothing.
    if (bound && bound !== target.toLowerCase()) return { outcome: 'account-mismatch', final: true, subscription };
    if (!knownOwner && !subscription.active) return { outcome: 'inactive-first-purchase', final: true, subscription };
    const applied = await config.rpc('titan_apply_apple_entitlement_v1', {
        p_user_id: target, p_external_id: String(originalTransactionId), p_event_name: eventName, p_event_at: eventAt,
        ...appleEntitlementPayload(subscription),
        // Only Apple's own signed binding lets the ledger hand a subscription over from the account it was recorded for.
        p_bound_by_apple: bound === target.toLowerCase()
    });
    if (!applied.ok) {
        const message = applied.data?.message;
        const rejected = ['ENTITLEMENT_OWNED_BY_OTHER', 'PROFILE_NOT_FOUND', 'APPLE_TRANSACTION_INVALID', 'APPLE_STATE_INVALID', 'APPLE_PROVENANCE_REQUIRED'].includes(message);
        return rejected ? { outcome: `rejected:${message}`, final: true, subscription } : { outcome: 'database-unavailable', final: false, subscription };
    }
    if (applied.data !== true) return applied.data === false ? { outcome: 'older-than-recorded', final: true, subscription } : { outcome: 'database-unreadable', final: false, subscription };
    return { outcome: subscription.active ? 'applied-active' : 'applied-inactive', final: true, subscription };
}
