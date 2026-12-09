# E3 — Outils

Session cloud Linux, Claude Fable 5.2, effort élevé. Aucun outil n'a été ajouté aux dépendances ni aux fichiers de
verrouillage de TITAN.

| Outil | Usage | Remarque |
|---|---|---|
| `git` | lignée, différences, commits atomiques, lot de livraison | aucun `push`, aucun `--force` |
| `rg` (ripgrep) | recherche ciblée au lieu de lire des fichiers entiers | déjà présent dans l'image |
| Node 22, `node --test`, `pnpm test` | suite racine | sortie écrite dans un journal, seul le résumé est relu |
| Jest (jest-expo) | suite mobile, toujours avec `--ci --forceExit` et un rapport JSON | sans `--forceExit` le processus ne se termine pas dans la session |
| TypeScript `tsc --noEmit` | types | — |
| PostgreSQL 16 de l'image | base jetable locale pour rejouer les migrations proposées | jamais la production |
| `expo prebuild`, `expo export:embed` | projet natif iOS généré et bundle JavaScript iOS, sur Linux | pas de compilation native (pas de Mac) |
| Python 3 (bibliothèque standard) | scripts de registre et de couverture | — |
| Lecture Web | pages officielles Apple et Google citées dans les rapports | — |

Non installés : `rtk` et tout outil demandant `curl | sh`, un hook de réécriture ou un proxy (interdits par la mission).
Le dossier `$HOME/.local/titan-audit-tools` n'a pas été créé : rien n'était à y mettre.

Journaux sur disque : `~/.cache/titan-audit-logs/` (hors dépôt) — `jest-*.json`, `root-test-*.log`, `sql-proposed-*.log`,
`ios-bundle-plain.log`, `ios-bundle-secrets.log`. Ils disparaissent avec la session ; les chiffres utiles sont dans `TESTS.md`.

Indisponibles : macOS, Xcode, simulateur iOS, iPhone, compte Apple Developer, App Store Connect, compte AdMob, exécution
des workflows GitHub sur la branche (non publiée), branche privée E2.
