// L10 : une feuille à bouton collé en bas. Un refus se lit sans défiler, au-dessus du bouton, et le champ qui a le clavier n'est jamais dessous.
// Les vraies feuilles, sur un petit téléphone (360 × 640). Réseau coupé, serveur simulé.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, feuille, ouvrir, plat } from "./_progres.mjs";
demarrer();

const PETIT = { width: 360, height: 640 };
const bouton = (page, nom) => feuille(page).getByRole("button", { name: nom, exact: true });
const FEUILLES = {
  "prévoir une séance": { chemin: "/prevoir", dit: /entre 5 et 600 minutes/, async refuser(page) {
    await page.locator("[data-outils]").getByRole("button", { name: "Prévoir une séance" }).tap();
    await bouton(page, "Autre").tap();
    await feuille(page).locator("#pv-minutes").fill("3");
    await feuille(page).locator("[data-poser]").tap();
    return feuille(page).locator("#pv-minutes");
  } },
  "créer un objectif": { chemin: "/objectifs?nouveau", dit: /au-dessus de zéro/, async refuser(page) {
    await feuille(page).locator("#oj-target").fill("0");
    await bouton(page, "Créer l’objectif").tap();
    return feuille(page).locator("#oj-target");
  } },
  "régler un programme": { chemin: "/prevoir", dit: /plus grand que zéro/, async refuser(page) {
    await page.locator("[data-nouveau-programme]").tap();
    await page.locator("[data-regler]").tap();
    await feuille(page).locator('[data-champ="mesure"] [role="radio"]').first().tap();
    await feuille(page).locator("#pr-valeur").fill("0");
    await feuille(page).locator("[data-valider]").tap();
    return feuille(page).locator("#pr-valeur");
  } },
  "lancer un défi": { chemin: "/social?vue=defis", dit: /Choisis au moins un ami/, async refuser(page) {
    await page.locator('[data-geste="nouveau"][data-sorte="ensemble"]').tap();
    await bouton(page, "Lancer").tap();
  } },
  "former une cordée": { chemin: "/social?vue=defis", dit: /\S/, async refuser(page) {
    await page.evaluate(() => { const v = window.titanClient.rpc.bind(window.titanClient); window.titanClient.rpc = (n, a) => (n === "titan_cordee_create_v1" ? { setHeader() { return this; }, abortSignal() { return this; }, then: (f) => Promise.resolve({ data: null, error: { message: "CORDEE_INVITEES" } }).then(f) } : v(n, a)); });
    await page.locator('[data-geste="nouveau"][data-sorte="ensemble"]').tap();
    await feuille(page).locator('[data-geste="cordee-former"]').tap();
    await feuille(page).locator('[data-geste="cordee-creer"]').tap();
  } },
  "corriger une séance": { chemin: "/journal", dit: /Rien n’a changé/, async refuser(page) {
    await page.locator("[data-open]").first().tap();
    await page.locator('[data-action="menu"]').tap();
    await feuille(page).locator('[data-menu="corriger"]').tap();
    await page.locator("form[data-corriger]").waitFor();
    await feuille(page).locator("[data-enregistrer]").tap();
  } },
  "partager dans le Fil": { chemin: "/journal", dit: /réseau|ligne|titre/i, async refuser(page) {
    await page.evaluate(() => { void window.TitanShare.open({ kind: "session", title: "Course à pied", detail: "11,3 km", sport: "running" }); });
    await feuille(page).locator("[name=title]").fill("");
    await feuille(page).locator("[data-partage-envoyer]").tap();
  } },
};

for (const [nom, { chemin, dit, changer, refuser }] of Object.entries(FEUILLES)) test(`${nom} : un refus se lit au-dessus du bouton, le champ refusé aussi`, async () => {
  const { page, context, erreurs } = await ouvrir("regulier", chemin, { ...PETIT, changer });
  page.setDefaultTimeout(8000);
  try {
    const champ = await refuser(page), d = feuille(page), alerte = d.locator('[role="alert"]:not(:empty), .bandeau.e').last();
    await alerte.waitFor();
    assert.match(plat(await alerte.textContent()), dit);
    // Ce que l'on touche au milieu de la phrase, c'est la phrase : ni le bouton, ni le bord de l'écran ne la couvre.
    const lisible = (l) => l.evaluate((e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + Math.min(20, r.width / 2), r.y + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && Boolean(t) && (e.contains(t) || t.contains(e) && !t.matches("dialog")); });
    assert.equal(await lisible(alerte), true, "la phrase se lit");
    if (champ) { assert.equal(await champ.evaluate((e) => e === document.activeElement), true); assert.equal(await lisible(champ), true, "le champ refusé se voit"); }
    assert.deepEqual(erreurs, []);
  } finally { await context.close(); }
});
