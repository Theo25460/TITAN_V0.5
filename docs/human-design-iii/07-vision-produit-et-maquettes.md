# 07. Vision produit et maquettes

## En une phrase

**TITAN est le carnet de sport qui dessine tes montagnes.** On note en trois touchers, on voit tout de suite si l’on progresse, et chaque séance fait avancer une aventure qui ne demande rien de plus.

## Ce que l’on doit ressentir

| Moment | Aujourd’hui | Demain |
|---|---|---|
| J’ouvre l’application | Je cherche | Je sais où j’en suis et quoi faire |
| Je finis une séance | Je remplis | C’est noté, et je suis content de le voir |
| Je me demande si je progresse | Je fouille | On me répond en une phrase |
| J’ouvre l’aventure | Je lis les règles | Je vois une carte et la prochaine balise |
| Je n’ai rien fait depuis dix jours | On me montre des zéros | On me propose une séance courte |

## Essayer

- **[Prototype cliquable](maquettes/prototype.html)** : ouvrir le fichier dans un navigateur. En haut, on change d’écran et de système (iPhone, Android, Web). Il ne contient que des données inventées et n’appelle aucun serveur.
- **[Toutes les maquettes](maquettes/ecrans/)** : téléphone et ordinateur.
- Feuille de style des maquettes : [titan.css](maquettes/titan.css). Dessin des écrans, de la crête et des graphiques : [ecrans.js](maquettes/ecrans.js).

## La charte TITAN, tenue partout

Le noir, les couleurs, la police, le logo et les tableaux des mondes ne changent pas. Règles d’emploi : [05](05-design-system-cible.md).

<img src="maquettes/planches/av-charte.webp" width="900" alt="Une couleur par espace, la même structure">

## Avant et après

**Accueil**

<img src="maquettes/planches/av-accueil.webp" width="900" alt="Accueil, aujourd’hui et cible">

**Nouvelle séance**

<img src="maquettes/planches/av-seance.webp" width="900" alt="Nouvelle séance, aujourd’hui et cible">

**Saisie**

<img src="maquettes/planches/av-saisie.webp" width="900" alt="Saisie, aujourd’hui et cible">

**Statistiques**

<img src="maquettes/planches/av-stats.webp" width="900" alt="Statistiques, aujourd’hui et cible">

**Records**

<img src="maquettes/planches/av-records.webp" width="900" alt="Records, aujourd’hui et cible">

**Planning**

<img src="maquettes/planches/av-planning.webp" width="900" alt="Planning, aujourd’hui et cible">

**Aventure**

<img src="maquettes/planches/av-aventure.webp" width="900" alt="Aventure, aujourd’hui et cible">

**Communauté**

<img src="maquettes/planches/av-communaute.webp" width="900" alt="Communauté, aujourd’hui et cible">

**TITAN+**

<img src="maquettes/planches/av-plus.webp" width="900" alt="TITAN+, aujourd’hui et cible">

**Ordinateur**

<img src="maquettes/planches/av-bureau.webp" width="900" alt="Ordinateur, aujourd’hui et cible">

**Accueil public**

<img src="maquettes/planches/av-site.webp" width="900" alt="Accueil public, aujourd’hui et cible">

## Structure des écrans, sans habillage

<img src="maquettes/planches/av-filaires.webp" width="900" alt="Structure filaire des six écrans principaux">

## Une même application, trois habitudes

<img src="maquettes/planches/av-plateformes.webp" width="900" alt="iPhone, Android et ordinateur">

## Six simplifications concrètes

1. **Quatorze entrées de menu deviennent cinq.** Les neuf autres n’ont pas disparu : elles sont là où l’on en a besoin.
2. **La page Semaine se coupe en deux.** Ce qui regarde en arrière va dans Statistiques, ce qui regarde devant dans Planning.
3. **Douze façons d’être ensemble deviennent trois** : un fil, des défis, des clubs.
4. **Le LIVE cesse d’être un produit** et devient un bouton : Démarrer.
5. **L’aventure ne s’explique plus.** Sept mots de jeu sur dix quittent l’écran, la carte prend leur place.
6. **Les règles quittent les écrans** et se retrouvent dans une seule page d’aide.

## Spécification écran par écran

Une décision par ligne. Ce qui n’est pas écrit ici n’est pas à l’écran.

