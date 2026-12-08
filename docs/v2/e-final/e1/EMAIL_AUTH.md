# E1 — « Mot de passe oublié » et e-mails du compte

Signalement du propriétaire (08/12/2026) : des utilisateurs disent ne recevoir aucun e-mail après « Mot de passe oublié ».
Statut de ce point à la fin de E1 : **P1 maintenu, NON VALIDÉ**. Le parcours fonctionne de bout en bout sur une boîte
Gmail réelle, en production et sur le candidat ; la réception sur Outlook/Hotmail et iCloud n'a pas pu être testée et
les nouveaux modèles ne sont pas appliqués en production (action du propriétaire).

Toutes les heures sont en UTC, le 08/12/2026. L'adresse de recette est un alias de la boîte du projet ; elle est notée
`<recette>` ci-dessous. Aucun jeton, mot de passe ni clé ne figure dans ce document.

## 1. Ce qui est prouvé

### 1.1 Production (site publié, branche `main`)

| Heure | Étape | Résultat observé |
|---|---|---|
| 10:00:24 | Inscription de `<recette>` par l'API publique | HTTP 200 |
| 10:00:28 | E-mail « Bienvenue sur TITAN — Confirme ton adresse e-mail » | reçu, boîte de réception Gmail (onglet Notifications), 4 s après la demande |
| 10:01:17 | Demande de nouveau mot de passe, adresse **avec** compte | HTTP 200 `{}` |
| 10:01:17 | Même demande, adresse **sans** compte | HTTP 200 `{}` (réponse identique) |
| 10:01:19 | E-mail « Reset Your Password » | reçu, boîte de réception Gmail (onglet Principal), 2 s après la demande |
| 10:02:03 | Lien de l'e-mail ouvert dans un navigateur | page « Nouveau mot de passe », ligne « Compte concerné par ce lien » |
| ≈10:02:08 | Nouveau mot de passe enregistré | « Mot de passe enregistré. Connecte-toi avec ton nouveau mot de passe. » puis `/login` |
| 10:02:10 | Avis « Your password has been changed » | reçu (texte anglais par défaut) |
| ≈10:02:15 | Connexion avec le nouveau mot de passe (parcours complet : 12,3 s) | arrivée sur `/aujourdhui`, 0 erreur de page ; ancien mot de passe refusé (HTTP 400) |
| ≈10:02:30 | Même lien rouvert | « Ce lien a expiré ou a déjà servi… » + « Demander un nouveau lien » |
| 10:02:55 | Clic réel sur « Mot de passe oublié ? » dans la page | HTTP 200, écran « Lien envoyé », e-mail reçu à 10:02:57 |

### 1.2 Candidat V2 (pages de ce dépôt, serveur d'authentification de production)

Les pages `https://titan-app.fr/...` étaient servies depuis la construction locale du candidat ; les appels
d'authentification et les e-mails sont réels.

