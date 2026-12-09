# Récupération du compte sur Android — 8 décembre 2026

**Actualisation sur E1 final.** E1 a livré son bilan au 63cb8e4. La récupération Web sur Gmail y est attestée. Les modèles français sont versionnés, leur activation et les autres fournisseurs restent à contrôler. Les cinq scénarios du formulaire ont réussi sur le candidat intégré 2e01d77. La réception depuis Android reste ouverte. Les constats ci-dessous décrivent le point de départ.

**PARTIEL.** Sur la base D1 `adf01129b478bc29cfc90dc87100aa5d83dda268`, le formulaire accepte de soumettre deux demandes pendant la même opération et peut afficher une adresse différente de celle à laquelle le lien a été demandé. Les deux erreurs ont été reproduites avec le composant réel et un fournisseur simulé. Le correctif proposé passe les cinq scénarios dans une copie isolée. L’écran et ses traductions sont communs à Android et iOS. Le correctif reste donc proposé jusqu’à intégration autorisée.

## Parcours vérifié dans le code

- Le bouton de connexion ouvre `Forgot`. L’adresse est normalisée avant `resetPasswordForEmail`. La redirection demandée est `https://titan-app.fr/update-password`. Inscription et renvoi de confirmation utilisent `/onboarding`. Références D1 : `mobile/src/screens/auth/LoginScreen.tsx:68`, `mobile/src/data/auth.tsx:193–225`, `mobile/src/lib/config.ts:8–11`.
- Les filtres Android de ce candidat revendiquent les invitations `/social` et `/defi`. Le parcours prévu ouvre la réinitialisation dans le navigateur, que TITAN soit installé ou non. Le callback privé Google et le flux de récupération Web ont des usages différents. Le code cible ne prouve ni le rendu dans Gmail/Outlook, ni le manifeste installé, ni l'acceptation de ces URL par la configuration Supabase effective. Références : `mobile/app.config.ts:71–82`, `mobile/src/navigation/linking.ts`, `mobile/src/lib/googleAuth.ts:12–52`.
- La page D1 utilise une session de récupération distincte de la session habituelle et appelle `updateUser` après lecture de la session. Le dépôt E1 observé au SHA `5673e96da0000d5bca571aa0738c75b76b63833f` ajoute un bouton de confirmation avant la vérification d’un lien au nouveau format, garde l’ancien format, améliore le message et le renvoi Web. Sa description indique qu’une boîte réelle a reçu l’e-mail sur le parcours nominal. Le SHA inspecté ne contient ni `EMAIL_AUTH.md` ni un modèle de récupération sous `supabase/templates/`. La réception sur Android et les modèles effectivement activés restent à prouver. [Commit E1](https://github.com/Theo25460/TITAN_V0.5/commit/5673e96da0000d5bca571aa0738c75b76b63833f)

## Registre

| ID | Gravité | Observation, impact et suite |
| --- | --- | --- |
| AUTH-01 | P1 ouvert, incident utilisateurs | La cause des e-mails non reçus par certains utilisateurs reste indéterminée pour Android. Une demande acceptée par l’API ne confirme pas la livraison. Croiser l’essai sur boîte contrôlée avec événements fournisseur, délivrance, classement et modèles effectivement chargés. Préserver uniquement preuves anonymisées. |
| AUTH-02 | P2 reproduit | Un appui sur le bouton suivi de la validation clavier déclenche deux appels. La limite du service peut alors gêner le prochain essai. La proposition dans `auth/proposition-interface-commune.patch` réserve l’opération dès l’entrée du gestionnaire commun. |
| AUTH-03 | P2 reproduit | Une modification saisie pendant le traitement apparaît ensuite dans la confirmation, alors que la demande a porté sur l’adresse initiale. La proposition conserve la destination soumise, fige le champ pendant la requête et emploie la même destination au retour à la connexion. |
| AUTH-04 | P2 constaté dans le code | Les textes FR/EN/DE annoncent « Lien envoyé » ou équivalent et suggèrent qu’un message attend déjà le sportif. L’unique action est de revenir à la connexion. Reprendre sur mobile la confirmation conditionnelle E1, un renvoi temporisé, les indésirables, l’assistance et la voie Google seulement si elle est disponible. Tester la lecture TalkBack et les trois langues. |
| AUTH-05 | P1 à réconcilier | Le traitement mobile affiche l’erreur générique de quota pour le délai de renvoi, alors que le parcours Web E1 neutralise la réponse particulière du fournisseur. Aligner la décision métier étroite dans `mobile/src/data/auth.tsx` avec E1 avant traduction ; conserver les erreurs réseau et limitations générales explicites. Valider le contrat sur fixtures avec le fournisseur simulé et faire relire sur les deux plateformes. |
| AUTH-06 | P2, recette isolée | Même avec une API de recette configurée, le client utilise le domaine de production pour la destination Web. Prévoir une paire API/site de recette cohérente, validée uniquement dans les builds de test, avec redirection autorisée du côté du fournisseur. Vérifier séparément la destination de release. |

## Tests exécutés

Depuis `mobile/` après installation des dépendances du lockfile :

```sh
npm test -- --runInBand --runTestsByPath __tests__/authTransition.test.tsx __tests__/i18nAuthHome.test.tsx __tests__/googleAuth.test.tsx
node_modules/.bin/jest --config ../docs/v2/e-final/e2/auth/jest.android.json --runInBand
```

| Exécution | Résultat et portée |
| --- | --- |
| Trois suites existantes, preset du dépôt | 27/27. Transitions de compte, logique OAuth simulée, traduction de l'écran d’entrée. Avertissements de tests React et Expo Notifications. |
| Sonde du dossier `auth/`, preset Jest Expo Android | 3/5. Adresse invalide, hors ligne et erreur fournisseur avec possibilité de réessayer passent. L'assertion « une requête » en observe deux. La confirmation affiche la seconde adresse de fixture. |
| Même sonde avec le patch appliqué sur une copie isolée du code mobile | 5/5. `git apply --check docs/v2/e-final/e2/auth/proposition-interface-commune.patch` réussit depuis la racine sur la base de l’audit. Aucune modification du composant partagé n’est intégrée au candidat. |

Les fixtures utilisent le domaine réservé `.invalid`. Les preuves ci-dessus portent sur le comportement de l’interface et ne couvrent pas le transport SMTP, le navigateur, le système Android, l’authentification réseau ou la délivrabilité.

## Recette sur le candidat intégré

1. Préparer un build release de recette, une paire site/API isolée avec allowlist exacte, des comptes synthétiques et une boîte contrôlée. Confirmer l’expéditeur et le modèle chargé pour récupération, inscription et changements de compte activés. Relever SHA, version, paramètres non sensibles, appareil et langue.
2. Sur S23 lancer « Mot de passe oublié » et conserver le délai de livraison, le dossier d’arrivée, le résultat de la demande et les événements de livraison anonymisés. Comparer les messages d’interface sur un compte fictif inexistant, un renvoi trop précoce, une panne hors ligne et une panne réseau en cours de demande. Ne conserver ni adresse, lien complet, mot de passe, jeton ni identifiant de session.
3. Vérifier l’ouverture depuis Gmail et Outlook, app au premier plan puis fermée, navigateur externe, app absente et deuxième appareil. Tester un lien neuf, un expiré et un déjà utilisé. Vérifier le retour explicite vers la connexion, la lisibilité et la restitution TalkBack aux tailles normales et agrandies, puis le rendu FR/EN/DE sur les parcours offerts.
4. Après changement, vérifier côté recette que l’ancien mot de passe est refusé, que le nouveau authentifie le même identifiant et que séances, XP et droits du compte témoin sont inchangés. Vérifier la déconnexion et le changement de compte sur le même appareil. Rejouer inscription/confirmation et la connexion Google uniquement lorsque proposée.
5. Pour E3/E4, transmettre le SHA intégré, les preuves Android et les résultats des mêmes scénarios sur les écrans communs. La livraison reste à confirmer sur boîte et matériel réels.

Références éditeurs consultées le 8 décembre 2026 : [Supabase — réinitialisation du mot de passe](https://supabase.com/docs/guides/auth/passwords), [Supabase — modèles d’e-mails](https://supabase.com/docs/guides/auth/auth-email-templates), [Android — vérification des App Links](https://developer.android.com/training/app-links/verify-applinks).
