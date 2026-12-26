// TITAN Shield: decision logic (tools/shield/shield.mjs) and the contracts of its workflows. Local, no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import {
  hmacId, hmacIds, idFingerprint, hmacFingerprint, compareSnapshots, planRetention, planFilesGc, planFiles, fileKey,
  encodeStoragePath, quotaReport, restoreTargetRefusal, renderSummary, compareRights, cronSql,
} from '../tools/shield/shield.mjs';

const KEY = 'k'.repeat(40);
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ids = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => id(from + i));
const state = (extra = {}) => ({ stamp: '2026-12-10T02:17:00Z', tables: { 'auth.users': 100, 'public.profiles': 100, 'public.training_logs': 1000 },
  sums: { 'public.profiles.total_xp': 50000 }, migration_head: '20261122090000', registry: true, ...extra });
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('account fingerprints: keyed, stable, sorted, and the registry fingerprint (sha256 of the id) maps onto them', () => {
  const a = hmacIds([id(2), id(1), id(1), ''], KEY);
  assert.equal(a.length, 2);
  assert.deepEqual(a, [...a].sort());
  assert.ok(a.every((h) => /^[0-9a-f]{64}$/.test(h) && !h.includes('00000000')));
  assert.notEqual(hmacId(id(1), KEY), hmacId(id(1), 'z'.repeat(40)), 'another key gives other fingerprints');
  assert.equal(hmacFingerprint(idFingerprint(id(1).toUpperCase()), KEY), hmacId(id(1), KEY));
  assert.throws(() => hmacIds(['not-a-uuid'], KEY));
  assert.throws(() => hmacId(id(1), 'short'));
});

test('first backup is a baseline, without alert', () => {
  const r = compareSnapshots({ prevIds: null, currIds: hmacIds(ids(1, 10), KEY), prevState: null, currState: state() });
  assert.equal(r.status, 'ok');
  assert.ok(r.baseline);
});

test('RGPD erasures recorded in the registry are explained; any other disappearance raises an alert', () => {
  const prevIds = hmacIds(ids(1, 100), KEY);
  const currIds = hmacIds(ids(4, 100), KEY);
  const fp = (n) => hmacFingerprint(idFingerprint(id(n)), KEY);
  const erasures = [{ hmac: fp(1), via: 'self' }, { hmac: fp(2), via: 'auth_admin' }, { hmac: fp(3), via: 'unmarked' }];
  const r = compareSnapshots({ prevIds, currIds, erasures, prevState: state(), currState: state({ stamp: '2026-12-11T02:17:00Z' }) });
  assert.equal(r.disappeared, 3);
  assert.equal(r.explained, 2);
  assert.equal(r.unexplained, 1);
  assert.equal(r.status, 'alert');
  assert.ok(r.findings.some((f) => f.code === 'ACCOUNTS_VANISHED'));
  const declared = compareSnapshots({ prevIds, currIds, erasures: [...erasures.slice(0, 2), { hmac: fp(3), via: 'unmarked', reason: 'RGPD #12' }],
    prevState: state(), currState: state({ stamp: '2026-12-11T02:17:00Z' }) });
  assert.equal(declared.status, 'ok', 'a deletion with a declared reason is legitimate');
});

test('without the registry, a few daily disappearances pass and a burst raises an alert', () => {
  const prevIds = hmacIds(ids(1, 100), KEY);
  const cs = state({ stamp: '2026-12-11T02:17:00Z', registry: false });
  const few = compareSnapshots({ prevIds, currIds: hmacIds(ids(3, 100), KEY), prevState: state(), currState: cs });
  assert.equal(few.status, 'ok');
  assert.ok(few.findings.some((f) => f.code === 'NO_REGISTRY'));
  const burst = compareSnapshots({ prevIds, currIds: hmacIds(ids(11, 100), KEY), prevState: state(), currState: cs });
  assert.equal(burst.status, 'alert');
  assert.equal(burst.unexplained, 10);
});

