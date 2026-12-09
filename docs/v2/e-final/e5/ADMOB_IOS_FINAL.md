# E5 — AdMob iOS : identifiants réels

Commit `9bcd250`. Source : e-mail du 09/12/2026 à 12 h 53 (AdMob › Apps › TITAN (iOS)). Les valeurs sont recopiées telles quelles. Ces identifiants sont publics par nature (ils sont livrés dans l'application) ; aucun secret n'est ajouté.

| Clé de `mobile/config/ios-admob.json` | Valeur |
|---|---|
| `appId` (`GADApplicationIdentifier`) | `ca-app-pub-8126986266950187~1249706630` |
| `TITAN_iOS_Banner_Dashboard` | `ca-app-pub-8126986266950187/6142940665` |
| `TITAN_iOS_Banner_Statistics` | `ca-app-pub-8126986266950187/2179644920` |
| `TITAN_iOS_Native_Dashboard` | `ca-app-pub-8126986266950187/1573140261` |
| `TITAN_iOS_Native_Feed` | `ca-app-pub-8126986266950187/8410011355` |
| `TITAN_iOS_Rewarded_RPG` | `ca-app-pub-8126986266950187/9531521331` |

Android n'est pas modifié : application `~1902494129` et `src/ads/adIds.ts` restent identiques. Le test `iosAdmobFile` vérifie les six valeurs exactes et qu'aucune n'est un identifiant Android.

## Ce qui est réutilisé d'E3 (inchangé, testé)

- **Lecture des identifiants.** `iosAdIds.ts` associe les 5 blocs par nom. Une variable `EXPO_PUBLIC_TITAN_IOS_AD_*` ou `TITAN_IOS_ADMOB_APP_ID` l'emporte sur le fichier.
- **Trois modes.** `off`, `test` (identifiants de test de Google) et `live`, selon `EXPO_PUBLIC_TITAN_IOS_ADS`.
- **`app.config.ts`.** `GADApplicationIdentifier` et SKAdNetwork ne sont écrits que dans un build avec publicité ; l'identifiant SKAdNetwork de Google est toujours ajouté.
- **Consentement.** UMP s'exécute avant tout chargement (`delayAppMeasurementInit`). Publicité non personnalisée, pas d'`NSUserTrackingUsageDescription`. Manifeste de confidentialité « publicité » seulement dans un build avec publicité.
- **Règles (`iosCadence.ts`, `policy.ts`).**
  - Rien avant **210 s d'usage actif** (réglable de 180 à 240 s).
  - Bannière visible 25 s, pas permanente ; reprise progressive après un refus ou une absence d'annonce (`backoff` 60, 120 puis 240 s).
  - **Jamais pendant une séance** (`session-active`), **jamais pour un compte sans publicité** (`premium` validé par le serveur).
  - Pas de rafale ; un changement de compte remet la fenêtre à zéro.
- **Pub récompensée RPG.**
  - Volontaire, vérifiée côté serveur (SSV, `functions/admob-ssv.mjs`) et idempotente.
  - Elle n'accorde pas d'XP supplémentaire : règles existantes (`rpgBonus`).
  - Le serveur garde la partie après « / » de `ADMOB_IOS_REWARDED_UNIT`, ce qui correspond à la valeur affichée par `ios:ads:check`.
- **Données.** Aucune donnée de mouvement ou de santé n'est transmise à la publicité : le compteur de pas reste sur le téléphone.
- **`app-ads.txt` et `ads.txt`.** `google.com, pub-8126986266950187, DIRECT, f08c47fec0942fa0`, même éditeur.

## Contrôles E5

| Contrôle | Résultat |
|---|---|
| `cd mobile && npm run ios:ads:check -- --live` | ✓ ready for a live build. Le serveur affiche `ADMOB_IOS_REWARDED_UNIT=ca-app-pub-8126986266950187/9531521331`. SKAdNetwork : identifiant Google seul (la liste des acheteurs de Google n'est pas inventée) |
| **Défaut corrigé** dans `ios-admob-check.mjs` | La comparaison `import.meta.url === file://argv[1]` n'était jamais vraie sous Windows (ni avec un chemin contenant des espaces). Le script sortait en 0 **sans rien vérifier**, ce qui donnait un faux PASS. Corrigé par `pathToFileURL`, ainsi que dans les 3 outils `tools/` qui avaient le même motif |
| Jest mobile (blocs pub, cadence, politique, pub récompensée, configuration iOS) | Voir `FINAL_TEST_REPORT.md` |
| Préflight iOS (`ios:preflight`, liaison du module pub en mode `live`) | Voir `FINAL_TEST_REPORT.md` et la CI `ios-native` |

## Ce qui reste hors code (checklist du propriétaire)

1. **AdMob.** Vérifier l'association de l'application iOS à l'App Store une fois la fiche créée, et les 5 blocs actifs. Régler le rappel SSV du bloc `TITAN_iOS_Rewarded_RPG`.
2. **Netlify (fonctions seulement).** `ADMOB_IOS_REWARDED_UNIT=ca-app-pub-8126986266950187/9531521331`, puis `ADMOB_SSV_ENABLED=true` après le réglage SSV.
3. **App Store Connect.** Confidentialité : ajouter « Données d'utilisation / publicité » et « identifiant d'appareil, non lié, sans suivi », comme le manifeste d'un build avec publicité.
4. **iPhone réel, build `EXPO_PUBLIC_TITAN_IOS_ADS=test` uniquement.** Vérifier : refus du consentement, absence d'annonce, hors réseau, passage en arrière-plan, changement de compte, achat puis restauration (plus de publicité), pub récompensée (une seule récompense).
5. **Build `live` réel** seulement après ces essais et un accord écrit. Avoir les identifiants réels dans le binaire n'autorise pas à produire des impressions réelles.