| Heure | Étape | Résultat observé |
|---|---|---|
| 11:26:45 | Clic sur « Mot de passe oublié ? » (page candidate) | HTTP 200 ; nouvel écran « Vérifie ta boîte mail », renvoi en attente 60 s |
| 11:26:48 | E-mail A | reçu, boîte de réception, 2 s |
| 11:26:59 | Deuxième demande dans la minute, adresse avec compte | HTTP 429 `over_email_send_rate_limit` « …you can only request this after 46 seconds » |
| 11:26:59 | Deux demandes de suite, adresse sans compte | HTTP 200 `{}` deux fois |
| 11:27:48 | « Renvoyer le lien » une fois le délai écoulé | HTTP 200 ; « Demande prise en compte… » ; bouton de nouveau en attente |
| 11:27:50 | E-mail B | reçu, boîte de réception, 2 s |
| 11:28:32 | Lien A (l'ancien) par le nouveau format | refusé (HTTP 403) : « Ce lien a expiré ou a déjà servi » + nouveau lien proposé |
| 11:28:46 | Lien B ouvert **sans rien toucher** (ce que fait un scanner de messagerie) | aucune requête de vérification : le lien n'est pas consommé |
| 11:28:51 | Lien B ouvert, « Continuer », nouveau mot de passe, connexion | vérification 200, enregistrement 200, connexion 200, `/aujourdhui`, 0 erreur de page |
| ≈11:29:00 | Mot de passe précédent ; lien B réutilisé | refusés (HTTP 400 ; HTTP 403 avec le message et le nouveau lien) |
| 11:29:24 | Troisième demande ; e-mail C reçu à 11:29:26 | boîte de réception, 2 s |
| 11:29:46 | Lien C au **format actuel** de l'e-mail, sur la page candidate | page ouverte, mot de passe enregistré, connexion réussie ; mot de passe précédent refusé |

Une erreur de page « Unexpected token '<' » a été relevée une fois pendant le parcours de 11:29:46 (après la connexion).
Elle ne s'est pas reproduite sur quatre parcours identiques instrumentés ; son origine n'est pas établie (point
E1-OBS-01 du registre, à surveiller dans E4).

### 1.3 Ce que disent les en-têtes des e-mails reçus

- Expéditeur : `TITAN OS <officielle.team@titan-app.fr>`, envoi par Resend (Amazon SES, région eu-west-1). Le projet
  utilise donc son propre service d'envoi, pas celui par défaut de Supabase.
- SPF : réussi (`send.titan-app.fr`). DKIM : réussi (`d=titan-app.fr`, sélecteur `resend`). DMARC : réussi, politique
  publiée `p=NONE`.
- Les liens ne sont pas réécrits par un suivi de clics.
- Chaque e-mail porte une version texte en plus de la version HTML.

### 1.4 Ce que dit le serveur

- 18 comptes, dont le compte de recette ; tous confirmés ; aucune adresse en majuscules ; domaines `gmail.com` et
  `hotmail.com`.
- Avant le 08/12/2026, **un seul compte** avait déjà reçu un e-mail de nouveau mot de passe (le 20/10/2026). Le serveur
  n'a donc presque jamais eu à en envoyer.
- Les journaux d'authentification ne remontent qu'à 24 heures : aucune demande de nouveau mot de passe n'y figurait
  avant ces essais. Les demandes des utilisateurs qui ont signalé le problème ne sont plus consultables.

## 2. Cause racine

**Non reproduite.** Sur Gmail, le parcours nominal fonctionne en production : la panne générale est exclue.

Causes écartées par les preuves ci-dessus : mauvais projet ou environnement, service d'envoi par défaut, domaine
d'expéditeur non authentifié, adresse mal normalisée, adresse de retour refusée, modèle cassé, page de nouveau mot de
passe en erreur.

Causes plausibles, classées par vraisemblance, et ce que E1 a fait pour chacune :

| # | Cause | Indice | État | Correction dans E1 |
|---|---|---|---|---|
| 1 | L'adresse saisie n'a pas de compte (autre adresse, faute de frappe, compte créé avec Google). L'écran disait « Lien envoyé » alors que rien ne part. | Un seul compte a jamais reçu cet e-mail ; réponse identique avec ou sans compte | plausible, non prouvable après coup | L'écran ne dit plus « Lien envoyé » ; il dit qu'aucun e-mail ne part sans compte, rappelle Google, donne le support |
| 2 | Deuxième essai dans la minute : le serveur refuse (HTTP 429) et l'ancienne page affichait « Action impossible pour le moment ». | Refus reproduit à 11:26:59 | reproduit | Le renvoi attend la minute ; ce refus est traité comme une demande acceptée |
| 3 | Outlook/Hotmail : e-mail classé en indésirable, ou lien à usage unique consommé par l'analyse des liens avant le clic (documenté par Supabase, « Email prefetching »). | Des comptes `hotmail.com` existent ; objet en anglais, nom « TITAN OS », politique DMARC `p=NONE` | **non testé : aucune boîte Outlook contrôlée** | Lien qui n'est consommé qu'au clic sur « Continuer » ; nouveaux modèles en français ; expéditeur affiché à l'écran |
| 4 | E-mail non reconnu (objet « Reset Your Password », texte « Agent… Protocole de récupération »). | E-mails reçus | constaté | Nouveau modèle, objet « TITAN — Choisis ton nouveau mot de passe » |
| 5 | Limite d'envoi horaire du projet atteinte. | Non lisible avec les accès de cette session | non vérifié | Message d'erreur conservé (aucune fausse confirmation) |

## 3. Corrections livrées

Commit `5673e96` (code et tests) :

- Écran après la demande : titre « Vérifie ta boîte mail », formulation neutre, expéditeur à chercher dans les
  indésirables, rappel qu'une adresse sans compte ne reçoit rien, rappel Google quand il est actif, adresse du support.
- « Renvoyer le lien » avec délai de 60 s et décompte ; le bouton reste atteignable au clavier pendant l'attente. Le
  renvoi de l'e-mail de confirmation passe de 30 s à 60 s (le serveur refusait encore à 30 s).
- Refus « une demande par minute » : affiché comme une demande acceptée, pour ne pas révéler qu'un compte existe.
- Page `/update-password` : accepte `?token_hash=…&type=recovery` et n'envoie le jeton qu'au clic sur « Continuer ».
  Le format de lien actuel continue de fonctionner sans changement.

Commit suivant (modèles) : `supabase/templates/`, générateur `tools/build-email-templates.mjs`, contrôles
`tests/email-templates.test.mjs`, notice d'application et de retour arrière `supabase/templates/README.md`.

Rien n'a été modifié en production : ni configuration, ni modèle, ni donnée autre que le compte de recette.

## 4. Inventaire des e-mails

| E-mail | Déclencheur réel | Observé en production | Avant | Après (dépôt) |
|---|---|---|---|---|
| Confirmation d'inscription | création de compte (Web, application), renvoi | oui, 10:00:28 | modèle TITAN déjà refait | même visuel, lien de secours ajouté |
| Nouveau mot de passe | « Mot de passe oublié ? » | oui, 5 e-mails | objet anglais, texte « Agent… » | nouveau modèle, lien à l'épreuve des scanners |
| Mot de passe modifié (avis) | changement réussi | oui, 10:02:10 | texte anglais par défaut | nouveau modèle |
| Changement d'adresse | application : compte créé depuis le mode découverte | non (aucun envoi enregistré) | inconnu (non lisible) | nouveau modèle |
| Adresse modifiée (avis) | après changement confirmé, si activé | non | inconnu | nouveau modèle |
| Lien magique / code, invitation, réauthentification | aucun appel dans le code Web ni mobile | non | — | non créés (flux inexistants) |
| Demande d'assistance | `functions/assistance.mjs` → boîte du projet | non testé ici | texte brut, destinataire interne | inchangé (pas un e-mail utilisateur) |
| Paiements, notifications métier | aucun envoi d'e-mail dans le code | — | — | — |

Langue : français uniquement. Les comptes ne portent pas de langue ; un utilisateur de l'application en anglais ou en
allemand reçoit l'e-mail en français (transmis à E2).

Rendus avant/après : `docs/v2/e-final/e1/email/` (téléphone 390 px, bureau 760 px, images bloquées). Aucun
débordement horizontal mesuré.

## 5. Matrice de tests

| Cas | Production | Candidat | Automatisé |
|---|---|---|---|
| Adresse connue → e-mail reçu (Gmail) | réel ✔ | réel ✔ | — |
| Adresse inconnue → même réponse, même écran | réel ✔ | réel ✔ | `smoke` |
| Lien valide → nouveau mot de passe → reconnexion | réel ✔ | réel ✔ (2 formats) | `smoke`, `auth-google` |
| Ancien mot de passe refusé | réel ✔ | réel ✔ | — |
| Lien déjà utilisé | réel ✔ | réel ✔ | `smoke` |
| Lien d'une demande plus ancienne | — | réel ✔ | — |
| Lien ouvert par un scanner puis par la personne | non protégé (format actuel) | réel ✔ (nouveau format) | `smoke`, `auth-google` |
| Renvoi après délai ; refus dans la minute | — | réel ✔ | `smoke` |
| Réseau coupé (demande, vérification, enregistrement) | — | — | `smoke` |
| Limite horaire du service | — | — | `smoke` (réponse simulée) |
| Lien modifié ou d'un autre type | — | — | `smoke` |
| Autre navigateur que celui de la demande, session isolée | réel ✔ | réel ✔ | `auth-google` |
| Compte Google | — | non testé (aucun compte Google de recette) | rappel affiché testé |
| Lien expiré par le temps | non testé (durée non lisible) | non testé | message testé |
| Outlook / Hotmail, iCloud | **non testé** | **non testé** | — |
| Nouveaux modèles reçus dans une vraie boîte | **non testé** (non appliqués) | **non testé** | contenu et liens contrôlés |

Tests automatisés ajoutés : 7 dans `tests/e2e/smoke.e2e.mjs`, 1 dans `tests/e2e/auth-google.e2e.mjs`, 6 dans
`tests/email-templates.test.mjs` ; 3 tests existants adaptés au nouvel écran et au délai de 60 s. Les nouveaux tests échouent quand on retire la protection
qu'ils couvrent (vérification à l'arrivée, traitement du refus par minute).

