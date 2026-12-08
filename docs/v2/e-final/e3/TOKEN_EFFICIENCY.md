# E3 — Économie de contexte

## Mesures

**Aucune mesure de jetons n'est disponible dans cette session** : ni compteur, ni facture, ni export. Ce document ne
donne donc aucun chiffre de jetons, aucun pourcentage d'économie et aucune comparaison avant/après. En donner serait
inventer.

Faits vérifiables :

| Fait | Valeur |
|---|---|
| Compactages du contexte pendant la mission | au moins un (la mission a repris sur un résumé, puis s'est poursuivie) |
| Agents secondaires lancés | aucun |
| Fichiers créés ou modifiés par E3 (hors rapports) | 82, 5 715 lignes ajoutées, 84 retirées |
| Lignes déclarées lues dans `FILE_REVIEW.csv` | 5 682 sur 134 214 du périmètre |

## Pratiques suivies

- Sorties longues (Jest, suite racine, SQL, bundle) écrites dans des journaux sur disque ; seul un résumé de quelques
  lignes est relu, à partir du rapport JSON.
- Recherches par `rg` avec lignes tronquées plutôt que lecture de fichiers entiers ; les gros catalogues de textes sont
  modifiés par ancre, jamais relus en entier.
- Modifications groupées par script, tests ciblés d'abord, suite complète en arrière-plan ensuite.
- Un point de reprise (`CHECKPOINT.md`) tenu à jour et committé avant les longues étapes.
- Documents de suivi lus une fois, extraits sur disque, puis interrogés par recherche.

## Ce que cette économie a coûté

La relecture fichier par fichier du périmètre iPhone n'a pas été faite : le budget est allé aux quatre priorités
(achats, modération, publicité, récupération de compte) et à leurs tests. C'est dit dans `COVERAGE.json`, dans le
registre (E3-13) et dans le verdict.
