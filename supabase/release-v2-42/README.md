# Paquet canonique v2-42 — Le parcours des amis dans le fil — NON APPLIQUÉ

> **Statut** : préparé par la mission F41 (le parcours des amis, 28/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-42` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-09c → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → v2-22 → v2-23 → v2-24 → v2-25 → v2-26 → v2-27 → v2-28 → v2-30 → v2-31 → v2-32 → v2-34 → v2-35 → v2-36 → v2-37 → v2-38 → v2-39 → **v2-42** → v2-43 → v2-44 → v2-45. Ce paquet suppose : v2-21 (N4), dont il reprend les zones privées et la coupe commune des tracés, v2-27 (N8), dont il relit les sorties et les défis quand une zone change, et v2-38 (F15), dont il prolonge l'export du compte. Les applications marchent avec et sans ce paquet : sans lui, ou tant que le drapeau screens.traces_amis est fermé, aucune case ne s'affiche et aucun tracé ne se lit. Le fil et le partage d'aujourd'hui ne changent pas.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20270105360100_friend_traces.sql` | F41 | nouvelle migration écrite par F41 | — | Written by F41: two private tables and five functions called by the applications. Whoever is 15 or over (as declared) and shares a session with friends may show its trace, share by share, never by default. The server keeps and gives a drawing only: 120 points at most, no place, no scale, no time, no altitude. The start, the end and the stops of five minutes or more are hidden by the common cut of v2-21, unless the person takes that option off for one share; the private zones stay hidden in every case. With something hidden, the words of that session tell the distance, the time and the pace of what is drawn (a trigger on titan_moments sees to it for the shares written later). Read by accepted friends only; nothing after a block, a departure, a suspension, a removal, an age that is no longer 15 or over, or a private zone added later that changes the drawing. A drawing hidden by a change of the declared age never comes back by itself: it is shown again, share by share. A private zone added or moved later also takes back the route its owner had placed in an outing or a common challenge when it crosses it: the outing, the challenge, the distance and the results stay, and titan_private_zone_save_v1 says how many (outings, challenges). The key of the common cut is kept for the account (private.titan_place_keys), and titan_my_place_key_v1 gives it to its owner only. Deleted after 90 days. The account export gets one more section, sharedTraces. titan_moment_share, titan_social_overview and titan_feed_v1 do not change. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20270105330100`) : `private` 427 fonctions, droits `50a25cec0318`, corps `b7cb49320597` ; `public` 455 fonctions, droits `a9a18e70bf94`, corps `f1c6d3eb19cc`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 441 fonctions, droits `e74808eecd33`, corps `e54b30f7016e` ; `public` 460 fonctions, droits `efdaa498d366`, corps `cfb249f1a3f5`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Avec l'accord écrit du propriétaire, comme une migration : `tools/db/rollback/v2-42.sql`, seul, en un appel. Le début du fichier dit le drapeau à
fermer d'abord, ce qu'on perd et ce qui reste. Refusé, il ne change rien : un paquet plus récent dépend de celui-ci et se retire en premier.
Ensuite, `00-check-before.sql` répond `ok = true` partout, et le paquet peut être appliqué de nouveau.

**Ne pas rejouer d'anciens fichiers de migration** : ils remettent aussi d'anciennes versions d'autres fonctions, comme l'export des données.
Essai complet, aller et retour : `bash tools/db/rollback/run.sh`.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission F41.