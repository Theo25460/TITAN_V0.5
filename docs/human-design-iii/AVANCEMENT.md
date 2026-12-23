# HUMAN DESIGN III — registre d'avancement

Ce fichier permet de reprendre la mission après une interruption. Il est mis à jour à chaque étape.

Branche de travail : `claude/funny-curie-gc5xtu`. Aucune interface de production n'est modifiée par cette mission.

| Étape | État | Où trouver le résultat |
|---|---|---|
| 1. Bancs d'observation (Web production, HUMAN DESIGN II, aperçu natif) | Fait | `10-registre-de-couverture.md` |
| 2. Sessions d'utilisation spontanées | Fait | `06-parcours-utilisateurs.md` |
| 3. Audit visuel écran par écran | Observations faites, rédaction en cours | `02-audit-visuel-integral.md` |
| 4. Étude des applications de référence | Fait (sources écrites seulement) | `annexe-benchmark.md` |
| 5. Direction artistique, architecture, maquettes | En cours | `04`, `05`, `07`, `maquettes/` |
| 6. Dix livrables | En cours | ce dossier |
| 7. Vérifications, publication dans la branche | À faire | |

## Consigne de reprise

1. Lire ce tableau, puis `01-synthese-executive.md` et `04-architecture-cible.md` : les décisions y sont arrêtées.
2. Ne pas refaire les relevés : les mesures sont dans `donnees/`.
3. Ne rien fusionner, ne rien déployer.

## Appels faits au vrai serveur pendant l'audit

| Date | Quoi | Combien | Données personnelles |
|---|---|---|---|
| 23/12/2026 | Lecture de la table des drapeaux de production (`private.titan_feature_flags`) | 1 requête `SELECT` | Aucune |

Toutes les pages ont été ouvertes depuis des copies locales, tous les hôtes externes étant coupés.