### Accueil (/aujourdhui, tab-qg)

<img src="maquettes/ecrans/accueil.webp" width="190" alt=""> <img src="maquettes/ecrans/accueil-android.webp" width="190" alt=""> <img src="maquettes/ecrans/vide.webp" width="190" alt=""> <img src="maquettes/ecrans/sport1.webp" width="190" alt="">

<img src="maquettes/ecrans/b-accueil.webp" width="640" alt="">

De haut en bas :

1. **En-tête** : le jour (« Jeudi »), cloche, portrait. Ni salutation, ni image, ni niveau.
2. **Semaine** : très grand chiffre « 2 jours sur 4 », à droite le temps actif. Dessous, la crête des 12 dernières semaines, la semaine en cours en cyan. Le tableau du monde en cours ouvre l’écran sur 196 px, assombri, et se fond dans la nuit. Dessous, les sept jours. Toucher la crête ouvre les Statistiques, toucher les jours ouvre le Planning.
3. **Aujourd’hui** : un seul bloc teinté. Séance prévue : nom, durée, « Démarrer » et « Déjà fait ». Rien de prévu : « Refaire » la séance la plus probable (même jour de semaine, sinon la plus fréquente). Séance déjà faite aujourd’hui : le bloc disparaît.
4. **Un objectif** : nom, barre, ce qu’il reste (« 72 km, encore 28 en 8 jours »). Celui dont l’échéance est la plus proche. Sans objectif : rien.
5. **Aventure** : vignette de 56 px, nom de la mission, « Encore 1 jour de sport pour la balise 4 ».
6. **Dernières séances** : deux rangées, « Tout voir ».
7. **Un ami** : une rangée avec « Bravo », seulement s’il y a une activité des 48 dernières heures.

Données : `TitanData`, `TitanProgress`, `TitanWeekPlan`, `TitanProgram` (colonnes de semaines), `TitanAdventureCampaigns`, et, pour la rangée « Un ami » et le point de la cloche, **une** lecture de `titan_social_overview` gardée en mémoire et partagée avec la Communauté. Elle remplace les lectures que l’Accueil n’a plus à faire (intention du jour, saison, quête commune, objectif mondial, classement). Le total d’appels de l’Accueil ne doit pas augmenter : `tests/d1-request-budget.test.mjs`.

États : *première visite* (crête vide en pointillé, « Commence par ta séance d’aujourd’hui », bouton « Noter une séance ») ; *une séance* (« Ton premier sommet », suite proposée) ; *régulier* ; *retour après absence* (« Content de te revoir. On reprend doucement ? », séance courte proposée, aucune mention de la durée d’absence) ; *hors ligne* (bandeau).

Ordinateur : colonne de gauche (semaine, crête de 26 semaines, tableau des séances), colonne de droite (aujourd’hui, jours, objectif, aventure, ami). Tout tient dans 1440 × 900.

### Nouvelle séance (/training, tab-record)

<img src="maquettes/ecrans/nouvelle.webp" width="190" alt="">

Feuille ouverte par le bouton central, par-dessus l’écran courant.

1. **Refaire** : jusqu’à trois tuiles qui défilent (icône, nom, « 8 km, 45 min »). Séances les plus fréquentes des 8 dernières semaines, plus les routines de musculation.
2. **Sports** : huit, les siens d’abord, puis les plus courants.
3. **Tous** (recherche plein écran, 260 sports) et **Importer** (fichier GPX).

Toucher un sport ouvre la saisie. L’adresse directe `/training` montre la même chose en pleine page.

### Saisie (/training?sport=…, SessionForm)

<img src="maquettes/ecrans/saisie.webp" width="190" alt=""> <img src="maquettes/ecrans/muscu.webp" width="190" alt="">

1. En-tête : retour, nom du sport, « Changer ».
2. Segments **Déjà faite** / **En direct** (seulement si le sport s’y prête). Le segment ouvert est celui de la dernière séance de ce sport ; « Déjà faite » la première fois. En direct : quatre mesures possibles en gris, « Démarrer » en bas, « Réglages de la séance » à côté.
3. **Quand** : Maintenant, Hier, Autre jour.
4. Les deux mesures du sport en grands champs, préremplies en gris avec la dernière fois. L’allure se calcule sous les champs.
5. **Ressenti** : curseur 1 à 10, valeur nommée. Facultatif, sans l’écrire.
6. **Boutons d’ajout** : + Dénivelé, + Fréquence cardiaque, + Cadence, + Note, + Matériel… selon `TitanSportContracts`. Ceux utilisés la dernière fois sont déjà ouverts.
7. Bouton « Enregistrer la séance » fixé en bas, au-dessus du clavier.

