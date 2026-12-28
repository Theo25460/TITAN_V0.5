# Paquet canonique v2-41 — Le même pont, deux histoires : visiter le choix d'un membre de sa Cordée — NON APPLIQUÉ

> **Statut** : préparé par la mission F19 (le même pont, deux histoires, 28/12/2026) sur la branche d'intégration. **Aucune application en production**
> sans l'accord explicite du propriétaire, une sauvegarde préalable (PITR ou copie logique) et la recette A3.

Généré par `node tools/db/build-production-bundle.mjs --bundle v2-41` depuis `supabase/migrations/` (fichiers SQL) et par
`node tools/db/v2-canonical.mjs readmes` (ce texte). **Ne pas modifier à la main** : `tests/production-bundle.test.mjs` et
`tests/v2-migration-map.test.mjs` échouent si un fichier diffère de sa source.

Ordre : v2-01 → v2-02 → v2-03 → v2-04 → v2-05 → v2-06 → v2-07 → v2-08 → v2-09 → v2-09b → v2-10 → v2-11 → v2-12 → v2-13 → v2-14 → v2-15 → v2-16 → v2-17 → v2-18 → v2-19 → v2-20 → v2-21 → v2-22 → v2-23 → v2-24 → v2-25 → v2-26 → v2-27 → v2-28 → v2-30 → v2-31 → v2-32 → v2-34 → v2-35 → **v2-41**. Ce paquet suppose : v2-17 (l'Atlas), dont il lit les choix, v2-27 (N8), dont il lit la Cordée et les blocages, et v2-34 (F11), dont il prolonge l'export du compte. Les applications marchent avec et sans ce paquet : sans lui, ou tant que `screens.deux_histoires`, `screens.atlas` ou `screens.cordee_commune` est fermé, rien ne se voit.

| Fichier | Lot | Origine (fichier et paquet du lot) | SHA du lot | Corps |
|---|---|---|---|---|
| `01-20270105350100_story_versions.sql` | F19 | nouvelle migration écrite par F19 | — | Written by F19: two private tables and three functions. A person agrees, once and for their group, to show the choices of their story; nothing is shown before, and one gesture takes it back at once with the words left there. The answer holds only the choices the caller has already made: before that it is the same as when nobody agreed, and it never says who has not chosen or not agreed. One word per visit, out of a closed list of six, deleted after 120 days. Leaving the group, a block or an erased account takes everything back by the tables themselves. No count, no date, no notice, no XP, no Élan. The functions of the Atlas are not touched; the account export gets one more section, storyVersions. No existing row read or changed by the file itself. |

## Procédure

1. `00-check-before.sql` : chaque ligne `ok = true` (état attendu, registre à la version `20270105290100`) : `private` 399 fonctions, droits `e5aca245d2da`, corps `80b98a9401cd` ; `public` 445 fonctions, droits `378d9429963a`, corps `6a8f149a0997`.
2. Les fichiers `01-…` à `01-…` dans l'ordre, un appel par fichier. Chacun est une transaction gardée : refusé s'il est
   rejoué ou si la migration précédente manque ; un refus ne garde rien et le même fichier peut être rejoué.
3. `99-check-after.sql` : chaque ligne `ok = true` (`private` 409 fonctions, droits `7b9fd49ec1d8`, corps `e13b26f3513b` ; `public` 448 fonctions, droits `19ab0d7b7d11`, corps `79f1f63eba0d`), puis `tools/db/postflight-v11.sql`, `postflight-v13.sql` et `postflight-v131.sql` : toutes vraies.

Empreintes mesurées sur une réplique vierge par `tools/db/measure-v2-fingerprints.sh` (`tools/db/v2-fingerprints.json`).
Répétition complète : `pnpm run test:db` (base jetable vierge) et `tools/db/v2-replica-rehearsal.sh` (réplique synthétique de l'état actuel).

## Retour arrière

Avec l'accord écrit du propriétaire, comme une migration : `tools/db/rollback/v2-41.sql`, seul, en un appel. Le début du fichier dit le drapeau à
fermer d'abord, ce qu'on perd et ce qui reste. Refusé, il ne change rien : un paquet plus récent dépend de celui-ci et se retire en premier.
Ensuite, `00-check-before.sql` répond `ok = true` partout, et le paquet peut être appliqué de nouveau.

**Ne pas rejouer d'anciens fichiers de migration** : ils remettent aussi d'anciennes versions d'autres fonctions, comme l'export des données.
Essai complet, aller et retour : `bash tools/db/rollback/run.sh`.

## Notes d'origine des paquets remplacés

Aucun : ce paquet est écrit par la mission F19.