// Compter au doigt (section 10 de la mission) : on part de l'Accueil, on ne touche que ce qui se voit, on ne tape aucune adresse.
// Taper un chiffre ou du texte ne compte pas ; ouvrir un choix, le prendre, valider : un toucher chacun.
import assert from "node:assert/strict";
import { ouvrir } from "./_progres.mjs";

/** Une page ouverte et de quoi la toucher en comptant. Ce qui ne se voit pas, ou est couvert, ne se touche pas : l'essai échoue. */
export function compter(o) {
  let n = 0;
  const viser = (cible) => (typeof cible === "string" ? o.page.locator(cible) : cible).locator("visible=true").first();
  const toucher = async (cible) => {
    const vu = viser(cible);
    await vu.waitFor({ timeout: 8000 });
    // Défiler puis toucher, comme une personne : sur un écran sans toucher (l'ordinateur), le clic.
    await (o.page.viewportSize().width < 700 ? vu.tap({ timeout: 8000 }) : vu.click({ timeout: 8000 }));
    n++;
  };
  return { ...o, toucher, touches: () => n };
}
/** L'Accueil d'un profil de démonstration. */
export const partir = async (nom = "regulier", options = {}) => compter(await ouvrir(nom, "/aujourdhui", options));
export const onglet = (page, nom) => page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name: nom, exact: true });
export const portrait = (page) => page.getByRole("link", { name: "Profil", exact: true });
/** Fin d'un parcours : aucune erreur dans la page, et pas plus de touchers que le plafond. */
export async function fini({ context, erreurs, touches }, plafond) {
  assert.deepEqual(erreurs, []);
  assert.ok(touches() <= plafond, `${touches()} touchers, ${plafond} au plus`);
  await context.close();
}
