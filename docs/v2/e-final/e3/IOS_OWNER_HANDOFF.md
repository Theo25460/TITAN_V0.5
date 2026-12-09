# E3 — Guide du propriétaire pour l'iPhone (à suivre dans l'ordre)

État au 08/12/2026, candidat `audit/e3-ios-fable`. **Le code est terminé et testé sur ordinateur. Rien n'est validé chez
Apple ni chez AdMob** : il n'y avait ni Mac, ni iPhone, ni compte Apple, ni compte AdMob dans la session.

Rien n'a été publié, fusionné, migré, activé ni dépensé. Tout ce qui suit est fermé par défaut : sans tes actions,
l'application iPhone reste celle de C3 (gratuite, sans achat, sans publicité).

Règle simple : fais une étape, contrôle-la, puis passe à la suivante. Chaque étape a son retour arrière.

---

## 0. Récupérer le travail

La branche n'est pas sur GitHub (consigne : pas de publication sans ton accord). Tu as reçu un fichier
`titan-e3-ios.bundle`. Pour le lire sans rien toucher à `main` :

```bash
git fetch origin
git fetch /chemin/vers/titan-e3-ios.bundle audit/e3-ios-fable:audit/e3-ios-fable
git log --oneline -20 audit/e3-ios-fable
```

Le lot contient tous les commits de E3 (deux fusions d'entrée, puis le travail). Il s'appuie sur trois commits déjà sur GitHub (E1 `63cb8e4`, C3 `4094de0`, E2
public `388689f`) : le premier `git fetch origin` les amène.

Pour la publier (ton choix) : `git push origin audit/e3-ios-fable`, puis ouvre une PR. Ne fusionne pas avant E4.

## 1. Base de données (production = seul projet Supabase)

Quatre fichiers de `supabase/proposed/`, dans cet ordre. Chacun se rejoue sans danger (testé deux fois de suite) et
n'active rien tout seul.

| Ordre | Fichier | Ce qu'il ajoute | Ce qui l'active ensuite |
|---|---|---|---|
| 1 | `20261207110100_guild_message_report.sql` | signalement d'un message de guilde | drapeau `guild_report_v1` |
| 2 | `20261208210000_e3_app_store_billing.sql` | abonnements App Store dans le registre des droits | variables Netlify du §2 |
| 3 | `20261208220000_e3_content_moderation.sql` | filtre de mots, signalement d'un joueur ou d'un contenu, file de l'équipe | drapeau `content_report_v1` (le filtre de mots agit dès l'application) |
| 4 | `20261208230000_e3_ad_reward.sql` | bonus cosmétique après une publicité choisie | `ADMOB_SSV_ENABLED` + drapeau `ads.ios.rewarded` |

Contrôle avant d'appliquer (sur ton ordinateur, base jetable, jamais la production) :

```bash
bash tools/db/test-proposed.sh
```

Résultat attendu : `canonical tests: 163/163 passed` puis `OK`.

Une ligne à part, pour une table créée par D1 et déjà en production sans sécurité par ligne (aucune donnée de joueur,
schéma privé) :

```sql
alter table private.titan_catalog_versions enable row level security;
```

Retour arrière : les drapeaux restent absents (= fermés) et les variables à `false`. Les tables ajoutées sont privées
et vides ; les laisser en place ne change rien pour les joueurs.

## 2. Achats Apple (TITAN+, Coach, Coach Ultra)

