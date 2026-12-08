# E1 — Tests rejoués, commandes et résultats

Toutes les commandes ont été lancées dans la session cloud (Node 22.23.5, Playwright 1.56.1, Chromium 1194), le
08/12/2026, sur la branche `claude/ecstatic-albattani-3drq0m`. Niveau de preuve : **local**. La CI GitHub n'a pas
tourné sur ces commits (elle ne se déclenche que sur une demande de fusion ; registre E1-19). Aucun appareil, aucun
simulateur, aucun essai humain.

## Sur le commit final du code `f28ba84`

| Commande | Résultat |
|---|---|
| `pnpm test` | 1 371 tests, 1 371 réussis |
| `pnpm run typecheck` | sans erreur |
| `pnpm run audit` | 0 erreur, 19 avertissements (64 pages, 25 feuilles de style, 667 scripts) |
| `pnpm run release-check` | « Release safety check OK » |
| `pnpm run test:e2e` (150 fichiers) | 1 354 tests, 1 354 réussis, 0 échec, 41 minutes |

## Passe complète précédente, sur `e615fca`

`pnpm run test:e2e` : 1 354 tests, 1 345 réussis, **9 échecs**, 43 minutes. Les neuf ont été diagnostiqués et corrigés
avant la passe finale :

| Échec | Cause | Correction | Preuve |
|---|---|---|---|
| 6 parcours « persona … : no control too small to touch » | Défaut réel du candidat : liens « English » et « Deutsch » de 20 px de haut sur les pages publiques | Gabarit : cible de 44 px ; 15 pages régénérées (`49473df`) | 7 parcours sur 7 |
| « aventure, new visitor at 1440 px » | La page redessine deux fois son contenu dans les 130 ms après son arrivée ; le test mesurait un nœud déjà remplacé | Lecture en une étape dans la page (`fdbe693`) | 5 échecs sur 14 avant, 0 sur 20 après |
| « public card actions: stale preflight session starts no mutation » et « bearer stays A during SDK rollover » | Le faux serveur de session du test comptait une lecture de fond du moteur d'aventure à la place du contrôle de la carte. Le produit était juste. | Comptage à partir du premier appui (`74de126`) | 3 sur 10 et 2 sur 10 avant, 0 sur 20 chacun après |

Dans aucun cas l'assertion n'a été retirée ou assouplie : ce qui est vérifié est inchangé.

## Tests instables : diagnostics

| Test | Constat | État |
|---|---|---|
| `one-aventure-live` « moments » (fin de séance) | La fiche est redessinée 20 à 103 ms après son ouverture (12 mesures sur 12). Le test lisait un nœud remplacé. Le diagnostic a montré un vrai défaut : la scène de passage de niveau était coupée à sa dernière image. | corrigé `e615fca` (produit et test), nouveau test qui échoue sans le correctif |
| `b2-aventure-…` « aventure 1440 px » | voir ci-dessus | corrigé `fdbe693` |
| `b2-aventure-…` « communauté, navigation A » (pastille) | Le rail est redessiné quand le compte réel remplace le compte mémorisé, parfois après l'apparition de la pastille ; le test gardait un nœud d'avant | corrigé `fdbe693` : 5 échecs sur 16 avant, 20 passes du fichier sans échec après |
| `smoke` « public card actions » (2 tests) | voir ci-dessus | corrigé `74de126` |
| `one-profil-atelier` « Profil at 1440 px » | 12 passes sur 12 sous charge (4 échecs sur 10 sur l'ancienne base) | ne se reproduit plus |
| `b2-journal-…` « QG (R-16 a) détail des pas » | 12 sur 12 sous charge ; l'échec d'origine (1 sur 460) n'est pas expliqué | ouvert |
| `smoke` « account deletion context: Auth sign-out… » | 10 sur 10 sous charge ; non expliqué ; même comptage d'appels que le test de la carte | ouvert |

« Sous charge » : boucles lancées pendant qu'une passe complète tournait sur la même machine.

Reproduire une boucle :

```bash
for i in $(seq 1 20); do node --test --import ./tests/e2e/_no-consent-banner.mjs --test-concurrency=1 tests/e2e/b2-aventure-communaute-atelier-coaching.e2e.mjs 2>&1 | grep -E '^# (pass|fail)' | tr '\n' ' '; echo; done
```

## Essais réels (vrai serveur, vraie boîte)

Parcours de compte uniquement : voir `EMAIL_AUTH.md` § 1 et § 5 (production 10:00–10:03 UTC, candidat local contre la
production 11:26–11:30 UTC). Un compte de recette, une boîte Gmail de recette, cinq demandes de nouveau mot de passe.
Aucun autre parcours n'a été rejoué contre le vrai serveur (registre E1-21).

## Sondes de diagnostic

Scripts courts, non versionnés (dossier de travail de la session) : mesure image par image de la page Aventure après son
arrivée, journal des appels à `titanShellNav.mount`, journal des appelants du faux `getSession`. Leurs résultats sont
résumés dans les tableaux ci-dessus et dans les commentaires des tests corrigés.

## Ce que la suite navigateur modifie dans le dépôt

Elle réécrit des captures suivies (`docs/v191` à `docs/v196`). Elles ont été remises en état après chaque passe et ne
font partie d'aucun commit de E1.
