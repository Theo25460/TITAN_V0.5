# Le grand jeu : l'économie

Proposition du 28/12/2026. **Rien n'est branché** : aucun écran, aucune migration, aucun prix changé. Les règles sont des fonctions pures, essayées et simulées sur
deux ans.

**Pour coder, lire `regles-definitives.md`.** Cette page-ci garde l'étude : les mesures, les choix et leurs raisons.

| Quoi | Où |
|---|---|
| Tous les nombres | `tools/grand-jeu/economie/regles.mjs` |
| Une partie : relire le journal, faire un geste | `tools/grand-jeu/economie/partie.mjs` |
| La caravane : ce que les pas font avancer | `tools/grand-jeu/economie/caravane.mjs` |
| Les quatre malus | `tools/grand-jeu/economie/malus.mjs` |
| Les phrases de l'écran, avec les vrais prix | `tools/grand-jeu/economie/phrases.mjs` |
| Les treize joueurs simulés | `tools/grand-jeu/economie/simulation.mjs` |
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

### Les crédits deviennent les pièces

Principe accepté par le propriétaire le 28/12/2026 : les pièces se gagnent les jours où l'on bouge, et les soldes sont gardés un pour un.

- **Changer seulement le mot ne coûte rien à personne.** La colonne `credits` peut garder son nom. Il faut changer les textes : `js/textes/fr.js`, l'application (français, anglais,
  allemand), l'aide, les conditions d'utilisation, `niveaux-et-xp.html` et les pages publiques.
- **Mais les gains resteraient ceux des crédits** : plus la séance est longue et dure, plus elle paie. C'est le contraire de la règle du jeu. Il faut donc changer aussi la façon
  de gagner.
- **Le solde, les objets et les récompenses déjà gagnées sont gardés, un pour un.** Une récompense retenue par le contrôle, ou gagnée et pas encore réclamée, est encore versée après
  la bascule.
- **La bascule se fait n'importe quel jour.** Cette semaine-là, cinq jours payés en tout, ceux d'avant compris, et toujours 160 pièces pour le premier depuis l'ouverture. Une séance enregistrée avant est payée en crédits, une séance enregistrée après est payée en pièces. Jamais les deux.

Ce que gagne une semaine type, avant et après :

| Semaine | Crédits aujourd'hui | Pièces, séances seules |
|---|---|---|
| 1 séance de 45 min | 146 | 160 |
| 2 séances de 25 min | 148 | 200 |
| 3 séances de 45 min | 296 | 240 (290 avec les compléments) |
| 5 séances de 1 h | 543 | 280 (329 avec les compléments) |
| 7 séances de 2 h | 1 185 | 280 |

Personne ne perd ce qu'il a. Mais qui s'entraîne longtemps et souvent **gagnera moins vite** qu'aujourd'hui. C'est la conséquence directe du plafond, et il faut l'annoncer.

## 2. Les règles proposées

### Gagner

- Un jour actif (dix minutes au moins) rapporte **160, 40, 40, 20, 20**, puis rien. Une semaine vaut 160, 200, 240, 260 ou 280 pièces. C'est le barème de l'Élan fois vingt, avec 40 pièces
  avancées du deuxième jour au premier.
- La durée, le sport, l'intensité et TITAN+ n'y changent rien.
- Trois petits compléments : 20 pour un Effacé repoussé, 60 pour une quête, 40 pour une page complétée (six pages payées).
- **Les pas ne donnent jamais de pièces.** Ils font avancer la caravane (partie 3).
- Aucun bâtiment ne rapporte de pièces.
- **Le cadeau d'Isaure** : quatre Élan (jamais des pièces) à la toute première ouverture, une fois par compte. Ils paient le puits (3) et le premier chemin (1) avant toute séance.

### Bâtir

Un seul travail par semaine, une semaine où l'on a bougé au moins un jour. Il est fini tout de suite. Le dernier travail s'annule le jour même.

Ces prix ont pris 20 % le 28/12/2026, arrondis à la dizaine.

