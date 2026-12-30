# Le grand jeu : les règles définitives

Figées le 28/12/2026 pour les missions F30 à F32. **Rien n'est branché.** Cette page suffit pour coder. L'étude et ses mesures sont dans `economie.md`.

Le code de référence est dans `tools/grand-jeu/economie/`. En cas de doute, c'est lui qui a raison, et `tests/grand-jeu-economie.test.mjs` le vérifie, cette page comprise.

| Fichier | Ce qu'il contient |
|---|---|
| `regles.mjs` | tous les nombres |
| `partie.mjs` | une partie : `avancer` relit le journal, `agir` fait un geste ou dit pourquoi il est refusé |
| `caravane.mjs`, `malus.mjs` | les pas, les malus |
| `phrases.mjs` | la phrase de l'écran pour chaque choix |

## Ce qui ne change jamais

1. Une pièce vient d'un jour où l'on bouge. La durée, le sport, l'intensité et TITAN+ n'y changent rien.
2. Aucun niveau, aucune pièce, aucun style n'est perdu. Aucun solde négatif, aucune dette.
3. Une absence ne coûte rien et n'attire personne.
4. Aucun malus ne vient du corps, et aucun ne pousse à une séance de plus.
5. Chaque choix dit son prix en une phrase, avant l'appui.
6. Le serveur calcule. Le téléphone ne décide jamais d'un gain.

## Gagner

- Un jour actif compte dix minutes au moins. Dans la semaine, du lundi au dimanche : **160, 40, 40, 20, 20** pièces, puis rien.
- En plus : 20 pour un Effacé bien reçu, 60 pour une quête, 40 par page complétée (six pages).
- Les crédits deviennent les pièces, un pour un, le jour de la sortie. Une séance enregistrée avant est payée en crédits, une séance enregistrée après en pièces, jamais les deux.
- Isaure donne 4 Élan à la première ouverture, une fois par compte. La marque est posée par le serveur, hors du livre des semaines.

## Bâtir

**Prix remplacés le 29/12/2026** pour les niveaux 2 et 3 : 30 % de plus, dans `progression.md`, B1. Ce tableau reste celui de `economie/`.

Un travail par semaine, une semaine où l'on a bougé. Fini tout de suite, annulable le jour même. Le niveau 2 s'ouvre après 5 travaux, le niveau 3 après 14.

| Bâtiment | Niveau 1 | Niveau 2 | Niveau 3 | Effet |
|---|---|---|---|---|
| Tour de guet | 70 | 580 | 1 100 | qui approche ; son point faible, sauf un géant ; tous, et quatre jours avant au lieu de deux |
| Remparts | 110 | 650 | 1 270 | 60 ; 90 ; 120 points de vie (30 sans rempart) |
| Auberge | 130 | 620 | 1 060 | l'aventurier ; deux quêtes au choix ; un lieu caché |
| Forge | 160 | 740 | 1 300 | la bonne défense arrête 60 % au lieu de 50 % ; deux défenses ; 70 % |
| Écurie | 180 | 700 | 1 150 | une expédition ; on choisit où ; deux à la fois |
| Infirmerie | 200 | 670 | 1 080 | réparer coûte 20 ; 35 ; 50 % de moins |
| Tanière du renard | 230 | 620 | 1 030 | un tour ; une piste ; un tour à deux |
| Marché | 250 | 720 | 1 130 | 2 ; 4 ; 8 styles par semaine |

Styles nouveaux : couleur 100, renard 140, sac 220, pose 290, cape 430, tenue 720. À l'ouverture, seulement 12 couleurs, 4 parures de renard et 4 capes. L'Atelier garde ses prix. Un style se rend une fois, dans les sept jours. Aucun ne change le jeu.

## Se défendre

**Remplacé le 29/12/2026** par les vagues de monstres : `progression.md`, B5 et suivants. Les effets de la tour, des remparts et de la forge aussi. Ce qui suit ne décrit plus que `economie/`.

- Le premier Effacé vient après 4 jours actifs. Les suivants : 2 jours actifs et 7 jours de calendrier au moins. Annoncé 2 jours avant. Un sur quatre est un géant.
- Son coup : 40, plus 5 par travail fini, une fois et demie pour un géant. La bonne défense en arrête la moitié.
- Selon ce qui passe, une à trois choses sont abîmées. Un géant en abîme toujours une.
- **Avant de bâtir, l'écran prévient si le rempart devient trop faible** (`rempart`).

