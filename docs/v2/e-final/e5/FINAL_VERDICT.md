# E5 — Verdict final

**CLÔTURÉ TECHNIQUEMENT** pour le Web (en production) et Android (AAB définitif signé). Pour **iOS**, le verdict est **PARTIEL, avec un seul blocage externe précis** : les 6 secrets de l'environnement GitHub `testflight`, que Théo doit coller lui-même. Tout le reste est prêt (voir plus bas).

## État par plateforme (09/12/2026)

| Plateforme | Code | Construit | Recette | Publié |
|---|---|---|---|---|
| Web | `89efd93` | Netlify, contexte production | Playwright en CI : PASS ; bouclier SEO production : PASS (P0 0, P1 0) | **En ligne sur titan-app.fr**, avec l'accord de Théo |
| Base | 28 + 8 migrations | — | Répétition identique, sauvegarde restaurée | **Appliquée en production** (accord de Théo), drapeaux fermés |
| Android | `89efd93` | **AAB 1400 signé avec la clé d'envoi** | Émulateur, schéma de production et schéma migré : PASS ; S23 : à faire par Théo | Non : piste interne d'abord |
| iOS | `89efd93` | arm64 non signé : PASS ; simulateur : lancement PASS (`87ffb89`, code identique) | iPhone réel : à faire par Théo | Non : l'IPA signée attend les secrets |

## P0 et P1 techniques réalisables

Aucun ouvert. Corrigés en E5 :
- typage qui cassait la CI d'E4 ;
- pli « détail des pas » du QG non mémorisé ;
- plafonds de CI dépassés ;
- faux PASS de `ios:ads:check` sous Windows ;
- bandes « volantes » du Web.

## Portes externes (propriétaire, sans doublon)

Le détail est dans `OWNER_UPLOAD_CHECKLIST.md`.
- Coller les 6 secrets iOS. Ensuite, un seul build signé, envoyé dans TestFlight.
- Essais sur S23 et sur iPhone ; pub de test ; achats en bac à sable ou en test de licence.
- Mot de passe oublié sur Outlook et iCloud.
- Envoi de l'AAB sur la piste interne Play, avec les déclarations pub et identifiant publicitaire.
- Changer le mot de passe de la base, qui a circulé en clair dans la conversation. Penser aussi à la clé API Apple `8CXLV8Q838`, collée dans la conversation (Théo a choisi de la garder).
- Search Console à J+1, J+7, J+14 et J+28.

## Achats et publicités iPhone (09/12, soir)

- Clé d’achats intégrés App Store Connect `R48J9G3W9N` créée par Théo. Clé privée saisie par Théo dans Netlify (valeur secrète).
- Netlify : `APPLE_IAP_KEY_ID`, `APPLE_IAP_ISSUER_ID`, `APPLE_BUNDLE_ID`, `APPLE_PRODUCT_IDS=titan01,titan02,titan03`, `APPLE_ALLOW_SANDBOX=true` pendant TestFlight, `APPLE_BILLING_ENABLED=true`, `APPLE_CHECKOUT_ENABLED=true`, `ADMOB_IOS_REWARDED_UNIT`.
- `ADMOB_SSV_ENABLED` reste à allumer quand le rappel SSV est réglé dans AdMob.
- Build iPhone : `ads=live`, `billing=true`.

## Limites

- WebKit/Safari non testé sur poste.
- Note visuelle humaine : NON MESURÉ HUMAIN.
- `main` a été avancé pour la mise en ligne. La PR #170 reste ouverte pour les documents (sans code).

Un regard indépendant E6 reste possible plus tard ; ce n'est pas une condition de cette livraison.
