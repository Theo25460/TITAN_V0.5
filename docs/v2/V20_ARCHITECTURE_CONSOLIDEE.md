# V2.0 — Architecture consolidée (candidat A3)

Candidat : `a4feab366ea57670a691a7fcfa662543e89d6e95` (tête A2) + correctifs de recette A3 (voir `V20_RAPPORT_FINAL.md`).
Ce document décrit ce qui **existe dans le code** du candidat, relevé le 01/12/2026. Il ne décrit pas la production : aucune des
28 migrations V2 n’est appliquée en production (registre de production : 141 migrations, tête `20261122090000`).

## 1. Trois clients, un serveur

| Couche | Emplacement | Technologie | Rôle |
|---|---|---|---|
| Site public + application Web (PWA) | racine (`*.html`, `js/`, `css/`), construit dans `dist/` par `tools/build-public.mjs`, publié par Netlify | HTML + scripts globaux ordonnés (pas de framework), service worker `sw.js` | 53 pages, 169 scripts, 24 feuilles de style ; mode invité local + compte Supabase |
| Application Android native | `mobile/` (`fr.titanapp.app`) | React Native + TypeScript, Expo SDK 57, prébuild CNG (le dossier `android/` n’est pas versionné) | 5 onglets (QG, Progrès, Séance, Aventure, Profil) + 52 écrans de pile ; aucune WebView pour les écrans TITAN |
| Fonctions serveur | `netlify/functions/` (6 fonctions en production) | Node (Netlify) | notifications Play, Garmin, rapports, etc. ; seules à détenir des secrets |
| Base | Supabase `oubmftfufwwzwpgvrcag` | PostgreSQL 17 (CI 17.6 ; recette locale A3 sur 16) | tables `public`/`private`, RLS, RPC `SECURITY DEFINER` ; **XP, crédits, possession et droits payants ne sont écrits que par le serveur** |

Règle commune : le moteur métier (effort/XP, sports, progression, records, campagne) est écrit une fois côté Web (`js/core/*.js`)
et copié **à l’identique** dans `mobile/src/core/web/` (57 modules) par `mobile/scripts/sync-web-core.mjs` ; `webCore.test.ts`
compare les empreintes (PASS).

## 2. Les cinq versions dans le candidat

