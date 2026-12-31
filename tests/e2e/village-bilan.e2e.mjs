// Le bilan d'une attaque dans le vrai jeu : ce qui est abîmé, ce que cela coûte, et ce qui manque pour tout réparer. Serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { assiege, debout, demarrer, finirChantier, plat, village } from "./_village.mjs";
demarrer();

/** L'attaque jouée jusqu'au bilan, avec ces pièces. */
async function bilanAvec(t, pieces, options = {}) {
  const f = await village(t, { depart: await assiege(pieces), ...options }), cadre = await debout(f.page), jeu = f.jeu();
  await jeu.locator(".seance").click();
  await jeu.locator(".conseil").waitFor();
  await jeu.locator(".lancer").click();
  await cadre.waitForFunction(() => window.J.p.occupe);
  await finirChantier(cadre);
  await jeu.locator(".payer").waitFor();
  return { ...f, cadre, jeu, titre: await jeu.locator(".fiche h2").innerText(), dit: plat(await jeu.locator(".fiche .dit p").innerText()), bouton: plat(await jeu.locator(".payer").innerText()) };
}
test("après l'attaque, 600 pièces sur 756 : le titre et le bouton comptent les mêmes bâtiments, et la phrase dit ce qui manque, sur une ligne à 360 px", async (t) => {
  const { cadre, jeu, titre, dit, bouton } = await bilanAvec(t, 600, { width: 360, height: 740 });
  assert.deepEqual([titre, dit, bouton], ["Sept bâtiments abîmés", "Clôture comprise. Il manque 156 pièces pour tout réparer.", "En réparer 5 sur 7 470"]);
  const lignes = await jeu.locator(".payer").evaluate((b) => { const r = document.createRange(); r.selectNodeContents(b.firstChild); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; });
  assert.equal(lignes, 1);
  await jeu.locator(".payer").click();
  await jeu.getByText("Les habitants réparent cinq bâtiments et la clôture.").waitFor();
  await finirChantier(cadre);
  await jeu.getByText("Encore deux bâtiments abîmés").waitFor();
});
test("après l'attaque, assez de pièces pour tout : le bouton répare tout, et rien ne manque", async (t) => {
  const { titre, dit, bouton } = await bilanAvec(t, 2000);
  assert.deepEqual([titre, dit, bouton], ["Tout le village est abîmé", "Personne n’est blessé.", "Tout réparer 756"]);
});
