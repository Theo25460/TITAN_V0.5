// E3: App Store purchase verification, server notifications and reconciliation, with a simulated Apple (throwaway certificate chain
// and key built in memory, tests/helpers/apple-fake.mjs). No real credential, no network. A Sandbox purchase from a signed build is
// the proof these tests cannot give.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import billing from '../functions/apple-billing.mjs';
import notifications from '../functions/apple-notifications.mjs';
import reconcile from '../functions/apple-reconcile.mjs';
import { appleConfig, appStoreToken, interpretAppleSubscription } from '../functions/apple-api.mjs';
import { APPLE_ROOT_CA_G3_SHA256, AppleJwsError, verifyAppleJws, _setAppleRootsForTests } from '../functions/apple-jws.mjs';
import { fakeAppleChain } from './helpers/apple-fake.mjs';

const USER = '00000000-0000-4000-8000-0000000000a1';
const OTHER = '00000000-0000-4000-8000-0000000000b2';
const ORIGINAL = '2000000123456789';
const apple = fakeAppleChain();
const iapKey = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const ENV = {
    APPLE_BILLING_ENABLED: 'true', APPLE_PRODUCT_IDS: 'titan01,titan02,titan03', APPLE_IAP_ISSUER_ID: '57246542-96fe-1a63-e053-0824d011072a',
    APPLE_IAP_KEY_ID: 'ABC123DEFG', APPLE_IAP_PRIVATE_KEY: iapKey.privateKey.export({ type: 'pkcs8', format: 'pem' }),
    SUPABASE_URL: 'https://database.example.test', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fake', SUPABASE_SECRET_KEY: 'sb_secret_fake'
};
before(() => _setAppleRootsForTests([apple.fingerprint]));
after(() => _setAppleRootsForTests(null));

const DAY = 86_400_000;
const transaction = (over = {}) => ({
    transactionId: '2000000123456999', originalTransactionId: ORIGINAL, bundleId: 'fr.titanapp.app', productId: 'titan01', type: 'Auto-Renewable Subscription',
    inAppOwnershipType: 'PURCHASED', environment: 'Production', appAccountToken: USER, purchaseDate: Date.now() - DAY, expiresDate: Date.now() + 20 * DAY, ...over
});
const renewal = (over = {}) => ({ originalTransactionId: ORIGINAL, productId: 'titan01', autoRenewProductId: 'titan01', autoRenewStatus: 1, environment: 'Production', ...over });
/** What the App Store Server API answers for one subscription. */
const statusAnswer = ({ status = 1, tx = {}, renew = {}, environment = 'Production', chain = apple } = {}) => ({
    environment, bundleId: 'fr.titanapp.app',
    data: [{ subscriptionGroupIdentifier: '21000001', lastTransactions: [{ originalTransactionId: ORIGINAL, status, signedTransactionInfo: chain.sign(transaction({ environment, ...tx })), signedRenewalInfo: chain.sign(renewal({ environment, ...renew })) }] }]
});

function post(body, headers = {}) {
    return new Request('https://titan.example.test/functions/apple-billing', {
        method: 'POST', headers: { 'content-type': 'application/json', Authorization: 'Bearer fake-user-token-used-only-in-tests', ...headers },
        body: typeof body === 'string' ? body : JSON.stringify(body)
    });
}
const purchase = (tx = {}, product = 'titan01') => post({ signed_transaction: apple.sign(transaction(tx)), product_id: product });
const readiness = (product = 'titan01') => new Request(`https://titan.example.test/functions/apple-billing?product_id=${product}`, { headers: { authorization: 'Bearer fake-user-token-used-only-in-tests' } });
const notify = (payload, chain = apple) => new Request('https://titan.example.test/functions/apple-notifications', { method: 'POST', body: JSON.stringify({ signedPayload: chain.sign(payload) }) });
const notification = (type, { tx = {}, subtype, environment = 'Production', uuid = '0f8fad5b-d9cb-469f-a165-70867728950e' } = {}) => ({
    notificationType: type, ...(subtype ? { subtype } : {}), notificationUUID: uuid, version: '2.0',
    data: { bundleId: 'fr.titanapp.app', environment, signedTransactionInfo: apple.sign(transaction({ environment, ...tx })), signedRenewalInfo: apple.sign(renewal({ environment })) }
});

