# E5 — Finition visuelle : réduire l'apparence « faite par IA »

Commit `d5e0aa8` (`css/public.css`). Il s'agit d'un objectif perceptif. Ce n'est pas un détecteur.

**Score humain : NON MESURÉ HUMAIN.** Aucun testeur réel n'était disponible. Les notes ci-dessous sont une estimation de l'agent et ne sont pas garanties.

**Sources.** L'analyse antérieure (The New Yorker / Chayka, Anthropic « harness design », étude commerciale Sitepeel) est réutilisée comme simple piste. Aucune de ces pages n'a été reconsultée pendant E5.

## Méthode

- **Banc.** Le même `dist/` local et les mêmes données fictives (visiteur ; compte simulé de `tools/visual/fixture-connected.mjs`), avant et après.
- **Navigateur.** Edge (Chromium), à 390 px et 1440 px.
- **Écrans regardés.**
  - accueil (6 hauteurs à 1440 px, 8 hauteurs à 390 px) ;
  - QG à 390 et 1440 px ;
  - séance, journal et semaine à 320 et 390 px ;
  - aventure (RPG) et communauté à 1440 px.
- **Pré-audit statique**, en nombre d'occurrences par fichier :

| Fichier | dégradés | ombres | flous | rayons | majuscules |
|---|---|---|---|---|---|
| `public.css` | 15 | 6 | 4 | 36 | 5 |
| `ascension-app.css` | 23 | 21 | 0 | 137 | 0 |

  Ces nombres ne prouvent rien par eux-mêmes. Dans l'application, les ombres « néon » sont surtout les cadres d'avatar gagnés (mécanique RPG) : ils sont conservés.
- **Grille binaire.** 0 = maîtrisé, 1 = gênant ; une seule passe de relecture.

## Grille (avant → après)

| Marqueur | Accueil bureau | Accueil mobile | QG | Journal / semaine | Communauté | Aventure |
|---|---|---|---|---|---|---|
| Néon | 0 → 0 | 0 → 0 | 0 | 0 | 0 | 0 |
| Dégradés décoratifs | 1 → 0 (reflet de l'exemple produit) | 0 → 0 | 0 | 0 | 0 | 0 |
| Verre / ombres | 1 → 0 (flou d'arrière-plan de l'exemple) | 1 → 0 | 1 (carte niveau) | 0 | 0 | 0 |
| Cartes répétées / imbriquées | 1 → 0 (38 tuiles « fonction », 4 cartes dans l'exemple) | 1 → 0 | 0 | 0 | 0 | 0 |
| Rayons / pastilles | 1 → 0 (numéros en badges arrondis) | 1 → 0 | 0 | 0 | 1 (onglets en pastilles) | 0 |
| Labels / icônes décoratifs | 1 → 0 (icône sur chaque tuile, surtitre et bandeau) | 1 → 0 | 0 | 0 | 0 | 0 |
| Hiérarchie / espacement | 0 → 0 | 0 → 0 | 0 | 0 | 0 | 0 |
| Typographie | 0 → 0 | 0 → 0 | 0 | 0 | 0 | 0 |
| Composition gabarit | 1 → 1 (surtitre + titre en deux fragments à chaque section) | 1 → 1 | 0 | 0 | 0 | 0 |
| Microcopie générique | 1 → 1 (slogans fragmentés) | 1 → 1 | 0 | 0 | 0 | 0 |
| **Total /10** | **7 → 2** | **6 → 2** | **1** | **0–1** | **1** | **0–1** |

Moyenne pondérée de l'agent sur les écrans clés : environ 5/10 avant, environ 2 à 3/10 après. La page d'accueil, la plus vue, portait presque tous les marqueurs. L'application était déjà éditoriale : en-têtes de couleur par espace, coins coupés, filets.

## Modifications (partagées, visibles, CSS seulement)

- **Fonctionnalités (`.pub-feature`, 38 occurrences sur les pages publiques).** Liste ouverte sous filets au lieu de pavés remplis et arrondis. L'icône qui ne faisait que décorer est retirée.
- **Boucle (`.pub-loop`).** Numéros 01 à 06 en marge, sans badge ; filets au lieu de pavés.
- **Exemple produit (`.pub-mock`).** Une seule plaque à coin coupé, ses parties séparées par des filets. Plus de flou d'arrière-plan, plus de reflet en dégradé, plus de cartes dans la carte.
- **Surtitres (`.pub-eyebrow`).** Discrets (texte secondaire) et sans icône.
- **Bandeau sous l'en-tête (`.pub-promises`).** Texte simple séparé par des points, sans icônes.
- **Questions (`.pub-q`).** Filet cyan seul, sans fond.
- **Conservé :**
  - identité sombre cyan et ambre, polices, illustrations des mondes, lore, coins coupés ;
  - cadres des offres (prix, TITAN+, Coach), car le cadre y dit « une offre » ;
  - cadres d'avatar néon gagnés en jeu ; contraste.

## Ce qui n'a pas changé, et pourquoi

- **Textes, titres, slogans, URL, liens.** Le contenu est indexé et protégé par le bouclier SEO ; aucun HTML n'est modifié dans E5. Les deux marqueurs restants (composition « surtitre + titre en deux fragments », microcopie) ne se corrigent qu'en réécrivant le contenu. Il faudrait alors une passe SEO dédiée, avec le bouclier et une décision du propriétaire.
- **Application (QG, communauté).** Aucun marqueur gênant n'y justifie une retouche commune ; le léger effet de la carte niveau du QG est laissé.
- **Natif.** Pas de retouche, car aucun constat ne l'exige.

## Contrôles

- Bouclier SEO sur le `dist` final : PASS, P0 0, P1 0 (voir `FINAL_TEST_REPORT.md`).
- Tests de jetons CSS et d'empreinte des feuilles de style : PASS.
- `viewports` (pas de défilement latéral sur les pages publiques) et `scroll-rails` : PASS.
- Le parcours `smoke` complet n'a pas pu tenir localement (le navigateur Edge s'interrompt en cours de suite) : il est renvoyé à la CI.

## Captures

Dans `captures/`, paires `visual-before-*` / `visual-after-*` :
- `acc1440-0` : premier écran ;
- `acc1440-1` : boucle ;
- `acc1440-3` : « Ensemble » ;
- `acc390-2` : sports, mobile.

## Limites

- Note subjective de l'agent, sans panel humain : NON MESURÉ HUMAIN.
- WebKit non testé.
- Mode clair : sans objet (l'identité est sombre).
