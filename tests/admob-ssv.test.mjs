// E3: server-side verification of a rewarded ad, with a simulated Google (throwaway key pair, no network, no real unit).
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import handler, { _resetSsvKeysForTests, verifySsvSignature } from '../functions/admob-ssv.mjs';

const USER = '00000000-0000-4000-8000-0000000000a1';
const google = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const KEYS = { keys: [{ keyId: 3335741209, pem: google.publicKey.export({ type: 'spki', format: 'pem' }), base64: 'unused' }] };
const ENV = { ADMOB_SSV_ENABLED: 'true', ADMOB_IOS_REWARDED_UNIT: 'ca-app-pub-0000000000000000/1712485313', SUPABASE_URL: 'https://database.example.test', SUPABASE_SECRET_KEY: 'sb_secret_fake' };

function signedQuery(over = {}, { key = google.privateKey, keyId = '3335741209' } = {}) {
    const fields = { ad_network: '5450213213286189855', ad_unit: '1712485313', custom_data: 'rpg', reward_amount: '1', reward_item: 'Bonus RPG', timestamp: String(Date.now()), transaction_id: '18fa792de1bca816048293fc71035638', user_id: USER, ...over };
    const content = Object.entries(fields).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    const signature = crypto.sign('sha256', Buffer.from(content), key).toString('base64url');
    return `${content}&signature=${signature}&key_id=${keyId}`;
}
const call = query => handler(new Request(`https://titan.example.test/functions/admob-ssv?${query}`));

async function run(callback, { env = {}, keysStatus = 200, grant = 'granted', grantStatus = 200 } = {}) {
    const previousNetlify = globalThis.Netlify, previousFetch = globalThis.fetch, previousLog = console.log;
    const calls = [];
    _resetSsvKeysForTests();
    globalThis.Netlify = { env: { get: name => ({ ...ENV, ...env })[name] || '' } };
    console.log = () => {};
    globalThis.fetch = async (url, init = {}) => {
        const u = new URL(url);
        calls.push({ host: u.host, path: u.pathname, body: init.body ? JSON.parse(init.body) : null });
        if (u.host === 'www.gstatic.com') return Response.json(keysStatus === 200 ? KEYS : {}, { status: keysStatus });
        if (u.pathname.endsWith('/titan_ad_reward_grant_v1')) return Response.json(grantStatus === 200 ? grant : { message: 'down' }, { status: grantStatus });
        throw new Error(`unexpected request ${url}`);
    };
    try { return await callback(calls); } finally { globalThis.Netlify = previousNetlify; globalThis.fetch = previousFetch; console.log = previousLog; }
}
const grants = calls => calls.filter(c => c.path.endsWith('/titan_ad_reward_grant_v1'));

test('a callback signed by Google grants once through the database, with the account the app named', async () => {
    await run(async calls => {
        assert.equal((await call(signedQuery())).status, 200);
        assert.deepEqual(grants(calls).map(c => c.body), [{ p_user_id: USER, p_transaction_id: '18fa792de1bca816048293fc71035638', p_ad_unit: '1712485313', p_reward_item: 'Bonus RPG', p_reward_amount: 1 }]);
        assert.equal((await call(signedQuery())).status, 200, 'Google re-sends: the database answers duplicate, still acknowledged');
        assert.equal(calls.filter(c => c.host === 'www.gstatic.com').length, 1, 'Google\'s keys are read once and cached');
    });
    await run(async () => assert.equal((await call(signedQuery())).status, 200), { grant: 'daily_limit' });
});

test('anything Google did not sign is refused and reaches nothing', async () => {
    await run(async calls => {
        const stranger = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
        assert.equal((await call(signedQuery({}, { key: stranger.privateKey }))).status, 403, 'signed by another key');
        assert.equal((await call(signedQuery().replace('reward_amount=1', 'reward_amount=1000'))).status, 403, 'amount changed after signature');
        assert.equal((await call(signedQuery().replace(USER, '00000000-0000-4000-8000-0000000000b2'))).status, 403, 'account changed after signature');
        assert.equal((await call(signedQuery({}, { keyId: '42' }))).status, 403, 'unknown key id');
        assert.equal((await call(`${signedQuery().split('&signature=')[0]}&signature=&key_id=3335741209`)).status, 403, 'no signature');
        assert.equal((await call('user_id=x')).status, 400);
        assert.equal((await handler(new Request('https://titan.example.test/functions/admob-ssv', { method: 'POST' }))).status, 405);
        assert.equal(grants(calls).length, 0);
    });
});

