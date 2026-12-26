# 06. Parcours utilisateurs

Seize parcours ont été faits au doigt simulé, en n’utilisant que les éléments visibles, sans taper d’adresse. Les touchers sont comptés depuis l’écran d’accueil, hors bandeau de consentement et hors frappe des chiffres. Toucher un champ compte pour un. Les valeurs du Web viennent du journal de ces sessions ; celles de l’application sont estimées en lisant les écrans de l’aperçu ; celles de la cible sur le [prototype](maquettes/prototype.html).

## Avant et après

| Parcours | Web aujourd’hui | Application aujourd’hui | Cible |
|---|---|---|---|
| Découvrir TITAN | 0 toucher, 6,5 écrans à lire | 0, un écran | **0 toucher**, 1 écran |
| Créer un compte | 4 touchers et 5 champs ou cases | 2 touchers, 3 champs, 1 case | **2 touchers, 2 champs, 1 case** |
| Comprendre l’application | Page « Débuter », aide, astuces « À savoir » | Visite de 4 étapes, guide de 12 étapes | **0 toucher** |
| Enregistrer sa première séance | 7 touchers, 2 défilements | 6 touchers | **5 touchers** |
| Enregistrer une séance habituelle | 5 touchers et la saisie complète | 4 touchers | **3 touchers** |
| Partir en direct | 4 touchers et une page de 2 163 px | 3 touchers | **2 ou 3 touchers** |
| Retrouver une ancienne séance | 2 touchers et 3,5 écrans de défilement | 2 touchers | **2 touchers**, calendrier ou recherche |
| Comprendre sa progression | 3 touchers et 3,5 écrans de défilement | 2 touchers et 6,8 écrans | **2 touchers** |
| Consulter ses records | 2 touchers et 4 filtres | 2 touchers | **2 touchers** |
| Créer un objectif | 4 touchers | 4 touchers | **3 touchers** |
| Planifier un entraînement | 5 touchers | 6 touchers | **4 touchers** |
| Découvrir l’aventure | 2 touchers et 940 px de défilement | 1 toucher | **1 toucher** |
| Ajouter un ami | 3 touchers et un saut de 2 637 px | 3 touchers, mais Communauté introuvable | **3 touchers** |
| Participer à un défi | 5 touchers | 4 touchers | **4 ou 5 touchers** |
| Découvrir l’abonnement | 3 touchers et 11,5 écrans | 3 touchers et 1,3 écran | **2 touchers**, 1 écran |
| Modifier ses réglages | 2 touchers et 1 087 px de saut | 2 ou 3 touchers | **2 touchers** |

Le nombre de touchers baisse peu : TITAN n’est pas lent, il est **illisible**. Le vrai gain est ailleurs. Dix de ces parcours exigent aujourd’hui un défilement, un saut dans la page ou un volet à deviner. Aucun dans la cible.

## Mots et hauteur des écrans

| Écran | Aujourd’hui (Web, 390 px) | Cible |
|---|---|---|
| Accueil | 303 mots, 3,4 écrans, 50 commandes | 97 mots, 1,4 écran, 19 commandes |
| Nouvelle séance | 134 mots, 2 écrans, 31 commandes | 26 mots, une feuille, 17 commandes |
| Saisie course | 134 mots, 1,9 écran, 37 commandes | 26 mots, 1 écran, 11 commandes |
| Statistiques | 750 mots, 6,2 écrans, 48 commandes | 65 mots, 1,2 écran, 11 commandes |
| Records | 409 mots, 5,3 écrans, 43 commandes | 66 mots, 1,1 écran, 17 commandes |
| Planning | 399 mots, 3,4 écrans, 26 commandes | 73 mots, 1 écran, 9 commandes |
| Aventure | 304 mots, 3,2 écrans, 26 commandes | 38 mots, 1 écran, 9 commandes |
| Communauté | 484 mots, 4,6 écrans, 101 commandes | 46 mots par vue, 13 commandes |
| Profil | 174 mots, 2,2 écrans, 120 commandes | 43 mots, 1 écran, 9 commandes |
| TITAN+ | 1 032 mots, 11,5 écrans | 60 mots, 1 écran, 4 commandes |

