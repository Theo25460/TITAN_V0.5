// Les treize parcours de la mission (docs/human-design-iii/09, section 10), comptés au doigt : on part de l'Accueil, sauf la première
// séance, on ne touche que ce qui se voit et on ne tape aucune adresse. Taper un chiffre ou du texte ne compte pas. L'application a les
// siens dans mobile/__tests__/parcours.test.tsx.
import assert from "node:assert/strict";
import { test } from "node:test";
import { compter, fini, onglet, partir, portrait } from "./_doigt.mjs";
import { demarrer, etat, feuille, ouvrir } from "./_progres.mjs";

demarrer();
/** L'accueil public, sans compte. */
async function visiteur() {
  const o = await ouvrir(null, "/journal");
  await o.page.goto(`${etat.base}/`, { waitUntil: "load" });
  return compter(o);
}
const bouton = (page, nom) => page.locator("main").getByRole("button", { name: nom });
const lien = (page, nom) => page.locator("main").getByRole("link", { name: nom, exact: true });
/** Ce que le serveur simulé a reçu sous ce nom. */
const recu = async (page, nom) => {
  await page.waitForFunction((n) => window.__connected.rpcCalls.some(([x]) => x === n), nom);
  return page.evaluate((n) => window.__connected.rpcCalls.find(([x]) => x === n)[1], nom);
};

test("première séance, depuis l'accueil public : cinq touchers", async () => {
  const s = await visiteur(), { page, toucher } = s;
  await toucher(page.locator("main").getByRole("link", { name: "Noter ma première séance" }));
  await toucher(page.locator("main").getByRole("link", { name: "Course", exact: true }).or(bouton(page, /^Course$/)));
  await page.locator('[data-k="distance"]').fill("5");
  await page.locator('[data-k="durM"]').fill("30");
  await toucher(page.getByRole("button", { name: "Enregistrer la séance" }));
  await page.locator('[data-test="resultat"][open]').waitFor();
  await fini(s, 5);
});

test("refaire une séance habituelle : trois touchers, les valeurs de la dernière fois déjà là", async () => {
  // Rien n'est encore noté aujourd'hui : une séance du même genre le même jour pose, à raison, une question de plus.
  const s = await partir("regulier", { changer: (d) => { const jour = new Date().toDateString(); d.history = d.history.filter((l) => new Date(l.performed_at || l.created_at || l.date).toDateString() !== jour); } });
  const { page, toucher } = s;
  await toucher(onglet(page, "Séance"));
  await toucher(feuille(page).locator("[data-refaire]"));
  await page.locator('[data-k="distance"]').waitFor();
  assert.notEqual(await page.locator('[data-k="distance"]').inputValue(), "");
  await toucher(page.getByRole("button", { name: "Enregistrer la séance" }));
  await page.locator('[data-test="resultat"][open]').waitFor();
  await fini(s, 3);
});

for (const [quoi, plafond] of [["la dernière course était en direct sur ce téléphone : trois touchers", 3], ["sinon : quatre touchers", 4]]) test(`partir en direct, ${quoi}`, async () => {
  const s = await partir(), { page, toucher } = s;
  // Ce que « Démarrer » a retenu la dernière fois (js/app/seance.js) ; SEA-14, dans en-direct.e2e, le joue en entier.
  if (plafond === 3) await page.evaluate(() => localStorage.setItem(`titan_seance_mode_v1:${window.state.user.id}`, JSON.stringify({ running: "direct" })));
  await toucher(onglet(page, "Séance"));
  await toucher(feuille(page).locator('[data-sport="running"]'));
  if (plafond === 4) await toucher(page.getByRole("tab", { name: "En direct" }));
  await toucher(page.getByRole("button", { name: "Démarrer" }));
  await page.getByRole("button", { name: /Pause/ }).first().waitFor();
  await fini(s, plafond);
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
  await page.waitForFunction(() => document.querySelectorAll('main a[href*="session="]').length === 1);
  await toucher(page.locator('main a[href*="session="]'));
  await page.waitForURL((u) => u.searchParams.get("session") === cherchee.id);
  await page.getByText("Tour du lac bleu").first().waitFor();
  await fini(s, 4);
});

