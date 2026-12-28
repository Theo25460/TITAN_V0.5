# La citadelle des Aurores

La quatrième région, prête à être dessinée et codée. Ce document explique comment elle marche. Tous les textes joués sont dans `02-textes.md`.
Les données sont dans `tools/grand-jeu/aurores/`.

En une phrase : **le pays où l'on oublie toujours quelqu'un en comptant**, et où il faut monter pour voir où l'on marche.

## En chiffres

22 lieux, 29 chemins, 9 balises, 15 ouvrages, 4 épreuves, 49 scènes, 9 quêtes, 3 visites. Tout y faire coûte 190 Élan : 45 % de plus que l'Aube.

Semaine où la porte s'ouvre, puis semaine où tout est fait. Chaque région est jouée seule, au même rythme chaque semaine.

| Séances par semaine | Aube | Marées | Obsidienne | Aurores |
|---|---|---|---|---|
| 1 | 10 puis 22 | 11 puis 26 | 12 puis 29 | **12 puis 32** |
| 2 | 6 puis 14 | 7 puis 16 | 7 puis 17 | **8 puis 19** |
| 3 | 5 puis 11 | 6 puis 13 | 6 puis 15 | **6 puis 16** |
| 4 | 5 puis 11 | 6 puis 12 | 6 puis 14 | **6 puis 15** |
| 5 | 5 puis 10 | 5 puis 11 | 5 puis 13 | **6 puis 14** |

Les deux profils les plus irréguliers, avec les mêmes robots que l'Aube :

| Profil | Ouvre la porte | A tout fait |
|---|---|---|
| Irrégulier, 0 à 4 séances | semaine 11 | semaine 27 |
| 3 séances, puis 8 semaines d'arrêt | semaine 6 | semaine 24 |

## La règle : lire la neige

1. Un sentier sous la neige ne se prend pas tant qu'on ne l'a pas lu.
2. On le lit d'une hauteur, en face. Jamais depuis l'un de ses bouts : on ne voit pas ce qu'on a sous les pieds.
3. Regarder est gratuit, autant de fois qu'on veut. Ce qui est lu reste lu.
4. Trois plis sont trop plats. Ils ne se voient que dans une lumière de côté : une balise allumée.

Rien ne se referme. Il n'y a ni horloge, ni hasard, ni météo.

| Hauteur | Ce qu'on y lit |
|---|---|
| Les créneaux | Trois sentiers le premier jour, puis la dernière pente quand six balises brûlent |
| Le clocher muet | L'aiguille, le relais, la bibliothèque, puis le raccourci de la bibliothèque |
| L'aiguille du nord | Le relais, la bibliothèque, la plaine, le col |
| L'observatoire | Le milieu du cercle, le relais par l'aiguille, la dernière terrasse |
| La dernière terrasse | Le raccourci de la plaine à l'observatoire |

La dernière pente se lit depuis les créneaux, au-dessus de la cuisine. On finit donc la région en rentrant à la maison pour regarder.

À l'écran : un bouton « Regarder la neige » dans les cinq hauteurs, et les sentiers lus qui se dessinent un par un. La carte des plis de Nils dit d'où regarder.
Il faut aussi une version en texte, pour le lecteur d'écran : « Trois plis dans la neige. C'étaient des chemins. », puis leurs noms.

**Quatre chemins se voient dès le premier jour** : ceux du Premier Passeur. Ses pas les ont tassés. Ils forment un cercle, et on revient à la borne.

## Personne ne peut rester coincé

`node tools/grand-jeu/aurores/preuve.mjs`, cinq secondes.

1. **Toutes les situations.** 33 faits ouvrent quelque chose, dont 15 sentiers à lire. Dans tous les ordres possibles : 32 546 situations, aucune impasse, 22 lieux joignables. Même résultat pour une
   personne qui revient de l'ancienne Aventure, après chacun de ses neuf chapitres. Un second calcul, écrit autrement, a trouvé les mêmes 32 546 situations.
2. **À sec.** 60 parties au hasard, 30 000 coups, près de 3 000 fois à zéro Élan. On rentre toujours au village, et on retourne toujours dans un lieu déjà vu.
3. **Les huit profils** ouvrent la porte et finissent tout, avec chacun des choix.
4. **Les épreuves.** Toutes les suites de gestes, avec chaque outil : on peut toujours gagner des deux façons.
5. **Les visites.** 706 états, aucun ne bloque.
6. **Les hauteurs.** Sans les créneaux ou sans l'observatoire, la porte serait perdue. Les trois autres aident, sans être obligatoires.

La preuve sait aussi échouer : si on enlève le dernier chemin, elle trouve l'impasse.

Ce qu'elle ne dit pas : si c'est agréable à jouer. Aucune personne n'a encore joué ni relu la région.

## La citadelle, le village ami

Cent pièces, et une seule chauffée. Les neuf habitants vivent dans la cuisine, avec un chien. On peut leur refaire neuf chambres : à minuit, tout le monde est revenu dormir dans la cuisine.

## Les personnages

| Qui | Métier | Manie | Manque | Ses scènes |
|---|---|---|---|---|
| **Edda** | Tient la cuisine | Elle compte tout, sauf une chose | Quelqu'un avec qui couper un citron | La seule pièce chauffée, Un arbre dans un pot, Un citron deux moitiés, Soixante-deux |
| **Siv** | Conduit le traîneau | Elle prête ses avis au chien | Dire qu'elle a eu peur | Ours a des doutes, Le sac du courrier, L'avis d'Ours, La nouvelle tournée |
| **Halvard** | Bibliothécaire | Il chuchote et il classe tout, lui compris | Une étagère à lui. Ou pas | Plus bas s'il te plaît, Une erreur de rangement, Une page tourne, La fiche de Halvard |
| **Nils, neuf ans** | Guetteur, sans qu'on lui ait demandé | Il ne parle qu'en questions | Que quelqu'un regarde avec lui | Nils te pose une question, Les mains sur les oreilles, Ce que Nils a vu, La réponse de Nils |
| **La Sentinelle du ciel** | Fermait la marche | Elle regarde derrière | Son nom | Quelqu'un regarde en bas, Cinq nœuds, Celle qui compte, Le petit miroir |

