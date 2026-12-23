# 04. Architecture cible

## Le raisonnement

Un sportif ouvre TITAN pour quatre raisons : **noter** ce qu’il vient de faire, **savoir** quoi faire aujourd’hui, **voir** s’il progresse, **jouer et partager**. Tout le reste est occasionnel.

TITAN range aujourd’hui ses fonctions par date de livraison. Le menu en liste quatorze, la page « Toutes les fonctions » quarante. L’architecture cible les range par moment d’usage. Cinq entrées suffisent.

Quatre règles tranchent tous les cas :

1. **Une chose a une seule place.** Pas de raccourci en double, pas de résumé d’une page dans une autre.
2. **Quotidien : un toucher. Hebdomadaire : deux. Rare : trois.** Au-delà, on revoit la place.
3. **Aucun volet dépliant pour ranger.** Si une information compte, elle se voit. Si elle ne compte pas, elle part. Un détail ouvre une vraie page.
4. **Une fonction qui n’a pas de données ne s’affiche pas.** Pas de ligne vide, pas de zéro.

## Arborescence

```
Accueil
├─ Semaine en cours ──────────── Planning
│                                ├─ Prévoir une séance (feuille)
│                                ├─ Mois
│                                ├─ Objectif (page) · Nouvel objectif (feuille)
│                                └─ Programme (page) · Créer un programme
├─ Séance du jour ────────────── Séance en direct ou saisie préremplie
├─ Notifications (cloche)
└─ Portrait ──────────────────── Profil
                                 ├─ Mon coach
                                 ├─ Personnaliser
                                 ├─ TITAN+
                                 ├─ Carte publique
                                 └─ Réglages (roue)
                                    ├─ Mes sports · Notifications · Apparence · Langue
                                    ├─ Sources (Garmin, Santé Connect) · Importer · Exporter
                                    ├─ Confidentialité · Compte · Se déconnecter
                                    └─ Aide · Nous écrire · Informations légales

Progrès
├─ Séances      liste, recherche, calendrier ── Détail d’une séance ── Corriger · Partager · Refaire
├─ Statistiques sport + période ─────────────── Une mesure (page)
└─ Records      par sport ───────────────────── Un record (page)

Séance (+)      feuille : Refaire · Sports · Tous les sports · Importer un GPX
├─ Déjà faite   formulaire ── Résultat ── Balise allumée (si gagnée)
└─ En direct    plein écran ── Terminer (mesures manquantes, ressenti) ── Résultat

Aventure        carte du monde + mission
├─ Une balise (feuille)
├─ Quêtes de la semaine (feuille)
├─ Changer de monde
└─ Carnet : grade, balises et histoires, insignes, personnages, rencontres, camp de base

Communauté
├─ Fil ─────── Une activité
├─ Défis ───── Un défi · Lancer un défi (feuille)
├─ Clubs ───── Ton équipe : semaine, membres, discussion · Un club : annonces
└─ Amis (icône) : cette semaine · classement · inviter · demandes

Espace coach (coachs seulement)
├─ Sportifs ── Un sportif : semaine, historique, messages, proposer une séance
├─ Programmes (si le drapeau est ouvert)
└─ Messages
```

Le menu du Web passe de quatorze entrées à cinq. L’application native passe d’une soixantaine d’écrans déclarés à une quarantaine : quatre disparaissent, une quinzaine deviennent une vue d’un autre écran. Aucune fonction n’est supprimée du serveur.

## Navigation par plateforme

| | Téléphone (Web, Android, iOS) | Tablette et fenêtre moyenne (700 à 1 099 px) | Ordinateur (1 100 px et plus) |
|---|---|---|---|
| Entrées | Barre du bas : Accueil, Progrès, **+ Séance**, Aventure, Communauté | Rail d’icônes à gauche, mêmes entrées, mêmes noms | Colonne de 232 px : bouton « Nouvelle séance », Accueil, Planning, Progrès, Aventure, Communauté |
| Profil | Portrait en haut à droite de l’Accueil | En bas du rail | En bas de la colonne, avec Réglages. Espace coach au-dessus si la personne est coach |
| Notifications | Cloche à gauche du portrait, sur l’Accueil ; nombre de demandes sur l’icône Amis de la Communauté | En haut à droite | En haut à droite |
| Nouvelle séance | Feuille depuis le bas | Fenêtre centrée de 560 px | Fenêtre centrée de 560 px, touche N |
| Écran de détail | Pleine page, retour en haut à gauche, geste du système | Pleine page | Panneau de droite dans Séances et Records, pleine page ailleurs |
| Pendant une séance en direct | Aucune barre | Aucune barre | Aucune barre |

