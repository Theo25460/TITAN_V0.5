# La mémoire du village

Les règles et les textes de ce que le village retient : l'album, les lettres, le bilan du mois, l'arbre. Préparation : aucun écran ne les lit encore,
aucune base, aucun réseau, aucune IA. Fonctions pures : même entrée, même réponse. Le jour est toujours donné par l'appelant.

À lire : [LETTRES.md](LETTRES.md) (toutes les lettres, et ce que reçoivent trois personnes fictives) et [resultats.md](resultats.md) (trois ans de six vies).

| Pour | Appeler | Rend |
|---|---|---|
| Lire le journal | `lireJournal(lignes)` de `journal.mjs` | les événements, dans l'ordre. Les lignes sont celles de `private.village_events` : `{ day, told }` |
| L'album | `souvenirs({ village, seances, complet, jour, gardes })` | `{ jour, titre, phrase, taille, poids, sujet, seance, regles, partage }[]` |
| Une lettre | `lettreDuJour({ village, seances, complet, jour, recues, sansRepos })` de `choisir.mjs` | la lettre du jour, ou `null`. `choix` : vide, ou deux réponses `{ id, reponse }` à toucher |
| Relire une lettre reçue | `encoreVraie(recue, { village, seances, complet })` | la lettre, corrigée s'il le faut, ou `null` : elle se retire, sans message |
| Le mot d'arrivée | `motsDuJour(village, jour)` | un par habitant arrivé ce jour-là |
| Le bilan | `bilan({ village, seances, complet, mois })` | une lettre d'Isaure en deux paragraphes, ou `null` avant l'ouverture |
| Une phrase plus longue | `souvenirLong({ habitant, village, seances, complet, jour, dits, recues })` | la phrase quand on touche un habitant, ou `null` |
| Le temps d'un chantier | `tempsDeConstruction(etat, id, seances)` de `temps.mjs` | « Trois à cinq semaines à ton rythme », ou `null` |
| L'arbre | `lanternes(souvenirs)` de `arbre.mjs` | douze au plus : `{ jour, titre, branche }` |
| Le registre | `registre(village, jour)` | les habitants, leur arrivée, trois événements chacun |
| Gratuit ou TITAN+ | `acces(quoi, { plus, garde })` de `acces.mjs` | la seule table. Aucun autre fichier ne connaît l'abonnement |

`village` vaut `{ ouvert, graine, evenements, changes }`. `seances` vient de `../phrases/depuis-titan.mjs`, qui ne laisse passer ni note, ni ressenti, ni
fréquence cardiaque, ni lieu. `complet` dit si la liste contient tout le journal : sinon, rien ne parle de sport, et rien n'est retiré.

## Ce que l'appelant garde

- Les lettres reçues : `{ id, jour, choix }` suffit. Le texte se réécrit avec `encoreVraie()`. `choix` est l'identifiant de la réponse touchée, et rien d'autre ; absent tant
  qu'on n'a pas répondu. Huit lettres posent une question. Elle ne donne rien, et l'habitant en reparle une fois, deux semaines plus tard au moins.
- Les phrases longues déjà dites : `{ id, jour }`.
- Les pages ouvertes (`gardes`) : une page ouverte reste si une séance disparaît, tant que le village a quelque chose à en dire.

Les souvenirs, eux, ne se gardent pas : ils se recalculent. `regles` porte la version des règles du village et de la mémoire, pour redessiner ce jour-là.

## Les règles

- Un fait sur la personne ou sur le village est toujours calculé. Le reste d'une lettre est inventé, et ne contredit jamais l'état du village.
- Un habitant ne raconte que ce qu'il a pu voir. Les gens qu'il nomme sont là aussi.
- Une baisse, une absence, un mois vide ne sont jamais commentés. Un mois sans fait nouveau n'a pas de lettre.
- Une vague d'ombres vient chaque semaine. Lettres, bilans et souvenirs ne parlent que des marquantes (`marquante` dans `journal.mjs`) : la première, la première casse,
  la première fois que tout tient ensuite, la première grande ombre, puis une grande ombre tous les quatre mois au plus. Le journal les écrit `{ type: "regarder", id, geant, crans }`,
  où `geant` veut dire « menée par une grande ombre ».
- La première lettre est toujours un accueil, lié aux séances faites depuis l'ouverture. Aucune ne parle de repos avant la quatrième.
- Une blessure est une donnée de santé : aucun texte n'en parle et rien ici ne la reçoit. Pendant cette période, passer `sansRepos: true` à `lettreDuJour()` : aucune lettre
  ne parle de jours sans séance.
- Une lettre sans choix n'attend jamais de réponse.
- Une à deux lettres par mois, 17 jours d'écart au moins, aucune relue avant quatre ans, jamais deux chutes drôles de suite. Les nombres sont dans `regles.mjs`.
- Un souvenir partagé (`partage`) ne dit ni pause, ni santé, ni lieu.

## L'arbre à souvenirs

L'idée de Théo, 29/12/2026 : on touche l'arbre, on plonge dedans, des bulles dorées flottent, une par souvenir. L'intérieur est
accepté ; ce qu'il reçoit et ce qu'il dit est dans `arbre/LIVRAISON.md`.

