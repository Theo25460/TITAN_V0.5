// NAV-22, DES-14 — le texte à 200 %, sur chaque écran connecté, à 320, 360 et 390 px : rien ne déborde, aucun texte n'en couvre un autre, aucun n'est
// rogné ni écrit lettre par lettre, et le titre ne passe pas sous la cloche. La même mesure se lance à la main, à toutes les largeurs :
// node docs/human-design-iii/outils/deux-cents.mjs . regulier 320,390,834,1440 200
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ENTREE, ouvrir, PAGES } from "../../docs/human-design-iii/outils/ecrans.mjs";
import { mesureGrand } from "../../docs/human-design-iii/outils/mesure-grand.mjs";

// Avec la seconde partie de L10 : « Toutes les fonctions » disparaît quand chacune a sa porte ; TITAN+ passe avec les pages publiques, dont elle a les titres.
const ATTEND = ["fonctions", "titanplus"];
// L'adresse e-mail de l'Aide se coupe devant « @ » avec la suite de L9, à qui appartient le gabarit de cette page. Jusque-là, seul ce mot est connu ; à retirer à la réunion.
const CONNU = { aide: /gmail/ };
let o;
/** Pose la taille du texte (une feuille neuve : posée sur l'élément, elle ne recalcule pas les jetons en « rem ») et laisse la page se redessiner : lue trop tôt, elle a encore l'ancienne. */
async function agrandir(p, taille) {
  await p.addStyleTag({ content: `html { font-size: ${taille}% !important; }` });
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60)))));
}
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

for (const largeur of [320, 360, 390]) {
  test(`texte à 200 %, ${largeur} px : chaque écran se lit en entier`, async () => {
    const c = await o.contexte(largeur), file = Object.keys(PAGES).filter((n) => !ATTEND.includes(n)), fautes = {};
    await Promise.all([0, 1].map(async () => {
      while (file.length) {
        const n = file.shift(), p = await c.newPage();
        await p.goto(o.adresse + PAGES[n], { waitUntil: "load" });
        await p.waitForFunction(() => window.titanCloudHistoryLoadedAt && !document.querySelector('main [aria-busy="true"]'), null, { timeout: 8000 }).catch(() => {});
        await agrandir(p, 200);
        const m = await p.evaluate(mesureGrand, largeur), cloche = await p.evaluate(sousLaCloche);
        m.casses = m.casses.filter((mot) => !CONNU[n]?.test(mot));
        if (m.large > 0 || m.touche.length || m.coupes.length || m.colonnes.length || m.casses.length || cloche.length) fautes[n] = { ...m, cloche };
        await p.close();
      }
    }));
    await c.close();
    assert.deepEqual(fautes, {});
  });
}

