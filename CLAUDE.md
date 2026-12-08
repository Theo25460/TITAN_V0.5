# TITAN — consignes pour les sessions d'agents

## Prévisualiser avec un Supabase simulé (D1, backlog nº 1)

La production est le seul projet Supabase : il n'existe pas de serveur de recette. Une page du site ouverte dans un
navigateur sans précaution appelle donc la vraie base (le 08/12/2026, 56 % des requêtes de production sur 24 heures
venaient de sessions d'agents).

- Avant d'ouvrir une page locale dans un navigateur, couper tout hôte externe et répondre soi-même aux appels utiles :
  `context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort("internetdisconnected"))`.
  Modèles : `tools/perf/web-request-budget.mjs`, `tools/visual/fixture-connected.mjs` et les fichiers de `tests/e2e/`.
- Un essai contre le vrai serveur ne se fait que si la mission l'exige (exemple : prouver qu'un e-mail arrive), avec un
  compte de recette, en nombre borné, et il est consigné dans le rapport de la mission (quoi, quand, combien).
- Aucun essai de charge contre la production.

## Limites

- Ne pas fusionner dans `main`, publier, appliquer une migration ni ouvrir un drapeau de production sans accord écrit
  du propriétaire.
- Aucun secret (clé de service, mot de passe, jeton) dans le dépôt, un rapport ou une capture.

## Vérifier

- `pnpm test` : contrôles et tests unitaires. `pnpm run typecheck`, `pnpm run audit`, `pnpm run release-check`.
- `pnpm run test:e2e` : construit `dist/` puis rejoue tous les parcours navigateur (Chromium de Playwright, serveur
  simulé). Compter 45 minutes à 1 heure ; ne pas reconstruire `dist/` pendant qu'elle tourne.
- Les pages publiques (racine, `en/`, `de/`) sont produites par `tools/build-public-site.mjs`,
  `tools/build-public-i18n.mjs` et `tools/build-public-docs.mjs` : modifier le gabarit, puis régénérer.
