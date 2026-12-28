# L'archipel des Marées

La deuxième région, prête à être dessinée et codée. Ce document explique comment elle marche. Tous les textes joués sont dans `05-textes-des-marees.md`.
Les données sont dans `tools/grand-jeu/marees/`.

En une phrase : **l'archipel où il faut savoir attendre**, sur les pas d'un homme qui n'a jamais su.

## En chiffres

22 lieux, 27 chemins, 9 balises, 9 ouvrages, 5 épreuves, 41 scènes, 3 visites. Tout y faire coûte 151 Élan : 15 % de plus que l'Aube, comme prévu.

| Profil | Ouvre la passe | A tout fait |
|---|---|---|
| Débutant, 2 séances par semaine | semaine 7 | semaine 16 |
| Yoga ou handisport, 3 séances | semaine 6 | semaine 13 |
| Musculation, 4 séances | semaine 6 | semaine 12 |
| Cyclisme ou ultra-trail, 5 jours et plus | semaine 5 | semaine 11 |
| Irrégulier, 0 à 4 séances | semaine 11 | semaine 22 |
| 3 séances, puis 8 semaines d'arrêt | semaine 6 | semaine 21 |

## La règle de la marée

1. La mer est basse ou haute. On arrive à marée basse.
2. Chaque voyage la fait tourner.
3. Le sable demande la marée basse. Le canot demande la marée haute. La terre ferme ne demande rien.
4. Attendre la fait tourner sans bouger. C'est gratuit, partout, autant qu'on veut.

Il n'y a ni horloge ni hasard. La mer d'une personne partie deux mois est comme elle l'a laissée. Yuna l'explique sur le caillou d'attente, juste après la première marche dans le sable :
la mer vient de monter, et il n'y a rien d'autre à faire que s'asseoir.

À l'écran : un seul bouton, « Attendre la marée », et une petite phrase qui change à chaque fois. La Table des marées, donnée par Yuna, montre la marée que demande chaque chemin.

| Toujours ouvert | À marée basse, le sable | À marée haute, le canot |
|---|---|---|
| Les Échasses · la cale | Les Échasses · le caillou d'attente | La cale · l'îlot du Goûter |
| Les Échasses · la jetée | Le jardin de sel · le champ de moules | La jetée · la bouée |
| Les Échasses · la maison des marées | Le champ de moules · le caillou | La bouée · le feu des deux verres |
| La maison · le jardin de sel | Le caillou · l'îlot du Goûter | Le mouillage · le phare |
| Le jardin de sel · la grève | Le caillou · le banc des phoques | Le Grand Merci · la grotte bleue |
| La grève · le nez du géant | Le banc · le Grand Merci | |
| La maison · le nez (passage caché) | Le banc · le phare couché | |
| L'îlot · le mouillage | Le phare couché · le phare | |
| Le phare · la tourelle · la grotte | Le Grand Merci · le feu | |
| Le feu · le chenal · la pierre sèche · la passe | | |

Le canot n'est jamais obligatoire. Sans lui, seule la bouée est hors d'atteinte. Avec lui, on attend presque trois fois moins : 0,8 fois par trajet au lieu de 2,1.

## Personne ne peut rester coincé

`node tools/grand-jeu/marees/preuve.mjs`, trois secondes. Le programme vérifie cinq choses.

1. **Toutes les situations.** 19 faits ouvrent un passage. Il les combine dans tous les ordres possibles : 21 732 situations, aucune impasse. Même chose pour une personne qui revient de
   l'ancienne Aventure, quel que soit son chapitre.
2. **À sec.** 60 parties au hasard, 30 000 coups, avec le vrai moteur. À zéro Élan, on peut toujours rentrer au port et retourner partout où l'on est déjà passé, sans payer.
3. **Les huit profils** finissent tout, avec chacun des choix.
4. **Les épreuves.** Toutes les suites de gestes, aux deux marées, avec chaque outil : on peut toujours gagner des deux façons.
5. **Les visites.** 272 états, aucun ne bloque.

La preuve sait aussi échouer : si on enlève le dernier chemin, elle trouve l'impasse.

## Les Échasses, le port ami

Douze maisons sur pilotis, vides pour la plupart. Les gens sont partis, les maisons ont des pattes, elles sont restées. On peut y refaire le quai, rouvrir la cantine et ouvrir les caisses de Mahaut.
Si le feu des deux verres est rouge, trois bateaux rentrent. S'il est vert, une voile salue au large.

## Les personnages