Erreur : sous le champ, au moment d’enregistrer, le champ fautif prend le focus. Brouillon gardé à chaque frappe (`titan_…` existant ou `sessionStorage`).

**Musculation** : nom de la routine ; par exercice, un tableau *série, dernière fois, kg, rép., coche*. Toucher « dernière fois » recopie. Cocher lance le repos (durée de l’exercice), compte à rebours fixe en bas avec −15 et +15. « Ajouter une série » recopie la précédente. RIR et RPE par série : dans les options de l’exercice.

**Escalade** : une ligne par cotation, compteur − et +, résultat (à vue, après essai) en option.

**Sports de jeu et de combat** : durée, ressenti, résultat du match s’il existe.

### En direct (LiveSession, GpsRecord, /seance-live)

<img src="maquettes/ecrans/direct.webp" width="190" alt="">

Plein écran sombre, aucune barre. En haut : sport, état du GPS s’il est utilisé. Au centre : la mesure qui compte, en 104 px (distance pour une sortie, temps sinon). Dessous : quatre mesures au plus (distance, allure, dénivelé, fréquence ; ou exercice, série, repos). En bas : Pause, Tour, Arrêter (appui de 600 ms, avec un bouton de confirmation équivalent pour l’accessibilité). Le chrono part au toucher de « Démarrer », sans compte à rebours obligatoire. Sous une minute : « Garder cette séance ? ».

**Terminer** (feuille, après l’arrêt) : le temps en grand ; les mesures que l’appareil n’a pas prises (la distance d’une course suivie sur le Web, par exemple), préremplies avec la dernière fois ; le ressenti ; « Enregistrer ». Dessous, « Reprendre » et « Abandonner », avec une confirmation qui nomme la séance. C’est la suite actuelle de `js/app/live.js` (rapport, « Vérifier et enregistrer », « Abandonner »), en un écran. Puis le résultat.

Les moteurs `TitanLiveEngine`, `gps-engine`, `gps-session` et le service Android restent inchangés. L’intention n’est plus demandée : la séance part avec `atteindre`, sans objectif ni parcours, soit exactement la valeur par défaut d’aujourd’hui. Le règlement serveur (`titan_live_settle_v1`) ne change donc pas. Une icône « Réglages de la séance » à côté de « Démarrer » ouvre une feuille avec ce qui reste utile à quelques-uns : objectif de durée ou de distance, tours, annonces audio, et l’intention.

Sur le Web, une ligne dit : « Garde l’écran allumé ». Pas de GPS promis si le drapeau est fermé.

### Résultat (SessionResult)

<img src="maquettes/ecrans/resultat.webp" width="190" alt=""> <img src="maquettes/ecrans/balise.webp" width="190" alt="">

Un écran, dans cet ordre :

1. Tracé, ou icône du sport.
2. La mesure principale en 64 px, puis deux ou trois mesures.
3. **Une phrase** : record, comparaison avec la dernière semblable, ou régularité. Rien si rien n’est intéressant.
4. Une ligne d’avancement : « +312 XP », et la balise si elle avance.
5. « Terminer ». Icône Partager en haut à droite.

Hors ligne : même écran, « +312 XP » remplacé par « XP comptée à la prochaine connexion ». Refus du serveur : phrase d’explication et « Corriger ».

Visiteur : une ligne « Crée ton compte pour garder cette séance », bouton « Créer mon compte ».

Si une balise est gagnée, l’appel de validation existant est lancé et le **moment Balise allumée** suit « Terminer » : la carte, la balise qui s’éclaire, deux phrases d’histoire, « Continuer ». Un toucher l’abrège. Une seule fois.

### Séances (/journal, Progress)

<img src="maquettes/ecrans/seances.webp" width="190" alt="">

Segments Séances, Statistiques, Records en haut de l’onglet Progrès ; l’onglet rouvre la dernière vue choisie.

Recherche et filtre de sport sur une rangée, icône calendrier. Par mois : total discret, puis rangées (jour, icône, nom, détail, mesure à droite, petit signe si record). Chargement par mois. Menu de l’écran : Archives.

