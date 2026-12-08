// D1 — tab-return request budget, real page and real Supabase SDK, synthetic HTTP authority (nothing reaches production).
// supabase-js emits SIGNED_IN on every return to the tab; within five minutes of a successful read of the same account the page
// reads nothing again, still sends a session waiting on the device at once, and reads in full once the last read is older.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { before, after, test } from 'node:test';
import { chromium } from 'playwright';
const ROOT = new URL('../..', import.meta.url).pathname;
const HOST = 'oubmftfufwwzwpgvrcag.supabase.co', OWNER = '00000000-0000-4000-8000-00000000d102';
// The adventure module refreshes its own snapshot when the tab becomes visible (js/renaissance-engine.js, mirrored in the app):
// one call, kept on purpose and listed in the D1 backlog; everything else the account read did is no longer repeated.
const OWN_REFRESH = new Set(['/auth/v1/user', '/rest/v1/rpc/titan_adventure_snapshot']);
let browser, server, BASE;
before(async () => {
  const port = await new Promise(resolve => { const s = createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => resolve(p)); }); });
  BASE = `http://127.0.0.1:${port}`; server = spawn(process.execPath, ['tools/serve-public.mjs', String(port)], { cwd: ROOT, stdio: 'ignore' });
  let ready = false; for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) { ready = true; break; } } catch {} await new Promise(r => setTimeout(r, 100)); }
  assert.ok(ready); browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
});
after(async () => { await browser?.close(); server?.kill(); }, { timeout: 30000 });

async function open() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  context.setDefaultTimeout(15000);
  const now = Math.floor(Date.now() / 1000), user = { id: OWNER, email: 'd1-return@example.test', aud: 'authenticated', app_metadata: {}, user_metadata: {} };
  const token = [Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url'), Buffer.from(JSON.stringify({ sub: OWNER, aud: 'authenticated', role: 'authenticated', iat: now, exp: now + 3600 })).toString('base64url'), 'synthetic'].join('.');
  await context.addInitScript(session => { if (!localStorage.getItem('titan_supabase_auth_v1')) localStorage.setItem('titan_supabase_auth_v1', JSON.stringify(session)); localStorage.setItem('titan_first_run_guide_v2', 'seen-by-test'); },
    { access_token: token, refresh_token: 'synthetic-refresh', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, user });
  const profile = { id: OWNER, username: 'Athlète synthétique', friend_code: 'TN-D1R', xp: 7, credits: 5, level: 1, state_version: 1, game_state: { user: { id: OWNER, onboardedAt: '2026-10-01', onboardingComplete: true }, history: [] } };
  const calls = [];
  await context.route('**/*', async route => {
    try {
      const req = route.request(), url = new URL(req.url());
      if (url.hostname === HOST) {
        if (req.method() !== 'OPTIONS') calls.push(url.pathname);
        const reply = body => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'content-range': '0-0/0' }, body: JSON.stringify(body) });
        if (url.pathname === '/auth/v1/user') return reply(user);
        if (url.pathname === '/rest/v1/profiles') return reply(profile);
        if (url.pathname === '/rest/v1/rpc/titan_get_progression_snapshot') return reply([{ server_user_id: OWNER, xp: 7, credits: 5, level: 1, checked_at: new Date().toISOString() }]);
        if (url.pathname.startsWith('/rest/v1/rpc/')) return route.fulfill({ status: 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ code: 'PGRST202', message: 'synthetic' }) });
        return reply([]);
      }
      if (url.hostname !== '127.0.0.1') return route.abort('internetdisconnected');
      return route.continue();
    } catch {}
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/journal`, { waitUntil: 'load' });
  await page.waitForFunction(owner => window.state?.user?.id === owner && window.titanLastAccountRefresh?.userId === owner, OWNER);
  await page.waitForTimeout(2000);
  const back = async () => { const before = calls.length; await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))); await page.waitForTimeout(1500); return calls.slice(before); };
  return { context, page, calls, back };
}

test('returns to the tab within five minutes of a successful read repeat none of the account read', { timeout: 90000 }, async () => {
  const { context, back } = await open();
  try {
    for (let i = 0; i < 3; i++) assert.deepEqual((await back()).filter(p => !OWN_REFRESH.has(p)), [], `return ${i + 1}`);
  } finally { await context.close(); }
});

test('an older read is refreshed in full on the next return', { timeout: 90000 }, async () => {
  const { context, page, back } = await open();
  try {
    await page.evaluate(() => { window.titanLastAccountRefresh.at -= 6 * 60 * 1000; });
    const calls = await back();
    assert.ok(calls.includes('/rest/v1/profiles'), `profile read again: ${calls.join(', ')}`);
    assert.ok(calls.includes('/rest/v1/rpc/titan_get_progression_snapshot'), 'progression read again');
    assert.deepEqual((await back()).filter(p => !OWN_REFRESH.has(p)), [], 'and the following return reuses it');
  } finally { await context.close(); }
});

test('a failed read leaves no stamp: the next return reads again', { timeout: 90000 }, async () => {
  const { context, page, back } = await open();
  try {
    await page.evaluate(() => { window.titanLastAccountRefresh = null; });
    const calls = await back();
    assert.ok(calls.includes('/rest/v1/profiles'), `profile read again: ${calls.join(', ')}`);
  } finally { await context.close(); }
});
