# 10. Registre de couverture

Ce document dit ce qui a été **vraiment regardé**, ce qui n’a été qu’**analysé dans le code**, et ce qui est resté **inaccessible**. Aucune note n’a été donnée à un écran jamais vu.

## En résumé

| Plateforme | Regardé | Comment | Limite principale |
|---|---|---|---|
| Web téléphone | 40 écrans connectés ou d’entrée, 11 familles de pages publiques, 6 profils | Site construit depuis `main`, servi en local, Chromium 390 × 844 tactile, données inventées | L’audit porte sur `main` au 23/12/2026 (commit `84f7f81e`), construit et servi en local. Le site en ligne (commit `17b2a2fe`, le même jour) a été ouvert ensuite pour comparaison : 17 affichages, sur téléphone et ordinateur, gardés dans `captures/en-ligne/`. Les écrans connectés ont le même code et la même apparence ; seules des pages publiques ont été ajoutées ou changées |
| Web ordinateur | 36 écrans | Même site, 1440 × 900, plus 820 px | Un seul navigateur : Chromium |
| Android | 56 écrans et états | Code réel de l’application, affiché par son **aperçu Web** à 412 × 915 | Ni émulateur, ni téléphone |
| iOS | 8 écrans en aperçu (variante iOS), 1 écran sur vrai simulateur | Aperçu Web 390 × 844 et 375 × 667 ; captures du simulateur faites par la CI pour l’écran Bienvenue, en trois langues et deux tailles | Aucun autre écran vu sur un simulateur |
| HUMAN DESIGN II | 28 écrans | PR 172 construite et servie en local | Non publiée, sert de comparaison |

**Conséquence pour iOS** : pas de note séparée. Les écrans partagent le code d’Android ; les défauts de structure, de texte et de hiérarchie valent pour les deux. Le rendu iOS réel (ombres, barres, clavier, gestes) reste à vérifier.

## Écran par écran

● regardé sur capture et noté · ◐ regardé pendant une session d’utilisation · ○ non vu

