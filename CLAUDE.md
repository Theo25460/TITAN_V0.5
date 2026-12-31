# TITAN : consignes pour les sessions d'agents

## Démarrer

1. L'ordre des missions, leurs numéros de migration et ce qui est déjà fait sont dans l'onglet « À LIRE EN PREMIER » du document que donne
   le propriétaire. En cas de contradiction avec un texte du dépôt, c'est lui qui a raison.
2. `git rev-parse --is-shallow-repository` : si la réponse est `true`, lancer `git fetch --unshallow`. Sans cela, deux essais de
   `tests/v2-migration-map.test.mjs` sont sautés et `pnpm run history-scan` refuse de partir.
3. `git fetch origin main design/hd3`. Partir de `design/hd3` et y revenir par une demande de fusion, jusqu'à sa mise en ligne. L'état des lots de
   l'interface est dans `docs/human-design-iii/RECONSTRUCTION.md`.
4. Vérifier dans le code que le défaut existe encore : les audits et les anciens rapports datent vite.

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

- Ne pas fusionner dans `main`, publier, appliquer une migration, ouvrir ou fermer un drapeau de production ni changer un prix sans accord
  écrit du propriétaire. Ne jamais pousser directement sur `main`.
- Le dépôt est public. Aucun secret (clé de service, mot de passe, jeton), aucune donnée personnelle, aucun rapport de faille dans le dépôt, un
  rapport ou une capture.
- Aucune nouvelle image générée par une IA. Dessiner avec du code est permis.

## Carte du code

| Quoi | Où |
|---|---|
| Pages | `*.html` à la racine |
| Écrans connectés | `js/app/` : `accueil.js`, `seance.js` (saisie), `seances.js` (journal), `statistiques.js`, `planning.js`, `aventure.js`, `communaute.js`, `profil.js`. Cadre commun : `shell.js`, `shell-nav.js` |
| Composants, textes, charte | `js/ui/`, `js/textes/fr.js`, `css/titan/`. Couleurs et tailles : `design/jetons.json`, puis `node tools/build-jetons.mjs` |
| Règles sans interface | `js/core/` (XP : `effort.js` ; sports : `sports.js`). Copie exacte dans `mobile/src/core/web/` |
| Compte, synchronisation, file hors ligne | `js/state.js`, `js/training-store.js` |
| Ancienne interface, à ne pas étendre | `js/main.js`, `js/ui.js`, `js/titan_features.js`, `css/ascension*.css` |
| Paiements, itinéraires, assistance | `functions/` |
| Application Android et iPhone | `mobile/`. Lire d'abord `mobile/AGENTS.md` |
| Base | `supabase/migrations/` ; `supabase/proposed/` est vide depuis R4 et ne sert qu'à un essai. `supabase/release-v2-09c`, `release-v2-10`, `release-v2-11`, `release-v2-12`, `release-v2-13`, `release-v2-14`, `release-v2-15`, `release-v2-16`, `release-v2-17`, `release-v2-18`, `release-v2-19`, `release-v2-20`, `release-v2-21`, `release-v2-22`, `release-v2-23`, `release-v2-24`, `release-v2-25`, `release-v2-26`, `release-v2-27`, `release-v2-28`, `release-v2-30`, `release-v2-31`, `release-v2-32`, `release-v2-34`, `release-v2-35`, `release-v2-36`, `release-v2-37`, `release-v2-38`, `release-v2-39`, `release-v2-42`, `release-v2-43`, `release-v2-44` et `release-v2-45` ne sont pas appliquées. Structure d'origine : `tools/db/baseline/`. `sql/` (hors `sql/tests/`) et `supabase/release-*` sont un historique ou des paquets générés |
| Pages publiques (racine, `en/`, `de/`) | Produites par `tools/build-public-site.mjs`, `tools/build-public-i18n.mjs` et `tools/build-public-docs.mjs` : modifier le gabarit, puis régénérer |

`README.md`, `docs/ARCHITECTURE.md` et `TITAN_REPRISE_CONTEXTE.md` décrivent en partie une ancienne version. Les anciennes listes de tâches
sont archivées : `docs/ARCHIVES.md`. Un drapeau ajouté ou retiré du code se déclare dans `js/admin-drapeaux.js`.

