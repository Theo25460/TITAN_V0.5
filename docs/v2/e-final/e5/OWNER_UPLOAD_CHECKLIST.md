# Ce que Théo fait pour publier — dans l'ordre (E5)

Candidat : branche `integration/e5-release-candidate` (SHA final dans `RELEASE_ARTIFACTS.json`). Rien n'est publié, fusionné, migré ni activé par E5.

Quatre états à ne pas confondre :
1. **Code terminé**, dans la branche ;
2. **Prêt à construire et téléverser**, avec les artefacts CI ;
3. **Prêt à la recette et au pilote**, après les essais ci-dessous ;
4. **Autorisé à publier**, seulement par ton accord écrit, étape par étape.

Le détail des étapes existantes reste dans `../e4/RELEASE_RUNBOOK.md` (séquence et retour arrière par étape) et `../e4/ROLLBACK_RESTORE.md`. Cette liste ne les recopie pas : elle dit quoi faire, dans quel ordre, avec les commandes exactes.

> **Fait le 09/12/2026 avec ton accord** :
> - § 0 : PR #170 ouverte, CI verte ;
> - § 4 : sauvegarde vérifiée, puis 28 + 8 migrations en production ;
> - § 5 : `main` avancé à `89efd93`, site en ligne, bouclier SEO de production P0 0 / P1 0 ;
> - § 2 : AAB 1400 signé produit (`titan-2.0.0-1400-upload.aab`, run 48406652709).
>
> **Fait le 10/12/2026** : § 2, AAB **2000** (version 2.0.0) signé avec la clé d’envoi, run 48490988316, commit `1d5070f3`. Il remplace le 1400. Son fichier,
> `titan-android-2000-upload`, reste sur GitHub jusqu’au 09/01/2027.
>
> Il te reste : les secrets iOS (§ 3), l’envoi de l’AAB sur la piste interne (§ 2.2), les essais (§ 1), le mot de passe de la base à changer, et Search Console à J+1, J+7, J+14 et J+28.

## 0. CI du candidat (5 min, une seule fois)

1. Ouvre la PR **en brouillon** : https://github.com/Theo25460/TITAN_V0.5/compare/main...integration/e5-release-candidate?expand=1 → « Create draft pull request ». Titre : « E5 — candidat final (brouillon, ne pas fusionner) ». **Ne fusionne pas.**
2. Elle lance :
   - « Qualité » : tests, build, Playwright, bouclier SEO sur l'aperçu, migrations Postgres 17.6 ;
   - « Android natif » : tests, APK/AAB avec signature jetable, parcours émulateur ;
   - « iOS natif » : iPhone arm64 non signé et simulateur ;
   - un aperçu Netlify isolé.
3. Attendu : tout vert. Deux sondes échouent par construction tant que la production sert l'ancien site : « Sonde production » et « Audit du site publié ». Elles comparent le site actuel au candidat ; ce ne sont pas des défauts du candidat.

## 1. Essais externes regroupés (sans doublon ; une demi-journée par téléphone)

| # | Essai | Où | Guide |
|---|---|---|---|
| 1 | Mot de passe oublié : Gmail, **Outlook**, **iCloud**. Lien reçu → nouveau mot de passe → ancien refusé → même compte, mêmes données | boîtes de recette | `../e4/EMAIL_AUTH_FINAL.md` |
| 2 | Android S23 : brouillon GPS, journal hors ligne, achats Play en **test de licence** (achat, restauration, expiration, remboursement), pub **de test**, compteur de pas | APK/AAB de la CI (étape 0) via piste interne | `../e2/OWNER_ACTIONS_E2.md` |
| 3 | iPhone : recette courte de `IOS_STEPS_PERMISSIONS.md` (pas, verrouillage, refus, GPS, notification), achats **bac à sable**, pub en build **test** (`ADMOB_IOS_FINAL.md` § 4) | build TestFlight (étape 3) | `../e3/IOS_OWNER_HANDOFF.md` § 7 |
| 4 | Web sur iPhone (Safari) et Android (Chrome) : défiler QG, journal, semaine, aventure, communauté avec le pouce en diagonale ; rien ne doit partir sur le côté | aperçu Netlify de la PR | `WEB_SCROLL_FIX.md` |
| 5 | Relecture EN/DE des nouveaux textes (pas iPhone, politique version 16) | app et `/en/privacy`, `/de/datenschutz` | — |

Chaque essai donne « ça marche » ou « ça ne marche pas » avec une capture. Aucun essai ne se coche sans avoir été fait.

## 2. Android — paquet Play (30 min)

