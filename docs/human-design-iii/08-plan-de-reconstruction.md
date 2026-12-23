# 08. Plan de reconstruction

## Ce que l’on refait, ce que l’on ne touche pas

| On refait | On ne touche pas |
|---|---|
| Toutes les feuilles de style (25 fichiers, 811 Ko) | Supabase : tables, fonctions, règles d’accès, migrations |
| Les écrans Web connectés (`js/app/*.js`, environ 28 000 lignes, dont une grande part de textes et de gabarits) | Les calculs (`js/core/*.js`, environ 17 800 lignes) |
| Les écrans natifs (`mobile/src/screens`, `components`, environ 24 600 lignes) | La file d’envoi, la connexion, les droits, les achats, le GPS |
| Les gabarits des pages publiques | Les adresses, titres, descriptions et contenus référencés |
| Les parcours automatiques qui visent d’anciens éléments : 74 des 152 parcours Web citent une classe CSS | Les tests de calcul, de base de données et de sécurité |

**L’ampleur réelle.** C’est une reconstruction de la couche visible, pas une retouche : 31 écrans à reconstruire, 10 à réorganiser, 34 à simplifier, 6 à supprimer, 26 à garder dans leur structure avec le nouvel habillage. Le moteur est bon et testé. C’est ce qui rend l’opération raisonnable. Le plus long n’est pas le dessin : c’est de réécrire les textes, de rebrancher chaque écran sur les mêmes données et de remettre les parcours automatiques au vert.

## Décisions à prendre par le propriétaire

D1 est réglée. Le chantier ne démarre pas sans une réponse à D2. Pour les autres, la dernière colonne dit quoi construire si la réponse n’est pas arrivée quand le lot commence : on l’applique, on le consigne, on ne bloque pas.

| N° | Question | Recommandation | Avant | Sans réponse |
|---|---|---|---|---|
| D1 | Garder ou changer la charte graphique | **Réglée le 23/12/2026 : on garde la charte TITAN.** Elle est appliquée avec plus de rigueur ([05](05-design-system-cible.md)) | L0 | Sans objet |
| D2 | Adopter les cinq entrées Accueil, Progrès, Séance, Aventure, Communauté sur les trois plateformes | Oui | L1 | Le chantier attend |
| D3 | Faire démarrer l’aventure toute seule, avec la première séance ou la première visite de l’onglet | Oui | L5 | Pas de départ automatique : un bouton « Commencer » sur la carte, sans autre texte |
| D4 | Retirer de l’écran : intention du jour, énergie et créneau, « Toutes les fonctions », « TITAN sur le site », visite et guide ; rendre discrètes les factions et l’intention du LIVE | Oui, les données restent sur le serveur | L4 à L7 | Appliquer la recommandation : rien n’est effacé, tout peut revenir |
| D5 | Changer le titre visible de l’accueil public en « Tous tes sports. Un seul carnet. » | Oui, avec approbation dans le bouclier SEO | L9 | Garder le titre actuel, dans la nouvelle mise en page |
| D6 | TITAN+ sur iPhone : vendre par l’App Store ou ne pas afficher l’offre | Ne pas afficher tant que l’achat n’a pas été prouvé sur un appareil | L7 | Ne pas afficher l’offre sur iPhone |
| D7 | Que faire de la PR 172 (HUMAN DESIGN II) et des autres PR d’interface ouvertes (131, 147, 156, 157, 158, 160) | Ne pas les fusionner ; reprendre seulement ce qui sert (les glyphes de la 160 si la relecture les confirme). Les fermer relève du propriétaire | L0 | Ne toucher à aucune de ces PR |
| D8 | Place de la publicité dans l’application gratuite. Trois emplacements existent : bannière en bas du QG (Android), plein écran au toucher de « Terminer » après une séance (Android), vidéo récompensée dans l’Atelier (iPhone) | Déplacer la bannière en fin de Séances et de Statistiques ; retirer le plein écran après l’effort ; garder la vidéo récompensée dans Personnaliser. C’est un choix de revenus autant que de confort | L10 | Garder les emplacements et les règles d’aujourd’hui, dans le nouveau style |

## Une seule bascule

Une application à moitié ancienne et à moitié nouvelle, avec deux navigations, serait pire que l’actuelle. Donc :

