# La Cime, la fin et l'après

La dernière région, prête à être dessinée et codée. Ce document explique comment elle marche. Tous les textes joués sont dans `10-textes-de-la-cime.md`.
Les données sont dans `tools/grand-jeu/cime/`. **Tout ce document raconte la fin.**

En une phrase : **on ne monte pas pour battre quelqu'un, on monte pour lui faire une place**.

## En chiffres

10 lieux, 11 chemins, 5 balises, 3 ouvrages, 33 scènes, 1 visite, aucune épreuve. Tout y faire coûte 56 Élan, contre 131 dans l'Aube. Aller droit à la fin en coûte 30.

| Profil | Lit la dernière page | A tout fait |
|---|---|---|
| Débutant, 2 séances par semaine | semaine 4 | semaine 6 |
| Yoga, handisport ou musculation, 3 à 4 séances | semaine 3 | semaine 5 |
| Cyclisme ou ultra-trail, 5 jours et plus | semaine 3 | semaine 4 |
| Irrégulier, 0 à 4 séances | semaine 5 | semaine 9 |

**Aucune règle nouvelle à coder.** Les Marées ont la marée, Obsidienne combine, les Aurores cachent les sentiers. La Cime relit : elle regarde ce qu'on a fait ailleurs, avec les conditions que le moteur connaît déjà.

## Comment ça se passe

1. **Le pied.** Un tas de pierres et un écriteau : « Prenez-en une. » Dessous : « Pour quoi faire ? » On en prend une.
2. **Quatre replats**, un par région. Le chemin tourne autour de la montagne. À chaque replat, on allume, et le gardien de cette région se lève et monte. En montant, il rapetisse. En haut, c'est quelqu'un.
3. **Le bout du tout droit.** Son chemin à lui finit contre une falaise de dix pas. Il y a gravé « Presque », de plus en plus bas. Une corde ou une échelle suffit : c'est un raccourci, jamais une obligation.
4. **La Cime.** C'est plat. Aurel est là, avec trois pierres. « Tout seul, ça donne surtout un tas. »
5. **Le mur.** La seule visite. On pose les quatre pierres des gardiens, puis la sienne. La règle est celle des vrais murs : une pierre couvre toujours un trait. Une pierre qui ne tient pas revient dans la main.
6. **On allume. Il arrive.** Il voit le mur et passe à côté. « Excusez-moi. C'est sur mon chemin. »
7. « C'est encore loin ? » « Non. C'est ici. » On peut répondre, ou laisser Aurel répondre. La fin est la même.
8. **Le compte.** Hermine compte jusqu'à six, et s'arrête.
9. **La nuit.** Une dizaine d'images, au toucher, faites de ce que cette personne a vécu.
10. **Trois jours plus tard.** « Il reste de la soupe ? » On descend, et on rentre par la porte de la cuisine.
11. **La dernière page.** Elle est blanche. « Bon. Il reste de la place. »

Une fois le feu du sommet allumé, **tout le reste coûte zéro Élan**, descente comprise. Personne n'attend une séance pour savoir comment ça finit.

## Ce qui dépend de la personne

| Ce qu'elle a fait | Ce que ça change |
|---|---|
| Le nom de chaque gardien | Trouvé : elle l'appelle, et il répond. Pas trouvé : il monte quand même, et Aurel lui rend son nom en haut. |
| Le gardien reconnu ou franchi | Reconnu : il reste s'asseoir. Franchi : il laisse sa pierre et repart, avec une bonne raison. |
| Les lettres du bac | Données : Isaure est montée avant, avec la douzième chaise sur le dos. Brûlées : elle est au village, Aurel rentre, et elle va chercher la chaise derrière la porte. Pas toutes trouvées : « Quelles lettres ? » Ils se tournent vers toi. |
| Les trois foyers | Allumés : ils brillent cette nuit-là. Laissés prêts : il les allume lui-même en redescendant. |
| La lampe des Marées | Solenne, Yuna, ou les deux ensemble éclairent la descente. |
| Les moufles, le mot dans le four | Aurel en parle. |
| Les douze Effacés | Apaisés : on les voit des replats, et on les entend la nuit. Pas encore : une forme grise s'est arrêtée et regarde le feu. |
| Les habitants du village | Chacun monte avec quelque chose : une poutre, de la menthe, une rame. |

