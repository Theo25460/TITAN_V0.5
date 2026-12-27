import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// F8 : les grades et les insignes à l'écran, les mêmes que dans l'application (mobile/src/components/Crest.tsx).
const src = readFileSync(new URL('../js/app/crest.js', import.meta.url), 'utf8');
const RANKS = [{ level: 1, id: 'eclaireur', name: 'Éclaireur' }, { level: 3, id: 'explorateur' }, { level: 6, id: 'sentinelle' }, { level: 10, id: 'gardien' }, { level: 15, id: 'champion' }, { level: 25, id: 'titan' }, { level: 40, id: 'legende' }];
const charger = (window) => { vm.runInNewContext(src, { window }); return window.TitanCrest; };
const C = charger({ TitanEffort: { RANKS } });

test('levels map to the seven ranks, from Éclaireur to Légende', () => {
  assert.deepEqual([1, 2, 3, 6, 10, 15, 25, 40, 99].map(C.rankIdOf), ['eclaireur', 'eclaireur', 'explorateur', 'sentinelle', 'gardien', 'champion', 'titan', 'legende', 'legende']);
  assert.equal(C.RANKS.length, 7);
  for (const vide of [undefined, null, 'x', 0]) assert.equal(C.rankIdOf(vide), 'eclaireur');
  assert.equal(charger({}).rankIdOf(12), 'eclaireur', 'sans les règles, aucun grade inventé');
});

test('chaque grade montre son image, à sa taille, et se tait quand son nom est écrit à côté', () => {
  for (const r of C.RANKS) {
    const html = C.grade(r, 92);
    assert.match(html, new RegExp(`^<img class="crest" data-dessin="grade-${r}" src="/assets/insignes/grade-${r}-256\\.webp"`));
    assert.match(html, new RegExp(`srcset="/assets/insignes/grade-${r}-256\\.webp 256w, /assets/insignes/grade-${r}-512\\.webp 512w" sizes="92px"`));
    assert.match(html, /width="92" height="92" alt=""/, 'la place est réservée avant que l’image arrive');
    assert.doesNotMatch(C.grade(r, 52), /srcset/, 'la petite image suffit à 52 px');
  }
  assert.match(C.grade('eclaireur', 48, { nomme: true }), /alt="Grade Éclaireur"/);
  assert.match(C.grade('inconnu', 48), /grade-eclaireur-256/);
});

test('un insigne : l’image en relief, ou le dessin à plat en petit ; éteint, il n’est pas gagné', () => {
  assert.match(C.insigne('aube-3', 88), /^<img class="crest" data-dessin="aube-3" src="\/assets\/insignes\/aube-3-256\.webp" width="88" height="88" alt=""/);
  assert.match(C.insigne('aube-3', 160), /aube-3-512\.webp 512w" sizes="160px"/);
  assert.match(C.signe('forge-9'), /<svg class="signe-plat" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="\/assets\/insignes\/plats\.svg#forge-9"\/>/);
  assert.match(C.signe('forge-9', { eteint: true }), /class="signe-plat eteint"/);
});

test('une image qui manque, hors ligne, laisse sa place au dessin à plat, à la même taille et avec le même nom', () => {
  let ecoute;
  const noeud = () => ({ attributs: {}, style: {}, classList: { noms: [], add(n) { this.noms.push(n); } }, setAttribute(n, v) { this.attributs[n] = v; }, removeAttribute(n) { delete this.attributs[n]; } });
  const document = { addEventListener: (nom, f, capture) => { assert.deepEqual([nom, capture], ['error', true]); ecoute = f; }, createElement: () => { const enfant = noeud(); enfant.attributs['aria-hidden'] = 'true'; return { set innerHTML(h) { enfant.html = h; }, firstElementChild: enfant }; } };
  charger({ document });
  const rater = (dessin, alt) => { let pose = null; ecoute({ target: { tagName: 'IMG', dataset: dessin ? { dessin } : {}, getAttribute: (n) => ({ width: '52', alt })[n], replaceWith: (x) => { pose = x; } } }); return pose; };
  const grade = rater('grade-titan', 'Grade Titan');
  assert.match(grade.html, /plats\.svg#grade-titan/);
  assert.deepEqual([grade.style.width, grade.style.height, grade.attributs['aria-label'], grade.attributs.role], ['52px', '52px', 'Grade Titan', 'img']);
  assert.equal(rater('aube-1', '').attributs['aria-hidden'], 'true');
  assert.equal(rater('', 'une photo'), null, 'les autres images ne sont pas touchées');
});
