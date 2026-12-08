# E3 — E-mail et récupération de compte sur iPhone

**Statut : P1 maintenu, NON VALIDÉ.** Aucune réception réelle n'a été prouvée depuis un iPhone. Rien ici ne remplace cet essai.

## 1. Ce que fait l'application iPhone

`mobile/src/data/auth.tsx` appelle le même service que le site et Android : demande de nouveau mot de passe avec retour
vers `https://titan-app.fr/update-password`. Le lien de l'e-mail s'ouvre donc dans Safari, sur la page du site ; le joueur
choisit son mot de passe, revient dans l'application et se connecte. Aucun lien profond n'est nécessaire, et aucun n'est
utilisé pour cette étape.

Conséquence : la preuve d'envoi faite par E1 (`../e1/EMAIL_AUTH.md` : parcours complet sur une boîte Gmail réelle, en
production et sur le candidat) vaut aussi pour la demande venue de l'iPhone, puisque c'est le même serveur et la même
requête. Elle ne dit rien de la réception sur iCloud ni Outlook/Hotmail, ni de l'ouverture du lien depuis Mail sur iPhone.

## 2. Ce que E3 a changé (`1b77e1d`)

L'écran « Mot de passe oublié » :

- dit « Vérifie ta boîte mail » au lieu d'affirmer qu'un e-mail est arrivé ;
- dit quoi faire si rien n'arrive après deux minutes : regarder dans les courriers indésirables, puis renvoyer le lien ;
- permet de **renvoyer** l'e-mail après 60 secondes, avec un compte à rebours ;
- affiche le même écran que l'adresse ait un compte ou non (le serveur répond pareil dans les deux cas, preuve E1) ;
- propose l'adresse au remplissage automatique d'iOS (`textContentType="emailAddress"`).

Tests : `mobile/__tests__/forgotPassword.test.tsx`.

Un compte créé avec Google (Android ou Web) n'a pas de mot de passe : sur iPhone, où la connexion Google n'existe pas,
ce même écran lui en crée un. C'est le moyen documenté demandé par C1-09.

## 3. Ce qui manque pour valider

| Essai | Pourquoi il manque |
|---|---|
| E-mail reçu dans Mail sur iPhone, boîte iCloud | aucun iPhone, aucune boîte iCloud de recette |
| E-mail reçu sur Outlook/Hotmail | aucune boîte de recette (même blocage que E1-01) |
| Lien ouvert depuis Mail → Safari → page du site → retour dans l'app | aucun build signé |
| Compte Google qui se crée un mot de passe puis se connecte sur iPhone | idem |
| Les cinq modèles d'e-mail du dépôt appliqués en production | action du propriétaire (E1-02) |

Marche à suivre : `IOS_OWNER_HANDOFF.md` §7, ligne 3. Registre : E3-04, lié à E1-01.
