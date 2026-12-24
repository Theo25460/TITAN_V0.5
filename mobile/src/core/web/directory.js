/* TITAN — « Toutes les fonctions » (B2 SIM-01/02).
   One directory of what the player can reach, shared by the website and the Android app (copied unchanged into
   mobile/src/core/web). Each entry names the function in the player's words, says in one line what it is for, and gives where it
   lives on each platform: `web` is a path of the site, `app` a native destination ({ tab } or { screen, params }). An entry missing
   on a platform is simply not listed there; an entry behind a flag is listed only when the caller says the flag is on.
   Nothing here decides a right or a price: it only says where a function already is. */
(function (root) {
  "use strict";

  /** Groups, in the order the directory shows them. */
  const GROUPS = [
    { id: "sport", label: "Mon sport" },
    { id: "suivi", label: "Progrès" },
    { id: "jeu", label: "Aventure et communauté" },
    { id: "compte", label: "Profil et compte" },
    { id: "aide", label: "Aide" },
  ];

  /* flag: { web?, app? } — the server flag that must be on for the entry to be listed on that platform. */
  const ENTRIES = [
    { id: "accueil", group: "sport", label: "Accueil", hint: "Ta journée : l’action du jour, tes pas, ta semaine", web: "/aujourdhui", app: { tab: "QG" }, words: ["qg", "accueil", "aujourd'hui", "maison", "tableau de bord", "home"] },
    { id: "seance", group: "sport", label: "Enregistrer une séance", hint: "Saisir, chronométrer ou refaire une séance", web: "/training", app: { tab: "Record" }, words: ["seance", "entrainement", "ajouter", "saisir", "nouvelle seance", "chrono", "chronometre", "refaire", "training"] },
    { id: "live", group: "sport", label: "Séance en direct", hint: "Le chrono, les séries et le repos pendant l’effort", web: "/seance-live", app: { tab: "Record" }, flag: { web: "screens.live", app: "screens.live" }, words: ["live", "direct", "en direct", "temps reel", "compagnon", "missions"] },
    { id: "sortie", group: "sport", label: "Sortie GPS", hint: "Enregistrer une sortie en extérieur avec le GPS", web: "/sortie", app: { tab: "Record" }, flag: { web: "screens.gps" }, words: ["gps", "sortie", "trace", "dehors", "exterieur", "carte", "course", "velo", "randonnee"] },
    { id: "import-seance", group: "sport", label: "Importer une séance (GPX, montre)", hint: "Un fichier GPX ou une séance de ta montre", web: "/training?mode=import", words: ["import", "importer", "gpx", "fichier", "montre", "garmin", "strava"], flag: { web: "screens.activityhub" } },
    { id: "historique", group: "sport", label: "Importer mon historique", hint: "Un export TITAN, un CSV ou une archive Strava", web: "/reglages#importer", app: { screen: "HistoryImport" }, words: ["historique", "import", "csv", "strava", "archive", "migration", "anciennes seances"] },
    // FF-14: functions one platform has and the other does not. Each is listed where it lives (`web` / `app`); the Android directory
    // also offers the website-only entries under « Sur le site », so a player of both platforms finds them with their platform named.
    { id: "routines", group: "sport", label: "Routines de musculation", hint: "Mémoriser une séance de musculation et la recharger", web: "/training", words: ["routine", "routines", "musculation", "memoriser", "recharger", "programme muscu", "exercices"] },
    { id: "dix-minutes", group: "sport", label: "Juste 10 minutes", hint: "Une séance courte de ton sport favori, depuis l’Accueil", app: { tab: "QG" }, words: ["10 minutes", "dix minutes", "rapide", "court", "courte", "petite seance", "habitude"] },
    { id: "prevoir", group: "sport", label: "Prévoir ma semaine", hint: "Séances prévues, blocs et scénarios", web: "/prevoir", app: { screen: "Plan" }, words: ["prevoir", "plan", "planifier", "programme", "calendrier", "semaine", "blocs"] },
    { id: "parcours", group: "sport", label: "Mes parcours et points", hint: "Tes traces, le planificateur et tes lieux", app: { screen: "Routes" }, words: ["parcours", "itineraire", "trace", "planificateur", "lieux", "points", "carte"] },
    { id: "mes-sports", group: "sport", label: "Mes sports", hint: "Tes sports favoris, en tête des listes", web: "/reglages#sports", app: { screen: "Sports" }, words: ["sports", "favoris", "disciplines", "preferences"] },

    { id: "journal", group: "suivi", label: "Séances", hint: "Toutes tes séances : détail, correction, archives", web: "/journal", app: { screen: "Journal" }, words: ["journal", "historique", "seances", "liste", "corriger", "modifier", "archives", "supprimer une seance"] },
    { id: "attente", group: "suivi", label: "Séances en attente d’envoi", hint: "Ce qui attend le réseau ou une confirmation", web: "/journal#attente", app: { screen: "Pending" }, words: ["attente", "envoi", "synchronisation", "hors ligne", "file", "refusee"] },
    { id: "progres", group: "suivi", label: "Statistiques", hint: "Ce qui change dans ton sport, en courbes", web: "/stats", app: { tab: "Progress" }, words: ["progres", "stats", "statistiques", "analyses", "bilan", "graphiques", "semaine"] },
    { id: "records", group: "suivi", label: "Records", hint: "Tes meilleures marques, sport par sport", web: "/records", app: { screen: "Records" }, words: ["records", "record", "meilleur", "perf", "performance", "pr"] },
    { id: "carriere", group: "suivi", label: "Depuis le début", hint: "Tous tes totaux, depuis la première séance", web: "/stats?periode=tout", app: { screen: "Career" }, words: ["carriere", "annees", "total", "depuis le debut"] },
    { id: "objectifs", group: "suivi", label: "Objectifs", hint: "Tes cibles et où tu en es", web: "/objectifs", app: { screen: "Goals" }, words: ["objectifs", "objectif", "but", "cible", "goal"] },
    { id: "retro", group: "suivi", label: "TITAN Rétro", hint: "Ton mois ou ton année en images, à partager", app: { screen: "Retro" }, words: ["retro", "retrospective", "bilan annuel", "annee en images", "mois en images", "wrapped", "story"] },
    { id: "capsules", group: "suivi", label: "Lettres à moi-même", hint: "Une lettre à ton futur toi, dans 3, 6 ou 12 mois", app: { screen: "Capsules" }, words: ["capsule", "capsules", "lettre", "lettres", "futur", "moi-meme", "message a moi"] },
    { id: "pas", group: "suivi", label: "Mes pas", hint: "Pas du jour, objectif et sources", web: "/reglages#sources", app: { screen: "Steps" }, words: ["pas", "marche", "podometre", "steps", "sante connect"] },

    { id: "aventure", group: "jeu", label: "Aventure", hint: "La carte de ton monde, ta mission et tes quêtes", web: "/adventure", app: { tab: "Adventure" }, words: ["aventure", "monde", "chapitre", "quete", "rpg", "jeu", "histoire", "balise", "saison"] },
    { id: "sentiers", group: "jeu", label: "Sentiers", hint: "Les chemins de l’Aventure", web: "/adventure#sentiers", app: { screen: "Sentiers" }, words: ["sentiers", "chemins"] },
    { id: "camp", group: "jeu", label: "Camp de base", hint: "Un lieu à rebâtir avec tes séances en direct", web: "/seance-live?vue=camp", app: { screen: "Camp" }, flag: { web: "screens.live", app: "screens.live" }, words: ["camp", "base", "preparation"] },
    { id: "communaute", group: "jeu", label: "Communauté", hint: "Le Fil, tes défis, tes clubs, tes amis", web: "/social", app: { screen: "Community" }, words: ["communaute", "amis", "social", "defis", "guilde", "clubs", "moments", "cordee", "duo", "inviter"] },
    // FF-06 : ce que le site montre seul, chaque partie derrière son drapeau. Faction et Distinctions s'ouvrent dans le Carnet de
    // l'Aventure (js/app/aventure-carnet.js), les votes dans l'Aide (consultations.js), les défis par lien
    // dans la Communauté (duels.js).
    { id: "factions", group: "jeu", label: "Factions", hint: "Trois camps pour porter une identité commune", web: "/adventure#faction", flag: { web: "screens.factions" }, words: ["factions", "faction", "camp", "equipe", "clan"] },
    { id: "pantheon", group: "jeu", label: "Distinctions", hint: "Des distinctions datées, jamais un classement", web: "/adventure#distinctions", flag: { web: "screens.pantheon" }, words: ["pantheon", "distinctions", "honneur", "hall of fame"] },
    { id: "consultations", group: "jeu", label: "Votes et idées", hint: "Les décisions de l’équipe, la feuille de route", web: "/service#voter", flag: { web: "screens.consultations" }, words: ["consultations", "consultation", "vote", "voter", "idees", "sondage", "feuille de route"] },
    { id: "defis-lien", group: "jeu", label: "Défis par lien et résultats", hint: "Les liens d’invitation de tes défis et le résultat figé des défis terminés", web: "/social#duels", flag: { web: "screens.duels" }, words: ["defi par lien", "lien de defi", "resultats", "duel", "duels", "resultat du defi"] },
    { id: "evenements", group: "jeu", label: "Quêtes et événements", hint: "Ce qui se joue cette semaine", web: "/social?vue=defis", app: { screen: "Events" }, words: ["evenements", "quetes", "agenda"] },
    { id: "atelier", group: "jeu", label: "Atelier — Personnalisation", hint: "Cadres, ambiances et cartes, avec tes crédits", web: "/boutique", app: { screen: "Atelier" }, words: ["atelier", "boutique", "magasin", "shop", "cadre", "ambiance", "credits", "personnaliser", "apparence", "cosmetique"] },
    { id: "titanplus", group: "jeu", label: "TITAN+", hint: "Ce que l’offre ajoute, et son état", web: "/profile#titan-plus", app: { screen: "TitanPlus" }, words: ["titan+", "titan plus", "abonnement", "premium", "offre"] },
    { id: "coaching", group: "jeu", label: "Coaching", hint: "Partager tes séances avec un coach, ou accompagner un sportif", web: "/coaching", app: { screen: "WebHub" }, words: ["coaching", "coach", "entraineur", "suivi", "accompagner", "partager avec un coach"] },

    { id: "profil", group: "compte", label: "Profil", hint: "Ton personnage et ta collection", web: "/profile", app: { tab: "Profile" }, words: ["profil", "moi", "personnage", "avatar", "collection", "maitrise", "adn"] },
    { id: "fiche", group: "compte", label: "Fiche publique", hint: "Ce que voient les autres, si tu la partages", web: "/profile#public", app: { screen: "PublicCard" }, words: ["fiche", "publique", "carte", "partager mon profil", "lien"] },
    { id: "reglages", group: "compte", label: "Réglages", hint: "Notifications, animations réduites, préférences", web: "/reglages", app: { screen: "Settings" }, words: ["reglages", "parametres", "preferences", "notifications", "animations reduites", "settings"] },
    { id: "sources", group: "compte", label: "Sources connectées", hint: "Santé Connect, montres et autres", web: "/reglages#sources", app: { screen: "Sources" }, words: ["sources", "garmin", "sante connect", "montre", "connexion", "synchroniser"] },
    { id: "compte", group: "compte", label: "Compte", hint: "E-mail, mot de passe, connexion", web: "/reglages#compte", app: { screen: "Account" }, words: ["compte", "email", "e-mail", "mot de passe", "connexion", "deconnexion"] },
    { id: "donnees", group: "compte", label: "Mes données et confidentialité", hint: "Exporter, comprendre et protéger tes données", web: "/reglages#confidentialite", app: { screen: "Privacy" }, words: ["donnees", "export", "exporter", "telecharger", "rgpd", "confidentialite", "vie privee"] },
    { id: "supprimer", group: "compte", label: "Supprimer mon compte", hint: "Ce qui est effacé, et quand", web: "/reglages#compte", app: { screen: "DeleteAccount" }, words: ["supprimer", "suppression", "effacer", "fermer mon compte"] },
    { id: "recours", group: "compte", label: "Recours et vérifications", hint: "Une demande de l’équipe, ta réponse", web: "/recours", words: ["recours", "verification", "contestation", "moderation"] },

    { id: "assistance", group: "aide", label: "Assistance", hint: "Questions, contact, signaler un problème", web: "/service", app: { screen: "Help" }, words: ["aide", "assistance", "contact", "support", "probleme", "bug", "question"] },
    { id: "avis", group: "aide", label: "Donner mon avis", hint: "Une idée, un manque, une gêne", web: "/service", app: { screen: "Feedback" }, words: ["avis", "idee", "suggestion", "retour"] },
    { id: "guide", group: "aide", label: "Débuter avec TITAN", hint: "Le guide pas à pas", web: "/debuter-titan", app: { screen: "Guide" }, words: ["guide", "debuter", "tutoriel", "comment ca marche"] },
    { id: "nouveautes", group: "aide", label: "Nouveautés", hint: "Ce qui a changé dans TITAN", web: "/changelog", app: { screen: "About" }, words: ["nouveautes", "changelog", "mises a jour", "version"] },
    { id: "conditions", group: "aide", label: "Conditions et mentions", hint: "Conditions d’utilisation, confidentialité", web: "/legal_cgu", app: { screen: "Legal" }, words: ["conditions", "cgu", "mentions", "legal", "juridique"] },
  ];

  const norm = (s) =>
    String(s ?? "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[’']/g, "'")
      .replace(/[^a-z0-9+' ]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  /** The entries available on `platform` ("web" | "app"), given which flags are on (`enabled(key) → boolean`). */
  function list(platform, enabled) {
    const on = typeof enabled === "function" ? enabled : () => false;
    return ENTRIES.filter((e) => e[platform] && !(e.flag && e.flag[platform] && on(e.flag[platform]) !== true));
  }

  /** Entries matching `query` (label, hint or synonyms; accents and case ignored), best first. An empty query lists everything. */
  function search(query, platform, enabled) {
    const all = list(platform, enabled);
    const q = norm(query);
    if (!q) return all;
    const words = q.split(" ");
    const scored = [];
    for (const e of all) {
      const label = norm(e.label);
      const syn = e.words.map(norm);
      const hint = norm(e.hint);
      let score = 0;
      if (label === q || syn.includes(q)) score = 100;
      else if (label.startsWith(q) || syn.some((w) => w.startsWith(q))) score = 80;
      else if (words.every((w) => label.includes(w) || syn.some((s) => s.includes(w)))) score = 60;
      else if (words.every((w) => hint.includes(w) || label.includes(w) || syn.some((s) => s.includes(w)))) score = 40;
      if (score) scored.push({ e, score });
    }
    return scored.sort((a, b) => b.score - a.score).map((x) => x.e);
  }

  const api = { GROUPS, ENTRIES, list, search, norm };
  root.TitanDirectory = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
