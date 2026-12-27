# Plan de rotation des secrets (SEC08)

Document de préparation écrit le 19/10/2026. **Aucune rotation n'a été faite, aucune valeur n'a été lue ni affichée** : cet état se vérifie avec `node tools/scan-git-history.mjs` (historique complet, échoue fermé sur un clone superficiel, un objet manquant ou un fichier texte de plus de 5 Mo) et `pnpm run release-check` (arbre et `dist/`). Les valeurs vivent dans les gestionnaires de secrets (Netlify, GitHub Actions, Supabase, Paddle, Resend), jamais dans le dépôt.

## 1. État de l'exposition (pourquoi il n'y a pas de rotation urgente)

- Arbre courant, `dist/` : aucune valeur secrète (contrôle de publication, SEC07).
- **Historique git** (1727 contenus de fichiers texte distincts, tous chemins et toutes branches, 19/10/2026) : aucun secret serveur ; les seules occurrences sont des valeurs factices citées par `tests/` (outil `tools/scan-git-history.mjs`, 0 échec).
- Le dépôt publie volontairement la clé **anon** Supabase (`js/config.js`) : c'est une clé publique protégée par les politiques RLS, pas un secret. Ne pas la faire tourner pour cette seule raison.
- Limites de ces garanties : l'outil cherche des formes connues, ne voit pas ce qui a pu être copié hors du dépôt (messages, captures, journaux de build, historique d'un ancien dépôt), et ne lit pas les variables Netlify ni les secrets GitHub.

**Déclencheurs de rotation immédiate** : `history-scan` ou `release-check` signale une valeur ; une clé apparaît dans un message, un ticket, un journal ou une capture ; départ d'une personne ayant eu accès aux gestionnaires ; alerte du fournisseur. Sinon : rotation planifiée (§4).

## 2. Inventaire