Sur place, trois choix restent : le toit de la halte, les pierres du sac (des bancs, des marches, ou les lui rendre) et le nom de l'endroit. Aucun n'est meilleur que les autres.

**Aucune mauvaise fin.** Le jeu ne dit jamais qu'il en existe une autre. Il ne compte pas ce qui manque. Une nuit où rien n'a été fait a ses huit images, comme les autres.

## Personne ne peut rester coincé

`node tools/grand-jeu/cime/preuve.mjs`, quelques secondes.

1. **Toutes les situations.** 288 façons d'arriver (noms, lettres, lampe, corde), 216 576 situations, aucune impasse. Chaque arrivée mène à la dernière page, avec un seul des trois retours au village.
2. **Au hasard.** 120 parties, 31 200 coups. Les autres régions changent pendant la montée : un nom retrouvé après coup ne rejoue pas la scène. À zéro Élan, on rentre toujours.
3. **La fin gratuite.** 1 648 fois, la fin est jouée en entier depuis n'importe où, sans un seul Élan.
4. **Les huit profils** arrivent au bout avec chacun des choix.
5. **Le mur.** 62 états, aucun ne bloque.
6. **Les nuits.** Chaque image est essayée avec tout ce qui la change : 5 282 nuits, 298 images différentes, aucune vide.
7. **La preuve sait échouer.** Sans la descente, elle trouve l'impasse.

## L'après

**Ce que chacun dit.** Les dix habitants, Isaure, Aurel, Osmin et le Premier Passeur ont quatre phrases : une au retour, deux pour les jours suivants, une à la saison d'après. Neuf autres personnages en ont une.
Chaque habitant a commencé quelque chose : une planche, une brioche, un jeu qui n'a que des pauses. La suite vient toute seule, qu'on soit revenu ou non.

**Le Premier Passeur descend lentement.** Il essaie ses haltes une par une. À chaque saison, il est arrêté quelque part, et l'histoire courte de la saison commence là.
Il dit s'appeler « Devant ». Son vrai nom revient à la première saison qui suit, dans le col de son manteau : Constant.

| Saison | Où il est | L'Effacé | Avec |
|---|---|---|---|
| Printemps | Un ruisseau sans nom | Le moulin à pied | Joren |
| Été | Sous le pont | L'accordéon | Sacha |
| Automne | Un verger, derrière la Cime | Le grand épouvantail | Marthe |
| Hiver | Un refuge, près du poêle | Les draps raides | Ilde |

Pour les saisons, seuls l'ouverture, l'Effacé et la fin sont écrits. Le reste viendra avec la mission des saisons.

**Rien n'oblige à rien.** Pas de liste de ce qui manque, pas de pourcentage, pas de date de fin, pas de phrase sur l'absence. Une page de saison reste ouverte ensuite.

## Pour qui codera

- `atlas-cime.js` : la région, au format de l'Aube. `avant.mjs` : tout ce qu'elle relit ailleurs, en un seul endroit.
- `fin.mjs` : `nuit(etat, habitants)` rend les images de la nuit. L'Atlas ne connaît pas les habitants : il faut lui passer la liste du Hameau.
- La nuit se joue quand la scène du compte se referme. Elle se relit ensuite, quand on veut.
- `apres.mjs` : l'après et les saisons. Les phrases du Hameau restent, et tournent avec celles-ci.
- **Avec sa Cordée** : chacun joue sa Cime. À la visite du mur, le nom d'un membre qui a déjà posé sa pierre s'affiche sous la pierre. Personne n'attend personne.
- **À corriger dans l'Aube** : une fois la fin jouée, la scène des lettres se ferme et celle d'`apres.mjs` la remplace. Sinon, la fin changerait après coup.
- **Il manque** : le relief, les images, les sons, et les ombres des gens autour du feu.
