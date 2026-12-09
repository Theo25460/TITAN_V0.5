# E4.2 — Contre-audit indépendant (Fable) — point du 09/12/2026, deuxième passage

**Verdict : PARTIEL.** Aucune clôture technique acceptée, aucun GO pilote ni production, aucun gel. E4.1 n'est pas clos
(Opus l'écrit lui-même : 423 lignes « EN COURS » sur 1 027, et il pousse encore du code). Ce document est un point
d'étape du contrôle mené en parallèle ; la porte finale reste à passer sur le SHA final.

Depuis le premier passage, Théo a décidé que Fable corrige lui-même ce qu'il trouve, sans rien transmettre à Opus.

- **Pointe du candidat contrôlée** : `bd48661d8733f28e7d35496adecfc1850f478d7b` (`integration/e4-candidate`, PR
  brouillon n° 169), poussée le 09/12 à 11 h 32 UTC. Le premier passage portait sur `8bcd4090`.
- **Branche de Fable** : `claude/practical-goodall-9hi5ns` = `bd48661d` + 4 commits de correctifs (commit de tête `6c36270` pour
  le code). La branche d'Opus n'est pas modifiée et ne contient pas ces correctifs.
- **SHA des preuves d'Opus** : toujours `e9082211` dans le manifeste et le rapport de tests (RO-E42-03, ouvert).
- Défauts trouvés : 9 (`FABLE_RETURN_TO_OPUS.md`). Corrigés par Fable : 6. Ouverts : 2 (documents d'Opus). 1 information.
- Rien n'a été fusionné dans `main`, déployé, migré ni activé. Mes commits portent `[skip netlify] [skip ci]` et n'ont
  déclenché ni CI ni aperçu Netlify.

## Correctifs de Fable

| ID | Gravité | Défaut | Commit | Preuve |
|---|---|---|---|---|
| RO-E42-01 | P1 latent | Réabonnement Apple depuis un autre compte TITAN : payé, accès refusé pour toujours | `7a936ab` | test SQL étendu + 3 tests Node |
| RO-E42-02 | P1 latent | Une erreur passagère d'Apple retire l'accès d'un abonné payant | `7a936ab` | 3 tests Node ; 4 rouges avant correctif |
| RO-E42-08 | P2 | Semaine type modifiée sur le téléphone perdue après un conflit, avec message « gardé » (régression de V172-04, `c66c94a`) | `8e7c0bc` | 2 tests Jest, rouges avant correctif |
| RO-E42-09 | P3 | Santé Connect retiré dans l'app encore dit « Connecté » jusqu'à 30 min (effet de D1-30, `609b79d`) | `6c36270` | 2 tests Jest, 1 rouge avant correctif |
| RO-E42-05 | P3 | Empreinte du manifeste calculée sur des fins de ligne CRLF | `3c035dd` | outil corrigé ; manifeste à régénérer par Opus |
| RO-E42-06 | P3 | Un test lancé par aucune commande | `3c035dd` | le test est dans `pnpm test` |

Les deux P1 ne touchent personne aujourd'hui : l'achat Apple est fermé et sa migration n'est pas appliquée.

## Lots

| Lot | État | Référence | Résultat |
|---|---|---|---|
| Provenance et filiation E1/E2/C3/E3, fusions | CONTRE-AUDITÉ | `190e9e0`, `fe5f28c` | Conforme |
| Achat Apple (5 fonctions serveur, migration `…210000`) | CONTRE-AUDITÉ | inchangés depuis E3 | 2 P1 latents, corrigés |
| Reprise d'achat sur le téléphone : `BillingRecovery.tsx`, `appleBilling.ts` 165–200 et 330–360 | CONTRE-AUDITÉ | inchangés | Pas de défaut (jeton lié au compte, achat filtré par compte) |
| Récompense publicitaire : `admob-ssv.mjs`, migration `…230000` | CONTRE-AUDITÉ | inchangés depuis E3 | Pas de défaut |
| Webhook Web (Paddle) : `functions/webhook.mjs` 103–141, 255–300 | CONTRE-AUDITÉ (partiel) | inchangé | Pas de défaut sur la partie lue |
| Achat Google Play : 4 fonctions serveur | CONTRE-AUDITÉ (migrations Play non relues) | inchangés depuis E2 | Pas de défaut |
| Isolation des données au niveau du catalogue | CONTRE-AUDITÉ (banc seulement) | 132 migrations + 6 propositions | Pas de défaut |
| Authentification mobile : `auth.tsx` 48–248, cache par compte, retour Google, `ForgotScreen.tsx` | CONTRE-AUDITÉ | inchangés | Pas de défaut |
| Redirection après connexion sur le site : `js/app/auth.js` 22–31 | CONTRE-AUDITÉ | inchangé | Pas de redirection hors site possible |
| Rejeu et doublon d'une séance côté serveur | CONTRE-AUDITÉ par preuve rejouée | index `training_event_unique`, `sql/tests/300_training_trust.sql` | Couvert par le banc que j'ai rejoué vert |
| V172-04, fusion d'une décision de semaine en conflit (`c66c94a`) | CONTRE-AUDITÉ | `weekDecisionSave.ts`, `hooks.ts` 60–92 | 1 défaut P2, corrigé (RO-E42-08) |
| D1-30, synchro des pas (`609b79d`) | CONTRE-AUDITÉ | `mobile/src/data/steps.ts` 76–128 | 1 défaut P3, corrigé (RO-E42-09) |
| E4-12, signalement d'un message coach sur le site (`3a00fa9`) | CONTRE-AUDITÉ | `js/app/coach-tools.js` 103–104 contre la fonction SQL | Conforme |
| E3-26, récit live traduit (`d114b6e`), contrôle demandé par Opus | CONTRE-AUDITÉ | `mobile/src/core/live.ts` fin, `liveJournal.ts` 1–60 | Conforme : seuls des identifiants et des nombres partent au serveur |
| Fiabilité des tests (ignorés, neutralisés, orphelins) | CONTRE-AUDITÉ | toute l'arborescence de tests | 1 test orphelin, corrigé |
| Manifeste, empreintes, registre | CONTRE-AUDITÉ (provisoire) | fichiers `e4/` | RO-E42-03 et -04 ouverts |
| Publicité Android et iOS (droit sans pub, consentement) | Sondage seulement | `mobile/src/ads/` | Rien d'anormal |
| Les 35 fichiers mobiles et `js/core/live-voies.js` modifiés entre `e9082211` et `8bcd4090` | **EN COURS OPUS**, non audité | — | Seule preuve : Jest rejoué vert |
| Les autres commits d'Opus du 09/12 après 11 h UTC (journal, filtres, contraste, sources EN/DE, parcours émulateur) | NON AUDITÉ | 9 commits | Seule preuve : Jest rejoué vert |
| DATA-03 (`logsCache.ts`), `js/app/semaine.js` 432–465 (E4-06, E4-07), migrations Play, Storage, Realtime | NON TRAITÉ | — | Reste à faire |
| Appareils, achats bac à sable, e-mails Outlook/iCloud, pilote | **BLOQUÉ EXTERNE** | — | Non testé, non prouvé |

## Contrôles réellement faits

| Contrôle | Commande ou lecture | Résultat |
|---|---|---|
| Filiation | `git merge-base --is-ancestor` sur 8 commits d'origine | 8 ancêtres sur 8 |
| Fusions sans ajout caché | `git merge-tree --write-tree` comparé au commit | C3 identique ; E3 : écart limité aux 3 conflits annoncés |
| Manifeste contre arbre | script Python contre `git ls-tree -r` | 0 écart sur `e9082211` ; 74 sur `8bcd4090`, dont 36 hors `docs/` |
| Suite racine | `pnpm test` sur `8bcd4090`, puis sur ma branche (`6c36270`) | 1 411 / 1 411, puis 1 419 / 1 419, code 0 |
| **Jest mobile complet** | `npm ci` puis `npm test -- --ci --forceExit` dans `mobile/`, sur `6c36270` | 212 suites, 1 803 / 1 803, code 0 |
| Typage | `pnpm run typecheck` ; `npm run typecheck` dans `mobile/` | code 0 les deux |
| Contrôles de livraison | `pnpm run audit`, `pnpm run release-check` sur `6c36270` ; `pnpm run build` sur `3c035dd` | code 0 |
| Banc SQL canonique | `bash tools/db/test-migrations.sh` sur `8bcd4090` | « OK: migrations and tests passed on a clean replica » |
| Banc SQL des propositions | `bash tools/db/test-proposed.sh` sur `3c035dd` | propositions passées deux fois, « canonical tests: 163/163 passed » |
| Catalogue de la base | requêtes `pg_class`, `pg_policy`, `pg_proc` sur base jetable | 0 table sans RLS ; 0 fonction à privilèges sans `search_path` ; 0 règle d'écriture « toujours vrai » |
| Tests neutralisés ou jamais lancés | `rg` sur `.skip`, `.only`, `todo`, `|| true` ; scripts contre fichiers | aucun test neutralisé ; 293 lancés sur 294 avant correctif |
| Correctifs vus rouges puis verts | tests ciblés avant et après chaque correctif | Apple : 4 rouges puis 28 / 28 ; semaine : 2 rouges puis 5 / 5 ; sources : 1 rouge puis 12 / 12 |
| Reproductions | `fable-repro/` (3 scripts) | défauts reproduits |
| CI de `8bcd4090` | `gh api …/check-runs` et journal du parcours émulateur | APK/AAB, iPhone arm64, types et tests, migrations, build public : succès. **Parcours émulateur Android : échec**, 2 parcours sur 5 (`04-account-switch`, `03b-gps-recording`). Playwright et simulateur iOS : annulés |
| CI de `bd48661d` | `gh api …/check-runs` à 11 h 46 UTC | types et tests, migrations, build public : succès ; émulateur, APK/AAB, iPhone, Playwright : en cours |

Aucun fichier SQL n'a changé entre `8bcd4090` et `bd48661d` : les deux bancs SQL restent valables pour la pointe.

Lu ligne à ligne par moi : les fonctions Apple, AdMob et Play citées, les migrations `…210000` et `…230000`,
`ForgotScreen.tsx`, `auth.tsx` 48–248, `BillingRecovery.tsx`, `weekDecisionSave.ts`, `week-plan.js` 145–280,
`steps.ts` 60–145, `profileCopies.ts`, `api.ts` 45–125, `liveJournal.ts` 1–60. Tout le reste est hérité, non relu.

## Échec du parcours émulateur sur `8bcd4090`

Le parcours « changement de compte » attend l'écran d'accueil du nouveau compte et ne le trouve pas. Opus l'attribue au
scénario de test (l'écran d'intention s'intercale) et l'a modifié dans `bd48661d` ; le résultat CI n'est pas encore
connu. Tant que ce parcours n'est pas vert sur le SHA final, l'isolation au changement de compte sur appareil n'est pas
prouvée par la CI. Les tests Jest de changement de compte, eux, passent.

## Échantillonnage du registre (premier passage, non refait)

- 16 lignes tirées au hasard parmi les « BLOCAGE EXTERNE RÉEL » dont le type évoque du code : 12 sont bien des décisions
  ou accès du propriétaire, 4 reposent sur « ni téléphone, ni KVM, ni SDK », que la CI sait lever (RO-E42-04).
- Sur `8bcd4090` : 9 P0 et 60 P1 « EN COURS ». Non recompté sur `bd48661d`.

## Limites

- Les journaux d'Opus sont hors dépôt : leurs empreintes ne sont pas vérifiables. La suite navigateur (Playwright) n'a
  été rejouée ni par moi ni, à ce stade, par la CI sur un SHA récent.
- Mes correctifs n'ont tourné dans aucune CI (pas de PR sur ma branche). Les bancs SQL n'ont pas été rejoués après la
  reprise de `bd48661d`, faute de changement SQL.
- Isolation : contrôlée sur le banc, pas sur la production. Storage et Realtime non contrôlés.
- RO-E42-01 repose sur le comportement d'Apple (`originalTransactionId` stable, `appAccountToken` du dernier achat) ;
  RO-E42-09 sur celui d'Android 14 (permission reprise au redémarrage de l'app). Les deux sont testés contre des
  simulacres ; la preuve réelle demande un achat bac à sable et un téléphone.
- Deux contrôles CI échouent par construction (« Audit de titan-app.fr », « probe ») : ils comparent le site publié au
  candidat non publié.
- Aucun appareil, aucun achat, aucune pub réelle, aucun e-mail réel.

## À signaler à Théo

- Mes correctifs vivent sur ma branche seulement. Pour qu'ils entrent dans le candidat, il faut fusionner
  `claude/practical-goodall-9hi5ns` dans `integration/e4-candidate` (aucun conflit à ce jour) ; je ne pousse pas sur la
  branche d'Opus sans ton accord.
- Chaque commit poussé sur la PR 169 déclenche une Deploy Preview Netlify, alors que la consigne exclut les previews.
- `FINAL_GO_NO_GO.md` n'est pas complété par Fable : Opus le modifie encore. Ajout prévu à la porte finale.

## Porte finale (à faire quand E4.1 est clos)

1. Relever le SHA final ; `git diff --name-only bd48661d..<final>` ; marquer INVALIDÉ tout lot dont un blob a changé.
2. Vérifier que manifeste, index et rapport de tests portent ce SHA, et que ses runs CI sont verts, parcours émulateur
   compris.
3. Vérifier que les 4 commits de correctifs sont dans le SHA final, puis rejouer `pnpm test`, Jest mobile, les deux bancs
   SQL et les sentinelles paiement.
4. Traiter les lots « non audité » et « non traité » ci-dessus, en priorité les fichiers mobiles modifiés par Opus.
5. Vérifier qu'il ne reste aucun P0/P1 technique réalisable ouvert, puis seulement rendre le verdict.
