# B2 — Deuxième critique indépendante (vagues 2 à 4)

Périmètre : `git diff bcb23ee..HEAD` sur `claude/fervent-galileo-mp6xmi` (38 commits, six lots), lu contre B1_DESIGN_NAVIGATION §6/10/11/12, B2_REGISTRE_FONCTIONS §5 (FF-xx), V20_UX_DESIGN_REVIEW §3/§13 et la première critique (C-01..C-26, non répétée ici).
Méthode : lecture seule (git diff/show/log, grep, lecture de fichiers). Aucun test, navigateur, build ni jest n'a été lancé. Chaque constat a été vérifié dans le code ; les numéros de ligne correspondent à HEAD.

Bilan : **0 bloquant, 7 majeurs, 10 mineurs.**

---

## Majeurs

### C2-01 — Premier départ web sans `onboardedAt` : Android impose ensuite l'accueil complet, et le « cap » reste propre à l'appareil
- **Fichiers** : `js/app/onboarding.js:107` (startView), `:378` (choix du mode), `:404` (sayLater) ; `mobile/src/navigation/RootNavigator.tsx:107` ; `mobile/src/screens/auth/OnboardingScreen.tsx:62-70`.
- **Constat** : le nouveau mode « start » mène directement de la puce sport vers `/training?sport=` sans jamais appeler `finish()`, donc sans écrire `prefs.onboardedAt`. Le « cap » proposé après la première séance se met de côté avec la clé `titan_onboarding_cap_later_v1:<id>`, qui reste dans le localStorage de l'appareil. Android, lui, décide toujours avec `needsOnboarding = !prefsOf(profile.data).onboardedAt`.
- **Scénario** : un sportif crée son compte sur le web, enregistre trois séances et clique « Plus tard » sur le cap. Il installe l'app Android et s'y connecte : l'écran d'accueil complet s'impose avant toute autre chose (RootNavigator:107). Le premier bouton de `go()` écrit alors `onboardedAt`. Sur le web, le cap revient tant que ce navigateur n'a pas sa clé « plus tard ». Le même compte suit deux parcours d'accueil contradictoires.
- **Correction** : en mode « start », écrire `onboardedAt`, ou un marqueur serveur dédié (`firstActionAt`), dès la première séance enregistrée. Faire lire ce marqueur par Android. Conserver le report du cap dans les préférences du compte plutôt que dans le localStorage.

### C2-02 — Règle 3 : le changement du premier geste (accueil web, visite guidée Android) n'est pas derrière `screens.nav_b1`
- **Fichiers** : `js/app/onboarding.js:378` (le mode « start » est choisi sans condition de flag) ; `mobile/src/lib/firstVisit.ts:4-5, 41` (SIM-03 : la visite ne s'ouvre plus d'elle-même sur un téléphone neuf).
- **Constat** : l'ordre des premiers gestes change pour tous les comptes neufs : sport d'abord, profil plus tard sur le web ; pas de visite automatique sur Android. Aucun des deux changements ne lit `screens.nav_b1`, alors que le changement équivalent de la feuille de sport Android y est soumis (RecordScreen : `else if (navB1) setSheetSport(sport)`).
- **Scénario** : avec `screens.nav_b1` fermé, l'état par défaut en production, un nouvel inscrit web n'a plus le formulaire de profil en premier, et un téléphone neuf ne présente plus la visite. Le flag ne permet donc pas de revenir à l'ancien premier geste.
- **Correction** : faire choisir `mode = "start"` seulement si `titanFlags.isEnabled("screens.nav_b1")`, sinon garder « flow ». Faire de même pour `firstVisit.ts`, avec `useServerFlag("screens.nav_b1")`. Ajouter un test de non-régression flag fermé.