| Bâtiment | Niveau 1 | Niveau 2 | Niveau 3 | Ce qu'il apporte |
|---|---|---|---|---|
| Tour de guet | 70 | 580 | 1 100 | qui approche, puis son point faible, puis quatre jours d'avance |
| Remparts | 110 | 650 | 1 270 | 60, 90, puis 120 points de vie (30 sans rempart) |
| Auberge | 130 | 620 | 1 060 | l'aventurier passe, puis on choisit entre deux quêtes, puis un lieu caché |
| Forge | 160 | 740 | 1 300 | la bonne défense arrête 60 % au lieu de 50 %, puis deux défenses au lieu d'une, puis 70 % |
| Écurie | 180 | 700 | 1 150 | une expédition, puis on choisit où, puis deux à la fois |
| Infirmerie | 200 | 670 | 1 080 | réparer coûte 20, 35, puis 50 % de moins |
| Tanière du renard | 230 | 620 | 1 030 | des tours et des pistes |
| Marché | 250 | 720 | 1 130 | deux, quatre, puis huit styles par semaine |

Le village complet : 24 travaux, 15 750 pièces. Le niveau 2 s'ouvre après 5 travaux, le niveau 3 après 14.

### Défendre et réparer

- Le premier Effacé vient après quatre jours actifs, les suivants après deux jours actifs et sept jours de calendrier au moins. Il est annoncé deux jours avant. Un sur quatre est un géant.
- Son coup vaut 40, plus 5 par travail déjà fini (une fois et demie pour un géant). Il suit le village, jamais le sport. La bonne défense en arrête la moitié.
- **Bien se défendre se sent.** Face à un Effacé ordinaire, la bonne défense évite tout dégât à qui tient ses remparts à jour. Un géant abîme toujours une chose, une seule s'il est bien reçu.
- Si le coup passe, une à trois choses sont abîmées. **Aucun niveau ni aucune pièce n'est perdu.**
- **Réparer suit le niveau du bâtiment touché** : 50, 90 ou 120 pièces pour un niveau 1, 2 ou 3, et 40 pour la clôture. L'infirmerie en retire jusqu'à la moitié.
- **Payer, même une seule chose, rouvre le village tout de suite.** Les habitants s'occupent du reste.
- **Ne rien payer coûte du temps.** Les habitants réparent une chose à la fois, la plus abîmée d'abord : une semaine active au niveau 1, deux au niveau 2, trois au niveau 3. Le village rouvre dès la première finie,
  donc après trois semaines actives au plus. Leur réparation tient debout, mais elle coûtera le double plus tard, quand on veut ou avec le niveau suivant du bâtiment.
- Tant que le village est fermé, ni travaux, ni quêtes, ni expéditions. Les jours actifs restent payés. L'Effacé suivant approche quand même : ne pas payer n'est pas une trêve.
- Une absence n'attire personne : sans jour actif, il ne se passe rien.

### L'aventurier et les expéditions

- L'aventurier passe toutes les deux semaines. Il demande le nombre de jours habituel de la personne, entre un et trois. Pas de date limite, refuser ne coûte rien.
- Une expédition dure trois jours actifs et rapporte toujours une trouvaille. Quatre trouvailles font une page. Personne ne se blesse, personne ne se perd.

### S'habiller

- Les douze objets de l'Atelier gardent **leur prix actuel**.
- Les styles nouveaux : couleur 100, renard 140, sac 220, pose 290, cape 430, tenue 720 (20 % de plus aussi). Avec l'Atelier, 60 styles pour 24 570 pièces.
  **À l'ouverture, 32** (décision du 29/12/2026) : les 12 de l'Atelier et 20 nouveaux (12 couleurs, 4 parures de renard, 4 capes), pour 14 330 pièces.
- L'étal change chaque semaine, et tout revient : aucune vente perdue. Un style se rend une fois, dans les sept jours.
- Un style ne change rien au jeu.

## 3. La caravane : à quoi servent les pas

Une caravane marche sur les routes entre le village et les régions. **Les pas la font avancer, et rien d'autre** : ni pièce, ni Élan, ni XP. Une route parcourue garde ses couleurs pour
toujours.

- Les pas comptent dès le premier, jusqu'à 8 000 par jour. Une étape fait 35 000 pas. Pas de série, pas de perte, pas de reproche : si l'on ne marche pas, elle attend.
- À chaque arrivée, on prend une chose sur trois :
  - **un voyageur** : une scène. Un sur trois indique un lieu caché, un sur cinq reste au village ;
  - **une trouvaille** de la route, trois par route ;
  - **une aide au village**, une arrivée sur deux : des planches (25 pièces de moins sur une réparation) ou un renseignement (le point faible du prochain Effacé). Sinon, un récit.