**Ne pas lire en entier** : `js/core/sports-catalog.js` et sa copie mobile (400 Ko), `js/titan_features.js`, `js/textes/fr.js`,
`css/icons.css`, `mobile/src/i18n/messages/*.ts`, `mobile/src/**/*.generated.ts`, `supabase/release-*`, `TODO_PUBLIC_RELEASE.md`, `docs/v2/`.
Chercher avec `git grep -n`, puis lire la plage utile.

## Vérifier, du plus court au plus long

- Un essai : `node --test tests/progression.test.mjs`.
- `pnpm test` : contrôles et tests unitaires, moins d'une minute. `pnpm run typecheck`, `pnpm run audit`, `pnpm run release-check`.
- Avant chaque demande de fusion : `pnpm run verify`, qui réunit tout cela et construit `dist/`.
- Un parcours : `pnpm run build`, puis `node tools/run-tests.mjs parcours tests/e2e/planning.e2e.mjs`. L'outil coupe le réseau : ne pas lancer un
  parcours avec `node --test` seul.
  Si Chromium manque, ajouter devant `PW_CHROMIUM=/opt/pw-browsers/chromium`, sans rien installer.
- Mobile, dans `mobile/` après `npm ci` : `npm run typecheck` et `npx jest --ci --forceExit __tests__/nom.test.tsx`.
- SQL, avec un Postgres local : `pnpm run test:db` et `bash tools/db/test-proposed.sh`. Une lecture ou un total qui touche plusieurs comptes :
  `bash tools/db/ten-thousand/run.sh` (10 000 comptes fictifs, une minute).
- `pnpm run test:e2e` : construit `dist/` puis rejoue tous les parcours navigateur (Chromium de Playwright, serveur simulé). Compter 45 minutes à
  1 heure ici. La laisser à GitHub, qui la partage en dix lots : moins de dix minutes. `--lot 3/10` rejoue ici un lot de
  GitHub. Ne pas reconstruire `dist/` pendant qu'elle tourne.

## Règles qui évitent les régressions

- Tout écran suit `docs/human-design-iii/HUMAN-EXPERIENCE.md` : riche en profondeur, simple en surface, une seule action forte. Compter boutons,
  blocs et mots visibles, avant et après.
- Ne retirer, sauter ni affaiblir aucun essai. Un essai rouge : vérifier d'abord s'il l'était déjà sur `design/hd3`.
- Un module partagé modifié (`MODULES` dans `mobile/scripts/sync-web-core.mjs`) : le recopier avec
  `cd mobile && node scripts/sync-web-core.mjs .. $(git rev-parse HEAD)`, puis lancer les essais du site et de `mobile/`, dans la même demande.
  `tests/parite-web-mobile.test.mjs` refuse un écart.
- Un nouvel essai se range dans `tests/nom.test.mjs` ou `tests/e2e/nom.e2e.mjs` : il est trouvé tout seul, `package.json` ne change pas.
- Pas d'attente fixe `waitForTimeout` dans un nouveau parcours : attendre un état visible.
- Une migration : un fichier daté dans la plage de la mission, inscrit dans `tools/db/v2-canonical.mjs`, avec son test dans `sql/tests/`. Un fichier
  déjà appliqué ne change jamais. Un nouveau droit s'ajoute à `sql/tests/300_zz_granted_rights.sql`. Le code marche avec et sans la migration.

## Finir

- La branche est fusionnée, abandonnée par écrit, ou a une demande de fusion ouverte. Un build de boutique part d'un commit de `main`, jamais d'une
  branche isolée : le correctif iPhone du 17/12/2026 a failli se perdre ainsi.
- Après un build Android signé, écrire son numéro dans `mobile/docs/last-version-code.txt`.
- Le compte rendu va dans la demande de fusion. Un document ne s'ajoute à `docs/` que s'il sert encore dans un mois ; aucune capture inutile.
- Arrêter ses propres serveurs, par numéro de processus.