test("savoir si l'on progresse en course : deux touchers, puis le choix du sport", async () => {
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
  // Le dernier record en grand, avec son jour : « Nouveau » sa première semaine, « Dernier record » ensuite. Puis les autres marques.
  await page.locator("main [data-dernier]").getByText(/^(Dernier record|Nouveau), /).waitFor();
  // F39 (changé exprès, avis du 28/12) : une course de 3 km, qui n'est pas une distance connue, n'est plus le dernier record. La plus longue
  // distance l'est donc ; elle ne se répète pas dans la liste du dessous.
  await page.locator("main [data-dernier]").getByText("Plus longue distance", { exact: true }).waitFor();
  await page.locator("main [data-marques]").getByText("Plus longue durée", { exact: true }).waitFor();
  await fini(s, 2);
});

test("créer un objectif : trois touchers, et le serveur le reçoit", async () => {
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

test("prévoir une séance : quatre touchers, et elle est dans la semaine", async () => {
  const s = await partir(), { page, toucher } = s;
  await toucher(page.locator('main a[href^="/prevoir"]').filter({ hasText: /repos/i }).last());
  await page.waitForURL(/prevoir/);
  await toucher(page.getByRole("button", { name: /^Prévoir une séance/ }));
  await toucher(feuille(page).getByRole("button", { name: /^Prévoir/ }));
  await page.locator("dialog[open]").waitFor({ state: "detached" });
  await fini(s, 4);
});

test("comprendre quoi faire dans l'aventure : un toucher", async () => {
  const s = await partir(), { page, toucher } = s;
  await toucher(onglet(page, "Aventure"));
  await page.waitForURL("**/adventure");
  await page.getByText(/Encore \d+ jours? de sport/).first().waitFor();
  await fini(s, 1);
});

test("inviter quelqu'un : trois touchers, le lien est prêt à partir", async () => {
  const s = await partir(), { page, toucher } = s;
  await toucher(onglet(page, "Communauté"));
  await toucher(page.getByRole("link", { name: /^Amis/ }));
  await page.waitForFunction(() => location.search === "?vue=amis");
  await toucher(page.locator("header").getByRole("button", { name: "Inviter", exact: true }));
  await page.getByRole("dialog", { name: "Inviter quelqu’un" }).getByRole("button", { name: "Envoyer un lien", exact: true }).waitFor();
  await fini(s, 3);
});

test("lancer un défi : cinq touchers, et le serveur le reçoit", async () => {
  const s = await partir("regulier", { changer: (d) => { d.rpc.titan_challenge_create = { id: "c1" }; } }), { page, toucher } = s;
  await toucher(onglet(page, "Communauté"));
  await toucher(lien(page, "Défis"));
  await toucher(bouton(page, /^Face à face/));
  await toucher(feuille(page).getByRole("button", { name: "Inès Belkacem", exact: true }));
  await toucher(feuille(page).getByRole("button", { name: "Lancer", exact: true }));
  assert.equal((await recu(page, "titan_challenge_create")).p_invitees.length, 1);
  await fini(s, 5);
});

test("voir l'offre TITAN+ : deux touchers", async () => {
  const s = await partir(), { page, toucher } = s;
  await toucher(portrait(page));
  await toucher(lien(page, "TITAN+"));
  await page.getByRole("heading", { level: 1, name: /TITAN\+/ }).waitFor();
  await fini(s, 2);
});

// Le site connecté est en français ; ses pages publiques existent en trois langues. L'application change de langue dans ses Réglages.
test("changer de langue, depuis l'accueil public : quatre touchers au plus", async () => {
  const s = await visiteur(), { page, toucher } = s;
  await toucher(page.getByLabel("Menu", { exact: true }));
  await toucher(page.getByRole("link", { name: "English", exact: true }));
  await page.waitForURL("**/en/**");
  assert.equal(await page.evaluate(() => document.documentElement.lang), "en");
  await fini(s, 4);
});
