# B1 — Matrice écran × tâche × composant × état × plateforme

**Légende des plateformes**
- A : Android
- Wm : Web mobile
- T : tablette (rail)
- Wd : Web bureau (barre latérale)

**Légende des preuves**
- ✓ : capturé dans `captures/` (nom entre parenthèses)
- ◐ : présent dans le prototype mais non capturé
- — : sans objet

Toutes les captures sont des maquettes de travail : elles ne valent pas test sur appareil.

## 1. Composants (vocabulaire du prototype, réutilisable en B2)

| Composant | Rôle | Classe ou fonction (`prototype/`) | Équivalent produit à créer ou réutiliser |
|---|---|---|---|
| Barre d'onglets | 5 destinations, Séance au centre, badge | `.tabbar` `.tab` · `B1.tabbar()` | `AccessibleTabBar` (Android), `asc-tabbar` (Web) |
| Barre du haut | titre, loupe des fonctions, commutateur Coach, avatar Profil | `.topbar` `.coachswitch` `.mebtn` · `B1.topbar()` | en-tête de pile (Android), `asc-top` (Web) |
| Barre latérale / rail | toutes les destinations, groupes, méta | `.side` `.navi` · `B1.sidebar()` | `asc-rail` (Web), `NavigationRail` (tablette) |
| Dalle d'action | l'unique action dominante, coupe à 45° | `.slab.cut` / `.slab.live` / `.slab.alert` | `HeroAction` |
| Carte de pas | valeur, objectif, source, fraîcheur, ≈ km | `.steps` · `B1.stepsBlock()` | `StepsCard` |
| Rangée | entrée de navigation ou donnée | `.row` | `Row` / `asc-row` |
| Ligne de séance | sport, mesure, XP, source, statut | `.act` · `B1.actRow()` | `SessionRow` |
| Mesure | chiffre en chasse 62 %, libellé | `.metric` | `Metric` |
| Jauge | progression, XP en cyan | `.goal` `.bar` | `ProgressBar` |
| Pouls de la semaine | 7 jours, couleur par famille, jour prévu | `.pulse` · `B1.pulse()` | `WeekPulse` |
| Ligne de synchronisation | hors ligne, erreur, découverte | `.sync` · `B1.syncLine()` | `OfflineBanner` / `SyncLine` |
| Champ de recherche | recherche de sports ou de fonctions | `.search` `.field-ink` | `SearchField` |
| Puces filtres | familles, GPS, filtres du journal | `.chips` `.fchip` (`.scroll` sur téléphone) | `FilterChip` |
| Segments | Journal / Progrès, onglets de l'Atelier, vue LIVE | `.seg` | `SegmentedControl` |
| Feuille | sport, aperçu de l'Atelier, cap | `.sheet` `.scrim` | `BottomSheet` (panneau à droite sur grand écran) |
| Carte de monde | monde, état, raison si verrouillé | `.world` | `WorldTile` |
| Traînée de balises | 9 balises, la suivante en pointillé, gardien | `.trail` | `BeaconTrail` |
| Quête | critère, n / total | `.quest` | `QuestRow` |
| Objet d'Atelier | aperçu, statut, prix | `.item` | `AtelierItem` |
| LIVE | chiffres à 112 / 44 px, bandeaux de signal, boutons de 72 px | `.live` | `LiveSession` |
| Schéma de trace | fond neutre, trace, position | `B1.mapSvg()` | `GpsMap` (fond neutre sans carte hors ligne) |
| État | vide, erreur, accès limité | `.state` | `EmptyState` |
| Squelette | chargement | `.skel` | `Skeleton` |
| Étiquette | statut (doublon, record, drapeau) | `.tag` (`.warn` `.am` `.cy` `.ok`) | `Tag` |

## 2. Écrans × tâches × composants × états × plateformes

