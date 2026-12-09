# E4.2 — Retours à Opus (contre-audit Fable, 09/12/2026)

SHA contrôlé : `8bcd4090ee7b6eabfd2e90e69e0aa52e71bdb9c1` (`integration/e4-candidate`, PR brouillon n° 169).

**Mise à jour du 09/12 (décision de Théo : Fable corrige lui-même).** Les défauts de code sont corrigés sur la branche
`claude/practical-goodall-9hi5ns` (base `8bcd4090`, branche d'Opus non modifiée). Ces correctifs ne sont pas dans
`integration/e4-candidate` tant que la branche de Fable n'y est pas fusionnée.

| ID | État | Commit | Preuve |
|---|---|---|---|
| RO-E42-01 | **CORRIGÉ** | `7a936ab` | test SQL étendu (transfert, refus sans preuve d'Apple, lecture périmée, écriture refusée) ; 3 tests Node |
| RO-E42-02 | **CORRIGÉ** | `7a936ab` | 3 tests Node (7 codes × 2 statuts × 3 chemins, codes définitifs, sonde) ; 4 tests rouges avant correctif |
| RO-E42-05 | **CORRIGÉ** (outil) | `3c035dd` | `e4_manifest.py` écrit en LF ; le manifeste lui-même reste à régénérer par Opus |
| RO-E42-06 | **CORRIGÉ** | `3c035dd` | le test est dans `pnpm test` |
| RO-E42-03, -04, -07 | OUVERT | — | documents et registre d'Opus, non modifiés par Fable |

Suites rejouées après correctifs : `pnpm test` 1 419 / 1 419, code 0 ; `bash tools/db/test-proposed.sh` code 0, « canonical
tests: 163/163 passed » ; `typecheck`, `build`, `audit`, `release-check` code 0. Les sections ci-dessous décrivent les défauts
tels qu'ils étaient sur `8bcd4090`.

| ID | Gravité | Zone | Résumé |
|---|---|---|---|
| RO-E42-01 | **P1** (latent : `APPLE_BILLING_ENABLED` fermé, migration non appliquée) | Achat Apple | Réabonnement depuis un autre compte TITAN : Apple encaisse, l'accès est refusé pour toujours |
| RO-E42-02 | **P1** (latent, même condition) | Achat Apple | Une erreur passagère d'Apple (404 « réessayez ») retire l'accès d'un abonné payant |
| RO-E42-03 | P2 (preuve, bloque la clôture) | Manifeste et rapports | Le manifeste désigne `e9082211` ; 36 fichiers de code ont changé depuis sans suites complètes |
| RO-E42-04 | P2 (registre) | Registre | 56 lignes « blocage externe : ni téléphone, ni KVM, ni SDK » sont réalisables par la CI de la PR 169 |
| RO-E42-05 | P3 | Manifeste | L'empreinte de `MANIFEST_FILES.csv` ne correspond pas au fichier livré |
| RO-E42-06 | P3 | Tests | `tests/redirects-unpublished.test.mjs` n'est lancé par aucune commande |
| RO-E42-07 | info | Registre | REPO-TODO-14 (P0 « EN COURS ») paraît déjà résolu sur le banc |

## RO-E42-01 — Réabonnement Apple depuis un autre compte TITAN : payé, jamais servi

- **Fichiers** : `supabase/proposed/20261208210000_e3_app_store_billing.sql` lignes 100 et 121
  (`titan_apply_entitlement_v1`, `ENTITLEMENT_OWNED_BY_OTHER`) ; `functions/apple-api.mjs` lignes 193–205
  (`syncAppleSubscription`) ; `functions/apple-notifications.mjs` ligne 33 ; `functions/apple-billing.mjs` lignes 105–106.
- **Cause** : la ligne du registre est indexée par l'`originalTransactionId` d'Apple. Cet identifiant reste le même pour un
  identifiant Apple et un groupe d'abonnements, y compris après une expiration suivie d'un réabonnement. Le verrou « un
  identifiant = un compte » ne regarde pas si l'ancienne ligne est encore active. Sur Google Play le problème n'existe
  pas : chaque nouvel achat a un nouveau jeton.
- **Scénario** : le compte A s'abonne, l'abonnement expire. Plus tard, la même personne (même identifiant Apple) se
  réabonne en étant connectée au compte B (deuxième compte, inscription Google puis e-mail, téléphone partagé). Apple
  encaisse et signe une transaction liée à B (`appAccountToken` = B). `apple-billing` répond 409
  `purchase_already_used`. La notification retrouve A comme propriétaire et s'arrête sur `account-mismatch`. Ni A ni B
  n'ont l'accès, et « Restaurer » donne le même refus. Seule la suppression du compte A libère la ligne.
- **Reproduction** : `psql -f docs/v2/e-final/e4/fable-repro/ro-e42-01-resubscribe-other-account.sql` sur la base du banc
  (migrations canoniques et proposées). Résultat obtenu : `B pays now -> REFUSED: ENTITLEMENT_OWNED_BY_OTHER`,
  `B is_elite = f ; A is_elite = f`.
- **Correction attendue** (structurelle, donc Opus) : quand la réponse fraîche et signée d'Apple lie l'abonnement à un
  autre compte que le propriétaire enregistré, transférer la ligne au compte qu'Apple désigne, dans la même transaction,
  et recalculer les deux profils. Le refus reste pour tout appel sans cette preuve d'Apple (jeton absent ou différent).
- **Tests de fermeture** : test SQL (transfert quand Apple désigne B ; refus sans désignation ; A ne garde rien) ;
  tests Node `apple-billing` (200 pour B), notification `SUBSCRIBED` et rapprochement horaire ; puis
  `bash tools/db/test-proposed.sh` et `pnpm test`.

## RO-E42-02 — Une erreur passagère d'Apple retire l'accès d'un abonné payant

- **Fichiers** : `functions/apple-api.mjs` ligne 91 (`if (result.status === 404 || result.status === 400) return { found: false }`),
  lignes 173–180 (écriture `gone`), ligne 115 (sonde des identifiants) ; `tests/apple-billing.test.mjs` lignes 64, 268 et
  410–412 (la simulation ne distingue aucun code d'erreur).
- **Cause** : tout 404 ou 400 est lu comme « Apple ne connaît plus cet abonnement ». Or l'API App Store Server renvoie
  aussi des 404 **à réessayer** : `AccountNotFoundRetryableError` (4040002), `AppNotFoundRetryableError` (4040004),
  `OriginalTransactionIdNotFoundRetryableError` (4040006). Vérifié le 09/12 dans la documentation publique d'Apple
  (`developer.apple.com/documentation/appstoreserverapi/error-codes`).
- **Effet** : pour un propriétaire connu (rapprochement horaire ou notification), l'accès est écrit inactif, statut
  `gone`. La ligne sort alors de `titan_apple_entitlements_due_v1` (ni active, ni `billing_retry`) : elle n'est plus
  relue avant le prochain renouvellement ou une restauration manuelle. `AppNotFoundError` (4040003, mauvais identifiant
  d'app ou clé) produirait le même retrait pour toutes les lignes dues, 50 par heure. C'est la même famille que
  l'incident Google Play du 18/11.
- **Second effet** : la sonde (ligne 115) accepte n'importe quel 400 ou 404 comme « identifiants valides ». Avec une
  erreur « app introuvable », la feuille de paiement s'ouvre alors que toute vérification échouera ensuite.
- **Reproduction** : `node docs/v2/e-final/e4/fable-repro/ro-e42-02-apple-retryable-404.mjs "$(git rev-parse --show-toplevel)"`.
  Résultat obtenu pour 4040006, 4040002, 4040004 et 4040003 : `{"found":false} -> {"outcome":"gone","final":true}` et une
  écriture `p_is_active: false, p_status: "gone"`.
- **Correction attendue** : lire `errorCode`. « Inconnu chez Apple » seulement pour les codes définitifs de transaction
  introuvable ou d'identifiant invalide ; tout autre code, ou un corps illisible, devient `unavailable` (à réessayer,
  rien d'écrit). La sonde n'accepte que le code « transaction introuvable ».
- **Tests de fermeture** : cas Node par code (4040002, 4040004, 4040006, 4040003, corps vide) sur les trois chemins
  (vérification, notification, rapprochement) : aucun appel à `titan_apply_apple_entitlement_v1`, résultat non final ;
  cas 4040010 inchangé ; sonde refusée sur 4040003.

## RO-E42-03 — Le manifeste et les rapports ne décrivent plus la pointe de la branche

- `FINAL_RELEASE_MANIFEST.json`, `FINAL_TEST_REPORT.md`, `FABLE_HANDOFF.md` et `CRITICAL_DIFFS_INDEX.json` désignent
  `e9082211` et écrivent « les commits postérieurs ne touchent que `docs/` ». Sur `8bcd4090`, `git diff --name-status
  e908221..8bcd409 -- . ':!docs'` liste 36 fichiers de code (`js/core/live-voies.js`, 35 fichiers `mobile/`).
- Suites complètes consignées : `e9082211`, puis un passage partiel sur `d114b6ec`. Sept commits de code suivent
  (`2041834` à `8bcd409`) sans résultat consigné. `MANIFEST_FILES.csv` (4 230 lignes) correspond exactement à l'arbre
  d'`e9082211`, pas à la pointe (4 272 fichiers).
- **Attendu à la clôture** : toutes les suites de `FINAL_TEST_REPORT.md` sur le SHA final, manifeste et index régénérés,
  phrase « docs uniquement » retirée ou redevenue vraie. Citer les exécutions CI de la PR 169 (identifiants des runs) :
  les journaux « hors dépôt » ne sont pas vérifiables par un tiers.

## RO-E42-04 — Des « blocages externes » que la CI de la PR 169 sait lever

- 56 lignes de `RESIDUAL_CLOSURE.csv` (3 P0, 24 P1, 22 P2, 7 P3) sont classées BLOCAGE EXTERNE RÉEL avec le motif « cette
  session n'a ni téléphone, ni KVM, ni SDK Android ». E1-19 (CI sur le commit final) l'est aussi.
- Depuis l'ouverture de la PR 169, GitHub lance sur chaque commit : « APK et AAB release », « Parcours réel sur
  émulateur Android », « Simulateur iOS (lancement) », « iPhone (arm64, non signé) », « Parcours navigateur
  (Playwright) », « Migrations sur une réplique vide (Postgres 17.6) ». Sur `8bcd4090` à 12 h UTC : trois terminés en
  succès, cinq encore en cours.
- **Attendu** : pour chaque ligne dont l'obligation accepte « émulateur ou appareil », rattacher la preuve CI du SHA final
  ou la laisser ouverte ; ne garder en blocage externe que ce qui exige vraiment un appareil physique. Mettre à jour
  « Non exécuté » dans `FINAL_TEST_REPORT.md` et `builds` dans le manifeste.

## RO-E42-05 — Empreinte du manifeste de fichiers

`FINAL_RELEASE_MANIFEST.json` annonce 420 925 octets et `cdfc9f78…` pour `MANIFEST_FILES.csv`. Le fichier livré fait
416 694 octets et `15098b8e…`. L'écart vient des fins de ligne : l'empreinte a été prise sur la version CRLF, Git
enregistre LF (`sed 's/$/\r/' | sha256sum` redonne `cdfc9f78…`). Attendu : écrire en LF ou prendre l'empreinte du blob Git.

## RO-E42-06 — Test jamais lancé

`tests/redirects-unpublished.test.mjs` existe mais n'est dans ni `pnpm test` ni `test:e2e` (293 fichiers lancés sur 294).
Lancé à la main sur `8bcd4090` : vert. Attendu : l'ajouter à `pnpm test`.

## RO-E42-07 — Aide au rapprochement

REPO-TODO-14 (P0, EN COURS) : sur le banc (capture de production + 132 migrations + propositions),
`titan_public_partnership_stats` n'est plus `SECURITY DEFINER` (`prosecdef = f`). À fermer avec cette preuve si la
lecture du code le confirme. Indice que les 283 lignes E1 contiennent des points déjà résolus.