### C2-03 — Règle 3 : la rangée d'intentions de Séance et le déplacement du sélecteur GPX sont livrés hors flag sur le web
- **Fichiers** : `js/app/seance.js:381` (intentsHtml), `:900` (rendu sans condition), `:789` (gpxImportHtml ne garde le sélecteur que si `S.replaces`).
- **Constat** : sur le web, la rangée « Chrono / GPS / Importer un GPX / Saisir » est rendue pour tout le monde, et le sélecteur GPX a quitté le formulaire. Sur Android, l'équivalent (SportSheet) n'apparaît que si `screens.nav_b1` est ouvert.
- **Scénario** : avec le flag fermé, un utilisateur habitué à importer son GPX depuis le formulaire ne trouve plus le champ à l'endroit habituel. Le web et Android n'ont plus le même geste principal pour le même état de flag.
- **Correction** : conditionner `intentsHtml()` et le déplacement du sélecteur à `screens.nav_b1`. Flag fermé, garder le sélecteur dans le formulaire comme avant B2.

### C2-04 — Lien profond vers une séance : réponse « introuvable » prématurée et messages faux
- **Fichiers** : `js/app/journal.js:1164` (`setTimeout(() => openDetail(session, { fromLink: true }), 50)`), `:689` (message « unavailable »), `:183-185` (missingHtml) ; `js/sessions.js` (resolve : « Hors ligne » levé avant toute recherche locale, puis requête `.eq("id", id)` seule) ; `js/state.js` (`cloneStateForLocalStorage` : 50 lignes, `archivedHistory = []`).
- **Constat** :
  1. 50 ms après le démarrage, l'historique n'est souvent pas encore chargé. La résolution serveur cherche sur `id`, alors que les liens portent souvent le `client_event_id` (`idOf`). Résultat : la notice « Séance introuvable » s'affiche et reste, sans nouvel essai sur `titan:history-updated`.
  2. Cette notice affirme que la séance n'est « ni sur cet appareil ni dans ton compte », alors que seules les 50 dernières lignes sont en cache et que les archives ne le sont pas. Le texte ajoute qu'« une séance archivée s'ouvre depuis ce lien », ce qui contredit le cas même affiché.
  3. Hors ligne, n'importe quel identifiant, même inexistant ou appartenant à un autre compte, produit « Hors ligne… Rien n'est perdu : la séance reste dans ton compte. » (l.689). C'est une affirmation inventée (règle 4).
- **Scénario** : depuis la notification Semaine ou un favori, on ouvre `/journal?session=<id d'une séance de 2024>` sur un appareil où le cache ne contient que les 50 dernières séances. La notice « introuvable » s'affiche alors que la séance existe en archive. Autre cas : dans le métro, un lien partagé vers une séance supprimée affiche « la séance reste dans ton compte ».
- **Correction** : attendre le premier `titan:history-updated` (ou `state.ready`) avant de résoudre, et réessayer une fois à son arrivée. Résoudre côté serveur sur `id` OU `client_event_id`. Hors ligne, écrire « Impossible de vérifier hors ligne » sans rien affirmer sur le compte. Retirer la phrase contradictoire sur les archives, ou la réserver au cas où la recherche dans les archives a réellement été faite. Android SessionDetail gère déjà chargement et erreur ; s'en inspirer.

