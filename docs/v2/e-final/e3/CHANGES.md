# E3 — Fichiers modifiés, décisions, changements partagés, retour arrière

Base : `5bbedc5` (E1 `63cb8e4` + C3 `4094de0` + branche publique E2 `388689f`). Liste exacte :
`git diff --stat 5bbedc5..audit/e3-ios-fable`.

## 1. Commits (du plus ancien au plus récent)

| SHA | Objet |
|---|---|
| `178e964` | la suite Jest ne dépend plus du fuseau de la machine |
| `78674e6` | abonnements App Store vérifiés par le serveur, migration proposée, tests |
| `64163a2` | écran TITAN+ iPhone et achats StoreKit 2 |
| `978e2b2` | modération : filtre, signalement, file ; corrections de deux propositions antérieures |
| `3d1afbb` | Signaler et Bloquer à côté de chaque autre membre |
| `303709c` | en-tête `x-titan-client: ios-native` |
| `faf0374` | récompense publicitaire accordée par le serveur (SSV) |
| `8930dd8` | session effacée après réinstallation ; trois textes iPhone ; `mobile/AGENTS.md` |
| `c9ff23b` | AdMob iPhone derrière un commutateur de build ; inventaire des hôtes tiers |
| `4399ea2` | workflow manuel et protégé vers TestFlight |
| `1b77e1d` | écran « Mot de passe oublié » avec renvoi |
| `d421bb6` | scan du JavaScript en clair avant signature |
| `17ab9c7` | manifeste de confidentialité d'un build avec publicité aligné sur la page de Google |
| `88d188e` | rapports du premier passage (point de reprise) |
| `2e266c41` | finalisation, lot 1 : clavier, accès au trousseau, action du rappel, Google réservé à Android, textes iPhone sans autre plateforme ; mondes 2 à 4 traduits |
| `93325f30` | fichier unique des identifiants AdMob iOS + contrôle ; durcissement des achats App Store ; compte découverte |
| `24c1aa0f` | offres Coach sur iPhone, gestion de l'abonnement avant suppression, page « Signalements des membres », base de test en UTC |
| `b2ff26b3` | Signaler et Bloquer sur les surfaces sociales restantes |
| `fd9a7d4d` | scène de niveau sur petit écran ; lignes traduites de la carte de partage ajustées |
| `43bfa8a6` | suggestion d'exercice dans la langue de l'app |
| `c9336ef6` | note OpenStreetMap et phrase d'horaire dans la langue de l'app |
| `6ed0c76a` | noms et accroches des voies live traduits |
| `5453248a` | adresse du support quand aucune app Mail ne s'ouvre |
| `1c3ead5b` | Signaler et Bloquer sur les athlètes de l'espace coach |

## 2. Décisions prises par délégation (toutes réversibles)

| Décision | Pourquoi | Comment la changer |
|---|---|---|
| Achats et publicité iPhone fermés par défaut, ouverts par variable de build | rien ne doit changer pour les joueurs sans action du propriétaire | variables du guide §2 et §4 |
| Identifiants de produit `titan01/02/03`, comme Google Play | la table serveur des produits n'a besoin d'aucune ligne nouvelle | trois variables de build + `APPLE_PRODUCT_IDS` |
| Un compte = un seul abonnement actif, tous magasins confondus | éviter de facturer deux fois | fonctions `titan_*_checkout_ready_v1` |
| Cadence 210 s, bannière 25 s | milieu des plages demandées | deux variables de build |
| Bonus 25 crédits, 3 par jour, dans le plafond hebdomadaire | cosmétique, sans effet sur le sport ni l'économie | constantes de `20261208230000_e3_ad_reward.sql` |
| Annonces non personnalisées, pas de demande de suivi | moins de données, examen Apple plus simple | `mobile/src/ads/sdk.ts` |
| Titre d'accueil plafonné à 1,5 × la taille du texte | un mot allemand était coupé en deux | `WelcomeScreen.tsx` |
| Écart accepté sur iPhone SE (second bouton sous la ligne de flottaison) | atteignable en défilant ; pas de mise en page changée sans mesure à l'écran | — |
| Session effacée après réinstallation | un téléphone peut changer de main | `mobile/src/lib/secureStorage.ts` |
| Drapeaux `guild_report_v1` et `content_report_v1` non créés par les migrations | absent = fermé ; un test canonique interdit de semer un drapeau | page d'administration › Drapeaux |

## 3. Changements qui touchent aussi Android, le Web ou le serveur (à relire par E4)

