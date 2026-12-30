# F28 : un premier affichage plus rapide

Mesuré le 28/12/2026, sur `design/hd3` au commit `d4b7aad0`, puis sur la branche `claude/f28-premier-affichage`.
Ce fichier garde les nombres, les causes et ce qui reste à gagner. Il sert à la prochaine personne qui trouvera une page lente.

## En bref

Première visite sur un téléphone moyen simulé, avec un compte (les deux nombres sont les deux ordres d'envoi, expliqués plus bas) :

| Écran | Prêt avant | Prêt après |
|---|---|---|
| Accueil connecté | 8,33 / 7,87 s | 6,59 / 6,50 s |
| Aventure | 7,97 / 8,26 s | 6,75 / 7,03 s |
| Noter une séance | 4,44 / 4,48 s | 3,82 / 3,82 s |

Rien ne change à l'œil. Une fois la page finie, sur téléphone et sur ordinateur, les écrans comparés sont les mêmes au pixel près. Seule
exception : l'image de l'Accueil sur téléphone, servie dans une taille plus proche de l'écran (5 pixels nettement différents sur 2,3 millions).

## Comment c'est mesuré

`node tools/perf/premier-affichage.mjs` ouvre le site construit dans Chromium, sans aucun accès à internet. Le site et le serveur de données
sont simulés sur la machine, sous leurs vrais noms.

- **Téléphone moyen** : processeur quatre fois plus lent, 1,6 Mbit/s, 150 ms d'aller-retour, écran de 390 × 844.
- **Première visite** : rien en réserve, mais un compte déjà connecté. **Seconde visite** : copie hors ligne installée.
- **Deux ordres d'envoi**, parce qu'on ne sait pas lequel suit l'hébergeur : « priorités » envoie d'abord ce que le navigateur demande en
  premier ; « égal » partage la liaison entre tous les fichiers. La vérité est entre les deux.
- **Affichage** : premier texte ou première image. **Grand** : le plus grand élément. **Prêt** : le contenu du compte est là et répond au doigt.
- Médiane de trois passages, en alternant l'ancienne et la nouvelle version.

**Pas faite : la mesure sur un aperçu Netlify**, que la fiche de la mission demandait. À faire avant la sortie, première et seconde visite : elle
dira lequel des deux ordres d'envoi suit l'hébergeur.

Ce sont des nombres de laboratoire. Ils comparent deux versions, ils ne disent pas ce que vivent les vrais visiteurs. Le catalogue de sports
simulé est plus petit que le vrai : l'attente du premier jour est sans doute plus longue en production.

## Avant et après

En secondes, avant → après.

### Première visite, ordre « priorités »

| Écran | Affichage | Grand | Prêt | Fichiers | Poids (Ko) |
|---|---|---|---|---|---|
| Accueil public | 1,38 → 1,40 | 1,72 → 1,70 | 1,38 → 1,39 | 14 → 14 | 225 → 220 |
| Connexion | 1,33 → 1,34 | 1,98 → 1,90 | 1,80 → 1,76 | 18 → 18 | 189 → 176 |
| Accueil connecté | 1,79 → 1,65 | 3,13 → 2,35 | 8,33 → 6,59 | 71 → 72 | 967 → 914 |
| Noter une séance | 1,76 → 1,68 | 1,78 → 1,69 | 4,44 → 3,82 | 69 → 69 | 685 → 563 |
| Aventure | 1,79 → 1,76 | 11,76 → 8,90 | 7,97 → 6,75 | 82 → 82 | 1280 → 1182 |
| Page vélo publique | 1,40 → 1,41 | 1,43 → 1,42 | 1,39 → 1,39 | 13 → 13 | 170 → 165 |

### Première visite, ordre « égal »

| Écran | Affichage | Grand | Prêt |
|---|---|---|---|
| Accueil public | 1,12 → 1,12 | 1,55 → 1,51 | 1,10 → 1,09 |
| Connexion | 1,29 → 1,16 | 1,95 → 1,84 | 1,80 → 1,77 |
| Accueil connecté | 1,68 → 1,54 | 6,66 → 4,43 | 7,87 → 6,50 |
| Noter une séance | 3,44 → 2,94 | 3,46 → 2,98 | 4,48 → 3,82 |
| Aventure | 3,41 → 3,04 | 11,94 → 9,18 | 8,26 → 7,03 |
| Page vélo publique | 1,13 → 1,10 | 1,18 → 1,14 | 1,11 → 1,08 |

### Seconde visite, ordre « priorités »

| Écran | Affichage | Grand | Prêt |
|---|---|---|---|
| Accueil public | 0,22 → 0,17 | 0,22 → 0,17 | 0,25 → 0,17 |
| Connexion | 0,19 → 0,18 | 0,21 → 0,22 | 0,29 → 0,26 |
| Accueil connecté | 0,31 → 0,27 | 0,32 → 0,31 | 0,67 → 0,67 |
| Noter une séance | 0,31 → 0,36 | 0,34 → 0,40 | 0,59 → 0,63 |
| Aventure | 0,32 → 0,30 | 0,82 → 0,75 | 0,81 → 0,74 |
| Page vélo publique | 0,18 → 0,16 | 0,18 → 0,16 | 0,20 → 0,15 |

La seconde visite n'a pas changé : les écarts sont de l'ordre du hasard (l'ordre « égal » donne les mêmes temps, à 0,1 s près). Les pages
publiques et la connexion bougent à peine : elles étaient déjà rapides. Les décalages de mise en page sont les mêmes avant et après.

## Ce qui ralentissait, et ce qui a été corrigé

| Cause | Preuve | Correction |
|---|---|---|
| Les scripts et les styles publiés portaient tous leurs commentaires | 122 Ko compressés sur 682 à l'ouverture de « Noter une séance » | La construction retire commentaires et espaces inutiles (`tools/lib/alleger.mjs`). Les sources ne changent pas, ni l'ordre d'exécution, ni les noms |
| À la première visite, la copie hors ligne (287 fichiers) se téléchargeait en même temps que les données du compte | L'Accueil et l'Aventure attendaient leurs données derrière elle | Elle attend que la page n'ait plus rien demandé depuis 2 secondes, 15 secondes au plus, et passe en priorité basse (`js/pwa.js`, `sw.js`). Une mise à jour n'attend pas |
| L'image de l'Accueil n'existait qu'en 800 et 1600 pixels de large | Un téléphone de 1024 pixels prenait la grande : 278 Ko | Une taille de 1200 pixels, tirée des images du dépôt : 139 Ko |

Effet de chaque correction, première visite, chacune ajoutée aux précédentes :

En secondes, « priorités » / « égal ».

| Version | Accueil prêt | Accueil grand | Aventure prêt | Séance prêt | Séance affichage |
|---|---|---|---|---|---|
| Avant | 8,29 / 8,00 | 3,11 / 6,70 | 7,90 / 8,20 | 4,42 / 4,43 | 1,78 / 3,40 |
| + sans commentaires | 7,75 / 7,33 | 3,02 / 6,35 | 7,38 / 7,65 | 3,81 / 3,85 | 1,67 / 2,95 |
| + copie hors ligne après la page | 7,25 / 6,66 | 3,00 / 5,30 | 6,69 / 7,03 | 3,81 / 3,83 | 1,66 / 2,92 |
| + image de 1200 pixels | 6,57 / 6,51 | 2,35 / 4,43 | 6,67 / 7,02 | 3,81 / 3,83 | 1,65 / 2,94 |

### Essayée puis retirée : ouvrir d'avance la connexion au serveur de données

`rel="preconnect"` avance le premier appel de 0,2 à 0,3 s, mais rien d'affiché n'attend cet appel : l'Accueil et l'Aventure sont prêts au même
instant avec et sans. À noter pour d'autres mesures : Chrome ignore cette balise en navigation privée, donc dans un contexte Playwright
ordinaire. Le banc travaille pour cela dans un profil normal, neuf à chaque passage.

### Deux compromis

Sur ordinateur, à la toute première visite de l'Accueil, le petit portrait arrive environ 1 seconde plus tard (9,1 → 10,1 s, un seul passage)
parce qu'il partage la liaison avec le paysage. Le paysage, lui, est complet 2,4 secondes plus tôt (12,5 → 10,1 s). Sur téléphone, les deux
arrivent plus tôt.

Quelqu'un qui quitte sa toute première page en moins de 6 secondes environ n'a pas encore la copie hors ligne : elle s'installera sur la
première page où il reste. D'ici là, le mode hors ligne n'est pas prêt et la page suivante vient du cache ordinaire du navigateur : « Noter une
séance » y est prête en 0,9 à 1,0 s au lieu de 0,6 à 0,7 s.

## Ce qui n'a pas été gagné, et pourquoi

Les points 1, 2 et 4 ont été repris pendant la préparation de la sortie, pour un appareil sans copie du compte : `js/avance.js` envoie les lectures
ensemble avant les scripts, le client prend ces réponses au lieu de redemander, et les contrôles du compte restent les mêmes. Prêt, en secondes,
« priorités » / « égal » : Accueil 6,3 / 6,2 → 4,5 / 4,4 ; Aventure 6,9 / 6,9 → 4,4 / 4,4. Avec `--apres-vitrine` (les fichiers sont gardés, pas le
compte) : Accueil 3,2 → 1,8 ; Aventure 3,8 → 1,9. Une lecture ajoutée au client ou changée d'une lettre se change aussi dans `js/avance.js` :
`tests/e2e/nouvel-appareil.e2e.mjs` le vérifie. La plus grosse réserve est maintenant le point 3.

1. **Les appels au serveur se suivent un par un.** Sur un appareil neuf : version du catalogue, sports, profil, journal, progression, puis
   aventure. Chacun attend le précédent, soit 2 à 3 secondes. C'est la plus grosse réserve. Les lancer ensemble demande de revoir
   `initSystem` (`js/main.js`), `loadServerData` et `titanReadCloudProfile` (`js/state.js`), là où l'on vérifie à qui sont les données. C'est une
   mission à part, avec ses propres essais.
2. **L'Aventure télécharge deux cartes.** Elle dessine d'abord le premier monde, puis celui du joueur quand sa sauvegarde arrive : 278 Ko pour
   rien. La carte s'affiche en grand et mérite sa taille de 1600 pixels. Il faudrait attendre de connaître le monde, ou le retenir par compte.
3. **50 à 75 petits scripts par page.** Les réunir page par page gagnerait environ 10 % de poids, mais chaque page retéléchargerait ce que les
   autres ont déjà, et la copie hors ligne grossirait. La bonne forme : un lot commun à toutes les pages connectées et un petit lot par page,
   produits à la construction. `sw.js`, les empreintes `rev=` et l'ordre d'exécution sont touchés. À faire quand les missions voisines sont entrées.
4. **Un écran « visiteur » passe environ une seconde** sur un appareil neuf, avant que le compte soit reconnu. Même cause que le point 1.
5. **La police Archivo pèse 90 Ko.** Tout ce qu'elle contient sert : la réduire changerait l'aspect.
6. **Les icônes de sport (18 Ko) bloquent un peu l'affichage.** Un essai existant fixe leur place, et il a une raison.
7. **Les pages publiques et la connexion étaient déjà rapides** : il restait peu à gagner.

## Ce qui empêche le retour en arrière

- `tests/budget-premier-affichage.test.mjs` : un plafond de fichiers et de poids pour dix pages, environ 5 % au-dessus de la mesure. Il ne
  dépend ni de la machine ni du réseau. Un plafond dépassé pose une question ; il se relève dans la même demande, avec la raison.
- `tests/alleger.test.mjs` et `tests/e2e/feuilles-allegees.e2e.mjs` : l'allègement ne change ni le code ni les règles de style.
- `tests/pwa-update.test.mjs` : la copie hors ligne attend à la première visite, jamais pour une mise à jour.

## Bon à savoir

- La construction dure environ 8 secondes au lieu de 2. Si TypeScript manque, elle publie les scripts entiers et le dit.
- Cela ne concerne que le site. L'application Android et iPhone porte déjà son code et ses images.
- Pour revenir en arrière : annuler la fusion. Aucune migration, aucun drapeau, aucune donnée touchée.
- Un essai existant est fragile sur une machine chargée, avec ou sans F28 : « installed PWA can reach help offline » (`tests/e2e/aide.e2e.mjs`)
  lit l'adresse avant la fin de la navigation.