## Réparer

| Bâtiment touché | Payer aujourd'hui | Laisser faire : attente | Laisser faire : à payer plus tard |
|---|---|---|---|
| Clôture | 40 | 1 semaine active | rien |
| Niveau 1 | 50 | 1 semaine active | 100 |
| Niveau 2 | 90 | 2 semaines actives | 180 |
| Niveau 3 | 120 | 3 semaines actives | 240 |

- Le village abîmé est **fermé** : ni travaux, ni quêtes, ni expéditions. Les jours actifs restent payés, et l'Effacé suivant approche quand même.
- **Payer, même une seule chose, rouvre tout de suite.** Les habitants s'occupent du reste.
- Sans payer, ils réparent une chose à la fois, la plus abîmée d'abord. Le village rouvre dès la première finie : **trois semaines actives au plus**.
- **Le surcoût n'est jamais une surprise.** Dès que le village est abîmé, l'écran montre ensemble les choix de payer et de laisser faire, avec le délai et le prix à venir (`reparerTout`, `reparerUne`,
  `laisserFaire`). Le prix payé ensuite n'est jamais plus haut que celui annoncé.
- **Ce n'est pas une dette.** Rien n'est prélevé tout seul, le solde n'est jamais négatif, et ne jamais payer ne bloque que le niveau suivant de ce bâtiment.
- « Plus tard » se paie quand on veut, ou avec le niveau suivant du bâtiment. Les fois s'ajoutent, trois au plus par bâtiment.
- Le village est complet à 24 travaux, sans rien à payer plus tard.

## Les malus

Un seul à la fois. Aucun pendant les quatre premières semaines actives. La fin est une date.

| Malus | Il vient de | Il fait | On le lève | Fin |
|---|---|---|---|---|
| Bâtiment à l'arrêt | les habitants l'ont réparé | il perd l'avantage de son dernier niveau | en payant ses réparations | 14 jours |
| Brume | un géant mal reçu | un Élan de plus par chemin | une balise, 2 Élan | 14 jours |
| Rancune | un Effacé mal reçu, lieu non rallumé | s'il revient, un quart plus fort, une fois | en rallumant son lieu | 28 jours |
| Pacte | on le signe (auberge et rempart) | un niveau de rempart en moins | en le rompant, sans page | 21 jours, puis une page rare |

Un pacte tous les 56 jours au plus. Sa page demande d'avoir reçu au moins un Effacé.

## La caravane

- La journée vaut le plus grand des deux, **pas ou minutes × 200**, jamais la somme, jusqu'à 8 000. Une étape fait 35 000. Ni pièce, ni Élan, ni XP.
- Trente jours relus. Rien ne recule. Aucune lecture en arrière-plan.
- À l'arrivée, une chose sur trois : un voyageur, une trouvaille, et une fois sur deux une aide (planches, 25 pièces de moins ; ou le prochain point faible). Un récit remplace ce qui est épuisé.
- Huit routes de 3 à 10 étapes. Une route parcourue garde ses couleurs.
- Les Sentiers du Titan y entrent sans rien perdre : `economie.md`, partie 3.

## L'aventurier et les expéditions

- Il passe tous les 14 jours et demande un à trois jours actifs, selon l'habitude. Pas de date limite.
- Une expédition dure 3 jours actifs et rapporte toujours une trouvaille. Quatre font une page.

## Les phrases

`phrases.mjs` les écrit avec les vrais nombres. Exemples :

- « Tout réparer : 260 pièces, et le village rouvre tout de suite. »
- « Réparer le marché seulement : 50 pièces, et le village rouvre tout de suite ; les habitants s'occupent du reste. »
- « Laisser faire les habitants : rien à payer aujourd'hui, mais le village reste fermé 3 semaines où tu bouges, et les remettre à neuf coûtera ensuite 520 pièces au lieu de 260, quand tu voudras. »
- « La forge, niveau 3 : 1 480 pièces, dont 180 pour finir ses réparations. »
- « Si tu bâtis le marché d'abord, ton rempart deviendra trop faible : même la bonne défense laissera passer un dégât ; le monter au niveau 1 coûte 110 pièces. »

## Ce qui attend un accord de Théo

- Les textes de confidentialité et la déclaration Google, avant que les pas fassent avancer la caravane.
- Toute mise en ligne, toute migration, tout drapeau.
