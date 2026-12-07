# B3 — Matrices REC-01 à 30, MREC-01 à 18, portes U1–U6 et F1–F6

Version : branche `claude/trusting-pascal-eakqbf` (SHA en tête de l'onglet B3), base M1 `20f0600`. Date : 07/12/2026.
Statuts : **Réussi** (exécuté et conforme), **Échoué**, **Bloqué** (accès manquant), **Non testé**. « Réussi (auto) » couvre seulement ce que le test automatisé exerce : jamais la part humaine ni appareil.
Plateforme : W = Web (Chromium, conteneur, `dist/`), SQL = Postgres jetable avec les vraies migrations, A = Android Jest (logique et rendu, pas un appareil). Aucun appareil, aucun humain.
Les tests e2e cités font partie de la passe complète B3 (résultat dans le rapport, § 11).

## REC-01 à REC-30

| REC | Plateforme | État initial / étapes (résumé du scénario) | Preuve automatisée exécutée | Résultat observé | Statut auto | Humain / appareil |
|---|---|---|---|---|---|---|
| 01 | W, SQL | nouvel utilisateur → course simple → retrouver | `first-session-confirmation`, `activation`, `arrivee-b2`, `onboarding-resume`, `300_first_session_xp_coherence` | séance retrouvée, aucune cadence imposée ; XP profil = séance | Réussi (auto) | Non testé (U4 60 s) |
| 02 | W | utilisateur connecté, mise à jour | `authenticated-session-resume`, `onboarding-resume`, `pwa-update` | pas de tutoriel rejoué | Réussi (auto) | Bloqué (mise à jour Play) |
| 03 | W, A | ouvrir un sport puis sortir | `qg-resume`, `seance-b2`, Jest `discovery` | aucun faux brouillon | Réussi (auto) | Non testé |
| 04 | W | mesures, retour, fermer, relancer | `seance-b2`, `qg-context`, `session-local-date` | reprise exacte (date, sport, compte) | Réussi (auto) | Non testé |
| 05 | W, SQL | 8 disciplines, minimum et détails | `sport-measures`, `sport-contracts`, `300_first_session_xp_coherence` (natation, course, musculation, badminton) | invariant XP tenu | Réussi (auto) | Non testé |
| 06 | W | détails repliés puis enregistrer | `seance-b2`, `views-validation` | valeurs conservées | Réussi (auto) | Non testé |
| 07 | W | invalide replié, virgule, minuit, unité | `seance-b2`, `session-local-date`, `goals-validation` | corrigé sans perte | Réussi (auto) | Non testé |
| 08 | W | refaire séance et routine | `session-routine-isolation`, `seance-b2` | rien de copié par erreur | Réussi (auto) | Non testé |
| 09 | W | GPS autorisé, refusé, réautorisé… | `sortie-gps`, `gps-session`, `gps-engine` (simulés) | une séance confirmée | Réussi (auto, simulé) | **Bloqué** (GPS réel, écran verrouillé) |
| 10 | W | LIVE interrompu puis repris | `live-web`, `live-engine`, `one-aventure-live` | pas de double récompense | Réussi (auto) | Bloqué |
| 11 | W | GPX valide, illisible, trop gros, sans temps | `gpx-analysis`, `seance-b2` | explication, saisie conservée | Réussi (auto) | Non testé |
| 12 | W, SQL | manuel puis importé, réimport, réponse tardive | `session-match`, `confirm-once`, `queue-503-retry`, concurrence SQL, `discovery-import` | aucun doublon | Réussi (auto) | Non testé |
| 13 | SQL, A | Garmin / Santé Connect sans donnée, puis retrait | `garmin`, `300_garmin*`, `source-center`, concurrence Garmin/HC | connexion ≠ import | Réussi (auto) | **Bloqué** (Garmin et Santé Connect réels) |
| 14 | W, SQL | import d'historique interrompu | `history-migration` (5 000 lignes) | synthèse réussis / ignorés / erreurs | Réussi (auto) | Non testé |
| 15 | W | recherche et filtres, retour | `journal-calendar-filters`, `journal-long-duration` | position et filtres conservés | Réussi (auto) | Non testé |
| 16 | W, SQL | correction hors ligne, concurrence entre plateformes | `history-reconcile`, `sync-state` | conflit expliqué | Réussi (auto, une plateforme) | **Bloqué** (deux appareils) |
| 17 | W, SQL | archivage, restauration, exports | `300_export_complete`, `b2-journal-progres-compte` | périmètre clair | Réussi (auto) | Non testé |
| 18 | W | comparaison, record, objectif, semaine, vue | `comparables`, `records-detail-context`, `goals-context`, `week-plan`, `views-recovery-focus` | retour au même contexte | Réussi (auto) | Non testé |
| 19 | W, SQL | aventure inactive / démarrée, éligible ou non | `adventure-*`, `rpg-*`, `b2-aventure-…` | conditions et gains expliqués | Réussi (auto) | Non testé (compréhension novices) |
| 20 | W | carte, gardien, quêtes, sentiers, carnet, maîtrise | `adventure-guardian`, `adventure-quests`, `adventure-chronicles`, `profile-showcase` | profondeur accessible | Réussi (auto) | Non testé |
| 21 | W, SQL | invitation sociale avant connexion | `social-friends`, `duel-links`, `300_*social*` | pas d'envoi automatique | Réussi (auto) | Non testé |
| 22 | W, SQL | partager, audience, signaler, bloquer | `share-story`, `moment-share-session`, `admin-moderation` | droits lisibles | Réussi (auto) | Non testé |
| 23 | W, SQL | coach multi-sportifs et son journal | `coach-*` (9 e2e) + `300_coach_*` | identité active claire | Réussi (auto) | Non testé (rôle coach réel) |
| 24 | A | outils Web ouverts depuis Android | Jest `deep-links`, `deep-links-b2` | destinations exactes (code) | Réussi (auto, logique) | **Bloqué** (téléphone) |
| 25 | W, SQL | gratuit, TITAN+, Coach, Ultra, expiré | `coherence-offers`, `public-offer`, `300_comparisons`, `300_reports`, `300_coach_seats` | restrictions exactes | Réussi (auto) | Bloqué (Android publié) |
| 26 | W, SQL | achat / restauration en test | `play-billing*`, `play-reconcile`, `play-concurrency`, `twa-no-checkout` | annulation / attente / confirmation distinguées | Réussi (auto, simulé) | **Bloqué** (testeur Play) |
| 27 | W | déconnexion, changement de compte, envoi en attente | `signout-keeps-device-data`, `discovery-import`, `real-account` | aucune exposition croisée | Réussi (auto) | Non testé |
| 28 | W, SQL | réseau lent, hors ligne, double appui | `queue-503-retry`, `confirm-once`, `client-errors-local`, `300_first_session_xp_coherence` | pas de fausse confirmation | Réussi (auto) | Non testé |
| 29 | W | 320 px, zoom, clavier, mouvement réduit | `viewports`, `accessibility-axe`, `motion-setting`, captures B3 (0 débordement, 0 axe) | conforme sur le Web | Réussi (auto, Web) | **Bloqué** (Android petit écran, S23, TalkBack, grands textes) |
| 30 | W | mise à jour, ancienne URL, notification, absence | `deep-links-b2`, `seo-render`, `pwa-update`, `no-pressure-mechanics` | aucun outil perdu, pas de pénalité | Réussi (auto) | Bloqué (notification Android réelle) |

Variantes B1/B2 : cap facultatif passé ou choisi, puis modifiable (`onboarding-resume`, `arrivee-b2`) : Réussi (auto) sur le Web. Il est absent d'Android (R-20, ouvert). Action du jour / jalon / repos sans pénalité (`no-pressure-mechanics`, `qg-context`) : Réussi (auto). Signal de compréhension U4 (≥ 80 %) : **Non testé**. Rétention : non mesurable (non observée).

## MREC-01 à MREC-18 (M1, sur le SHA M1 + correctifs B3)

| MREC | Exigence (résumé) | Preuve B3 | Statut auto | Humain / appareil |
|---|---|---|---|---|
| 01 | compréhension à 5 s | `m1-conversion` (structure de la première vue) ; la compréhension n'est pas mesurable par machine | Partiel | Non testé |
| 02 | Android neuf : découverte ou alternative honnête | Jest `discovery` (A) | Réussi (logique) | Bloqué |
| 03 | aperçu clairement simulé | `m1-conversion` × 3 largeurs | Réussi (auto) | Non testé |
| 04 | non-RPG : valeur sportive d'abord | `m1-conversion` (couche fermée), `sport-first` | Réussi (auto) | Non testé |
| 05 | lien effort → progression sans faux gain | `m1-conversion`, `ascension-core` | Réussi (auto) | Non testé |
| 06 | personnaliser, modifier, réinitialiser sans compte | `onboarding-resume`, `arrivee-b2`, `m1-conversion` | Réussi (auto) | Non testé |
| 07 | refus libre, sans relance | `m1-conversion` | Réussi (auto) | Non testé |
| 08 | compte depuis une intention, aucune donnée fictive convertie | `m1-conversion` (bouchon d'inscription) ; **`discovery-import` (nouveau)** : rien de local n'est présenté comme confirmé | Réussi (auto) ; **MAQ-06** : intention perdue avec confirmation par e-mail | **Bloqué** (vrai Supabase de recette) |
| 09 | compte existant, OAuth annulé, e-mail expiré, réseau coupé | `smoke`, `activation`, `auth-google` | Réussi (auto) | Non testé |
| 10 | deux comptes, déconnexion, effacement, RLS | `discovery-import` (deux comptes), RLS SQL | Réussi (auto) ; MAQ-07 (appareil partagé) P2 ouvert | Non testé |
| 11 | campagne / Google / partage → bonne destination | `seo-crawl`, `seo-render`, Bouclier PASS | Partiel | Bloqué (navigateurs intégrés Instagram et TikTok) |
| 12 | première séance réelle après inscription, XP serveur, pas de doublon | **`300_first_session_xp_coherence`** + concurrence SQL | Réussi (auto) | Non testé |
| 13 | visiteur coach comprend les droits | `coherence-offers` ; MAQ-09 (P3) | Partiel | Non testé |
| 14 | refus / retrait du consentement | `ga4-consent`, `m1-conversion`, revue de code indépendante | Réussi (auto) | Non testé |
| 15 | réseau lent, appareil modeste, lecteur d'écran, grande police | axe, `viewports`, captures B3 | Partiel | Bloqué |
| 16 | prix, avis, urgence, dark patterns | relecture : aucun prix inventé (« Tarif affiché par Google Play »), aucune case pré-cochée | Réussi (revue) | Non testé |
| 17 | instrumentation sans fuite | `m1-conversion`, revue de code (événements fixes, aucune propriété) | Réussi (auto) | Non testé |
| 18 | ancien client, drapeau fermé, rollback, SEO | Bouclier PASS, aucun drapeau ni migration | Réussi (auto) | Non testé |

Aucune conversion n'est inventée ; la rétention J30 n'est pas exigée.

## Portes U1–U6

| Porte | Statut | Fait / manque |
|---|---|---|
| U1 Audit intégral et hiérarchie | **Partiel** | 18 pages × 2 états × 3 largeurs capturées sur le build ; registre de 269 fonctions (B2) revérifié pour les « À tester ». Manque : Android (aucune capture possible ici), rôles payants réels, test de trouvabilité humain. |
| U2 GPS et mouvement | **Bloqué** | Simulations Web et Jest seulement. Écran verrouillé, appel, mode avion, pause de 20 min et sortie longue demandent le S23. |
| U3 Design premium TITAN ONE | **Partiel** | Web : tokens (`css-tokens`), contraste, 0 débordement, revue visuelle (§ 5 bis du rapport). Android et jugement humain manquants. |
| U4 Expérience humaine | **Non testé** | Aucun participant. Protocole au § 9 du rapport. Aucune note de facilité publiée. |
| U5 Performance et accessibilité | **Partiel** | Web : recherche sur 10 000 séances (10 répétitions), chargement relatif, axe, clavier. S23, TalkBack, 200 % Android, batterie et mémoire : Bloqué. |
| U6 Non-régression et résultat final | **Partiel** | Suites complètes rejouées (Web, SQL, Android Jest, e2e) ; scorecard publiée. PR, build Android de recette et preview Web non produits (pas de SDK Android ; aucune PR demandée). |

## Portes F1–F6 (rappel phase A, rejouées en automatique)

| Porte | Statut B3 |
|---|---|
| F1 Inventaire et intégrité Git | Réussi : la branche B3 descend linéairement de M1 → B2 → B1 → A3 ; aucune suppression involontaire (diff B3 = ajouts + 1 ligne `data.js` + 1 meta). |
| F2 Base et sécurité | Réussi (auto) : réplique vide, toutes migrations, 163 fichiers SQL, portes préflight / postflight. Production en lecture seule : `submit_activity` fermée. |
| F3 Vérité sportive et GPS | Partiel : invariants séance / XP / import / correction et première séance natation PASSÉS ; GPS réel, Garmin réel et sortie ≥ 2 h Bloqués. |
| F4 Fonctionnement transversal | Réussi (auto) pour les parcours e2e ; achats testeur et publicités sur appareil Bloqués. |
| F5 Qualité d'exécution | Partiel : CI locale complète. S23, deux appareils, stockage faible et humains : Bloqués ou non testés. MAQ-01 corrigé. |
| F6 Handoff | Prêt pour C1 **en conception seulement** ; PAS prêt à publier ni à geler. |