test('a signed callback for another unit, without a TITAN account or malformed is acknowledged and grants nothing', async () => {
    await run(async calls => {
        for (const over of [{ ad_unit: '9999999999' }, { user_id: 'not-an-account' }, { user_id: '' }, { transaction_id: 'x' }]) assert.equal((await call(signedQuery(over))).status, 200);
        assert.equal(grants(calls).length, 0);
    });
});

test('Android has its own unit, for the same reward; an unset or wrong value opens nothing', async () => {
    const android = { ADMOB_ANDROID_REWARDED_UNIT: 'ca-app-pub-0000000000000000/5224354917' };
    await run(async calls => {
        assert.equal((await call(signedQuery({ ad_unit: '5224354917' }))).status, 200);
        assert.equal((await call(signedQuery())).status, 200);
        assert.deepEqual(grants(calls).map(c => c.body.p_ad_unit), ['5224354917', '1712485313'], 'both phones reach the same rule of the database');
    }, { env: android });
    await run(async calls => { await call(signedQuery({ ad_unit: '5224354917' })); assert.equal(grants(calls).length, 1); }, { env: { ...android, ADMOB_IOS_REWARDED_UNIT: '' } });
    for (const env of [{}, { ADMOB_ANDROID_REWARDED_UNIT: 'TITAN_Android_Rewarded' }]) {
        await run(async calls => { assert.equal((await call(signedQuery({ ad_unit: '5224354917' }))).status, 200); assert.equal(grants(calls).length, 0); }, { env });
    }
});

test('every value is read once, in the part Google signed', async () => {
    await run(async calls => {
        const sign = content => `${content}&signature=${crypto.sign('sha256', Buffer.from(content), google.privateKey).toString('base64url')}&key_id=3335741209`;
        const [content] = signedQuery().split('&signature=');
        assert.equal((await call(`${sign(content.replace(`&user_id=${USER}`, ''))}&user_id=${USER}`)).status, 200);
        for (const extra of ['user_id=00000000-0000-4000-8000-0000000000b2', 'reward_amount=1000', 'transaction_id=another-transaction', 'ad_unit=1712485313']) assert.equal((await call(sign(`${content}&${extra}`))).status, 200);
        assert.equal(grants(calls).length, 0, 'acknowledged, and nothing is granted');
    });
});

test('closed by default, and a retry is only asked when it is useful', async () => {
    for (const env of [{ ADMOB_SSV_ENABLED: '' }, { ADMOB_IOS_REWARDED_UNIT: '' }, { ADMOB_IOS_REWARDED_UNIT: 'TITAN_iOS_Rewarded_RPG' }, { SUPABASE_SECRET_KEY: '' }]) {
        await run(async calls => { assert.equal((await call(signedQuery())).status, 503); assert.equal(calls.length, 0); }, { env });
    }
    await run(async () => assert.equal((await call(signedQuery())).status, 503, 'Google\'s key list is down'), { keysStatus: 500 });
    await run(async () => assert.equal((await call(signedQuery())).status, 503, 'the database is down'), { grantStatus: 500 });
});

test('the signed content is the query string up to the signature, byte for byte', async () => {
    await run(async () => {
        const query = signedQuery({ reward_item: 'Bonus RPG', custom_data: 'a&b=c' });
        assert.equal(await verifySsvSignature(query), true);
        assert.equal(await verifySsvSignature(query.replace('Bonus%20RPG', 'Bonus+RPG')), false, 'a re-encoded value is not what Google signed');
        assert.equal(await verifySsvSignature('signature=abc&key_id=1'), false);
    });
});
