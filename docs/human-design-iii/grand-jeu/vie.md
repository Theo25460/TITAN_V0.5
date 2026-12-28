# La vie des habitants

Ce que font Isaure, les dix habitants et le renard de l'Atlas, minute par minute, et le petit moteur qui le joue.
Rien ici n'est branché au produit, et rien n'est validé par Théo.

- **Regarder** : ouvrir `tools/grand-jeu/vie/demo.html` dans un navigateur. Aucun serveur, aucun appel.
- **Lire toutes les actions** : `tools/grand-jeu/vie/actions.md` (627 actions, 372 répliques, et les mesures).
- **Changer un mot** : le fichier de la personne dans `tools/grand-jeu/vie/habitants/`, une action par ligne. Puis les deux commandes de la fin.

## Comment une journée se fabrique

`journee(village, "2027-05-12")` rend la journée entière. `sceneA(journee, minute)` rend l'image : où est chacun, quel cycle il joue, quel objet il tient, ce qu'il dit.
Le moteur ne lit ni l'horloge ni le hasard. Même village, même jour, même minute : même scène, sur tous les téléphones.

Il pose les choses dans cet ordre :

1. le lever et le coucher ;
2. les repas, et la table commune certains soirs ;
3. la manie du jour ;
4. les rencontres, inscrites en même temps chez les deux personnes ;
5. la météo, la saison, le travail, les pauses.

Puis il ajoute les trajets, à pied, par les sentiers. On ne saute jamais d'un lieu à l'autre.

**Jamais deux jours pareils** : la manie change chaque jour, et celle de demain est interdite aujourd'hui. Une réplique ordinaire ne revient jamais le lendemain.

**Ce qui arrive en cours de journée** (`changer`) : un bâtiment neuf, une trouvaille, quelqu'un qui revient. Chacun finit son geste, puis y va. Le passé ne change pas.

## À trancher : l'heure du village

En temps réel, une visite de trois minutes ne montrerait presque rien : un repas dure trente minutes.
Dans les deux versions, les gestes vont donc **vingt fois plus vite**. Ce qui change, c'est l'heure. Un bouton de la page les compare.

| | L'heure file | L'heure vraie |
|---|---|---|
| L'horloge et la lumière | une heure du village en trois minutes | celles du téléphone |
| Ouvrir à 15 h et rester un quart d'heure | le soleil baisse, on dîne, on allume | il est 15 h 15, et l'on travaille encore |
| Revenir dix minutes plus tard | le village a reculé | la suite, normalement |
| Attaque, arrivée, retour | oui | pas encore branchés |
| Dans le code | `sceneA` | `visiteA` |

**Conseil : l'heure vraie.** Le village et la personne sont au même moment de la journée. À 15 h, on y voit autant de choses : 10 personnes dehors, 41 changements, 5 saluts et 3 répliques en trois minutes.
L'heure qui file reste utile pour une attaque ou une arrivée, qui se racontent en une minute.

`visiteA` découpe la vraie journée en quarts d'heure. Chacun contient trois cents minutes de gestes, tous choisis pour cette heure-là.
D'un quart au suivant, chacun est au milieu d'un geste que les deux connaissent. Rien ne saute, et deux appareils voient la même image.

## Isaure seule

C'est la première image du jeu. Elle a 60 gestes à elle, joués tant que personne d'autre ne vit là : négocier avec la braise, compter les fenêtres éteintes, mettre deux bols.
D'un jour au suivant, elle n'en reprend que 12 %. Ces gestes disparaissent dès la première arrivée.

## La nuit

- Deux rondes, deux personnes différentes, jamais les mêmes deux nuits de suite.
- Jusqu'à deux personnes qui ne dorment pas. Leur fenêtre s'allume.
- Le renard sort deux fois. Isaure seule se relève deux fois.
- Une chouette change de perchoir toutes les douze minutes du village, et dit parfois « Hou ». Le jour, elle dort dans le tilleul. Elle demande deux petits cycles : perchée, voler.

Il ne se passe jamais un quart d'heure du village, soit 45 secondes de visite, sans que quelque chose bouge.

## Quelqu'un s'installe

`changer(journee, { type: "arrivee", a, qui, stade })`. La personne entre par le bas du plan, son bagage dans les bras, marche jusqu'à la place et dit sa phrase d'arrivée, celle de `js/textes/hameau.js`.
Isaure vient la première. Les autres finissent leur geste, puis passent. Le soir, la personne dort sous son toit.
Avant 6 h 30, elle attend le matin. Après 21 h 30, la page la fait venir le lendemain.

