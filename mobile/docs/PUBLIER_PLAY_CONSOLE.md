# Publier TITAN Android sur Google Play — marche à suivre

Rédigé le 21/10/2026 pour l'application native `fr.titanapp.app`, **mis à jour le 18/11/2026 (release TITAN ONE 1.4.0)**.
Les déclarations dépendent des options du build (`ads`, `billing`) : la table du § 4 bis dit quoi répondre pour chaque combinaison.
Ce que le paquet contient **toujours**, quelles que soient les options : la permission `BILLING` (Play Billing 9.1.0), la localisation précise avec service de premier plan « localisation » (GPS), le compteur de
pas (`ACTIVITY_RECOGNITION`) et Santé Connect en lecture (`READ_STEPS`, `READ_EXERCISE`). La permission `AD_ID` n'est dans le paquet
**qu'avec des publicités** (`ads=live`) : un build `ads=off` la bloque et le contrôle du paquet le vérifie. Référence juridique : `docs/v131/lot6-textes-juridique.md` § 6.

Ce qui est établi par le dépôt est écrit tel quel. Ce qui dépend de la console Google est marqué **(à vérifier dans la
console)** : ses intitulés et ses règles changent, relis la page d'aide au moment de la saisie. **Rien n'est publié
automatiquement** : chaque envoi est une action que tu fais.

## 0. Ce qui est déjà prêt