1. GitHub → Actions → « Android natif (React Native) » → *Run workflow* sur `integration/e5-release-candidate`, avec :
   - `signing = upload` (secrets de la clé d'envoi) ;
   - `version_code` supérieur à 2000, le dernier code signé (`mobile/docs/last-version-code.txt`), et au plus grand code vu dans l’explorateur d’App Bundles de Play Console ;
   - `version_name` de la forme `x.y.z`, pas `1.0.0` ;
   - `ads = off` ou `test` pour la recette ; `live` seulement après tes essais.
2. Télécharge l'artefact AAB signé, puis Play Console → piste de **test interne** → importer.
3. Progressif après recette : 10 %, puis 50 %, puis 100 %, avec 48 h sans nouveau plantage ni ANR par palier (runbook, étape 8).

## 3. iPhone — TestFlight (1 h ; compte Apple et certificats requis)

- **Par la CI** : Actions → « iOS TestFlight (manuel, signé) ».
  - Confirmation : `ENVOYER A TESTFLIGHT`.
  - Version : `1.0.0` ; build vide = automatique.
  - Achats selon ta décision ; secrets Apple listés dans `../e3/IOS_OWNER_HANDOFF.md` § 5.
- **Ou sur un Mac** :
  ```bash
  cd mobile && npm ci && npx expo prebuild --platform ios --clean
  npm run ios:preflight -- --ios-dir ios && npm run ios:ads:check -- --live
  cd ios && pod install && xcodebuild -workspace TITAN.xcworkspace -scheme TITAN -configuration Release -archivePath build/TITAN.xcarchive archive
  ```
  Puis Xcode → Organizer → *Distribute App* → App Store Connect.
- **Publicité** : `EXPO_PUBLIC_TITAN_IOS_ADS=test` pour la recette. `live` seulement après les essais et ton accord. Dans ce cas :
  - retire « sans publicité » de la fiche ;
  - complète la confidentialité App Store (`ADMOB_IOS_FINAL.md`).
- **Consoles** :
  - App Store Connect : fiche (`mobile/docs/store/app-store.*.md`), confidentialité, notes pour l'examinateur (`../e3/IOS_OWNER_HANDOFF.md` § 6) ;
  - AdMob : application iOS liée et rappel SSV ;
  - Netlify (fonctions seulement) : `ADMOB_IOS_REWARDED_UNIT=ca-app-pub-8126986266950187/9531521331`, puis `ADMOB_SSV_ENABLED=true`.

## 4. Base de données (après accord écrit ; 20 min)

1. Sauvegarde vérifiée (Supabase → Backups ou `pg_dump`) : un fichier daté.
2. Contrôle sur base jetable (déjà vert en E5, à rejouer si plus de deux semaines ont passé) : `bash tools/db/test-proposed.sh` (attendu « canonical tests: 165/165 passed », « OK »).
3. Lecture seule en production : `tools/db/preflight-production.sql`.
4. Migrations proposées, dans l'ordre des noms de fichiers de `supabase/proposed/`, une par une : aucun écart dans `tools/db/postflight-production.sql`.
5. Drapeaux et interrupteurs serveur restent fermés : `APPLE_BILLING_ENABLED`, `ADMOB_SSV_ENABLED`, `content_report_v1`, `ads.ios.rewarded`… On les ouvre un par un, avec 24 h sans alerte entre deux.

## 5. Web — production (après la PR verte et la recette Web ; 15 min)

1. SEO avant :
   - `node tools/seo-guard.mjs check --dist dist --context production` (E5 : P0 0, P1 0) ;
   - sur l'aperçu : `node tools/check-seo-live.mjs https://deploy-preview-<n>--titano-app.netlify.app` ;
   - note la référence Search Console sur 7 et 28 jours (clics, impressions, pages indexées).
2. Netlify → publier le deploy de l'aperçu, ou fusion autorisée selon ton choix.
3. Le jour même : `node tools/seo-guard.mjs check --base https://titan-app.fr --expect-commit <SHA> --scope full --fail-on p0`, puis `node tools/check-seo-live.mjs https://titan-app.fr`.
4. Observatoire à J+1, J+7, J+14 et J+28 (`docs/SEARCH_CONSOLE_RELEASE_RUNBOOK.md`). Ne pas attendre un classement stable avant J+28.
5. Après publication seulement : nouveaux modèles d'e-mail (`supabase/templates/README.md`), puis refaire l'essai 1.
6. Liens de téléchargement Android et iOS sur le site : seulement quand les fiches existent réellement. Aucune URL de store n'est inventée.

## 6. Retour arrière (si un palier se passe mal)

| Plateforme | Geste |
|---|---|
| Web | Netlify → « Publish deploy » sur le deploy précédent (instantané) |
| Android | Play Console → arrêter le déploiement progressif ; nouveau `versionCode` corrigé |
| iPhone | retirer le build de TestFlight ou de la vente, ou soumettre une version corrigée |
| Base | refermer les drapeaux (aucune fonction ne s'active sans eux) ; restauration depuis la sauvegarde de l'étape 4.1 en dernier recours (`../e4/ROLLBACK_RESTORE.md`) |

## 7. Ensuite (jalons séparés, pas une mission de code)

- Pilote de 30 jours : `../e4/PILOT_30D.md`.
- Gel de six mois : `../e4/MAINTENANCE_6_MONTHS.md`.
- Un regard indépendant E6 est possible plus tard. Ce n'est pas une condition à relancer automatiquement.