| Secret | Où il vit | Sert à | Si compromis | Rotation |
|---|---|---|---|---|
| `SUPABASE_SECRET_KEY` (le webhook accepte encore l'ancien nom `SUPABASE_SERVICE_ROLE_KEY`, pas l'assistance) | Netlify (fonctions) | écrire côté serveur en contournant la RLS (webhook de paiement, assistance) | **critique** : lecture/écriture de toutes les données | Créer une nouvelle clé secrète dans Supabase, la poser dans `SUPABASE_SECRET_KEY` sur Netlify (l'assistance ne lit que ce nom, et a aussi besoin de `SUPABASE_PUBLISHABLE_KEY`), supprimer l'ancien nom s'il existe, redéployer, vérifier, **puis** révoquer l'ancienne. Ordre exact et limite de la révocation : §3 bis |
| `PADDLE_WEBHOOK_SECRET` | Netlify | vérifier la signature des webhooks de paiement | faux événements « payé » acceptés (TITAN+ offert) | Générer un nouveau secret de destination de notification chez Paddle, poser dans Netlify, redéployer |
| `GARMIN_CLIENT_SECRET`, `GARMIN_PUSH_TOKEN`, `GARMIN_STATE_KEY`, `GARMIN_TOKEN_KEY` (V1.1, désactivés tant que `GARMIN_ENABLED` n'est pas `true`) | Netlify (fonctions) | OAuth 2.0 PKCE avec Garmin, réception des activités, scellé de l'état de liaison | usurpation de l'application chez Garmin ; fausses activités injectées (le jeton de push) ; liaisons forgées (la clé d'état) ; jetons Garmin des joueurs lisibles par qui aurait aussi la base (la clé de scellé) | Nouveau secret chez Garmin (client), nouveau jeton à déclarer chez Garmin et dans Netlify (push), nouvelle clé dans Netlify (état : seules les liaisons en cours dans les dix minutes échouent ; scellé des jetons : les joueurs doivent relier Garmin de nouveau), redéployer. **Le secret Garmin communiqué le 28/10/2026 peut être considéré comme exposé** : le propriétaire a décidé de ne pas exiger sa régénération dans ce chantier, l'avertissement reste, le secret ne vit que dans Netlify (docs/GARMIN.md) |
| `RESEND_API_KEY` | Netlify | envoi des e-mails d'assistance | envoi de mails au nom de Titan | Nouvelle clé chez Resend, poser dans Netlify, redéployer, révoquer l'ancienne |
| `ROUTING_API_KEY` (V1.7.7, **non posée : aucun compte fournisseur n'existe** ; la fonction `route-plan` répond `ROUTING_NOT_CONFIGURED` sans elle) | Netlify (fonctions) | appeler le fournisseur de calcul d'itinéraire choisi par `ROUTING_PROVIDER` (openrouteservice ou GraphHopper) ; envoyée dans l'en-tête `Authorization` (openrouteservice) ou dans l'adresse de l'appel (GraphHopper), jamais renvoyée, jamais journalisée | quota du compte fournisseur consommé par un tiers (calculs refusés aux sportifs : `QUOTA_EXCEEDED`) ; facture si un plan payant est souscrit ; aucune donnée TITAN exposée | Nouvelle clé dans le tableau de bord du fournisseur, la poser dans Netlify, redéployer, révoquer l'ancienne |
| `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD` | GitHub, environnement `play-upload` (docs/GITHUB_PROTECTIONS.md) | signer l'application Android | publication d'une application usurpée | **Ne se fait pas librement** : la clé de signature se remplace par la procédure Play Console (clé d'envoi / Play App Signing). À décider avec Q-001 |
| Mot de passe base / `SUPABASE_DB_URL` | poste local de la personne qui sauvegarde | `tools/supabase-backup.ps1` | accès SQL direct | Réinitialiser le mot de passe de la base dans Supabase, mettre à jour le poste |
| TITAN Shield, **non posés au 26/12/2026** : `SHIELD_DB_URL` (rôle de lecture seule), `SHIELD_ID_HMAC_KEY`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `SHIELD_HEARTBEAT_URL`, `SHIELD_ALERT_WEBHOOK` ; `SHIELD_AGE_IDENTITY` dans l'environnement `titan-shield-restore` | GitHub (Actions) | sauvegarde quotidienne chiffrée et exercice de restauration (docs/TITAN_SHIELD.md §3.4) | `SHIELD_DB_URL` : lecture de toute la base ; clé R2 : les archives restent illisibles et verrouillées 30 jours ; `SHIELD_AGE_IDENTITY` avec la clé R2 : lecture des sauvegardes | docs/TITAN_SHIELD.md §10 ; ne jamais changer `SHIELD_ID_HMAC_KEY` sans raison (la comparaison des comptes repart de zéro) |
| Secret JWT du projet Supabase | Supabase | signe toutes les sessions et les clés historiques anon/service | toutes les clés et sessions forgeables | **Dernier recours** : change aussi la clé anon publique (`js/config.js`) et déconnecte tous les joueurs |
| Accès de déploiement Netlify | aucun jeton stocké dans le dépôt : `deploy-netlify.yml` reçoit un lien signé de courte durée à chaque lancement, l'identifiant de site n'est pas secret | déployer le site | publication d'un site piégé | Rien à faire tourner dans le dépôt ; révoquer les accès humains ou le connecteur côté Netlify |
| Non secrets (à ne pas faire tourner) | `SUPABASE_URL`, clé anon / `SUPABASE_PUBLISHABLE_KEY`, `TITAN_SUPPORT_FROM`, `TITAN_SUPPORT_ENABLED`, `PADDLE_ELITE_*_IDS`, `ROUTING_PROVIDER`, `ROUTING_BASE_URL`, `POI_OVERPASS_URL` (V1.7.7 : nom du fournisseur et adresses https, sans identifiant ; une adresse contenant un identifiant ou un mot de passe est refusée par les fonctions) | configuration | — | — |

## 2 bis. Qui lit quoi (relevé dans le code le 25/12/2026)

Une fonction Netlify `functions/<nom>.mjs` ne lit que les noms de sa ligne. Un secret absent de ce tableau n'est lu par aucun fichier du dépôt.

| Secret | Lu par | Contrôle après changement |
|---|---|---|
| `SUPABASE_SECRET_KEY` | `assistance`, `play-billing`, `play-notifications`, `play-reconcile`, `apple-api` (achats, notifications et rapprochement Apple), `admob-ssv`, `garmin`, `webhook`, `avis-envoi` | envoyer une demande d'aide ; journal de `play-reconcile` sans erreur au passage suivant ; synchronisation Garmin d'un compte de recette |
| `SUPABASE_SERVICE_ROLE_KEY` | `webhook` seulement, et seulement si `SUPABASE_SECRET_KEY` est absente | aucun : la variable peut être supprimée dès que `SUPABASE_SECRET_KEY` est posée |
| `PADDLE_WEBHOOK_SECRET` | `webhook` | §3, étape 4 |
| `EXPO_ACCESS_TOKEN` (facultatif, N8) | `avis-envoi`, seulement si la protection renforcée des notifications est allumée dans le projet Expo | journal de `avis-envoi` sans erreur au passage suivant |
| `PLAY_SERVICE_ACCOUNT_JSON` | `play-billing`, `play-notifications`, `play-reconcile` ; sur GitHub, `probe-prod.yml` teste sa présence sans la lire | restauration d'achat sur un compte testeur, journal de `play-reconcile` |
| `PLAY_RTDN_TOKEN` (facultatif, si l'authentification Pub/Sub n'est pas utilisée) | `play-notifications` | notification de test depuis Play Console |
| `APPLE_IAP_PRIVATE_KEY` (avec `APPLE_IAP_KEY_ID` et `APPLE_IAP_ISSUER_ID`) | `apple-api` | notification de test App Store Connect |
| `GARMIN_CLIENT_SECRET`, `GARMIN_PUSH_TOKEN`, `GARMIN_DAILIES_PUSH_TOKEN`, `GARMIN_STATE_KEY`, `GARMIN_TOKEN_KEY` | `garmin` | lier un compte de recette, recevoir une activité |
| `RESEND_API_KEY` | `assistance` | l'e-mail d'une demande d'aide arrive |
| `ROUTING_API_KEY` | `route-plan` | un calcul d'itinéraire répond |
| `SUPABASE_DB_URL` | `tools/supabase-backup.ps1`, sur le poste qui sauvegarde | une sauvegarde se termine |
| `SHIELD_*`, `R2_*` | `shield-backup.yml` et `shield-restore-drill.yml` ; sans eux, les deux s'arrêtent sans erreur | lancer *TITAN Shield — sauvegarde*, type `manual`, puis l'exercice de restauration |
| `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD` | travail `publish` de `android-native.yml` | build signé lancé depuis `main` |
| `IOS_DIST_P12_BASE64`, `IOS_DIST_P12_PASSWORD`, `IOS_PROFILE_BASE64`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8_BASE64` | `ios-testflight.yml`, environnement `testflight` | envoi TestFlight |
| `NETLIFY_DATABASE_URL`, `NETLIFY_DATABASE_URL_UNPOOLED`, `LEMONSQUEEZY_WEBHOOK_SECRET` | **aucun fichier du dépôt** (services abandonnés) | aucun : supprimer la variable et fermer l'accès chez le fournisseur |

Relever de nouveau : `grep -rnoE "env\('[A-Z_]+'\)|getEnv\('[A-Z_]+'\)" functions/` et `grep -rnoE "secrets\.[A-Z0-9_]+" .github/workflows/`.

## 3. Procédure type (sans coupure)

1. **Prévenir** et choisir une fenêtre calme. Garder l'ancienne valeur active jusqu'à la fin de l'étape 5.
2. Créer la nouvelle valeur chez le fournisseur (ne pas supprimer l'ancienne).
3. La poser dans le gestionnaire (Netlify : variables d'environnement du site ; GitHub : secrets de l'environnement `play-upload` ou `testflight`). Jamais dans un fichier du dépôt, un message ou une capture.
4. Redéployer la fonction concernée et vérifier :
   - webhook : un événement de test Paddle est accepté, un événement à signature fausse est refusé. Un événement de bac à sable ne valide que le secret du bac à sable : confirmer le secret de production par un événement réel observé dans les journaux (le webhook accepte plusieurs signatures, ce qui permet de garder l'ancien secret actif pendant le délai de grâce de Paddle) ;
   - assistance : une demande de test arrive, l'état « indisponible » n'apparaît pas ;
   - serveur Supabase : un achat de test et la lecture admin répondent.
5. **Révoquer l'ancienne valeur** chez le fournisseur, puis refaire la vérification pour confirmer qu'aucun service n'utilisait encore l'ancienne.
6. Relancer `node tools/scan-git-history.mjs` et `pnpm run release-check` ; noter la date de rotation (sans valeur) dans le cahier.

Cas de compromission avérée : faire 2 → 5 **d'abord**, enquêter ensuite ; consulter les journaux du fournisseur pour la période d'exposition ; si la clé de rôle serveur est en cause, examiner le journal d'économie (`titan_economy_journal_v1`) et la file de modération pour les écritures anormales.

## 3 bis. Ordre conseillé pour une rotation complète

Chaque ligne se vérifie avant de passer à la suivante. Les gestes sont ceux du propriétaire.

1. **Variables sans usage** (`NETLIFY_DATABASE_URL`, `NETLIFY_DATABASE_URL_UNPOOLED`, `LEMONSQUEEZY_WEBHOOK_SECRET`) : fermer l'accès chez le fournisseur (base Neon, webhook
   Lemon Squeezy), puis supprimer la variable dans Netlify. Aucune coupure possible.
2. **Clé serveur Supabase** : Settings › API Keys › *Create new API keys*. Poser la nouvelle clé `sb_secret_…` dans `SUPABASE_SECRET_KEY` (Netlify, marquée secrète, contexte
   production, portée Functions si elle est acceptée), republier, faire les contrôles du §2 bis, puis supprimer `SUPABASE_SERVICE_ROLE_KEY`. Les huit fonctions acceptent les deux formats.
3. **Mot de passe de la base** : Supabase › Database Settings › *Reset database password*. Ni le site, ni l'application, ni les fonctions ne s'en servent : seul le poste de
   sauvegarde est à mettre à jour.
4. **Marquer secrètes** dans Netlify toutes les variables du §2 bis encore lisibles, limitées à la production.
5. **Éteindre les anciennes clés Supabase** : à ne faire qu'après une version du site et de l'application qui n'en dépend plus. Supabase désactive **ensemble** l'ancienne clé
   serveur et l'ancienne clé publique `anon` ([documentation](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys)), or cette dernière est encore dans `js/config.js`, dans `mobile/src/lib/config.ts` et dans
   les applications Android déjà installées. Les désactiver aujourd'hui couperait tout le monde. Il faut d'abord passer le site et l'application à une clé `sb_publishable_…`,
   publier, attendre que les anciennes versions ne servent plus, puis désactiver. Le geste est réversible dans le même écran.
6. Noter la date de chaque rotation, sans valeur, **hors de ce dépôt public**.

## 4. Calendrier proposé (à valider par une personne)

- Clés de rôle serveur, secret webhook, clé e-mail : tous les 6 mois, et à chaque changement de personne ayant accès.
- Contrôle automatique : exécuter `node tools/scan-git-history.mjs` avant chaque publication majeure (non branché sur la CI : voir handoff).
- Clé de signature Android : jamais sans procédure Play Console.

## 5. Ce que ce plan ne fait pas

Il ne vérifie pas les valeurs réellement posées chez Netlify, GitHub ou les fournisseurs, ne fait aucune rotation et ne remplace pas un audit des accès humains.
