# Le grand jeu, chapitre 1 : La vallée de l'Aube

Un vrai chapitre jouable en 3D temps réel, trois à cinq minutes, au toucher. Il ne dépend de rien d'extérieur : ni CDN, ni serveur de TITAN.

## Jouer

Servir ce dossier (par exemple `python3 -m http.server`) et ouvrir `index.html`. Ouvert en `file://`, il ne démarre pas.

- `?ips=1` (ou `#ips` dans une page privée) : compteur d'images par seconde, qualité, appels de dessin, triangles, poids reçu.
- `?acte=3` : partir d'une étape. 0 ouverture, 1 le feu, 2 le puits, 3 le lac, 4 la barque, 5 le chemin.
- `mesure.html` : une minute de mesure à faire sur un vrai téléphone.

## Ce qu'il y a dedans

| Dossier | Contenu |
|---|---|
| `jeu/` | Le jeu. `jeu.mjs` : le déroulé. `moteur.mjs` : le rendu et la qualité qui s'adapte. `lumiere.mjs` : les matières. `lieu.mjs`, `objets.mjs`, `heron.mjs`, `gens.mjs`, `feu.mjs`, `puits.mjs`, `ronces.mjs`, `pont.mjs`, `lueurs.mjs` (les lucioles : elles montrent où poser le doigt, et ce que fait l'œil du héron), `indices.mjs` (la barque, le feu jamais allumé) : le monde. `camera.mjs` et `guide.mjs` : la caméra et le chemin que les lucioles montrent. `ui.mjs` : sous-titres, mot, manette |
| `donnees/` | Le lieu, les personnages, les textures et la lumière cuite |
| `sons/` | Les sons et leur fiche `sons.json` |
| `lib/` | three.js, réduit à ce qui sert, et le décodeur de textures |
| `atelier/` | Ce qui fabrique `donnees/` et `sons/`, et ce qui filme et joue le chapitre |

## Les gestes

Aucun bouton dessiné. Des lucioles (des papillons, le jour venu) se posent là où mettre le doigt et font le geste ; elles changent de couleur à mesure qu'on avance.
Pendant un geste, tout l'écran répond. Garder le doigt posé sans bouger finit aussi par suffire, plus lentement : au clavier, ou si le geste est difficile. Réglages : `RYTHME` dans `jeu/jeu.mjs`.

| Moment | Geste |
|---|---|
| Pendant l'ouverture | frotter la braise, monter sur la Cime, garder la couleur sous le doigt, tourner la couverture de l'Atlas ; plus tard, promener les quatre lueurs |
| Souffler sur le feu | garder le doigt posé (le seul) |
| Relever le treuil | tirer vers le haut, en plusieurs fois ; lâché, il redescend un peu |
| Tourner la manivelle | faire des ronds |
| Poser les planches | un coup par planche |
| Sonner la cloche | tirer vers le bas |
| Réparer la barque | frotter le bois |
| Pousser la barque | glisser dans le sens de la barque |
| Écarter les ronces | aller et retour de côté ; elles plient, reviennent, et repoussent si on lâche |

Les textes viennent de la branche `claude/grand-jeu-histoire`. Ils sont tous dans `jeu/textes.mjs`.

## Ce qui diffère de l'ouverture écrite

L'ouverture écrite est `docs/human-design-iii/grand-jeu/histoire/02-ouverture.md`, sur `claude/grand-jeu-histoire`. Pour y revenir :

| Écrit | Ici | Où le changer |
|---|---|---|
| « Celle-là ne fait que passer. » « On l'a oubliée. Elle cherche qui s'en souvient. » | « Celui-là », « oublié », « Il » : le chapitre n'a qu'une bête, le Grand Héron | `bete` dans `jeu/textes.mjs` |
| Une grande bête grise passe sur la crête | Le héron passe dans le lac, en silhouette, sans attaquer | `ouverture()` et `bete()` dans `jeu/jeu.mjs` |
| Isaure est de dos, une gamelle à la main, et se retourne à la fin | Assise près de la braise ; on voit son visage dès le début | `ouverture()` |
| Troisième geste : ouvrir le chemin (1 Élan), avec ses quatre répliques sur l'Élan | Le dernier Élan répare la barque du héron. Le chemin s'ouvre en marchant. « Une fois ouvert, il reste ouvert », « Voilà, plus d'Élan » et « Il revient les jours où tu bouges » ne sont pas dites : la règle de l'Élan reste à placer | `laBarque()` et `leChemin()` |
| « Le feu, d'abord. On souffle, mais pas trop fort. » | « Le feu, d'abord. On souffle. » : le geste ne mesure pas la force. À la demande de la session qui suit les missions ; Théo peut la rétablir | `leFeu` dans `jeu/textes.mjs` |
| Aucun texte pour deux moments du jeu | Ajouté ici : « Il manque des planches. Il y en a près de la barque. » et « Ne bouge pas quand il regarde. » À valider par Théo | `trou` et `immobile` dans `jeu/textes.mjs` |
| Aucune phrase ne relie l'Élan au sport | « Cette lueur, c'est ta marche d'aujourd'hui. Elle répare ce que tu veux. » Accord de Théo le 29/12/2026, pour cette phrase seulement | `elan` dans `jeu/textes.mjs` |
| Le feu jamais allumé est aux Marées : « Derrière le phare, un feu tout prêt, bois rangé par taille. » | Dans l'Aube, comme le prévoit la bible : « Un feu tout prêt, bois rangé par taille. » La suite, « Rien n'a brûlé. Quelqu'un l'a préparé, et n'est pas resté. », est mot pour mot | `foyer` dans `jeu/textes.mjs` |
| Un compteur d'Élan, de 0 à 4 | Quatre lueurs dans le monde, aucun chiffre | `elanRestant()` |
| La balise, la version courte de 24 secondes | Pas encore faites | |

Le lac et le héron viennent de `06-aube-completee.md`, le feu jamais allumé de `05-textes-des-marees.md`.

## Vérifier

- `node atelier/toucher.mjs dossier 0` : joue tout le chapitre au doigt et échoue si un appui reste sans effet plus de 6 secondes, si rien ne guide pendant 9 secondes ou si une étape dure trop.
- `node atelier/film.mjs dossier acte secondes pas` : photographie le chapitre et donne le maximum d'appels de dessin et de triangles.
- Si la bête surprend le héros pendant qu'il appuie sur un geste, rien ne doit rester coincé : `agir()` ne commence aucun geste tant que `pris` est vrai.
- Budgets : moins de 100 appels de dessin, moins de 150 000 triangles, moins de 6 Mo reçus avant le titre (serveur qui compresse), définition plafonnée à 1,5.

Ces outils tournent sans carte graphique : ils ne disent rien de la vitesse sur un téléphone.

## Changer un personnage

Les personnages sont faits par la session « finition visuelle » (`tools/atlas-3d/`). Déposer le modèle d'origine puis lancer `node atelier/alleger.mjs isaure` : il resserre les textures et le maillage et écrit `donnees/isaure.glb`.

## L'application mobile

Voir `EXPO.md`. Les licences sont dans `LICENCES.md`.
