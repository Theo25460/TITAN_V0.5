# Mise en ligne progressive — séquence à suivre après accord écrit de Théo

Rien n'est publié par E4.1. Une validation de code n'autorise pas la production : chaque étape marquée « Théo » demande
son accord explicite.

## Le site : cinq gestes

<!-- cinq-gestes -->
Netlify construit le site depuis `main`. Aucun autre chemin ne publie `titan-app.fr`.

1. **Tests verts.** Le commit à publier a tous ses contrôles « Qualite » verts sur GitHub. La garde refuse un commit rouge ou pas encore testé.
2. **Numéro.** Écrire son numéro complet (40 caractères) dans `TITAN_APPROVED_RELEASE_SHA` : Netlify › Project configuration › Environment
   variables.
3. **Poussée sur `main`.** Netlify construit et publie. Après une fusion par le bouton de GitHub, le commit est nouveau : cette première
   construction est refusée, c'est normal. Attendre ses tests, faire le geste 2 avec ce nouveau numéro, puis Netlify › Deploys › Trigger deploy.
4. **Sonde.** GitHub › Actions › « Sonde production » › Run workflow, avec le numéro dans `expect_commit`. Elle doit finir verte.
5. **Retour, si quelque chose ne va pas.** Netlify › Deploys › la version de production précédente › **Publish deploy**. Effet immédiat, rien à
   reconstruire.

Ne jamais publier un aperçu : toutes ses pages portent `noindex`, Google retirerait le site de ses résultats.
<!-- /cinq-gestes -->

## Toutes les étapes

| # | Étape | Qui | Commande ou lieu | Condition pour continuer | Arrêt / retour |
|---|---|---|---|---|---|
| 1 | Pousser `integration/e4-candidate`, ouvrir une demande de fusion **en brouillon** | Théo | GitHub | CI verte sur le SHA du manifeste | corriger sur une nouvelle branche |
| 2 | Sauvegarde de la base, vérifiée | Théo | plan gratuit : `docs/TITAN_SHIELD.md` § 3.0 ; plan payant : Supabase → Database → Backups | un fichier daté existe et se relit | ne pas continuer sans sauvegarde |
| 3 | Pré-contrôle des migrations | agent / Théo | `bash tools/db/test-proposed.sh` puis `tools/db/preflight-production.sql` en lecture seule | `163/163` et `OK` | ne pas appliquer |
| 4 | Migrations proposées, dans l'ordre d'`e3/IOS_OWNER_HANDOFF.md` § 1 | Théo | SQL editor | `tools/db/postflight-production.sql` sans écart | drapeaux fermés (rien n'est actif tant qu'un drapeau ne l'ouvre pas) |
| 5 | Aperçu Web du candidat (deploy preview Netlify, pas production) | Théo | Netlify | sondes de `docs/DEPLOYMENT.md` vertes sur l'aperçu | supprimer l'aperçu |
| 6 | Production Web | Théo | les cinq gestes ci-dessus, jamais l'aperçu lui-même | geste 4 : sonde verte ; connexion de recette | geste 5 |
| 7 | Nouveaux modèles d'e-mail | Théo | `supabase/templates/README.md` | essai Gmail, Outlook, iCloud réussi | remettre les modèles précédents (même fichier) |
| 8 | Android : piste de test interne, puis production progressive (10 %, puis 50 %, puis 100 %) | Théo | Play Console | aucun crash ni ANR nouveau pendant 48 h par palier ; achats de test OK | arrêter le déploiement progressif ; publier une version corrective (pas de retour instantané) |
| 9 | iPhone : TestFlight interne, puis soumission | Théo | App Store Connect | recette `e3/IOS_OWNER_HANDOFF.md` § 7 réussie | retirer de la vente ou nouvelle version |
| 10 | Drapeaux, un par un (`content_report_v1`, `ads.ios.rewarded`, …) | Théo | page admin | 24 h sans alerte entre deux drapeaux | refermer le drapeau |

Après chaque étape : lire en lecture seule le SHA et le build réellement servis, les erreurs API et les achats (sans
transaction réelle). Une publication décalée de plus de deux semaines impose de rejouer les suites du manifeste avant
de reprendre.
