# E5 — Compteur de pas natif iPhone et permissions iOS

Commits `9bcd250` (module et store), `f53a0a4` (écrans Sources et guide), `cce2e69` (politique de confidentialité).

Seule fonction ajoutée par E5. Restent hors périmètre : Apple Santé/HealthKit, import Apple Santé, Apple Watch, push distant et Sign in with Apple.

## Constat de départ

- `motionUsagePermission: false` était toujours présent dans `app.config.ts`.
- Le module `modules/titan-pedometer` était Android seul : `platforms: ["android"]`, et le préflight iOS imposait qu'il ne soit pas lié.
- Sur iPhone, l'app affichait « Pas encore disponible sur iPhone ».
- Le podomètre Android fonctionnait déjà (V12-01) et n'est pas touché.

## Ce qui est livré

**Module natif minimal** : `modules/titan-pedometer/ios/TitanPedometerModule.swift` et son podspec, Swift 5.9, iOS 16.4.
- Il s'appuie sur `CMPedometer` (Core Motion), sans HealthKit et sans dépendance nouvelle.
- Même nom de module (`TitanPedometer`), plateforme `apple` ajoutée dans `expo-module.config.json`.
- La liaison iOS est vérifiée par `expo-modules-autolinking` : pod `TitanPedometer`.

