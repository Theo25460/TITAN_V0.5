# Résultats sur la copie intégrée

| Contrôle | Résultat et portée |
|---|---|
| Jest mobile du dépôt | 190 suites, 1 655 tests réussis, aucun échec ni test ignoré. Inventaire comparé par chemin. Exécution UTC, séquentielle dans chaque lot, avec arrêt forcé de Jest. La fermeture naturelle du processus reste à vérifier. |
| Jest ciblé Android | 5 scénarios du formulaire de récupération et 2 scénarios du journal et de l’identité GPX réussis. Fournisseur et interfaces natives simulés. |
| Web | 1 371 tests unitaires réussis. Typage et build réussis. Huit vérifications ciblées réussies en navigateur pour les imports, le rapprochement de séances et la facturation. |
| Stockage, formats et serveur | 54 contrôles réussis, dont 14 contrôles ciblés stockage et formats mobiles. SQLite local à 6 Mio échoue au scénario 10 000 séances. Le même scénario passe à 32 Mio. |
| Comparaison de référence | 15 contrôles conformes. Le témoin négatif diverge sur deux données attendues. |
| Android | Typage mobile, vérification des traductions et prébuild réussis. 18 libellés de raccourcis conformes. Metro a généré le JavaScript de production (1 861 modules, 50 ressources). Voir le verdict pour Gradle. |

## Rejouer

Installer les dépendances verrouillées du dépôt et de mobile avec les gestionnaires du projet. Les sondes demandent le dossier privé aux chemins de l’archive. Depuis la racine du worktree reconstitué, les principales commandes sont les suivantes.

```sh
pnpm typecheck
pnpm test
pnpm build
node --test docs/v2/e-final/e2/data/storage-check.mjs docs/v2/e-final/e2/data/formats-check.mjs tests/play-billing.test.mjs
node tools/journal-profile/reference-check.mjs
node docs/v2/e-final/e2/data/quota-check.mjs 6
node docs/v2/e-final/e2/data/quota-check.mjs 32
cd mobile
npm run typecheck
TZ=UTC npx --no-install jest --ci --runInBand --forceExit
npx --no-install jest --runInBand --config ../docs/v2/e-final/e2/auth/jest.android.json
npx --no-install jest --runInBand --config ../docs/v2/e-final/e2/ux/jest.android.json
npx --no-install expo prebuild --platform android --no-install
python ../docs/v2/e-final/e2/build/check_resources.py
cd android
./gradlew --no-daemon :app:bundleRelease
```

Le test à 6 Mio doit reproduire SQLITE_FULL sur le candidat. Les tests de navigateur demandent le navigateur Playwright correspondant au verrou. Les résultats d’un poste sans téléphone, compte de licence ou boîte Android contrôlée ne couvrent ni les capteurs, ni Play, ni le trajet réel du courriel.

Le scénario « Marées first » a réussi en 3 195 ms au sein de la suite complète, puis en 1 471 et 1 446 ms lors de deux relances ciblées pendant Gradle. Le seuil demandé est de 5 000 ms.

## Contrôles supplémentaires du 9 décembre

Sur le même arbre, smoke, session-local-date et journal-calendar-filters ont donné 377 réussites sur 379. Ce lot est distinct des huit tests de la veille. Les contrôles couvrent notamment le lien de récupération confirmé, expiré et en erreur réseau, les changements d’heure et les filtres de calendrier. Les services de test sont simulés.

Deux contrôles de l’export du profil ont échoué au premier passage. La relance des 14 contrôles de l’export sur le candidat privé donne 13 réussites. La relance témoin sur E1 seul (63cb8e4) avec le même navigateur et les dépendances verrouillées donne aussi 13 réussites. Le contrôle de changement de session avant le départ de l’export échoue sur les deux arbres. Le second contrôle, en dépassement de délai au premier passage, réussit lors des deux relances. Aucun dossier réel d’utilisateur utilisé. L’équipe Web doit reprendre le contrôle encore rouge et expliquer la divergence avec le bilan historique E1.

Depuis la racine, après avoir généré dist avec pnpm build et installé Chromium compatible avec Playwright, rejouer :

```sh
node --test --import ./tests/e2e/_no-consent-banner.mjs --test-concurrency=1 tests/e2e/smoke.e2e.mjs tests/e2e/session-local-date.e2e.mjs tests/e2e/journal-calendar-filters.e2e.mjs
```
