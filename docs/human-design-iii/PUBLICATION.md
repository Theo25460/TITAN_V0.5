# Mettre la nouvelle interface en ligne : guide du propriétaire

Rien de ce guide n'est fait. Chaque action marquée **ACCORD** attend ton accord écrit, une par une : « oui pour la première » ne vaut pas pour
la deuxième. Le détail technique est dans la mission (`09-master-prompt-implementation.md`, section 11), `docs/DEPLOYMENT.md`,
`docs/seo/SEO_GUARD.md` (§ 8) et `mobile/docs/PUBLIER_PLAY_CONSOLE.md`.

## Ce qui change, et ce qui ne change pas

État relevé le 29/12/2026, avec les demandes 217 à 223, puis F9, F14, F6, F12, F8, N8, N9, F22, F23, F24, F27, F15, F37, F21, F36, F38, F28, F39 (sombre et cyan), F18, F20 et F25. La branche `design/hd3` contient la nouvelle interface **et** les lots d'une autre mission
(R1 à R12, N2, N3, N4, N5, N7, N8, F1, F2, F3, F4, F5, F6, F7, F8, F9, F12, F13, F14, F15, F18, F20, F21, F22, F23, F24, F25, F27, F28, F36, F37, F38, F39, N9). Les mettre en ligne se fait d'un seul coup : on ne peut pas publier l'une sans les autres. Si un lot entre après cette date, relire ce tableau.

