// Repro RO-E42-02: a RETRYABLE Apple 404 is read as "subscription gone".
// Before the E4.2 fix every line printed {"found":false} -> {"outcome":"gone","final":true} and one write p_is_active:false.
// After it: {"unavailable":true,"status":404} -> {"outcome":"apple-404","final":false} and no write (tests/apple-billing.test.mjs).
import crypto from 'node:crypto';
const root = process.argv[2];
const { fetchAppleSubscription, syncAppleSubscription } = await import(root + '/functions/apple-api.mjs');
const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const credentials = { issuerId: '00000000-0000-0000-0000-000000000000', keyId: 'ABCDEFGH12', privateKey, bundleId: 'fr.titanapp.app' };
const writes = [];
for (const errorCode of [4040006, 4040002, 4040004, 4040003]) {
  globalThis.fetch = async () => Response.json({ errorCode, errorMessage: 'retryable' }, { status: 404 });
  const read = await fetchAppleSubscription('2000000123456789', 'Production', credentials);
  const config = { credentials, allowedProducts: ['titan01'], bundleId: 'fr.titanapp.app', rpc: async (name, payload) => { writes.push({ errorCode, name, active: payload.p_is_active, status: payload.p_status }); return { ok: true, data: true }; } };
  const sync = await syncAppleSubscription({ userId: '00000000-0000-4000-8000-0000000000a1', originalTransactionId: '2000000123456789', environment: 'Production', eventName: 'reconcile', knownOwner: true }, config);
  console.log(errorCode, JSON.stringify(read), '->', JSON.stringify(sync));
}
console.log(JSON.stringify(writes));
