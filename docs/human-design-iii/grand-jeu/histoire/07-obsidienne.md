# Les forges d'Obsidienne

La troisième région, prête à être dessinée et codée. Ce document explique comment elle marche. Tous les textes joués sont dans `08-textes-obsidienne.md`.
Les données sont dans `tools/grand-jeu/obsidienne/`.

En une phrase : **le pays où un feu se garde en le couvrant**, là où un maître est sorti pour une minute.

## En chiffres

23 lieux, 29 chemins, 9 balises, 10 ouvrages, 5 épreuves, 48 scènes, 7 alliages, 3 visites. Tout y faire coûte 170 Élan : 30 % de plus que l'Aube.

| Profil | Ouvre la porte | A tout fait |
|---|---|---|
| Débutant, 2 séances par semaine | semaine 7 | semaine 17 |
| Yoga ou handisport, 3 séances | semaine 6 | semaine 15 |
| Musculation, 4 séances | semaine 6 | semaine 14 |
| Cyclisme ou ultra-trail, 5 jours et plus | semaine 5 | semaine 13 |
| Irrégulier, 0 à 4 séances | semaine 11 | semaine 24 |
| 3 séances, puis 8 semaines d'arrêt | semaine 6 | semaine 23 |

## La règle : combiner

1. On pose deux trouvailles l'une à côté de l'autre. Si elles vont ensemble, une troisième apparaît.
2. C'est gratuit, partout, autant de fois qu'on veut. On garde les deux trouvailles.
3. Les recettes sont écrites dans les lieux. L'Atlas note celles qu'on a lues. On peut aussi trouver sans avoir lu.
4. Deux trouvailles qui ne vont pas ensemble : une phrase, et rien d'autre.

| On met ensemble | On obtient | À quoi ça sert |
|---|---|---|
| Semelle brûlée, pierre qui flotte | Semelles de pierre | Traverser la coulée tiède |
| Laine noire, charbon | Cache-nez au charbon | Traverser le pré qui fume |
| Éclat de verre noir, fil de cuivre | Lunettes noires | Traverser le champ de verre |
| Couvercle, cendre | Couvre-feu | Changer l'épreuve de l'Artisan |
| Corne creuse, clous | Cor de berger | Rappeler le troupeau. Défense : le bruit |
| Clous, fil de cuivre | Carillon de clous | Une autre réponse au marteau. Défense : le bruit |
| Œuf, cendre | Œuf sous la cendre | Faire ralentir le Premier Passeur |

La semelle vient de lui. Il l'a perdue en traversant la lave, et elle permet de le suivre sans se brûler.

À l'écran : le sac, deux places vides, un bouton « Mettre ensemble ». Onze paires ont leur propre réponse. Exemple, l'œuf et les clous : « L'œuf refuse. Il a raison. »
Le diapason de Balt vibre quand deux trouvailles du sac vont ensemble. Il ne dit pas lesquelles.

## Trois passages vers l'autre côté

Ce côté-ci est ouvert dès l'arrivée. Pour passer, un seul des trois suffit :

| Passage | Avec quoi |
|---|---|
| La coulée | Les semelles, ou des dalles (6 Élan) |
| Le pré qui fume | Le cache-nez |
| Le puits | La benne réparée (5 Élan) |

Une personne qui ne combine jamais rien atteint quand même la porte. La règle fait gagner de l'Élan et ouvre des scènes. Elle ne bloque pas.

## Personne ne peut rester coincé

`node tools/grand-jeu/obsidienne/preuve.mjs`, six secondes. Les cinq vérifications des Marées, et une de plus sur les recettes.

1. **Toutes les situations.** 27 faits ouvrent quelque chose, trouvailles comprises. Dans tous les ordres : 1 644 504 situations, aucune impasse. Même chose pour une personne qui revient de l'ancienne Aventure.
2. **À sec.** 60 parties au hasard, 30 000 coups. À zéro Élan, on rentre toujours au village. 9 008 essais de combinaison, aucun objet perdu.
3. **Les huit profils** finissent tout, avec chacun des choix.
4. **Les épreuves.** Toutes les suites de gestes, avec chaque outil : on peut toujours gagner des deux façons.
5. **Les visites.** 329 états, aucun ne bloque.
6. **Les recettes.** La porte s'atteint sans une seule d'entre elles.

La preuve sait aussi échouer : si on enlève le dernier chemin, elle trouve l'impasse.

## La Marmite, le village ami

Vingt toits au fond d'un cratère endormi. Le sol est tiède, les chats aussi. On y rallume le four du village, on y refait les bains. À l'entrée, un panneau : « Bienvenue. Ne creusez pas. »

## Les personnages

| Qui | Métier | Manie | Manque | Ses scènes |
|---|---|---|---|---|
| **Brune** | Cloutière | Elle parle entre deux coups | Elle a dormi la quatrième nuit | Entre deux coups, Le tablier, Ce que dit l'Artisan, Pas un clou |
| **Sidonie et Marceau** | Elle au treuil, lui au fond | Ils jouent aux dames par un tuyau, depuis onze ans | Se voir. Ou pas | Sidonie crie dans un tuyau, Chez Marceau, Un pion de trop, La benne remarche |
| **Balt** | Réparateur | Il répare sans finir | Quelque chose à réparer | Trois scènes dans l'Aube, puis Balt dans le vent, La septième colonne |
| **L'Artisan de braise** | Garde un feu | « J'en ai pour une minute » | Son nom | Devant l'Artisan, Le feu baisse, Celui qu'il a gardé, Le récit de l'Artisan |