- Huit routes, 52 étapes : environ un an.

**Pour tout le monde.** La journée vaut le plus grand des deux : les pas, ou les minutes d'activité fois 200. Jamais la somme : une course de trente minutes n'est pas comptée deux fois. Les
séances apportent leurs minutes toutes seules, et l'on peut noter des minutes à la main. Une personne en fauteuil, sans capteur ou sur le site avance donc avec la même règle, sans avoir à
expliquer pourquoi. 200 est un choix de jeu, volontairement généreux : une marche modérée fait plutôt 100 pas par minute.

| Qui marche comment | Arrivées par semaine |
|---|---|
| 3 séances, 4 500 pas par jour | 1,2 |
| 3 séances, 2 500 pas par jour | 1,0 |
| 3 séances, 12 000 pas par jour | 1,6 |
| 3 séances, aucun capteur, rien de noté | 0,7 |
| 1 séance, 4 500 pas par jour | 1,0 |
| 1 séance, en fauteuil, 20 minutes notées par jour | 0,9 |
| 1 séance, aucun capteur, rien de noté | 0,2 |

### Ce qui existe, ce qui manque

| Déjà là | À faire |
|---|---|
| Le podomètre de l'application, lu à l'ouverture seulement. Android garde un total, l'iPhone sept jours | Rien de plus : **aucune lecture en arrière-plan** |
| Santé Connect : sept jours, quand on appuie, et la table des jours sur le serveur | L'état de la caravane sur le serveur |
| La règle du plus grand nombre par jour, jamais la somme | Un champ « minutes notées » |
| Les accords demandés avant chaque lecture | Le nouvel usage dans les textes, puis un nouvel accord |
| Les « Sentiers du Titan », un autre chemin fait avec des pas | Les réunir avec la caravane, voir plus bas |

### Les Sentiers du Titan entrent dans la caravane

Deux chemins de pas embrouilleraient. Voici comment n'en garder qu'un, sans rien perdre :

1. **Le jour de la bascule, une dernière lecture.** `titan_journey_sync_v1` note les lieux atteints mais pas encore enregistrés.
2. **La table des acquis ne bouge pas.** `private.titan_journey_acquisitions` garde déjà le nom, l'histoire et la date de chaque lieu. Aucune ligne n'est effacée ni recalculée.
3. **Le carnet gagne une page « Sentiers »** : tous les lieux découverts, avec leur histoire et leur date, et le total de pas. L'objectif de trente millions de pas disparaît, le total reste.
4. **La carte s'en souvient.** Un monde où un lieu était découvert a sa première route en couleurs dès le départ (`neuve(mondes)`). La caravane y passera quand même : ses rencontres restent à vivre.
5. **Les jalons de carrière restent dans le passeport.** Ils viennent du niveau, pas des pas.
6. **Les pas d'avant ne font pas avancer la caravane.** Sinon une personne très active ouvrirait des dizaines d'arrivées le premier soir.
7. **Les deux fonctions du serveur continuent de répondre** tant que d'anciennes versions de l'application les appellent. Un lieu découvert ainsi rejoint la même page.

### Les textes à changer

**Ils doivent changer avant tout branchement.** La mission qui codera la caravane s'en charge, avec l'accord de Théo à ce moment-là.

