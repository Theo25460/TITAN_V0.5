// L'attaque du village dans le vrai jeu : la fiche, les pièges, le combat, et le fichier des monstres qui tarde ou ne vient pas. Serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { assiege, bourse, debout, demarrer, finirChantier, gestes, lieux, plat, village } from "./_village.mjs";
demarrer();

test("une attaque dans le jeu : la même phrase et le même bouton que la liste, un piège choisi chez Thaïs, puis le combat du serveur", async (t) => {
  const depart = await assiege(600), { V } = depart, f = await village(t, { depart }), cadre = await debout(f.page), jeu = f.jeu(), x = V.secours(depart.etat);
  assert.ok(x.casses > 0 && x.pieges.length > 1, "rien n'y suffit : la fiche dit ce qui restera abîmé");
  await jeu.locator(".seance").click();
  await jeu.locator(".conseil").waitFor();
  const dit = plat(await jeu.locator(".conseil p").innerText());
  assert.match(dit, /^Avec .+, (?:un seul bâtiment sera abîmé|seulement [a-z]+ bâtiments seront abîmés) : \d+ pièces\.$/);
  assert.ok(dit.includes(`: ${x.prix} pièces`));
  // Chez Thaïs : un par un. Chacun dit ce qu'il change, comme la liste.
  await jeu.getByRole("button", { name: "Choisir chez Thaïs" }).click();
  const pieges = jeu.locator(".piege");
  await pieges.first().waitFor();
  const { offres } = await cadre.evaluate(() => ({ offres: Object.fromEntries([...document.querySelectorAll(".piege")].map((b) => [b.dataset.n, window.J.p.vague.sert(b.dataset.n).effet])) }));
  for (const n of ["lanternes", "clochettes", "braises"]) {
    const { cle, n: k } = offres[n], vu = plat(await jeu.locator(`.piege[data-n="${n}"]`).innerText());
    assert.ok(vu.includes({ sauve: k > 1 ? `${k} réparations de moins` : "1 réparation de moins", plus: k > 1 ? `Arrête ${k} monstres` : "Arrête 1 monstre", avec: "Utile avec un autre piège", plusieurs: "Un seul ne suffit pas", peu: "Ne suffit pas", forge: `Forge, niveau ${k}` }[cle]), `${n} : ${vu}`);
  }
  const seul = x.pieges[0];
  await jeu.locator(`.piege[data-n="${seul}"]`).click();
  await jeu.locator(`.piege[data-n="${seul}"] .deja`).waitFor();
  assert.equal(await bourse(f), String(600 - V.PIEGES[seul].prix));
  // De retour à la fiche : ce qui manque encore, et tout d'un coup.
  await jeu.getByRole("button", { name: "Retour" }).click();
  await jeu.locator(".conseil").waitFor();
  assert.match(plat(await jeu.locator(".conseil p").innerText()), /^Avec encore /);
  await jeu.locator(".acheter").click();
  await jeu.locator(".conseil").waitFor({ state: "detached" });
  const [un, tous] = await gestes(f, 2), apres = await f.serveur();
  assert.deepEqual([un, tous.v], [{ v: "poser", piege: seul }, "parer"]);
  assert.deepEqual(await cadre.evaluate(() => window.J.p.vague.achats), apres.etat.progres.pieges);
  await cadre.waitForFunction(() => !window.J.p.vague.aPoser);
  assert.equal(await cadre.evaluate(() => window.J.p.vague.pieges.places.length), apres.etat.progres.pieges.length, "chaque piège acheté est sur le chemin, même deux fois le même");
  const prevu = V.prevision(apres.etat).choses, reste = String(apres.etat.pieces);
  assert.equal(await bourse(f), reste);
  await jeu.getByRole("button", { name: "Défendre le village" }).click();
  assert.deepEqual((await gestes(f, 3)).at(-1), { v: "regarder" });
  await cadre.waitForFunction(() => window.J.p.occupe);
  await finirChantier(cadre);
  const { etat } = await f.serveur(), casse = (etat.degats?.choses || []).filter((n) => n !== "cloture").sort();
  assert.deepEqual(casse, prevu.filter((n) => n !== "cloture").sort()); assert.equal(casse.length, x.casses, "ce qui était annoncé");
  await jeu.locator(".payer").waitFor();
  const la = await lieux(cadre);
  assert.deepEqual(Object.keys(la).filter((n) => la[n].includes("abîmé")).sort(), casse);
  // Laisser faire les habitants : gratuit, et le jeu le dit une fois.
  await jeu.getByRole("button", { name: "Laisser faire les habitants" }).click();
  assert.deepEqual((await gestes(f, 4)).at(-1), { v: "laisser" });
  assert.equal(await bourse(f), reste);
});