Calendrier : un mois, icône du sport dans la case, zones de 48 px.

Ordinateur : liste à gauche, détail à droite, flèches haut et bas.

### Détail d’une séance (/journal?session=…, SessionDetail)

<img src="maquettes/ecrans/detail-long.webp" width="190" alt="">

1. Retour, date, Partager, menu (Corriger, Archiver, Signaler une anomalie).
2. Tracé si la séance en a un.
3. Nom, mesure principale, puis grille de six mesures au plus.
4. Phrase de comparaison (`TitanQuestions`, comparables existants).
5. Découpage : kilomètres en points reliés ou séries en tableau.
6. Note et ressenti.
7. « Refaire cette séance ».

Le retour rend la liste à la même position. Aucune mention du serveur, d’un identifiant ou d’une règle.

### Statistiques (/stats, /carriere, Progress)

<img src="maquettes/ecrans/stats-long.webp" width="190" alt=""> <img src="maquettes/ecrans/statsvide.webp" width="190" alt=""> <img src="maquettes/ecrans/stats-android.webp" width="190" alt="">

<img src="maquettes/ecrans/b-stats.webp" width="640" alt="">

1. Deux étiquettes : **sport** (Tous, puis les siens) et **période** (4 semaines, 3 mois, 6 mois, 1 an, Depuis le début). Elles restent actives dans Records et Séances. **Regarder** une période est gratuit, quelle que soit sa longueur : ce sont déjà les données du carnet. **Comparer** deux périodes (4, 12 ou 26 semaines) et ouvrir un bilan détaillé restent dans TITAN+, comme aujourd’hui : un bouton « Comparer » et un bouton « Bilan », avec un petit repère TITAN+ ; l’offre s’ouvre au toucher. Droits et limites viennent du serveur et de `TitanAnalysisViews`, inchangés.
2. **Trois réponses**, chacune : phrase, courbe, « Voir plus ».
   - Tous les sports : régularité (crête), temps par sport (barres), le programme (une ligne par sport, une colonne par semaine). Le programme ferme aussi la vue d’un sport : « Et la muscu suit : 11 semaines sur 12 ».
   - Endurance : volume, allure à distance comparable, plus longue sortie.
   - Force : charge maximale déclarée par exercice, volume, nombre de séries par exercice.
   - Technique : meilleure cotation par mois, volume.
   - Jeu, mobilité : temps, régularité, ressenti.
3. **Totaux** de la période : quatre chiffres.
4. Autres mesures (pas, fréquence, dénivelé, charge) : liste de liens vers une page « mesure ».

Tout vient de `TitanQuestions`, `TitanDisciplineAnalysis`, `TitanProgress`, `career.js`. Aucune formule nouvelle.

Sans assez de données : courbe grisée d’exemple, marquée « Exemple », et « Encore une course pour tracer ta première courbe ».

### Records (/records)

<img src="maquettes/ecrans/records.webp" width="190" alt="">

1. Étiquette de sport.
2. **Le dernier record** : nom, valeur en 40 px, gain, date, « Partager ».
3. Liste : nom, valeur, gain et date. Course : 1 km, 5 km, 10 km, semi, marathon si calculés, puis plus longue sortie. Musculation : par exercice.
4. Une page par record : courbe des records successifs et séances correspondantes.

### Planning (/prevoir, /objectifs, Plan, Goals)

<img src="maquettes/ecrans/planning.webp" width="190" alt=""> <img src="maquettes/ecrans/prevoir.webp" width="190" alt=""> <img src="maquettes/ecrans/objectif.webp" width="190" alt="">

<img src="maquettes/ecrans/b-planning.webp" width="640" alt="">

1. « 21 au 27 décembre », « 2 sur 4 faites », flèches, bouton Mois, bouton +.
2. **Sept lignes** : jour, icône, nom, détail. Faite : coche. Aujourd’hui : « Démarrer ». Vide : « Repos » et +. Une séance non faite reste affichée en gris, sans commentaire, et se déplace.
3. **Objectifs** en cours, puis **Programme** en cours, puis « Nouvel objectif », « Créer un programme ».