1. Compte **Apple Developer** (payant : c'est une dépense, à toi de la décider). Note ton **Team ID**.
2. App Store Connect → nouvelle app, identifiant `fr.titanapp.app`.
3. Abonnements : un seul **groupe d'abonnements**, trois produits. Identifiants attendus par le code : `titan01` (TITAN+),
   `titan02` (Coach), `titan03` (Coach Ultra). Si tu choisis d'autres identifiants, donne-les au build avec
   `EXPO_PUBLIC_TITAN_IOS_PLUS_SKU`, `EXPO_PUBLIC_TITAN_IOS_COACH_SKU`, `EXPO_PUBLIC_TITAN_IOS_COACH_ULTRA_SKU`, et au serveur
   avec `APPLE_PRODUCT_IDS`. Les prix se règlent chez Apple : l'application affiche le prix qu'Apple renvoie, jamais un
   prix écrit dans le code.
4. Utilisateurs et accès → Intégrations → **Achats intégrés** : crée une clé. Tu obtiens un Issuer ID, un Key ID et un
   fichier `.p8`. **Ne les mets jamais dans le dépôt, un message ou une capture.**
5. Netlify → variables d'environnement (fonctions seulement) :

| Variable | Valeur |
|---|---|
| `APPLE_BUNDLE_ID` | `fr.titanapp.app` |
| `APPLE_IAP_ISSUER_ID`, `APPLE_IAP_KEY_ID`, `APPLE_IAP_PRIVATE_KEY` | les trois valeurs de l'étape 4 (le contenu du `.p8`) |
| `APPLE_ALLOW_SANDBOX` | `true` pendant les essais TestFlight, `false` ensuite |
| `APPLE_BILLING_ENABLED` | `true` pour que le serveur lise les abonnements |
| `APPLE_CHECKOUT_ENABLED` | `true` seulement quand tu veux vendre |

6. App Store Connect → Informations de l'app → **Notifications du serveur App Store, version 2** :
   `https://titan-app.fr/functions/apple-notifications` (production et bac à sable).
7. Build iPhone avec `EXPO_PUBLIC_TITAN_IOS_BILLING=1`.

Essais à faire sur iPhone avec un compte **bac à sable** (aucun vrai paiement) : acheter chaque offre, fermer puis rouvrir
l'app, « Restaurer mes achats », achat en attente (« Demander à acheter »), annuler la feuille d'achat, laisser expirer,
demander un remboursement de test, et essayer d'acheter avec un compte TITAN qui a déjà un abonnement Google Play (l'app
doit refuser et l'expliquer). Résultats attendus : `PAYMENTS_ADS.md` §1.

Retour arrière : `APPLE_CHECKOUT_ENABLED=false` (plus aucune vente, les abonnés gardent leurs droits),
`APPLE_BILLING_ENABLED=false` (le serveur ne lit plus rien), ou build sans `EXPO_PUBLIC_TITAN_IOS_BILLING`.

## 3. Liens universels (facultatif au lancement)

Quand tu as le Team ID : build avec `TITAN_APPLE_TEAM_ID=<ton Team ID>`, puis publie sur le site le fichier
`/.well-known/apple-app-site-association` (sans extension, type `application/json`) :

```json
{ "applinks": { "details": [ { "appIDs": ["<Team ID>.fr.titanapp.app"], "components": [ { "/": "/social/*" }, { "/": "/defi/*" } ] } ] } }
```

Sans ce fichier, les liens s'ouvrent dans Safari : rien n'est cassé.

## 4. Publicité AdMob sur iPhone

1. AdMob → ajoute l'application **iOS** (pas l'application Android). Note l'**identifiant d'application** (`ca-app-pub-…~…`).
2. Crée cinq blocs, avec ces noms exacts :

| Nom AdMob | Format | Variable du build |
|---|---|---|
| `TITAN_iOS_Banner_Dashboard` | Bannière | `EXPO_PUBLIC_TITAN_IOS_AD_BANNER_DASHBOARD` |
| `TITAN_iOS_Banner_Statistics` | Bannière | `EXPO_PUBLIC_TITAN_IOS_AD_BANNER_STATISTICS` |
| `TITAN_iOS_Native_Feed` | Natif avancé | `EXPO_PUBLIC_TITAN_IOS_AD_NATIVE_FEED` |
| `TITAN_iOS_Native_Dashboard` | Natif avancé | `EXPO_PUBLIC_TITAN_IOS_AD_NATIVE_DASHBOARD` |
| `TITAN_iOS_Rewarded_RPG` | Avec récompense | `EXPO_PUBLIC_TITAN_IOS_AD_REWARDED_RPG` |

3. Bloc avec récompense → **Validation côté serveur** : URL de rappel `https://titan-app.fr/functions/admob-ssv`.
   Netlify : `ADMOB_IOS_REWARDED_UNIT=<identifiant du bloc avec récompense>` puis `ADMOB_SSV_ENABLED=true`.
4. AdMob → Confidentialité et messages : publie le message de consentement européen pour l'application iOS.
5. D'abord un build **de test** : `EXPO_PUBLIC_TITAN_IOS_ADS=test` (blocs de démonstration de Google, aucun identifiant
   réel). Regarde sur iPhone : une publicité au plus par période de 3 min 30, jamais pendant une séance, aucune pour
   un compte TITAN+, Coach ou Coach Ultra.
