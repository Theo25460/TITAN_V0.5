// Les plafonds tiennent tous les jours : un lundi à 9 h, un dimanche à 21 h, un 1er janvier à midi, et le jeudi de tous les autres essais.
// Les mots comptés sont ceux qu'on voit (`vus`), pour les huit écrans, avec la règle de l'audit : « 11,3 » compte pour deux. Un mot dit seulement au
// lecteur d'écran ne charge pas la page et la rend plus claire à l'oreille ; LISTE=1 donne aussi le nombre avec lui, pour ne rien cacher.
// Les essais propres à l'Aventure, à la Communauté, au Profil, à Progrès et aux Records comptent les deux ensemble : ils sont plus stricts.
// Même compte, à 390 × 844 : le jour change les mots (« Hier », « Samedi 19 »), le nombre de séances de la semaine et la ligne du lundi.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ouvrir } from "../../docs/human-design-iii/outils/ecrans.mjs";
import { plat, releve } from "./_progres.mjs";

const INSTANTS = [["un jeudi à midi", "2026-12-24T12:00"], ["un vendredi à midi", "2026-12-25T12:00"], ["un dimanche à 21 h", "2026-12-27T21:00"], ["un lundi à 9 h", "2026-12-28T09:00"], ["un 1er janvier à midi", "2027-01-01T12:00"]];
/** Mots, écrans, commandes : les plafonds que chaque écran respecte déjà dans son propre essai. */
const PLAFONDS = {
  Accueil: ["/aujourdhui", 120, 1.5, 22],
  Statistiques: ["/stats", 80, 1.5, 14],
  "Statistiques, course à pied": ["/stats?sport=running", 80, 1.5, 14],
  Laboratoire: ["/stats?mesure=laboratoire&sport=running", 130, 1.95, 18],
  Planning: ["/prevoir", 90, 1.25, 18],
  Aventure: ["/adventure", 45, 1.01, 11],
  "Communauté, Fil": ["/social", 90, 1.205, 16],
  "Communauté, Défis": ["/social?vue=defis", 90, 1.205, 16],
  "Communauté, Clubs": ["/social?vue=clubs", 90, 1.205, 16],
};

for (const [quand, instant] of INSTANTS) test(`${quand}, chaque écran tient sous ses plafonds`, async () => {
  const o = await ouvrir(new URL("../..", import.meta.url).pathname, "regulier", { instant });
  try {
    const c = await o.contexte(390), trop = [], page = await c.newPage(), erreurs = [];
    page.on("pageerror", (e) => erreurs.push(e.message));
    for (const [nom, [chemin, mots, ecrans, commandes]] of Object.entries(PLAFONDS)) {
      await page.goto(o.adresse + chemin, { waitUntil: "load" });
      await page.waitForFunction(() => window.titanCloudHistoryLoadedAt && !document.querySelector('main [aria-busy="true"]'), null, { timeout: 8000 });
      await page.waitForTimeout(600);
      const r = await releve(page), n = r.vus;
      if (process.env.LISTE) console.log(quand, nom, n, `(${r.mots} avec le lecteur d'écran)`, r.ecrans.toFixed(3), r.commandes);
      if (n > mots || r.ecrans > ecrans || r.commandes > commandes || r.large > 0) trop.push(`${nom} : ${n} mots, ${r.ecrans.toFixed(3)} écran, ${r.commandes} commandes. ${plat(await page.locator("main").innerText())}`);
    }
    assert.deepEqual(trop, []);
    assert.deepEqual(erreurs, []);
  } finally { await o.fermer(); }
});