| Écran | Tâches servies | Composants | États couverts (captures) | A | Wm | T | Wd |
|---|---|---|---|---|---|---|---|
| QG | voir ses pas ; savoir quoi faire maintenant ; reprendre une sortie ; ouvrir Aventure, Communauté, Atelier, fonctions | barre du haut, carte de pas, dalle, pouls, rangées, ligne de séance | normal (`android-*-qg`) · neuf · invité · chargement · hors ligne · erreur · sortie active · sortie non enregistrée · suivi · coach (`etat-qg-*`) · page entière | ✓ 320–412 | ✓ 390 | ✓ 768 | ✓ 1024 / 1440 |
| Mes pas | objectif, historique 7 j, sources | carte de pas, puces, rangées | normal (`android-412-pas`) · neuf ◐ · hors ligne ◐ | ✓ | ◐ | ◐ | ◐ |
| Séance | trouver un sport parmi 260 ; épingler ; refaire ; autres modes | champ de recherche, puces, rangées, ligne de séance | accueil (`android-*-seance`) · faute « badmington » · « velo » · aucun résultat · famille Jeu · sortie active (`etat-seance-*`) | ✓ 320–412 | ✓ | ✓ | ✓ |
| Feuille d'un sport | choisir saisir / direct / GPX | feuille, boutons | sport GPS (`android-412-sport-sheet`) · sport sans GPS (`etat-feuille-yoga`) · sortie active ◐ | ✓ | ◐ | ◐ | ◐ |
| GPS avant départ | vérifier le signal, parcours, objectif, démarrer | rangées, schéma, état GPS | normal (`android-412-gps-pre`) · signal faible ◐ | ✓ | — (Web : « bientôt » sous drapeau) | ◐ | — |
| GPS LIVE | lire en courant, pause, terminer | LIVE, segments, bandeaux | normal (`android-*-live`) · pause · faible · perdu · hors ligne · écart · à l'arrêt (`etat-live-*`) | ✓ 320–412 | ◐ (Web LIVE `screens.live`) | ◐ | — |
| Fin de sortie | vérifier, enregistrer, exporter, abandonner | schéma, mesures, tableau | normal (`android-412-fin`) | ✓ | ◐ | ◐ | ◐ |
| Retour après séance | voir ce qui a avancé, prochaine étape | dalle, rangées, boutons | en ligne (`android-412-resultat`) · hors ligne (`etat-resultat-hors-ligne`) | ✓ | ◐ | ◐ | ◐ |
| Cap facultatif | sport, cadence, objectif daté, « Plus tard » | feuille, puces | normal (`android-412-cap`) | ✓ | ◐ | ◐ | ◐ |
| Retour après absence | reprendre sans culpabilité | dalle, rangées | normal (`android-412-retour`) | ✓ | ◐ | ◐ | ◐ |
| Import GPX | ouvrir le sélecteur directement | état | simulé ◐ | ◐ | ◐ | ◐ | ◐ |
| Journal | retrouver, filtrer, vérifier, file d'envoi | segments, recherche, puces, lignes ; tableau et détail sur Web | normal (`android-*-journal`) · vide · chargement · erreur · hors ligne (`etat-journal-*`) | ✓ 320–412 | ✓ | ✓ | ✓ |
| Séance du journal | détail, corriger, GPX, Moment, doublon | schéma, mesures, ligne de synchronisation | normal (`android-412-journal-detail`) · doublon (`etat-journal-doublon`) | ✓ | ◐ | ◐ | ✓ (détail à droite) |
| Corriger | date, sport, mesures, ressenti, note | rangées, boutons | normal (`android-412-journal-edit`) · hors ligne ◐ | ✓ | ◐ | ◐ | ◐ |
| Progrès | semaine, crédits, TITAN+, carrière, objectifs | segments, pouls, mesures, jauge, tableau | Semaine (`android-412-progres`, `archB-android-360-progres`, `desktop-1440-progres`) · Carrière ◐ · Objectifs ◐ · vide ◐ | ✓ | ◐ | ◐ | ✓ |
| Records | records en ambre | lignes, étiquettes | normal (`android-412-records`) · vide ◐ | ✓ | ◐ | ◐ | ◐ |
| Aventure | comprendre, avancer, choisir un monde, quêtes | peinture, panneau, traînée, jauge, cartes de monde, quêtes | riche (`android-*-aventure`, `desktop-1440-aventure`) · novice (`etat-aventure-neuf`, `desktop-1440-aventure-neuf`) · balise prête · accès limité · erreur (`etat-aventure-*`) · B (`archB-android-360-aventure`) | ✓ 320–412 | ✓ | ◐ | ✓ |
| Monde | chapitres, état, commencer | traînée, rangées | en cours (`android-412-monde`) · terminé ◐ · disponible ◐ | ✓ | ◐ | ◐ | ◐ |
| Communauté | traiter les invitations, suivre l'en-cours, Moments, amis, explorer, confidentialité | rangées, avatars, dalle (invité) | riche (`android-*-communaute`, `desktop-1440-communaute`) · neuf · invité (`etat-communaute-*`) | ✓ 320–412 | ✓ | ◐ | ✓ |
| Mes suivis | accepter, déplacer ou décliner une proposition ; voir ce que voit le coach ; arrêter | panneau, rangées | sans suivi (`android-412-suivis`) · suivi actif (`etat-suivis-suivi`) | ✓ | ◐ | ◐ | ◐ |
| Atelier | voir le solde, prévisualiser, débloquer, porter | panneau, segments, puces, objets, feuille, tableau | grille (`android-412-boutique`, `desktop-1440-boutique`) · aperçu · solde insuffisant · achat en cours · achat réussi · hors ligne (`etat-atelier-*`) | ✓ | ◐ | ◐ | ✓ |
| Profil | identité, collection, données, compte, offre | mesures, rangées, dalle | riche (`android-412-profil`, `archB-android-360-profil`, `desktop-1440-profil`) · invité · Coach expiré (`etat-profil-*`) | ✓ | ◐ | ◐ | ✓ |
| Sources | état des sources, règle du doublon | rangées, étiquettes | normal (`android-412-sources`) | ✓ | ◐ | ◐ | ◐ |
| Coach | à décider, sportifs, places, lien vers le Web | rangées, dalle d'alerte | coach (`etat-coach-coach`) · Coach Ultra · expiré · accès limité (`etat-coach-sportif`) | ✓ | ◐ | ✓ (`tablette-768-coach`) | ✓ (`desktop-1440-coach`) |
| Sportif suivi (coach) | lire les séances partagées, proposer avec aperçu avant envoi | panneau, ligne de synchronisation, boutons | normal (`android-412-coach-athlete`) · aperçu avant envoi (`etat-coach-envoi`, `desktop-1440-coach-envoi`) | ✓ | ◐ | ◐ | ✓ |
| Toutes les fonctions | retrouver une fonction par synonyme | champ, rangées | liste (`android-412-fonctions`, `desktop-1440-fonctions`) · « boutique » · « stats » (`etat-fonctions-*`) · aucun résultat ◐ | ✓ | ◐ | ◐ | ✓ |

## 3. Tâches × parcours (architecture A, téléphone)

| Tâche | Parcours | Actions | Écran d'arrivée |
|---|---|---|---|
| Première séance | QG › « Enregistrer ma séance » › sport › Saisir › Enregistrer | 4 | Retour après séance › Cap facultatif |
| Pas du jour | QG (première vue) | 0 | QG ; détail dans Mes pas |
| Recherche de sport | Séance › saisie | 2 | Feuille du sport |
| Reprise GPS | QG › « Revenir à la sortie » | 1 | LIVE |
| Journal | Journal › séance | 2 | Séance du journal |
| Communauté | Communauté (badge) › Rejoindre | 2 | Communauté |
| Atelier | QG › Atelier, ou avatar › Atelier | 2 | Atelier |
| Coach | « Coach » › sportif | 2 | Sportif suivi |
| RPG | Aventure › Allumer la balise / Enregistrer une séance | 2 | Aventure |
| Réglages | avatar › Réglages | 2 | Profil |
