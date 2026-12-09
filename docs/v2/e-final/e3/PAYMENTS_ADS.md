# E3 — Matrice paiements et publicité (iPhone)

## 1. Achats Apple — décision A1

**État : CODE TERMINÉ, VALIDATION APPLE EN ATTENTE** (aucun achat réel, aucun bac à sable : pas de compte Apple).

Chaîne : l'application (`mobile/src/lib/appleBilling.ts`, StoreKit 2 par expo-iap) envoie la transaction signée à
`/functions/apple-billing` → le serveur vérifie la signature et la chaîne de certificats jusqu'à la racine Apple G3
(`functions/apple-jws.mjs`), relit l'état chez Apple (`functions/apple-api.mjs`), puis écrit le droit par
`titan_apply_apple_entitlement_v1`. Apple prévient ensuite le serveur de chaque changement
(`/functions/apple-notifications`, notifications V2) ; un rattrapage horaire relit les abonnements proches de l'échéance
(`functions/apple-reconcile.mjs`).

| Cas | Comportement livré | Preuve (synthétique) | Preuve Apple |
|---|---|---|---|
| Achat de TITAN+, Coach, Coach Ultra | droit accordé seulement après vérification serveur ; prix = celui renvoyé par Apple | `tests/apple-billing.test.mjs`, `mobile/__tests__/appleBilling.test.ts`, `titanPlusIos.test.tsx` | manquante |
| Transaction falsifiée, mauvaise appli, mauvais produit, chaîne non Apple, signature expirée | refus, rien d'écrit | `apple-billing.test.mjs` (codes `JWS_*`) | — |
| Rejeu de la même transaction | sans effet (idempotent) | `apple-billing.test.mjs`, `e3_app_store_billing.sql` | manquante |
| Transaction d'un autre compte TITAN | refus : l'achat est lié au compte par `appAccountToken` | idem | manquante |
| Achat en attente (« Demander à acheter ») | message « en attente », aucun droit | `appleBilling.test.ts` | manquante |
| Feuille d'achat annulée | retour silencieux, aucun message d'erreur | `appleBilling.test.ts` | manquante |
| Restaurer mes achats | renvoie au serveur les achats connus d'Apple ; seul ce qui appartient au compte est rattaché | `appleBilling.test.ts` | manquante |
| Renouvellement, expiration, période de grâce, relance de paiement | état relu chez Apple à chaque notification et chaque heure | `apple-billing.test.mjs` (états 1 à 5) | manquante |
| Remboursement, révocation | droit retiré | `apple-billing.test.mjs` | manquante |
| Notification rejouée ou en double | traitée une fois (boîte de réception par `notificationUUID`) | `apple-billing.test.mjs`, `e3_app_store_billing.sql` | manquante |
| Abonnement déjà actif par Google Play ou le site | l'App Store refuse la vente et l'explique (`titan_apple_checkout_ready_v1` → `other_store`) ; Google Play refuse de même un abonné App Store | `e3_app_store_billing.sql`, `titanPlusIos.test.tsx` | manquante |
| Abonné App Store qui veut payer sur le site | sans objet : le paiement Web est fermé (`js/config.js`, `webCheckout: false`, décision du 21/10/2026) ; à traiter avant toute réouverture | — | — (E3-07) |
| Gérer / résilier | ouvre la gestion des abonnements d'Apple ; un abonnement pris ailleurs est dit « géré là où il a été pris » | `titanPlusIos.test.tsx` | manquante |
| Build sans `EXPO_PUBLIC_TITAN_IOS_BILLING=1` | aucun prix, aucun achat, aucun lien d'achat | `iosStoreCompliance.test.ts` | — |

Durcissement de la finalisation (E3-22, `93325f30`) : « déjà possédé » renvoie vers « Restaurer mes achats » ; panne
réseau et panne du magasin ont leur message ; une transaction n'est terminée (`finishTransaction`) qu'une fois
enregistrée par le serveur (sinon StoreKit la représente au lancement suivant) ; la réponse de `requestPurchase` est
traitée comme l'écouteur ; un compte « découverte » voit « sauvegarde ton compte » au lieu d'acheter. Sur iPhone, l'espace
coach mène aux offres Coach et l'écran de suppression ouvre la gestion des abonnements (E3-17, `24c1aa0f`). Tests :
`appleBilling.test.ts`, `titanPlusIos.test.tsx`, `coachOffersIos.test.tsx`.

Commutateurs : build `EXPO_PUBLIC_TITAN_IOS_BILLING=1` ; serveur `APPLE_BILLING_ENABLED`, `APPLE_CHECKOUT_ENABLED`,
`APPLE_ALLOW_SANDBOX`. Tous fermés par défaut. Aucune clé Apple dans le dépôt : la clé privée n'existe que dans les
variables Netlify. Aucun lien d'achat externe sur iPhone (règle 3.1.1).

## 2. Publicité

Détail dans `ADMOB_IOS.md`. Résumé :

| Règle | Livré | Testé sur ordinateur | Vu sur iPhone |
|---|---|---|---|
| Une annonce non choisie par fenêtre globale de 210 s, depuis la dernière impression réelle | oui | oui | non |
| Temps d'arrière-plan ignoré, aucun rattrapage | oui | oui | non |
| Seulement à l'arrivée sur QG, Progrès, Journal ; jamais en séance | oui | oui | non |
| Bannière visible 25 s | oui | oui | non |
| Aucun interstitiel, aucune annonce à l'ouverture | oui | oui (aucun code) | non |
| Aucune annonce pour TITAN+, Coach, Coach Ultra, droits inconnus | oui | oui | non |
| Récompense par choix, cosmétique, accordée par le serveur, une fois | oui | oui | non |
| Arrêt par drapeau serveur | oui | oui | non |
| Identifiants réels | **absents** | refus d'un identifiant inventé ou Android testé | — |
