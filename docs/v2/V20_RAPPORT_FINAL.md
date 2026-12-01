# V2.0 — Rapport final de la recette intégrée A3

**Date** : 1er décembre 2026 · **Mission** : A3 — Recette intégrée (Phase A, dernière mission avant B1).
**Modèle et effort réellement utilisés** : `claude-opus-5-5` (configuré et servi, lu par `get_session`), effort de session **high**.
Le cahier recommande « maximum » pour les anomalies de sécurité/données : l’anomalie de confidentialité trouvée a été traitée à
l’effort « high », avec une **relecture indépendante** par une seconde session (résultat au § 4). Écart signalé.

**Statut** : **CANDIDAT V2.0 vérifié automatiquement, non publié.** Rien n’est fusionné dans `main`, rien n’est publié (Netlify, Play),
aucune migration de production, aucun drapeau ouvert, aucune offre ni prix modifié, aucune dépense.

## 1. SHA et branches

| Élément | Valeur |
|---|---|
| Départ | SHA A2 `a4feab366ea57670a691a7fcfa662543e89d6e95` (`integration/v2.0-all-versions`, inchangé depuis A2) |
| Branche A3 | `claude/nice-rubin-ea0jrw` (avance rapide depuis le SHA A2) |
| SHA remis à B1 | la tête de `claude/nice-rubin-ea0jrw` portée par la PR de consolidation (brouillon) vers `main` ; SHA exact et état CI dans le compte rendu A3 (Google Docs) et sur la PR |
| `main` | `0dae9af` (inchangé) · production Web : déploiement `6afec02` du 19/11 · base : 141 migrations, tête `20261122090000` |

## 2. Ce qui a été fait (et à quel niveau de preuve)

