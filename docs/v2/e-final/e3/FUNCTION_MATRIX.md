# E3 — Matrice des fonctions sur iPhone

Colonnes : **Code** = présent dans le candidat ; **Ordinateur** = prouvé par un test automatique ; **iPhone** = vu sur un
appareil. Aucune ligne n'a « oui » dans la colonne iPhone : il n'y avait pas d'appareil. C3 avait vu l'accueil du build
réel sur simulateur (captures `mobile/docs/c3-captures/`).

| Fonction | Rôle concerné | Code | Ordinateur | iPhone | Écart avec Android / Web |
|---|---|---|---|---|---|
| Accueil, « Découvrir » sans compte | visiteur | oui | oui | accueil vu par C3 (simulateur) | aucun |
| Inscription, connexion e-mail | joueur | oui | oui | non | pas de connexion Google sur iPhone (choix C1, règle 4.8 sans objet) |
| Mot de passe oublié, renvoi | joueur | oui | oui | non (P1 ouvert) | même serveur |
| Séance manuelle, hors ligne, synchronisation | joueur | oui | oui | non | aucun |
| Séance GPS, écran verrouillé | joueur | oui | oui (logique) | non (P1 ouvert) | autorisation « pendant l'utilisation » |
| Pas, Santé Connect | joueur | absent par choix | oui (absence testée) | non | propre à Android ; HealthKit non proposé |
| Garmin | joueur | par le site | — | non | Web de secours |
| Journal, Progrès, Carrière | joueur | oui | oui | non | textes iPhone sans mention Android |
| Aventure, Atelier | joueur | oui | oui | non | carte de bonus publicitaire iPhone seulement, fermée par défaut |
| Communauté : amis, Moments, défis, guildes | joueur | oui | oui | non | aucun |
| Signaler, Bloquer | joueur | oui (drapeaux fermés) | oui | non | aussi sur Android ; Duo, cordée, clubs, intentions, athlètes du coach ajoutés ; page d'administration « Signalements des membres » |
| Chat de guilde | joueur | selon drapeau existant | oui | non | signalement de message par la proposition C2 |
| TITAN+, Coach, Coach Ultra — achat | joueur, coach | oui (build et serveur fermés) | oui (synthétique) | non (P1 ouvert) | App Store au lieu de Google Play ou Paddle |
| Abonnement pris ailleurs reconnu | abonné | oui | oui | non | aucun |
| Restaurer, gérer l'abonnement | abonné | oui | oui | non | feuille Apple |
| Espace coach | coach | par le site (lien dans Confidentialité) | — | non | comme Android |
| Publicité bannière et native | joueur gratuit | oui (build fermé) | oui | non (P1 ouvert) | cadence iPhone propre : 210 s, pas d'interstitiel |
| Publicité avec récompense | joueur gratuit | oui (build et serveur fermés) | oui | non | iPhone seulement |
| Aucune publicité pour un abonné | abonné | oui | oui | non | même règle |
| Notifications locales | joueur | oui | oui | non | aucun |
| Langues FR, EN, DE | tous | oui | oui (catalogues) | accueil vu par C3 | récits des mondes 2 à 4 en français (transmis) |
| Export des données, suppression du compte | joueur | oui | oui | non | iPhone : bouton « Gérer mon abonnement » si le build vend des abonnements ; adresse du support si aucune app Mail |
| Espace coach (offres) | coach | oui (build achats) | oui | non | iPhone : « Voir les offres Coach » mène à l'achat App Store |
| Séance live (voies) | joueur | oui | oui | non | noms et accroches traduits ; récit live encore en français en EN/DE (E3-26) |
| Liens universels | tous | prêt, sans Team ID | — | non | liens ouverts dans Safari d'ici là |
| Administration | équipe | sur le site seulement | — | — | hors application |
| Build signé, TestFlight | propriétaire | workflow prêt | câblage testé | non (jamais exécuté) | — |