6. Ensuite seulement le build **réel**. Le plus simple (ajouté à la finalisation, E3-23) : colle l'identifiant
   d'application, les cinq identifiants de blocs (sous leur nom AdMob) et la liste SKAdNetwork dans
   **`mobile/config/ios-admob.json`**, puis lance :

   ```bash
   cd mobile && npm run ios:ads:check -- --live
   ```

   Le contrôle refuse un identifiant Android, un identifiant de démonstration de Google, un identifiant d'un autre
   éditeur que celui de l'application, un doublon ou une valeur mal formée, et affiche la valeur à donner à
   `ADMOB_IOS_REWARDED_UNIT` (étape 3). Build : `EXPO_PUBLIC_TITAN_IOS_ADS=live`. Les variables du tableau et
   `TITAN_IOS_ADMOB_APP_ID` / `TITAN_IOS_SKADNETWORK_IDS` restent possibles et passent avant le fichier. Le build
   s'arrête avec un message clair si l'identifiant d'application manque ou est celui d'Android ; un bloc laissé vide
   ne demande simplement aucune annonce à cet endroit.
7. Ouvre les drapeaux serveur dans `titan-app.fr/admin` › Drapeaux : `ads.ios` (bannières et natifs), puis
   `ads.ios.rewarded` (publicité choisie). Absents = fermés.
8. App Store Connect → Confidentialité de l'app : réponses dans `ADMOB_IOS.md` §6.
9. Le rappel de validation côté serveur transmet à Google l'identifiant interne du compte TITAN (UUID, jamais l'e-mail)
   pour créditer le bonus au bon compte : c'est déclaré dans `ADMOB_IOS.md` §6.

Ne clique jamais sur une vraie publicité de ta propre application.

Retour arrière immédiat : retire le drapeau `ads.ios` (toutes les publicités s'arrêtent sans nouveau build).

## 4 bis. Modération avant toute soumission

Après les migrations (§1), ouvre les drapeaux `content_report_v1` et `guild_report_v1` dans `titan-app.fr/admin` ›
Drapeaux : sans eux, « Signaler » est masqué et la règle 1.2 d'Apple n'est pas remplie. Les signalements se traitent
dans `titan-app.fr/admin` › **Signalements des membres** (classer ou masquer).

## 5. Premier build signé et TestFlight

Le workflow `.github/workflows/ios-testflight.yml` ne démarre qu'à la main. Il n'a **jamais** tourné.

1. GitHub → Settings → Environments → crée `testflight`, avec toi comme relecteur obligatoire.
2. Dans cet environnement, ajoute les secrets : `IOS_DIST_P12_BASE64`, `IOS_DIST_P12_PASSWORD` (certificat « Apple
   Distribution »), `IOS_PROFILE_BASE64` (profil « App Store » de `fr.titanapp.app`), `ASC_KEY_ID`, `ASC_ISSUER_ID`,
   `ASC_KEY_P8_BASE64` (clé API App Store Connect), et la variable `TITAN_APPLE_TEAM_ID`.
3. Actions → « iOS TestFlight » → Run workflow, sur la branche du candidat, en tapant `ENVOYER A TESTFLIGHT`.
4. Le workflow vérifie les types, les tests, cherche un secret dans le JavaScript, signe, contrôle l'archive, puis
   envoie à TestFlight. Il ne soumet **rien** à la revue Apple. Numéro de build : 1000 + numéro d'exécution.

Retour arrière : dans App Store Connect, fais expirer le build TestFlight.

## 6. Fiche App Store et notes pour l'examinateur

Les fiches de `mobile/docs/store/app-store.{fr,en,de}.md` disent « Gratuit, sans publicité » : elles sont justes pour le
build par défaut. Pour un build avec achats ou publicité, remplace seulement ces phrases :

| Build | Texte promotionnel (FR) | Dernière ligne de la description (FR) |
|---|---|---|
| par défaut | inchangé | inchangée |
| avec achats | « Ton sport réel devient une progression qui dure. Enregistre une séance en moins d'une minute, même sans réseau. Gratuit pour progresser. » | « Gratuit pour progresser ; TITAN+, Coach et Coach Ultra sont des abonnements facultatifs. Même compte que sur titan-app.fr. Tu peux exporter tes données et supprimer ton compte depuis l'application. » |
| avec publicité | même phrase, sans « sans publicité » | « Gratuit, avec quelques publicités, jamais pendant une séance. … » (même suite) |

Notes à coller dans « Notes » d'App Store Connect (le compte de démonstration se saisit là-bas, jamais ici).

**Build par défaut (FR)**

> TITAN est un carnet d'entraînement qui transforme les vraies séances en progression (niveaux, aventure). Cette version
> est gratuite : aucun achat intégré, aucun prix, aucune publicité, aucun lien d'achat. Connexion : compte TITAN (e-mail
> et mot de passe), aucun service de connexion tiers. « Découvrir » permet d'essayer sans compte. Localisation « pendant
> l'utilisation » seulement, lue pendant une séance GPS que l'utilisateur démarre ; le mode d'arrière-plan `location`
> garde l'enregistrement écran verrouillé. Notifications locales seulement. Suppression du compte : Profil › Réglages ›
> Compte › Supprimer mon compte. Contenu des autres membres (Communauté) : un bouton drapeau à côté de chaque nom ou
> contenu d'un autre membre ouvre « Signaler » et « Bloquer » ; un mot interdit est masqué à l'enregistrement ; l'équipe
> lit les signalements sous 24 heures et retire le contenu ou le compte. Règles et contact :
> https://titan-app.fr/regles-communaute.

