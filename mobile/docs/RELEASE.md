# Publier TITAN Android sur Google Play

> **Marche à suivre détaillée et à jour : [`PUBLIER_PLAY_CONSOLE.md`](PUBLIER_PLAY_CONSOLE.md).** Cette page reste la référence technique de la clé et du build.

Application : **fr.titanapp.app** (fiche Play existante). La TWA de test interne utilisait `versionCode 300` : l'application
native part de **1000** et chaque build CI augmente (`1000 + numéro d'exécution`, ou valeur saisie au lancement manuel).

## 1. Clé d'envoi (une seule fois)

La clé d'envoi décrite dans `docs/ANDROID.md` (alias `titan`, PKCS12, empreinte SHA-256
`8E:35:9E:DE:A7:2E:48:F0:76:0D:1B:7F:F6:64:94:43:9B:BA:4B:5F:73:85:DE:44:C7:CF:A5:92:9D:EC:20:5C`) sert aussi à l'application
native : avec Play App Signing, Google re-signe l'application, seule la clé d'envoi doit correspondre.

Secrets GitHub de l'environnement **`play-upload`** (Settings › Environments, voir `docs/GITHUB_PROTECTIONS.md`), à créer à la main, jamais dans le dépôt :

| Secret | Contenu |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 titan-upload.keystore` |
| `ANDROID_KEYSTORE_PASSWORD` | mot de passe du magasin |
| `ANDROID_KEY_PASSWORD` | mot de passe de la clé (identique en PKCS12) |

## 2. Construire le bundle signé

Actions › **Android natif (React Native)** › *Run workflow* :

- `signing` = **upload**, depuis `main` ;
- `version_code` = un entier supérieur au dernier code signé (`docs/last-version-code.txt` : 2000 au 10/12/2026), **prochain envoi : 2005** (choix de Théo, 26/12/2026) ; **obligatoire** avec `signing=upload` (vide = `1000 + numéro d'exécution`, réservé aux essais) ;
- `version_name` = x.y.z explicite (`1.0.0` refusé avec `signing=upload`).

Le job vérifie l'identifiant, le `versionCode`, la cible SDK (≥ 35, actuellement 36), les permissions (liste fermée),
la signature, l'adresse Supabase de production et l'absence de trafic HTTP en clair, puis publie l'artefact
`titan-android-<code>-upload` : `titan-<version>-<code>-upload.aab` (Play Console) et `.apk` (installation directe).

Le build lui-même est toujours signé avec une clé jetable (artefact `candidat-<code>-ne-pas-envoyer`, gardé un jour). Quand le parcours sur émulateur a réussi, le travail
« AAB signé pour Play » attend l'accord du propriétaire, puis `mobile/scripts/sign-release.sh` remplace la signature jetable par la clé d'envoi, vérifie l'empreinte des deux fichiers et
vérifie que leur contenu n'a pas changé. C'est le seul travail qui lit les secrets, et il ne construit rien. Chaque build répète ce script avec une clé jetable.

Sans `signing = upload`, les builds sont signés avec une **clé jetable** et marqués `essai-NE-PAS-PUBLIER` :
installables pour tester, refusés par Play Console.

## 3. Play Console (actions humaines)

