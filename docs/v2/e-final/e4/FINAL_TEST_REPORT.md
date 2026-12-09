# Rapport de tests E4.1 — candidat intégré

SHA du code testé : `e9082211` (arbre dans `FINAL_RELEASE_MANIFEST.json`). Les commits qui suivent ne touchent que
`docs/`. Environnement : session cloud, 2 cœurs, Node 22.23.5, PostgreSQL 16.15 jetable, Chromium 158. Les journaux bruts
complets sont gardés hors dépôt (`~/.cache/titan-audit-logs/<sha>/`), sans secret. Leurs empreintes sont en bas de page.
Toutes les commandes ont été lancées sans `|| true`. Le code retour et les compteurs ont été lus dans chaque journal.

## Sur le SHA final `e9082211`

| Suite | Commande | Résultat |
|---|---|---|
| Racine (Web, fonctions, contrats) | `pnpm test` | **1 411 / 1 411**, 0 échec, 0 ignoré, code 0 |
| Mobile (Jest complet) | `cd mobile && TZ=UTC npx jest --ci --runInBand --forceExit` | **205 suites, 1 768 / 1 768**, code 0 (`--forceExit` encore nécessaire : V155-07 ouvert) |
| Typage, audit, contrôle de sortie | `pnpm run typecheck`, `audit`, `release-check` | code 0 tous les trois ; « Release safety check OK: 4230 tracked files » |
| Navigateur complet | `PW_CHROMIUM=/usr/bin/google-chrome pnpm run test:e2e` | **1 352 / 1 355**, code 1, 53 min : 3 échecs intermittents (ci-dessous) ; coach-followup et month-report désormais verts |

## Reprise du 09/12 après-midi (SHA `9e54ec8a`, code modifié depuis `e9082211`)

Chaque correction a son test, rouge sans elle (voir le registre, colonne preuve). Suites complètes rejouées sur `9e54ec8a` :

| Suite | Commande | Résultat |
|---|---|---|
| Racine | `pnpm test` (sur `3a00fa97`, dernier changement du site) | **1 411 / 1 411**, code 0 |
| Mobile (Jest complet, **sans** `--forceExit`) | `cd mobile && TZ=UTC node node_modules/jest/bin/jest.js --ci --runInBand` | **212 suites, 1 802 / 1 802**, code 0, 208 s : le processus se termine seul (V155-07 corrigé) |
| Mobile, typage et catalogues | `npx tsc --noEmit`, `npm run i18n:check` | code 0 ; 0 traduction manquante |
| Navigateur, fichiers touchés | `coach-tools`, `moment-context-focus` (6 fois), `accessibilite-b2` contraste (3 fois), `week-review` (16 fois, dont 8 sous charge) | tous verts |
| Navigateur complet | `PW_CHROMIUM=/usr/bin/google-chrome pnpm run test:e2e` | **1 356 / 1 356**, code 0, 55 min (E4-05, E4-08, E4-09 verts) |
| CI de la PR #169 (`8bcd409`) | GitHub Actions | tests unitaires, migrations, APK/AAB, iPhone non signé verts ; émulateur Android : 01, 02, 03 passent, 04 et 03b en échec (écran d'intention) → corrigé dans `bd48661d` |
| CI de la PR #169 (`bd48661`) | GitHub Actions | **émulateur Android API 34 : 5/5 parcours Maestro verts** puis contrôles serveur OK ; parcours navigateur (Playwright) vert ; tests unitaires, migrations, APK/AAB, iPhone non signé verts |

## Sur les SHA intermédiaires `fe5f28c3` à `20a96295` (identiques au SHA final hors `js/app/semaine.js`, un test mobile et deux tests e2e)

| Suite | Résultat |
|---|---|
| `pnpm run typecheck`, `build`, `audit`, `release-check` | code 0 ; « Release safety check OK: 4230 tracked files » |
| `pnpm run test:db` (schéma de production capturé + 132 migrations + 163 tests SQL + bancs de concurrence) | code 0, « OK: migrations and tests passed on a clean replica » |
| `bash tools/db/test-proposed.sh` (migrations proposées passées deux fois, puis tests canoniques) | code 0, « canonical tests: 163/163 passed », puis OK après correction E4-02 |
| `cd mobile && npm run typecheck` / `npm run i18n:check` | code 0 / 0 traduction manquante |
| `node scripts/ios-preflight.mjs` / `npm run ios:ads:check` | 16/16 contrôles de configuration / fichier vide mais valide |
| Sondes E2 `auth` et `ux` | 5/5 et 2/2 |
| Navigateur complet (avant les corrections E4-06 et E4-07) | 1 351 / 1 354 : coach-followup (date), month-report (focus), moment-context-focus (intermittent) |

