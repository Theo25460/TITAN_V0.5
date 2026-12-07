# B3 — Grille des neuf axes, figée AVANT les mesures

Écrite et commitée le 07/12/2026, avant toute mesure B3 (le commit qui l'introduit précède les commits de résultats).
Elle ne sera pas modifiée après coup : un critère jugé mal posé est signalé dans le rapport, pas réécrit.

Règles :
- Chaque axe vaut 10 points répartis sur des critères pondérés (la stabilité accepte le demi-point).
- Un critère ne rapporte ses points que s'il est **PASSÉ** avec la preuve du type exigé (colonne « Preuve requise »).
  Auto = test automatisé ou mesure machine ; Appareil = S23 ou téléphone Android réel ; Humain = participants réels
  selon le protocole U4. Une preuve d'un type inférieur ne donne aucun point.
- Statuts : PASSÉ, ÉCHOUÉ, NON TESTÉ, BLOQUÉ, NON APPLICABLE (justifié).
- Un critère marqué ★ est critique : NON TESTÉ, BLOQUÉ ou ÉCHOUÉ interdit la validation finale de l'axe, quel que soit le total.
- La note publiée est la somme des critères PASSÉS ; la couverture (points testés / 10) est publiée à côté. Pas de moyenne entre axes.
- Seuils cibles du contrat (non abaissés) : fiabilité 10, sécurité/paiements 10, stabilité 9,5, ergonomie 9, DA 9, fluidité 9, richesse 9, RPG 9, cohérence 9.

## 1. Fiabilité des données sportives (cible 10)

| # | Critère | Poids | Preuve requise | Test |
|---|---|---|---|---|
| 1.1★ | Invariant XP profil = XP des séances créditées, nouveau compte, première séance (natation 1 500 m) et autres disciplines | 2 | Auto (SQL réel) | `sql/tests/300_first_session_xp_coherence.sql` |
| 1.2★ | Audit en lecture seule de tous les comptes : 0 écart non expliqué sur le chemin actuel | 2 | Auto (base réelle, lecture seule) | `tools/db/audit-xp-consistency.sql` |
| 1.3★ | Idempotence : rejeu, double soumission, réponse tardive → une séance, un gain | 2 | Auto (SQL + 2 connexions) | `test-migrations.sh` (concurrence économie), `confirm-once`, `queue-503-retry` |
| 1.4 | Correction / archivage / reprise sans perte ni double gain | 1 | Auto | `104_training_edit_consistency`, `300_session_hold_edits`, `history-reconcile` |
| 1.5 | Parité totaux et exports (journal, stats, export complet) | 1 | Auto | `300_export_complete`, `month-report`, `reports` |
| 1.6★ | Même parcours vérifié sur appareil réel (Web + Android) contre un Supabase de recette | 2 | Appareil | Protocole REC-01/05/12 |

## 2. Sécurité et paiements (cible 10)

| # | Critère | Poids | Preuve requise | Test |
|---|---|---|---|---|
| 2.1★ | RLS, grants et chemins hérités fermés (dont `submit_activity`) | 2 | Auto (SQL + base réelle lecture seule) | `test-migrations.sh`, requête de privilèges |
| 2.2 | CSP, hôtes tiers, secrets, historique Git | 2 | Auto | `csp-browser`, `third-party-hosts`, `release-check`, `history-scan` |
| 2.3★ | Webhook Play idempotent, réconciliation, concurrence | 2 | Auto | `webhook`, `play-*` |
| 2.4★ | Chaîne d'achat test → restauration → révocation sur Play (testeur de licence) | 2 | Appareil | REC-25/26 |
| 2.5 | Consentements (publicité, GA4) démontrés : refus = rien collecté | 1 | Auto | `ga4-consent`, `m1-conversion` |
| 2.6 | Revue indépendante du modèle de menaces, 0 critique/haute ouverte | 1 | Humain (revue) | Revue sécurité dédiée |

## 3. Stabilité (cible 9,5)

| # | Critère | Poids | Preuve requise | Test |
|---|---|---|---|---|
| 3.1★ | Suites automatiques vertes sur le candidat (Web unitaires, typecheck, build, audit, release-check, SQL, Android tsc + Jest) | 2 | Auto | commandes listées au rapport |
| 3.2★ | e2e complet sans échec réel (intermittents documentés et rejoués) | 2 | Auto | `pnpm run test:e2e` |
| 3.3 | 0 erreur JS / 0 débordement sur l'échantillon de captures | 1 | Auto | `b2-ux-capture` |
| 3.4★ | 0 crash / ANR / reprise destructrice sur S23 (GPS, LIVE, mise à jour) | 2,5 | Appareil | REC-09/10/30 |
| 3.5 | Charge / endurance (GPS 2 h, 10 000 séances) | 1,5 | Appareil + Auto | U5 |
| 3.6 | Surveillance et rollback prêts et documentés | 1 | Auto + doc | runbook, handoff |

## 4. Ergonomie (cible 9)

| # | Critère | Poids | Preuve requise | Test |
|---|---|---|---|---|
| 4.1★ | ≥ 4 novices / 5 : première séance ≤ 60 s sans aide | 2 | Humain | U4 |
| 4.2★ | Médiane de facilité ≥ 9/10 (globale et par tâche essentielle) | 2 | Humain | U4 |
| 4.3 | Répétition ≤ 30 s ; GPS connu ≤ 3 actions ; dernière séance ≤ 2 ; famille avancée ≤ 2 ; outil courant ≤ 3 | 2 | Auto (comptage d'actions) puis Humain (temps) — 1 point chacun | tests B2 + comptage |
| 4.4★ | Clavier seul et TalkBack sur les parcours essentiels | 2 | Appareil (TalkBack) / Auto (clavier Web) — 1 point chacun | U5 |
| 4.5 | ≥ 80 % expliquent où est la séance, son état d'envoi et son gain RPG | 2 | Humain | U4 |

## 5. Direction artistique (cible 9)

| # | Critère | Poids | Preuve requise | Test |
|---|---|---|---|---|
| 5.1 | Tokens TITAN ONE utilisés (aucune couleur hors palette non justifiée) | 2 | Auto | `css-tokens` |
| 5.2 | Contraste AA mesuré sur l'échantillon | 2 | Auto | `b2-contrast`, axe |
| 5.3 | 0 texte coupé / chevauchement / scroll horizontal à 320–1440 px | 2 | Auto | captures B3 |
| 5.4 | Revue visuelle systématique de tous les écrans (Web + Android) contre la DA | 2 | Humain (revue) + captures Android | revue B3 (Web seulement possible ici) |
| 5.5★ | Jugement « premium, cohérent » par le propriétaire et un échantillon d'utilisateurs | 2 | Humain | U3/U4 |

## 6. Fluidité (cible 9)

| # | Critère | Poids | Preuve requise | Test |
|---|---|---|---|---|
| 6.1 | Web : vue utile à chaud ≤ 2 s, p95 sur 10 répétitions, mêmes données | 2 | Auto | `b2-perf` |
| 6.2 | Web : recherche locale p95 ≤ 300 ms sur 10 000 séances | 2 | Auto | mesure B3 |
| 6.3 | Web : retour visuel local p95 ≤ 200 ms | 1 | Auto | mesure B3 |
| 6.4★ | S23 : froid ≤ 4 s, chaud ≤ 2 s, frame pacing, mémoire | 3 | Appareil | U5 |
| 6.5 | Batterie / réseau GPS 2 h, comparaison avant/après | 2 | Appareil | U5 |

## 7. Richesse (cible 9)

| # | Critère | Poids | Preuve requise | Test |
|---|---|---|---|---|
| 7.1★ | 100 % des fonctions du registre conservées (aucune ligne essentielle « à vérifier ») | 3 | Auto (registre + tests) | `B2_REGISTRE_FONCTIONS.md` |
| 7.2 | Accès effectif selon droits (gratuit, TITAN+, Coach, Coach Ultra, expiré) | 2 | Auto | `coherence-offers`, `public-offer`, e2e coach |
| 7.3 | Aucun écran factice ni doublon de navigation | 2 | Auto + revue | `directory`, `nav-b1` |
| 7.4★ | Même accès vérifié sur Android réel | 3 | Appareil | REC-24/25 |

## 8. RPG (cible 9)

| # | Critère | Poids | Preuve requise | Test |
|---|---|---|---|---|
| 8.1 | Quatre mondes, gardiens, quêtes, chroniques couverts par les tests | 2 | Auto | `adventure-*`, `rpg-*` |
| 8.2★ | Récompenses fiables (un gain, pas de double comptage, LIVE) | 2 | Auto | 1.1–1.3, `live-*` |
| 8.3 | Aventure facultative : la valeur sportive reste entière sans RPG | 2 | Auto | `sport-first`, `m1-conversion` (couche fermée) |
| 8.4★ | ≥ 4 novices / 5 expliquent objectif et prochaine action de l'Aventure | 2 | Humain | U4 / B3 trouvabilité |
| 8.5 | Immersion jugée par des joueurs réels | 2 | Humain | U4 |

## 9. Cohérence Web / Android (cible 9)

| # | Critère | Poids | Preuve requise | Test |
|---|---|---|---|---|
| 9.1 | Contrats partagés (effort, niveaux, sports) identiques Web / Android | 2 | Auto | `ascension-parity`, copie `mobile/src/core/web` |
| 9.2 | Navigation et états équivalents (liens profonds, drapeaux fermés) | 2 | Auto | `deep-links-b2`, Jest navigation |
| 9.3★ | Parité visuelle et d'états vérifiée sur Android réel (captures à taille réelle) | 3 | Appareil | U3 |
| 9.4 | Synchronisation entre plateformes sans conflit muet | 3 | Appareil | REC-16 |

iOS n'est pas noté (portage non fait, V2.1).
