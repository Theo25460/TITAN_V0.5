import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { fichiersDe, repartir } from '../tools/run-tests.mjs';

const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
const job = (name) => {
  const start = ci.indexOf(`\n  ${name}:`);
  assert.ok(start >= 0, `job ${name} exists`);
  const rest = ci.slice(start + 1);
  const next = rest.slice(1).search(/\n  [a-z][a-z0-9_-]*:\n/);
  return next < 0 ? rest : rest.slice(0, next + 1);
};

test('every delivered browser suite is included once in the CI command',()=>{
 // pnpm run test:e2e names no file: the lots of the ci.yml matrix, together, must be the folder, read here without the tool's own search.
 const command=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).scripts['test:e2e'];
 assert.match(command,/ && node tools\/run-tests\.mjs parcours$/,'the CI adds --lot at the end of this command');
 assert.match(job('e2e'),/run: pnpm run test:e2e --lot \$\{\{ matrix\.lot \}\}\/\$\{\{ strategy\.job-total \}\} /);
 const lots=/^\s+lot: \[([\d, ]+)\]$/m.exec(job('e2e'))[1].split(',').map(Number);
 assert.deepEqual(lots,lots.map((_,i)=>i+1),'lots 1 to n, none missing');
 const durees=JSON.parse(readFileSync(new URL('../tools/parcours-durees.json',import.meta.url),'utf8'));
 const registered=repartir(fichiersDe('parcours'),durees,lots.length).flat();
 const delivered=readdirSync(new URL('./e2e/',import.meta.url)).filter(name=>name.endsWith('.e2e.mjs')).map(name=>'tests/e2e/'+name);
 assert.deepEqual(registered.slice().sort(),delivered.sort(),'no delivered suite may silently be absent or duplicated');
});

test('a download of the repository that freezes is given up in time for the checkout step to try again', () => {
  // On 29 December 2026 two froze within forty minutes, one for 5 minutes and one for 25, until their job was cut. Git waits for ever by default.
  const dossier = new URL('../.github/workflows/', import.meta.url);
  const demandes = readdirSync(dossier).filter((f) => f.endsWith('.yml')).map((f) => [f, readFileSync(new URL(f, dossier), 'utf8')])
    .filter(([, texte]) => /^  pull_request:/m.test(texte) && texte.includes('actions/checkout@'));
  assert.ok(demandes.length >= 5);
  for (const [f, texte] of demandes) {
    const env = /\nenv:\n((?:  .*\n)+)/.exec(texte)?.[1] ?? '';
    // Below one byte per second, nothing arrives at all: a slow but living download is never cut.
    assert.match(env, /^  GIT_HTTP_LOW_SPEED_LIMIT: "1"$/m, f);
    const wait = Number(/^  GIT_HTTP_LOW_SPEED_TIME: "(\d+)"$/m.exec(env)?.[1]);
    const court = Math.min(...[...texte.matchAll(/timeout-minutes: (\d+)/g)].map((m) => Number(m[1])));
    assert.ok(wait >= 30 && wait * 3 < court * 60, `${f}: three tries of ${wait} s fit in ${court} minutes`);
  }
});

test('a check that runs in a container has git before it downloads the repository', () => {
  // Without git the checkout step asks GitHub for an archive, where the limits above mean nothing: on 29 December 2026 it froze for 10 minutes.
  const dossier = new URL('../.github/workflows/', import.meta.url);
  const enConteneur = readdirSync(dossier).filter((f) => f.endsWith('.yml')).flatMap((f) => {
    const texte = readFileSync(new URL(f, dossier), 'utf8');
    return texte.slice(texte.indexOf('\njobs:\n')).split(/\n(?=  [\w-]+:\n)/).filter((job) => /^    container:/m.test(job)).map((job) => [f, job]);
  });
  assert.ok(enConteneur.length >= 3);
  for (const [f, job] of enConteneur) {
    const avant = job.slice(0, job.indexOf('actions/checkout@'));
    assert.match(avant, /apt-get install [^\n]*\bgit ca-certificates\b/, `${f}: ${/name: (.*)/.exec(job)?.[1]}`);
  }
});

