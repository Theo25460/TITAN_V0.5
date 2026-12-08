# E1 — Audit final Web : périmètre et livrables

Mission exécutée le 08/12/2026 sur la branche `claude/ecstatic-albattani-3drq0m`. Verdict : **PARTIEL**
(`FINAL_VERDICT.md`). Rien n'est fusionné, publié ni appliqué en production.

## SHA

| Rôle | SHA |
|---|---|
| Candidat d'entrée (D1) | `adf0112` |
| Fusion du candidat dans la branche de mission | `6f89f71` |
| Mot de passe oublié : écran, renvoi, lien à l'épreuve des scanners | `5673e96` |
| Modèles d'e-mail et contrôles | `fab8bfe` |
| Fiche de fin de séance : scène de niveau, test « moments » | `e615fca` |
| Tests Aventure et Communauté au démarrage à froid | `fdbe693` |
| Liens de langue de 44 px, comptage du faux serveur de session, consignes d'agents | `f28ba84` |

Les trois optimisations Web de D1 (`be4a497`, `59bfdb0`, `a2c457f`) sont des ancêtres du candidat : vérifié par
`git merge-base --is-ancestor`.

## Livrables

| Fichier | Contenu |
|---|---|
| `FINAL_VERDICT.md` | verdict, preuves, ce qui bloque |
| `CHECKPOINT.md` | où et comment reprendre |
| `EMAIL_AUTH.md`, `email/` | parcours « Mot de passe oublié » et e-mails de compte : preuves réelles, cause, corrections, rendus |
| `TESTS.md` | commandes rejouées et résultats, diagnostics des tests instables |
| `FILE_REVIEW.csv`, `COVERAGE.json` | couverture de lecture du code éligible, fichier par fichier |
| `REVIEW_INPUT.csv`, `REVIEW_LOTS.csv`, `REVIEW_BRIEF.md`, `review-notes/` | ce qui a été lu, les lots de lecture, la consigne, les notes des lecteurs interrompus |
| `TOOLING.md`, `TOKEN_EFFICIENCY.md` | outils, mesure de l'effort |
| `../RESIDUAL_CLOSURE.csv`, `../RESIDUAL_SUMMARY.json` | registre cumulatif des points ouverts (toutes missions) |
| `../OWNER_ACTIONS.md`, `../OWNER_ACTIONS_ANNEXE.md` | actions du propriétaire |
| `../SHARED_REVIEW.csv` | manifeste de tous les fichiers suivis (blob Git, lignes, copies identiques, état) |
| `../registry-sources/`, `../tools/` | sources du registre et scripts qui le produisent |
| `supabase/templates/` (racine du dépôt) | modèles d'e-mail, notice d'application et de retour arrière |

## Ce que la mission demandait et qui n'est pas livré

Matrice fonctions × rôles × états × appareils, audit sécurité et confidentialité, matrice paiements et publicités,
comparatif UX et accessibilité : **non produits**. La mission a été consacrée, dans l'ordre demandé par le
propriétaire, au parcours « Mot de passe oublié », à la couverture du code, aux tests instables, à la suite
navigateur complète et au registre. Ces quatre livrables restent à faire à la reprise (`CHECKPOINT.md`).

## Fichiers modifiés par E1 (hors documents)

- Produit : `js/app/auth.js`, `js/app/update-password.js`, `js/config.js`, `js/app/moment.js`, `css/ascension-app.css`,
  `tools/lib/public-template.mjs` et les 15 pages publiques qu'il produit (une ligne chacune), balises de version de
  32 pages.
- Serveur (dépôt seulement) : `supabase/templates/`, `tools/build-email-templates.mjs`.
- Tests : `tests/e2e/smoke.e2e.mjs`, `tests/e2e/auth-google.e2e.mjs`, `tests/e2e/one-aventure-live.e2e.mjs`,
  `tests/e2e/b2-aventure-communaute-atelier-coaching.e2e.mjs`, `tests/email-templates.test.mjs`,
  `tools/visual/fixture-connected.mjs`, `package.json`.
- Consignes : `CLAUDE.md`.

## Changements partagés et suites pour les autres plateformes

- Le lien de nouveau mot de passe change de format une fois les modèles appliqués (`?token_hash=…&type=recovery`) :
  l'application mobile doit l'accepter (E1-13, transmis à E2 et E3).
- Langue des e-mails de compte : français seulement (E1-12, transmis à E2).
- Le candidat ne contient pas la branche iOS C3 (D1-18, transmis à E3).

## Retour arrière

- Code : `git revert` des commits ci-dessus ; aucun n'a de dépendance de données ni de migration.
- Modèles d'e-mail : rien à défaire tant qu'ils ne sont pas appliqués ; ensuite `supabase/templates/before/`.
- Pages publiques : régénérer après retour arrière du gabarit (`tools/build-public-site.mjs`,
  `tools/build-public-i18n.mjs`, `tools/build-public-docs.mjs`).