1. Tout se construit sur une **branche d’intégration** `design/hd3`, tirée de `main`. Une branche courte et une PR par lot, vers `design/hd3`.
   Aujourd’hui `.github/workflows/ci.yml` ne contrôle que les PR vers `main` : le premier geste de L0 est d’y ajouter `design/hd3` (branche et cible de PR). En plus, une **PR brouillon permanente** de `design/hd3` vers `main`, titrée « Ne pas fusionner », fait tourner le contrôle complet et le bouclier SEO, qui n’existe que pour `main`.
2. `main` continue de recevoir les corrections urgentes, reprises chaque semaine dans `design/hd3`.
3. Chaque lot a une **preview Netlify** que le propriétaire ouvre sur son téléphone : c’est celle de la PR brouillon. Vérifie dès L0 qu’elle se crée ; sinon, demande au propriétaire d’activer les previews de PR dans Netlify. La preview parle au vrai serveur : elle s’ouvre avec un compte de recette.
4. **Une seule mise en ligne Web**, quand L0 à L10 sont validés.
5. Retour arrière : republier dans Netlify le déploiement précédent. Le serveur n’ayant pas changé, rien d’autre à défaire.
6. Applications : piste interne, puis ouverture par paliers sur Google Play (10 %, 50 %, 100 %) ; TestFlight pour iOS. Le Web part en premier.

Un drapeau « ancienne / nouvelle interface » a été écarté : il ferait vivre deux jeux de styles, d’écrans et de tests pendant des mois.

## Ordre des lots

| Étape | Lots | Peut commencer quand |
|---|---|---|
| 1 | L0 Fondations | D2 a une réponse |
| 2 | L1 Navigation et réglages | L0 est validé |
| 3 | L2 Séance ; L6 Communauté et L7 Profil peuvent avancer à côté | L1 est validé |
| 4 | L3 Progrès ; L5 Aventure ; L9 première partie (connexion, inscription, premier écran, gabarits publics) | L2 est validé |
| 5 | L4 Accueil et planning | L3 est validé |
| 6 | L8 Coaching | L4 est validé |
| 7 | L9 seconde partie : les vraies captures du produit sur le site public (PUB-01, PUB-05, PUB-07) | L8 est validé |
| 8 | L10 Finitions et publication | Tous les autres sont validés |

L’Accueil vient **après** Séance et Progrès : il ne fait que montrer leurs résultats.

## Contenu des lots

| Lot | Problèmes | P0 | P1 | P2 | P3 |
|---|---|---|---|---|---|
| L0 Fondations | 17 | 0 | 4 | 10 | 3 |
| L1 Navigation et réglages | 21 | 3 | 7 | 10 | 1 |
| L2 Séance | 33 | 2 | 15 | 14 | 2 |
| L3 Progrès | 40 | 3 | 13 | 21 | 3 |
| L4 Accueil et planning | 34 | 1 | 13 | 16 | 4 |
| L5 Aventure | 18 | 1 | 6 | 9 | 2 |
| L6 Communauté | 17 | 1 | 5 | 8 | 3 |
| L7 Profil, TITAN+ et aide | 14 | 0 | 5 | 7 | 2 |
| L8 Coaching | 7 | 0 | 2 | 4 | 1 |
| L9 Entrée et site public | 21 | 0 | 4 | 12 | 5 |
| L10 Finitions et publication | 16 | 0 | 4 | 7 | 5 |
| **Total** | **238** | **11** | **78** | **118** | **31** |

### L0. Fondations

Jetons de la charte, composants, crête et graphiques, boîtes de dialogue et retour, règles d’écriture, contrôles automatiques.

- **Dépend de** : —
- **Fichiers principaux** : `design/jetons.json`, `css/titan/`, `js/ui/`, `mobile/src/theme/tokens.ts`, `mobile/src/components/`
- **Réussi quand** : Une page de démonstration montre chaque composant dans les six couleurs d’espace, sur Web, Android et iOS. Le contrôle automatique tourne sur les PR vers `design/hd3`. Les critères des problèmes DES se vérifient ici sur cette page, puis en L10 sur chaque écran.
- **Problèmes fermés** : DES-01, DES-02, DES-03, DES-04, DES-06, PLT-01, DES-05, DES-07, DES-08, DES-09, DES-10, DES-11, DES-12, PLT-05, PLT-07, DES-14, TXT-04

### L1. Navigation et réglages

