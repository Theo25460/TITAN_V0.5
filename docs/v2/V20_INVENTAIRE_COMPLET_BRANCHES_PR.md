# V2.0 — Inventaire complet des branches, PR et apports (recette A3)

Relevé A3 du **1er décembre 2026** sur le candidat `a4feab366ea57670a691a7fcfa662543e89d6e95` (tête A2,
`integration/v2.0-all-versions`). Ce document reprend le registre A1/A2 (`docs/v2/integration-manifest.json`) et le **revérifie**
au lieu de le recopier : chaque affirmation ci-dessous a été recontrôlée par une commande git ou l’API GitHub le 01/12/2026.

## 1. Photographie du dépôt (01/12/2026)

| Élément | A1 (26/11) | A3 (01/12) | Écart |
|---|---|---|---|
| `main` | `0dae9af` | `0dae9af` | aucun : rien n’a été fusionné depuis |
| Branches distantes | 192 | 196 | +4 : `integration/v2.0-all-versions` et `claude/festive-bardeen-cjajw2` (A2, même SHA `a4feab3`), `claude/brave-wozniak-96p01b` (« A1 bis », exploration graphique **rejetée par le propriétaire**, conservée comme trace, non intégrée — règle A2 « pas de branche graphique étrangère au registre »), `claude/nice-rubin-ea0jrw` (cette recette) |
| PR ouvertes | 53 | 53 | aucune ouverte ni fermée depuis A1 |
| Têtes des 31 lots et 4 transversaux | — | **35/35 inchangées** depuis le registre | aucune branche n’a bougé après A2 |
| Tags / releases | 0 / 0 | 0 / 0 | les points de restauration `a2/rp-*` d’A2 sont restés locaux (arbitrage 9) |

Commande de preuve : `git fetch origin && git rev-parse origin/<branche>` comparé au champ `head_sha` du registre ; script
reproductible dans le rapport final (§ preuves F1).

## 2. Preuve d’intégration sur le SHA candidat

`git merge-base --is-ancestor <tête du lot> HEAD` a été rejoué pour chaque lot sur la tête A3 :

- **31 lots sur 31** sont ancêtres du candidat (V1.5.0 → V1.9.6).
- **3 transversaux sur 4** : T1 partage, T3 AdMob, T4 bouclier SEO. **T2 (lien Play sur le site) n’est pas intégré** : il contredit la
  règle GP13 du bouclier SEO ; décision du propriétaire attendue (arbitrage A2 n° 3).