Les valeurs cibles sont mesurées sur les maquettes, avec des données comparables. Une vraie application en comptera un peu plus : le plafond accepté est de 20 % au-dessus.

## Parcours par parcours

### 1. Découvrir TITAN

<img src="captures/parcours/a-01.webp" width="150" alt=""> <img src="captures/web-mobile/fonctionnalites-visitor.webp" width="150" alt=""> &nbsp;→&nbsp; <img src="maquettes/ecrans/b-site.webp" width="300" alt="">

- **Aujourd’hui** : Accueil public, bandeau de consentement, défilement.
- **On hésite** : Quatre boutons concurrents. « Essayer un exemple » ou « Commencer gratuitement » ? Un temps de course affiché est un « exemple fictif ».
- **Ça casse** : Aucune image de l’application. On quitte la page sans savoir à quoi elle ressemble.
- **Entre plateformes** : Le site montre des ruines, l’application une montagne.
- **Cible** : Deux vrais écrans du produit, une phrase, un bouton « Noter ma première séance ». Google Play en second.

### 2. Créer un compte

<img src="captures/web-mobile/login-visitor.webp" width="150" alt=""> <img src="captures/parcours/v-06.webp" width="150" alt=""> &nbsp;→&nbsp; <img src="maquettes/ecrans/hors.webp" width="150" alt=""> <img src="maquettes/ecrans/bienvenue.webp" width="150" alt="">

- **Aujourd’hui** : Commencer, sport, connexion demandée, « Créer un compte », formulaire de 1 372 px.
- **On hésite** : La page de connexion propose quatre chemins à la fois.
- **Ça casse** : Mentions « Obligatoire » et « Facultatif » devant les cases. Le but de départ (noter une course) n’est plus rappelé.
- **Entre plateformes** : Formulaire natif deux fois plus court.
- **Cible** : Le compte se propose après la première séance, pour la garder. E-mail, mot de passe, une case. Google en premier.

### 3. Comprendre l’application

<img src="captures/android/guide.webp" width="150" alt=""> <img src="captures/android/tour.webp" width="150" alt=""> &nbsp;→&nbsp; <img src="maquettes/ecrans/vide.webp" width="150" alt=""> <img src="maquettes/ecrans/sport1.webp" width="150" alt="">

- **Aujourd’hui** : Lire. Sur le Web, une astuce par page ; dans l’application, une visite puis un guide.
- **On hésite** : QG, territoire, balise, maîtrise, cadence : les mots arrivent avant l’usage.
- **Ça casse** : Personne ne lit douze écrans avant de courir.
- **Entre plateformes** : Trois systèmes d’aide différents.
- **Cible** : Aucun mode d’emploi. L’Accueil montre une montagne et un bouton ; la première séance fait apparaître le reste.

### 4. Enregistrer sa première séance

<img src="captures/parcours/a-07.webp" width="150" alt=""> <img src="captures/parcours/a-12.webp" width="150" alt=""> <img src="captures/parcours/a-14.webp" width="150" alt=""> &nbsp;→&nbsp; <img src="maquettes/ecrans/nouvelle.webp" width="150" alt=""> <img src="maquettes/ecrans/saisie.webp" width="150" alt=""> <img src="maquettes/ecrans/resultat.webp" width="150" alt=""> <img src="maquettes/ecrans/balise.webp" width="150" alt="">