## 6. Configuration observée (sans secret)

| Élément | Valeur observée | Source |
|---|---|---|
| Projet d'authentification | le même dans le site, l'application et les liens des e-mails | code, e-mails |
| Service d'envoi | Resend / Amazon SES eu-west-1 | en-têtes |
| Expéditeur | `TITAN OS <officielle.team@titan-app.fr>` | en-têtes |
| SPF, DKIM, DMARC | réussis ; politique DMARC `p=NONE` | en-têtes |
| Adresse de retour `/update-password` | acceptée | redirection réelle |
| Délai entre deux e-mails pour une adresse | 60 s | refus réel |
| Connexion Google | active | drapeau lu par la page |
| Durée de validité des liens, limite d'envoi horaire, contenu des modèles non reçus | **non lisibles** avec les accès de cette session | — |

## 7. Ce qui bloque la validation

1. **Boîtes Outlook/Hotmail et iCloud** : aucune boîte contrôlée. La réception et le classement (boîte de réception ou
   indésirables) n'y sont pas prouvés.
2. **Nouveaux modèles** : ils ne peuvent être reçus réellement qu'une fois collés dans le tableau de bord Supabase, ce
   qui modifie la production. Cela demande l'accord du propriétaire, et le site E1 doit être publié avant.
3. **Réglages du tableau de bord** (durée des liens, limite horaire, liste des adresses de retour) : à relever par le
   propriétaire.