async function run(callback, { env = {}, appleStatus = 200, appleData = statusAnswer(), appleErrorCode = null, probeStatus = 404, probeErrorCode = 4040010, authStatus = 200, authUser = { id: USER, is_anonymous: false }, ready = 'ready',
    rpcError = null, rpcResult = true, owner = null, inbox = 'new', dueNotifications = [], dueEntitlements = [] } = {}) {
    const previousNetlify = globalThis.Netlify, previousFetch = globalThis.fetch, previousLog = console.log, previousWarn = console.warn;
    const calls = [];
    globalThis.Netlify = { env: { get: name => ({ ...ENV, ...env })[name] || '' } };
    console.log = () => {}; console.warn = () => {};
    let claimed = 0;
    globalThis.fetch = async (url, init = {}) => {
        const u = new URL(url), body = init.body && String(init.body).startsWith('{') ? JSON.parse(init.body) : init.body;
        calls.push({ host: u.host, path: u.pathname, method: init.method || 'GET', body, authorization: init.headers?.Authorization });
        if (u.host.startsWith('api.storekit')) {
            if (u.pathname === '/inApps/v1/subscriptions/0') return Response.json(probeErrorCode === null ? {} : { errorCode: probeErrorCode }, { status: probeStatus });
            const answer = typeof appleData === 'function' ? appleData(u) : appleData;
            // Apple's body names the reason: 4040010 = TransactionIdNotFoundError, the only family that means "unknown subscription".
            return Response.json(appleStatus === 200 ? answer : { errorCode: appleErrorCode ?? (appleStatus === 404 ? 4040010 : 1) }, { status: appleStatus });
        }
        if (u.pathname === '/auth/v1/user') return Response.json(authStatus === 200 ? authUser : {}, { status: authStatus });
        if (u.pathname.endsWith('/titan_apple_checkout_ready_v1')) return Response.json(ready);
        if (u.pathname.endsWith('/titan_entitlement_owner_v1')) return Response.json(owner);
        if (u.pathname.endsWith('/titan_record_apple_notification_v1')) return Response.json(inbox);
        if (u.pathname.endsWith('/titan_finish_apple_notification_v1')) return Response.json(true);
        if (u.pathname.endsWith('/titan_apple_notifications_due_v1')) return Response.json(dueNotifications.slice(claimed, ++claimed));
        if (u.pathname.endsWith('/titan_apple_entitlements_due_v1')) return Response.json(dueEntitlements);
        if (u.pathname.startsWith('/rest/v1/rpc/')) {
            const error = typeof rpcError === 'function' ? rpcError(body) : rpcError;
            return error ? Response.json({ message: error }, { status: 400 }) : Response.json(rpcResult);
        }
        throw new Error(`unexpected request ${url}`);
    };
    try { return await callback(calls); } finally { globalThis.Netlify = previousNetlify; globalThis.fetch = previousFetch; console.log = previousLog; console.warn = previousWarn; }
}
const writes = calls => calls.filter(c => c.path.endsWith('/titan_apply_apple_entitlement_v1'));
const appleReads = calls => calls.filter(c => c.host.startsWith('api.storekit'));
const code = fn => { try { fn(); return 'accepted'; } catch (error) { return error instanceof AppleJwsError ? error.code : `threw ${error}`; } };

// ---- Apple's signature ----
test('the pinned root is Apple Root CA - G3 and a chain under any other root is refused by default', () => {
    assert.equal(APPLE_ROOT_CA_G3_SHA256, '63343ABFB89A6A03EBB57E9B3F5FA7BE7C4F5C756F3017B3A8C488C3653E9179');
    _setAppleRootsForTests(null);
    try { assert.equal(code(() => verifyAppleJws(apple.sign({ a: 1 }))), 'JWS_ROOT_UNTRUSTED'); } finally { _setAppleRootsForTests([apple.fingerprint]); }
});

test('a payload signed by the trusted chain is returned; every forged variant is refused with its own reason', () => {
    assert.equal(verifyAppleJws(apple.sign({ productId: 'titan01' })).productId, 'titan01');
    const valid = apple.sign({ productId: 'titan01' }), [h, p, s] = valid.split('.');
    const tampered = `${h}.${Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(p, 'base64url')), productId: 'titan03' })).toString('base64url')}.${s}`;
    assert.equal(code(() => verifyAppleJws(tampered)), 'JWS_SIGNATURE', 'a changed payload');
    assert.equal(code(() => verifyAppleJws(fakeAppleChain().sign({}))), 'JWS_ROOT_UNTRUSTED', 'another root');
    assert.equal(code(() => verifyAppleJws(apple.sign({}, { alg: 'HS256' }))), 'JWS_ALGORITHM', 'a symmetric algorithm');
    assert.equal(code(() => verifyAppleJws(apple.sign({}, { alg: 'none' }))), 'JWS_ALGORITHM', 'no algorithm');
    assert.equal(code(() => verifyAppleJws(apple.sign({}, { x5c: [] }))), 'JWS_CHAIN', 'no chain');
    for (const [label, options, expected] of [
        ['a leaf without Apple\'s receipt-signing marker', { leafMarker: false }, 'JWS_CHAIN_PURPOSE'],
        ['an intermediate without Apple\'s marker', { intermediateMarker: false }, 'JWS_CHAIN_PURPOSE'],
        ['a leaf not issued by the intermediate', { leafSignedBy: 'stranger' }, 'JWS_CHAIN'],
        ['a leaf that was not valid yet when it signed', { leafNotBefore: Date.now() + DAY }, 'JWS_CHAIN_EXPIRED'],
        ['a leaf that had expired when it signed', { leafNotBefore: Date.now() - 3 * DAY, leafNotAfter: Date.now() - DAY }, 'JWS_CHAIN_EXPIRED']
    ]) {
        const chain = fakeAppleChain(options);
        _setAppleRootsForTests([chain.fingerprint]);
        try { assert.equal(code(() => verifyAppleJws(chain.sign({}))), expected, label); } finally { _setAppleRootsForTests([apple.fingerprint]); }
    }
    assert.equal(code(() => verifyAppleJws(apple.sign({ signedDate: Date.now() + DAY }))), 'JWS_SIGNED_DATE', 'signed in the future');
    assert.equal(code(() => verifyAppleJws(apple.sign({ signedDate: 'yesterday' }))), 'JWS_SIGNED_DATE', 'no signing time');
    for (const junk of [null, 42, '', 'a.b.c', `${h}.${p}`, `${valid}.extra`]) assert.equal(code(() => verifyAppleJws(junk)), 'JWS_MALFORMED');
});