**Brune** avait quinze ans. Son maître est sorti pour une minute. Elle a gardé le feu trois nuits, puis elle a dormi, et tout était froid. Depuis, elle fait des clous. Il était parti sans couvrir le feu : elle n'y pouvait rien. Personne ne le lui dit, elle le calcule.

**Sidonie et Marceau** ne se sont jamais vus. Ils trichent tous les deux. Quand la benne remarche, chacun te demande de dire qu'elle est en panne.

## Trois lieux où l'on entre

| Lieu | Salles | Ce qu'on fait | On trouve | Ce que ça raconte |
|---|---|---|---|---|
| **La grande forge** | 5 | Ouvrir quatre clapets qui se commandent entre eux | Un tablier au nom de Basile | Trois traits sur un accoudoir. Quelqu'un a veillé. |
| **La galerie rouge** | 4 | Remettre trois wagons dans l'ordre avec une voie de garage | Un pion taillé dans un bouchon | Marceau triche, et il s'applique. |
| **Le four éteint** | 3 | Balayer neuf dalles sans marcher sur le propre | La moufle rouge, la gauche | Aurel dort ici chaque nuit, et repart chaque matin. |

La moufle droite est dans la cave du refuge, dans l'Aube.

## Trois Effacés

| Effacé | Il vient de | Sa vie d'avant | Son geste | Il s'arrête devant | Ensuite |
|---|---|---|---|---|---|
| Le bélier de scories | La bergerie noire | Il menait cent brebis | Il fonce, puis regarde si on le suit | Une corde | Il les mène de nouveau |
| Le marteau seul | L'enclume du carrefour | L'un des deux marteaux d'une forge | Un coup, puis la place d'un autre | Un bruit qui répond | Quelqu'un lui répond |
| Les braises errantes | La combe | Les braises que chacun rapportait le soir | Elles cherchent leur maison, seuil par seuil | De l'eau, comme au bord d'un foyer | Une par maison, dans un pot |

## L'Artisan de braise

Il s'est assis devant un feu pour une minute. Il se souvient du nom de son apprentie, et plus du sien.

Son épreuve a deux formes. Sans rien, le feu est ouvert et souffle fort. Avec le couvre-feu, il couve : la cendre domine, les bouffées disparaissent.

| | Franchi | Reconnu | Au plus court | Au hasard |
|---|---|---|---|---|
| Feu ouvert | 891 suites | 799 suites | 9 tours | 1,1 % |
| Feu couvert | 1 367 suites | 1 265 suites | 9 tours | 4,2 % |

## Le Premier Passeur, ici

On le voit deux fois. Sur la coulée, il perd une semelle et vouvoie tout le monde. Au dernier palier, il parle enfin : « Si je m'arrête, je ne repartirai pas. » Il tourne autour d'un rocher en le disant.

Son foyer s'est allumé tout seul, le sol était assez chaud. Il n'a rien vu. On peut le nourrir ou le couvrir, et la Cime s'en souvient.

## Zélie, la courrière

Elle remplace Fantin à l'auberge. Mêmes règles : des jours actifs de dix minutes, aucun sport imposé, aucune date limite, jamais plus que le rythme habituel, jamais d'Élan. Mais d'autres formes : deux jours dans la même semaine, trois semaines différentes, ou deux fois le même jour.

## Ce qui change d'une région à l'autre

Relu à côté de l'Aube et des Marées, pour que les scènes ne sortent pas du même moule :

- une histoire à deux, entendue par un tuyau, et qui ne se règle pas ;
- douze scènes avec une seule réponse : on est là, on regarde ;
- deux scènes selon le pont bâti dans l'Aube : une maçonne pour la pierre, un cordier pour les cordes ;
- un gardien qui demande des nouvelles de quelqu'un d'autre ;
- trois énigmes nouvelles. Aucune suite d'épreuve, aucun titre, aucune phrase de dialogue ne revient. Un essai le vérifie.

## Ce qu'il faudra ajouter au jeu

1. **Le verbe « combiner »**, côté moteur et côté serveur. Le modèle exact est `alliage.mjs`. Tout tient dans la liste d'objets, qui existe déjà.
2. **La seconde épreuve** d'un lieu selon le sac, `epreuveAvec`. À fondre avec celle des Marées.
3. **Le passage** de l'ancienne Aventure : `passage.mjs`, à recopier dans `atlas-passage.js` et sa copie du serveur.
4. **Le relief de la chaîne des Puys** : les places sont posées à la main. Les calques « pano » manquent.
5. **L'écran du sac**, avec ses deux places. Il doit marcher au clavier et avec un lecteur d'écran : choisir, choisir, valider. Pas de glisser obligatoire.
6. Les traductions, une fois le français validé.
