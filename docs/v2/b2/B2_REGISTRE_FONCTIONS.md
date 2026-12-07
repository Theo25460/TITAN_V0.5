# B2 — Registre fonctionnel de TITAN Ascent (SIM-01)

## 1. Méthode, sources, conventions

**Objet.** Une ligne par fonction visible de l'utilisateur, Web et Android, croisée avec les routes Web, les écrans Android, les liens profonds, les menus, les drapeaux, les rôles et les droits d'abonnement. Les écrans atteignables seulement par notification, profil, groupe, routine ou ancienne URL ont leur ligne.

**SHA de référence : `3e3bce8`.**
- HEAD a avancé pendant la rédaction (`0378b34` après les commits SIM-05, puis `6952854` après des commits B2 SIM-04), et l'arbre de travail porte des modifications non commitées d'autres agents.
- Fichiers qui diffèrent de la base : `js/app/seance.js`, `js/app/qg.js`, `js/app/pas.js`, `js/app/sortie.js`, `js/app/data.js`, `js/core/progress.js`, `js/core/sports.js`, `mobile/src/components/SportPicker.tsx`, `icons.generated.ts`, `mobile/src/core/index.ts`, les copies mobiles `core/web` (`manifest.json`, `sports.js`), `package.json`, `css/ascension-app.css`, et, modifiés pendant la rédaction : `mobile/src/navigation/linking.ts`, `mobile/src/navigation/href.ts`, `mobile/src/lib/liveCompanion.ts`, `mobile/src/screens/home/HomeScreen.tsx`, `mobile/src/screens/live/LiveSessionScreen.tsx`, `mobile/src/ads/useAds.ts`.
- Pour ces fichiers, **les numéros de ligne cités sont ceux de la base** (extraits par `git show 3e3bce8:<fichier>`, lecture seule). Tous les autres fichiers sont identiques à la base ; leurs lignes valent pour les deux.
- Ce qui n'existe qu'après la base (SIM-04 : pas en première vue au QG Web, sortie GPS remontée par `nextAction`, export GPX de la sortie Web, cas `/sortie` de `href.ts`, lien `titan://seance-live/<sport>`) **n'est pas décrit comme livré**.

**Méthode.**
1. Inventaire des routes Web : `netlify.toml` (seule configuration publiée), pages HTML (`data-territory`, modules chargés), navigation `js/app/shell-nav.js` et `js/app/shell.js`.
2. Inventaire Android : `mobile/src/navigation/RootNavigator.tsx`, `Tabs.tsx`, `types.ts`, `linking.ts`, `href.ts`, `lib/webHub.ts`, notifications (`lib/reminders.ts`, `lib/liveCompanion.ts`, `CapsuleScreen.tsx`), raccourcis (`mobile/plugins/with-app-shortcuts.js`), filtre d'intention (`mobile/app.config.ts`).
3. Drapeaux : chaque lecture `titanFlags.enabled(...)` (Web), `useServerFlag(...)` (Android, `data/flags.ts:10-20`, test `=== true`), contrôles serveur dans `supabase/migrations`.
4. Recoupement avec `docs/v2/V20_MATRICE_NON_REGRESSION.md`, `docs/v2/A3_BASELINE_UX_B1.md`, `docs/v2/b1/B1_MATRICE.md`, `docs/v2/b1/B1_DESIGN_NAVIGATION.md` (§3, §9).
5. Aucun rendu n'a été produit pour ce registre : aucune ligne n'est étiquetée « Observé ».

**Conventions de chemins.**
- Web : `js/app/x.js:N` est abrégé `x.js:N` ; `js/core/…` est écrit `core/…` ; pages racine `x.html`.
- Android : chemins relatifs à `mobile/src/` (par ex. `screens/session/RecordScreen.tsx:150`, abrégé `RecordScreen.tsx:150` quand le nom est unique). `RootNavigator.tsx` = `navigation/RootNavigator.tsx`.
- Écran Android : nom de route exact du `RootNavigator` (`SessionForm`, `GpsRecord`…) ou onglet de `Tabs.tsx` (`QG`, `Progress`, `Record`, `Adventure`, `Profile`).
- TF = répertoire « Toutes les fonctions » de l'architecture A (B1 §3 et §5).

**Statuts.**
| Statut | Règle appliquée |
|---|---|
| disponible | Atteignable sans drapeau ni droit particulier (compte connecté, parfois invité) sur au moins une plateforme. |
| conditionnelle | Dépend d'un drapeau **documenté ouvert** en production (`tools/visual/flags-production.json`, 17/11/2026, visiteur anonyme, non revérifié ; défaut du code = fermé), d'un rôle (coach, administrateur), d'un droit (TITAN+, Coach), d'une connexion tierce, d'une variable de build ou d'un état (séance en attente, compte invité). |
| expérimentale | Code livré mais derrière un drapeau **absent** de l'état de production documenté, donc fermé : un utilisateur réel ne la voit pas. Aucun drapeau n'est semé par les migrations (`supabase/migrations/20261020050000_feature_flags.sql`). |
| retirée | Ancienne URL redirigée, page supprimée, paiement désactivé. |

Quand les plateformes diffèrent, le statut retenu est le plus ouvert **réellement livré**, et l'écart est écrit dans la cellule.

**Étiquettes de preuve.**
- **Code** : constaté à la lecture du code à la SHA de référence.
- **Observé** : rendu vu à l'écran (aucune ligne ici).
- **À tester** : comportement d'exécution déduit du code, non vérifié (dépend du serveur, du système, d'un état de production ou d'assetlinks).

**Drapeaux documentés ouverts en production (17/11/2026).** `auth.google`, `screens.buddy`, `screens.clubs`, `screens.duels`, `screens.garmin`, `screens.routes`, `screens.intents`, `screens.ranking`, `screens.seasons`, `screens.factions`, `screens.pantheon`, `screens.worldgoal`, `screens.coachtools`, `screens.gpxterrain`, `screens.activityhub`, `screens.coachexport`, `screens.commonquest`, `screens.coachanalysis`, `screens.coachcalendar`, `screens.consultations`, `screens.coachworkspace`. Tous les autres (`screens.live`, `screens.gps`, `screens.friendlinks`, `screens.cordee*`, `screens.digest`, `screens.coach_*`, `screens.club_*`, `screens.garmin_dailies`, `ads.*`, `auth.anonymous`) sont **fermés**.

## 2. Tableau principal