test('the App Store Server API token is ES256, short-lived and names the key, the issuer and the bundle', () => {
    const token = appStoreToken({ issuerId: ENV.APPLE_IAP_ISSUER_ID, keyId: ENV.APPLE_IAP_KEY_ID, privateKey: iapKey.privateKey, bundleId: 'fr.titanapp.app' }, 1_800_000_000_000);
    const [h, p, s] = token.split('.');
    assert.deepEqual(JSON.parse(Buffer.from(h, 'base64url')), { alg: 'ES256', kid: 'ABC123DEFG', typ: 'JWT' });
    assert.deepEqual(JSON.parse(Buffer.from(p, 'base64url')), { iss: ENV.APPLE_IAP_ISSUER_ID, iat: 1_800_000_000, exp: 1_800_000_300, aud: 'appstoreconnect-v1', bid: 'fr.titanapp.app' });
    assert.ok(crypto.verify('sha256', Buffer.from(`${h}.${p}`), { key: iapKey.publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')));
});

// ---- the access rule ----
test('Apple\'s answer alone decides the access; anything unknown fails closed', () => {
    const context = { allowedProducts: ['titan01', 'titan02'], bundleId: 'fr.titanapp.app', environment: 'Production', originalTransactionId: ORIGINAL };
    const read = (status, tx = {}, renew = {}) => interpretAppleSubscription({ status, transaction: transaction(tx), renewal: renewal(renew) }, context);
    const active = read(1);
    assert.deepEqual([active.active, active.status, active.accessKind, active.productId, active.boundAccount], [true, 'active', 'verified_purchase', 'titan01', USER]);
    assert.equal(active.renewsAt, active.endsAt, 'auto-renew on: the end is the renewal date');
    assert.equal(read(1, {}, { autoRenewStatus: 0 }).renewsAt, null, 'cancelled but paid: access until the end, no renewal');
    const grace = read(4, { expiresDate: Date.now() - DAY }, { gracePeriodExpiresDate: Date.now() + 2 * DAY });
    assert.deepEqual([grace.active, grace.status], [true, 'grace_period'], 'grace keeps the access until Apple\'s grace date');
    assert.deepEqual([read(3, { expiresDate: Date.now() - DAY }).active, read(3, { expiresDate: Date.now() - DAY }).status], [false, 'billing_retry']);
    assert.deepEqual([read(2, { expiresDate: Date.now() - DAY }).active, read(2, { expiresDate: Date.now() - DAY }).status], [false, 'expired']);
    const revoked = read(5, { revocationDate: Date.now() - 1000 });
    assert.deepEqual([revoked.active, revoked.status, typeof revoked.refundedAt], [false, 'revoked', 'string'], 'a refund ends the access and is dated');
    assert.deepEqual([read(1, { revocationDate: Date.now() - 1000 }).active, read(1, { revocationDate: Date.now() - 1000 }).status], [false, 'revoked'], 'a revocation wins over an "active" status');
    assert.deepEqual([read(1, { expiresDate: Date.now() - 1000 }).active, read(1, { expiresDate: Date.now() - 1000 }).status], [false, 'expired'], 'never an access beyond Apple\'s date');
    assert.equal(read(1, { appAccountToken: undefined }).boundAccount, null);
    assert.equal(read(1, { appAccountToken: 'not-a-uuid' }).boundAccount, null);
    for (const [label, tx, status] of [
        ['unknown status', {}, 9], ['another bundle', { bundleId: 'com.example.other' }, 1], ['another environment', { environment: 'Sandbox' }, 1],
        ['another subscription', { originalTransactionId: '1' }, 1], ['a non-subscription product type', { type: 'Consumable' }, 1],
        ['a family-shared copy', { inAppOwnershipType: 'FAMILY_SHARED' }, 1]
    ]) assert.equal(read(status, tx).error, 'SUBSCRIPTION_INVALID', label);
    assert.equal(read(1, { productId: 'titan99' }).error, 'PRODUCT_NOT_ALLOWED');
});

// ---- checkout readiness ----
test('readiness: account, no subscription in another store, and a key Apple accepts — without touching a purchase', async () => {
    await run(async calls => {
        const response = await billing(readiness());
        assert.equal(response.status, 204);
        assert.equal(response.headers.get('cache-control'), 'no-store');
        assert.deepEqual(calls.map(c => c.path), ['/auth/v1/user', '/rest/v1/rpc/titan_apple_checkout_ready_v1', '/inApps/v1/subscriptions/0']);
        assert.deepEqual(calls[1].body, { p_user_id: USER });
        assert.equal(calls[2].host, 'api.storekit.itunes.apple.com');
        assert.match(calls[2].authorization, /^Bearer [\w-]+\.[\w-]+\.[\w-]+$/);
    });
});

test('readiness refuses a second subscription when another store already pays, and closes on every doubt', async () => {
    await run(async () => {
        const response = await billing(readiness());
        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), { error: 'other_store_active' });
    }, { ready: 'other_store' });
    await run(async () => assert.equal((await billing(readiness())).status, 503), { ready: 'no_account' });
    await run(async () => assert.equal((await billing(readiness())).status, 503, 'Apple refuses the key'), { probeStatus: 401 });
    await run(async () => assert.equal((await billing(readiness())).status, 503, 'Apple is down'), { probeStatus: 500 });
    await run(async calls => { assert.equal((await billing(readiness())).status, 503, 'sales paused'); assert.equal(calls.length, 0); }, { env: { APPLE_CHECKOUT_ENABLED: 'false' } });
    await run(async () => assert.equal((await billing(readiness('titan99'))).status, 422), {});
});

test('nothing is asked to anyone while the configuration is incomplete', async () => {
    for (const env of [{ APPLE_BILLING_ENABLED: '' }, { APPLE_PRODUCT_IDS: '' }, { APPLE_IAP_KEY_ID: '' }, { APPLE_IAP_ISSUER_ID: 'x' }, { APPLE_IAP_PRIVATE_KEY: 'not a key' }, { SUPABASE_SECRET_KEY: '' }, { SUPABASE_URL: 'http://database.example.test' }]) {
        await run(async calls => {
            for (const request of [readiness(), purchase()]) {
                const response = await billing(request);
                assert.equal(response.status, 503);
                assert.deepEqual(await response.json(), { error: 'unavailable' });
            }
            assert.equal(calls.length, 0);
        }, { env });
    }
});

// ---- purchase verification ----
test('a purchase made for this account is re-read from Apple, recorded once and answered', async () => {
    await run(async calls => {
        const response = await billing(purchase());
        assert.equal(response.status, 200);
        const body = await response.json();
        assert.deepEqual([body.active, body.status, body.product_id, body.acknowledged, body.access_kind], [true, 'active', 'titan01', true, 'verified_purchase']);
        assert.deepEqual(calls.map(c => c.path), ['/auth/v1/user', `/inApps/v1/subscriptions/${ORIGINAL}`, '/rest/v1/rpc/titan_apply_apple_entitlement_v1']);
        const [write] = writes(calls);
        assert.deepEqual([write.body.p_user_id, write.body.p_external_id, write.body.p_is_active, write.body.p_status, write.body.p_is_test, write.body.p_product_id, write.body.p_event_name],
            [USER, ORIGINAL, true, 'active', false, 'titan01', 'verify']);
        assert.equal(write.body.p_transaction_id, '2000000123456999');
        assert.equal(write.body.p_refunded_at, null);
        assert.ok(Date.parse(write.body.p_ends_at) > Date.now() && Date.parse(write.body.p_event_at) <= Date.now());
    });
});

test('the plan recorded is the one Apple reports now, not the one of the transaction the app sent', async () => {
    await run(async calls => {
        const response = await billing(purchase());
        assert.equal((await response.json()).product_id, 'titan02');
        assert.equal(writes(calls)[0].body.p_product_id, 'titan02');
    }, { appleData: statusAnswer({ tx: { productId: 'titan02', transactionId: '2000000123457000' } }) });
});

test('a replayed transaction of an ended or refunded subscription grants nothing and writes nothing', async () => {
    for (const answer of [statusAnswer({ status: 2, tx: { expiresDate: Date.now() - DAY } }), statusAnswer({ status: 5, tx: { revocationDate: Date.now() - DAY } })]) {
        await run(async calls => {
            const response = await billing(purchase());
            assert.equal(response.status, 200);
            assert.equal((await response.json()).active, false);
            assert.equal(writes(calls).length, 0);
        }, { appleData: answer });
    }
});

test('a transaction that does not name this account is refused before Apple is asked', async () => {
    for (const [tx, error] of [[{ appAccountToken: OTHER }, 'purchase_bound_to_other_account'], [{ appAccountToken: undefined }, 'purchase_not_bound'], [{ appAccountToken: 'x' }, 'purchase_not_bound']]) {
        await run(async calls => {
            const response = await billing(purchase(tx));
            assert.equal(response.status, 409);
            assert.deepEqual(await response.json(), { error });
            assert.equal(appleReads(calls).length, 0);
            assert.equal(writes(calls).length, 0);
        });
    }
});

test('Apple naming another account in its fresh answer, or the ledger naming another owner, refuses the attachment', async () => {
    await run(async calls => {
        const response = await billing(purchase());
        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), { error: 'purchase_bound_to_other_account' });
        assert.equal(writes(calls).length, 0);
    }, { appleData: statusAnswer({ tx: { appAccountToken: OTHER } }) });
    await run(async () => {
        const response = await billing(purchase());
        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), { error: 'purchase_already_used' });
    }, { rpcError: 'ENTITLEMENT_OWNED_BY_OTHER' });
});