- Neuf fusions `--no-ff` d’A2 entre `1418a85` (A1) et `a4feab3` : SEO (#166) → journal + sport + GPS V1.7.7 → Centre des sources V1.6.5
  (+ séquence SQL canonique) → coaching V1.9.6 → RPG V1.5.5 → coopération V1.8.6 → partage → AdMob → sonde assetlinks.
- Écart du candidat avec `main` : 120 commits, 906 fichiers, +257 805 / −3 405 lignes. **Deux suppressions de fichiers seulement**
  (`mobile/src/lib/historyImport.ts` et son test), voulues par V1.6.4 (remplacés par la migration de l’historique) : aucune
  suppression involontaire.

## 3. Chaînes intégrées

| Chaîne | Tête | SHA | Base | Lots | Commits | Fichiers |
|---|---|---|---|---|---|---|
| RPG | `claude/gracious-feynman-q190d7` | `52e83b2428` | `0dae9af9b3` | V1.5.0, V1.5.1, V1.5.2, V1.5.3, V1.5.4, V1.5.5 | 12 | 174 |
| JOURNAL+SPORT+GPS | `claude/gifted-brahmagupta-mg28j8` | `52a209bdbb` | `0dae9af9b3` | V1.6.1, V1.6.2, V1.6.3, V1.6.4, V1.6.6, V1.7.1, V1.7.2, V1.7.3, V1.7.4, V1.7.5, V1.7.6, V1.7.7 | 40 |  |
| JOURNAL-FORK-A | `claude/hopeful-fermat-o35c8o` | `29424d8f0e` | `0730d3c0fe` | V1.6.5 |  |  |
| COOP | `claude/sweet-cannon-ulls05` | `c7e0223ffa` | `0dae9af9b3` | V1.8.1, V1.8.2, V1.8.3, V1.8.4, V1.8.5, V1.8.6 | 12 | 163 |
| COACH | `claude/bold-pasteur-n7zeg3` | `3229bdcecc` | `0dae9af9b3` | V1.9.1, V1.9.2, V1.9.3, V1.9.4, V1.9.5, V1.9.6 | 21 | 153 |
| Transversaux | `stoic-meitner` / `upbeat-cannon` / `dreamy-rubin` / `serene-gates` | `e767d523` / `34243ab3` / `73364dc2` / `2a3c6492` | `0dae9af` | T1, T3, T4, sonde assetlinks | — | — |

Le détail lot par lot (branche, SHA, migration, drapeau, tests) est dans `V20_ETAT_CLOTURE_V15_V19.md`.

## 4. Apports non intégrés (décision motivée, rien n’est perdu : les branches restent sur GitHub)

| Apport | Motif | Décideur |
|---|---|---|
| T2 `claude/funny-cerf-ui44tf` (`01839119`) — lien Google Play sur le site | contraire à GP13 du bouclier SEO | propriétaire |
| `tender-clarke` — concours « Les 20 premiers » | engagement juridique | propriétaire |
| PR #155 — places Coach avec TITAN+ (20 → 3) | décision commerciale ; la règle de `main` (20 places si TITAN+ payant, sinon 3) reste en vigueur | propriétaire |
| PR #147 / `design/titan-sports-library-consolidation` — icônes provisoires | candidates graphiques non approuvées ; relève de B1/B2 | propriétaire / B1 |
| `ecstatic-cerf` — visuels Play | hors code | propriétaire |
| `claude/brave-wozniak-96p01b` — « A1 bis » | exploration graphique arrêtée et rejetée par le propriétaire | propriétaire |

## 5. PR ouvertes (53) — état revérifié le 01/12/2026

49 PR ont leur tête déjà contenue dans `main` (« obsolete_deja_presente ») : à fermer par le propriétaire sans fusion (arbitrage 8).
Quatre restent à décider : #166 (bouclier SEO, intégré au candidat), #155 et #147 (arbitrages), #129 (remplacée ; ses parcours sont
couverts par la suite Playwright rejouée sur le candidat).