**Android** : fond de barre teinté, pastille autour de l’icône active, libellés de 12 sp, retour prédictif, feuilles modales du système.
**iOS** : barre translucide, grand titre qui se réduit au défilement, feuilles à demi-hauteur, glissé depuis le bord gauche pour revenir, retours haptiques.
**Web** : vraies adresses, bouton retour du navigateur respecté, raccourcis clavier N (séance), / (recherche), Échap (fermer).

La barre du bas reste visible sur les écrans de détail, sauf saisie, séance en direct, résultat et feuilles.

## Cartographie des fonctions

Lecture : *C* conservé, *S* simplifié, *F* fusionné, *D* déplacé, *R* reconstruit, *X* retiré de l’interface (données et règles serveur intactes).

| Fonction actuelle | Où elle est aujourd’hui | Où elle va | |
|---|---|---|---|
| Enregistrer une séance | Onglet Séance, « Manuel » | Séance (+), « Déjà faite » | R |
| Refaire une séance | Séance, plus bas | En tête de la feuille Séance, Accueil, détail | D |
| LIVE | Séance, LIVE, intention, départ | Séance (+), « En direct » | R |
| Sortie GPS (Web, absente en production) | /sortie | « En direct » pour les sports de plein air | F |
| Vue aventure pendant l’effort, Voies, Écho, Élan | LIVE | Moteur et règlement serveur conservés. Plus de choix obligatoire : l’intention est dans « Réglages de la séance ». Les gains apparaissent au résultat, la collection dans le Carnet | X |
| Camp de base (construire) | LIVE, natif Camp | Carnet, page Camp de base, construction conservée | D |
| Fin du LIVE : ressenti, mesures, vérifier, abandonner | LIVE | « Terminer », un écran entre l’arrêt et le résultat | R |
| Import GPX | Séance, second onglet ; Journal | Séance (+), Importer ; Réglages, Importer | F |
| Importer l’historique (TITAN, CSV, Strava) | Profil, Journal | Réglages, Importer | D |
| Routines de musculation | Séance | Séance (+), « Refaire » et choix de routine dans la saisie | F |
| Mes parcours, itinéraire, points | Journal, Parcours | Séance (+) en plein air, « Suivre un parcours » ; carte unique avec les points | F |
| Résultat | Feuille après l’enregistrement | Un seul écran de résultat | R |
| Journal | Onglet Journal | Progrès, Séances | C |
| Calendrier | Journal | Progrès, Séances (icône) et Planning, Mois | F |
| Archives | Journal | Progrès, Séances, menu | D |
| Semaine | Menu et sous-onglet | Progrès, Statistiques | R |
| Prévu et réalisé | Semaine et Planning | Planning | F |
| Bilan de la semaine, ajustement | Semaine | Planning, une ligne le lundi | S |
| Tendances et comparaisons, analyse par discipline | Volets de Semaine | Progrès, Statistiques | D |
| Vues enregistrées (TITAN+) | Semaine | Statistiques, étiquette de filtre enregistrée | S |
| Bilan du mois et de l’année, Rétro, images | Semaine, Carrière, natif Rétro | Progrès, icône Partager ; Profil, « Mon année » | F |
| Records | Menu et sous-onglet | Progrès, Records | R |
| Carrière | Menu et sous-onglet | Statistiques, période « Depuis le début » | F |
| Échelle des grades | Carrière, Profil | Aventure, Carnet | D |
| Maîtrise par sport, « TITAN DNA » | Natif Progrès, Profil | Niveau par sport dans le Profil ; le terme disparaît | S |
| Mes pas | QG, natif Mes pas | Statistiques, mesure « Pas » ; source dans Réglages | F |
| Objectifs | Menu et sous-onglet | Planning ; un objectif sur l’Accueil | D |
| Semaine type, cadence | Planning, natif Semaine type | Planning, « Répéter chaque semaine » ; jours visés dans Réglages, Mes sports | F |
| Blocs d’entraînement | Planning | Planning, Programme | S |
| Comparer deux scénarios | Planning | Éditeur de programme, dernière étape | D |
| Intention du jour, énergie, créneau, dix minutes | QG, natif « Mon suivi » | Retirés. La durée courte devient une suggestion « 10 min » dans Refaire quand rien n’est prévu | X |
| Écho d’il y a un an, chapitres de vie, capsules | Natif | Accueil, une ligne quand il y a un souvenir. Capsules : lecture conservée dans le Carnet, plus de création mise en avant | S |
| Campagne, chapitres, balises | Aventure, Chapitre | Aventure, carte et mission | R |
| Gardiens, préparatifs, voies, choix | Aventure | Dans la mission, une seule consigne à la fois | S |
| Rencontres secondaires, énigmes, indices | Aventure | Carnet, page Rencontres, avec tous les gestes actuels (choisir, préparer, répondre, récupérer) | D |
| Quêtes périodiques | Aventure, Quêtes ; QG | Feuille « Quêtes de la semaine », trois au plus | S |
| Quête commune, objectif mondial, expédition | QG, Quêtes, Communauté | Communauté, Défis, « Ensemble » | F |
| Sentiers (pas) | Aventure, Sentiers | Lieux posés sur la carte du monde | F |
| Carnet, personnages, histoires | Aventure, Carnet | Carnet | C |
| Saisons | QG, « Mon suivi » | Carnet, ligne « Saison » | D |
| Titres et insignes | Profil, Carnet | Carnet ; trois en vitrine du Profil | F |
| Amis, demandes, code, lien | Communauté | Communauté, Amis | R |
| Moments | Communauté | Communauté, Fil | R |
| Défis | Communauté | Défis, « Ensemble » ou « Face à face » | F |
| Défis par lien (duels) | Communauté | Défis, « Inviter par lien » | F |
| Binôme (duo) | QG, Communauté | Défis, « Ensemble » à deux | F |
| Grande Cordée | Communauté | Défis, « Ensemble » en petit groupe | F |
| Classement entre amis | QG, Communauté | Amis, vue Classement ; accord, score et filtre inchangés | F |
| Panthéon (galerie de distinctions, ce n’est pas un classement) | Communauté | Carnet, Distinctions | D |
| Guilde | Communauté | Clubs, « Ton équipe » : discussion, membres et objectif de la semaine conservés | S |
| Clubs : annonces, code, recherche | Communauté | Clubs, « Tes clubs ». Les membres restent invisibles entre eux | C |
| Agenda, saison et rencontres de club (drapeaux fermés) | Communauté | Page du club, seulement si le drapeau est ouvert | C |
| Factions | Communauté | Carnet, ligne « Faction », pour qui en a une | X |
| Votes et feuille de route | Communauté | Aide, « Voter pour la suite » | D |
| Profil public, carte à partager | Profil, Atelier | Profil, Carte publique avec aperçu | S |
| Atelier | Menu | Profil, Personnaliser | S |
| TITAN+ | Atelier, /titan-plus | Profil, TITAN+ ; page publique séparée | R |
| Coaching, côté sportif | Menu | Profil, Mon coach ; séances proposées dans le Planning | R |
| Espace coach | Même page | Entrée dédiée, coachs seulement | R |
| Assistance | Menu | Réglages, Aide | S |
| Recours, signalements | Pages rares | Aide | C |
| Toutes les fonctions, TITAN sur le site, visite, guide | Partout | Supprimés | X |
| Garmin, Santé Connect | Profil, Sources | Réglages, Sources | C |
| Rappels | Profil | Réglages, Notifications | C |
| Animations réduites | Menu, Réglages | Suit le téléphone ; Réglages, Apparence | S |
| Publicité : bannière | Natif, bas du QG | Selon D8. Recommandé : fin de Séances et de Statistiques | D |
| Publicité : plein écran après une séance | Natif, au toucher de « Terminer » du résultat | Selon D8. Recommandé : retirée de ce moment | D |
| Publicité récompensée (iPhone) | Atelier | Personnaliser, même place et même drapeau | C |
| « À vérifier : même séance ? » (doublons entre sources) | Journal, détail | Séances : signe sur la rangée ; détail : une question, deux réponses ; compté par la cloche | S |
| Retrait d’un lot importé | Import | Réglages, Importer, « Imports précédents » | C |
| Reprise des séances du mode découverte | Après l’inscription | Même mécanisme, proposé une fois sur l’Accueil : « Reprendre tes 2 séances ? » | S |
| « Depuis ta dernière visite » | Communauté | Remplacé par la cloche : même lecture, une ligne par nouvelle | F |
| Trois raccourcis épinglés | Toutes les fonctions, QG | Retirés : les cinq entrées suffisent. Le choix enregistré n’est pas effacé | X |
| Mes trois indicateurs | Profil, QG | Statistiques, « Totaux » : les quatre chiffres se choisissent au même endroit | D |
| Bandeau « confirme ton adresse » | Toutes les pages | Accueil et Réglages, Compte : une ligne, jamais pendant une saisie | S |
| Images à partager (natif ShareStory) | Résultat, détail | Icône Partager du résultat et du détail | C |

