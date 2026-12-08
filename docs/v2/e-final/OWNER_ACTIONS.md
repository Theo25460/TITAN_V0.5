# Actions du propriétaire — état après E1 (08/12/2026)

Ce document ne liste que ce que le propriétaire est seul à pouvoir faire. Chaque action renvoie à sa ligne du registre
`RESIDUAL_CLOSURE.csv` (colonne `id`). La liste complète des lignes attribuées au propriétaire par les rapports
antérieurs, que E1 n'a pas revérifiées, est dans `OWNER_ACTIONS_ANNEXE.md`.

## 1. Pour valider « Mot de passe oublié » (P1, aujourd'hui NON VALIDÉ)

Le parcours est prouvé de bout en bout sur Gmail, en production et sur le candidat. Trois choses manquent.

1. **Essai sur Outlook/Hotmail et sur iCloud** (E1-01). Soit donner à une session l'accès à une boîte de recette de
   chaque type, soit faire l'essai soi-même, cinq minutes par boîte :
   1. créer un compte TITAN avec l'adresse de la boîte ;
   2. sur `titan-app.fr/login`, « Mot de passe oublié ? », saisir l'adresse ;
   3. noter l'heure d'arrivée de l'e-mail et son dossier (boîte de réception, indésirables, autre) ;
   4. ouvrir le lien, choisir un nouveau mot de passe, se reconnecter avec lui ;
   5. vérifier que l'ancien mot de passe est refusé.

   Si l'e-mail n'arrive pas ou si le lien est annoncé « expiré » dès le premier clic, c'est la cause n° 3 du rapport
   (`e1/EMAIL_AUTH.md` § 2) : le lien a été consommé par l'analyse de liens de la messagerie. L'action 2 la corrige.
2. **Appliquer les nouveaux modèles d'e-mail** (E1-02), après la publication du site et pas avant : le nouveau lien a
   besoin de la nouvelle page `/update-password`. Pas à pas et retour arrière : `supabase/templates/README.md`.
3. **Relever trois réglages** dans Supabase → Authentication (E1-07) : durée de validité du lien, nombre d'e-mails par
   heure, adresses de retour autorisées. Les transmettre à la mission suivante.

## 2. Décisions

| Décision | Ligne | Ce qui se passe sans décision |
|---|---|---|
| Ouvrir une demande de fusion en brouillon du candidat vers `main`, sans fusionner | E1-19 | La CI GitHub ne tourne pas sur le candidat : les lignes « CI verte » restent ouvertes. |
| Créer un projet Supabase de recette, ou autoriser un jeu d'essais borné en production | E1-21 | Les parcours critiques autres que le compte restent prouvés contre un serveur simulé seulement. |
| Activer la protection anti-robots de Supabase Auth, ou accepter le risque par écrit | E1-06 | Le service répond différemment à une adresse connue et inconnue lors d'essais répétés. |
| Supprimer le compte de recette « E1 Audit Test », ou le garder | E1-18 | Il reste en production, sous une adresse de recette. |
| Autoriser la fusion et la publication, après E4 | B2-02, M1-30, B3-06, D1-16, REPO-D1-04 | Rien de ce qui est dans le candidat n'est en ligne. |

## 3. Réglages hors dépôt, sans urgence

- Nom d'expéditeur des e-mails : « TITAN » au lieu de « TITAN OS » (E1-15), dans Supabase → Authentication → SMTP.
- DMARC : passer de `p=none` à `p=quarantine` après deux semaines de rapports sans échec légitime (E1-14), dans la zone
  DNS de `titan-app.fr`.

## 4. Ce que E1 n'a pas pu faire et qui ne dépend pas du propriétaire

Ces points ne demandent aucune action de sa part ; ils sont listés pour qu'il sache ce qui reste avant de dire « validé ».
Le détail et les commandes de reprise sont dans `e1/CHECKPOINT.md`.

- La lecture intégrale du code Web n'est pas terminée (E1-11).
- La migration du catalogue des sports, appliquée en production hors registre, n'est pas inscrite au plan des
  migrations (D1-09, REPO-SUPA-01).
- Le candidat ne contient pas la branche iOS C3 (D1-18) : à intégrer pendant E3.
- Les lignes du registre attribuées à E1 par les rapports antérieurs n'ont pas toutes été rapprochées du code.

## 5. Après E3 (iOS, 08/12/2026) — ce que le propriétaire est seul à pouvoir faire

Le pas-à-pas complet, dans l'ordre et avec les retours arrière, est dans `e3/IOS_OWNER_HANDOFF.md`. Résumé par ligne
du registre :

| Ligne | Action | Dépend de |
|---|---|---|
| E3-02, E3-08 | appliquer les quatre migrations proposées, plus une instruction de sécurité sur une table D1 | ton accord écrit (production) |
| E3-01 | créer les trois abonnements dans App Store Connect, donner la clé au serveur, essayer en bac à sable | compte Apple Developer (payant) |
| E3-03, E3-11, E3-23 | créer l'application iOS et les cinq blocs AdMob, coller les identifiants dans `mobile/config/ios-admob.json`, lancer `cd mobile && npm run ios:ads:check -- --live`, remplir « Confidentialité de l'app » | compte AdMob |
| E3-05, C3-11 | lancer une première fois le workflow TestFlight | certificat, profil, clé App Store Connect |
| E3-04, C1-09 | prouver « Mot de passe oublié » sur iCloud et Outlook depuis un iPhone | un iPhone, deux boîtes |
| REPO-C3-04, C1-10, C2-17, D1-05 et les autres lignes « appareil » | recette sur iPhone (12 points) | un ou deux iPhone |
| C1-06 | publier le fichier des liens universels | Team ID |
| C3-23, C1-02 | publier la branche, ouvrir la PR, fermer la PR brouillon #168 | ton accord |
| `content_report_v1`, `guild_report_v1` | ouvrir ces deux drapeaux (après E3-02) avant toute soumission : signaler et bloquer sont exigés par la règle 1.2 | ton accord (production) |
| C3-13 | regarder la capture allemande AX5 de l'accueil (workflow ios-native.yml ou iPhone) | publication de la branche ou un iPhone |
| E3-14, C3-17 | coller la fiche et les notes qui correspondent au build soumis | — |
| E3-18 | confirmer ou changer les choix pris par délégation (bonus, cadence, annonces non personnalisées, iPhone SE) | — |
| C1-01 | valider la V2.0 | — |

Rien de cela n'a été fait par E3 : aucune dépense, aucune publication, aucune écriture en production.

Mise à jour du 08/12/2026 au soir (finalisation E3) : les lignes E3-06, E3-09, E3-12, E3-17, C2-11, C2-12, C2-14, C2-18 et
C3-22 sont corrigées dans le code et retestées ; E3-07 est sans objet tant que le paiement Web reste fermé. Restent pour E4 :
le récit live en anglais et en allemand (E3-26, défaut ouvert) et la relecture croisée du code commun (E3-13).
