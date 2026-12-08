# M1 — Benchmark sourcé et principes comportementaux

Recherche documentaire du 7 décembre 2026, menée par un agent séparé (aucune conclusion de M1 lui a été donnée).

## 0. Méthode et limites (à lire avant le tableau)

- **Pages non affichées.** Le chargement direct de strava.com, nike.com, habitica.com et duolingo.com a échoué depuis le conteneur (domaines non résolus par le proxy). Aucun compte créé, aucune application installée.
- **Ce qui a été lu.** Les **extraits indexés** par le moteur de recherche de pages officielles (site, centre d'aide, fiche de store), le 07/12/2026. Dans le tableau, « observé » signifie « observé dans l'extrait indexé de cette page », **pas un parcours testé à l'écran**.
- **Remplacements.** SportQuest et Morfit introuvables sous ces noms : remplacés par Life Reset (trouvée), Fitness RPG / Walking RPG (Shikudo) et Zombies, Run!. Duolingo : le parcours « essayer avant le profil » n'est pas confirmé par une page d'aide actuelle ; Canva est ajouté comme référence vérifiable.
- **Aucun chiffre de conversion** n'a été trouvé ni avancé. Toutes les « idées transposables » sont des **hypothèses**.
- **Prochaine étape avant décision produit :** autoriser ces domaines pour la session, puis parcours manuels datés avec captures.

## 1. Parcours comparés

| Produit | URL consultée | Plateforme | Étape observable | Friction | Avantage | Limite | Idée transposable à TITAN | Risque |
|---|---|---|---|---|---|---|---|---|
| Strava | strava.com/register/free ; support.strava.com/en-us/articles/15401564 ; …/15402187 | Web, iOS, Android | Inscription gratuite (Google, Apple, e-mail, code par e-mail) ; « Subscription Preview » de 30 jours activé sur certains comptes gratuits, sans paiement (article du 10/09/2026) | Compte demandé avant la valeur (absence de mode invité **non vérifiable**) | Inscription en un geste ; valeur payante découverte sans carte | Pas de rendu direct | — (non retenu : TITAN ne change ni droits ni offres en M1) | Effet de perte à la fin d'un aperçu |
| Nike Run Club | nike.com/membership/free-running-training-apps ; fiches stores | iOS, Android | Appli gratuite ; compte « Nike Member » requis pour ~300 courses guidées | Compte transverse obligatoire | Promesse concrète et chiffrée | Écrans non vus | **Montrer un échantillon concret consultable sans compte** → retenu (aperçu « Essayer un exemple ») | Confondre valeur et collecte |
| Hevy | hevyapp.com/features/gym-workout-routines ; fiche App Store | iOS, Android, Web | Bibliothèque publique de 26 programmes filtrables | Limites du gratuit contradictoires entre pages | Modèle prêt à l'emploi | Import sans compte non vérifié | Séances modèles multisport ouvertes en essai (backlog) | Grille gratuite/payante floue |
| Intervals.icu | intervals.icu ; /pricing ; forum | Web | « Get Started Free » ; liaison Garmin/Strava ou aucune ; import .fit manuel | E-mail, nom, mot de passe ; doublons connus | Valeur immédiate par l'import | Forum daté | Import local en invité : **existe déjà** dans TITAN (journal, mode découverte) | Données de santé/localisation |
| Habitica | habitica.com ; /register ; /static/faq | Web, iOS, Android | « Check off tasks to level up your Avatar » ; guide après inscription ; mécaniques punitives conseillées plus tard | Compte avant de jouer | RPG introduit **par paliers** | Wiki non officiel | **Couche aventure facultative, montrée en second** → retenu (interrupteur dans l'aperçu, désactivé par défaut) | Gamification punitive trop tôt |
| Life Reset (remplace SportQuest/Morfit) | apps.apple.com/us/app/-/id6478942469 | iOS | Objectifs → « daily quests, XP, streaks » ; abonnement requis, essai 7 jours | Paywall annoncé dès la fiche | Promesse RPG lisible | Avis, pas d'évaluation | Promesse en verbes d'action (quête = séance réelle) | Paywall précoce, séries (interdites chez TITAN) |
| Fitness RPG (Shikudo) | fiches App Store / Google Play | iOS, Android | Pas → énergie → héros ; gratuit avec achats | Avis : publicités, plafonds ressentis injustes (non vérifié) | Effort → récompense immédiate | Avis seulement | **Rendre la règle effort → XP lisible et dire qu'elle est plafonnée pour tous** → retenu | Règles opaques |
| Zombies, Run! | support.zombiesrungame.com ; fiche App Store | iOS, Android | Missions gratuites débloquées une par semaine | Rythme imposé | Le récit donne envie | Sources datées | — | Attente artificielle |
| Duolingo (hors sport) | blog.duolingo.com ; support.duolingo.com ; /privacy | Web, iOS, Android | « Create a profile to save your progress » ; profil public par défaut | Perte éventuelle sans profil **non vérifiable** | Valeur avant compte | Aide illisible | **Le compte comme service qui garde un vrai travail** → déjà vrai chez TITAN (séances de découverte rattachables), rendu plus visible | Profil public par défaut (contraire au privé par défaut de TITAN) |
| Canva (hors sport) | canva.com/help/ai-tools-pages ; /help/sign-up-log-in | Web | Outils utilisables sans éditeur, compte exigé **au moment du résultat** | Blocage au résultat | Effort investi avant le compte | Non testé | **Annoncer la condition avant l'effort** → retenu (libellés « Sans compte : … » avant la saisie) | Piège perçu |
| NORMAL (analogie physique) | quechoisir.org (enquête du 07/10/2025) ; presse ; Wikipedia | Magasins | « Boutiques ludiques » ; parcours décrit comme une « chasse au trésor » ; ~100 nouveautés/semaine (presse) | Parcours imposé (presse) | Découverte séquentielle | Site officiel non consulté ; **intentions commerciales non déduites** | Vitrine en séquence de découvertes, **chaque zone atteignable directement** → retenu (zones de l'accueil, ancre `#essayer`) | Labyrinthe sans sortie = « Obstructing » (EDPB) |

## 2. Principes comportementaux, sources, et usage dans M1

[S] résultat scientifique ; [P] observation de praticien ; [R] texte réglementaire.

| Principe | Source | Type | Problème TITAN | Écran / changement M1 | Hypothèse | Métrique | Garde-fou | Réfutation |
|---|---|---|---|---|---|---|---|---|
| Charge cognitive, loi de Hick | Hick 1952, doi:10.1080/17470215208416600 ; nuance : Scheibehenne et al. 2010, doi:10.1086/651235 (effet moyen ~0) ; NN/g « Minimize Cognitive Load » | S + P | Accueil long, 4 CTA identiques | Aperçu limité à 6 sports + « Les 260 sports » | 6 choix suffisent à trouver « son » sport | part des visiteurs qui touchent un sport | catalogue complet à un lien | taux de clic « Les 260 sports » élevé |
| Divulgation progressive | NN/g 2006 progressive-disclosure ; NN/g onboarding-tutorials (70 participants) | P | Un non-RPG voit l'XP d'abord | Couche aventure derrière un interrupteur | Le suivi seul suffit à convaincre un non-RPG | compréhension MREC-04 | interrupteur visible, libellé « facultative » | non-RPG qui ne comprend pas la valeur |
| Défauts / architecture du choix | Johnson & Goldstein 2003, doi:10.1126/science.1091721 ; EDPB 03/2022 | S + R | — | Aventure **désactivée** par défaut, statistiques facultatives non cochées | — | — | défaut protecteur | — |
| Effet IKEA, progression dotée | Norton et al. 2012, doi:10.1016/j.jcps.2011.08.002 ; Nunes & Drèze 2006, doi:10.1086/500480 | S | — | **Non utilisé** : aucune progression offerte, aucune avance fictive | — | — | interdit par le cahier M1 | — |
| Curiosité | Loewenstein 1994, Psychological Bulletin 116(1) (DOI à vérifier) | S (revue) | La promesse « aventure » est abstraite | « Voir aussi la couche aventure » | L'interrupteur attire les profils RPG | part d'activation de l'interrupteur | pas de teasing trompeur | — |
| Réciprocité par valeur réelle | Regan 1971, doi:10.1016/0022-1031(71)90025-4 | S | Valeur demandée avant donnée | Aperçu complet sans compte ni e-mail | Une vraie valeur rend la suite légitime | clic « Enregistrer une vraie séance » | aucune contrepartie demandée | — |
| Rétroaction immédiate | Hattie & Timperley 2007, doi:10.3102/003465430298487 ; NN/g heuristique 1 | S + P | Toucher un sport ne montrait rien | La carte se met à jour sous le choix (téléphone : juste en dessous) | Comprendre « effort → résultat » en < 45 s | temps 1re interaction utile (MREC) | aucune animation requise | participants qui ne voient pas le changement |
| Preuve sociale | Goldstein, Cialdini & Griskevicius 2008, doi:10.1086/586910 | S | Pas de chiffres d'usage publiables | **Aucune preuve sociale ajoutée** (pas de chiffre réel autorisé) | — | — | jamais de chiffre inventé | — |
| Interfaces trompeuses | EDPB lignes directrices 03/2022 v2.0 ; DSA art. 25 (applicabilité à faire valider) ; FTC 2022 « Bringing Dark Patterns to Light » ; Mathur et al. 2019, doi:10.1145/3359183 | R + S | — | Contrôle MREC-16 | — | — | refus et sortie visibles | — |

## 3. Consentement et mesure d'audience (France)

- CNIL, délibérations 2020-091 et 2020-092 du 17/09/2020 (refuser aussi simple qu'accepter ; retrait aussi simple que l'accord) : https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/lignes-directrices-modificatives-et-recommandation
- CNIL, « Cookies : solutions pour les outils de mesure d'audience » (exemption stricte ; cookies ~13 mois, données 25 mois max) : https://www.cnil.fr/fr/cookies-solutions-pour-les-outils-de-mesure-daudience
- CNIL, recommandation applications mobiles (modifiée avril 2025) : https://www.cnil.fr/sites/cnil/files/2025-04/recommandation-applications-mobiles-modifiee.pdf

Vérification : extraits indexés du 07/12/2026, pages non affichées. **Relire la version en vigueur** avant toute décision de conformité ; GA4 (Google) n'entre pas dans l'exemption : il reste derrière l'accord explicite existant (`js/ga4-consent.js`), ce que M1 conserve.
