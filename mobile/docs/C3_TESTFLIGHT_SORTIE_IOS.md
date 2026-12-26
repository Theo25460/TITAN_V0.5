# C3 — TestFlight & sortie iOS (V2.1)

Date : 08/12/2026. Branche : `ccr-6654920d-rftcni`. Base : C2 `710ee76619c52287ed0afa9133c34b32484856b6` (avance rapide, aucun
conflit). PR **brouillon** #168 (https://github.com/Theo25460/TITAN_V0.5/pull/168), ouverte avec l'accord du propriétaire
uniquement pour démarrer la compilation macOS gratuite : **jamais à fusionner**. Exécution : session Claude Code cloud (Linux),
modèle `claude-opus-5-5`, effort high.

## 0. Verdict

**PARTIEL — rien n'est signé, distribué, soumis ni publié.** Le build iOS est compilé sans signature sur un runner macOS
GitHub (§2) et la préparation de sortie est livrée (conformité, confidentialité, fiches, notes de revue, TestFlight, checklist).
La recette sur iPhone, TestFlight et la soumission restent **bloquées** par des accès externes : aucune adhésion Apple Developer
Program, aucun Team ID, aucun certificat ni profil, aucun iPhone ni Mac relié à cette session, aucun testeur. La promesse de
sortie iOS FR/EN/DE n'est **pas** tenue tant que ces blocages et les P1 du §11 ne sont pas levés.

| Étape | État au 08/12/2026 |
|---|---|
| Conçu | oui |
| Codé (corrections C3) | oui (§5) |
| Intégré au candidat | oui, branche C3 (au-dessus de C2) |
| Testé automatiquement | oui (§13) |
| Compilé iOS (Xcode, non signé) | **oui** : iPhone arm64 et simulateur, exécution 48004222513 (§2) |
| Lancé au simulateur iOS | **oui** : iPhone 17 / iOS 26.5, accueil affiché FR/EN/DE, aucun plantage (§2, `docs/c3-captures`) |
| Signé | **non** : aucun compte Apple Developer |
| Testé sur iPhone / par un humain | **non** |
| Distribué TestFlight | **non** |
| Soumis à Apple / approuvé | **non** / **non** |
| Fusionné dans `main` | **non** |
| Publié (App Store, site) | **non** |
| Migrations / drapeaux en production | **aucun** changement (la migration de signalement de guilde reste proposée, `guild_report_v1` éteint) |

## 1. Accès vérifiés

| Accès | Constat | Conséquence |
|---|---|---|
| Mac / Xcode | aucun ordinateur relié (`list_computer_folders` vide) | compilation par le workflow `ios-native.yml` (runner `macos-26`) |
| iPhone | aucun | recette appareil impossible : plan prêt (§10) |
| Apple Developer Program | aucune trace (pas de `TITAN_APPLE_TEAM_ID`, pas de secret de signature, pas d'App ID) | pas de signature, pas de TestFlight |
| App Store Connect | aucun accès | fiches, étiquettes et notes prêtes à coller (§6–§9) |
| Serveur de recette / production | site `titan-app.fr` non joignable depuis le bac à sable (proxy) | constats de production lus dans les journaux CI |
| Coût | 0 € engagé ; runner macOS gratuit (dépôt public) | l'adhésion Apple (99 USD/an) reste une décision du propriétaire |

## 2. Build iOS reproductible (non signé)

Workflow `.github/workflows/ios-native.yml` (C1, complété en C3) : `npm ci` → `expo prebuild --platform ios --clean` →
`ios:preflight` → `pod install` → `xcodebuild` Release (iPhone arm64 sans signature, et simulateur) → contenu de l'app
(taille, architecture, Info.plist, PrivacyInfo) → **scan de secrets du binaire** (`scripts/binary-secrets.mjs`) → lancement
au simulateur (25 s sans plantage) → **captures du build réel** FR/EN/DE sur grand écran (Pro Max), petit écran (iPhone SE 3ᵉ gén.
375×667 pt si le runtime le propose) et taille de texte AX5 en allemand. Preuves : artefacts `ios-c3-device` et
`ios-c3-simulator` de l'exécution.

Exécutions : **48004222513** (commit `288edd4`, `success`) et **48022209902** (commit `6c29cf7`, `success`, simulateur signé ad hoc),
https://github.com/Theo25460/TITAN_V0.5/actions/runs/48022209902 — runner macOS 26.7.2, **Xcode 26.6**, SDK iOS 26.5,
CocoaPods 1.17.0.

| Tâche | Résultat |
|---|---|
| `expo prebuild` + pré-contrôle iOS | 32/32 |
| `pod install` | OK (agrégation du manifeste de confidentialité par Expo) |
| `xcodebuild` Release **iPhone arm64, sans signature** | **BUILD SUCCEEDED** — `TITAN.app` 51 Mo, binaire `arm64`, `main.jsbundle` 9,0 Mo (Hermes), 8 polices, `PrivacyInfo.xcprivacy` avec les 5 types collectés, `CFBundleIdentifier fr.titanapp.app`, `1.0.0 (1)`, `MinimumOSVersion 16.4`, `ITSAppUsesNonExemptEncryption false`, `UIBackgroundModes [location]`, texte de localisation TITAN |
| `xcodebuild` Release **simulateur** | **BUILD SUCCEEDED** |
| Lancement au simulateur (iPhone 17, iOS 26.5) | processus vivant après 25 s, **aucun rapport de plantage** (avant et après les captures) |
| Scan de secrets du `.app` (132 fichiers iPhone, 161 simulateur) | aucun secret serveur. **Limite** : le bundle compilé est du bytecode Hermes où le scan n'a pas retrouvé non plus la clé publique `anon` ; la preuve de référence reste le scan du bundle JS en clair (§6) |
| Captures, 1ʳᵉ tentative (simulateur **sans aucune signature**) | 7 captures, toutes sur l'**écran de lancement** même après 25–30 s (vignettes de l'exécution 48012160834) |