| Qui | Métier | Manie | Manque | Ses quatre scènes |
|---|---|---|---|---|
| **Mahaut** | Ramasse ce que la mer rend | Elle nomme les objets | Son homard, Gérard | Les maisons sur pattes, Un homard de pierre, Gérard s'est rassis, Trente ans de caisses |
| **Kelig** | Batelier | Il parle aux bateaux | Sa barque, prêtée un mardi | Quatre planches, Une barque empruntée, La rame, Un nœud ou pas |
| **Yuna** | Dessine les marées | De l'encre jusqu'au coude | Un bleu, et un merci qu'elle évite | Attention ça sèche, Le caillou d'attente, Le chiffon, La grande carte |
| **La Gardienne** | Garde la passe | Elle regarde quand on s'arrête | Son nom | Devant la Gardienne, La passe s'ouvre, Un nom dans le registre, Son récit |

Solenne revient de l'Aube pour deux scènes. Sa lampe brille encore, alors qu'elle est partie : c'est Yuna qui la remonte chaque soir, sans l'avoir dit à personne.

## Trois lieux où l'on entre

| Lieu | Salles | Ce qu'on fait | On trouve | Ce que ça raconte |
|---|---|---|---|---|
| **Le Grand Merci** | 5 | Rouler cinq barils pour redresser le navire | Le registre | Un passager n'a pas voulu attendre la marée. Armande a embarqué quand même. |
| **Le phare qui respire** | 4 | Monter un poids. Trois tours, le frein, une pause, un tour | Un chiffon taché d'encre | Quelqu'un vient chaque soir. |
| **La grotte bleue** | 4 | Faire monter l'eau, puis la faire redescendre un peu | Le bleu du fond | Il est venu, l'eau était trop basse, il n'a pas attendu. |

Au phare et dans la grotte, forcer ne marche pas. Il faut lâcher un peu pour monter. Personne ne le fait remarquer.

La visite se joue sur l'appareil, sans Élan. On sort quand on veut, tout reste en place. À la fin, le choix est une scène ordinaire : le serveur n'a rien à apprendre.

## Trois Effacés

| Effacé | Il vient de | Sa vie d'avant | Son geste | Il s'arrête devant | Ensuite |
|---|---|---|---|---|---|
| La barque sans rameur | Le mouillage | La barque de Kelig, prêtée et jamais attachée | Elle attend qu'on monte | Une corde | Elle retourne à la cale |
| La nuée d'écume | La tourelle | Des sternes qui suivaient les bateaux | Elle tourne autour d'un mât | Une lumière fixe | L'une d'elles te suit |
| Le vieux homard de pierre | La jetée | La statue sur laquelle on grimpait | Il s'assoit et garde | Trois coups | Il tient la balise |

Allumer la balise du lieu apaise l'Effacé. À dessiner : le même geste dans l'attaque et dans l'épreuve, pour que l'une apprenne à lire l'autre.

## La Gardienne des courants

Elle s'appelait Armande et tenait la barre du Grand Merci. Un homme pressé l'a fait partir trop tôt. Elle est assise au milieu de la passe depuis.

Son épreuve change avec la mer. À marée haute, les vagues dominent. À marée basse, ce sont les algues : un pas de plus à faire. Comme on peut attendre, on choisit.

| | Franchi | Reconnu | Au plus court | Au hasard |
|---|---|---|---|---|
| Marée haute | 1 122 suites | 1 063 suites | 8 tours | 1,3 % |
| Marée basse | 428 suites | 460 suites | 10 tours | 0,8 % |

Courir du début à la fin échoue toujours. Ne pas bouger aussi. Lire ce qui est annoncé suffit. Rater ne coûte rien.

## Fantin, l'aventurier

Il raconte de très grandes aventures, qui rétrécissent dès qu'on pose une question. Ses cinq quêtes comptent des jours actifs de dix minutes : jamais un sport, une distance ou une vitesse. Elles
demandent au plus le rythme habituel, trois jours au maximum. Il n'y a pas de date limite, et une pause les fige. L'une d'elles demande de ne rien faire pendant un jour.

La récompense est affichée avant d'accepter : quelques pièces et un petit signe. Jamais d'Élan.

## Ce qu'il faudra ajouter au jeu

1. **La marée**, côté moteur et côté serveur : un champ `regions.marees.maree`, un refus `ATLAS_MAREE`, et `voyager` avec `attendre`. Le modèle exact est `maree.mjs`, 50 lignes.
2. **La seconde épreuve** d'un lieu, `epreuveBasse`.
3. **Le passage** de l'ancienne Aventure : `passage.mjs`, à recopier dans `atlas-passage.js` et sa copie du serveur.
4. **Le relief des Lofoten** : les places sont posées à la main sur une feuille plate. `batir.mjs` refait les tracés quand elles bougent. Les calques « pano » manquent.
5. **L'écran d'une visite** : une salle, deux ou trois choses à toucher, l'énigme, la sortie toujours visible.
6. Les traductions, une fois le français validé.
