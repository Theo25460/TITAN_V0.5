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
                                    ├─ Mes sports · Notifications · Apparence · Langue · Unités
                                    ├─ Sources (Garmin, Santé Connect) · Importer · Exporter
                                    ├─ Confidentialité · Compte · Se déconnecter
                                    └─ Aide · Nous écrire · Informations légales

Progrès
├─ Séances      liste, recherche, calendrier ── Détail d’une séance ── Corriger · Partager · Refaire
├─ Statistiques sport + période ─────────────── Une mesure (page)
└─ Records      par sport ───────────────────── Un record (page)

Séance (+)      feuille : Refaire · Sports · Tous les sports · Importer un GPX
├─ Déjà faite   formulaire ── Résultat ── Balise allumée (si gagnée)
└─ En direct    plein écran ── Résultat

Aventure        carte du monde + mission
├─ Une balise (feuille)
├─ Quêtes de la semaine (feuille)
├─ Changer de monde
└─ Carnet : grade, balises et histoires, insignes, personnages

Communauté
├─ Fil ─────── Une activité
├─ Défis ───── Un défi · Lancer un défi (feuille)
├─ Clubs ───── Un club : semaine, messages, agenda, membres
└─ Amis (icône) : liste classée par semaine · Ajouter · Demandes

Espace coach (coachs seulement)
├─ Sportifs ── Un sportif : semaine, historique, messages, proposer une séance
├─ Programmes
└─ Messages
```

Le menu du Web passe de quatorze entrées à cinq. L’application native passe d’une soixantaine d’écrans déclarés à une quarantaine : quatre disparaissent, une quinzaine deviennent une vue d’un autre écran. Aucune fonction n’est supprimée du serveur.

## Navigation par plateforme

| | Téléphone (Web, Android, iOS) | Tablette et fenêtre moyenne (700 à 1 099 px) | Ordinateur (1 100 px et plus) |
|---|---|---|---|
| Entrées | Barre du bas : Accueil, Progrès, **+ Séance**, Aventure, Communauté | Rail d’icônes à gauche, mêmes entrées, mêmes noms | Colonne de 232 px : bouton « Nouvelle séance », Accueil, Planning, Progrès, Aventure, Communauté |
| Profil | Portrait en haut à droite des cinq écrans racines | En bas du rail | En bas de la colonne, avec Réglages. Espace coach au-dessus si la personne est coach |
| Notifications | Cloche à gauche du portrait | En haut à droite | En haut à droite |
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
| Vue aventure pendant l’effort, Voies, Écho, Élan, Camp de base | LIVE | Moteur et règlement serveur conservés. Plus de choix obligatoire : l’intention est dans « Réglages de la séance ». Les gains apparaissent au résultat, la collection dans le Carnet | X |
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
| Rencontres secondaires, indices | Aventure | Carnet, lecture seule | D |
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
| Classement entre amis | QG, Communauté | Amis, liste classée par semaine | F |
| Panthéon, classement mondial | Communauté | Amis, portée « Tous » | F |
| Guilde | Communauté | Clubs | F |
| Clubs, saisons, rencontres, agenda | Communauté | Clubs | C |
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
| Publicité (native) | Emplacements actuels | Mêmes règles. Jamais sur Accueil, saisie, direct, résultat ou aventure ; emplacement en fin de Séances et de Statistiques | C |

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
| /profile | Profil ; #preferences redirige vers /reglages, #personnage et #collection vers le Carnet, #maitrise vers le Profil |
| **/reglages** (nouvelle) | Réglages, non indexée comme les autres pages connectées |
| /boutique | Personnaliser |
| /titan-plus | Page publique, inchangée. L’offre dans l’application s’ouvre dans /profile#titan-plus |
| /coaching | Mon coach ou Espace coach selon la personne |
| /service | Aide |
| /fonctions | Redirection vers /service |

Toute redirection se déclare dans `netlify.toml` et dans `tools/seo/manifest.json`.

## Routes natives

| Route actuelle | Devient |
|---|---|
| Tabs : QG, Progress, Record, Adventure, Profile | Tabs : QG (Accueil), Progress (Progrès), Record (Séance), Adventure (Aventure), Community (Communauté). La variante déjà écrite derrière `screens.nav_b1` dans `Tabs.tsx` sert de base |
| Profile | Pile, depuis le portrait |
| Journal, Records, Career | Segments de Progress ; les routes restent pour les liens profonds |
| Steps | Statistiques, mesure Pas |
| Goals, Plan | Planning |
| SessionForm, SessionEdit, SessionDetail, SessionResult, LiveSession, GpsRecord | Conservées, écrans refaits. GpsRecord et LiveSession partagent un seul écran d’effort |
| Routes, RoutePlanner, Places, Route | Une carte des parcours |
| World, Sentiers, Camp | Aventure et Carnet |
| Community, Events | Communauté |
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
| Niveau, Grade, XP, Crédits, Insigne | Rang, Titre, Maîtrise, XP officiels |
| Fil, Défi, Club, Ami | Moment, Duel, Duo, Cordée, Expédition, Guilde, Cercle |
| Personnaliser | Atelier, Boutique |
| Mon coach, Espace coach | Coaching, Suivi sportif |
| Aide | Assistance, Support |

Un personnage ou un lieu peut garder son nom propre dans une histoire (« la Gardienne des courants »). Il ne nomme jamais une fonction ni un compteur.

**Noms des mondes** : La vallée de l’Aube, L’archipel des Marées, Les forges d’Obsidienne, La citadelle des Aurores. Les autres variantes trouvées dans `js/core/adventure-chronicles.js`, `adventure-rpg.js`, `adventure-quests.js` et `gps-session.js` sont à aligner. Les identifiants (`aube`, `marees`, `forge`, `aurores`) ne changent pas.

## Notifications

La cloche rassemble ce qui attend une réponse ou mérite un merci : demande d’ami, invitation à un défi ou un club, bravo reçu, message du coach, séance proposée, balise allumée. Une ligne, une action. Les données viennent des lectures existantes : pas de nouvel appel permanent, le point jaune se calcule avec ce que la page a déjà chargé. `/notifications` redirige aujourd’hui vers l’accueil ; elle ouvrira cette liste.