| Sujet | État |
|---|---|
| Base de données | La nouvelle interface n'ajoute rien. Les autres lots ont préparé **44 migrations, non appliquées**, en 33 paquets : voir « La base de données » plus bas. Le site et l'application marchent sans elles |
| Drapeaux de production | Rien ne s'ouvre. Les écrans fermés aujourd'hui restent fermés, sans trace à l'écran. La séance structurée et ses modèles (N2) attendent `screens.structure`, le tracé détaillé d'une montre (N3) attend `screens.traces`, la nouvelle Aventure (N5, la vallée de l'Aube) attend `screens.atlas`, la carte des sorties et les zones privées (N4) attendent `screens.carte`, le laboratoire de performances (N7) attend `screens.laboratoire`, la Cordée de deux à dix personnes, les sorties et les réponses du fil (N8) attendent `screens.cordee_commune`, le personnage qui grandit (F23) attend `screens.personnage`, le hameau (F24) attend `screens.hameau`, « La même séance » (F18) attend `screens.meme_seance`, à ouvrir après `screens.cordee_commune`, « Pierre après pierre » (F15, la mesure de chacun et le cairn) attend `screens.cairn`, à ouvrir après `screens.cordee_commune`, « Mon carnet » (F21) attend `screens.carnet`, la crête du plan (F20) attend `screens.crete_plan`, les trouvailles et le compagnon (F25) attendent `screens.trouvailles`, le tracé montré aux amis (F41) attend `screens.traces_amis`. La liste complète est dans Administration › Drapeaux |
| Comptes, séances, XP, crédits, abonnements | Rien n'est effacé ni recalculé. La formule de l'XP et les niveaux sont les mêmes. Des **chiffres affichés changent**, parce qu'ils étaient faux : records battus, charge, durée d'un fichier GPX avec une pause, jours actifs (R3, R4). Un fichier TCX de Garmin Connect avec une pause donne maintenant une **durée plus courte** à l'import (F13). Les mètres nagés comptent maintenant en kilomètres : **les totaux et les objectifs d'une personne qui nage augmentent**, et des records de temps et de dénivelé apparaissent pour des séances passées (F2) |
| Résultat d'une séance | Il montre jusqu'à trois mesures du sport pratiqué : victoire et sets, puissance, dénivelé descendu (F2). Une personne suivie peut y relier la séance prévue par son coach, seulement si elle dit oui (F3) |
| Progrès par sport | Un sport choisi dans Progrès répond d'abord à « est-ce que je progresse ? » : coups au golf, points à l'arc, plus longue tenue, cinq derniers matchs. Deux séances différentes ne se comparent jamais ; TITAN dit alors ce qui manque. De nouveaux records apparaissent sans fête, calculés sur les séances déjà notées. Rien pour le parachutisme, la plongée et l'apnée (F6) |
| Coach et sportif suivi | Le tableau du coach met en tête ceux qui ont écrit, puis les absents. Au Planning, la séance du coach garde son titre. Une liaison faite avant entre deux séances de titres différents ne se lit plus : les deux apparaissent, rien n'est effacé (F3) |
| Partage d'un tracé | Même drapeau fermé, **hors connexion, un tracé ne se partage plus** : une phrase le dit. Le téléphone ne peut pas savoir seul s'il y a une zone privée à retirer. En ligne, la coupe des tracés est renforcée : 300 m au moins retirés à chaque bout, et aucun tracé s'il reste moins d'un kilomètre à montrer (N4). L'image à partager donne alors les chiffres de la partie visible. Une case, « Cacher le point de départ », cochée d'avance, laisse montrer le tracé entier ; les zones privées restent cachées |
| Communauté | Drapeau fermé, **rien ne change**. Drapeau ouvert (N8), une Cordée de deux à dix remplace « Ton équipe », le duo, la Grande Cordée et la quête commune. Ce qui a commencé va jusqu'à sa fin, les résultats restent dans « Terminés », et les membres d'une équipe se retrouvent dans leur Cordée. Au-delà de dix, personne n'est retiré : l'équipe n'accueille plus de nouveau membre |
| Coach qui prépare une semaine | « Reprendre sa semaine » recopie les séances sept jours plus tard, chacune modifiable. « Écrire à partir du bilan » met trois faits dans le message. Rien ne part sans lui, et une coupure ne crée pas de doublon (F9) |
| Séance importée d'un fichier | Un fichier de montre garde l'heure du lieu où la séance a eu lieu : lue dans le fichier, sinon tirée du départ du tracé, sur l'appareil. Sinon, l'heure de l'appareil est supposée, et l'écran le dit. Le fuseau se change d'un geste. Un historique demande où tu étais. Les séances déjà enregistrées ne bougent pas (F27) |
| Accueil, séance et recherche d'un sport | La séance acceptée d'un coach apparaît sur l'Accueil ; passée, elle se lit « Pas encore notée ». Un fichier coupé le dit avant d'entrer dans la séance, et un fichier sans sport demande lequel. La recherche comprend les mots courants, et « Autre sport » évite l'impasse (F36) |
| Application Android et iPhone | Les défauts vus en la jouant le 28/12 sont corrigés, sauf deux : proposer une séance à un sportif et créer un club se font encore sur le site (F38). Le détail est dans `APPLICATION-28-DECEMBRE.md` |
| Apparence | Le site et l'application restent sombres, avec le cyan pour seul accent. Presque tous les écrans changent d'aspect. Les paysages peints de l'Aventure et de Personnaliser deviennent un relief calculé. Les cadres, cartes, ambiances et portraits de la boutique gardent leur aspect. Où sont passées les fonctions déplacées : `ALLURE.md` (F39) |
| Vitesse du site | Première visite plus courte : 1,3 à 1,8 seconde de moins sur l'Accueil d'un téléphone moyen simulé. Rien ne change à l'œil. La copie hors ligne s'installe après la page, plus pendant (F28) |
| Mon carnet | Drapeau fermé, **rien ne change**, sauf un défaut corrigé : le site relit maintenant son propre export « toutes mes données ». Drapeau ouvert (F21), chacun enregistre ses séances dans un fichier qui se lit sans TITAN, sans compte et sans réseau. Un sceau montre s'il a été modifié. Le reprendre rend les séances qui manquent, sans XP, ni crédit, ni rang. L'export reste gratuit |
| Coach qui suit plusieurs personnes | **Les places changent dès la mise en ligne** : aucun sportif suivi sans offre (3 avant) ni avec TITAN+ (20 avant), 5 avec Coach, 15 avec Coach Ultra. Les suivis en trop se mettent en pause, rien n'est supprimé ; être suivi reste gratuit. Le reste ne change pas tant que `screens.coach_board`, `screens.coach_series`, `screens.coach_invites` et `screens.coach_reports` sont fermés. Ouverts : « À traiter » dit qui attend, pourquoi, et propose un geste ; Coach Ultra agit sur plusieurs sportifs avec vérification et annulation (N9) |
| Prix et offres TITAN+ | Aucun prix ne change. **Comparer 4 semaines devient gratuit partout**, site et application ; 12 et 26 semaines restent dans TITAN+ (décision du 28/12/2026, F38). « Résilier ou être remboursé » ouvre une feuille courte, avec la date de fin et le magasin (F3) |
| Publicité | Mêmes emplacements (décision D8). Mais elle demande maintenant 15 ans ou plus, déclarés : **un compte existant ne voit plus de publicité tant qu'il n'a pas répondu** (R7). Les revenus peuvent baisser au début |
| Page d'accueil publique | Une coureuse et un grimpeur en 3D remplacent le paysage peint, avec les vrais écrans de l'application, puis une année d'exemple en montagnes. L'image de partage ne dit plus « sans publicité ». Adresses, titres, descriptions et prix sont les mêmes (F12) |
| Pages vélo, musculation et Sports | Un cycliste, un athlète au soulevé de terre et une nageuse en 3D, dans la même lumière que l'accueil. Textes, adresses, titres et descriptions sont les mêmes. La liste des sports ne saute plus à l'ouverture (F22) |
| Grades et insignes | Sept lieux d'une même montagne remplacent les blasons peints. Chaque insigne a son propre dessin, du Carnet au Profil et aux Grands moments. Mêmes grades, mêmes insignes gagnés, mêmes dates (F8) |
| Adresses du site | Quatre adresses changent : `/reglages` et `/notifications` ouvrent leurs écrans, `/carriere` mène aux Statistiques, `/fonctions` mène à l'Aide. `/partage` reçoit un fichier de montre partagé avec le site installé (R9). Les pages référencées gardent leur adresse, leur titre et leur description, sauf deux descriptions réécrites : `/alternative-strava` (R11) et `/pour-les-coachs` (N9) |
| Textes légaux | Conditions version 14 (places des coachs, article 4.2 bis), politique de confidentialité version 35, règles de la communauté version 4, suppression du compte version 15, mentions complétées. **À relire avant de publier** (R4, R6, R7, R10, N2, N3, N4, N5, N7, N8, F9, N9, F21, F41) |
| Page des nouveautés | `/changelog` annonce dix fonctions **encore fermées**, parce que les textes légaux les nomment déjà : les modèles de séance (N2), le tracé d'un fichier de montre (N3), la carte des sorties (N4), l'Atlas (N5), le laboratoire (N7), le partage de l'effort ressenti (F9), la Cordée avec ses sorties et ses avis (N8), le cairn (F15), Mon carnet (F21), puis le tracé montré aux amis (F41). Si tu préfères ne pas les annoncer, le décider avant l'étape 3 |
| Questions nouvelles | L'âge à l'inscription (refus sous 13 ans). Un accord à part avant d'enregistrer la fréquence cardiaque, la gêne ou le point de la semaine (R7) |

## Avant tout : les essais que personne n'a encore pu faire

Les essais automatiques utilisent des émulateurs et des simulateurs. **Aucun vrai téléphone n'a servi.** À faire sur un Android d'entrée de
gamme, un Android récent, un petit iPhone et un iPhone récent :

- [ ] Une vraie sortie avec le GPS, écran éteint, au moins trente minutes. Le tracé est complet, la voix parle.
- [ ] Enregistrer une séance sans réseau, retrouver le réseau, vérifier qu'elle part une seule fois.
- [ ] La page d'accueil et `/titan-plus`, en 4G : les sportifs s'affichent vite et en entier, le texte se lit en plein soleil.
- [ ] La vitesse du site sur un aperçu Netlify, première et seconde visite. Elle n'a été mesurée que sur une machine d'essai (F28,
  `docs/human-design-iii/F28-PREMIER-AFFICHAGE.md`). Elle se fait depuis un ordinateur qui peut ouvrir l'aperçu : les sessions d'agents n'y ont pas accès.
- [ ] Le Carnet, ses insignes et le Profil : chaque grade et chaque petit signe se reconnaît sans lire son nom.
- [ ] Le clavier : il ne cache ni le champ, ni « Enregistrer ».
- [ ] Le geste et le bouton « Retour » ferment la feuille, puis l'écran.
- [ ] Un rappel arrive à l'heure et ouvre le bon écran.
- [ ] La montre envoie une séance (Garmin, Santé Connect).
- [ ] Texte du téléphone au plus grand : les titres en haut des écrans se lisent. L'aperçu coupe « Mot de passe oublié » et « Musculation en salle ».
- [ ] TalkBack et VoiceOver lisent l'Accueil, Progrès, Aventure, Communauté, la saisie et le résultat.
- [ ] Un achat TITAN+ avec un compte testeur, puis son annulation.
- [ ] Ouvrir l'offre sur un téléphone Android en France et comparer le prix de Google Play à celui du site, 4,99 € par mois. S'ils diffèrent, retirer le
  montant du site : `PRIX_FRANCE = null` dans `js/app/titan-plus.js` (N10).
- [ ] La Cordée, avec deux vrais comptes puis quatre et dix comptes d'essai : inviter, poser une pierre, partir, revenir ; créer une sortie et y répondre (N8).
- [ ] Une inscription avec un vrai e-mail, puis « mot de passe oublié ».
- [ ] « Mon carnet », une fois ouvert (F21) : l'enregistrer depuis l'application, le lire en mode avion, le reprendre sur un autre téléphone.
- [ ] Un coach et un sportif, avec deux vrais comptes : inviter, accepter, proposer une séance, se quitter.

## Le test des cinq personnes

Cinq sportifs qui ne connaissent pas TITAN, un téléphone, aucune aide. Tu lis la tâche, tu te tais, tu notes « réussi » ou « pas réussi ».

| Tâche à lire | Réussi quand |
|---|---|
| « Note une course que tu as faite hier. » | La séance est enregistrée à la date d'hier |
| « Retrouve ta plus longue sortie. » | La personne montre le bon record |
| « Dis-moi si tu progresses. » | Elle répond avec ce qu'elle lit à l'écran |
| « Prévois une séance jeudi. » | La séance est au Planning, jeudi |
| « Invite quelqu'un. » | Le lien ou le code d'invitation est à l'écran |

Il faut **quatre réussites sur cinq pour chaque tâche**. Demande aussi, après trois secondes devant l'Accueil : « Que peux-tu faire ici ? »
Une tâche ratée deux fois se corrige avant la publication. Pour « plus longue sortie », le compte d'essai doit déjà contenir des séances.

## L'ordre conseillé

| Étape | Action | Accord | Ce que ça change | Revenir en arrière |
|---|---|---|---|---|
| 1 | Réunir `main` dans `design/hd3`, contrôles verts. À refaire si `main` a avancé depuis (`git log origin/design/hd3..origin/main`) | Non | Rien en ligne | Sans objet |
| 2 | Regarder la préversion Netlify, sur téléphone et ordinateur | Non | Rien en ligne | Sans objet |
| 3 | Fusionner `design/hd3` dans `main` | **ACCORD** | Le code de référence. Le site en ligne ne bouge pas | Annuler la fusion par une PR inverse |
| 4 | Construire l'application Android signée, avec `version_code` **2005** (ton choix du 26/12/2026) | **ACCORD** | Rien pour les utilisateurs | Ne pas l'envoyer |
| 5 | L'envoyer sur le test interne de Google Play | **ACCORD** | Tes testeurs seulement | Arrêter le test |
| 6 | Suivre les cinq gestes de `docs/DEPLOYMENT.md` : tests verts sur ce commit, son numéro dans `TITAN_APPROVED_RELEASE_SHA`, construction, sonde | **ACCORD** | Le site, pour tout le monde | Netlify › Deploys › la version précédente › « Publish deploy ». Immédiat, aucune donnée à restaurer |
| 7 | Contrôler le vrai site avec un compte de recette | Non, mais consigné | Quelques écritures sur ce compte | Sans objet |
| 8 | Changer les images et les textes de la fiche. Les images du dépôt montrent l'aspect du 29/12/2026 (F39), **tous les nouveaux drapeaux fermés**. Les refaire juste avant l'envoi, avec les drapeaux qui seront ouverts ce jour-là, et ne montrer que des fonctions ouvertes : `mobile/docs/play-store/README.md` donne les deux commandes | **ACCORD** | La fiche publique | Remettre les anciennes |
| 9 | Ouvrir l'application à 10 % **le jour de l'étape 6**, puis 50 %, puis 100 % | **ACCORD**, à chaque palier | Les utilisateurs Android, peu à peu | Suspendre le déploiement. Une version installée ne se retire pas : il faut en publier une plus récente |
| 10 | iPhone : TestFlight, puis App Store | **ACCORD** | Rien avant ton adhésion Apple | Retirer la version de la vente |

**L'application prête d'abord, puis les deux le même jour.** L'âge et l'accord sur les données de santé sont dans les nouveaux textes du site. Une
ancienne application ne pose pas ces deux questions : le lot R7 demande de publier la nouvelle avec le site, ou avant. Côté technique, l'ordre est
libre : une ancienne application marche avec le nouveau site, et l'inverse aussi.

**iPhone** : il faut une adhésion au programme Apple Developer. Au 08/12/2026, aucune trace d'adhésion n'existait dans le projet
(`mobile/docs/C3_TESTFLIGHT_SORTIE_IOS.md`). Sans elle, l'étape 10 ne peut pas commencer.

## La base de données : un sujet à part

Aucun de ces paquets n'est appliqué, et le nouveau site marche sans eux. Chacun a son propre **ACCORD**. Trois ont une place à eux :

- **`v2-09c` passe en premier, et peut passer seul, avant le nouveau site.** Le site et les applications d'aujourd'hui marchent avec lui, sans aucun
  changement. Il ne modifie aucune ligne et se retire en un fichier. Le nouveau site décrit déjà ses règles au moment de bloquer : l'appliquer avant.
- **`v2-11` passe après le nouveau site, jamais avant.** Le site d'aujourd'hui refuse d'afficher le bilan TITAN+ calculé par ce paquet dans deux cas : une
  séance faite dans un autre fuseau, quand la date change d'un fuseau à l'autre ; un jour avec moins de dix minutes de sport. Comme les paquets se suivent,
  tous ceux d'après attendent aussi.
- **`v2-28` passe après le nouveau site, jamais avant.** Il applique la règle des places de coach écrite dans les nouvelles conditions. Le site d'aujourd'hui
  promettrait des places que la base refuse. Le nouveau site marche avant et après ce paquet.

L'ordre conseillé est dans « Quand appliquer les paquets », dans « Ce qui reste à décider par toi ».

| Paquet | Ce qu'il apporte | Sans lui |
|---|---|---|
| `v2-09c` (F37) | Une personne bloquée et toi ne vous voyez plus dans votre équipe, et un suivi de coach entre vous s'arrête ; rien n'est effacé, le total de l'équipe ne change pas, et la personne n'est pas prévenue. Un compte suspendu ne gère plus un club : il peut seulement le quitter | Les règles d'avant restent. À appliquer en premier, dès que possible |
| `v2-10` (R1) | Moins de droits sur les tables de réception | Rien de visible |
| `v2-11` (R4) | Le serveur compte les jours actifs, le bilan TITAN+ et les corrections comme l'écran | Le serveur garde l'ancienne façon de compter. À appliquer **après** la mise en ligne du nouveau site, jamais avant |
| `v2-12` (R6) | Un résumé chaque heure, une garde contre les suppressions massives, un compteur d'erreurs | La sonde dit « pas encore installé », le rapport d'erreur part par e-mail |
| `v2-13` (R8) | Six chiffres sur les premières semaines, pour les administrateurs | La console dit que les chiffres attendent |
| `v2-14` (R9) | « Compléter la séance » avec une seconde source | Le choix n'est pas proposé |
| `v2-15` (N2) | Les modèles et les exercices gardés dans le compte | Ils restent sur l'appareil. À appliquer **avant** d'ouvrir `screens.structure` |
| `v2-16` (N3) | Cardio, cadence, puissance, tours et pauses gardés avec un tracé | Le tracé est gardé sans ces mesures. Mieux vaut l'appliquer avant d'ouvrir `screens.traces` |
| `v2-17` (N5) | La progression de la nouvelle Aventure, gardée dans le compte : six tables privées | L'ancienne Aventure reste. À appliquer **avant** d'ouvrir `screens.atlas`, et n'ouvrir ce drapeau qu'après `v2-31`, qui reprend la progression des joueurs actuels |
| `v2-18` (F1) | Une alerte quand un achat Google ou Apple attend depuis plus de deux heures | Pas d'alerte sur les achats |
| `v2-19` (F3) | La date de la dernière séance partagée de chaque sportif suivi, pour ranger le tableau du coach | L'ancien ordre du tableau reste |
| `v2-20` (F2) | Les mètres nagés comptent dans les défis de distance et le bilan d'une sortie de club | Un défi de distance en natation reste à 0. Les objectifs personnels comptent juste |
| `v2-21` (N4) | Jusqu'à cinq zones privées, retirées par le serveur de tout tracé partagé. Les portions suivies et leurs anciens passages | Pas de zone privée ; l'appareil coupe lui-même, avec la même règle, 300 m au moins à chaque bout. À appliquer **avant** d'ouvrir `screens.carte` |
| `v2-22` (N7) | L'ordre des analyses du laboratoire, les analyses composées, le mot du bilan et les résumés chiffrés des tracés, gardés dans le compte. Aucune position. Le cœur seulement avec l'accord santé | Le laboratoire marche, mais tout reste sur l'appareil. Mieux vaut l'appliquer avant d'ouvrir `screens.laboratoire` |
| `v2-23` (F4, sept migrations) | Les totaux communs comptent tout le monde et le serveur reste rapide à 10 000 comptes. Une jauge « Est-ce que tout tient ? ». Un compte qui avait confirmé son propre relais de cordée peut toujours être effacé | Au-delà de 5 000 comptes, le but mondial oublie des séances, et l'écran social ralentit. Dans un cas rare, l'effacement d'un compte peut être refusé (relais de cordée ouvert et confirmé par le même compte) |
| `v2-24` (F9) | L'interrupteur « Effort ressenti » : fermé au départ, ouvert par le sportif pour un coach, retirable. Le coach lit alors « Effort 8 sur 10 » | L'interrupteur n'apparaît pas et l'effort ne sort jamais du serveur. « Reprendre sa semaine » et « Écrire à partir du bilan » marchent quand même |
| `v2-25` (F14) | L'empreinte du carnet : une seule petite question au serveur quand rien n'a changé | Chaque page relit la liste du carnet, comme aujourd'hui : cinq questions avec 5 000 séances |
| `v2-26` (F6) | Dans 101 sports, les champs qui disent si l'on progresse : gagné, nul ou perdu pour un match, les mètres du rameur, la distance d'une course d'athlétisme, le circuit d'un meilleur tour | Ces champs ne sont pas demandés en ligne. TITAN se sert de ce qui est déjà noté, par exemple le score d'un match de foot. Rien à ouvrir ensuite : aucun drapeau |
| `v2-27` (N8) | La Cordée, ses ouvrages, les sorties, les séances proposées, les réponses, les trois défis, le profil sportif (privé au départ), la régularité choisie, le mot d'un cairn et la file des avis. Pendant une pause, ni les jours de la personne ni un total qui les donnerait ne se lisent ; tout compte à son retour. Une invitation part avec la personne qui l’a faite. Le relais d'une cordée compte à l'heure de la séance, même arrivée tard | La Communauté d'aujourd'hui reste entière. À appliquer **avant** d'ouvrir `screens.cordee_commune` |
| `v2-28` (N9) | L'espace coach en une seule lecture, « C'est vu », les séries de Coach Ultra avec leur journal et l'annulation pendant 24 heures, les réponses prêtes, plusieurs invitations d'un coup. L'effort ressenti n'y entre jamais. **Une règle change le jour même** : suivre des sportifs demande une offre Coach (5) ou Coach Ultra (15), ni un compte gratuit ni TITAN+ n'en donne | L'espace coach d'avant reste, sur le site et dans l'application. La base accepte encore 3 sportifs sans offre et 20 avec TITAN+. À appliquer **avant** d'ouvrir les quatre drapeaux du coach ci-dessous |
| `v2-30` (signalements) | Un signalement traité s'efface 12 mois après la décision. Un compte effacé ne laisse plus ni nom, ni texte, ni explication dans les signalements, comme le dit déjà la page de confidentialité. Les signalements des comptes déjà effacés sont vidés une fois, à l'application | À appliquer avec les autres, **avant** d'ouvrir `content_report_v1` ou `guild_report_v1`. Aucun drapeau à lui |
| `v2-31` (N6) | **Non appliqué, et sauté à la sortie du village** (décision du 29/12/2026) : le village prend cette place. Le fichier reste dans le dépôt. Le passage de l'ancienne Aventure à l'Atlas : les balises déjà allumées, un chapitre commencé, les autres mondes et les fins d'histoire arrivent à la première visite, une seule fois. L'ancienne progression n'est jamais modifiée | L'ancienne Aventure reste à l'écran, **même si `screens.atlas` est ouvert**. À appliquer après `v2-17` et `v2-23`, **avant** d'ouvrir `screens.atlas` |
| `v2-32` (groupes) | Un club garde toujours quelqu'un pour le gérer : quand la dernière personne responsable part, le plus ancien membre prend la suite, et un club vide est archivé. Une guilde n'écrit plus ses deux lignes automatiques, que personne ne voit. Celles déjà écrites sont retirées une fois, à l'application. Un défaut est corrigé : l'effacement d'un compte par l'administration, ou par le nettoyage des comptes inactifs, pouvait être refusé à cause d'un relais de cordée. La suppression par la personne elle-même marchait | À appliquer avec les autres. Rien ne change à l'écran. Aucun drapeau à lui |
| `v2-34` (F11) | En tête du Fil, « Encourager » pour la semaine d'un ami, même s'il n'a rien publié. Seulement un ami qui montre déjà ses jours actifs, et qui a bougé. Ni XP, ni avis, ni classement ; effacé après deux semaines | La semaine des amis s'affiche quand même. Un visage ouvre la fiche de la personne, et « Encourager » n'apparaît pas. À appliquer après `v2-27`. Aucun drapeau : le bouton apparaît le jour où le paquet passe |
| `v2-35` (F24) | **Non appliqué, et sauté à la sortie du village** (décision du 29/12/2026) : le village prend cette place. Le fichier reste dans le dépôt. Le nom du village et les décors placés suivent la personne d'un appareil à l'autre. Elle seule les lit ; ils sont dans son export et s'effacent avec son compte | Ils restent sur l'appareil, et tout le reste du hameau marche pareil. Ne sert qu'avec `screens.hameau` et `screens.atlas` ouverts. À appliquer après `v2-31` |
| `v2-36` (F18) | « La même séance » : une forme d'effort, par exemple 45 minutes dont cinq fois 4 minutes difficiles, envoyée à une à dix relations. Chacun la fait dans son sport, en trois jours. La carte dit « 4 sur 6 l'ont faite ». Ni classement, ni récompense ; un refus n'est pas dit ; effacée 30 jours après la fin | Rien ne s'affiche, **même si `screens.meme_seance` est ouvert**. À appliquer après `v2-34`, **avant** d'ouvrir ce drapeau |
| `v2-37` (F27) | Une séance importée compte pour le jour du lieu où elle a eu lieu : historique, Santé Connect et Garmin. Une course du dimanche à 20 h 30 en Martinique ne passe plus au lundi, donc à la semaine d'après. Seulement les nouvelles séances : aucune séance déjà enregistrée ne change de jour, d'XP, de série ni de crédits, et le même fichier envoyé deux fois ne crée ni doublon ni récompense | Un fichier GPX, TCX ou FIT ajouté à la main est déjà juste, sans ce paquet. Un historique, Santé Connect et Garmin restent à l'heure de Paris, comme aujourd'hui. À appliquer après `v2-11`, et le même jour si possible : entre les deux, un fichier rapporté d'un voyage décale « aujourd'hui » pour la personne jusqu'à sa séance suivante. Aucun drapeau |
| `v2-38` (F15) | La mesure choisie et le cairn : pendant quatre semaines, chacun note une mesure de son sport, une pierre par jour noté, la même pour tous les résultats. Les autres lisent un mot, jamais le chiffre, sauf les personnes à qui on le montre. Ni but, ni compte par personne, ni XP, ni rang, ni avis ; effacé après quatre mois | Rien ne se voit, même si le drapeau `screens.cairn` s'ouvre. À appliquer après `v2-34`. Sans la Cordée (`v2-27` et `screens.cordee_commune`), chacun a son cairn, seul |
| `v2-39` (F21) | Un carnet rend les séances qui manquent, avec leurs exercices et leurs mesures : jusqu'à 5 000 par jour, sans doublon, même après une coupure. Jamais d'XP, de crédit ni de rang. Le dernier mois revient aussi, dans le compte d'où vient le carnet. Une séance reprise ne compte ni dans « a bougé cette semaine », ni dans les séances de la guilde | Un carnet se reprend comme un ancien export : 300 séances par jour, sans les exercices, ni le dernier mois. Il ne dit pas de quel compte il vient. À appliquer **avant** de créer la clé et d'ouvrir `screens.carnet` |
| `v2-42` (F41) | « Montrer le tracé » : une case éteinte à chaque partage. Les amis acceptés voient un dessin préparé par le serveur, sans lieu, ni échelle, ni heure, ni altitude ; le départ, l'arrivée, les arrêts de cinq minutes ou plus et les zones privées en sont retirés. **À partir de 15 ans**, d'après la tranche déclarée : en dessous ou sans tranche, pas de case, et le serveur refuse. « Cacher le point de départ » est coché d'avance : les partages de cette sortie disent alors la distance, la durée et l'allure de la partie visible. Le groupe, les défis et le cairn gardent les vrais chiffres ; la feuille de partage le dit. Décoché, le tracé part entier, avec les vrais chiffres ; les zones privées restent cachées. L'auteur retire le tracé quand il veut ; il s'efface après 90 jours, et ne revient pas tout seul après un changement de l'âge déclaré. Une zone privée ajoutée ou déplacée retire aussi le parcours déjà posé dans une sortie ou un défi qu'elle croise, dès l'application pour les zones déjà là, même drapeau fermé : la sortie, le défi et les résultats restent, et la personne lit combien | La case n'apparaît pas, même si `screens.traces_amis` s'ouvre. Le partage d'aujourd'hui ne change pas. À appliquer après `v2-38` |
| `v2-43` (village) | Le village vu de dessus de l'onglet Aventure : un jour où l'on bouge donne une étape de chantier, une seule fois, quel que soit le sport ou la durée. Une seule monnaie : les pièces sont les crédits du compte. Les pièces des jours actifs attendent une date, n'importe quel jour, écrite dans `private.village_settings` : sans elle, une séance donne ses crédits comme aujourd'hui, et une défense, une quête ou une page réussit sans rien verser. La base refuse cette date tant que le paquet qui remplace les crédits des séances n'est pas appliqué. Rien ne se vend, TITAN+ n'y change rien, une absence ne coûte rien. La caravane attend une prochaine version | L'onglet Aventure reste comme avant, même si `screens.village` est ouvert |
| `v2-44` (pièces de TITAN) | Rien ne change tant que la date des pièces est vide. À partir de ce jour, pour chaque personne : une séance donne son XP et plus de crédits, le village paie les jours actifs ; un niveau donne la moitié ; une semaine tenue donne 25 (celles d'avant, et celle que la date coupe, gardent leurs 50) ; 12 pièces une fois par jour, par une pub au choix, ou sans pub avec TITAN+, une seule fois en tout ; un succès ne donne pas de pièce. Les pièces déjà gagnées ne bougent pas. Tous les montants sont dans `private.titan_gains_v1` | Les montants restent ceux d'aujourd'hui, et la base refuse la date |
| `v2-45` (portraits) | Cinq images du village à choisir comme portrait : le renard, le feu de camp, le moulin, la tour de guet et l'arbre doré, aux niveaux 1, 3, 6, 10 et 15. Qui porte un ancien portrait peint le garde. Ne l'appliquer qu'une fois le nouveau site en ligne, avec les images | Le choix ne montre que « Ma montagne », et l'ancien portrait de qui en porte un |

**Une ancienne séance importée au mauvais jour (`v2-37`).** Rien ne change tout seul : elle garde son jour, son XP et ses crédits.

- **Historique importé d'un fichier** : la personne ouvre « Importer un historique », puis « Mes imports », retire le lot et réimporte le même fichier en
  choisissant le bon fuseau. Les séances reviennent au bon jour. Cela ne donne ni XP, ni crédits, ni avancée dans l'Atlas.
- **Séance de montre déjà enregistrée** (Santé Connect, Garmin) : son fuseau ne peut plus être ajouté. La renvoyer ne fait rien, elle est déjà là.
  La personne peut seulement déplacer sa date dans « Corriger ». Cela ne donne rien non plus.

**Avant de donner ton accord pour `v2-30`.** À l'application, ce paquet vide une fois, et pour toujours, le nom, le texte et l'explication des
signalements liés à un compte déjà effacé. Demande d'abord ces nombres. La requête lit seulement, et ne montre aucun nom ni aucun texte :

```sql
select 'joueurs et contenus' as file, count(*) as signalements,
       count(*) filter (where (reporter_id is null or (target_user is null and (kind <> 'guild' or status <> 'open')))
         and (details is not null or note is not null or (snapshot is not null and (status <> 'open' or (target_user is null and kind <> 'guild'))))) as a_vider,
       count(*) filter (where status <> 'open' and coalesce(handled_at, created_at) < now() - interval '12 months') as a_effacer
  from private.titan_content_reports
union all
select 'messages de guilde', count(*),
       count(*) filter (where (reporter_id is null or sender_id is null)
         and (details is not null or note is not null or (coalesce(content, sender_name) is not null and (status <> 'open' or sender_id is null)))),
       count(*) filter (where status <> 'open' and coalesce(handled_at, created_at) < now() - interval '12 months')
  from private.titan_guild_message_reports
union all
select 'clubs', count(*), count(*) filter (where reporter_id is null and (details is not null or note is not null)),
       count(*) filter (where status <> 'open' and coalesce(handled_at, created_at) < now() - interval '12 months')
  from private.titan_club_reports;
```

`a_vider` : les signalements vidés à l'application. `a_effacer` : ceux, décidés depuis plus de 12 mois, que la purge efface la nuit suivante.

**Avant de donner ton accord pour `v2-09c`** (**accord de Théo**). Ce paquet ne touche pas aux suivis de coach commencés entre deux personnes déjà
bloquées. Cette requête les compte, sans montrer personne (le 27/12/2026, il n'existait aucun suivi) :

```sql
select count(*) as suivis_entre_personnes_bloquees from public.coach_links l
 where l.revoked_at is null and exists (select 1 from public.titan_user_blocks k
   where (k.blocker_id = l.coach_id and k.blocked_id = l.athlete_id) or (k.blocker_id = l.athlete_id and k.blocked_id = l.coach_id));
```

Si le nombre n'est pas 0, cette ligne les arrête une fois le paquet appliqué, avec un second **accord de Théo**. Rien d'autre ne change :

```sql
update public.titan_user_blocks k set reason = k.reason where exists (select 1 from public.coach_links l where l.revoked_at is null
   and ((k.blocker_id = l.coach_id and k.blocked_id = l.athlete_id) or (k.blocker_id = l.athlete_id and k.blocked_id = l.coach_id)));
```

**Avant de donner ton accord pour `v2-32`** (**accord de Théo**). À l'application, ce paquet retire une fois, et pour toujours, les deux lignes automatiques
des guildes (« … a fonde … » et « … a rejoint la guilde. »). Tout le reste est gardé, à sa place. Demande d'abord ces nombres. Les trois requêtes lisent
seulement, et ne montrent aucun nom ni aucun texte :

```sql
select count(*) filter (where l.line #>> '{}' ~ '^.{1,24} a (rejoint la guilde|fonde .{1,28})\.$') as lignes_retirees,
       count(*) filter (where l.line #>> '{}' !~ '^.{1,24} a (rejoint la guilde|fonde .{1,28})\.$' and l.line #>> '{}' !~ '^Objectif hebdo ajuste a \d+ seances\.$') as autres_lignes_gardees
  from public.guilds g, jsonb_array_elements(case when jsonb_typeof(g.chat_history) = 'array' then g.chat_history else '[]' end) l(line);

select count(*) filter (where exists (select 1 from private.titan_club_members m where m.club_id = c.id)) as clubs_sans_responsable,
       count(*) filter (where not exists (select 1 from private.titan_club_members m where m.club_id = c.id)) as clubs_vides
  from private.titan_clubs c where c.archived_at is null and not exists (select 1 from private.titan_club_members m where m.club_id = c.id and m.role = 'admin');

select count(distinct c.creator_id) as comptes_concernes
  from public.titan_challenges c
  join (select challenge_id, array[opened_by, confirmed_by, holder_id] as places from private.titan_cordee_relays
        union all select challenge_id, array[from_user, to_user, accepted_by] from private.titan_cordee_relay_turns) r on r.challenge_id = c.id
 where cardinality(array_positions(r.places, c.creator_id)) > 1;
```

`comptes_concernes` : les comptes dont l'effacement par l'administration peut être refusé tant que le paquet n'est pas appliqué. Rien à réparer ensuite.

Le paquet ne touche pas aux clubs déjà sans responsable : il les laisse comme ils sont. Si la seconde requête en trouve, voici la réparation proposée, une
fois le paquet appliqué. Chaque ligne demande son propre **accord de Théo**, et répond par un nombre :

```sql
-- Le plus ancien membre prend la suite dans chaque club sans responsable.
select private.titan_club_successor(c.id) as fait, count(*) from private.titan_clubs c where c.archived_at is null
   and exists (select 1 from private.titan_club_members m where m.club_id = c.id)
   and not exists (select 1 from private.titan_club_members m where m.club_id = c.id and m.role = 'admin') group by 1;
-- Les clubs vides sont archivés : ils ne sont plus proposés dans « Découvrir ». Leurs lignes restent.
select private.titan_club_successor(c.id) as fait, count(*) from private.titan_clubs c where c.archived_at is null
   and not exists (select 1 from private.titan_club_members m where m.club_id = c.id) group by 1;
```

**Avant chaque paquet, une sauvegarde de la base.** GitHub › Actions › « TITAN Shield — sauvegarde » › Run workflow, type `premigration`. Attendre
qu'elle soit verte avant d'appliquer. Premières copies à la main réussies le 28/12/2026, première copie automatique le 29/12/2026. Si elle échoue, faire la copie à la main (`docs/TITAN_SHIELD.md`, § 3.0) ;
sans copie, ne rien appliquer. La fusion dans `main` (étape 3) en lance une toute seule, mais elle ne remplace pas celle du jour où un paquet passe.

Avant le premier paquet, deux choses obligatoires en plus :

- [ ] Une restauration réussie : GitHub › Actions › « TITAN Shield — exercice de restauration ». Il se lance seul le 9 de chaque mois, ou à la main. Une
  sauvegarde jamais restaurée n'est pas une preuve. Au 29/12/2026 à 10 h (UTC), il n'avait pas encore tourné sur GitHub.
  **Un résultat vert ne suffit pas** : sans la clé privée, il s'arrête en vert sans rien restaurer. L'étape « Restaurer et vérifier » doit être verte, pas grise,
  et son journal finir par « TITAN Shield : exercice de restauration réussi ».
- [ ] Jouer **l'application déjà installée chez les gens** contre une copie de la base modifiée. Les essais automatiques ne jouent que la nouvelle.
  Déjà vérifié sans téléphone le 27/12/2026, avec `v2-10` à `v2-27` sur une base d'essai : les 151 fonctions que nomme l'application signée 2000 existent
  toujours et lui restent ouvertes ; seize réponses comparées n'ont perdu aucun champ. Il reste à ouvrir les écrans sur un vrai téléphone.

Ensuite :

- Toujours dans cet ordre, un paquet à la fois. La procédure est dans `supabase/release-v2-…/README.md`. Pour en retirer un : « Retirer un paquet », juste après.
- Après `v2-24`, une ancienne application installée chez un sportif dit encore « jamais envoyée ». S'il y change son partage, l'effort se referme : il devra le rouvrir
  depuis le site ou l'application à jour. Rien ne part sans son accord dans ce cas.
- Conseil : attendre quelques jours calmes après la mise en ligne du site, pour savoir d'où vient un problème s'il y en a un. Voir « Quand appliquer les
  paquets », dans « Ce qui reste à décider par toi ».
- Une fois `v2-11` appliqué, remettre l'ancien site ramène son défaut : le bilan TITAN+ y est refusé dans les deux cas dits plus haut. Rien d'autre ne casse, et
  aucune donnée n'est perdue.
- Un paquet ajouté après le 26/12/2026 suit la même règle : le titre de son fichier `README.md` dit « NON APPLIQUÉ ».

### Retirer un paquet

Si un paquet pose problème après son application, un fichier le retire : `tools/db/rollback/v2-XX.sql`. Il demande ton accord écrit, comme une application.

- Fermer d'abord le drapeau indiqué, puis jouer le fichier seul, en un appel. S'il refuse, rien n'a changé : un paquet plus récent dépend de lui.
- Les séances, l'XP, les abonnements et les comptes ne sont jamais touchés.
- Ce que les sportifs ont écrit reste dans la base et revient si le paquet est réappliqué. Pendant ce temps, leur export ne le montre pas : l'ajouter à la
  main si quelqu'un demande ses données. L'effacer vraiment demande un second accord écrit (lignes `--ERASE` à la fin du fichier).
- Ne jamais rejouer un ancien fichier de migration à la place : il remettrait aussi d'anciennes versions d'autres fonctions, comme l'export des données.

| Paquet | À retirer d'abord | Drapeau à fermer | Ce qu'on perd | Ce que les gens voient |
|---|---|---|---|---|
| `v2-09c` | 45, 44, 43, 42, 39, 38, 37, 36, 35, 34, 32, 31, 27, 23, 22, 21, 20, 17, 15, 14, 11 | aucun | rien. Un suivi arrêté par un blocage reste arrêté | Les règles d'avant reviennent : le réappliquer vite |
| `v2-10` | rien | aucun | rien | Rien |
| `v2-11` | 45, 44, 43, 42, 39, 38, 37, 36, 35, 34, 31, 27, 23, 22, 21, 20, 17, 15, 14 | aucun | La règle de chaque expédition déjà annoncée | Les jours de moins de dix minutes comptent de nouveau dans les défis et les saisons |
| `v2-12` | 45, 44, 43, 42, 39, 38, 36, 34, 27, 23, 18 | aucun | Les chiffres horaires et le compteur d'erreurs | Rien. La liste des comptes effacés reste : l'effacer 45 jours après au plus tard |
| `v2-13` | rien | aucun | rien | Rien |
| `v2-14` | 44, 43, 42, 39, 38, 36, 35, 34, 31, 27, 22, 21, 17, 15 | aucun | rien | « Compléter » disparaît. Les séances déjà complétées gardent leurs valeurs |
| `v2-15` | 44, 43, 42, 39, 38, 36, 35, 34, 31, 27, 22, 21, 17 | `screens.structure` | rien | Les modèles et les exercices ne passent plus d'un appareil à l'autre |
| `v2-16` | rien | `screens.traces` | rien | Un nouveau tracé est gardé sans cœur ni cadence. Le cœur d'un ancien tracé ne s'efface plus depuis les réglages. Si quelqu'un retire son accord santé, jouer la ligne donnée dans le fichier |
| `v2-17` | 44, 43, 42, 39, 38, 36, 35, 34, 31, 27, 22, 21 | `screens.atlas` | rien | L'ancienne Aventure revient |
| `v2-18` | 45, 44, 43, 42, 39, 38, 36, 34, 27, 23 | aucun | Le compte des achats en attente | Rien |
| `v2-19` | rien | aucun | rien | Le tableau du coach reprend son ancien ordre |
| `v2-20` | rien | aucun | rien | Un défi de distance en natation en cours revient à 0 |
| `v2-21` | 44, 43, 42, 39, 38, 36, 34, 27, 22 | `screens.carte` | rien | Les zones privées ne s'appliquent plus : chaque appareil coupe seul les deux bouts d'un tracé partagé, avec la même règle |
| `v2-22` | 44, 43, 42, 39, 38, 36, 34, 27 | `screens.laboratoire` | Les résumés des tracés, que les appareils recalculent | L'ordre des analyses ne passe plus d'un appareil à l'autre |
| `v2-23` | 45, 44, 43, 42, 39, 38, 36, 34, 27 | aucun | Les totaux communs, recalculés s'il revient | L'écran social ralentit de nouveau quand il y a beaucoup de comptes. Refusé si la règle des reçus a été ouverte |
| `v2-24` | 28 | aucun | Qui avait ouvert son effort à un coach | L'effort ne sort plus du serveur. Si le paquet revient, chacun doit rouvrir son partage |
| `v2-25` | rien | aucun | rien | Rien |
| `v2-26` | rien | aucun | rien | Les nouveaux champs ne sont plus demandés. Ce qui est déjà noté reste |
| `v2-27` | 44, 43, 42, 39, 38, 36, 34 | `screens.cordee_commune` | Les téléphones inscrits aux avis et les avis en attente, les défis communs et leurs résultats | « Ton équipe », le duo et la quête commune reviennent. Les ouvrages, les sorties, les réponses et les profils sportifs restent dans la base, illisibles, et reviennent avec le paquet |
| `v2-28` | rien | `screens.coach_series`, `screens.coach_reports`, `screens.coach_invites`, `screens.coach_board` | rien | L'espace coach d'avant revient, et ses places aussi : 3 sportifs sans offre, 20 avec TITAN+. Le site dit alors moins que ce que la base accepte. Un envoi en série ne s'annule plus d'un geste. Le journal des séries porte des messages et doit s'effacer après 180 jours : si le paquet ne revient pas d'ici là, demander les lignes `--ERASE` |
| `v2-30` | rien | `content_report_v1`, `guild_report_v1` | rien. Ce qui a été vidé ne revient pas | Rien. Les signalements suivent de nouveau l'ancienne règle, qui en fait moins que la page de confidentialité : le réappliquer vite |
| `v2-31` | 35 | `screens.atlas` | rien | L'ancienne Aventure revient, à l'endroit où chacun l'avait laissée. Ce qui a été fait dans l'Atlas reste dans la base et revient avec le paquet, sans être compté deux fois |
| `v2-32` | rien | aucun | rien. Les lignes retirées des guildes ne reviennent pas | Rien. Les personnes qui ont repris un club le gèrent encore. L'ancienne règle, qui en fait moins, revient pour les prochains départs : le réappliquer vite |
| `v2-34` | 44, 43, 42, 39, 38, 36 | aucun | rien. Les encouragements des deux dernières semaines restent dans la base, illisibles, puis s'effacent comme prévu | « Encourager » quitte la tête du Fil. La semaine des amis reste affichée |
| `v2-35` | rien | aucun | rien | Un village arrangé sur un appareil n'arrive plus sur un autre. Ce qui était écrit reste dans la base et revient avec le paquet |
| `v2-36` | 44, 43, 42, 38 | `screens.meme_seance` | Les formes envoyées, leurs invitations et le lien entre une séance et une forme. Les séances restent toutes dans le carnet | « La même séance » quitte l'écran Défis. Les trois défis restent |
| `v2-37` | 39 | aucun | rien. Le fuseau déjà écrit reste dans chaque séance | Rien. Les séances gardent leur jour. Les imports suivants comptent de nouveau à l'heure de Paris |
| `v2-38` | 44, 43, 42 | `screens.cairn` | rien. Les cairns restent dans la base, illisibles ; quatre mois après chaque choix, la mesure, les jours et le mot s'effacent comme prévu, le nombre de pierres reste ; un départ ou un blocage survenu entre-temps est pris en compte si le paquet revient | Le cairn quitte la Communauté. Les séances ne changent pas |
| `v2-39` | rien | `screens.carnet` | rien. Le numéro de chaque compte reste dans la base et revient avec le paquet. L'effacer demande un second accord : un ancien carnet ne serait plus reconnu comme celui du compte | Les séances déjà reprises restent, à 0 XP. Celles de moins de 30 jours comptent de nouveau dans les jours vus par les amis et la semaine de la guilde. Un carnet se reprend de nouveau comme un ancien export |
| `v2-42` | 44, 43 | `screens.traces_amis` | rien. Les dessins des 90 derniers jours restent dans la base, illisibles, puis s'effacent comme prévu ; une zone privée ajoutée entre-temps les retire si le paquet revient. Un parcours retiré d'une sortie ou d'un défi ne revient pas | La case et les tracés quittent le partage et le Fil. Les partages restent. Les zones privées gardent leur place |
| `v2-43` | 44 | `screens.village` | rien. Les pièces données ou dépensées au village restent dans les crédits de chaque compte. Les villages restent dans la base, illisibles, et reviennent avec le paquet | Le village quitte l'onglet Aventure. Les séances, l'XP et les crédits ne changent pas |
| `v2-44` | enlever la date des pièces, sinon le fichier refuse | rien | quel jour de la personne chaque gain du jour a compté. Les pièces données restent | Les montants d'avant reviennent |
| `v2-45` | rien | aucun | Quelle image du village chaque personne avait choisie | Elles retrouvent leur montagne. Les anciens portraits peints restent |

Essayé le 27/12/2026 sur une base jetable remplie de comptes inventés : chaque paquet appliqué, retiré, réappliqué, seul et avec les autres. Le contrôle
« Retours arriere des paquets » de GitHub le rejoue à chaque changement. Les paquets `v2-01` à `v2-09b`, déjà en production, ne sont pas couverts.

## Le jour de la mise en ligne du site

- [ ] Choisir une heure calme, et rester disponible ensuite.
- [ ] Noter la version Netlify en ligne : c'est elle qu'on remet en cas de problème.
- [ ] Changer `CACHE_NAME` dans `sw.js`, pour que le site installé se mette à jour.
- [ ] Dans `tools/audit-live.mjs` : ajouter `reglages` et `notifications` à la liste `APP`, et attendre une redirection (301) pour `/carriere` et
      `/fonctions`.
      Ce contrôle lit le site en ligne : ces deux changements ne passent qu'une fois la nouvelle version publiée.
- [ ] Après l'envoi, `/build-info.json` annonce le bon commit et le contrôle du référencement est vert.
- [ ] Avec le compte de recette : connexion, une séance, Progrès, Aventure, abonnement affiché, déconnexion.
- [ ] Sur un téléphone où l'ancien site est installé : la nouvelle version se propose, puis s'ouvre.

**On revient en arrière tout de suite** si l'on ne peut plus se connecter, enregistrer une séance ou envoyer les séances en attente. On n'essaie
pas de réparer en ligne.

## Les quatorze jours suivants

| À regarder | Où | On s'inquiète si |
|---|---|---|
| Erreurs du site et de l'application | Journaux d'erreurs clients, Play Console › Android vitals | Elles dépassent les deux semaines d'avant |
| Séances en attente d'envoi | Messages à l'aide, journaux du serveur | Des personnes disent qu'une séance ne part pas |
| Achats | Sonde production | Elle dit `purchases_waiting` (seulement avec les paquets `v2-12` et `v2-18`) |
| Premières séances | Statistiques internes | La part des nouveaux comptes qui enregistrent une séance baisse |
| Pages référencées | Google Search Console | Des pages disparaissent de l'index |
| Avis | Fiche Google Play | Une même gêne revient trois fois |

## Ce qui reste à décider par toi

- **« Une blessure ? »** (village, avant d'ouvrir `screens.village`) : TITAN garde la date de début d'une convalescence, une donnée de santé. La
  personne donne son accord en appuyant, après l'avoir lu ; la date s'efface à la reprise. Un juriste doit relire cet accord, son texte dans les trois
  langues et la confidentialité, pour les 13 à 15 ans aussi. La déclaration de données de Google Play et d'Apple doit la citer.
- **Textes légaux** (R7) : aucun médiateur de la consommation n'est choisi. Un juriste doit relire l'accord d'un parent avant 15 ans, la rétractation
  et les traductions. L'immatriculation et le téléphone du vendeur restent non publiés, selon la décision du 26/12/2026.
- **Signalements** (R7) : les pages promettent une lecture sous 48 heures. Il faut regarder la file au moins un jour sur deux avant d'ouvrir
  `content_report_v1` et `guild_report_v1`, et appliquer d'abord le paquet `v2-30`.
- **Play Console** (R6, R10) : la case « Journaux de plantage » passe à Oui avec cette version. Les textes anglais et allemands de la fiche sont à
  faire relire.
- **Créer un parcours, Mes points** : dans l'application, ces deux écrans s'ouvrent sans fond de carte, car aucun fournisseur de cartes n'est
  branché. Tu peux les garder ainsi ou les fermer. La carte de TITAN n'y est pas encore : elle sert aux sorties.
- **La carte de TITAN** (N3, N4) : TITAN sait produire sa propre carte, et les écrans savent l'afficher. Rien ne s'ouvre avant, dans cet ordre :
  1. créer le stockage chez Cloudflare et choisir l'adresse de la carte : vingt minutes, pas à pas, dans `docs/CARTE.md`. Coût estimé : moins de
     0,10 $ par mois, tarif à relire chez Cloudflare. L'adresse prévue est `carte.titan-app.fr` ; un autre nom se change dans le code ;
  2. appliquer le paquet `v2-21` (**ACCORD**) ;
  3. mettre en ligne le site et une nouvelle application : l'ancienne n'a pas le moteur de carte. **La carte n'a jamais été vue sur un vrai
     Android ni sur un vrai iPhone.** L'essayer d'abord sur les deux : une sortie colorée, le plein écran, une zone privée placée en déplaçant la
     carte, puis la même sortie sans réseau (le tracé reste, une phrase dit que le fond manque) ;
  4. ouvrir `screens.carte` (**ACCORD**). Le fermer remet l'écran d'avant, tout de suite.
- **L'Atlas** (N5, N6) : `screens.atlas` s'ouvre dans cet ordre, base d'abord, drapeau ensuite, application en dernier :
  1. appliquer `v2-17`, `v2-23`, puis `v2-31` (**ACCORD**). Rien ne se voit : l'ancienne Aventure reste. Avant, jouer si tu veux la requête de
     comptage de `docs/human-design-iii/PASSAGE-ATLAS.md` : elle lit seulement, et dit combien de joueurs sont concernés ;
  2. mettre le site en ligne, drapeau fermé. Rien ne se voit non plus ;
  3. ouvrir le drapeau pour tes testeurs (**ACCORD**). Sur un compte qui a déjà des balises, vérifier quatre choses : l'écran de passage dit le bon
     nombre de balises ; elles brûlent sur la carte ; l'Histoire montre « Avant l'Atlas » ; drapeau refermé, l'ancienne Aventure est intacte. Puis
     ouvrir pour tous (**ACCORD**) ;
  4. publier l'application. Une application plus ancienne garde l'ancienne Aventure et continue d'y écrire : une balise allumée là-bas s'ajoute à
     l'Atlas à la visite suivante. Une application à jour devant une base sans `v2-31` garde aussi l'ancienne carte.

  Le fermer remet l'ancienne Aventure, tout de suite, à l'endroit où chacun l'avait laissée. Ce qui a été fait dans l'Atlas attend dans la base. Pour
  retirer aussi `v2-31`, rarement utile : « Retirer un paquet », plus haut (**ACCORD**).
- **Le personnage** (F23) : `screens.personnage` s'ouvre sans rien appliquer à la base. Tout se calcule avec les séances déjà enregistrées.
  1. mettre le site en ligne, drapeau fermé. Rien ne se voit et aucune image de plus n'est chargée ;
  2. ouvrir le drapeau pour tes testeurs (**ACCORD**). Vérifier sur un compte qui a déjà des séances : ses pièces sont là d'un coup, sans scène
     rejouée ; après une séance, « Encore N jours actifs » baisse d'un ; une deuxième séance le même jour ne le change pas. Puis ouvrir pour tous
     (**ACCORD**) ;
  3. publier l'application. Une application plus ancienne ne montre rien.

  Il n'a pas besoin de l'Atlas : tant que `screens.atlas` est fermé, la cape et l'aide à la marche se choisissent au Profil et restent sur l'appareil.
  Une fois l'Atlas ouvert, ce sont celles de l'Atlas. Le fermer retire les écrans, tout de suite ; les pièces reviennent telles quelles à la réouverture.
- **La crête du plan** (F20) : `screens.crete_plan` s'ouvre sans rien appliquer à la base. Elle lit ce que la personne peut déjà lire. Sans attendre ce drapeau, la phrase d'un objectif change sur l'Accueil, le Planning et sa page : le dernier jour, ou quand le reste demanderait trop, elle ne réclame plus ce qui manque.
  1. mettre le site en ligne, drapeau fermé. Rien ne se voit, aucun fichier de plus n'est chargé et le coach n'est pas interrogé ;
  2. ouvrir le drapeau pour tes testeurs (**ACCORD**). Avec un compte suivi par un coach et un objectif daté : la semaine en cours, les séances
     faites et celles qui restent sont les mêmes que dans « Mon coach ». Puis ouvrir pour tous (**ACCORD**) ;
  3. publier l'application. Une application plus ancienne garde la courbe.

  Quand le coach arrête le suivi, la page reprend la courbe si `screens.coach_followup` est fermé. S'il est ouvert, les semaines faites restent
  dessinées. Dans les deux cas, les séances comptées et le total ne changent pas, et l'appareil ne garde rien de ce que le coach avait prévu.
- **Le hameau** (F24) : `screens.hameau` s'ouvre sans rien appliquer à la base. Tout se calcule avec les séances déjà enregistrées.
  Les images sont définitives : quatre saisons, plus la nuit d'été et la nuit d'hiver, 2,1 Mo en tout ; une première visite en charge au plus 450 Ko.
  `node --test tests/hameau-images.test.mjs` les vérifie, avec leur poids.
  1. mettre le site en ligne, drapeau fermé. Rien ne se voit et aucune image du hameau n'est chargée ;
  2. ouvrir le drapeau pour tes testeurs (**ACCORD**). Sur un compte qui a déjà des séances, le village est là d'un coup, à son état, sans rien
     annoncer de « nouveau » ; après une séance, une chose bouge ; l'Accueil dit ce qui vient. Puis ouvrir pour tous (**ACCORD**) ;
  3. publier l'application. Une application plus ancienne ne montre rien.

  Il n'a pas besoin de `screens.atlas` : fermé, seuls les jours actifs comptent ; ouvert, chaque ouvrage bâti avance aussi le village. Le nom du
  village et les décors restent sur l'appareil, sauf si `v2-35` est appliqué et `screens.atlas` ouvert : ils suivent alors la personne. Le Camp n'est
  ni converti ni supprimé. Fermer le drapeau retire l'écran, tout de suite ; le village revient tel quel à la réouverture.

  **Appareil neuf, hameau et personnage** : tant que le journal n'est pas entier et que l'appareil n'a rien retenu, l'image garde sa place et une
  phrase dit pourquoi ; après une lecture en échec, « Réessayer ». Jamais un village vide ni un personnage sans ses pièces, même un instant.
  Écrans du site regardés à 390 et 1280 px. Écrans de l'application regardés une fois, dans l'aperçu Web du dépôt (412 px, données fictives) :
  `Hameau`, `Profile`, `QG` et `SessionResult` avec `?journal=encore`, `panne` ou `entier`. Pas regardé : un vrai téléphone, Android ou iPhone.
- **Les trouvailles et le compagnon** (F25) : `screens.trouvailles` s'ouvre sans rien appliquer à la base. Tout se calcule avec les séances déjà
  enregistrées ; seul le paysage choisi reste sur l'appareil. Les images sont définitives : quatre-vingts trouvailles,
  trente-six poses et neuf paysages, 5 Mo en tout sur le site, avec l'ombre de chacune. Une page du carnet en charge moins de 100 Ko, une scène moins de 120 Ko.
  `node --test tests/trouvailles-images.test.mjs` les vérifie, avec leur poids.
  1. mettre le site en ligne, drapeau fermé. Rien ne se voit et aucune de ces images n'est chargée ;
  2. ouvrir le drapeau pour tes testeurs (**ACCORD**). Sur un compte qui a déjà des séances, le carnet est rempli d'un coup, sans scène rejouée ;
     le premier jour actif suivant apporte une trouvaille, une deuxième séance le même jour n'en ajoute pas ; la page dit ce qui donne chacune des
     autres. Puis ouvrir pour tous (**ACCORD**) ;
  3. publier l'application. Une application plus ancienne ne montre rien.

  Rien ne se tire au sort, ne s'achète ni ne se perd : après une pause, le carnet et le compagnon sont tels quels. Fermer le drapeau retire les
  écrans, tout de suite ; tout revient tel quel à la réouverture. Sur un appareil neuf, même règle que le hameau et le personnage, juste au-dessus.
- **La ligne de l'Accueil** (personnage, trouvailles, hameau) : une seule des trois se montre, celle qui est le plus près de sa prochaine étape. À moins
  de dix points d'écart, la moins vue récemment passe ; après trois jours actifs de suite, elle laisse la place. `tests/accueil-jeu.test.mjs` simule
  une année : chacune se montre au moins un jour sur cinq.
- **La Cordée** (N8) : `screens.cordee_commune` s'ouvre dans cet ordre :
  1. appliquer `v2-11`, `v2-17`, `v2-21`, `v2-23`, puis `v2-27` (**ACCORD**) ;
  2. relire les textes légaux : confidentialité version 35, suppression du compte version 15, règles version 4. Ils nomment la Cordée, les
     sorties, les réponses, le profil sportif et l'identifiant d'envoi du téléphone, et partent en ligne avec le site (**ACCORD**). Ils disent « si la
     fonction est activée » : drapeau fermé, ils décrivent une chose qui n'existe pas encore pour les joueurs et rien de nouveau n'est enregistré.
     Un essai refuse une table absente de ces pages : pour ne les changer qu'à l'ouverture, il faudrait publier le site et ouvrir le même jour ;
  3. régler un écart dans la politique de confidentialité, **avant d'ouvrir ce drapeau** : l'article 3 dit que la bibliothèque de parcours n'est
     « jamais partagée », et l'article 4 que le parcours d'une sortie proposée se voit par ceux qui viennent. L'article 3 n'a pas été changé : son
     nouveau texte est à écrire, puis à valider par Théo (**ACCORD**). La note de Google Play suit la même règle : première ligne du § 4 quinquies
     de `mobile/docs/PUBLIER_PLAY_CONSOLE.md` ;
  4. ouvrir le drapeau pour tes testeurs, puis pour tous (**ACCORD**). Le fermer remet l'écran d'avant, tout de suite, et n'efface rien.
     À la première lecture, un ancien blocage s'applique : la personne bloquée sort de l'équipe ouverte par celle qui l'a bloquée, une équipe de deux se
     sépare. Refermer le drapeau ne les réunit pas ;
  5. pour retirer aussi `v2-27` de la base, rarement utile : « Retirer un paquet », plus haut (**ACCORD**).
- **Le tracé montré aux amis** (F41) : `screens.traces_amis` s'ouvre dans cet ordre :
  1. appliquer `v2-42`, après `v2-38` (**ACCORD**) ;
  2. mettre en ligne les textes légaux, confidentialité version 35 et suppression du compte version 15, avec le site (**ACCORD**). Réponse de Théo du 29/12/2026, mot pour mot : « oui je suis d'accord pour les textes de
     confidentialité ». La question : « Tu es d'accord avec ces textes de confidentialité pour le parcours des amis ? ». Théo en avait lu un résumé, pas
     le texte entier : tracé montré par choix et à partir de 15 ans ; dessin sans carte, lieu ni heure ; au moins 300 m cachés autour du départ et de
     l'arrivée sauf si la personne l'enlève ; 90 jours au plus ; un départ peut finir par se deviner ; aucun juriste n'a relu. Cet accord garde les textes
     dans `design/hd3`. Il ne couvre ni la mise en ligne, ni l'ouverture du drapeau, ni un envoi à Google, ni un changement de l'article 3 sur la bibliothèque ;
  3. répondre à Google Play : § 4 quinquies de `mobile/docs/PUBLIER_PLAY_CONSOLE.md` (**ACCORD**) ;
  4. ouvrir le drapeau pour tes testeurs, puis pour tous (**ACCORD**). Le fermer cache la case et les dessins tout de suite, et n'efface rien.
- **Le village** : `screens.village` s'ouvre dans cet ordre :
  1. appliquer `v2-43`, après `v2-42` (**ACCORD**). Rien ne se voit ;
  2. relire les textes légaux qui le nomment (**ACCORD**) ;
  3. ouvrir le drapeau pour tes testeurs, puis pour tous (**ACCORD**). Le fermer remet l'onglet d'avant, tout de suite, et n'efface rien ;
  4. la date des pièces, n'importe quel jour, se choisit à part (**ACCORD**), la veille au plus tard : ce jour-là, les crédits donnés à chaque séance s'arrêtent et les jours actifs donnent des
     pièces. Ce passage est dans `v2-44`, à appliquer après `v2-43` (**ACCORD**) ; la base refuse la date sans lui. Le village s'ouvre ce même jour, et
     la pub au choix aussi, sur Android et sur iPhone : sans elle, TITAN+ serait seul à recevoir les 12 pièces du jour (`docs/SORTIE.md`). La
     semaine coupée paie cinq jours en tout, ceux d'avant compris, et toujours le premier depuis l'ouverture (160). Passée, la date ne se déplace plus : on la retire, ou on remet la même.
  5. les textes publics à changer ce jour-là, pas avant (**ACCORD**) : `niveaux-et-xp` (10 % de l'XP, semaine tenue à 50, gain de niveau), les conditions
     (§ 4.1 et § 5 : d'où viennent les crédits, semaine tenue à 50), `titan-plus` (« pas de crédits en plus » : TITAN+ reçoit sans pub les pièces que les
     autres reçoivent après une pub), la confidentialité et la page de suppression (une ligne par jour pris), l'aide de l'application, en trois langues.
     Les écrans connectés changent seuls : ils lisent le drapeau et les montants du serveur.
- **La publicité à 13 et 14 ans** : `ads.teens`, fermé. Un avocat d'abord, puis l'essai sur un vrai téléphone, les textes et les déclarations des magasins :
  `docs/PUB_13_14_ANS.md` (**ACCORD** à chaque étape).
- **La pub au choix sur Android** : `ads.android.rewarded`, douze pièces, une fois par jour, comme sur iPhone. À préparer avant le jour des pièces, et à ouvrir ce jour-là, pas plus tard, dans cet ordre. Aucun
  identifiant ne s'écrit dans le dépôt. Les noms des boutons d'AdMob peuvent varier un peu.
  1. créer le bloc : sur `apps.admob.com`, « Applications », TITAN (Android), « Blocs d'annonces », « Ajouter un bloc d'annonces », « Avec récompense » (pas
     « Interstitiel avec récompense »). Nom `TITAN_Android_Rewarded`, montant 12, élément `pieces`, le reste sans y toucher. Copier l'identifiant qui
     contient une barre « / » ;
  2. dans GitHub, la variable `TITAN_ANDROID_AD_REWARDED` ; dans Netlify, pour les fonctions seulement, `ADMOB_ANDROID_REWARDED_UNIT` et
     `ADMOB_SSV_ENABLED` à `true` (**ACCORD**) ;
  3. dans AdMob, ouvrir le bloc, « Paramètres avancés », « Validation côté serveur », coller `https://titan-app.fr/functions/admob-ssv`, puis valider. Avant
     le point 2, cette validation échoue : c'est normal ;
  4. essayer une version `ads=test` sur un vrai téléphone Android. Ne jamais toucher une vraie pub de TITAN : Google peut fermer le compte ;
  5. ouvrir le drapeau (**ACCORD**). Le fermer retire la carte et n'efface rien.

  À régler avant de l'ouvrir :
  - l'âge pour consentir seul est 16 ans en Allemagne, et TITAN demande 15 ans partout, site et iPhone compris : à faire vérifier par un juriste ;
  - les bannières Android, fermées, peuvent demander des pubs personnalisées dès 15 ans : à revoir avant d'ouvrir `ads.android` ;
  - les règles de Google pour les moins de 18 ans, à lire dans ses pages d'aide : elles n'ont pas pu être ouvertes pendant ce travail ;
  - une annonce d'essai vue en entier sur un téléphone Android, avec les douze pièces reçues une seule fois ;
  - les textes : confidentialité, « Sécurité des données » et « Annonces » de Google Play (`docs/ADMOB_V2_RECETTE.md`, § 6 bis).
- **Mon carnet** (F21) : `screens.carnet` s'ouvre dans cet ordre. Tant que la clé n'existe pas, tout marche : le carnet s'enregistre, et l'écran dit
  clairement qu'il n'est pas scellé.
  1. appliquer `v2-39` (**ACCORD**). Rien ne se voit. À faire **avant la clé** : un carnet scellé avant ce paquet ne dit pas de quel compte il
     vient. Il se lit bien, mais son dernier mois attend. L'écran propose alors d'en enregistrer un nouveau ;
  2. mettre le site en ligne, drapeau fermé. Rien ne se voit non plus ;
  3. créer la clé (**ACCORD**), toi-même : « Créer la clé du carnet », juste après ;
  4. ouvrir le drapeau pour tes testeurs (**ACCORD**). Sur ton compte, vérifier quatre choses. « Enregistrer mon carnet » finit par « Carnet
     enregistré et scellé ». En mode avion, `/lire-mon-carnet` ouvre ce fichier et le dit intact. Change un chiffre dans le fichier avec un éditeur
     de texte : la page dit « modifié », et l'import le refuse. Reprends le vrai fichier : aucune séance ne se double. Puis ouvrir pour tous
     (**ACCORD**) ;
  5. publier l'application. Elle doit contenir la ligne publique de la clé. Une application plus ancienne ne montre rien.

  Fermer le drapeau retire « Mon carnet » tout de suite. Les fichiers déjà enregistrés se lisent toujours sur `/lire-mon-carnet` : cette page
  existe même drapeau fermé, sans lien vers elle et hors des moteurs de recherche.
- **Créer la clé du carnet** (F21, **ACCORD**). Une seule fois, dix minutes, sur ton ordinateur. Aucune session ne peut le faire à ta place : la clé
  secrète passerait dans ses échanges. **Ne la colle jamais dans une conversation, un e-mail ou le dépôt.**
  1. Ouvre un terminal dans le dossier du projet, puis tape `node tools/carnet-cle.mjs`. Deux textes s'affichent : la clé secrète, puis une ligne
     publique. Rien n'est écrit sur le disque.
  2. Chez Netlify : le site › Project configuration › Environment variables › Add a variable. Nom : `TITAN_CARNET_KEY`. Coche « Contains secret
     values ». Colle la clé secrète pour « Production » seulement. Si Netlify demande une portée, choisis « Functions ».
  3. Copie aussi la clé secrète dans ton coffre de mots de passe. Netlify ne la remontre plus.
  4. Donne **la ligne publique** à une session. Elle n'est pas secrète. La session l'écrit dans `js/core/carnet-cles.js`, lance
     `node tools/build-carnet.mjs`, recopie le fichier dans l'application, et ouvre une demande de fusion.
  5. Ferme le terminal. Le sceau commence au déploiement qui suit. D'ici là, une clé posée seule ne fait rien : le site exige les deux moitiés.
- **Changer la clé du carnet** (F21, **ACCORD**). Inutile tant que tout va bien. Une ligne publique ne se retire jamais : les anciens carnets en ont
  besoin. Chaque carnet porte le nom de sa clé, donc plusieurs clés vivent ensemble.
  - **Tu veux juste en changer, ou tu l'as perdue** : crée une nouvelle clé comme ci-dessus. La session ajoute la nouvelle ligne et écrit
    `jusque` sur l'ancienne, avec le lendemain de la mise en ligne (`"2027-01-31T00:00:00.000Z"` par exemple). Les carnets déjà faits restent bons.
    Un carnet daté d'après, avec l'ancienne clé, n'est plus garanti.
  - **Quelqu'un l'a vue** : crée une nouvelle clé, remplace d'abord la valeur chez Netlify, et remets le site en ligne sans attendre. La
    session ajoute la nouvelle ligne et écrit `perdue: true` sur l'ancienne. Les carnets de cette clé se
    lisent toujours, mais TITAN dit que leur sceau n'est plus garanti. Chacun peut en enregistrer un nouveau.
  - Dans les deux cas, publier aussi l'application. Avant sa mise à jour, elle dit « Sceau non reconnu par cette version de TITAN ».
- **Ce que prouve le sceau, et ce qu'il ne prouve pas** (F21). Il prouve que le fichier vient de TITAN et n'a pas changé depuis. Il ne prouve pas
  qu'une séance a eu lieu, ni qui l'a faite. Le site et l'application vérifient le sceau, sur l'appareil. **La base ne le vérifie pas** : elle garantit
  seulement qu'une séance reprise ne rapporte rien. Ne jamais écrire, dans une page ou une réponse, que le serveur vérifie le sceau à l'import.
- **La même séance** (F18) : `screens.meme_seance` s'ouvre après `screens.cordee_commune`, dont elle reprend les relations, les signalements et les
  avis. Appliquer d'abord `v2-36` (**ACCORD**), puis ouvrir le drapeau pour tes testeurs, puis pour tous (**ACCORD**). Le fermer retire la carte et
  l'invitation, tout de suite, et n'efface rien : les séances déjà faites restent au carnet.
- **Les avis sur téléphone** (N8) : cinq motifs, un par jour au départ, jamais entre 21 h et 8 h. **Tout est éteint** : l'application ne demande pas la
  permission et le serveur n'envoie rien. Sans eux, la Cordée marche et les nouvelles se lisent dans la cloche. **Décision de Théo** : l'envoi passe
  par Expo, un nouveau prestataire (États-Unis), qui reçoit l'identifiant d'envoi du téléphone et le texte de l'avis. Sans accord, ne rien allumer.
  Pour les allumer :
  1. dans ton compte Expo, noter l'identifiant du projet (une suite de lettres et de chiffres, visible sur la page du projet) ;
  2. Android : créer le projet Firebase, télécharger `google-services.json` et donner à Expo la clé de compte de service (Expo › Credentials ›
     Android › FCM V1). Ni l'un ni l'autre n'entre dans le dépôt ;
  3. iPhone : dans le compte Apple Developer, cocher « Push Notifications » sur l'identifiant de l'application, puis créer une clé APNs et la donner
     à Expo. Le profil de signature est à refaire ;
  4. construire l'application avec `TITAN_EXPO_PROJECT_ID` et, pour Android, `TITAN_GOOGLE_SERVICES_FILE` (le chemin du fichier). Une application
     construite sans eux ne propose pas les avis ;
  5. Play Console et App Store Connect : déclarer l'identifiant de l'appareil dans la fiche « Sécurité des données » ;
  6. Netlify : `PUSH_ENABLED=true` (**ACCORD**), et `EXPO_ACCESS_TOKEN` si tu actives la sécurité renforcée chez Expo. Le retirer arrête tout envoi
     au quart d'heure suivant ;
  7. essayer sur un vrai Android et un vrai iPhone : un avis arrive, un appui ouvre le bon écran, la déconnexion coupe les avis.
- **Le coach** (N9) : quatre drapeaux, fermés, à ouvrir un par un et dans cet ordre, après le paquet `v2-28` (**ACCORD** pour chacun).
  1. `screens.coach_board` : « À traiter », pour tous les coachs. Il demande `screens.coach_followup` pour ajuster une séance depuis le téléphone.
  2. `screens.coach_invites` : le lien d'invitation pour tous ; la liste de sportifs avec Coach Ultra.
  3. `screens.coach_series` : un geste pour plusieurs sportifs et les réponses prêtes, avec Coach Ultra. Il demande `screens.coach_board` et
     `screens.coach_followup`, puis `screens.coach_programs` pour les programmes.
  4. `screens.coach_reports` : les rapports PDF et le tableau du mois, avec Coach Ultra.
  Tant qu'ils sont fermés, Coach Ultra n'offre que ses quinze places : **ne pas annoncer ces outils dans une page de vente avant leur ouverture**.
  Le jour où ils ouvrent, corriger les phrases qui disent que les deux offres ont la même suite (`titan-plus`, `pour-les-coachs`, accueil, `en/`, `de/`
  et article 4.2 bis des conditions) : elles sont vraies aujourd'hui et ne le seraient plus.
  Fermer un drapeau remet l'écran d'avant, sans rien effacer. Un coach qui arrête de payer garde son journal, l'annulation et ses réponses.
  Retirer `v2-28` ne sert presque jamais : fermer les drapeaux suffit. S'il le faut : « Retirer un paquet », plus haut (**ACCORD**).
- **Quand appliquer les paquets.** Théo a décidé des places : TITAN+ 0, Coach 5, Coach Ultra 15 (27/12/2026). Il n'a pas décidé de la date des paquets.
  Dans les deux cas, `v2-09c` passe d'abord, seul, sans attendre le nouveau site.
  **À décider par Théo**, entre deux possibilités :
  1. **Recommandé : le nouveau site d'abord, les paquets quelques jours calmes plus tard**, un par un, de `v2-10` à `v2-28`, puis `v2-30`, `v2-31`, `v2-32`, `v2-34`, `v2-35`, `v2-36`, `v2-37`, `v2-38`, `v2-39`, `v2-42`, `v2-43`, `v2-44` et `v2-45`. Tant qu'aucun paquet
     n'est appliqué, remettre l'ancien site ne casse rien. Pendant ces quelques jours, un compte gratuit ou TITAN+ peut encore suivre des sportifs, alors
     que les conditions parlent d'une offre Coach. La base accepte plus que ce qui est écrit : personne ne perd rien. Mesuré le 27/12/2026 sur une base d'essai
     sans aucun paquet : gratuit 3 places, TITAN+ 20, Coach 5, Coach Ultra 15. Coach et Coach Ultra ont donc déjà ce que disent les textes. Face à cette base, le
     nouveau site n'affiche ni erreur ni promesse : sans offre Coach, il montre les deux offres et aucun bouton pour inviter (`tests/e2e/coach-l8.e2e.mjs`).
  2. **Le même jour** : le site, puis aussitôt les dix-neuf paquets de `v2-10` à `v2-28`, car chacun refuse de passer sans celui d'avant. Les textes et la base
     disent la même chose dès le premier jour. En échange, il y a beaucoup à faire ce jour-là, et un problème serait plus long à situer.

  **Écarté après essai : les paquets `v2-10` à `v2-27` avant le site.** `v2-11` l'empêche. Le site d'aujourd'hui, face à une base d'essai où ces paquets sont
  appliqués, répond « Le bilan n'a pas répondu correctement » à un abonné TITAN+ dans les deux cas dits plus haut. Ses textes de club diraient aussi « 12 minutes
  d'effort » quand la base compte dix minutes de sport. Le nouveau site lit les deux réponses. Seuls `v2-09c`, qui doit passer avant, et `v2-10`, qui n'apporte rien de visible, le peuvent.
  Dans tous les cas, `v2-28` ne passe pas avant le nouveau site : l'ancien promettrait des places que la base refuse.
  La version 14 des conditions s'applique « à partir de sa mise en ligne » : si la publication tarde, sa date (« mise à jour le 27 décembre 2026 »)
  se change dans `tools/build-public-docs.mjs` et `tools/data/legal-versions.json`.
- **Avant la mise en ligne : prévenir les abonnés TITAN+ que le suivi de sportifs passe dans l'offre Coach** (N9). TITAN+ est vendu aujourd'hui avec
  « 20 sportifs suivis ». Aucun lien coach n'existait en production le 27/12/2026, donc personne ne perd un suivi. Les conditions (article 13)
  promettent qu'un changement important est signalé dans l'application et dans les nouveautés ; la nouveauté est écrite. **Rien n'est envoyé : Théo
  décide de la date et de la manière.** Message prêt :
  - Français : « Ton abonnement TITAN+ change sur un point. Suivre des sportifs passe dans les offres Coach : 5 sportifs avec Coach, 15 avec Coach
    Ultra. Ton prix et tes autres avantages ne changent pas. Être suivi par un coach reste gratuit. Si ce changement te gêne, tu peux arrêter ton
    abonnement sans frais, ou nous écrire. »
  - English: “One thing changes in your TITAN+ subscription. Following athletes moves to the Coach offers: 5 athletes with Coach, 15 with Coach Ultra.
    Your price and your other benefits stay the same. Being followed by a coach stays free. If this change does not suit you, you can stop your
    subscription at no cost, or write to us.”
  - Deutsch: „In deinem TITAN+-Abo ändert sich ein Punkt. Sportler zu begleiten gehört jetzt zu den Coach-Angeboten: 5 Sportler mit Coach, 15 mit
    Coach Ultra. Dein Preis und deine anderen Vorteile bleiben gleich. Von einem Coach begleitet zu werden bleibt kostenlos. Wenn dir das nicht
    passt, kannst du dein Abo kostenlos beenden oder uns schreiben.“
- **Un texte légal à compléter avant d'ouvrir ces drapeaux** (N9). La page n'a pas été changée. Texte proposé pour la politique de
  confidentialité, à la suite du paragraphe sur le check-in : « Si tu es coach, TITAN garde tes réponses prêtes jusqu'à ce que tu les effaces, et
  180 jours la liste de tes envois à plusieurs sportifs, pour te permettre de les relire ou de les annuler. Quand tu invites plusieurs personnes
  depuis une liste, les noms et les adresses restent sur ton appareil : TITAN ne reçoit que le nombre d'invitations. Les signaux montrés à un coach
  viennent seulement de ce que le sportif partage déjà avec lui. L'effort ressenti n'y entre jamais. »
- **Les offres** (N10) : rien à allumer, rien à régler dans Stripe, RevenueCat, Google Play ou l'App Store, aucune migration, aucun prix changé.
  L'offre montre deux périodes des vraies séances de la personne, ou dit qu'il n'y en a pas encore assez. « Résilier » ouvre les abonnements du
  magasin d'un seul geste. L'application montre ce qui change avant de passer d'une offre à l'autre.
  - **Une seule liste des avantages** : `js/core/offres.js`. Le site, l'application, la page `titan-plus` et l'article 4.2 bis des conditions en
    tirent leurs nombres. Changer un nombre, c'est changer ce fichier, régénérer les pages publiques et recopier le fichier dans l'application ;
    un essai refuse un écart avec la base.
  - **Trois avantages attendent un drapeau** : le laboratoire (`screens.laboratoire`), un geste pour plusieurs sportifs (`screens.coach_series`)
    et les rapports PDF (`screens.coach_reports`). Drapeau fermé, aucune offre n'en parle. Drapeau ouvert, le Profil du site et l'application
    ajoutent le laboratoire d'eux-mêmes, et l'aperçu d'un changement d'offre nomme les deux autres. **Les pages publiques et la feuille « Offres
    coach » ne changent pas seules** : les corriger ce jour-là, avec les phrases de N9 ci-dessus.
  - **L'essai d'une analyse** s'ouvre avec le laboratoire : une seule analyse, un jour à partir du premier résultat, sans paiement. Il est gardé
    sur l'appareil : se déconnecter, ou changer d'appareil, permet un nouvel essai. Le tenir par compte demanderait une table : à faire
    seulement si des personnes en abusent.
  - **À essayer sur de vrais téléphones**, avec un compte de recette : « Résilier » ouvre la bonne page du magasin ; un changement d'offre se fait
    au moment annoncé (Google Play : tout de suite dans les deux sens ; App Store : tout de suite pour monter, au renouvellement pour descendre).
- **Les phrases sur les sauvegardes, à relire par Théo. Le site en ligne ne les dit pas encore.** Depuis le 28/12/2026, GitHub lit la base chaque jour et
  Cloudflare garde la copie chiffrée dans l'Union européenne, 31 jours environ. La politique de confidentialité (version 32, § 7 et 8) et la page de suppression
  du compte (version 12) le disent dans les trois langues, sur `design/hd3` seulement. À décider : attendre la mise en ligne du nouveau site, ou publier ces
  phrases avant, sur le site actuel (**ACCORD**). Relire aussi les accords de sous-traitance (RGPD) avec GitHub et
  Cloudflare.
- **Trois phrases légales à relire par Théo.** La première (`v2-12`) : quand un compte est supprimé, la base garde 45 jours une empreinte de son identifiant, la date et la façon
  dont il a été supprimé. Elle ne garde ni nom ni e-mail. C'est pour qu'une sauvegarde remise en place ne fasse pas revenir ce compte. L'effacement est
  automatique, à chaque suppression de compte et chaque nuit : lu dans le code et essayé. La politique de confidentialité (depuis la version 32) et la page de suppression
  (depuis la version 12) le disent maintenant, en français, anglais et allemand. Elles ne sont pas encore en ligne.
  Les deux autres disent ce qui se passe déjà aujourd'hui. Les textes écrits pour un club ou une guilde restent au groupe, sans lien avec leur auteur. Un
  parrainage ou un tirage au sort garde un code, une date et des nombres, sans identité.
- **PR 172, 131, 147, 156, 157, 158 et 160** : elles n'ont pas été touchées (décision D7). Celles qui changent l'ancienne interface ne
  s'appliqueront plus telles quelles.
