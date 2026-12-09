# E5 — Web : pages et colonnes « volantes »

Branche `integration/e5-release-candidate`, commit de correction `df65de1`.

## Signalement

Sur le site, pendant un défilement au doigt, des panneaux semblaient partir sur le côté. L'application Android n'est pas touchée.

## Reproduction

- **Banc.** `dist/` local servi sur 127.0.0.1, compte simulé (`tools/visual/fixture-connected.mjs`), aucune requête externe.
- **Navigateur.** Edge (Chromium) piloté par Playwright, en émulation mobile (`isMobile`, `hasTouch`).
- **Gestes.** Vrais gestes tactiles envoyés par le protocole de débogage : `touchStart`, 12 déplacements, `touchEnd`.
- **Routes.** QG, séance, journal, semaine/statistiques, records, carrière, objectifs, prévoir, aventure (RPG), communauté, coaching, profil, atelier, accueil.
- **Largeurs.** 320, 390 et 430 px, plus 1440 px au bureau.

| Mesure (avant correction) | Résultat |
|---|---|
| Débordement statique de la page (`scrollWidth > clientWidth`) | Uniquement sur `/coaching` à 320 px : **+10 px**. Causes : champ date de 164 px dans une colonne de 138 px (`.co-period`) et barre d'onglets du bas à 5 colonnes `1fr` |
| Bandes horizontales pleine largeur défilables | 8 : `.asc-subnav` (pages d'un espace, débordait de 46 px à 390 px ; « Objectifs » était coupé), `.sp-fams`, `.jr-refine`, `.cm-live-nav`, `.av-worlds` (aimantation **mandatory**), `.cm-rope`, `.da-series`, `.pv-week` |
| Balayage commencé sur une bande, rail placé à mi-écran | Jusqu'à environ 38° de la verticale, la page défile. **À 45°, la bande prend tout le geste** : la page ne bouge plus et toute la bande glisse (filtres du journal 0 → 479 px, sous-navigation 0 → 46 px, familles 0 → 314 px, mondes 16 → 258 px, onglets live 0 → 198 px) |
| Bureau 1440 px | Aucune bande et aucun débordement : rien ne glisse |

Cause : le navigateur confie tout un geste au premier élément qui peut défiler dans la direction du premier mouvement. Des barres d'onglets et de filtres qui débordaient de quelques pixels étaient donc devenues des bandes glissantes de toute la largeur de l'écran. Les données brutes sont dans `.e5-tools/` (hors dépôt) ; elles sont résumées ici.

## Correction (composants partagés, pas de masquage)

- **Sous-navigation `.asc-subnav`** (composant de la coque, toutes les pages d'un espace). Sur téléphone, les liens se partagent la largeur (`grid-auto-columns: minmax(0, 1fr)`) au lieu de glisser. Taille de texte réduite sous 360 px.
- **Familles de sports, filtres du journal, onglets live** (`.sp-fams`, `.jr-refine`, `.cm-live-nav`). Ils passent à la ligne, comme déjà au bureau.
- **Puces de familles du journal** (`.jr-fams`). Elles restent un carrousel de puces, mais dans la marge de page (plus de bord à bord), confiné, avec un fondu à droite. Sinon les séances quittaient le premier écran à 320 px, contre l'exigence existante « trois séances visibles ».
- **Vrais carrousels et tableaux** : mondes, cordée, série de séances, semaine, tableaux de comparaison et d'analyse.
  - `overscroll-behavior-x: contain` : leur fin ne passe jamais à la page ni au geste « retour » du navigateur.
  - Mondes : aimantation `proximity` au lieu de `mandatory`.
- **Champs, période et barre d'onglets.** `.asc-field` en `minmax(0, 1fr)`, `.asc-input` en `min-width: 0` et `max-width: 100%`, `.co-period` et `.asc-tabbar` en `repeat(n, minmax(0, 1fr))`.
- **Interdits respectés.** Pas d'`overflow-x: hidden` global ajouté, pas de `touch-action: none`, pas de `preventDefault`, pas d'aimantation forcée. Le zoom, le focus, les modales, les cartes GPS et les graphiques ne sont pas touchés.

## Contrôle automatique : `tests/e2e/scroll-rails.e2e.mjs` (ajouté à `pnpm run test:e2e`)

1. **Mise en page.** 13 routes connectées et 4 pages publiques, à 320, 390, 430 et 1440 px. On vérifie :
   - `document.scrollWidth ≤ clientWidth + 1` et la même règle pour `body` ;
   - tout élément qui défile latéralement appartient à la liste des carrousels explicites, est en `contain` et sans aimantation `mandatory` ;
   - aucun élément ne dépasse de l'écran sans cadre.
2. **Gestes (390 px).** Balayages à 15° et à 45°, vers la gauche et vers la droite, partant tous les 70 px du premier écran, sur 6 routes. On vérifie :
   - `scrollX` reste à 0 et le viewport visuel ne bouge pas ;
   - aucun élément ne glisse, sauf un carrousel explicite.

| Version | Mise en page | Gestes |
|---|---|---|
| Avant (CSS d'`e4-candidate`) | **ÉCHEC** : 23 défauts (sous-navigation × 5 routes × 3 largeurs, filtres, onglets live, mondes `mandatory`/`auto`, `/coaching` +10 px) | **ÉCHEC** : la sous-navigation et les filtres glissent à 45° |
| Après | PASS | PASS |

Non-régression locale : 45 tests sur 45 réussis. Ils couvrent :
- `one-seance-progres` (trois séances au premier écran à 320 et 390 px) ;
- `accessibilite-b2` (cibles de 44 px) ;
- `journal-calendar-filters` ;
- `b2-journal-progres-compte` ;
- `one-aventure-live`, `rpg-multisport`, `viewports`.

## Avant / après

Captures dans `captures/` :
- `scroll-before-journal--390.png` et `scroll-after-journal--390.png` : la sous-navigation tient entière, les filtres passent à la ligne ;
- `scroll-before-progres--320.png` et `scroll-after-progres--320.png` : sous-navigation à 320 px.

## Limites

- **WebKit et Safari non testés.** Le moteur WebKit de Playwright n'est pas installé sur ce poste ; le télécharger demandait un accord. Le seuil d'angle de Safari n'est donc pas mesuré. La cause supprimée (bandes défilantes bord à bord) vaut pour tous les moteurs. À vérifier sur iPhone : recette Web de `OWNER_UPLOAD_CHECKLIST.md`.
- **Pavé tactile de bureau.** Le geste « page précédente » de macOS ne se reproduit pas sans interface. À 1440 px, aucune bande n'existe.
- **Applications natives.** Aucun geste Android ou iOS n'a été modifié : le défaut ne concerne que le Web.
