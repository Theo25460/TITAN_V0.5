# E-mails transactionnels et récupération de compte — état E4.1 (09/12/2026)

**Porte de sortie indépendante : NON VALIDÉE.** Sans réception prouvée sur Outlook/Hotmail et iCloud, et sans nouveaux
modèles appliqués, il n'y a ni GO production ni gel de six mois.

## Ce qui est prouvé, et par qui

| Preuve | Origine | Portée |
|---|---|---|
| Demande, e-mail reçu en 2 s (Gmail, onglet Principal), lien, nouveau mot de passe, ancien refusé, reconnexion | E1, 08/12, production et candidat E1 | Gmail seulement, Web |
| Confirmation d'inscription reçue en 4 s (Gmail) | E1 | Gmail |
| Même réponse pour une adresse connue et inconnue | E1 | serveur |
| Écran mobile : une seule demande (clavier + bouton), adresse confirmée = adresse demandée | E2 + fusion E4.1 | Jest : forgotPassword 5/5, sonde E2 5/5 sur `a952804e` |
| Écran mobile : aide « où chercher », renvoi seulement après la minute serveur, pas de « Lien envoyé » | E3 + fusion E4.1 | Jest, mêmes tests |
| Parcours Web de récupération (lien confirmé, expiré, erreur réseau) | E1/E2, rejoués par E4.1 | navigateur, serveur simulé (voir `FINAL_TEST_REPORT.md`) |

## Ce qui n'est pas exécuté (jamais compté comme réussi)

| Cas | Pourquoi | Qui |
|---|---|---|
| Outlook/Hotmail, iCloud : réception, dossier, délai | aucune boîte de ce type accessible à la session | Théo, `OWNER_CHECKLIST.md` § 1 |
| Nouveaux modèles appliqués en production | action console + publication du site d'abord | Théo |
| Parcours depuis l'app Android release et l'iPhone signé | pas de build ni d'appareil | Théo |
| Rendu sur clients et tailles réels, FR/EN/DE | pas de clients réels ; e-mails en anglais pour un compte EN/DE non prouvés (E1-12) | Théo + reprise Opus |
| Quotas, SPF/DKIM/DMARC actuels, journaux de rejets | accès console Supabase et DNS | Théo (relever les trois réglages E1-07) |

E4.1 n'a envoyé **aucun** e-mail réel : Gmail est déjà prouvé par E1, et refaire le même essai n'apporte rien.

## Dépannage simple (pour Théo)

1. Un joueur ne reçoit rien : lui demander de regarder « Indésirables » et l'onglet « Notifications » (Gmail), puis
   d'attendre une minute avant de renvoyer.
2. Le lien dit « expiré » au premier clic : la messagerie a ouvert le lien avant lui (cause n° 3 d'`e1/EMAIL_AUTH.md`).
   Les nouveaux modèles corrigent cela ; tant qu'ils ne sont pas appliqués, renvoyer un lien.
3. Plusieurs joueurs touchés le même jour : vérifier dans Supabase → Authentication les envois de l'heure (quota) et
   l'état SMTP. Retour arrière des modèles : `supabase/templates/README.md`.

## Sondes après une publication autorisée

Lecture seule : la page `/update-password` répond 200 et porte le texte « Compte concerné par ce lien ». Un essai réel
par mois sur une boîte de recette Gmail, Outlook et iCloud, noté dans `MAINTENANCE_6_MONTHS.md`.