| Niveau | Contenu |
|---|---|
| **Prévu** | 31 lots + T1/T3/T4 ; T2 en arbitrage |
| **Codé** | idem, + correctif A3 (v2-09) + test transversal + baseline |
| **Testé automatiquement (local A3)** | voir § 3 |
| **Testé en CI** | PR de consolidation [#167](https://github.com/Theo25460/TITAN_V0.5/pull/167), quatre passes (chaque échec analysé, corrigé, rejoué ; § 4 A3-14 à A3-20). Sur `6a73e50` : « Tests et build public » ✔ (verify, bouclier SEO P0 0/P1 0, history-scan 9 646 versions, release-check), « Migrations sur une réplique vide (Postgres **17.6**, `170006`) » ✔ (dont les deux tests A3), « Bouclier SEO sur la Deploy Preview » ✔, « Parcours navigateur (Playwright) » ✔ **1 257/1 257** ; Android : « Types et tests unitaires » ✔, « APK et AAB release » ✔ (clé jetable), « Parcours réel sur émulateur » ✔ **5/5 flux + catalogue + parcours social + contrôles serveur** sur les schémas **production et après migrations** (lancement manuel), ✖ une fois sur le run de PR (toucher pendant l’inertie de défilement, A3-18, ajusté dans le commit suivant). Résultat du SHA final : compte rendu A3 et PR |
| **Testé sur appareil** | **non** — aucun téléphone accessible depuis le conteneur |
| **Testé par des humains** | **non** — aucun participant |
| **Fusionné dans main / publié** | **non** |

## 3. Commandes et résultats (local A3, 01/12/2026)

| Porte | Commande | Résultat |
|---|---|---|
| F5 lint + typecheck + Node + build + audit + release-check | `pnpm run verify` | **PASS** — 1 305/1 305 tests Node sur le SHA A2, **1 307/1 307** après v2-09 (deux contrôles de paquet en plus), build `dist/`, audit public, release-check (2 991 fichiers) |
| F2 secrets | `pnpm run history-scan` (historique complet) | **PASS** — aucun secret serveur dans 9 575 versions de fichiers |
| F4 SEO (artefact) | `node tools/seo-guard.mjs check --dist dist --context production` | **PASS** — 175 routes, P0 0, P1 0, P2 10 |
| F4 SEO (production, lecture seule) | `node tools/seo-guard.mjs check --base https://titan-app.fr --scope full` | P0 0, **P1 2** (`titano-app.netlify.app`, `main--titano-app.netlify.app` indexables) — **corrigé dans le candidat** (301 de domaine en tête de `netlify.toml`), effectif à la prochaine publication ; P2 5 |
| F2/F3 SQL base vierge | `pnpm run test:db` | **PASS** sur le SHA A2 et sur le candidat A3 — 28 migrations, 162 fichiers SQL, postflights, **26 contrats de concurrence** à deux connexions réelles (PostgreSQL 16.15) |
| F2 bundle historique | `RELEASE_SQL=supabase/release-300.sql bash tools/db/test-migrations.sh` | **PASS** |
| F2 réplique de production | `bash tools/db/v2-replica-rehearsal.sh` | **PASS** — 8 paquets : 94 contrôles ; 9 paquets : **100 contrôles, 0 échec** |
| F3/F4 transversal | `sql/tests/300_zz_v2_cross_version.sql`, `300_zz_v2_coach_contract.sql` (dans `test:db`) | **PASS** après correctifs ; ont révélé puis verrouillé l’anomalie A3-01 |
| F5 Android | `npm run typecheck` ; `npm test -- --ci` ; `expo export:embed` (release) | **PASS** — tsc ; 157 suites / 1 406 tests Jest ; bundle 4,66 Mo |
| F5 Playwright | `pnpm run test:e2e` (Chromium 1243) | exécution locale interrompue par la limite de durée du conteneur après **772 parcours** (sur ≈ 1 257) : **767 réussis, 5 échoués** — tous liés au calendrier réel (décembre), corrigés et rejoués : 15/15 ; passage complet : CI de la PR (compte rendu A3) |
| F5 dépendances | `pnpm audit --prod` ; `npm audit --omit=dev` (mobile) | Web : 0 ; Android : 1 « critique » (`cross-spawn` 7.0.6, injection de commande **sous Windows**, outil de build Expo/Jest, **absent du bundle de l’app**) + 4 modérées (outils de build) — hérité de `main` |
| B1 baseline | `node tools/v2/a3-ux-baseline.mjs docs/v2/a3 --shots` ; `mobile/scripts/preview-shots.mjs` | 199 mesures Web, 0 violation axe, 0 débordement, 0 erreur JS ; 65 écrans Android capturés (aperçu, pas appareil) |

## 4. Anomalies

### P0 — aucune

### P1
| Id | Anomalie | Statut |
|---|---|---|
| **A3-01** | **Confidentialité / données** : un coach pouvait lire l’**identifiant de journal du sportif** et le **jour de la séance liée** à une de ses propositions hors du contrat de partage V1.9.1 (après révocation, pendant une pause, hors du sport ou de la date partagés, ou après une déliaison) par cinq chemins : (1) son **export de compte** (`private.titan_export_extras_v131_v1` › `coachAssignments`, en production depuis v131, aggravé par l’historique V1.9.1) ; trouvés ensuite par la **relecture indépendante** : (2) la **table** `public.coach_assignments` lue directement (politique de `main` : lien non révoqué, toutes colonnes) ; (3) `titan_coach_portal('assignments' / 'cancel_assignment')` (lignes brutes) ; (4) la ligne de suivi après une déliaison ; (5) l’export `coachFeedback.session_day`. Données limitées (identifiant opaque, date d’une séance que le sportif avait liée à la proposition du coach), mais contraire au contrat et persistant après révocation pour (1) et (5). | **Corrigé** dans le paquet `release-v2-09` : `20261130106100_v2_coach_export_privacy.sql` (1) et `20261130106200_v2_coach_contract_reads.sql` (2–5 : colonnes `session_id`/`history` retirées des droits API de la table, portail et ligne de suivi projetés, jour de séance de l’export conditionné). Règle unique : pour le coach, identifiant et jours seulement dans le contrat d’un lien actif ; lectures dans le contrat inchangées (le flux de retour V1.9.2 garde la séance liée). Preuves : `300_zz_v2_cross_version.sql` et `300_zz_v2_coach_contract.sql` **échouent avant, passent après** ; deux tests de lot adaptés (lectures directes de `session_id`/`history` faites côté serveur dans le test). Non appliqué en production → à appliquer avec les paquets. |
| A3-02 | Recette sur appareil S23 non réalisée (GPS réel, écran verrouillé, arrêt 20 min, sortie ≥ 2 h, batterie, mémoire, TalkBack, mode avion, installation neuve et mise à jour) | **Bloquant de publication** (pas du handoff B1) — procédure propriétaire § 7 |
| A3-03 | Tests humains sans consigne (téléphone et Web) non réalisés | **Bloquant de publication** |
| A3-04 | Achats Play avec compte testeur de licence, mise à jour depuis la version Play réelle (1.4.0/1400) : accès Play Console absent | **BLOQUÉ** — propriétaire |
| A2-P1 (rappel) | Ordre de publication (SQL avant clients, sauf V1.8.2/V1.8.3) ; protection de `main` absente ; clôture SEO non actée ; état Play Console inconnu | ouverts, propriétaire |

### P2
| Id | Anomalie | Statut |
|---|---|---|
| A3-14 | CI « Migrations sur une réplique vide (Postgres 17.6) » : la preuve Node ajoutée par V1.6.4 à `tools/db/test-migrations.sh` s’exécutait dans l’image PostgreSQL sans Node (`node: command not found`) — défaut hérité, invisible tant que la CI n’avait pas tourné sur les lots | **Corrigé** : `actions/setup-node@v4` (Node 22) dans le job ; `tests/ci-config.test.mjs` PASS |
| A3-15 | Sur la réplique Supabase de l’émulateur (schéma « après migrations »), la garde de `20261130106200` a refusé le paquet : la pile Supabase donne ALL aux rôles API par les droits par défaut du schéma, que la révocation visant `authenticated` seul laissait à `anon`/PUBLIC | **Corrigé** : révocation table et colonnes pour PUBLIC, `anon`, `authenticated` ; reproduit et vérifié localement avec les droits de Supabase (la garde a joué son rôle : refus sans rien garder) |
| A3-16 | Parcours Android sur émulateur : deux flux Maestro (V1.6.2) contenaient « \? » entre guillemets doubles, échappement YAML invalide → « Parsing Failed », aucun parcours joué (contrôle serveur : 0 séance) | **Corrigé** : guillemets simples ; tous les YAML de `mobile/e2e` se lisent ; le motif reconnaît toujours « Même séance ? À vérifier » |
| A3-17 | CI Playwright : 1 255/1 257 ; deux parcours instables lisaient l’écran avant son redessin (`block-scenario` « drafts… » après « fit », `week-plan` « change of week » après le toast) — reproduit localement 2 fois sur 3 | **Corrigé** : attente du redessin avec l’aide `until` déjà présente dans chaque fichier, même assertion ; 4/4 verts ensuite |
| A3-18 | Parcours Android sur émulateur : `03b-gps-recording` (antérieur à V1.7.7) attendait « Séance terminée » derrière la nouvelle confirmation « Terminer la sortie ? » de V1.7.7 ; 4 flux sur 5 passaient sur les deux schémas | **Corrigé** : le flux vérifie « Continuer la sortie », puis « Oui, terminer », le bilan, et « Supprimer la trace » |
| A3-19 | CI Playwright (2ᵉ passage) : 1 256/1 257 ; `share-story` cliquait une sonde insérée dans la liste du journal, que le journal pouvait redessiner entre l’insertion et le clic | **Corrigé** : insertion et clic dans la même tâche ; 3/3 verts |
| A3-20 | CI Playwright (3ᵉ passage) : 1 254/1 257 — deux autres lectures avant redessin dans `block-scenario` (ligne d’état après « Appliquer » / « Annuler ») et l’instabilité héritée de `one-aventure-live` (opacité lue sur la scène remplacée) | **Corrigé** : attente du redessin, mêmes assertions ; `block-scenario` 4/4, `one-aventure-live` 3/3 en local |
| A3-05 | 5 parcours Playwright dépendaient de la date réelle (`club-agenda` : mois accentués ; `coach-program`, `coach-review` ×3 : semaine courante) — échec garanti en décembre | **Corrigé** (tests seulement, aucune assertion métier assouplie) |
| A3-06 | Pas absents du QG Web ; conditionnels sur Android | B1 |
| A3-07 | Navigation secondaire divergente (Web « Plus » ; Android : Communauté par le QG, Atelier par le Profil, Coach sur le Web) ; espace coach absent d’Android | B1 (arbitrage produit) |
| A3-08 | 226 couleurs distinctes dans `css/`, « Russo One » en dur ×14 (`css/style.css`) | B1/B2 |
| A3-09 | 23 à 26 cibles < 24 px sur les pages publiques (pied de page) | B1/B2 |
| A3-10 | Dépendances de build Android : `cross-spawn` (critique, Windows seulement, hors bundle) + 4 modérées | à traiter par une mise à jour Expo contrôlée (pas en A3 : changement de chaîne de build) |
| A3-11 | Production : hôtes `*.netlify.app` indexables (P1 SEO en production) | corrigé dans le candidat, à publier |
| A2 (rappel) | 10 titres SEO longs ; libellé Coach Pro / Coach Ultra ; commentaires de migrations citant les anciennes versions | ouverts |

### P3
- A3-12 : une récompense retenue **déjà libérée** avant qu’un sportif réunisse une séance séparée reste acquise (règle V1.6.2 documentée,
  au plus une par import) — arbitrage propriétaire.
- A3-13 : `A2_SECURITY_F2.md` annonce 18 nouvelles tables ; il y en a **38** (toutes contrôlées par la réplique : RLS, aucun droit
  direct). Erreur de rédaction.

## 5. Portes F1 à F6

| Porte | Statut A3 | Preuve |
|---|---|---|
| F1 Inventaire et intégrité Git | **PASSÉ** | 35/35 têtes inchangées, 31/31 lots + 3/4 transversaux ancêtres du candidat, 2 suppressions voulues, copie Web→Android vérifiée par empreintes (`V20_INVENTAIRE_COMPLET_BRANCHES_PR.md`) |
| F2 Base et sécurité | **PASSÉ (auto) après correctif A3-01** | `test:db`, réplique (voir § 3), IDOR + `anon` sur 64 RPC V2, secrets, relecture indépendante du correctif (4 chemins supplémentaires trouvés puis fermés) ; copie anonymisée de production : NON TESTÉ (choix : aucune donnée réelle) |
| F3 Vérité sportive + GPS | **PARTIEL** | invariants séance/XP/import/correction/archive/10 000 séances PASSÉS (auto) ; GPS réel, sortie ≥ 2 h, Garmin réel : **NON TESTÉ/BLOQUÉ** → statut bloqué pour la publication |
| F4 Fonctionnement transversal | **PASSÉ (auto)** pour A–J ; achats Play réels et pubs de test sur appareil : BLOQUÉ/NON TESTÉ | `V20_MATRICE_NON_REGRESSION.md` |
| F5 Qualité d’exécution | **PARTIEL** | local vert, CI sur la PR ; émulateur en CI ; S23, deux appareils, stockage faible, humains : NON TESTÉ |
| F5 bis Piliers visibles | **PASSÉ (inventaire)** | `A3_BASELINE_UX_B1.md` § 3–4 : contrats et destinations réels, défauts de visibilité listés pour B1 |
| F6 Handoff | **PRÊT pour B1** (maquette/UX) ; **PAS prêt à publier** | PR brouillon, SHA unique, matrice, migrations, rapports ; ergonomie et DA **non finalisées** |

## 6. Barème commun — notes de départ mesurées (référence pour B3)

Grilles établies avant lecture des résultats ; seuls les critères **PASSÉS** sont notés. NON TESTÉ/BLOQUÉ = 0 point. Un critère
critique NON TESTÉ interdit la validation finale. **Aucune moyenne n’est publiée** ; aucun 9/10 global n’est annoncé.

| Axe (cible) | Critères (poids) → statut | Note mesurée |
|---|---|---|
| Fiabilité des données sportives (10) | dédoublonnage import→1 séance (2) PASSÉ · XP/crédits une fois sur corrections, séparations, rejeux (2) PASSÉ · export complet et parité (2) PASSÉ · migration sans perte, réplique (2) PASSÉ · reprise hors ligne/multiappareil **sur appareil** (2, critique) NON TESTÉ | **8/10** — validation impossible |
| Sécurité et paiements (10) | 0 faille critique/haute ouverte après revue (3) PASSÉ (relecture indépendante faite ; ses constats sont corrigés) · RLS/IDOR/anon (2) PASSÉ · secrets protégés (1) PASSÉ · webhook idempotent, dédup (2) PASSÉ (auto) · chaîne d’achat testeur de licence jusqu’à révocation/restauration (2, critique) BLOQUÉ | **8/10** — validation impossible |
| Stabilité (9,5) | 0 anomalie P0/P1 de défaut ouverte (3) PASSÉ · 100 % des scénarios critiques en conditions réelles (3, critique) NON TESTÉ · 0 crash sur appareil (2) NON TESTÉ · charge 10 000 séances documentée (1) PASSÉ · rollback/surveillance prêts (1) PASSÉ | **5/10** |
| Ergonomie (9) | médiane de facilité ≥ 9 (5, critique) NON TESTÉ · parcours sans assistance (3) NON TESTÉ · accessibilité automatique 0 violation (2) PASSÉ | **2/10** |
| Direction artistique (9) | inventaire de tous les écrans (2) PASSÉ · tokens cohérents (3) ÉCHOUÉ (226 couleurs, police en dur) · premium et fidèle à TITAN ONE, revue humaine (5) NON TESTÉ | **2/10** |
| Fluidité (9) | budgets Web mesurés et comparables (3) PASSÉ (conteneur) · S23 frame pacing/latence/mémoire/batterie (5, critique) NON TESTÉ · réseau lent (2) NON TESTÉ | **3/10** |
| Richesse (9) | 100 % des fonctions validées conservées (5) PASSÉ (31/31, T2 en arbitrage) · utilisables selon droits en conditions réelles (3) NON TESTÉ (drapeaux fermés) · ni doublon ni écran factice (2) PASSÉ | **7/10** |
| RPG (9) | quatre mondes présents (2) PASSÉ · récompenses fiables (3) PASSÉ (auto) · compréhension par des novices (3, critique) NON TESTÉ · aventure facultative (2) PASSÉ | **7/10** |
| Cohérence Web/Android (9) | contrats et moteur copié à l’identique (3) PASSÉ · données et parité (2) PASSÉ · navigation cohérente (3) ÉCHOUÉ · design cohérent (2) ÉCHOUÉ | **5/10** |

Couverture : 35 critères — 21 PASSÉS, 3 ÉCHOUÉS, 10 NON TESTÉS, 1 BLOQUÉ (6 critiques non testés ou bloqués). Grille à relire par une session indépendante (B3).

## 7. Étapes propriétaire (recette humaine et appareil)

1. **APK de recette** : artefact `titan-android-<versionCode>-throwaway` du run Android de la PR (onglet *Actions* → run → *Artifacts*).
   Clé jetable : l’APK **ne peut pas** remplacer l’app Play ; installation neuve seulement (désinstaller TITAN d’abord). Il pointe vers
   le **Supabase de production** : utiliser un compte de test dédié ; les fonctions V2 restent dégradées sans les paquets SQL et les
   drapeaux fermés. Décision à prendre : (a) appliquer les paquets en production avant la recette (avec sauvegarde), ou (b) un projet
   de recette isolé (coût Supabase : décision du propriétaire).
2. **Mise à jour depuis Play** : lancer `android-native.yml` à la main avec `signing=upload`, `version_code` **> 1401** (Play Console a
   déjà vu 1401, cité par le correctif assetlinks ; prendre par ex. 1402),
   `ads=test`, `billing=true` (compte testeur de licence), puis envoyer l’AAB en **test interne** Play (accord propriétaire requis).
3. Dérouler `docs/V177_RECETTE_S23.md` (≈ 2 h 30 dehors + 30 min) et noter chaque ligne OK / écart / « non testé » ; joindre le GPX.
4. Parcours humains sans consigne (au moins 3 personnes, téléphone et Web) : D (nouveau sportif), un coach (Web), une Cordée/club ;
   noter observations et échecs.
5. Achats : compte testeur de licence — achat, renouvellement, expiration, annulation, restauration ; vérifier les droits Coach/Ultra
   et la boîte de notifications (aucun réessai infini).

## 8. Budgets et mesures de référence

| Mesure | Valeur (conditions) |
|---|---|
| Page applicative Web utilisable, p95 | 431 ms (Chromium headless, conteneur 4 cœurs, `dist/` local, sans réseau) |
| Tas JS max (Web) | 6 Mo |
| Poids transféré d’une page applicative (sans cache) | 1,8 à 2,7 Mo |
| 400 séances locales sur chaque écran principal | < 6 s (Playwright `populated-accounts`) |
| Journal 10 000 séances (SQL) | manifeste 10–20 ms, pages 5–8 ms, bilans 29–35 ms, export complet ≈ 0,6 s / 8,8 Mo |
| `dist/` | 18 Mo (JS 4,6 Mo, WebP 10,7 Mo) |
| Bundle Android | 4,66 Mo JS + 1,3 Mo de ressources |
| S23 (batterie, mémoire, frame pacing) | **NON MESURÉ** |

## 9. Retour arrière

- Production inchangée : rien à défaire aujourd’hui.
- Web : republier le déploiement `6afec02bcf8ca878e98133e6` (un clic Netlify) ; drapeaux : tous fermés par défaut.
- Base : sauvegarde avant fenêtre ; paquets dans l’ordre inverse avec l’en-tête « Rollback » ; restauration PITR en dernier recours
  (`V20_MIGRATIONS_UNIFIEES.md` § 5).
- Android : un ancien client (1.4.0) reste compatible avec le nouveau serveur (réplique : fonctions publiques inchangées).

## 10. Arbitrages requis (propriétaire)

1. Environnement de la recette sur appareil (production avec compte de test après migration, ou projet isolé payant).
2. Fenêtre de migration de production (9 paquets) avec sauvegarde.
3. A3-12 (récompense retenue libérée puis séance réunie).
4. Espace coach sur Android et navigation secondaire (à trancher en B1).
5. Arbitrages A2 toujours ouverts : T2 lien Play, #155 places coach, #147 icônes, concours « Les 20 premiers », pilote V1.8.5,
   texte et activation AdMob, fermeture des 49 PR obsolètes, protection de `main`, tags `a2/rp-*`.
6. Mise à jour contrôlée d’Expo pour les avis de dépendances de build (A3-10).

## 11. Coûts

Aucune dépense : CI GitHub (dépôt public), aucun service payant, aucun achat réel, aucune clé exposée. Netlify : la Deploy Preview de
la PR consomme des minutes de build du plan existant.

## 12. Suite

Après validation : **B1 — Design & navigation** sur le SHA remis (non exécuté ici). B1/B2 doivent rejouer les portes critiques
(`verify`, `test:db`, réplique, Playwright, Jest, baseline) après toute modification.