test('sharp drops of a core table or of XP raise an alert; a missed day and a migration without backup warn', () => {
  const same = hmacIds(ids(1, 100), KEY);
  const drop = compareSnapshots({ prevIds: same, currIds: same, prevState: state(),
    currState: state({ stamp: '2026-12-11T02:17:00Z', tables: { 'auth.users': 100, 'public.profiles': 100, 'public.training_logs': 600 },
      sums: { 'public.profiles.total_xp': 1000 } }) });
  assert.deepEqual(drop.findings.filter((f) => f.level === 'alert').map((f) => f.code).sort(), ['TABLE_DROP', 'XP_DROP']);
  const late = compareSnapshots({ prevIds: same, currIds: same, prevState: state(), currState: state({ stamp: '2026-12-12T09:00:00Z', migration_head: '20261210090000' }) });
  assert.deepEqual(late.findings.map((f) => f.code).sort(), ['BACKUP_GAP', 'MIGRATION_WITHOUT_BACKUP']);
  assert.equal(late.status, 'warn');
  const covered = compareSnapshots({ prevIds: same, currIds: same, prevState: state(),
    currState: state({ stamp: '2026-12-11T02:17:00Z', migration_head: '20261210090000' }),
    premigration: { head: '20261122090000', stamp: '2026-12-10T15:00:00Z' } });
  assert.equal(covered.status, 'ok', 'a pre-migration backup taken at the old head after the last daily backup covers it');
});

test('retention: 30 days, but the newest seven backups always stay', () => {
  const now = Date.parse('2026-12-31T00:00:00Z');
  const objects = Array.from({ length: 45 }, (_, d) => ({ key: `backups/daily/x-${d}.tar.age`, lastModified: new Date(now - d * 86_400_000).toISOString() }));
  const gone = planRetention(objects, { now, days: 30 });
  assert.equal(gone.length, 13, 'days 32..44 go');
  assert.ok(!gone.includes('backups/daily/x-31.tar.age'));
  const old = Array.from({ length: 5 }, (_, d) => ({ key: `backups/daily/o-${d}.tar.age`, lastModified: '2020-01-01T00:00:00Z' }));
  assert.deepEqual(planRetention(old, { now }), [], 'a wrong clock never empties the bucket');
});

test('file mirror: incremental keys without names, garbage-collected only when no recent manifest names them', () => {
  const o = { bucket_id: 'avatars', id: 'e1d2', name: 'abc/photo à.png', etag: '"x"', size: '12', updated_at: '2026-12-01' };
  assert.match(fileKey(o), /^files\/avatars\/e1d2\/[0-9a-f]{24}\.age$/);
  assert.ok(!fileKey(o).includes('photo'));
  assert.notEqual(fileKey(o), fileKey({ ...o, etag: '"y"' }), 'a changed file gets a new key');
  assert.equal(encodeStoragePath('abc/photo à.png'), 'abc/photo%20%C3%A0.png');
  const plan = planFiles([o, { ...o, id: 'f9' }], [fileKey(o)]);
  assert.equal(plan.missing.length, 1);
  assert.equal(plan.manifest.length, 2);
  const now = Date.parse('2026-12-31T00:00:00Z');
  const recent = new Date(now - 86_400_000).toISOString(), old = '2026-11-01T00:00:00Z';
  const gc = planFilesGc({ now, files: [{ key: 'files/a', lastModified: old }, { key: 'files/b', lastModified: old }, { key: 'files/c', lastModified: recent }],
    manifests: [{ key: 'manifests/new', lastModified: recent, keys: ['files/a'] }, { key: 'manifests/old', lastModified: old, keys: ['files/b'] }] });
  assert.deepEqual(gc.deleteFiles, ['files/b'], 'kept: referenced (a) and too recent (c)');
  assert.deepEqual(gc.deleteManifests, ['manifests/old']);
  assert.deepEqual(planFilesGc({ now, files: [{ key: 'files/a', lastModified: old }], manifests: [] }).deleteFiles, []);
});

test('quotas: warns at 80 % of a free tier and when Shield alone would take over 40 % of the Supabase egress', () => {
  const small = quotaReport({ dbBytes: 50e6, storageBytes: 10e6, egressPerRunBytes: 5e6, r2Bytes: 1e9, classAPerRun: 20 }, {});
  assert.equal(small.findings.length, 0);
  const big = quotaReport({ dbBytes: 450 * 1024 ** 2, storageBytes: 0, egressPerRunBytes: 100 * 1024 ** 2, r2Bytes: 0, classAPerRun: 20 }, {});
  assert.deepEqual(big.findings.map((f) => f.message.split(' :')[0]), ['Base Supabase', 'Sortie Supabase due à Shield (estimation mensuelle)']);
});

