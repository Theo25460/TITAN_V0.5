# E4.2 — Contre-audit indépendant (Fable) — point du 09/12/2026

**Verdict : PARTIEL, avec RETOUR OPUS.** Aucune clôture technique acceptée, aucun GO pilote ni production, aucun gel.
E4.1 n'est pas clos (Opus l'écrit lui-même : PARTIEL, 451 lignes « EN COURS »). Ce document est un point d'étape du
contrôle mené en parallèle ; la porte finale reste à passer sur le SHA final.

- **SHA figé contrôlé** : `8bcd4090ee7b6eabfd2e90e69e0aa52e71bdb9c1`, pointe de `integration/e4-candidate` (PR brouillon
  n° 169) du 09/12 à 11 h 01 UTC, inchangée au dernier relevé (12 h UTC).
- **SHA des preuves d'Opus** : `e9082211` (suites complètes), `d114b6ec` (reprise partielle). Voir RO-E42-03.
- Défauts et tests de fermeture : `FABLE_RETURN_TO_OPUS.md` (2 P1 latents, 2 P2, 2 P3, 1 info).
- **Correctifs Fable (décision de Théo du 09/12)** sur `claude/practical-goodall-9hi5ns`, au-dessus de `8bcd4090` :
  `7a936ab` (RO-E42-01 et -02, achat Apple) et `3c035dd` (RO-E42-05 et -06). La branche d'Opus n'a pas bougé depuis
  11 h 01 UTC et ne contient pas ces correctifs. Restent ouverts : RO-E42-03 et -04 (documents et registre d'Opus).
- Rien n'a été fusionné, déployé, migré ou activé. Fichiers touchés hors livrables E4.2 : `functions/apple-api.mjs`,
  `tests/apple-billing.test.mjs`, la migration proposée `…210000` et son test, `package.json`, `e4/tools/e4_manifest.py`.

## Lots

| Lot | État | Blobs sur `8bcd4090` | Résultat |
|---|---|---|---|
| Provenance et filiation E1/E2/C3/E3, fusions | CONTRE-AUDITÉ | commits `190e9e0`, `fe5f28c` | Conforme |
| Achat Apple : `apple-jws`, `apple-billing`, `apple-api`, `apple-notifications`, `apple-reconcile`, migration `…210000` | CONTRE-AUDITÉ (les trois derniers fichiers et la migration : lecture provisoire, Opus ne les avait pas encore relus) | inchangés depuis E3 | **2 défauts P1 latents** (RO-E42-01, -02), **corrigés** par `7a936ab` |
| Récompense publicitaire : `admob-ssv.mjs`, migration `…230000` | CONTRE-AUDITÉ | inchangés depuis E3 | Pas de défaut |
| Webhook Web (Paddle) : signature et rejeu, `functions/webhook.mjs` 103–141, 255–300 | CONTRE-AUDITÉ (partiel) | inchangé | Pas de défaut sur la partie lue |
| Achat Google Play (ouvert en production) : `play-billing.mjs`, `play-notifications.mjs`, `play-auth.mjs`, `play-reconcile.mjs` 30–94 | CONTRE-AUDITÉ (fonctions lues ; migrations Play héritées, non relues) | inchangés depuis E2 | Pas de défaut. Remarque : un 404 de Google écrit aussi « gone » ; Google ne documente pas de 404 passager, donc pas de ticket |
| Isolation des données (RLS, droits, fonctions) au niveau du catalogue | CONTRE-AUDITÉ (banc seulement) | 132 migrations + 6 propositions | Pas de défaut |
| Mot de passe oublié mobile : `ForgotScreen.tsx`, test, `auth.tsx` 218–222 | CONTRE-AUDITÉ | inchangés depuis `e9082211` | Conforme, pas de masquage |
| Test de modération (E4-02), banc SQL en UTC (E4-01) | CONTRE-AUDITÉ | inchangés | Conforme |
| Fiabilité des tests (ignorés, neutralisés, orphelins, toujours vrais) | CONTRE-AUDITÉ | toute l'arborescence de tests | 1 test orphelin (RO-E42-06) |
| Manifeste, empreintes, registre | CONTRE-AUDITÉ (provisoire) | fichiers `e4/` | RO-E42-03, -04, -05 |
| Publicité Android et iOS (droit sans pub, consentement) | Sondage seulement | `mobile/src/ads/policy.ts`, `useAds.ts`, `manager.ts` | Rien d'anormal |
| Mobile live, brouillons, stockage, GPX, export, événements, Atelier (35 fichiers), `js/core/live-voies.js` | **EN COURS OPUS** | modifiés après `e9082211` | Non audité |
| DATA-03 (`logsCache.ts`, plafond AsyncStorage) | EN ATTENTE | dépend de `mobile/src/lib/storage.ts`, modifié par `8bcd409` | Non audité |
| `js/app/semaine.js` 432–465 et tests e2e associés (E4-06, E4-07) | LIBÉRÉ, non traité | inchangés | Reste à faire |
| Authentification mobile : `mobile/src/data/auth.tsx` 58–248, clés de cache par compte, retour Google (PKCE) | CONTRE-AUDITÉ | inchangé depuis `e9082211` | Pas de défaut |
| `BillingRecovery.tsx`, liens profonds Web, XP/crédits/GPS hors ligne, migrations Play | LIBÉRÉ ou hérité, non traité | inchangés | Reste à faire |
| Appareils, achats bac à sable, e-mails Outlook/iCloud, pilote | **BLOQUÉ EXTERNE** | — | Non testé, non prouvé |

## Contrôles réellement faits

| Contrôle | Commande ou lecture | Résultat |
|---|---|---|
| Filiation | `git merge-base --is-ancestor` pour `adf0112`, `f28ba84`, `63cb8e4`, `536d409`, `694453e`, `4094de0`, `76345cc`, `0dae9af` | 8 ancêtres sur 8 ; arbre de `694453e` = `f5f9438` annoncé |
| Fusions sans ajout caché | `git merge-tree --write-tree` des parents, comparé au commit | C3 : arbre identique ; E3 : écart limité aux 3 conflits annoncés |
| Manifeste contre arbre | script Python, `MANIFEST_FILES.csv` contre `git ls-tree -r` | 0 écart sur `e9082211` ; 74 écarts sur `8bcd4090`, dont 36 hors `docs/` |
| Registre | `python3 docs/v2/e-final/tools/build_registry.py --check` | « register up to date: 1025 rows », code 0 |
| Suite racine complète | `pnpm test` sur `8bcd4090` | 1 411 / 1 411, 0 ignoré, code 0 (égal au chiffre d'Opus) |
| Sentinelles paiement | `node --test` Play, Apple, AdMob, webhook, `no-currency-purchase`, `release-safety`, test orphelin | 98 / 98, code 0 |
| Banc SQL canonique | `bash tools/db/test-migrations.sh` sur `8bcd4090` | « OK: migrations and tests passed on a clean replica », code 0 |
| Banc SQL des propositions | `bash tools/db/test-proposed.sh` | propositions passées deux fois, « canonical tests: 163/163 passed », code 0 |
| Catalogue de la base | requêtes `pg_class`, `pg_policy`, `pg_proc` sur une base jetable | 0 table sans RLS (schémas `public` et `private`) ; 0 fonction `SECURITY DEFINER` sans `search_path` ; 0 règle d'écriture « toujours vrai » ; 7 fonctions à privilèges ouvertes aux anonymes (cartes publiques, aperçus de liens, drapeaux, version du catalogue) ; 249 ouvertes aux comptes connectés, dont 231 lisent `auth.uid()`, 13 exigent un administrateur, 5 publiques |
| Tests neutralisés | `rg` sur `.skip`, `.only`, `todo`, `or true`, `|| true`, assertions triviales | aucun dans les tests ; `|| true` seulement sur des collectes de diagnostic |
| Tests jamais lancés | scripts `package.json` contre fichiers présents | 293 lancés sur 294 |
| Changements de tests d'E4.1 | `git show a952804`, `git show 20a9629` | assertions resserrées, pas relâchées |
| CI de la PR 169 | `gh api …/commits/8bcd4090/check-runs` | 14 contrôles : 6 succès, 5 en cours, 1 neutre, 2 échecs attendus (voir limites) |
| Reproductions | `fable-repro/ro-e42-01…sql`, `fable-repro/ro-e42-02…mjs` | défauts reproduits |
| Après correctifs (`3c035dd`) | `pnpm test` ; `bash tools/db/test-proposed.sh` ; `pnpm run typecheck`, `build`, `audit`, `release-check` | 1 419 / 1 419 code 0 ; propositions passées deux fois et « canonical tests: 163/163 passed », code 0 ; code 0 partout |
| Correctif vu rouge puis vert | `node --test tests/apple-billing.test.mjs` avant et après | 4 échecs sur 28 avant, 28 / 28 après |
| CI de `8bcd4090`, second relevé | `gh api …/check-runs` | « APK et AAB release », « iPhone (arm64, non signé) », « Types et tests unitaires », « Migrations (Postgres 17.6) », « Tests et build public » : succès ; émulateur Android, simulateur iOS et Playwright encore en cours |

Lu ligne à ligne par moi : `apple-jws.mjs`, `apple-billing.mjs`, `apple-api.mjs`, `apple-notifications.mjs`,
`apple-reconcile.mjs`, `admob-ssv.mjs`, `play-billing.mjs`, `play-notifications.mjs`, `play-auth.mjs`, les migrations
`…210000` et `…230000`, `ForgotScreen.tsx`. Empreinte de la
racine Apple G3 : conforme à ma connaissance, non revérifiée en ligne. Tout le reste est hérité, non relu.

## Échantillonnage du registre

- 16 lignes tirées au hasard (graine 42) parmi les 145 « BLOCAGE EXTERNE RÉEL » dont le type évoque du code
  (`reste_a_faire`, `test_absent`, `anomalie`, `limite`…) : 12 sont bien des décisions ou accès du propriétaire, 4
  reposent sur « ni téléphone, ni KVM, ni SDK ». Pour deux d'entre elles au moins (M1-22, V171-02) l'obligation accepte
  un émulateur ou un rejeu, que la CI fournit (RO-E42-04).
- Ouvert par gravité : 9 P0 et 60 P1 « EN COURS », 11 P0 et 184 P1 en blocage externe. Aucune ligne close sans preuve.
- Un P0 « EN COURS » vérifié sur le banc paraît déjà résolu (RO-E42-07).

## Limites

- Les journaux d'Opus sont hors dépôt : leurs empreintes ne sont pas vérifiables. J'ai rejoué moi-même la suite racine et
  les deux bancs SQL ; je n'ai rejoué ni Jest mobile (1 771 tests), ni la suite navigateur, ni le typage.
- Isolation : contrôlée sur le banc (structure de production capturée le 05/10 + migrations), pas sur la production.
  Storage et Realtime non contrôlés. Le contrôle de catalogue ne prouve pas qu'une fonction utilise bien `auth.uid()`.
- Deux contrôles CI échouent : « Audit de titan-app.fr » et « probe ». Ils comparent le site publié au contrat du
  candidat (`/de/`, `/en/`, `/sortie` absents en production). C'est attendu tant que rien n'est publié.
- Aucun appareil, aucun achat, aucune pub réelle, aucun e-mail réel.
- Après mes correctifs : Jest mobile, la suite navigateur et le banc SQL canonique seul n'ont pas été rejoués. Mon diff
  ne touche ni `mobile/`, ni le site, ni `supabase/migrations/`. Aucune CI n'a tourné sur ma branche (pas de PR).
- Le transfert d'abonnement repose sur le comportement d'Apple (`originalTransactionId` stable, `appAccountToken` du
  dernier achat). Il est testé contre un Apple simulé ; la preuve réelle reste un achat bac à sable.

## À signaler à Théo

- Chaque commit poussé sur la PR 169 déclenche une Deploy Preview Netlify (« Deploy Preview ready! »). Ce n'est pas
  la production, mais la consigne dit « aucun déploiement Netlify, y compris preview ». À décider : couper les previews
  de cette PR ou l'accepter par écrit.
- `FINAL_GO_NO_GO.md` n'est pas complété par Fable à ce stade : le fichier est encore modifié par Opus. Ajout prévu à la
  porte finale, sans toucher au verdict d'Opus.

## Porte finale (à faire quand E4.1 est clos)

1. Relever le SHA final ; `git diff --name-only 8bcd4090..<final>` ; marquer INVALIDÉ tout lot dont un blob a changé.
2. Vérifier que manifeste, index et rapport de tests portent ce SHA, et que les runs CI de ce SHA sont verts.
3. Vérifier que les correctifs `7a936ab` et `3c035dd` sont dans le SHA final (fusion de ma branche), puis rejouer
   `pnpm test`, les deux bancs SQL et les sentinelles paiement.
4. Traiter les lots « reste à faire » ci-dessus, en priorité liens profonds Web et hors ligne.
5. Vérifier qu'il ne reste aucun P0/P1 technique réalisable ouvert, puis seulement rendre le verdict.
