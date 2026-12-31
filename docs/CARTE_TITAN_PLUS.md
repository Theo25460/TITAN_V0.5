# La carte TITAN+ à la place des publicités de Google

Décision du propriétaire, 31/12/2026. Google n'est jamais interrogé pour un compte qui n'a pas déclaré 15 ans ou plus. Ce compte, en version
gratuite, voit à la place une publicité pour TITAN+, dessinée par nous. Elle sert aussi aux 15 ans et plus quand Google n'a rien.

## Qui voit quoi

| Compte | Ce qui s'affiche |
|---|---|
| 13 ou 14 ans, ou âge non dit, gratuit | La carte TITAN+, dès le début. Rien n'est demandé à Google |
| 15 ans et plus, gratuit | Google d'abord. La carte s'il refuse, ne trouve rien, échoue ou ne répond pas en 6 secondes |
| TITAN+, Coach, place reçue d'un coach | Rien |
| Essai sans compte | Rien : on ne peut pas s'abonner sans compte |
| Hors ligne, séance en cours, droits pas encore lus | Rien |
| Version de l'application qui ne vend pas TITAN+ | Rien |

- **Bannière** : Accueil, Séances, Statistiques. Sur iPhone, une au plus toutes les 210 secondes d'usage, en arrivant sur l'écran.
- **Plein écran** : Android seulement, après une séance enregistrée. Jamais aux deux premières, puis une séance sur cinq au plus, 30 minutes d'écart
  et deux par jour, Google et nous dans le même compte. L'iPhone n'a pas de plein écran.
- **Fermer** : la croix vide cet endroit jusqu'au lendemain, ou jusqu'au prochain démarrage.
- **Vidéo contre des pièces** : 15 ans déclarés, dans l'application et sur le serveur (`private.titan_ad_age_v1`, paquet v2-44).

Aucun drapeau nouveau : la carte suit ceux des publicités (`ads.android`, `ads.android.interstitial`, `ads.ios`).
Le code : `mobile/src/ads/policy.ts` (la règle), `mobile/src/ads/house.ts`, `mobile/src/components/HouseAd.tsx`.

## Le prix

4,99 € par mois, écrit une fois dans `mobile/src/ads/house.ts` et comparé à celui du site par un essai. La page TITAN+ montre ensuite celui du
magasin, seul prix facturé. Si le prix change, changer les deux avant la version suivante.

## Le jour où la version arrive à tous

1. Dans `tools/content/etat-commercial.json`, passer `ouvert.carteTitan` à `true`. Reconstruire les pages, avec une nouvelle version et une nouvelle
   date pour chaque document légal touché.
2. Rien à changer dans les fiches : les deux magasins savent déjà que l'application gratuite contient des annonces. À relire quand même.