test('restores never target production, nor any Supabase-hosted database unless a non-production project is named', () => {
  for (const url of ['postgresql://postgres.oubmftfufwwzwpgvrcag:pw@aws-0-eu-west-1.pooler.supabase.com:5432/postgres',
    'postgres://postgres:pw@db.oubmftfufwwzwpgvrcag.supabase.co:5432/postgres',
    'postgresql://titan_shield.oubmftfufwwzwpgvrcag:pw@aws-1-eu-west-1.pooler.supabase.com:6543/postgres']) {
    assert.ok(restoreTargetRefusal(url, {}), url);
    assert.ok(restoreTargetRefusal(url, { SHIELD_ALLOW_SUPABASE_TARGET: 'oubmftfufwwzwpgvrcag' }), 'production can never be allowed');
  }
  const rescue = 'postgresql://postgres.abcdefghijklmnopqrst:pw@aws-0-eu-west-1.pooler.supabase.com:5432/postgres';
  assert.ok(restoreTargetRefusal(rescue, {}));
  assert.equal(restoreTargetRefusal(rescue, { SHIELD_ALLOW_SUPABASE_TARGET: 'abcdefghijklmnopqrst' }), null);
  assert.equal(restoreTargetRefusal('postgresql://postgres:pw@127.0.0.1:5432/scratch', {}), null);
});

test('the public summary holds no identifier and no total of users', () => {
  const md = renderSummary({ kind: 'daily', status: 'alert', backup: { key: 'backups/daily/x.tar.age', bytes: 2e6 },
    compare: { baseline: false, disappeared: 2, unexplained: 1, findings: [{ level: 'alert', code: 'ACCOUNTS_VANISHED', message: '1 compte(s)' }] },
    quota: quotaReport({ dbBytes: 1e6, storageBytes: 0, egressPerRunBytes: 1e6, r2Bytes: 0, classAPerRun: 1 }, {}) });
  assert.match(md, /ACCOUNTS_VANISHED/);
  assert.doesNotMatch(md, /[0-9a-f]{8}-[0-9a-f]{4}-/);
  assert.doesNotMatch(md, /auth\.users/);
});

