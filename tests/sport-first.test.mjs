import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('Séances keeps the full personal history and offers a list and a calendar', async () => {
  const page = await read('journal.html');
  const logic = await read('js/app/seances.js');
  assert.match(page, /id="seances"/);
  assert.match(page, /js\/app\/calendrier\.js/);
  // No premium gate and no truncation of the personal history (tests/e2e/seances.e2e.mjs reads 600 sessions to the last).
  assert.doesNotMatch(logic, /is_elite|titanIsElite/);
  assert.match(logic, /root\.state\?\.archivedHistory/);
});

test('legacy activities route is fused into the journal', async () => {
  const redirects = await read('netlify.toml');
  assert.match(redirects, /from = "\/activities"\s+to = "\/journal"\s+status = 301/s);
  assert.match(redirects, /from = "\/activities\.html"\s+to = "\/journal"\s+status = 301/s);
});

test('strength sessions preserve per-set weight, reps and RIR', async () => {
  const features = await read('js/titan_features.js');
  const state = await read('js/state.js');
  assert.match(features, /\n\s+setRows,/);
  assert.match(features, /rir:/);
  assert.match(features, /volume,/);
  assert.match(state, /setRows: Array\.isArray\(ex\?\.setRows\)/);
});

test('release assets use the same release version', async () => {
  const config = await read('js/config.js');
  const serviceWorker = await read('sw.js');
  assert.match(config, /version: "300\.0"/);
  assert.match(config, /TITAN_ASSET_VERSION = "300\.0"/);
  assert.match(serviceWorker, /titan-os-v301-v13-20261109-r1/);
  assert.match(serviceWorker, /\[\/\* PRECACHE \*\/\]/);
  const { readdir } = await import('node:fs/promises');
  for (const file of (await readdir('.')).filter((f) => f.endsWith('.html'))) {
    assert.doesNotMatch(await read(file), /\?v=200\.0/, `${file} still loads 200.0 assets`);
  }
});

test('public discovery pages are indexable, canonical and content-rich', async () => {
  const sitemap = await read('sitemap.xml');
  const pages = [
    ['fonctionnalites.html', '/fonctionnalites'],
    ['suivi-sportif.html', '/suivi-sportif'],
    ['journal-entrainement.html', '/journal-entrainement'],
    ['progression-sportive.html', '/progression-sportive'],
    ['motivation-sport.html', '/motivation-sport'],
  ];

  for (const [file, route] of pages) {
    const html = await read(file);
    assert.match(html, /<meta name="robots" content="index, follow/);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://titan-app\\.fr${route}"`));
    assert.equal((html.match(/<h1\b/g) || []).length, 1);
    assert.match(html, /class="pub-faq"/);
    assert.match(html, /"@type":"FAQPage"/);
    // L9 (PUB-04): the public pages load the design tokens, then their own sheet.
    assert.match(html, /<link rel="stylesheet" href="\/css\/titan\/jetons\.css\?v=\d+"><link rel="stylesheet" href="\/css\/titan\/public\.css\?v=\d+">/);
    assert.match(sitemap, new RegExp(`<loc>https://titan-app\\.fr${route}</loc>`));
  }
});

test('the journal no longer embeds the retired narrative terminal', async () => {
  const journal = await read('journal.html');
  assert.doesNotMatch(journal, /LORE_DATA|terminal-layout|openLoreEntry|renderTerminalSidebar/);
});
