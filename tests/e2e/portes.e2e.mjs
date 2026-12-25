// NAV-08 : « Toutes les fonctions » n'existe plus. Chaque fonction que l'annuaire nommait garde une porte visible : on part de l'Accueil, on
// touche ce qui se voit, et l'essai compte. Une ligne par ancienne entrée de js/core/directory.js ; l'application a la sienne dans
// mobile/__tests__/portes.test.tsx. Le tableau est dans docs/human-design-iii/lots/L10-fin.md. La seconde liste, FONCTIONS, est celle des lignes
// de la mission (« Où va chaque fonction ») que l'annuaire ne nommait pas : docs/human-design-iii/FONCTIONS.md les cite une par une.
// CAPTURES=<dossier> photographie l'arrivée de chaque porte (WebP, 390 px). Sans cette variable, rien ne change.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { fini, onglet, partir, portrait } from "./_doigt.mjs";
import { demarrer, feuille } from "./_progres.mjs";

demarrer();
const lien = (page, nom) => page.locator("main").getByRole("link", { name: nom });
const bouton = (page, nom) => page.locator("main").getByRole("button", { name: nom });
const choix = (page, nom) => ["button", "link", "radio"].map((r) => feuille(page).getByRole(r, { name: nom })).reduce((a, b) => a.or(b));
const titre = (page, nom) => page.getByRole("heading", { name: nom }).locator("visible=true").first().waitFor();
/** Ce que le serveur simulé ne connaît pas dans les profils : le camp, les recours, les imports passés, la bibliothèque de parcours. */
const CAMP = { wallet: { eclats: 30, essences: { souffle: 0, acier: 220, prisme: 0, ardeur: 0, seve: 0 } }, buildings: { halle: 1 }, voies: { forge: { sessions: 4, days: 4 } }, days: 4, distinctVoies: 1, collection: ["forge:1"] };
const PARCOURS = { id: "p1", sport: "running", startedAt: "2026-12-12T08:00:00.000Z", distanceM: 12400, durationS: 4300, ascentM: 140, points: 400, eventId: null, name: "Canal du matin", origin: "recorded", summary: null };
const repond = (nom, valeur) => (d) => { d.rpc[nom] = valeur; };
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
  }, { changer: repond("titan_import_batches_v1", []) }],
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
  ["Camp de base", 3, async ({ page, toucher }) => { await toucher(onglet(page, "Aventure")); await toucher(lien(page, "Carnet")); await toucher(lien(page, /^Camp de base/)); await titre(page, "Camp de base"); await page.locator("[data-batiment]").first().waitFor(); }, { changer: repond("titan_live_world_v1", CAMP) }],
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
  ["Recours et vérifications", 4, async ({ page, toucher }) => { await aide(page, toucher); await toucher(lien(page, /^Contester une décision/)); await page.waitForURL("**/recours"); await titre(page, "Recours"); }, { changer: (d) => {
    d.rpc.titan_my_review_state_v1 = { version: 1, account: { suspended: false, banned: false }, excludedSessions: [{ id: "s1", sport: "running", date: "2026-12-10T08:00:00Z", value: 12, unit: "km", hasOpenAppeal: false }] };
    d.rpc.titan_my_appeals_v1 = { version: 1, appeals: [] };
  } }],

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
/** Les lignes de la mission que l'annuaire ne connaissait pas, et les fonctions derrière un drapeau, fermé puis ouvert. */
const progres = async ({ page, toucher }) => { await toucher(onglet(page, "Progrès")); await page.waitForURL("**/journal"); };
const statistiques = async ({ page, toucher }) => { await toucher(lien(page, /voir les Statistiques/)); await page.waitForURL("**/stats"); };
const planning = async ({ page, toucher }) => { await toucher(page.locator('main a[href^="/prevoir"]')); await page.waitForURL("**/prevoir**"); await page.locator("main h1").waitFor(); };
const carnet = async ({ page, toucher }) => { await toucher(onglet(page, "Aventure")); await toucher(lien(page, "Carnet")); await titre(page, "Carnet"); };
const defis = async ({ page, toucher }) => { await toucher(onglet(page, "Communauté")); await toucher(lien(page, "Défis")); await page.waitForURL("**/social?vue=defis"); };
const clubs = async ({ page, toucher }) => { await toucher(onglet(page, "Communauté")); await toucher(lien(page, "Clubs")); await page.waitForURL("**/social?vue=clubs"); };
const reglages = async ({ page, toucher }) => { await toucher(portrait(page)); await toucher(page.getByRole("link", { name: "Réglages", exact: true })); await titre(page, "Réglages"); };
const enDirect = async ({ page, toucher }) => { await toucher(onglet(page, "Séance")); await toucher(feuille(page).locator('[data-sport="running"]')); await toucher(page.getByRole("tab", { name: "En direct" })); };
const ouvert = (...noms) => (d) => noms.forEach((n) => { d.flags[`screens.${n}`] = true; });
const LUNDI = new Date("2026-12-28T08:00:00.000Z");
/** Rien n'est encore noté aujourd'hui : une séance du même genre le même jour pose, à raison, une question de plus. */
const jourVide = { changer: (d) => { const jour = new Date().toDateString(); d.history = d.history.filter((l) => new Date(l.performed_at || l.created_at || l.date).toDateString() !== jour); } };
const FONCTIONS = [
  // Séance
  ["Déjà faite, la saisie", 2, async ({ page, toucher }) => { await toucher(onglet(page, "Séance")); await toucher(feuille(page).locator('[data-sport="running"]')); await page.getByRole("tab", { name: "Déjà faite", selected: true }).waitFor(); await page.getByRole("button", { name: "Enregistrer la séance" }).waitFor(); }],
  ["Refaire une séance", 2, async ({ page, toucher }) => { await toucher(onglet(page, "Séance")); await toucher(feuille(page).locator("[data-refaire]")); assert.notEqual(await page.getByLabel("Distance").inputValue(), "", "la distance de la dernière fois est déjà là"); }],
  ["Résultat, un seul écran", 3, async ({ page, toucher }) => {
    await toucher(onglet(page, "Séance")); await toucher(feuille(page).locator("[data-refaire]"));
    await toucher(page.getByRole("button", { name: "Enregistrer la séance" }));
    await page.locator('[data-test="resultat"][open]').getByRole("button", { name: "Terminer" }).waitFor();
  }, jourVide],
  ["Images à partager, depuis le résultat", 5, async ({ page, toucher }) => {
    await toucher(onglet(page, "Séance")); await toucher(feuille(page).locator("[data-refaire]"));
    await toucher(page.getByRole("button", { name: "Enregistrer la séance" }));
    await toucher(page.locator('[data-test="resultat"][open]').getByRole("button", { name: "Partager" }));
    await toucher(choix(page, /^Créer une image/));
    await feuille(page).locator("canvas, img").first().waitFor();
  }, jourVide],
  ["Images à partager, depuis le détail", 3, async (s) => {
    await progres(s);
    await s.toucher(s.page.locator("[data-liste] a[data-open]"));
    await s.toucher(s.page.getByRole("button", { name: "Partager" }));
    await feuille(s.page).locator("canvas, img").first().waitFor();
  }],
  ["L'intention, dans les réglages de la séance", 4, async (s) => { await enDirect(s); await s.toucher(s.page.getByRole("button", { name: "Réglages de la séance" })); await feuille(s.page).getByRole("button", { name: "Suivre mon plan" }).waitFor(); }],
  ["Sortie GPS, drapeau fermé : rien", 3, async (s) => { await enDirect(s); await s.page.getByRole("button", { name: "Démarrer" }).waitFor(); assert.equal(await s.page.getByText(/GPS|parcours/i).count(), 0, "ni interrupteur, ni phrase"); }],
  ["Sortie GPS, drapeau ouvert", 3, async (s) => { await enDirect(s); await s.page.getByRole("switch", { name: /GPS/ }).waitFor(); }, { changer: ouvert("gps") }],
  ["Fin du direct", 6, async (s) => {
    await s.page.clock.install({ time: new Date() }); // une séance de quelques secondes poserait une question de plus
    await enDirect(s);
    await s.toucher(s.page.getByRole("button", { name: "Démarrer" }));
    await s.page.locator('[data-direct="arreter"]').waitFor();
    await s.page.clock.fastForward("42:00");
    await s.toucher(s.page.locator('[data-direct="arreter"]'));
    await s.toucher(s.page.locator('dialog[open] [data-reponse="oui"]'));
    await s.page.locator(".terminer").waitFor();
  }],
  ["Importer une sortie GPX, depuis les Réglages", 4, async (s) => {
    await reglages(s); await s.toucher(bouton(s.page, /^Importer/));
    await feuille(s.page).getByText(/fichier GPX/).first().waitFor();
  }],
  ["Mes parcours", 3, async (s) => { await progres(s); await s.toucher(bouton(s.page, "Plus d’actions")); await s.toucher(choix(s.page, "Mes parcours")); await feuille(s.page).getByText("Canal du matin").or(feuille(s.page).getByText(/12,4/)).first().waitFor(); }, { changer: repond("titan_routes_v1", [PARCOURS]) }],
  ["Mes parcours et mes points, drapeau de la sortie GPS ouvert", 4, async (s) => {
    await progres(s); await s.toucher(bouton(s.page, "Plus d’actions")); await s.toucher(choix(s.page, "Mes parcours")); await feuille(s.page).getByText("Canal du matin").waitFor();
    await s.toucher(feuille(s.page).getByRole("button", { name: "Mes points" })); await feuille(s.page).getByText("Source du bois").waitFor();
  }, { changer: (d) => { ouvert("gps")(d); d.rpc.titan_routes_v2 = [PARCOURS]; d.rpc.titan_places_v1 = [{ id: "l1", clientPlaceId: "essai-l1", kind: "water", name: "Source du bois", lat: 48.58, lon: 7.75, note: "", updatedAt: "2026-12-01T08:00:00.000Z" }]; } }],
  ["Suivre un parcours, drapeau de la sortie GPS ouvert", 5, async (s) => {
    await enDirect(s); await s.toucher(s.page.getByRole("button", { name: "Réglages de la séance" })); await s.page.waitForURL("**/sortie?sport=running");
    await s.toucher(s.page.getByRole("button", { name: /Parcours à suivre/ })); await feuille(s.page).getByRole("button", { name: "Mes parcours" }).waitFor();
  }, { changer: ouvert("gps") }],

  // Progrès
  ["Calendrier des séances", 2, async (s) => { await progres(s); await s.toucher(bouton(s.page, "Calendrier")); await feuille(s.page).getByText(/décembre/i).first().waitFor(); }],
  ["Calendrier du Planning, le mois", 2, async (s) => { await planning(s); await s.toucher(bouton(s.page, "Mois")); await s.page.waitForURL("**/prevoir?vue=mois"); }],
  ["Archives", 3, async (s) => { await progres(s); await s.toucher(bouton(s.page, "Plus d’actions")); await s.toucher(choix(s.page, "Archives")); await titre(s.page, "Archives"); }],
  ["Comparer deux périodes", 2, async (s) => { await statistiques(s); await s.toucher(bouton(s.page, "Comparer")); await feuille(s.page).locator("[data-titre]").waitFor(); }, { nom: "abonne" }],
  ["Analyse par discipline", 3, async (s) => { await statistiques(s); await s.toucher(bouton(s.page, "Autres mesures")); await s.toucher(choix(s.page, /^Analyse par discipline/)); await feuille(s.page).or(s.page.locator("main h1")).first().waitFor(); }],
  ["Vues enregistrées", 5, async (s) => {
    await statistiques(s); await s.toucher(bouton(s.page, "Comparer")); await feuille(s.page).locator('[data-corps][aria-busy="false"]').waitFor();
    await s.toucher(feuille(s.page).getByRole("button", { name: "Garder cette vue" }));
    await s.toucher(feuille(s.page).getByRole("button", { name: "Garder", exact: true }));
    await s.toucher(feuille(s.page).locator("[data-mes-vues]"));
    await feuille(s.page).getByRole("button", { name: /4 semaines/ }).first().waitFor();
  }, { nom: "abonne" }],
  ["Images de la période, depuis Statistiques", 2, async (s) => { await statistiques(s); await s.toucher(bouton(s.page, "Partager une période")); await feuille(s.page).getByText("Année").first().waitFor(); }],
  ["Choisir ses quatre chiffres", 2, async (s) => { await statistiques(s); await s.toucher(bouton(s.page, "Choisir les chiffres")); await feuille(s.page).waitFor(); }],
  ["Niveau par sport", 2, async (s) => { await s.toucher(portrait(s.page)); await s.toucher(bouton(s.page, /^Niveau 14/)); await feuille(s.page).getByText(/Niveau par sport/i).first().waitFor(); }],
  ["« À vérifier : même séance ? »", 3, async (s) => {
    await progres(s);
    await s.toucher(s.page.locator("[data-liste] a", { has: s.page.locator("[data-alerte]") }));
    await s.toucher(s.page.locator("[data-verifier]"));
    await feuille(s.page).getByRole("button", { name: "Oui, même séance" }).waitFor();
  }, { changer: (d) => {
    const l = d.history.find((x) => x.sport === "running");
    d.rpc.titan_session_matches_v1 = [{ source: "garmin", external_id: "g1", status: "linked", log_id: l.id, linked_log_id: l.id, split_log_id: null, sport: "running", started_at: l.date, duration_minutes: 80, distance_km: 15.6, imported_at: l.date, needs_review: true, decision: null, confidence: 0.7 }];
  } }],

  // Planning
  ["Bilan de la semaine, le lundi", 2, async (s) => { await planning(s); await s.toucher(s.page.locator("[data-lundi]")); await feuille(s.page).locator(".bs-nombres").waitFor(); }, { now: LUNDI }],
  ["« Répéter chaque semaine »", 2, async (s) => {
    await planning(s); await s.toucher(bouton(s.page, "Prévoir une séance"));
    await feuille(s.page).getByText("Répéter chaque semaine").waitFor();
  }],
  ["Jours visés par semaine", 1, async (s) => { await s.toucher(s.page.locator("main [data-cadence]")); await feuille(s.page).waitFor(); }],
  ["Programme", 2, async (s) => { await planning(s); await s.toucher(lien(s.page, "Nouveau programme")); await s.page.locator("[data-creer]").waitFor(); }],
  ["Comparer deux versions d'un programme", 4, async (s) => {
    await planning(s); await s.toucher(lien(s.page, "Nouveau programme")); await s.toucher(s.page.locator("[data-creer]"));
    await s.toucher(s.page.locator("[data-comparer]")); await s.page.locator("[data-commencer]").waitFor();
  }],

  // Aventure
  ["Gardien, dans la mission", 1, async ({ page, toucher }) => { await toucher(onglet(page, "Aventure")); await page.locator('[data-mission] img[src*="guardian"]').waitFor(); }, { changer: (d) => {
    const a = d.rpc.titan_adventure_snapshot;
    Object.assign(a.campaigns.find((c) => c.id === a.selected_world), { chapter: 9, target: 4, effort_target: 150, effort_progress: 140 });
  } }],
  ["Carnet", 2, carnet],
  ["Échelle des grades", 3, async (s) => { await carnet(s); await s.toucher(bouton(s.page, /sept grades/)); await feuille(s.page).waitFor(); }],
  ["Rencontres", 3, async (s) => { await carnet(s); await s.toucher(lien(s.page, /^Rencontres/)); await titre(s.page, "Rencontres"); }],
  ["Saison", 3, async (s) => { await carnet(s); await s.toucher(bouton(s.page, /^Saison/)); await feuille(s.page).waitFor(); }],
  ["Insignes", 3, async (s) => { await carnet(s); await s.toucher(bouton(s.page, /^Insignes/)); await feuille(s.page).waitFor(); }],
  ["Vitrine du Profil, trois insignes", 2, async (s) => { await s.toucher(portrait(s.page)); await s.toucher(bouton(s.page, "Modifier")); await feuille(s.page).waitFor(); }],
  ["Titre porté", 2, async (s) => { await s.toucher(portrait(s.page)); await s.toucher(bouton(s.page, /^Titre porté/)); await feuille(s.page).waitFor(); }],

  // Communauté
  ["Amis, demandes et code", 2, async ({ page, toucher }) => { await toucher(onglet(page, "Communauté")); await toucher(lien(page, /^Amis/)); await titre(page, "Amis"); }],
  ["Classement entre amis", 3, async ({ page, toucher }) => { await toucher(onglet(page, "Communauté")); await toucher(lien(page, /^Amis/)); await toucher(page.locator('[data-vue="classement"]')); await page.locator('[data-vue="classement"][aria-selected="true"], [data-vue="classement"][aria-pressed="true"], [data-vue="classement"][aria-checked="true"]').waitFor(); }],
  ["Défis, « Ensemble » ou « Face à face »", 2, async (s) => { await defis(s); await bouton(s.page, /^Ensemble/).waitFor(); await bouton(s.page, /^Face à face/).waitFor(); }],
  ["Défi face à face", 3, async (s) => { await defis(s); await s.toucher(bouton(s.page, /^Face à face/)); await feuille(s.page).waitFor(); }],
  ["Binôme", 3, async (s) => { await defis(s); await s.toucher(bouton(s.page, /^12 jours à deux/)); await feuille(s.page).waitFor(); }],
  ["Grande Cordée, en petit groupe", 4, async (s) => { await defis(s); await s.toucher(bouton(s.page, /^Ensemble/)); await s.toucher(choix(s.page, /Cordée/)); await feuille(s.page).waitFor(); }],
  ["Clubs, « Tes clubs »", 2, async (s) => { await clubs(s); await titre(s.page, "Tes clubs"); }],
  ["Ton équipe", 3, async (s) => { await clubs(s); await s.toucher(s.page.locator('main a[href="/social?vue=equipe"]')); await s.page.waitForURL("**/social?vue=equipe"); await s.page.getByRole("textbox", { name: "Message", exact: true }).waitFor(); }],
  ["Page d'un club, drapeaux fermés : ni agenda, ni saison, ni rencontre", 3, async (s) => {
    await clubs(s); await s.toucher(s.page.locator("main [data-club-lien]")); await s.page.waitForURL("**/social?vue=club&id=**");
    await s.page.getByRole("heading", { level: 1 }).first().waitFor();
    assert.equal(await s.page.locator("[data-club-agenda], [data-club-season], [data-club-match]").count(), 0);
  }],

  // Réglages, Accueil
  ["Imports précédents", 4, async (s) => {
    await reglages(s); await s.toucher(bouton(s.page, /^Importer/)); await s.toucher(choix(s.page, /Un historique/));
    await feuille(s.page).locator("[data-mig-batch]").first().waitFor();
  }, { changer: (d) => { d.rpc.titan_import_batches_v1 = [{ id: "lot-1", format: "strava", file_name: "activities.csv", total_rows: 212, status: "done", created_at: "2026-11-30T09:00:00.000Z", counts: { added: 208, duplicate: 4 } }]; } }],
  ["Reprise des séances de la découverte", 0, async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem("titan_guest_device_id_v1", "guest_essai");
      const vrai = window.TitanQueue.readHistory, seance = (n) => ({ id: crypto.randomUUID(), client_event_id: crypto.randomUUID(), sport: "yoga", unit: "min", val: 30, date: new Date(Date.now() - n * 864e5).toISOString(), details: {} }), deux = [seance(1), seance(2)];
      window.TitanQueue.readHistory = (id) => (id === "guest_essai" ? Promise.resolve(deux) : vrai(id));
      window.dispatchEvent(new Event("titan:history-updated"));
    });
    await page.locator("[data-reunir]").waitFor();
    assert.match(await page.locator(".ac-reunir").innerText(), /2 séances/);
  }],
  ["Demande de l'équipe, une ligne en haut de l'Accueil", 0, async ({ page }) => { await page.locator("main [data-verify-alert]").waitFor(); }, { changer: repond("titan_my_verification_requests_v1", { version: 1, open: 1, requests: [{ id: 7, message: "Peux-tu confirmer ta séance de dimanche ?", status: "open", createdAt: "2026-12-20T08:00:00Z", answer: null }] }) }],
  ["Notifications, à la place de « Depuis ta dernière visite »", 1, async ({ page, toucher }) => { await toucher(page.getByRole("link", { name: /^Notifications/ })); await page.waitForURL("**/notifications"); await titre(page, "Notifications"); }],
];
async function aide(page, toucher) {
  await toucher(portrait(page));
  await toucher(page.getByRole("link", { name: "Réglages", exact: true }));
  await toucher(lien(page, /^Aide/));
  await page.waitForURL("**/service");
}


