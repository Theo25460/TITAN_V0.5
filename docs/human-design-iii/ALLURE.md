# F39 : redonner une vraie allure

Choix du propriétaire, le 28/12/2026 : le style « Grand air » (clair), un mode sombre aux couleurs de « Relief », la vue 3D des sorties. Le code
vit sur `claude/f39-allure`. Les règles de dessin sont dans `DESIGN.md`, parties 1 à 4 ; les valeurs dans `design/jetons.json`.

## La liste des écrans

« Socle » : couleurs des deux modes, lettres, navigation, listes, chiffres et graphiques. « Refait » : l'écran a été recomposé, regardé dans les deux
modes, à 320 px, avec un texte à 200 %, vide et plein. Aucun écran ne reste au socle à la fin.

| Écran | Site | Application | Socle | Refait |
|---|---|---|---|---|
| Accueil, plein, sans tracé, premier jour | `/aujourdhui` | `home/` | ✓ | |
| Communauté : fil, défis, clubs, amis, un défi, un club | `/social`, `/defi` | `community/`, `commune/` | ✓ | |
| Détail d'une séance, carte et vue 3D | `/journal?seance=` | `session/SessionDetailScreen`, `CarteSortie` | ✓ | |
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
| Aucun choix de couleur | Réglages, Apparence : Automatique, Claire, Sombre |
