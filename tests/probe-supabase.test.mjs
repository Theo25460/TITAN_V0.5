// The production probe (tools/probe-supabase.mjs, step of probe-prod.yml) against a local server: it used to print empty values and
// succeed when Supabase answered « Project paused » (audit 05, F3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const KEY = ['eyJhbGciOiJIUzI1NiJ9', 'eyJyb2xlIjoiYW5vbiJ9', 'signature'].join('.');
const SETTINGS = { external: { google: true, email: true, apple: false }, disable_signup: false, mailer_autoconfirm: false };
const now = () => new Date().toISOString();

async function probe({ config = `window.X = '${KEY}';`, settings = [200, SETTINGS], health = [404, { code: 'PGRST202' }] } = {}) {
  const seen = [];
  const server = createServer((req, res) => {
    seen.push(`${req.url} ${req.headers.apikey ?? '-'}`);
    const send = ([status, body]) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };
    if (req.url === '/js/config.js') return send([200, config]);
    if (req.url === '/auth/v1/settings') return send(settings);
    if (req.url === '/rest/v1/rpc/titan_health_v1') return send(health);
    return send([500, 'unexpected']);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const child = spawn(process.execPath, [new URL('../tools/probe-supabase.mjs', import.meta.url).pathname], { env: { PATH: process.env.PATH, PROBE_SITE: base, PROBE_SUPABASE: base } });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  const status = await new Promise((r) => child.on('close', r));
  server.close();
  return { status, out, seen };
}

test('a healthy project passes, before and after the hourly summary is installed', async () => {
  const before = await probe();
  assert.equal(before.status, 0, before.out);
  assert.match(before.out, /google/);
  assert.match(before.out, /pas encore installé/);
  assert.ok(before.seen.includes(`/auth/v1/settings ${KEY}`));
  assert.doesNotMatch(before.out, /eyJ/, 'the key is not printed');
  const after = await probe({ health: [200, { version: 1, state: 'ok', problems: [], computedAt: now() }] });
  assert.equal(after.status, 0, after.out);
});

test('a paused project, an answer without « external » or no answer at all fails the probe', async () => {
  for (const settings of [[200, { code: 540, message: 'Project paused' }], [540, 'Project paused'], [200, '<html>'], [200, 'null'], [503, SETTINGS]]) {
    const r = await probe({ settings });
    assert.equal(r.status, 1, JSON.stringify(settings) + r.out);
    assert.match(r.out, /ÉCHEC/);
  }
});

test('sign-ups closed, or no public key on the site: said, and failed', async () => {
  assert.equal((await probe({ settings: [200, { ...SETTINGS, disable_signup: true }] })).status, 1);
  const r = await probe({ config: 'window.X = 1;' });
  assert.equal(r.status, 1, 'nothing could be checked: that is not a success');
  assert.match((await probe({ config: "window.X = 'sb_publishable_abcdefghijklmnop1234';" })).out, /google/, 'the new format of public key is read too');
});

test('an abnormal or old hourly summary fails the probe and names the cause in plain words', async () => {
  const r = await probe({ health: [200, { version: 1, state: 'alert', problems: ['confirmations_stopped', 'jobs_failed', 'purchases_waiting', 'capacity', 'totals_late'], computedAt: now() }] });
  assert.equal(r.status, 1);
  assert.match(r.out, /personne ne confirme/);
  assert.match(r.out, /tâche planifiée/);
  assert.match(r.out, /un achat .* attend depuis plus de deux heures/, 'F1: a purchase left behind');
  assert.match(r.out, /la base a passé un seuil/, 'F4: the room of the database');
  assert.match(r.out, /les totaux communs .* ne sont plus recalculés/, 'F4: the shared totals');
  assert.equal((await probe({ health: [200, { version: 1, state: 'ok', problems: [], computedAt: new Date(Date.now() - 4 * 36e5).toISOString() }] })).status, 1, 'too old, whatever it says');
  assert.equal((await probe({ health: [500, { code: 'XX000' }] })).status, 1);
});

test('the workflow runs it, and no longer reads the answer by hand', () => {
  const wf = readFileSync(new URL('../.github/workflows/probe-prod.yml', import.meta.url), 'utf8');
  assert.match(wf, /run: node tools\/probe-supabase\.mjs/);
  assert.doesNotMatch(wf, /d\.get\('external'/);
});
