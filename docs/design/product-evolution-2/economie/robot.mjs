// Joue la région entière dans le prototype, sans humain, pour repérer blocages et erreurs.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort('internetdisconnected'));
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('requestfailed', (r) => errors.push('requête ' + r.url()));
await p.goto('http://127.0.0.1:8802/jeu.html');
await p.waitForFunction(() => window.ready);
const start = Date.now();
const log = [];
let sessions = 0;
const isOn = (s) => p.evaluate((q) => document.querySelector(q).classList.contains('on'), s);
const pickMove = (gesture, breath) => {
  if (gesture === 'Regard') return breath >= 1 ? 'tenir' : 'souffler';
  if (gesture === 'Calme') return breath >= 2 ? 'avancer' : 'souffler';
  if (gesture === 'Rafale') return breath >= 2 ? 'avancer' : 'tenir';
  return breath >= 4 ? 'avancer' : 'souffler';
};
while (Date.now() - start < 50000) {
  if (await isOn('#sc')) {
    const btn = await p.$('#sc .say button:not([disabled])');
    await btn.click();
    continue;
  }
  if (await isOn('#tr')) {
    const end = await p.$('#tr [data-x]');
    if (end) {
      log.push(await p.evaluate(() => window.__.st.at + ' ' + document.querySelector('#tr h3').textContent));
      await end.click();
      continue;
    }
    const s = await p.evaluate(() => ({ g: document.querySelector('.now h3').textContent, b: window.__.st.trial.breath }));
    const mv = await p.$('#tr [data-m=' + pickMove(s.g, s.b) + ']:not([disabled])');
    await (mv || (await p.$('#tr [data-m]:not([disabled])'))).click();
    continue;
  }
  if (await p.evaluate(() => Boolean(window.__.st.won.porte))) { log.push('porte ouverte'); break; }
  const action = await p.$('#sheet [data-o]:not([disabled])');
  if (action) { await action.click(); await p.waitForTimeout(5); continue; }
  const blocked = await p.$('#sheet [data-o][disabled]');
  const hits = await p.$$eval('#v .hit[data-go]', (els) => els.map((x) => ({ id: x.dataset.go, label: x.getAttribute('aria-label') || '' })));
  const open = hits.filter((h) => !h.label.includes('fermé'));
  const fresh = open.filter((h) => h.label.includes('Élan'));
  const pool = fresh.length && Math.random() < 0.7 ? fresh : open;
  if (blocked || !pool.length) { await p.click('#sheet [data-a=sim]'); sessions += 1; continue; }
  const target = pool[Math.floor(Math.random() * pool.length)];
  await p.evaluate((id) => {
    for (const el of document.querySelectorAll('#v .hit[data-go]')) if (el.dataset.go === id) { el.dispatchEvent(new MouseEvent('click', { bubbles: true })); break; }
  }, target.id);
  await p.waitForTimeout(8);
  const go = await p.$('#sheet [data-a=go]:not([disabled])');
  if (go) { await go.click(); await p.waitForTimeout(30); continue; }
  const stay = await p.$('#sheet [data-a=un]');
  if (stay) await stay.click();
  await p.click('#sheet [data-a=sim]');
  sessions += 1;
}
const f = await p.evaluate(() => { const s = window.__.st; return { at: s.at, balises: s.lit.length, lieux: s.seen.length, elan: s.elan }; });
console.log(JSON.stringify(f), 'séances ou semaines passées', sessions, '|', log.join(' | '), '| erreurs', errors.length, errors.slice(0, 3).join(' ; '));
await browser.close();
