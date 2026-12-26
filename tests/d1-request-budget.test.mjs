// D1 — request budget guards. The cache reconciliation report is sent once per content and per day, not on every sync because
// the save time moved; the payload sent keeps that time. Source checks pin the tab-return and flush rules of js/main.js, which
// the browser test tests/e2e/tab-return-budget.e2e.mjs exercises end to end.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/state.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
function store() { const m = new Map(); return { get length() { return m.size; }, key: i => [...m.keys()][i], getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; }
function harness() {
  let now = 1_800_000_000_000;
  const rpcs = [];
  const w = { console: { warn() {}, error() {} }, Promise, Map, Set, Math, JSON, Date: class extends Date { static now() { return now; } }, localStorage: store(), navigator: { onLine: true }, document: { getElementById: () => null }, STATE_KEY: 'state', CustomEvent: class { constructor(type) { this.type = type; } }, addEventListener() {}, dispatchEvent() {}, setTimeout: () => 0, clearTimeout() {}, withTitanTimeout: p => p, state: { user: { id: 'a' }, meta: {}, history: [] }, TitanQueue: { list: () => [] } };
  w.window = w;
  w.titanClient = { auth: { getSession: async () => ({ data: { session: { user: { id: 'a' } } }, error: null }) }, rpc: async (name, params) => { rpcs.push({ name, params }); return { data: { id: 'r' }, error: null }; } };
  vm.createContext(w); vm.runInContext(source, w);
  return { w, rpcs, advance: ms => { now += ms; } };
}
const local = (updatedAt, xp = 120) => ({ user: { id: 'a', name: 'A', level: 2, xp, credits: 10 }, game: {}, history: [{ id: 'l1', date: '2026-12-01', sport: 'running', xp: 50, val: 5 }], meta: { updatedAt } });

test('a moved save time alone does not resend the cache reconciliation report within a day', async () => {
  const h = harness();
  await h.w.titanMaybeSubmitCacheReconciliation(local('2026-12-08T07:00:00Z'));
  await h.w.titanMaybeSubmitCacheReconciliation(local('2026-12-08T07:05:00Z'));
  await h.w.titanMaybeSubmitCacheReconciliation(local('2026-12-08T09:00:00Z'));
  assert.equal(h.rpcs.length, 1);
  assert.equal(h.rpcs[0].name, 'titan_submit_cache_reconciliation');
  assert.equal(h.rpcs[0].params.p_local_state.meta.updatedAt, '2026-12-08T07:00:00Z', 'the payload still carries the save time');
});

test('a changed content, or a day later, is reported again', async () => {
  const h = harness();
  await h.w.titanMaybeSubmitCacheReconciliation(local('2026-12-08T07:00:00Z'));
  await h.w.titanMaybeSubmitCacheReconciliation(local('2026-12-08T07:01:00Z', 130));
  assert.equal(h.rpcs.length, 2);
  h.advance(24 * 60 * 60 * 1000);
  await h.w.titanMaybeSubmitCacheReconciliation(local('2026-12-08T07:01:00Z', 130));
  assert.equal(h.rpcs.length, 3);
});

test('a return to the tab reuses a recent successful read of the same account, never another account or a failed read', () => {
  const listener = main.slice(main.indexOf('async function setupTitanAuthListener'), main.indexOf('async function initSystem'));
  assert.match(listener, /event === 'SIGNED_IN' && userId && last && last\.userId === userId && Date\.now\(\) - last\.at < TITAN_SAME_ACCOUNT_RESYNC_MS/);
  assert.match(listener, /readPendingTrainingLogs\(\)\.length\) await window\.flushPendingTrainingLogs/, 'sessions waiting on the device are still sent');
  assert.match(main, /const TITAN_SAME_ACCOUNT_RESYNC_MS = 5 \* 60 \* 1000;/);
  assert.match(main, /window\.titanLastAccountRefresh = result\?\.ok \? \{ userId: result\.owner \|\| null, at: stamp\.at \} : null;/, 'a failed read keeps no stamp');
});

