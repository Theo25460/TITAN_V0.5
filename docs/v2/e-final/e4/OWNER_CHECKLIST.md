# Ce que Théo est seul à pouvoir faire — plan unique après E4.1

Cette liste ne contient que des gestes qui demandent tes comptes, tes appareils, ta signature ou ton accord. Rien ici
n'est urgent pour la sécurité des joueurs actuels : la production n'a pas été modifiée par E4.1. Chaque étape renvoie au
guide détaillé déjà écrit, pour éviter les doublons. Les durées sont des estimations ; aucune n'a été mesurée.

## 0. Récupérer le candidat (10 min)

1. Télécharge `titan-e4-candidate.bundle` remis dans la conversation E4.1.
2. Dans ton dossier TITAN : `git fetch <chemin>/titan-e4-candidate.bundle integration/e4-candidate:integration/e4-candidate`.
3. Pousse la branche **sans fusionner** : `git push origin integration/e4-candidate`. Ouvre une demande de fusion **en
   brouillon** vers `main` pour que la CI GitHub tourne (ligne E1-19). Ne fusionne pas.
   Attendu : la CI se lance ; garde le lien de la demande pour E4.2.

## 1. Mot de passe oublié — porte obligatoire (30 min)

Guide : `docs/v2/e-final/OWNER_ACTIONS.md` § 1 et `EMAIL_AUTH_FINAL.md` ici.
1. Essai complet sur une boîte **Outlook/Hotmail** puis une boîte **iCloud** (5 min chacune) : demande → e-mail reçu
   (note l'heure et le dossier) → lien → nouveau mot de passe → ancien refusé → reconnexion au même compte.
2. Après publication du site seulement : appliquer les nouveaux modèles d'e-mail (`supabase/templates/README.md`).
3. Refaire l'essai depuis l'app Android et depuis l'iPhone (le lien s'ouvre dans le navigateur, c'est normal).
   Attendu : chaque ligne « Récupération » de `CROSS_PLATFORM_MATRIX.csv` peut passer à « réussi » avec ta note.

## 2. Builds de recette (1 à 2 h, ordinateur avec Android Studio ; Mac pour l'iPhone)

1. Android : produire le paquet de recette sur ce SHA (`docs/v2/e-final/e2/TESTS.md`, section « Rejouer », puis
   `./gradlew :app:bundleRelease`), l'installer sur le S23 par la piste de test interne Play.
2. iPhone : suivre `docs/v2/e-final/e3/IOS_OWNER_HANDOFF.md` § 5 (build signé, TestFlight).
   Attendu : le numéro de build et le SHA notés dans `FINAL_RELEASE_MANIFEST.json` (champ « builds »).

## 3. Recette sur téléphone (une demi-journée par plateforme)

- Android (S23, puis un Android plus modeste si tu peux) : `docs/v2/e-final/e2/OWNER_ACTIONS_E2.md`.
  À regarder en priorité : brouillon GPS, journal après coupure, journal de 10 000 séances (fonction ajoutée en E4.1),
  e-mail de récupération, achats Play en test, consentement et publicité de test.
- iPhone : `docs/v2/e-final/e3/IOS_OWNER_HANDOFF.md` § 7.
  Attendu : pour chaque ligne, « ça marche », « ça ne marche pas » + capture. Aucune ligne ne se coche sans essai réel.

## 4. Comptes et consoles (selon tes accès)

| Quoi | Où | Guide |
|---|---|---|
| Achats Apple (produits, clé, notifications, bac à sable) | App Store Connect | `e3/IOS_OWNER_HANDOFF.md` § 2 |
| Identifiants AdMob iPhone (passe dédiée avec Opus) | AdMob | `e3/ADMOB_IOS.md` § 1 bis |
| Achats Play en test de licence | Play Console | `e2/commerce/MATRIX.md` |
| Migrations proposées (4 fichiers, dans l'ordre) | Supabase | `e3/IOS_OWNER_HANDOFF.md` § 1, **après** ton accord écrit |

## 5. Décisions écrites (5 min chacune)

1. Fonctions Android limitées au Web (blocs, saisons de club, rencontres, rôle coach…) : porter sur Android ou accepter
   la limite et l'annoncer. 18 lignes « Décision écrite du propriétaire » dans `RESIDUAL_CLOSURE.csv`.
2. Projet Supabase de recette, ou essais bornés en production (E1-21, E2A-AUTH-06).
3. Relecture humaine EN/DE des textes (le récit live est traduit depuis le 09/12 : à relire par une personne anglophone et une germanophone).
4. Publication, fusion, migrations et drapeaux : **uniquement après** les étapes 1 à 3 réussies.

## 6. Pilote de 30 jours

Après les étapes 1 à 3 seulement : `PILOT_30D.md`. 10 à 20 sportifs volontaires recrutés par toi. Aucun résultat n'existe
aujourd'hui.

## Ce qui ne dépend pas de toi

La reprise technique Opus (`CHECKPOINT.md`) : 451 lignes « EN COURS », dont E4-10 et des P2 Android réalisables.
