# jeu : l'aventure actuelle et l'Atlas des passeurs

Joué : l'aventure actuelle (23 séances à l'écran, serveur simulé) et le prototype de l'Atlas. Lu et exécuté : le moteur de N5, poussé le 26/12 (`9dd446d7`, `js/core/atlas-moteur.js`, `atlas-aube.js`). N5 n'a pas encore d'écran.

## 1. Notes

**Aventure actuelle : 10/20.**
- Vu : claire et belle. La balise s'allume toute seule et rien ne punit une pause (`cap/carte-390.png`, `cap/j0-balise.png`).
- Vu : en 23 séances, aucune décision demandée sur la carte. Seuls le nom de la balise et le nombre de jours changent (`suite.txt`).
- Vu : après 36 balises, l'écran dit « Les quatre mondes brillent », puis plus rien (`cap/etat-toutfini.png`).

**Atlas, tel que spécifié et codé par N5 : 14/20 sur le papier.** Aucun joueur ne l'a encore.
- Lu : l'Élan ne dépend ni de la durée ni de l'intensité, rien ne se périme, un échec est remboursé.
- Exécuté : la région 1 va au bout, avec 34 scènes.
- Ce qui empêche 18 : des choix sans suite, une épreuve qu'une seule règle suffit à gagner, et du contenu pour environ un an.

## 2. Simulation

**Hypothèses.** Coûts réels de N5 (131 Élan). Régions 2 à 4 : +15, +30, +45 % (dossier). Cime : 50 % de la région 1, inventé. Jours tirés au hasard, 200 tirages, l'Élan est dépensé dès que possible, histoire d'abord. Pause : jours 60 à 90. Sport doux : 4 séances de 5 à 20 minutes ; sous 10 minutes, rien ne compte. Les quatre régions et la Cime sont supposées déjà publiées, sans feuille libre.

| Profil | Aventure actuelle finie | 1re porte | Cime | Plus rien à dépenser | Jours actifs sans rien à faire, à J180 |
|---|---|---|---|---|---|
| 1 séance/sem. | J350 | J80 | J444 | après J730 | 0 % |
| 3 séances/sem. | J157 | J40 | J222 | J411 | 14 % |
| 6 séances/sem. | J88 | J35 | J189 | J351 | 45 % |
| 3/sem., pause d'un mois | J184 | J40 | J252 | J441 | 13 % |
| Sport doux | J172 | J44 | J246 | J455 | 15 % |

| Portes ouvertes | J30 | J180 | J365 | J730 | Réserve inutile à J730 |
|---|---|---|---|---|---|
| 1 séance/sem. | 0 | 1,8 | 3 | 5 | 1 Élan |
| 3 séances/sem. | 0 | 3 | 5 | 5 | 546 |
| 6 séances/sem. | 0 | 4 | 5 | 5 | 758 |
| Avec pause | 0 | 3 | 5 | 5 | 496 |
| Sport doux | 0 | 3 | 5 | 5 | 428 |

- **Épuisement.** Avec une région tous les 60 jours, puis une feuille de 52 Élan (40 %, inventé) tous les 60 jours, le profil à 3 séances manque de contenu dès J533, celui à 6 dès J406. Trois séances par semaine consomment 4,8 régions « Aube » par an.
- **Répétition.** N5 a 7 haltes de bivouac. À 3 séances par semaine, il y a 209 jours de repos par an : chaque halte reviendrait environ 30 fois si on l'ouvre chaque jour de repos.
- **Surentraînement.** Le barème est sain : les 6e et 7e jours rapportent 0. Mais 17 % des séances du profil à 6 donnent alors 0 Élan.
- **Pause.** Un mois d'arrêt retarde la Cime de 30 jours et n'efface rien. Deux pénalités restent :
  - 4 jours actifs une semaine sur deux donnent 26 Élan en 4 semaines, contre 40 pour 2 jours chaque semaine ;
  - en Cordée de deux à 2 jours par semaine, si l'un s'arrête 4 semaines, l'ouvrage finit à 67 %. À un jour par semaine chacun : 50 %.

## 3. Défauts, du plus grave au moins grave

