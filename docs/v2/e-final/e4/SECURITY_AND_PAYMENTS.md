# Sécurité, paiements et publicité — relecture indépendante E4.1

Relecture faite dans cette session, **lecture intégrale** des fichiers cités (pas d'héritage). Le SHA est donné par
`FINAL_RELEASE_MANIFEST.json`.

## Fichiers critiques nouveaux d'E3, relus en entier

| Fichier | Contrôle | Verdict |
|---|---|---|
| `functions/apple-jws.mjs` (69 l.) | Racine épinglée « Apple Root CA - G3 » : l'empreinte du code correspond à la liste publique d'Apple (23 premiers octets visibles dans la page support.apple.com consultée, le reste conforme). Chaîne racine → intermédiaire → feuille vérifiée (signatures, émetteur, CA). Marqueurs Apple d'usage. Validité à la date de signature. ES256 en format IEEE-P1363, ce que JWS exige. | Pas de défaut. Il n'y a pas d'OCSP, mais c'est voulu : le droit n'est jamais accordé sur le seul JWS, il est relu auprès de l'API Apple. |
| `functions/apple-billing.mjs` (118 l.) | Session Supabase exigée. Corps borné et champs fermés. Produit sur liste blanche. `appAccountToken` doit égaler le compte. Relecture par l'API App Store avant écriture. Bac à sable refusé sauf réglage. Rien de sensible journalisé. | Pas de défaut |
| `functions/admob-ssv.mjs` (88 l.) | Signature Google vérifiée sur la chaîne exacte avant `&signature=`. Signature DER, clé publiée par Google selon `key_id`, rotation bornée à 10 min. Unité et compte contrôlés. Octroi idempotent côté base. Fermé par défaut (`ADMOB_SSV_ENABLED`). | Pas de défaut |
| `supabase/proposed/20261208210000_e3_app_store_billing.sql` | Toutes les fonctions sont `security definer`, avec `set search_path = ''`, `revoke` pour public, anon et authenticated, et `grant` au seul `service_role`. Boîte de notifications en RLS sans politique. | Pas de défaut |
| `supabase/proposed/20261208220000_e3_content_moderation.sql` | Le signalement exige une session, a une limite de débit et lit l'auteur et le texte en base. File et décision réservées aux administrateurs (`titan_is_admin`). Table privée en RLS. | Pas de défaut de code. **Défaut de test corrigé (E4-02)** : une assertion du test était toujours vraie. |
| `supabase/proposed/20261208230000_e3_ad_reward.sql` | Octroi réservé à `service_role`, idempotent par transaction, plafonds jour et semaine. Lecture du statut par le joueur seulement. | Pas de défaut |

Tests rejoués : `bash tools/db/test-proposed.sh` (les migrations proposées passent deux fois, puis 163/163 tests
canoniques). `pnpm test` couvre `apple-billing`, `admob-ssv`, `play-billing`, `play-reconcile` et `play-notifications`
(1 411/1 411).

## Modifications partagées E2 relues (diff complet)

`functions/play-billing.mjs` : une erreur temporaire du fournisseur (délai, débit) ferme la vérification proprement.
`mobile/src/ads/interstitial.ts` : le cycle se termine après une erreur native asynchrone.
`mobile/src/data/drafts.ts` et `logsCache.ts` : lecture stricte, puis écritures sérialisées par compte.
`js/core/history-migration.js` et sa copie mobile : les dates impossibles sont refusées. Pas de défaut trouvé.
Copie mobile du moteur : les tests de synchronisation passent dans Jest.
Une réserve, consignée en **E4-04 (P3, ouvert)** : un brouillon devenu illisible sur le disque bloque toute nouvelle
sauvegarde de brouillon du compte, faute d'issue pour mettre la copie illisible de côté. Le choix d'E2 de ne jamais
écraser une mesure reste juste ; il manque seulement cette issue.

## Matrice achats et publicité : ce qui est réellement prouvé

| Fournisseur | Prouvé (simulé, tests) | Non exécuté |
|---|---|---|
| Google Play | Vérification serveur, concurrence, rapprochement, notifications RTDN (tests Node) | Achat de test de licence, annulation, attente, renouvellement sur appareil |
| App Store | Chaîne JWS avec chaîne jetable, liaison au compte, refus bac à sable, notifications V2 (tests Node et SQL) | Tout achat bac à sable (aucun compte Apple Developer dans les sessions) |
| Web | Aucun paiement Web : `no-currency-purchase` et `twa-no-checkout` sont verts | — |
| AdMob Android | Cadence 210 s, aucun bandeau permanent, récompense choisie seulement, cycle après erreur (Jest) | Publicité de test vue sur appareil, consentement UMP réel |
| AdMob iPhone | Fichier d'identifiants vide et contrôlé (`ios:ads:check`), récompense par SSV seulement | Identifiants réels (passe dédiée avec Théo), affichage réel |

Aucun achat réel, aucun clic sur une vraie annonce, aucune activation et aucun changement de prix n'ont été faits.

## Non fait dans E4.1 (reste ouvert)

- Isolation RLS, Storage et Realtime rejouée sur la configuration **de production** : impossible sans accès en lecture
  au projet. Le banc local rejoue le schéma de production capturé le 05/10 et les migrations.
- `npm audit` mobile : alertes connues de la chaîne Expo (REPO-A3-19, ouvert).
- Déclarations Play et App Store comparées aux SDK réels : les fichiers C3 et E3 existent, mais la vérification en
  console revient au propriétaire.