## Diagnostic des échecs du navigateur

| Test | Sur E1 `63cb8e4` | Cause | Suite donnée |
|---|---|---|---|
| coach-followup « proposer à nouveau » | échoue aussi | date de la fixture sortie de la fenêtre autorisée le 09/12 | E4-07 corrigé |
| month-report (mois, année) | échoue 2 fois sur 3 | un nouveau rendu asynchrone faisait perdre le focus (vrai défaut) | E4-06 corrigé, test ajouté |
| moment-context-focus « recap focus » | non rejoué | rouge dans les 2 passages complets, 1 échec sur 8 en isolé | E4-05 ouvert |
| accessibilite-b2 « contrast » (e9082211) | non rejoué | vert au passage précédent ; 1 échec sur 2 en isolé | E4-08 ouvert |
| week-review « two consecutive weeks » (e9082211) | non rejoué | vert au passage précédent ; 2 sur 2 en isolé | E4-09 ouvert |

## Non exécuté (aucun résultat revendiqué)

AAB et IPA sur ce SHA. Émulateur et parcours Maestro. Appareils. Achats bac à sable. Boîtes Outlook et iCloud. CI GitHub
(il faut une demande de fusion, que la session ne peut pas ouvrir). Lecture des quotas réels. Le préflight iOS « 36/39 »
d'E3 demande un projet iOS généré (`expo prebuild`) sur Mac : il n'a pas été refait.

## Empreintes des journaux (sha256)

- `e9082211/root-test.log` : `6df7e1b317992652…`
- `e9082211/mobile-jest.log` : `448087ecc86c3c82…`
- `e9082211/e2e-full.log` : `a7b57f6685feddc6…`
- `a952804e/e2e-full.log` : `147e3db66f7c00e8…`
- `a952804e/sql-proposed-fix.log` : `c0cf6dc18b34ee11…`
- `fe5f28c3/sql-db.log` : `7e9870989d44475d…`
- `fe5f28c3/root-typecheck.log` : `afd1cdd4c60c23c8…`
- `fe5f28c3/root-build.log` : `7e2e556ff07803db…`
- `fe5f28c3/root-audit.log` : `8638df29c286992f…`
- `fe5f28c3/root-release.log` : `7d7ddf04a873d86c…`
- `fe5f28c3/mobile-tsc.log` : `bea147b446d0c961…`
- `fe5f28c3/mobile-i18n.log` : `7d59c113b4801119…`
- `fe5f28c3/ios-preflight.log` : `b131070e21e8c627…`
- `fe5f28c3/ios-ads.log` : `83ca7f14b862eba8…`

## Reprise du 09/12 (E3-26) — SHA `d114b6ec`

| Suite | Résultat |
|---|---|
| `pnpm test` | 1 411 / 1 411, code 0 |
| Jest mobile complet | **206 suites, 1 771 / 1 771**, code 0 (dont `liveStoryI18n` 3/3 ; 1 échec sur 3 sans le correctif) |
| `npx tsc --noEmit`, `npm run i18n:check` (mobile) | code 0 |
| Parcours navigateur concernés par `js/core/live-voies.js` | `live-web` 6/6, `one-aventure-live` 5/5 (Chromium 158) |
| Suite navigateur complète | non rejouée : le seul changement Web est l'ajout de `resetCache`, que le site n'appelle pas |


## Reprise E4.1-bis du 09/12 (fin d'après-midi) : SHA `a06e2f55`

Le code testé est identique entre `72f1152c` et `a06e2f55` : entre les deux, seuls des documents changent.

| Suite | Commande | Résultat |
|---|---|---|
| Racine | `pnpm test` | **1 439 / 1 439**, code 0 |
| Mobile (Jest complet) | `cd mobile && TZ=UTC node node_modules/jest/bin/jest.js --ci` | **1 810 / 1 810**, code 0 (sur `6046366a`, dernière copie des modules partagés) |
| Navigateur complet | `PW_CHROMIUM=/usr/bin/google-chrome pnpm run test:e2e` | **1 368 / 1 368**, code 0, environ 55 min. Journal : sha256 `096a3c5f09388741…` |
| SQL canonique | `pnpm run test:db` | code 0, avec les nouveaux tests 300_zz_export_sections, 300_club_season et 300_coach_feedback |
| SQL proposées | `bash tools/db/test-proposed.sh` | propositions et 165/165 tests canoniques verts, migration 20261209180000 comprise |

La suite navigateur a tourné sur Chromium 158 et non sur la version épinglée : les mêmes limites que plus haut s'appliquent.

Rien n'a été exécuté sur appareil réel, contre le vrai serveur ou en production.
