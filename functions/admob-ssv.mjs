// E3: server-side verification (SSV) of a rewarded ad: iOS (AdMob unit TITAN_iOS_Rewarded_RPG, reward « Bonus RPG ») and, once the owner has
// created its unit, Android. One rule for both: the database counts per account and per day, never per phone.
// After a player has watched a rewarded ad to its end, GOOGLE calls this URL (configured on the ad unit in AdMob) with a signed query
// string. This function is the only way a reward is ever granted:
//   1. the signature (ECDSA P-256 / SHA-256) is verified with the public key Google publishes for `key_id`
//      (https://www.gstatic.com/admob/reward/verifier-keys.json, cached one day): a callback that Google did not sign is refused;
//   2. the ad unit must be one of TITAN's rewarded units, and `user_id` must be a TITAN account id (the app sets it when it loads the ad);
//   3. the database grants once per Google transaction_id, inside the daily and weekly ceilings (titan_ad_reward_grant_v1).
// Nothing personal is logged. Off unless ADMOB_SSV_ENABLED=true and ADMOB_IOS_REWARDED_UNIT or ADMOB_ANDROID_REWARDED_UNIT names a unit (owner's values).
// Google's documentation: https://developers.google.com/admob/ios/ssv (signed content = the query string up to "&signature=";
// `signature` and `key_id` are always the last two parameters).
import crypto from 'node:crypto';

const KEYS_URL = 'https://www.gstatic.com/admob/reward/verifier-keys.json';
const ACCOUNT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TRANSACTION = /^[A-Za-z0-9._:-]{8,128}$/;
let cache = { at: 0, keys: null };
export const _resetSsvKeysForTests = () => { cache = { at: 0, keys: null }; };

const env = name => String(globalThis.Netlify?.env?.get(name) || '');
const reply = (status, body = '') => new Response(body, { status, headers: { 'Cache-Control': 'no-store' } });
const trace = fields => { try { console.log(JSON.stringify({ fn: 'admob-ssv', ...fields })); } catch (_) { /* never fail on logging */ } };

async function verifierKeys(now, force = false) {
    if (!force && cache.keys && now - cache.at < 86_400_000) return cache.keys;
    const response = await fetch(KEYS_URL, { signal: AbortSignal.timeout(8_000) });
    if (!response.ok) throw new Error('KEYS_UNAVAILABLE');
    const body = await response.json();
    if (!Array.isArray(body?.keys)) throw new Error('KEYS_INVALID');
    cache = { at: now, keys: body.keys };
    return cache.keys;
}

/** True only when Google signed exactly this query string. */
export async function verifySsvSignature(rawQuery, now = Date.now()) {
    const cut = rawQuery.indexOf('&signature=');
    if (cut <= 0) return false;
    const params = new URLSearchParams(rawQuery.slice(cut + 1));
    const signature = params.get('signature') || '', keyId = params.get('key_id') || '';
    if (!/^[A-Za-z0-9_-]{16,256}={0,2}$/.test(signature) || !/^[0-9]{1,20}$/.test(keyId)) return false;
    const check = keys => {
        const key = keys.find(k => String(k?.keyId) === keyId && typeof k.pem === 'string');
        if (!key) return null;
        try { return crypto.verify('sha256', Buffer.from(rawQuery.slice(0, cut), 'utf8'), crypto.createPublicKey(key.pem), Buffer.from(signature, 'base64url')); }
        catch (_) { return false; }
    };
    let result = check(await verifierKeys(now));
    // Google rotates its keys: an unknown key id is looked up once more in a fresh copy, at most once every ten minutes.
    if (result === null && now - cache.at > 600_000) result = check(await verifierKeys(now, true));
    return result === true;
}

export default async function handler(request) {
    if (request.method !== 'GET') return reply(405);
    const url = env('SUPABASE_URL').trim().replace(/\/+$/, '');
    const key = env('SUPABASE_SECRET_KEY').trim();
    // The unit is written "ca-app-pub-…/1234567890" in AdMob; Google sends the part after the slash.
    const units = ['ADMOB_IOS_REWARDED_UNIT', 'ADMOB_ANDROID_REWARDED_UNIT'].map(name => env(name).trim().split('/').pop() || '').filter(unit => /^[0-9]{6,20}$/.test(unit));
    let validUrl = false;
    try { const parsed = new URL(url); validUrl = parsed.protocol === 'https:' && !parsed.username && !parsed.password && parsed.pathname === '/' && !parsed.search && !parsed.hash; } catch (_) { /* Fail closed. */ }
    if (env('ADMOB_SSV_ENABLED') !== 'true' || !validUrl || !key || !units.length) { trace({ outcome: 'not-configured' }); return reply(503); }

    const rawQuery = new URL(request.url).search.slice(1);
    if (rawQuery.length < 40 || rawQuery.length > 4096) return reply(400);
    let signed = false;
    try { signed = await verifySsvSignature(rawQuery); }
    catch (_) { trace({ outcome: 'keys-unavailable' }); return reply(503); } // Google retries: useful once its key list answers again
    if (!signed) return reply(403);

    // Only what Google signed is read, and a value written twice is worth nothing.
    const params = new URLSearchParams(rawQuery.slice(0, rawQuery.indexOf('&signature=')));
    const once = new Set(params.keys()).size === [...params.keys()].length;
    const adUnit = params.get('ad_unit') || '', userId = params.get('user_id') || '', transactionId = params.get('transaction_id') || '';
    // A signed callback for another unit, without a TITAN account or malformed is acknowledged (Google would only re-send the same) and grants nothing.
    if (!once || !units.includes(adUnit) || !ACCOUNT_ID.test(userId) || !TRANSACTION.test(transactionId)) { trace({ outcome: 'ignored' }); return reply(200); }
    const amount = Number.parseInt(params.get('reward_amount') || '0', 10);
    const databaseHeaders = { apikey: key, 'Content-Type': 'application/json', Accept: 'application/json' };
    if (!key.startsWith('sb_secret_')) databaseHeaders.Authorization = `Bearer ${key}`;
    let granted;
    try {
        const response = await fetch(`${url}/rest/v1/rpc/titan_ad_reward_grant_v1`, {
            method: 'POST', headers: databaseHeaders, signal: AbortSignal.timeout(10_000),
            body: JSON.stringify({ p_user_id: userId, p_transaction_id: transactionId, p_ad_unit: adUnit, p_reward_item: (params.get('reward_item') || '').slice(0, 60), p_reward_amount: Number.isFinite(amount) ? amount : 0 })
        });
        granted = response.ok ? await response.json() : null;
    } catch (_) { granted = null; }
    // The database did not answer: Google's retry is useful (the grant is idempotent).
    if (typeof granted !== 'string') { trace({ outcome: 'database-unavailable' }); return reply(503); }
    trace({ outcome: granted });
    return reply(200);
}