| Élément | État |
|---|---|
| Identifiant et clé | `fr.titanapp.app`, même clé d'envoi que la TWA (empreinte SHA-256 `8E:35:9E:DE:…:20:5C`) : Play verra une mise à jour, pas une nouvelle application |
| Numéro de version | Registre : `1301` (1.2.1) distribué en test fermé ; `1302`, `1303` (deux fois), `1304` (1.3.2, 17/11), `1400` (2.0.0, 09/12) et `2000` (2.0.0, 10/12) signés ; leur distribution reste à confirmer dans l'explorateur d'App Bundles. Dernier code signé : `mobile/docs/last-version-code.txt` ; **prochain envoi : 2005** (choix de Théo, 26/12/2026). Un build `upload` **refuse** un `version_code` vide ou inférieur ou égal, et un `version_name` vide ou `1.0.0` |
| Secrets GitHub | `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD` sont créés : le build signé avec la vraie clé a déjà réussi (artefact `titan-android-1011-upload`). Ils passent dans l'environnement `play-upload` (`docs/GITHUB_PROTECTIONS.md`) : chaque signature attend l'accord du propriétaire. Le workflow **refuse** une clé dont l'empreinte n'est pas la bonne |
| Contrôles du paquet | identifiant, `versionCode`, cible API ≥ 36, permissions en liste fermée, Play Billing 9.1.0 unique, `AD_ID` présent avec annonces et absent sans, signature de l'APK **et de l'AAB** par la clé d'envoi, adresse Supabase de production, aucun trafic en clair ; l'AAB signé n'est publié que si le parcours émulateur a réussi (job « AAB signé pour Play ») |
| Visuels | 6 captures 1080 × 2160 dans `mobile/docs/play-store/` ; icône `image/logo-512.png` et image 1024 × 500 `docs/play-store/feature-graphic-1024x500.png` (PR #115) |

## 1. Construire le bundle final signé

1. GitHub › Actions › **Android natif (React Native)** › *Run workflow*.
2. Branche : `main` (le commit publié sur le Web).
3. `signing` = **upload** ; `version_code` = **2005** pour le prochain envoi (choix de Théo, 26/12/2026), ensuite un numéro supérieur à `mobile/docs/last-version-code.txt` ; `version_name` explicite (x.y.z) ;
   `ads`, `billing`, `google_signin`, `partial_release` selon le § 4 bis ; `e2e` et `e2e_post_migrations` cochés.
4. À la fin, télécharge l'artefact `titan-android-<code>-upload` (produit par le job « AAB signé pour Play », seulement si tout est vert) :
   il contient le `.aab` (pour Play Console), un `.apk` (installation directe), `SHA256SUMS.txt` (`sha256sum -c SHA256SUMS.txt` dans le
   dossier décompressé), `badging.txt`, `permissions.txt`, `signature.txt` et `aab-signature.txt`. Après l'envoi, mets à jour
   `mobile/docs/last-version-code.txt`.
5. Vérifie `signature.txt` : le SHA-256 du certificat doit être celui de ta clé d'envoi. Un fichier `essai-NE-PAS-PUBLIER`
   est signé avec une clé jetable : **ne l'envoie jamais** à Play.

## 2. Compte et application dans la console

1. Compte développeur validé (identité, frais). **Note s'il est « personnel » ou « organisation »** : cela décide du
   test fermé obligatoire (§6) **(à vérifier dans la console, page « Accès à la production »)**.
2. L'application `fr.titanapp.app` existe déjà (test interne TWA). Ne la recrée pas.
3. Play App Signing est actif (Google signe l'application ; seule la clé d'envoi doit correspondre).

## 3. Fiche de l'application

- **Nom, description courte, description longue** : [`store/play-store.fr.md`](store/play-store.fr.md), la seule fiche française du dépôt.
  Anglais et allemand, à relire avant de les coller : [`store/play-store.en.md`](store/play-store.en.md) et
  [`store/play-store.de.md`](store/play-store.de.md). Contrôle : `node mobile/docs/store/check-store-limits.mjs`.
- **La version publiée est construite avec `ads=live` : ne jamais écrire « sans publicité » dans la fiche.** Les offres TITAN+, Coach et Coach
  Ultra sont facultatives et Play affiche « Achats intégrés ».
- **Catégorie** : Santé et remise en forme.
- **E-mail de contact public** : celui de ton choix (le site utilise `titanteam.app@gmail.com`). Site : `https://titan-app.fr`.
- **Politique de confidentialité** : `https://titan-app.fr/legal_privacy` (publique, sans connexion).
- **Icône** 512 × 512 : `image/logo-512.png`. **Image de présentation** 1024 × 500 : celle de la PR #115.
- **Captures téléphone** : les 6 fichiers de `mobile/docs/play-store/`. Ce sont les vrais écrans avec des données fictives.

## 4. Déclarations de l'application (« Contenu de l'application »)

| Formulaire | Réponse | Pourquoi |
|---|---|---|
| Publicités | selon `ads` : **Non** avec `ads=off`, **Oui** avec `ads=live` (§ 4 bis) | kit AdMob présent dans tous les builds ; il n'affiche rien avec `ads=off` |
| Identifiant publicitaire | **Non** avec `ads=off` (permission `AD_ID` absente du paquet) ; **Oui** (finalité publicité) avec `ads=live` | la réponse doit suivre le manifeste du build envoyé (`permissions.txt` de l'artefact) |
| Achats intégrés / abonnements | **Oui** avec `billing=true` (`titan01`, `titan02`, `titan03`) | la feuille de paiement ne s'ouvre qu'après le feu vert du serveur (`GET play-billing` = 204) ; sans `PLAY_BILLING_ENABLED=true` sur Netlify, aucun achat n'est possible |
| Accès à l'application | Compte nécessaire. **Fournis un compte de test** | crée un compte dédié (pas un vrai) sur titan-app.fr, confirme son e-mail, finis son accueil, et saisis l'identifiant et le mot de passe dans le formulaire |
| Public cible | **13-15, 16-17 et 18 et plus** ; aucune tranche sous 13 ans (décision du 26/12/2026 : 13 ans au minimum, comme les conditions d'utilisation) | l'inscription demande la tranche d'âge et refuse les moins de 13 ans ; aucune publicité n'est demandée sans une déclaration de 15 ans ou plus |
| Classification (IARC) | utilitaire / santé et forme ; **contenu généré par les utilisateurs : oui** (pseudos, messages d'équipe) ; violence, sexe, jeux d'argent, substances : non | « Signaler » et « Bloquer » sont à côté de chaque contenu ; un signalement est lu sous 48 heures (règles de la communauté, version 3). **Prérequis : ouvrir les deux drapeaux du § 4 ter**, sinon le bouton renvoie vers les règles et l'e-mail |
| Application de santé | Activité et forme physique ; pas un dispositif médical, aucun conseil médical **(à vérifier dans la console : le formulaire « Applications de santé »)**. Dire que l'application traite des données de santé : fréquence cardiaque, gêne, check-in | elles demandent un accord à part (écran « Noter des données de santé ? »), retirable dans Réglages › Confidentialité |
| Suppression de compte | Dans l'application : Profil › Réglages › Supprimer mon compte. **URL web exigée par Google** : `https://titan-app.fr/supprimer-mon-compte` | **cette page n'est en ligne qu'avec la version Web de la PR #115** : voir §7, c'est un prérequis de la production |

### Sécurité des données

Principe : décris ce que l'application collecte ; tout est **chiffré en transit** (HTTPS) ; la **suppression** est possible.

| Donnée | Collectée | Partagée | Obligatoire | Finalité |
|---|---|---|---|---|
| Adresse e-mail | Oui | Non | Oui (compte) | gestion du compte, connexion |
| Identifiant d'utilisateur | Oui | Non | Oui | compte, fonctions sociales |
| Nom / pseudo | Oui | Non (visible des amis choisis) | Oui | fonctionnement de l'application |
| Autres informations personnelles : tranche d'âge déclarée (13-14, ou 15 et plus) | Oui | Non | Oui (création du compte) | gestion du compte, conformité à l'âge minimum |
| **Informations sur la santé : fréquence cardiaque moyenne, gêne avant et après, check-in (fatigue, énergie, sommeil, motivation)** | Oui | Non : le check-in n'est vu du coach que si la personne le choisit ; la fréquence cardiaque et la gêne ne lui sont jamais envoyées | Non (accord à part, retirable) | fonctionnement de l'application |
| Informations de forme physique (séances, durées, distances, notes) | Oui | Non | Non | fonctionnement de l'application |
| **Localisation précise** | **Oui** | Non | Non (seulement si tu utilises le suivi GPS) | fonctionnement de l'application : pendant un enregistrement GPS (permission `ACCESS_FINE_LOCATION`, service de premier plan « localisation »), la trace est envoyée sur le compte (`titan_route_save_v1`, bibliothèque privée « Mes parcours ») ; elle n'est jamais partagée et se supprime une par une ou avec le compte. Corrigé le 15/11/2026 (AUD-02) : l'ancienne ligne « Non » était fausse depuis l'ajout du GPS natif |
| Santé et remise en forme : pas et séances lus dans Santé Connect | Oui | Non | Non (consentement par source, révocable) | fonctionnement de l'application : import des séances et des pas du jour (`READ_EXERCISE`, `READ_STEPS`) |
| Messages (équipe) | Oui | Non | Non | fonctionnement de l'application |
| Photos, contacts, appareil photo, stockage | **Non** | — | — | aucune permission correspondante |
| Activité dans l'application | **Non** | — | — | aucune mesure d'audience dans l'application Android |
| Journaux d'erreurs (« Journaux de plantage ») | **Oui**, dès la première version qui contient « Envoyer un rapport » (mission R6) | Non | Non (la personne touche le bouton) | analyse : version, écran et type d'erreur, comptés sans compte ni identifiant (`private.titan_app_errors`). Aucun envoi automatique |
| Historique d'achats (jeton d'achat, statut) | **Oui** avec `billing=true` | Non | Oui | gestion de l'abonnement (`functions/play-billing.mjs`, table privée) |
| Identifiant publicitaire, interactions, diagnostics, position approximative (IP) | **Oui, par le kit AdMob**, seulement avec `ads=live` | **Oui** (Google) | selon le consentement | publicité — reprendre la déclaration type de Google pour son kit (`docs/v131/lot6-textes-juridique.md` § 6) |

Prestataires de traitement à indiquer si le formulaire le demande : Supabase (hébergement des données, région
`eu-west-1`). Les durées de conservation sont celles du § 8 de la politique de confidentialité, appliquées chaque jour par
`20261020030000_retention_purge.sql`.

## 4 bis. Options du build et déclarations correspondantes

| Options | « Contient des annonces » | Identifiant publicitaire | Achats intégrés | Sécurité des données en plus |
|---|---|---|---|---|
| `ads=off`, `billing=true`, `partial_release=true` (ancienne version 1.4.0) | Non | **Non** (permission absente) | Oui | historique d'achats |
| `ads=live`, `billing=true` (**release 2.0.0**) | **Oui** | Oui, publicité | Oui | lignes AdMob (identifiant, interactions, diagnostics, position approximative) partagées avec Google |
| `ads=off`, `billing=false`, `partial_release=true` | Non | Non | Non | — |
| `ads=test` | **interdit** pour un build `upload` (bannières « Test Ad » chez de vrais utilisateurs) | | | |

## 4 ter. Signalement : ouvrir les deux drapeaux (accord écrit du propriétaire)

Les fonctions sont en production, les deux drapeaux sont fermés. Tant qu'ils le sont, « Signaler » ouvre les règles de la communauté.
L'ouverture se fait connecté en administrateur, dans le centre de contrôle, rubrique Drapeaux : `content_report_v1` et `guild_report_v1`, à
100 %. L'appel équivalent est écrit ci-dessous ; il exige une session administrateur, l'éditeur SQL de Supabase le refuse. Avant de les
ouvrir, vérifier qu'une personne lit la file de l'espace d'administration **chaque jour** : le site et l'application annoncent 48 heures.
Ce délai s'écrit à un seul endroit, `SIGNALEMENT_HEURES` dans `js/core/accords.js` ; le changer demande de régénérer les pages et de recopier le module.

```sql
select public.titan_admin_feature_flag_set_v1('content_report_v1', true, 100, null, null, false); -- Moments, défis, équipes, personnes, demandes d'ami
select public.titan_admin_feature_flag_set_v1('guild_report_v1', true, 100, null, null, false);   -- messages d'équipe
```

Retour en arrière : les mêmes lignes avec `false, 0`. Contrôle : signaler depuis un compte de recette, puis retrouver le signalement dans la file.

## 4 quater. Statut de commerçant (à déclarer avant le 1er février 2027, viser le 20 janvier)

Avec des abonnements et de la publicité, le compte sera très probablement « commerçant » dans l'Espace économique européen. Le nom, l'adresse,
le téléphone et l'e-mail déclarés sont alors **affichés sur la fiche**. Il faut donc, dans cet ordre :

1. choisir la structure, une adresse qui n'est pas le domicile et un téléphone dédié (démarche du propriétaire) ;
2. choisir un médiateur de la consommation ;
3. remplir `vendeur` et `mediateur` dans `tools/content/etat-commercial.json`, régénérer les pages : les mentions et les conditions les nomment, et
   « projet étudiant » disparaît tout seul (`tests/etat-commercial.test.mjs`) ;
4. déclarer les **mêmes** valeurs dans la Play Console, puis relire les conditions avec un juriste : à partir du 1er mars 2027, le vendeur affiché
   change (onglet « Textes légaux », constat sur Google Play).

## 4 quinquies. Le tracé montré aux amis (F41) : proposition, à valider par Théo

À faire avant d'ouvrir `screens.traces_amis`. La première ligne est à faire avant d'ouvrir `screens.cordee_commune`, même sans F41. Tant que les deux drapeaux sont
fermés, rien ne change.

| Formulaire | Aujourd'hui | Proposition | Pourquoi |
|---|---|---|---|
| Sécurité des données › Localisation précise, la trace enregistrée | collectée ; note : « elle n'est jamais partagée et se supprime une par une ou avec le compte » | **Collectée : oui. Partagée : non.** Note : « elle reste dans la bibliothèque privée et se supprime une par une ou avec le compte ; le parcours que la personne pose dans une sortie proposée ou un défi n'est montré qu'à ceux qui viennent ou qui acceptent, sans ses zones privées » | les sorties proposées et les défis (N8, paquet v2-27) montrent un parcours choisi : « jamais » ne serait plus vrai. Même règle de Google que la ligne suivante : la personne le choisit et s'y attend |
| Sécurité des données › Localisation précise, le tracé montré aux amis | rien | **Collectée : oui. Partagée : non.** Note à ajouter : « à la demande de la personne, partage par partage, ses amis acceptés voient un dessin sans lieu, ni échelle, ni heure, avec la distance, la durée et l'allure de ce qui est dessiné ; ce partage n'envoie la position à personne » | [Google](https://support.google.com/googleplay/answer/11416267?hl=en) ne compte pas comme un partage un envoi que la personne déclenche elle-même et auquel elle s'attend. La finalité reste « fonctionnement de l'application » |
| Classification (IARC) › position montrée à d'autres personnes | non | **Non** | [la question](https://support.google.com/googleplay/android-developer/answer/17033915?hl=en) porte sur la position actuelle et précise. Le dessin est celui d'une sortie finie, sans lieu, et réservé aux comptes de 15 ans ou plus. Relire les mots exacts dans la console avant de répondre |
| Politique de confidentialité | version 33 | **version 34**, déjà écrite en trois langues : article 3 (« Tracé montré à tes amis »), article 4 et article 8 | elle dit aussi ce qui reste : le départ est caché sur le dessin, pas introuvable, et une personne qui connaît la région peut reconnaître un chemin à sa forme |
| App Store › Confidentialité › Position précise | recueillie, liée au compte, pas de suivi | **rien à changer** | même donnée, même finalité |

Réponse de Théo, le 28 décembre 2026 : « Oui au deux premier non au 3eme on met l'option cacher le point de départ ». Le tracé se partage donc à partir de 15 ans,
selon la tranche déclarée, et « Cacher le point de départ » est coché d'avance ; chacun peut le décocher.

## 5. Test interne (l'étape qui prouve que tout marche)

1. Tests › **Test interne** › *Créer une release* › envoie le `.aab` signé `upload`.
2. Notes de version : « Nouvelle application Android native : séances hors ligne, progrès, aventure, communauté. »
3. Ajoute tes adresses de testeurs, installe via le lien de test.
4. **Sur ton téléphone, vérifie** : connexion avec ton vrai compte, ta dernière séance présente, saisie d'une séance,
   « +XP » confirmés, séance en mode avion puis retour du réseau, retour arrière du système, déconnexion/reconnexion,
   changement de compte. **N'essaie pas la suppression de compte sur un vrai compte.**
5. Lis le **rapport de pré-lancement** de Play Console et corrige ce qu'il relève avant d'élargir.

## 6. Test fermé, puis production

- Si le compte est **personnel** et récent, Google exige un test fermé avec **12 testeurs au moins pendant 14 jours**
  avant d'ouvrir la production **(à vérifier dans la console)**. Lance-le dès que le test interne est bon : ce délai ne
  dépend pas du code.
- Ensuite : *Production* › *Créer une release* avec le **même** `.aab` ou un plus récent, pays, déploiement progressif
  conseillé (par ex. 20 %), puis *Envoyer pour examen*. L'examen de Google peut prendre plusieurs jours.

## 7. Ce qui doit être fait côté site avant la production (prérequis de la fiche)

L'application native fonctionne **avec la base de production actuelle** (parcours prouvés sur une réplique de sa
structure). Mais :

1. La **page de suppression de compte** `https://titan-app.fr/supprimer-mon-compte` n'existe que dans la candidate Web
   (PR #115) : la version en ligne aujourd'hui date du 05/10/2026. Sans elle, le formulaire « suppression de compte » de
   la console n'a pas d'URL valide. → déployer la version Web (voir `docs/FINITION_WEB_2026-10-21.md`, PR #117) **après**
   les étapes de sécurité ci-dessous.
2. Les mondes **Forge** et **Aurores** s'affichent « accès gratuit à venir » tant que la migration qui les ouvre n'est
   pas appliquée en production. Rien à changer dans l'application ensuite.
3. **Migrations de production** (29 fichiers après `20261005230000`) : à n'appliquer **qu'après** sauvegarde
   restaurée et vérifiée sur une copie isolée (procédure : `docs/CDC_WEB_PRODUCTION_RELEASE_PLAN_2026-10-19.md`). L'une
   d'elles purge des données. Je n'y ai pas touché et je ne le ferai pas sans ton accord explicite.

## 8. Après la publication

Mettre l'adresse publique de la fiche dans `tools/data/play-store.json` (procédure : `docs/PLAY_CONSOLE.md` §10, PR
#115) pour afficher le lien « Télécharger sur Google Play » sur le site. Jamais avant que la fiche soit publique.
