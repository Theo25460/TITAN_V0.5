# F39 : redonner une vraie allure

Choix du propriétaire, le 28/12/2026 : le style « Grand air » (clair), un mode sombre aux couleurs de « Relief », la vue 3D des sorties. Le code
vit sur `claude/f39-allure`. Les règles de dessin sont dans `DESIGN.md`, parties 1 à 4 ; les valeurs dans `design/jetons.json`.

## La liste des écrans

« Socle » : couleurs des deux modes, lettres, navigation, listes, chiffres et graphiques. « Refait » : l'écran a été recomposé, regardé dans les deux
modes, à 320 px, avec un texte à 200 %, vide et plein. Aucun écran ne reste au socle à la fin.

| Écran | Site | Application | Socle | Refait |
|---|---|---|---|---|
| Accueil, plein, sans tracé, premier jour | `/aujourdhui` | `home/` | ✓ | ✓ |
| Communauté : fil, défis, clubs, amis, un défi, un club | `/social`, `/defi` | `community/`, `commune/` | ✓ | Fil et amis ✓ ; reste défis et clubs |
| Détail d'une séance, carte et vue 3D | `/journal?seance=` | `session/SessionDetailScreen`, `CarteSortie` | ✓ | ✓ |
| Séances, calendrier | `/journal` | `progress/JournalScreen`, `Calendrier` | ✓ | |
| Statistiques, analyse, laboratoire | `/stats` | `progress/` | ✓ | |
| Records, un record | `/records` | `progress/RecordsScreen`, `RecordPageScreen` | ✓ | |
| Objectifs | `/objectifs` | `planning/ObjectifsScreen` | ✓ | |
| Planning, prévoir, programmes, modèles | `/prevoir` | `planning/`, `modeles/` | ✓ | |
| Nouvelle séance, saisie, résultat | `/training` | `session/` | ✓ | |
| En direct, sortie GPS, itinéraires | `/seance-live`, `/sortie` | `live/`, `session/GpsRecordScreen`, `RoutesScreen` | ✓ | |
| Profil, fiche publique, rétrospective | `/profile`, `/athlete` | `profile/`, `share/` | ✓ | |
| Atelier | `/boutique` | `profile/AtelierScreen` | ✓ | |
| Réglages, zones privées, exports, aide | `/reglages` | `settings/` | ✓ | |
| Notifications | `/notifications` | `inbox/` | ✓ | |
| Mon coach, Espace coach | `/coaching` | `community/Coach*`, `MyCoachScreen` | ✓ | |
| TITAN+ | `/titan-plus` | `settings/` | ✓ | |
| Porte de l'Aventure (le jeu appartient à une autre session) | `/adventure` | `adventure/` | ✓ | |
| Bienvenue, connexion, inscription, mot de passe | `/login`, `/onboarding`, `/update-password` | `auth/` | ✓ | |
| Erreur réseau, page introuvable, recours | `/network-error`, `/404`, `/recours` | `ui/Panne` | ✓ | |
| Administration | `/admin`, `/dynamic-page` | sans objet | ✓ | |
| Pages publiques, en français, anglais et allemand | racine, `en/`, `de/` | sans objet | ✓ | |

## Où sont passées les choses

| Avant | Maintenant |
|---|---|
| Portrait en haut à droite d'un téléphone | En haut à gauche, avant le titre ; toujours vers le Profil |
| Statistiques, Records, Objectifs, Défis, Clubs, Amis, Atelier : deux gestes sur ordinateur | Un raccourci chacun dans la colonne |
| Rangée de montagnes, « crête » | Barres fines, même lecture au doigt et au clavier, même tableau pour un lecteur d'écran |
| Accueil : image peinte, puis rangée de montagnes au téléphone | La dernière séance, avec sa carte ou son dessin. Les semaines passées s'ouvrent en touchant le temps de la semaine, vers Statistiques |
| Accueil : deux rangées « Dernières séances » au téléphone | La plus récente est racontée en grand, la suivante garde sa rangée |
| Communauté : « Voir les N » à côté du titre de la semaine | Le dernier rond, à la suite des visages |
| Communauté : « Bravo », bouton sous le partage | Au bout de la ligne des mesures ; même geste, même compte |
| Séance : la note, tout en bas | Sous le titre, avant les mesures |
| Séance : kilomètres en points | Des barres ; le plus rapide porte l'accent, la montée est écrite à côté |
| Aucun choix de couleur | Réglages, Apparence : Automatique, Claire, Sombre |

## La vue 3D des sorties

Le site et l'application n'ont pas la même. Le site incline une vraie carte en relief et suit le tracé posé sur le terrain. MapLibre pour téléphone
ne sait pas encore lever le terrain : l'application incline la carte plate et lève le tracé à l'altitude de chaque point. Rien n'est chargé avant le
toucher, et le bouton n'existe pas sans carte ou sans altitudes. La vue de l'application a des essais de calcul et d'écran, mais n'a pas été vue sur
un vrai téléphone : à faire avant toute mise en ligne.

## Avant et après, ce qui se voit sans défiler

Boutons, blocs et mots, navigation comprise, sur le site, avec les mêmes comptes d'essai. La colonne de l'ordinateur compte sept raccourcis de plus.

| Écran | Avant | Maintenant |
|---|---|---|
| Accueil, 390 px | 21, 0, 83 | 19, 1, 69 |
| Fil, 390 px | 20, 1, 65 | 20, 1, 71 |
| Une séance, 390 px | 9, 0, 39 | 11, 1, 49 |
| Accueil, 1440 px | 27, 2, 121 | 36, 3, 179 |
| Fil, 1440 px | 30, 4, 136 | 35, 3, 130 |
| Une séance, 1440 px | 30, 5, 159 | 39, 3, 210 |
