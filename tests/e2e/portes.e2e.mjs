// NAV-08 : « Toutes les fonctions » n'existe plus. Chaque fonction que l'annuaire nommait garde une porte visible : on part de l'Accueil, on
// touche ce qui se voit, et l'essai compte. Une ligne par ancienne entrée de js/core/directory.js ; l'application a la sienne dans
// mobile/__tests__/portes.test.tsx. Le tableau est dans docs/human-design-iii/lots/L10-fin.md.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fini, onglet, partir, portrait } from "./_doigt.mjs";
import { demarrer, feuille } from "./_progres.mjs";

demarrer();
const lien = (page, nom) => page.locator("main").getByRole("link", { name: nom });
const bouton = (page, nom) => page.locator("main").getByRole("button", { name: nom });
const choix = (page, nom) => ["button", "link", "radio"].map((r) => feuille(page).getByRole(r, { name: nom })).reduce((a, b) => a.or(b));
const titre = (page, nom) => page.getByRole("heading", { name: nom }).locator("visible=true").first().waitFor();
const routine = { id: "routine-1", label: "Haut du corps", exercises: [{ name: "Développé couché", sets: [{ reps: 8, weight: 60 }] }] };

/** [ancienne entrée, touchers au plus, ce que l'on touche dans l'ordre, ce qui prouve qu'on y est, options du compte] */
const PORTES = [
  // Mon sport
  ["Accueil", 1, async ({ page, toucher }) => { await page.goto(new URL("/social", page.url()).href); await toucher(onglet(page, "Accueil")); await page.waitForURL("**/aujourdhui"); }],
  ["Enregistrer une séance", 1, async ({ page, toucher }) => { await toucher(onglet(page, "Séance")); await feuille(page).getByRole("heading", { name: "Nouvelle séance" }).waitFor(); }],
  ["Séance en direct", 4, async ({ page, toucher }) => {
    await toucher(onglet(page, "Séance"));
    await toucher(feuille(page).locator('[data-sport="running"]'));
    await toucher(page.getByRole("tab", { name: "En direct" }));
    await toucher(page.getByRole("button", { name: "Démarrer" }));
    await page.getByRole("button", { name: /Pause/ }).first().waitFor();
  }],
  ["Importer une séance (GPX, montre)", 2, async ({ page, toucher }) => {
    await toucher(onglet(page, "Séance"));
    const fichier = page.waitForEvent("filechooser");
    await toucher(feuille(page).locator("label", { hasText: "Importer" }));
    await fichier;
  }],
  ["Importer mon historique", 4, async ({ page, toucher }) => {
    await toucher(portrait(page));
    await toucher(page.getByRole("link", { name: "Réglages", exact: true }));
    await toucher(bouton(page, /^Importer/));
    await toucher(choix(page, /Un historique/));
    await feuille(page).getByText(/Strava/).first().waitFor();
  }],
  ["Routines de musculation, en recharger une", 2, async ({ page, toucher }) => {
    await toucher(onglet(page, "Séance"));
    await toucher(feuille(page).getByRole("link", { name: /Haut du corps/ }));
    await page.getByText("Développé couché").first().waitFor();
  }, { changer: (d) => { d.profile.game_state.user.gymRoutines = [routine]; } }],
  ["Prévoir ma semaine", 1, async ({ page, toucher }) => { await toucher(page.locator('main a[href^="/prevoir"]')); await page.waitForURL("**/prevoir**"); await page.locator("main h1").waitFor(); }],
  ["Mes sports", 3, async ({ page, toucher }) => {
    await toucher(portrait(page));
    await toucher(page.getByRole("link", { name: "Réglages", exact: true }));
    await toucher(bouton(page, /^Mes sports/));
    await feuille(page).getByRole("heading", { name: "Mes sports" }).waitFor();
  }],

  // Progrès
  ["Séances", 1, async ({ page, toucher }) => { await toucher(onglet(page, "Progrès")); await page.waitForURL("**/journal"); }],
  ["Séances en attente d’envoi", 2, async ({ page, toucher }) => {
    await page.evaluate(() => { const id = crypto.randomUUID(); window.TitanQueue.list = () => [{ client_event_id: id, status: "pending", payload: {} }]; });
    await toucher(onglet(page, "Séance"));
    await toucher(feuille(page).getByRole("link", { name: /1 séance à envoyer/ }));
    await page.waitForURL("**/journal**");
  }],
  ["Statistiques", 1, async ({ page, toucher }) => { await toucher(lien(page, /voir les Statistiques/)); await page.waitForURL("**/stats"); }],
  ["Records", 2, async ({ page, toucher }) => { await toucher(onglet(page, "Progrès")); await toucher(lien(page, "Records")); await page.waitForURL("**/records"); }],
  ["Depuis le début", 3, async ({ page, toucher }) => {
    await toucher(lien(page, /voir les Statistiques/));
    await toucher(bouton(page, /^3 mois/));
    await toucher(choix(page, "Depuis le début"));
    await bouton(page, /^Depuis le début/).waitFor();
  }],
  ["Objectifs", 2, async ({ page, toucher }) => { await toucher(page.locator('main a[href^="/prevoir"]')); await toucher(lien(page, /autres objectifs/)); await page.waitForURL("**/objectifs"); }],
  ["Bilan en images", 2, async ({ page, toucher }) => { await toucher(portrait(page)); await toucher(bouton(page, "Partager mon année")); await feuille(page).waitFor(); }],
  ["Mes pas", 3, async ({ page, toucher }) => {
    await toucher(lien(page, /voir les Statistiques/));
    await toucher(bouton(page, "Autres mesures"));
    await toucher(choix(page, /^Pas/));
    await page.waitForURL("**/stats?mesure=pas");
  }],

  // Aventure et communauté
  ["Aventure", 1, async ({ page, toucher }) => { await toucher(onglet(page, "Aventure")); await page.waitForURL("**/adventure"); await page.getByText(/Encore \d+ jours? de sport/).first().waitFor(); }],
  ["Sentiers", 2, async ({ page, toucher }) => { await toucher(onglet(page, "Aventure")); await toucher(bouton(page, /^Lieux découverts/)); await feuille(page).waitFor(); }],
  ["Camp de base", 3, async ({ page, toucher }) => { await toucher(onglet(page, "Aventure")); await toucher(lien(page, "Carnet")); await toucher(lien(page, /^Camp de base/)); await titre(page, "Camp de base"); }],
  ["Communauté", 1, async ({ page, toucher }) => { await toucher(onglet(page, "Communauté")); await page.waitForURL("**/social"); }],
  ["Factions", 3, async ({ page, toucher }) => { await toucher(onglet(page, "Aventure")); await toucher(lien(page, "Carnet")); await toucher(bouton(page, /^Faction/)); await feuille(page).waitFor(); }],
  ["Distinctions", 3, async ({ page, toucher }) => { await toucher(onglet(page, "Aventure")); await toucher(lien(page, "Carnet")); await toucher(bouton(page, /^Distinctions/)); await feuille(page).waitFor(); }],
  ["Votes et idées", 4, async ({ page, toucher }) => {
    // L'Aide est une page publique : elle reconnaît le compte à la session gardée par le navigateur, que le serveur simulé n'écrit pas.
    const id = await page.evaluate(() => window.state.user.id);
    await page.addInitScript((id) => { if (location.pathname === "/service") localStorage.setItem("titan_supabase_auth_v1", JSON.stringify({ user: { id } })); }, id);
    await aide(page, toucher);
    await toucher(lien(page, /^Voter pour la suite/));
    await page.getByRole("region", { name: "Voter pour la suite" }).waitFor();
  }],
  ["Défis par lien et résultats", 3, async ({ page, toucher }) => { await toucher(onglet(page, "Communauté")); await toucher(lien(page, "Défis")); await toucher(bouton(page, /^Par lien/)); await feuille(page).waitFor(); }],
  ["Quêtes de la semaine", 2, async ({ page, toucher }) => { await toucher(onglet(page, "Aventure")); await toucher(bouton(page, /quêtes? cette semaine/)); await feuille(page).waitFor(); }],
  ["Événements communs", 3, async ({ page, toucher }) => { await toucher(onglet(page, "Communauté")); await toucher(lien(page, "Défis")); await toucher(bouton(page, /^Avec tout TITAN/)); await feuille(page).waitFor(); }],
  ["Atelier, personnalisation", 2, async ({ page, toucher }) => { await toucher(portrait(page)); await toucher(lien(page, /^Personnaliser/)); await titre(page, "Personnaliser"); }],
  ["TITAN+", 2, async ({ page, toucher }) => { await toucher(portrait(page)); await toucher(lien(page, "TITAN+")); await titre(page, /TITAN\+/); }],
  ["Coaching, côté sportif", 2, async ({ page, toucher }) => { await toucher(portrait(page)); await toucher(lien(page, "Mon coach")); await titre(page, "Mon coach"); }],
  ["Coaching, côté coach", 3, async ({ page, toucher }) => { await toucher(portrait(page)); await toucher(lien(page, "Mon coach")); await toucher(lien(page, "Espace coach")); await titre(page, "Espace coach"); }],

  // Profil et compte
  ["Profil", 1, async ({ page, toucher }) => { await toucher(portrait(page)); await page.waitForURL("**/profile"); }],
  ["Fiche publique", 2, async ({ page, toucher }) => { await toucher(portrait(page)); await toucher(lien(page, /^Carte publique/)); await titre(page, "Carte publique"); }],
  ["Réglages", 2, async ({ page, toucher }) => { await toucher(portrait(page)); await toucher(page.getByRole("link", { name: "Réglages", exact: true })); await titre(page, "Réglages"); }],
  ...[["Sources connectées", /^Sources/, "Sources"], ["Compte", /^Nom et e-mail/, "Nom et e-mail"], ["Mes données : exporter", /^Exporter/, "Exporter"], ["Mes données : confidentialité", /^Confidentialité/, "Confidentialité"], ["Supprimer mon compte", /^Supprimer mon compte/, "Supprimer mon compte"]]
    .map(([nom, rangee, titreFeuille]) => [nom, 3, async ({ page, toucher }) => {
      await toucher(portrait(page));
      await toucher(page.getByRole("link", { name: "Réglages", exact: true }));
      await toucher(bouton(page, rangee));
      await feuille(page).getByRole("heading", { name: titreFeuille }).first().waitFor();
    }]),
  ["Recours et vérifications", 4, async ({ page, toucher }) => { await aide(page, toucher); await toucher(lien(page, /^Contester une décision/)); await page.waitForURL("**/recours"); await titre(page, "Recours"); }],

  // Aide
  ["Assistance", 3, async ({ page, toucher }) => { await aide(page, toucher); await titre(page, "Aide"); }],
  ["Donner mon avis", 3, async ({ page, toucher }) => { await aide(page, toucher); assert.match(await lien(page, /^Nous écrire/).getAttribute("href"), /^mailto:/); }],
  ["Débuter avec TITAN", 4, async ({ page, toucher }) => { await aide(page, toucher); await toucher(page.getByRole("contentinfo").getByRole("link", { name: "Bien démarrer" })); await page.waitForURL("**/debuter-titan"); }],
  ["Nouveautés", 4, async ({ page, toucher }) => { await aide(page, toucher); await toucher(page.getByRole("contentinfo").getByRole("link", { name: "Nouveautés" })); await page.waitForURL("**/changelog"); }],
  ["Conditions et mentions", 4, async ({ page, toucher }) => {
    await toucher(portrait(page));
    await toucher(page.getByRole("link", { name: "Réglages", exact: true }));
    await toucher(lien(page, /^Informations légales/));
    await toucher(lien(page, /^Conditions d’utilisation/));
    await page.waitForURL("**/legal_cgu");
  }],
];
async function aide(page, toucher) {
  await toucher(portrait(page));
  await toucher(page.getByRole("link", { name: "Réglages", exact: true }));
  await toucher(lien(page, /^Aide/));
  await page.waitForURL("**/service");
}

for (const [nom, plafond, chemin, options] of PORTES) {
  test(`NAV-08 : « ${nom} » garde sa porte, à ${plafond} toucher${plafond > 1 ? "s" : ""} de l'Accueil`, async () => {
    const s = await partir("regulier", options);
    await chemin(s);
    await fini(s, plafond);
  });
}