| PR | Tête | SHA | Tête dans main | Classement | Action | État 01/12 |
|---|---|---|---|---|---|---|
| #166 | `claude/dreamy-rubin-h0bac5` | `73364dc2ac` | non | integration_necessaire_prerequis | Merge #1 du plan. | ouverte |
| #160 | `claude/sleepy-pasteur-ebmhen` | `2d67a0a91d` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #158 | `feat/titan-one-android-excellence` | `ee09136fa3` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #157 | `feat/titan-one-android-native-ux` | `14cc83ffe9` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #156 | `feat/titan-one-web-ux-final` | `1948f82dcc` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #155 | `feat/titan-monetisation-decision-titanplus-capacity` | `6ce1d39cd5` | non | a_arbitrer | Décision commerciale places coach. | ouverte |
| #154 | `feat/titan-monetisation-excellence` | `a7e5375631` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #153 | `claude/peaceful-ramanujan-0erk4m` | `4238c32c72` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #152 | `claude/trusting-planck-4cbljf` | `43e4917040` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #147 | `design/titan-illustrations-global-v2-20261113` | `0093a5bcd2` | non | a_arbitrer | Approbation graphique requise. | ouverte |
| #133 | `fix/supabase-stability-audit-20261104` | `ffe997b942` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #131 | `codex/v12-android-compact-rpe-ux-20261104` | `c5b557472c` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #129 | `fix/v1-profile-conflict-storm-20261102` | `939ee0dd39` | non | remplacee_a_verifier | Pas de fusion ; tests de non-régression en A3. | ouverte |
| #124 | `codex/v11-coach-workspace-20261031` | `20345891eb` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #123 | `codex/v11-coach-comparison-20261031` | `8e6cad0483` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #122 | `codex/v11-coach-analysis-20261030` | `370fa6797a` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #121 | `codex/v11-gpx-terrain-20261030` | `07e88744c5` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #120 | `codex/v11-activity-hub-20261030` | `0a683139e6` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #119 | `codex/v11-gpx-analysis-20261029` | `e95383e260` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #117 | `claude/titan-finition-web` | `8102c17689` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #98 | `codex/rpg-guardian-phases-cdc` | `9b10a0ca6e` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #97 | `codex/rpg-valley-quests-cdc` | `78fd84daef` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #96 | `codex/rpg-progression-onboarding-cdc` | `86507cb0cb` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #94 | `codex/web-goals-context-cdc` | `cdfc586c4f` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #93 | `codex/web-planner-context-cdc` | `e1015702d2` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #92 | `codex/web-qg-context-cdc` | `6bb5aa3953` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #91 | `codex/web-athlete-recovery-cdc` | `27d430c970` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #90 | `codex/web-comparison-recovery-focus-cdc` | `fc7e003cff` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #89 | `codex/web-report-recovery-focus-cdc` | `fcdf41fb57` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #88 | `codex/web-analysis-views-recovery-cdc` | `7eed057141` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #87 | `codex/web-record-detail-context-cdc` | `2e91ce36bb` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #86 | `codex/web-atelier-retry-cdc` | `c8fc9b68a0` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #85 | `codex/web-coaching-forms-cdc` | `60112c2c50` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #84 | `codex/web-coaching-context-cdc` | `409a84ece5` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #83 | `codex/web-goals-views-cdc` | `1afb79294e` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #82 | `codex/web-moment-context-focus-cdc` | `f6e2ee8256` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #81 | `codex/web-goals-validation-cdc` | `6363c72b55` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #80 | `codex/web-moment-share-session-cdc` | `71fcc0f67d` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #79 | `codex/web-planner-keyboard-cdc` | `58bb1d7b85` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #78 | `codex/web-card-qr-recovery-cdc` | `80e50e3358` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #77 | `codex/web-card-preview-sequence-cdc` | `66381749a8` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #76 | `codex/web-card-export-recovery-cdc` | `bfc3d2e970` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #75 | `codex/web-dialog-return-focus-cdc` | `5fb4ae40aa` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #74 | `codex/web-shell-focus-cdc` | `844ed59dec` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #73 | `codex/web-week-focus-cdc` | `5ef2f100ae` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #72 | `codex/web-journal-calendar-filters-cdc` | `67b8e70bc9` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #71 | `codex/web-session-local-date-cdc` | `3fe0e08785` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #70 | `codex/web-goals-calendar-cdc` | `dd74900220` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #69 | `codex/web-report-pagination-focus-cdc` | `b45f2d4c95` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #68 | `codex/web-views-name-validation-cdc` | `f470e1e3b5` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #67 | `codex/web-brand-assets-contracts-cdc` | `7d915153d2` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #66 | `codex/web-seo-indexing-contracts-cdc` | `e363c78b66` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |
| #65 | `codex/web-seo-recrawl-audit-cdc` | `d487751538` | oui | obsolete_deja_presente | Ne pas fermer dans A1 ; proposer la fermeture au propriétaire (contenu déjà dans main via #163/#148/#149/#132 etc.). | ouverte |

## 6. Branches historiques et récentes hors chaînes

