# HUMAN DESIGN III — registre d'avancement

Ce fichier permet de reprendre la mission après une interruption. Il est mis à jour à chaque étape.

Branche de travail : `claude/funny-curie-gc5xtu`. Aucune interface de production n'est modifiée par cette mission.

| Étape | État | Où trouver le résultat |
|---|---|---|
| 1. Bancs d'observation (Web, HUMAN DESIGN II, aperçu natif) | Fait | [10](10-registre-de-couverture.md), [outils](outils/) |
| 2. Sessions d'utilisation spontanées | Fait | [06](06-parcours-utilisateurs.md) |
| 3. Audit visuel écran par écran | Fait | [02](02-audit-visuel-integral.md), [03](03-registre-des-problemes.md) |
| 4. Étude des applications de référence | Fait (sources écrites seulement) | [annexe](annexe-benchmark.md) |
| 5. Direction artistique, architecture, maquettes | Fait | [04](04-architecture-cible.md), [05](05-design-system-cible.md), [07](07-vision-produit-et-maquettes.md), [maquettes](maquettes/) |
| 6. Synthèse, plan, ordre de mission | Fait | [01](01-synthese-executive.md), [08](08-plan-de-reconstruction.md), [09](09-master-prompt-implementation.md) |
| 7. Validation de la direction par le propriétaire | **En attente** | D1 réglée : la charte TITAN est gardée, les maquettes l’appliquent. Reste D2 du [plan](08-plan-de-reconstruction.md) |
| 8. Reconstruction | Non commencée, volontairement | [09](09-master-prompt-implementation.md) |

## Consigne de reprise

1. Lire ce tableau, puis `01-synthese-executive.md` et `04-architecture-cible.md` : les décisions y sont arrêtées.
2. Ne pas refaire les relevés : les mesures sont dans `donnees/`.
3. Ne rien fusionner, ne rien déployer.

## Appels faits au vrai serveur pendant l'audit

| Date | Quoi | Combien | Données personnelles |
|---|---|---|---|
| 23/12/2026 | Lecture de la table des drapeaux de production (`private.titan_feature_flags`) | 1 requête `SELECT` | Aucune |
| 23/12/2026 | Affichage de 13 pages de `titan-app.fr`, base de données, mesure d’audience et publicité coupées | 17 affichages, environ 500 fichiers statiques | Aucune |

Toutes les autres pages ont été ouvertes depuis des copies locales, tous les hôtes externes étant coupés.

## Corriger un document

`02`, `03` et `donnees/` viennent des mêmes données : une correction du registre se fait dans `donnees/problemes.json` et dans `03`. L'ordre de mission `09` reprend `04`, `05`, `07`, `08` et le registre ; en cas de changement d'une décision, le mettre à jour aussi.
