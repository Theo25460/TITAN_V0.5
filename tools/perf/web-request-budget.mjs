#!/usr/bin/env node
// D1 — reproducible web request budget. Serves the built site (dist/, run `pnpm run build` first) on 127.0.0.1, signs a synthetic
// account in, answers every Supabase call locally (nothing reaches the production project) and counts, per page:
//   - the Supabase requests of a cold load (empty context: no catalogue copy, no HTTP cache), split by endpoint;
//   - the requests caused by returns to the tab (a `visibilitychange` to visible, which makes supabase-js emit SIGNED_IN);
//   - load timings (DOMContentLoaded, load) and the bytes the local server sent.
// Usage: node tools/perf/web-request-budget.mjs [--reps 10] [--pages aujourdhui,journal] [--returns 3] [--out file.json]
// The numbers are lab numbers on this machine (no network latency): they compare two commits, they are not field data.
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { HORS_LIGNE } from "../lib/hors-ligne.mjs";

const ROOT = new URL('../..', import.meta.url).pathname;
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const REPS = Number(arg('reps', 10));
const RETURNS = Number(arg('returns', 3));
const PAGES = String(arg('pages', 'aujourdhui,journal,stats,training,profile,social')).split(',');
const OUT = arg('out', null);
const HOST = 'oubmftfufwwzwpgvrcag.supabase.co';
const OWNER = '00000000-0000-4000-8000-00000000d101';
// The production flag set read on 08/12/2026 (public, account-independent): the pages run with the screens users actually get.
const FLAGS = Object.fromEntries(['auth.google', 'screens.live', 'screens.buddy', 'screens.clubs', 'screens.duels', 'screens.cordee', 'screens.digest', 'screens.garmin', 'screens.routes', 'screens.intents', 'screens.ranking', 'screens.seasons', 'screens.factions', 'screens.pantheon', 'screens.worldgoal', 'screens.coachtools', 'screens.gpxterrain', 'screens.activityhub', 'screens.coachexport', 'screens.commonquest', 'screens.friendlinks', 'screens.coachanalysis', 'screens.coachcalendar', 'screens.consultations', 'screens.coachworkspace'].map(k => [k, true]));

const free = () => new Promise(resolve => { const s = createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => resolve(p)); }); });
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.ceil(p / 100 * s.length) - 1)] : null; };
const median = xs => pct(xs, 50);

async function measure(browser, base, page) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const now = Math.floor(Date.now() / 1000);
  const user = { id: OWNER, email: 'd1-bench@example.test', aud: 'authenticated', app_metadata: {}, user_metadata: {} };
  const token = [Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url'), Buffer.from(JSON.stringify({ sub: OWNER, aud: 'authenticated', role: 'authenticated', iat: now, exp: now + 3600 })).toString('base64url'), 'synthetic'].join('.');
  await context.addInitScript(session => {
    if (!localStorage.getItem('titan_supabase_auth_v1')) localStorage.setItem('titan_supabase_auth_v1', JSON.stringify(session));
    localStorage.setItem('titan_first_run_guide_v2', 'seen-by-test');
    localStorage.setItem('titan_ga4_consent_v1', 'denied');
  }, { access_token: token, refresh_token: 'synthetic-refresh', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, user });
  const profile = { id: OWNER, username: 'Athlète synthétique', friend_code: 'TN-D1', xp: 7, credits: 5, level: 1, state_version: 1, game_state: { user: { id: OWNER, onboardedAt: '2026-10-01', onboardingComplete: true }, history: [] } };
  let phase = 'load';
  const calls = { load: [], returns: [] };
  let localBytes = 0;
  await context.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    try {
      if (url.hostname === HOST) {
        if (req.method() !== 'OPTIONS') calls[phase].push(`${req.method()} ${url.pathname}`);
        const reply = body => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'content-range': '0-0/0' }, body: JSON.stringify(body) });
        if (url.pathname === '/auth/v1/user') return reply(user);
        if (url.pathname === '/auth/v1/token') return reply({ access_token: token, refresh_token: 'synthetic-refresh', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, user });
        if (url.pathname === '/rest/v1/profiles') return reply(profile);
        if (url.pathname === '/rest/v1/rpc/titan_get_progression_snapshot') return reply([{ server_user_id: OWNER, xp: 7, credits: 5, level: 1, checked_at: new Date().toISOString() }]);
        if (url.pathname === '/rest/v1/rpc/titan_feature_flags_v1') return reply({ flags: FLAGS, version: 1 });
        if (url.pathname.startsWith('/rest/v1/rpc/')) return route.fulfill({ status: 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ code: 'PGRST202', message: 'synthetic' }) });
        return reply([]);
      }
      if (url.hostname !== '127.0.0.1') return route.abort('internetdisconnected');
      const response = await route.fetch();
      const body = await response.body();
      localBytes += body.length;
      return route.fulfill({ response, body });
    } catch { /* the page navigated or closed */ }
  });
  const p = await context.newPage();
  const t0 = Date.now();
  await p.goto(`${base}/${page}`, { waitUntil: 'load', timeout: 30000 });
  await p.waitForFunction(owner => window.state?.user?.id === owner, OWNER, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(2500); // the page's own follow-up reads settle
  const timing = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return { dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) }; });
  const wall = Date.now() - t0;
  phase = 'returns';
  for (let i = 0; i < RETURNS; i++) {
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange', { bubbles: true })));
    await p.waitForTimeout(1500);
  }
  await context.close();
  return { loadCalls: calls.load, returnCalls: calls.returns, timing, wall, localBytes };
}

const port = await free();
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['tools/serve-public.mjs', String(port)], { cwd: ROOT, stdio: 'ignore' });
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not ready */ } await new Promise(r => setTimeout(r, 100)); }
  const browser = await chromium.launch({ args: HORS_LIGNE, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  const result = { tool: 'tools/perf/web-request-budget.mjs', sha: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT }).toString().trim(), date: new Date().toISOString(), chromium: browser.version(), viewport: '390x844', network: 'local loopback, no throttling', state: 'cold context per repetition (no HTTP cache, no localStorage catalogue)', reps: REPS, returns: RETURNS, pages: {} };
  for (const page of PAGES) {
    const runs = [];
    for (let r = 0; r < REPS; r++) runs.push(await measure(browser, base, page));
    const count = list => list.reduce((m, k) => (m[k] = (m[k] || 0) + 1, m), {});
    result.pages[page] = {
      loadRequests: { median: median(runs.map(r => r.loadCalls.length)), p95: pct(runs.map(r => r.loadCalls.length), 95), byEndpoint: count(runs[0].loadCalls) },
      requestsPerReturn: { median: median(runs.map(r => r.returnCalls.length / RETURNS)), p95: pct(runs.map(r => r.returnCalls.length / RETURNS), 95), byEndpoint: count(runs[0].returnCalls) },
      dclMs: { median: median(runs.map(r => r.timing.dcl)), p95: pct(runs.map(r => r.timing.dcl), 95) },
      loadMs: { median: median(runs.map(r => r.timing.load)), p95: pct(runs.map(r => r.timing.load), 95) },
      localKB: median(runs.map(r => Math.round(r.localBytes / 1024))),
    };
    console.log(page, JSON.stringify({ load: result.pages[page].loadRequests.median, perReturn: result.pages[page].requestsPerReturn.median, dcl: result.pages[page].dclMs.median }));
  }
  await browser.close();
  if (OUT) writeFileSync(OUT, JSON.stringify(result, null, 2));
  else console.log(JSON.stringify(result, null, 2));
} finally {
  server.kill();
}
