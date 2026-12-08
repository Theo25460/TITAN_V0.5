# Audit E2 Android du 8 décembre 2026

**Verdict partiel. La diffusion Android reste à valider.**

Cette branche contient la correction des libellés de raccourcis du lanceur Android en français, anglais et allemand (`2567976`). Les 18 valeurs attendues ont été vérifiées dans les ressources Android générées.

Une copie locale privée a réuni E1 (`63cb8e4`), ce correctif et sept propositions E2. Sur cette copie, les 190 suites mobiles ont réussi (1 655 tests), ainsi que les 1 371 tests unitaires Web et huit tests ciblés en navigateur. Le prébuild Android et la génération du bundle JavaScript de production ont réussi. Les résultats d’intégration concernent cette copie privée.

La revue exhaustive du code, la validation de la distribution Android et les essais sur appareils restent ouverts. La prochaine recette doit notamment couvrir la mise à jour depuis la version distribuée, une sortie GPS écran verrouillé, la récupération du compte et les achats et publicités en environnement de test. Le registre de reprise est conservé dans le dossier privé du projet.
