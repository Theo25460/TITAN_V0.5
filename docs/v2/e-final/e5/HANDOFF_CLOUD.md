# E5 — Reprise en session cloud (état au 09/12/2026, ~23 h 30)

À lire en premier par une nouvelle session Claude Code (cloud). Théo n'a pas son PC : tout ce qui suit vit sur GitHub, Netlify, Supabase et App Store Connect. Il se décrit comme non technique : guider pas à pas, court, pas de jargon. Aucun secret ne figure ici.

## Dépôt et versions

- Dépôt : `Theo25460/TITAN_V0.5`. Branche de travail : `integration/e5-release-candidate`, tête `6b82c14`. PR brouillon #170, à ne pas fusionner via GitHub.
- `main` a été avancé en avance rapide, sur accord de Théo, jusqu'à `69293f7` pour la mise en ligne Web. `6b82c14` n'ajoute qu'une correction du pré-contrôle iOS : `mobile/scripts/ios-preflight.mjs`, aucun effet sur le Web.
- Le code de l'app mobile est identique depuis `87ffb89` / `89efd93`. Seuls des scripts de CI ou de contrôle et le serveur Web ont changé depuis.
- Livrables : `docs/v2/e-final/e5/` (FINAL_VERDICT, FINAL_TEST_REPORT, RELEASE_ARTIFACTS.json, OWNER_UPLOAD_CHECKLIST, SYNTHESE_THEO, etc.).

## Fait

- **Web en production** sur titan-app.fr (`build-info.json` doit indiquer `69293f7…`).
  - Bouclier SEO production : P0 0, P1 0.
  - Garde-fou Netlify : la production ne se construit que si `COMMIT_REF == TITAN_APPROVED_RELEASE_SHA`, variable Netlify du contexte production, scope builds, actuellement `69293f78091fab80b4707f84b9d3a3ab265857ef`.
  - Pour redéployer : régler cette variable sur le nouveau SHA, **puis** avancer `main`.
  - Un envoi direct par le connecteur Netlify échoue toujours, faute de commit Git.
  - Un commit portant `[skip ci]` ou `[skip netlify]` ne déclenche pas Netlify.
- **Base Supabase de production** (projet `oubmftfufwwzwpgvrcag`, plan gratuit) :
  - 28 migrations canoniques V2 et 8 proposées appliquées le 09/12, registre `20261209180000` ;
  - empreinte finale identique à la répétition ;
  - aucun drapeau ouvert ;
  - sauvegarde `pg_dump` sur le PC de Théo uniquement (`Downloads\TITAN_backups`).
- **Android** :
  - AAB `titan-2.0.0-1400-upload.aab`, signé avec la clé d'envoi Play, `ads=live`, `billing=true`.
  - Produit par le run 48406652709 ; artefact GitHub `titan-android-1400-upload`, qui expire le 08/01/2027.
  - Théo l'a **envoyé en test ouvert** dans la Play Console le 09/12 : examen Google en cours.
  - Déclarations : position au premier plan seulement, pas d'arrière-plan ; identifiant publicitaire « Publicité/marketing ».
- **iOS (préparation)** :
  - compte Apple Developer payé ; équipe `93A8DPZ6TY` ;
  - certificat Apple Distribution valable jusqu'au 09/12/2027 ; profil « TITAN App Store » ;
  - app créée dans App Store Connect sous le nom **« Titan Ascent »** (bundle `fr.titanapp.app`) ;
  - clé API App Store Connect `8CXLV8Q838` (collée dans la conversation, Théo l'a gardée) ;
  - environnement GitHub `testflight` : 6 secrets (`ASC_ISSUER_ID`, `ASC_KEY_ID`, `ASC_KEY_P8_BASE64`, `IOS_DIST_P12_BASE64`, `IOS_DIST_P12_PASSWORD`, `IOS_PROFILE_BASE64`) et variable `TITAN_APPLE_TEAM_ID=93A8DPZ6TY`.
- **Achats iPhone côté serveur (Netlify)** :
  - `APPLE_IAP_KEY_ID=R48J9G3W9N` ; `APPLE_IAP_ISSUER_ID` = même émetteur ; `APPLE_IAP_PRIVATE_KEY` (secret, saisi par Théo) ;
  - `APPLE_BUNDLE_ID`, `APPLE_PRODUCT_IDS=titan01,titan02,titan03`, `APPLE_ALLOW_SANDBOX=true` ;
  - `APPLE_BILLING_ENABLED=true`, `APPLE_CHECKOUT_ENABLED=true`, `ADMOB_IOS_REWARDED_UNIT` ;
  - vérification : `GET https://titan-app.fr/functions/apple-billing?product_id=titan01` doit répondre **401** (configuration prête). Un 503 signifierait une configuration invalide.

## En cours / à reprendre

1. **Build iPhone signé → TestFlight** : workflow « iOS TestFlight (manuel, signé) », run **48422618071** sur `6b82c14`, entrées `version=2.0.0`, `billing=true`, `ads=live`.
   - Lire son état : `GET https://api.github.com/repos/Theo25460/TITAN_V0.5/actions/runs/48422618071/jobs`.
   - Deux essais précédents ont échoué sur des défauts du workflow, jamais exécuté avant E5 :
     - Jest lancé avec les interrupteurs du build : corrigé dans `30a7e5f` ;
     - pré-contrôle exigeant les identifiants AdMob dans des variables au lieu de `config/ios-admob.json` : corrigé dans `6b82c14`.
   - S'il échoue encore : lire le journal du job, corriger sur la branche (`[skip ci] [skip netlify]` si le changement ne touche pas le Web), puis relancer par `workflow_dispatch` avec les mêmes entrées. Théo a déjà donné son accord pour ce build et cet envoi TestFlight, privé, sans soumission à la revue.
   - En cas de succès : prévenir Théo qu'il installe TestFlight sur son iPhone.
2. **Côté Apple, par Théo** (achats réels) :
   - accord « Applications payantes » et banque ;
   - 3 abonnements `titan01`, `titan02`, `titan03` dans un groupe ;
   - notifications serveur v2 : `https://titan-app.fr/functions/apple-notifications` (production et bac à sable).
3. **AdMob** : lier l'app iOS à la fiche App Store quand elle existe. `ADMOB_SSV_ENABLED=true` seulement après avoir réglé le rappel SSV dans AdMob.
4. **Sécurité, par Théo** : changer le mot de passe de la base Supabase (il a circulé en clair dans la conversation).
5. **Fichiers locaux uniquement sur son PC** (à copier sur clé USB) : `Downloads\TITAN_ios_signing` (clés et certificat Apple) et `Downloads\TITAN_backups`.

## Règles à garder

- Ne jamais saisir soi-même de mot de passe ni de secret : Théo colle, l'agent prépare.
- Ne jamais publier sur les stores ni soumettre à la revue Apple sans son accord.
- Pas de nouvel audit.
- Ne pas reconstruire les apps natives pour une correction purement Web.
- Économiser les tokens.
- Google Doc de suivi : onglet E5 `t.1ni7vdsiqi7m` du document `19igo-D8qjLR_QMZ1gOYJh8AgrhjelX-zcdGts7by390`. Ligne STATUT et compte rendu déjà remplis ; mettre à jour seulement ce qui change (iOS).