## Adresses Web

Aucune adresse ne disparaît. Celles qui sont référencées ne changent pas.

| Adresse actuelle | Devient |
|---|---|
| /aujourdhui | Accueil |
| /training, ?sport=, ?mode=manual, ?mode=import | Feuille Séance, saisie, import. Mêmes paramètres |
| /seance-live, /sortie | « En direct » |
| /journal, ?session=, ?sport=, ?du=, ?au=, ?q=, ?archives= | Progrès, Séances. `?session=` ouvre le détail et **entre dans l’historique du navigateur** |
| /stats | Progrès, Statistiques. Nouveaux paramètres `?sport=` et `?periode=` |
| /carriere | Redirection vers /stats?periode=tout |
| /records | Progrès, Records |
| /objectifs | Planning, objectifs |
| /prevoir | Planning |
| /adventure et ses ancres | Aventure ; #quetes, #sentiers, #carnet ouvrent la feuille ou la page voulue |
| /social, ?ami=, ?guilde=, ?invitation=, #defis, #inviter | Communauté ; chaque lien ouvre la bonne vue |
| /defi, /athlete, /u/… | Inchangées |
| /profile | Profil ; #preferences mène à /reglages, #personnage à /boutique, #collection au Carnet, #maitrise reste dans le Profil. **Ces renvois se font en JavaScript** dans la page Profil, avec un parcours automatique : la partie après # n’arrive jamais au serveur |
| **/reglages** (nouvelle) | Réglages, non indexée comme les autres pages connectées |
| /boutique | Personnaliser |
| /titan-plus | Page publique, inchangée. L’offre dans l’application s’ouvre dans /profile#titan-plus |
| /coaching | Mon coach ou Espace coach selon la personne |
| /service | Aide |
| /fonctions | Redirection vers /service |