- **Aujourd’hui** : Essayer un exemple, Course, distance, durée, ressenti, Enregistrer, Terminé (bandeau de consentement en plus).
- **On hésite** : « Saisir », « En direct », « Importer » : lequel est actif ? La barre « Prêt, quand tu l’es » recouvre le ressenti.
- **Ça casse** : Le résultat n’affiche pas l’XP pourtant annoncée. Quatre boutons à la fin.
- **Entre plateformes** : Le résultat natif cache la séance derrière un voile « +830 XP ».
- **Cible** : Noter ma première séance, Course, distance, durée, Enregistrer. Résultat sur un écran, première montagne, première balise.

### 5. Enregistrer une séance habituelle

<img src="captures/parcours/rec-03.webp" width="150" alt=""> <img src="captures/parcours/rec-04.webp" width="150" alt=""> &nbsp;→&nbsp; <img src="maquettes/ecrans/nouvelle.webp" width="150" alt=""> <img src="maquettes/ecrans/saisie.webp" width="150" alt="">

- **Aujourd’hui** : Séance, Course, distance, durée, Enregistrer.
- **On hésite** : Deux rangées d’onglets avant le sport.
- **Ça casse** : Refaire existe, mais sous les familles de sports.
- **Entre plateformes** : Refaire est bien placé dans l’application.
- **Cible** : Séance, tuile « Refaire », Enregistrer. Les valeurs de la dernière fois sont déjà là.

### 6. Partir en direct

<img src="captures/parcours/live-04.webp" width="150" alt=""> <img src="captures/parcours/live-05.webp" width="150" alt=""> <img src="captures/parcours/live-09.webp" width="150" alt=""> &nbsp;→&nbsp; <img src="maquettes/ecrans/direct.webp" width="150" alt="">

- **Aujourd’hui** : Séance, LIVE, Course à pied, page d’intention, Commencer.
- **On hésite** : Atteindre, Se dépasser, Explorer ? Silencieux, Notifications, Audio, Aventure narrative ?
- **Ça casse** : Barre d’onglets active pendant l’effort. Trois rangées d’onglets au-dessus du chrono.
- **Entre plateformes** : Deux écrans d’effort différents dans l’application : LIVE et GPS.
- **Cible** : Depuis l’Accueil, Démarrer. Sinon Séance, Course, Démarrer. Le chrono part tout de suite, plein écran.

### 7. Retrouver une ancienne séance

<img src="captures/parcours/c-06.webp" width="150" alt=""> <img src="captures/parcours/c-07.webp" width="150" alt=""> <img src="captures/parcours/c-08.webp" width="150" alt=""> &nbsp;→&nbsp; <img src="maquettes/ecrans/seances.webp" width="150" alt=""> <img src="maquettes/ecrans/detail.webp" width="150" alt="">

- **Aujourd’hui** : Journal, défilement, séance.
- **On hésite** : La recherche marche bien, le calendrier aussi.
- **Ça casse** : Critique : le retour du téléphone ferme tout le Journal et ramène à l’accueil. La position est perdue.
- **Entre plateformes** : Le retour est correct dans l’application.
- **Cible** : Progrès, séance. Le retour rend la liste au même endroit. Le détail montre le parcours et le découpage.

### 8. Comprendre sa progression

<img src="captures/parcours/d-04.webp" width="150" alt=""> <img src="captures/parcours/d-05.webp" width="150" alt=""> <img src="captures/parcours/d-06.webp" width="150" alt=""> &nbsp;→&nbsp; <img src="maquettes/ecrans/stats.webp" width="150" alt="">

- **Aujourd’hui** : Plus, Semaine, défilement jusqu’à 2 987 px, ouvrir « Tendances et comparaisons ».
- **On hésite** : Le mot « Statistiques » n’existe pas. « Semaine » ne laisse pas deviner douze semaines de courbes.
- **Ça casse** : La plupart n’ouvriront jamais ce volet.
- **Entre plateformes** : Dans l’application, tout est ouvert : 979 mots.
- **Cible** : Progrès, Statistiques. La première phrase répond : « Tu cours plus : 18 km par semaine, contre 13 cet été ».

### 9. Consulter ses records

