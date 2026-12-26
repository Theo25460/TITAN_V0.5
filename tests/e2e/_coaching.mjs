// Outils communs aux parcours du coaching (L8) : la feuille ouverte, une réponse choisie dans une liste, l'accessibilité, la largeur.
// Le réseau et les réponses du serveur restent dans chaque parcours.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ROOT = new URL("../..", import.meta.url).pathname;

/** La feuille ouverte qui contient ce sélecteur. */
export const feuilleAvec = (page, sel) => page.locator("dialog[open]").filter({ has: page.locator(sel) });
/** L'adresse d'un sportif dans l'espace coach. onglet : « programmes » ou « messages ». */
export const chezLeCoach = (sportif = "", onglet = "") => `/coaching?${new URLSearchParams({ vue: "coach", ...(onglet && { onglet }), ...(sportif && { sportif }) })}`;
/** Ouvre la liste d'un champ, touche une réponse, attend que le champ la garde. ou : le formulaire, ou la séance qui répète ce champ. */
export async function choisir(page, ou, nom, valeur) {
  await ou.locator(`[data-champ="${nom}"]`).click();
  await page.locator("dialog[open]").last().locator(`[data-choix="${valeur}"]`).click();
  await ou.locator(`input[name="${nom}"][value="${valeur}"]`).waitFor({ state: "attached" }).catch(() => {});
  assert.equal(await ou.locator(`input[name="${nom}"]`).inputValue(), valeur);
}
/** Aucune feuille ouverte, et l'historique remis : le geste suivant part de la page. */
export const fermees = (page) => page.waitForFunction(() => !document.querySelector("dialog[open], dialog.feuille") && !history.state?.titanCouche);
/** Les fautes d'accessibilité de ce qui est posé à l'écran. Un message peut apparaître pendant la mesure : à mi-fondu, son contraste ne
    veut rien dire. Le temps de la mesure, tout se lit donc à son état final. */
export async function audit(page, selecteur) {
  await page.evaluate(() => { const fixe = new CSSStyleSheet(); fixe.replaceSync("*, *::before, *::after { animation: none !important; transition: none !important; }"); document.adoptedStyleSheets = [...document.adoptedStyleSheets, fixe]; });
  await page.addScriptTag({ content: readFileSync(`${ROOT}node_modules/axe-core/axe.min.js`, "utf8") });
  const fautes = await page.evaluate(async (s) => (await axe.run([...document.querySelectorAll(s)].at(-1), { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } })).violations.map((x) => `${x.id}: ${x.nodes.map((n) => n.target).join(", ")}`), selecteur);
  await page.evaluate(() => { document.adoptedStyleSheets = document.adoptedStyleSheets.slice(0, -1); });
  assert.deepEqual(fautes, []);
}
/** Rien ne dépasse, ni dans la page ni dans la feuille ouverte. */
export const tient = (page) => page.evaluate(() => [document.documentElement, ...document.querySelectorAll("dialog[open] .feuille-corps")].every((x) => x.scrollWidth <= x.clientWidth + 1));
/** Le texte tel qu'il se lit : les espaces insécables sont des espaces. */
export const lu = async (zone) => (await zone.innerText()).replace(/[\u00a0\u202f]/g, " ");