| Fichier | Effet hors iPhone |
|---|---|
| `mobile/jest.global-setup.js`, `mobile/package.json` (jest) | toute la suite mobile tourne en UTC |
| `mobile/src/lib/playBilling.ts` | type `BillingError` : nouvelle valeur `OTHER_STORE` |
| `supabase/proposed/20261208210000_e3_app_store_billing.sql` | `titan_play_checkout_ready_v1` refuse aussi un abonné App Store |
| `mobile/src/components/AdBanner.tsx`, `mobile/src/ads/useAds.ts`, `mobile/src/ads/sdk.ts` | Android : même comportement, composant renommé `AndroidBanner` ; à revérifier par E2/E4 |
| `mobile/src/ads/iosAdIds.ts` (`SHOWS_ADS`), `WelcomeScreen`, `SignupScreen`, `tour.ts`, `PrivacyScreen` | sur Android `SHOWS_ADS` vaut `ADS_BUILD` : textes inchangés |
| `mobile/src/screens/community/*`, `mobile/src/components/PlayerSafety.tsx`, `mobile/src/lib/community.ts` | Signaler et Bloquer apparaissent aussi sur Android |
| `mobile/src/data/BillingRecovery.tsx`, `mobile/src/screens/settings/TitanPlusScreen.tsx` | aiguillage par plateforme ; la page Play est inchangée |
| `mobile/src/screens/auth/ForgotScreen.tsx`, `mobile/src/i18n/messages/auth.ts` | nouvel écran sur Android aussi |
| `mobile/src/lib/secureStorage.ts` | Android : aucun changement de comportement (testé) |
| `mobile/src/lib/supabase.ts` | Android envoie toujours `android-native` |
| `supabase/proposed/20261207110100_…` et `20261208150000_…` | deux propositions antérieures corrigées (drapeau non semé ; sécurité par ligne) |
| `supabase/proposed/20261208220000_e3_content_moderation.sql` | déclencheurs de masque sur des tables communes |
| `functions/*.mjs`, `netlify/functions/*.mts` (Apple, AdMob) | nouvelles fonctions, inertes tant que leurs variables valent `false` |
| `docs/third-party-hosts.json`, `docs/PRIVACY_TECHNICAL_INVENTORY.md`, `tests/coherence-offers.test.mjs`, `package.json` | inventaire et tests racine |
| `docs/v2/e-final/tools/build_registry.py` | lit les décisions de chaque mission (E1 à E4) |
| `mobile/src/components/Screen.tsx` | iOS seulement (`automaticallyAdjustKeyboardInsets`) ; Android inchangé |
| `mobile/src/lib/secureStorage.ts` (finalisation) | option `keychainAccessible` ignorée par Android |
| `mobile/src/data/auth.tsx` (`googleOffered`) | Android garde le bouton Google |
| `mobile/src/i18n/messages/adventure.ts`, `live.ts`, `mobile/src/core/live.ts`, `shareStory.ts`, `session.ts`, `lib/poi.ts` | traductions et mises en page EN/DE visibles aussi sur Android |
| `mobile/src/components/ProgressReveal.tsx` | scène de niveau redimensionnée sur toutes les plateformes |
| `mobile/src/screens/community/*`, `components/DuoCard.tsx`, `CommunityPanels.tsx`, `CordeePanel.tsx`, `CoachScreen.tsx`, `lib/community.ts` (`reportClub`) | nouveaux boutons Signaler/Bloquer aussi sur Android ; `titan_club_report_v1` existe en production |
| `js/admin.js` | nouvel onglet « Signalements des membres » (Web, administrateurs) |
| `tools/db/test-migrations.sh` | base de test locale en UTC |
| `mobile/src/lib/playBilling.ts` | type `BillingError` : valeur `ALREADY_OWNED` (utilisée par l'iPhone seulement) |
| Non modifié, signalé pour Android : `playBilling.ts:91` | « Essai gratuit, puis … » reste en français en EN/DE sur Android (C2-18) |

## 4. Retour arrière

| Niveau | Geste | Effet |
|---|---|---|
| Publicité | retirer le drapeau `ads.ios` | plus aucune annonce, sans nouveau build |
| Récompense | `ADMOB_SSV_ENABLED=false` ou retirer `ads.ios.rewarded` | plus de bonus ; rien n'est repris aux joueurs |
| Vente Apple | `APPLE_CHECKOUT_ENABLED=false` | plus de vente ; les abonnés gardent leurs droits |
| Lecture Apple | `APPLE_BILLING_ENABLED=false` | le serveur ne traite plus rien d'Apple |
| Signalement | retirer `content_report_v1`, `guild_report_v1` | les boutons disparaissent ; le blocage reste |
| Build | construire sans `EXPO_PUBLIC_TITAN_IOS_ADS` ni `EXPO_PUBLIC_TITAN_IOS_BILLING` | application C3, gratuite, sans achat ni publicité |
| Code | `git revert` du commit concerné (table §1) ; chaque commit est indépendant des suivants sauf `c9ff23b`, qui porte deux clés de texte utilisées par `8930dd8` | — |
| Base | les migrations proposées n'ajoutent que des objets nouveaux ; rien n'est appliqué | ne pas les appliquer suffit |