<img src="captures/web-mobile/records-regular.webp" width="150" alt=""> <img src="captures/android/records.webp" width="150" alt=""> &nbsp;→&nbsp; <img src="maquettes/ecrans/records.webp" width="150" alt="">

- **Aujourd’hui** : Plus, Records.
- **On hésite** : Quatre filtres avant la liste.
- **Ça casse** : Pas d’évolution : on ne sait pas de combien on a progressé.
- **Entre plateformes** : Cartes géantes dans l’application, liste sur le Web.
- **Cible** : Progrès, Records. Le dernier record en grand, le gain sur chaque ligne.

### 10. Créer un objectif

<img src="captures/parcours/obj-04.webp" width="150" alt=""> <img src="captures/parcours/obj-05.webp" width="150" alt=""> &nbsp;→&nbsp; <img src="maquettes/ecrans/planning.webp" width="150" alt=""> <img src="maquettes/ecrans/objectif.webp" width="150" alt="">

- **Aujourd’hui** : Plus, Objectifs, Nouvel objectif, Créer.
- **On hésite** : Période : aucun choix ne paraît sélectionné.
- **Ça casse** : Le parcours est court. Il manque la traduction en séances.
- **Entre plateformes** : Équivalents.
- **Cible** : Planning, Nouvel objectif, Créer. L’objectif dit ensuite ce qu’il reste : « deux sorties comme d’habitude ».

### 11. Planifier un entraînement

<img src="captures/parcours/plan-04.webp" width="150" alt=""> <img src="captures/parcours/plan-05.webp" width="150" alt=""> &nbsp;→&nbsp; <img src="maquettes/ecrans/planning.webp" width="150" alt=""> <img src="maquettes/ecrans/prevoir.webp" width="150" alt="">

- **Aujourd’hui** : Plus, Planifier, jour, sport, Enregistrer.
- **On hésite** : Les sports de la feuille ressemblent à du texte. « Repère » ne veut rien dire ici.
- **Ça casse** : On prévoit une semaine type, pas une séance : la nuance n’est pas visible.
- **Entre plateformes** : « Semaine type » dans l’application, « Planning » sur le Web.
- **Cible** : Semaine de l’Accueil, +, sport, Ajouter. « Répéter chaque semaine » est une case.

### 12. Découvrir l’aventure

<img src="captures/parcours/a-26.webp" width="150" alt=""> <img src="captures/parcours/a-30.webp" width="150" alt=""> <img src="captures/android/world_id_aube_allumer_la_balise.webp" width="150" alt=""> &nbsp;→&nbsp; <img src="maquettes/ecrans/aventure.webp" width="150" alt=""> <img src="maquettes/ecrans/balise.webp" width="150" alt="">

- **Aujourd’hui** : Aventure, défilement, Commencer la campagne.
- **On hésite** : Mondes, chapitre, balise, chemin, règles : tout arrive d’un bloc.
- **Ça casse** : Les séances déjà faites ne comptent pas. Rien ne se passe en appuyant.
- **Entre plateformes** : Le moment « Balise allumée » n’existe que dans l’application.
- **Cible** : L’aventure a déjà commencé. Aventure : une carte, une balise à atteindre, « Encore 1 jour de sport ».

### 13. Ajouter un ami

<img src="captures/parcours/ami-03.webp" width="150" alt=""> <img src="captures/parcours/ami-04.webp" width="150" alt=""> &nbsp;→&nbsp; <img src="maquettes/ecrans/amis.webp" width="150" alt="">

- **Aujourd’hui** : Communauté, Inviter, Créer un lien.
- **On hésite** : La page saute tout en bas : on croit avoir fait une erreur.
- **Ça casse** : Le lien, le code et la recherche sont trois blocs séparés.
- **Entre plateformes** : Pas d’onglet Communauté dans l’application.
- **Cible** : Communauté, Amis, Inviter : la feuille de partage du téléphone s’ouvre.

### 14. Participer à un défi