test('backup workflow: daily schedule, pre-migration trigger, minimal permissions, secrets only from GitHub secrets', () => {
  const wf = read('.github/workflows/shield-backup.yml');
  assert.match(wf, /schedule:\s*\n\s*- cron: "\d+ \d+ \* \* \*"/);
  assert.match(wf, /push:\s*\n\s*branches: \[main\]\s*\n\s*paths:\s*\n\s*- "supabase\/migrations\/\*\*"/);
  assert.match(wf, /workflow_dispatch:/);
  assert.match(wf, /permissions:\s*\n\s*contents: read\s*\n\s*issues: write\s*\n/);
  assert.doesNotMatch(wf, /pull_request/, 'no run from a fork pull request');
  assert.doesNotMatch(wf, /upload-artifact/, 'nothing of the data is published as an artifact');
  assert.match(wf, /postgres:17\.6-bookworm@sha256:[a-f0-9]{64}/, 'verification on the production version, pinned');
  for (const s of ['SHIELD_DB_URL', 'SHIELD_AGE_RECIPIENTS', 'SHIELD_ID_HMAC_KEY', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY']) {
    assert.match(wf, new RegExp(`${s}: \\$\\{\\{ secrets\\.${s} \\}\\}`));
  }
  assert.doesNotMatch(wf, /SHIELD_AGE_IDENTITY/, 'the backup job never holds the private key');
  assert.doesNotMatch(wf, /claude|anthropic|openai/i, 'no AI service, no token consumption');
});

test('restore drill workflow: monthly, isolated (no production URL), private key from a protected environment', () => {
  const wf = read('.github/workflows/shield-restore-drill.yml');
  assert.match(wf, /cron: "\d+ \d+ \d+ \* \*"/);
  assert.match(wf, /environment: titan-shield-restore/);
  assert.doesNotMatch(wf, /SHIELD_DB_URL/, 'the drill cannot reach production');
  assert.doesNotMatch(wf, /upload-artifact/);
});

test('scripts: EU endpoint enforced, read-only access to production, no data printed', () => {
  const backup = read('tools/shield/backup.sh');
  assert.match(backup, /\.eu\.r2\.cloudflarestorage\.com/);
  assert.match(backup, /set -euo pipefail/);
  assert.doesNotMatch(backup, /set -x/);
  assert.doesNotMatch(backup, /psql "\$SHIELD_DB_URL"[^\n]*-c /, 'production receives no ad-hoc statement');
  assert.match(read('tools/shield/prod-usage.sql'), /read only;[\s\S]*rollback;/);
  assert.match(read('tools/shield/restore.sh'), /check-target/);
  const guard = read('supabase/migrations/20261226060200_shield_guard.sql');
  assert.match(guard, /NOT APPLIED/);
  assert.doesNotMatch(guard, /^\s*(begin|commit)\s*;/im, 'the caller owns the transaction');
});

// ---- Mission R6 (26/12/2026): what audit 05 (F6, F7) asked before Shield may reach main ----
const script = (name) => new URL(`../tools/shield/${name}`, import.meta.url).pathname;
const run = (name, args, env) => spawnSync('bash', [script(name), ...args], { encoding: 'utf8', env: { PATH: process.env.PATH, ...env } });
const runAsync = (name, env) => new Promise((resolve) => {
  const child = spawn('bash', [script(name)], { env: { PATH: process.env.PATH, ...env } });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  child.on('close', (status) => resolve({ status, out }));
});
const SECRETS = { SHIELD_DB_URL: 'x', SHIELD_AGE_RECIPIENTS: 'x', SHIELD_ID_HMAC_KEY: 'x', R2_ACCOUNT_ID: 'x', R2_ACCESS_KEY_ID: 'x', R2_SECRET_ACCESS_KEY: 'x', R2_BUCKET: 'x' };

test('no secret yet: the nightly run stops without error, without a ticket, and says why', () => {
  const out = `${mkdtempSync(`${tmpdir()}/shield-`)}/out`;
  const ready = (what, env) => {
    writeFileSync(out, '');
    const r = run('ready.sh', [what], { ...env, GITHUB_OUTPUT: out });
    return { ...r, answer: readFileSync(out, 'utf8').trim() };
  };
  const none = ready('backup', {});
  assert.equal(none.status, 0, none.stderr);
  assert.match(none.stdout, /::notice::/);
  assert.doesNotMatch(none.stdout, /::(error|warning)::/);
  assert.equal(none.answer, 'ready=false');

  // Half a set-up is worth seeing, still not a failed night: the missing names are given, never a value.
  const { R2_BUCKET, SHIELD_DB_URL, ...rest } = SECRETS;
  const half = ready('backup', { ...rest, SHIELD_ID_HMAC_KEY: 'valeur-secrete' });
  assert.equal(half.status, 0);
  assert.match(half.stdout, /::warning::[^\n]*SHIELD_DB_URL[^\n]*R2_BUCKET/);
  assert.doesNotMatch(half.stdout, /valeur-secrete/);
  assert.equal(half.answer, 'ready=false');

  assert.equal(ready('backup', SECRETS).answer, 'ready=true');
  assert.equal(ready('drill', SECRETS).answer, 'ready=false', 'the drill also needs the private key');

  for (const wf of ['shield-backup.yml', 'shield-restore-drill.yml'].map((f) => read(`.github/workflows/${f}`))) {
    const steps = wf.slice(wf.indexOf('    steps:')).split(/\n(?=      - )/).slice(1);
    assert.equal(steps.findIndex((x) => /id: ready/.test(x)), 1, 'asked right after the checkout');
    for (const step of steps.slice(2)) assert.match(step, /if: [^\n]*steps\.ready\.outputs\.ready [!=]= '(true|false)'/, step.split('\n')[0]);
    assert.match(steps.at(-1), /ready != 'false' && /, 'no alert for an absent set-up');
  }
});

test('a success calls the outside watch: its silence is what tells that a backup is missing', async () => {
  const hits = [];
  const server = createServer((req, res) => { hits.push(req.url); res.end('ok'); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/ping/cle-privee`;
  try {
    const done = await runAsync('heartbeat.sh', { SHIELD_HEARTBEAT_URL: url, SHIELD_TEST_MODE: '1' });
    assert.equal(done.status, 0, done.out);
    assert.deepEqual(hits, ['/ping/cle-privee']);
    assert.doesNotMatch(done.out, /cle-privee/, 'the address is a secret: it is never printed');
    assert.equal((await runAsync('heartbeat.sh', { SHIELD_HEARTBEAT_URL: url })).status, 0);
    assert.equal(hits.length, 1, 'only https outside the bench');
  } finally { server.close(); }
  const off = await runAsync('heartbeat.sh', {});
  assert.equal(off.status, 0);
  assert.match(off.out, /::notice::[^\n]*SHIELD_HEARTBEAT_URL/);
  const dead = await runAsync('heartbeat.sh', { SHIELD_HEARTBEAT_URL: 'http://127.0.0.1:9/cle-privee', SHIELD_TEST_MODE: '1' });
  assert.equal(dead.status, 0, 'the backup exists: an unreachable watch does not fail the run');
  assert.match(dead.out, /::warning::/);
  assert.doesNotMatch(dead.out, /cle-privee/);
  const step = read('.github/workflows/shield-backup.yml').split(/\n(?=      - )/).find((x) => /heartbeat\.sh/.test(x));
  assert.match(step, /if: \$\{\{ steps\.ready\.outputs\.ready == 'true' && steps\.backup\.outcome == 'success' \}\}/);
  assert.match(step, /SHIELD_HEARTBEAT_URL: \$\{\{ secrets\.SHIELD_HEARTBEAT_URL \}\}/);
});

test('the copy of the deleted accounts is left out, the scheduled tasks are kept apart', () => {
  const usage = read('tools/shield/prod-usage.sql');
  assert.equal([...usage.matchAll(/not like 'titan\\_backup\\_%'/g)].length, 2, 'neither dumped nor counted');
  assert.match(usage, /cron\.job/);
  assert.match(read('tools/shield/backup.sh'), /cron-jobs\.json/);
  const sql = cronSql([
    { jobname: "l'essai", schedule: '37 4 * * *', command: "delete from x where y < now() - interval '45 days'", active: true },
    { jobname: 'pause', schedule: '0 * * * *', command: 'select 1', active: false },
  ]);
  assert.ok(sql.includes("select cron.schedule('l''essai', '37 4 * * *', 'delete from x where y < now() - interval ''45 days''');"), sql);
  assert.match(sql, /cron\.schedule\('pause'[^\n]*\n[^\n]*cron\.alter_job\([^\n]*active := false/, 'a stopped task comes back stopped');
});

test('rights are part of a restore: a copy more open than production is named', () => {
  const source = ['function authenticated public.a()', 'rls public.t', 'policy public.t p r {authenticated} 0a', 'table authenticated SELECT public.t'];
  assert.deepEqual(compareRights(source, [...source].reverse()), { opened: [], closed: [] });
  assert.deepEqual(compareRights(source, [...source, 'function anon public.a()']), { opened: ['function anon public.a()'], closed: [] });
  assert.deepEqual(compareRights(source, source.filter((l) => !l.startsWith('rls'))).opened, ['rls public.t'], 'a table that lost its row security');
  assert.deepEqual(compareRights(source, source.map((l) => l.replace(' 0a', ' 0b'))).opened, ['policy public.t p r {authenticated} 0b'], 'a policy that no longer says the same');
  assert.deepEqual(compareRights(source, source.slice(1)), { opened: [], closed: ['function authenticated public.a()'] });
  for (const f of ['backup.sh', 'restore.sh']) {
    const lines = read(`tools/shield/${f}`).split('\n').filter((l) => /pg_(dump|restore) /.test(l) && !l.trim().startsWith('#'));
    assert.ok(lines.length);
    for (const l of lines) assert.doesNotMatch(l, /--no-acl|--no-privileges|\s-x\s/, `${f} drops the rights`);
  }
});

test('the manual script keeps the rights, names its schemas, encrypts, and never leaves a readable copy', () => {
  const code = read('tools/supabase-backup.ps1').replace(/<#[\s\S]*?#>/g, '').split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
  assert.doesNotMatch(code, /--no-privileges|--no-acl/);
  for (const s of ['public', 'private', 'auth', 'storage', 'supabase_migrations']) assert.match(code, new RegExp(`['"]${s}['"]`));
  for (const t of ['auth.sessions', 'auth.refresh_tokens', 'auth.one_time_tokens']) assert.ok(code.includes(`'${t}'`), t);
  assert.match(code, /--exclude-table-data=/);
  assert.match(code, /\bage\b/);
  assert.match(code, /finally\s*\{[\s\S]*Remove-Item/, 'the readable file goes, even after an error');
  assert.match(code, /rights\.sql/, 'the rights are compared after a restore');
});