const DOSSIER = process.env.CAPTURES || "";
/** L'arrivée d'une porte, en WebP : fonctions-<la porte>.webp. */
async function photographier(page, nom) {
  await page.waitForLoadState("load");
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.race([Promise.all([...document.images].filter((i) => i.getBoundingClientRect().top < innerHeight).map((i) => i.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 2000))]);
    await new Promise((r) => setTimeout(r, 400));
  });
  const cdp = await page.context().newCDPSession(page), { data } = await cdp.send("Page.captureScreenshot", { format: "webp", quality: 60 });
  mkdirSync(DOSSIER, { recursive: true });
  writeFileSync(`${DOSSIER}/${nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.webp`, Buffer.from(data, "base64"));
}

const porte = (titreEssai) => ([nom, plafond, chemin, { nom: profil = "regulier", ...options } = {}]) => test(titreEssai(nom, plafond), async () => {
  const s = await partir(profil, options);
  await chemin(s);
  if (DOSSIER) await photographier(s.page, nom);
  await fini(s, plafond);
});
PORTES.forEach(porte((nom, plafond) => `NAV-08 : « ${nom} » garde sa porte, à ${plafond} toucher${plafond > 1 ? "s" : ""} de l'Accueil`));
FONCTIONS.forEach(porte((nom, plafond) => `Où va chaque fonction : ${nom}, ${plafond} toucher${plafond > 1 ? "s" : ""} au plus`));
