# E3 — Tests et commandes

Machine : session cloud Linux, Node 22.23, PostgreSQL 16 local. Aucune commande n'a touché la production.
Tous les chiffres viennent des journaux de la session ; aucun n'est estimé.

## 1. Résultats finaux (code au SHA `1c3ead5b`, finalisation du 08/12/2026)

| Commande | Résultat |
|---|---|
| `cd mobile && npx tsc --noEmit` | 0 erreur |
| `cd mobile && npx jest --ci --forceExit` | **204 suites sur 204, 1 762 tests sur 1 762** (premier passage, `17ab9c7` : 201 / 1 743) |
| `cd mobile && npm run i18n:check` | 0 traduction manquante |
| `pnpm test` (racine : fonctions serveur, site, cohérence) | **1 411 tests, 0 échec** (premier passage : 1 404) |
| `bash tools/db/test-proposed.sh` | chaque migration proposée rejouée deux fois, tests des propositions verts, **163 tests SQL canoniques sur 163** |

Point de départ, avant tout changement E3 : Jest 1 671 sur 1 672 (un test dépendait du fuseau de la machine, corrigé par
`178e964`).

## 2. Tests ajoutés par E3

Finalisation : `mobile/__tests__/e3IosHardening.test.tsx` (clavier, repli live, exercice, voies, mail),
`coachOffersIos.test.tsx` (offres Coach, gestion de l'abonnement), `iosAdmobFile.test.ts` et
`tests/ios-admob-check.test.mjs` (fichier AdMob et contrôle), `tests/admin-member-reports.test.mjs` (page de
signalements) ; tests étendus : `appleBilling`, `titanPlusIos`, `playerSafety`, `b2Coach`, `rpgVisuals`, `shareStory`,
`i18nAdventure`, `notificationChannels`, `secureStorageReinstall`, `authTransition`.

| Fichier | Tests | Ce qu'ils prouvent |
|---|---|---|
| `tests/apple-billing.test.mjs` | 22 | signature et chaîne Apple, mauvais produit ou appli, rejeu, autre compte, états d'abonnement, notifications en double, rattrapage |
| `tests/admob-ssv.test.mjs` | 5 | rappel signé par Google seulement, bon bloc, doublon, fonction désactivée |
| `tests/ios-testflight-workflow.test.mjs` | 6 | démarrage manuel, confirmation, environnement protégé, ordre des étapes, scan avant signature, aucun envoi à la revue |
| `supabase/proposed/tests/e3_app_store_billing.sql` | 1 script | droits, idempotence, un seul abonnement tous magasins confondus |
| `supabase/proposed/tests/e3_content_moderation.sql` | 1 script | masque, signalement, droits d'accès à la file |
| `supabase/proposed/tests/e3_ad_reward.sql` | 1 script | 25 crédits, 3 par jour, doublon, 0 XP |
| `mobile/__tests__/appleBilling.test.ts` | 12 | offres, prix d'Apple, achat, attente, annulation, restauration, messages |
| `mobile/__tests__/titanPlusIos.test.tsx` | 5 | écran TITAN+ iPhone |
| `mobile/__tests__/playerSafety.test.tsx` | 6 | Signaler et Bloquer |
| `mobile/__tests__/clientName.test.ts` | 1 | en-tête `ios-native` / `android-native` |
| `mobile/__tests__/iosCadence.test.ts` | 7 | fenêtre de 210 s, arrière-plan, pas de rattrapage |
| `mobile/__tests__/iosAdSlot.test.tsx` | 8 | emplacement, droits, consentement, repli |
| `mobile/__tests__/iosAdsConfig.test.ts` | 6 | modes de build, refus d'un identifiant inventé ou Android |
| `mobile/__tests__/rpgBonus.test.tsx` | 6 | publicité choisie, résultat réel du serveur |
| `mobile/__tests__/forgotPassword.test.tsx` | 5 | envoi, renvoi après 60 s |
| `mobile/__tests__/secureStorageReinstall.test.ts` | 5 | session effacée après réinstallation, jamais sur Android |
| `mobile/__tests__/iosStoreCompliance.test.ts` (étendu) | 28 | aucun autre magasin nommé, fournisseur publicitaire nommé dans deux textes seulement, sauvegarde iCloud |

## 3. Contrôles iOS faits sur Linux

| Contrôle | Résultat |
|---|---|
| `npx expo prebuild --platform ios --clean --no-install` puis `npm run ios:preflight -- --ios-dir ios` | 36 contrôles sur 36 (build par défaut) — rejoué à la finalisation sur `1c3ead5b` |
| même chose avec `EXPO_PUBLIC_TITAN_IOS_ADS=test EXPO_PUBLIC_TITAN_IOS_BILLING=1` | 39 sur 39 (rejoué) |
| `cd mobile && npm run ios:ads:check` | fichier vide accepté, aucune valeur étrangère ou mal formée |
| pré-contrôle avec un commutateur Android dans un build iPhone | refus, comme attendu |
| `npx expo export:embed --platform ios --dev false --minify false …` (publicité de test et achats activés) | bundle de 12,8 Mo écrit (rejoué à la finalisation) |
| `node scripts/binary-secrets.mjs` sur ce bundle | « No server secret found » ; seule la clé `anon` publique |

## 4. Ce qui n'a pas été exécuté

| Test | Pourquoi |
|---|---|
| Compilation native, archive, signature, TestFlight | pas de Mac, pas de compte Apple ; workflow jamais lancé |
| Workflows GitHub `ios-native.yml` et `android-native.yml` sur le candidat | branche non publiée |
| Tout parcours sur iPhone ou simulateur | aucun appareil |
| Achat en bac à sable Apple, notification Apple réelle | aucun compte |
| Annonce AdMob, rappel SSV réel | aucun compte, aucun appareil |
| Réception d'e-mail sur iCloud, Outlook | aucune boîte de recette |
| Tests de bout en bout du navigateur (`tests/e2e`) | hors périmètre E3 (E1) |
| Charge, performance | interdit contre la production ; pas d'appareil |

## 5. Reprise

```bash
cd mobile && npx tsc --noEmit && npx jest --ci --forceExit && npm run i18n:check
```

```bash
pnpm test
```

```bash
bash tools/db/test-proposed.sh
```

```bash
python3 docs/v2/e-final/tools/build_registry.py --check
```