*Prévoir une séance* (feuille) : jour, sport, durée ou distance, « Répéter chaque semaine ».
*Objectif* (page) : chiffre, barre, reste à faire en séances, courbe cumulée face au rythme attendu, Modifier, Archiver.
*Programme* : objectif, date, jours par semaine ; proposition de semaines modifiable ; variante à comparer en dernière étape.

Mois par défaut sur ordinateur, déplacement à la souris et au clavier. Une séance proposée par un coach porte son portrait.

Le lundi, une ligne : « Semaine dernière : 3 sur 4, 3 h 10 ». Elle disparaît une fois vue.

### Aventure (/adventure)

<img src="maquettes/ecrans/aventure.webp" width="190" alt=""> <img src="maquettes/ecrans/carnet.webp" width="190" alt="">

<img src="maquettes/ecrans/b-aventure.webp" width="640" alt="">

1. **Carte du monde plein écran**, déplaçable. Balises allumées, balises allumées et chemin parcouru en mousse, balise en cours plus grande et en blanc, suivantes en noir cerclé de blanc. En haut : nom du monde, « 3 balises sur 9 », changer de monde, carnet.
2. **Une feuille posée en bas** : nom de la mission, une phrase de consigne (« Bouge 2 jours et note comment tu t’es senti »), segments d’avancement, un bouton « Faire une séance », un lien « 2 autres quêtes cette semaine ».

Règles d’affichage : un compteur, en **jours de sport** ou en minutes restantes. Le serveur compte des jours, pas des séances : deux séances le même jour n’en font qu’un, et l’écran ne doit jamais dire « encore 2 séances ». Il est calculé par `TitanAdventureCampaigns` et `TitanAdventureEffort`. Si plusieurs conditions existent, on n’affiche que la plus en retard. Gardien : même feuille, son portrait à gauche.

**Démarrage.** Une séance ne compte que si elle est enregistrée après le départ **et** datée du jour du départ ou d’un jour suivant (`titan_adventure_evidence`, `js/renaissance-engine.js`). Un seul mécanisme, sans question : l’appel `start` existant (La vallée de l’Aube, route `rhythm`) part une fois, au premier de ces deux moments : juste avant l’envoi de la première séance, ou à la première ouverture de l’onglet Aventure.

| Cas | Ce qui se passe |
|---|---|
| Première séance datée d’aujourd’hui | Elle compte pour la première balise |
| Première séance datée d’hier ou d’avant | Elle s’enregistre normalement ; le résultat n’affiche rien sur l’aventure ; la mission dit « Ta prochaine séance compte pour la première balise » |
| Visiteur sans compte | Le départ se fait sur l’appareil, avec les mêmes règles |
| Visiteur qui crée son compte | `start` part sur le serveur **avant** la reprise de ses séances (`importGuestSessions`). La séance du jour recompte ; une balise déjà vue n’est pas rejouée |
| Historique existant, aventure jamais ouverte | Départ à la première ouverture de l’onglet, même phrase que ci-dessus |
| L’appel échoue | La séance s’enregistre quand même, l’appel est retenté |

Ce départ automatique est la décision D3 du plan. Monde suivant : une question, deux réponses (Régularité, Observation), pas de règles.

*Balise* (feuille) : numéro, nom, date, séance qui l’a allumée, texte de l’histoire.
*Quêtes* : trois au plus, une rangée chacune, récompense à droite. Les gains se réclament tout seuls par l’appel existant.
*Carnet* : grade et progression, insignes, distinctions (l’actuel Panthéon), personnages, histoires par monde, saison et faction en une ligne si elles existent. Une page **Rencontres** garde tous les gestes actuels des récits secondaires (choisir un chemin, préparer, répondre à l’énigme, récupérer) et une page **Camp de base** garde la construction : rien n’est gelé, on y vient par envie. Une rencontre prête met un point sur l’icône du Carnet.
*Pas* : les lieux des Sentiers sont des points discrets de la carte, découverts sans action.

Ordinateur : carte à gauche sur toute la hauteur, mission et quêtes à droite.

### Communauté (/social)

<img src="maquettes/ecrans/fil.webp" width="190" alt=""> <img src="maquettes/ecrans/defis.webp" width="190" alt=""> <img src="maquettes/ecrans/club.webp" width="190" alt=""> <img src="maquettes/ecrans/amis.webp" width="190" alt="">

<img src="maquettes/ecrans/b-fil.webp" width="640" alt="">