### C2-05 — « Exporter tout le journal et ses archives · N séances » sur un historique partiel
- **Fichiers** : `js/app/journal.js:418` et `:1079` ; `js/app/profil.js:780` (« toutes tes séances, archives comprises ») et `:1214`.
- **Constat** : le libellé et le compteur reposent sur `state.history + archivedHistory`, sans tenir compte de la couverture de l'historique. Or le journal affiche lui-même « Totaux partiels » quand cette couverture est incomplète, et le cache local ne garde ni les archives ni plus de 50 lignes.
- **Scénario** : un compte qui a 600 séances et des archives ouvre Profil hors ligne, ou avant la fin de la synchronisation, puis exporte. Le CSV contient 50 lignes alors que l'écran promettait « toutes tes séances, archives comprises ». L'utilisateur croit avoir une sauvegarde complète (règle 4 : valeur présentée comme complète sans l'être).
- **Correction** : si la couverture est partielle ou si les archives ne sont pas chargées, changer le libellé (« Exporter les N séances chargées — historique incomplet ») ou charger les archives avant l'export. Ne garder « tout » que lorsque la couverture est complète.

### C2-06 — Badge de navigation : la focalisation clavier se perd quand le compteur change, et le compte varie selon la page
- **Fichiers** : `js/app/shell-nav.js:121-131` (communityPending / badgeOf), `:142-146` (put → `innerHTML`), `:218` (réécriture complète de la navigation à chaque `titan:community-updated` / `cordee-updated` / `buddy-updated`) ; `js/app/communaute.js` (paintLive émet `titan:community-updated` à chaque rendu).
- **Constat** : (a) Quand le compteur change, `put()` remplace tout le HTML du rail et de la barre d'onglets sans repasser par `retainNavigationFocus` de `shell.js`, ce qui viole la règle 7 sur la focalisation. (b) Hors de la page Communauté, le badge ne compte que Cordée et Duo. Sur Communauté, « À traiter » ajoute les demandes d'amis et les défis. Le même badge affiche donc deux nombres différents selon la page.
- **Scénario** : flag `screens.nav_b1` ouvert, un utilisateur clavier ou lecteur d'écran a le focus sur l'onglet « Séance » quand une demande de Cordée arrive. Le rail est reconstruit et le focus retombe sur `<body>`. En passant de Journal (badge 1) à Communauté (« À traiter » 3), le chiffre change sans qu'aucun événement ait eu lieu.
- **Correction** : mettre à jour seulement le nœud du badge (texte et `aria-label`) au lieu de tout reconstruire, ou appeler `retainNavigationFocus` autour de `put`. Calculer le badge avec la même fonction que « À traiter » (`pendingCount`), en l'exportant depuis communaute.js ou un module commun.
- Le défaut est limité à `screens.nav_b1` ouvert (`badgeOf` exige `b1()`), mais il partirait tel quel à l'ouverture du flag.

### C2-07 — Séance web : la rangée d'intentions est reconstruite au retour sur l'onglet, et la focalisation se perd
- **Fichiers** : `js/app/seance.js:368` (placeOuting remplace `outerHTML` de la rangée sans condition), `:1754` (appel sur `visibilitychange`, ainsi que sur `storage` et `titan:flags-updated`).
- **Constat** : à chaque retour sur l'onglet, la rangée est reconstruite, ce qui fait perdre le focus clavier et les attributs posés pendant un import (`aria-busy`/`disabled`). L'import lui-même reste protégé par `saving` ; la perte est surtout une question d'accessibilité.
- **Scénario** : un utilisateur clavier place le focus sur « Importer un GPX », passe à l'explorateur de fichiers (l'onglet devient caché), puis revient. Le focus est sur `<body>` et le lecteur d'écran ne sait plus où il se trouve.
- **Correction** : ne remplacer la rangée que si son HTML a changé, en comparant la chaîne comme `put()` dans shell-nav. Sinon, mémoriser `document.activeElement.dataset.intent` et rendre le focus à l'élément équivalent après remplacement.

---

## Mineurs

### C2-08 — Semaine : le nombre « Voir les N séances dans le journal » ne correspond pas à ce que le journal affiche
- **Fichier** : `js/app/semaine.js:36-38` (sourcesLink), compteur issu de `weekChapterLogs` (séances confirmées, non suspectes).
- **Scénario** : la semaine compte 4 séances confirmées et 1 en attente, et le filtre de famille « Course » est enregistré dans les préférences du journal. Le lien annonce « les 4 séances ». Le journal ouvert sur la plage montre 1 ligne (le filtre famille est conservé ; la plage ne force que `period="all"`) ou 5 (la séance en attente est incluse).
- **Correction** : faire neutraliser les filtres enregistrés par le lien de plage (`&family=all&state=confirmed`), ou libeller « séances de la semaine » sans chiffre.