| Branche | SHA | Date | Classement | Note |
|---|---|---|---|---|
| `claude/gracious-turing-57vfqi` | `757bd7a1ea` | 2026-10-05 | remplacee | Recette en ligne d’octobre ; remplacée par probe-prod.yml / audit-live.yml (#135, #136). |
| `codex/v11-google-oauth-20261102` | `e18ca7e438` | 2026-11-02 | remplacee | Google OAuth Android implémenté autrement dans main (mobile/src/lib/googleAuth.ts, drapeau auth.google à 100 %). |
| `codex/v11-integration-recovery-20261102` | `813e99c73f` | 2026-11-02 | obsolete_doc | Handoff de récupération V1.1, doc seule. |
| `codex/v131-final-gates` | `f6b73871ef` | 2026-11-10 | deja_presente | PR #142 fusionnée. |
| `design/archive-titan-sports-library-20261112` | `24c5401835` | 2026-11-12 | deja_presente | PR #145 fusionnée ; diff résiduel nul. |
| `design/titan-illustrations-global-v2-20261113` | `0093a5bcd2` | 2026-11-17 | a_arbitrer | PR #147 WIP « Approbation requise » : 157 illustrations candidates, non approuvées ; ne pas réintroduire silencieusement. |
| `design/titan-sport-visual-importer` | `782ff9d950` | 2026-11-12 | deja_presente | PR #146 fusionnée. |
| `design/titan-sports-library-consolidation-20261112` | `6919561ed1` | 2026-11-12 | a_arbitrer | Propositions d’icônes provisoires (244 fichiers) jamais validées ; ne pas réintroduire. |
| `design/titan-visual-library-lot-01` | `9fee8097ab` | 2026-11-12 | deja_presente | PR #143 fusionnée. |
| `design/titan-visual-library-lot-02` | `e595071c6e` | 2026-11-12 | deja_presente | PR #144 fusionnée. |
| `feat/titan-monetisation-decision-titanplus-capacity` | `6ce1d39cd5` | 2026-11-17 | a_arbitrer | PR #155 DÉCISION REQUISE : TITAN+ seul → 3 places (Classique) au lieu des places actuelles ; migration 20261121140000 + release-v19 non appl |
| `fix/v1-profile-conflict-storm-20261102` | `939ee0dd39` | 2026-11-03 | remplacee_a_verifier | PR #129 brouillon ; 6 commits non équivalents mais les tests ciblés existent dans main (profile-sync-backoff, profile-cache, signout-keeps-d |
| `fix/web-recording-stability` | `ba88154fd7` | 2026-11-05 | deja_presente | PR #140 fusionnée (squash) le 05/11. |
| `claude/serene-gates-0jdoyp` | `2a3c6492fb` | récent | integration_necessaire | 1 commit, 4 fichiers, fusion simulée sans conflit ; touche probe-prod.yml et build-public.mjs (aussi modifiés par le SEO). |
| `claude/ecstatic-cerf-pae6fp` | `45ef689d28` | récent | hors_perimetre_code | Ressources de fiche Play ; pas de code applicatif. Conserver hors du candidat ou en docs uniquement. |
| `claude/tender-clarke-t08rdq` | `cf8bcfbb08` | récent | a_arbitrer | Concours = engagement juridique/commercial (règlement) : décision propriétaire ; pas de fusion par défaut. |

## 7. Doublons et copies contrôlés

- Moteur sport/XP : un seul moteur canonique côté Web (`js/core/*`), copié octet pour octet dans `mobile/src/core/web/*.js` par
  `mobile/scripts/sync-web-core.mjs` ; le test Jest `webCore.test.ts` vérifie les empreintes (PASS sur le candidat, 157 suites).
- Migrations : 26 migrations canoniques à versions uniques `20261130HHMM00`, 0 collision avec les 141 versions de production
  (`tests/v2-migration-map.test.mjs`, PASS).
- Textes légaux : une seule version candidate par document (confidentialité v15, suppression de compte v5), entrées de lots réunies.