| Version | Web (principaux modules) | Android (écrans / composants) | SQL canonique (paquet) | RPC publiques ajoutées | Tables privées ajoutées |
|---|---|---|---|---|---|
| V1.5 RPG (6 lots) | `js/app/aventure*.js`, `aventure-rpg.js`, `aventure-chroniques.js`, `adventure.html` | `Adventure`, `World`, `Camp`, `Sentiers`, composants `Adventure*` | v2-05 : `2026113010310…103600` | `titan_adventure_{branch,guardian,consequence,campaign,quest,chronicle}_action_v1`, `…_snapshot_v1`, `titan_adventure_{consequences,quests,chronicles}_v1` | `adventure_branch_entries`, `adventure_guardian_encounters`, `adventure_consequence(s|_events)`, `adventure_quests`, `adventure_arc_runs`, `adventure_chronicle_events` |
| V1.6 Journal (6 lots) | `journal.js`, `sessions.js`, `migration.js`, `retour.js` | `Journal`, `SessionDetail`, `SessionEdit`, `HistoryImport`, `Sources`, `Pending`, `SyncCard` | v2-01 (V1.6.2/3/4/6), v2-02 (V1.6.5) | `titan_session_matches_v1`, `titan_resolve_session_match_v1`, `titan_session_changes_v1`, `titan_update_training_session` (redéfinie), `titan_import_batch*_v1`, `titan_source_center_v1`, `titan_source_run_v1`, `titan_garmin_ingest_v1` | `titan_import_batches`, `titan_import_batch_rows`, `titan_source_runs` |
| V1.7 Sport + GPS (7 lots) | `analyses.js`, `semaine.js`, `planifier.js`, `objectifs.js`, `training-block-view.js`, `block-scenario-view.js`, `discipline-analysis-view.js`, `sortie*.js`, `parcours.js`, `lieux.js`, `sortie.html` | `Plan`, `Goals`, `Progress`, `GpsRecord`, `Routes`, `Route`, `RoutePlanner`, `Places`, composants `Gps*`, `WeekPlanCard`, `WeekReviewCard`, `TrainingBlockCard`, `ScenarioCard`, `ComparisonCard` | v2-04 (V1.7.7 seulement ; V1.7.1–.6 sans migration) | `titan_routes_v2`, `titan_route_{get,save}_v2`, `titan_route_rename_v1`, `titan_place{s,_save,_delete}_v1`, `titan_route_plan_quota_v1`, `titan_poi_quota_v1` | `titan_places` |
| V1.8 Coopération (6 lots) | `cordee.js`, `clubs.js`, `saison.js`, `matches.js`, `rendez-vous.js`, `communaute*.js` | `Community` (+ `CordeePanel`, `CommunityPanels`), `Events` | v2-06 : `2026113010410…104600` | `titan_cordee_{relay,relay_turn,suite}_v1`, `titan_cordees_v1` (redéfinie ×3), `titan_club_{season,match,agenda}_{v1,act_v1}`, `titan_club_match_preview_v1`, `titan_club_agenda_invite_v1`, `titan_social_digest_v1` (redéfinie) | `titan_cordee_relays`, `…_relay_turns`, `…_suites`, `…_suite_answers`, `titan_club_seasons` (+ members, pauses), `titan_club_matches` (+ members), `titan_club_events` (+ answers, changes, slots) |
| V1.9 Coaching (6 lots) | `coaching.js`, `coach-programs.js`, `coach-cycle.js`, `coach-groups.js`, `coach-tools.js`, `program.js`, `athlete.html`, `coaching.html` | **pas d’espace coach natif** : côté sportif `community/CoachProposals`, `CoachFeedback`, `CoachPrograms`, `CoachCycles` ; l’espace coach s’ouvre sur le Web (`WebHub`) | v2-03 : `2026113010110…101600` | `titan_coach_{followup,feedback,messages,review,program,cycle,group}_v1` | `titan_coach_feedback`, `…_review_drafts`, `…_programs` (+ versions), `…_plans` (+ versions), `…_cycle_reports` (+ versions, exports), `…_groups`, `…_group_members`, `…_dispatches` (+ recipients, sends) |
| T1 Partage | `share.js`, `story.js`, `card.js` | `ShareStory`, `ShareCard`, `StoryCard` | v2-07 | — (redéfinit `private.titan_analytics_payload_valid_v300`) | — |
| T3 AdMob | — | `src/ads/*`, `AdBanner` ; drapeaux `ads.android`, `ads.android.interstitial` | — | — | — |
| T4 SEO | `tools/seo-guard.mjs`, `tools/seo/*`, `netlify.toml` (301 de domaine) | — | — | — | — |
| Consolidation A2 | — | — | v2-08 `20261130105900_v2_consolidation.sql` | — (complète `private.titan_export_extras_v1`, retire un EXECUTE par défaut) | — |
| Correctifs A3 | — | — | v2-09 `20261130106100_v2_coach_export_privacy.sql`, `20261130106200_v2_coach_contract_reads.sql` | — (enveloppes de `private.titan_export_extras_v131_v1`, `private.titan_export_extras_v1`, `private.titan_coach_portal`, `private.titan_coach_followup_row` ; droits de colonnes de `public.coach_assignments`) | — |

## 3. Fonctions partagées entre versions (risque principal de fusion)

Fonctions redéfinies par plusieurs migrations : l’état final dépend de l’ordre. L’ordre canonique d’A2
(journal → sources → coaching → GPS → RPG → coopération → partage → consolidation → correctif A3) est prouvé par `test:db` et par la
répétition sur réplique (`tools/db/v2-replica-rehearsal.sh` : 100 contrôles, 0 échec en A3).

| Fonction | Redéfinie par | Garde |
|---|---|---|
| `private.titan_export_extras_v1` | coaching (×5), GPS, RPG (×5), consolidation | v2-08 refuse le paquet si l’une des **52 sections** d’export manque ; GPS converti en enveloppe (sinon les sections coach disparaissaient : P0 d’A1, levé) |
| `private.titan_export_extras_v131_v1` (couche fusionnée **après** `titan_export_extras_v1` par `export_own_data`) | v131 (`main`), correctif A3 v2-09 | garde de v2-09 (aucune clé perdue), `postflight-v131.sql`, `300_zz_v2_cross_version.sql` |
| `private.titan_social_export_v1` | coopération (×6) | `300_export_complete.sql`, `300_social.sql` |
| `public.titan_cordees_v1` | V1.8.1, V1.8.2, V1.8.3 | `300_cordee_*` |
| `public.titan_social_digest_v1` | V1.8.3, V1.8.6 | `300_social_digest.sql`, `300_club_agenda.sql` |
| `public.titan_update_training_session`, `public.titan_session_changes_v1` | V1.6.3, V1.6.6 | `300_history_reconcile.sql`, `300_journal_long_duration.sql` |
| `private.titan_import_core` | V1.6.2, V1.6.4 | `300_session_match_review.sql`, `300_history_migration.sql`, `300_v131_import_dedupe.sql` |
| `private.titan_coach_followup_row`, `private.titan_coach_plan_row` | V1.9.1/V1.9.4, V1.9.4/V1.9.5 | `300_coach_*` |

