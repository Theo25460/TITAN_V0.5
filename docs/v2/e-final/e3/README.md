# E3 — Audit final iOS : dossier de preuves

Mission d'implémentation, de correction et d'audit pour l'iPhone (React Native Expo, StoreKit, AdMob, App Store Connect,
TestFlight) et le serveur que l'iPhone appelle. Verdict : **TERMINÉ SUR LE PÉRIMÈTRE AUDIT ET DÉVELOPPEMENT**
(`FINAL_VERDICT.md`, finalisation du 08/12/2026 au soir). Pas « prêt à soumettre » : validations Apple et AdMob,
recette iPhone et production restent au propriétaire.

## 1. Par où commencer

| Tu veux… | Lis |
|---|---|
| savoir quoi faire, dans l'ordre | `IOS_OWNER_HANDOFF.md` |
| le verdict et ce qui reste ouvert | `FINAL_VERDICT.md` |
| les achats Apple et la publicité | `PAYMENTS_ADS.md`, `ADMOB_IOS.md` (§1 bis : intégrer les identifiants AdMob définitifs) |
| l'e-mail de mot de passe oublié | `EMAIL_AUTH_IOS.md` |
| la sécurité, la vie privée, la modération | `SECURITY_PRIVACY.md` |
| ce qui a changé, les décisions, le retour arrière | `CHANGES.md` |
| les tests et leurs commandes | `TESTS.md` |
| l'état de chaque fonction sur iPhone | `FUNCTION_MATRIX.md` |
| l'expérience, l'accessibilité, les mesures | `UX_A11Y.md` |
| chaque anomalie avec sa preuve | `ANOMALIES.csv` (extrait du registre commun `../RESIDUAL_CLOSURE.csv`) |
| ce qui a été lu, fichier par fichier | `FILE_REVIEW.csv`, `COVERAGE.json` |
| les outils et l'économie de contexte | `TOOLING.md`, `TOKEN_EFFICIENCY.md` |
| reprendre la mission | `CHECKPOINT.md` |

## 2. Lignée et base

| | SHA | Remarque |
|---|---|---|
| Candidat E1 (Web) | `63cb8e4` | contient D1 `adf0112` |
| Candidat C3 (iOS) | `4094de0` | n'était pas dans E1 |
| Fusion d'entrée E3 | `8745e52` | E1 + C3 ; suites rejouées dessus |
| Branche publique E2 (Android) | `388689f` | fusionnée par `5bbedc5` |
| Candidat privé E2 | `2e01d77` | **introuvable** depuis la session : non intégré (E3-10) |
| Branche E3 | `audit/e3-ios-fable` | locale, privée, non publiée ; ni `main` ni la branche E2 n'ont été modifiées |

Lu avant tout changement : rapports D1, B3, M1 et leurs preuves, onglets du document de suivi, `CLAUDE.md`,
`mobile/AGENTS.md`, rapports C1 à C3.

État du registre commun à l'entrée : 965 lignes, dont 54 confiées à E3. À la sortie : 983 lignes, 72 traitées par E3.

## 3. Limites de la session

Linux seulement : ni Mac, ni Xcode, ni simulateur, ni iPhone. Aucun compte Apple Developer, App Store Connect ni
AdMob. Production en lecture seule par principe : aucune migration, aucun drapeau, aucune variable changés. Aucune
dépense. Les workflows GitHub n'ont pas pu tourner sur la branche, non publiée.

## 4. Ce que E3 a livré

1. Achats Apple pour TITAN+, Coach et Coach Ultra : application (StoreKit 2) et serveur (vérification des transactions
   signées, notifications V2, rattrapage, un seul abonnement tous magasins confondus).
2. Modération : filtre de mots, Signaler et Bloquer sur les surfaces sociales, file de l'équipe ; proposition C2
   `20261207110100` intégrée et corrigée.
3. Publicité AdMob iPhone : cinq blocs, cadence globale de 210 s, publicité avec récompense par choix, vérifiée par le
   serveur.
4. Récupération de compte : écran refait, session effacée après réinstallation.
5. Localisation iPhone, en-tête client, manifeste de confidentialité, notes pour l'examinateur sans champ vide.
6. Workflow manuel et protégé vers TestFlight, avec scan de secrets avant signature.

7. Finalisation : trousseau, clavier, achats durcis, fichier unique des identifiants AdMob et son contrôle, page
   d'administration des signalements, Signaler/Bloquer partout, offres Coach et gestion de l'abonnement sur iPhone,
   textes iPhone sans autre plateforme, traductions (aventure, voies live, exercices), petits écrans.

Tout est fermé par défaut. Sans action du propriétaire, l'application iPhone reste celle de C3.
