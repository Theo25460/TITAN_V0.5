// TITAN Shield: decision logic (tools/shield/shield.mjs) and the contracts of its workflows. Local, no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  hmacId, hmacIds, idFingerprint, hmacFingerprint, compareSnapshots, planRetention, planFilesGc, planFiles, fileKey,
  encodeStoragePath, quotaReport, restoreTargetRefusal, renderSummary,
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
  const guard = read('supabase/proposed/20261210090000_shield_guard.sql');
  assert.match(guard, /PROPOSED, NOT APPLIED/);
  assert.doesNotMatch(guard, /^\s*(begin|commit)\s*;/im, 'the caller owns the transaction');
});