| Écran | Web téléphone | Web ordinateur | Aperçu Android | Aperçu iOS | Profils vus |
|---|---|---|---|---|---|
| Accueil (QG) | [●](captures/web-mobile/qg-regular.webp) | [●](captures/web-bureau/qg-regular.webp) | | | nouveau, occasionnel, régulier, avancé, abonné |
| Menu « Plus » | [●](captures/web-mobile/menu-regular.webp) | [●](captures/web-bureau/menu-regular.webp) | | | régulier |
| Nouvelle séance | [●](captures/web-mobile/seance-regular.webp) | [●](captures/web-bureau/seance-regular.webp) | | | nouveau, occasionnel, régulier |
| Saisie course, vélo, natation | [●](captures/web-mobile/course-regular.webp) | [●](captures/web-bureau/course-regular.webp) | | | régulier |
| Saisie musculation | [●](captures/web-mobile/muscu-regular.webp) | [●](captures/web-bureau/muscu-regular.webp) | | | régulier |
| Saisie escalade | [●](captures/web-mobile/bloc-regular.webp) | [●](captures/web-bureau/bloc-regular.webp) | | | régulier |
| Import GPX, FIT, TCX | [◐](captures/parcours/imp-04.webp) | ○ | | | régulier |
| LIVE, préparation | [●](captures/web-mobile/live-regular.webp) | [●](captures/web-bureau/live-regular.webp) | | | régulier |
| LIVE, en cours | [◐](captures/parcours/live-07.webp) [◐](captures/parcours/live-09.webp) | ○ | | | régulier |
| LIVE, fin | [◐](captures/parcours/live-13.webp) | ○ | | | régulier |
| Sortie GPS dans le navigateur | [●](captures/web-mobile/sortie-regular.webp) | [●](captures/web-bureau/sortie-regular.webp) | | | régulier |
| Résultat d’une séance | [◐](captures/parcours/a-14.webp) | ○ | | | régulier |
| Journal, liste | [●](captures/web-mobile/journal-regular.webp) | [●](captures/web-bureau/journal-regular.webp) | | | nouveau, occasionnel, régulier, avancé |
| Journal, calendrier | [●](captures/web-mobile/calendrier-regular.webp) | [●](captures/web-bureau/calendrier-regular.webp) | | | régulier |
| Détail d’une séance | [●](captures/web-mobile/detail-regular.webp) | [●](captures/web-bureau/detail-regular.webp) | | | régulier |
| Semaine (statistiques) | [●](captures/web-mobile/semaine-regular.webp) | [●](captures/web-bureau/semaine-regular.webp) | | | nouveau, occasionnel, régulier, avancé, abonné |
| Records | [●](captures/web-mobile/records-regular.webp) | [●](captures/web-bureau/records-regular.webp) | | | nouveau, occasionnel, régulier, avancé |
| Carrière | [●](captures/web-mobile/carriere-regular.webp) | [●](captures/web-bureau/carriere-regular.webp) | | | nouveau, occasionnel, régulier, avancé |
| Objectifs | [●](captures/web-mobile/objectifs-regular.webp) | [●](captures/web-bureau/objectifs-regular.webp) | | | nouveau, occasionnel, régulier |
| Planning (Prévoir) | [●](captures/web-mobile/prevoir-regular.webp) | [●](captures/web-bureau/prevoir-regular.webp) | | | nouveau, occasionnel, régulier |
| Aventure, chapitre | [●](captures/web-mobile/aventure-regular.webp) | [●](captures/web-bureau/aventure-regular.webp) | | | nouveau, occasionnel, régulier |
| Quêtes | [●](captures/web-mobile/quetes-regular.webp) | [●](captures/web-bureau/quetes-regular.webp) | | | régulier |
| Sentiers (pas) | [●](captures/web-mobile/sentiers-regular.webp) | [●](captures/web-bureau/sentiers-regular.webp) | | | régulier |
| Carnet | [●](captures/web-mobile/carnet-regular.webp) | [●](captures/web-bureau/carnet-regular.webp) | | | régulier |
| Communauté | [●](captures/web-mobile/communaute-regular.webp) | [●](captures/web-bureau/communaute-regular.webp) | | | nouveau, occasionnel, régulier |
| Profil | [●](captures/web-mobile/profil-regular.webp) | [●](captures/web-bureau/profil-regular.webp) | | | nouveau, occasionnel, régulier, avancé, abonné |
| Réglages | [◐](captures/parcours/reg-04.webp) [◐](captures/parcours/desk-07.webp) | ◐ | | | régulier |
| Mon Atelier | [●](captures/web-mobile/atelier-regular.webp) | [●](captures/web-bureau/atelier-regular.webp) | | | nouveau, occasionnel, régulier, abonné |
| Coaching, côté sportif | [●](captures/web-mobile/coaching-regular.webp) | [●](captures/web-bureau/coaching-regular.webp) | | | nouveau, régulier |
| Espace coach | [●](captures/web-mobile/coach-regular.webp) | [●](captures/web-bureau/coach-regular.webp) | | | régulier |
| TITAN+ dans l’application | [●](captures/web-mobile/plus-regular.webp) | [●](captures/web-bureau/plus-regular.webp) | | | régulier, abonné, visiteur |
| Assistance | [●](captures/web-mobile/aide-regular.webp) | [●](captures/web-bureau/aide-regular.webp) | | | régulier, visiteur |
| Toutes les fonctions | [●](captures/web-mobile/fonctions-regular.webp) | [●](captures/web-bureau/fonctions-regular.webp) | | | régulier |
| Hors ligne | [◐](captures/parcours/err-01.webp) [◐](captures/parcours/err2-01.webp) [◐](captures/parcours/err3-01.webp) | ○ | | | régulier |
| Page introuvable | [●](captures/web-mobile/introuvable-visitor.webp) | ○ | | | visiteur |
| Connexion | [●](captures/web-mobile/login-visitor.webp) | [●](captures/web-bureau/login-visitor.webp) | | | visiteur |
| Création de compte | [◐](captures/parcours/v-06.webp) | ○ | | | régulier |
| Par quoi commences-tu ? | [●](captures/web-mobile/onboarding-visitor.webp) | [●](captures/web-bureau/onboarding-visitor.webp) | | | visiteur |
| Mot de passe oublié | [●](captures/web-mobile/motdepasse-visitor.webp) | ○ | | | visiteur |
| Recours | [●](captures/web-mobile/recours-visitor.webp) | ○ | | | visiteur |
| Accueil public | [●](captures/web-mobile/accueil-visitor.webp) | [●](captures/web-bureau/accueil-visitor.webp) | | | visiteur |
| Fonctionnalités | [●](captures/web-mobile/fonctionnalites-visitor.webp) | [●](captures/web-bureau/fonctionnalites-visitor.webp) | | | visiteur |
| Les sports | [●](captures/web-mobile/sports-visitor.webp) | [●](captures/web-bureau/sports-visitor.webp) | | | visiteur |
| Pour les coachs | [●](captures/web-mobile/coachs-visitor.webp) | [●](captures/web-bureau/coachs-visitor.webp) | | | visiteur |
| Bien démarrer | [●](captures/web-mobile/debuter-visitor.webp) | ○ | | | visiteur |
| Niveaux et XP | [●](captures/web-mobile/niveaux-visitor.webp) | [●](captures/web-bureau/niveaux-visitor.webp) | | | visiteur |
| Nouveautés | [●](captures/web-mobile/nouveautes-visitor.webp) | ○ | | | visiteur |
| Guides par sport (6 pages) | [●](captures/web-mobile/suiviEscalade-visitor.webp) | ○ | | | visiteur |
| Calcul du volume | [●](captures/web-mobile/calcul-visitor.webp) | ○ | | | visiteur |
| Pages légales | [●](captures/web-mobile/legal-visitor.webp) | ○ | | | visiteur |
| Supprimer mon compte | [●](captures/web-mobile/supprimer-visitor.webp) | ○ | | | visiteur |
| Bienvenue | | | [●](captures/android/welcome.webp) | [● réel](captures/ios-reel/large-fr.webp) | régulier |
| Connexion | | | [●](captures/android/login.webp) | ○ | régulier |
| Création de compte | | | [●](captures/android/signup.webp) | ○ | régulier |
| Par quoi commences-tu ? | | | [●](captures/android/onboarding_state_new.webp) | ○ | régulier |
| Visite guidée (4 étapes) | | | [●](captures/android/tour.webp) | ○ | régulier |
| Bien démarrer (12 étapes) | | | [●](captures/android/guide.webp) | ○ | régulier |
| QG | | | [●](captures/android/qg.webp) | [●](captures/ios-apercu/qg.webp) | régulier, vide |
| QG, « Mon suivi personnel » ouvert | | | [●](captures/android/qg_mon_suivi_personnel.webp) | ○ | régulier |
| Séance (choix) | | | [●](captures/android/record.webp) | [●](captures/ios-apercu/record.webp) | régulier |
| Saisie course | | | [●](captures/android/sessionform_sport_running.webp) | [●](captures/ios-apercu/sessionform_sport_running.webp) | régulier |
| Saisie musculation | | | [●](captures/android/sessionform_sport_muscu_gym.webp) | [●](captures/ios-apercu/sessionform_sport_muscu_gym.webp) | régulier |
| Sortie GPS, préparation | | | [●](captures/android/gpsrecord_sport_running.webp) | ○ | régulier |
| Résultat | | | [●](captures/android/sessionresult_eventid_record.webp) | ○ | régulier |
| Balise allumée | | | [●](captures/android/world_id_aube_allumer_la_balise.webp) | ○ | régulier |
| Mes parcours | | | [●](captures/android/routes.webp) | ○ | régulier |
| Créer un parcours | | | [●](captures/android/routeplanner.webp) | ○ | régulier |
| Mes points | | | [●](captures/android/places.webp) | ○ | régulier |
| Envois en attente | | | [●](captures/android/pending.webp) | ○ | régulier |
| Progrès, semaine | | | [●](captures/android/progress.webp) | [●](captures/ios-apercu/progress.webp) | régulier, vide |
| Progrès, tendances | | | [●](captures/android/progress_tendances.webp) | ○ | régulier |
| Progrès, maîtrise | | | [●](captures/android/progress_maitrise.webp) | ○ | régulier |
| Journal | | | [●](captures/android/journal.webp) | ○ | régulier, vide |
| Détail d’une séance | | | [●](captures/android/sessiondetail.webp) | ○ | régulier |
| Corriger une séance | | | [●](captures/android/sessionedit.webp) | ○ | régulier |
| Records | | | [●](captures/android/records.webp) | ○ | régulier, vide |
| Carrière | | | [●](captures/android/career.webp) | ○ | régulier, vide |
| Objectifs | | | [●](captures/android/goals.webp) | ○ | régulier, vide |
| Semaine type | | | [●](captures/android/plan.webp) | ○ | régulier |
| Mes pas | | | [●](captures/android/steps.webp) | ○ | régulier |
| Rétro de l’année | | | [●](captures/android/retro.webp) | ○ | régulier |
| Aventure | | | [●](captures/android/adventure.webp) | [●](captures/ios-apercu/adventure.webp) | régulier, vide |
| Un monde | | | [●](captures/android/world_id_marees.webp) | ○ | régulier |
| Les Sentiers du Titan | | | [●](captures/android/sentiers.webp) | ○ | régulier |
| Amis | | | [●](captures/android/community.webp) | [●](captures/ios-apercu/community.webp) | régulier, vide |
| Moments | | | [●](captures/android/community_moments.webp) | ○ | régulier |
| Défis | | | [●](captures/android/community_defis.webp) | ○ | régulier |
| Guilde | | | [●](captures/android/community_guilde.webp) | ○ | régulier |
| Profil | | | [●](captures/android/profile.webp) | [●](captures/ios-apercu/profile.webp) | régulier, vide |
| Atelier | | | [●](captures/android/atelier.webp) | ○ | régulier |
| Carte publique | | | [●](captures/android/publiccard.webp) | ○ | régulier |
| Réglages | | | [●](captures/android/settings.webp) | ○ | régulier |
| Compte | | | [●](captures/android/account.webp) | ○ | régulier |
| Confidentialité | | | [●](captures/android/privacy.webp) | ○ | régulier |
| Rappels | | | [●](captures/android/notifications.webp) | ○ | régulier |
| Supprimer mon compte | | | [●](captures/android/deleteaccount.webp) | ○ | régulier |
| Mes sports | | | [●](captures/android/sports.webp) | ○ | régulier |
| Sources et capteurs | | | [●](captures/android/sources.webp) | ○ | régulier |
| Garmin | | | [●](captures/android/garmin.webp) | ○ | régulier |
| Importer mon historique | | | [●](captures/android/historyimport.webp) | ○ | régulier |
| TITAN+ | | | [●](captures/android/titanplus.webp) | ○ | régulier |
| Assistance | | | [●](captures/android/help.webp) | ○ | régulier |
| Toutes les fonctions | | | [●](captures/android/fonctions.webp) | ○ | régulier |
| TITAN sur le site | | | [●](captures/android/webhub.webp) | ○ | régulier |
| À propos | | | [●](captures/android/about.webp) | ○ | régulier |
| Informations légales | | | [●](captures/android/legal.webp) | ○ | régulier |
| Envoyer un retour | | | [●](captures/android/feedback.webp) | ○ | régulier |