test('forged, foreign, mismatched or sandbox transactions are refused with a precise answer', async () => {
    const refused = async (request, status, error, options, attempts = 0) => run(async calls => {
        const response = await billing(request);
        assert.equal(response.status, status);
        assert.deepEqual(await response.json(), { error });
        assert.equal(writes(calls).length, attempts);
    }, options);
    await refused(post({ signed_transaction: fakeAppleChain().sign(transaction()), product_id: 'titan01' }), 422, 'purchase_not_verified');
    await refused(post({ signed_transaction: 'a.b.c', product_id: 'titan01' }), 422, 'purchase_not_verified');
    await refused(purchase({ bundleId: 'com.example.other' }), 422, 'subscription_invalid');
    await refused(purchase({ environment: 'Xcode' }), 422, 'subscription_invalid');
    await refused(purchase({ type: 'Non-Consumable' }), 422, 'subscription_invalid');
    await refused(purchase({ productId: 'titan02' }), 422, 'purchase_product_mismatch');
    await refused(purchase({ environment: 'Sandbox' }), 422, 'test_purchase_refused');
    await refused(purchase(), 422, 'purchase_not_found', { appleStatus: 404 });
    await refused(purchase(), 422, 'product_not_allowed', { appleData: statusAnswer({ tx: { productId: 'titan99' } }) });
    await refused(purchase(), 503, 'unavailable', { appleStatus: 500 });
    await refused(purchase(), 503, 'unavailable', { appleStatus: 401 });
    await refused(purchase(), 503, 'unavailable', { appleData: statusAnswer({ chain: fakeAppleChain() }) });
    // The write was attempted and failed, or an older read lost against a newer one: the app is told to try again, never "active".
    await refused(purchase(), 503, 'unavailable', { rpcError: 'database is down' }, 1);
    await refused(purchase(), 503, 'unavailable', { rpcResult: false }, 1);
});