| ID | Fonction | Tâche utilisateur | Route Web (chemin + module) | Écran Android | Point(s) d'entrée actuels | Rôle / droit / flag | Données conservées | Statut | Accès cible B2 | Preuve | Étiquette |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **Séance & catalogue** | | | | | | | | | | | |
| F-001 | Saisie manuelle d'une séance | Enregistrer une séance faite | `/training?mode=manual` — seance.js | `SessionForm` | Web : rail « Nouvelle séance » (shell-nav.js:13-17), sous-nav Séance › Enregistrer (shell.js:29-43), Journal › Ajouter (journal.js:307). Android : onglet `Record` › « À la main » | aucun flag ; connecté ou invité | table `training_logs` (js/training-store.js) ; brouillon local | disponible | Séance (onglet central) | seance.js:802, :1525 ; RecordScreen.tsx:61-62 ; RootNavigator.tsx:118 | Code |
| F-002 | Choix du sport par recherche | Trouver son sport | `/training` — seance.js (`#sport-q`) | `Record` (SportPicker) | champ de recherche en tête de Séance | aucun | — | disponible | Séance ; TF | seance.js:492 ; RecordScreen.tsx:139 | Code |
| F-003 | Sports les plus pratiqués | Reprendre son sport habituel en un geste | `/training` — seance.js | `Record` (accès rapide) | Séance, première vue | aucun | historique `training_logs` | disponible | Séance | seance.js:499 ; RecordScreen.tsx:101 | Code |
| F-004 | Catalogue par famille | Parcourir les sports | `/training` — seance.js | `Record` (familles) | Séance › « Par famille » | aucun | catalogue `js/core/sports.js` | disponible | Séance ; TF | seance.js:507 ; RecordScreen.tsx:139 | Code |
| F-005 | Ouverture directe d'un sport | Arriver sur la saisie d'un sport donné | `/training?sport=<id>` — seance.js | `SessionForm` (via `href.ts`) | QG Web chips (qg.js:294), Profil « mes sports » (profil.js:113), insights | aucun | — | disponible | Séance | seance.js:1539-1541 ; navigation/href.ts:12-14 | Code |
| F-006 | Exercices de musculation | Détailler séries et charges | `/training` — seance.js (`add-ex`) | `SessionForm` (`ExerciseEditor`) | formulaire de séance | aucun | `training_logs` (détail) | disponible | Séance | seance.js:612 ; screens/session/ExerciseEditor.tsx | Code |
| F-007 | Système de cotation (escalade) | Saisir une cotation de voie | `/training` — seance.js | `SessionForm` (`SportMetricsEditor`) | formulaire du sport concerné | aucun | `training_logs` | disponible | Séance | seance.js:700 ; screens/session/SportMetricsEditor.tsx | Code |
| F-008 | Sports favoris | Épingler ses sports | `/training` — seance.js (`favorite`) | `Sports` | Web : étoile du sport. Android : Profil › Sports (ProfileScreen.tsx:269) | aucun | profil (préférences) | disponible | Séance ; Profil › Réglages | seance.js:728 ; RootNavigator.tsx:143 | Code |
| F-009 | « Ta dernière fois » | Revoir sa dernière séance du sport | `/training` — seance.js | `SessionForm` | formulaire après choix du sport | aucun | `training_logs` | disponible | Séance | seance.js:748 | Code |
| F-010 | Chronomètre de séance | Chronométrer pendant la séance | `/training` — seance.js | `SessionForm` (minuteur de repos, `lib/restNotify.ts`) | formulaire | aucun | — | disponible | Séance | seance.js:785 ; lib/restNotify.ts | Code |
| F-011 | Ressenti | Noter l'effort perçu | `/training` — seance.js | `SessionForm` | formulaire | aucun | `training_logs` | disponible | Séance | seance.js:791 | Code |
| F-012 | Brouillon de séance | Retrouver une saisie interrompue | `/training` — seance.js | `Record` (brouillon) | reprise automatique | aucun | brouillon local (navigateur / téléphone) | disponible | Séance | seance.js:373 ; RecordScreen.tsx:76 | Code |
| F-013 | Refaire une séance | Dupliquer une séance passée | `/training` — seance.js (clé `titan_duplicate_session`) | `SessionForm` | Journal › « Refaire » (journal.js:549) ; Android `Record` › refaire (RecordScreen.tsx:103) | aucun | sessionStorage/localStorage `titan_duplicate_session` | disponible | Journal › séance › Refaire | seance.js:1530 ; journal.js:549 | Code |
| F-014 | Remplacement d'une séance | Corriger en réenregistrant | `/training` — seance.js (`replaces`) | `SessionEdit` | Journal › Corriger | aucun | `training_logs` | disponible | Journal › séance | seance.js:1537 ; journal.js:548 ; RootNavigator.tsx:122 | Code |
| F-015 | Routines de musculation | Enregistrer et recharger un modèle de séance | `/training` — seance.js (`load-routine`, `save-routine`) | — (absent d'Android) | Séance › routines | aucun | routines (seance.js:581) | disponible (Web seulement) | Séance | seance.js:505, :581, :1457-1458 ; aucune occurrence mobile | Code |
| F-016 | Résultat de séance | Voir XP, progrès et suite après enregistrement | `/training` (écran de fin) — seance.js | `SessionResult` | après Enregistrer | aucun | `training_logs`, progression | disponible | Séance › résultat | RootNavigator.tsx:119 ; SessionResultScreen.tsx:265-268 | Code |
| F-017 | Modification sous 24 h | Corriger juste après | — | `SessionResult` | écran de résultat | aucun | `training_logs` | disponible (Android) | Séance › résultat | SessionResultScreen.tsx:265-268 | Code |
| F-018 | Sauvegarde du compte invité | Garder ses séances d'invité | `/login?mode=signup` — auth.js | `SaveAccount` | Android : QG (HomeScreen.tsx:178), Profil (ProfileScreen.tsx:171), résultat (SessionResultScreen.tsx:463). Web : QG découverte (qg.js:298) | état : invité | `profiles`, séances locales migrées | conditionnelle (invité) | Accueil ; Profil | RootNavigator.tsx:135 ; auth.js:9 | Code |
| F-019 | Mode de saisie « hub » (lien `mode=hub`) | Ouvrir le hub d'import depuis un lien | `/training?mode=hub` — seance.js | — | WebHub Android « gpx » (webHub.ts:10) | `screens.activityhub` | — | conditionnelle | Séance › Autres façons | seance.js:1525-1526 (seuls `manual` et `import` lus) ; voir FF-02 | Code |
| **GPS / LIVE** | | | | | | | | | | | |
| F-020 | Sortie GPS (enregistrement) | Suivre une sortie en direct | `/sortie` — sortie.js | `GpsRecord` | Web : sous-nav Séance « Sortie GPS » (shell.js:41). Android : `Record` › « Suivre ma sortie en GPS » (RecordScreen.tsx:150) | Web : `screens.gps` (fermé). Android : aucun drapeau lu | Web : IndexedDB `titan_gps_web_v1`. Android : tâche `titan-gps-recording` (lib/gpsNative.ts:11) | disponible (Android) ; expérimentale (Web) | Séance › Sortie GPS ; dalle QG | sortie.js:26, :48, :338 ; RecordScreen.tsx:150 ; RootNavigator.tsx:115 | Code |
| F-021 | Choix du sport GPS | Choisir le sport de la sortie | `/sortie` — sortie.js | `GpsRecord` (`sport`) | Android : raccourci GPS calculé (RecordScreen.tsx:57) | idem F-020 | — | disponible (Android) ; expérimentale (Web) | Séance | types.ts:27 ; lib/gpsTrack.ts (`gpsShortcutSport`) | Code |
| F-022 | Démarrage, pause, reprise | Piloter la sortie | `/sortie` — sortie.js (`start`) | `GpsRecord` | écran de sortie | idem F-020 | IndexedDB / tâche native | disponible (Android) ; expérimentale (Web) | Séance › Sortie GPS | sortie.js:435 ; gpsNative.ts:29 | Code |
| F-023 | Écran verrouillé, service de premier plan | Continuer téléphone en poche | — (Web : verrou d'écran, sortie.js:275/378) | `GpsRecord` | automatique | idem | notification de service sans URL | disponible (Android) ; expérimentale (Web) | Séance › Sortie GPS | gpsNative.ts:36-41 ; sortie.js:275, :378 | Code |
| F-024 | Reprise d'une sortie interrompue | Retrouver une sortie après fermeture | `/sortie` — sortie.js | `GpsRecord` (owner actif) | Web : à l'ouverture de `/sortie`. Android : retour dans l'écran | idem | IndexedDB `titan_gps_web_v1` ; `getActiveOwner` | disponible (Android) ; expérimentale (Web) | Dalle « Revenir à la sortie » (QG, Séance) | sortie.js:388, :395-397 ; gpsNative.ts:24 ; FF-15 | Code |
| F-025 | Plan / objectif de sortie | Partir avec une distance ou un parcours | `/sortie` — sortie.js (plan) | `GpsRecord` (`GpsGoalBanner`) | avant départ | idem | — | disponible (Android) ; expérimentale (Web) | Séance › Sortie GPS | sortie.js:424, :878-882 ; GpsRecordScreen.tsx:8 | Code |
| F-026 | Suivi d'un parcours enregistré | Suivre un tracé | `/sortie` (route) — sortie.js, parcours.js (suivi) | `GpsRecord` (`follow`) | Parcours › Suivre | `screens.routes` + `screens.gps` (Web) | routes `titan_routes_v2` | disponible (Android) ; expérimentale (Web) | Séance › Mes parcours | sortie.js:135 ; parcours.js:728 ; types.ts:27 | Code |
| F-027 | Retour au départ | Rentrer par le même chemin | `/sortie` — sortie.js | `GpsRecord` (`backtrackOf`) | pendant la sortie | idem | — | disponible (Android) ; expérimentale (Web) | Séance › Sortie GPS | sortie.js:965, :995 ; GpsRecordScreen.tsx:26 | Code |
| F-028 | Fond de carte | Changer la carte | `/sortie` — sortie.js, sortie-map.js | `GpsRecord` (`loadBasemap`) | pendant la sortie | idem ; Web : `window.TITAN_MAP` | préférences GPS locales | disponible (Android) ; expérimentale (Web) | Séance › Sortie GPS | sortie.js:937-938 ; sortie-map.js:4 ; GpsRecordScreen.tsx:25 | Code |
| F-029 | Vues de tableau de bord GPS | Choisir les chiffres affichés | — | `GpsRecord` (`GPS_VIEWS`) | pendant la sortie | aucun | préférences GPS locales | disponible (Android) | Séance › Sortie GPS | GpsRecordScreen.tsx:25 | Code |
| F-030 | Bilan de sortie | Vérifier avant d'enregistrer | `/sortie` — sortie.js | `GpsRecord` → `SessionForm` (`draftFromRecording`) | fin de sortie | idem F-020 | `training_logs` | disponible (Android) ; expérimentale (Web) | Séance | sortie.js:602-621 ; GpsRecordScreen.tsx:23 | Code |
| F-031 | Garder la trace dans le journal | Conserver le tracé | `/sortie` — sortie.js | `SessionForm` | bilan | idem | `training_logs` | disponible (Android) ; expérimentale (Web) | Journal | sortie.js:627-628 | Code |
| F-032 | Mes parcours (bibliothèque) | Retrouver ses tracés | `/journal` (bibliothèque), `/sortie` — parcours.js | `Routes` | Web : Journal (journal.js:898). Android : Séance | `screens.routes` (ouvert) ; Web + `screens.gps` pour suivre | RPC `titan_routes_v2`, `titan_route_save_v2` | conditionnelle | Séance › Mes parcours ; TF | parcours.js:245-247 ; journal.js:305, :898 ; RootNavigator.tsx:111 | Code |
| F-033 | Détail d'un parcours | Voir un tracé, le renommer | parcours.js | `Route` | Mes parcours | `screens.routes` | `titan_route_get_v2`, `titan_route_rename_v1` | conditionnelle | Séance › Mes parcours | RootNavigator.tsx:112 | Code |
| F-034 | Import d'un parcours | Ajouter un tracé GPX | parcours.js (import) | `Routes` | Mes parcours | `screens.routes` | `titan_route_save_v2` | conditionnelle | Séance › Mes parcours | parcours.js:669 | Code |
| F-035 | Partage / copie de parcours | Donner un tracé | parcours.js (partage, copie) | — | Mes parcours | `screens.routes` | `titan_route_link_v1` | conditionnelle | Séance › Mes parcours | parcours.js:393, :777 | Code |
| F-036 | Comparaison sur parcours | Comparer ses passages | parcours.js | — | détail du parcours | `screens.routes` | `training_logs` | conditionnelle (Web) | Journal › séance | parcours.js:810, :895 | Code |
| F-037 | Planificateur d'itinéraire | Dessiner un parcours | parcours.js (plan), planifier.js | `RoutePlanner` | Mes parcours | `screens.routes` ; aucun fournisseur de routage configuré | `titan_route_save_v2` | conditionnelle | Séance › Mes parcours | parcours.js:670 ; planifier.js:2-4 ; RootNavigator.tsx:113 | Code |
| F-038 | Lieux et points d'intérêt | Enregistrer un point, voir les POI proches | lieux.js (monté dans sortie et parcours) | `Places` | Sortie / Mes parcours | pas de drapeau propre ; hérite de `screens.gps` / `screens.routes` | RPC `titan_places_v1`, `titan_place_save_v1` ; fonction `poi-nearby` | conditionnelle | Séance › Mes parcours et points | lieux.js:8, :316, :349 ; RootNavigator.tsx:114 | Code |
| F-039 | Relief d'un GPX | Voir le dénivelé d'un fichier | core/gpx-view.js | — | détail de séance avec trace | `screens.gpxterrain` (ouvert) | — | conditionnelle (Web) | Journal › séance | core/gpx-view.js:6 | Code |
| F-040 | Séance LIVE (RPG en direct) | Faire une séance accompagnée | `/seance-live` — live.js | `LiveSession` | Web : Séance (seance.js:343). Android : `Record` › live (RecordScreen.tsx:61) | `screens.live` (fermé) ; contrôlé serveur (live_rpg_v1.sql:95) | RPC `titan_live_settle_v1` ; clé `titan_live_settle_v1` | expérimentale | Séance › direct | live.js:14, :203 ; seance.js:340-343 ; data/live.ts:128 ; RootNavigator.tsx:116 | Code |
| F-041 | Intention et plan LIVE | Choisir un objectif avant de lancer | `/seance-live` — live.js | `LiveSession` | écran LIVE | `screens.live` | — | expérimentale | Séance › direct | live.js:272-281, :287 | Code |
| F-042 | Rapport de fin LIVE | Voir le butin et la progression | `/seance-live` — live.js | `LiveSession` | fin de LIVE | `screens.live` | `titan_live_settle_v1` | expérimentale | Séance › direct | live.js:375, :397-399 | Code |
| F-043 | Camp de base | Construire avec les gains LIVE | `/seance-live` (Camp) — live.js | `Camp` | Android : Aventure (AdventureScreen.tsx:135-136) | `screens.live` | RPC `titan_live_world_v1`, `titan_live_build_v1` ; clé `titan_live_world_v1` | expérimentale | Aventure › Camp | live.js:180, :423-437 ; RootNavigator.tsx:117 | Code |
| F-044 | Reprise d'un LIVE | Revenir dans un LIVE ouvert | `/seance-live` — live.js | `LiveSession` | Android : `Record` (RecordScreen.tsx:98) ; notification `titan://seance-live` | `screens.live` | — | expérimentale | Séance ; dalle QG | RecordScreen.tsx:98 ; lib/liveCompanion.ts:43 ; FF-01 | Code |
| F-045 | Sport passé à LIVE | Lancer un LIVE d'un sport donné | `/seance-live?sport=<id>` — live.js | `LiveSession` (`sport` requis) | Séance | `screens.live` | — | expérimentale | Séance › direct | live.js:513 ; types.ts:28 | Code |
| **Imports, sources & pas** | | | | | | | | | | | |
| F-046 | Hub d'import d'activité | Choisir comment ajouter une activité (GPX, Garmin, saisie) | `/training` — seance.js (`hubHtml`, `data-act="hub"`) | `Record` (« Autres façons ») | Séance ; Journal › Ajouter (journal.js:307) | `screens.activityhub` (ouvert) | — | conditionnelle | Séance › Autres façons | seance.js:34, :349-356, :366 ; RecordScreen.tsx:145-152 | Code |
| F-047 | Import d'un fichier GPX | Ajouter une séance depuis un GPX | `/training?mode=import` — seance.js | `SessionForm` (bouton d'import du sport) | Web : hub (seance.js:383), formulaire (:672), action hub (:1307-1310). Android : `Record` › « Importer un fichier GPX » (RecordScreen.tsx:151) | aucun sur la saisie ; le hub exige `screens.activityhub` | `training_logs` | disponible | Séance › Autres façons | seance.js:672, :1526 ; RecordScreen.tsx:151 | Code |
| F-048 | Export GPX d'une séance | Télécharger la trace d'une séance | `/journal` — seance.js (`download-gpx`) | — | détail de séance avec trace | aucun | — | disponible (Web) | Journal › séance | seance.js:1305 | Code |
| F-049 | Import d'historique (fichier) | Récupérer son historique d'une autre application | `/journal` — migration.js | `HistoryImport` | Web : Journal › « Importer un historique » (journal.js:330). Android : Profil / Sources | aucun | RPC `titan_import_batches_v1`, `titan_import_batch_v1` | disponible | Journal › Ajouter ; Profil › Données | journal.js:330 ; migration.js:177-252 ; RootNavigator.tsx:137 | Code |
| F-050 | Retrait d'un lot importé | Annuler un import | `/journal` — migration.js | `HistoryImport` | liste des lots | aucun | `titan_import_batch_withdraw_v1` | disponible | Profil › Données | migration.js:263, :274 | Code |
| F-051 | Séances en attente (file) | Valider ce qui attend d'être enregistré | `/journal#attente` — journal.js | `Pending` | Web : Journal (journal.js:339), Séance (seance.js:427). Android : badge de l'onglet `Progress` (Tabs.tsx:97), `Record` (RecordScreen.tsx:84), résultat (SessionResultScreen.tsx:465), détail (SessionDetailScreen.tsx:224) | état : file non vide | file locale + `training_logs` | conditionnelle (file non vide) | Journal (badge) | journal.js:339 ; href.ts:15-17 ; RootNavigator.tsx:123 | Code |
| F-052 | Doublons et rapprochements | Résoudre une séance importée en double | `/journal` — matches.js | `SessionDetail` (`MatchCard`) | Journal, détail de séance | aucun | RPC `titan_session_matches_v1`, `titan_resolve_session_match_v1` | disponible | Journal › séance | journal.js:599, :610 ; matches.js:30, :113 ; SessionDetailScreen.tsx:227 | Code |
| F-053 | Sources connectées (centre) | Voir et gérer ses sources | `/profile#sources-connectees`, `#sources` — profil.js | `Sources` | Web : Profil. Android : Profil (ProfileScreen.tsx:276), `Record` (RecordScreen.tsx:152) | aucun | RPC `titan_sources_v1`, `titan_source_center_v1` | disponible | Profil › Données | profil.js:355-366, :828 ; RootNavigator.tsx:146 | Code |
| F-054 | Consentement par source | Autoriser ou retirer une source | `/profile#sources` — profil.js | `Sources` | centre des sources | aucun | `titan_set_source_consent_v1`, `titan_archive_imported_v1` | disponible | Profil › Données | profil.js:244-245, :294, :357 | Code |
| F-055 | Connexion Garmin | Relier un compte Garmin | `/profile#sources` — profil.js ; retour `/auth/garmin/callback` (fonction Netlify) | `Garmin` | Web : Profil, hub Séance (seance.js:388). Android : Sources | `screens.garmin` (ouvert) ; compte non invité | `titan_garmin_status_v1` | conditionnelle | Profil › Données | profil.js:281, :287 ; netlify.toml:163 ; nativeConnections.ts:19 ; RootNavigator.tsx:149 | Code |
| F-056 | Données quotidiennes Garmin | Recevoir pas et activité du jour Garmin | `/profile` — profil.js | `Steps` / `Sources` | Profil | `screens.garmin_dailies` (fermé) | `titan_daily_activity_v1` | expérimentale | Accueil › Mes pas ; Profil › Données | profil.js:282 ; nativeConnections.ts:19 | Code |
| F-057 | Health Connect | Lire pas et séances de Santé Connect | — (Web : message « Aucun accès depuis ce navigateur ») | `HealthConnect` | Android : Sources, carte de détection au QG (HomeScreen.tsx:237) | permission Android | lecture locale ; `titan_daily_activity_v1` | disponible (Android) | Profil › Données | seance.js:387-389 ; RootNavigator.tsx:148 ; HomeScreen.tsx:237 | Code |
| F-058 | Mes pas du jour | Voir ses pas et son objectif | `/aujourdhui` (repli « Autour de ta pratique ») et `/stats` — pas.js | `Steps` | Web : QG, rangée repliée (qg.js:384-391, :405). Android : Progrès › LINKS (ProgressScreen.tsx:56-63) | aucun drapeau ; source requise | clé `titan_daily_activity_v1` ; RPC `titan_daily_activity_v1` | disponible | Accueil (première vue) › Mes pas | pas.js:2, :56 ; qg.js:384-405 ; RootNavigator.tsx:147 | Code |
| F-059 | Objectif de pas | Fixer un objectif quotidien | `/aujourdhui`, `/stats` — pas.js | `Steps` | carte des pas | aucun | stockage local (pas.js:146) | disponible | Accueil › Mes pas | pas.js:146 | Code |
| F-060 | Pas vers Sentiers | Faire avancer l'Aventure avec ses pas | `/adventure#sentiers` — pas.js (lien), aventure.js | `Sentiers` | carte des pas | aucun | `titan_daily_activity_v1` | disponible | Aventure › Sentiers | pas.js:106 ; linking.ts:34-35 | Code |
| F-061 | Carrière (activité quotidienne) | Voir son activité sur la durée | `/carriere` — carriere.js | `Career` | sous-nav Progrès ; Android Progrès LINKS | aucun | `titan_daily_activity_v1` | disponible | Journal › Progrès › Carrière | carriere.js:32 ; netlify.toml:210 ; RootNavigator.tsx:126 | Code |
| F-062 | Import des séances d'invité | Rapatrier ses séances locales après inscription | `/aujourdhui` — qg.js (`import-guest`) | — | QG après connexion | état : séances locales d'invité | `training_logs` | conditionnelle (état) | Accueil | qg.js:477, :553 | Code |
| F-063 | Rapprochement du cache | Corriger un écart local/serveur | — (automatique) — js/state.js | — | automatique | aucun | `titan_submit_cache_reconciliation` | disponible | — (invisible sauf message) | js/state.js:303 | Code |
| **Journal & exports** | | | | | | | | | | | |
| F-064 | Journal des séances | Retrouver ses séances | `/journal` — journal.js | `Journal` | Web : sous-nav Progrès (shell.js:29-43), QG « Journal » (qg.js:216). Android : Progrès LINKS, QG (HomeScreen.tsx:263), Profil (ProfileScreen.tsx:268), raccourci `titan://journal` | aucun | `training_logs` ; préférences `titan_journal_prefs_v3` | disponible | Journal (onglet 2) | journal.js:18 ; netlify.toml:476 ; RootNavigator.tsx:124 | Code |
| F-065 | Filtre par famille et recherche | Filtrer le journal | `/journal?q=` — journal.js | `Journal` | barre du journal | aucun | `titan_journal_prefs_v3` | disponible | Journal | journal.js:133, :1005-1011 | Code |
| F-066 | Détail d'une séance | Ouvrir une séance | `/journal?session=<id>` — journal.js | `SessionDetail` | Journal ; QG Android (HomeScreen.tsx:266) | aucun | `training_logs` | disponible | Journal › séance | journal.js:1005-1011 ; RootNavigator.tsx:120 | Code |
| F-067 | Découpages GPS (splits) | Lire ses temps par kilomètre | `/journal` — journal.js | `SessionDetail` | détail de séance GPS | aucun | `training_logs` | disponible | Journal › séance | journal.js:451 | Code |
| F-068 | Séances comparables | Comparer à une séance semblable | `/journal` — journal.js | `SessionDetail` | détail | aucun | `training_logs` | disponible | Journal › séance | journal.js:493 | Code |
| F-069 | Correction d'une séance | Modifier une séance | `/journal` — journal.js (Corriger), sessions.js | `SessionEdit` | détail (SessionDetailScreen.tsx:217) | aucun | RPC `titan_update_training_session` ; historique `titan_session_changes_v1` | disponible | Journal › séance | journal.js:548, :573 ; sessions.js:133 ; RootNavigator.tsx:122 | Code |
| F-070 | Archiver / restaurer | Masquer une séance sans la perdre | `/journal?archives=1` — journal.js | `SessionDetail` | détail | aucun | `training_logs` | disponible | Journal › séance | journal.js:550, :1005-1011 | Code |
| F-071 | Export CSV du journal | Sortir ses séances | `/journal` — journal.js (Export CSV) | — (WebHub « export » → `/profile`) | barre du journal | aucun | — | disponible (Web) | Journal ; Profil › Données | journal.js:329, :943 | Code |
| F-072 | Story de séance (9:16) | Partager une image de sa séance | `/journal`, `/training` — story.js | `ShareStory` | détail de séance (SessionDetailScreen.tsx:215), journal (journal.js:547) | aucun | image locale | disponible | Journal › séance › Partager | story.js:269 ; RootNavigator.tsx:121 | Code |
| F-073 | Partage en Moment | Publier sa séance au cercle | share.js, moment.js | `ShareStory` / Communauté | détail de séance | aucun | RPC `titan_moment_share` | disponible | Journal › Partager en Moment | share.js:43, :102 ; moment.js:279, :365 | Code |
| F-074 | Retour du coach sur une séance | Lire l'avis de son coach | `/coaching` — coaching.js | `SessionDetail` (`CoachFeedback`) | détail de séance | `screens.coach_feedback` (fermé) ; contrôlé serveur | `titan_coach_feedback_v1` | expérimentale | Journal › séance | SessionDetailScreen.tsx:212 ; CoachFeedback.tsx:22 ; coaching.js:622 | Code |
| F-075 | Parcours d'une séance | Ouvrir le tracé lié à une séance | parcours.js | `Route` | détail (SessionDetailScreen.tsx:232) | `screens.routes` | `titan_route_get_v2` | conditionnelle | Journal › séance | SessionDetailScreen.tsx:232 | Code |
| **Progrès, records, objectifs, planning** | | | | | | | | | | | |
| F-076 | Semaine | Voir sa semaine d'entraînement | `/stats` — semaine.js | `Progress` (segment Semaine) | Web : onglet Progrès (shell-nav.js:13-17). Android : onglet `Progress`, raccourci `titan://progres` | aucun | `training_logs` | disponible | Journal › Progrès › Semaine | netlify.toml:454 ; ProgressScreen.tsx:132, :186-196 | Code |
| F-077 | Bilan du mois | Revoir le mois écoulé | `/stats?mois=1` — semaine.js | — | QG Web (qg.js:282) | aucun | `training_logs` | disponible (Web) | Journal › Progrès | semaine.js:18 ; qg.js:282 | Code |
| F-078 | Tendances | Suivre ses tendances | — | `Progress` (segment Tendances) | onglet Progrès | aucun | `training_logs` | disponible (Android) | Journal › Progrès | ProgressScreen.tsx:186-196 | Code |
| F-079 | Maîtrise par sport | Voir son niveau par discipline | `/profile#maitrise` — profil.js | `Progress` (segment Maîtrise) | Web : Profil ; ancienne `/disciplines`. Android : Progrès | aucun | progression | disponible | Journal › Progrès ; Profil | profil.js:105 ; ProgressScreen.tsx:186-196 | Code |
| F-080 | Analyse par discipline | Comprendre un sport en détail | `/stats` — discipline-analysis-view.js | `Progress` (`DisciplineAnalysis`) | Progrès | aucun | `training_logs` | disponible | Journal › Progrès | ProgressScreen.tsx:230 ; js/app/discipline-analysis-view.js | Code |
| F-081 | Analyses et comparaisons de périodes | Comparer deux périodes | `/stats#analyses` — analyses.js | — (WebHub « stats » → `/stats`) | Progrès Web | droit TITAN+ vérifié côté serveur (À tester) | RPC `titan_compare_periods` | conditionnelle | Journal › Progrès | analyses.js:95, :187 ; stats.html:34 ; webHub.ts:8 | À tester |
| F-082 | Bilans de pratique | Lire un bilan rédigé | `/stats#bilans` — rapports.js | — | Progrès Web | droit TITAN+ côté serveur (À tester) | `titan_practice_report` | conditionnelle | Journal › Progrès | rapports.js:79, :154 ; stats.html:35 | À tester |
| F-083 | Vues | Choisir des vues de données | `/stats#vues` — vues.js | — | Progrès Web | droit TITAN+ (À tester) | préférences | conditionnelle | Journal › Progrès | vues.js:112, :211 ; stats.html:36 | À tester |
| F-084 | Records | Voir ses records | `/records` — records.js | `Records` | sous-nav Progrès ; Android : Progrès LINKS, Profil (ProfileScreen.tsx:237, :271) | aucun | `training_logs` | disponible | Journal › Progrès › Records | netlify.toml:221 ; RootNavigator.tsx:125 | Code |
| F-085 | Records d'un sport | Ouvrir les records filtrés | `/records?sport=<id>` — records.js | `Records` | ancienne `/sport_details` (netlify.toml:116) ; communauté (communaute.js:428) | aucun | — | disponible | Journal › Progrès › Records | records.js:278 | Code |
| F-086 | Objectifs par sport | Fixer et suivre un objectif | `/objectifs` — objectifs.js | `Goals` | sous-nav Progrès ; QG Web (qg.js:245, :248) ; Android : Progrès LINKS, `titan://objectifs` | aucun | table `sport_goals` ; RPC `titan_goals_v1` | disponible | Journal › Progrès › Objectifs | netlify.toml:199 ; linking.ts:17-31 ; RootNavigator.tsx:127 | Code |
| F-087 | « Mes objectifs » depuis le Profil Android | Ouvrir ses objectifs depuis le Profil | — | `Progress` (`tab:"goals"` ignoré) | Profil (ProfileScreen.tsx:270) | aucun | — | disponible (mal routée) | Journal › Progrès › Objectifs | ProfileScreen.tsx:270 ; ProgressScreen.tsx:132 ; FF-04 | Code |
| F-088 | Prévoir sa semaine | Planifier ses séances | `/prevoir` — prevoir.js, week-plan-view.js | `Plan` (`WeekPlan`) | Web : sous-nav Séance « Prévoir », QG (qg.js:307), Profil préférences. Android : Progrès LINKS, `titan://plan` | aucun | plan local / profil | disponible | Séance › Prévoir | netlify.toml:140 ; PlanScreen.tsx:131 ; RootNavigator.tsx:128 | Code |
| F-089 | Revue de semaine | Faire le point sur sa semaine | `/prevoir` — week-review-view.js | `Plan` (Review) | Prévoir | aucun | — | disponible | Séance › Prévoir | PlanScreen.tsx:139 | Code |
| F-090 | Bloc d'entraînement | Construire un bloc | `/prevoir#blocs` — training-block-view.js | `Plan` (Block) | Prévoir | aucun | — | disponible | Séance › Prévoir | training-block-view.js:120 ; PlanScreen.tsx:152 | Code |
| F-091 | Scénarios de bloc | Comparer des scénarios | `/prevoir#scenarios` — block-scenario-view.js | `Plan` (Scenario) | Prévoir | aucun | — | disponible | Séance › Prévoir | block-scenario-view.js:111 ; PlanScreen.tsx:165 | Code |
| F-092 | Programme (grille de la semaine) | Voir la grille par sport et par jour | `/aujourdhui`, `/profile` — program.js | `QG` (ProgramGrid) | QG, Profil | aucun | `training_logs` | disponible | Accueil ; Journal › Progrès | js/app/program.js:1-5 | Code |
| F-093 | Cadence hebdomadaire | Tenir et valider son rythme de la semaine | `/aujourdhui` — qg.js (« Cette semaine ») | `QG` / `Events` | QG | aucun | RPC `titan_cadence_week_status_v1`, `titan_cadence_week_claim_v1` | disponible | Accueil | qg.js:108-109, :548 ; api.ts:373 | Code |
| F-094 | Quêtes périodiques | Réussir les quêtes de la semaine/du mois | `/stats`, `/adventure` — quetes-periodiques.js | `Events` | Progrès Web, Aventure | aucun | `titan_periodic_quests_v1`, `titan_periodic_quest_claim_v1` | disponible | Aventure › Quêtes | quetes-periodiques.js:42, :69, :109 ; api.ts:360-370 | Code |
| F-095 | Repères (insights) | Recevoir une observation utile | `/aujourdhui` — qg.js, core/progress.js | `QG` (Repère) | QG | aucun | `training_logs` | disponible | Accueil | qg.js:227-235, :455 ; HomeScreen.tsx:276-278 ; FF-10 | Code |
| F-096 | Action dominante du QG | Savoir quoi faire maintenant | `/aujourdhui` — qg.js, core/progress.js (`nextAction`) | `QG` | QG, première vue | aucun | — | disponible | Accueil | core/progress.js:634 (base) ; HomeScreen.tsx:174 ; FF-15 | Code |
| F-097 | Rétrospective | Revoir une période passée | — | `Retro` | QG (HomeScreen.tsx:180, :186) ; `titan://retro` | aucun | `training_logs` | disponible (Android) | Journal › Progrès | RootNavigator.tsx:134 ; linking.ts:17-31 | Code |
| F-098 | Huit dernières semaines | Voir sa régularité récente | — | `QG` | QG (HomeScreen.tsx:250) | aucun | `training_logs` | disponible (Android) | Accueil | HomeScreen.tsx:250 | Code |
| F-099 | Jalons et souvenirs | Revivre un jalon | — | `QG` (Milestone, Memory) | QG | aucun | `training_logs` | disponible (Android) | Accueil | HomeScreen.tsx:245-246 | Code |
| F-100 | « Depuis » (SinceCard) | Voir le temps depuis la dernière séance | — | `QG` | QG (HomeScreen.tsx:226) | aucun | — | disponible (Android) | Accueil | HomeScreen.tsx:226 | Code |
| F-101 | Capsules temporelles | Écrire à son futur soi | — | `Capsules` | Profil (ProfileScreen.tsx:273), QG (HomeScreen.tsx:238), notification `titan://capsules` | aucun | RPC `titan_capsules_v1`, `titan_capsule_create_v1`, `titan_capsule_open_v1` | disponible (Android) | Profil ; Accueil | RootNavigator.tsx:136 ; CapsuleScreen.tsx:38 | Code |
| F-102 | Rituel du dimanche | Préparer la semaine suivante | — | `QG` (`SundayRitualCard`) | QG (HomeScreen.tsx:239) | aucun | — | disponible (Android) | Accueil | components/HabitCards.tsx ; HomeScreen.tsx:239 | Code |
| F-103 | « Juste 10 minutes » | Lancer une séance courte préremplie | — | `SessionForm` | carte d'habitude (HabitCards.tsx:52) | aucun | — | disponible (Android) | Accueil ; Séance | HabitCards.tsx:52 ; SessionFormScreen.tsx:122 | Code |
| F-104 | Mon créneau et énergie du jour | Se fixer un créneau, dire son énergie | — | `QG` (`HabitStrip`, `EnergyCheckIn`) | QG | aucun | local | disponible (Android) | Accueil | HomeScreen.tsx:14 ; HabitCards.tsx:2 | Code |
| F-105 | Bande du jour | Voir la journée en un coup d'œil | — | `QG` (TodayStrip) | QG (HomeScreen.tsx:294) | aucun | — | disponible (Android) | Accueil | HomeScreen.tsx:294 | Code |
| F-106 | Portes du QG | Aller vers Communauté et Prévoir | `/aujourdhui` — qg.js | `QG` (Progress, World, Events, Community) | QG | aucun | — | disponible | Accueil | qg.js:306-307 ; HomeScreen.tsx:209-221 | Code |
| F-107 | Repli « Autour de ta pratique » | Ouvrir les rangées secondaires du QG | `/aujourdhui` — qg.js | — | QG | aucun | clé `titan_qg_open_v1` | disponible (Web) | Accueil | qg.js:384-393, :405 | Code |
| **Aventure / RPG** | | | | | | | | | | | |
| F-108 | Aventure (vue d'ensemble) | Voir son monde et son chapitre | `/adventure` — aventure.js | `Adventure` (onglet) | Web : onglet Aventure (shell-nav.js:13-17). Android : onglet, raccourci `titan://aventure`, QG (HomeScreen.tsx:210) | accès par monde calculé (core/adventure-access.js:13) ; invité en « Découverte » | RPC `titan_adventure_snapshot` (renaissance-engine.js:306) | disponible | Aventure (onglet 4) | aventure.js:26-34, :68, :100 ; netlify.toml:465 ; Tabs.tsx:99 | Code |
| F-109 | Choix du monde | Ouvrir un monde précis | `/adventure?world=<id>` — aventure.js | `World` (`id`) | liste des mondes ; liens `href.ts` | accès par monde | — | disponible | Aventure | aventure.js:32, :503 ; types.ts:48 ; href.ts:26-29 | Code |
| F-110 | Chapitre et mission | Avancer dans le chapitre | `/adventure#chapitre` — aventure.js | `World` | Aventure | accès par monde | RPC `titan_chapters_v1`, `titan_chapter_start_v1`, `titan_chapter_close_v1` (Android) | disponible | Aventure | aventure.js:140-161 ; data/api.ts | Code |
| F-111 | Quêtes d'aventure | Suivre ses quêtes | `/adventure#quetes`, `#quete-<id>` — aventure.js | `World` | Aventure | accès par monde | `titan_adventure_quests_v1`, `titan_adventure_quest_action_v1` | disponible | Aventure › Quêtes | aventure.js:26-29 | Code |
| F-112 | Sentiers | Progresser par la marche et les pas | `/adventure#sentiers` — aventure.js | `Sentiers` | Aventure ; `titan://sentiers` ; carte des pas | aucun | `titan_daily_activity_v1` | disponible | Aventure › Sentiers | aventure.js:26 ; linking.ts:34-35 ; RootNavigator.tsx:130 | Code |
| F-113 | Carnet | Relire indices, chroniques et parties | `/adventure#carnet` (et `#indices`, `#chroniques`, `#partie-*`) — aventure.js | `World` (`focus`) | Aventure | accès par monde | — | disponible | Aventure › Carnet | aventure.js:26-29, :266 ; types.ts:48 | Code |
| F-114 | Indices | Résoudre les énigmes du monde | `/adventure#indices` — aventure-indices.js | `World` (`focus:"indices"`) | Carnet | accès par monde | — | disponible | Aventure › Carnet | types.ts:48 ; js/app/aventure-indices.js | Code |
| F-115 | Chroniques | Lire et choisir dans les chroniques | `/adventure#chroniques` — aventure-chroniques.js | `World` (`focus:"chroniques"`) | Carnet | accès par monde | `titan_adventure_chronicles_v1`, `titan_adventure_chronicle_action_v1` | disponible | Aventure › Carnet | types.ts:48 ; js/app/aventure-chroniques.js | Code |
| F-116 | Retour et conséquences | Voir l'effet de ses séances sur le monde | `/adventure` — aventure-retour.js (aussi `/seance-live`) | `World` (`focus:"retour"`) ; `SessionResult` (SessionResultScreen.tsx:415) | après séance | accès par monde | `titan_adventure_consequences_v1` | disponible | Aventure | types.ts:48 ; href.ts:26-29 | Code |
| F-117 | Campagne | Suivre la campagne du monde | `/adventure` — aventure-rpg.js | `World` | Aventure | accès par monde | `titan_adventure_campaign_snapshot_v1`, `titan_adventure_campaign_action_v1` | disponible | Aventure | aventure-rpg.js:36 | Code |
| F-118 | Gardien | Affronter le gardien du chapitre | `/adventure` — aventure-rpg.js | `World` | Aventure | accès par monde | `titan_adventure_guardian_snapshot_v1`, `titan_adventure_guardian_action_v1` | disponible | Aventure | aventure-rpg.js:43 ; aventure.js:140 | Code |
| F-119 | Branche | Choisir une branche du récit | `/adventure` — aventure-rpg.js | `World` | Aventure | accès par monde | `titan_adventure_branch_snapshot_v1`, `titan_adventure_branch_action_v1` | disponible | Aventure | aventure-rpg.js:50 | Code |
| F-120 | Chemins et rencontres | Choisir un chemin, vivre une rencontre | `/adventure` — aventure-rpg.js | `World` | Aventure | accès par monde | `titan_adventure_rpg_snapshot_v1`, `titan_adventure_rpg_action_v1` | disponible | Aventure | aventure-rpg.js:167, :187 | Code |
| F-121 | Pistes et souvenirs | Voir les pistes et souvenirs du monde | `/adventure` — aventure.js | `World` | Aventure | accès par monde | — | disponible | Aventure | aventure.js:208, :221 | Code |
| F-122 | Épreuve | Relever une épreuve | `/adventure` — aventure.js | `World` | Aventure | accès par monde | — | disponible | Aventure | aventure.js:252 | Code |
| F-123 | Parcours du joueur (journey) | Voir son chemin parcouru | `/adventure`, `/profile` — journey.js | `Adventure` | Aventure, Profil | aucun | `titan_journey_snapshot_v1`, `titan_journey_sync_v1` | disponible | Aventure ; Profil | journey.js:66, :140 | Code |
| **Collection / Atelier** | | | | | | | | | | | |
| F-124 | Atelier | Dépenser ses crédits, personnaliser | `/boutique` — atelier.js | `Atelier` | Web : navigation secondaire (shell-nav.js:19-24). Android : Profil (ProfileScreen.tsx:252, :263, :315), `titan://atelier`, `href.ts` `/boutique` | aucun | RPC `titan_atelier` (atelier.js:116) | disponible | Page Atelier (QG « Autour de ta pratique », Profil, rail) ; TF | netlify.toml:487 ; RootNavigator.tsx:131 | Code |
| F-125 | Aperçu d'un objet | Essayer avant d'acheter | `/boutique` — atelier.js (`preview`) | `Atelier` | Atelier | aucun | — | disponible | Atelier | atelier.js:340-341 | Code |
| F-126 | Réserve | Voir les objets disponibles | `/boutique` — atelier.js | `Atelier` | Atelier | aucun | `titan_atelier` | disponible | Atelier | atelier.js:363 | Code |
| F-127 | À venir | Voir les prochaines sorties | `/boutique#a-venir` — atelier.js | `Atelier` | Atelier | aucun | — | disponible | Atelier | atelier.js:390 | Code |
| F-128 | Tenue (porter un objet) | Changer son apparence | `/boutique#tenue` — atelier.js (`wear`) | `Atelier` | Atelier | aucun | `titan_atelier` ; `profiles` | disponible | Atelier | atelier.js:326, :399 | Code |
| F-129 | Achat en crédits | Acheter un objet | `/boutique` — atelier.js (`buy`) | `Atelier` | Atelier | solde suffisant | `titan_atelier` ; `shop_history` | disponible | Atelier | atelier.js:328 | Code |
| F-130 | Collection | Voir ce qu'on a obtenu | `/boutique#collection` — atelier.js ; `/profile#collection` — profil.js | `Atelier` | Atelier, Profil ; ancienne `/trophies` | aucun | `user_achievements` | disponible | Atelier ; Profil | atelier.js:452 ; profil.js:455 ; netlify.toml:44 | Code |
| F-131 | Mérite | Voir ce qui se gagne par l'effort | `/boutique#merite` — atelier.js | `Atelier` | Atelier | aucun | — | disponible | Atelier | atelier.js:498 | Code |
| F-132 | Présentation TITAN+ | Découvrir l'offre payante | `/boutique#plus` — atelier.js ; page publique `/titan-plus` | `TitanPlus` | Atelier ; Android Profil (ProfileScreen.tsx:277) ; anciennes `/tarifs` | aucun pour lire | — | disponible | Atelier ; Profil › Abonnement | atelier.js:508-513, :891 ; netlify.toml:768-780 ; RootNavigator.tsx:155 | Code |
| F-133 | Essai d'un monde | Essayer un monde avant de l'avoir | `/boutique` — atelier.js (`trial-world`) | `Atelier` | Atelier | aucun | `titan_atelier` | disponible | Atelier ; Aventure | atelier.js:656 | Code |
| F-134 | Achat TITAN+ par Google Play dans la TWA | Payer TITAN+ depuis l'application Web empaquetée | `/boutique#plus` — atelier.js (`playBilling`) | — | Atelier, en TWA seulement | `TITAN_PLAY_BILLING.enabled=false` (js/config.js:64-66) ET détection TWA (shell.js:12-22) | — | expérimentale (interrupteur fermé) | Atelier | atelier.js:518, :758 ; js/config.js:64-66 | Code |
| F-135 | Abonnement natif Android (TITAN+, Coach, Coach Ultra) | Souscrire depuis l'application | — | `TitanPlus` | Profil (ProfileScreen.tsx:277) | variable de build `EXPO_PUBLIC_TITAN_BILLING` (valeur des builds publiés non vérifiée) | Google Play Billing ; produits `titan_plus`, `coach` (5 places), `coach_pro` (15 places) | conditionnelle (build) | Profil › Abonnement | lib/playBilling.ts:8, :21-24 ; TitanPlusScreen.tsx:166, :201 | À tester |
| F-136 | Personnage | Voir son personnage et ses attributs | `/profile#personnage` — profil.js | `Profile` | Profil ; ancienne `/personnage` | aucun | `profiles` | disponible | Profil › Moi | profil.js:474, :478 ; netlify.toml:32 | Code |
| **Communauté** | | | | | | | | | | | |
| F-137 | Communauté (accueil) | Retrouver son cercle | `/social` — communaute.js | `Community` | Web : navigation secondaire (shell-nav.js:19-24), QG (qg.js:306). Android : QG (HomeScreen.tsx:221), Profil (ProfileScreen.tsx:272), `titan://communaute`, liens `https://titan-app.fr/social` | aucun | RPC `titan_social_overview` | disponible | Communauté (onglet 5, badge) | communaute.js:233 ; netlify.toml:631 ; RootNavigator.tsx:132 ; CommunityScreen.tsx:133-136 | Code |
| F-138 | Ajouter un ami par code | Inviter un proche | `/social` — communaute.js | `Community` (Amis) | Amis | aucun | `titan_social_request` ; code `titan_assign_friend_code` (js/state.js:1535) | disponible | Communauté › Amis | communaute.js:156, :458 | Code |
| F-139 | Répondre à une demande d'ami | Accepter ou refuser | `/social` — communaute.js | `Community` | Amis | aucun | `titan_social_respond` | disponible | Communauté › À traiter | communaute.js:411, :852-853 | Code |
| F-140 | Lien d'ami personnel | Partager un lien qui ajoute en ami | `/social?ami=<code>` — communaute.js | `Community` (`ami`, FriendLinkCard) | lien reçu ; Amis | `screens.friendlinks` (fermé) ; contrôlé serveur | `titan_friend_link_create_v1`, `titan_friend_link_preview_v1`, `titan_friend_link_accept_v1` | expérimentale | Communauté › Amis | communaute.js:30-34, :45, :455, :480 ; CommunityScreen.tsx:62, :359 | Code |
| F-141 | Retirer un ami, annuler une demande | Gérer son cercle | `/social` — communaute.js | `Community` | Amis | aucun | `titan_social_remove` | disponible | Communauté › Amis | communaute.js:461, :753 | Code |
| F-142 | Bloquer / débloquer | Se protéger d'un utilisateur | `/social` — communaute.js | `Community` / `Privacy` | Amis, liste des blocages | aucun | `titan_block_user`, `titan_unblock_user`, `titan_blocks_v1` | disponible | Communauté › Confidentialité | communaute.js:463, :493-508, :746 | Code |
| F-143 | Rapport d'erreur à l'assistance (Communauté) | Signaler une panne de la Communauté | `/social` — communaute.js (`data-support-report`), support-report.js | — | bouton affiché en état d'erreur | interrupteur de page `data-support-enabled="false"` (social.html:22) : rapport inactif | — | expérimentale (interrupteur fermé) | Profil › Aide | communaute.js:844-845 ; support-report.js:8 | Code |
| F-144 | Moments | Voir et encourager les séances du cercle | `/social#moments` — communaute.js | `Community` (Moments) | Communauté | aucun | `titan_moment_cheer`, `titan_moment_delete` | disponible | Communauté › Moments | communaute.js:426, :866-875 ; CommunityScreen.tsx:133-136 | Code |
| F-145 | Fil et cercle au QG | Voir son cercle sans quitter le QG | — | `QG` (Circle, FriendsFeed) | QG (HomeScreen.tsx:243-244) | aucun | `titan_social_overview` | disponible (Android) | Accueil | HomeScreen.tsx:243-244 | Code |
| F-146 | Défis entre amis | Lancer et relever un défi | `/social#defis` — communaute.js | `Community` (Défis) | Communauté | aucun | `titan_challenge_create`, `titan_challenge_respond` | disponible | Communauté › En cours | communaute.js:522, :806, :887 ; CommunityScreen.tsx:308-316 | Code |
| F-147 | Défi ouvert | Proposer un défi à tout le cercle | `/social` — communaute.js | `Community` (`challengeOpenCreate`) | Défis | aucun drapeau | `titan_challenge_open_create_v1` | disponible | Communauté › En cours | communaute.js:804-808 ; CommunityScreen.tsx:372 | Code |
| F-148 | Défi par lien (réception) | Accepter un défi reçu par lien | `/defi?t=<jeton>` — defi.js | `Community` (`defi`) | lien reçu (filtre d'intention `/defi`) | connexion requise (defi.js:33) | `titan_challenge_link_preview_v1`, `titan_challenge_link_accept_v1` | disponible | Communauté › À traiter | defi.js:16, :33, :91 ; netlify.toml:243 ; linking.ts:41-42 | Code |
| F-149 | Défis par lien (création, suivi) | Créer un lien de défi et suivre ses résultats | `/social` — duels.js | `Community` (« Inviter par lien », sans drapeau) | Défis | Web : `screens.duels` (ouvert). Android : aucun drapeau | `titan_challenge_link_create_v1`, `titan_challenge_links_v1` | disponible (Android, sans drapeau) ; conditionnelle (Web) | Communauté › En cours | duels.js:8, :49, :110-114 ; CommunityScreen.tsx:313-316 ; FF-05 | Code |
| F-150 | Créer ou rejoindre une guilde | Faire partie d'une équipe | `/social?guilde=<code>` — communaute.js | `Community` (Guilde, `guilde`) | Guilde | aucun | `titan_create_guild`, `titan_join_guild`, `titan_get_my_guild` | disponible | Communauté › En cours | communaute.js:30-34, :156, :904-905 | Code |
| F-151 | Quitter une guilde | Partir d'une équipe | `/social` — communaute.js | `Community` | Guilde | aucun | `titan_leave_guild` | disponible | Communauté › En cours | communaute.js:569, :889 | Code |
| F-152 | Messages et objectif de guilde | Écrire à la guilde, fixer l'objectif | `/social` — communaute.js | `Community` | Guilde | rôle dans la guilde pour l'objectif (À tester) | `titan_send_guild_message`, `titan_guild_set_effort_target` | disponible | Communauté › En cours | communaute.js:906, :910 | Code |
| F-153 | Invitation reçue | Accepter une invitation | `/social?invitation=<id>` — communaute.js | `Community` (`invitation`) | lien reçu | aucun | `titan_social_respond` | disponible | Communauté › À traiter | communaute.js:30-34, :476 ; types.ts:51 | Code |
| F-154 | Expédition | Rejoindre une expédition collective | `/social` — communaute.js | `Community` | Communauté | aucun | `titan_expedition_join` ; titres `titan_expedition_titles` | disponible | Communauté › En cours | communaute.js:397, :851 ; CommunityScreen.tsx:270 | Code |
| F-155 | TITAN Duo (binôme) | S'engager à deux sur la semaine | `/aujourdhui`, `/social` — binome.js | `QG` / `Community` (DuoCard) | QG « Autour de ta pratique », Communauté | `screens.buddy` (ouvert) | `titan_buddy_v1`, `titan_buddy_invite_v1`, `titan_buddy_respond_v1`, `titan_buddy_nudge_v1`, `titan_buddy_end_v1` | conditionnelle | Communauté › En cours | binome.js:5, :162, :174 ; qg.js:384-391 ; api.ts:318 | Code |
| F-156 | Grande Cordée | Monter une cordée collective | `/social#cordee` — cordee.js | `Community` (CordeePanel) | Communauté | `screens.cordee` (fermé) ; contrôlé serveur | `titan_cordees_v1`, `titan_cordee_create_v1` | expérimentale | Communauté › En cours | cordee.js:9, :287, :440 ; CordeePanel.tsx:39 | Code |
| F-157 | Relais de cordée | Passer le relais | `/social#cordee` — cordee.js | — | Cordée | `screens.cordee` côté client ; `screens.cordee_relay` contrôlé serveur seulement (fermé) | `titan_cordee_relay_v1`, `titan_cordee_relay_turn_v1` | expérimentale | Communauté › En cours | cordee.js:324, :398 ; migration cordee_relay.sql:106, :171 | Code |
| F-158 | Suite de cordée | Prolonger une cordée terminée | `/social#cordee` — cordee.js | `Community` (CordeePanel) | Cordée | `screens.cordee_suite` (fermé) | `titan_cordee_suite_v1` | expérimentale | Communauté › En cours | cordee.js:10, :364 ; CordeePanel.tsx:264 | Code |
| F-159 | « Depuis ta dernière visite » (digest) | Rattraper ce qui s'est passé | `/social` — retour.js | `Community` (CircleDigestCard) | Communauté | `screens.digest` (fermé) | `titan_social_digest_v1` | expérimentale | Communauté (en tête) | retour.js:8, :41 ; CircleDigestCard.tsx:18 | Code |
| F-160 | Rendez-vous du jour (intentions) | Dire quand on s'entraîne | `/aujourdhui` — rendez-vous.js | `QG` (IntentCard) | QG « Autour de ta pratique » ; QG Android (HomeScreen.tsx:242) | Web : `screens.intents` (ouvert). Android : aucun drapeau | `titan_intents_v1` | disponible (Android, sans drapeau) ; conditionnelle (Web) | Accueil | rendez-vous.js:10, :54, :131 ; CommunityCards.tsx:92-98 ; FF-05 | Code |
| F-161 | Classement entre amis | Se comparer au cercle | `/aujourdhui` — classement.js | `Community` (RankingPanel) | QG Web replié ; Communauté Android | Web : `screens.ranking` (ouvert). Android : aucun drapeau | `titan_ranking_v1`, `titan_ranking_set_v1` | disponible (Android, sans drapeau) ; conditionnelle (Web) | Accueil (repli) | classement.js:8, :41, :63 ; CommunityPanels.tsx:51-54 ; FF-05 | Code |
| F-162 | Clubs (découvrir, rejoindre) | Trouver un club | `/social#clubs` — clubs.js | `Community` (ClubsPanel) | Communauté | Web : `screens.clubs` (ouvert). Android : aucun drapeau | `titan_club_discover_v1`, `titan_club_my_v1`, `titan_club_join_v1` | disponible (Android, sans drapeau) ; conditionnelle (Web) | Communauté › Explorer | clubs.js:9, :91, :430 ; CommunityPanels.tsx:357-360 | Code |
| F-163 | Semaine du club | Voir l'effort du club | `/social#clubs` — clubs.js | `Community` (ClubWeek) | Clubs | idem F-162 | `titan_club_week_v1` | conditionnelle | Communauté › En cours | clubs.js:97 ; CommunityPanels.tsx:84 | Code |
| F-164 | Saison du club | Suivre la saison | `/social#clubs` — clubs.js | `Community` | Clubs | `screens.club_season` (fermé) ; contrôlé serveur | `titan_club_season_v1`, `titan_club_season_act_v1` | expérimentale | Communauté › En cours | clubs.js:10, :102, :443 ; CommunityPanels.tsx:110 | Code |
| F-165 | Rencontre entre clubs | Défier un autre club | `/social#clubs` — clubs.js | `Community` | Clubs | `screens.club_match` (fermé) ; `screens.club_match_versus` serveur seulement | `titan_club_match_v1`, `titan_club_match_preview_v1`, `titan_club_match_act_v1` | expérimentale | Communauté › En cours | clubs.js:12, :108, :268, :461 ; CommunityPanels.tsx:184 ; club_match.sql:424, :490 | Code |
| F-166 | Agenda du club et invitation à un rendez-vous | Proposer un rendez-vous de club | `/social?rdv=<code>` (lien produit : `/social.html?rdv=`) — clubs.js | `Community` (agenda ; paramètre `rdv` non géré) | Clubs ; lien reçu | `screens.club_agenda` (fermé) ; contrôlé serveur | `titan_club_agenda_v1`, `titan_club_agenda_invite_v1`, `titan_club_agenda_act_v1` | expérimentale | Communauté › En cours | clubs.js:14, :114, :345, :453, :589-595 ; core/club-agenda.js:311 ; CommunityPanels.tsx:310 ; FF-07 | Code |
| F-167 | Créer un club, annonce, signalement de club | Animer ou signaler un club | `/social#clubs` — clubs.js | — (non relevé en natif) | Clubs | `screens.clubs` | RPC clubs (`titan_club_*`) | conditionnelle (Web) | Communauté › Explorer | clubs.js:435, :473, :557 | Code |
| F-168 | Quête commune | Participer à une quête de toute la communauté | `/aujourdhui` — quete-commune.js | `Events` | QG Web replié ; Android Événements | Web : `screens.commonquest` (ouvert). Android : aucun drapeau | `titan_common_quest_v1`, `titan_common_quest_join_v1` | disponible (Android, sans drapeau) ; conditionnelle (Web) | Accueil (repli) | quete-commune.js:9, :50, :73 ; api.ts:360-370 ; FF-05 | Code |
| F-169 | Saison | Rejoindre la saison en cours | `/aujourdhui` — saison.js | `Events` | QG Web replié ; Android Événements | Web : `screens.seasons` (ouvert). Android : aucun drapeau | `titan_season_v1`, `titan_season_join_v1` | disponible (Android, sans drapeau) ; conditionnelle (Web) | Accueil (repli) | saison.js:9, :51, :73 ; api.ts:360-370 | Code |
| F-170 | Objectif mondial | Contribuer à l'objectif collectif | `/aujourdhui` — objectif-mondial.js | `Events` | QG Web replié ; Android Événements | Web : `screens.worldgoal` (ouvert). Android : aucun drapeau | `titan_world_goal_v1`, `titan_world_goal_join_v1` | disponible (Android, sans drapeau) ; conditionnelle (Web) | Accueil (repli) | objectif-mondial.js:9, :50, :73 ; api.ts:360-370 | Code |
| F-171 | Événements (écran Android) | Voir quêtes, saison, objectif mondial, cadence, titres | — | `Events` | QG (HomeScreen.tsx:219-220) ; `titan://evenements` | aucun drapeau | `fetchEvents` (api.ts:360-370) | disponible (Android) | Communauté › En cours ; Accueil | RootNavigator.tsx:133 ; linking.ts:17-31 | Code |
| F-172 | Factions | Choisir une faction | `/social` (« Plus loin ») — factions.js, communaute-extras.js | — (absent) | Communauté Web | `screens.factions` (ouvert) | `titan_faction_v1`, `titan_faction_choose_v1` | conditionnelle (Web seulement) | Communauté › Explorer | factions.js:9, :50, :66 ; communaute-extras.js:7 ; FF-06 | Code |
| F-173 | Panthéon | Voir et choisir ses figures du Panthéon | `/social` — pantheon.js | — (absent) | Communauté Web | `screens.pantheon` (ouvert) | `titan_pantheon_v1`, `titan_pantheon_set_v1` | conditionnelle (Web seulement) | Communauté › Explorer | pantheon.js:9, :46, :62 ; FF-06 | Code |
| F-174 | Consultations (votes, feuille de route) | Voter et suivre la feuille de route | `/social` — consultations.js | — (absent) | Communauté Web | `screens.consultations` (ouvert) | `titan_polls_v1`, `titan_roadmap_v1` | conditionnelle (Web seulement) | Communauté › Explorer | consultations.js:9, :53, :133-137 ; FF-06 | Code |
| F-175 | Ancres de la Communauté Web | Arriver directement sur une section | `/social#<ancre>` — communaute.js (`ANCHORS`) | — | liens internes | selon la section | — | disponible (Web) | Communauté | communaute.js:266-273, :679-685, :927 | Code |
| **Coaching** | | | | | | | | | | | |
| F-176 | Espace coaching (côté sportif) | Gérer ses partages avec un coach | `/coaching` — coaching.js (mode « Je suis sportif ») | `WebHub` → navigateur (porte « coaching ») | Web : navigation secondaire (shell-nav.js:19-24). Android : Profil › WebHub (ProfileScreen.tsx:280) | connecté | RPC `titan_coach_portal`, `titan_coach_*` | disponible (Web) | Communauté › Amis › Mes suivis ; `/coaching` conservé | coaching.js:1036 ; netlify.toml:254 ; webHub.ts:9 | Code |
| F-177 | Rejoindre un coach par code ou lien | Accepter l'invitation d'un coach | `/coaching` (jeton) — coaching.js | — (absent en natif) | lien d'invitation | connecté | aperçu et acceptation (`preview`, `accept`) | disponible (Web) | Communauté › Mes suivis | coaching.js:308-317, :1176 ; FF-09 | Code |
| F-178 | Périmètre du partage | Choisir ce que voit le coach | `/coaching` — coaching.js (`scope`) | — | Mes partages | connecté | RPC `…scope` (coaching.js:1196) | disponible (Web) | Communauté › Mes suivis | coaching.js:300, :1196 | Code |
| F-179 | « Voir exactement ce qu'il voit » | Vérifier l'aperçu côté coach | `/coaching` — coaching.js (`snapshot`) | — | Mes partages | connecté | `…snapshot` | disponible (Web) | Communauté › Mes suivis | coaching.js:154, :462-475 | Code |
| F-180 | Arrêter un partage (révocation) | Retirer l'accès d'un coach | `/coaching` — coaching.js (`revoke`) | `Privacy` → navigateur `https://titan-app.fr/coaching` | Android : Confidentialité (PrivacyScreen.tsx:66) | connecté | `…revoke` | disponible (Web) | Communauté › Mes suivis ; Profil › Confidentialité | coaching.js:1198-1205 ; PrivacyScreen.tsx:66 ; FF-09 | Code |
| F-181 | Mes suivis de coaching (Android) | Voir ses coachs | — | `Community` (CoachFollows, lecture seule) | Communauté (CommunityScreen.tsx:164) | connecté | lecture des suivis | disponible (Android, lecture seule) | Communauté › Amis › Mes suivis | CoachFollows.tsx:18-53 | Code |
| F-182 | Propositions du coach (côté sportif) | Accepter ou refuser un changement proposé | `/coaching` — coaching.js (`answer_change`) | `Community` (CoachProposals) | Mes suivis | `screens.coach_followup` (fermé) ; contrôlé serveur | `titan_coach_followup_v1` | expérimentale | Communauté › À traiter | coaching.js:489, :600-616 ; CoachProposals.tsx:28 | Code |
| F-183 | Revue hebdomadaire du coach | Recevoir la revue de sa semaine | `/coaching` — coaching.js | — | coaching | `screens.coach_review` (fermé) ; contrôlé serveur | `titan_coach_review_v1` | expérimentale | Communauté › Mes suivis | coaching.js:765, :780, :810 | Code |
| F-184 | Programmes du coach | Suivre un programme reçu | `/coaching` — coach-programs.js | `Community` (CoachPrograms) | Mes suivis | `screens.coach_programs` (fermé) ; contrôlé serveur | `titan_coach_program_v1` | expérimentale | Communauté › Mes suivis ; Séance › Prévoir | coaching.js:1097 ; CoachPrograms.tsx:25 | Code |
| F-185 | Bilans de cycle | Lire le bilan d'un cycle | `/coaching` — coach-cycle.js | `Community` (CoachCycles) | Mes suivis | `screens.coach_cycle_report` (fermé) ; contrôlé serveur | `titan_coach_cycle_v1` | expérimentale | Communauté › Mes suivis | coaching.js:1109 ; CoachCycles.tsx:28 | Code |
| F-186 | Check-in au coach | Envoyer son état du jour | `/coaching` — coach-tools.js | — | coaching | `screens.coachtools` (ouvert) | `titan_coach_checkin_v`, `titan_coach_checkin_share_v` | conditionnelle (Web) | Communauté › Mes suivis | coach-tools.js:82 ; coaching.js:1088 | Code |
| F-187 | Messages coach et sportif | Échanger avec son coach | `/coaching` — coach-tools.js | — | coaching | `screens.coachtools` (ouvert) | `titan_coach_messages_v`, `titan_coach_message_send_v`, `titan_coach_messages_read_v` | conditionnelle (Web) | Communauté › Mes suivis ; Coach | coach-tools.js:37 | Code |
| F-188 | Signaler un message de coaching | Alerter sur un message | `/coaching` — coach-tools.js | — | message | `screens.coachtools` | `titan_coach_message_report_v` | conditionnelle (Web) | Communauté › Mes suivis | coach-tools.js:37 | Code |
| F-189 | Mode « J'accompagne » et offre Coach | Passer côté coach, voir son offre | `/coaching` — coaching.js | `TitanPlus` (achat Coach, Coach Ultra) | onglet de mode de `/coaching` | droit Coach (5 places) ou Coach Ultra (15 places), vérifié serveur | abonnement | conditionnelle (droit) | Commutateur Coach (si droit) | coaching.js:1036, :1040-1045 ; playBilling.ts:21-24 | Code |
| F-190 | Inviter un sportif | Envoyer une invitation de suivi | `/coaching` — coaching.js (`invite`, `cancel_invite`) | — | côté coach | droit Coach | `…invite`, `…cancel_invite` | conditionnelle (droit) | Coach › Sportifs | coaching.js:332, :1175, :1214 | Code |
| F-191 | Espace de travail coach (file à décider) | Traiter les décisions du jour | `/coaching` — coaching.js | — | côté coach | droit Coach + `screens.coachworkspace` (ouvert) | `…queue` | conditionnelle | Coach › À décider | coaching.js:404-406, :495-533, :1050-1051 | Code |
| F-192 | Dossier d'un sportif | Voir le détail d'un sportif suivi | `/coaching` — coaching.js | — | file, liste | droit Coach | `…detail` | conditionnelle (droit) | Coach › Sportifs | coaching.js:555-569 | Code |
| F-193 | Proposer un changement à un sportif | Ajuster une séance du sportif | `/coaching` — coaching.js (`prepare`, `send`, `discard`) | — | dossier | droit Coach + `screens.coach_followup` (fermé) | `titan_coach_followup_v1` | expérimentale | Coach › proposer (aperçu avant envoi) | coaching.js:489, :864-918 | Code |
| F-194 | Retour du coach (côté coach) | Écrire un retour sur une séance | `/coaching` — coaching.js (`compose`, `give`) | — | dossier | droit Coach + `screens.coach_feedback` (fermé) | `titan_coach_feedback_v1` | expérimentale | Coach › Sportifs | coaching.js:622, :645, :730-748 | Code |
| F-195 | Calendrier coach | Voir les sportifs sur un calendrier | `/coaching` — coaching.js | — | côté coach | droit Coach + `screens.coachcalendar` (ouvert) | — | conditionnelle | Coach | coaching.js:412-416 | Code |
| F-196 | Export coach | Exporter les données suivies | `/coaching` — coaching.js | — | côté coach | droit Coach + `screens.coachexport` (ouvert) | — | conditionnelle | Coach | coaching.js:424-453 | Code |
| F-197 | Bilan des données (analyse) | Analyser un sportif | `/coaching` — coaching.js | — | dossier | droit Coach + `screens.coachanalysis` (ouvert) | — | conditionnelle | Coach › Sportifs | coaching.js:952-963 | Code |
| F-198 | Modèles de messages | Réutiliser un message | `/coaching` — coach-tools.js | — | côté coach | droit Coach + `screens.coachtools` (ouvert) | `titan_coach_templates_v`, `titan_coach_template_save_v`, `titan_coach_template_delete_v` | conditionnelle | Coach | coach-tools.js:48, :85 | Code |
| F-199 | Groupes de sportifs | Suivre un groupe | `/coaching` — coach-groups.js | — | côté coach | droit Coach + `screens.coach_groups` et `screens.coach_programs` (fermés) | `titan_coach_group_v`, `titan_coach_program_v1` | expérimentale | Coach | coaching.js:1125 ; coach-groups.js:145 | Code |
| F-200 | Séances proposées et partagées | Assigner une séance | `/coaching` — coaching.js (`assign`, `assignment_status`) | — | côté coach | droit Coach | `…assign`, `…assignments` | conditionnelle (droit) | Coach | coaching.js:190, :361, :377, :1067 | Code |
| **Profil, compte, confidentialité, abonnements** | | | | | | | | | | | |
| F-201 | Profil | Voir son identité sportive | `/profile` — profil.js | `Profile` (onglet) | Web : onglet Profil, avatar (shell-nav.js:105, :118). Android : onglet | connecté ou invité | `profiles` | disponible | Avatar (persistant) | profil.js:64 ; netlify.toml:620 ; Tabs.tsx:100 | Code |
| F-202 | Titre affiché | Choisir son titre | `/profile` — profil.js | `Profile` | Profil | aucun | `titan_set_displayed_title`, `titan_displayed_title` | disponible | Profil › Moi | profil.js:153, :683 | Code |
| F-203 | Vitrine | Mettre en avant ses objets | `/profile` — profil.js | `Profile` | Profil | aucun | `titan_set_showcase_v1`, `titan_showcase_v1` | disponible | Profil › Moi | profil.js:184-190, :690 | Code |
| F-204 | Mes sports | Voir et ouvrir ses sports | `/profile` — profil.js | `Sports` | Profil (ProfileScreen.tsx:269) | aucun | profil | disponible | Profil › Moi | profil.js:79, :113 ; RootNavigator.tsx:143 | Code |
| F-205 | ADN sportif | Voir son profil de pratique | `/profile#adn` — profil.js | — | Profil | aucun | `training_logs` | disponible (Web) | Profil › Moi | profil.js:127-129 | Code |
| F-206 | Identité | Modifier pseudo et avatar | `/profile#identite` — profil.js | `Account` | Profil | aucun | `profiles` ; `titan_save_profile_state` | disponible | Profil › Compte | profil.js:514-515 | Code |
| F-207 | Cadence préférée | Régler son rythme visé | `/profile#cadence` — profil.js | — | Profil | aucun | profil | disponible (Web) | Profil › Réglages | profil.js:528 | Code |
| F-208 | Confidentialité et mesure d'audience | Régler ce qui est visible, refuser la mesure | `/profile#reglages` — profil.js | `Privacy` | Profil ; Communauté (communaute.js:439) | aucun | profil ; `analytics_events` | disponible | Profil › Confidentialité | profil.js:536-539 ; RootNavigator.tsx:141 ; ProfileScreen.tsx:279 | Code |
| F-209 | Fiche publique (réglages) | Publier une carte de sportif | `/profile#public` — profil.js, card.js | `PublicCard` | Profil (ProfileScreen.tsx:264) | aucun | `titan_public_card_save`, `titan_public_card_settings` | disponible | Profil › Moi | profil.js:553-585 ; card.js:61, :290 ; RootNavigator.tsx:138 | Code |
| F-210 | Fiche publique d'un sportif | Voir la carte publique d'un autre | `/u/<slug>` → `athlete.html` — athlete.js | — | lien partagé | aucun (public) | `titan_public_card`, `titan_public_card_title`, `titan_public_card_showcase` | disponible (Web) | inchangé | netlify.toml:170 ; athlete.js:16, :81-115 | Code |
| F-211 | Compte | Gérer e-mail, mot de passe, session | `/profile#compte` — profil.js | `Account` | Profil (ProfileScreen.tsx:278, :316) | connecté | `profiles` | disponible | Profil › Compte | profil.js:760 ; RootNavigator.tsx:140 | Code |
| F-212 | Export de ses données (JSON, CSV) | Récupérer toutes ses données | `/profile#compte` — profil.js | `WebHub` « export » → `/profile` | Profil | connecté | RPC `export_own_data` | disponible (Web) | Profil › Données | profil.js:768-769, :886 ; webHub.ts:11 ; FF-11 | Code |
| F-213 | Suppression du compte | Supprimer son compte | `/profile#compte` — profil.js ; page `/supprimer-mon-compte` | `DeleteAccount` | Web : Compte. Android : Compte (AccountScreen.tsx:111) | connecté ; avertissement si TITAN+ actif | RPC `delete_own_account` | disponible | Profil › Compte | profil.js:776, :936-944, :986 ; netlify.toml:564 ; RootNavigator.tsx:156 | Code |
| F-214 | Recours et vérification | Contester une décision, répondre à une vérification | `/recours`, `/recours#verification` — recours.js | — (absent d'Android) | Profil (profil.js:763) ; alerte du shell | connecté | `titan_my_review_state_v1`, `titan_my_appeals_v1`, `titan_appeal_submit_v1`, `titan_my_verification_requests_v1`, `titan_verification_answer_v1` | disponible (Web seulement) | Profil › Compte | recours.js:82, :125-197 ; netlify.toml:232 ; FF-08 | Code |
| F-215 | Alerte de vérification en attente | Être prévenu d'une demande | toutes pages connectées — shell.js | — | bandeau du shell | connecté | `titan_my_verification_requests_v1` | conditionnelle (demande ouverte) | Bandeau global | shell.js:315-358 | Code |
| F-216 | Préférences | Régler l'application, vider le cache | `/profile#preferences` — profil.js | `Settings` | Profil (ProfileScreen.tsx:284) | aucun | stockage local | disponible | Profil › Réglages | profil.js:781-786 ; RootNavigator.tsx:139 | Code |
| F-217 | Déconnexion | Quitter sa session | `/profile` — profil.js | `Account` | Profil | connecté | session | disponible | Profil › Compte | profil.js:831 | Code |
| F-218 | Animations réduites | Réduire les mouvements | menu « Plus » — shell.js | `Settings` (non relevé) | Web : menu Plus (téléphone) | aucun | clé `titan_motion_v1` | disponible (Web) | Profil › Réglages | shell.js:299-304 | Code |
| F-219 | Notifications et rappels | Choisir ses rappels | — | `Notifications` | Profil (ProfileScreen.tsx:283) | permission Android | rappels locaux (lib/reminders.ts) | disponible (Android) | Profil › Réglages | RootNavigator.tsx:142 ; reminders.ts:108-135 | Code |
| F-220 | Connexion par e-mail | Se connecter | `/login` — auth.js | `Login` | Web : `/login`. Android : `Welcome` | aucun | session Supabase | disponible | — (hors navigation) | netlify.toml:609 ; RootNavigator.tsx:93 | Code |
| F-221 | Inscription | Créer un compte | `/login?mode=signup` — auth.js | `Signup` | Web : QG découverte (qg.js:298). Android : `Welcome` | aucun | `profiles` | disponible | — | auth.js:9 ; RootNavigator.tsx:94 ; SignupScreen.tsx:97-101 | Code |
| F-222 | Connexion Google | Se connecter avec Google | `/login` — auth.js | `Login` (`GoogleButton`) ; retour `titan://auth-callback` | page de connexion | Web : `auth.google` (ouvert). Android : `EXPO_PUBLIC_TITAN_GOOGLE==="1"` (build) | session | conditionnelle | — | auth.js:13, :260 ; lib/googleAuth.ts:11-12 ; LoginScreen.tsx:64 | Code |
| F-223 | Mot de passe oublié et nouveau mot de passe | Récupérer son accès | `/login` (oubli) — auth.js ; `/update-password` — update-password.js | `Forgot` | lien de la connexion ; e-mail | aucun | session | disponible | — | auth.js:60 ; update-password.js:110 ; netlify.toml:642 ; RootNavigator.tsx:95 | Code |
| F-224 | Mode invité (Web) | Essayer sans compte | `/login` (invité) — auth.js | — | page de connexion | aucun | séances locales | disponible (Web) | — | auth.js:65, :265 | Code |
| F-225 | Découverte anonyme (Android) | Essayer l'application sans compte | — | `Welcome` | écran d'accueil | `auth.anonymous` (fermé) | — | expérimentale | — | WelcomeScreen.tsx:28-34, :77 ; api.ts:39 | Code |
| F-226 | Premier lancement (onboarding) | Choisir ses sports et son objectif | `/onboarding` (`?again`) — onboarding.js | `Onboarding` | après inscription | connecté | profil | disponible | — | onboarding.js:24, :263 ; netlify.toml:498 ; RootNavigator.tsx:109 | Code |
| F-227 | Achat TITAN+ sur le Web (Paddle) | Payer sur le site | `/boutique#plus`, `/titan-plus` — atelier.js | — | Atelier | `TITAN_PAYMENTS.webCheckout=false` (décision du 21/10, Paddle désactivé) | — | retirée | — | js/config.js:59 ; atelier.js:518 | Code |
| F-228 | Visite guidée | Découvrir l'application | — | `Tour` (déconnecté et connecté), `Guide` | Android : premier lancement, QG (TourCard, HomeScreen.tsx:273) | aucun | — | disponible (Android) | Profil › Aide | RootNavigator.tsx:91, :150-151 | Code |
| F-229 | Synchronisation et hors ligne | Savoir si tout est envoyé | toutes pages — shell.js (`computeSync`) | badge et file (`Pending`) | barre du shell | aucun | file locale | disponible | Barre du haut | shell.js:101-108 | Code |
| **Aide, assistance, légal, administration** | | | | | | | | | | | |
| F-230 | Centre d'aide | Trouver une réponse | `/service` — service.html, assistance.js | `Help` (lien `https://titan-app.fr/service`) | Web : navigation secondaire « Aide » (shell-nav.js:19-24), Profil préférences (profil.js:781-786). Android : Profil (ProfileScreen.tsx:285) | aucun | — | disponible | Profil › Aide ; pied du rail | netlify.toml:443 ; HelpScreen.tsx:43 | Code |
| F-231 | Formulaire d'assistance en ligne | Écrire à l'assistance depuis le site | `/service#help-form` — assistance.js | — | Centre d'aide | interrupteur `data-support-enabled="false"` (service.html) : formulaire non monté | — | expérimentale (interrupteur fermé) | Profil › Aide | assistance.js:5 | Code |
| F-232 | Contact par e-mail (Android) | Écrire à l'assistance | — | `Help` (`mailto:`) | Profil › Aide | aucun | — | disponible (Android) | Profil › Aide | HelpScreen.tsx:20, :27-29 | Code |
| F-233 | Retour d'expérience | Donner son avis | — | `Feedback` (e-mail) | Aide | aucun | — | disponible (Android) | Profil › Aide | RootNavigator.tsx:152 ; FeedbackScreen.tsx:30 | Code |
| F-234 | Pages légales (Web) | Lire CGU, confidentialité, mentions, centre de confiance | `/legal_hub`, `/legal_cgu`, `/legal_privacy`, `/legal_mentions` | — | menu « Plus » (shell.js:302), Profil (profil.js:785), pied des pages publiques | aucun | — | disponible | Profil › Aide › Légal | netlify.toml:531, :542, :575, :586 | Code |
| F-235 | Pages légales (Android) | Lire les textes légaux | → navigateur | `Legal` | Profil (ProfileScreen.tsx:286) | aucun | — | disponible | Profil › Aide › Légal | LegalScreen.tsx:18-21 ; RootNavigator.tsx:153 | Code |
| F-236 | Règles de la communauté | Connaître les règles | `/regles-communaute` | — (non lié) | pages publiques seulement | aucun | — | disponible (peu atteignable) | Communauté › Confidentialité ; Profil › Aide › Légal | netlify.toml:553 ; LegalScreen.tsx:18-21 ; FF-12 | Code |
| F-237 | Nouveautés | Voir les changements | `/changelog` | — | menu « Plus » (shell.js:302) | aucun | `news_updates` | disponible (Web) | Profil › Aide | netlify.toml:509 | Code |
| F-238 | À propos | Version et site | → `https://titan-app.fr` | `About` | Profil (ProfileScreen.tsx:287) | aucun | — | disponible (Android) | Profil › Aide | AboutScreen.tsx:19 ; RootNavigator.tsx:154 | Code |
| F-239 | Guides publics | Apprendre à utiliser TITAN | `/debuter-titan`, `/comprendre-mes-donnees`, `/niveaux-et-xp`, `/aventures-sportives` | `Guide` (contenu natif) | pages publiques ; anciennes `/guide`, `/algorithme` | aucun | — | disponible | Profil › Aide ; TF | netlify.toml:265, :276, :287, :298 ; RootNavigator.tsx:150 | Code |
| F-240 | Pages publiques de présentation | Découvrir TITAN avant inscription | `/`, `/fonctionnalites`, `/sports`, `/suivi-sportif`, `/journal-entrainement`, `/progression-sportive`, `/motivation-sport`, `/journal-course-a-pied`, `/carnet-musculation`, `/suivi-escalade`, `/suivi-velo`, `/defis-sportifs`, `/titan-plus`, `/pour-les-coachs`, `/partenariats` | — | moteurs de recherche, liens | aucun | — | disponible | hors application | netlify.toml:399, :520, :653-757, :780, :802 | Code |
| F-241 | Administration | Piloter le service | `/admin` — js/admin.js | — | URL directe | rôle administrateur (`titan_admins`, `titan_admin_get_context_v1`) | tables d'administration | conditionnelle (rôle) | hors TF | netlify.toml:410 ; admin.js:771 | Code |
| F-242 | Gestion des drapeaux | Ouvrir ou fermer une fonction | `/admin` — js/admin.js | — | Administration | rôle administrateur | `titan_admin_feature_flags_v1`, `titan_admin_feature_flag_set_v1` ; `private.titan_feature_flags` | conditionnelle (rôle) | hors TF | admin.js:2378-2421 | Code |
| F-243 | Modération, vérifications, recours (admin) | Traiter signalements et recours | `/admin` — js/admin.js | — | Administration | rôle administrateur | `titan_moderation_queue_v1`, `titan_verification_*`, `titan_appeal_list_v1` | conditionnelle (rôle) | hors TF | admin.js:2122-2214, :2304 | Code |
| F-244 | Pages dynamiques | Lire une page éditée par l'équipe | `/dynamic-page` — js/dynamic-page.js | — | liens d'annonce | aucun | `dynamic_pages` | disponible (Web) | — | netlify.toml:421 | Code |
| F-245 | Publicité | Voir une bannière publicitaire | — (Web : `ads.web` lu par l'admin et le shell, non consommé) | bannière (`AdBanner`) | écrans Android | `ads.android` (+ build `EXPO_PUBLIC_TITAN_ADS=1`) / `ads.web` (fermés) ; `adsEnabled=false` (js/config.js:72) | consentement publicitaire | expérimentale | — | shell.js:361 ; ads/adIds.ts:29-30 ; ads/useAds.ts:37-38 | Code |
| **Fonctions Web ouvertes depuis Android** | | | | | | | | | | | |
| F-246 | WEB_FEATURES `stats` « Analyses et comparaisons » | Ouvrir les analyses avancées | `https://titan-app.fr/stats` — semaine.js, analyses.js | `WebHub` → navigateur | Profil › WebHub (ProfileScreen.tsx:280) | session du navigateur distincte (À tester) ; TITAN+ côté serveur | — | disponible | Journal › Progrès (natif) ; TF | webHub.ts:8 ; WebHubScreen.tsx:15 ; FF-11 | Code |
| F-247 | WEB_FEATURES `coaching` « Espace coach » | Gérer le coaching | `https://titan-app.fr/coaching` — coaching.js | `WebHub` → navigateur | Profil › WebHub | session du navigateur ; droit Coach pour « J'accompagne » | — | disponible | Commutateur Coach ; Communauté › Mes suivis | webHub.ts:9 ; FF-09 | Code |
| F-248 | WEB_FEATURES `gpx` « Analyse d'un fichier GPX » | Analyser un GPX | `https://titan-app.fr/training?mode=hub` — seance.js (`mode=hub` non lu) | `WebHub` → navigateur | Profil › WebHub | `screens.activityhub` (ouvert) | — | disponible (porte mal ciblée) | Séance › Autres façons (natif) | webHub.ts:10 ; seance.js:1525-1526 ; FF-02 | Code |
| F-249 | WEB_FEATURES `export` « Exports et données complètes » | Exporter toutes ses données | `https://titan-app.fr/profile` — profil.js (sans `#compte`) | `WebHub` → navigateur | Profil › WebHub | session du navigateur | — | disponible | Profil › Données | webHub.ts:11 ; profil.js:760 ; FF-11 | Code |
| F-250 | WEB_FEATURES `plan` « Prévoir en détail » | Planifier sur grand écran | `https://titan-app.fr/prevoir` — prevoir.js | `WebHub` → navigateur | Profil › WebHub | session du navigateur | — | disponible | Séance › Prévoir | webHub.ts:12 | Code |
| F-251 | Écran « Sur le site » (WebHub) | Choisir une fonction du site | — | `WebHub` | Profil (ProfileScreen.tsx:280) | aucun | — | disponible (Android) | TF | RootNavigator.tsx:145 ; webHub.ts:1-15 ; FF-06 | Code |
| F-252 | Partage coaching depuis Confidentialité | Arrêter un partage | `https://titan-app.fr/coaching` | `Privacy` | Profil › Confidentialité | session du navigateur | — | disponible | Communauté › Mes suivis | PrivacyScreen.tsx:66 ; webHub.ts:15 | Code |
| F-253 | Centre d'aide complet | Lire l'aide du site | `https://titan-app.fr/service` | `Help` | Profil › Aide | aucun | — | disponible | Profil › Aide | HelpScreen.tsx:43 | Code |
| F-254 | Textes légaux (Android) | Lire les textes | `https://titan-app.fr/legal_cgu`, `/legal_privacy`, `/legal_mentions`, `/legal_hub` | `Legal` | Profil › Légal | aucun | — | disponible | Profil › Aide › Légal | LegalScreen.tsx:18-21 | Code |
| F-255 | Liens légaux de l'inscription | Lire avant d'accepter | `https://titan-app.fr/legal_cgu`, `https://titan-app.fr/legal_privacy` | `Signup` | inscription | aucun | — | disponible | — | SignupScreen.tsx:97-101 | Code |
| F-256 | Site principal | Ouvrir le site | `https://titan-app.fr` | `About` | Profil › À propos | aucun | — | disponible | Profil › Aide | AboutScreen.tsx:19 ; lib/config.ts:11 | Code |
| **Retirées (anciennes URL et pages supprimées)** | | | | | | | | | | | |
| F-257 | Ancienne page Personnage | — (ancien lien) | `/personnage` → `/profile#personnage` (301) | — | anciens favoris | aucun | — | retirée | Profil › Moi | netlify.toml:32, :38 | Code |
| F-258 | Ancienne page Trophées | — | `/trophies` → `/profile#collection` | — | anciens favoris | aucun | — | retirée | Profil › Moi | netlify.toml:44, :50 | Code |
| F-259 | Ancienne page Talents | — | `/talents` → `/profile` | — | anciens favoris | aucun | `talents` (lu par js/main.js, ancien moteur) | retirée | Profil | netlify.toml:56, :62 | Code |
| F-260 | Ancienne page Bilan | — | `/bilan` → `/stats` | — | anciens favoris | aucun | — | retirée | Journal › Progrès | netlify.toml:68, :74 | Code |
| F-261 | Ancienne page Santé | — | `/health` → `/stats` | — | anciens favoris | aucun | — | retirée | Journal › Progrès | netlify.toml:80, :86 | Code |
| F-262 | Ancienne page Notifications | — | `/notifications` → `/aujourdhui` | — | anciens favoris | aucun | — | retirée | Accueil | netlify.toml:92, :98 | Code |
| F-263 | Ancienne page Disciplines | — | `/disciplines` → `/profile#maitrise` | — | anciens favoris | aucun | — | retirée | Journal › Progrès | netlify.toml:104, :110 | Code |
| F-264 | Ancienne page Détail d'un sport | — | `/sport_details` → `/records` | — | anciens favoris | aucun | — | retirée | Journal › Progrès › Records | netlify.toml:116, :122 | Code |
| F-265 | Ancienne messagerie | — | `/chat` → `/social` | — | anciens favoris | aucun | — | retirée | Communauté | netlify.toml:128, :134 | Code |
| F-266 | Ancienne page Activités | — | `/activities`, `/activities.html` → `/journal` | — | anciens favoris | aucun | — | retirée | Journal | netlify.toml:597, :603 | Code |
| F-267 | Ancienne page Algorithme | — | `/algorithme` → `/niveaux-et-xp` | — | anciens liens | aucun | — | retirée | Profil › Aide | netlify.toml:175, :181 | Code |
| F-268 | Ancien guide | — | `/guide` → `/debuter-titan` | — | anciens liens | aucun | — | retirée | Profil › Aide | netlify.toml:187, :193 | Code |
| F-269 | Ancienne page Tarifs | — | `/tarifs`, `/tarifs.html` → `/titan-plus` | — | anciens liens | aucun | — | retirée | Atelier › TITAN+ | netlify.toml:768, :774 | Code |

## 3. Liens profonds, URL anciennes et redirections

### 3.1 Android : configuration de liens (`navigation/linking.ts`)

Préfixes : `titan://` et `https://titan-app.fr` (linking.ts:16). Le filtre d'intention ne revendique que `https://titan-app.fr/social…` et `https://titan-app.fr/defi…`, avec `autoVerify` (mobile/app.config.ts:36-41). Tout autre lien du site s'ouvre dans le navigateur. L'ouverture en application dépend de `/.well-known/assetlinks.json` (empreinte Play) : **À tester**.

| Chemin | Cible | Paramètres transmis | État | Preuve |
|---|---|---|---|---|
| `titan://qg` | onglet `QG` | — | vivant | linking.ts:19 |
| `titan://progres` | onglet `Progress` | — | vivant (raccourci, rappel) | linking.ts:19 |
| `titan://seance` | onglet `Record` | — | vivant (raccourci, rappel) | linking.ts:19 |
| `titan://aventure` | onglet `Adventure` | — | vivant | linking.ts:19 |
| `titan://aventure#sentiers` | `Sentiers` | — | vivant (réécriture) | linking.ts:34-35 |
| `titan://profil` | onglet `Profile` | — | vivant | linking.ts:19 |
| `titan://journal` | `Journal` | — | vivant (raccourci) | linking.ts:20 |
| `titan://sentiers` | `Sentiers` | — | vivant | linking.ts:21 |
| `titan://objectifs` | `Goals` | — | vivant | linking.ts:22 |
| `titan://plan` | `Plan` | — | vivant (rappel) | linking.ts:23 |
| `titan://communaute` | `Community` | `ami`, `guilde`, `invitation`, `defi`, `sheet` (types.ts:51) | vivant | linking.ts:24 |
| `titan://evenements` | `Events` | — | vivant | linking.ts:25 |
| `titan://retro` | `Retro` | — | vivant | linking.ts:26 |
| `titan://capsules` | `Capsules` | — | vivant (notification) | linking.ts:27 ; CapsuleScreen.tsx:38 |
| `titan://atelier` | `Atelier` | — | vivant | linking.ts:28 |
| `titan://reglages` | `Settings` | — | vivant | linking.ts:29 |
| `titan://garmin` | `Garmin` | — | vivant | linking.ts:30 |
| `https://titan-app.fr/social` (et `/social.html`) `?ami=` `?guilde=` `?invitation=` | `Community` avec la même requête | requête entière ; `rdv` transmis mais lu par aucun écran | vivant ; `?rdv=` **mort** (FF-07) | linking.ts:37-38 |
| `https://titan-app.fr/defi?t=<jeton>` | `Community?defi=<jeton>` | `t` seulement | vivant | linking.ts:41-42 |
| `titan://auth-callback` | consommé par l'authentification Google | — | vivant (hors navigation) | lib/googleAuth.ts:11 ; linking.ts:48 |
| `titan://seance-live` | aucune entrée de configuration | — | **mort** (FF-01) | lib/liveCompanion.ts:43 |

Écrans sans aucun lien profond : `GpsRecord`, `LiveSession`, `Camp`, `Routes`, `Route`, `RoutePlanner`, `Places`, `SessionForm`, `SessionDetail`, `Pending`, `Records`, `Career`, `Steps`, `Sources`, `HealthConnect`, `HistoryImport`, `PublicCard`, `TitanPlus`, `WebHub`, `Account`, `Privacy`, `Notifications`, `Help`, `Legal`, `About`, `Feedback`, `DeleteAccount`, `Sports`, `ShareStory`, `SessionEdit`, `SessionResult`, `Guide`, `Tour`, `SaveAccount`, `World`.

### 3.2 Android : notifications et raccourcis

| Source | URL | Cible | État | Preuve |
|---|---|---|---|---|
| Rappel « progrès » | `titan://progres` | onglet `Progress` | vivant | lib/reminders.ts:108 |
| Rappels de séance | `titan://seance` | onglet `Record` | vivant | lib/reminders.ts:119, :129 |
| Rappel de planification | `titan://plan` | `Plan` | vivant | lib/reminders.ts:135 |
| Capsule arrivée | `titan://capsules` | `Capsules` | vivant | CapsuleScreen.tsx:38 |
| Compagnon LIVE | `titan://seance-live` | — | **mort** | lib/liveCompanion.ts:43 |
| Minuteur de repos | aucune URL | ouvre l'application | sans cible | lib/restNotify.ts |
| Service GPS de premier plan | aucune URL | ouvre l'application, pas la sortie | sans cible (FF-15) | lib/gpsNative.ts:36-41 |
| Raccourcis d'icône | `titan://seance`, `titan://journal`, `titan://progres` | `Record`, `Journal`, `Progress` | vivants | plugins/with-app-shortcuts.js:8-10 |

Une notification n'est suivie que si son URL commence par `titan://` (linking.ts:7-10).

### 3.3 Android : chemins Web traduits en écrans natifs (`navigation/href.ts`, utilisé par AdventureScreen.tsx:195, HomeScreen.tsx:174 et :278)

| Chemin Web reçu | Écran | Ce qui est perdu | Preuve |
|---|---|---|---|
| `/training?sport=` | `SessionForm {sport}` ; sans sport : onglet `Record` | `mode` | href.ts:12-14 |
| `/journal#attente` | `Pending` | — | href.ts:15-16 |
| `/journal?sport=` | `Journal {sport}` (lecture du paramètre par JournalScreen non vérifiée) | — | href.ts:17 ; **À tester** |
| `/records` | `Records` | `sport` | href.ts |
| `/objectifs` | `Goals` | — | href.ts |
| `/prevoir` | `Plan` | ancres `#blocs`, `#scenarios` | href.ts |
| `/stats` | onglet `Progress` | `mois`, ancres | href.ts |
| `/adventure` (`#sentiers`, `?world=`, `#retour`) | `Sentiers`, `World`, onglet `Adventure` | autres ancres du Carnet | href.ts:26-29 |
| `/profile` | onglet `Profile` | toutes les ancres (`#maitrise`, `#compte`…) | href.ts |
| `/social` | `Community` | toute la requête | href.ts |
| `/boutique` | `Atelier` | ancres | href.ts |
| `/aujourdhui` et tout autre chemin | onglet `QG` | — | href.ts |

Le cas `/sortie` de `href.ts` n'existe que dans l'arbre de travail (SIM-04, non commité) : absent à la SHA de base.

### 3.4 Web : redirections publiées (`netlify.toml`, seule configuration servie)

| Ancienne URL (et `.html`) | Cible | Code | Ligne(s) |
|---|---|---|---|
| `titano-app.netlify.app/*`, `main--…` | `https://titan-app.fr` | 301 | :20, :26 |
| `/personnage` | `/profile#personnage` | 301 | :32, :38 |
| `/trophies` | `/profile#collection` | 301 | :44, :50 |
| `/talents` | `/profile` | 301 | :56, :62 |
| `/bilan` | `/stats` | 301 | :68, :74 |
| `/health` | `/stats` | 301 | :80, :86 |
| `/notifications` | `/aujourdhui` | 301 | :92, :98 |
| `/disciplines` | `/profile#maitrise` | 301 | :104, :110 |
| `/sport_details` | `/records` | 301 | :116, :122 |
| `/chat` | `/social` | 301 | :128, :134 |
| `/algorithme` | `/niveaux-et-xp` | 301 | :175, :181 |
| `/guide` | `/debuter-titan` | 301 | :187, :193 |
| `/activities` | `/journal` | redirection | :597, :603 |
| `/tarifs` | `/titan-plus` | redirection | :768, :774 |
| `/index.html` | `/` | redirection | :393 |
| `/auth/garmin/callback` | fonction Netlify Garmin | 200 | :163 |
| `/u/*` | `/athlete.html` | 200 (réécriture) | :170 |
| `/prevoir`, `/sortie` | `prevoir.html`, `sortie.html` | 200 | :140-157 |
| Pages propres (`/objectifs` :199, `/carriere` :210, `/records` :221, `/recours` :232, `/defi` :243, `/coaching` :254, `/niveaux-et-xp` :265, `/aventures-sportives` :276, `/comprendre-mes-donnees` :287, `/debuter-titan` :298, puis `/sports` :399 … `/pour-les-coachs` :802) | fichier `.html` correspondant | 200 | :199-802 |
| Fichiers internes bloqués (dont `sys_core_override_99`) | 404 | 404 | :309-387 |
| `/*` (tout le reste) | page 404 | 404 | :813 |

Chemins servis sans règle propre, par correspondance de fichier : `/seance-live` (seance-live.html), `/athlete` (athlete.html). Le comportement exact avec la règle finale `/*` → 404 est **À tester**.

### 3.5 Web : `_redirects` racine (non publié)

`tools/build-public.mjs:11-22` ne copie pas `_redirects` dans le dossier publié. Le fichier contient encore `/talents → /talents.html 200`, `/trophies`, `/disciplines`, `/health`, `/notifications`, `/chat`, `/activities`, `/sport_details`… vers des fichiers HTML qui n'existent plus. Sans effet en production ; trompeur pour la maintenance (FF-13).

### 3.6 Web : paramètres et ancres reconnus ou morts

| URL | Lu par | État |
|---|---|---|
| `/training?sport=`, `?mode=manual`, `?mode=import` | seance.js:1525-1541 | vivants |
| `/training?mode=hub` | non lu (seance.js:1525-1526) | **mort** (FF-02) |
| `/journal?q=`, `?archives=1`, `?session=` ; `#attente` | journal.js:1005-1011, :339 | vivants |
| `/journal?log=` | non lu | **mort** (FF-03) |
| `/journal?sport=` | non lu | **mort** (FF-10) |
| `/records?sport=` | records.js:278 | vivant |
| `/stats?mois=1` ; `#analyses`, `#bilans`, `#vues` | semaine.js:18 ; stats.html:34-36 | vivants |
| `/prevoir#blocs`, `#scenarios` | training-block-view.js:120 ; block-scenario-view.js:111 | vivants |
| `/adventure?world=` ; `#chapitre`, `#quetes`, `#sentiers`, `#carnet`, `#indices`, `#chroniques`, `#quete-*`, `#partie-*` | aventure.js:26-34 | vivants |
| `/profile#personnage`, `#collection`, `#maitrise`, `#adn`, `#identite`, `#cadence`, `#reglages`, `#public`, `#compte`, `#preferences`, `#sources`, `#sources-connectees` | profil.js:845-847, :1379 | vivants |
| `/profile#maitrises` | aucune section de ce nom | **mort** (FF-10) |
| `/social?ami=`, `?guilde=`, `?invitation=` ; ancres de section | communaute.js:30-34, :266-273 | vivants |
| `/social?rdv=` | clubs.js:589-595 | vivant sur le Web, sous `screens.club_agenda` (fermé) |
| `/defi?t=` | defi.js:16 | vivant |
| `/coaching#retour=` | coaching.js:31 | vivant |
| `/seance-live?sport=` | live.js:513 | vivant sous `screens.live` (fermé) |
| `/onboarding?again` | onboarding.js:263 | vivant |
| `/login?mode=signup`, `?next=` | auth.js:9, :21 | vivants |
| `/boutique#a-venir`, `#tenue`, `#collection`, `#merite`, `#plus` | atelier.js:390-513 | vivants |
| `/recours#verification` | recours.js:82, :140 | vivant |
| `/service#help-*` | service.html | vivants |

## 4. Drapeaux

Registre serveur : `private.titan_feature_flags` (absent = fermé), lu par la RPC `titan_feature_flags_v1`. Web : `window.titanFlags.enabled(clé, false)` avec cache `titan_flags_v1:<id>` 10 min (shell.js:360-433). Android : `useServerFlag(clé)` → `true` seulement si la valeur serveur vaut exactement `true` (data/flags.ts:10-20). Aucun drapeau n'est créé par migration. « Prod doc. » = `tools/visual/flags-production.json` (17/11/2026, non revérifié).

| Clé | Défaut code | Prod doc. | Conditionne | Lu côté Web | Lu côté Android | Contrôle serveur |
|---|---|---|---|---|---|---|
| `auth.google` | fermé | ouvert | bouton Google (Web) | auth.js:260 | non (variable de build `EXPO_PUBLIC_TITAN_GOOGLE`) | — |
| `auth.anonymous` | fermé | fermé | découverte sans compte (Android) | — | WelcomeScreen.tsx:34 | — |
| `ads.web` | fermé | fermé | aucune surface (non consommé) | shell.js:361 ; admin.js:2397 | — | — |
| `ads.android` | fermé (+ build `EXPO_PUBLIC_TITAN_ADS=1`) | fermé | bannières, consentement publicitaire | — | ads/adIds.ts:29 ; ads/useAds.ts:37 | — |
| `ads.android.interstitial` | fermé | fermé | interstitiel après séance | — | ads/adIds.ts:30 ; ads/useAds.ts:38 | — |
| `screens.activityhub` | fermé | ouvert | hub d'import (Séance), entrée du Journal | seance.js:34 ; journal.js:305 | non lu | — |
| `screens.routes` | fermé | ouvert | parcours, planificateur | parcours.js:246 ; journal.js:305 | non lu | — |
| `screens.gps` | fermé | fermé | Sortie GPS Web, sous-nav « Sortie GPS » | sortie.js:26 ; shell.js:41 ; parcours.js:247 | **non lu** (GPS natif sans drapeau) | — (gps_navigation.sql:23 le mentionne) |
| `screens.gpxterrain` | fermé | ouvert | relief d'un GPX | core/gpx-view.js:6 | non lu | — |
| `screens.live` | fermé | fermé | LIVE, Camp | live.js:14 ; seance.js:340 | data/live.ts:128 | live_rpg_v1.sql:95 |
| `screens.garmin` | fermé | ouvert | connexion Garmin | profil.js:281 ; seance.js:369 | lib/nativeConnections.ts:19 | — |
| `screens.garmin_dailies` | fermé | fermé | pas et activité Garmin du jour | profil.js:282 | lib/nativeConnections.ts:19 | — |
| `screens.friendlinks` | fermé | fermé | lien d'ami personnel | communaute.js:45 | CommunityScreen.tsx:62 | social_friends.sql:301 |
| `screens.buddy` | fermé | ouvert | TITAN Duo | binome.js:5 | data/api.ts:318 | — |
| `screens.cordee` | fermé | fermé | Grande Cordée | cordee.js:9 | CordeePanel.tsx:39 | grande_cordee.sql:395 |
| `screens.cordee_suite` | fermé | fermé | suite de cordée | cordee.js:10 | CordeePanel.tsx:264 | cordee_suite.sql:475 |
| `screens.cordee_relay` | fermé | fermé | relais de cordée | — | — | cordee_relay.sql:106, :171 (serveur seul) |
| `screens.cordee_reprise` | fermé | fermé | reprise de cordée | — | — | cordee_reprise.sql:347, :547 (serveur seul) |
| `screens.digest` | fermé | fermé | « Depuis ta dernière visite » | retour.js:8 | CircleDigestCard.tsx:18 | — |
| `screens.intents` | fermé | ouvert | rendez-vous du jour | rendez-vous.js:10 | **non lu** (CommunityCards.tsx:92-98) | — |
| `screens.ranking` | fermé | ouvert | classement entre amis | classement.js:8 | **non lu** (CommunityPanels.tsx:51) | — |
| `screens.clubs` | fermé | ouvert | clubs | clubs.js:9 | **non lu** (CommunityPanels.tsx:357) | — |
| `screens.club_season` | fermé | fermé | saison du club | clubs.js:10 | CommunityPanels.tsx:110 | club_season.sql:386 |
| `screens.club_match` | fermé | fermé | rencontre entre clubs | clubs.js:12 | CommunityPanels.tsx:184 | club_match.sql:439, :474 |
| `screens.club_match_versus` | fermé | fermé | face-à-face de rencontre | — | — | club_match.sql:424, :490 (serveur seul) |
| `screens.club_agenda` | fermé | fermé | agenda et invitations de club | clubs.js:14 | CommunityPanels.tsx:310 | club_agenda.sql:215, :325 |
| `screens.commonquest` | fermé | ouvert | quête commune | quete-commune.js:9 | **non lu** (api.ts:360-370) | — |
| `screens.seasons` | fermé | ouvert | saison | saison.js:9 | **non lu** (api.ts:360-370) | — |
| `screens.worldgoal` | fermé | ouvert | objectif mondial | objectif-mondial.js:9 | **non lu** (api.ts:360-370) | — |
| `screens.duels` | fermé | ouvert | défis par lien (liste, résultats) | duels.js:8 | **non lu** (CommunityScreen.tsx:313-316) | — |
| `screens.factions` | fermé | ouvert | factions | factions.js:9 | fonction absente | — |
| `screens.pantheon` | fermé | ouvert | panthéon | pantheon.js:9 | fonction absente | — |
| `screens.consultations` | fermé | ouvert | votes, feuille de route | consultations.js:9 | fonction absente | — |
| `screens.coachworkspace` | fermé | ouvert | espace de travail coach | coaching.js:404-406, :1050-1051 | — | — |
| `screens.coachcalendar` | fermé | ouvert | calendrier coach | coaching.js:412 | — | — |
| `screens.coachexport` | fermé | ouvert | export coach | coaching.js:424-453 | — | — |
| `screens.coachanalysis` | fermé | ouvert | bilan des données | coaching.js:952 | — | — |
| `screens.coachtools` | fermé | ouvert | messages, modèles, check-in | coaching.js:1088 | — | — |
| `screens.coach_followup` | fermé | fermé | propositions de changement | coaching.js:489 | CoachProposals.tsx:28 | coach_assignment_followup.sql:183 |
| `screens.coach_feedback` | fermé | fermé | retours de séance | coaching.js:622 | CoachFeedback.tsx:22 | coach_session_feedback.sql:174 |
| `screens.coach_review` | fermé | fermé | revue hebdomadaire | coaching.js:765 | — | coach_weekly_review.sql:161 |
| `screens.coach_programs` | fermé | fermé | programmes | coaching.js:1097, :1125 | CoachPrograms.tsx:25 | coach_programs.sql:334 ; coach_groups.sql:374 |
| `screens.coach_cycle_report` | fermé | fermé | bilans de cycle | coaching.js:1109 | CoachCycles.tsx:28 | coach_cycle_reports.sql:341 |
| `screens.coach_groups` | fermé | fermé | groupes de sportifs | coaching.js:1125 | — | coach_groups.sql:266 |

**Interrupteurs hors registre de drapeaux.**

| Interrupteur | Valeur | Conditionne | Preuve |
|---|---|---|---|
| `TITAN_PAYMENTS.webCheckout` | `false` | achat Paddle sur le Web (retiré, décision du 21/10) | js/config.js:59 |
| `TITAN_PLAY_BILLING.enabled` | `false` | achat Play dans la TWA | js/config.js:64-66 ; atelier.js:758 |
| `adsEnabled` | `false` | publicité Web | js/config.js:72 |
| `data-support-enabled` | `"false"` sur `service.html` et `social.html` | formulaire d'assistance, rapport d'erreur | assistance.js:5 ; support-report.js:8 |
| `EXPO_PUBLIC_TITAN_BILLING` | build (valeur des builds publiés non vérifiée) | abonnements natifs | lib/playBilling.ts:8 |
| `EXPO_PUBLIC_TITAN_GOOGLE` | build | connexion Google native | lib/googleAuth.ts:12 |
| `EXPO_PUBLIC_TITAN_ADS`, `EXPO_PUBLIC_TITAN_ADS_LIVE` | build | publicité native | ads/adIds.ts:21-22 |
| `window.TITAN_MAP` | configuration | fond de carte Web | sortie-map.js:4 |
| fournisseur de routage | aucun configuré | calcul d'itinéraire du planificateur | planifier.js:2-4 |
| `screens.nav_b1` | **n'existe pas** dans le code (proposé par B1 §11) | — | — |

## 5. Fiches de faille (prouvées par le code à la SHA `3e3bce8`)

### FF-01 — La notification du LIVE pointe vers un lien mort — **majeure**
- **Preuve.** lib/liveCompanion.ts:43 envoie `data: { url: "titan://seance-live" }`. navigation/linking.ts:17-31 ne déclare aucun chemin `seance-live`. L'écran `LiveSession` exige `sport` (navigation/types.ts:28).
- **Scénario.** Avec `screens.live` ouvert pour un compte de test : lancer un LIVE, quitter l'application, toucher la notification du compagnon.
- **Conséquence.** L'utilisateur n'est pas ramené à sa séance en direct. La cible réelle (QG ou écran d'erreur) est **À tester**. L'arbre de travail contient une correction non commitée (`titan://seance-live/<sport>`), hors SHA.
- **Proposition.** Déclarer `LiveSession: "seance-live/:sport"` dans linking.ts et inclure le sport dans l'URL de la notification.
- **Critère de recette.** `titan://seance-live/running` ouvre `LiveSession {sport:"running"}` ; un test de linking couvre ce chemin ; toucher la notification d'un LIVE en cours rouvre ce LIVE.

### FF-02 — La porte WebHub « Analyse d'un fichier GPX » ouvre un mode qui n'existe pas — **majeure**
- **Preuve.** lib/webHub.ts:10 ouvre `/training?mode=hub`. js/app/seance.js:1525-1526 (base) ne lit que `mode=manual` et `mode=import`. Le hub lui-même dépend de `screens.activityhub` (seance.js:34, :349).
- **Scénario.** Android › Profil › Sur le site › « Analyse d'un fichier GPX ».
- **Conséquence.** Le navigateur affiche la Séance ordinaire, sans hub ni import. La promesse de la porte n'est pas tenue.
- **Proposition.** Pointer vers `/training?mode=import` (lu) ou faire lire `mode=hub` par seance.js pour ouvrir le hub ; masquer la porte si `screens.activityhub` est fermé.
- **Critère de recette.** L'URL de la porte ouvre directement le hub ou l'import GPX ; test unitaire sur la lecture du paramètre.

### FF-03 — « Dernières séances » du QG Web n'ouvre pas la séance — **mineure**
- **Preuve.** js/app/qg.js:209 (base) produit `/journal?log=<id>`. js/app/journal.js:1005-1011 ne lit que `q`, `archives` et `session`.
- **Scénario.** QG Web › Dernières séances › toucher une séance.
- **Conséquence.** Le Journal s'ouvre en haut de liste ; la séance visée n'est pas ouverte.
- **Proposition.** Produire `/journal?session=<id>`, ou faire lire `log` comme alias.
- **Critère de recette.** Le lien ouvre le détail de la séance touchée.

### FF-04 — Android : « Mes objectifs » du Profil arrive sur la Semaine — **majeure**
- **Preuve.** screens/profile/ProfileScreen.tsx:270 navigue vers `Tabs › Progress` avec `{tab:"goals"}` (type prévu par navigation/types.ts:7). screens/progress/ProgressScreen.tsx:132 initialise la vue à `"week"` et ne lit pas `route.params` ; aucun segment Objectifs (ProgressScreen.tsx:186-196).
- **Scénario.** Android › Profil › Mes objectifs.
- **Conséquence.** L'utilisateur voit sa semaine, pas ses objectifs. L'écran `Goals` existe pourtant (RootNavigator.tsx:127).
- **Proposition.** Naviguer vers `Goals`, ou faire lire `tab` par ProgressScreen.
- **Critère de recette.** Le toucher ouvre l'écran des objectifs ; test d'écran sur la destination.

### FF-05 — Android ignore des drapeaux que le Web respecte, sans contrôle serveur — **majeure**
- **Preuve.** Web : rendez-vous.js:10 (`screens.intents`), classement.js:8 (`screens.ranking`), clubs.js:9 (`screens.clubs`), quete-commune.js:9, saison.js:9, objectif-mondial.js:9, duels.js:8. Android, aucune lecture : components/CommunityCards.tsx:92-98 (IntentCard), components/CommunityPanels.tsx:51-54 (RankingPanel), :357-360 (ClubsPanel), data/api.ts:360-370 (`fetchEvents`), screens/community/CommunityScreen.tsx:313-316 (« Inviter par lien »). Aucune de ces clés n'est vérifiée dans les migrations (§4).
- **Scénario.** Fermer `screens.clubs` (ou une autre de ces clés) dans l'administration, puis ouvrir Communauté sur le Web et sur Android.
- **Conséquence.** Fermer un drapeau ne retire pas la fonction sur Android : l'interrupteur d'urgence ne fonctionne que sur une plateforme. Aujourd'hui ces clés sont documentées ouvertes, donc l'écart est latent.
- **Proposition.** Lire chaque clé par `useServerFlag` aux mêmes endroits ; ou ajouter le contrôle dans les RPC concernées.
- **Critère de recette.** Pour chaque clé, drapeau fermé : la surface est absente sur les deux plateformes (test d'écran Android avec drapeaux simulés).

### FF-06 — Factions, Panthéon, Consultations et résultats de défis par lien sont inatteignables depuis Android — **majeure**
- **Preuve.** Fonctions Web seulement : factions.js, pantheon.js, consultations.js, duels.js (communaute-extras.js:7). Aucune occurrence dans mobile/src. Les liens `https://titan-app.fr/social` sont capturés par l'application (mobile/app.config.ts:36-41 ; linking.ts:37-38). lib/webHub.ts:7-13 n'a aucune porte vers `/social`, alors que webHub.ts:1-2 annonce que rien de TITAN n'est hors de portée.
- **Scénario.** Sur Android, chercher à voter dans une consultation ou à choisir une faction.
- **Conséquence.** Fonctions ouvertes en production (drapeaux documentés ouverts) mais invisibles pour l'utilisateur Android.
- **Proposition.** Porte WebHub « Communauté sur le site » vers une URL non capturée, ou écrans natifs ; à défaut, retirer la promesse du commentaire et de l'écran.
- **Critère de recette.** Depuis Android, chaque fonction est atteignable en 3 touchers au plus, ou explicitement signalée comme Web.

### FF-07 — Une invitation à un rendez-vous de club perd son code sur Android — **majeure (conditionnelle : `screens.club_agenda`, assetlinks à tester)**
- **Preuve.** core/club-agenda.js:311 produit `/social.html?rdv=<CODE>`. linking.ts:37-38 transmet la requête à `Community`, mais navigation/types.ts:51 ne déclare pas `rdv` et aucun code mobile ne le lit. Le Web le lit (clubs.js:589-595).
- **Scénario.** Drapeau ouvert pour un club de test ; partager une invitation de rendez-vous ; l'ouvrir sur un téléphone où l'application est installée et vérifiée.
- **Conséquence.** L'application ouvre la Communauté sans le rendez-vous ; l'invité ne peut pas répondre.
- **Proposition.** Gérer `rdv` dans `Community` (feuille de l'agenda), ou exclure `?rdv=` du filtre d'intention.
- **Critère de recette.** Le lien ouvre le rendez-vous sur Android comme sur le Web.

### FF-08 — Recours et réponses de vérification absents d'Android — **majeure (bloquante pour un compte suspendu : À tester)**
- **Preuve.** Le Web affiche l'alerte (shell.js:315-358) et la page `/recours` (recours.js:82-197). Aucune occurrence de `recours`, `verification` ou `appeal` dans mobile/src.
- **Scénario.** Un compte reçoit une demande de vérification ou une décision de modération ; il n'utilise que l'application Android.
- **Conséquence.** Il n'est pas prévenu et ne peut pas répondre ni contester depuis l'application.
- **Proposition.** Bandeau natif lisant `titan_my_verification_requests_v1`, avec porte vers `https://titan-app.fr/recours#verification`.
- **Critère de recette.** Une demande ouverte est visible sur Android en première vue et mène à la réponse.

### FF-09 — Coaching : rejoindre un coach et révoquer un partage impossibles en natif — **majeure**
- **Preuve.** Android : `CoachFollows.tsx:18-53` en lecture seule ; Confidentialité renvoie vers le site (PrivacyScreen.tsx:66) ; WebHub « Espace coach » (webHub.ts:9). Web : code et révocation (coaching.js:1175-1176, :1198-1205).
- **Scénario.** Sur Android, vouloir arrêter le partage avec un coach.
- **Conséquence.** L'utilisateur doit passer par le navigateur, où la session est distincte de celle de l'application (connexion à refaire : **À tester**). Un droit sur ses données dépend d'un détour.
- **Proposition.** Révocation native (même RPC) dans Communauté › Mes suivis ; adhésion par code native.
- **Critère de recette.** Révoquer un partage depuis Android en 2 touchers, effet vérifié côté coach.

### FF-10 — Deux repères du QG ciblent des URL mortes — **mineure**
- **Preuve.** js/core/progress.js:567 (base) : `/journal?sport=` (non lu par journal.js:1005-1011). :610 : `/profile#maitrises`, alors que la section s'appelle `#maitrise` (profil.js:105).
- **Scénario.** QG Web, repère « Voir l'historique » ou « Voir mes maîtrises ».
- **Conséquence.** Le Journal n'est pas filtré ; le Profil s'ouvre en haut, sans la section visée.
- **Proposition.** Faire lire `sport` par le Journal ; corriger l'ancre en `#maitrise`.
- **Critère de recette.** Les deux liens arrivent sur le contenu annoncé.

### FF-11 — Portes WebHub sans ancre — **mineure**
- **Preuve.** webHub.ts:11 « Exports et données complètes » → `/profile` au lieu de `/profile#compte` (profil.js:760) ; webHub.ts:8 « Analyses et comparaisons » → `/stats` sans `#analyses` (analyses.js:187 ; stats.html:34).
- **Scénario.** Android › Sur le site › l'une de ces deux portes.
- **Conséquence.** L'utilisateur doit chercher la section après l'ouverture du navigateur.
- **Proposition.** Ajouter les ancres.
- **Critère de recette.** Chaque porte affiche la section annoncée en première vue.

### FF-12 — Les règles de la communauté ne sont liées depuis aucun écran connecté — **mineure**
- **Preuve.** `/regles-communaute` existe (netlify.toml:553) mais aucune occurrence dans js/app ni dans mobile/src ; LegalScreen.tsx:18-21 liste quatre textes sans celui-ci.
- **Scénario.** Chercher les règles depuis la Communauté (Web ou Android).
- **Conséquence.** Règles introuvables au moment où elles servent (signalement, blocage).
- **Proposition.** Lien dans Communauté › Confidentialité et dans l'écran Légal.
- **Critère de recette.** Lien présent sur les deux plateformes.

### FF-13 — `_redirects` racine périmé — **mineure**
- **Preuve.** `_redirects` (racine) cible des fichiers supprimés (`/talents.html`…) ; il n'est pas publié (tools/build-public.mjs:11-22) ; seul netlify.toml fait foi.
- **Scénario.** Un mainteneur modifie `_redirects` en croyant changer la production.
- **Conséquence.** Aucun effet en production ; risque d'erreur de maintenance.
- **Proposition.** Supprimer le fichier ou le marquer comme non publié.
- **Critère de recette.** Une seule source de redirections dans le dépôt.

### FF-14 — Écarts de plateforme non signalés — **mineure**
- **Preuve.** Android seulement : `Retro` (RootNavigator.tsx:134), `Capsules` (:136), « Juste 10 minutes » (HabitCards.tsx:52), SinceCard (HomeScreen.tsx:226), rituel du dimanche (HomeScreen.tsx:239). Web seulement : routines de musculation (seance.js:505, :581, :1457-1458).
- **Scénario.** Un utilisateur des deux plateformes cherche une fonction vue sur l'autre.
- **Conséquence.** Fonction introuvable, sans explication.
- **Proposition.** Les inscrire au répertoire TF avec la mention de plateforme ; porter les routines sur Android.
- **Critère de recette.** TF liste chaque fonction avec sa disponibilité par plateforme.

### FF-15 — Une sortie GPS en cours n'est remontée ni au QG ni par la notification — **majeure**
- **Preuve.** js/core/progress.js:634 (base) : `nextAction` ne lit aucune sortie GPS. lib/gpsNative.ts:36-41 : la notification du service de premier plan n'a pas d'URL. Web : la reprise n'est proposée qu'en ouvrant `/sortie` (sortie.js:388, :395-397).
- **Scénario.** Démarrer une sortie, quitter l'écran, revenir à l'application par l'icône ou la notification.
- **Conséquence.** L'utilisateur ne retrouve pas sa sortie depuis le QG ; risque de sortie non enregistrée. Une correction (SIM-04) est en cours dans l'arbre de travail, non commitée.
- **Proposition.** Dalle « Revenir à la sortie » au QG et dans Séance ; URL `titan://` sur la notification GPS.
- **Critère de recette.** Sortie active : 1 toucher depuis le QG ou la notification ramène à l'écran de sortie (B1 §4).

## 6. Totaux

Comptés automatiquement sur le tableau du § 2 (premier mot de la colonne Statut).

| Famille | Lignes | disponible | conditionnelle | expérimentale | retirée |
|---|---|---|---|---|---|
| Séance & catalogue | 19 | 17 | 2 | 0 | 0 |
| GPS / LIVE | 26 | 12 | 8 | 6 | 0 |
| Imports, sources & pas | 18 | 13 | 4 | 1 | 0 |
| Journal & exports | 12 | 10 | 1 | 1 | 0 |
| Progrès, records, objectifs, planning | 32 | 29 | 3 | 0 | 0 |
| Aventure / RPG | 16 | 16 | 0 | 0 | 0 |
| Collection / Atelier | 13 | 11 | 1 | 1 | 0 |
| Communauté | 39 | 24 | 6 | 9 | 0 |
| Coaching | 25 | 6 | 12 | 7 | 0 |
| Profil, compte, confidentialité, abonnements | 29 | 25 | 2 | 1 | 1 |
| Aide, assistance, légal, administration | 16 | 11 | 3 | 2 | 0 |
| Fonctions Web ouvertes depuis Android | 11 | 11 | 0 | 0 | 0 |
| Retirées (anciennes URL et pages supprimées) | 13 | 0 | 0 | 0 | 13 |
| **Total** | **269** | **185** | **42** | **28** | **14** |

- Lignes dont le statut diffère selon la plateforme (statut retenu = le plus ouvert livré, écart écrit dans la cellule) : 18.
- Étiquettes : Code 265, À tester 4, Observé 0.
- Fiches de faille : 15 (aucune bloquante prouvée ; 9 majeures, dont FF-08 possiblement bloquante à tester ; 6 mineures).
- Drapeaux recensés : 44 clés (§ 4), dont 21 documentées ouvertes en production au 17/11/2026 ; 3 clés ne sont lues que par le serveur (`screens.cordee_relay`, `screens.cordee_reprise`, `screens.club_match_versus`).
