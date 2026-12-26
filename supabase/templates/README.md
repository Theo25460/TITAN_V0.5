# E-mails du compte TITAN (Supabase Auth)

Ces fichiers sont les e-mails que le service de connexion envoie : confirmation d'inscription, nouveau mot de passe,
changement d'adresse et les deux avis de sécurité. Ils sont construits par `tools/build-email-templates.mjs` à partir d'une
seule mise en page ; `manifest.json` donne l'objet de chaque e-mail et le champ de configuration correspondant.

**Rien n'est appliqué en production par ce dépôt.** Les modèles se collent dans le tableau de bord Supabase
(Authentication → Emails), par le propriétaire du projet.

## Ordre obligatoire

1. **Publier d'abord le site** qui contient la page `/update-password` de E1 (commit `5673e96` ou suivant). Le nouvel
   e-mail « mot de passe » pointe vers `https://titan-app.fr/update-password?token_hash=…&type=recovery` ; la page
   publiée avant E1 ne sait pas lire ce lien et dirait « lien expiré ».
2. Ensuite seulement, remplacer le modèle **Reset password**.
3. Le modèle **Confirm sign up** dépend aussi du site : son lien ouvre `https://titan-app.fr/onboarding?token_hash=…&type=email`,
   que seule la page de la mission R8 sait lire. Publier d'abord cette version, puis coller le modèle le même jour. Avant cela,
   garder l'ancien modèle : la page R8 lit aussi l'ancien lien.
4. Les trois autres modèles ne dépendent pas du site et peuvent être remplacés à tout moment.

## Appliquer un modèle (tableau de bord)

1. Authentication → Emails → ouvrir le modèle (colonne `dashboard` de `manifest.json`).
2. **Sauvegarde** : copier l'objet et le contenu actuels dans un fichier daté avant de toucher à quoi que ce soit.
   `before/recovery.html` et `before/password_changed_notification.html` sont reconstitués à partir des e-mails reçus le
   08/12/2026 ; la copie faite dans le tableau de bord reste la sauvegarde de référence.
3. Coller l'objet (`subject`) puis le contenu du fichier `.html`. Enregistrer.
4. Nom de l'expéditeur (Authentication → SMTP) : `TITAN` à la place de `TITAN OS`. L'adresse ne change pas.
5. Vérifier tout de suite avec une adresse à soi : demander un nouveau mot de passe sur https://titan-app.fr/login,
   recevoir l'e-mail, ouvrir le lien, changer le mot de passe, se reconnecter.

## Revenir en arrière

Recoller l'objet et le contenu sauvegardés à l'étape 2 (ou `before/recovery.html` avec l'objet `Reset Your Password`).
L'effet est immédiat : le prochain e-mail part avec l'ancien modèle. La page `/update-password` de E1 lit les deux formats
de lien, l'ancien comme le nouveau : aucun changement de code n'est nécessaire pour revenir en arrière.

## Variables utilisées

| Modèle | Variables | Lien du bouton |
|---|---|---|
| `confirmation` | `{{ .TokenHash }}` | `https://titan-app.fr/onboarding?token_hash={{ .TokenHash }}&type=email` |
| `recovery` | `{{ .TokenHash }}`, `{{ .Email }}` | `https://titan-app.fr/update-password?token_hash={{ .TokenHash }}&type=recovery` |
| `email_change` | `{{ .ConfirmationURL }}`, `{{ .NewEmail }}` | lien de vérification Supabase |
| `password_changed_notification` | `{{ .Email }}` | aucun bouton (avis) |
| `email_changed_notification` | `{{ .Email }}`, `{{ .OldEmail }}` | aucun bouton (avis) |

L'ancien lien de confirmation n'ouvrait le compte que dans le navigateur de l'inscription, jamais pour une inscription faite dans
l'application. Le nouveau marche sur tout appareil, après un toucher sur « Confirmer mon adresse ».

Le lien « mot de passe » ne passe plus par le lien de vérification direct : les messageries qui ouvrent les liens avant
leur lecteur (Outlook « Liens fiables », passerelles d'entreprise) consommaient ce lien à usage unique. La page
`/update-password` n'envoie le jeton au serveur qu'au moment où la personne touche « Continuer ».

## Modifier un modèle

Modifier `tools/build-email-templates.mjs`, puis :

```bash
node tools/build-email-templates.mjs
```

`tests/email-templates.test.mjs` refuse un fichier qui ne correspond plus au générateur, une variable inconnue, un lien
hors `titan-app.fr`, une image de suivi, un script, un contraste insuffisant ou un e-mail de plus de 100 Ko.
