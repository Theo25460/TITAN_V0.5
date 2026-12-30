# TITAN Shield — sauvegarde et protection des données de production

TITAN Shield sauvegarde chaque jour le projet Supabase de production (`oubmftfufwwzwpgvrcag`, région `eu-west-1`) dans un
compartiment Cloudflare R2 situé dans l'Union européenne. Il compare les comptes d'un jour à l'autre et alerte en cas de
disparition inexpliquée. Il prouve chaque mois que la restauration fonctionne. Il propose aussi une garde SQL contre les
suppressions massives.

Tout tourne dans GitHub Actions avec des scripts Bash et Node. Aucun service d'IA n'intervient, aucun jeton n'est consommé et
aucune intervention quotidienne n'est demandée.

> **État au 29/12/2026.** Les secrets obligatoires du §3 sont en place. La première sauvegarde automatique, partie de `main`, a réussi le 29/12/2026 : lancée à
> 9 h 42 UTC, finie en moins de 3 minutes. La copie a été restaurée et relue sans avertissement dans un Postgres jetable, puis chiffrée et envoyée chez
> Cloudflare, dans l'Union européenne. Aucune disparition de compte. **Deux choses restent à faire :** voir passer l'exercice de restauration, qui ouvre une archive
> avec la vraie clé (§2, « Chaque mois ») et n'a pas encore tourné sur GitHub ; et brancher la surveillance externe (§3.5) : son secret est absent, donc personne
> n'est prévenu si les sauvegardes s'arrêtent. La copie manuelle (§3.0) reste le secours si une sauvegarde échoue.
> La garde SQL (§6) est une migration **préparée**, non appliquée ; son application demande l'accord écrit du propriétaire.

## 1. Ce qui est protégé

| Donnée | Où elle est sauvegardée |
|---|---|
| Comptes Supabase Auth (`auth.users`, `auth.identities`, facteurs MFA, SSO/SAML) | `pg_dump` du schéma `auth` |
| Profils, XP, crédits, séances, succès, inventaire, aventure, abonnements et droits, facturation, clubs, coaching… | `pg_dump` de **tous** les schémas applicatifs (`public`, `private` et tout nouveau schéma non géré par Supabase) |
| Historique des migrations | `supabase_migrations` |
| Droits d'accès (fonctions, tables, règles RLS) | dans le `pg_dump`, et leur liste dans `meta.json` pour comparer après restauration |
| Tâches planifiées (`pg_cron`) | liste à part, `cron-jobs.json` : aucun `pg_dump` ne les contient |
| Métadonnées des fichiers et des buckets | schéma `storage` |
| Fichiers des utilisateurs (bucket public `avatars` ; buckets privés si la clé est fournie) | miroir incrémental, un objet chiffré par fichier |

Volontairement exclus :

- les jetons de session et de rafraîchissement, les jetons à usage unique, les défis MFA et le journal d'audit d'Auth. Ce sont
  des secrets ou des journaux, inutiles après une restauration : les membres se reconnectent ;
- les schémas gérés par Supabase (`extensions`, `realtime`, `vault`, `cron`, `net`…). Les tâches planifiées se remettent avec
  `restore.sh cron` (§5). Les secrets du Vault sont à ressaisir ;
- les copies faites à la main avant une version (`titan_backup_…`). `titan_backup_20261118` contient encore les données de comptes supprimés
  depuis : la sauvegarder les garderait en vie. Règle : une copie faite à la main vit 30 jours au plus et chaque suppression de compte y est
  rejouée. Celle-ci a dépassé ce délai ; la procédure est prête, non exécutée : `tools/db/copie-20261118/`.

## 2. Fonctionnement

### Chaque jour, à partir de 02 h 17 UTC

Workflow `.github/workflows/shield-backup.yml`, script `tools/shield/backup.sh`.

**L'heure réelle varie.** GitHub lance les tâches planifiées quand il a de la place. L'autre tâche quotidienne du dépôt, `audit-live`, est partie
5 à 11 heures après l'heure prévue 40 fois sur 53, du 05/11 au 28/12/2026. Certains jours, le retard a approché la journée, et un lancement sur 54 n'a pas
eu lieu. La première sauvegarde automatique est partie avec 7 h 25 de retard. Une sauvegarde absente le matin n'est donc pas forcément une panne :
regarder de nouveau le soir.