Total : 51 écrans Web sur téléphone, 36 sur ordinateur, 56 écrans Android en aperçu, 9 écrans iOS dont un seul sur simulateur réel.

## Vu sur le site en ligne

| Page | Téléphone | Ordinateur |
|---|---|---|
| Accueil public, Connexion | [●](captures/en-ligne/accueil-public-390.webp) [●](captures/en-ligne/login-390.webp) | [●](captures/en-ligne/accueil-public-1440.webp) |
| Accueil connecté, Nouvelle séance, Semaine | [●](captures/en-ligne/aujourdhui-390.webp) [●](captures/en-ligne/training-390.webp) [●](captures/en-ligne/stats-390.webp) | [●](captures/en-ligne/aujourdhui-1440.webp) |
| Communauté, Aventure, Profil | [●](captures/en-ligne/social-390.webp) [●](captures/en-ligne/adventure-390.webp) [●](captures/en-ligne/profile-390.webp) | |
| Pages publiques récentes : outils sportifs, calcul d’allure, 1RM, alternative à Strava, carnet à imprimer | [●](captures/en-ligne/outils_sport-390.webp) [●](captures/en-ligne/calcul_allure_course-390.webp) [●](captures/en-ligne/calcul_1rm_musculation-390.webp) [●](captures/en-ligne/alternative_strava-390.webp) [●](captures/en-ligne/modele_carnet_entrainement-390.webp) | [●](captures/en-ligne/outils_sport-1440.webp) [●](captures/en-ligne/calcul_allure_course-1440.webp) |

