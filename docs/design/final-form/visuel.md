# Visuel : expérience utilisateur et direction artistique
89 captures faites le 26/12 (`ffa/visuel/captures/`), environ 75 regardées (`planches/`), plus les captures Android et iPhone du dépôt. Un seul thème, la nuit : choix de la charte.

## 1. Notes
**Expérience utilisateur : 14,5/20.** Navigation claire, un bouton par écran, saisie courte, textes sobres (vu : saisie, planning, réglages). États vides, pannes et hors-ligne expliqués. Ce qui empêche 18 : premier contact occupé par un décor ; record sans relief ; écrans vides et attentes sans forme ; visages en double.

**Direction artistique : 12/20.** Vraie base : Archivo étroit, grands chiffres, crête, 257 icônes de sport cohérentes (`inv-icones-sport.png`), une couleur par espace. Ce qui empêche 18 : trois imageries sans lien (peinture fantastique, blasons de métal, pictos au trait) ; les peintures viennent d'une IA d'image.

**Reconnaît-on TITAN sans le logo ?** Oui sur l'Accueil et les Statistiques, grâce à la crête. Non sur Connexion, TITAN+ et Aventure (images de n'importe quel jeu), ni sur Réglages et Communauté (sombre propre, anonyme).

### Ce qui fait « assemblé par IA »
| Écran | Élément précis |
|---|---|
| Site, connexion, inscription, Accueil, première balise | La même vallée : arche ronde, cascades, silhouette à cape. De la fantasy avant du sport |
| Aventure | Même tableau assombri, balises posées dessus : le chemin traverse le vide et l'eau |
| Personnaliser, Fil, Clubs, barre du haut | Six portraits « couverture de roman » sur fond flou |
| Profil, Carnet | Blason métal et or surchargé, illisible à 44 px |
| Insignes | Une quinzaine de noms, le même bouclier-coche pour les douze d'aventure |
| TITAN+ | Aurore boréale violette sans rapport avec comparer ou faire un bilan |

