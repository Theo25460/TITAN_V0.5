// NAV-22, DES-14 — le texte à 200 %, sur chaque écran connecté, à 320 et 390 px : rien ne déborde, aucun texte n'en couvre un autre, aucun n'est
// rogné ni écrit lettre par lettre, et le titre ne passe pas sous la cloche. La même mesure se lance à la main, à toutes les largeurs :
// node docs/human-design-iii/outils/deux-cents.mjs . regulier 320,390,834,1440 200
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ouvrir, PAGES } from "../../docs/human-design-iii/outils/ecrans.mjs";
import { mesureGrand } from "../../docs/human-design-iii/outils/mesure-grand.mjs";

// « Toutes les fonctions » disparaît quand chacune a sa porte (seconde partie de L10).
const ATTEND = ["fonctions"];
let o;
before(async () => { o = await ouvrir(new URL("../..", import.meta.url).pathname, "regulier"); });
after(async () => { await o?.fermer(); });

/** Un titre ou une commande de l'en-tête sous la cloche ou le portrait, qui sont posés hors de l'en-tête. */
function sousLaCloche() {
  const croise = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3;
  const h1 = document.querySelector("main h1"), r = document.createRange(), vus = (l) => [...document.querySelectorAll(l)].filter((e) => e.checkVisibility({ checkVisibilityCSS: true }) && !e.closest(".hors-ecran"));
  if (!h1) return [];
  h1.querySelectorAll(".hors-ecran").forEach((e) => e.remove()); // dit à l'oreille seulement : rien ne se touche
  r.selectNodeContents(h1);
  const titre = [...r.getClientRects()].filter((q) => q.width > 2), cloche = vus(".asc-topbar a"), commandes = vus("main > header :is(a, button)").filter((e) => !h1.contains(e)), nom = (e) => (e.getAttribute("aria-label") || e.textContent).trim().slice(0, 30);
  return [
    ...[...cloche, ...commandes].filter((e) => titre.some((q) => croise(q, e.getBoundingClientRect()))).map((e) => `le titre et « ${nom(e)} »`),
    ...commandes.filter((e) => cloche.some((x) => croise(x.getBoundingClientRect(), e.getBoundingClientRect()))).map((e) => `la cloche et « ${nom(e)} »`),
  ];
}

for (const largeur of [320, 390]) {
  test(`texte à 200 %, ${largeur} px : chaque écran se lit en entier`, async () => {
    const c = await o.contexte(largeur), file = Object.keys(PAGES).filter((n) => !ATTEND.includes(n)), fautes = {};
    await Promise.all([0, 1].map(async () => {
      while (file.length) {
        const n = file.shift(), p = await c.newPage();
        await p.goto(o.adresse + PAGES[n], { waitUntil: "load" });
        await p.waitForFunction(() => window.titanCloudHistoryLoadedAt && !document.querySelector('main [aria-busy="true"]'), null, { timeout: 8000 }).catch(() => {});
        await p.addStyleTag({ content: "html { font-size: 200% !important; }" });
        await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
        const m = await p.evaluate(mesureGrand, largeur), cloche = await p.evaluate(sousLaCloche);
        if (m.large > 0 || m.touche.length || m.coupes.length || m.colonnes.length || cloche.length) fautes[n] = { ...m, cloche };
        await p.close();
      }
    }));
    await c.close();
    assert.deepEqual(fautes, {});
  });
}
