# B2 — Critique indépendante (UX et code) des changements depuis `3e3bce8`

Périmètre : `git diff 3e3bce8` sur l'arbre de travail, hors `docs/`, `mobile/src/core/web` (copie vérifiée identique à `js/core/` pour `directory.js`, `progress.js` et `sports.js`) et `icons.generated.ts`. S'y ajoutent les fichiers non suivis : `fonctions.html`, `js/app/fonctions.js`, `js/core/directory.js`, `FonctionsScreen.tsx`, `navB1.test.tsx`, `tests/e2e/nav-b1.e2e.mjs` et `tests/deep-links-b2.test.mjs`.
Référence : `docs/v2/b1/B1_DESIGN_NAVIGATION.md` (§ 3 à 6, § 9, § 10). Les messages de commit et les commentaires n'ont pas servi de preuve.

Pendant la revue, un autre agent a committé ces changements (HEAD `e4d8e74`). J'ai comparé `git diff 3e3bce8` avant et après ces commits : le code est le même. Seul `tests/e2e/smoke.e2e.mjs` a été modifié entre-temps, sans commit ; il est traité au § 3. Les numéros de ligne renvoient à l'arbre de travail courant.

## 1. Méthode

- **Lecture du code** : tout le diff, plus le code appelé quand une conclusion en dépendait. Côté Web : `shell.js` (drapeaux, dialogues, focus), `pas.js`, `sortie.js` (`boot`, `gps-on`), `seance.js` (brouillon, `screens.activityhub`), `profil.js` (ancres). Côté Android : `drafts.ts`, `gpsRecorder.ts`, `live.ts`, `LiveSessionScreen.tsx`, `JournalScreen.tsx`, `Screen.tsx`, `linking.ts`, `app.config.ts`.
- **Tests existants**, sans rien modifier :
  - `pnpm test` : 1328 réussis, 0 échec ;
  - `npx jest` sur `navB1`, `navigationMotion`, `href`, `linkingInvite` et `screens` : 52 réussis ;
  - `node docs/v2/b1/tools/sport-search-eval.mjs` sans `--json` : aucune des 42 requêtes sans résultat, hors « xyzzy ».
