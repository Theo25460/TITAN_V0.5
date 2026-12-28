# Le grand jeu : l'économie

Proposition du 28/12/2026. **Rien n'est branché** : aucun écran, aucune migration, aucun prix changé. Les règles sont des fonctions pures, essayées et simulées sur
deux ans.

| Quoi | Où |
|---|---|
| Tous les nombres | `tools/grand-jeu/economie/regles.mjs` |
| Une partie : relire le journal, faire un geste | `tools/grand-jeu/economie/partie.mjs` |
| Les douze joueurs simulés | `tools/grand-jeu/economie/simulation.mjs` |
| Chaque joueur, semaine par semaine | `tools/grand-jeu/economie/resultats.md` (produit par la simulation) |
| Les essais | `tests/grand-jeu-economie.test.mjs` |

## 1. Les crédits aujourd'hui

Lu dans le code. La base de production n'a pas été interrogée : les soldes réels et la valeur des succès ne sont pas connus ici.

### D'où ils viennent

| Source | Combien | Plafond |
|---|---|---|
| Inscription | 200 | une fois |
| Une séance | 10 % de l'XP accordée | l'XP s'arrête à 1 800 par jour et 9 600 par semaine, donc 960 crédits par semaine au plus |
| Passer un niveau | 180 + 35 × le niveau | hors du plafond de la semaine, et expliqué nulle part à l'écran |
| Semaine tenue, à réclamer dans l'application | 50 | une fois par semaine, hors plafond |
| Succès, à réclamer dans l'ancienne interface | jusqu'à 5 000 chacun | hors plafond |
| Bonus publicitaire sur iPhone, derrière un drapeau | 25 | trois par jour, dans le plafond |

Le plafond affiché de 1 800 crédits par semaine n'est donc jamais atteint par le sport seul. TITAN+ n'en donne pas. Retirer une séance n'en reprend pas.

### À quoi ils servent

Aux douze objets de l'Atelier (cadres, ambiances de carte, cartes à partager), de 400 à 1 400 crédits, 10 850 pour le tout. Rien d'autre n'est visible.

### Si on les appelait « pièces »

- **Changer seulement le mot ne coûte rien à personne.** La colonne `credits` peut garder son nom. Il faut changer les textes : `js/textes/fr.js`, l'application (français, anglais,
  allemand), l'aide, les conditions d'utilisation, `niveaux-et-xp.html` et les pages publiques.
- **Mais les gains resteraient ceux des crédits** : plus la séance est longue et dure, plus elle paie. C'est le contraire de la règle du jeu. Il faut donc changer aussi la façon
  de gagner.
- **Le solde, les objets et les récompenses déjà gagnées sont gardés, un pour un.** Une récompense retenue par le contrôle, ou gagnée et pas encore réclamée, est encore versée après
  la bascule.
- **La bascule se fait un lundi.** Une séance enregistrée avant est payée en crédits, une séance enregistrée après est payée en pièces. Jamais les deux.

Ce que gagne une semaine type, avant et après :

| Semaine | Crédits aujourd'hui | Pièces, séances seules |
|---|---|---|
| 1 séance de 45 min | 146 | 120 |
| 2 séances de 25 min | 148 | 200 |
| 3 séances de 45 min | 296 | 240 (289 avec les compléments) |
| 5 séances de 1 h | 543 | 280 (330 avec les compléments) |
| 7 séances de 2 h | 1 185 | 280 |

Personne ne perd ce qu'il a. Mais qui s'entraîne longtemps et souvent **gagnera moins vite** qu'aujourd'hui. C'est la conséquence directe du plafond, et il faut l'annoncer.

## 2. Les règles proposées

### Gagner

- Un jour actif (dix minutes au moins) suit le barème de l'Élan, fois vingt : **120, 80, 40, 20, 20**, puis rien. Une semaine vaut 120, 200, 240, 260 ou 280 pièces.
- La durée, le sport, l'intensité et TITAN+ n'y changent rien.
- Trois petits compléments : 20 pour un Effacé repoussé, 60 pour une quête, 40 pour une page complétée (six pages payées).
- Aucun bâtiment ne rapporte de pièces.
- **Le cadeau d'Isaure** : quatre Élan (jamais des pièces) à la toute première ouverture, une fois par compte. Ils paient le puits (3) et le premier chemin (1) avant toute séance.

### Bâtir

Un seul travail par semaine, une semaine où l'on a bougé au moins un jour. Il est fini tout de suite. Le dernier travail s'annule le jour même.

