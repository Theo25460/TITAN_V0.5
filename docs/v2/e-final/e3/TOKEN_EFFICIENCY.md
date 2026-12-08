# E3 — Économie de contexte

## Mesures

**Aucune mesure de jetons n'est disponible dans cette session** : ni compteur, ni facture, ni export. Ce document ne
donne donc aucun chiffre de jetons, aucun pourcentage d'économie et aucune comparaison avant/après. En donner serait
inventer.

Faits vérifiables :

| Fait | Valeur |
|---|---|
| Compactages du contexte pendant la mission | au moins deux (premier passage, puis finalisation reprise sur résumé) |
| Agents secondaires lancés | aucun |
| Fichiers créés ou modifiés par E3 (périmètre de `COVERAGE.json`) | 146, 9875 lignes ajoutées, 270 retirées |
| Lignes déclarées lues dans `FILE_REVIEW.csv` | 15391 sur 139342 du périmètre |

## Pratiques suivies

- Sorties longues (Jest, suite racine, SQL, bundle) écrites dans des journaux sur disque ; seul un résumé de quelques
  lignes est relu, à partir du rapport JSON.
- Recherches par `rg` avec lignes tronquées plutôt que lecture de fichiers entiers ; les gros catalogues de textes sont
  modifiés par ancre, jamais relus en entier.
- Modifications groupées par script, tests ciblés d'abord, suite complète en arrière-plan ensuite.
- Un point de reprise (`CHECKPOINT.md`) tenu à jour et committé avant les longues étapes.
- Documents de suivi lus une fois, extraits sur disque, puis interrogés par recherche.

Finalisation : reprise depuis `88d188e` sans refaire le travail fait ; balayages automatiques (API Android, `mailto:`,
littéraux, noms de plateforme) pour choisir les fichiers à relire en entier ; traductions écrites par script dans les
catalogues.

## Ce que cette économie a coûté

La relecture fichier par fichier du périmètre iPhone n'a pas été faite : le budget est allé aux quatre priorités
(achats, modération, publicité, récupération de compte) et à leurs tests. C'est dit dans `COVERAGE.json`, dans le
registre (E3-13) et dans le verdict.
