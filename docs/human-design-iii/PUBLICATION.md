# Mettre la nouvelle interface en ligne : guide du propriétaire

Rien de ce guide n'est fait. Chaque action marquée **ACCORD** attend ton accord écrit, une par une : « oui pour la première » ne vaut pas pour
la deuxième. Le détail technique est dans la mission (`09-master-prompt-implementation.md`, section 11), `docs/DEPLOYMENT.md`,
`docs/seo/SEO_GUARD.md` (§ 8) et `mobile/docs/PUBLIER_PLAY_CONSOLE.md`.

## Ce qui change, et ce qui ne change pas

État relevé le 27/12/2026, avec les demandes 217 à 223, puis F9, F14, F6, F12 et N9. La branche `design/hd3` contient la nouvelle interface **et** les lots d'une autre mission
(R1 à R12, N2, N3, N4, N5, N7, F1, F2, F3, F4, F5, F6, F7, F9, F12, F13, F14, N9). Les mettre en ligne se fait d'un seul coup : on ne peut pas publier l'une sans les autres. Si un lot entre après cette date, relire ce tableau.

| Sujet | État |
|---|---|
| Base de données | La nouvelle interface n'ajoute rien. Les autres lots ont préparé **vingt-neuf migrations, non appliquées**, en dix-huit paquets : voir « La base de données » plus bas. Le site et l'application marchent sans elles |
| Drapeaux de production | Rien ne s'ouvre. Les écrans fermés aujourd'hui restent fermés, sans trace à l'écran. La séance structurée et ses modèles (N2) attendent `screens.structure`, le tracé détaillé d'une montre (N3) attend `screens.traces`, la nouvelle Aventure (N5, la vallée de l'Aube) attend `screens.atlas`, la carte des sorties et les zones privées (N4) attendent `screens.carte`, le laboratoire de performances (N7) attend `screens.laboratoire`. La liste complète est dans Administration › Drapeaux |
| Comptes, séances, XP, crédits, abonnements | Rien n'est effacé ni recalculé. La formule de l'XP et les niveaux sont les mêmes. Des **chiffres affichés changent**, parce qu'ils étaient faux : records battus, charge, durée d'un fichier GPX avec une pause, jours actifs (R3, R4). Un fichier TCX de Garmin Connect avec une pause donne maintenant une **durée plus courte** à l'import (F13). Les mètres nagés comptent maintenant en kilomètres : **les totaux et les objectifs d'une personne qui nage augmentent**, et des records de temps et de dénivelé apparaissent pour des séances passées (F2) |
| Résultat d'une séance | Il montre jusqu'à trois mesures du sport pratiqué : victoire et sets, puissance, dénivelé descendu (F2). Une personne suivie peut y relier la séance prévue par son coach, seulement si elle dit oui (F3) |
| Progrès par sport | Un sport choisi dans Progrès répond d'abord à « est-ce que je progresse ? » : coups au golf, points à l'arc, plus longue tenue, cinq derniers matchs. Deux séances différentes ne se comparent jamais ; TITAN dit alors ce qui manque. De nouveaux records apparaissent sans fête, calculés sur les séances déjà notées. Rien pour le parachutisme, la plongée et l'apnée (F6) |
| Coach et sportif suivi | Le tableau du coach met en tête ceux qui ont écrit, puis les absents. Au Planning, la séance du coach garde son titre. Une liaison faite avant entre deux séances de titres différents ne se lit plus : les deux apparaissent, rien n'est effacé (F3) |
| Partage d'un tracé | Même drapeau fermé, **hors connexion, un tracé ne se partage plus** : une phrase le dit. Le téléphone ne peut pas savoir seul s'il y a une zone privée à retirer. En ligne, rien ne change : 300 m retirés à chaque bout (N4) |
| Coach qui prépare une semaine | « Reprendre sa semaine » recopie les séances sept jours plus tard, chacune modifiable. « Écrire à partir du bilan » met trois faits dans le message. Rien ne part sans lui, et une coupure ne crée pas de doublon (F9) |
| Coach qui suit plusieurs personnes | Rien ne change tant que `screens.coach_board`, `screens.coach_series`, `screens.coach_invites` et `screens.coach_reports` sont fermés. Ouverts : « À traiter » dit qui attend, pourquoi, et propose un geste ; Coach Ultra agit sur plusieurs sportifs avec vérification et annulation (N9) |
| Prix et offres TITAN+ | Rien. « Résilier ou être remboursé » ouvre une feuille courte, avec la date de fin et le magasin (F3) |
| Publicité | Mêmes emplacements (décision D8). Mais elle demande maintenant 15 ans ou plus, déclarés : **un compte existant ne voit plus de publicité tant qu'il n'a pas répondu** (R7). Les revenus peuvent baisser au début |
| Page d'accueil publique | Une coureuse et un grimpeur en 3D remplacent le paysage peint, avec les vrais écrans de l'application, puis une année d'exemple en montagnes. L'image de partage ne dit plus « sans publicité ». Adresses, titres, descriptions et prix sont les mêmes (F12) |
| Adresses du site | Quatre adresses changent : `/reglages` et `/notifications` ouvrent leurs écrans, `/carriere` mène aux Statistiques, `/fonctions` mène à l'Aide. `/partage` reçoit un fichier de montre partagé avec le site installé (R9). Les pages référencées gardent leur adresse, leur titre et leur description, sauf la description de `/alternative-strava`, réécrite (R11) |
| Textes légaux | Conditions version 14 (places des coachs, article 4.2 bis), politique de confidentialité version 30, règles de la communauté version 3, suppression du compte version 10, mentions complétées. **À relire avant de publier** (R4, R6, R7, R10, N2, N3, N4, N5, N7, F9, N9) |
| Page des nouveautés | `/changelog` annonce six fonctions **encore fermées**, parce que les textes légaux les nomment déjà : les modèles de séance (N2), le tracé d'un fichier de montre (N3), la carte des sorties (N4), l'Atlas (N5), le laboratoire (N7) et le partage de l'effort ressenti (F9). Si tu préfères ne pas les annoncer, le décider avant l'étape 3 |
| Questions nouvelles | L'âge à l'inscription (refus sous 13 ans). Un accord à part avant d'enregistrer la fréquence cardiaque, la gêne ou le point de la semaine (R7) |

## Avant tout : les essais que personne n'a encore pu faire

Les essais automatiques utilisent des émulateurs et des simulateurs. **Aucun vrai téléphone n'a servi.** À faire sur un Android d'entrée de
gamme, un Android récent, un petit iPhone et un iPhone récent :

- [ ] Une vraie sortie avec le GPS, écran éteint, au moins trente minutes. Le tracé est complet, la voix parle.
- [ ] Enregistrer une séance sans réseau, retrouver le réseau, vérifier qu'elle part une seule fois.
- [ ] La page d'accueil et `/titan-plus`, en 4G : les sportifs s'affichent vite et en entier, le texte se lit en plein soleil.
- [ ] Le clavier : il ne cache ni le champ, ni « Enregistrer ».
- [ ] Le geste et le bouton « Retour » ferment la feuille, puis l'écran.
- [ ] Un rappel arrive à l'heure et ouvre le bon écran.
- [ ] La montre envoie une séance (Garmin, Santé Connect).
- [ ] Texte du téléphone au plus grand : les titres en haut des écrans se lisent. L'aperçu coupe « Mot de passe oublié » et « Musculation en salle ».
- [ ] TalkBack et VoiceOver lisent l'Accueil, Progrès, Aventure, Communauté, la saisie et le résultat.
- [ ] Un achat TITAN+ avec un compte testeur, puis son annulation.
- [ ] Une inscription avec un vrai e-mail, puis « mot de passe oublié ».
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
| 8 | Changer les images et les textes de la fiche | **ACCORD** | La fiche publique | Remettre les anciennes |
| 9 | Ouvrir l'application à 10 % **le jour de l'étape 6**, puis 50 %, puis 100 % | **ACCORD**, à chaque palier | Les utilisateurs Android, peu à peu | Suspendre le déploiement. Une version installée ne se retire pas : il faut en publier une plus récente |
| 10 | iPhone : TestFlight, puis App Store | **ACCORD** | Rien avant ton adhésion Apple | Retirer la version de la vente |

**L'application prête d'abord, puis les deux le même jour.** L'âge et l'accord sur les données de santé sont dans les nouveaux textes du site. Une
ancienne application ne pose pas ces deux questions : le lot R7 demande de publier la nouvelle avec le site, ou avant. Côté technique, l'ordre est
libre : une ancienne application marche avec le nouveau site, et l'inverse aussi.

**iPhone** : il faut une adhésion au programme Apple Developer. Au 08/12/2026, aucune trace d'adhésion n'existait dans le projet
(`mobile/docs/C3_TESTFLIGHT_SORTIE_IOS.md`). Sans elle, l'étape 10 ne peut pas commencer.

## La base de données : un sujet à part

Aucun de ces paquets n'est appliqué, et aucun n'est nécessaire pour publier. Chacun a son propre **ACCORD**.

| Paquet | Ce qu'il apporte | Sans lui |
|---|---|---|
| `v2-10` (R1) | Moins de droits sur les tables de réception | Rien de visible |
| `v2-11` (R4) | Le serveur compte les jours actifs, le bilan TITAN+ et les corrections comme l'écran | Le serveur garde l'ancienne façon de compter |
| `v2-12` (R6) | Un résumé chaque heure, une garde contre les suppressions massives, un compteur d'erreurs | La sonde dit « pas encore installé », le rapport d'erreur part par e-mail |
| `v2-13` (R8) | Six chiffres sur les premières semaines, pour les administrateurs | La console dit que les chiffres attendent |
| `v2-14` (R9) | « Compléter la séance » avec une seconde source | Le choix n'est pas proposé |
| `v2-15` (N2) | Les modèles et les exercices gardés dans le compte | Ils restent sur l'appareil. À appliquer **avant** d'ouvrir `screens.structure` |
| `v2-16` (N3) | Cardio, cadence, puissance, tours et pauses gardés avec un tracé | Le tracé est gardé sans ces mesures. Mieux vaut l'appliquer avant d'ouvrir `screens.traces` |
| `v2-17` (N5) | La progression de la nouvelle Aventure, gardée dans le compte : six tables privées | L'ancienne Aventure reste. À appliquer **avant** d'ouvrir `screens.atlas`, et n'ouvrir ce drapeau qu'après N6, qui reprend la progression des joueurs actuels |
| `v2-18` (F1) | Une alerte quand un achat Google ou Apple attend depuis plus de deux heures | Pas d'alerte sur les achats |
| `v2-19` (F3) | La date de la dernière séance partagée de chaque sportif suivi, pour ranger le tableau du coach | L'ancien ordre du tableau reste |
| `v2-20` (F2) | Les mètres nagés comptent dans les défis de distance et le bilan d'une sortie de club | Un défi de distance en natation reste à 0. Les objectifs personnels comptent juste |
| `v2-21` (N4) | Jusqu'à cinq zones privées, retirées par le serveur de tout tracé partagé. Les portions suivies et leurs anciens passages | Pas de zone privée ; l'appareil retire lui-même 300 m à chaque bout. À appliquer **avant** d'ouvrir `screens.carte` |
| `v2-22` (N7) | L'ordre des analyses du laboratoire, les analyses composées, le mot du bilan et les résumés chiffrés des tracés, gardés dans le compte. Aucune position. Le cœur seulement avec l'accord santé | Le laboratoire marche, mais tout reste sur l'appareil. Mieux vaut l'appliquer avant d'ouvrir `screens.laboratoire` |
| `v2-23` (F4, sept migrations) | Les totaux communs comptent tout le monde et le serveur reste rapide à 10 000 comptes. Une jauge « Est-ce que tout tient ? ». Un compte qui avait confirmé son propre relais de cordée peut toujours être effacé | Au-delà de 5 000 comptes, le but mondial oublie des séances, et l'écran social ralentit. Dans un cas rare, l'effacement d'un compte peut être refusé (relais de cordée ouvert et confirmé par le même compte) |
| `v2-24` (F9) | L'interrupteur « Effort ressenti » : fermé au départ, ouvert par le sportif pour un coach, retirable. Le coach lit alors « Effort 8 sur 10 » | L'interrupteur n'apparaît pas et l'effort ne sort jamais du serveur. « Reprendre sa semaine » et « Écrire à partir du bilan » marchent quand même |
| `v2-25` (F14) | L'empreinte du carnet : une seule petite question au serveur quand rien n'a changé | Chaque page relit la liste du carnet, comme aujourd'hui : cinq questions avec 5 000 séances |
| `v2-26` (F6) | Dans 101 sports, les champs qui disent si l'on progresse : gagné, nul ou perdu pour un match, les mètres du rameur, la distance d'une course d'athlétisme, le circuit d'un meilleur tour | Ces champs ne sont pas demandés en ligne. TITAN se sert de ce qui est déjà noté, par exemple le score d'un match de foot. Rien à ouvrir ensuite : aucun drapeau |
| `v2-28` (N9) | L'espace coach en une seule lecture, « C'est vu », les séries de Coach Ultra avec leur journal et l'annulation pendant 24 heures, les réponses prêtes, plusieurs invitations d'un coup. L'effort ressenti n'y entre jamais. **Une règle change le jour même** : suivre des sportifs demande une offre Coach (5) ou Coach Ultra (15), ni un compte gratuit ni TITAN+ n'en donne | L'espace coach d'avant reste, sur le site et dans l'application. La base accepte encore 3 sportifs sans offre et 20 avec TITAN+. À appliquer **avant** d'ouvrir les quatre drapeaux du coach ci-dessous |

Avant le premier paquet, deux choses obligatoires :

- [ ] Une copie de la base, gardée ailleurs que chez Supabase (`docs/TITAN_SHIELD.md`, § 3.0).
- [ ] Jouer **l'application déjà installée chez les gens** contre une copie de la base modifiée. Les essais automatiques ne jouent que la nouvelle.

Ensuite :

- Toujours dans cet ordre, un paquet à la fois. La procédure et le retour arrière sont dans `supabase/release-v2-…/README.md`.
- Après `v2-24`, une ancienne application installée chez un sportif dit encore « jamais envoyée ». S'il y change son partage, l'effort se referme : il devra le rouvrir
  depuis le site ou l'application à jour. Rien ne part sans son accord dans ce cas.
- Conseil : attendre quelques jours calmes après la mise en ligne du site, pour savoir d'où vient un problème s'il y en a un.
- Un paquet ajouté après le 26/12/2026 suit la même règle : le titre de son fichier `README.md` dit « NON APPLIQUÉ ».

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

- **Textes légaux** (R7) : aucun médiateur de la consommation n'est choisi. Un juriste doit relire l'accord d'un parent avant 15 ans, la rétractation
  et les traductions. L'immatriculation et le téléphone du vendeur restent non publiés, selon la décision du 26/12/2026.
- **Signalements** (R7) : les pages promettent une lecture sous 48 heures. Il faut regarder la file au moins un jour sur deux avant d'ouvrir
  `content_report_v1` et `guild_report_v1`.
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
  Retirer `v2-28` ne sert presque jamais : fermer les drapeaux suffit. S'il le faut (**ACCORD**), `tools/db/rollback/v2-28.sql`, seul, en un appel ;
  ses premières lignes disent ce qu'on perd et ce qui reste. Ne jamais rejouer d'anciens fichiers à la place : ils abîment l'export des données.
- **Le site et `v2-28` partent ensemble, le même jour** (N9, décision de Théo du 27/12/2026). Les textes disent qu'il faut une offre Coach pour suivre
  des sportifs ; c'est `v2-28` qui l'applique. D'abord le site, puis le paquet aussitôt après. Si le site est en ligne seul, personne ne perd rien : la
  base accepte plus que ce qui est écrit. Si le paquet passe seul, l'ancien site promet des places que la base refuse : à éviter.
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
- **PR 172, 131, 147, 156, 157, 158 et 160** : elles n'ont pas été touchées (décision D7). Celles qui changent l'ancienne interface ne
  s'appliqueront plus telles quelles.