test('one final job gives the verdict of the browser suite, under the name GitHub is told to require', () => {
  const bilan = job('e2e-bilan');
  assert.match(bilan, /\n    name: Parcours navigateur \(Playwright\)\n/);
  assert.match(readFileSync(new URL('../docs/GITHUB_PROTECTIONS.md', import.meta.url), 'utf8'), /`Parcours navigateur \(Playwright\)`/);
  assert.match(bilan, /\n    needs: \[changes, e2e\]\n/);
  assert.match(bilan, /\n    if: \$\{\{ !cancelled\(\) && needs\.changes\.outputs\.docs_only != 'true' \}\}\n/, 'a failed lot must not turn the verdict into « skipped », which GitHub counts as passed');
  assert.match(bilan, /run-tests\.mjs bilan parcours /);
  assert.match(bilan, /LOTS: \$\{\{ needs\.e2e\.result \}\}\n\s+run: test "\$LOTS" = success/);
  assert.match(job('e2e'), /fail-fast: false/, 'one red lot does not hide the others');
  assert.doesNotMatch(ci, /continue-on-error/);
});

test('CI checks the whole git history for secrets: full clone, then pnpm run history-scan', () => {
  const verify = job('verify');
  assert.match(verify, /actions\/checkout@[0-9a-f]{40} # v4\.\d+\.\d+\s*\n\s*with:\s*\n\s*fetch-depth:\s*0/, 'a shallow clone would make the scan refuse (and prove nothing)');
  assert.match(verify, /run:\s*pnpm run history-scan/, 'the scan runs in the verify job');
});

test('main and design/hd3 are both checked, each commit once', () => {
  const branches = (event) => new RegExp(`\\n  ${event}:\\s*\\n\\s*branches:\\s*\\[([^\\]]*)\\]`).exec(ci)?.[1].split(',').map((name) => name.trim().replace(/^["']|["']$/g, '')) || [];
  // A push to design/hd3 is a new commit of pull request 175 (design/hd3 to main): « pull_request » checks it. Listed under « push » as well,
  // the same commit ran the whole suite twice.
  assert.deepEqual(branches('push'), ['main']);
  assert.deepEqual(branches('pull_request'), ['main', 'design/hd3'], 'pull requests to main (175 included) and to design/hd3; no finished branch');
});

test('the browser job has room for the whole suite', () => {
  const minutes = Number(/timeout-minutes:\s*(\d+)/.exec(job('e2e'))?.[1]);
  assert.ok(minutes >= 25, `timeout is ${minutes} minutes`);
});

test('no part of the browser suite is planned over fifteen of its twenty-five minutes, and every slow file has its measured time', () => {
  // 31/12/2026: the village came in without its times. Its journeys last thirteen minutes, they were counted as twenty seconds, and lot 3 took 22 minutes.
  const durees = JSON.parse(readFileSync(new URL('../tools/parcours-durees.json', import.meta.url), 'utf8')), cle = (f) => f.split('/').pop().replace('.e2e.mjs', '');
  const fichiers = fichiersDe('parcours'), lots = repartir(fichiers, durees, 10).map((l) => l.reduce((a, f) => a + (durees[cle(f)] ?? 0), 0));
  assert.ok(Math.max(...lots) <= 15 * 60, `the longest lot is planned at ${Math.round(Math.max(...lots) / 60)} minutes`);
  // The real game is drawn without a graphics card: these files are the slow ones, and an unknown file is counted as an average one.
  const jeu = fichiers.filter((f) => /\/village/.test(f));
  assert.ok(jeu.length > 0);
  assert.deepEqual(jeu.filter((f) => !Number.isFinite(durees[cle(f)])), [], 'times printed by « Parcours navigateur (Playwright) »');
});

test('the job that tests, builds and searches the whole history has room on a slow machine', () => {
  // 31/12/2026: 23 s to download, 381 s of tests and build, more than 201 s to search every version of every file. Cut at ten minutes, nothing had failed.
  const minutes = Number(/timeout-minutes:\s*(\d+)/.exec(job('verify'))?.[1]);
  assert.ok(minutes >= 20, `timeout is ${minutes} minutes`);
});

test('database CI uses the immutable production PostgreSQL17.6 image and verifies the server version',()=>{
 const database=job('database');
 assert.match(database,/postgres:17\.6-bookworm@sha256:[a-f0-9]{64}/,'an immutable exact production image, not runner default');
 assert.match(database,/TITAN_EXPECT_PG_VERSION_NUM:\s*["']?170006["']?/,'the bench must reject another server version');
 assert.match(database,/PGBIN:\s*\/usr\/lib\/postgresql\/17\/bin/,'use binaries from the pinned image');
});

test('F4: the ten thousand fictitious accounts are replayed on the same image, apart from the long database job', () => {
  const image = /postgres:17\.6-bookworm@sha256:[a-f0-9]{64}/;
  const large = job('ten-thousand');
  assert.equal(image.exec(large)?.[0], image.exec(job('database'))?.[0], 'the same server as the migrations');
  assert.match(large, /run: bash tools\/db\/ten-thousand\/run\.sh\s*$/m, 'the whole number of accounts, no argument that lowers it');
  assert.doesNotMatch(large, /TITAN_LIMIT_MS|\n    if:/, 'neither a longer limit nor a condition');
});

test('the way back of every package not applied is replayed on the same image', () => {
  const back = job('rollback');
  assert.equal(/postgres:17\.6-bookworm@sha256:[a-f0-9]{64}/.exec(back)?.[0], /postgres:17\.6-bookworm@sha256:[a-f0-9]{64}/.exec(job('database'))?.[0], 'the same server as the migrations');
  assert.match(back, /run: bash tools\/db\/rollback\/run\.sh\s*$/m, 'all of it');
  assert.doesNotMatch(back, /\n    if:/, 'no condition');
});

// Exercise the actual checker configuration on a disposable damaged copy.
test('static sport gate rejects a wrong XP return from the JavaScript implementation', () => {
  const root = new URL('../', import.meta.url);
  const temp = mkdtempSync(join(tmpdir(), 'titan-sport-typecheck-'));
  try {
    const config = JSON.parse(readFileSync(new URL('tsconfig.sport-core.json', root), 'utf8'));
    writeFileSync(join(temp, 'tsconfig.sport-core.json'), JSON.stringify(config));
    for (const path of config.files) {
      let content = readFileSync(new URL(path, root), 'utf8');
      if (path === 'js/core/effort.js') {
        const damaged = content.replace(/(\n\s+xp:\s+)[^\n]+/, '$1"invalid XP type",');
        assert.notEqual(damaged, content, 'the mutation must target the real XP return');
        content = damaged;
      }
      mkdirSync(dirname(join(temp, path)), {recursive:true});
      writeFileSync(join(temp, path), content);
    }
    const result = spawnSync(process.execPath, [fileURLToPath(new URL('node_modules/typescript/bin/tsc', root)), '--project', join(temp, 'tsconfig.sport-core.json')], {encoding:'utf8', timeout:15000});
    assert.ifError(result.error);
    assert.notEqual(result.status, 0, 'a wrong runtime implementation must fail, even if declarations look valid');
    assert.match(result.stdout + result.stderr, /effort\.js.*TS2322.*string.*number/);
  } finally { rmSync(temp, {recursive:true, force:true}); }
});


test('all player pages use the same version of the shared shell', () => {
  const root = new URL('../', import.meta.url);
  const entries = readdirSync(root).filter(name => name.endsWith('.html')).flatMap(name => {
    const html = readFileSync(new URL(name, root), 'utf8');
    const token = /src="\/js\/app\/shell\.js\?v=([^" ]+)"/.exec(html);
    return token ? [[name, token[1]]] : [];
  });
  assert.ok(entries.length >= 15, 'check every player entry point');
  assert.equal(new Set(entries.map(([, version]) => version)).size, 1,
    'a stale shell token can replay the old cached shell on one page: ' + JSON.stringify(entries));
});

test("E4.1 (D1-32): a documentation-only pull request skips the browser journeys, never leaves a required check pending", () => {
  assert.match(ci, /\n  changes:\n[\s\S]*grep -qx 'docs\/ASCENSION_300\.md'[\s\S]*docs_only=true/, "the public build input is never treated as documentation");
  assert.match(ci, /\n  e2e:\n[\s\S]*?needs: changes\n    if: \$\{\{ needs\.changes\.outputs\.docs_only != 'true' \}\}/);
  assert.doesNotMatch(ci, /paths-ignore/, "a path filter on the workflow would leave required checks waiting");
});