En-tête : titre, Amis (avec le nombre de demandes). Segments **Fil**, **Défis**, **Clubs**.

*Fil* : les moments partagés, du plus récent au plus ancien. Portrait, nom, date, icône du sport ; titre ; une ligne de détail ; « Bravo » avec le total. C’est exactement ce que le serveur connaît d’un moment : `title` (90 caractères), `detail` (140), `sport`, bravos, auteur. Pour que le fil soit intéressant, la feuille de partage **préremplit** la ligne de détail avec les chiffres de la séance (« 62 km en 2 h 41, 1 180 m de dénivelé »), modifiable. Tracé, photo et réponse demanderaient une évolution du serveur : hors de cette version. Sans ami : « Le sport à plusieurs », « Inviter quelqu’un », puis un défi ouvert.

*Défis* : en cours (nom, avancement de chacun en barres courtes, jours restants), reçus (Relever, Refuser), puis « Lancer un défi ». Trois sortes : Ensemble (duo, cordée, quête commune, objectif mondial), Face à face, Par lien. Formulaire d’un défi entre amis : avec qui ; quoi (temps d’effort, jours, séances, distance) ; **l’objectif**, prérempli avec une valeur raisonnable ; combien de jours (1 à 31, 7 par défaut) ; et le **sport**, obligatoire pour une distance. Le serveur refuse un défi sans objectif. « Face à face » et « Ensemble » utilisent la même fonction : seul l’affichage change (l’un compare, l’autre additionne). Deux nombres au plus par ligne.

*Clubs* : deux objets différents dans la même vue, sans mélanger leurs règles.

| | Ton équipe (l’ancienne guilde) | Tes clubs |
|---|---|---|
| Combien | Une | Plusieurs |
| On y voit | L’effort de la semaine, la part de chacun, la discussion | Le nom, la description, le nombre de membres, les annonces des responsables |
| Les autres membres | Visibles : pseudo et minutes | **Jamais visibles**, même leur nom |
| On y entre | Avec un code | Avec un code, ou par la recherche si le club l’autorise |
| En plus, si le drapeau est ouvert | | Agenda, saison, rencontres |

Sans équipe : « Créer une équipe » et « J’ai un code ». Sans club : « Rejoindre un club » et « Créer un club ». Une phrase sous chaque bouton de création : « Un objectif commun et une discussion. » ; « Des annonces, sans que les membres se voient. »

*Amis* : demandes en tête, puis deux vues. **Cette semaine** : chaque ami avec ses jours actifs (`week_days`), rien si la personne ne partage pas ses statistiques. **Classement** : le classement existant, avec son accord de participation, son score (régularité et progrès sur 28 jours) et son filtre de sport ; son calcul est expliqué dans l’Aide. Aucun rang mondial n’existe : n’en invente pas. « Inviter » ouvre la feuille de partage. Un ami : profil partagé, Défier, Retirer, Bloquer, Signaler.

Confidentialité : règles serveur et réglages actuels strictement inchangés.

### Profil (/profile)

<img src="maquettes/ecrans/profil.webp" width="190" alt="">

Portrait de 88 px avec cadre, nom, « Niveau 14, Gardien ». **Mon année** : crête de 52 semaines, trois chiffres. Vitrine : trois insignes. Quatre rangées : Mon coach, Personnaliser, Carte publique, TITAN+. Roue en haut à droite.

### Réglages (/reglages)

<img src="maquettes/ecrans/reglages.webp" width="190" alt="">

Quatre groupes. *Sport* : Mes sports, Jours visés par semaine, Sources (état lisible). *Application* : Notifications, Langue, Animations. *Mes données* : Importer, Exporter, Envois en attente (si présents), Confidentialité. *Compte* : Nom et e-mail, Mot de passe, Abonnement, Aide, Informations légales, Se déconnecter, Supprimer mon compte. La valeur actuelle est écrite à droite de chaque ligne. « Langue » : trois langues dans l’application native ; absente du Web connecté, qui reste en français. Il n’existe pas de réglage d’unités : n’en ajoute pas.

### Personnaliser (/boutique, Atelier)

<img src="maquettes/ecrans/atelier.webp" width="190" alt="">