Toute redirection d’adresse se déclare dans `netlify.toml` et dans `tools/seo/manifest.json`.

Deux pages ne font pas partie de l’application et gardent leur présentation : `admin.html` (outil interne) et `dynamic-page.html`. Elles chargent encore `design-system.css`, `icons.css` et `tracking.css` : avant de retirer ces feuilles, copie ce qu’elles utilisent dans `css/admin.css`.

Pages publiques : la production contient depuis le 23/12/2026 des pages que les captures de l’audit ne montrent pas (18 outils de calcul sous `/outils-sport`, une page « Alternative à Strava », un carnet à imprimer). Elles suivent le gabarit « guide » ou « outil », sans changement d’adresse ni de texte.

## Fonctions derrière un drapeau

Relevé de la production le 23/12/2026. Un drapeau fermé veut dire : l’entrée n’existe pas à l’écran, sans message ni place vide. N’ouvre aucun drapeau. Construis et teste les deux états, et fais les captures de référence avec les drapeaux **réels**.

| Drapeau fermé en production | Ce qu’il cache dans la nouvelle interface |
|---|---|
| `screens.gps` | Web : le suivi GPS. « En direct » reste un chronomètre, la distance se saisit dans « Terminer » |
| `screens.nav_b1` | Ancien essai de navigation. Remplacé par les cinq entrées, à retirer du code en L10 |
| `screens.coach_programs`, `coach_groups`, `coach_cycle_report` | Onglet Programmes, groupes, bilans de cycle de l’espace coach |
| `screens.coach_followup`, `coach_feedback`, `coach_review` | Suivi des propositions, retours et relectures dans la page d’un sportif |
| `screens.club_agenda`, `club_season`, `club_match` | Agenda, saison et rencontres dans la page d’un club |
| `screens.cordee_suite`, `cordee_relay` | Suites de la Grande Cordée dans un défi « Ensemble » |
| `screens.garmin_dailies` | Pas quotidiens venus de Garmin |

Tous les autres drapeaux `screens.*` lus par le code étaient ouverts. Relis leur état au début du chantier : c’est une lecture du serveur, à demander au propriétaire.

## Routes natives

