# Données collectées : la liste à recopier chez Apple et chez Google

Une seule liste, lue dans le code le 31/12/2026, pour les builds de sortie : **avec publicité et abonnements**. Rien n'est envoyé d'ici : Théo recopie.
Si une ligne change, changer dans la même demande `mobile/app.config.ts` (`IOS_COLLECTED`), ce fichier et la console.
`mobile/__tests__/iosStoreCompliance.test.ts` et `iosAdsConfig.test.ts` comparent les deux premiers.

**Avant de recopier :** la politique de confidentialité et les conditions doivent dire que l'iPhone a de la publicité et des abonnements. Aujourd'hui elles
ne parlent que d'Android (`docs/SORTIE.md`).

## Apple : App Store Connect › Confidentialité de l'app

- « Collectez-vous des données ? » : **oui**.
- « Utilisées pour vous suivre » : **non**, pour toutes. L'application ne demande pas l'autorisation de suivi et ses annonces ne sont pas personnalisées.
- Lien vers la politique : `https://titan-app.fr/legal_privacy`.

| À cocher chez Apple | Ce que c'est dans TITAN | Lié à la personne | À quoi ça sert | Nom dans le build |
|---|---|---|---|---|
| Coordonnées › Adresse e-mail | le compte | oui | Fonctionnalités de l'app | `EmailAddress` |
| Identifiants › Identifiant utilisateur | numéro de compte, pseudo | oui | Fonctionnalités de l'app | `UserID` |
| **Santé et forme › Santé** | fréquence cardiaque, gêne avant et après, point de la semaine (fatigue, énergie, sommeil, motivation), date de repos après une blessure | oui | Fonctionnalités de l'app | `Health` |
| Santé et forme › Forme physique | séances, sports, durées, distances | oui | Fonctionnalités de l'app | `Fitness` |
| Localisation › Position précise | trace GPS d'une séance que la personne démarre, itinéraires enregistrés | oui | Fonctionnalités de l'app | `PreciseLocation` |
| Contenu utilisateur › E-mails ou SMS | messages d'équipe, messages avec un coach | oui | Fonctionnalités de l'app | `EmailsOrTextMessages` |
| Contenu utilisateur › Contenu de jeu | l'aventure et le village, gardés sur le compte | oui | Fonctionnalités de l'app | `GameplayContent` |
| Contenu utilisateur › Autre contenu | notes de séance, noms d'équipe et de défi, signalements | oui | Fonctionnalités de l'app | `OtherUserContent` |
| **Achats › Historique d'achats** | l'abonnement acheté chez Apple | oui | Fonctionnalités de l'app | `PurchaseHistory` |
| Autres données › Autres types de données | tranche d'âge déclarée | oui | Fonctionnalités de l'app | `OtherDataTypes` |
| Diagnostics › Données de plantage | « Envoyer un rapport », et le kit publicitaire de Google | non | Fonctionnalités de l'app, publicité tierce, analyse | `CrashData` |
| **Localisation › Position approximative** | kit publicitaire de Google, d'après l'adresse IP | non | Publicité tierce | `CoarseLocation` |
| **Identifiants › Identifiant de l'appareil** | kit publicitaire de Google | non | Publicité tierce, analyse | `DeviceID` |
| **Données d'utilisation › Interactions avec le produit** | kit publicitaire de Google | non | Publicité tierce | `ProductInteraction` |
| **Données d'utilisation › Données publicitaires** | kit publicitaire de Google | non | Publicité tierce, analyse | `AdvertisingData` |
| **Diagnostics › Données de performance** | kit publicitaire de Google | oui | Publicité tierce, analyse | `PerformanceData` |

À ne pas cocher : nom, téléphone, adresse, contacts, photos, sons, navigation, recherches, informations financières. Les pas comptés par l'iPhone restent
sur le téléphone. Si les avis sur téléphone s'ouvrent un jour (`TITAN_EXPO_PROJECT_ID`), l'identifiant de l'appareil sert aussi aux fonctionnalités, et
devient lié à la personne.

La liste du kit de Google date du 08/12/2026 : relire [sa page](https://developers.google.com/admob/ios/privacy/data-disclosure) le jour de l'envoi.
Définitions d'Apple : [App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/).

## Google : Play Console › Contenu de l'application › Sécurité des données

- « Collecte ou partage des données » : **oui**. « Chiffrées en transit » : **oui**. « Suppression possible » : **oui**, `https://titan-app.fr/supprimer-mon-compte`.
- Les noms exacts des cases sont à vérifier dans la console.

| Donnée | Collectée | Partagée | Obligatoire | À quoi ça sert |
|---|---|---|---|---|
| Adresse e-mail | Oui | Non | Oui (compte) | gestion du compte, connexion |
| Identifiant d'utilisateur | Oui | Non | Oui | compte, fonctions sociales |
| Nom ou pseudo | Oui | Non (visible des amis choisis) | Oui | fonctionnement de l'application |
| Autres informations personnelles : tranche d'âge déclarée (13-14, ou 15 et plus) | Oui | Non | Oui (création du compte) | gestion du compte, âge minimum |
| **Informations sur la santé : fréquence cardiaque, gêne avant et après, point de la semaine (fatigue, énergie, sommeil, motivation), date de repos après une blessure** | Oui | Non : le point de la semaine n'est vu du coach que si la personne le choisit ; la fréquence cardiaque, la gêne et la date de repos ne lui sont jamais envoyées | Non (accord à part, retirable) | fonctionnement de l'application |
| Informations de forme physique : séances, durées, distances, notes ; pas et séances lus dans Santé Connect | Oui | Non | Non (Santé Connect : accord par source, retirable) | fonctionnement de l'application |
| **Position précise** : la trace d'une séance GPS et les parcours enregistrés | Oui | Non. Notes à ajouter : `PUBLIER_PLAY_CONSOLE.md`, § 4 quinquies | Non (seulement avec le GPS) | fonctionnement de l'application |
| Messages : autres messages dans l'application (équipe, coach) | Oui | Non | Non | fonctionnement de l'application |
| **Activité dans l'application › Autre contenu créé par l'utilisateur, et Autres actions** : noms d'équipe et de défi, signalements, aventure et village | Oui | Non | Non | fonctionnement de l'application |
| Journaux de plantage : « Envoyer un rapport » | Oui | Non | Non (la personne touche le bouton) | analyse : version, écran et type d'erreur, comptés sans compte |
| Historique d'achats | Oui | Non | Oui (pour un abonné) | gestion de l'abonnement |
| **Kit publicitaire de Google** : identifiant de l'appareil ou publicitaire, interactions avec l'application, diagnostics, position approximative | Oui | **Oui** (Google) | Non (selon la réponse au formulaire) | publicité, analyse |
| Photos, contacts, appareil photo, fichiers, historique web | Non | — | — | aucune permission |

La ligne « Activité dans l'application » était à « Non » avant le 31/12/2026. L'aventure et le village sont pourtant gardés sur le compte.
Le statut « partagée » du tracé montré aux amis et du parcours d'une sortie est expliqué au § 4 quinquies du guide Google.