Cinq entrées partout, en-tête, colonne d’ordinateur, notifications, vrai écran Réglages, redirections des anciennes adresses.

- **Dépend de** : L0
- **Fichiers principaux** : `js/app/shell.js`, `shell-nav.js`, `mobile/src/navigation/`, `SettingsScreen`, page `/reglages`, `netlify.toml`
- **Réussi quand** : Depuis n’importe quel écran, le retour va là d’où l’on vient. Chaque ancienne adresse arrive au bon endroit.
- **Problèmes fermés** : **NAV-01**, **NAV-02**, **NAV-03**, NAV-04, NAV-05, NAV-06, NAV-07, NAV-11, NAV-13, PLT-02, NAV-14, NAV-15, NAV-16, NAV-19, NAV-20, NAV-21, NAV-24, PRF-04, PRF-06, PRF-07, DES-13

### L2. Séance

Nouvelle séance, saisie de toutes les familles, en direct, résultat, balise allumée.

- **Dépend de** : L0, L1
- **Fichiers principaux** : `js/app/seance.js`, `live.js`, `sortie.js`, `sport-browser.js`, `moment.js` ; `RecordScreen`, `SessionFormScreen`, `LiveSessionScreen`, `GpsRecordScreen`, `SessionResultScreen`
- **Réussi quand** : Refaire une séance : trois touchers. Première séance : cinq. Aucune saisie perdue.
- **Problèmes fermés** : **SEA-14**, **SEA-15**, SEA-01, SEA-02, SEA-03, SEA-04, SEA-05, SEA-06, SEA-07, SEA-08, SEA-16, SEA-17, SEA-18, SEA-21, SEA-22, SEA-23, SEA-24, ACS-03, ACS-04, SEA-09, SEA-10, SEA-11, SEA-12, SEA-13, SEA-19, SEA-20, SEA-25, SEA-26, SEA-27, SEA-28, SEA-29, SEA-32, SEA-33

### L3. Progrès

Séances, détail, statistiques, records, mesures, carrière fusionnée.

- **Dépend de** : L0, L1, L2
- **Fichiers principaux** : `js/app/journal.js`, `semaine.js`, `records.js`, `carriere.js`, `analyses.js`, `rapports.js`, `vues.js` ; `ProgressScreen`, `JournalScreen`, `RecordsScreen`, `SessionDetailScreen`
- **Réussi quand** : La position de la liste est rendue au retour. Une phrase répond à « est-ce que je progresse ? ».
- **Problèmes fermés** : **PRO-01**, **PRO-02**, **PRO-03**, PRO-04, PRO-05, PRO-06, PRO-07, PRO-08, PRO-09, PRO-10, PRO-16, PRO-17, PRO-19, PRO-24, PRO-25, PRO-26, ACS-01, ACS-02, NAV-23, PRO-11, PRO-12, PRO-13, PRO-14, PRO-15, PRO-18, PRO-20, PRO-21, PRO-22, PRO-23, PRO-27, PRO-28, PRO-29, PRO-30, PRO-31, PRO-32, PRO-33, PRO-37, PRO-34, PRO-35, PRO-36

### L4. Accueil et planning

Accueil, semaine et mois, prévoir, objectifs, programmes.

- **Dépend de** : L2, L3
- **Fichiers principaux** : `js/app/qg.js`, `prevoir.js`, `planifier.js`, `objectifs.js`, `program.js`, `week-*.js` ; `HomeScreen`, `PlanScreen`, `GoalsScreen`
- **Réussi quand** : Première action de l’Accueil : une séance. 1,5 écran au plus sur téléphone.
- **Problèmes fermés** : **ACC-01**, ACC-02, ACC-03, ACC-04, ACC-05, ACC-06, ACC-07, ACC-08, ACC-09, ACC-10, PLA-01, PLA-02, PLA-03, PLA-04, ACC-11, ACC-12, ACC-13, ACC-14, ACC-15, ACC-16, ACC-17, ACC-18, ACC-19, NAV-17, PLA-05, PLA-06, PLA-07, PLA-08, PLA-09, PLA-12, ACC-20, ACC-21, PLA-10, PLA-11

### L5. Aventure

Carte plein écran, mission, quêtes, balise, carnet, démarrage automatique.

