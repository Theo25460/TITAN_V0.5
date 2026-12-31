# E3 — Publicité AdMob sur iPhone

**État : CODE TERMINÉ, VALIDATION ADMOB EN ATTENTE.** Aucun compte AdMob, aucun iPhone : aucune annonce n'a été vue sur un
appareil. Aucun identifiant réel n'existe dans le dépôt, aucun identifiant Android n'est réutilisé, rien n'est diffusé.

## 1. Les trois états d'un build

| `EXPO_PUBLIC_TITAN_IOS_ADS` | Ce que contient l'application |
|---|---|
| absent (défaut) | aucun SDK publicitaire lié (`react-native.config.js` exclut le pod), aucun composant actif, textes « sans publicité » |
| `test` | SDK lié, blocs de démonstration publics de Google, identifiant d'application d'exemple de Google |
| `live` | SDK lié, cinq identifiants réels + identifiant d'application exigés au build ; redevient `test` en mode développement |

Blocs de démonstration (lus sur la documentation de Google le 08/12/2026) : bannière `ca-app-pub-3940256099942544/2435281174`,
natif `…/3986624511`, avec récompense `…/1712485313`, application d'exemple `ca-app-pub-3940256099942544~1458002511`.

En mode `live`, `mobile/app.config.ts` et `mobile/src/ads/iosAdIds.ts` refusent : un identifiant absent, mal formé, un
bloc de démonstration, ou un identifiant de l'application Android (`validLiveUnit`). Le pré-contrôle
(`npm run ios:preflight`) refuse aussi un build iPhone qui porterait les commutateurs Android.

## 1 bis. Intégrer les identifiants définitifs (E3-23)

Un seul fichier à remplir : `mobile/config/ios-admob.json` (`appId`, `units` par nom AdMob, `skAdNetworkIds`). Il est
vide dans le dépôt : un build `live` sans identifiant d'application s'arrête, un bloc vide ne demande aucune annonce.
`npm run ios:ads:check` (et `-- --live` pour exiger les six valeurs) refuse les identifiants Android (lus dans
`src/ads/adIds.ts` et l'identifiant d'application Android), ceux de démonstration de Google (`3940256099942544`), ceux
d'un autre éditeur que l'application, les doublons, les noms inconnus et les SKAdNetwork mal formés. Une variable de
build, si elle est donnée, passe avant le fichier. Aucun identifiant n'a été inventé.

## 2. Les cinq blocs

| Bloc AdMob | Format | Écran | Variable |
|---|---|---|---|
| `TITAN_iOS_Banner_Dashboard` | bannière adaptative | QG, seulement si le natif n'a rien trouvé la fois d'avant | `EXPO_PUBLIC_TITAN_IOS_AD_BANNER_DASHBOARD` |
| `TITAN_iOS_Banner_Statistics` | bannière adaptative | Progrès | `EXPO_PUBLIC_TITAN_IOS_AD_BANNER_STATISTICS` |
| `TITAN_iOS_Native_Feed` | natif | Journal | `EXPO_PUBLIC_TITAN_IOS_AD_NATIVE_FEED` |
| `TITAN_iOS_Native_Dashboard` | natif | QG | `EXPO_PUBLIC_TITAN_IOS_AD_NATIVE_DASHBOARD` |
| `TITAN_iOS_Rewarded_RPG` | avec récompense | Atelier, par choix | `EXPO_PUBLIC_TITAN_IOS_AD_REWARDED_RPG` |

Aucun interstitiel, aucune annonce à l'ouverture. Une carte native porte le badge « Annonce », le titre, le bouton
d'action et la mention de l'annonceur exigés par Google.

## 3. Cadence (`mobile/src/ads/iosCadence.ts`)

- Une seule fenêtre globale pour toute l'application : **210 s** (`EXPO_PUBLIC_TITAN_IOS_AD_INTERVAL_SEC`, bornée à 180–240).
- Au plus **une** annonce non choisie par fenêtre, tous écrans confondus.
- Le compte repart de la dernière **impression réelle** (événement du SDK), pas de la demande.
- Seul le temps au premier plan compte ; l'arrière-plan est ignoré ; aucun rattrapage (deux fenêtres passées ne donnent
  pas deux annonces).
- Une annonce n'est demandée qu'à l'**arrivée naturelle** sur un écran compatible (QG, Progrès, Journal), jamais en cours
  de lecture de l'écran, jamais pendant une séance.
- Une bannière reste visible **25 s** (`EXPO_PUBLIC_TITAN_IOS_AD_BANNER_SEC`, bornée à 20–30), puis l'emplacement se referme.
- Échec de chargement : l'emplacement se replie sans laisser de vide ; nouvel essai après 60, 120 puis 240 s.
- La publicité avec récompense ne consomme pas la fenêtre et n'en ouvre pas.

## 4. Qui ne voit jamais de publicité

TITAN+, Coach, Coach Ultra, une place reçue d'un coach, et tout compte dont les droits ne sont **pas encore connus**
(hors ligne, chargement). Sans le choix fait dans le formulaire de consentement de Google (UMP), rien n'est demandé.