Aperçu fixe en haut (portrait, cadre, ambiance, carte). Catégories : Portrait, Cadre, Ambiance, Carte. Grille ; sous chaque objet, une seule mention : prix en crédits, « Niveau 25 », ou une coche. « Choisir » apparaît quand l’aperçu change. Solde de crédits en haut à droite.

### TITAN+ (/profile#titan-plus, TitanPlus)

<img src="maquettes/ecrans/plus.webp" width="190" alt="">

Titre « Prends du recul sur ton entraînement », puis la crête de l’année. Quatre avantages : comparer deux périodes jusqu’à 26 semaines, bilans détaillés du mois et de l’année à télécharger, 20 routines (5 en gratuit) et 10 vues enregistrées, aucune publicité. En une ligne plus discrète, les deux autres droits existants : 20 sportifs suivis dans l’espace coach, quatre pièces à emprunter. Prix venant de la boutique, jamais écrit en dur. Un bouton. Une phrase : « Aucun avantage dans l’aventure ni dans les défis. »
Web : le bouton mène à Google Play. iOS : l’offre n’apparaît que si `TitanPlusIos` peut vraiment vendre. Coach et Coach Ultra : dans l’espace coach et sur la page publique.

### Mon coach (/coaching, CoachFollows)

Sans coach : absent de la navigation ; dans le Profil, « Inviter mon coach ». Avec coach : portrait, dernier message, champ de réponse, séance proposée (Ajouter au planning, En discuter), check-in de la semaine s’il est demandé, « Ce que mon coach voit ».

### Espace coach (/coaching, coachs)

<img src="maquettes/ecrans/b-coach.webp" width="560" alt="">

Onglets **Sportifs**, **Programmes** (seulement si `screens.coach_programs` est ouvert), **Messages**. Tableau des sportifs : nom, crête de 12 semaines, cette semaine, prévu, dernière séance, action suggérée (« Répondre », « Proposer une séance », rien). Tri « à voir d’abord ». Un sportif : semaine, historique partagé, messages, notes. Tout ce que `coach-*.js` calcule reste disponible dans la page du sportif ou du programme.

### Aide (/service)

Recherche, dix questions, « Nous écrire », « Voter pour la suite », page « Comment sont calculés les chiffres » (toutes les règles retirées des écrans).

### Entrée

<img src="maquettes/ecrans/bienvenue.webp" width="190" alt="">

*Bienvenue* (native) : photo de montagne, « Tous tes sports. Un seul carnet. », Créer mon compte, J’ai déjà un compte.
*Par quoi commences-tu ?* : neuf sports, recherche, Importer. Pas de réglage de rythme avant la première séance.
*Créer un compte* : Google, e-mail, mot de passe, accord. *Connexion* : Google, e-mail, mot de passe, oubli.
Le mode sans compte reste. Le compte se propose sur le premier résultat.

### Site public

<img src="maquettes/ecrans/b-site.webp" width="560" alt="">

Accueil : titre « Tous tes sports. Un seul carnet. », une phrase, « Noter ma première séance » et « Google Play », deux téléphones avec de vrais écrans devant le tableau de la vallée, assombri. Puis trois sections illustrées (noter, comprendre, partir à l’aventure), les questions existantes, le pied de page. Titres de référencement, descriptions, canoniques, données structurées, versions anglaise et allemande : conservés. Un titre visible différent du titre actuel passe par `tools/seo/approvals.json`.
Guides : nouveau gabarit de lecture, mêmes textes et mêmes adresses. Pages légales : habillage seulement.

### États communs

<img src="maquettes/ecrans/hors.webp" width="190" alt=""> <img src="maquettes/ecrans/notifications.webp" width="190" alt="">

| État | Règle |
|---|---|
| Chargement | Squelette sans texte après 300 ms, contenu précédent gardé si possible |
| Vide | Ce que l’écran deviendra, une phrase, un bouton |
| Erreur de lecture | « Impossible de charger tes séances. » et Réessayer, le reste de l’écran vit |
| Erreur d’envoi | Séance gardée, bandeau « 1 séance en attente », détail dans Réglages |
| Hors ligne | Bandeau d’une ligne ; Accueil, Séances et saisie utilisables |
| Session expirée | Retour à la connexion, saisie conservée, puis retour au même écran |
| Page introuvable | « Ce chemin ne mène nulle part. » et Accueil |
| Suppression | Une confirmation qui nomme l’objet, annulation possible quand le serveur le permet |