<img src="captures/parcours/defi-03.webp" width="150" alt=""> <img src="captures/parcours/defi-05.webp" width="150" alt=""> &nbsp;→&nbsp; <img src="maquettes/ecrans/defis.webp" width="150" alt="">

- **Aujourd’hui** : Communauté, Défis (saut à 887 px), Lancer un défi, cocher un ami, Lancer.
- **On hésite** : Minutes d’effort, jours actifs, séances, distance d’un sport ?
- **Ça casse** : Défis, défis par lien, duo, cordée, expédition : cinq choses voisines.
- **Entre plateformes** : Mêmes mots, autre ordre.
- **Cible** : Recevoir : une ligne dans la cloche, Relever. Lancer : Communauté, Défis, Lancer, ami, Envoyer, avec une mesure et une durée déjà choisies.

### 15. Découvrir l’abonnement

<img src="captures/web-mobile/plus-regular.webp" width="150" alt=""> <img src="captures/android/titanplus.webp" width="150" alt=""> &nbsp;→&nbsp; <img src="maquettes/ecrans/plus.webp" width="150" alt="">

- **Aujourd’hui** : Plus, Mon Atelier, TITAN+.
- **On hésite** : Pourquoi l’abonnement est-il dans l’Atelier ?
- **Ça casse** : Le prix est introuvable avant la boutique. L’achat n’est possible que sur Android.
- **Entre plateformes** : Page de site sur le Web, écran sur Android, statut à confirmer sur iOS.
- **Cible** : Portrait, TITAN+. Quatre avantages, un prix, un bouton. Ou au moment utile : toucher « Comparer » dans les Statistiques.

### 16. Modifier ses réglages

<img src="captures/parcours/reg-04.webp" width="150" alt=""> <img src="captures/parcours/desk-07.webp" width="150" alt=""> &nbsp;→&nbsp; <img src="maquettes/ecrans/reglages.webp" width="150" alt="">

- **Aujourd’hui** : Plus, Réglages : on arrive au milieu du Profil.
- **On hésite** : Suis-je au bon endroit ? Le titre dit « Profil ».
- **Ça casse** : Langue, sources, compte, confidentialité sont dans des volets différents.
- **Entre plateformes** : Vrai écran dans l’application, volet sur le Web.
- **Cible** : Portrait, roue. Quatre groupes, la valeur en face de chaque ligne.

## Sessions spontanées

Avant ces parcours, plusieurs sessions sans but précis. Ce qui revient :

| Moment | Ce que j’ai pensé |
|---|---|
| Première page | « C’est un jeu vidéo ou un carnet de sport ? » |
| Le temps de 47:12 | « C’est le mien ? Ah non, un exemple fictif. » |
| Après ma première séance | « Et mes 290 XP ? » |
| L’accueil le lendemain | « On me dit cinq fois que j’ai couru 5,2 km. » |
| « 0 semaine tenue sur les 8 dernières » | « Je viens d’arriver. » |
| Le menu | « Semaine, Records, Carrière, Objectifs… je clique au hasard. » |
| Semaine | « Écarts ? À trancher ? On me fait un audit. » |
| Aventure | « La carte est superbe. Pourquoi si petite ? » |
| Pendant le LIVE | « Où est mon allure ? C’est quoi un Souffle ? » |
| Retour depuis une séance | « Je me retrouve à l’accueil. Encore. » |
| Communauté | « Je ferme. » |
| Réglages | « Ce n’est pas la bonne page. » Si, c’était elle. |
| Journal | « Ah, enfin quelque chose de clair. » |

**Ce que je n’aurais jamais ouvert de moi-même** : « Tendances et comparaisons », « Mon suivi », « Comparer deux scénarios », Sentiers, Factions, Panthéon, « Toutes les fonctions », les capsules.

**Ce qui m’aurait fait partir** : l’accueil trop long dès le deuxième jour, le retour qui perd la page, la préparation du LIVE.
