// Les gestes de la saisie, communs aux parcours (HUMAN DESIGN III, lot L2). Une phrase affichée porte des espaces insécables : `plat` les rend simples.
export const RESULTAT = '[data-test="resultat"][open]';
export const FEUILLE = "dialog.feuille[open]";
export const plat = texte => String(texte).replace(/\s+/g, " ").trim();
/** « Quand ? » : choix vaut now, yesterday ou other. */
export async function quand(page, choix, { date, heure } = {}) {
  await page.locator('[data-act="quand"]').click();
  const feuille = page.locator(FEUILLE);
  await feuille.locator(`[data-choix="${choix}"]`).click();
  if (date !== undefined) await feuille.locator('[name="date"]').fill(date);
  if (heure !== undefined) await feuille.locator('[name="time"]').fill(heure);
  await feuille.locator("[data-valider]").click();
  await feuille.waitFor({ state: "detached" });
}
/** « Tous les sports », une recherche, puis le sport. */
export async function chercherSport(page, demande, sport) {
  await page.locator("[data-tous]").click();
  await page.locator("#sport-q").fill(demande);
  await page.locator(`[data-resultats] [data-sport="${sport}"]`).click();
}
/** Ajoute une mesure facultative : une puce, ou la feuille des autres mesures. */
export async function ajouter(page, id) {
  // Les rangées de la feuille « Autre » portent le même attribut, et restent dans la page le temps qu'elle se ferme.
  const puce = page.locator(`.puce[data-ajouter="${id}"]`);
  if (await puce.count()) return puce.click();
  await page.locator('[data-ajouter=""]').click();
  await page.locator(`${FEUILLE} [data-ajout="${id}"], ${FEUILLE} [data-ajouter="${id}"]`).first().click();
}
