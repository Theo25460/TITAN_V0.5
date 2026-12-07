# B3 — Excellence & sortie V2 : rapport de recette

Date : 07/12/2026. Session Claude Code, modèle `claude-opus-5-5`, effort réellement utilisé : **high** (session_context.effort_level ; le prompt recommandait « extra élevé / maximum » : écart consigné).
Branche : `claude/trusting-pascal-eakqbf`. SHA de départ : M1 `20f0600084c80510678bb2e3d0cc30802073a905` (au-dessus de B2 `16f3880`).
SHA final : voir le statut de l'onglet B3 et `git log` (le dernier commit de la branche).

**Verdict : PARTIEL — candidat vérifiable, PAS prêt à publier, PAS prêt à geler.** Aucun P0 ouvert. Des P1 de *preuve* restent ouverts : recette S23 / appareil Android, tests humains U4, achats testeur Play, `assetlinks.json` 404 en production. Les notes cibles ne sont pas atteintes faute de ces preuves ; aucune note n'est inventée.

Réserve sur le prérequis : l'onglet M1 était encore « EN COURS » sans compte rendu au démarrage de B3 (15:40 UTC). B3 a démarré sur `20f0600`. M1 a ensuite poussé `5dc753c` (15:46), qui ne touche que la documentation (`M1_MREC.md`, `M1_PERF_SEO_SECURITE.md`) ; il a été fusionné dans la branche B3. Le code recetté est donc celui du SHA final M1 `5dc753ccb593700fbd624fe6bc74d24d15701c37`. Si M1 pousse encore du code, B3 devra rejouer les tests touchés.

## 1. Statuts (ne pas confondre)

| Étape | État |
|---|---|
| Conçu | B1 (inchangé) |
| Codé | correctifs B3 ciblés (§ 6), sur la branche seulement |
| Intégré au candidat | oui, branche `claude/trusting-pascal-eakqbf` ; **aucune PR ouverte** (aucune demande) |
| Testé automatiquement | oui (§ 4) |
| Testé sur appareil | **non** : aucun appareil, émulateur ni SDK Android dans ce conteneur ; la flotte distante payante n'a pas été utilisée (aucune dépense) |
| Testé par des humains | **non** : aucun participant ; protocole § 9 |
| Fusionné dans main | non |
| Publié | non |
| Migrations / drapeaux en production | aucune migration, aucun drapeau ouvert ; base de production lue **en lecture seule** pour l'audit XP |

## 2. Incident du 07/12/2026 « séance 620 XP, profil xp=120, total_xp=0, total_sessions=0 » (REC-01/05/28)

**Conclusion : pas de perte ni de double comptage. Classement final : P3 (dette de schéma et risque de lecture erronée), après preuve.**

Cause : `profiles.xp` n'est **pas** un total. C'est l'XP *dans le niveau courant*. `titan_apply_progression_reward` soustrait le palier à chaque passage de niveau (`titan_level_requirement(1) = 500`, courbe `500 × L^1.3`). 620 XP = niveau 1 franchi (500) → **niveau 2 + 120 XP**. `profiles.total_xp` et `profiles.total_sessions` sont des colonnes héritées. Seule l'ancienne RPC `submit_activity` les écrivait ; elle est fermée à l'API (`authenticated` et `anon` sans `EXECUTE`, vérifié en production). Depuis v300, aucun chemin ne les écrit ni ne les lit comme compteur. `titan_list_my_friends` renvoie une colonne `total_sessions` calculée par `count(training_logs)`, pas la colonne du profil.