Les pages récentes ne sont pas notées dans le document 02 : elles sont arrivées en ligne pendant l’audit. Avis rapide : les outils de calcul sont les meilleures pages publiques du site (l’outil est utilisable tout de suite, le résultat est grand, le texte vient après). À garder telles quelles, avec le nouvel habillage. L’outil d’accueil des 18 calculs est une liste de liens sans image : à simplifier.

## Tailles d’écran

| Largeur | Ce qui a été regardé |
|---|---|
| 320 px | 5 écrans clés, session `w320` |
| 360 px | 5 écrans clés, session `w360` |
| 390 px | Tout |
| 412 px | Application, tout |
| 820 px | 5 écrans clés, session `w820` |
| 1440 px | 36 écrans |

## Parcours faits en vrai geste, sans adresse

Découvrir le site et s’inscrire, première séance en visiteur, séance habituelle, LIVE du début à la fin, import GPX, retrouver une séance, comprendre sa progression, objectif, planification, aventure, ami, défi, réglages, exploration sur ordinateur, erreurs et hors ligne. Seize parcours, plus de cent quatre-vingts captures, dont les principales sont dans [captures/parcours](captures/parcours/).

**Sur l’application native**, les parcours ont été suivis écran par écran dans l’aperçu, pas au doigt sur un téléphone. Le nombre de touchers natifs est donc une lecture, pas une mesure.