test('the training flush announces a history change only when this account had something waiting', () => {
  assert.match(main, /if \(seen \|\| sent\) window\.dispatchEvent\(new CustomEvent\('titan:history-updated'\)\);/);
});

test('sports catalogue version: a missing server function costs one request per day, a found version is returned as is', async () => {
  const h = harness();
  let answer = { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } };
  h.w.titanClient.rpc = async name => { h.rpcs.push({ name }); return answer; };
  assert.equal(await h.w.titanReadSportsCatalogVersion(), '');
  assert.equal(await h.w.titanReadSportsCatalogVersion(), '');
  assert.equal(h.rpcs.length, 1, 'the absence is remembered');
  h.advance(24 * 60 * 60 * 1000);
  answer = { data: { sports: '3.1700000000' }, error: null };
  assert.equal(await h.w.titanReadSportsCatalogVersion(), '3.1700000000');
  assert.equal(h.rpcs.length, 2, 'asked again after a day');
  answer = { data: null, error: { code: 'TIMEOUT', message: 'slow' } };
  assert.equal(await h.w.titanReadSportsCatalogVersion(), '', 'any other error means "read the table"');
  assert.equal(await h.w.titanReadSportsCatalogVersion(), '');
  assert.equal(h.rpcs.length, 4, 'a passing error is not remembered');
  answer = { data: [], error: null };
  assert.equal(await h.w.titanReadSportsCatalogVersion(), '', 'an unexpected shape means "read the table"');
});

test('the shared data never reads the monsters of the first game: no screen shows them', async () => {
  for (const pathname of ['/boutique', '/adventure', '/admin', '/aujourdhui']) {
    const h = harness(), asked = [], rows = {
      talents: [{ id: 't1', name: 'Souffle' }], sports: [{ id: 'running', label: 'Course' }], achievements_config: [{ id: 'dist_1', title: 'Dix', target_value: 10 }],
      global_config: [], user_achievements: [{ achievement_id: 'dist_1' }], shop_items: [{ id: 's1', name: 'Cape' }], shop_history: [{ item_id: 's1', purchased_at: 'hier' }], social_challenges: [{ id: 'c1' }],
    };
    Object.assign(h.w, { location: { pathname }, CACHE_KEY: 'cache', CustomEvent: class {}, setTimeout: () => 0, dispatchEvent() {}, state: { user: { id: 'a' } } });
    h.w.titanClient.from = (table) => { asked.push(table); const q = { then: (ok, ko) => Promise.resolve({ data: rows[table] ?? null, error: null }).then(ok, ko) }; for (const m of ['select', 'eq', 'or', 'order']) q[m] = () => q; return q; };
    await h.w.loadServerData();
    assert.deepEqual(asked.filter((t) => ['mobs', 'bosses', 'creatures', 'fun_stats'].includes(t)), [], pathname);
    // The other tables still land in their own place.
    const game = pathname !== '/aujourdhui';
    assert.equal(h.w.SPORTS_CONFIG.running.label, 'Course', pathname);
    assert.equal(h.w.ACHIEVEMENTS_DB[0].title, 'Dix', pathname);
    assert.equal(h.w.ACTIVE_CHALLENGES[0].id, 'c1', pathname);
    assert.equal(h.w.TALENT_TREE.t1?.name, game ? 'Souffle' : undefined, pathname);
    assert.equal(h.w.SHOP_DB[0]?.name, game ? 'Cape' : undefined, pathname);
    assert.equal(h.w.PURCHASE_HISTORY[0]?.item_id, game ? 's1' : undefined, pathname);
    assert.deepEqual(Object.keys(JSON.parse(h.w.localStorage.getItem('cache')).data).filter((k) => /mobs|bosses|creatures|funStats/.test(k)), [], pathname);
  }
});