test('the Sandbox is only accepted when the owner opened it, is read from Apple\'s sandbox host and is recorded as a test access', async () => {
    await run(async calls => {
        const response = await billing(purchase({ environment: 'Sandbox' }));
        assert.equal(response.status, 200);
        assert.equal((await response.json()).access_kind, 'test');
        assert.equal(appleReads(calls)[0].host, 'api.storekit-sandbox.itunes.apple.com');
        assert.equal(writes(calls)[0].body.p_is_test, true);
    }, { env: { APPLE_ALLOW_SANDBOX: 'true' }, appleData: statusAnswer({ environment: 'Sandbox' }) });
});

test('requests are authenticated, bounded and strict', async () => {
    await run(async calls => {
        assert.equal((await billing(new Request('https://titan.example.test/functions/apple-billing', { method: 'PUT' }))).status, 405);
        assert.equal((await billing(post('{}', { 'content-type': 'text/plain' }))).status, 415);
        assert.equal((await billing(post({ signed_transaction: 'a.b.c', product_id: 'titan01' }, { origin: 'https://evil.example.test' }))).status, 403);
        assert.equal((await billing(post({ signed_transaction: 'a.b.c', product_id: 'titan01' }, { Authorization: 'Basic abc' }))).status, 401);
        assert.equal((await billing(post('{'))).status, 400);
        assert.equal((await billing(post({ signed_transaction: 'a.b.c', product_id: 'titan01', user_id: OTHER }))).status, 400, 'no extra field, in particular no account id from the client');
        assert.equal((await billing(post({ signed_transaction: 'a.b.c', product_id: 'bad product' }))).status, 400);
        assert.equal((await billing(post({ signed_transaction: 'x'.repeat(30_000), product_id: 'titan01' }))).status, 413);
        assert.equal(calls.length, 0);
    });
    await run(async () => assert.equal((await billing(purchase())).status, 401), { authStatus: 401 });
    await run(async () => assert.equal((await billing(purchase())).status, 401, 'a discovery (anonymous) account cannot buy'), { authUser: { id: USER, is_anonymous: true } });
    await run(async () => assert.equal((await billing(purchase())).status, 503), { authStatus: 500 });
});

// ---- server notifications ----
test('a signed notification is kept once, re-read from Apple for the owner of the subscription and closed', async () => {
    await run(async calls => {
        const response = await notifications(notify(notification('DID_RENEW')));
        assert.equal(response.status, 200);
        assert.deepEqual(calls.map(c => c.path.split('/').pop()), ['titan_record_apple_notification_v1', 'titan_entitlement_owner_v1', ORIGINAL, 'titan_apply_apple_entitlement_v1', 'titan_finish_apple_notification_v1']);
        assert.deepEqual(calls[0].body, { p_notification_uuid: '0f8fad5b-d9cb-469f-a165-70867728950e', p_original_transaction_id: ORIGINAL, p_notification_type: 'DID_RENEW', p_subtype: null, p_environment: 'Production' });
        assert.deepEqual(calls[1].body, { p_source: 'app_store', p_external_id: ORIGINAL });
        assert.deepEqual([writes(calls)[0].body.p_user_id, writes(calls)[0].body.p_event_name, writes(calls)[0].body.p_is_active], [USER, 'asn:DID_RENEW', true]);
        assert.deepEqual(calls.at(-1).body, { p_notification_uuid: '0f8fad5b-d9cb-469f-a165-70867728950e', p_outcome: 'applied-active', p_final: true });
    }, { owner: USER });
});

