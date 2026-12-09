# Exploitation sur six mois (à partir d'une acceptation réelle, pas avant)

Le gel ne commence qu'après un GO. Aujourd'hui le verdict est NO GO (`FINAL_GO_NO_GO.md`). Geler ne veut pas dire
cesser de surveiller.

## Tableau d'exploitation

| Métrique | Seuil d'alerte | Où lire | Action |
|---|---|---|---|
| Crash / ANR Android | taux au-dessus de celui de la version précédente | Play Console → Qualité | arrêter le déploiement progressif |
| Plantages iPhone | tout nouveau plantage récurrent | App Store Connect / TestFlight | version corrective |
| Erreurs API et fonctions | hausse visible d'un jour à l'autre | Netlify → Functions logs ; Supabase → Logs | fiche incident |
| Échecs de synchronisation | signalements de joueurs, file hors ligne bloquée | page admin, support | session Opus |
| Achats et notifications | une notification non traitée plus de 24 h | `titan_apple_notifications_due_v1`, rapprochement Play | relancer le rapprochement |
| Publicité / no-fill | revenus nuls plusieurs jours alors que des pubs devraient s'afficher | AdMob | vérifier consentement et identifiants |
| Quotas Supabase / Netlify | 60 % / 80 % / 90 % | `docs/v2/performance/ALERTS.md` | suivre ce document |
| Coûts | toute facture inattendue | consoles | aucune nouvelle dépense sans accord |
| Sauvegardes | aucune sauvegarde datée de moins de 7 jours | Supabase | en refaire une |
| E-mails de compte | un essai mensuel échoue | `EMAIL_AUTH_FINAL.md` | fiche incident |
| Échéances | 60 jours avant l'échéance | voir ci-dessous | renouveler |

## Échéances à relever par Théo (non vérifiables par l'agent)

Adhésion Apple Developer (annuelle). Nom de domaine `titan-app.fr`. Clé de signature Play et certificat de l'app iOS.
Clé In-App Purchase Apple. Contrats AdMob, Play et Apple (« Paid Apps »). Versions minimales d'API Android (Play exige
une cible récente chaque année) et du SDK iOS. Aucune date n'est inscrite ici : elles doivent être lues dans les consoles.

## Cadence

- **Chaque semaine (15 min, le lundi)** : alertes, coûts, signalements de joueurs.
- **Chaque mois (1 h)** : mises à jour de sécurité des dépendances, essai de récupération d'e-mail, contrôle d'une
  sauvegarde, échéances.
- **Immédiatement** : P0 (perte de données, faille, paiement perdu, indisponibilité).

## Exceptions autorisées pendant le gel

P0/P1, sécurité, indisponibilité, paiement, obligation d'un store, de l'OS ou de la loi, perte de données, régression
majeure, et la récupération de compte par e-mail. Chaque exception demande une reproduction, un test, un diff minimal,
l'accord de Théo et un retour arrière.