**Diagnostic de l'écran de lancement (exécution 48022209902, commit `6c29cf7`, `success`).** Simulateur signé **ad hoc**
(« Sign to Run Locally », sans compte Apple, comme `expo run:ios`) : le journal de l'app montre les lectures du trousseau
(`SecItemCopyMatching`, session Supabase via expo-secure-store) puis l'app affiche l'**accueil** à 25 s et à 60 s ; aucune
erreur JavaScript ni plantage. Cause : une app de simulateur **non signée** n'a pas de trousseau utilisable et l'attente de la
session laisse l'écran de lancement. Ce n'est pas un défaut de l'app livrée (un build TestFlight est signé), mais c'est à
**revérifier sur iPhone** avec le build signé. Le workflow signe désormais le simulateur ad hoc ; l'iPhone reste non signé.

Captures du build réel (vignettes du journal, `docs/c3-captures/`, 9 fichiers) : accueil en **FR, EN, DE** sur iPhone 17 Pro
Max (6,9") et iPhone SE 3ᵉ gén. (375×667 pt), et en allemand avec la taille de texte **AX5**. Langues correctes (argument
`-AppleLanguages`), identité B3 conservée (logo, typographies, fond, boutons cyan). Écarts relevés : C3-P2-3 (titre allemand
coupé au milieu d'un mot en AX5 : « Anstrengun / g »), C3-P2-4 (sur SE en français, « J'ai déjà un compte » sous la ligne de
flottaison, atteignable par défilement). Écrans connectés non capturés (pas de compte de démonstration ni de pilotage).

Artefacts (30 jours) : `ios-c3-device`, `ios-c3-simulator` sur la page de l'exécution (non téléchargeables depuis le bac à sable :
stockage d'artefacts bloqué par le proxy).