| Bâtiment | Niveau 1 | Niveau 2 | Niveau 3 | Ce qu'il apporte |
|---|---|---|---|---|
| Tour de guet | 60 | 480 | 920 | qui approche, puis son point faible, puis quatre jours d'avance |
| Remparts | 90 | 540 | 1 060 | 60, 90, puis 120 points de vie (30 sans rempart) |
| Auberge | 110 | 520 | 880 | l'aventurier passe, puis on choisit entre deux quêtes, puis un lieu caché |
| Forge | 130 | 620 | 1 080 | deux défenses au lieu d'une, puis la bonne arrête 60 %, puis 70 % |
| Écurie | 150 | 580 | 960 | une expédition, puis on choisit où, puis deux à la fois |
| Infirmerie | 170 | 560 | 900 | réparer coûte 20, 35, puis 50 % de moins |
| Tanière du renard | 190 | 520 | 860 | des tours et des pistes |
| Marché | 210 | 600 | 940 | quatre, six, puis huit styles par semaine |

Le village complet : 24 travaux, 13 130 pièces. Le niveau 2 s'ouvre après 5 travaux, le niveau 3 après 14.

### Défendre et réparer

- Le premier Effacé vient après quatre jours actifs, les suivants après deux jours actifs et sept jours de calendrier au moins. Il est annoncé deux jours avant. Un sur quatre est un géant.
- Son coup vaut 40, plus 5 par travail déjà fini (une fois et demie pour un géant). Il suit le village, jamais le sport. La bonne défense en arrête la moitié.
- Si le coup dépasse les points de vie, une à trois choses sont abîmées. **Aucun niveau ni aucune pièce n'est perdu.**
- Réparer coûte 30 pièces par chose, 90 au plus : moins que le premier jour actif de la semaine (120).
- Qui ne paie pas est aidé quand même : les habitants réparent une chose par semaine active. On ne bâtit pas tant que le village est abîmé, et aucun Effacé ne revient.
- Une absence n'attire personne : sans jour actif, il ne se passe rien.

### L'aventurier et les expéditions

- L'aventurier passe toutes les deux semaines. Il demande le nombre de jours habituel de la personne, entre un et trois. Pas de date limite, refuser ne coûte rien.
- Une expédition dure trois jours actifs et rapporte toujours une trouvaille. Quatre trouvailles font une page. Personne ne se blesse, personne ne se perd.

### S'habiller

- Les douze objets de l'Atelier gardent **leur prix actuel**.
- Les styles nouveaux : couleur 80, renard 120, sac 180, pose 240, cape 360, tenue 600. Avec l'Atelier, 60 styles pour 22 250 pièces.
- L'étal change chaque semaine, et tout revient : aucune vente perdue. Un style se rend une fois, dans les sept jours.
- Un style ne change rien au jeu.

## 3. Un an simulé

Graine fixe 20261228, début le 04/01/2027. Le même calcul donne toujours le même résultat.

| Joueur | Gains par semaine | Travaux à un an, sur 24 | Village complet | Défaites, sur attaques | Réparations, part des gains |
|---|---|---|---|---|---|
| 1 séance par semaine | 156 | 18 | semaine 92 | 1 sur 16 | 0,5 % |
| 2 séances | 245 | 22 | semaine 59 | 1 sur 32 | 0,4 % |
| **3 séances** | 289 | 24 | **semaine 50** | 5 sur 46 | 1,2 % |
| 5 séances | 330 | 24 | semaine 44 | 7 sur 51 | 1,4 % |
| Irrégulier, 0 à 4 | 223 | 21 | semaine 70 | 4 sur 33 | 1,3 % |
| 3 séances, arrêt de 8 semaines | 245 | 22 | semaine 58 | 5 sur 40 | 1,4 % |
| 3 séances, tout en avatar | 250 | 0 | jamais, par choix | 25 sur 51 | 11,5 % |
| Déjà avancé (départ : 8 224) | 288 | 24 | semaine 24 | 4 sur 43 | 0,9 % |
| Témoin : 3 séances, se trompe toujours | 275 | 22 | semaine 59 | 45 sur 48 | 10,7 % |

Vingt autres graines, avec deux façons d'acheter : à trois séances, le village se termine entre la semaine 50 et la semaine 58 ; à une séance, entre la 91 et au-delà de deux ans. La
réparation la plus chère est de 72 pièces. Les réparations prennent 16,2 % des gains au pire.

| But | Résultat |
|---|---|
| Personne ne reste bloqué | tenu, même pour qui se trompe à chaque fois |
| Réparer coûte moins qu'une semaine de gains | tenu : 90 au plus, contre 120 pour la plus petite semaine active |
| Village complet en un an à trois séances | tenu : semaine 50, et 50 à 58 selon les graines |
| Au-delà de cinq jours, rien de plus | tenu pour les pièces (voir plus bas pour le village) |
| Une nouveauté presque chaque semaine pour un débutant | tenu dès deux séances : 12 semaines sur 12. À une séance : 10 sur 12, et 7 dans le pire des essais |

**Le cadeau d'Isaure ne change pas l'équilibre.** Avec ou sans lui, les gains sont identiques et le village se termine la même semaine pour tous les joueurs simulés. La porte de l'Aube s'ouvre
une semaine plus tôt à une séance par semaine, au même moment pour les autres.

