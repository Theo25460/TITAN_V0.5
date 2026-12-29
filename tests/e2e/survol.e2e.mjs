// F39 : « Revoir en 3D ». Hébergeur de la carte simulé, tout hôte externe coupé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, ouvrir } from "./_carte.mjs";
demarrer();
const bouton = (page) => page.getByRole("button", { name: "Revoir en 3D", exact: true });
const survol = (page) => page.locator("dialog.sv[open]");
const pret = (page) => page.locator("dialog.sv[data-pret]").waitFor({ timeout: 30000 });
const etatPropre = (o) => { assert.deepEqual(o.dehors, [], "aucun autre hôte n'est appelé"); assert.deepEqual(o.erreurs, []); };

test("rien n'est chargé avant le toucher ; puis le relief, le crédit et trois mesures ; fermer rend la place", async () => {
  const o = await ouvrir("seance"), { page } = o;
  try {
    await bouton(page).waitFor({ timeout: 20000 });
    assert.equal(await page.evaluate(() => typeof window.TitanSurvol), "undefined", "le survol ne pèse rien tant qu'on ne le demande pas");
    await bouton(page).click();
    await pret(page);
    assert.match(await survol(page).locator(".maplibregl-ctrl-attrib").innerText(), /OpenStreetMap/);
    assert.deepEqual(await survol(page).locator("dt").allInnerTexts().then((l) => l.slice(0, 2)), ["Distance", "Altitude"]);
    assert.ok(await survol(page).locator("dl > div").count() <= 3);
    for (const b of await survol(page).locator("button:visible").all()) { const r = await b.boundingBox(); assert.ok(r.width >= 44 && r.height >= 44); }
    for (const nom of o.carte) assert.match(nom, /^(carte\.json|style-essai-fr\.json|(fond|courbes|relief)\.pmtiles)$/, "l'hébergeur ne reçoit rien de la sortie");
    const toile = await page.locator("dialog.sv canvas.maplibregl-canvas").elementHandle();
    await page.getByRole("button", { name: "Fermer la vue en 3D" }).click();
    await page.locator("dialog.sv").waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => document.activeElement.hasAttribute("data-revoir")), true, "le clavier revient sur le bouton");
    assert.equal(await page.locator("canvas.maplibregl-canvas").count(), 1, "la carte du survol est rendue au navigateur");
    // La boîte s'en va d'abord, la carte ensuite : elle doit vraiment rendre sa place à la carte graphique.
    await page.waitForFunction((c) => c.getContext("webgl2")?.isContextLost() === true, toile);
    etatPropre(o);
  } finally { await o.fermer(); }
});

test("mouvement réduit : rien n'avance seul ; le curseur se conduit au clavier et dit où l'on est", async () => {
  const o = await ouvrir("seance"), { page } = o;
  try {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await bouton(page).waitFor({ timeout: 20000 }); await bouton(page).click(); await pret(page);
    const curseur = survol(page).getByRole("slider", { name: "Où en est la sortie" }), ou = () => curseur.getAttribute("aria-valuetext");
    assert.equal(await curseur.inputValue(), "0");
    await survol(page).getByRole("button", { name: "Lire", exact: true }).waitFor();
    const depart = await ou(); assert.match(depart, /^Distance 0,0 km, Altitude /);
    await curseur.focus(); await page.keyboard.press("End");
    assert.equal(await curseur.inputValue(), "1000"); assert.notEqual(await ou(), depart);
    // Le relief cache des bouts du tracé : le même, atténué, reste d'un seul tenant par-dessus.
    await page.waitForFunction(() => (document.querySelector(".sv-devine .fait")?.getAttribute("d") || "").length > 200);
    assert.ok(await survol(page).locator(".sv-devine .fait").evaluate((x) => x.getAttribute("d").split("M").length - 1) <= 2, "le tracé atténué ne se coupe pas");
    await page.keyboard.press("Escape"); await page.locator("dialog.sv").waitFor({ state: "detached" });
    etatPropre(o);
  } finally { await o.fermer(); }
});

test("fermer rend la place tout de suite, sans attendre la carte graphique ; Échap et le retour aussi, sans page de trop", async () => {
  const o = await ouvrir("seance"), { page } = o;
  try {
    await bouton(page).waitFor({ timeout: 20000 });
    const adresse = page.url(), ouvre = async () => { await bouton(page).click(); await pret(page); };
    await ouvre();
    assert.deepEqual(await page.evaluate(async () => { /** @type {any} */ (document.querySelector("[data-sv-fermer]")).click(); await null; return [document.querySelectorAll("dialog.sv").length, document.activeElement.hasAttribute("data-revoir")]; }), [0, true], "dans le geste même, avant toute nouvelle image");
    for (const geste of [() => page.keyboard.press("Escape"), () => page.goBack()]) {
      await ouvre(); await geste();
      await page.locator("dialog.sv").waitFor({ state: "detached" });
      await page.waitForFunction(() => document.activeElement.hasAttribute("data-revoir"));
      assert.equal(page.url(), adresse, "toujours sur la séance");
    }
    etatPropre(o);
  } finally { await o.fermer(); }
});

test("sans fond de carte : aucun bouton, la séance tient avec son tracé", async () => {
  const o = await ouvrir("seance", { fond: "absente" }), { page } = o;
  try {
    await page.locator(".ct-hote .ct-dessin .ct-trait").first().waitFor({ state: "attached" });
    assert.equal(await bouton(page).count(), 0);
    etatPropre(o);
  } finally { await o.fermer(); }
});
