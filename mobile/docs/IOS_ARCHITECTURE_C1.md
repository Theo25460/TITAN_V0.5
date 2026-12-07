# V2.1 / C1 — Architecture iOS de TITAN (compatibilité, matrice, prototype de configuration)

- Date : 07/12/2026. Exécuté par Claude Code, modèle Claude Opus 5.5 (`claude-opus-5-5`), effort de session « high » (le
  « maximum » recommandé n'était pas celui de la session).
- Base : pointe de la branche B3 `claude/trusting-pascal-eakqbf`, SHA `e46b7a5d7abbb94703c88d34f349099467c79bd9`
  (07/12/2026 15:53 UTC). **Ce SHA n'est pas un « SHA B3 validé »** : l'onglet B3 est « EN COURS » sans compte rendu et la V2.0
  n'est ni validée ni publiée. Le prérequis de C1 n'est donc pas rempli ; ce document livre le travail indépendant du prérequis
  (aucune règle métier, aucun écran, aucune donnée n'est modifié) et devra être rejoué sur le SHA B3 final.
- Branche de travail : `claude/festive-mayer-z48rc1` (branche imposée par la session ; elle tient lieu de branche v2.1 dédiée).
- Rien n'est fusionné, publié, signé ni déployé. Aucun compte n'a été créé, aucune dépense engagée.

## 1. Ce qui est prévu, codé, testé

| Élément | Conçu | Codé | Testé automatiquement | Testé sur appareil |
|---|---|---|---|---|
| Bloc `ios` d'`app.config.ts` (bundle id proposé, build number, cible 16.4, iPhone seul, chiffrement, région `fr`, privacy manifest) | oui | oui | oui (Jest + projet Xcode généré + pré-contrôle) | **non** |
| Exclusion iOS d'AdMob (`react-native.config.js`) et d'expo-iap (`package.json › expo.autolinking.ios.exclude`) | oui | oui | oui (sortie de l'autolinking iOS) | non |
| Plugin `plugins/with-ios-hygiene.js` (retire droit push, mode `fetch`) + options iOS de `expo-location` / `expo-secure-store` | oui | oui | oui | non |
| Script `scripts/ios-preflight.mjs` (`npm run ios:preflight [-- --ios-dir ios]`) | oui | oui | oui (base : 2 échecs attendus ; prototype : 24/24) | sans objet |
| Étape CI Linux « iOS (C1) » dans `android-native.yml` (prebuild iOS, pré-contrôle, bundle Hermes iOS) | oui | oui | **non exécutée en CI** à la date du rapport | sans objet |
| Compilation Xcode / `pod install` / archive signée / TestFlight | oui (plan §9) | non | **non** (pas de macOS, pas de Xcode, pas de compte Apple) | non |
| Adaptations d'écrans iOS (clavier, achats, UGC, pas, GPS écran verrouillé…) | oui (§4–§6) | **non** (relève de C2) | non | non |

**Non-régression Android prouvée** : le projet `android/` généré par `expo prebuild --platform android` avec la nouvelle
configuration est **identique octet pour octet** à celui de la base (`diff -r` vide), l'autolinking Android est inchangé (30 modules
Expo + 10 modules React Native, dont AdMob et Health Connect), le bundle Android `export:embed` se construit, `tsc` et la suite
Jest passent (§10).

## 2. Socle technique relevé

| Élément | Valeur | Conséquence iOS |
|---|---|---|
| Expo SDK | 57.0.32, génération native (CNG), pas d'EAS dans le dépôt | `expo prebuild --platform ios` produit `ios/` (non versionné, déjà ignoré par `.gitignore`) |
| React Native / React | 0.86.3 / 19.2.3, Hermes | RN exige Xcode ≥ 16.1 ; **App Store Connect exige Xcode 26 + SDK iOS 26 depuis le 28/04/2026** |
| Cible minimale | pods Expo 57 : iOS **16.4** (`ExpoModulesCore.podspec`) | `ios.deploymentTarget = "16.4"` ; une cible plus basse ferait échouer `pod install` |
| Navigation | React Navigation (pile native `react-native-screens` + onglets) | geste de retour iOS natif disponible |
| Données | Supabase prod partagé, TanStack Query persistant, file d'envoi idempotente (`client_event_id`) | même compte et même synchronisation que Web/Android : logique 100 % partagée |
| Règles métier | `src/core/web/*.js`, copies vérifiées par empreintes | partagées sans adaptation |
| Modules natifs maison | `modules/titan-pedometer` (Android seul, `platforms: ["android"]`) | non lié sur iOS ; `pedometer.ts` renvoie « indisponible » |
| Polices | 8 TTF, nom PostScript = nom de fichier = `fontFamily` des tokens | compatibles iOS : enregistrées dans `UIAppFonts` (vérifié) |
| Images | WebP (rangs, RPG, ≤ 84 Ko), PNG de marque | WebP décodé nativement par iOS 14+ ; l'icône 1024 est aplatie en RGB par Expo (pas d'alpha, exigé par Apple) |
| Bundle JS iOS | `expo export --platform ios` : **Hermes bytecode 7,8 Mo** | le code partagé se résout et compile pour iOS (pas d'import natif Android au chargement) |

## 3. Matrice des services par plateforme

Légende iOS : **Compatible** (même code), **Adaptateur** (même logique, branche native ou texte iOS à écrire en C2),
**Web de secours** (le site couvre la fonction), **Désactivé** (masqué sur iOS au lancement), **Différé** (après le lancement iOS).

| Service | Android (actuel) | iOS V2.1 | Mécanisme / preuve | Travail restant |
|---|---|---|---|---|
| Compte e-mail / mot de passe, récupération | Supabase | **Compatible** | même client Supabase, session dans le Keychain (`expo-secure-store`) | test appareil |
| Connexion Google (OAuth PKCE) | navigateur système → `titan://auth-callback`, derrière `EXPO_PUBLIC_TITAN_GOOGLE=1` | **Désactivé** au lancement (arbitrage A2) | le schéma `titan` est déclaré (`CFBundleURLSchemes`) ; règle 4.8 | si activé : Sign in with Apple (ou équivalent 4.8), redirect iOS ajouté dans Supabase, session d'authentification web (`ASWebAuthenticationSession`) plutôt que Safari |
| Suppression du compte | écran natif `DeleteAccountScreen` → `deleteOwnAccount` | **Compatible** | exigence 5.1.1(v) satisfaite dans l'app | test appareil |
| Séances, journal, records, progression, RPG, objectifs, plan | natif + serveur | **Compatible** | logique partagée ; suite Jest exécutée en plateforme iOS (preset `jest-expo`, `defaultPlatform: ios`) | captures + VoiceOver |
| Hors ligne / file d'envoi | AsyncStorage + NetInfo | **Compatible** | pods `RNCAsyncStorage`, `react-native-netinfo` liés | voir P2-5 (sauvegarde iCloud) |
| Notifications (rappels, repos, séance en cours, capsule) | locales, canaux Android | **Compatible** (locales) | `expo-notifications` lié ; canaux = no-op iOS (garde existante) ; **aucun droit push** déclaré | permission iOS au bon moment, test appareil |
| GPS enregistrement | service de premier plan, écran éteint OK | **Adaptateur** : quand l'app est ouverte uniquement | `startLocationUpdatesAsync` + « when in use » ; sans mode `location`, iOS suspend le suivi écran verrouillé | arbitrage A3 |
| Lieux, itinéraires, import GPX | `expo-location`, `expo-document-picker` | **Compatible** | le sélecteur iOS convertit les MIME en UTI (`application/octet-stream` → `public.data`) | test d'import GPX réel |
| Partage (carte, story, export fichier) | `react-native-view-shot` + `expo-sharing` | **Compatible** | pods liés ; feuille de partage iOS | test appareil |
| Synthèse vocale (coach vocal) | `expo-speech`, `fr-FR` | **Compatible** | voix française système | C2 : langue selon la locale |
| Haptique, avis store | `expo-haptics`, `expo-store-review` | **Compatible** | SKStoreReviewController côté iOS | — |
| Health Connect (pas, séances) | `react-native-health-connect` | **Différé** (HealthKit) | module Android seul, non lié ; `healthConnect().availability()` = `unsupported` sous iOS (test) | écrans Sources/Pas : état iOS dédié (P1-5) |
| Podomètre maison | `modules/titan-pedometer` | **Différé** (CMPedometer/HealthKit) | module Android seul, non lié | idem |
| Garmin | OAuth via le site | **Web de secours** | ouvre le navigateur | vérifier le retour vers l'app sur iOS |
| Google Play Billing (TITAN+, Coach) | `expo-iap` + serveur | **Désactivé** | expo-iap exclu de l'autolinking iOS ; `EXPO_PUBLIC_TITAN_BILLING` refusé par le pré-contrôle | arbitrage A1 ; écran TITAN+ iOS sans achat ni renvoi d'achat (3.1.1) |
| AdMob | `react-native-google-mobile-ads`, UMP | **Désactivé / différé** | pod retiré sur iOS (le SDK iOS s'arrête au lancement sans `GADApplicationIdentifier`) ; `useAds` exige Android | si un jour : app AdMob iOS, ATT, SKAdNetwork, déclarations |
| Liens profonds `titan://` | oui | **Compatible** | `CFBundleURLSchemes: [titan, fr.titanapp.app]` généré | — |
| Liens universels `https://titan-app.fr/social`, `/defi` | App Links Android | **Différé** | `associatedDomains` ajouté seulement avec `TITAN_APPLE_TEAM_ID` | fichier `apple-app-site-association` sur le site (Team ID + bundle id) |
| Stockage sécurisé | Keystore | **Compatible** | Keychain ; aucun texte Face ID déclaré (non utilisé) | P2-4 (Keychain conservé après désinstallation) |
| Permissions | localisation fine, notifications, activité physique, Health Connect | localisation « when in use », notifications | Info.plist généré : seul `NSLocationWhenInUseUsageDescription` (texte TITAN) | textes EN/DE en C2 (`InfoPlist.strings`) |

## 4. Matrice des écrans (55 routes de `RootNavigator` + onglets)

| Groupe | Écrans | iOS V2.1 | Remarques |
|---|---|---|---|
| Accueil et compte | Tour, Welcome, Login, Signup, Forgot, Onboarding, SaveAccount | **Compatible** | bouton Google masqué (flag off) ; Tour/Onboarding interceptent le retour matériel Android : vérifier la sortie par bouton visible et le geste iOS |
| Onglets | QG, Journal, Record, Adventure, Community, Progress, Profile | **Compatible** | encarts pub absents (Android seul) |
| Séance | SessionForm, SessionEdit, SessionDetail, SessionResult, Pending, ShareStory | **Compatible** | clavier : P1-4 |
| GPS | GpsRecord, LiveSession, Camp, Routes, Route, RoutePlanner, Places | **Adaptateur** | A3 (écran verrouillé) |
| Progression | Journal, Records, Career, Goals, Plan, Retro, Capsules | **Compatible** | — |
| Aventure | World, Sentiers, Atelier | **Compatible** | images WebP |
| Communauté | Community, Events, Coach, PublicCard | **Adaptateur** | P1-1 (UGC : signalement), P1-2 (bouton « Voir les offres Coach ») |
| Réglages | Settings, Account, Privacy, Notifications, Sports, Help, Guide, Legal, About, Fonctions, WebHub, Feedback, DeleteAccount, HistoryImport | **Compatible**, textes à adapter | Help/Feedback disent « TITAN Android » et « API » (P2-3) ; WebHub/Fonctions ouvrent le site (aucun achat) |
| Sources | Sources, Steps, HealthConnect, Garmin | **Différé / Web de secours** | P1-5 |
| Offres | TitanPlus | **Désactivé** (achat) | A1 |

## 5. Compatibilité UX/UI iOS (sans nouvelle DA)

Reprise des composants et tokens B2/B3 (`src/theme/tokens.ts`, `src/components/*`) : aucun changement visuel n'est fait en C1.

- **Partagé tel quel** : tokens de couleur/espacement/rayons, typographie (noms PostScript identiques), iconographie SVG
  (`react-native-svg`), images WebP, mise en page en dp, mouvement réduit (`reduced` déjà respecté), rôles d'accessibilité
  (364 occurrences `accessibilityRole/Label`) lus par VoiceOver comme par TalkBack.
- **Zones sûres** : `react-native-safe-area-context` est utilisé par `Screen`, `Sheet`, `Toast`, `Tabs`, `TabTop`, les écrans plein
  écran : compatible encoche / Dynamic Island / indicateur d'accueil. À contrôler sur appareil (barre d'onglets au-dessus de
  l'indicateur, feuilles basses).
- **Clavier** : `Screen` utilise `KeyboardAvoidingView behavior="height"` (adapté à Android, qui redimensionne déjà la fenêtre). Sur
  iOS, `padding` est le comportement fiable : adaptation `Platform.select` à faire et tester en C2 (P1-4).
- **Retour tactile** : `Tap` combine ondulation Android + haptique + opacité 0,92. Sur iOS il reste l'haptique et une opacité très
  faible : retour visuel à renforcer légèrement en C2 sans changer la DA (P2-1).
- **Ombres** : `elevation` (Toast) n'a pas d'effet sur iOS ; ajouter l'équivalent `shadow*` si la lisibilité le demande (P2-2).
- **Graisse** : quelques `fontWeight: "700"` posés sur `TitanText-Regular` ; iOS choisit la vraie graisse de la famille, Android
  peut la simuler : comparer les captures (P2-6).
- **Taille du texte** : 5 usages de `maxFontSizeMultiplier/allowFontScaling` ; Dynamic Type iOS jusqu'à AX5 à vérifier en C2/C3
  avec l'allemand (textes longs).
- **Mémoire** : bundle Hermes 7,8 Mo, images embarquées ≤ 84 Ko (WebP), carte GPS dessinée en SVG ; aucune mesure iOS possible
  sans appareil (Instruments en C3 : séance GPS de 60 min, aventure, partage d'image).

## 6. Règles Apple vérifiées (pages officielles consultées le 07/12/2026)

Sources : [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) (page datée du 16/10/2026 ; texte de
1.2 lu intégralement, 3.1.x/4.8/5.1.1 lus via un extrait), [exigences SDK](https://developer.apple.com/news/upcoming-requirements/),
[compte développeur](https://developer.apple.com/help/account/basics/about-your-developer-account/),
[guide Expo privacy](https://docs.expo.dev/guides/apple-privacy/) (non joignable depuis le bac à sable : forme vérifiée dans les
types `@expo/config-types` du SDK 57).

- **1.2 UGC** : filtrage, signalement avec réponse rapide, blocage des utilisateurs abusifs, contact publié. TITAN a le blocage
  d'amis et des règles publiées, mais pas de signalement de message dans le chat de guilde → P1-1.
- **3.1.1 / 3.1.3** : pas de bouton, lien ou appel à l'action vers un autre moyen d'achat, sauf vitrine des États-Unis ; un service
  multiplateforme (3.1.3(b)) ne peut ouvrir dans l'app ce qui a été acheté ailleurs que si c'est aussi vendu en achat intégré → A1.
- **4.8** : une connexion tierce (Google) impose une option équivalente limitée au nom et à l'e-mail, e-mail masquable, sans
  publicité ; exemption si l'app n'utilise que son propre système de comptes → A2.
- **5.1.1(v)** : suppression du compte dans l'app : présente.
- **Confidentialité** : privacy manifest (`PrivacyInfo.xcprivacy`) généré, sans pistage ; étiquettes de confidentialité à remplir
  dans App Store Connect (C3). Données à déclarer (brouillon, à valider par le propriétaire) : coordonnées (e-mail, nom),
  identifiant utilisateur, santé et forme (séances, pas importés si un jour HealthKit), localisation précise (pendant une séance
  enregistrée), contenu utilisateur (messages, notes), diagnostics éventuels ; aucune donnée utilisée pour le pistage.
- **Outils** : envoi vers App Store Connect avec Xcode 26 et le SDK iOS 26 depuis le 28/04/2026 ; compte gratuit = test sur ses
  propres appareils via Xcode, profils valables 7 jours, 3 appareils ; TestFlight et App Store exigent l'Apple Developer Program.

## 7. Configuration iOS générée (preuve, `expo prebuild --platform ios --no-install`)

- `PRODUCT_BUNDLE_IDENTIFIER = fr.titanapp.app`, `IPHONEOS_DEPLOYMENT_TARGET = 16.4`, `TARGETED_DEVICE_FAMILY = 1` (iPhone),
  `CFBundleVersion = 1`, `DEVELOPMENT_TEAM` absent (aucune équipe Apple).
- Info.plist : `ITSAppUsesNonExemptEncryption = false`, `CFBundleDevelopmentRegion = fr`, `UIAppFonts` (8),
  `UIUserInterfaceStyle = Dark`, `NSLocationWhenInUseUsageDescription` (texte TITAN), **aucun** `UIBackgroundModes`, aucun texte
  Face ID / mouvement / localisation « toujours ».
- `TITAN.entitlements` : **vide** (le droit `aps-environment` ajouté par expo-notifications est retiré : notifications locales seules).
- `PrivacyInfo.xcprivacy` : `NSPrivacyTracking = false`, catégories UserDefaults (CA92.1), FileTimestamp (C617.1, 0A2A.1, 3B52.1),
  SystemBootTime (35F9.1), DiskSpace (E174.1, 85F4.1).
- Pods liés sur iOS (autolinking) : 27 modules Expo (sans `expo-iap`) + 8 modules React Native (sans AdMob, sans Health Connect).
  Base avant C1 : `expo-iap` et `RNGoogleMobileAds` auraient été liés, et `expo prebuild --platform ios` échouait faute de bundle id.
- Reste dans Info.plist : `GADDelayAppMeasurementInit` écrit par le plugin AdMob (clé inerte sans le SDK) et l'avertissement
  « No 'iosAppId' » dans les journaux de prebuild : attendus, le pod n'est pas lié.

## 8. Anomalies

Aucune anomalie P0 dans le code livré. Les blocages de sortie iOS sont externes (§9).

| Id | Gravité | Constat | Proposition (C2 sauf mention) |
|---|---|---|---|
| P1-1 | P1 | Chat de guilde (UGC) sans signalement de message ; blocage seulement depuis la liste d'amis (règle 1.2) | ajouter « Signaler » + « Bloquer l'auteur » sur chaque message et prouver le filtrage serveur, ou masquer le chat sur iOS au lancement (A7) |
| P1-2 | P1 | `TitanPlusScreen` parle de Google Play ; `CoachScreen` affiche « Voir les offres Coach » vers le site (3.1.1) | variante iOS sans achat ni renvoi d'achat (A1) |
| P1-3 | P1 | GPS : sans mode d'arrière-plan, l'enregistrement s'interrompt écran verrouillé sur iPhone | A3 ; sinon message clair « garde l'écran allumé » et test de reprise |
| P1-4 | P1 | `KeyboardAvoidingView behavior="height"` : champs bas potentiellement masqués sur iOS | `behavior` = `padding` sur iOS, tests sur petit écran |
| P1-5 | P1 | Écrans Pas / Health Connect / Sources pensés Android (capteur, Health Connect) | état iOS « bientôt / via le site » sans texte Android ; HealthKit différé |
| P2-1 | P2 | Retour visuel de pression faible sur iOS (ondulation Android seule) | légère surbrillance iOS, sans nouvelle DA |
| P2-2 | P2 | Ombres `elevation` sans effet sur iOS (Toast) | `shadow*` équivalents |
| P2-3 | P2 | Aide/Retour : objet « TITAN Android », version « API » | textes par plateforme |
| P2-4 | P2 | Le Keychain survit à la désinstallation : une réinstallation peut retrouver une session | effacer les jetons au premier lancement après installation |
| P2-5 | P2 | AsyncStorage (file d'envoi, caches) sauvegardé par iCloud, alors qu'Android interdit la sauvegarde | exclure le dossier de la sauvegarde ou accepter (envoi idempotent) |
| P2-6 | P2 | `fontWeight` posé sur une police Regular : rendu iOS ≠ Android | utiliser la famille de la graisse voulue |
| P2-7 | P2 | Tour/Onboarding s'appuient sur le retour matériel Android | vérifier les sorties visibles sur iOS |
| P2-8 | P2 | Étape CI iOS ajoutée mais pas encore exécutée sur GitHub | relancer le workflow sur la branche (gratuit, Linux) |

## 9. Plan compte, signature, appareil, TestFlight — délais et coûts (rien n'est engagé)

État constaté : **aucun compte Apple Developer, aucun Team ID, aucun certificat/profil, aucun App Store Connect, aucun Mac ni
iPhone accessible depuis cette session** ; aucune trace Apple dans le dépôt ni dans l'environnement. Blocage externe : la
compilation Xcode, `pod install`, la signature et TestFlight sont impossibles ici (Linux, sans Xcode).

| Étape | Qui | Prérequis | Délai indicatif | Coût |
|---|---|---|---|---|
| 1. Choisir individuel ou organisation (A6) | propriétaire | — | — | — |
| 2. Adhérer à l'Apple Developer Program | propriétaire | Apple Account avec 2FA ; organisation : numéro D-U-N-S (gratuit) et entité légale | vérification d'identité de quelques jours (plus pour une organisation) — non garanti | 99 USD/an (prix local affiché à l'inscription, à vérifier) |
| 3. Créer l'App ID `fr.titanapp.app` (A4), aucune capacité spéciale (pas de push) | propriétaire | étape 2 | immédiat | — |
| 4. Créer l'app dans App Store Connect (nom, SKU, langue principale FR) | propriétaire | étape 3 | immédiat | — |
| 5. Environnement de build : Mac avec Xcode 26 **ou** EAS Build (offre gratuite : 15 builds iOS/mois en file basse priorité, identifiants Apple confiés à Expo) **ou** runner macOS GitHub (A5) | propriétaire | étapes 2–4 | — | Mac : matériel ; EAS gratuit ou 19 USD/mois ; runner macOS facturé à la minute sur dépôt privé |
| 6. Premier build signé de développement sur un iPhone | C3 | Team ID exporté dans `TITAN_APPLE_TEAM_ID`, iPhone enregistré | 1 jour | — |
| 7. Fichier `apple-app-site-association` (liens universels) | C3 + site | Team ID | 1 jour | — |
| 8. TestFlight interne (jusqu'à 100 testeurs de l'équipe, sans revue) | C3 | build envoyé | heures | — |
| 9. TestFlight externe (revue bêta) puis soumission App Store | C3 | étiquettes de confidentialité, compte de démonstration, captures | revue souvent de l'ordre de 24–48 h, retours possibles | — |

Commande de première vérification sur un Mac (non exécutable ici) :
`cd mobile && npm ci && npm run prebuild:ios && npm run ios:preflight -- --ios-dir ios && npx pod-install ios && npx expo run:ios --device`.

## 10. Commandes exécutées et résultats (Linux, Node 22.22.5, npm 10.9.9)

| Commande | Résultat |
|---|---|
| `npm ci` (mobile) | OK (20 s) |
| `npm run typecheck` (base puis C1) | 0 erreur |
| `npx jest` base | 174 suites / 1 527 tests passés |
| `npx jest --ci` après C1 | **175 suites / 1 539 tests passés** (dont `iosArchitecture.test.ts`, 12 tests) |
| `expo prebuild --platform ios` base | **échec** : « Add the following to your Expo config … bundleIdentifier » |
| `expo prebuild --platform android` base vs C1 + `diff -r` | **identique** |
| `expo prebuild --platform ios --no-install` C1 | OK, projet Xcode généré (§7) |
| `node scripts/ios-preflight.mjs` base | 2 échecs (expo-iap et AdMob liés sur iOS) |
| `node scripts/ios-preflight.mjs --ios-dir ios` C1 | **24/24** ; avec `EXPO_PUBLIC_TITAN_BILLING=1` : échec attendu (code 1) |
| `expo export --platform ios` | OK, `index-….hbc` 7,8 Mo (Hermes) |
| `expo export:embed --platform android --dev false` | OK, bundle Android 4,7 Mo |
| `xcodebuild`, `pod install`, archive, TestFlight | **non exécutés** : macOS/Xcode/compte Apple absents |

## 11. Arbitrages demandés au propriétaire

- **A1 — Offres sur iOS** : (a) lancement gratuit sans écran d'achat ni mention de prix/offre (recommandé, conforme à l'onglet
  parent) ; (b) achats intégrés Apple (nouveaux produits, commission Apple, validation serveur des reçus) ; (c) lien externe limité
  à la vitrine US. Décider aussi si un TITAN+ acheté ailleurs est visible sur iOS (3.1.3(b)).
- **A2 — Google sur iOS** : désactivé au lancement (recommandé : seul le compte TITAN, exemption 4.8) ou Google + Sign in with Apple.
- **A3 — GPS écran verrouillé** : (a) mode d'arrière-plan `location` avec autorisation « when in use » et indicateur bleu
  (recommandé pour une app sportive, à justifier en revue) ; (b) premier plan seulement au lancement (conforme à l'onglet parent,
  expérience dégradée).
- **A4 — Bundle ID** : `fr.titanapp.app` (miroir Android, proposé) — définitif une fois l'app créée dans App Store Connect.
- **A5 — Environnement de build** : Mac + Xcode 26, EAS Build ou runner macOS (coûts §9).
- **A6 — Adhésion** : individuelle (nom du propriétaire affiché comme vendeur) ou organisation (D-U-N-S, plus long).
- **A7 — Chat de guilde sur iOS** : compléter signalement/filtrage (C2) ou masquer au lancement.

## 12. Limites

- Aucune compilation native, aucune exécution sur simulateur ou iPhone : les comportements natifs (clavier, zones sûres, WebP,
  mémoire, VoiceOver, GPS, notifications) sont analysés dans le code, pas observés.
- La suite Jest tourne sous la plateforme iOS de `jest-expo` avec des modules natifs simulés : elle prouve la logique partagée, pas
  l'intégration native.
- Les délais Apple et les prix sont indicatifs (sources ci-dessus, non engageants) ; le prix local de l'adhésion n'a pas été confirmé.
- Base non validée (B3 en cours) : rejouer `npm run prebuild:ios`, `npm run ios:preflight -- --ios-dir ios` et la matrice sur le SHA
  B3 final avant C2.