test("la fin de l'attaque : un appui qui visait « Passer » ne ferme pas le bilan ; la croix, elle, le ferme", async (t) => {
  const f = await village(t, { depart: await assiege(900), viewport: { width: 390, height: 844 } }), cadre = await debout(f.page), jeu = f.jeu();
  await jeu.locator(".seance").click();
  await jeu.getByRole("button", { name: "Défendre le village" }).click();
  const passer = await jeu.getByRole("button", { name: "Passer" }).boundingBox();
  await finirChantier(cadre);
  const bilan = jeu.locator(".fiche.bilan");
  await bilan.waitFor();
  const dit = await bilan.innerText(), toucher = async (x, y) => { await f.page.mouse.click(x, y); assert.equal(await bilan.isVisible(), true, `un appui en ${Math.round(x)}, ${Math.round(y)} a fermé le bilan`); assert.equal(await bilan.innerText(), dit); };
  await toucher(passer.x + passer.width / 2, passer.y + passer.height / 2);
  // Partout ailleurs dans le décor aussi : quelqu'un, un bâtiment ou rien du tout, selon l'endroit.
  const haut = (await bilan.boundingBox()).y;
  for (const y of [0.25, 0.5, 0.75]) for (const x of [0.2, 0.5, 0.8]) await toucher(390 * x, haut * y);
  await jeu.getByRole("button", { name: "Fermer" }).click();
  await bilan.waitFor({ state: "hidden" });
});

/** L'attaque est là, mais le fichier des monstres ne vient pas. fermer() le coupe, ouvrir() le rend. */
async function sansMonstres(t, options = {}) {
  let coupe = true;
  const f = await village(t, { chemin: null, depart: await assiege(600), ...options }), demandes = [];
  await f.context.route(/\/village\/lots\/attaque\.bin$/, (r) => { demandes.push(coupe); return coupe ? r.abort() : r.fallback(); });
  await f.aller("/adventure");
  return { ...f, cadre: await debout(f.page), demandes, rendre: () => { coupe = false; } };
}
test("les monstres ne se chargent pas : rien n'est joué ni enregistré, le bouton propose de réessayer, puis la fiche s'ouvre avec ses pièges", async (t) => {
  const f = await sansMonstres(t), jeu = f.jeu(), bouton = jeu.locator(".seance"), avant = await f.serveur();
  await jeu.getByRole("button", { name: "Défendre le village" }).click();
  for (let i = 0; i < 2; i++) {
    await jeu.getByRole("button", { name: "Réessayer" }).waitFor();
    assert.equal(plat(await bouton.innerText()), "Réessayer Le chargement a échoué. La vague t’attend.");
    assert.deepEqual((await f.serveur()).gestes, [], "aucun geste : la vague n'est pas jouée");
    assert.deepEqual((await f.serveur()).etat, avant.etat);
    if (!i) await bouton.click();
  }
  f.rendre();
  await bouton.click();
  await jeu.locator(".conseil").waitFor();
  await jeu.getByRole("button", { name: "Choisir chez Thaïs" }).waitFor();
  assert.deepEqual((await f.serveur()).gestes, []);
  assert.deepEqual([await jeu.locator(".conseil .lot img").count(), plat(await jeu.locator(".conseil .fois").innerText())], [1, "× 3"], "un même piège se montre une fois, avec son nombre");
});
test("une vague annoncée charge ses monstres d'avance ; un appui pendant l'attente se voit et n'en compte qu'un", async (t) => {
  const f = await village(t, { chemin: null, depart: await assiege(600) });
  let laisser; const attente = new Promise((r) => { laisser = r; }), demandes = [];
  await f.context.route(/\/village\/lots\/attaque\.bin$/, async (r) => { demandes.push(1); await attente; return r.fallback(); });
  await f.aller("/adventure");
  await debout(f.page);
  const jeu = f.jeu(), bouton = jeu.locator(".seance");
  for (let i = 0; i < 50 && !demandes.length; i++) await new Promise((r) => setTimeout(r, 100));
  assert.equal(demandes.length, 1, "demandé avant tout appui");
  await bouton.click();
  await jeu.locator(".seance:disabled").waitFor();
  assert.equal(plat(await bouton.innerText()), "Chargement");
  laisser();
  await jeu.locator(".conseil").waitFor();
  assert.equal(demandes.length, 1);
  assert.deepEqual((await f.serveur()).gestes, []);
});