### Inventaire
| Famille | Fichiers et origine | Poids Web | Avis |
|---|---|---|---|
| Mondes, gardiens, portraits | 32, OpenAI ImageGen (`RENAISSANCE_ART.json`) | 2,9 Mo | Cohérents entre eux, hors charte. Retrait prévu en N6 |
| Grades | 14 fichiers, 7 dessins ; origine précise à confirmer (certains candidats viennent d'un dossier « Gemini ») | 444 Ko | Hors charte, aucun remplacement prévu |
| Objets | 9 fichiers, dossier « Gemini » (`fusion-20261117.json`) | 268 Ko | Sceau utilisé ; coffre et relique sans usage trouvé |
| Boss, monstres | 40, style IA (origine supposée) | 5,6 Mo | Horreur, aucun usage trouvé, encore publiés |
| Anciens portraits | 10, style IA (supposé) | 1,2 Mo | Repli lu dans `js/ui.js:312` |
| Héros du site | 4 fichiers ; vallée ImageGen, coureuse d'origine inconnue | 320 Ko | Deux styles |
| Icônes de sport | 257 + 5 familles, dessinées par script | 88 Ko | **La meilleure pièce** |
| Graphiques | 4 formes, code | — | Bons, à garder |
| Mouvements | 5 animations CSS | — | Sobres |

## 2. Défauts
1. **Des personnes différentes, le même visage.** Vu : « 12 jours à deux » montre deux fois le même portrait ; dans Clubs, Toi et Maximilien aussi (données simulées). Lu : six portraits en tout, et tout nouveau compte reçoit « scout » (`js/app/shell-nav.js:27,54`). Correction : lot V1. M
2. **Un record a l'air d'une séance ordinaire.** Vu : `resultat-record`, une phrase blanche. L'image à partager, elle, est toute ambre. Zone : `js/app/moment.js`, `SessionResultScreen.tsx`. Correction : lot V3. S
3. **Les insignes se ressemblent tous.** Lu : `aventure-carnet.js:194` donne « shield » à chacun. On gagne un mot, pas un objet. Lot V2. M
4. **6,2 Mo d'images sans usage trouvé partent en ligne** : boss, monstres, coffre, relique, ancienne boutique, ancienne image de partage, ancien héros du site. Vérifier d'abord en base l'adresse `/image/shop/`. Correction : `tools/build-public.mjs`. S
5. **États vides sans promesse.** Vu : Communauté, Séances et Records laissent environ 70 % d'écran noir ; Statistiques et Profil montrent un exemple, si pâle qu'on le devine. Lot V4. S
6. **Attente vide.** Vu, scripts retardés de 3,5 s : Statistiques n'affiche que le titre et les onglets. Les squelettes n'arrivent qu'après le code. Correction : formes dans le HTML de départ. S
7. **Le message court cache le jeu.** Vu : « Quête gagnée » recouvre une balise et les noms du Carnet. Correction : le placer dans la feuille du bas. S
8. **La feuille Partager n'est pas à la charte.** Vu : libellés petits, cases du navigateur, bas de l'image vide. Zone : `share.js`, `card.js`, `story.js`. S
9. **Couleur contradictoire.** Vu : sur Objectifs et Planning, l'onglet Accueil est actif, mais azur, la couleur de Progrès. S
10. **La ligne d'ancres des pages publiques ressemble à du texte perdu.** Vu : Niveaux et Coachs, quatre à sept liens cyan avant la première image. S

**Textes ou écrans faibles :** « Sortie GPS » du site annonce « bientôt » ; Distinctions n'est qu'une liste de noms ; TITAN+ aligne trois actions concurrentes.

**Écarts Web/mobile** (captures natives de contrôle, pas un vrai téléphone) : bienvenue en plein écran peint sur mobile, bandeau sur le Web ; tracé et courbes de niveau dans le résultat natif, non vus sur le Web ; interrupteurs ronds contre carrés.

## 3. Améliorations : le système « Le relief »
**Idée :** tout ce qu'on voit est la crête, vue de plus ou moins près. À plat pour les données, taillée en deux versants pour l'identité, sculptée en 3D pour l'Atlas. Même soleil en haut à gauche, mêmes gris, laiton réservé aux trois plus hauts grades. L'esquisse calculée se trouve dans `ffa/visuel/esquisse-relief.png` (source `esquisse.mjs`). C'est une piste : les grades font encore penser à des sapins, les signes d'insignes sont à redessiner.

| Lot | Question résolue et fonctionnement | Fichiers | Conflits | Effort, risque |
|---|---|---|---|---|
| **V1 Cimes** | « Qui est qui ? » Portrait par défaut calculé : cinq sommets tirés de l'identifiant ; couleur du sport seulement s'il est partagé. Environ 1 Ko. Les portraits actuels restent au choix | nouveau `js/core/cime.js`, `shell-nav.js`, `communaute*.js`, `coach-ui.js`, `Avatar.tsx`, `mobile/scripts/sync-web-core.mjs` | N2, N5, R11 : aucun fichier commun vu. **N8 : passer avant** | M, faible |
| **V2 Grades et insignes** | « Qu'ai-je gagné ? » Grade : la même montagne, un étage de plus. Insigne : couleur du monde, crans selon le numéro de balise, signe du chapitre. Déclinaison plate à 24 px, rendu Blender à 512 px | `crest.js`, `Crest.tsx`, `assets/ranks`, `aventure-carnet.js`, nouveau `tools/insignes/` | N5 non branché au Carnet à ce jour ; **finir avant N6**. Accord de le propriétaire : les blasons actuels étaient approuvés | L, moyen |
| **V3 Réussites** | « Est-ce spécial ? » Record : champ ambre, chiffre à 104, dernier sommet qui dépasse les autres. Semaine tenue : le sommet se pose. 400 ms, rien si animations réduites | `css/titan/seance.css`, `moment.js`, `SessionResultScreen.tsx`, `share.js`, `card.js` | **N2 modifie `moment.js`** : après N2. N3 ajoutera la carte : réserver sa place | M, faible |
| **V4 Attentes et vides** | « Que verrai-je ici ? » Fil : deux cimes et une ligne vide ; Séances : trois rangées fantômes ; Records : un socle en pointillé. Squelette dans le HTML de départ | `js/ui/base.js`, `Skeleton.tsx`, HTML et rendu de chaque page | N2 touche `seances.js`, `journal.html`, `fr.js` : commencer par Communauté et Records | S, faible |
| **V5 Vitrine sport d'abord** | « Est-ce pour moi ? » Le site ouvre sur une chaîne en relief faite d'une année d'exemple, puis une coureuse, un grimpeur, une nageuse en silhouettes 3D. TITAN+ montre deux crêtes comparées | `css/titan/public.css`, `offre.css`, `image/editorial`, `og-titan.jpg`, `tools/build-public-site.mjs` | **R11 modifie le gabarit et `index.html`** : après R11. Ne pas changer titres ni textes (SEO) | L, moyen |

Outils : SVG par script ; Blender avec `docs/design/product-evolution-2/chaine-3d` (branche fervent-fermi).

**Ordre :** nettoyage des 6,2 Mo et V1 tout de suite, puis dessins de V2 dans un dossier neuf, V4 (Communauté, Records), V3 après N2, V5 après R11. N3 n'a pas de branche : conflits à revoir. Retrait des tableaux peints de l'app : déjà prévu dans N6.

## 5. Non vérifié
- Aucun vrai téléphone, ni Safari ou Firefox ; captures avec animations réduites, donc le mouvement est lu, pas vu.
- iPhone : bienvenue seulement, version ancienne. Android : beaucoup d'images datent d'avant la refonte.
- Compte et serveur simulés.
- Camp de base montré en panne : le serveur simulé n'y répond peut-être pas. Non compté comme défaut.
- Origine exacte des boss, anciens portraits, grades et coureuse.