| Quoi | Où |
|---|---|
| Toutes les bulles, sans limite | `bulles({ seances, complet, jour, village, masques, nomDuSport, langue })` de `bulles.mjs` ; `arbreSouvenirs()` y ajoute tout ce que l'écran affiche. `seances` : `seanceDeSouvenir(log)` de `mesures.mjs` |
| Le tri | `trier(liste, "tout" / "premieres" / "records" / "sports" / "village")` de `tri.mjs`, sans dépendance |
| Un temps sur 5 km, 10 km, un semi, un marathon, 1 km à la nage | `tempsSur(log)(km)` de `mesures.mjs` : des minutes arrêts compris, ou `null` |
| L'écran | `ouvrirArbre()` de `arbre/vue.mjs`. Le passage par le creux du tronc : `passage.mjs`. La place de chaque nom : `noms.mjs` |
| L'essayer | `arbre/index.html`, à servir depuis la racine du dépôt. `?debut` : un seul souvenir. `?liste` : la version simple. `?langue=en`, `?langue=de` |
| Refaire les données, les captures et la vidéo | `node arbre/fabriquer.mjs`, `node arbre/film.mjs <dossier>` |

**Ce qu'un temps sur 5 km exige.** Une séance d'au moins 5 km dont la durée totale est sous le palier, ou cinq kilomètres entiers qui se suivent dans le
fichier d'une montre, toute la pause de la séance ajoutée. Rien d'autre : 10 km en 56 min ne disent rien des 5 premiers. Une sortie enregistrée par le GPS
de TITAN ne garde pas ses kilomètres avec la séance : seul son temps total compte. Le tapis n'a pas de palier.

**Une séance, une bulle.** La première fois donne le nom, le reste se lit dedans. Pas de bulle pour une pause, un retour, une vague d'ombres.
Le masquage est une liste d'identifiants que l'appelant garde ; l'essai ne garde rien. Textes : `textes-bulles.mjs`, `langues/en/bulles.mjs`,
`langues/de/bulles.mjs`. L'image du village de la page d'essai vient du jeu ; le vrai arbre est dessiné par la finition visuelle.

**À reprendre (29/12/2026)** : produire les règles et l'écran pour le site et l'application (`tools/build-village.mjs`), refaire le film (`film.mjs`), mettre à
jour la page privée. Puis traduire les phrases de la progression (vagues, repos, chantiers : `ba910cc7c`, où `malus()` n'a plus que la phrase du pacte) et ses 191 petites choses.

## Ajouter une lettre

Une ligne dans `lettres/<habitant>.mjs` : `[nom, situation, ton, chute, texte, { avec, si, apres, attendre, choix }]`. Les situations sont dans `situations.mjs`. Puis :

```
node tools/grand-jeu/memoire/lecture.mjs
node tools/grand-jeu/memoire/simulation.mjs --ecrire
node --test tests/grand-jeu-memoire.test.mjs tests/grand-jeu-memoire-temps.test.mjs tests/grand-jeu-memoire-langues.test.mjs
```

## Les langues

Le site connecté est en français seulement. L'application parle français, anglais britannique et allemand (au tutoiement), en kilomètres partout. Toutes les fonctions qui rendent un texte prennent
`langue` : `"fr"` (d'office), `"en"` ou `"de"`. Dans l'objet pour `lettreDuJour`, `possibles`, `encoreVraie`, `bilan`, `souvenirs` et `souvenirLong` ; en dernier argument pour `motsDuJour`, `registre` et
`tempsDeConstruction`. Le nom d'un accès est dans `langue("de").acces.lettre` (`langues/index.mjs`).

- **La langue ne change jamais ce qui est choisi** : ni la lettre, ni le jour, ni l'identifiant, ni les nombres. On garde l'identifiant, on écrit la phrase à l'affichage : changer la langue de l'application relit tout.
- `langues/fr.mjs`, `langues/en/` et `langues/de/` rendent le même paquet : les nombres et les dates (`mots`), les textes et leur grammaire (`bilan`, `souvenirs`), les lettres, les phrases longues, le registre, le temps, les accès.
- La blague s'adapte, elle ne se traduit pas mot à mot. Une séance est « a session », « eine Einheit » ; une vague, « a wave of shadows », « eine Schattenwelle » ; le refuge, « the shelter », « der Unterschlupf ».
- Ajouter ou retirer un texte français demande le même geste dans les deux autres langues, au même rang : `tests/grand-jeu-memoire-langues.test.mjs` le refuse sinon. Une relecture par une personne de langue maternelle reste à faire.

Le vrai arbre est prêt (`claude/finition-visuelle`, `80d0da8ef`, `village-batiments/arbre.mjs`) : sa caméra entre elle-même dans le creux et finit sur une lumière unie,
rgb(255, 242, 199). À ajouter à `ouvrirArbre` : commencer et finir sur cette couleur, sans image, pour qu'on ne voie pas la couture ; l'image reçue reste le secours.
Les noms des événements des vagues sont fixés par l'installation : `journal.mjs` peut suivre (`regarder` avec `choses`, `crans`, `grande`, `premiere` ; `annonce`,
`poser`, `retirer` ; `batir` avec `etape`, `sur`, `fini` ; `reprendre`, dont on ne dit jamais la raison ; `defendre` a disparu).
