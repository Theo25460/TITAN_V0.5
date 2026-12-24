/* TITAN · Les textes des écrans Web connectés, en français (PLT-07). Un écran n'écrit aucun texte lui-même : il demande une clé.
   Le Web connecté reste en français ; ce fichier unique suffit à préparer une autre langue. Règles d'écriture : une phrase, douze
   mots ; tutoiement ; aucune règle de calcul ; rien quand tout va bien (docs/human-design-iii/09, « Écriture »). */
(function (root) {
  "use strict";
  const TEXTES = {
    commun: {
      fermer: "Fermer",
      retour: "Retour",
      annuler: "Annuler",
      reessayer: "Réessayer",
      toutVoir: "Tout voir",
      chargement: "Chargement",
      periode: "Période",
      valeur: "Valeur",
      aucuneMesure: "Aucune mesure",
      sport: "Sport",
    },
    ressenti: {
      titre: "Ressenti",
      vide: "À régler",
      valeur: "{n}, {nom}",
      noms: ["très facile", "très facile", "facile", "facile", "soutenu", "soutenu", "dur", "dur", "maximal", "maximal"],
    },
    serie: {
      derniere: "Dernière fois",
      kilos: "kg",
      repetitions: "reps",
      numero: "Série",
      charge: "Charge de la série {n}, en kilos",
      nombre: "Répétitions de la série {n}",
      faite: "Série {n} faite",
    },
    semaine: {
      nom: "Ta semaine",
      aujourdhui: "aujourd’hui",
      fait: "fait",
      prevu: "prévu",
      repos: "repos",
    },
    etats: {
      attente: { un: "{n} séance en attente", plusieurs: "{n} séances en attente" },
      horsLigne: "Hors ligne",
    },
    notifications: {
      ami: "{nom} te demande en ami",
      accepter: "Accepter",
      defi: "Défi reçu : {nom}",
      relever: "Relever",
      jusquau: "jusqu’au {jour}",
      seance: "{coach} te propose {seance}",
      message: "{coach} t’a écrit",
      voir: "Voir",
      vide: "Rien ne t’attend.",
      inviter: "Inviter un ami",
      visiteur: "Les demandes d’amis et les défis arrivent ici.",
      erreur: "Tes notifications n’ont pas pu être chargées.",
      horsLigne: "Tes notifications reviennent avec le réseau.",
      amiFait: "{nom} fait partie de tes amis",
      defiFait: "Défi relevé",
      echec: "Ta réponse n’est pas partie. Réessaie.",
      dejaFait: "Cette demande n’existe plus.",
    },
    reglages: {
      rubriques: "Rubriques des réglages",
      sport: "Sport",
      application: "Application",
      donnees: "Mes données",
      compte: "Compte",
      sports: "Mes sports",
      sportsVide: "Aucun",
      sportsNombre: { un: "{n} sport", plusieurs: "{n} sports" },
      sportsAide: "Tes sports s’affichent en premier quand tu notes une séance.",
      sportsCherche: "Ajouter un sport",
      sportsRien: "Aucun sport ne porte ce nom.",
      jours: "Jours visés par semaine",
      joursValeur: { un: "{n} jour", plusieurs: "{n} jours" },
      joursAide: "Une semaine est tenue quand tu bouges ce nombre de jours.",
      sources: "Sources",
      sourcesAucune: "Aucune",
      sourcesLecture: "Vérification",
      sourcesIndisponibles: "Non vérifiées",
      sourcesVide: "Aucune source n’est reliée à ton compte.",
      sourcesErreur: "Tes sources n’ont pas pu être vérifiées.",
      animations: "Animations réduites",
      importer: "Importer",
      importerSortie: "Une sortie",
      importerSortieDetail: "Un fichier GPX",
      importerHistorique: "Un historique",
      importerHistoriqueDetail: "Export TITAN, CSV ou Strava",
      exporter: "Exporter",
      exporterTout: "Toutes mes données",
      exporterToutDetail: "Fichier JSON",
      exporterToutLocal: "Fichier JSON, données de cet appareil",
      exporterSeances: "Mes séances",
      exportEnCours: "Préparation du fichier…",
      envois: "Envois en attente",
      envoisNombre: { un: "{n} séance", plusieurs: "{n} séances" },
      confidentialite: "Confidentialité",
      confidentialiteAmis: "Partagé avec mes amis",
      confidentialitePrive: "Privé",
      frequentation: "Mesure de fréquentation",
      frequentationDetail: "Google Analytics",
      cache: "Vider le cache",
      cacheDetail: "Tes séances en attente sont conservées",
      identite: "Nom et e-mail",
      identiteNom: "Nom affiché",
      identiteEmail: "E-mail",
      identiteCourt: "Ton nom a besoin de deux caractères au moins.",
      identiteFait: "Nom enregistré",
      enregistrer: "Enregistrer",
      motDePasse: "Mot de passe",
      motDePasseAide: "Tu reçois un lien par e-mail pour en choisir un nouveau.",
      motDePasseBouton: "Recevoir le lien",
      motDePasseFait: "Lien envoyé. Regarde tes e-mails.",
      motDePasseErreur: "Le lien n’est pas parti. Réessaie dans un moment.",
      abonnement: "Abonnement",
      abonnementActif: "TITAN+",
      abonnementGratuit: "Gratuit",
      abonnementInconnu: "Non vérifié",
      aide: "Aide",
      legal: "Informations légales",
      deconnexion: "Se déconnecter",
      supprimer: "Supprimer mon compte",
      effacer: "Effacer mes séances de découverte",
      creer: "Créer un compte",
      connexion: "J’ai déjà un compte",
      decouverte: "Tes séances restent sur cet appareil. Rien n’est envoyé sans compte.",
    },
  };

  /** « etats.attente » et { n: 2 } donnent « 2 séances en attente ». Une clé inconnue s'affiche telle quelle : elle se voit.
      @param {string} cle @param {Record<string, string | number>} [valeurs] */
  function texte(cle, valeurs = {}) {
    let v = String(cle).split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), /** @type {any} */ (TEXTES));
    if (v && typeof v === "object" && "plusieurs" in v) v = Math.abs(Number(valeurs.n)) >= 2 ? v.plusieurs : v.un;
    if (typeof v !== "string") return String(cle);
    return v.replace(/\{(\w+)\}/g, (m, k) => (k in valeurs ? String(valeurs[k]) : m));
  }

  root.TITAN_TEXTES = TEXTES;
  root.titanTexte = texte;
  if (typeof module !== "undefined") module.exports = { TEXTES, texte };
})(typeof window === "undefined" ? globalThis : window);
