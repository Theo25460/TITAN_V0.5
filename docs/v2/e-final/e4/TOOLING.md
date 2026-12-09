# Outils E4.1

| Outil | Version | Provenance | Usage | Résultat du test de fumée |
|---|---|---|---|---|
| git | 2.43.0 | image cloud | filiation, lots, manifeste | OK |
| ripgrep | présent dans l'image | image cloud | localiser du code (jamais compté comme lecture) | OK |
| Python | 3.13.18 (bibliothèque standard) | image cloud | manifeste, registre (`tools/*.py`) | OK |
| Node / pnpm / npm | 22.23.5 / 11.19.0 / 10.9.9 | image cloud | suites du dépôt | OK |
| PostgreSQL | 16.15 (base jetable sous /tmp/titan-pg) | image cloud | `test:db`, `test-proposed.sh` | OK |
| Chromium | 158.0.8127.107 (`/usr/bin/google-chrome`, via `PW_CHROMIUM`) et Chromium de Playwright préinstallé sous `/opt/pw-browsers` | image cloud | suite navigateur | OK ; le téléchargement de la version épinglée a été refusé par le proxy (HTTP 403) |
| ast-grep, RTK, Graphify, ccusage | non installés | — | non nécessaires : recherche ciblée suffisante et aucun journal de session local accessible | — |

Rien n'a été installé dans les dépendances de TITAN ni dans les réglages globaux. Aucun service payant n'a été utilisé.