**Default build (EN)**

> TITAN is a training log that turns real workouts into progress (levels, adventure). This version is free: no in-app
> purchase, no price, no ads, no purchase link. Sign-in: TITAN account (email and password), no third-party login.
> "Discover" lets you try without an account. Location is "while using" only, read during a GPS session the user starts;
> the `location` background mode keeps recording with the screen locked. Local notifications only. Account deletion:
> Profile › Settings › Account › Delete my account. Other members' content (Community): a flag button next to every other
> member's name or content opens "Report" and "Block"; objectionable words are masked when saved; the team reads reports
> within 24 hours and removes the content or the account. Rules and contact: https://titan-app.fr/regles-communaute.

**Build avec achats et publicité** : remplace la deuxième phrase par

> Abonnements facultatifs TITAN+, Coach et Coach Ultra, vendus uniquement par l'achat intégré d'Apple (Profil › Réglages ›
> TITAN+), avec « Restaurer mes achats » et « Gérer mon abonnement ». Un abonnement déjà pris sur une autre plateforme
> avec le même compte TITAN est reconnu ; l'application n'affiche aucun lien d'achat externe. La version gratuite affiche
> des publicités Google AdMob non personnalisées, jamais pendant une séance, aucune pour un abonné ; l'application ne
> demande pas l'autorisation de suivi. Une publicité avec récompense n'est lancée que si le joueur la choisit (Atelier) et
> donne un bonus cosmétique.

English: "Optional subscriptions TITAN+, Coach and Coach Ultra are sold only through Apple in-app purchase (Profile ›
Settings › TITAN+), with Restore purchases and Manage subscription. A subscription already taken on another platform with
the same TITAN account is recognised; the app shows no external purchase link. The free version shows non-personalised
Google AdMob ads, never during a session and none for a subscriber; the app does not request tracking permission. A
rewarded ad only starts when the player chooses it (Workshop) and gives a cosmetic bonus."

## 7. Recette sur iPhone (personne d'autre que toi ne peut la faire)

Deux iPhone si possible (un petit, un grand), en français, anglais et allemand. Note pour chaque ligne : OK, ou ce que
tu vois.

1. Lancement : l'accueil s'affiche, les polices sont nettes, en allemand avec la plus grande taille de texte le titre
   n'est pas coupé au milieu d'un mot.
2. Création de compte, e-mail de confirmation reçu.
3. « Mot de passe oublié » avec une adresse iCloud puis Outlook/Hotmail : e-mail reçu (note le dossier), lien ouvert,
   nouveau mot de passe, retour dans l'app, connexion. Refais-le avec un compte créé par Google sur Android ou le Web.
4. Désinstalle puis réinstalle : l'app doit demander de se connecter.
5. Séance manuelle, hors réseau puis synchronisation.
6. Séance GPS dehors, écran verrouillé 10 minutes, reprise.
7. Journal, Progrès, Carrière, Aventure, Atelier : aucun mot « Android », « Google Play » ou « Santé Connect ».
8. Communauté : drapeau à côté d'un autre membre → Signaler, puis Bloquer ; la personne disparaît de tes écrans.
9. VoiceOver sur l'accueil, la séance et les réglages ; plus grande taille de texte ; « Réduire les animations ».
10. Achats en bac à sable (§2) et publicités de test (§4), si tu les actives.
11. Suppression du compte de recette.
12. Garmin par le site, depuis l'app.

Ce qui reste bloqué tant que cette recette n'est pas faite : liste dans `FINAL_VERDICT.md`.