- **Mesures dans un vrai navigateur** : Chrome du système, piloté par Playwright. Les pages sont servies depuis la racine du dépôt par un petit serveur statique placé dans le dossier temporaire de la session. Le réseau externe est coupé et le drapeau injecté dans le cache `titan_flags_v1:*`, comme le fait `nav-b1.e2e.mjs`. Rien n'est écrit dans le dépôt, à part ce rapport.
- **Grilles appliquées à la main** (aucun skill invoqué, rien installé) :
  - critique UX : affordance, densité, hiérarchie ;
  - heuristiques de Nielsen (visibilité de l'état, cohérence, prévention des erreurs) ;
  - WCAG 2.2 AA : 2.1.4 raccourcis à un caractère, 2.4.3 ordre du focus, 2.5.8 taille des cibles, 4.1.2 nom, rôle et valeur, 4.1.3 messages d'état ;
  - règles du propriétaire : 100 % des fonctions, aucun drapeau contourné, aucun succès simulé, liens anciens conservés.
- **Limites** :
  - pas d'appareil Android ni d'émulateur : les constats Android sur le rendu sont déduits du code et marqués « à confirmer sur appareil » ;
  - pas de compte connecté réel : le parcours « compte connecté » du Web est simulé par le compte mémorisé et le cache de drapeaux du compte.

## 2. Constats

Sévérités :
- **bloquant** : à corriger avant d'ouvrir quoi que ce soit ;
- **majeur** : à corriger avant d'ouvrir `screens.nav_b1`, ou atteinte à une règle du propriétaire ;
- **mineur** : finition.

### Bloquant

| id | sév. | plateforme | fichier:ligne | constat | preuve | correction proposée |
|---|---|---|---|---|---|---|
| C-01 | **bloquant** | Android | `mobile/src/navigation/linking.ts:33` ; `mobile/src/screens/live/LiveSessionScreen.tsx:52-80` ; `mobile/app.config.ts:15` | Le nouveau lien profond `titan://seance-live/<sport>` ouvre l'écran LIVE **même si `screens.live` est fermé**. Le drapeau est contourné, et ce changement n'est pas derrière `screens.nav_b1` : il est actif tous drapeaux fermés. | Seuls `RecordScreen.tsx:49-61` et `AdventureScreen.tsx:38` vérifient `useLiveFlag()`. `LiveSessionScreen` ne lit aucun drapeau. Le schéma `titan` est déclaré, donc n'importe quelle page ou application peut lancer `titan://seance-live/running`. Le test `linkingInvite.test.ts:35-43` vérifie la route, pas le drapeau. | Dans `LiveSessionScreen`, si `useLiveFlag()` est faux et qu'aucune séance LIVE n'est sauvegardée (`loadLive`), remplacer l'écran par `Tabs › Record`. Sinon, router `seance-live/:sport` vers `Record` quand le drapeau est fermé. Ajouter un test « drapeau fermé : le lien LIVE ouvre l'onglet Séance ». |

### Majeurs

| id | sév. | plateforme | fichier:ligne | constat | preuve | correction proposée |
|---|---|---|---|---|---|---|
| C-02 | majeur | Web | `js/app/shell.js:315-321` ; `js/app/fonctions.js:93-101` | Le raccourci global « / » pose trois problèmes. (1) **Échec WCAG 2.1.4** (niveau A) : un raccourci d'un seul caractère, sans moyen de le couper ni de le remapper, qui n'est pas limité au focus d'un composant. (2) Il **contourne le mode immersif de la sortie GPS** : sous 960 px, la barre du haut et les onglets sont masqués (`css/ascension-app.css:6098-6102`), mais « / » quitte `/sortie` et la mesure GPS du navigateur s'arrête (l'enregistrement est conservé par `pagehide`, la mesure non). (3) Une option focalisée d'une liste personnalisée (`role="option"`) déclenche aussi la navigation. | Mesuré : sur `/sortie` avec `body.gps-on` et le drapeau ouvert, « / » amène sur `http://…/fonctions`. Le garde exclut seulement INPUT, TEXTAREA, SELECT, contentEditable et `dialog[open]`. | Ne pas armer « / » quand `body.gps-on` ou `gps-quiet` est présent, ni sur `/seance-live`. Ignorer aussi les cibles `[role=option], [role=listbox], [role=combobox]`. Ajouter un réglage « Raccourcis clavier » dans « Plus › Animations réduites », ou réserver le raccourci à la page `/fonctions`, pour satisfaire 2.1.4. |
| C-03 | majeur | Web (drapeau ouvert) | `js/app/shell-nav.js:156-160` | À 320 px, la loupe ajoutée réduit le titre de page de la barre du haut à **48 px** : « Communauté », « Progrès » et « Toutes les fonctions » sont tronqués. Drapeau fermé, ces titres tiennent en entier (100 px). | Mesuré à 320 px (largeur visible / largeur nécessaire) : `/social` 48/97 avec drapeau, 100/100 sans ; `/stats` 48/57 avec, 100/100 sans ; `/fonctions` 48/143 avec, 100/143 sans. Le test e2e « No label is cut at 320 px » ne mesure que `.asc-tabbar`. | Sous 360 px, masquer `.asc-me-level` (le niveau est déjà dans le libellé de l'avatar) ou réduire l'espacement. Étendre le test de troncature à `.asc-topbar-title`. |
| C-04 | majeur | Web (drapeau ouvert) | `js/app/shell-nav.js:50-58` ; `js/app/shell.js:173, 379, 475-477` | **La navigation bascule pendant le chargement.** La première image, tirée du cache du compte mémorisé, affiche la navigation A. Dès que `shell.js` est chargé, `b1()` lit `titanFlags.enabled()`, qui répond faux tant que les drapeaux n'ont pas été relus pour ce compte : la navigation actuelle remplace alors la navigation A. Pour un compte connecté, elle ne revient qu'à `titan:account-changed`. | Mesuré (compte mémorisé `u1`, cache `titan_flags_v1:u1` ouvert, sans réseau) : `Accueil|Journal|Séance|Aventure|Communauté` à 87-174 ms, puis `QG|Progrès|Séance|Aventure|Profil` à partir de 180 ms. `nav-b1.e2e.mjs` ne couvre que le visiteur (`titan_flags_v1:anon`) et attend 300 ms. | Dans `b1()`, garder la lecture du cache du compte tant que `shell.js` n'a pas fixé `flagsOwner` pour ce compte (exposer un `titanFlags.ready(id)`), ou faire lire ce cache par `shell.js` dès son chargement. Ajouter un test e2e qui enregistre les mutations de `.asc-tabbar` avec un compte mémorisé. |
| C-05 | majeur | Web | `js/app/fonctions.js:90` | **Le focus saute après un épinglage.** `document.querySelector('[data-pin=id]')` prend la *première* occurrence. Après « Épingler » dans un groupe, le focus remonte à la copie de « Mes raccourcis », en haut de la page. Après « Retirer » dans « Mes raccourcis », il descend dans le groupe (WCAG 2.4.3). | Mesuré : bouton « Records » à y = 1237 px ; après Entrée, le focus est à y = 380 px, dans « Mes raccourcis ». Deux boutons portent `data-pin="records"`. | Mémoriser la section du bouton actionné (`btn.closest('section')?.id`) et y rechercher le bouton après le rendu. Si le bouton a disparu de cette section, renvoyer le focus à la ligne voisine. |
| C-06 | majeur | Android | `mobile/src/data/drafts.ts:65-71` ; `mobile/src/screens/home/HomeScreen.tsx:188-193` | **« Écarter ce brouillon » ne remet pas le chronomètre à zéro**, contrairement au Web (`data.js`, `discardSessionDraft`, qui supprime le brouillon et le minuteur). La confirmation affirme pourtant : « Ce qui a été saisi sera effacé de ce téléphone ». Or un chronomètre lancé compte comme contenu (`draftHasContent`). Il continue de tourner et réapparaît dans le prochain formulaire. | `discardDraft` ne supprime que `ownerKey("draft")`. `draft-timer` et `current.timer` restent intacts. Le test `screens.test.tsx` « un brouillon rempli peut être écarté » ne regarde pas le minuteur. | Dans `discardDraft`, remettre aussi `current.timer` à `{ elapsed: 0, started: null }` et supprimer `ownerKey("draft-timer")`, comme le fait `draftCleanup`. Ajouter l'assertion au test. |
| C-07 | majeur | Web | `js/app/pas.js:175` | **Vérité d'état** : quand la lecture des pas **a échoué** (`failure = true`, aucune valeur) et que l'appareil est en ligne, la ligne du QG affiche « Lecture en cours… » sans limite de temps. L'interface laisse croire à une lecture en cours alors qu'elle a échoué. | La branche `if (!days)` ignore `failure`. `refresh()` positionne `failure` sur une erreur RPC (`pas.js:59-66`) sans remplir `days`. | Si `failure`, afficher : « Pas du jour indisponible pour le moment. La synchronisation n'a pas répondu. », avec le même lien vers les sources. |
| C-08 | majeur | Web | `js/core/directory.js:25` ; `js/app/seance.js:34, 1552` | Le répertoire propose « Importer une séance (GPX, montre) — *Un fichier GPX ou une séance de ta montre* » **sans drapeau**. Or le hub d'import n'existe que si `screens.activityhub` est ouvert, et la montre (Garmin) dépend de `screens.garmin`. Drapeaux fermés, ce lien ouvre le simple choix du sport : l'entrée promet une fonction masquée par un drapeau fermé. Cela contredit la règle annoncée (« A function behind a closed flag is not listed ») et § 3 (« masque les fonctions sous drapeau fermé »). | `importRequested` n'ouvre le hub que si `hubOn()`. L'entrée n'a pas de `flag.web`. | Ajouter `flag: { web: "screens.activityhub" }` et retirer « montre » de l'indice tant que `screens.garmin` est fermé. Autre possibilité : deux entrées, « Importer un fichier GPX » (formulaire) et « Importer depuis ma montre » (avec drapeau). |
| C-09 | majeur (à arbitrer) | Web | `js/app/qg.js:483, 497` ; `tests/e2e/qg-context.e2e.mjs:244-256` | **La bande de rang descend sous toute la colonne principale** sur téléphone : action, semaine, bilan du mois, raccourcis. L'assertion e2e a été **inversée** (« la bande précède l'action » devient « l'action précède la bande »), avec pour justification « B1 § 6 ». Or § 6.1 dit l'inverse : « peinture courte, **rang**, **pas du jour**, puis une seule action dominante ». Le test n'est pas affaibli (il fixe toujours un ordre), mais son nouveau contrat ne repose pas sur la spécification citée. Le commentaire CSS `css/ascension-app.css:50` (« the pulse, then the rank ») est devenu faux. | Mesuré à 320 × 568 (visiteur) : ligne des pas à y = 338-413, dalle à 434-738, bande de rang à **1440-1567**. | Décision du propriétaire. Soit garder le rang dans `.qg-status`, sur une ligne, au-dessus des pas (ordre de § 6.1), et rétablir l'assertion d'origine. Soit modifier § 6.1 et corriger le commentaire du test et celui du CSS. |
| C-10 | majeur | Android (drapeau ouvert) | `mobile/src/navigation/Tabs.tsx:114, 117` ; `mobile/src/screens/progress/JournalScreen.tsx:56-66` ; `CommunityScreen.tsx` (`<Screen>`) | Les nouveaux onglets Journal et Communauté réutilisent des écrans conçus pour la pile : sans en-tête ni marge haute. Les onglets ont `headerShown: false`. Les autres onglets gèrent eux-mêmes `insets.top` (`AdventureScreen.tsx:65`, `ProfileScreen.tsx:193`, `QgBanner.tsx:38`), mais `JournalScreen` et `Screen` ne le font pas. Avec Expo 57 (bord à bord), le contenu passe **sous la barre d'état** et l'écran n'a **aucun titre**. *À confirmer sur appareil.* | `Screen.tsx` n'applique que `insets.bottom`. Aucune capture Android de la navigation A dans `docs/v2/b2`. | Envelopper `JournalTabScreen` et `CommunityTabScreen` dans un en-tête d'espace (`SpaceField`) ou ajouter `paddingTop: insets.top` avec un titre `T variant="title"`. Faire des captures Android à 320 et 412 dp. |
| C-11 | majeur | Android (drapeau ouvert) | `mobile/src/navigation/Tabs.tsx:118-119` ; `HomeScreen.tsx:175` ; `JournalScreen.tsx:84-89` | Deux écarts avec § 3 et § 5.4. (1) **Profil** ne s'atteint plus que par l'avatar du **QG** ou par Toutes les fonctions : depuis Journal, Séance, Aventure et Communauté, il n'y a pas d'avatar persistant. (2) **Progrès** n'est pas un segment de l'onglet Journal : aucun lien Journal → Progrès dans `JournalScreen`. Quand on arrive sur ces onglets cachés (`titan://progres`, avatar), aucun onglet n'est marqué actif. Aucune fonction n'est perdue (Fonctions, carte « Cette semaine » du QG, Profil), mais il faut plus de touchers que ne le promet § 4. | `hiddenTab` masque le bouton. `onProfile` n'existe que dans `HomeScreen`. `JournalScreen` n'a que les puces Journal, Archives et Mes parcours. | Ajouter l'avatar à l'en-tête commun des onglets. Ajouter une puce ou un segment « Progrès » en tête de `JournalScreen` quand `nav_b1` est ouvert. Faire pointer `titan://progres` vers `JournalTab` avec Progrès sélectionné, comme le prévoit § 3. |
| C-12 | majeur (probable) | Web | `js/app/qg.js:563-567` | Après « Écarter », `document.getElementById("qg-hero-title").focus()` s'exécute **pendant que le dialogue modal est ouvert**. Le titre est alors inerte et l'appel ne fait rien. À la fermeture, le navigateur rend le focus au bouton « Écarter ». Le rendu suivant (`requestAnimationFrame`, `paint`) supprime ce bouton et le focus retombe sur `body` (WCAG 2.4.3). | Séquence de `shell.js:232-275` : `action()`, puis `d.close()`, puis restauration native du focus. `retainNavigationFocus` ne concerne que la navigation. `paint` ne restaure le focus que si l'élément existe encore. Non mesuré faute de compte connecté. | Passer le focus dans `onClose` ou après `await titanShell.confirm(…)`, puis dans un `requestAnimationFrame` après `render()`. |

### Mineurs

| id | sév. | plateforme | fichier:ligne | constat | preuve | correction proposée |
|---|---|---|---|---|---|---|
| C-13 | mineur | Web + Android | `js/core/directory.js:43, 46, 50, 51` | Cibles ou indices inexacts : « Réglages — Notifications, animations réduites » mène à `#reglages`, dont la section s'intitule « Confidentialité » (`profil.js:536`) ; « Coaching » mène, sur Android, au `WebHub` générique ; « Quêtes et événements » mène, sur le Web, à `/social` (la Quête commune est au QG) ; « Sources connectées — Garmin… » cite Garmin alors que `screens.garmin` est fermé par défaut. | Lecture des ancres de `profil.js` et de `atelier.js`. | Ajuster les cibles (`#preferences` pour les réglages) et les indices selon les drapeaux. |
| C-14 | mineur | Web + Android | `fonctions.html:7, 26` ; `FonctionsScreen.tsx:34` | « Tout ce que TITAN permet de faire » promet trop : le répertoire compte 39 entrées alors que le registre en recense 269. Manquent notamment, sur le Web, la bibliothèque de parcours, le planificateur et les lieux (`parcours.js` derrière `screens.routes` / `screens.gps`), ainsi que Factions, Panthéon, Consultations, Moments, Carnet, Chroniques et, sur Android, Capsules et Rétro. | `D.ENTRIES.length` ; `docs/v2/b2/B2_REGISTRE_FONCTIONS.md`. | Écrire « Les principales fonctions de TITAN… », ou compléter le répertoire à partir du registre, chaque entrée avec son drapeau. |
| C-15 | mineur | Web | `js/app/fonctions.js:33-35` ; `css/ascension-app.css:6947` | Le bouton d'épinglage combine `aria-pressed` et un `aria-label` qui change (« Retirer… » quand il est pressé) : un lecteur d'écran annonce « Retirer Records des raccourcis, activé », ce qui est ambigu (motif déconseillé par l'APG). Avec `opacity: .45`, l'icône désactivée risque de passer sous le contraste de 3:1. | Lecture du code. | Garder un libellé fixe (« Épingler “Records” ») avec `aria-pressed`, ou garder le libellé changeant sans `aria-pressed`. Remplacer l'opacité par une couleur au contraste vérifié. |
| C-16 | mineur | Android | `mobile/src/components/SportPicker.tsx:31` ; `FonctionsScreen.tsx:38` | La mention « Sports au nom proche » et le nombre de résultats de Fonctions ne sont pas annoncés à TalkBack (pas de `accessibilityLiveRegion`), alors que le Web utilise `role="status"`. | Lecture du code. | `accessibilityLiveRegion="polite"` sur ces deux textes. |
| C-17 | mineur | Web | `js/app/pas.js:183` | Le lien « Voir le détail des pas » (`#qg-more-pas`) vise un `<details>` replié qui ne s'ouvre pas : aucun code de `qg.js` ne réagit à l'ancre, et l'ouverture automatique des navigateurs ne concerne que les *ancêtres* de la cible. | Aucune occurrence de `hashchange` ni de `location.hash` dans `qg.js`. | Ouvrir le pli au clic (`data-action`) ou viser `#qg-more-pas .asc-fold-body`. |
| C-18 | mineur | Web | `js/app/qg.js:593` | L'écouteur `storage` ne surveille que la clé du brouillon : une sortie démarrée ou arrêtée dans un autre onglet (`titan.gps.marker.v1:*`) ou un chronomètre lancé (`titan_seance_timer_v3:*`) ne met pas le QG à jour. | Lecture du code. | Ajouter `D().outingKey()` et la clé du minuteur à la condition. |
| C-19 | mineur | Android (drapeau ouvert) | `linking.ts:20-24` ; `HomeScreen.tsx:244` | `titan://communaute` et la ligne « Ma communauté » du QG ouvrent l'écran `Community` de la pile, pas l'onglet `CommunityTab` : deux écrans Communauté coexistent, et l'onglet n'est pas sélectionné. § 3 : « `titan://communaute` ouvre l'onglet ». | Lecture du code. | Quand `nav_b1` est ouvert, naviguer vers `Tabs › CommunityTab` en transmettant les mêmes paramètres. |
| C-20 | mineur | Web + Android | `js/core/sports.js:283-301` ; `js/app/seance.js:521` | La tolérance d'une faute ne couvre pas les synonymes de requête (« courrir » donne 0 résultat, alors que « courir » en donne). La limite reste à 12 résultats, alors que B1 (P1-3, § 11) demandait 40. L'annonce Web juxtapose deux phrases : « Sports au nom proche : Les 12 premiers sports : précise pour affiner ». | `S.search("courrir")` → []. | Appliquer la tolérance aux clés de synonymes. Décider de la limite. Reformuler en « 12 sports au nom proche, précise pour affiner ». |
| C-21 | mineur | Web | `js/app/shell.js:379, 437` | Le passage de `flagsOwner = null` à `undefined` modifie le comportement de **tous** les drapeaux pour un visiteur, quel que soit `nav_b1` : les drapeaux en cache du visiteur s'appliquent avant le réseau. Chez un compte connecté, ils peuvent aussi s'appliquer brièvement avant `account-changed`. C'est plutôt une correction, mais elle n'est pas mentionnée comme changement drapeau fermé. | Lecture de `doRefreshFlags`. | Le noter dans le journal B2. Si l'effet n'est pas voulu, réserver la lecture du cache `anon` au visiteur confirmé. |
| C-22 | mineur | Web + Android | `netlify.toml:209-219` ; `tools/build-public.mjs:179` ; `linking.ts:31` | `/fonctions` (Web) et `titan://fonctions` (Android) sont accessibles drapeau fermé, en tapant l'adresse ou par lien. La page est aussi préchargée par le service worker pour tous. Aucune fonction n'est masquée à tort et le répertoire respecte les drapeaux, mais c'est une surface nouvelle drapeau fermé. | Captures `b1nav-fonctions-navOff-*` (non suivies). | Accepter explicitement (préférable : c'est sans risque), ou rediriger vers `/aujourdhui` tant que le drapeau est fermé. |
| C-23 | mineur | Web (drapeau ouvert) | `js/app/shell-nav.js:158-163` | Sur téléphone, `.asc-me` devient la seule entrée vers Profil, mais sa cible fait **40 px** de haut (moins de 44, § 10.9). | Mesuré : 132 × 40 px à 320 px. | `min-height: 44px` sur `.asc-me`. |
| C-24 | mineur | Web | `js/app/qg.js` (rendu) | À 320 × 568 (visiteur, drapeau ouvert), le bouton de la dalle (y = 615-674) est sous la ligne de flottaison : § 10.1 (« première vue sans défilement : pas du jour et une seule dalle ») n'est que partiellement atteint. § 10.1 ne fixe pas la hauteur. | Mesuré. | Raccourcir la peinture et l'accueil sous 600 px de haut, ou préciser la hauteur de référence dans § 10.1. |
| C-25 | mineur | Android | `HomeScreen.tsx:200` ; `mobile/__tests__/screens.test.tsx:217-220` | Les pas (`TodayStrip`) sont placés **après** la dalle, alors que § 6.1 les met avant. Le test « les pas du jour sont dans la première vue » vérifie seulement la présence de `today-strip`, pas sa position ni la première vue. | Lecture du code. | Tester l'ordre des éléments (dalle et pas avant `DiscoveryBanner`) ou leur position à 320 dp. |
| C-26 | mineur | Web | `js/app/fonctions.js:12` | Les raccourcis d'un visiteur (`titan_pins_v1:anon` ou `guest_*`) ne passent pas au compte créé ensuite. L'isolation entre comptes est correcte ; l'utilisateur perd seulement ses raccourcis à l'inscription. | Lecture du code. | Les migrer dans `importGuestSessions`, ou le dire dans l'interface. |

## 3. Tests modifiés : contrat ou affaiblissement ?

| Test | Modification | Verdict |
|---|---|---|
| `tests/e2e/qg-context.e2e.mjs:244-256` | L'ordre « rang avant action » devient « action avant rang ». | Changement de contrat **mal justifié** : il cite § 6, qui dit l'inverse (voir C-09). Les autres assertions (une ligne, aucun chevauchement, dans l'écran) sont intactes. À arbitrer. |
| `tests/release-safety.test.mjs:195` | `'fonctions'` ajouté à la liste des pages. | **Légitime.** `build-public.mjs:179-190` exige que chaque page de `APP_PAGES` existe. La nouvelle liste contient l'ancienne. |
| `mobile/__tests__/navigationMotion.test.tsx:15-16` | Simulation de `useServerFlag: () => false`. | **Légitime.** Le test n'a pas de `QueryClientProvider` et `Tabs` lit désormais un drapeau. Les assertions de mouvement sont inchangées. Le test ne couvre que le drapeau fermé : le mouvement avec la navigation A n'est pas testé. |
| `mobile/__tests__/screens.test.tsx` (ajouts) | 4 nouveaux tests. | Tests d'ajout. Celui des pas « en première vue » est faible (voir C-25). Celui de l'abandon du brouillon ne vérifie pas le minuteur (voir C-06). |
| `tests/shell-nav.test.mjs` (ajout) | Navigation A, autre compte, cache abîmé. | Ajout correct. Le basculement au chargement n'est pas couvert (voir C-04). |
| `tests/e2e/smoke.e2e.mjs:3567` (modifié pendant la revue, hors commit) | Pages qui chargent `shell.js` : 19 → 20. | **Légitime.** `fonctions.html` charge `shell.js`. Le test continue de parcourir chaque page qui charge `shell.js`. |
| `tests/e2e/nav-b1.e2e.mjs` (nouveau) | Visiteur seulement. | Utile, mais : pas de test de troncature du titre (C-03), pas de compte mémorisé (C-04), pas de « / » sur la sortie GPS (C-02). |

Aucune suppression de cas de test n'a été constatée : `git diff` sur `tests/` et `mobile/__tests__` ne retire que les deux lignes remplacées ci-dessus.

## 4. Critères B1 § 10 que ces changements revendiquent

| § 10 | Revendiqué par | État |
|---|---|---|
| 1. QG : pas et une seule dalle en première vue, ordre du § 6.1, e2e sur 5 contextes | commits SIM-04, commentaires `pas.js` et `HomeScreen.tsx` | **Partiel.** L'ordre diffère du § 6.1 (rang, C-09 ; pas sur Android, C-25). Bouton de dalle sous la ligne de flottaison à 320 × 568 (C-24). Pas d'e2e sur les 5 contextes : seuls les tests unitaires de `qg-resume.test.mjs` existent. |
| 2. Au plus 5 destinations, aucun libellé tronqué à 320 px | `shell-nav.js` (« navigation A de B1 § 4-5 ») | Onglets : **tenu**. Titre de la barre du haut : **tronqué** (C-03). |
| 3. Communauté au premier rang **avec badge** | commentaires de `shell-nav.js:71-74` et `Tabs.tsx` | **Non tenu** : aucun badge sur l'onglet Communauté, ni sur le Web ni sur Android. Le badge des envois en attente est passé sur Journal. |
| 5. Séance : fautes tolérées et **signalées** | SIM-05 | **Tenu** sur le Web (`role="status"`). Sur Android, la mention est affichée mais pas annoncée (C-16). Les 42 requêtes ont toutes un résultat (évaluation relancée). |
| 6. GPS : sortie remontée au QG **et dans Séance** ; `titan://seance-live` fonctionne | SIM-04, FF-01 | QG : **tenu**. Séance : **non tenu** (rien dans `RecordScreen` ni dans `/training`). Le lien fonctionne, mais **contourne `screens.live`** (C-01). |
| 9. Accessibilité : cibles de 44 px et plus, ordre du focus | — | Écarts : C-02 (2.1.4), C-05 et C-12 (2.4.3), C-23 (cible de 40 px). |
| 10. Conservation (§ 9) | `shell-nav.js` (« nothing here removes a route ») | **Tenu.** Toutes les destinations restent atteignables (voir § 5 ci-dessous), mais en plus de touchers sur Android (C-11). |

Non couverts et non revendiqués : § 10.4 (commutateur Coach), § 10.7 (Aventure) et § 10.8 (Atelier). Ils sont mentionnés pour mémoire seulement.

## 5. Vérifié et jugé correct

- **Drapeau fermé, aucune différence de navigation** :
  - Web, mesuré : onglets `QG|Progrès|Séance|Aventure|Profil`, pas de `.asc-find`, « / » sans effet ;
  - Android : `navB1.test.tsx`, cinq onglets inchangés ;
  - un cache abîmé ou le cache d'un autre compte laisse le drapeau fermé (`shell-nav.test.mjs`).
- **Aucune route supprimée** :
  - `netlify.toml` n'ajoute que `/fonctions` ;
  - `Progress` et `Profile` restent déclarés comme onglets cachés, donc `titan://progres`, `titan://profil` et l'avatar du QG fonctionnent ;
  - le menu « Plus » du Web est conservé, de façon prudente, alors que § 9 prévoyait de le supprimer.
- **Liens anciens** :
  - `titan://seance-live` sans sport → onglet Séance ;
  - `/training?mode=hub` → même comportement que `mode=import` ;
  - `/journal?log=` → même comportement que `?session=` ;
  - `/journal?sport=` → filtre sur le nom du sport ;
  - `/profile#maitrise` → la section existe (`profil.js:105`) ;
  - `/sortie?sport=` → `GpsRecord` sur Android, avec repli sur Séance sans sport ;
  - Android, « Mes objectifs » → écran `Goals` (FF-04 corrigé).
- **Sûreté des données et isolation entre comptes** :
  - le marqueur GPS (`titan.gps.marker.v1:<id>`) est relu strictement (`owner === id`, statut connu, sport connu) et retiré quand aucun enregistrement n'est utilisable (`sortie.js:1142`) ;
  - les raccourcis sont rangés sous la même clé par compte sur `/fonctions` et au QG (`state.user.id || "anon"`) ;
  - le cache des drapeaux est séparé par compte ;
  - Web, « Écarter » : confirmation avec bouton danger et focus sur « Annuler » ; seuls le brouillon et le minuteur de ce compte sont effacés, jamais une sortie GPS ;
  - Android, « Écarter » : bouton « Garder » ; le test prouve que rien n'est effacé avant la confirmation ; le message propre au brouillon GPS (« La trace reste dans Mes parcours ») est exact (`queueRoute` et `saveRouteOffline` dans `GpsRecordScreen.tsx:242-247`).
- **Priorités et vérité de la dalle** :
  - la sortie passe avant le brouillon sur les deux plateformes ;
  - le Web ne dit jamais « en cours » (la page n'enregistre pas en arrière-plan) ;
  - sur Android, « en cours » correspond à un enregistrement réel : une sortie dont le service a disparu repasse en pause, marquée interrompue (`gpsRecorder.ts:327-335`) ;
  - un brouillon vide (seulement le sport ou les valeurs par défaut) n'est plus proposé.
- **Recherche de sports** :
  - un sport trouvé tel qu'écrit n'est jamais mêlé à un voisin proche (« padel » ne propose que Padel) ;
  - tous les résultats approchés sont marqués ;
  - « vlo » donne 0 résultat au lieu d'une devinette.
- **Taille des cibles** :
  - `fn-pin` : 44 × 44 ;
  - `.qg-hero-second` : hauteur minimale de 44 px ;
  - `.qg-glance` : 48 px ;
  - loupe et « Plus » : 44 × 44 (mesurés).
- **Cohérence** : le cœur partagé (`directory.js`, `progress.js`, `sports.js`) est identique sur le Web et dans `mobile/src/core/web`.
- **Règles du propriétaire** : aucune nouvelle règle commerciale ni barrière payante ; fixtures sans données personnelles réelles (« Sam », « owner-a », `REFERENCE_NOW`) ; aucun drapeau désactivé ni test supprimé pour obtenir un passage au vert.
- **Suites de tests** : `pnpm test` 1328/1328 ; `jest` 52/52 sur les fichiers touchés.

## 6. Verdict

**Ne pas ouvrir `screens.nav_b1` en l'état, et corriger C-01 avant toute diffusion de l'application Android.** C-01 est actif même tous drapeaux fermés : le nouveau lien `titan://seance-live/<sport>` contourne `screens.live`, ce que les règles du propriétaire interdisent.

Le travail est sain sur l'essentiel :
- drapeau fermé, la navigation ne change pas ;
- aucune route n'est perdue ;
- les priorités du QG sont honnêtes ;
- l'isolation entre comptes est correcte ;
- la recherche tolérante ne mélange pas deux disciplines.

Avant d'ouvrir la navigation A :
- corriger les majeurs Web : C-02 (raccourci « / » : WCAG 2.1.4 et sortie GPS), C-03 (titres tronqués à 320 px), C-04 (bascule de la navigation au chargement), C-05 et C-12 (focus) ;
- corriger les majeurs Android : C-10 (onglets sous la barre d'état, à confirmer sur appareil) et C-11 (Profil et Progrès moins accessibles) ;
- corriger les écarts de vérité ou de données : C-06 (chronomètre non effacé sur Android), C-07 (« Lecture en cours… » après un échec) et C-08 (entrée d'import promise sous drapeau fermé) ;
- faire trancher C-09 par le propriétaire, et remettre l'assertion e2e en accord avec § 6.1, ou modifier § 6.1.

Les critères § 10.3 (badge Communauté) et § 10.6 (sortie remontée dans Séance) restent à livrer.