- **Dépend de** : L2
- **Fichiers principaux** : `js/app/aventure*.js`, `quetes-periodiques.js`, `saison.js`, `factions.js`, `story.js` ; `AdventureScreen`, `WorldScreen`, `SentiersScreen`, `CampScreen`
- **Réussi quand** : Un testeur dit ce qu’il doit faire ensuite en moins de cinq secondes.
- **Problèmes fermés** : **AVE-01**, AVE-02, AVE-03, AVE-04, AVE-05, AVE-06, AVE-07, AVE-08, AVE-09, AVE-10, AVE-11, AVE-12, AVE-13, AVE-14, AVE-15, NAV-18, AVE-17, AVE-18

### L6. Communauté

Fil, défis, clubs, amis, défi par lien.

- **Dépend de** : L1
- **Fichiers principaux** : `js/app/communaute*.js`, `duels.js`, `binome.js`, `cordee.js`, `clubs.js`, `classement.js`, `defi.js` ; `CommunityScreen`, `EventsScreen`, `CordeePanel`
- **Réussi quand** : Inviter quelqu’un : trois touchers. Aucune règle de confidentialité changée.
- **Problèmes fermés** : **COM-01**, COM-02, COM-03, COM-04, COM-05, COM-06, COM-07, COM-08, COM-09, COM-10, COM-11, COM-12, COM-13, COM-14, COM-15, COM-16, COM-17

### L7. Profil, TITAN+ et aide

Profil, personnalisation, carte publique, offre, aide et règles de calcul.

- **Dépend de** : L1
- **Fichiers principaux** : `js/app/profil.js`, `atelier.js`, `card.js`, `recours.js` ; `ProfileScreen`, `AtelierScreen`, `TitanPlusScreen`, `HelpScreen`
- **Réussi quand** : L’offre tient sur un écran et le prix vient de la boutique.
- **Problèmes fermés** : ABO-01, ABO-02, PRF-01, PRF-02, PRF-03, ABO-03, ABO-04, AID-01, AVE-16, PRF-05, PRF-08, PRF-09, PRF-10, PRF-11

### L8. Coaching

Mon coach, espace coach en tableau, programmes, messages.

- **Dépend de** : L0, L4
- **Fichiers principaux** : `js/app/coaching.js`, `coach-*.js`, `consultations.js` ; `CoachScreen`, `CoachFollows`, `CoachPrograms`
- **Réussi quand** : Un coach voit en un écran qui a besoin de lui.
- **Problèmes fermés** : COA-01, COA-02, COA-03, COA-04, COA-05, COA-06, COA-07

### L9. Entrée et site public

Accueil public, gabarits des guides, connexion, inscription, premier écran.

- **Dépend de** : L2, puis L8 pour les captures du site public
- **Fichiers principaux** : `tools/build-public-site.mjs`, `build-public-i18n.mjs`, `build-public-docs.mjs`, `js/app/auth.js`, `onboarding.js` ; `WelcomeScreen`, `OnboardingScreen`, `SignupScreen`, `LoginScreen`
- **Réussi quand** : Bouclier SEO vert. Le compte se propose après la première séance.
- **Problèmes fermés** : ENT-01, NAV-12, PUB-01, PUB-02, ABO-05, AID-02, ENT-02, ENT-03, ENT-04, ENT-05, ENT-06, PUB-03, PUB-04, PUB-05, PUB-06, PUB-07, ENT-07, NAV-25, NAV-26, PUB-08, PUB-09

### L10. Finitions et publication

Suppressions, textes en trois langues, petits et grands écrans, parcours GPS, publicité, fiches des boutiques, mise en ligne.

- **Dépend de** : L1 à L9
- **Fichiers principaux** : Pages et styles retirés, `sw.js`, `manifest.json`, `mobile/src/i18n/`
- **Réussi quand** : Contrôle final complet, accord écrit du propriétaire, mise en ligne.
- **Problèmes fermés** : NAV-08, NAV-09, NAV-10, TXT-01, NAV-22, PLT-03, PLT-04, PLT-06, SEA-30, TXT-02, TXT-03, AID-03, AID-04, PRF-12, PUB-10, SEA-31

## Validation de chaque lot

Un lot est terminé quand **tout** est vrai :