**`readDaysAsync(n)`** : nombre exact de pas de chacun des `n` derniers jours locaux (au plus 7, ce qu'iOS conserve), du plus ancien au plus récent.
- Un jour auquel iOS ne répond pas est **omis, jamais mis à 0**.
- Les pas faits application fermée sont donc repris exactement à l'ouverture.

**Flux `onSteps`** : le nombre du jour, depuis minuit local, tant que l'app est au premier plan.
- À minuit (`NSCalendarDayChanged`, ou une mesure d'un autre jour), le flux repart sur le nouveau jour.
- Rien ne tourne en arrière-plan : pas de mode d'arrière-plan ajouté, pas de comptage continu promis.

**Autorisation volontaire.**
- L'invite iOS « Mouvements et forme » n'apparaît qu'après l'explication de TITAN, quand la personne active le compteur. Elle n'est jamais affichée au lancement.
- Un refus vaut `blocked` (iOS ne redemande pas) : le message indique **Réglages › TITAN**.
- Une révocation pendant que l'app est en arrière-plan est détectée au retour au premier plan (`resume()` dans `data/pedometer.ts`) : le comptage s'arrête et le message s'affiche.
- Un iPhone sans podomètre garde le texte honnête « Pas de podomètre sur cet iPhone ».

**Tenue de compte** (`stepLedger.applyDayTotals`, à côté du comptage Android).
- **Remplacement, jamais addition** : le même chiffre reçu deux fois ou relu après réouverture ne change rien. Pas de doublon ni de double import.
- **Compte par compte, sur ce téléphone** : stockage `ownerKey`, effacement à la suppression du compte. Les jours qu'iOS garde d'**avant l'activation pour ce compte** ne sont pas importés. Un autre compte sur le même iPhone démarre vide et désactivé.
- **Absence et zéro sont distincts** : pas de chiffre tant que rien n'est compté. Plafond `MAX_DAY` ; réponses invalides ignorées.
- **Jour et fuseau** : clés de jour local calculées à partir des minuits renvoyés par iOS dans le fuseau courant.
- **Plusieurs sources ou appareils** : la règle existante `mergeDays` s'applique (le plus grand chiffre du jour gagne, jamais d'addition).
- **Aucune récompense** : pas d'XP, de crédit ni de séance (« Les pas ne créent ni séance ni récompense »). Rien n'est envoyé au serveur, donc pas de nouvelle table, de RLS ni de migration ; rien ne va vers AdMob, le marketing ou les journaux.
- **Réinstallation** : la tenue locale repart de zéro, puis reprend le jour de la nouvelle activation.

**Affichage.** Source « Compteur TITAN » et pas du jour dans le QG (`StepsCard`), le détail (`StepsScreen`) et la carrière, selon le contrat existant.
- Sur iPhone, Santé Connect n'est plus jamais proposé : carte du QG, ligne de l'écran Pas, carte et ligne de Sources.
- Textes FR/EN/DE mis à jour : explication, refus, guide, sources.

**Politique de confidentialité FR/EN/DE** (pages régénérées) : « Android : autorisation activité physique ; iPhone : accès Mouvements et forme, sans Apple Santé ». Les pas restent sur le téléphone.

**Déclaration App Store.** Aucune catégorie « Santé et forme » n'est collectée au sens d'Apple, car rien ne quitte l'appareil. Le manifeste de confidentialité ne change donc pas. La fiche ne fait pas des pas un argument.

## Permissions iOS réellement déclarées (configuration générée)

| Permission / clé | État | Texte FR (EN/DE dans `mobile/locales/*.json`) |
|---|---|---|
| Localisation « pendant l'utilisation » | Oui, GPS pendant une séance volontaire | « TITAN utilise ta position uniquement pendant une séance que tu enregistres. » |
| Localisation « toujours » | **Non** (`false` ×2) | — |
| Mode d'arrière-plan `location` | Oui (décision A3 : séance poursuivie écran verrouillé, indicateur bleu iOS) ; `fetch` retiré | — |
| **Mouvements et forme** (`NSMotionUsageDescription`) | **Oui, E5** | « TITAN lit ton nombre de pas pour l'afficher dans l'app. Rien ne quitte ton téléphone. » |
| Notifications | Locales seulement : `aps-environment` retiré par `with-ios-hygiene` ; demande à l'usage | — |
| Face ID | Non (`faceIDPermission: false`) | — |
| Caméra / photos / micro | Non déclarés : l'import GPX passe par le sélecteur de fichiers, le partage par la feuille de partage | — |
| Suivi publicitaire (ATT) | Non : publicités non personnalisées, consentement UMP | — |

Contrôles ajoutés au préflight iOS (`npm run ios:preflight -- --ios-dir ios`, exécuté par la CI `ios-native` après `expo prebuild`) :
- module `titan-pedometer` lié sur iOS ;
- texte « Mouvements et forme » propre à TITAN ;
- `NSMotionUsageDescription` localisé en fr, en et de dans `InfoPlist.strings`.

## Tests

| Test | Résultat |
|---|---|
| `mobile/__tests__/pedometerIos.test.tsx` (8 cas) : remplacement sans addition, pas d'import avant l'activation, reprise exacte après une absence, refus vu comme `blocked` sans nouvelle demande, lecture sans nombre si l'accès manque, flux, révocation au retour, autre compte | PASS |
| `pedometerStore`, `stepLedger` (Android inchangé), `stepsAccount`, `sourceCenter` (épinglé Android), `stepsCard` (cas iPhone ajoutés), `i18nSettings`, `iosArchitecture` | PASS (sauf un cas d'`iosArchitecture` qui échoue sous Windows sur le séparateur de chemin, sans lien avec E5) |
| Typage mobile `tsc --noEmit` | 0 erreur |
| Compilation Swift du module | **NON EXÉCUTÉ localement (pas de macOS)** → CI `ios-native` (iPhone arm64 non signé + simulateur), déclenchée par la PR |

## Recette iPhone courte (à faire sur appareil ; NON EXÉCUTÉ, aucun iPhone ni Mac accessible)

1. Activer le compteur : explication TITAN, puis invite « Mouvements et forme » ; accepter. Les pas du jour apparaissent (QG et écran Pas).
2. Marcher 2 minutes app ouverte : le chiffre bouge.
3. Verrouiller 5 minutes en marchant, rouvrir : les pas sont repris.
4. Réglages › TITAN › Mouvements et forme : désactiver, revenir dans l'app → message « Réglages › TITAN », plus de comptage.
5. Changer de compte TITAN : le nouveau compte est vide et désactivé.
6. GPS : séance enregistrée écran verrouillé, indicateur bleu ; refus de la localisation → message clair.
7. Notification locale (rappel ou repos) reçue.
8. Publicité en mode **test** (voir `ADMOB_IOS_FINAL.md`).
