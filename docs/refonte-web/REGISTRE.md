# Registre de la refonte Web

Les identifiants reprennent [les fiches de l’audit](https://github.com/Theo25460/TITAN_V0.5/tree/audit/ux-ui-excellence/docs/ux-ui-excellence). Les volets Android et iOS des fiches communes restent ouverts. **Vérifié** indique un résultat reproduit localement dans le périmètre décrit. **Partiel** indique une modification en place avec au moins un critère encore à valider ou à améliorer. Ces statuts ne valent pas autorisation de mise en production.

Les liens des colonnes de preuve ouvrent des vues comparées. Les [mesures par fenêtre](largeurs.csv), [intitulés des tests navigateur](parcours.csv) et [conditions de mesure](VALIDATION.md) complètent les images.

[Complément du 15 décembre](reprise-15/README.md) · Les contrôles antérieurs restent consultables.

## Fondations et site

| Fiche | Statut | Intervention et contrôle |
|---|---|---|
| D01 | Partiel | Titres de travail compacts, chiffres tabulaires, fonds liés au territoire, lignes continues dans le [Journal](captures/journal.jpg) et les [Records](captures/records.jpg). Il reste des encadrés dans les formulaires secondaires. |
| P01 | Vérifié | [Accueil](captures/index.jpg) ouvert sur une performance explicitement fictive, 47 min 12 sur 10 km et gain de 1 min 51. Essai visible avec et sans [bandeau de consentement](captures/consent.jpg). |
| P02 | Vérifié localement | 5 339 px et 487 mots visibles à 390 px, sous les deux plafonds de l’audit. Les [mondes](captures/worlds.jpg), fonctions et explications détaillées prolongent l’essai. Les 47 destinations de l’accueil et son JSON-LD sont conservés. [Comparaison](seo.csv). La visibilité dans les moteurs reste à suivre. |
| P03 | Vérifié | [Essai](captures/trial.jpg) avec sport, ressenti et résultat groupés. Vélo vers 32 km en 1 h 15, essai sans requête, choix cycling transmis à l’entrée et à la connexion. Contrôles m1-conversion. |
| P04 | Vérifié | [Reprise du 15](reprise-15/sports.jpg) · [Catalogue](captures/sports.jpg) de 260 sports avec familles HTML, filtre avec accents et état vide. [Gravel](captures/gravel.jpg), [vélo](captures/suivi-velo.jpg), [course](captures/journal-course-a-pied.jpg), [musculation](captures/carnet-musculation.jpg) et [escalade](captures/suivi-escalade.jpg) illustrent les parcours. |
| P05 | Partiel | [Reprise du 15](reprise-15/titan-plus.jpg) · [TITAN+](captures/titan-plus.jpg) compare 5 et 20 routines dès l’ouverture. Classique, TITAN+, Coach et Ultra dans l’ordre, disponibilité séparée de la comparaison. Les achats réels et tarifs des boutiques ne sont pas testés ici. |
| P06 | Vérifié | Le titre de la [confidentialité allemande](captures/de-datenschutz.jpg) se recompose. Les tables disposent de leur propre zone de défilement au clavier. Comparaison des [versions allemande](captures/allemand.jpg) et [anglaise](captures/anglais.jpg). |
| P07 | Partiel | [Connexion](captures/login.jpg), [inscription](captures/signup.jpg) et [premier sport](captures/onboarding.jpg). Conditions obligatoires et statistiques facultatives distinguées, retours de navigation testés sur scénarios locaux. Aucun vrai courriel, fournisseur OAuth ou compte créé. |
| P08 | Partiel | [Assistance](captures/service.jpg), [mot de passe](captures/acces.jpg), [404](captures/404.jpg), [lien dynamique](captures/dynamic-page.jpg) et [hors ligne](captures/network-error.jpg). Accès directs et retours visibles. Expiration réelle d’un lien envoyé par courriel à vérifier. |

## Application

| Fiche | Statut | Intervention et contrôle |
|---|---|---|
| N01 | Partiel | [Reprise du 15](reprise-15/webkit.jpg) · [Navigation et QG](captures/aujourdhui.jpg). Accueil, Journal, Séance, Aventure et Communauté gardent leur place. Progrès dans le rail et Semaine dans le Journal. Profil par l’avatar. Tests shell-nav, nav-b1 et shell-focus. Le répertoire et les compteurs conditionnels gardent leurs options. Contrôle vocal sur appareil à faire. |
| W01 | Partiel | [QG renseigné](captures/aujourdhui.jpg) et [historique vide](captures/start.jpg). L’action, le rang et les indicateurs accompagnent le paysage. Les tests distinguent nouvel utilisateur, reprise, refus et brouillon. Le profil de la capture vide a déjà un niveau. Le bas de page demeure long. |
| W02 | Vérifié localement | [Aucune séance](captures/empty.jpg), [une](captures/single.jpg), [34](captures/journal.jpg) et [400](captures/large.jpg). Première action à la place des filtres inactifs, [archives seules](captures/archived.jpg) et [aucun résultat](captures/noresult.jpg) séparés. Contrôles des filtres, du calendrier, de l’export et de la restauration. |
| W03 | Partiel | [Détail](captures/detail.jpg) à côté de la liste quand la place suffit. Dialogue sur écran étroit. Sélection au clavier, changement de ligne et retour navigateur testés. Mesure systématique de la dérive au retour sur toutes les combinaisons de filtres à compléter. |
| W04 | Partiel | [Reprise du 15](reprise-15/discipline.jpg) · [Semaine](captures/stats.jpg), [analyse](captures/analyse.jpg) et [bilans](captures/bilan.jpg). Période, chiffre et source ensemble. [Accès directs](captures/raccourcis.jpg) au clavier. Tests sur course, gravel, force, escalade, données insuffisantes et sources comparables. La page reste longue sur mobile. |
| W05 | Partiel | [Choix du sport](captures/training.jpg) et [course](captures/course.jpg). Distance, durée et ressenti rapprochés. Chrono accessible par En direct, reprise d’un chrono en cours. Les contrôles couvrent import, brouillon et sauvegarde. Tous les cas d’erreurs de saisie des 260 sports ne sont pas validés individuellement. |
| W06 | Partiel | [5 km en attente](captures/pending.jpg), [envoi refusé](captures/refused.jpg) et [reçu confirmé](captures/saved.jpg). L’état et le lien vers la file précèdent le gain. Simulations de réponse perdue, rechargement et reprise. L’unicité d’attribution sur un serveur réel reste à vérifier. |
| W07 | Partiel | [Vue du sportif](captures/coaching.jpg), [espace Coach](captures/coach.jpg) et [filtre yoga](captures/filtre.jpg). Détail hors filtre masqué et inerte, avertissement et nouvelle sélection explicite. Tests Coach sur recherche, changement de compte, droits et export. Aucune révocation réelle effectuée. |
| W08 | Partiel | [Plan](captures/prevoir.jpg) et [objectifs](captures/objectifs.jpg). Créneaux et dates privilégiés, outils secondaires en retrait. Tests de semaine type et de planification au clavier. Restent les semaines atypiques sur appareils réels. |
| W09 | Partiel | [Reprise du 15](reprise-15/boutique.jpg) · [Profil](captures/profile.jpg), [avatar](captures/atelier.jpg), [collection](captures/collection.jpg), [Mon Atelier](captures/boutique.jpg) et [paramètres](captures/settings.jpg). Accès explicites, liens historiques conservés. L’aperçu sans écriture est testé. Le catalogue et l’éditeur restent deux vues distinctes. |
| W10 | Partiel | [Reprise du 15](reprise-15/social.jpg) · [Communauté](captures/social.jpg). Amis, Défis et Moments accessibles en tête, invitations prioritaires, dernier choix mémorisé par compte pour la session. Tests de liens expirés, changements de compte et absence d’adhésion implicite. La simple ouverture de social#classement ne prouve pas l’accès au classement pour tous les droits. |
| A01 | Partiel | [Pas du jour](captures/aujourdhui.jpg). Texte visible utilisé pour le nom accessible, complément descriptif séparé. Contrôle axe et tests de libellé réussis. Essai en commande vocale à faire. |
| A02 | Vérifié localement | [Semaine type](captures/prevoir.jpg). Les sept boutons incluent le jour visible, le numéro et le mois dans leur nom accessible. Tests accessibilite-b2 et planner-keyboard. |

## Corrections découvertes pendant la refonte

| Repère | Statut | Correction et preuve |
|---|---|---|
| X01 | Vérifié | Débordement du [premier sport](captures/onboarding.jpg) de 33 px à 1 024, puis de 1 px à 320 dans la course et son récapitulatif. Écart ramené à zéro dans [largeurs.csv](largeurs.csv). |
| X02 | Vérifié | [Chargement](captures/loading.jpg) et [erreur de lecture](captures/unavailable.jpg) n’annoncent plus un journal vide. Le traitement ne supprime aucune séance. |
| X03 | Vérifié | Taille des commandes du Journal renseigné corrigée après échec du contrôle tactile. Le test exige 44 px. [Journal](captures/journal.jpg). |
| X04 | Vérifié | Contraste du récapitulatif et sémantique des choix de titres et distinctions corrigés après axe. [Récapitulatif](captures/saved.jpg) et [collection](captures/collection.jpg). |
| X05 | Vérifié | Les quatre fonds de mondes, demandés trop tôt malgré le chargement différé initial, sont désormais activés à l’approche du récit. [Mesures](performance.csv) et [rendu](captures/worlds.jpg). |
| X06 | Partiel | Texture plus petite pour le passeport après dépassement de la cible à froid. Médiane corrigée, mais davantage d’octets image que sur main. [Profil](captures/profile.jpg) et [mesures](performance.csv). |
| X07 | Vérifié | Poids CSS du catalogue au-dessus du seuil intermédiaire. Styles redondants éliminés. [Rapport SEO](seo-apres.md), seuil inchangé. |
| X08 | Vérifié | Test d’import CSV lié à une date fixe périmée, échec reproduit sur main. La fixture utilise une date relative. Contrôle history-migration, sans changement de la logique d’import. |
| X09 | Partiel | Accès au bilan annuel après plus de 7 000 px de contenu à 390 px. [Raccourcis](captures/raccourcis.jpg) et calcul des tendances à l’ouverture. Mesure comparative dans [la validation](VALIDATION.md). |

## Corrections du 15 décembre

| Repère | Statut | Intervention et preuve |
|---|---|---|
| X10 · P04 | Vérifié localement | [Catalogue](reprise-15/sports.jpg) raccourci et familles extensibles. Les 260 entrées fonctionnent sans script. Le [filtre](reprise-15/gravel.jpg) ignore les accents. Tests m1-conversion. |
| X11 · P05 | Vérifié localement | Action gratuite masquée par le consentement dans une version intermédiaire. [Premier écran](reprise-15/premiere.jpg) contrôlé avec le bandeau, lien accessible aux huit largeurs. [Comparatif](reprise-15/comparatif.jpg) et conditions conservés. |
| X12 · W04 | Vérifié localement | [Analyse différée](reprise-15/discipline.jpg), ancien lien et période de 26 semaines après rafraîchissement. [Mois](reprise-15/mois.jpg) et année dépliables. Tests discipline-analysis et week-focus. |
| X13 · W10 | Vérifié localement | [Invitations](reprise-15/social.jpg) prioritaires. Noms complets et état des groupes ouverts après actualisation du même compte. [Moments](reprise-15/moments.jpg) et [défis](reprise-15/defis.jpg). |
| X14 · W09 | Vérifié localement | [Atelier](reprise-15/boutique.jpg) et [essai](reprise-15/essai.jpg) sans écriture. Contraste de l’aperçu de [carte](reprise-15/cartes.jpg) corrigé après signalement axe. |
| X15 · D01 | Vérifié localement | [Firefox](reprise-15/firefox.jpg) ignorait la position du masque, ce qui recouvrait les titres d’un aplat coloré. Même position exprimée sur quatre composantes. |
| X16 · N01, W04 | Vérifié localement | [WebKit](reprise-15/webkit.jpg) débordait de 132 px dans la sélection de sorties à 320 px. Correction locale du sélecteur. Les règles étroites de la navigation secondaire s’appliquent après les règles générales. [Mesures](reprise-15/moteurs.csv). |
| X17 · P04 | Partiel | [Mesures à froid et retour](reprise-15/temps.csv). Paysage du pied du catalogue différé. Reste à quantifier sur réseau contraint le coût des illustrations supplémentaires sur TITAN+ et Communauté. |