## Analysé dans le code seulement

| Élément | Pourquoi |
|---|---|
| Page `/defi` avec un lien valide | Demande un vrai lien créé par le serveur ; seul l’état « lien absent » a été vu |
| Application : Événements, Capsules, espace coach remplis | L’aperçu les montre vides |
| Application : séance LIVE en cours | L’aperçu affiche un écran incomplet |
| Vraie sortie GPS, service en arrière-plan | Demande un téléphone |
| Santé Connect, Garmin connecté, capteurs | Demandent un appareil ou un compte |
| Achat et gestion d’abonnement | Demandent Google Play ou l’App Store |
| Affichage réel des publicités | Demande l’application publiée |
| E-mails, notifications reçues | Aucun envoi réel n’a été fait |
| Mot de passe oublié après l’e-mail | Même raison |
| Rencontres, agenda et saisons de clubs, relais de cordée, suivi et bilans de coach | Drapeaux absents en production : personne ne les voit aujourd’hui |

## Non accessible

| Élément | Raison | Comment le lever |
|---|---|---|
| Un vrai compte connecté sur https://titan-app.fr | Les écrans connectés en ligne ont été vus avec le vrai code du site et des données simulées, base de données coupée | Un compte de recette, avec l’accord du propriétaire |
| Simulateur iOS et émulateur Android de la CI | Les archives de captures sont sur un hôte bloqué par le réseau de cette session | Télécharger les archives des exécutions 48404128714 (iOS) et 48406652709 (Android), ou autoriser l’hôte |
| Applications concurrentes | Pas d’accès aux applications ; l’étude s’appuie sur des sources écrites | Un essai de deux semaines par une personne |
| Page d’administration | Hors du public visé ; non auditée | Audit séparé |
| Allemand et anglais | Vus sur l’écran Bienvenue et quelques pages publiques seulement | Contrôle en L10 |
| VoiceOver, TalkBack, gestes, clavier réel, vibration | Demandent un appareil | Contrôle à chaque lot |
| Safari et Firefox | Seul Chromium est installé | Contrôle à chaque lot |
| Vraies personnes | Aucun test avec des sportifs n’a été fait | Cinq personnes, cinq tâches, prévu au plan |

## Défauts écartés, car dus au banc d’essai

Pour ne pas accuser TITAN à tort, ces observations ont été retirées : dates au format anglais dans l’aperçu natif (langue du navigateur), « Mes 100 km de novembre » en décembre (données simulées), « Les parcours ne sont pas disponibles » (réponse non simulée), lien d’évitement visible sur les captures longues.

## Appels au vrai serveur

Le 23/12/2026, une seule requête de lecture, sur la table des drapeaux de production, pour montrer les mêmes écrans que le public. Aucune donnée personnelle, aucune écriture, aucun compte créé. Le même jour, 17 affichages de pages de `titan-app.fr` (fichiers du site seulement, environ 500, plus `/build-info.json`), avec Supabase, la mesure d’audience et la publicité coupés : aucune requête n’a atteint la base. Toutes les autres pages ont été ouvertes en local avec le réseau externe coupé.

## Refaire les relevés

`node tools/build-public.mjs`, `node tools/serve-public.mjs 4173`, puis [outils/relever.mjs](outils/relever.mjs) pour les captures et les mesures, [outils/piloter.mjs](outils/piloter.mjs) pour les parcours.
