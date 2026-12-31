/* TITAN · Les drapeaux que le code lit (audit 01, C1), pour l'écran « Drapeaux » de l'administration.
   Un drapeau absent de la base est fermé : le code n'a aucune valeur par défaut ouverte. Cette liste n'ouvre et ne crée rien.
   Un drapeau ajouté, retiré ou lu ailleurs se corrige ici : tests/drapeaux-admin.test.mjs relit le code et compare.
   ou : "site" (js/), "application" (mobile/), "serveur" (supabase/migrations). */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TitanAdminDrapeaux = api;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";
  const S = "site", A = "application", B = "serveur";
  const DRAPEAUX = [
    ["ads.android", [A], "Toutes les publicités de l'application Android."],
    ["ads.android.interstitial", [A], "Publicité plein écran après une séance, sur Android. Demande aussi ads.android."],
    ["ads.android.rewarded", [S, A], "Publicité au choix contre les pièces du jour, sur Android. Rien ne s'affiche avant le jour des pièces. Publier le même jour les textes de la case « ouvert.videoAuChoix »."],
    ["ads.ios", [S, A], "Toutes les publicités de l'application iPhone. Publier le même jour les textes de la case « publicite.iphone »."],
    ["ads.ios.rewarded", [S, A], "Publicité facultative contre un bonus dans l'Atelier, sur iPhone. Demande aussi ads.ios. Publier le même jour les textes de la case « ouvert.videoAuChoix »."],
    ["ads.teens", [S, A, B], "Les publicités à 13 et 14 ans : jamais personnalisées, sans formulaire de suivi. N'ouvre aucune publicité à lui seul. À ouvrir après l'accord d'un parent, à construire, et l'essai sur téléphone."],
    ["auth.anonymous", [A], "Découvrir l'application sans créer de compte."],
    ["auth.google", [S], "Bouton « Continuer avec Google » du site."],
    ["content_report_v1", [S, A], "Signaler un membre, un Moment, un défi ou une guilde."],
    ["guild_report_v1", [S, A], "Signaler un message de guilde. Fermé, l'iPhone cache les messages de guilde."],
    ["screens.activityhub", [S], "Importer des séances depuis un fichier."],
    ["screens.atlas", [S, A, B], "Aventure : la carte de l'Atlas des passeurs, à la place de l'ancienne. À ouvrir après la reprise des joueurs (mission N6)."],
    ["screens.buddy", [S, A], "Binômes : deux amis suivent leurs jours actifs."],
    ["screens.cairn", [S, A, B], "Communauté : la mesure choisie et le cairn, seul ou avec sa Cordée. Rien ne s'affiche tant que le serveur n'a pas la version 2.38. À ouvrir après screens.cordee_commune."],
    ["screens.carnet", [S, A, B], "Réglages, Exporter : le Carnet scellé, un fichier qui se lit sans TITAN. Le réimport d'un carnet en dépend aussi."],
    ["screens.carte", [S, A], "Carte d'une sortie : couleurs, profil, portions et passages. Sur le site, demande aussi screens.routes ou screens.gps."],
    ["screens.club_agenda", [S, A, B], "Agenda et rendez-vous d'un club."],
    ["screens.club_match", [S, A, B], "Rencontres entre deux clubs, en coopération."],
    ["screens.club_match_versus", [B], "Rencontres entre clubs où le meilleur taux gagne. À laisser fermé tant que l'essai n'est pas concluant."],
    ["screens.club_season", [S, A, B], "Saisons privées d'un club."],
    ["screens.clubs", [S, A], "Clubs : leur page, leurs membres et leurs trophées."],
    ["screens.coach_board", [S, A, B], "Coaching : « À traiter » et le tableau en une lecture. Rien ne s'affiche tant que le serveur n'a pas la version 2.28."],
    ["screens.coach_cycle_report", [S, A, B], "Coaching : bilan de fin de programme, partagé avec le sportif."],
    ["screens.coach_feedback", [S, A, B], "Coaching : retour du coach sur une séance. À ouvrir après screens.coach_followup."],
    ["screens.coach_followup", [S, A, B], "Coaching : suivi des séances proposées et décisions à prendre."],
    ["screens.coach_groups", [S, B], "Coaching : groupes de sportifs et envois groupés."],
    ["screens.coach_invites", [S, B], "Coaching : inviter par un lien ; avec Coach Ultra, plusieurs sportifs depuis une liste. La liste demande la version 2.28."],
    ["screens.coach_programs", [S, A, B], "Coaching : programmes de plusieurs semaines."],
    ["screens.coach_reports", [S, A], "Coach Ultra : rapports PDF au nom du coach, relus un à un, et tableau du mois. Le tableau demande screens.coach_board."],
    ["screens.coach_review", [S, B], "Coaching : revue de la semaine, sportif par sportif."],
    ["screens.coach_series", [S, A, B], "Coach Ultra : un geste pour plusieurs sportifs, avec vérification, journal et annulation 24 heures. Il faut aussi screens.coach_board et la version 2.28."],
    ["screens.coachanalysis", [S, A], "Coaching : analyses dans le bilan d'un sportif, et faits mis dans le message."],
    ["screens.coachcalendar", [S], "Coaching : calendrier d'un sportif."],
    ["screens.coachexport", [S], "Coaching : fichier CSV du bilan d'un sportif."],
    ["screens.coachtools", [S, A, B], "Coaching : messages, point de la semaine et modèles de séance."],
    ["screens.coachworkspace", [S], "Coaching : tri et recherche dans une longue liste de sportifs."],
    ["screens.commonquest", [S, A], "Quête commune de la semaine."],
    ["screens.consultations", [S], "Votes et idées, dans l'Aide."],
    ["screens.cordee", [S, A, B], "La Grande Cordée."],
    ["screens.cordee_commune", [S, A, B], "Communauté : la Cordée de deux à dix personnes et son ouvrage, les sorties, les réponses et les trois défis, à la place de « Ton équipe ». À ouvrir après screens.atlas."],
    ["screens.cordee_relay", [B], "Grande Cordée : relais de la Sentinelle."],
    ["screens.cordee_reprise", [B], "Grande Cordée : prendre et passer le relais. À ouvrir après screens.cordee_relay."],
    ["screens.cordee_suite", [S, A, B], "Grande Cordée : repartir ensemble après une cordée terminée."],
    ["screens.crete_plan", [S, A], "Page d'un objectif daté : une montagne par semaine, faite des séances du coach ou du programme. Fermé, la courbe d'avant."],
    ["screens.digest", [S, A], "Nouvelles des amis depuis la dernière visite."],
    ["screens.duels", [S, A], "Inviter à un défi par un lien."],
    ["screens.factions", [S], "Les trois factions."],
    ["screens.friendlinks", [S, A, B], "Inviter un ami par un lien personnel."],
    ["screens.garmin", [S, A], "Connecter Garmin."],
    ["screens.garmin_dailies", [S, A], "Total des pas du jour reçu de Garmin. Demande aussi screens.garmin."],
    ["screens.gps", [S], "Site : suivi GPS, itinéraires et outils de parcours."],
    ["screens.gpxterrain", [S], "Relief et montée principale d'une trace GPX."],
    ["screens.hameau", [S, A], "Aventure : le hameau qui prend vie avec les jours actifs, ses habitants, et sa ligne sur l'Accueil. Ne dépend pas de screens.atlas."],
    ["screens.laboratoire", [S, A], "Laboratoire de performances : une question par analyse, compositions et bilan PDF."],
    ["screens.live", [S, A, B], "Séance en direct et Camp de base."],
    ["screens.meme_seance", [S, A, B], "Communauté, Défis : la même séance, chacun son sport. À ouvrir après screens.cordee_commune."],
    ["screens.pantheon", [S], "Panthéon des Titans."],
    ["screens.personnage", [S, A], "Le personnage qui grandit avec les jours actifs : fin de séance, Profil et ligne de l'Accueil. Ne dépend pas de screens.atlas."],
    ["screens.ranking", [S, A], "Classement entre amis."],
    ["screens.routes", [S], "Mes parcours, et la carte dans le détail d'une séance."],
    ["screens.seasons", [S, A], "Saisons de 28 jours."],
    ["screens.structure", [S, A], "Séances structurées : modèles, exercices et plusieurs sports dans une séance."],
    ["screens.traces", [S, A], "Garder le tracé d'un fichier de montre, et les pauses d'une sortie GPS. Sur le site, demande aussi screens.routes ou screens.gps."],
    ["screens.traces_amis", [S, A, B], "Communauté : la case « Montrer le tracé » d'un partage, et le dessin que voient les amis. Rien ne s'affiche tant que le serveur n'a pas la version 2.42."],
    ["screens.trouvailles", [S, A], "Aventure : le carnet de quatre-vingts trouvailles et le compagnon qui grandit, leur ligne sur l'Accueil et leur scène de fin de séance."],
    ["screens.village", [S, A, B], "Aventure : le village vu de dessus, bâti avec les jours actifs. Rien ne s'affiche tant que le serveur n'a pas la version 2.43. Publier le même jour les textes de la case « ouvert.village »."],
    ["screens.worldgoal", [S, A], "Objectif mondial."],
  ].map(([cle, ou, texte]) => ({ cle, ou, texte }));

  /* Une clé qui porte un numéro : son nom complet se crée à la main (mobile/docs/RELEASE.md, § 5). */
  const FAMILLES = [{ motif: /^min_android_version\.(\d{1,9})$/, ou: [A], texte: "Plus petit numéro de version Android accepté : en dessous, l'application demande la mise à jour." }];

  /** L'état d'un drapeau tel que la base le garde ; rien veut dire absent. */
  function etat(drapeau) {
    if (!drapeau) return { code: "absente", texte: "Absente" };
    const part = Number(drapeau.rollout);
    if (drapeau.enabled !== true) return { code: "fermee", texte: "Fermée" };
    if (part === 0) return { code: "fermee", texte: "Fermée (0 %)" };
    return { code: "ouverte", texte: part < 100 ? `Ouverte pour ${part} %` : "Ouverte" };
  }

  /** drapeaux : ceux de la base. lus : toute la liste ci-dessus, avec son état. autres : le reste de la base ; lu : une famille connue. */
  function inventaire(drapeaux) {
    const base = new Map((drapeaux || []).map((d) => [d.key, d])), connus = new Set(DRAPEAUX.map((d) => d.cle));
    const lus = DRAPEAUX.map((d) => ({ ...d, lu: true, drapeau: base.get(d.cle) || null, etat: etat(base.get(d.cle)) }));
    const autres = [...base.values()].filter((d) => !connus.has(d.key)).map((d) => {
      const famille = FAMILLES.find((f) => f.motif.test(d.key));
      return { cle: d.key, ou: famille?.ou || [], texte: famille?.texte || "", lu: Boolean(famille), drapeau: d, etat: etat(d) };
    }).sort((a, b) => a.cle.localeCompare(b.cle));
    return { lus, autres };
  }

  return { DRAPEAUX, FAMILLES, etat, inventaire };
});
