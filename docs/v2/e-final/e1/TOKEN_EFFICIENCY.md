# E1 — Mesure honnête de l'effort

Les compteurs de tokens de la session ne sont pas lisibles depuis la session : **mesure indisponible**. Ce qui suit est
ce qui a été observé.

## Ce qui a coûté

- Deux arrêts sur limite d'usage le 08/12/2026 :
  1. douze sous-agents lancés ensemble (quatre extracteurs du registre et huit lecteurs de code) : limite atteinte en
     quatorze minutes environ ;
  2. huit lecteurs de code relancés ensemble : limite atteinte en vingt minutes environ, **sans qu'aucun ne rende son
     résultat**. Deux ont laissé des notes de travail, conservées dans `review-notes/`.
- Leçon appliquée ensuite : plus aucun lancement en nombre. Le reste de la mission a été fait par le responsable, avec
  des scripts pour tout ce qui est inventaire, fusion et comptage.

## Ce qui a été économisé

- Les rapports antérieurs (onglets du document de suivi et rapports du dépôt) ont été lus une fois, par lots, et
  ramenés à 927 lignes dans `registry-sources/`. Les missions suivantes lisent le registre, pas les rapports.
- Registre, manifeste et couverture sont produits par scripts (`docs/v2/e-final/tools/`), jamais recopiés à la main.
- Les sorties de commandes sont filtrées avant lecture (compteurs, lignes d'échec) ; les journaux complets restent sur
  le disque de la session.
- Les diagnostics de tests instables ont été faits par sondes courtes (quelques dizaines de lignes) et par boucles de
  rejeu, pas par lecture des fichiers de test entiers.

## Volumes

| Élément | Volume |
|---|---|
| Lignes du registre extraites des rapports antérieurs | 927 |
| Lignes ouvertes par E1 | 38 |
| Fichiers suivis dans le dépôt | voir `COVERAGE.json` (`tracked_files`) |
| Fichiers éligibles à la lecture pour E1, lus, testés ou corrigés | voir `COVERAGE.json` |
| Suite navigateur complète | deux passes : 43 minutes (9 échecs), puis 41 minutes (0 échec) |
| Essais réels contre la production | parcours de compte seulement (inscription, cinq demandes de nouveau mot de passe, connexions) |

## Pour la reprise

Un lecteur à la fois, sur un lot de `REVIEW_LOTS.csv`, avec un résultat écrit sur disque au fil de la lecture (et non à
la fin), pour qu'un arrêt ne perde rien.