Les étapes :

0. **Configuration.** `tools/shield/ready.sh` regarde si les secrets existent. Sinon, le job s'arrête en vert.
1. **Lecture seule de la production.** Une lecture du catalogue (taille, schémas, droits, tâches planifiées) est faite dans une transaction `read only`
   (`tools/shield/prod-usage.sql`), puis un `pg_dump` (lui aussi en transaction en lecture seule). Aucune autre instruction
   n'est envoyée à la production.
2. **Preuve de restauration.** Le dump est restauré sur un Postgres 17.6 jetable du runner, à la version de la production. Toutes
   les vérifications lisent cette copie, jamais la production. Si une table ne se recharge pas, la sauvegarde est en échec. Si un droit
   d'accès diffère de la production, un ticket de vigilance le nomme.
3. **Compression et chiffrement avant tout transfert.** Le dump est compressé (format `custom`, niveau 9), puis emballé avec sa
   description (`meta.json` : nombres de lignes, empreintes, versions). L'ensemble est chiffré avec
   [age](https://age-encryption.org) pour une ou plusieurs **clés publiques**. GitHub ne détient jamais la clé privée de la
   sauvegarde quotidienne : un vol des secrets GitHub ne permet pas de lire les sauvegardes.
4. **Envoi vers R2 (UE).** L'archive est envoyée dans `backups/<type>/AAAA/MM/titan-<type>-<horodatage>.tar.age` sur le point
   d'accès `https://<ACCOUNT_ID>.eu.r2.cloudflarestorage.com`. Le script refuse tout autre point d'accès. La taille dans R2 est
   comparée à la taille envoyée, et l'empreinte SHA-256 est enregistrée dans les métadonnées de l'objet.
5. **Fichiers.** Seuls les fichiers nouveaux ou modifiés sont téléchargés puis chiffrés vers `files/<bucket>/<id>/<empreinte>.age`.
   Les clés ne contiennent aucun nom de fichier. Un manifeste par jour (`manifests/`) liste les fichiers de chaque sauvegarde.
6. **Comparaison des comptes** (§4) et contrôle des tables cœur et de l'XP.
7. **Conservation glissante de 30 jours** : archives et manifestes de plus de 30 jours retirés, en gardant toujours les 7 plus
   récents ; fichiers retirés quand plus aucun manifeste de moins de 30 jours ne les cite. Les règles R2 du §3 assurent la même
   chose côté Cloudflare, même si GitHub s'arrête.
8. **Quotas** (§7), puis résumé de l'exécution et alerte si besoin.
9. **Appel de la surveillance externe** (§3.5) après chaque succès. C'est son silence qui prévient quand plus rien ne tourne.

### Avant chaque migration de production

La sauvegarde de type `premigration` est déclenchée de trois façons :

- **automatiquement** dès qu'un fichier de `supabase/migrations/` ou d'un paquet `supabase/release-*` arrive sur `main`. Elle part au moment de
  la fusion : **elle ne protège pas d'un SQL collé à la main dans Supabase**, le même jour ou plus tard ;
- **à la main**, juste avant d'appliquer une migration. C'est celle qui compte :
  GitHub → Actions → *TITAN Shield — sauvegarde* → *Run workflow*, type `premigration`, motif « migration 2026… ». En ligne de
  commande :

  ```bash
  gh workflow run shield-backup.yml -f kind=premigration -f reason="migration 20261226060200"
  ```

- **par un autre workflow**, avec `uses: ./.github/workflows/shield-backup.yml` et `secrets: inherit`.

Si la version de schéma de production change sans sauvegarde `premigration` prise après la dernière sauvegarde quotidienne, la
sauvegarde suivante le signale (`MIGRATION_WITHOUT_BACKUP`).

### Chaque mois, le 9 à 03 h 41 UTC

Workflow `.github/workflows/shield-restore-drill.yml`, script `tools/shield/drill.sh`. L'exercice est fait dans un environnement
isolé : le job n'a **pas** l'adresse de la base de production.

**Lire le résultat :** l'étape « Restaurer et vérifier » est verte et son journal finit par « TITAN Shield : exercice de restauration réussi ». Si elle est
grise, la clé privée ou un autre secret du §3.4 manque : le job est vert, mais rien n'a été restauré.

1. Il vérifie que les outils refusent une restauration vers la production.
2. Il télécharge la dernière sauvegarde quotidienne, contrôle son empreinte et la déchiffre.
   Une archive de plus de 72 h est un échec : les sauvegardes ne tournent plus.
3. Il la restaure **entièrement** dans un Postgres jetable : chaque table doit retrouver exactement son nombre de lignes, et personne ne
   doit pouvoir faire plus qu'en production.
4. Il fait une **restauration sélective** d'un compte tiré au hasard, rejouée dans une base vide.
5. Il déchiffre un fichier du miroir.

## 3. Mise en place

### 3.0 Dès maintenant : la copie manuelle (30 minutes la première fois)

À faire chaque dimanche et avant toute migration, jusqu'à la mise en service du reste.

1. Installer les outils PostgreSQL (version 17 au minimum) et `age` sur l'ordinateur.
2. Supabase → **Connect** → **Session pooler** : relever l'hôte et l'utilisateur, port 5432.
3. Dans PowerShell, à la racine du dépôt (le mot de passe est demandé, il ne reste pas dans l'historique) :

   ```powershell
   $env:SUPABASE_DB_URL = 'postgresql://UTILISATEUR@HOTE_DU_POOLER:5432/postgres?sslmode=require'
   ./tools/supabase-backup.ps1
   ```

4. `age` demande une phrase de passe longue : la garder dans un gestionnaire de mots de passe.
5. Copier le fichier `backups/titan-….tar.age` à deux endroits, dont un hors de l'ordinateur. Il n'y a pas de copie lisible à effacer : le
   script s'en charge, même après une erreur.

Avec un PostgreSQL jetable sur l'ordinateur (§5), l'option `-VerifyUrl postgresql://postgres@127.0.0.1:55432/postgres` restaure la copie et
compare les droits. Cette copie ne contient ni les photos de profil, ni les réglages du tableau de bord.

### 3.1 Clés de chiffrement (sur votre ordinateur, une fois)

```bash
age-keygen -o titan-shield-principale.key
```

```bash
age-keygen -o titan-shield-secours.key
```

- Chaque commande affiche une clé publique `age1…`. Les deux vont dans `SHIELD_AGE_RECIPIENTS`, séparées par une espace.
- Les fichiers `.key` contiennent les clés **privées** (`AGE-SECRET-KEY-1…`). Rangez-les hors de GitHub : gestionnaire de mots de
  passe pour la principale, copie papier ou clé USB au coffre pour la secours. **Sans l'une d'elles, aucune sauvegarde n'est
  lisible.**
- Installer age : `brew install age`, `apt install age` ou `winget install FiloSottile.age`.

### 3.2 Cloudflare R2 (offre gratuite)

1. Tableau de bord Cloudflare → **R2 Object Storage**. Cloudflare peut demander un moyen de paiement pour activer R2, même en
   restant dans l'offre gratuite. Cette activation ne coûte rien tant que les quotas gratuits ne sont pas dépassés, et le §7
   surveille ces quotas. Ajoutez une **notification de facturation** (*Billing → Notifications*, seuil 1 $) pour être prévenu
   de toute facturation.
2. **Create bucket**, avec ces réglages :
   - nom : `titan-shield-backups` ;
   - **Location → Specify jurisdiction → European Union (EU)**. Ce choix ne peut **pas** être modifié après la création ;
   - **Default storage class : Standard**. Pas *Infrequent Access* : cette classe n'a pas d'offre gratuite et facture la
     lecture.
3. Dans le compartiment → **Settings** :
   - **Public access** : laisser **désactivé**. Pas de `r2.dev`, pas de domaine personnalisé.
   - **Object lifecycle rules** : ajouter trois règles.

     | Préfixe | Action |
     |---|---|
     | `backups/` | *Delete uploaded objects after* **31 days** |
     | `manifests/` | *Delete uploaded objects after* **31 days** |
     | *(tout le compartiment)* | *Abort incomplete multipart uploads after* **1 day** |

   - **Bucket lock rules** : ajouter la règle *Retention* sur le préfixe `backups/`, **30 days**. Pendant 30 jours, personne ne
     peut supprimer ni écraser une archive, même avec la clé d'API. Cela protège contre une erreur ou un vol de la clé GitHub.
4. **R2 → Manage R2 API Tokens → Create API token** :
   - nom : `titan-shield-github` ;
   - permission : **Object Read & Write** ;
   - **Specify bucket(s)** : uniquement `titan-shield-backups` ;
   - durée : 1 an (à renouveler, §10).

   Notez l'**Access Key ID**, la **Secret Access Key** et l'**Account ID** affiché sur la page R2. Le point d'accès affiché doit
   se terminer par `.eu.r2.cloudflarestorage.com`.
5. Facultatif, mais recommandé pour l'exercice mensuel : un second jeton **Object Read only** sur le même compartiment (§3.4).

### 3.3 Supabase : rôle de sauvegarde en lecture seule

Dans *SQL Editor*, exécuter le script ci-dessous en remplaçant le mot de passe. Générez-le avec `openssl rand -base64 32` et
retirez les caractères `/`, `+` et `=`.

```sql
create role titan_shield with login password '<MOT_DE_PASSE_LONG_ALEATOIRE>' bypassrls;
grant pg_read_all_data to titan_shield;                       -- lit toutes les tables, n'en modifie aucune
alter role titan_shield set default_transaction_read_only = on;
alter role titan_shield set statement_timeout = '20min';
```

C'est la configuration que Supabase documente pour `pg_dump` avec un rôle dédié. `bypassrls` évite qu'une sauvegarde silencieusement
incomplète soit prise sous RLS. Si une commande est refusée, utilisez le mot de passe du rôle `postgres` : les scripts
n'envoient de toute façon que des lectures en transaction `read only`.

Récupérer la chaîne de connexion : bouton **Connect** → **Session pooler**. Ce pooler est en IPv4, ce que demandent les runners
GitHub ; la connexion directe `db.*.supabase.co` est en IPv6 seulement. Remplacer l'utilisateur `postgres.oubmftfufwwzwpgvrcag`
par `titan_shield.oubmftfufwwzwpgvrcag` et ajouter `?sslmode=require` :

```
postgresql://titan_shield.oubmftfufwwzwpgvrcag:<MOT_DE_PASSE>@aws-0-eu-west-1.pooler.supabase.com:5432/postgres?sslmode=require
```

Copiez l'hôte exact (`aws-0-…` ou `aws-1-…`) depuis le tableau de bord. Gardez le **port 5432** (mode session) : le port 6543
(mode transaction) ne convient pas à `pg_dump`.

### 3.4 Secrets GitHub

Dans le dépôt : **Settings → Secrets and variables → Actions → New repository secret**.

| Secret | Valeur | Obligatoire |
|---|---|---|
| `SHIELD_DB_URL` | chaîne du Session pooler du §3.3 | oui |
| `SHIELD_AGE_RECIPIENTS` | les deux clés publiques `age1…`, séparées par une espace | oui |
| `SHIELD_ID_HMAC_KEY` | `openssl rand -hex 32` (64 caractères ; ne plus jamais la changer, sinon la comparaison suivante repart de zéro) | oui |
| `R2_ACCOUNT_ID` | Account ID Cloudflare | oui |
| `R2_ACCESS_KEY_ID` | Access Key ID du jeton `titan-shield-github` | oui |
| `R2_SECRET_ACCESS_KEY` | Secret Access Key du même jeton | oui |
| `R2_BUCKET` | `titan-shield-backups` | oui |
| `SHIELD_SUPABASE_SERVICE_ROLE_KEY` | clé `service_role`, **seulement** si des buckets privés existent. Le bucket `avatars`, public, n'en a pas besoin | non |
| `SHIELD_ALERT_WEBHOOK` | URL de webhook Discord ou Slack, pour recevoir aussi les alertes en privé | non |
| `SHIELD_HEARTBEAT_URL` | adresse d'appel de la surveillance externe (§3.5) | non, mais sans elle personne ne prévient si les sauvegardes s'arrêtent |

Créer ensuite l'environnement de l'exercice de restauration : **Settings → Environments → New environment**
`titan-shield-restore`.

- **Deployment branches and tags** : *Selected branches* → `main`.
- **Environment secrets** : `SHIELD_AGE_IDENTITY` = le contenu complet du fichier `titan-shield-principale.key` (ou d'une troisième
  clé dédiée à l'exercice, à ajouter alors dans `SHIELD_AGE_RECIPIENTS`).
- Facultatif : `R2_ACCESS_KEY_ID` et `R2_SECRET_ACCESS_KEY` du jeton *lecture seule*. Les secrets d'environnement remplacent ceux
  du dépôt, et l'exercice ne peut alors rien modifier dans R2.

Si vous préférez qu'aucune clé privée ne soit jamais dans GitHub, ne créez pas `SHIELD_AGE_IDENTITY` : l'exercice mensuel
s'arrêtera sans rien faire (un simple avertissement), et vous le lancerez vous-même chaque mois sur votre ordinateur (§5).

Variables facultatives (**Variables → Actions**) :

- `SHIELD_EXCLUDE_TABLE_DATA` : tables dont on ne garde que la structure, par exemple `public.analytics_events`, si les quotas
  l'imposent ;
- `SHIELD_MAX_UNREGISTERED_DELETIONS` : seuil quotidien de disparitions tant que la garde du §6 n'est pas appliquée (3 par
  défaut).

### 3.5 Surveillance externe : être prévenu d'une sauvegarde qui manque

Une sauvegarde qui ne part plus ne peut pas le signaler, et GitHub arrête les tâches planifiées après 60 jours sans activité sur le dépôt.
Créer un contrôle dans un service gratuit de type « heartbeat » (healthchecks.io, par exemple) : période **1 jour**, délai de grâce **12 heures**,
e-mail du propriétaire. Copier l'adresse d'appel dans le secret `SHIELD_HEARTBEAT_URL`. Elle est appelée après chaque succès, sans aucune donnée.
Sans appel pendant 36 heures, le service envoie un e-mail. Un délai plus court donnerait de fausses alertes : `audit-live`, qui n'est pas
en panne, a laissé jusqu'à 32,4 heures entre deux passages.

Essai à faire une fois : régler une période de 5 minutes, attendre l'e-mail, puis remettre 1 jour.

### 3.6 Premier lancement

Actions → *TITAN Shield — sauvegarde* → *Run workflow*, type `manual`. La première exécution sert de référence : il n'y a encore
rien à comparer. Lancez ensuite *TITAN Shield — exercice de restauration* une fois, à la main.

Abonnez-vous aux tickets du dépôt (*Watch → Custom → Issues*) pour recevoir les alertes par e-mail.

## 4. Détection des disparitions de comptes

- Les identifiants des comptes ne quittent jamais le runner. Chaque identifiant devient
  `HMAC-SHA256(SHIELD_ID_HMAC_KEY, sha256(id))` et la liste est stockée dans R2 (`state/ids.hmac`). Sans la clé, cette liste est
  inexploitable.
- Chaque jour, la liste est comparée à celle de la veille. Une disparition est **expliquée** si le registre des effacements (§6)
  l'attribue à :
  - la suppression par le membre lui-même (`delete_own_account()`, demande RGPD dans l'application) ;
  - Supabase Auth (tableau de bord « Delete user » ou `auth.admin.deleteUser`) ;
  - une suppression SQL accompagnée d'un motif déclaré.
- Toute autre disparition déclenche l'alerte **`ACCOUNTS_VANISHED`**. Tant que la garde n'est pas appliquée, le registre
  n'existe pas : jusqu'à 3 disparitions par jour sont alors tolérées et l'alerte se déclenche au-delà.
- Alertes complémentaires :
  - `TABLE_DROP` : une table cœur perd plus de 10 % de ses lignes ;
  - `XP_DROP` : la somme d'XP baisse de plus de 5 % ;
  - `BACKUP_GAP` : plus de 30 h entre deux sauvegardes. Un simple retard de GitHub peut suffire (2 écarts sur 52 pour `audit-live`) : lire les heures des
    deux dernières sauvegardes avant de chercher une panne ;
  - `MIGRATION_WITHOUT_BACKUP` : voir §2.

### Alertes

En cas d'échec de sauvegarde ou d'alerte, le workflow :

- ouvre un ticket GitHub étiqueté `titan-shield`, ou le complète s'il est déjà ouvert ;
- appelle le webhook privé s'il est configuré ;
- se termine en échec, et GitHub envoie un e-mail.

Un point de vigilance (quota, sauvegarde manquée) ouvre un ticket sans faire échouer le job.

**Le dépôt est public** : journaux, résumés et tickets ne contiennent ni identifiant, ni adresse, ni pseudonyme, ni nombre total
de membres. Ils ne donnent que des écarts (« 1 compte disparu »), des codes et des pourcentages de quota. Le détail chiffré
complet est dans `meta.json`, à l'intérieur de l'archive.

## 5. Restaurer

`tools/shield/restore.sh` écrit **uniquement dans une base jetable**. Il refuse toute cible qui désigne le projet de
production, et toute base hébergée chez Supabase sauf si `SHIELD_ALLOW_SUPABASE_TARGET` nomme un autre projet (projet de
secours). **Aucune restauration n'est jamais appliquée automatiquement en production.**

Prérequis sur votre ordinateur : `age`, client PostgreSQL 17 (`pg_restore`, `psql`), Node 22+, AWS CLI, Docker. Les variables
`R2_*` sont celles du §3.4, de préférence avec le jeton en lecture seule. Les fichiers produits contiennent des **données
personnelles** : gardez-les sur un disque chiffré et effacez-les après usage.

Préparer une base jetable et les variables :

```bash
docker run -d --name titan-scratch -e POSTGRES_HOST_AUTH_METHOD=trust -p 127.0.0.1:55432:5432 postgres:17.6-bookworm
```

```bash
export SHIELD_AGE_IDENTITY_FILE=~/coffre/titan-shield-principale.key
```

```bash
export SCRATCH=postgresql://postgres@127.0.0.1:55432/postgres
```

Lister les sauvegardes, puis en récupérer une (`latest-daily`, `latest`, ou la clé exacte) :

```bash
bash tools/shield/restore.sh list
```

```bash
bash tools/shield/restore.sh fetch latest-daily ./restauration
```

Restauration complète dans la base jetable, avec contrôle du nombre de lignes de chaque table :

```bash
bash tools/shield/restore.sh load ./restauration "$SCRATCH"
```

La commande compare aussi les droits d'accès à ceux de la production au moment de la sauvegarde. Elle échoue si la copie est **plus ouverte** :
ne jamais restaurer avec `--no-acl` ou `--no-privileges`, PostgreSQL laisserait alors un visiteur exécuter toutes les fonctions.

Tâches planifiées : écrire le script qui les remet, le relire, puis l'exécuter à la main sur le projet restauré.

```bash
bash tools/shield/restore.sh cron ./restauration > taches.sql
```

Restauration sélective d'un compte. Le script SQL produit est **à relire** et remet le compte et toutes les lignes supprimées avec
lui :

```bash
bash tools/shield/restore.sh export-user "$SCRATCH" <uuid-du-compte> ./compte.sql missing
```

- Mode `missing` : ajoute seulement les lignes absentes.
- Mode `overwrite` : remet aussi les valeurs de la sauvegarde sur les lignes existantes, pour annuler par exemple une XP remise
  à zéro.
- Le script **refuse un compte présent dans le registre des effacements** (`SHIELD_RGPD_ERASED`) : un membre qui a demandé
  l'effacement n'est jamais restauré. Sans registre, il exige qu'on ait vérifié à la main :
  `set titan.shield_rgpd_checked = on`.
- Son application en production est une décision du propriétaire, prise ticket par ticket :
  `psql "<url>" --single-transaction -f compte.sql`.

Fichiers d'un compte, déchiffrés depuis le miroir, à renvoyer à la main dans Storage :

```bash
bash tools/shield/restore.sh export-user-files "$SCRATCH" <uuid> ./fichiers
```

Pour une seule table, restaurez dans la base jetable puis copiez les lignes voulues :
`pg_restore --data-only -t <table> -d "$SCRATCH" ./restauration/db.dump`.

**Perte totale du projet.** Créer un nouveau projet Supabase (gratuit, région UE) et restaurer avec
`SHIELD_ALLOW_SUPABASE_TARGET=<ref du nouveau projet>`. Réappliquer ensuite les effacements RGPD intervenus après la date de la
sauvegarde : le registre de la sauvegarde la plus récente les donne. Recréer les secrets du Vault et les réglages Auth, puis
faire pointer l'application vers le nouveau projet. Ce sont des décisions de mise en production.

## 6. Garde contre les opérations destructrices (migration préparée)

Fichier : `supabase/migrations/20261226060200_shield_guard.sql`, paquet `supabase/release-v2-12/`. **Non appliqué.** Test :
`sql/tests/300_shield_guard.sql`, rejoué par `pnpm run test:db`.

Ce qu'il ajoute, sans lire ni modifier aucune ligne existante :

- **Registre des effacements** `private.titan_shield_erasures`. Chaque suppression d'un compte y laisse l'**empreinte SHA-256**
  de son identifiant (jamais l'identifiant ni l'e-mail), la date et le chemin : `self`, `auth_admin`, `declared` ou `unmarked`.
  Les lignes sont purgées après 45 jours, au fil de l'eau et par `pg_cron`. Le registre n'est lisible par aucun rôle de l'API.
- **Refus d'un `DELETE` qui touche plus de 3 comptes en une instruction** sur les tables cœur : `auth.users`, `profiles`,
  `training_logs`, `activities`, `user_achievements`, `inventory`, `adventure_profiles`, `titan_entitlements`. Message :
  `SHIELD_BULK_DELETE`.
- **Refus de `TRUNCATE`** de ces tables (`SHIELD_TRUNCATE`).
- **Refus de `DROP`** de ces tables ou des schémas `public`, `private` et `auth` (`SHIELD_DROP`), là où le rôle peut créer un
  déclencheur d'événement.

**Compatible RGPD.** Un effacement concerne toujours un seul compte : `delete_own_account()`, la suppression depuis Supabase Auth,
les cascades et la purge de rétention passent sans changement. La purge hebdomadaire des inscriptions abandonnées et des comptes inactifs
(`delete_inactive_users()`), qui retire plusieurs comptes à la fois, se déclare elle-même. Le banc local le prouve : avec la garde installée, tous
les tests SQL passent, dont celui qui vérifie qu'un effacement ne laisse **aucune** référence au compte.

**Opération massive voulue** (lot d'effacements RGPD, migration qui supprime une table) : la déclarer dans la même transaction.

```sql
begin;
select set_config('titan.shield_allow', 'on', true);
select set_config('titan.erasure_reason', 'RGPD demandes #41 à #45 du 12/12/2026', true);
delete from auth.users where id in (…);
commit;
```

Pour une suppression SQL d'**un seul** compte (support), indiquer seulement `titan.erasure_reason`. Sinon, la sauvegarde du
lendemain la signale comme inexpliquée.

**Application** (après accord écrit) :

1. lancer une sauvegarde `premigration` ;
2. appliquer le paquet `supabase/release-v2-12/` dans l'ordre de son `README.md` ;
3. vérifier : `select tgname from pg_trigger where tgname like 'titan_shield%'` et
   `select evtname from pg_event_trigger`.

Retour arrière (accord écrit aussi) : `tools/db/rollback/v2-12.sql`, après avoir retiré `v2-27`, `v2-23` et `v2-18` s'ils sont appliqués.

## 7. Quotas et coûts

Chaque sauvegarde publie la part consommée de chaque offre gratuite et ouvre un ticket de vigilance au-delà du seuil.

| Poste | Offre gratuite | Seuil d'alerte | Ordre de grandeur actuel |
|---|---|---|---|
| Base Supabase | 500 Mo | 80 % | — |
| Fichiers Supabase | 1 Go | 80 % | — |
| Sortie Supabase (*egress*) due à Shield : un `pg_dump` complet par jour + fichiers nouveaux | 5 Go/mois, partagés avec l'application | **40 %** | ≈ taille des données × 31 |
| Stockage R2 | 10 Go-mois | 80 % | ≈ 30 archives compressées + fichiers |
| Écritures R2 (classe A) | 1 million/mois | 80 % | quelques centaines/mois |
| Lectures R2 (classe B), sortie R2 | 10 millions/mois, sortie gratuite | — | négligeable |
| GitHub Actions | gratuit et illimité pour un dépôt public | — | ≈ 5 min/jour |

- Si la sortie Supabase approche le seuil, exclure les tables volumineuses et reconstructibles avec
  `SHIELD_EXCLUDE_TABLE_DATA` (par exemple `public.analytics_events`), ou espacer la sauvegarde.
- La classe *Infrequent Access* de R2 n'est jamais utilisée.
- Aucune offre payante n'est nécessaire.

## 8. Réagir à une alerte

| Code | Que faire |
|---|---|
| échec de sauvegarde | Lire l'étape en erreur dans l'exécution. Causes probables : mot de passe changé, jeton R2 expiré, projet Supabase en pause (offre gratuite après 7 jours sans activité), panne passagère. Relancer à la main. |
| `ACCOUNTS_VANISHED`, `TABLE_DROP`, `XP_DROP` | Ne rien supprimer ni restaurer en production à chaud. Récupérer la sauvegarde **d'avant** l'incident (`restore.sh list`), la restaurer dans une base jetable, comparer, préparer `export-user` pour les comptes touchés, puis décider. Les archives sont verrouillées 30 jours. |
| `MIGRATION_WITHOUT_BACKUP` | Vérifier que la migration appliquée était prévue. La sauvegarde du jour sert de nouveau point de départ. |
| `BACKUP_GAP`, ou e-mail de la surveillance externe | Vérifier que le workflow planifié est actif (Actions → *Enable workflow*), puis le lancer à la main, type `daily`. |
| droits d'accès différents | Lire la liste dans l'étape 2 de l'exécution. Une migration appliquée pendant la sauvegarde l'explique ; sinon, traiter comme un échec. |
| `QUOTA` | Voir §7. |
| échec de l'exercice de restauration | Prioritaire : une sauvegarde qui ne se restaure pas ne protège rien. Relancer l'exercice à la main et lire l'étape en erreur. |

Fermez le ticket une fois le point traité. Une nouvelle alerte du même type rouvre un ticket.

## 9. Ce qui a été vérifié

Tout a été vérifié en local, sans production ni Cloudflare.

- `node --test tests/shield.test.mjs` (inclus dans `pnpm test`) : logique de décision, conservation, ramasse-miettes des
  fichiers, quotas, refus des cibles de production, contrats des deux workflows.
- `pnpm run test:db` : garde appliquée à la suite de toutes les migrations, ses tests, puis tous les tests SQL.
- `bash tools/shield/test-shield.sh` : banc de bout en bout. Il utilise une fausse production (structure de production +
  migrations + garde, 60 membres synthétiques), un émulateur S3 local et une API Storage locale. Il rejoue les vrais scripts :
  1. référence ;
  2. effacement RGPD sans alerte ;
  3. suppression SQL silencieuse : alerte ;
  4. suppression massive refusée ;
  5. sauvegarde `premigration` ;
  6. migration sans sauvegarde signalée ;
  7. exercice de restauration complet ;
  8. refus de la production ;
  9. refus de restaurer un compte effacé.

  Il prouve aussi que la copie des comptes supprimés est exclue, que les droits et les lignes sont identiques après restauration (archive de
  Shield et archive du script manuel), que les tâches planifiées sont gardées et qu'une restauration sans droits est refusée.

  Il vérifie enfin qu'aucun identifiant, e-mail, pseudonyme ou secret n'apparaît dans les journaux. Outils requis : client
  PostgreSQL, `age`, AWS CLI, `moto_server`, PowerShell 7.

Ce qui reste à valider sur la vraie plateforme, à la première exécution :

- l'accès en lecture du rôle `titan_shield` au schéma `auth` ;
- le temps du `pg_dump` ;
- les objets propres à Supabase non recréés sur la copie de vérification. Ils apparaissent en avertissement, sans effet sur les
  données.

## 10. Entretien

- **Renouveler** le jeton R2 avant son expiration (1 an) et le mot de passe `titan_shield` si besoin, puis mettre à jour les
  secrets.
- **Ne jamais changer** `SHIELD_ID_HMAC_KEY`. En cas de besoin, le changer donne une nouvelle référence sans comparaison.
- **Clés age** : en ajouter une nouvelle dans `SHIELD_AGE_RECIPIENTS` avant d'en retirer une. Gardez une clé privée tant
  qu'une archive de moins de 30 jours a été chiffrée pour elle.
- **Planification GitHub** : dans un dépôt public, GitHub désactive les workflows planifiés après 60 jours sans activité sur le
  dépôt. L'alerte `BACKUP_GAP` ne peut pas le signaler, puisqu'aucune sauvegarde ne tourne plus : c'est le rôle de la surveillance externe
  (§3.5). Réactiver alors le workflow.
- **Politique de confidentialité** : mentionner que des sauvegardes chiffrées, hébergées dans l'UE, sont conservées 30 jours, et
  qu'un compte effacé disparaît des sauvegardes au plus tard 30 jours après sa suppression.
