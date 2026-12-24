// Les parcours de la mission (section 10), comptés au doigt : on ne touche que ce qui se voit, et on ne tape aucune adresse.
// On part de l'Accueil, sauf la première séance ; taper un chiffre ou du texte ne compte pas.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demarrer, feuille, ouvrir, plat } from "./_progres.mjs";

demarrer();
/** Ouvre l'Accueil d'un profil et rend de quoi toucher, en comptant. Toucher ce qui ne se voit pas échoue. */
async function partir(nom = "regulier", options = {}) {
  const o = await ouvrir(nom, "/aujourdhui", options);
  let n = 0;
  const toucher = async (cible) => {
    const vu = (typeof cible === "string" ? o.page.locator(cible) : cible).locator("visible=true").first();
    await vu.waitFor({ timeout: 8000 });
    await vu.tap({ timeout: 8000 });
    n++;
  };
  return { ...o, toucher, touches: () => n };
}
const onglet = (page, nom) => page.getByRole("navigation", { name: /principale/i }).getByRole("link", { name: nom, exact: true });
const fini = async ({ context, erreurs, touches }, plafond) => { assert.deepEqual(erreurs, []); assert.ok(touches() <= plafond, `${touches()} touchers, ${plafond} au plus`); await context.close(); };

test("refaire une séance habituelle : trois touchers, les valeurs de la dernière fois déjà là", async () => {
  const s = await partir(), { page, toucher } = s;
  await toucher(onglet(page, "Séance"));
  await toucher(feuille(page).locator("[data-refaire]"));
  await page.locator('[data-k="distance"]').waitFor();
  assert.notEqual(await page.locator('[data-k="distance"]').inputValue(), "");
  await toucher(page.getByRole("button", { name: "Enregistrer la séance" }));
  // Une séance du même genre au journal du jour pose, à raison, une question : elle n'est pas de ce parcours.
  await page.locator('[data-test="resultat"][open], dialog[open]').first().waitFor();
  await fini(s, 3);
});

test("retrouver une séance d'il y a six mois : quatre touchers", async () => {
  let cherchee;
  const s = await partir("avance", { changer: (d) => {
    cherchee = d.history.find((l) => Date.now() - Date.parse(l.performed_at || l.created_at || l.date) > 180 * 864e5);
    cherchee.details = { ...cherchee.details, note: "Tour du lac bleu" };
  } }), { page, toucher } = s;
  await toucher(onglet(page, "Progrès"));
  await toucher(page.getByRole("button", { name: "Chercher une séance" }));
  await page.locator('main input[type="search"]').fill("lac bleu");
  // Le compte garde des années de séances : celle-ci est seule à la réponse, il n'y a rien à faire défiler.
  await page.waitForFunction(() => document.querySelectorAll('main a[href*="session="]').length === 1);
  await toucher(page.locator('main a[href*="session="]'));
  await page.waitForURL((u) => u.searchParams.get("session") === cherchee.id);
  await page.getByText("Tour du lac bleu").first().waitFor();
  await fini(s, 4);
});

test("savoir si l'on progresse en course : deux touchers, puis le sport", async () => {
  const s = await partir(), { page, toucher } = s;
  await toucher(onglet(page, "Progrès"));
  await toucher(page.getByRole("link", { name: "Statistiques", exact: true }));
  await page.waitForURL("**/stats");
  assert.equal(s.touches(), 2);
  await toucher(page.getByRole("button", { name: /Tous les sports/ }));
  await toucher(feuille(page).getByText("Course à pied", { exact: true }));
  await page.locator("main").getByText(/km par semaine|km cette semaine|plus de kilomètres|\d km/).first().waitFor();
  await fini(s, 4);
});

test("voir ses records : deux touchers", async () => {
  const s = await partir(), { page, toucher } = s;
  await toucher(onglet(page, "Progrès"));
  await toucher(page.getByRole("link", { name: "Records", exact: true }));
  await page.waitForURL("**/records");
  await page.locator("main").getByText(/Dernier record/).first().waitFor();
  await fini(s, 2);
});

test("créer un objectif : trois touchers", async () => {
  const s = await partir(), { page, toucher } = s;
  await toucher(page.locator('main a[href^="/prevoir"]'));
  await page.waitForURL(/prevoir/);
  await toucher(page.locator("main").getByText("Nouvel objectif", { exact: true }));
  await feuille(page).locator('[name="target"]').fill("80");
  // Le serveur simulé n'écrit rien : ici il rend la ligne reçue, comme le vrai, et la relit.
  await page.evaluate(() => {
    const de = window.titanClient.from.bind(window.titanClient);
    window.titanClient.from = (table) => {
      const q = de(table);
      if (table !== "sport_goals") return q;
      q.insert = (v) => { const ligne = { ...v, id: "11111111-1111-4111-8111-111111111111", revision: 1, archived_at: null, created_at: new Date().toISOString() }; window.__objectif = ligne; return { select: () => ({ single: async () => ({ data: ligne, error: null }) }) }; };
      const lire = q.then.bind(q);
      q.then = (oui, non) => lire((r) => (window.__objectif && Array.isArray(r.data) ? { ...r, data: [...r.data, window.__objectif] } : r)).then(oui, non);
      return q;
    };
  });
  await toucher(feuille(page).getByRole("button", { name: "Créer l’objectif" }));
  await page.locator("dialog.feuille").waitFor({ state: "detached" });
  await page.locator('main [data-objectif="11111111-1111-4111-8111-111111111111"]').getByText("80 km de sport").waitFor();
  await fini(s, 3);
});

test("prévoir une séance : quatre touchers", async () => {
  const s = await partir(), { page, toucher } = s;
  await toucher(page.locator('main a[href^="/prevoir"]').filter({ hasText: /repos/i }).last());
  await page.waitForURL(/prevoir/);
  await toucher(page.getByRole("button", { name: /^Prévoir une séance/ }));
  await toucher(feuille(page).getByRole("button", { name: /^Prévoir/ }));
  await page.locator("dialog.feuille").waitFor({ state: "detached" });
  await fini(s, 4);
});

test("comprendre quoi faire dans l'aventure : un toucher", async () => {
  const s = await partir(), { page, toucher } = s;
  await toucher(onglet(page, "Aventure"));
  await page.waitForURL("**/adventure");
  await page.getByText(/Encore 1 jour de sport|Encore \d+ jours de sport/).first().waitFor();
  await fini(s, 1);
});

test("voir l'offre TITAN+ : deux touchers", async () => {
  const s = await partir(), { page, toucher } = s;
  await toucher(page.getByRole("link", { name: "Profil", exact: true }));
  await toucher(page.locator("main").getByRole("link", { name: "TITAN+", exact: true }));
  await page.getByRole("heading", { level: 1, name: /TITAN\+/ }).waitFor();
  await fini(s, 2);
});