- `legal_privacy.html` promet qu'aucun pas du compteur TITAN n'est envoyé aux serveurs. Pour tenir la promesse, le téléphone calcule la caravane et n'envoie que l'arrivée.
- Le même texte dit que les pas de Santé Connect servent à les afficher. Il faut ajouter « faire avancer ta caravane ».
- **Google** accepte les jeux et les récompenses qui reposent sur les pas. Il interdit la publicité, la vente et tout usage non annoncé. Le formulaire de déclaration Play est à remplir avec cet usage
  (`mobile/docs/SANTE_CONNECT_PLAY.md`). Ces règles ont été lues par des extraits de recherche : [usages permis](https://support.google.com/googleplay/android-developer/answer/12991134) et
  [données de santé](https://support.google.com/googleplay/android-developer/answer/16558241), à relire en entier avant l'envoi.
- **Apple** demande un nouvel accord pour un nouvel usage. Sa règle sur les données de santé reste à lire.

## 4. Les malus

Ils viennent du jeu, jamais du corps ni d'une absence. Un seul à la fois. Aucun pendant les quatre premières semaines actives. Leur fin est une date du calendrier, pas un nombre de séances : on peut
aussi attendre sans rien faire.

| Malus | Pourquoi il arrive | Ce qu'il fait | Comment le lever | Fin au plus tard |
|---|---|---|---|---|
| **Bâtiment à l'arrêt** | on a laissé les habitants réparer | le bâtiment perd l'avantage de son dernier niveau | le réparer pour de bon | 14 jours |
| **Brume** | un géant a trouvé la mauvaise défense | chaque chemin coûte un Élan de plus | rallumer une balise, deux Élan | 14 jours |
| **Rancune** | un Effacé a trouvé la mauvaise défense | s'il revient, il frappe un quart plus fort, une fois | rallumer son lieu, avant ou après | 28 jours |
| **Pacte** | on l'a choisi | un rempart de moins pendant trois semaines, contre une page rare | le rompre, sans la page | 21 jours, un par 8 semaines |

### Ce que chacun change

À trois séances. Au milieu de sept graines :

| Malus | Village complet | Réparations, part des gains | Semaines sous un malus, en un an |
|---|---|---|---|
| Aucun | semaine 64 | 7,2 % | 0 |
| Bâtiment à l'arrêt | semaine 64 | 7,2 % | 0 |
| Brume | semaine 64 | 7,2 % | 0, levée tout de suite |
| Rancune | semaine 64 | 7,2 % | 4 |
| Pacte, toujours accepté | semaine 66 | 8,7 % | 18 |
| Les quatre | semaine 66 | 8,7 % | 18 |

**Les malus ralentissent peu qui joue bien.** C'est voulu : ils punissent une erreur. Qui se trompe à chaque fois finit six semaines plus tard. Le vrai frein reste le prix des travaux.

### Les trois retirés

| Essayé | Effet mesuré | Pourquoi il ennuie |
|---|---|---|
| Chantier gelé par une tempête | une semaine de plus | il ferme le seul grand geste de la semaine ; l'éviter revient à payer 30 pièces, sans rien décider |
| Défense usée après trois fois | aucun sur la durée | chaque Effacé a un point faible : la règle punit la bonne réponse |
| Route coupée | aucun sur la durée | elle arrête la caravane de qui vient de marcher |

Leur code d'essai est dans le commit `314f622a`.

## 5. Un an simulé

Graine fixe 20261228, début le 04/01/2027. Le même calcul donne toujours le même résultat.

| Joueur | Gains par semaine | Travaux à un an, sur 24 | Village complet | Attaques qui abîment | Réparations, part des gains |
|---|---|---|---|---|---|
| 1 séance par semaine | 195 | 18 | **semaine 90** | 6 sur 16 | 4,1 % |
| 2 séances | 243 | 19 | semaine 76 | 14 sur 34 | 7,6 % |
| **3 séances** | 290 | 21 | **semaine 64** | 16 sur 49 | 8,3 % |
| 5 séances | 329 | 23 | semaine 57 | 18 sur 51 | 7,7 % |
| Irrégulier, 0 à 4 | 237 | 19 | semaine 79 | 14 sur 35 | 7,6 % |
| 3 séances, arrêt de 8 semaines | 246 | 19 | semaine 72 | 14 sur 43 | 9,4 % |
| 3 séances, tout en avatar | 247 | 0 | jamais, par choix | 40 sur 51 | 20,4 % |
| Déjà avancé (départ : 8 224) | 288 | 24 | semaine 34 | 15 sur 43 | 7,0 % |
| Témoin : 3 séances, se trompe toujours | 275 | 17 | semaine 97 | 48 sur 51 | 35,4 % |
| Témoin : 3 séances, ne paie jamais une réparation | 279 | 20 | semaine 74 | 18 sur 38 | 0 % |

Vingt graines à trois séances : le village se termine entre la semaine 63 et la 68, au milieu 66. Réparer prend de 5,5 à 13,2 % des gains, au milieu 9,5 %.

| But | Résultat |
|---|---|
| Village complet en 60 à 65 semaines à trois séances | tenu avec la graine fixe (64) ; 66 au milieu de vingt graines |
| Réparer pèse 8 à 10 % des gains | tenu à trois séances |
| Une bonne défense se sent | tenu : se tromper toujours coûte quatre fois plus et 33 semaines |
| Personne ne reste bloqué plus de trois semaines actives | tenu pour tous. Seul le refus de payer mène à trois |
| Ne jamais payer coûte du temps | tenu : 4 à 6 semaines, voir plus bas |
| Une séance par semaine finit en moins de deux ans | tenu : semaine 90 |
| La caravane n'avance pas la fin du village de plus de deux semaines | tenu : deux au plus, si l'on prend toujours des planches |
| Une nouveauté presque chaque semaine | 46 semaines sur 52 à trois séances, contre 29 sans caravane |

**Le cadeau d'Isaure ne change pas l'équilibre** : avec ou sans lui, mêmes gains, même semaine de fin, et la porte de l'Aube s'ouvre la même semaine.

### Une séance par semaine : le correctif retenu

Avec 120 puis 80 pièces, une séance par semaine demandait plus de deux ans. Avec 160 puis 40, une semaine de deux jours ou plus rapporte exactement pareil.

| Joueur | 120, 80 | 160, 40 (retenu) |
|---|---|---|
| 1 séance | semaine 115 | **semaine 90** |
| Irrégulier, 0 à 4 | semaine 83 | semaine 79 |
| 2, 3 et 5 séances | 76, 64, 57 | 76, 64, 57 |

L'irrégulier gagne quatre semaines, car certaines de ses semaines n'ont qu'un jour. L'Élan, lui, ne change pas.

### Payer, ou laisser faire

La semaine où le village est complet, au milieu de sept graines :

| Rythme | Paie tout | Paie seulement la moins chère | Ne paie jamais |
|---|---|---|---|
| 1 séance | 90 | 91 | 95 |
| 2 séances | 76 | 77 | 82 |
| 3 séances | 66 | 67 | 70 |
| 5 séances | 56 | 57 | 61 |

Le prix du refus est donc à peu près le même pour tous : 4 à 6 semaines. **Fermer le village ne suffisait pas** : l'argent s'accumule pendant l'attente, et qui ne payait rien finissait presque en même temps.
C'est pourquoi il faut aussi payer le double plus tard, et pourquoi l'Effacé suivant n'attend pas.

## 6. Ce qui ne marche pas, ou se contredit

1. **Négliger ses remparts coûte cher.** Qui achète toujours le plus cher d'abord finit vers la semaine 79 et laisse 23 % de ses gains en réparations. L'écran prévient avant (`rempart` dans `phrases.mjs`).
2. **Qui se défend très mal n'a pas intérêt à payer.** À trois séances, une personne qui pose ses défenses au hasard finit en même temps, qu'elle paie ou non (semaines 76 et 77). Le témoin qui se trompe à
   chaque fois finit même plus tôt sans payer (81 contre 97). Dès qu'on suit un indice sur deux, payer redevient le bon choix. À une séance, payer l'est toujours.
3. **Des planches valant une réparation entière** finissaient le village quatre à six semaines plus tôt. Elles n'en paient donc que 25 pièces.
4. **Une réparation peut dépasser une semaine de gains** pour qui bouge un jour : jusqu'à 216 pièces, contre 160. Les habitants évitent le blocage, pas la déception.
5. **La caravane demande beaucoup de textes** : 20 scènes et 24 trouvailles. Tout est vu en un an environ.
6. **Sans capteur, à une séance et sans rien noter**, il y a une arrivée toutes les cinq semaines.
7. **« Personne ne perd » et « même plafond pour tous ».** Les soldes sont intacts, mais qui s'entraîne beaucoup gagnera moins vite qu'aujourd'hui.
8. **Un joueur avancé** arrive avec environ 8 000 pièces et finit en 34 semaines. La règle d'un travail par semaine l'empêche de tout acheter le premier soir.
9. **« Rien après cinq jours » et le village gratuit.** Les dix états du village et le personnage comptent encore le sixième jour. Cela ne donne aucune pièce.

Le bouton pause ne change presque rien aux comptes : s'absenter ne coûte déjà rien. Il sert à rassurer.

## 7. Les abus et les regrets

| Situation | Ce que fait la règle |
|---|---|
| Séances inventées | Elles rapportent au plus comme une vraie semaine de cinq jours, et un seul travail. Le jeu ne sait pas distinguer une fausse séance d'une vraie : il en limite l'intérêt. Rien n'est vendu ni comparé |
| Vieilles séances ajoutées | Trente jours de retard au plus, comme pour l'Élan |
| Séance supprimée | Les pièces non dépensées sont reprises, une seule fois. Pas de solde négatif, pas de dette, rien de détruit. La remettre ne paie pas deux fois |
| Pause pour éviter un Effacé | Le même revient, deux jours après la reprise. Pendant la pause : ni attaque, ni quête, ni expédition, ni travaux |
| Attaque jamais regardée | On ne bâtit pas avant de l'avoir regardée. Une seule attend à la fois |
| Accumulation sans fin | Aucun revenu automatique. Village et styles de l'ouverture : 30 080 pièces, un an et demi à trois séances |
| Pas gonflés, téléphone secoué | 8 000 par jour au plus, et une seule sorte de gain : des scènes, des trouvailles, une petite aide. Rien n'est vendu ni comparé |
| Pacte signé puis absence | Il finit sans page : il faut avoir reçu au moins un Effacé |
| Dépense regrettée | Travail annulé le jour même. Style rendu une fois en sept jours |
| Cadeau d'Isaure pris deux fois | Voir ci-dessous |

### Le cadeau d'Isaure, une seule fois

- **Une marque sur le compte**, avec la date. Pas sur l'appareil, ni sur la région : revoir la scène, changer de téléphone, faire une pause ou supprimer une séance ne la remet pas à zéro.
- **C'est le serveur qui la pose**, en même temps qu'il donne les quatre Élan. Deux appareils ouverts ensemble n'en reçoivent qu'un.
- **Sans compte**, la marque reste dans la partie locale. À l'inscription elle suit la partie ; si le compte l'a déjà, rien n'est ajouté.
- **Un joueur existant** le reçoit aussi, à la première ouverture de la nouvelle version. S'il a déjà le puits, il garde les quatre Élan.
- **À ne pas faire** : l'écrire dans le livre des semaines. La relecture n'y trouverait aucun jour actif et reprendrait le cadeau. Un essai le montre.

Les essais couvrent la marque, la pause, la relecture et la suppression de séances. Deux appareils et le passage sans compte à compte dépendent du serveur : à essayer quand il sera écrit.

## 8. À savoir avant de brancher

- **Un défaut existe déjà pour l'Élan.** Si l'on supprime une séance dont l'Élan est déjà dépensé, `solder()` (`js/core/atlas-moteur.js`) laisse une dette cachée : le gain suivant est repris à la
  relecture d'après. Le texte du code promet pourtant « aucune dette ». Les pièces l'évitent (`acquis` dans `partie.mjs`). L'Élan n'a pas été corrigé ici.
- **Les tables sont provisoires.** Le joueur simulé achète le moins cher, suit les indices trois fois sur quatre et ne joue que les jours où il bouge. De vraies personnes feront autrement.
- **Seule la région de l'Aube est simulée**, avec le vrai robot de l'Atlas. Le coût de la brume n'y est compté que par la balise à rallumer.
- **Les malus sont mesurés, pas ressentis.** Les nombres disent ce qu'ils coûtent. Seules de vraies personnes diront s'ils donnent envie.
- **Le serveur devra refaire les mêmes calculs.** Le téléphone ne décide jamais d'un gain.

## 9. Refaire les calculs

```
node --test tests/grand-jeu-economie.test.mjs
node tools/grand-jeu/economie/simulation.mjs              le bilan
node tools/grand-jeu/economie/simulation.mjs --caravane   la caravane, les malus, les réparations, la semaine à un seul jour
node tools/grand-jeu/economie/simulation.mjs --isaure     avec et sans le cadeau
node tools/grand-jeu/economie/simulation.mjs --graines    vingt autres graines
node tools/grand-jeu/economie/simulation.mjs --ecrire     après tout changement de règle
```