test('a refund notification ends the access with Apple\'s revocation date', async () => {
    await run(async calls => {
        assert.equal((await notifications(notify(notification('REFUND')))).status, 200);
        const [write] = writes(calls);
        assert.deepEqual([write.body.p_is_active, write.body.p_status, typeof write.body.p_refunded_at], [false, 'revoked', 'string']);
    }, { owner: USER, appleData: statusAnswer({ status: 5, tx: { revocationDate: Date.now() - 1000 } }) });
});

test('a purchase finished while the app was closed is granted to the account Apple binds, and only for a paying event', async () => {
    await run(async calls => {
        assert.equal((await notifications(notify(notification('SUBSCRIBED', { subtype: 'INITIAL_BUY' })))).status, 200);
        assert.equal(writes(calls)[0].body.p_user_id, USER);
    }, { owner: null });
    await run(async calls => {
        assert.equal((await notifications(notify(notification('EXPIRED', { subtype: 'VOLUNTARY' })))).status, 200);
        assert.equal(appleReads(calls).length, 0, 'an unknown subscription that expires is not even read');
        assert.equal(writes(calls).length, 0);
        assert.equal(calls.at(-1).body.p_outcome, 'unknown-transaction-ignored');
    }, { owner: null });
    await run(async calls => {
        assert.equal((await notifications(notify(notification('SUBSCRIBED', { tx: { appAccountToken: undefined } })))).status, 200);
        assert.equal(writes(calls).length, 0, 'Apple names no account in the notification nor in its fresh answer');
        assert.equal(calls.at(-1).body.p_outcome, 'unbound');
    }, { owner: null, appleData: statusAnswer({ tx: { appAccountToken: undefined } }) });
});

test('forged, duplicate, foreign, test and sandbox notifications never reach a subscription', async () => {
    await run(async calls => {
        assert.equal((await notifications(notify(notification('DID_RENEW'), fakeAppleChain()))).status, 401, 'not signed by Apple');
        const inner = notification('DID_RENEW');
        inner.data.signedTransactionInfo = fakeAppleChain().sign(transaction());
        assert.equal((await notifications(notify(inner))).status, 401, 'inner transaction not signed by Apple');
        assert.equal((await notifications(new Request('https://titan.example.test/functions/apple-notifications', { method: 'POST', body: '{"signedPayload":42}' }))).status, 400);
        assert.equal((await notifications(new Request('https://titan.example.test/functions/apple-notifications', { method: 'GET' }))).status, 405);
        assert.equal((await notifications(notify({ notificationType: 'TEST', notificationUUID: '0f8fad5b-d9cb-469f-a165-70867728950e', data: { bundleId: 'fr.titanapp.app', environment: 'Sandbox' } }))).status, 200, 'App Store Connect test notification');
        const foreign = notification('DID_RENEW');
        foreign.data.bundleId = 'com.example.other';
        assert.equal((await notifications(notify(foreign))).status, 200);
        assert.equal((await notifications(notify(notification('DID_RENEW', { environment: 'Sandbox' })))).status, 200, 'sandbox while it is closed');
        assert.equal(calls.length, 0, 'none of them reached the database or Apple');
    }, { owner: USER });
    await run(async calls => {
        const response = await notifications(notify(notification('DID_RENEW')));
        assert.equal(response.status, 200);
        assert.equal(await response.text(), 'duplicate');
        assert.equal(calls.length, 1, 'an already processed notification is acknowledged without processing');
    }, { owner: USER, inbox: 'done' });
});

test('a notification is kept and acknowledged while billing is off or Apple is down, and only refused when it cannot be kept', async () => {
    await run(async calls => {
        const response = await notifications(notify(notification('DID_RENEW')));
        assert.equal(response.status, 200);
        assert.equal(await response.text(), 'kept');
        assert.deepEqual(calls.map(c => c.path.split('/').pop()), ['titan_record_apple_notification_v1']);
    }, { owner: USER, env: { APPLE_BILLING_ENABLED: '' } });
    await run(async calls => {
        const response = await notifications(notify(notification('DID_RENEW')));
        assert.equal(response.status, 200);
        assert.equal(await response.text(), 'kept');
        assert.deepEqual(calls.at(-1).body, { p_notification_uuid: '0f8fad5b-d9cb-469f-a165-70867728950e', p_outcome: 'apple-500', p_final: false });
    }, { owner: USER, appleStatus: 500 });
    await run(async () => assert.equal((await notifications(notify(notification('DID_RENEW')))).status, 503), { env: { SUPABASE_SECRET_KEY: '' } });
    await run(async () => assert.equal((await notifications(notify(notification('DID_RENEW')))).status, 503), { inbox: null });
});

// ---- hourly reconciliation ----
test('the hourly job is silent while billing is off and alerts when it is on but misconfigured', async () => {
    await run(async calls => {
        const response = await reconcile(new Request('https://titan.example.test/'));
        assert.equal(response.status, 200);
        assert.equal((await response.json()).disabled, true);
        assert.equal(calls.length, 0);
    }, { env: { APPLE_BILLING_ENABLED: '' } });
    await run(async () => assert.equal((await reconcile(new Request('https://titan.example.test/'))).status, 503), { env: { APPLE_IAP_KEY_ID: '' } });
});