Marche à suivre : `docs/v2/e-final/OWNER_ACTIONS.md` et `supabase/templates/README.md`.

## 8. Retour arrière

- Code : revenir au commit `6f89f71` rétablit les anciens écrans ; aucune donnée n'est touchée.
- Modèles : recoller l'objet et le contenu sauvegardés (voir `supabase/templates/README.md`). La page E1 lit l'ancien
  et le nouveau format de lien.

## 9. Transmis à E2, E3 et E4

- **Contrat de lien** : demande avec retour vers `https://titan-app.fr/update-password` ; la page lit le format actuel
  (`#access_token…&type=recovery`) et le nouveau (`?token_hash=…&type=recovery`). L'application ouvre cette page dans
  le navigateur : aucun changement nécessaire côté mobile pour le lien.
- **E2 (Android) et E3 (iOS)** : aligner l'écran « Mot de passe oublié » de l'application (formulation neutre, délai de
  renvoi de 60 s, traitement du refus par minute, support) ; décider d'une langue de compte pour les e-mails.
- **E4** : rejouer la réception et la réinitialisation réelles sur le candidat final, avec Outlook et iCloud, après
  application des modèles.
- **Compte de recette** : `<recette>` existe toujours en production, étiqueté « E1 Audit Test ». Il sert à
  E2–E4 ; le propriétaire peut le supprimer.