Autres workflows sur la PR (même commit) — **non causés par C3** (C3 ne touche ni le site ni un chemin Android) et jamais
rejoués en entier sur C2 :
- `Qualite` 48004222888 : migrations sur réplique vide OK, tests et build public OK, bouclier SEO Deploy Preview OK ;
  **Parcours navigateur : 8 échecs** (aventure 1440 px, « Voir le détail des pas » du QG, 6 personas « rien de plus large que
  l'écran / cible trop petite » à 320 px, petit téléphone, tablettes, pliants) → C3-P1-7.
- `Android natif` 48004222453 : types et tests OK, APK/AAB release OK ; **parcours émulateur Maestro en échec**
  (`01-first-session` : « tour is visible » faux ; `03b-gps-recording` : « tab-record is visible » faux) → C3-P1-8.
- `Sonde production` / `Audit du site publié` : échec attendu, la production ne contient pas encore les pages EN/DE (§7).

Ce que ce build ne prouve pas : signature, comportement sur iPhone réel (GPS écran verrouillé, VoiceOver, clavier, mémoire,
fluidité), parcours connectés au-delà de l'écran d'accueil (le simulateur n'est piloté que pour le lancement et les langues).

## 3. Recette UX/UI iOS (B3, C1, C2)

Référence : composants et jetons B3 (`mobile/src/theme/tokens.ts`, `DESIGN.md`), adaptations C1 (§5 de
`IOS_ARCHITECTURE_C1.md`) et C2 (§4 de `C2_PORTAGE_LANGUES.md`), captures C2 (`docs/c2-captures`, aperçu Web).

| Critère | Vérifié ici | Restant (appareil) |
|---|---|---|
| Identité TITAN (polices, couleurs, icône, écran de lancement) | 8 polices, fond `#05070A`, écran de lancement et accueil du build réel conformes à B3 (§2) | rendu réel des graisses sur iPhone (C1 P2-6) |
| Hiérarchie, navigation | inchangées depuis C2 (mêmes écrans Android/Web, onglets natifs) | parcours complet au doigt |
| Lisibilité, petits écrans | accueil du build réel sur SE 375×667 pt en FR/EN/DE (§2) : lisible, 2ᵉ bouton sous la ligne de flottaison en FR (C3-P2-4) | SE réel, écrans connectés ; écran de niveau dépassant de 23 px (C2-P2-9) |
| Grandes polices (Dynamic Type) | accueil allemand en AX5 (§2) : le texte suit la taille système, titre coupé au milieu d'un mot (C3-P2-3) | tous les écrans en AX5 |
| VoiceOver | libellés traduits (tests Jest C2) | **non testé** |
| Réduire les animations | respect conservé (C2) | **non testé** |
| Hors ligne / reprise | `iosFreeLoop` (Jest, plateforme iOS) : un seul envoi, même `client_event_id` | mode avion réel, fermeture forcée |
| Textes FR/EN/DE | 0 clé manquante ; EN/DE **non relus** par un humain | relecture native + vérification à l'écran |
| Poids, fluidité | taille du `.app` (§2) ; bundle JS iOS 5,9 Mo + 1,3 Mo d'images | Instruments sur iPhone (séance GPS 60 min, aventure, partage) |

Aucune refonte ni production graphique : les seules modifications d'écran sont deux formulations iOS (§5).

## 4. Conformité Apple (App Review Guidelines datées du 16/10/2026, relues le 08/12/2026)

Sources : https://developer.apple.com/app-store/review/guidelines/ (1.2 lu mot à mot ; 3.1.x, 4.8 et 5.1.1 via un extrait de
la page) et https://developer.apple.com/news/upcoming-requirements/ (Xcode 26 / SDK iOS 26 exigés depuis le 28/04/2026 : le
runner `macos-26` les fournit ; questions d'âge à jour depuis le 31/01/2026).

| Règle | Constat | Verdict |
|---|---|---|
| **1.2 Contenu utilisateur** | visibles sur iPhone sans drapeau : pseudos (24 car.) des demandes d'ami, des membres de guilde, des amis, des duos ; titres/détails des Moments (90/140 car.) ; titres de défi (y compris par lien ouvert) ; noms des coachs/sportifs. **Aucune action « Signaler » accessible sur iOS** (seul le chat de guilde en a une, masqué tant que la migration proposée n'est pas appliquée) ; **blocage** seulement depuis la liste d'amis ; serveur : nettoyage de caractères et longueur, **aucun filtre de mots** ; contact et règles publiés (e-mail support, /regles-communaute) | **non conforme en l'état → C3-P1-6, arbitrage** (détail §4 bis) |
| 2.1 Compte de démonstration | procédure §8, aucune donnée personnelle | prêt, compte à créer par le propriétaire |
| 2.3.10 Autres plateformes | C3 corrige les 2 textes iOS qui nommaient Google Play et Santé Connect (§5) ; fiches App Store sans mention (test) | conforme (contrôle automatique) |
| 3.1.1 Achats | iOS : aucun prix, aucun bouton d'achat, aucun lien vers une offre (TITAN+, Coach) ; drapeau Billing refusé par le pré-contrôle | conforme |
| **3.1.3(b) Multiplateforme** | un abonné Android/Web garde sur iPhone les avantages payants (notes 600 caractères, métriques avancées, page « Formule active ») alors qu'**aucun achat intégré Apple** n'existe : la règle n'autorise l'accès à un achat fait ailleurs que si l'offre est **aussi** vendue en achat intégré | **non conforme en l'état → P1-C3-1, arbitrage** |
| 4.8 Connexion | Google jamais proposé sur iOS (drapeau refusé) ; compte TITAN propre + découverte anonyme | conforme (exemption « propre système de comptes ») |
| 5.1.1(v) Suppression | dans l'app (Réglages › Compte › Supprimer), même fonction serveur que le site | conforme (à rejouer sur iPhone) |
| 5.1 / confidentialité | manifeste complété (§6), aucun pistage, aucun SDK publicitaire ou analytique lié sur iOS, aucun secret serveur dans le bundle | conforme (déclarations ASC à saisir) |

## 4 bis. Règle 1.2 — inventaire du contenu des autres membres sur iPhone

Audit en lecture du code mobile et des migrations (08/12/2026). Les drapeaux serveur sont éteints par défaut ; seuls le chat de
guilde (`GuildChat.tsx:33`) et le bouton d'offres Coach testent `Platform.OS`.

