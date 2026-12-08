# E1 — Outils utilisés

| Outil | Version | Provenance | Usage | Contrôle de bon fonctionnement |
|---|---|---|---|---|
| Node.js | 22.23.5 | image de la session | tests, construction, scripts | `pnpm test` vert |
| pnpm | 11.19.0 | `packageManager` du dépôt | commandes du dépôt | — |
| Playwright | 1.56.1 (Chromium 1194) | dépendance du dépôt | suite navigateur, sondes de diagnostic | suite complète rejouée |
| Python | 3.13.18 | image de la session | registre, manifeste, couverture (bibliothèque standard seule) | `build_registry.py --check` |
| Git | 2.43.0 | image de la session | manifeste (`ls-tree`, `cat-file --batch`), ascendance des SHA | — |
| ripgrep | 14.1.0 | image de la session | recherche dans le code | — |
| ast-grep | absent | — | non installé : `rg` et `git grep` ont suffi, aucune installation tentée | — |
| ccusage | absent | — | non installé : les journaux de la session ne sont pas lisibles depuis la session | — |

Connecteurs de la session : Supabase (lecture des journaux et des comptes, aucune écriture hors compte de recette),
Gmail (lecture de la boîte de recette), Google Docs (onglet E1 uniquement).

Aucun outil n'a été installé pendant la mission.

## Scripts livrés

- `docs/v2/e-final/tools/build_registry.py` : registre cumulatif (`--check` pour vérifier qu'il est à jour).
- `docs/v2/e-final/tools/build_coverage.py <commit>` : manifeste des fichiers suivis et couverture de lecture.
- `tools/build-email-templates.mjs` (`--check` dans `pnpm test`) : modèles d'e-mail.