## 4. Carte des interactions (ce qu’une séance traverse)

```
séance (saisie Web/Android, LIVE, GPS V1.7.7, import Garmin/Santé Connect/GPX/historique V1.6.4-5)
  └─ titan_submit_training_session / titan_garmin_ingest_v1 / titan_import_batch_v1      (une identité canonique : training_logs.id,
       │                                                                                    client_event_id idempotent, reçu serveur)
       ├─ rapprochement V1.6.2 (titan_session_matches_v1 / resolve) — doublon fusionné, XP une seule fois
       ├─ corrections V1.6.3/V1.6.6 (titan_update_training_session, révision + instantané) — aucune récompense ne bouge
       ├─ journal / stats / comparaisons / bilans V1.7.1-6 (calculs client sur le journal ; manifeste paginé V1.6.6)
       ├─ RPG V1.5 : effort plafonné/jour → balises, gardiens, conséquences, quêtes, chroniques (rejouer ne repaie jamais)
       ├─ Cordée / club V1.8 : contribution mesurée (minutes d’effort, pas d’XP), consentement, départ d’un membre
       └─ Coach V1.9 : lecture seulement via un lien coach accepté et non révoqué ; programmes, retours, bilans, groupes
export de compte : 52 sections (journal, imports, sources, GPS, RPG, social, coaching) ; suppression : cascade + purge
```

## 5. Droits, drapeaux et offres

- **Droits** : anonyme (aucune RPC V2), sportif (ses données), membre (agrégats de groupe sans nom), coach (lecture sur lien actif,
  révocation immédiate ; depuis v2-09, l’identifiant de journal et les jours de séance d’une proposition ne lui parviennent que dans
  le contrat d’un lien actif, par aucun chemin : table, portail, suivi, export), administrateur (drapeaux, modération). RLS activée sur les **38** nouvelles tables (toutes en `private`,
  sans droit direct `anon`/`authenticated` : contrôle « 38 new tables » de la réplique rejouée en A3 ; `A2_SECURITY_F2.md` en
  annonçait 18 par erreur de rédaction) ; les nouvelles fonctions sont fermées à `anon` (répétition sur réplique, A3).
- **Drapeaux des lots** : 16 drapeaux absents en production (`screens.gps`, `screens.cordee_relay|reprise|suite`,
  `screens.club_season|match|match_versus|agenda`, `screens.coach_followup|feedback|review|programs|cycle_report|groups`,
  `ads.android`, `ads.android.interstitial`). Défaut **fermé** vérifié dans le code : Web `titanFlags.enabled(clé, false)`
  (`js/app/shell.js:426`), Android `useServerFlag` renvoie `flags[clé] === true` (`mobile/src/data/flags.ts:19`).
- **Offres** (inchangées) : `titan01` TITAN+, `titan02` Coach (5 places), `titan03` Coach Ultra / code `coach_pro` (15 places) ;
  places coach sans offre : 20 si TITAN+ payant, sinon 3 (règle de `main`). Achats Play validés côté serveur
  (`play-notifications`, boîte de réception dédupliquée `20261122090000`).

## 6. Compatibilité et ordre de publication

Voir `A2_CLIENT_SERVER_COMPAT.md`. Résumé : appliquer les paquets SQL **avant** les clients (un client V2 sur serveur ancien se
dégrade sans erreur : prouvé par `real-account.e2e.mjs`), sauf V1.8.2 et V1.8.3 qui exigent l’inverse ; un ancien client Android
(1.4.0/1400) continue de fonctionner sur le nouveau serveur (fonctions publiques existantes inchangées, répétition sur réplique).