| Surface (visible sur iOS sans drapeau) | Fichier | Signaler | Bloquer |
|---|---|---|---|
| Demandes d'ami reçues (pseudo d'un inconnu ayant le code) | `CommunityScreen.tsx:163` | non | non (accepter/refuser) |
| Membres de guilde (rejoints par code) | `CommunityScreen.tsx:493` | non | non (le blocage ne retire pas d'une guilde) |
| Liste d'amis | `CommunityScreen.tsx:196` | non | **oui** (menu « … », `titan_block_user`) |
| Moments (titre 90, détail 140) et Moments du QG | `CommunityScreen.tsx:231`, `CommunityCards.tsx:85` | non | indirect (via l'ami) |
| Duo, défis (titre du créateur), aperçu de lien de défi | `DuoCard.tsx`, `CommunityScreen.tsx:297`, `ChallengeLinkCard.tsx:74` | non | non |
| Invitation par lien d'ami | `FriendLinks.tsx:59` | non | non |
| Coach / sportifs suivis | `CoachFollows.tsx:88`, `CoachScreen.tsx:126` | non | non (« arrêter le partage ») |
| Chat de guilde | `GuildChat.tsx:106` | oui (proposé) | oui | — masqué sur iOS |

Derrière des drapeaux éteints : clubs (description, annonces ; `titan_club_report_v1` existe côté serveur mais n'est pas appelé),
contenus coach (notes, programmes ; `titan_coach_message_report_v1` non appelé), intentions, cordée, résumé, classement.
Serveur : `titan_clean_social_text` / `titan_clean_state_username` retirent caractères de contrôle et `<>` et limitent la
longueur ; drapeaux `hidden` sur Moments et messages ; file de modération des comptes (suspension) ; **aucune liste de mots**.

Plan de correction proposé (à autoriser, hors périmètre « sans refonte » de C3 car il exige des fonctions serveur) :
1. Migration : `titan_content_report_v1` générique (pseudo/profil, Moment, défi, membre de guilde) sur le modèle de
   `titan_club_report_v1` (motif, limite horaire, copie du contenu, file admin, masquage) + filtre de mots FR/EN/DE appliqué par
   `titan_clean_social_text` et `titan_clean_state_username` ; appliquer aussi `20261207110100_guild_message_report.sql`.
2. App : action « Signaler » + « Bloquer » sur la fiche d'un joueur, chaque Moment, chaque défi et chaque demande d'ami ;
   le blocage masque aussi le joueur dans la guilde côté client.
3. Engagement de réponse documenté (règles de la communauté ; 72 heures depuis la décision du 26/12/2026, 24 heures avant) et file admin surveillée.
Alternative de lancement : masquer sur iOS les surfaces à texte libre (Moments, titres de défi, demandes d'ami par code) jusqu'au
point 1 — réduit la promesse sociale, à arbitrer.

## 5. Corrections C3 (code)

1. **Suppression du compte sur iOS** (`DeleteAccountScreen`) : la mise en garde nommait « Google Play » sur iPhone (règle 2.3.10).
   Nouveau texte iOS `settings.delete.subscriptionIos` : « Si tu as TITAN+, Coach ou Coach Ultra, résilie-le d'abord là où tu
   l'as souscrit : sinon il continue d'être facturé. » (EN/DE générés, non relus). Android inchangé. Ferme C2-P2-2.
2. **Carrière sur iOS** (`CareerScreen`) : la note des calories citait « Santé Connect » ; variante iOS
   `progress.career.caloriesIos` (« saisie, GPS, import »). Android inchangé.
3. **Manifeste de confidentialité** (`app.config.ts`) : `NSPrivacyCollectedDataTypes` (5 types, §6), annoncé par C1 pour C3.
4. **Pré-contrôle iOS** : 2 contrôles de plus (types collectés, aucun pistage) → 32 contrôles.
5. **Test** `__tests__/iosStoreCompliance.test.ts` (18 tests) : aucune autre plateforme ni prix dans les textes iOS et les fiches
   App Store FR/EN/DE, URL des fiches présentes dans le site du dépôt, manifeste conforme aux réponses ASC.
6. **Scan de secrets** `scripts/binary-secrets.mjs` : refuse clé privée, clé secrète Supabase, JWT autre que `anon`, jetons
   AWS/Stripe/GitHub/Slack, compte de service Google ; utilisé sur le bundle iOS local et sur le `.app` compilé (CI).
7. **Workflow** `ios-native.yml` : scan de secrets, simulateur signé ad hoc (sans compte Apple), captures du build réel par
   langue/écran/taille de texte avec vignettes dans le journal, extrait du journal de l'app, artefacts `ios-c3-*`.
8. **Preuves** `docs/c3-captures/` : 9 vignettes du build réel (accueil FR/EN/DE, SE et Pro Max, AX5).

## 6. Confidentialité : manifeste, SDK et réponses App Store Connect

SDK natifs liés sur iOS (autolinking) : modules Expo (application, asset, constants, crypto, document-picker, file-system, font,
haptics, image, keep-awake, linking, localization, location, notifications, secure-store, sharing, speech, splash-screen,
store-review, system-ui, task-manager), expo-iap (StoreKit 2, **inactif** : aucun produit), React Native (screens, safe-area,
svg…). **Non liés** : AdMob, Health Connect, compteur de pas. Aucun SDK d'analyse, de crash reporting ni de publicité.
Supabase (serveur TITAN, UE) reçoit les données du compte.

Réponses proposées pour **App Privacy** (à valider par le propriétaire, cohérentes avec `PrivacyInfo.xcprivacy`) :

| Type Apple | Collecté | Lié à l'identité | Pistage | Finalité |
|---|---|---|---|---|
| Coordonnées › Adresse e-mail | oui (compte) | oui | non | Fonctionnalité de l'app |
| Identifiants › Identifiant utilisateur (id de compte, pseudo) | oui | oui | non | Fonctionnalité de l'app |
| Santé et forme › Forme physique (séances, sports, durées, distances) | oui | oui | non | Fonctionnalité de l'app |
| Localisation › Position précise (séance GPS démarrée par le sportif, itinéraires enregistrés) | oui | oui | non | Fonctionnalité de l'app |
| Contenu utilisateur › Autre contenu (notes de séance, noms de guilde/défi, retours au coach) | oui | oui | non | Fonctionnalité de l'app |
| Santé (HealthKit), contacts, photos, historique d'achat, données d'usage, diagnostics, identifiant publicitaire | **non** | — | — | — |
| Diagnostics › Données de plantage : seulement si la migration `20261226060300` est appliquée avant la sortie | oui, si la personne touche « Envoyer un rapport » | non | non | Fonctionnalité de l'app |

« Données utilisées pour vous suivre » : **aucune**. Le support passe par l'app Mail (hors app). Si l'avis du propriétaire diffère
(ex. pseudo public = « Nom »), modifier à la fois ASC, `app.config.ts` et le test.

Absence de secret : bundle iOS local (`expo export:embed --platform ios`) → 45 fichiers scannés, seule la clé publique `anon` du
projet Supabase de production ; même contrôle sur le `.app` compilé (§2).

## 7. Fiches App Store, captures, URL

- Fiches FR/EN/DE : `mobile/docs/store/app-store.{fr,en,de}.md` (limites vérifiées par `check-store-limits.mjs`). EN/DE
  **traduites automatiquement, non relues** : langue à garder « en test » tant qu'une personne ne les a pas validées.
- Fidélité de la description : TITAN gratuit, sans publicité, sans achat sur iPhone, 260 sports, aventure, objectifs, GPX,
  guilde (le **chat** de guilde est masqué sur iOS), export et suppression du compte. Récits des mondes 2–4 encore en français
  dans l'app EN/DE (C2) : à dire dans les notes ou à traduire avant d'annoncer l'anglais et l'allemand complets.
- **URL EN/DE absentes de la production** : l'audit CI du site (exécution 48003073149, 08/12/2026) relève `/en/support`,
  `/en/privacy`, `/de/hilfe`, `/de/datenschutz`… comme absentes du sitemap de production : les pages C2 ne sont pas déployées.
  Ces URL doivent répondre avant de les saisir dans App Store Connect (sinon utiliser les URL françaises).
- **Captures App Store** : uniquement depuis le build iOS réel (simulateur ou iPhone), jamais depuis l'aperçu Web ni une
  maquette. Tailles exigées : 6,9" (1320×2868 ou 1290×2796) ; 6,5" facultative si 6,9" fournie. Les captures du workflow (§2)
  couvrent l'écran d'accueil par langue ; les écrans connectés (QG, séance, progression, aventure) restent à capturer sur le build
  signé avec le compte de démonstration (§8), en FR, EN et DE, après relecture des langues.

## 8. Notes pour l'examinateur et compte de démonstration

Compte : à créer par le propriétaire sur titan-app.fr avec une adresse dédiée (ex. alias `review-ios@…` du domaine du support),
pseudo neutre, aucune donnée réelle ; e-mail confirmé, accueil terminé, 3 séances fictives (course, musculation, vélo), une guilde
de test sans membre réel. Identifiants saisis **uniquement** dans App Store Connect (jamais dans le dépôt ni le document).

Texte proposé (FR, à coller dans « Notes ») :

> TITAN est un carnet d'entraînement qui transforme les vraies séances en progression (niveaux, aventure). L'app iPhone est
> gratuite : aucun achat intégré, aucun prix, aucune publicité, aucun lien d'achat. Connexion : compte TITAN (e-mail + mot de
> passe), aucun service de connexion tiers. Compte de démonstration ci-dessus ; « Découvrir » permet aussi d'essayer sans compte.
> Localisation « pendant l'utilisation » seulement, lue pendant une séance GPS que l'utilisateur démarre ; le mode d'arrière-plan
> `location` garde l'enregistrement écran verrouillé (indicateur bleu). Notifications locales seulement (rappels choisis).
> Suppression du compte : Profil › Réglages › Compte › Supprimer mon compte. Contenu des autres membres : [À COMPLÉTER après
> C3-P1-6 : où signaler et bloquer] ; règles publiées sur https://titan-app.fr/regles-communaute.
> Le chat de guilde n'est pas disponible sur iPhone dans cette version.

English version (same content) to paste for an English-speaking reviewer:

> TITAN is a training log that turns real workouts into progress (levels, adventure). The iPhone app is free: no in-app
> purchase, no price, no ads, no purchase link. Sign-in: TITAN account (email + password), no third-party login. Demo account
> above; "Discover" also lets you try without an account. Location is "while using" only, read during a GPS session the user
> starts; the `location` background mode keeps recording with the screen locked (blue indicator). Local notifications only.
> Account deletion: Profile › Settings › Account › Delete my account. Other members' content: [TO COMPLETE after C3-P1-6: where
> to report and block]; rules at https://titan-app.fr/regles-communaute. Guild chat is not available on iPhone in this version.

(La phrase « Formule active » reste vraie pour un abonné Android tant que P1-C3-1 n'est pas tranché ; adapter si la décision change.)

## 9. TestFlight — instructions (à exécuter par le propriétaire, aucune étape faite ici)

1. Adhérer à l'Apple Developer Program à titre individuel (décision A6, 99 USD/an) ; lancer la vérification « trader » UE (DSA).
2. Certificates, IDs & Profiles : App ID `fr.titanapp.app`, **aucune capacité** (pas de push, pas d'App Groups).
3. Certificat « Apple Distribution » : CSR générée sans Mac (`openssl req -new -newkey rsa:2048 -nodes -keyout titan.key -out titan.csr`),
   certificat téléchargé, `.p12` exporté (`openssl pkcs12 -export`). Profil « App Store » pour `fr.titanapp.app`.
4. Clé API App Store Connect (rôle « App Manager ») pour l'envoi.
5. Secrets GitHub (jamais dans le dépôt) : `IOS_DIST_P12_BASE64`, `IOS_DIST_P12_PASSWORD`, `IOS_PROFILE_BASE64`,
   `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8_BASE64`, variable `TITAN_APPLE_TEAM_ID`.
6. Ajouter au workflow une tâche « archive signée » (`xcodebuild archive` + `-exportArchive` méthode `app-store-connect`) puis
   `xcrun altool --upload-app` ou `notarytool`/Transporter avec la clé API ; `TITAN_IOS_BUILD_NUMBER` strictement croissant,
   `TITAN_VERSION_NAME=1.0.0`. **Non codé ici** : sans compte, la tâche ne pourrait être ni testée ni signée.
7. App Store Connect : créer l'app (nom « TITAN — Ton sport réel », langue principale français, SKU `titan-ios`), répondre à
   l'export (déjà `ITSAppUsesNonExemptEncryption = false`).
8. TestFlight **interne** : groupe « Équipe TITAN » (jusqu'à 100 membres du compte), sans revue. Testeurs autorisés seulement.
9. TestFlight **externe** (revue bêta) seulement après la recette §10, la checklist §9 bis et l'accord du propriétaire.

## 9 bis. Checklist App Store Connect (aucune case cochée par cette session)

- [ ] Adhésion Apple Developer Program active, statut « trader » UE confirmé (adresse, téléphone, e-mail affichés)
- [ ] Accords : « Free Apps » (et « Paid Apps » seulement si l'option (b) de C3-P1-1 est retenue)
- [ ] App créée : bundle `fr.titanapp.app`, SKU, langue principale français, catégorie Santé et forme (secondaire : Sport)
- [ ] Classification par âge : questionnaire 2026 (contenu utilisateur et échanges entre membres = oui ; aucune violence, jeu
      d'argent ni contenu médical) ; pas de publicité
- [ ] App Privacy : réponses §6, URL de confidentialité qui répond (FR, et EN/DE une fois déployées)
- [ ] Prix : **gratuit** ; disponibilité : pays choisis par le propriétaire (UE seulement après le statut trader)
- [ ] Fiches FR/EN/DE collées depuis `docs/store/` après relecture humaine (EN/DE) ; mots-clés ; URL support/marketing
- [ ] Captures 6,9" par langue issues du build réel (§7) ; aucune capture d'aperçu Web ni de maquette
- [ ] Notes pour l'examinateur (§8) complétées après C3-P1-6 ; compte de démonstration saisi ; contact de revue
- [ ] Build : version `1.0.0`, numéro de build croissant, chiffrement « non exempt » = non (déjà déclaré dans Info.plist)
- [ ] TestFlight interne passé sans P0/P1 sur 2 iPhone, 3 langues (§10)
- [ ] C3-P1-1 et C3-P1-6 traités ; accord explicite du propriétaire pour soumettre
- [ ] Publication **manuelle** après approbation (pas de publication automatique) ; annonce iOS seulement après la mise en ligne

## 10. Recette sur appareil — plan (non exécuté, aucun iPhone)

Appareils : un petit écran (iPhone SE 2ᵉ/3ᵉ gén. ou 13 mini) et un grand (Pro Max), iOS 26 ; si possible un iOS 16.4–17.
Langues : FR, EN, DE (réglage iOS par app). Chaque ligne × appareils × langues ; résultat consigné avec capture.

| # | Parcours | Attendu |
|---|---|---|
| 1 | Inscription e-mail, confirmation, accueil | compte créé, retour à l'app, onboarding avec « Retour » |
| 2 | Mot de passe oublié → lien → nouveau mot de passe | connexion avec le nouveau mot de passe |
| 3 | Pas de Google, pas de Sign in with Apple | seul le compte TITAN est proposé (4.8) |
| 4 | Première séance (saisie) → reçu → journal → progression | un seul reçu, XP une seule fois |
| 5 | Séance GPS 20 min écran verrouillé | trace continue, indicateur bleu, aucune demande « toujours » |
| 6 | Mode avion : saisir 2 séances, fermer l'app, relancer, réseau | 2 envois, aucun doublon (même `client_event_id`) |
| 7 | Réinstallation (Trousseau) | reconnexion ; file en attente non dupliquée |
| 8 | Compte supprimé sur le Web puis ouverture iOS | déconnexion propre, message clair |
| 9 | Même compte iPhone → Android → Web | mêmes séances, même XP, aucune double séance |
| 10 | Abonné TITAN+ Android sur iPhone | **selon décision P1-C3-1** |
| 11 | Fonctions différées (pas, HealthKit, achats, chat de guilde, offres Coach) | absentes ou expliquées, jamais promises |
| 12 | Signalement et blocage d'un joueur, règles accessibles | action confirmée, joueur masqué |
| 13 | Notifications locales (rappel) : demande au bon moment, refus géré | aucun push distant |
| 14 | VoiceOver sur QG, saisie, résultat, Réglages | ordre et libellés corrects dans les 3 langues |
| 15 | Texte AX5, Réduire les animations, Contraste accru | aucun texte coupé bloquant, animations réduites |
| 16 | Suppression du compte dans l'app | compte supprimé, données effacées (5.1.1(v)) |
| 17 | Mémoire/batterie (Instruments) : GPS 60 min, aventure, partage d'image | pas de fuite, pas de plantage |

## 11. Anomalies

| Id | Gravité | Anomalie | État |
|---|---|---|---|
| C3-P1-1 | P1 (conformité, bloque la soumission) | 3.1.3(b) : avantages TITAN+ achetés ailleurs ouverts sur iPhone sans achat intégré Apple | arbitrage propriétaire (§12) |
| C3-P1-2 | P1 | Aucun compte Apple Developer : ni signature, ni TestFlight, ni App Store Connect | externe |
| C3-P1-3 | P1 | Aucune recette sur iPhone (17 parcours §10), VoiceOver, AX5, GPS écran verrouillé | externe |
| C3-P1-4 | P1 | EN/DE non relus par un humain (app et fiches) | relecture |
| C3-P1-5 | P1 | Pages EN/DE (support, confidentialité, suppression) non déployées en production | déploiement Web à autoriser |
| C2-P1-3 | P1 | Chat de guilde masqué sur iOS (migration de signalement non appliquée) | arbitrage (inchangé) |
| C3-P2-1 | P2 | Récits des mondes 2–4 et textes serveur en français dans l'app EN/DE | ouvert (C2) |
| C2-P2-9 | P2 | Écran de niveau : dépassement de 23 px à 375 pt | ouvert |
| C2-P2-3 | P2 | Lien « espace coach sur le site » visible sur iOS (aucune offre ni prix) | arbitrage |
| C2-P2-2 | P2 | Mention Google Play à la suppression de compte sur iOS | **corrigé en C3** |
| C3-P1-7 | P1 (candidat, Web) | 8 parcours navigateur en échec dans la CI complète (§2) ; antérieur à C3 | à corriger avant fusion (hors C3) |
| C3-P1-8 | P1 (candidat, Android) | parcours émulateur Maestro `01-first-session` en échec (§2) ; antérieur à C3 | à corriger avant fusion (hors C3) |
| C3-P2-2 | P2 | Scan de secrets peu sensible au bytecode Hermes (la clé `anon` n'y est pas retrouvée) ; scan du bundle JS en clair = référence | ouvert (outillage) |
| C3-P2-3 | P2 | AX5 allemand : titre de l'accueil coupé au milieu d'un mot (« Anstrengun / g ») | ouvert (césure ou taille max du titre, sans refonte) |
| C3-P2-4 | P2 | iPhone SE, français : 2ᵉ bouton de l'accueil sous la ligne de flottaison | ouvert (défilement possible) |
| C3-P2-5 | P2 | L'app iOS s'annonce au serveur avec l'en-tête `x-titan-client: android-native` (`src/lib/supabase.ts`) | ouvert (sans effet utilisateur ; journaux serveur) |
| C3-P2-6 | P2 | Simulateur non signé bloqué sur l'écran de lancement (trousseau) ; à revérifier sur iPhone signé | diagnostiqué (§2) |
| C3-P1-6 | P1 (conformité, bloque la soumission) | 1.2 : pas de signalement sur iOS, blocage limité aux amis, pas de filtrage de mots (§4 bis) | arbitrage + migration serveur à autoriser |

Aucun P0 connu.

## 12. Décision de sortie et plan de correctifs

**Décision : NE PAS SOUMETTRE.** TestFlight interne possible dès que C3-P1-2 est levé (aucune revue). Soumission App Store
seulement après : C3-P1-1 et C3-P1-6 traités, recette §10 sur 2 iPhone en FR/EN/DE sans P0/P1, langues relues, URL EN/DE en ligne,
étiquettes de confidentialité saisies, compte de démonstration créé, accord explicite du propriétaire.

Arbitrage C3-P1-1 (aucun prix modifié ici) :
- **(a) recommandé pour un lancement rapide** : sur iPhone, ouvrir à tous le même périmètre gratuit (avantages TITAN+ non appliqués
  sur iOS, compte et données intacts, abonnement inchangé ailleurs), page « Formule » neutre. À coder après décision (quelques
  heures, tests compris) ; impact : un abonné Android a sur iPhone les limites gratuites.
- **(b) décision A1 d'origine** : vendre TITAN+/Coach en achat intégré Apple (StoreKit 2 + vérification serveur App Store Server
  API + notifications v2, nouvelle migration et fonction en production, accord « Paid Apps », commission 15 %/30 %). Plusieurs
  jours ; à faire avant la soumission.
- (c) laisser en l'état : risque de rejet 3.1.3(b) assumé (non recommandé).

Si la revue prend du retard : garder TestFlight pour les essais autorisés, publier Web/Android V2.1 s'ils sont validés et
autorisés, n'annoncer iOS qu'à sa publication effective, et ne pas annoncer EN/DE tant qu'ils ne sont pas relus.

## 13. Commandes et résultats (Linux, Node 22)

| Commande | Résultat |
|---|---|
| `git merge --ff-only 710ee76` (base C2) | OK, aucun conflit |
| `cd mobile && npm ci` | OK |
| `npx tsc --noEmit` | 0 erreur |
| `npx jest --ci` | **188/188 suites, 1 658/1 658 tests** (C2 : 187/1 639 ; + `iosStoreCompliance` 18 tests, + 1 cas iOS/Android) |
| `npm run i18n:check` | 0 traduction manquante |
| `node docs/store/check-store-limits.mjs` | OK (5 fichiers, 33 champs) |
| `pnpm test` (racine) | **1 360/1 360** |
| `npx expo prebuild --platform ios --clean --no-install` + `node scripts/ios-preflight.mjs --ios-dir ios` | **32/32** |
| `npx expo export:embed --platform ios --dev false` + `node scripts/binary-secrets.mjs` | bundle 5,9 Mo + 1,3 Mo d'images ; 45 fichiers ; seule la clé `anon` publique |
| Workflow macOS `ios-native.yml` | §2 |
| `curl https://titan-app.fr/...` | impossible (proxy du bac à sable) |

## 14. Arbitrages, coûts, étapes manuelles, limites

- Arbitrages : C3-P1-1 (a/b/c) ; C3-P1-6 (signalement/filtrage serveur ou masquage iOS) ; migration de signalement de guilde ; déploiement Web des pages EN/DE ; réponses App Privacy
  (§6) ; lien coach sur iOS ; adhésion Apple (99 USD/an).
- Coûts engagés : **0 €** (runner macOS gratuit, dépôt public). Aucun achat, aucune publication.
- Étapes manuelles : §9 (compte Apple, signature, TestFlight), §8 (compte de démonstration), §10 (recette appareil), relecture
  EN/DE (`review-*.csv` → `review.json`), captures depuis le build signé.
- Limites : pas de Mac, d'iPhone, de compte Apple ni de testeur ; parcours connectés non pilotés au simulateur ; le résumé des
  règles 3.1.x/4.8/5.1.1 vient d'un extrait de la page Apple (1.2 lu mot à mot). PR #168 = brouillon technique, ne pas fusionner.
- Prochaine mission : D1 — Optimisation & sobriété des ressources, à partir du dernier SHA validé (non exécutée ici).
