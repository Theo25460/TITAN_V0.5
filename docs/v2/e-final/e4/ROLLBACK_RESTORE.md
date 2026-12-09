# Retour arrière et restauration

**État : procédures écrites, restauration non prouvée.** Aucune sauvegarde n'a été restaurée dans un environnement
autorisé : il n'existe pas de projet Supabase de recette (`CLAUDE.md`). Ce n'est donc pas un acquis.

## Par plateforme

| Plateforme | Retour arrière réel | Limite |
|---|---|---|
| Web (Netlify) | republier le deploy précédent : instantané | les fichiers en cache du navigateur se renouvellent par le service worker au prochain chargement |
| Base de données | les migrations E2 et E3 sont **additives** et inactives sans drapeau : refermer le drapeau suffit dans la plupart des cas. Sinon, restaurer la sauvegarde de l'étape 2 du runbook | une restauration complète efface ce qui a été écrit depuis la sauvegarde ; jamais en essai sur la production |
| Android | arrêter le déploiement progressif dans Play, puis publier une version corrective avec un numéro supérieur | pas de retour à une version plus ancienne pour les téléphones déjà mis à jour |
| iPhone | retirer la version de la vente ou publier une version corrective | idem, avec en plus le délai d'examen Apple |
| Paiements | `PLAY_BILLING_ENABLED` / `APPLE_BILLING_ENABLED` à `false` coupe les nouveaux achats. Les droits déjà accordés restent, et les notifications continuent d'être reçues | ne jamais supprimer un droit payé à la main |
| Publicité | refermer les drapeaux `ads.*` ; `ADMOB_SSV_ENABLED=false` | — |

## Objectifs proposés (à confirmer par un essai de restauration)

- RPO (perte maximale de données) : 24 h avec les sauvegardes quotidiennes du plan payant de Supabase. Sur le plan
  gratuit, c'est l'âge du dernier `pg_dump` manuel.
- RTO (temps de retour) : moins d'une heure pour le Web et les drapeaux. Pour la base, ce temps n'a pas été mesuré.
  Une mesure sur une copie autorisée est à prévoir (action propriétaire).

## Fiche incident pour Théo (5 gestes)

1. **Reconnaître** : quelle page ou quelle fonction, depuis quand, combien de joueurs. Une capture suffit.
2. **Limiter** : refermer le drapeau concerné, ou republier le deploy Web précédent.
3. **Restaurer** : seulement si des données sont touchées, à partir de la sauvegarde, avec une session Opus.
4. **Vérifier** : la page d'accueil, la connexion de recette et une séance de recette.
5. **Communiquer** : un message court sur la page de statut ou par e-mail aux joueurs concernés. Ne rien promettre de daté.