/** Les pages mesurées qui ont une faute, avec cette faute. */
async function relire(c, adresse, pages, largeur, taille) {
  const fautes = {};
  for (const [n, chemin] of Object.entries(pages)) {
    const p = await c.newPage();
    await p.goto(adresse + chemin, { waitUntil: "load" });
    await p.waitForFunction(() => !document.querySelector('main [aria-busy="true"], .sablier'), null, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(600);
    await agrandir(p, taille);
    const m = await p.evaluate(mesureGrand, largeur), cloche = await p.evaluate(sousLaCloche), table = await p.evaluate(() => { const t = document.querySelector(".co-table"); return t ? Math.max(0, t.offsetWidth - t.parentElement.clientWidth) : 0; });
    if (m.large > 0 || m.touche.length || m.coupes.length || m.colonnes.length || m.casses.length || cloche.length || table) fautes[`${n}, ${largeur} px, ${taille} %`] = { ...m, cloche, table };
    await p.close();
  }
  return fautes;
}

test("texte agrandi : les écrans d'entrée, sans compte, se lisent en entier", async () => {
  const fautes = {};
  for (const largeur of [320, 360, 390, 834]) for (const taille of [150, 200]) {
    const c = await o.contexte(largeur, 844, { visiteur: true });
    Object.assign(fautes, await relire(c, o.adresse, ENTREE, largeur, taille));
    await c.close();
  }
  assert.deepEqual(fautes, {});
});

test("texte agrandi : l'Espace coach et ses huit sportifs se lisent en entier ; à l'ordinateur, la liste remplace le tableau quand il ne tient plus", async () => {
  const k = await ouvrir(new URL("../..", import.meta.url).pathname, "coach"), fautes = {};
  try {
    const pages = { sportifs: PAGES.espacecoach, messages: PAGES.coachmessages };
    for (const [largeur, tailles] of [[320, [200]], [360, [200]], [834, [200]], [1100, [100, 125, 150, 200]], [1440, [100, 200]]]) for (const taille of tailles) {
      const c = await k.contexte(largeur);
      Object.assign(fautes, await relire(c, k.adresse, pages, largeur, taille));
      await c.close();
    }
  } finally { await k.fermer(); }
  assert.deepEqual(fautes, {});
});

test("Espace coach : à la limite du tableau, la barre de défilement qui paraît et disparaît ne fait pas alterner les deux vues", async () => {
  const k = await ouvrir(new URL("../..", import.meta.url).pathname, "coach");
  try {
    const c = await k.contexte(1440), p = await c.newPage();
    await p.goto(k.adresse + PAGES.espacecoach, { waitUntil: "load" });
    await p.waitForSelector("[data-co-tableau]");
    await p.waitForTimeout(600);
    const vu = await p.evaluate(async () => {
      const zone = document.getElementById("coaching"), seuil = 38 * parseFloat(getComputedStyle(document.documentElement).fontSize);
      const pose = () => new Promise((r) => setTimeout(r, 250)), vue = () => document.querySelector("[data-co-tableau]").tagName, suite = [];
      let dessins = 0;
      new MutationObserver((l) => { if (l.some((m) => [...m.addedNodes].some((n) => n.querySelector?.("[data-co-tableau]") || n.matches?.("[data-co-tableau]")))) dessins++; }).observe(zone, { childList: true, subtree: true });
      const largeur = async (l) => { dessins = 0; zone.style.width = `${l}px`; await pose(); suite.push([l - seuil, vue(), dessins]); };
      for (const l of [5, -10, 5, -10, 5, 30, 5]) await largeur(seuil + l);
      // La barre, telle que le navigateur la pose : elle paraît avec le tableau, plus haut, et disparaît avec la liste.
      const barre = new ResizeObserver(() => { zone.style.width = `${seuil + (vue() === "TABLE" ? -10 : 5)}px`; });
      dessins = 0;
      barre.observe(zone);
      const mo = new MutationObserver(() => { zone.style.width = `${seuil + (vue() === "TABLE" ? -10 : 5)}px`; });
      mo.observe(zone, { childList: true, subtree: true });
      await new Promise((r) => setTimeout(r, 1200));
      barre.disconnect(); mo.disconnect();
      return { suite, barre: dessins, finit: vue() };
    });
    assert.deepEqual(vu.suite, [[5, "TABLE", 0], [-10, "UL", 1], [5, "UL", 0], [-10, "UL", 0], [5, "UL", 0], [30, "TABLE", 1], [5, "TABLE", 0]]);
    assert.ok(vu.barre <= 1, `${vu.barre} dessins pour une seule barre de défilement`);
    assert.equal(vu.finit, "UL");
    await c.close();
  } finally { await k.fermer(); }
});

test("de 100 à 200 %, les cinq noms de la navigation se lisent en entier, sur une ligne, dans la barre comme dans le rail", async () => {
  const fautes = [];
  for (const largeur of [320, 360, 390, 700, 834, 1100, 1440]) {
    const c = await o.contexte(largeur);
    for (const n of ["accueil", "fil"]) { // le nom de l'écran ouvert est en gras, donc plus large
      const p = await c.newPage();
      await p.goto(o.adresse + PAGES[n], { waitUntil: "load" });
      for (const t of [100, 125, 150, 200]) {
        await agrandir(p, t);
        const vus = await p.evaluate(() => {
          const barre = [...document.querySelectorAll(".asc-tabbar, .asc-rail")].find((e) => e.checkVisibility()), cadre = barre.getBoundingClientRect(), r = document.createRange();
          return [...barre.querySelectorAll(".asc-tab span, .asc-rail-link span")].filter((e) => e.checkVisibility() && e.textContent.trim()).map((e) => {
            r.selectNodeContents(e);
            const l = [...r.getClientRects()].filter((q) => q.width > 1);
            return { nom: e.textContent.trim(), entier: l.length === 1 && l[0].left >= cadre.left && l[0].right <= cadre.left + barre.clientWidth && l[0].top >= cadre.top && l[0].bottom <= Math.min(innerHeight, cadre.bottom), gauche: l[0]?.left, droite: l[0]?.right, haut: l[0]?.top };
          });
        });
        assert.ok(vus.length >= 5, `${largeur} px, ${n} : ${vus.length} noms lus`);
        vus.forEach((v, i) => { const s = vus[i + 1]; if (!v.entier || (s && Math.abs(s.haut - v.haut) < 4 && s.gauche < v.droite)) fautes.push(`${largeur} px, ${t} %, ${n} : ${v.nom}`); });
      }
      await p.close();
    }
    await c.close();
  }
  assert.deepEqual(fautes, []);
});

test("de 100 à 200 %, les vues d'une même page gardent leur titre au même pixel", async () => {
  const FAMILLES = { Progrès: ["seances", "statistiques", "records"], Communauté: ["fil", "defis", "clubs"], Planning: ["planning", "mois"] }, ecarts = [];
  for (const largeur of [320, 360, 390, 834]) {
    const c = await o.contexte(largeur), p = await c.newPage();
    for (const [famille, vues] of Object.entries(FAMILLES)) {
      const lus = {};
      for (const n of vues) {
        await p.goto(o.adresse + PAGES[n], { waitUntil: "load" });
        await p.waitForFunction(() => window.titanCloudHistoryLoadedAt && !document.querySelector('main [aria-busy="true"]'), null, { timeout: 8000 }).catch(() => {});
        lus[n] = [];
        for (const t of [100, 125, 150, 200]) {
          // Une feuille neuve à chaque taille : posée sur l'élément, la taille ne recalcule pas les jetons en « rem ».
          await agrandir(p, t);
          lus[n].push(await p.evaluate((t) => {
            const r = document.createRange(); r.selectNodeContents(document.querySelector("main h1"));
            const q = r.getBoundingClientRect(); return `${t} % : ${Math.round(q.left)}, ${Math.round(q.top)}`;
          }, t));
        }
      }
      for (const n of vues.slice(1)) lus[n].forEach((v, i) => { if (v !== lus[vues[0]][i]) ecarts.push(`${largeur} px, ${famille}, ${n} : ${v} au lieu de ${lus[vues[0]][i]}`); });
    }
    await c.close();
  }
  assert.deepEqual(ecarts, []);
});

test("au texte normal, la valeur reste sur la ligne du nom et les actions à la hauteur de la cloche", async () => {
  const lire = async (largeur, nom, mesure) => {
    const c = await o.contexte(largeur), p = await c.newPage();
    await p.goto(o.adresse + PAGES[nom], { waitUntil: "load" });
    await p.waitForFunction(() => window.titanCloudHistoryLoadedAt && !document.querySelector('main [aria-busy="true"]'), null, { timeout: 8000 }).catch(() => {});
    const r = await p.evaluate(mesure);
    await c.close();
    return r;
  };
  assert.deepEqual(await lire(390, "reglages", () => [...document.querySelectorAll(".rg-groupes .lig:has(> .d)")].filter((e) => {
    const nom = e.querySelector(".c > *"), valeur = e.querySelector(".d > *"), r = document.createRange();
    r.selectNodeContents(nom);
    return new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size > 1 || valeur.scrollWidth > valeur.clientWidth + 1 || valeur.getBoundingClientRect().top > nom.getBoundingClientRect().bottom;
  }).map((e) => e.textContent.trim())), []);
  assert.deepEqual(await lire(320, "amis", () => [...document.querySelectorAll(".cm-ami")].filter((e) => e.children.length > 2 && e.lastElementChild.getBoundingClientRect().top > e.querySelector(".c").getBoundingClientRect().bottom).map((e) => e.textContent.trim())), []);
  assert.deepEqual(await lire(320, "records", () => ["[data-outils] button", ".coq-cloche"].map((s) => document.querySelector(s).getBoundingClientRect().top)), [6, 6]);
});
