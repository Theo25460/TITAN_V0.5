import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanHistory } from '../tools/lib/history-scan.mjs';

const CLI = new URL('../tools/scan-git-history.mjs', import.meta.url).pathname;
// Assembled at runtime so no secret-shaped literal exists in this file.
const FAKE = ['sb', 'secret', 'Zq8'.repeat(10)].join('_');
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.email=t@example.test', '-c', 'user.name=t', ...args], { cwd, stdio: 'pipe' });
const repo = () => { const d = mkdtempSync(join(tmpdir(), 'titan-hist-')); git(d, 'init', '-q'); return d; };
const commit = (d, msg) => { git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', msg); };
const scan = (d) => spawnSync(process.execPath, [CLI, d], { encoding: 'utf8' });

test('history scan: a secret removed from the tree is still found, with its commit, never its value', () => {
  const d = repo();
  try {
    writeFileSync(join(d, 'config.js'), `const key = "${FAKE}";\n`);
    commit(d, 'add key');
    writeFileSync(join(d, 'config.js'), 'const key = process.env.KEY;\n');
    commit(d, 'remove key');
    const r = scan(d);
    assert.equal(r.status, 1);
    assert.match(r.stdout, /LEAK\s+config\.js:1 \(Supabase secret key\) first seen in commit [0-9a-f]{7,}/);
    assert.ok(!(r.stdout + r.stderr).includes(FAKE), 'the value is never printed');
    assert.ok(!(r.stdout + r.stderr).includes(FAKE.slice(0, 25)), 'no part of the value is printed');
    assert.match(r.stderr, /docs\/SECRETS_ROTATION_PLAN\.md/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('history scan: a clean history passes; a secret quoted only in docs/ or tests/ is reported, not failed', () => {
  const d = repo();
  try {
    writeFileSync(join(d, 'app.js'), 'export const ok = 1;\n');
    commit(d, 'clean');
    let r = scan(d);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /History scan OK/);
    mkdirSync(join(d, 'docs'));
    writeFileSync(join(d, 'docs', 'example.md'), `Example: ${FAKE}\n`);
    commit(d, 'doc example');
    r = scan(d);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /quote\s+docs\/example\.md:1/);
    assert.ok(!r.stdout.includes(FAKE));
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('history scan: fails closed outside a git repository', () => {
  const d = mkdtempSync(join(tmpdir(), 'titan-nohist-'));
  try {
    const r = scan(d);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /Cannot scan the git history/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('history scan: a secret on another branch or a deleted file is still found', () => {
  const d = repo();
  try {
    writeFileSync(join(d, 'a.txt'), 'x\n');
    commit(d, 'base');
    git(d, 'checkout', '-q', '-b', 'side');
    writeFileSync(join(d, 'leak.env'), `SUPABASE_SECRET_KEY=${FAKE}\n`);
    commit(d, 'leak on side branch');
    git(d, 'checkout', '-q', '-');
    const r = scan(d);
    assert.equal(r.status, 1);
    assert.match(r.stdout, /LEAK\s+leak\.env:1/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('history scan: identical content under several paths is found under all of them, and the FIRST commit is reported', () => {
  const d = repo();
  try {
    writeFileSync(join(d, 'config.js'), `const key = "${FAKE}";\n`);
    commit(d, 'first leak');
    const first = git(d, 'rev-parse', '--short', 'HEAD').toString().trim();
    // Same bytes, new path inside tests/, original removed: rev-list --objects alone would keep only the tests/ path.
    mkdirSync(join(d, 'tests'));
    writeFileSync(join(d, 'tests', 'fixture.js'), `const key = "${FAKE}";\n`);
    git(d, 'rm', '-q', 'config.js');
    commit(d, 'move to tests');
    // Re-added later: the report must still point at the first appearance.
    writeFileSync(join(d, 'again.js'), `const key = "${FAKE}";\n`);
    commit(d, 're-add');
    const r = scan(d);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /LEAK[^\n]*config\.js/, 'the original path is reported');
    assert.match(r.stdout, /LEAK[^\n]*tests\/fixture\.js/, 'the renamed path is reported too');
    assert.ok(r.stdout.includes(`first seen in commit ${first}`), `first commit ${first} expected: ${r.stdout}`);
    assert.ok(!r.stdout.includes(FAKE));
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('history scan: a shallow clone is refused, not reported as clean', () => {
  const d = repo();
  const c = join(mkdtempSync(join(tmpdir(), 'titan-shallow-')), 'clone');
  try {
    writeFileSync(join(d, 'a.txt'), '1\n'); commit(d, 'one');
    writeFileSync(join(d, 'a.txt'), '2\n'); commit(d, 'two');
    execFileSync('git', ['clone', '-q', '--depth', '1', `file://${d}`, c], { stdio: 'pipe' });
    const r = scan(c);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /shallow clone/);
  } finally { rmSync(d, { recursive: true, force: true }); rmSync(join(c, '..'), { recursive: true, force: true }); }
});

test('history scan: a large binary file is passed over like a small one, a large text file is still refused', () => {
  const d = repo();
  try {
    // A 3D model of an extension the scan does not list: its header holds zero bytes, as every binary glTF does.
    const model = Buffer.alloc(6 * 1024 * 1024, 0x41);
    Buffer.from('glTF\x02\x00\x00\x00', 'latin1').copy(model);
    writeFileSync(join(d, 'model.glb'), model);
    writeFileSync(join(d, 'config.js'), `const key = "${FAKE}";\n`);
    commit(d, 'large model');
    let r = scan(d);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /LEAK\s+config\.js:1/, 'the other files are still scanned');
    // The extension proves nothing: the same name with text inside is not passed over.
    writeFileSync(join(d, 'model.glb'), `${FAKE}\n`.padEnd(6 * 1024 * 1024, 'a'));
    commit(d, 'large text');
    r = scan(d);
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stderr, /1 text file version\(s\) larger than 5 MB were not scanned: model\.glb/);
    assert.ok(!(r.stdout + r.stderr).includes(FAKE));
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('history scan: a reviewed non-secret is acknowledged by its exact content, any other content of the file still fails', () => {
  const d = repo();
  try {
    writeFileSync(join(d, 'config.js'), `const key = "${FAKE}";\n`);
    commit(d, 'add key');
    const blob = execFileSync('git', ['hash-object', 'config.js'], { cwd: d }).toString().trim().slice(0, 10);
    mkdirSync(join(d, 'tools'), { recursive: true });
    writeFileSync(join(d, 'tools', 'history-scan-known.json'), JSON.stringify({ known: [{ blob, reason: 'reviewed: test fixture' }] }));
    commit(d, 'acknowledge');
    const ok = scan(d);
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
    assert.match(ok.stdout, /known\s+config\.js:1/);
    // The same file with a different (real-looking) secret is a new content: not covered by the entry.
    writeFileSync(join(d, 'config.js'), `const key = "${FAKE.replace('Zq8', 'Yt4')}";\n`);
    commit(d, 'another key');
    const bad = scan(d);
    assert.equal(bad.status, 1);
    // An entry without a reason is ignored.
    writeFileSync(join(d, 'tools', 'history-scan-known.json'), JSON.stringify({ known: [{ blob }] }));
    commit(d, 'entry without reason');
    assert.equal(scan(d).status, 1);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('history scan: a history larger than one read is scanned in batches, and every file version is still judged', () => {
  const d = repo();
  try {
    const files = 12;
    for (let i = 0; i < files; i += 1) {
      const leak = i % 5 === 1; // files 1, 6 and 11
      writeFileSync(join(d, `f${i}.js`), `// ${i} ${'x'.repeat(400)}\n${leak ? `const key = "${FAKE}";\n` : ''}`);
    }
    commit(d, 'twelve files');
    const whole = scanHistory(d);
    assert.equal(whole.batches, 1);
    assert.equal(whole.scannedBlobs, files);
    const kept = (r) => r.findings.map((f) => `${f.paths[0]}:${f.line}`).sort();
    assert.deepEqual(kept(whole), ['f1.js:2', 'f11.js:2', 'f6.js:2']);
    for (const batchBytes of [1, 900, 2000]) {
      const split = scanHistory(d, { batchBytes });
      assert.ok(split.batches > 1, `${batchBytes} bytes gives several batches`);
      assert.equal(split.scannedBlobs, files, `${batchBytes} bytes: no version is skipped`);
      assert.deepEqual(kept(split), kept(whole));
    }
  } finally { rmSync(d, { recursive: true, force: true }); }
});