Arrêt immédiat sans nouveau build : drapeaux serveur `ads.ios` (bannières et natifs) et `ads.ios.rewarded`. Absent = fermé.

## 5. Publicité avec récompense

- Proposée par une carte de l'Atelier ; elle ne démarre qu'au toucher du joueur.
- Récompense **cosmétique** : 25 crédits d'Atelier, 3 fois par jour au plus, à l'intérieur du plafond hebdomadaire existant.
  Jamais d'XP de sport, jamais de classement (`supabase/proposed/20261208230000_e3_ad_reward.sql`).
- L'application n'accorde rien elle-même. Google appelle `/functions/admob-ssv` ; la fonction vérifie la signature avec les
  clés publiques de Google (cache de 24 h au plus), le bloc attendu (`ADMOB_IOS_REWARDED_UNIT`) et l'identifiant du compte,
  puis appelle `titan_ad_reward_grant_v1`. Le même identifiant de transaction ne paie qu'une fois (`duplicate`).
- L'application relit ensuite `titan_ad_reward_status_v1` et affiche le résultat réel : accordé, déjà compté, plafond du
  jour atteint, ou « pas encore confirmé ».

Ces valeurs (25 crédits, 3 par jour, 210 s, 25 s) sont des choix prudents pris par délégation : à confirmer (registre, E3-18).

## 6. Confidentialité, consentement, suivi

- Demandes **non personnalisées** uniquement ; l'application ne présente pas la demande de suivi d'Apple (ATT) et ne lit
  pas l'identifiant publicitaire. `NSPrivacyTracking` reste `false`, aucun domaine de suivi.
- Formulaire de consentement de Google (UMP) avant toute demande ; le joueur peut revoir son choix dans Confidentialité.
- Textes de l'application : `settings.legal.summaryAdsIos`, `settings.privacy.adsNoteIos`, `settings.privacy.adsBodyIos`
  (le fournisseur n'est nommé que dans ces textes de confidentialité).

> Liste complète et à jour (31/12/2026), à recopier dans la console : `mobile/docs/DECLARATIONS_DONNEES.md`.

Données à déclarer dans **App Store Connect → Confidentialité de l'app** pour un build avec publicité, d'après la page
officielle de Google lue le 08/12/2026 (collecte du SDK 13.12.0) et reprises dans le manifeste de confidentialité du build :

| Type de donnée (Apple) | Finalités | Liée à l'utilisateur | Suivi |
|---|---|---|---|
| Position approximative | publicité tierce | non | non |
| Identifiant de l'appareil | publicité tierce, analyse | non | non |
| Interactions avec le produit | publicité tierce | non | non |
| Données publicitaires | publicité tierce, analyse | non | non |
| Données de plantage | publicité tierce, analyse | non | non |
| Données de performance | publicité tierce, analyse | **oui** (Google les dit associées à l'utilisateur) | non |
| Identifiant utilisateur (UUID du compte TITAN, jamais l'e-mail) — publicité avec récompense seulement | fonctionnalité de l'app (créditer le bonus au bon compte par le rappel SSV) | **oui** | non |

À relire sur la page de Google avant chaque soumission, puis à comparer au rapport de confidentialité de l'archive Xcode.
La liste `SKAdNetwork` des acheteurs n'est pas dans le dépôt : elle se colle dans `TITAN_IOS_SKADNETWORK_IDS` depuis la
documentation AdMob (l'identifiant de Google, `cstr6suwn9.skadnetwork`, est ajouté d'office).

Remarque : les identifiants des blocs **Android** existent comme constantes dans le JavaScript commun aux deux
plateformes ; le code iPhone ne les demande jamais et les refuse s'ils sont donnés comme identifiants iPhone (testé).

## 7. Preuves disponibles et manquantes

| Preuve | État |
|---|---|
| Cadence (7 tests), emplacement (8), configuration et refus d'identifiants (6), carte de bonus (6) | faites — `mobile/__tests__/iosCadence.test.ts`, `iosAdSlot.test.tsx`, `iosAdsConfig.test.ts`, `rpgBonus.test.tsx` |
| Rappel SSV : signature, bloc, doublon, désactivé (5) | faites — `tests/admob-ssv.test.mjs` |
| Récompense : plafond, doublon, zéro XP | faites — `supabase/proposed/tests/e3_ad_reward.sql` |
| Pré-contrôle du projet natif, publicité de test + achats | fait — 39/39 |
| Annonce de test vue sur iPhone, cadence mesurée au chronomètre, formulaire de consentement iOS, rappel SSV réel | **manquantes** (compte AdMob, build signé, iPhone) |

Sources : [Google — test ads iOS](https://developers.google.com/admob/ios/test-ads),
[Google — data disclosure](https://developers.google.com/admob/ios/privacy/data-disclosure),
[Google — SSV](https://developers.google.com/admob/ios/ssv).