test('the hourly job re-reads due subscriptions and kept notifications, and closes what Apple no longer knows', async () => {
    await run(async calls => {
        const response = await reconcile(new Request('https://titan.example.test/'));
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { checked: 1, updated: 1, failed: 0, notifications: 1, notificationsFailed: 0 });
        assert.equal(writes(calls).length, 2);
        assert.deepEqual(writes(calls).map(w => w.body.p_event_name), ['asn:DID_FAIL_TO_RENEW', 'reconcile']);
    }, {
        owner: USER, dueEntitlements: [{ user_id: USER, external_id: ORIGINAL, is_test: false }],
        dueNotifications: [{ notification_uuid: '0f8fad5b-d9cb-469f-a165-70867728950e', original_transaction_id: ORIGINAL, notification_type: 'DID_FAIL_TO_RENEW', subtype: null, environment: 'Production', attempts: 1 }]
    });
    await run(async calls => {
        const response = await reconcile(new Request('https://titan.example.test/'));
        assert.deepEqual(await response.json(), { checked: 1, updated: 1, failed: 0 });
        const [write] = writes(calls);
        assert.deepEqual([write.body.p_is_active, write.body.p_status, write.body.p_is_test], [false, 'gone', null]);
        assert.equal(appleReads(calls)[0].host, 'api.storekit-sandbox.itunes.apple.com', 'a sandbox subscription is read from the sandbox');
    }, { appleStatus: 404, dueEntitlements: [{ user_id: USER, external_id: ORIGINAL, is_test: true }] });
    await run(async calls => {
        const response = await reconcile(new Request('https://titan.example.test/'));
        assert.equal(response.status, 503, 'F1: a subscription that could not be read is not a success');
        assert.deepEqual(await response.json(), { checked: 1, updated: 0, failed: 1 });
        assert.equal(writes(calls).length, 0, 'Apple unavailable: nothing changes, the next hour tries again');
    }, { appleStatus: 503, dueEntitlements: [{ user_id: USER, external_id: ORIGINAL, is_test: false }] });
    await run(async () => {
        const response = await reconcile(new Request('https://titan.example.test/'));
        assert.equal(response.status, 503, 'F1: a kept purchase still waits');
        assert.deepEqual(await response.json(), { checked: 0, updated: 0, failed: 0, notifications: 1, notificationsFailed: 1 });
    }, { appleStatus: 503, owner: USER, dueNotifications: [{ notification_uuid: '0f8fad5b-d9cb-469f-a165-70867728950e', original_transaction_id: ORIGINAL, notification_type: 'DID_RENEW', subtype: null, environment: 'Production', attempts: 1 }] });
});

// ---- E4.2 (RO-E42-02): a 404 from Apple is "unknown subscription" only when Apple says so ----
// Apple documents retryable 404s (4040002 AccountNotFoundRetryableError, 4040004 AppNotFoundRetryableError,
// 4040006 OriginalTransactionIdNotFoundRetryableError) and configuration 404/400s (4040003 AppNotFoundError, 4000002
// InvalidAppIdentifierError). None of them may end a paying player's access or be answered as "purchase not found".
const NOT_A_VERDICT = [4040002, 4040004, 4040006, 4040003, 4040001, 4000002, 1];

test('RO-E42-02: a retryable or configuration 404/400 from Apple never closes a known subscription', async () => {
    for (const appleErrorCode of NOT_A_VERDICT) {
        for (const appleStatus of [404, 400]) {
            await run(async calls => {
                assert.deepEqual(await (await reconcile(new Request('https://titan.example.test/'))).json(), { checked: 1, updated: 0, failed: 1 }, `reconcile, ${appleStatus} ${appleErrorCode}`);
                assert.equal(writes(calls).length, 0, `nothing written for ${appleStatus} ${appleErrorCode}`);
            }, { appleStatus, appleErrorCode, dueEntitlements: [{ user_id: USER, external_id: ORIGINAL, is_test: false }] });
            await run(async calls => {
                assert.equal((await notifications(notify(notification('DID_RENEW')))).status, 200);
                assert.equal(writes(calls).length, 0, `notification, ${appleStatus} ${appleErrorCode}`);
                assert.equal(calls.at(-1).body.p_final, false, 'kept for the hourly job');
            }, { appleStatus, appleErrorCode, owner: USER });
            await run(async calls => {
                const response = await billing(purchase());
                assert.equal(response.status, 503, `verification, ${appleStatus} ${appleErrorCode}: try again, never "purchase not found"`);
                assert.equal(writes(calls).length, 0);
            }, { appleStatus, appleErrorCode });
        }
    }
});