### C2-09 — Coach Android : un coach dont tous les suivis sont en pause lit « Aucun sportif suivi et pas d'offre Coach »
- **Fichier** : `mobile/src/screens/community/CoachScreen.tsx:31` (`isCoach` exige un plan ou un lien actif), `:73`.
- **Scénario** : un coach sans offre active a deux sportifs en pause. Android affiche « Aucun sportif suivi », ce qui est faux, et ne propose aucun accès. Le web affiche la note « en pause, reprise automatique ». C'est une règle 4 (valeur fausse), sans changement de règle métier.
- **Correction** : compter aussi les liens en pause dans `isCoach` et afficher la même note que le web.

### C2-10 — Aperçu GPX Android : « Lu dans le fichier » montre la distance du formulaire
- **Fichier** : `mobile/src/screens/session/SessionFormScreen.tsx:48-54` (`["distance", "Distance", distance…]`, où `distance` vient du brouillon modifiable).
- **Scénario** : l'utilisateur importe un GPX de 10,2 km et corrige la distance à 12 km. L'aperçu titré « Lu dans le fichier » affiche 12 km.
- **Correction** : afficher la distance calculée du fichier (`gpx.distanceKm`), ou renommer la ligne « Distance saisie ».

### C2-11 — Feuille de sport Android : pas de « chrono sans GPS » pour un sport GPS quand LIVE est fermé
- **Fichier** : `mobile/src/screens/session/SportSheet.tsx:39, 58-60`.
- **Scénario** : la course à pied est choisie avec LIVE fermé. La feuille n'offre que « Saisir », alors que le web propose « Chrono » pour tous les sports. Par ailleurs, l'intention chrono du web reprend un chronomètre non nul, tandis qu'Android ne démarre que s'il est à l'arrêt. Le même geste donne deux comportements.
- **Correction** : ajouter l'intention chrono pour les sports GPS quand LIVE est indisponible, et harmoniser la reprise (reprendre, ou demander confirmation).

### C2-12 — Épingles : celles d'une fonction temporairement fermée sont effacées au prochain changement
- **Fichier** : `mobile/src/data/pins.ts:62-63` (`togglePin(cleanPins(memory, known), id)` enregistre la liste nettoyée).
- **Scénario** : « Cordée » est épinglée, puis le flag Cordée est fermé une journée. L'utilisateur épingle « Journal » : l'épingle Cordée est supprimée définitivement et ne revient pas à la réouverture du flag. Le web (fonctions.js) a le même schéma, qui existait déjà, mais la version Android est nouvelle.
- **Correction** : filtrer à l'affichage et enregistrer `togglePin(memory, id)` sur la liste brute, avec la limite de taille calculée sur les épingles visibles.

### C2-13 — Suppression de compte : la clé `titan_onboarding_cap_later_v1:<id>` n'est pas effacée
- **Fichiers** : `js/app/onboarding.js:404` ; `js/training-store.js` (`titanForgetOwnerDrafts`).
- **Scénario** : après suppression du compte, la clé portant l'identifiant de l'ancien compte reste dans le navigateur, ce qui contredit la promesse « plus rien sur cet appareil ».
- **Correction** : ajouter le préfixe à la liste des clés effacées par compte, ou déplacer ce report dans les préférences serveur (voir C2-01).