1. **Une seule règle gagne les quatre épreuves** (exécuté sur N5, et vu à l'écran sur le prototype pour le Veilleur). « Tenir sous le regard, sinon souffler » suffit. 17 réactions fixes sur 81 gagnent partout : lire le geste suivant ou choisir un outil est inutile. *Correction :* être reconnu demande aussi la moitié des pas, et souffler deux fois de suite coûte 1 confiance. Essayé : il reste 2 réactions sur 81 et les deux victoires restent possibles, mais « reconnu » devient plus rare (86 suites contre 492 pour le Veilleur), à régler. S.
2. **Un choix ne peut pas compter dans une autre région** (lu). Une condition ne regarde que la région en cours (`vrai()` du moteur, même chose en SQL). Le maçon des Forges et la fin de la Cime sont donc impossibles à écrire. S/M.
3. **La plupart des choix n'ont aucune suite** (exécuté). Sur 19 scènes à plusieurs réponses, 3 sont relues par une règle. Quatre scènes payantes (3 ou 4 Élan) n'ont pas d'effet : lucioles, roue, pierres, lettres. « Franchi » ou « reconnu » n'est jamais relu non plus. M.
4. **La migration de N6 bloquerait le pont** (exécuté). Avec trois balises reprises et le chemin ouvert, « pont vers halte » reste fermé, car l'ouvrage manque. S.
5. **Un ancien joueur arrive après l'histoire** (calculé). Qui a fini les quatre mondes reçoit 9 balises et la porte : il lui reste environ 74 Élan de chantiers dans l'Aube, et quatre portes vers des régions qui n'existent pas encore. M.
6. **Un import peut finir la région le premier jour** (calculé avec le moteur). Des séances des 30 derniers jours ajoutées après l'ouverture donnent 54 Élan à 3 par semaine. La porte en demande 40 au minimum. N5 a déjà réglé le cas des séances présentes avant l'ouverture (12 Élan). S.
7. **Aventure actuelle : un même jour compte dans tous les mondes lancés** (lu, `titan_adventure_evidence`). À 3 séances par semaine, les quatre mondes lancés ensemble finissent en 29 jours. Ne pas corriger : l'Atlas la remplace.

## 4. À décider AVANT que N6 et N11 ne figent les règles

| À ajouter | Fonctionnement | Effort |
|---|---|---|
| Condition entre régions | Écriture `aube:ouvrage.pont=pierre`, dans le moteur et en SQL, avec un test de parité | S/M |
| Numéro de lecture | L'état ne garde qu'une partie par région. Prévoir `aube#2` dans l'état et le journal, sinon la « seconde lecture » écrasera la première | S |
| Suite obligatoire | Le contrôle du paquet refuse un choix payant que rien ne relit, sauf s'il nomme la région qui le relira | S |
| Compteur de voyage et de jours actifs | Les Marées (mer haute ou basse) et les étapes « un jour actif » n'ont pas de condition aujourd'hui | S/M |
| Épreuve corrigée | Défaut 1. Une version publiée ne change plus | S |
| Barème sur deux semaines | 6, 6, 4, 4, 2, 2, 1, 1, 1, 1, puis 0. Même total pour un rythme régulier ; 4 jours une semaine sur deux passe de 26 à 40. La table limite aujourd'hui une semaine à 14 | M |
| Plafond d'accueil | 14 Élan au plus pour les séances d'avant l'ouverture, importées ou non | S |
| Reprise d'un ancien joueur | Balise reprise = ouvrage posé « à l'ancienne ». Le choix du pont est offert une fois, les scènes manquées se lisent au Carnet, une porte sans région publiée dit « bientôt » | M |
| Pause en Cordée (N8) | Une personne en pause sort du calcul de l'objectif, sans que les autres voient un manque | S |
| Serment | Cinq jours par semaine au plus | S |

**Peut attendre :** les scènes de la seconde lecture, les recettes des Forges, les sons, le raccourci par région, les nouvelles capes, la taille exacte des feuilles libres.

**Conseil sur le contenu.** Ne pas courir après 4,8 régions par an. Écrire une vraie fin à la Cime, dire que l'histoire est finie, puis publier des feuilles quand elles sont bonnes.

## 5. Améliorations nouvelles

1. **Le cap** : « À quoi sert ma séance d'aujourd'hui ? » On touche un lieu pour en faire son cap. Le résultat dit « encore 2 Élan pour le toit du refuge ». Au 6e jour : « Ta semaine est pleine ». Réutilise `routes()` du robot de N5 et la ligne d'aventure du résultat. S.
2. **La scène de retour** : « J'ai arrêté un mois, où en étais-je ? » Après 14 jours sans séance, une scène rappelle le dernier choix et le cap. Aucun bonus, aucun reproche. Réutilise la chronique. S.
3. **Trente haltes au lieu de sept**, rangées par situation : repos, grosse semaine, retour, région finie. S.

## 7. Pas vérifié

- Les écrans, la carte et la fluidité de N5 : pas encore poussés.
- Le plaisir de jeu : aucun joueur réel. Les pourcentages viennent d'un robot qui dépense tout de suite.
- Le coût réel des régions 2 à 4 et de la Cime : pas écrit.
- L'import réel sur le serveur : calcul fait avec le moteur, pas avec la base.
- Dans mon essai de l'aventure actuelle, le gardien n'avance pas en minutes : c'est une limite du serveur simulé, pas un défaut.
- L'application mobile.

Scripts : dossier `simulation/`.