L'écart de 20 pièces en un an entre sept et cinq séances vient d'une attaque de plus regardée : le joueur simulé n'ouvre le jeu que les jours où il bouge. Le sixième jour ne paie rien.

## 4. Les buts qui se contredisent

1. **« Personne ne perd » et « même plafond pour tous ».** Les soldes sont intacts, mais qui s'entraîne beaucoup gagnera moins vite qu'aujourd'hui.
2. **« Garder son solde » et « un an pour le village ».** Un joueur avancé arrive avec environ 8 000 pièces. La règle d'un travail par semaine l'empêche de tout acheter le premier soir, mais il
   finit en 24 semaines.
3. **« Rien après cinq jours » et le village gratuit.** Les dix états du village et le personnage comptent encore chaque jour actif, même le sixième. Cela ne donne aucune pièce.
4. **« Un an de village » et « une nouveauté par semaine ».** Après trois mois, un travail demande trois à quatre semaines à trois séances, jusqu'à huit à une séance. Les régions, les habitants
   et les quêtes doivent remplir ces semaines. Montrer l'échafaudage qui monte avec la bourse aiderait.
5. **« Un an » vaut pour trois séances.** À une séance par semaine, il faut presque deux ans.

Le bouton pause ne change rien aux comptes : s'absenter ne coûte déjà rien. Il sert à rassurer.

## 5. Les abus et les regrets

| Situation | Ce que fait la règle |
|---|---|
| Séances inventées | Elles rapportent au plus comme une vraie semaine de cinq jours, et un seul travail. Le jeu ne sait pas distinguer une fausse séance d'une vraie : il en limite l'intérêt. Rien n'est vendu ni comparé |
| Vieilles séances ajoutées | Trente jours de retard au plus, comme pour l'Élan |
| Séance supprimée | Les pièces non dépensées sont reprises, une seule fois. Pas de solde négatif, pas de dette, rien de détruit. La remettre ne paie pas deux fois |
| Pause pour éviter un Effacé | Le même revient, deux jours après la reprise. Pendant la pause : ni attaque, ni quête, ni expédition, ni travaux |
| Attaque jamais regardée | On ne bâtit pas avant de l'avoir regardée. Une seule attend à la fois |
| Accumulation sans fin | Aucun revenu automatique. Village et styles : 35 380 pièces, plus de deux ans à trois séances |
| Dépense regrettée | Travail annulé le jour même. Style rendu une fois en sept jours |
| Cadeau d'Isaure pris deux fois | Voir ci-dessous |

### Le cadeau d'Isaure, une seule fois

- **Une marque sur le compte**, avec la date. Pas sur l'appareil, ni sur la région : revoir la scène, changer de téléphone, faire une pause ou supprimer une séance ne la remet pas à zéro.
- **C'est le serveur qui la pose**, en même temps qu'il donne les quatre Élan. Deux appareils ouverts ensemble n'en reçoivent qu'un.
- **Sans compte**, la marque reste dans la partie locale. À l'inscription elle suit la partie ; si le compte l'a déjà, rien n'est ajouté.
- **Un joueur existant** le reçoit aussi, à la première ouverture de la nouvelle version. S'il a déjà le puits, il garde les quatre Élan.
- **À ne pas faire** : l'écrire dans le livre des semaines. La relecture n'y trouverait aucun jour actif et reprendrait le cadeau. Un essai le montre.

Les essais couvrent la marque, la pause, la relecture et la suppression de séances. Deux appareils et le passage sans compte à compte dépendent du serveur : à essayer quand il sera écrit.

## 6. À savoir avant de brancher

- **Un défaut existe déjà pour l'Élan.** Si l'on supprime une séance dont l'Élan est déjà dépensé, `solder()` (`js/core/atlas-moteur.js`) laisse une dette cachée : le gain suivant est repris à la
  relecture d'après. Le texte du code promet pourtant « aucune dette ». Les pièces l'évitent (`acquis` dans `partie.mjs`). L'Élan n'a pas été corrigé ici.
- **Les tables sont provisoires.** Le joueur simulé achète le moins cher, suit les indices trois fois sur quatre et ne joue que les jours où il bouge. De vraies personnes feront autrement.
- **Seule la région de l'Aube est simulée**, avec le vrai robot de l'Atlas.
- **Le serveur devra refaire les mêmes calculs.** Le téléphone ne décide jamais d'un gain.

## 7. Refaire les calculs

```
node --test tests/grand-jeu-economie.test.mjs
node tools/grand-jeu/economie/simulation.mjs              le bilan
node tools/grand-jeu/economie/simulation.mjs --isaure     avec et sans le cadeau
node tools/grand-jeu/economie/simulation.mjs --graines    vingt autres graines
node tools/grand-jeu/economie/simulation.mjs --ecrire     après tout changement de règle
```