| Route actuelle | Devient |
|---|---|
| Tabs : QG, Progress, Record, Adventure, Profile | Tabs : QG (Accueil), Progress (Progrès), Record (Séance), Adventure (Aventure), Community (Communauté). La variante écrite derrière `screens.nav_b1` dans `Tabs.tsx` aide, mais elle met Journal en deuxième onglet et cache Progrès : il faut remettre Progrès à cette place, pas seulement changer les libellés |
| Profile | Pile, depuis le portrait |
| Journal, Records, Career | Segments de Progress ; les routes restent pour les liens profonds |
| Steps | Statistiques, mesure Pas |
| Goals, Plan | Planning |
| SessionForm, SessionEdit, SessionDetail, SessionResult, LiveSession, GpsRecord | Conservées, écrans refaits. GpsRecord et LiveSession partagent un seul écran d’effort |
| Routes, RoutePlanner, Places, Route | Une carte des parcours |
| World, Sentiers, Camp | Aventure et Carnet |
| Community, Events | Communauté |
| Coach | Profil, Mon coach ; Espace coach pour un coach |
| ShareStory | Conservée, ouverte par Partager |
| Capsules, Retro | Carnet ; Profil, « Mon année » |
| Atelier, PublicCard, TitanPlus | Profil |
| Settings, Account, Privacy, Notifications, Sports, Sources, Garmin, HealthConnect, HistoryImport, Pending, DeleteAccount, Legal, About, Help, Feedback, SaveAccount | Réglages et ses pages |
| Tour, Guide, Fonctions, WebHub | Supprimées. Leurs liens profonds ouvrent l’Aide |
| Welcome, Login, Signup, Forgot, Onboarding | Conservées, simplifiées |

Les liens `titan://` existants continuent de fonctionner (`mobile/src/navigation/linking.ts`).

## Vocabulaire

Un mot par notion, le même dans les trois langues et sur toutes les plateformes.

| On écrit | On n’écrit plus |
|---|---|
| Accueil | QG |
| Séance | Activité, entraînement, sortie (sauf « sortie longue ») |
| En direct | LIVE, TITAN LIVE, Séance live |
| Progrès, Séances, Statistiques, Records | Journal, Semaine, Carrière, Tendances, Maîtrise, TITAN DNA |
| Planning, Objectif, Programme | Prévoir, Planifier, Semaine type, Cadence, Bloc, Scénario, Repère, Cap |
| Monde, Balise, Mission, Quête | Chapitre, Voie, Écho, Élan, Borne, Souffle, Observatoire, Camp de base, Passeur, Préparatif, Piste |
| Niveau, Grade, XP, Crédits, Insigne | Maîtrise, XP officiels |
| Fil, Défi, Équipe, Club, Ami | Moment, Duel, Expédition, Guilde, Cercle |
| Personnaliser | Atelier, Boutique |
| Mon coach, Espace coach | Coaching, Suivi sportif |
| Aide | Assistance, Support |

**Contrôle automatique.** Un test refuse, dans les textes affichés de l’application, ces expressions exactes : « QG », « TITAN LIVE », « Séance live », « TITAN DNA », « guilde », « XP officiels », « balise prête », « admissible », « synchronisé », « à trancher », « hors programme », « écart », « préparatif », « Souffle », « Élan », « Écho », « Voie d’effort », « Observatoire ». Les mots courants de la colonne de droite (semaine, titre, journal, sortie, duo, cordée) ne sont **pas** interdits partout : ils ne doivent simplement plus nommer une entrée, un onglet ou un titre d’écran. Exceptions du test : les histoires (`adventure-chronicles.js`), les pages publiques, `admin.html`.

Un personnage ou un lieu peut garder son nom propre dans une histoire (« la Gardienne des courants »). Il ne nomme jamais une fonction ni un compteur.

**Noms des mondes** : La vallée de l’Aube, L’archipel des Marées, Les forges d’Obsidienne, La citadelle des Aurores. Les autres variantes trouvées dans `js/core/adventure-chronicles.js`, `adventure-rpg.js`, `adventure-quests.js` et `gps-session.js` sont à aligner. Les identifiants (`aube`, `marees`, `forge`, `aurores`) ne changent pas.

## Notifications

La cloche rassemble ce qui attend une réponse ou mérite un merci : demande d’ami, invitation à un défi ou un club, bravo reçu, message du coach, séance proposée, balise allumée. Une ligne, une action. Les données viennent des lectures existantes : pas de nouvel appel permanent, le point jaune se calcule avec ce que la page a déjà chargé. `/notifications` redirige aujourd’hui vers l’accueil ; elle ouvrira cette liste.