Preuves :
- Le compte concerné, en production et en lecture seule (aucun identifiant ni donnée personnelle recopié) : `level = 2`, `xp = 120`, une seule séance (natation, 1 500 m, 620 XP, 3 min 20 s après l'inscription), aucune retenue (`titan_reward_holds` vide pour elle), crédits cohérents avec 10 % + bonus de niveau.
- Audit de **tous** les comptes, en lecture seule (`tools/db/audit-xp-consistency.sql`, agrégats uniquement). XP cumulée reconstruite = somme des paliers + `xp`. Comparée à l'XP des séances créditées :
  - comptes créés après v300 : **13/13 cohérents** ;
  - comptes créés avant v300 : 3/4 cohérents. Un compte montre 907 XP de séances au-dessus du profil. Ses séances datent d'avril à novembre 2026 : 3 805 XP avant la conversion v300 du 06/10, qui a recalculé les niveaux sans les faire baisser. L'écart est historique, antérieur au chemin actuel, et ne s'est pas aggravé depuis (les 1 650 XP postérieures sont toutes créditées). Aucune donnée n'a été modifiée. Une réconciliation éventuelle relève du propriétaire.
- Test de non-régression `sql/tests/300_first_session_xp_coherence.sql` sur la vraie RPC, rôle `authenticated`, Postgres jetable. Il couvre : première séance de natation 1 500 m d'un compte neuf (niveau 2 + reste si ≥ 500), rejeu du même événement (même réponse, rien crédité deux fois, une séance), course, musculation et badminton le même jour (invariant tenu, plafond journalier inclus), colonnes héritées non utilisées, aucune fonction de l'API ne les lisant, `submit_activity` fermée. **PASSÉ.**
- Concurrence (deux connexions réelles, `test-migrations.sh`) : « overlapping training retries returned one receipt and awarded once » **PASSÉ**.

Affichage : le Web et Android lisent `level` et `xp` du profil, ou l'instantané serveur `next_level_xp`. Ils calculent le total par `totalForLevel(level) + xp` (`js/app/data.js:330`, `mobile/src/screens/profile/ProfileScreen.tsx:90`). Aucun client ne lit `total_xp` ni `total_sessions` (recherche sur tout le dépôt).

Recommandation (non appliquée, migration de production soumise à accord) : `COMMENT ON COLUMN` puis retrait de `total_xp` / `total_sessions` et de l'index `idx_profiles_xp` (sur `total_xp`, donc inutile), avec un plan dry-run, une sauvegarde et un rollback. Pour une analyse ad hoc, lire `level` + `xp` et `training_logs`.

## 3. Grille des neuf axes

Grille figée **avant** les mesures : `docs/v2/b3/B3_GRILLE_NEUF_AXES.md` (commit `d8963e3`, premier commit B3). Résultats § 7.

## 4. Tests réellement exécutés sur le candidat (conteneur Linux, sans appareil)

| Commande | Résultat |
|---|---|
| `pnpm run typecheck` | PASSÉ |
| `pnpm test` (inline, assets, 1 347 tests unitaires Node, puis 1 351 avec `discovery-import`) | PASSÉ 1 347/1 347 sur M1 ; 1 351/1 351 sur le candidat final (avec `discovery-import`) |
| `pnpm run build` · `audit` · `release-check` | **ÉCHOUÉ sur M1** (`audit` : le prototype B1 `docs/v2/b1/prototype/index.html` sans meta description, donc `pnpm run verify` et le job CI « Qualité » rouges depuis B1) → corrigé (MAQ-01) → PASSÉ |
| `bash tools/db/test-migrations.sh` (réplique vide, toutes migrations, 163 fichiers SQL, concurrence à deux connexions, portes de publication) | PASSÉ (`OK: migrations and tests passed on a clean replica`) |
| `mobile` : `npm run typecheck` + `jest` | PASSÉ — tsc ; 174 suites, 1 527/1 527 |
| `node tools/seo-guard.mjs check --dist dist --context production` | PASSÉ — P0 0 · P1 0 · P2 18 (175 routes) |
| Smoke SEO de la production actuelle (`--base https://titan-app.fr --scope smoke`) | PASSÉ pour P0. P2 : domaine sans 301 vers l'apex. Ce n'est pas le candidat (non déployé) |
| `pnpm run test:e2e` (148 fichiers, Chromium du conteneur via `PW_CHROMIUM`) | voir § 4 bis |
| Captures `tools/v2/b2-ux-capture.mjs` (18 pages × invité/400 séances × 320/390/1440) | 108 captures : 0 erreur JS, 0 débordement horizontal, 0 violation axe, 0 cible < 44 px au téléphone ; dalle et pas du QG en première vue 6/6 |
| Mesure recherche du journal sur 10 000 séances (`tools/v2/b3-perf.mjs`, 10 répétitions) | voir § 8 |

Environnement : la première passe e2e a échoué entièrement (1 335/1 335) parce que le Chromium de Playwright 1.56 n'est pas installé ici. Ce n'est pas un défaut produit. Elle a été relancée avec `PW_CHROMIUM=/opt/pw-browsers/chromium`, mécanisme prévu par `tests/e2e/_no-consent-banner.mjs`.

### 4 bis. e2e complet

Passe complète sur le build M1 (148 fichiers, 1 335 tests, 41 min 32 s) : **1 332 réussis, 3 échecs**. Chacun a été rejoué :
- `b2-aventure-communaute-atelier-coaching` « aventure, new visitor at 1440 px » : intermittent, **préexistant**. Sur la base B2 `16f3880`, le même fichier échoue 1 fois sur 5 (aventure) et 2 fois sur 5 (communauté, pastille) ; au candidat, 3 sur 5 puis 2 passages verts sur 2. Une reproduction instrumentée (6 chargements à 1440 × 900) met les cinq éléments dans la première vue 6 fois sur 6, avec scrollY = 0. Le défaut est la synchronisation du test au démarrage à froid, pas le produit. À stabiliser (MAQ-10).
- `one-aventure-live` « moments… reduced motion » : intermittent, déjà signalé en A3 (A3-20). Seul : 2/2 verts.
- `shell-focus` « updated consumers bypass the previous script resource » : **provoqué par B3 pendant la passe**. `js/app/shell.js` a été modifié (MAQ-19) alors que `dist/` datait du début de la passe ; le test compare l'empreinte de `dist/` à la source. Après reconstruction : 2/2 verts.
Rejeu ciblé sur le build final (correctifs B3 inclus), 13 fichiers e2e touchés par `shell.js` et `data.js` (shell-focus, nav-b1, viewports, qg-context, qg-shortcuts, b2-journal-progres-compte, goals-context, accessibility-axe, smoke, one-entree, one-seance-progres, m1-conversion, csp-browser) : **459/460**. L'échec est « QG (R-16 a) détail des pas », passé dans la passe complète puis 3/3 seul : intermittent.

## 5. Revues critiques (deux revues distinctes)

1. **Architecture et usage : revue de code indépendante du diff M1**, par un agent séparé, sans conclusion fournie. Points couverts : redirection `next`, découverte, consentement, pages publiques, Bouclier SEO. Résultat : **0 P0, 0 P1**.
   - `nextUrl()` exige la même origine et refuse `//`, `/\`, `https://autre` et `javascript:`.
   - L'import de la découverte est explicite et idempotent.
   - Aucun événement GA4 n'est envoyé sans accord. `page_location` est réduit à l'origine et au chemin.
   - Les pages publiques n'ont pas de script ajouté et passent par `esc()`.
   - Constats : P2, le sport d'intention est perdu quand l'inscription exige une confirmation par e-mail (`emailRedirectTo` sans `next`, déjà R-9 M1, réglage Auth propriétaire) ; P3, `next=/login` est accepté (lien « Continuer » vers la connexion, sans boucle) ; P3, le marqueur « une fois » GA4 est écrit avant l'envoi ; P3, `aria-live` est posé sur des panneaux masqués en CSS dans l'exemple.
   - Vérifié par moi : le Bouclier SEO n'est assoupli que pour accepter `cta?requête` sur le même chemin (1 ligne), ce qui ne l'affaiblit pas sur les P0 ; `style-src 'unsafe-inline'` couvre l'attribut `style=` des pages publiques.
   - Lacune trouvée : l'import découverte → compte n'avait **aucun test réel** (seulement des bouchons e2e). Ajouté : `tests/discovery-import.test.mjs`, qui couvre l'idempotence, le double appui, deux comptes sur un appareil, l'invité refusé et la récompense locale jamais envoyée comme confirmée.
2. **Cohérence visuelle et détails** : revue de captures par moi, puis revue visuelle indépendante par un agent séparé (§ 5 bis).

### 5 bis. Revue visuelle indépendante

Agent séparé, lecture seule. Matériau : les 108 premières vues du build et les captures publiques M1, jugées contre `DESIGN.md`. Résultat : 0 défaut d'erreur, de débordement ou d'axe ; 21 constats. Le reviewer en a classé un P1 ; **reclassé P2 par B3**, justification ci-dessous. Ma propre revue (QG, Séance, Aventure, Communauté, Atelier, Journal, Coaching, QG 1440) concorde.

- (reviewer P1 → **P2**, MAQ-12) Aventure : avec 400 séances, la page affiche « 0 balise sur 9 · chapitre 1/9 ». Ce n'est pas un défaut de données : la règle documentée veut que la campagne soit démarrée et que les séances antérieures ne comptent pas. La règle est écrite sur la page (« Facultative… », « Comment ça marche »), mais « Commencer » reste sous la ligne de flottaison à 390 et à 1440 px (R-23 B2). Correctif proposé : bouton « Commencer la campagne » dans la dalle de mission, plus une ligne « campagne non démarrée » sous le compteur. Non fait en B3 : ce serait un changement de mise en page de l'Aventure, à valider avec un test de compréhension novice (U4).
- P2 (MAQ-13) Titres doublés dans les espaces Communauté, Coaching, Atelier et Progrès (titre de l'espace, étiquette, puis second titre).
- P2 (MAQ-14) Actions principales rendues comme du texte dans Progrès vide (« Enregistrer une séance »), et lien journal en double dans Progrès rempli.
- P2 (MAQ-15) Progrès rempli : le titre « Ta semaine » surmonte des chiffres sur 30 jours.
- P2 (MAQ-16) Journal : liste « Tout » à côté d'une puce « Tout » ; exports proposés sur 0 séance.
- P2 (MAQ-17) Records sans record : titre en ambre et relique allumée pour « 0 record ».
- P2 (MAQ-18) Assistance ouverte depuis le rail : coquille publique (sans barre d'onglets, bouton « Commencer » pour un habitué).
- P2 (MAQ-19) Onglet actif coupé à droite (« Obje… ») dans la navigation secondaire de Progrès à 390 px.
- P2 (MAQ-20) Pages publiques à 1440 px : le bandeau de consentement couvre le bouton principal de l'exemple (première visite seulement) ; à 390 px, le résultat de l'exemple précède l'étape « 2. Ton ressenti ».
- P2 (MAQ-21) Séance à 1440 px : les six sports d'endurance figurent à la fois dans « Les plus pratiqués » et dans « Par famille » ; pour un invité, « pratiqués » ne dit pas par qui.
- P3 : ambre hors records (couronne TITAN+, étiquette « facultative », couleurs des mondes) ; capitales espacées (« TITAN LIVE », « EXEMPLE · DONNÉES FICTIVES ») ; QG à 1440 px, « Pas du jour » isolé ; deux actions citron dans Prévoir ; liens grisés peu affordants ; troncatures à 320 px (pastille « Découve… ») ; colonne Distance vide ; point sur l'icône de menu inexpliqué ; deux pages « bientôt » de styles différents ; Profil sans « ≈ » devant l'XP, alors que la ligne porte « estimation du mode découverte ».
- Ce qui tient : une action principale évidente au QG dans tous les états, y compris à 320 px ; couleurs d'espace cohérentes et action citron constante ; journal rempli lisible et dense ; états vides qui expliquent la règle en une phrase ; estimations étiquetées presque partout.

Ces constats sont des défauts de finition et de hiérarchie. Aucun ne bloque une tâche ni ne perd de donnée, donc aucun n'est un P0/P1 de sortie. Leur correction est un lot de polissage. Le prompt l'autorise (« corriger les défauts ciblés ») mais demande de ne pas ouvrir de nouveau chantier. Ils restent inscrits pour arbitrage, avec la note DA plafonnée en conséquence (5.4 et 5.5 non passés).

## 6. Registre des défauts MAQ (connus et découverts en B3)

| # | Scénario / preuve | Plateforme | Conséquence | Gravité | Cause | Solution | Retest |
|---|---|---|---|---|---|---|---|
| MAQ-01 | `pnpm run audit` → « missing meta description » sur `docs/v2/b1/prototype/index.html` | CI / dépôt | `pnpm run verify`, donc le job CI « Qualité », rouge depuis B1 : la porte de sortie automatique ne peut pas passer | **P1** (porte de livraison) | l'audit parcourt tout le dépôt, et le prototype B1 n'a pas de description | description ajoutée au prototype (non publié, `noindex`) | audit + release-check PASSÉS — **corrigé** (`7d58929`) |
| MAQ-02 | Incident XP 07/12 | serveur / lecture | lecture erronée de colonnes héritées ; aucune perte | P3 après preuve (P1 tant que non prouvé) | `total_xp` / `total_sessions` non maintenus depuis v300 ; `xp` dans le niveau | test SQL + audit en lecture seule ; retrait des colonnes proposé (migration à accord) | SQL PASSÉ ; audit 13/13 + 3/4 (écart historique expliqué) — **clos côté code**, migration ouverte |
| MAQ-03 | `importGuestSessions` renvoie `list.length` | Web | le toast « N séances rejoignent ton compte » peut annoncer une séance qui n'a pas été mise en file (identifiant d'événement absent) | P3 | compte des candidates au lieu des séances mises en file | compter les séances mises en file | `discovery-import` 4/4 — **corrigé** (`e46b7a5`) |
| MAQ-04 | Import découverte sans test réel | Web | une régression d'idempotence passerait inaperçue | P2 (couverture) | seulement des bouchons e2e | `tests/discovery-import.test.mjs` | 4/4 — **corrigé** |
| MAQ-05 | `curl https://titan-app.fr/.well-known/assetlinks.json` → 404 | Production Android | les liens d'application et la vérification TWA échouent : un lien `/social` ou `/defi` s'ouvre dans le navigateur | **P1** (hérité de A3, toujours ouvert) | `TWA_SHA256_FINGERPRINTS` absente du build de production Netlify | le propriétaire renseigne l'empreinte Play App Signing dans Netlify, puis republie | **ouvert, action propriétaire** |
| MAQ-06 | Sport d'intention perdu si confirmation par e-mail | Web | la reprise d'intention échoue sur ce chemin (la note « séances de découverte » subsiste) | P2 | `emailRedirectTo` fixe et liste de redirection Supabase | réglage Auth (R-9 M1) | ouvert, propriétaire |
| MAQ-07 | Appareil partagé : un second compte peut importer la découverte de l'appareil (sur action explicite) | Web | attribution possible au mauvais titulaire sur un appareil partagé | P2 | choix B2 (R-4 M1) | demander « ces séances sont-elles les tiennes ? » | ouvert, décision |
| MAQ-08 | Communauté invité : titre de section puis carte au titre proche (« Avancer ensemble » / « Avancer avec les autres ») | Web 390 | redondance | P3 | gabarit de section + carte d'accueil | garder l'un des deux | ouvert |
| MAQ-09 | Coaching invité : seul « Se connecter » est primaire ; Communauté et Atelier proposent « Créer un compte » | Web | incohérence d'entrée pour un coach sans compte | P3 | — | aligner sur « Créer un compte » + « Se connecter » | ouvert |
| MAQ-10 | e2e « aventure 1440 » et « pastille Communauté » intermittents | Web (tests) | bruit de CI, masque une vraie régression | P3 | synchronisation au démarrage à froid ; préexistant sur B2 (1/5 et 2/5) | stabiliser l'attente du test | ouvert (§ 4 bis) |
| MAQ-19 | onglet actif de la sous-navigation coupé (« Obje… ») à 390 px | Web | page courante peu lisible | P2 | rangée défilante non recentrée | `js/app/shell.js` ramène l'onglet courant dans la rangée | capture après + 13 e2e — **corrigé** (`e7b8f8c`) |
| MAQ-11 | `submit_activity` (héritée) toujours présente en base, fermée | serveur | surface morte | P3 | historique | retrait avec MAQ-02 | ouvert |

Rappel des résidus B2 encore ouverts, non traités en B3 car ils demandent un appareil, un module natif ou une décision : R-1, R-10, R-19 à R-32 (`docs/v2/b2/V20_UX_DESIGN_REVIEW.md` § 13). Résidus M1 : R-1 à R-9 (`docs/v2/marketing/M1_HANDOFF_B3.md` § 4).

## 7. Tableau des neuf axes (critères passés seulement)

Notation selon la grille figée. « Couverture » = points dont le critère a été testé avec la preuve exigée. ★ = critique.

| Axe | Cible | Critères PASSÉS | Note mesurée | Couverture | Critiques NON TESTÉS / BLOQUÉS | Validable ? |
|---|---|---|---|---|---|---|
| 1 Fiabilité données | 10 | 1.1★, 1.2★, 1.3★, 1.4, 1.5 | **8/10** | 8/10 | 1.6★ appareil (BLOQUÉ) | non |
| 2 Sécurité / paiements | 10 | 2.1★, 2.2, 2.3★, 2.5 | **7/10** | 7/10 | 2.4★ achat testeur Play (BLOQUÉ : pas d'accès Play ni d'appareil) ; 2.6 revue humaine NON TESTÉE | non |
| 3 Stabilité | 9,5 | 3.1★, 3.2★, 3.3, 3.6 | **6/10** | 6/10 | 3.4★ S23 (BLOQUÉ) ; 3.5 NON TESTÉ | non |
| 4 Ergonomie | 9 | 4.4 clavier Web (1/2) | **1/10** | 1/10 | 4.1★, 4.2★ humains NON TESTÉS ; 4.3 non recompté ; 4.4★ TalkBack BLOQUÉ | non |
| 5 Direction artistique | 9 | 5.1, 5.2, 5.3 | **6/10** | 6/10 | 5.5★ jugement humain NON TESTÉ ; 5.4 Android BLOQUÉ (Web revu) | non |
| 6 Fluidité | 9 | 6.1, 6.2 | **4/10** | 4/10 | 6.3 NON TESTÉ ; 6.4★ S23 BLOQUÉ ; 6.5 BLOQUÉ | non |
| 7 Richesse | 9 | 7.1★, 7.2, 7.3 | **7/10** | 7/10 | 7.4★ Android réel BLOQUÉ | non |
| 8 RPG | 9 | 8.1, 8.2★, 8.3 | **6/10** | 6/10 | 8.4★ novices NON TESTÉ ; 8.5 NON TESTÉ | non |
| 9 Cohérence Web/Android | 9 | 9.1, 9.2 | **4/10** | 4/10 | 9.3★ appareil BLOQUÉ ; 9.4 BLOQUÉ | non |

Comparaison avec A3 (8 · 8 · 5 · 2 · 2 · 3 · 7 · 7 · 5) : les grilles diffèrent, la comparaison est indicative seulement. Pas de moyenne. **Aucun axe n'est validable** : chacun a au moins un critère critique NON TESTÉ ou BLOQUÉ. Ces notes ne valent que pour le code et le Web en conteneur.

Notes sur 7.1 : le registre B2 compte 269 fonctions, dont 4 « À tester ». F-081, F-082 et F-083 (droit TITAN+ vérifié côté serveur) sont couvertes par `300_comparisons`, `300_reports` et `300_analysis_views`, passés dans cette recette. F-152 (objectif de guilde) est gardée par `GUILD_OWNER_REQUIRED` dans le code, sans test SQL dédié (P3 de couverture). F-135 (variable de build d'abonnement Android) demande le build publié : BLOQUÉ.

## 8. Performance

Même conteneur, mêmes données, 10 répétitions, B2 `16f3880` contre candidat `e7b8f8c` :

| Mesure | B2 | Candidat | Cible |
|---|---|---|---|
| Journal, recherche sur **10 000 séances**, ressenti p95 (6 requêtes, debounce de 120 ms inclus) | 148 ms | **157 ms** | ≤ 300 ms : PASSÉ (Web) |
| Même recherche, filtrage seul, p95 | 6 ms | 4 ms | — |
| Index de 10 000 séances (construction) | 9 ms | 7 ms | — |
| Recherche de sports (42 requêtes, 260 sports), p95 | 1 ms | 1,1 ms | — |
| LCP QG 390 px, froid / chaud (médiane, p95) | 92 / 132 · 88 / 92 ms | 88 / 100 · 88 / 120 ms | vue utile ≤ 2 s à chaud : PASSÉ (Web relatif) |
| LCP Séance 390 px, froid | 544 / 840 ms | 548 / 660 ms | — |
| LCP Journal 1440 px, froid | 240 / 292 ms | 208 / **556** ms (un passage isolé) | — |
| Octets à froid, QG 390 px | 2 248,7 Ko | 2 251,3 Ko | aucune hausse significative |
| Erreurs JS sur 160 chargements | 0 | 0 | — |

Fichiers : `docs/v2/b3/B3_PERF.json`, `docs/v2/b3/B3_PERF_CHARGEMENT.json`. Le poids non compressé d'environ 2,2 Mo est antérieur à B2 (R-28). Le retour visuel local ≤ 200 ms (6.3) n'a pas été instrumenté isolément : NON TESTÉ.

Outils : `tools/v2/b3-perf.mjs` (recherche du journal, 10 000 séances, 10 répétitions, médiane et p95, B2 contre candidat sur le même conteneur) ; `tools/v2/b2-perf.mjs` (chargement). Valeurs relatives, **pas un téléphone**. Les budgets S23 (froid ≤ 4 s, chaud ≤ 2 s, frame pacing, mémoire, batterie, GPS 2 h) restent **BLOQUÉS**.

Coûts : aucune dépense ; aucune minute de CI consommée par B3 en dehors du push de branche (si un workflow se déclenche sur push de branche, voir l'onglet Actions) ; Supabase : 6 requêtes en lecture seule ; aucune requête de quota tiers.

## 9. Recette humaine et appareil : protocole propriétaire (BLOQUÉ ici)

Prérequis : installer le build Android de recette sur le S23 (piste de test interne Play, ou APK signé de recette), avec un compte testeur de licence Play, et un projet Supabase de recette ou des comptes de test dédiés. Jamais un compte réel.

1. **REC-01 / U4 (5 novices, 3 habitués, 1 coach si possible).** Depuis l'écran d'accueil, sans aide : « enregistre la course de ce matin, 5 km en 30 min ». Chronométrer le temps total (réseau et permissions inclus) et le temps hors attente, compter les hésitations, puis noter la facilité de 1 à 10. Seuils : ≥ 4/5 en ≤ 60 s ; répétition ≤ 30 s ; médiane ≥ 9.
2. **Trouvabilité B3** : retrouver les pas ; chercher « kitesurf » ; ouvrir Communauté puis Boutique depuis le QG (≤ 2 actions chacune) ; trouver l'onglet Coach avec le droit actif ; expliquer l'objectif et la prochaine action de l'Aventure (≥ 4/5).
3. **Compréhension** : où est la séance, est-elle envoyée, quel gain RPG est confirmé (≥ 80 %).
4. **S23** : installation neuve, puis mise à jour depuis la version Play ; GPS réel (autorisé, refusé, réautorisé ; écran verrouillé ; pause de 20 min ; perte de signal ; fin) ; une seule séance confirmée ; LIVE interrompu puis repris ; TalkBack sur saisie / journal / GPS ; police à 200 % ; mouvement réduit ; mode avion puis reprise ; froid / chaud × 10 (médiane, p95).
5. **Paiements test** : achat, annulation, attente, restauration, révocation, avec un testeur de licence. Aucun achat réel.
6. **Comptes** : déconnexion avec brouillon et envoi en attente ; changement de compte ; compte supprimé ; consentement publicitaire refusé puis accordé.
7. **Première séance natation 1 500 m** sur un compte de recette neuf, Web puis Android : niveau 2 + reste si ≥ 500 XP, même valeur des deux côtés, un seul reçu.

Consigner pour chaque tâche : effectif, temps bruts, hésitations, notes anonymisées. Ne pas compter un agent comme participant.

## 10. Matrices REC, MREC, portes

`docs/v2/b3/B3_MATRICES.md`.

## 11. Résultats de fin de passe

- MAQ-19 corrigé et vérifié par capture : `docs/v2/b3/web/objectifs-guest-390-fold-apres-MAQ19.jpg` (« Objectifs » entier, avant : « Obje… »).
- Notes finales des axes, après e2e et mesures (grille inchangée) :
  - **3 Stabilité : 6/10.** 3.1★, 3.2★ (aucun échec réel, intermittents rejoués), 3.3 et 3.6 sont passés. 3.4★ est BLOQUÉ, 3.5 NON TESTÉ.
  - **6 Fluidité : 4/10.** 6.1 et 6.2 sont passés sur le Web relatif. 6.3 est NON TESTÉ ; 6.4★ et 6.5 sont BLOQUÉS.
  - **4 Ergonomie : 1/10.** 4.4 clavier Web est passé (shell-focus, dialog-return-focus, planner-keyboard). 4.3 n'a pas été recompté en B3 : NON TESTÉ, puisque seul B2 l'a mesuré. 4.1★, 4.2★ et 4.5 sont NON TESTÉS ; 4.4★ TalkBack est BLOQUÉ.
- Bilan : aucun P0. P1 ouverts : MAQ-05 (`assetlinks.json` 404 en production, action propriétaire) et les P1 de preuve hérités de A3 (A3-02 S23, A3-03 humains, A3-04 Play Console). MAQ-01 est corrigé. 15 P2 et une dizaine de P3 restent documentés (§ 5 bis, § 6), sans risque de données.

## 12. Déploiement et rétablissement (à exécuter seulement sur décision du propriétaire)

Ordre proposé, après franchissement des portes bloquantes :
1. Fusion de la branche candidate dans `main` par PR revue. **Pas de migration B3** : seuls des fichiers de test et d'outil SQL ont été ajoutés.
2. Netlify : renseigner `TWA_SHA256_FINGERPRINTS` (MAQ-05), puis déployer. Lancer `seo-guard check --base https://titan-app.fr --scope smoke --expect-commit <sha>` et vérifier `assetlinks.json` (200).
3. Android : publier le build sur la piste de test interne, faire la recette § 9, puis un déploiement progressif. `screens.nav_b1` reste fermé (D-3) tant que la passe appareil n'est pas faite.
4. Rétablissement : revert Git des commits B3. Ils sont indépendants : ajouts de tests, une ligne de comptage dans `data.js`, une meta sur un prototype non publié. Aucune donnée ni aucun drapeau à restaurer. Pour M1 et B2, voir leurs handoffs.

## 13. Handoff C1 / C2 (iOS, V2.1)

- SHA : celui du statut de l'onglet B3. Composants et tokens : `DESIGN.md` (espaces colorés, cyan pour la progression, ambre pour les records, citron pour l'enregistrement), `css/` et `mobile/src` existants. Aucune ressource graphique nouvelle.
- Contrats stables à réutiliser : `js/core/effort.js` (copie dans `mobile/src/core/web/`), `titan_submit_training_session` (17 colonnes, idempotence `client_event_id`), courbe `500 × L^1.3`. **`profiles.xp` est l'XP dans le niveau** : ne jamais lire `total_xp` ni `total_sessions`.
- Règles d'adaptation : une action principale par écran ; Séance au centre de la navigation ; cibles ≥ 44 pt ; mouvement réduit respecté ; états vide / hors ligne / erreur explicites.
- Limites validées : aucune validation humaine ni appareil n'existe encore. iOS n'est pas noté. Les achats et la restauration Apple, le GPS en arrière-plan iOS, la localisation et l'accessibilité VoiceOver restent à valider en V2.1.

## 14. Proposition de gel

Après validation humaine et appareil seulement : gel des nouvelles fonctionnalités V2.0 pendant 6 mois. Restent autorisés : correctifs, exploitation, sécurité, mesures, adaptations iOS et langues V2.1. **Le gel n'est pas déclenché par B3.**
