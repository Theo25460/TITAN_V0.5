# E3 — Sécurité, confidentialité et modération (iPhone et serveur appelé par l'iPhone)

Aucun essai n'a visé la production. Tous les essais serveur utilisent des données synthétiques : fausse chaîne de
certificats construite en mémoire (`tests/helpers/apple-fake.mjs`), base PostgreSQL jetable locale, aucun vrai reçu,
aucune donnée de joueur.

## 1. Secrets

| Contrôle | Résultat |
|---|---|
| JavaScript iOS en clair (publicité de test et achats activés), `node scripts/binary-secrets.mjs` | seule la clé `anon` publique ; aucun secret serveur |
| Clé privée Apple, clé App Store Connect, certificat, profil | absents du dépôt ; lus seulement dans les variables Netlify ou l'environnement GitHub `testflight` |
| `service_role` | jamais dans l'application ; les fonctions Apple et AdMob l'utilisent côté serveur seulement |
| Workflow TestFlight | secrets jamais affichés ; trousseau temporaire effacé en fin d'exécution, même en cas d'échec ; scan en clair avant signature (`tests/ios-testflight-workflow.test.mjs`) |
| Journaux et rapports E3 | aucun jeton, aucune adresse réelle, aucun reçu |

## 2. Achats : ce que le serveur refuse

Transaction non signée par Apple (racine épinglée : empreinte SHA-256 de « Apple Root CA - G3 », vérifiée sur les pages
d'Apple), chaîne sans les marqueurs Apple attendus, certificat expiré à la date de signature, autre application, autre
produit, environnement bac à sable quand il n'est pas autorisé, transaction liée à un autre compte TITAN, notification déjà
vue. Le droit n'est jamais écrit par l'application : seulement par la fonction SQL appelée avec la clé serveur.
22 tests (`tests/apple-billing.test.mjs`) et un test SQL.

## 3. Publicité avec récompense : ce que le serveur refuse

Rappel non signé par Google, mauvais bloc, compte inconnu, transaction déjà payée, plafond du jour atteint, fonction
désactivée. 5 tests et un test SQL. La récompense ne touche ni l'XP de sport ni les classements.

## 4. Modération — règle Apple 1.2, décision A7

| Exigence d'Apple (page officielle relue le 08/12/2026) | Livré | Activation |
|---|---|---|
| Filtrer le contenu choquant avant publication | masque de mots à l'enregistrement sur pseudo, Moments, défis, guildes et messages (`titan_mask_objectionable`) | dès l'application de la migration |
| Signaler un contenu, avec réponse rapide | bouton drapeau à côté de chaque nom ou contenu d'un autre membre : demandes d'ami, amis, Moments, défis, membres et messages de guilde, fil du QG ; file privée de l'équipe | drapeaux `content_report_v1` et `guild_report_v1` |
| Bloquer un utilisateur | « Bloquer » dans le même menu, par la fonction de blocage existante (`titan_block_user`) : la personne ne peut plus envoyer de demande d'ami ni de lien, et ce qu'elle publie disparaît des écrans ; annulable dans « Comptes bloqués » | fonction déjà en production ; le bouton arrive avec le build |
| Coordonnées publiées | règles et contact sur `titan-app.fr/regles-communaute`, lien dans Confidentialité | en place |

Limites dites :

- La file de l'équipe se traite dans `admin.html` › « Signalements des membres » (contenus et messages de guilde ;
  classer ou masquer), sur les fonctions SQL d'administration (E3-06, `24c1aa0f`, `tests/admin-member-reports.test.mjs`).
- Signaler et bloquer couvrent aussi Duo, cordée, clubs et annonces, cartes d'intention et athlètes de l'espace coach
  (E3-12). Seul l'auteur d'un lien d'invitation n'est connu qu'après acceptation : le lien peut simplement être ignoré.
- « Lu sous 24 heures » est un engagement écrit dans l'application : il ne tient que si quelqu'un lit la file chaque jour.
- Surfaces non couvertes : Duo, lignes de coach, cartes de lien d'invitation et de défi, clubs fermés par drapeau (E3-12).
- Le masque de mots est une liste courte et prudente (mots entiers, accents et substitutions courantes repliés) ; il ne remplace pas la lecture humaine.

Tests : `mobile/__tests__/playerSafety.test.tsx` (6), `supabase/proposed/tests/e3_content_moderation.sql`.

## 5. Règles Apple relues (page officielle lue en entier le 08/12/2026, version du 16 octobre 2026)

| Règle | Ce que fait le candidat |
|---|---|
| 1.2 | voir §4 |
| 2.3.10 | aucun nom d'une autre plateforme mobile dans les textes iPhone ni la fiche (testé) ; « Google AdMob » n'apparaît que dans deux textes de confidentialité, comme fournisseur |
| 3.1.1 | abonnements vendus par l'achat intégré seulement ; « Restaurer mes achats » présent ; aucun lien ni appel à payer ailleurs |
| 3.1.2 | la période se règle dans App Store Connect (7 jours au moins exigés par Apple) ; l'écran décrit ce que donne chaque offre avant l'achat ; prix et période affichés = ceux d'Apple ; un essai gratuit n'est jamais montré comme le prix |
| 3.1.3(b) | un abonnement pris sur Android ou le site avec le même compte est reconnu |
| 3.2.2(x) | la publicité avec récompense est choisie, bornée (3 par jour) et ne donne qu'un bonus de crédits : autorisé |
| 4.8 | sans objet : l'iPhone n'offre que le compte TITAN (e-mail et mot de passe) ; le bouton Google est réservé à Android (`googleOffered`, E3-25) |
| 5.1.1(i–x), 5.1.2, 5.1.3, 5.1.5, 5.3, 5.6 | relues : pas de données de santé HealthKit, localisation seulement pendant un enregistrement GPS choisi, aucun jeu d'argent, compte et données supprimables |
| 5.1.1(v) | suppression du compte dans l'application ; « Découvrir » sans compte ; l'écran prévient qu'un abonnement continue d'être facturé s'il n'est pas résilié |
| 5.1.2(i) | aucun suivi : pas de demande ATT, annonces non personnalisées |

Lecture intégrale faite (C3-22 fermé). Le jour de la soumission, vérifier seulement que la date de mise à jour de la page n'a pas changé.

## 6. Vie privée sur l'appareil

- Session : dans le trousseau, effacée une fois après une réinstallation (`secureStorageReinstall.test.ts`) ; accessible
  après le premier déverrouillage, jamais copiée vers un autre appareil (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`, E3-19).
- AsyncStorage : hors sauvegarde iCloud (réglage par défaut de la bibliothèque, verrouillé par un test).
- Manifeste de confidentialité : aucun suivi ; types collectés du build par défaut inchangés (C3) ; six types ajoutés
  seulement pour un build avec publicité (`ADMOB_IOS.md` §6).
- Hôtes tiers nouveaux, côté serveur seulement : API serveur de l'App Store, clés publiques AdMob (inventaire à jour, testé).

## 7. Ce qui n'a pas été audité

Le code commun aux trois plateformes n'est pas relu ligne à ligne : 51 fichiers propres à iOS ou à risque relus en
entier, plus des balayages automatiques sur tout le code (`COVERAGE.json`, E3-13). Aucun essai sur appareil :
permissions réelles, trousseau réel, comportement en arrière-plan, captures d'écran système. Aucun test de charge.
