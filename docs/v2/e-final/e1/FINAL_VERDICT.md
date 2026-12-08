# E1 — Audit final Web : verdict

**Verdict : PARTIEL.** Date : 08/12/2026. Branche `claude/ecstatic-albattani-3drq0m`, commit final du code
`f28ba84`. Rien n'est fusionné, publié ni appliqué en production. E2 n'a pas été lancé.

## En une phrase

Le parcours « Mot de passe oublié » fonctionne de bout en bout sur Gmail et ses défauts d'écran sont corrigés, la
suite navigateur complète est verte sur le commit final après correction de neuf échecs réels ou instables, mais des
validations obligatoires manquent : le verdict ne peut pas être meilleur que PARTIEL.

## Ce qui manque pour valider

| # | Validation obligatoire manquante | Pourquoi | Qui peut lever le blocage |
|---|---|---|---|
| 1 | « Mot de passe oublié » sur Outlook/Hotmail et iCloud (P1 : **NON VALIDÉ**) | aucune boîte de ce type dans la session ; le lien actuel peut être consommé par l'analyse de liens de ces messageries | propriétaire (E1-01), puis application des modèles (E1-02) |
| 2 | Lecture intégrale du code Web | 19 fichiers lus en entier sur 1 026 fichiers sources éligibles ; les lecteurs lancés en parallèle ont épuisé le quota deux fois | reprise E1 (E1-11, `CHECKPOINT.md`) |
| 3 | Registre des points ouverts rapproché du code | 965 lignes inscrites, 71 rapprochées par E1 ; 258 des 309 lignes à la charge de E1 ne sont pas rapprochées du code | reprise E1 |
| 4 | CI GitHub sur le candidat | elle ne tourne que sur une demande de fusion ; aucune n'existe et la mission interdit d'en ouvrir sans demande | propriétaire (E1-19) |
| 5 | Parcours critiques contre un vrai serveur | seul le parcours de compte a été rejoué en réel ; il n'existe pas de serveur de recette | propriétaire (E1-21) |
| 6 | Livrables d'audit non produits | matrice fonctions × rôles × appareils, audit sécurité et confidentialité, matrice paiements et publicités, comparatif UX et accessibilité | reprise E1 |

Deux points serveur de gravité P1 sont connus et non traités : la migration du catalogue des sports appliquée en
production hors registre n'est pas inscrite au plan des migrations (D1-09, REPO-SUPA-01), et le candidat ne contient
pas la branche iOS C3 (D1-18).

## Ce qui est prouvé

| Sujet | Preuve | Niveau |
|---|---|---|
| Les trois optimisations Web de D1 sont dans le candidat | `git merge-base --is-ancestor` pour `be4a497`, `59bfdb0`, `a2c457f` | lu, vérifié par commande |
| Mot de passe oublié, de la réception de l'e-mail à la reconnexion, sur Gmail | `EMAIL_AUTH.md` § 1 et § 5 : production et candidat, deux formats de lien, ancien mot de passe refusé, lien réutilisé refusé | essai réel, une boîte |
| Écran honnête, renvoi après 60 s, refus « une par minute » neutre, lien à l'épreuve des scanners | `5673e96`, 8 tests navigateur, essai réel sur le candidat | testé local + essai réel |
| Modèles d'e-mail en français | `fab8bfe`, 6 contrôles, rendus `email/` | testé local ; **non appliqué en production** |
| Scène de passage de niveau de la fiche de fin de séance | `e615fca`, test qui échoue sans le correctif | testé local |
| Liens de langue des pages publiques : cibles de 44 px | `49473df`, 7 parcours « personas » | testé local |
| Tests instables diagnostiqués et stabilisés sans toucher aux assertions | `e615fca`, `fdbe693`, `74de126` ; `TESTS.md` | boucles sous charge |
| Suite navigateur complète sur le commit final | `pnpm run test:e2e` sur `f28ba84` : 1 354 tests, 1 354 réussis, 0 échec, 41 minutes | local |
| Contrôles du dépôt | `pnpm test` 1 371 sur 1 371 ; typage, audit, contrôle de sortie sans erreur | local |

Niveaux absents de cette mission : CI, simulateur, appareil réel, essai humain.

## Registre

`docs/v2/e-final/RESIDUAL_CLOSURE.csv` : 965 lignes, dont 26 fermées avec preuve (19 corrigées et retestées, 7 déjà résolues sur le candidat), 371 blocages externes (actions du propriétaire) et 568 en cours (283 chez E1, 110 chez E2, 54 chez E3, 121 chez E4). Détail par état et par mission : `RESIDUAL_SUMMARY.json`.

| Fermé par E1 (preuve dans le registre) | Transmis | Vraiment bloqué (action du propriétaire) |
|---|---|---|
| E1-03, E1-04, E1-05, E1-08, E1-09, E1-10, E1-20, E1-22, E1-23, E1-24 ; V154-07, A3-20, REPO-A2-08 ; B3-19, REPO-B3-11 ; D1-19, REPO-D1-23 ; C3-06, REPO-C3-08 ; D1-15, REPO-D1-16, M1-10, REPO-M1-17 ; V166-08, REPO-B2-28 ; REPO-TODO-05 | E2 : E1-12, E1-13, C2-15, REPO-C2-16 · E3 : D1-18 · E4 : D1-02 | E1-01, E1-02, E1-06, E1-07, E1-14, E1-15, E1-18, E1-19, E1-21 ; B2-02, M1-30, B3-06, D1-16, REPO-D1-04 |

Ouverts chez E1 : E1-11, E1-16, E1-17, E1-25, E1-R-01 à E1-R-13 (constats de lecteurs à vérifier ; E1-R-08, cache partagé entre
comptes d'un même appareil, est confirmé à la lecture, P2), D1-09, REPO-SUPA-01, B2-07, REPO-B2-26, B3-20, REPO-B3-12, M1-21, REPO-M1-16,
et toutes les lignes « Non rapproché ».

## Couverture du code

`COVERAGE.json`, `FILE_REVIEW.csv` : sur 1 026 fichiers sources éligibles (226 054 lignes), 19 sont lus en entier, 58 corrigés et 949 non lus ; 10 575 lignes ont réellement été lues (4,7 %). Sur 316 fichiers de test, 282 ont été exécutés au vert et 6 corrigés. La cible de 100 % n'est pas atteinte et rien ici ne prétend le
contraire.

## Production

Aucun changement de configuration, de modèle, de migration, de drapeau ni de donnée d'utilisateur. Un compte de
recette créé pour les essais d'e-mail y reste (E1-18). Aucun essai de charge.

## Suite

Reprendre E1 depuis `CHECKPOINT.md`. Ne pas lancer E2 comme si E1 était validé.