1. Chaque problème du lot est fermé par son critère « Validé quand » du [registre](03-registre-des-problemes.md), avec une capture.
2. Les écrans touchés ont été **regardés**, pas seulement capturés : 360, 390 et 412 px, 834 et 1440 px, texte normal et texte agrandi, et comparés à la maquette.
3. Quatre profils : nouveau, occasionnel, régulier, abonné ; et coach pour L8.
4. Quatre états par écran : chargement, vide, erreur, hors ligne.
5. Mots, hauteur et commandes sous les plafonds du document 09.
6. `pnpm run verify` vert ; parcours du lot verts ; axe sans violation ; aucun défilement horizontal ; aucune erreur dans la console.
7. Budget d’appels au serveur identique ou plus bas (`tests/d1-request-budget.test.mjs`, `tools/perf/web-request-budget.mjs`).
8. Le parcours humain du lot est refait sans connaître les adresses, et noté.

## Stratégie de tests

| Niveau | Action |
|---|---|
| Calculs et contrats | Gardés tels quels. Un nombre, un seuil ou une règle modifié est une alerte. Une phrase française changée dans `js/core/*` est permise : on met alors à jour la phrase attendue du test (par exemple `tests/fixtures/week-plan-v172.expected.json`), jamais ses nombres, et on recopie vers le natif avec `mobile/scripts/sync-web-core.mjs` |
| Styles | `tests/css-tokens.test.mjs` ne lit que `css/*.css` : l’étendre à `css/titan/`. Nouveau contrôle : aucune couleur, taille ou rayon hors des jetons ; plus de `<details>` ni de `<select>` de sport dans l’application |
| Textes | Nouveau contrôle : liste exacte des expressions interdites, avec ses exceptions, dans le document 04, « Vocabulaire » ; douze mots par phrase |
| Parcours Web | Réécrits lot par lot avec des repères stables (`role`, nom accessible, `data-test`), plus jamais une classe CSS. Un parcours n’est supprimé que si sa fonction l’est, et c’est écrit dans la PR |
| Images de référence | Une planche par écran et profil, rejouée par `tools/visual/capture.mjs` étendu |
| Natif | Tests jest existants, parcours Maestro existants mis à jour, captures sur émulateur Android et simulateur iOS par la CI (`android-native.yml`, `ios-native.yml`) |
| Vrais appareils | Un Android d’entrée de gamme, un Android récent, un petit iPhone, un iPhone récent, avant la publication |
| Personnes | Cinq sportifs qui ne connaissent pas TITAN, cinq tâches, sans aide. Seuil : quatre sur cinq réussissent chaque tâche |

Les cinq tâches : noter une course d’hier ; retrouver ta plus longue sortie ; dire si tu progresses ; prévoir une séance jeudi ; inviter quelqu’un.

## Risques

| Risque | Parade |
|---|---|
| Perdre une fonction en route | La [cartographie](04-architecture-cible.md) sert de liste de contrôle ; chaque ligne est cochée avec une capture |
| Référencement | Adresses et contenus publics inchangés ; bouclier SEO à chaque PR ; L9 isolé |
| Habitués désorientés | Un écran unique au premier lancement : « TITAN change. Tes séances sont dans Progrès. », jamais répété ; anciennes adresses et liens `titan://` conservés |
| Cache du site installé | Nouveau `CACHE_NAME` dans `sw.js`, test d’installation neuve et de mise à jour depuis la version actuelle |
| Lecture en plein soleil sur fond nuit | Grands chiffres, aucun gris faible pour une phrase, contrôle de contraste à chaque lot, essai dehors sur un vrai téléphone avant L10 |
| Dérive vers l’ancien style | Contrôle automatique des jetons, et relecture visuelle par une seule personne ou un seul agent responsable de la direction |
| Requêtes supplémentaires | Aucun écran n’ajoute d’appel sans mesure |

## Après la mise en ligne

Pendant quatorze jours, sur les mesures déjà autorisées par le consentement et déjà en place, sans nouveau pistage :

| Mesure | Attendu |
|---|---|
| Nouveaux comptes qui enregistrent une séance le premier jour | En hausse |
| Séances enregistrées par personne active et par semaine | Stable ou en hausse |
| Erreurs d’envoi et erreurs client | Pas plus qu’avant |
| Pages publiques : impressions, clics, pages indexées | Stables à 28 jours |
| Requêtes serveur par visite | Stables ou en baisse |

Retour arrière immédiat si l’enregistrement d’une séance, la connexion ou l’envoi différé échoue pour plus de quelques personnes.
