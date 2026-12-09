# Avertissements de `pnpm run audit` et du bouclier SEO : examen E4.1 (09/12/2026)

Points du registre traités ici :

- C2-20 : les 19 avertissements de `pnpm run audit` ;
- C2-19, M1-31, REPO-M1-25 et AV2SEO-02 : les avertissements P2 du bouclier SEO.

## `pnpm run audit` : 19 avertissements, tous examinés

| Fichier(s) | Avertissement | Décision |
|---|---|---|
| adventure, aujourdhui, boutique, coaching, journal, login, objectifs, prevoir, profile, records, recours (.html) | titre de 10 à 17 caractères | Accepté. Ce sont des pages d'application en `noindex`, jamais proposées par un moteur de recherche. Un titre court (« Journal — TITAN ») est le bon titre d'onglet. |
| athlete.html, network-error.html | pas de lien canonique | Accepté. Pages en `noindex,nofollow` : une adresse canonique n'a de sens que pour une page indexée. |
| athlete.html, onboarding.html, seance-live.html | aucun `h1` dans le HTML servi | Accepté. Ces pages sont des coquilles en `noindex` dont le contenu est dessiné par leur script, qui pose le `h1` à l'affichage : `js/app/athlete.js` (2 `h1`), `js/app/onboarding.js` (6), `js/app/live.js` (8). L'audit lit le HTML statique, pas la page affichée. |
| update-password.html | description de 54 caractères | Accepté. Page en `noindex,nofollow` (changement de mot de passe), qui n'apparaît dans aucun résultat de recherche. |
| docs/v2/b1/prototype/index.html (2 avertissements) | pas de lien canonique, aucun `main` | Hors produit. C'est le prototype de conception B1 : il n'est pas copié dans `dist/` et n'est donc pas servi. |

Aucun de ces avertissements ne signale un défaut du site publié. Personne n'a besoin de corriger.

## Bouclier SEO (`node tools/seo-guard.mjs check --dist dist`)

Avant E4.1, le bouclier relevait 30 avertissements P2.

- **6 corrigés** (commit 61ef5f91). `/sortie` et `/fonctions` sont maintenant déclarées dans `tools/seo/manifest.json`, dans le groupe des pages d'application.
- **Après correction : PASS**, avec 0 P0, 0 P1 et 24 P2. Les 24 se répartissent ainsi :
  - 10 « content-edited » : ce sont des informations. Le texte de 10 pages a changé depuis la référence de production du 26/11 sans perte notable, par exemple les exemples M1 et la version de la politique de confidentialité. La référence se rafraîchit après publication.
  - 10 « new-route » : ce sont aussi des informations. Il s'agit des pages EN et DE de C2, absentes de la référence de production. Elles y entreront à la première publication.
  - 4 « title-long » : ce sont des décisions éditoriales. Ces titres sont trop longs pour la règle des 65 caractères. Les raccourcir change un titre indexé, ce que le bouclier classe en P1 et qui demande une approbation dans `tools/seo/approvals.json`. C'est une décision du propriétaire, listée dans OWNER_CHECKLIST.

| Page | Longueur du titre |
|---|---|
| /comprendre-mes-donnees | 70 |
| /progression-sportive | 68 |
| /carnet-musculation | 67 |
| /service | 67 |