**Edda** a partagé un citron par hiver avec quelqu'un, pendant trente-deux hivers. Elle garde un pépin de chaque citron. L'hiver suivant, elle a mangé les deux moitiés. Elle annonce soixante et un pépins : le soixante-deuxième
est dans sa poche, et elle ne le compte pas. À la fin, on coupe un citron en deux avec elle, ou on plante le pépin. Elle dit « soixante-deux ». Personne ne dit le mot « deuil ».

**Siv** a failli tomber dans la crevasse avec son traîneau. Depuis, c'est le chien qui ne veut plus y aller.

**Nils** dit une seule phrase sans question dans toute la région. Elle change selon le côté où l'on tourne la lunette.

## Trois lieux où l'on entre

| Lieu | Salles | Ce qu'on fait | On trouve | Ce que ça raconte |
|---|---|---|---|---|
| **La bibliothèque gelée** | 4 | Suivre des fiches qui renvoient à d'autres fiches | Un carnet signé Hermine | Cinq croix par soir. Celle qui compte ne s'est pas comptée. |
| **L'observatoire** | 4 | Tourner la coupole et baisser la lunette | Le dessin d'Aurel | Il a vu le cercle, et il l'a montré. |
| **La crevasse aux mots gelés** | 3 | Remettre une conversation dans l'ordre | Un coup de cloche | « On dort ici ? » « Non. Encore un col. » |

## Trois Effacés

| Effacé | Sa vie d'avant | Son geste | Il s'arrête devant | Comment on l'apaise | Ensuite |
|---|---|---|---|---|---|
| Le cerf de givre | Il ouvrait le premier chemin du matin | Il ouvre un chemin que la neige referme | De l'eau | Une épreuve | On marche derrière lui |
| La cloche sans son | Elle sonnait le retour du soir | Elle essaie les bruits des autres | Une corde | On lui rapporte son dernier coup | Elle sonne le soir, une fois |
| Les ombres longues | Leurs gens sont partis trop vite | Elles essaient des pas | La lumière | Une épreuve | Elles donnent l'heure ou raccompagnent les gens |

La cloche est la première à n'avoir aucune épreuve. On ne la calme pas : on lui rend ce qu'elle a perdu.

## La Sentinelle du ciel

Elle s'appelle **Hermine**. Elle fermait la marche des passeurs et vérifiait que personne ne manquait. Chaque soir, elle compte cinq personnes et il en manque une. C'est elle.

On lui rend son nom avec le carnet. Elle fait un sixième nœud à sa ficelle, ou bien elle s'entend appeler et découvre quelqu'un derrière elle.

| Épreuve | Franchi | Reconnu | Au plus court | Au hasard |
|---|---|---|---|---|
| Le cerf de givre | 452 suites | 479 suites | 8 tours | 5,9 % |
| Les ombres longues | 192 | 191 | 7 | 3,3 % |
| Le silence | 112 | 109 | 7 | 5,5 % |
| La Sentinelle | 852 | 811 | 9 | 1,5 % |

## Le Premier Passeur et Aurel, ici

On suit une ligne bien droite, et on revient à la borne de départ. Il marche en rond depuis si longtemps que ses traces sont dures comme du carrelage. La deuxième fois, il ne finit pas sa phrase. Il pose le pied dans une trace, et
elle lui va. « Demain, je m'assois. »

Aurel avait vu le cercle depuis l'observatoire. Il l'a dessiné et le lui a montré. Au milieu du cercle, il s'est allongé dans la neige. Ses pas en sortent, seuls, en ligne droite, vers la Cime.

Le foyer jamais allumé : ils sont sept, côte à côte. Chaque soir, il a cru l'endroit nouveau.

## Ce qui reste ouvert pour la Cime

- Aurel a posé deux pierres. La troisième est à la Cime.
- Il a les deux mains nues : la moufle droite est dans l'Aube, la gauche en Obsidienne.
- `aurores:scene.cercleneige` : allumé, ou laissé prêt avec une chaise.
- `aurores:scene.sentinelle` : six nœuds, ou quelqu'un derrière elle. Hermine est assise sur une pierre plate.
- `aurores:scene.ciel` : la lunette tournée vers la Cime, ou vers la maison.

## Ce qu'il faudra ajouter au jeu

1. **Lire**, une façon de plus du verbe « voyager », dans le moteur et sur le serveur. Le modèle exact est `neige.mjs`. Tout tient dans les faits de la région, `lu.a~b`.
2. **Le motif « neige »** quand un sentier est fermé, avec la hauteur conseillée si on porte la carte des plis.
3. **Le passage** de l'ancienne Aventure : `passage.mjs`, à recopier dans `atlas-passage.js` et sa copie du serveur. Un sentier déjà parcouru est un sentier déjà lu.
4. **Le relief des Alpes de Lyngen** : les places sont posées à la main. Les calques « pano » manquent.
5. **Une ligne « aurores »** dans `tools/grand-jeu/commun/repetitions.mjs`, une fois les branches réunies.
6. Les traductions, une fois le français validé.
