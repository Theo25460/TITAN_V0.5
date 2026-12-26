# Retour arrière et restauration

**État au 26/12/2026 : procédures écrites. La restauration est prouvée sur un banc local avec des données inventées
(`tools/shield/test-shield.sh`), jamais encore avec une vraie copie de la production.**

En pleine panne, ouvrir plutôt [`docs/URGENCE.md`](../../../URGENCE.md).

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

## Par plateforme

| Plateforme | Retour arrière réel | Limite |
|---|---|---|
| Web (Netlify) | geste 5 : instantané | les fichiers en cache du navigateur se renouvellent par le service worker au prochain chargement |
| Base de données | les migrations E2 et E3 sont **additives** et inactives sans drapeau : refermer le drapeau suffit dans la plupart des cas. Sinon, restaurer une copie à part, puis réinsérer ce qui manque : `docs/TITAN_SHIELD.md` § 5 | une restauration complète efface ce qui a été écrit depuis la sauvegarde ; jamais en essai sur la production |
| Android | arrêter le déploiement progressif dans Play, puis publier une version corrective avec un numéro supérieur | pas de retour à une version plus ancienne pour les téléphones déjà mis à jour |
| iPhone | retirer la version de la vente ou publier une version corrective | idem, avec en plus le délai d'examen Apple |
| Paiements | `PLAY_BILLING_ENABLED` / `APPLE_BILLING_ENABLED` à `false` coupe les nouveaux achats. Les droits déjà accordés restent, et les notifications continuent d'être reçues | ne jamais supprimer un droit payé à la main |
| Publicité | refermer les drapeaux `ads.*` ; `ADMOB_SSV_ENABLED=false` | — |

## Objectifs proposés (à confirmer par un essai de restauration)

- RPO (perte maximale de données) : l'âge de la dernière copie. 24 h avec TITAN Shield ou le plan payant de Supabase ; sinon
  l'âge de la dernière copie faite à la main (`docs/TITAN_SHIELD.md` § 3.0).
- RTO (temps de retour) : moins d'une heure pour le Web et les drapeaux. Pour la base, ce temps n'a pas été mesuré.
  Une mesure sur une copie autorisée est à prévoir (action propriétaire).

## Fiche d'urgence

Une seule page, à suivre sans agent : [`docs/URGENCE.md`](../../../URGENCE.md).
