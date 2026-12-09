# Règles des cordées V1.8.2 et V1.8.3 : actives dès la migration, ou derrière un drapeau ? (E4.1, REPO-A2-03)

Ce constat a été établi en lisant le code SQL des migrations canoniques le 09/12/2026.

## V1.8.2 : reprise du relais (`20261130104200_cordee_reprise.sql`)

| Règle | Activation |
|---|---|
| Prendre le relais, le passer, accepter une passation (`titan_cordee_relay_turn_v1`, et les actions du relais dans `private.titan_cordee_relay_state`, l. 393 à 404) | Derrière le drapeau serveur `screens.cordee_reprise`. Ces actions sont vérifiées à chaque appel. Sans le drapeau, elles sont fermées. |
| Le relais lui-même (`titan_cordee_relay_v1`, l. 464) | Derrière `screens.cordee_relay`, déjà existant depuis V1.8.1. |
| Le départ d'un membre (colonne `left_at`, posée par le déclencheur `titan_challenge_members_left_at`), avec les longueurs acquises gardées et la part de l'objectif fermée | **Active dès la migration**, sans drapeau. Elle ne vaut que pour les départs enregistrés après la migration. Les départs plus anciens n'ont pas de `left_at` et gardent l'ancienne règle (en-tête, l. 19). |

## V1.8.3 : suite d'une cordée (`20261130104300_cordee_suite.sql`)

| Règle | Activation |
|---|---|
| Proposer une suite et y répondre (`titan_cordee_suite_v1`, l. 475 et 476) | Derrière `screens.cordee_suite`. Proposer demande en plus `screens.cordee`. |
| Retirer sa propre proposition | Toujours possible, sans drapeau (l. 475). |
| La lecture de l'histoire d'une cordée terminée et de la cordée suivie, et la visibilité des partenaires le long de la chaîne | Active dès la migration (fonctions de lecture). Elle ne montre rien tant qu'aucune suite n'existe, et une suite ne peut naître que par le drapeau. |

## Conséquence

L'ouverture se fait compte par compte, par `screens.cordee_reprise` et `screens.cordee_suite`. Ouvrir ces drapeaux en production est une décision du propriétaire.

Une seule règle change sans drapeau : le traitement des départs. Il s'applique à tous dès l'application de la migration.
