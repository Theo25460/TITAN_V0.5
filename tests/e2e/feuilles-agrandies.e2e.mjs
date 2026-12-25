// NAV-22, DES-14 — les feuilles, au texte normal et à 200 % : chaque bouton d'une page qui ouvre une feuille est touché, et la feuille se lit en entier.
// grand-texte.e2e.mjs lit les pages ; une feuille n'a pas d'adresse, elle ne se voit qu'une fois ouverte. Réseau coupé, serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ouvrir, PAGES, prete } from "../../docs/human-design-iii/outils/ecrans.mjs";
import { mesureGrand } from "../../docs/human-design-iii/outils/mesure-grand.mjs";

const RACINE = new URL("../..", import.meta.url).pathname;
const COMMANDES = "main button, .asc-topbar button";

/** Un texte qui sort de la feuille par un côté, hors tableau et hors rangée qui défile. */
function horsDeLaFeuille() {
  const d = [...document.querySelectorAll("dialog[open]")].at(-1), cadre = d.getBoundingClientRect(), w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT), sortis = [];
  for (let n; (n = w.nextNode());) {
    const e = n.parentElement;
    if (!n.data.trim() || !e.checkVisibility() || e.closest(".hors-ecran, svg, table")) continue;
    let defile = false;
    for (let x = e; x && x !== d; x = x.parentElement) if (/auto|scroll/.test(getComputedStyle(x).overflowX) && x.scrollWidth > x.clientWidth + 4) defile = true;
    const r = document.createRange(); r.selectNodeContents(n);
    if (!defile && [...r.getClientRects()].some((q) => q.width > 2 && (q.right > cadre.right + 1 || q.left < cadre.left - 1))) sortis.push(n.data.trim().slice(0, 30));
  }
  return sortis;
}

/** Touche chaque bouton de la page. Rend les fautes des feuilles ouvertes et leur nombre. */
async function feuilles(o, c, nom, largeur, vues, fautes) {
  const p = await c.newPage();
  const venir = async () => {
    await p.goto(o.adresse + PAGES[nom], { waitUntil: "load" });
    await prete(p, nom);
  };
  await venir();
  const faits = new Set();
  for (let i = 0; i < await p.locator(COMMANDES).count(); i++) {
    const b = p.locator(COMMANDES).nth(i);
    if (!(await b.isVisible())) continue;
    const dit = await b.evaluate((e) => (e.getAttribute("aria-label") || e.textContent).replace(/\s+/g, " ").trim().slice(0, 50));
    const cle = dit.replace(/\d+/g, "n"); // trente jours d'un calendrier ouvrent la même feuille
    if (faits.has(cle)) continue;
    faits.add(cle);
    const avant = await p.evaluate(() => document.querySelector("main")?.innerText);
    await b.click({ timeout: 1500 }).catch(() => {}); // couvert ou inactif : rien ne s'ouvre
    const ouverte = await p.locator("dialog[open]").first().waitFor({ timeout: 450 }).then(() => true, () => false);
    if (ouverte) {
      await p.waitForFunction(() => !document.querySelector('dialog[open] :is([aria-busy="true"], .squelette)'), null, { timeout: 5000 });
      vues.push(`${nom} > ${dit}`);
      for (const taille of [100, 200]) {
        await p.addStyleTag({ content: `html { font-size: ${taille}% !important; }` });
        await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60)))));
        const m = await p.evaluate(mesureGrand, largeur), hors = await p.evaluate(horsDeLaFeuille);
        if (m.large > 0 || m.touche.length || m.coupes.length || m.colonnes.length || m.casses.length || hors.length) fautes[`${nom} > ${dit}, ${largeur} px, ${taille} %`] = { ...m, hors };
      }
    }
    // Un bouton qui change la page (« En direct ») ferait sauter les suivants : on revient au départ avant de continuer.
    if (ouverte || (await p.evaluate(() => location.href)) !== o.adresse + PAGES[nom] || (await p.evaluate(() => document.querySelector("main")?.innerText)) !== avant) await venir();
  }
  await p.close();
}

/** Les écrans sans bouton à eux, ou qui sont une feuille déjà ouverte par une autre page de la liste. */
const SANS = new Set(["athlete", "comparer", "bilans", "vues", "quetes", "insignes", "titanplus", "aide", "coachconversation"]);
const LISTE = Object.keys(PAGES).filter((nom) => !SANS.has(nom));
for (const [compte, largeur, pages, auMoins] of [["regulier", 320, LISTE, 60], ["regulier", 390, LISTE, 60], ["abonne", 320, ["statistiques"], 4], ["nouveau", 320, ["reglages", "compte", "donnees", "planning"], 8]])
  test(`${compte}, ${largeur} px : chaque feuille ouverte d'un toucher se lit en entier, au texte normal et à 200 %`, async () => {
    const o = await ouvrir(RACINE, compte), file = [...pages], vues = [], fautes = {};
    try {
      const c = await o.contexte(largeur);
      await Promise.all([0, 1].map(async () => { while (file.length) await feuilles(o, c, file.shift(), largeur, vues, fautes); }));
      assert.deepEqual(fautes, {});
      assert.ok(vues.length >= auMoins, `${vues.length} feuilles ouvertes`);
    } finally { await o.fermer(); }
  });