1. Test interne › Créer une release › importer le `.aab` signé avec la clé d'envoi.
2. Notes de version : « Nouvelle application Android native : séances hors ligne, progrès, aventure, communauté. »
3. **Sécurité des données** (l'application n'ajoute aucune collecte par rapport au site) :
   - collectées : adresse e-mail et identifiant de compte (gestion du compte) ; activité sportive saisie, notes, traces GPX
     importées (fonctionnalité de l'application) ; nom affiché et contenus partagés volontairement avec des amis ;
   - **périmé** : voir `PUBLIER_PLAY_CONSOLE.md` § 4 et § 4 bis. La permission `AD_ID` n'est dans le paquet qu'avec `ads=live` (bloquée sinon), et les données AdMob ne sont partagées qu'avec `ads=live`
     (`AD_ID` présent pour AdMob, sous consentement ; attribution et sujets Privacy Sandbox retirés), aucune statistique d'usage côté application Android ;
   - chiffrement en transit (HTTPS) ; suppression du compte possible dans l'application (Profil › Compte › Supprimer)
     ou par e-mail à titanteam.app@gmail.com (URL publique de suppression du site à renseigner quand elle sera déployée).
4. **Contient des publicités** et **achats intégrés** : selon les options du build, table `PUBLIER_PLAY_CONSOLE.md` § 4 bis (release 1.4.0 : annonces Non, achats Oui, la vente n'ouvrant qu'avec le feu vert du serveur).
5. Classification du contenu : questionnaire IARC (pas de contenu sensible ; fonctions sociales entre amis avec
   blocage et signalement côté serveur).
6. Catégorie : Santé et remise en forme. Politique de confidentialité : https://titan-app.fr/legal_privacy.
7. Permissions déclarées : `INTERNET`, `ACCESS_NETWORK_STATE`, `POST_NOTIFICATIONS` (rappels facultatifs, demandés
   seulement quand l'utilisateur les active), `VIBRATE`, `RECEIVE_BOOT_COMPLETED` (reprogrammer les rappels après
   redémarrage), `WAKE_LOCK`, plus localisation précise et `FOREGROUND_SERVICE_LOCATION` (GPS), `ACTIVITY_RECOGNITION` (pas), Santé Connect (`READ_STEPS`, `READ_EXERCISE`), `BILLING`, et `AD_ID` seulement avec `ads=live`. Aucune localisation en arrière-plan, caméra, contacts ou stockage.
8. Tester sur un téléphone via le lien de test interne, puis promouvoir en test fermé (exigence Google pour les comptes
   personnels : 12 testeurs pendant 14 jours), puis production. **Aucune publication automatique.**

## 4. Liens d'application (App Links)

Les liens `titan://` ouvrent les écrans de l'application (rappels). Depuis AUD-12, l'application revendique aussi
**`https://titan-app.fr/social`** (et lui seul : `autoVerify`, `pathPrefix=/social`, voir `app.config.ts`) pour ouvrir les
invitations `?ami=…` / `?guilde=…` dans l'écran Communauté. Android ne l'accepte que si
`https://titan-app.fr/.well-known/assetlinks.json` liste l'empreinte SHA-256 du certificat **qui a signé l'APK installé** :

| Installation | Certificat qui signe l'APK | Empreinte |
| --- | --- | --- |
| Depuis Google Play (test interne, fermé, production) | clé de signature Play App Signing (gardée par Google) | Play Console › Intégrité de l'application › Signature d'application › « Certificat de la clé de signature d'application » |
| APK du CI installé à la main (`signing = upload`) | clé d'envoi | `8E:35:9E:DE:A7:2E:48:F0:76:0D:1B:7F:F6:64:94:43:9B:BA:4B:5F:73:85:DE:44:C7:CF:A5:92:9D:EC:20:5C` |

Le fichier est écrit par `tools/build-public.mjs` à partir de la variable Netlify `TWA_SHA256_FINGERPRINTS`
(empreintes séparées par une virgule, format `AA:BB:…`). Ajouter ou corriger une empreinte : modifier la variable, puis
redéployer la production (Netlify › Deploys › *Trigger deploy* › *Deploy project* : reconstruit le commit approuvé, sans
changer de code ni d'AAB). Contrôles : `https://titan-app.fr/.well-known/assetlinks.json` (200, `application/json`, sans
redirection), l'API Google
`https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://titan-app.fr&relation=delegate_permission/common.handle_all_urls`,
la sonde « Sonde production » (bloquante sur ces points), puis Play Console › Liens profonds. Sur un téléphone :
`adb shell pm verify-app-links --re-verify fr.titanapp.app` puis `adb shell pm get-app-links fr.titanapp.app`
(`titan-app.fr: verified`). Tant que le lien n'est pas vérifié, Android ouvre le site, qui pré-remplit le même code :
rien ne casse.

## 5. Demander la mise à jour aux anciennes versions

À partir de la première version qui contient la mission R6, une application trop ancienne affiche « Mets TITAN à jour », avec le nombre de
séances en attente et un lien vers Google Play. « Plus tard » rend l'application ; rien n'est bloqué ni perdu. Les versions publiées avant ne
connaissent pas cet écran.

1. Attendre que la nouvelle version soit à **100 %** dans la Play Console, sinon des personnes seraient envoyées vers une mise à jour absente.
2. Avec l'accord écrit du propriétaire, créer dans titan-app.fr/admin › Drapeaux un drapeau nommé `min_android_version.431`, où 431 est le plus
   petit numéro de build encore accepté (`mobile/docs/last-version-code.txt` donne le dernier publié), et l'ouvrir. Un pourcentage le montre peu à peu.
3. Pour revenir en arrière, fermer le drapeau. Le plus grand numéro ouvert compte.

## 6. Lire les rapports d'erreur

Éditeur SQL de Supabase, une fois la migration `20261226060300_app_error_counter` appliquée :
`select * from private.titan_app_errors order by day desc, reports desc limit 50;`. Les plantages complets de l'application restent dans la
Play Console › Android vitals.