## L'attaque

`attaquer(journee, { a, efface, casse })`. La cloche sonne vingt minutes de village avant le passage, une minute réelle.
Chacun file vers un abri à sa manière :

- Ilde finit son rang avant de partir ;
- Joren part avec ses deux seaux pleins, sans en perdre une goutte ;
- Lison sauve la fournée ;
- Sacha part du mauvais côté ;
- Isaure couvre le feu et ferme la porte, en dernier.

Personne n'est dehors quand l'Effacé passe, essayé tous les jours d'une année. Personne n'est blessé.
Ensuite on sort, on regarde, on répare. Si la nuit est trop avancée, on répare le lendemain.

## Les animations à dessiner

Quatorze cycles pour les onze personnes, trois pour le renard, deux pour la chouette. Une action ne demande jamais un cycle à elle : elle en choisit un et change d'objet.
Pétrir, trier des lettres et recoudre un bouton sont le même geste avec trois objets.

| Rang | Cycle | Temps à l'écran | Premier morceau |
|---|---|---|---|
| 1 | Marcher | 16 % | oui |
| 2 | Assis | 19 % | oui |
| 3 | Se pencher | 18 % | oui |
| 4 | Debout | 13 % | oui |
| 5 | Travailler des mains | 12 % | oui |
| 6 | Parler | 5 % | oui |
| 7 | Frapper | 4 % | oui |
| 8 | Porter en marchant | 3 % | oui |
| 9 | Courir | 0,4 % | oui, pour l'attaque |
| 10 | Tenir un manche | 3 % | ensuite |
| 11 | Tirer | 2,5 % | ensuite |
| 12 | Lever le bras | 2 % | ensuite |
| 13 | Allongé | 2 % | ensuite |
| 14 | Danser | 0,4 % | ensuite |

**Neuf suffisent pour le premier morceau jouable.** Ils couvrent 90 % du temps à l'écran et 82 % des actions telles qu'écrites.
Les autres actions se jouent quand même, avec un cycle voisin : `repli` dans `animations.mjs`.
S'il faut couper encore, les six premiers couvrent 83 % du temps. Mais l'attaque et la réparation demandent courir et frapper.

## Ce qui est mesuré

| | Isaure seule | Quatre personnes | Huit | Onze |
|---|---|---|---|---|
| Actions différentes par jour et par personne | 27 | 21 | 20 | 20 |
| En commun avec la veille | 12 % | 49 % | 45 % | 41 % |
| Rencontres par personne et par jour | 0 | 1,3 | 1,7 | 1,9 |

**Le caractère se reconnaît-il sans le nom ?** Un lecteur neuf (une IA, pas une personne) a reçu 55 scènes mélangées, sans nom ni lieu, et le métier de chacun.
Il en a rendu 43 à la bonne personne, soit 78 %. Au hasard, on en trouve 9 %. Sacha, Lison et Anselme : cinq sur cinq. Isaure, Perrine, Ilde et Joren : trois sur cinq.
Trois phrases confondues ont été réécrites depuis. Les autres sont des gestes calmes que plusieurs pourraient faire.

Les essais (`tests/grand-jeu-vie.test.mjs` et `tests/grand-jeu-vie-visite.test.mjs`) rejouent une année entière dans quatre villages, les attaques et les événements.
Ils refusent aussi toute réplique qui reproche une absence, pousse à s'entraîner ou suppose le genre de la personne qui joue.

## Ce qui manque

- **À l'heure vraie, ni attaque ni arrivée.** Il faut décider comment passer de l'une à l'autre : le plus simple est de laisser filer l'heure le temps de la scène.
- **Isaure seule, la nuit**, n'est dehors que 18 % du temps. Le reste, c'est la braise et la chouette.
- **Osmin et les habitants encore sans nom** du plan (guetteur, guérisseuse, aubergiste...) n'ont pas de journée. Leurs bâtiments sont sur le plan, les autres s'en servent.
- **Le plan des lieux est provisoire.** L'artiste peut tout déplacer dans `lieux.mjs` : les journées se recalculent. Les essais disent si un lieu devient trop loin.
- **À onze autour du feu, on se serre.** Des pastilles tiennent. Des personnages dessinés demanderont un cercle plus large.

## Commandes

```
node tools/grand-jeu/vie/page.mjs                 # refait demo.html
node tools/grand-jeu/vie/mesures.mjs --ecrire     # refait actions.md
node --test tests/grand-jeu-vie.test.mjs tests/grand-jeu-vie-visite.test.mjs
```
