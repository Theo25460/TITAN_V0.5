# Fonction principale des 63 pages et des 61 noms de route mobile

Regroupement par décision de conception, y compris les conteneurs. Les colonnes de droite indiquent la cible ou la contrainte à préserver, sans attribuer un défaut à chaque page. Les routes avec barre oblique appartiennent au web. Les autres sont les noms de navigation mobile. Consulter [la table web](web.csv) et [la table mobile](navigation.csv) pour les fichiers, puis les [budgets de parcours](../08_SIMPLIFICATION_UX.md).

| Pages ou écrans | Objectif | Action dominante | Arbitrage de composition | Fiches liées |
|---|---|---|---|---|
| `/` · `/en/` · `/de/` | Comprendre TITAN | Essayer avec un sport | Chiffre et résultat avant les rangs. Garder les mentions de traduction. | P01–03 |
| `/fonctionnalites` · `/suivi-sportif` · `/journal-entrainement` | Comparer les usages | Ouvrir un exemple | Classer par besoin avant les fonctionnalités et relier le bon sport. | P04 |
| `/carnet-musculation` · `/suivi-velo` · `/suivi-escalade` · `/journal-course-a-pied` | Vérifier une discipline | Saisir ce sport | Série, distance, cotation ou allure en premier. Historique en second. | P04 |
| `/sports` | Retrouver une pratique | Filtrer ou choisir | Recherche puis familles, accès complet sans JavaScript. | P04 |
| `/aventures-sportives` · `/niveaux-et-xp` · `/defis-sportifs` | Comprendre une règle | Explorer le monde ou le défi | Un cas résolu, condition et plafond avant le détail des règles. | P02 M09 |
| `/progression-sportive` · `/motivation-sport` | Comprendre un progrès | Voir une semaine | Garder une comparaison sourcée. Détails et pause sur demande. | P02 W04 |
| `/pour-les-coachs` · `/partenariats` | Évaluer un suivi ou une coopération | Ouvrir le parcours correspondant | Isoler les places et le consentement du formulaire de partenariat. | P05 W07 |
| `/titan-plus` · `TitanPlus` | Comparer un droit | Gérer ou comparer | Statut et restauration avant catalogue, tarifs selon canal. | P05 IO01 AN03 |
| `/changelog` | Retrouver une nouveauté | Choisir une version | Dernière date puis changements groupés par usage, archives accessibles. | P04 |
| `/debuter-titan` · `/de/erste-schritte` · `/en/getting-started` · `Tour` · `Guide` | Découvrir le produit | Essayer ou passer | Séance exemple, sommaire de tâches et reprise disponibles. | M10 |
| `/service` · `/en/support` · `/de/hilfe` · `Help` · `Feedback` · `WebHub` | Obtenir de l’aide | Trouver le sujet | Recherche par geste, canal annoncé et retour conservé. | P08 M10 |
| `/legal_cgu` · `/legal_privacy` · `/legal_hub` · `/legal_mentions` · `/de/datenschutz` · `/en/privacy` · `/regles-communaute` · `/comprendre-mes-donnees` · `Legal` · `About` | Comprendre ses droits | Aller à une rubrique | Sommaire, version et texte complet. Retour accessible. Tester les langues longues. | P06 |
| `/404` · `/dynamic-page` · `/network-error` | Sortir d’une impasse | Réessayer ou revenir | Cause et destination sûre. Tester le mode hors ligne sans fausse promesse de reprise. | P08 D02 |
| `/admin` · `/recours` | Gérer une restriction | S’identifier ou consulter la procédure | Garde seule examinée. Ne rien exposer avant autorisation. Recette avec rôle dédié requise. | D02 |
| `/supprimer-mon-compte` · `/de/konto-loeschen` · `/en/delete-account` · `DeleteAccount` | Comprendre la suppression | Exporter puis confirmer | Séparer irréversibilité et abonnement, accès à la gestion selon store. | IO01 AN03 |
| `/login` · `/update-password` · `Login` · `Signup` · `Forgot` · `Welcome` · `SaveAccount` | Accéder à son compte | Continuer ou récupérer | Conserver le contexte, accord explicite et erreur par champ. | P07 |
| `/onboarding` · `Onboarding` · `Sports` | Commencer | Choisir le sport | Préselection avant catalogue. Reporter cadence et personnalisation facultative. | P03 M02 |
| `/aujourdhui` · `QG` · `Tabs` | Décider maintenant | Reprendre ou enregistrer | Dernière sortie, action et semaine. Aventure ensuite. | W01 M01 |
| `/fonctions` · `Fonctions` | Trouver une action rare | Chercher par synonyme | Afficher les raccourcis disponibles, masquer les options fermées. | N01 |
| `/training` · `Record` · `SessionForm` · `SessionEdit` | Créer ou corriger | Choisir le mode puis valider | Données minimales avant détails. Identité de la séance toujours visible en édition. | W05 M02 M03 |
| `/sortie` · `GpsRecord` | Suivre l’activité | Démarrer ou reprendre | Signal et pause prioritaires. Le web fermé propose un retour à la saisie. | M05 |
| `Routes` · `Route` · `RoutePlanner` · `Places` | Préparer un tracé | Importer, créer ou choisir un point | Mode et destination d’abord. Montrer la provenance et le statut local. Route invalide seulement simulée. | M05 M06 |
| `/seance-live` · `LiveSession` · `Camp` | Suivre une séance guidée | Choisir l’intention | Attente explicite et sortie. Lors du jeu, garder les commandes de score devant les effets. | M13 |
| `SessionResult` · `Pending` · `SessionDetail` · `ShareStory` | Vérifier une séance | Consulter le statut | Séparer envoi et récompense. Aperçu avant partage. Conserver masquage de la trace et contrôle du contenu. | M04 W06 |
| `/journal` · `Journal` · `JournalTab` · `HistoryImport` | Retrouver ses séances | Consulter ou importer | Liste immédiatement lisible et accès aux archives. Prévisualiser les doublons avant import. | W02 W03 |
| `/stats` · `/records` · `/carriere` · `Progress` · `Records` · `Career` · `Retro` | Lire une évolution | Ouvrir la source | Dates et unités avant narration. Séparer record et comparaison de période. | W04 M07 |
| `/objectifs` · `/prevoir` · `Goals` · `Plan` | Préparer la semaine | Ajouter un créneau ou objectif | Un jour, une durée, un sport. Le bilan vient avec les données. | W08 A02 |
| `/adventure` · `Adventure` · `World` · `Sentiers` · `Events` | Progresser dans un monde | Lire la prochaine condition | Choix unique ou chapitre en cours. Sentiers liés aux pas et séparés de l’XP. | M09 |
| `/social` · `/defi` · `Community` · `CommunityTab` · `Coach` · `/coaching` | Interagir ou suivre | Ouvrir l’invitation ou le sportif | Consentement, identité et périmètre visibles avant l’action. Conserver signalement et révocation. | W07 W10 |
| `/profile` · `/athlete` · `Profile` · `PublicCard` · `Privacy` · `Capsules` | Gérer son identité | Choisir la visibilité | Séparer mon profil, aperçu public, lettres privées et contrôles de visibilité. | W09 |
| `/boutique` · `Atelier` | Personnaliser | Essayer un objet | Aperçu de l’équipement, prix ou statut et validation explicite. | M08 |
| `Account` · `Settings` · `Notifications` | Configurer son compte | Changer une préférence | Regrouper langue et interactions, conserver rappels volontaires et sortie sensible séparée. | M12 IO05 |
| `Sources` · `Garmin` · `HealthConnect` · `Steps` | Comprendre une mesure | Choisir une source | Distinguer indisponible, autorisé, synchronisé et archivé, avec date de dernière valeur. | M11 AN02 IO04 |