test('RO-E42-02: Apple saying "this transaction does not exist" still closes a known subscription and refuses an unknown one', async () => {
    for (const [appleStatus, appleErrorCode] of [[404, 4040010], [404, 4040005], [400, 4000006], [400, 4000008]]) {
        await run(async calls => {
            assert.deepEqual(await (await reconcile(new Request('https://titan.example.test/'))).json(), { checked: 1, updated: 1, failed: 0 });
            assert.deepEqual([writes(calls)[0].body.p_is_active, writes(calls)[0].body.p_status], [false, 'gone']);
        }, { appleStatus, appleErrorCode, dueEntitlements: [{ user_id: USER, external_id: ORIGINAL, is_test: false }] });
        await run(async calls => {
            const response = await billing(purchase());
            assert.equal(response.status, 422);
            assert.deepEqual(await response.json(), { error: 'purchase_not_found' });
            assert.equal(writes(calls).length, 0);
        }, { appleStatus, appleErrorCode });
    }
});

test('RO-E42-02: the checkout opens only when Apple answers "unknown transaction" to the credential probe', async () => {
    await run(async () => assert.equal((await billing(readiness())).status, 204), { probeStatus: 404, probeErrorCode: 4040010 });
    await run(async () => assert.equal((await billing(readiness())).status, 204), { probeStatus: 400, probeErrorCode: 4000006 });
    for (const [probeStatus, probeErrorCode] of [[404, 4040003], [404, 4040004], [400, 4000002], [404, 4040002], [404, null], [401, 4040010]]) {
        await run(async () => assert.equal((await billing(readiness())).status, 503, `probe ${probeStatus} ${probeErrorCode}: Apple would take the payment and no verification could follow`), { probeStatus, probeErrorCode });
    }
});

// ---- E4.2 (RO-E42-01): the subscription follows the TITAN account Apple names ----
// Apple's originalTransactionId never changes for one Apple ID and one subscription group, even after a lapse. When the same person
// subscribes again from another TITAN account, Apple's fresh signed answer names that account (appAccountToken): the ledger hands the
// subscription over (p_bound_by_apple) instead of refusing a paid purchase for ever.
test('RO-E42-01: a write tells the ledger when Apple itself names the account, and only then', async () => {
    await run(async calls => {
        assert.equal((await billing(purchase())).status, 200);
        assert.deepEqual([writes(calls)[0].body.p_user_id, writes(calls)[0].body.p_bound_by_apple], [USER, true]);
    });
    await run(async calls => {
        assert.equal((await notifications(notify(notification('DID_RENEW', { tx: { appAccountToken: undefined } })))).status, 200);
        assert.deepEqual([writes(calls)[0].body.p_user_id, writes(calls)[0].body.p_bound_by_apple], [USER, false], 'no token in Apple\'s answer: the recorded owner is kept, no hand-over possible');
    }, { owner: USER, appleData: statusAnswer({ tx: { appAccountToken: undefined } }) });
});

test('RO-E42-01: a notification or the hourly job hands a subscription over to the account Apple now names', async () => {
    await run(async calls => {
        assert.equal((await notifications(notify(notification('SUBSCRIBED', { subtype: 'RESUBSCRIBE' })))).status, 200);
        assert.equal(writes(calls).length, 1, 'the subscription recorded for another account is not left behind');
        assert.deepEqual([writes(calls)[0].body.p_user_id, writes(calls)[0].body.p_bound_by_apple, writes(calls)[0].body.p_is_active], [USER, true, true]);
        assert.equal(calls.at(-1).body.p_outcome, 'applied-active');
    }, { owner: OTHER });
    await run(async calls => {
        assert.deepEqual(await (await reconcile(new Request('https://titan.example.test/'))).json(), { checked: 1, updated: 1, failed: 0 });
        assert.deepEqual([writes(calls)[0].body.p_user_id, writes(calls)[0].body.p_bound_by_apple], [USER, true]);
    }, { dueEntitlements: [{ user_id: OTHER, external_id: ORIGINAL, is_test: false }] });
});

test('RO-E42-01: the app of an account Apple does not name still cannot take a subscription', async () => {
    await run(async calls => {
        const response = await billing(purchase());
        assert.equal(response.status, 409);
        assert.deepEqual(await response.json(), { error: 'purchase_bound_to_other_account' });
        assert.equal(writes(calls).length, 0);
    }, { appleData: statusAnswer({ tx: { appAccountToken: OTHER } }) });
});


test('E5: the In-App Purchase key reads the same as is, with literal \n or flattened on one line by a web form; a wrong value stays refused', () => {
    const pem = ENV.APPLE_IAP_PRIVATE_KEY;
    const previous = globalThis.Netlify;
    try {
        for (const value of [pem, pem.replace(/\n/g, '\n'), pem.replace(/\n/g, ' ')]) {
            globalThis.Netlify = { env: { get: name => ({ ...ENV, APPLE_IAP_PRIVATE_KEY: value })[name] || '' } };
            const config = appleConfig();
            assert.deepEqual(config.invalid, []);
            assert.equal(config.credentials.privateKey.asymmetricKeyType, 'ec');
        }
        globalThis.Netlify = { env: { get: name => ({ ...ENV, APPLE_IAP_PRIVATE_KEY: 'not a key' })[name] || '' } };
        assert.deepEqual(appleConfig().invalid, ['APPLE_IAP_PRIVATE_KEY']);
    } finally { globalThis.Netlify = previous; }
});