### C2-14 — Journal : `retrying` est global au module, et effacer les filtres enregistre la période forcée par un lien de plage
- **Fichier** : `js/app/journal.js` (variable `retrying` du module ; `savePrefs` dans l'action « effacer les filtres »).
- **Scénario** : (a) un nouvel essai lancé sous le compte A bloque le bouton « Réessayer » après un changement de compte vers B. (b) On arrive par un lien de semaine (`period="all"` forcé), puis on efface un filtre : `period="all"` remplace la période choisie auparavant (« 30 jours »).
- **Correction** : rattacher `retrying` au compte, comme `detailRequest`, et ne pas enregistrer la période quand elle vient d'une plage d'URL.

### C2-15 — Formats GPX acceptés : Android accepte `.xml`, le web le refuse
- **Fichier** : `mobile/src/screens/session/SessionFormScreen.tsx` (`refusedFormat`) comparé à `js/app/seance.js` (refus de tout fichier qui n'est pas `.gpx`).
- **Scénario** : un export Garmin renommé en `.xml` est accepté sur le téléphone et refusé sur le web, pour le même fichier.
- **Correction** : aligner les deux sur une seule règle définie dans le core.

### C2-16 — Import GPX Android : l'effet `wantsImport` n'attend pas `drafts.ready`
- **Fichier** : `mobile/src/screens/session/SessionFormScreen.tsx` (effet d'import, alors que l'effet chrono attend `drafts.ready`).
- **Scénario** : on ouvre l'import depuis la feuille au démarrage à froid. Le sélecteur s'ouvre avant le chargement du brouillon, et le brouillon restauré écrase ensuite le fichier choisi, ou l'inverse.
- **Correction** : ajouter `drafts.ready` à la condition, comme pour le chrono.

### C2-17 — Champs poids, distance et extras de Séance web passés en `type=text` : les bornes affichées ont disparu
- **Fichier** : `js/app/seance.js` (champs numériques devenus `type=text` + `illegible()`).
- **Scénario** : la validation `illegible()` refuse bien le texte illisible, mais les indications min et max des extras ne sont plus affichées. Avant B2, aucune validation JavaScript ne bornait ces champs non plus ; il n'y a donc pas de régression fonctionnelle, mais l'utilisateur perd l'indication de plage.
- **Correction** : remettre l'indication de plage dans l'aide du champ (`aria-describedby`).

---

## Vérifié et trouvé correct

- **Règle 1 (fonctions)** : aucune route supprimée. Les anciens liens (`?log=` comme alias de `?session=`, `aliasB1`, `/training?sport=`) sont tous résolus. Aucun export retiré (CSV et JSON présents). Aucun formulaire réduit : le sélecteur GPX est déplacé, pas retiré (voir C2-03 pour le flag).
- **Règle 2 (règles métier)** : XP, crédits, prix, débit, pause des suivis coach et consentement sont inchangés. Atelier : verrou `purchasing`, toast hors ligne, `confirm` attendu ; « Les crédits ne s'achètent pas » est cohérent avec le test qui interdit tout achat de monnaie. JoinCoach : consentement explicite, garde contre le double envoi, révocation confirmée. La note coach web « reprise automatique » est confirmée par le RPC `titan_coach_portal`.
- **Règle 3 (flags)** : `screens.nav_b1` reste fermé par défaut. Côté Android, SportSheet, TabTop (segment Journal|Progrès, ProfileButton) et les cartes et panneaux Communauté sont derrière flag (FF-05, cache persisté). Exceptions relevées en C2-02 et C2-03.
- **Règle 5 (tests)** : les tests modifiés (activation, onboarding-resume, one-entree, smoke GPX (sélecteur), sortie-gps, firstVisit, onboardingFirstSession, recordPaths, communityLot8, clubAgenda) ont été adaptés en conservant ou en ajoutant des assertions. Aucun n'est affaibli ni supprimé.
- **Règle 6** : aucune nouvelle dépendance (package.json n'ajoute que des fichiers de test). Le core copié dans `mobile/src/core/web` est identique à la source (directory, sports, progress). Les fixtures n'utilisent que `a@titan.test` et `fixture@example.test` ; l'adresse présente dans B2_CONTRASTE.json est l'adresse publique du site.
- **Sécurité de l'affichage** : toutes les nouvelles insertions web passent par `esc()` ou `encodeURIComponent` (nom du destinataire dans la proposition coach, sourcesLink, missingHtml, intentsHtml). Côté RN, aucun HTML injecté.
- **A11y Android** : GpsRecord (cibles 64/72 dp), LiveGpsTime, OfflineBanner compact, VerificationBanner et StepsCard R-9 ont des libellés accessibles et des cibles ≥ 44.
- **Dates Semaine** : la borne `r.to` de la semaine est inclusive ; le mois utilise bien `m.to - 1`.
- **Détail de séance Android** : les états chargement, erreur et réessai sont corrects (c'est la référence pour C2-04).
- **Retour visuel** : les libellés de Séance, Journal et Communauté n'inventent pas de valeur ; les valeurs absentes sont affichées « — ». Seules exceptions : C2-04, C2-05 et C2-09.
