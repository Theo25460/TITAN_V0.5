# Sortie de TITAN : ce qui bloque, dans l'ordre

État relevé le 29/12/2026 au soir. Rien n'est publié, fusionné ni envoyé. Ce document ne donne aucun accord à la place de Théo.
Il ne remplace pas les guides : il dit quoi faire d'abord, qui le fait, et où est le détail.

## La réponse courte

- **Tout publier demain matin, village compris : non.** Le jeu n'est pas fini. Il a aussi besoin de la base, et la base passe **après** le nouveau site.
- **Le village s'ouvre n'importe quel jour.** Google et Apple décident quand ils disent oui : il n'y a plus de lundi à attendre. La semaine de l'ouverture,
  les séances d'avant gardent leurs crédits, et les suivantes sont payées en pièces. Aucun jour n'est payé deux fois.
  Le premier jour où l'on bouge depuis l'ouverture donne toujours 160 pièces, même un samedi ou un dimanche, même après cinq jours de sport. Une seule fois.
- **Le plus sûr : le site d'abord, village fermé.** Puis la base. Puis Google et Apple examinent les applications, qui attendent. Enfin, le jour que tu choisis, le village
  et les deux applications sortent ensemble.
- **Demain, Théo peut faire les étapes 1 à 5 de sa liste**, plus bas. Elles n'attendent pas la fin du jeu.

## La liste unique de ce qui bloque

« Nous » : une session. « Théo » : lui seul peut le faire. Une durée sans source est écrite « pas de source ».

| Nº | Ce qui bloque | Qui | Durée | Fini quand |
|---|---|---|---|---|
| 1 | **Le village n'est pas fini.** Les deux derniers parcours Android de sa branche ont échoué : la mémoire ne redescendait pas en quittant le jeu, puis le bâtiment fini n'est jamais apparu. Un essai unitaire est rouge aussi : la durée de construction annoncée (`tests/grand-jeu-memoire-temps.test.mjs`) | Nous | pas de source | Le parcours Android et `pnpm test` sont verts sur le dernier commit |
| 2 | **Les branches ne sont pas réunies.** Le village et la retouche des écrans sont sur `claude/titan-humain`, pas encore dans `design/hd3` | Nous | pas de source | Une seule branche porte tout |
| 3 | **Le site et l'iPhone n'ont jamais été contrôlés par GitHub avec le village.** Seul Android l'a été | Nous | Site : moins de 10 min en dix lots (`CLAUDE.md`). Android : 30 min. iPhone : jusqu'à 55 min (passages du 29/12) | « Qualite », « Android natif », « iOS natif » et « Web sur téléphone » verts sur le même commit |
| 4 | **La page TITAN+ a perdu 29 % de ses mots.** Le contrôle du référencement attend un oui écrit. C'est voulu : la page est plus claire. Sans ce oui, GitHub reste rouge | Théo dit oui ou non, nous l'écrivons | une réponse | L'accord est dans `tools/seo/approvals.json`, fait **en dernier**, car il vaut pour un texte exact |
| 5 | **Une restauration de la base n'a jamais tourné sur GitHub.** Elle est obligatoire avant le premier paquet. Il faut d'abord l'environnement `titan-shield-restore`, réservé à `main`, avec sa clé | Théo ajoute la clé et la lance, nous lisons | pas de source | L'étape « Restaurer et vérifier » est verte, pas grise, et son journal finit par « exercice de restauration réussi » |
| 6 | **Le paquet `v2-09c` passe avant le nouveau site** | Théo donne l'accord, nous faisons | Sauvegarde d'abord : 3 min (29/12) | Les contrôles du paquet disent `ok = true` |
| 7 | **Un avocat n'a pas relu** l'accord « Une blessure ? » du village. C'est une donnée de santé, demandée aussi à des personnes de 13 à 15 ans | Théo | pas de source | Une réponse écrite. Sinon, ouvrir le village sans cette question : à décider, puis à coder par nous |
| 8 | **La fiche iPhone dit « sans publicité » et « gratuit » sans parler d'achat.** Le build du 17/12 avait les deux. Apple refuse une fiche fausse | Théo choisit, nous corrigeons les trois langues | une réponse | La fiche dit la même chose que le build |
| 9 | **La déclaration iPhone oublie les données de santé** : fréquence cardiaque, gêne, point de la semaine, bientôt la date de repos. La fiche Google les cite déjà. Avec des achats, l'historique d'achats manque aussi | Nous dans le build, Théo dans la console | pas de source | `mobile/app.config.ts`, son essai et la console disent la même chose |
| 10 | **Fusion dans `main`** | Théo donne l'accord, nous faisons | pas de source | `main` porte tout, tests verts |
| 11 | **Application Android signée, numéro 2005.** La signature attend un clic de Théo dans GitHub | Nous lançons, Théo valide | 28 min pour la 2000, le 10/12 | Le fichier `titan-android-2005-upload` existe |
| 12 | **Application iPhone signée.** Celle du 17/12 montre l'ancienne interface | Nous lançons, Théo valide | 24 et 31 min les deux dernières fois | Le build apparaît dans TestFlight |
| 13 | **Aucun vrai téléphone n'a servi** pour la nouvelle version | Théo | Une demi-journée par téléphone (`OWNER_UPLOAD_CHECKLIST.md`) | La liste « Avant tout » de `PUBLICATION.md` est cochée |
| 14 | **Le nouveau site en ligne** | Théo donne l'accord, nous guidons | pas de source | La sonde de production est verte |
| 15 | **Les 32 autres paquets, de `v2-10` à `v2-45`, un par un.** Le village est dans `v2-43` et `v2-44`, les images du village comme portraits dans `v2-45`, et chacun refuse de passer sans celui d'avant | Théo donne l'accord à chacun, nous faisons | pas de source. Le guide conseille quelques jours calmes après le site | `v2-45` est appliqué et contrôlé |
| 16 | **Le bouton « Signaler » est fermé.** Il demande le paquet `v2-30` et une lecture très régulière. Apple exige de pouvoir signaler | Théo donne l'accord et lit la file | Lecture promise sous 48 h | Un signalement d'essai arrive dans la file |
| 17 | **Les images des deux magasins** attendent l'écran final du village. Celles de l'iPhone datent du 10/12 | Nous | pas de source | Refaites avec les drapeaux du jour de sortie |
| 18 | **Le compte de test pour les examinateurs**, Google et Apple | Théo | pas de source | Il se connecte, et le mot de passe n'est écrit que dans les consoles |
| 19 | **Les formulaires des consoles** | Théo, avec nos réponses prêtes | pas de source | Aucun point rouge dans les consoles |
| 20 | **L'examen de Google et d'Apple** | Eux | Google : 7 jours ou moins en général, parfois plus. Apple : la moitié en moins de 24 h, 90 % en moins de 48 h | « Approuvé » dans les deux consoles |
| 21 | **Le jour de sortie, celui que tu veux** : publier les textes du village, ouvrir `screens.village`, choisir la date des pièces, ouvrir la pub au choix sur les deux téléphones, publier les deux applications | Théo | pas de source | Tout est visible, et un compte gratuit peut prendre ses 12 pièces du jour |

**Condition d'ouverture des pièces.** Théo a choisi : 12 pièces par jour, après une pub au choix pour un compte gratuit, sans pub avec TITAN+. Les deux
s'ouvrent donc **le même jour** : la date des pièces, `ads.android.rewarded` sur Android, `ads.ios` et `ads.ios.rewarded` sur iPhone. Si une pub n'est pas
prête, la date des pièces attend. Sinon TITAN+ serait seul à recevoir ces 12 pièces, et « jamais d'avantage payant » deviendrait faux. Ce qu'il faut avoir
fini avant est dans `docs/human-design-iii/PUBLICATION.md`, « La pub au choix sur Android ».

**Pourquoi cet ordre.** Le site passe avant `v2-11`, et le village a besoin de `v2-43`. Le bouton « Signaler », exigé avant l'examen d'Apple, a besoin de
`v2-30`. L'examen vient donc après la base. Tout faire le même jour voudrait dire 32 paquets ce jour-là, sans examen fini : nous le déconseillons.

**Ce que cet ordre coûte.** Le lot R7 demande que l'application qui pose la question de l'âge sorte avec le site, ou avant. Si le site passe seul,
l'ancienne application continue sans cette question jusqu'à ce jour-là. Une autre voie existe : publier Android avec le site, village fermé, puis ouvrir le
village plus tard, sans nouvel envoi. Théo choisit (question 2, plus bas).

Pour l'examen, l'application arrive avec le village fermé. Il faut le dire à Apple dans les notes, ou ouvrir le village au compte de test : ses règles
refusent une fonction cachée.

## La partie de Théo, une petite étape à la fois

Fais une étape. Vérifie. Passe à la suivante. Si un écran ne ressemble pas à ce qui est écrit, arrête-toi et envoie une capture, sans mot de passe dessus.

### Demain, sans attendre le jeu

**Étape 1. Réponds à quatre questions.** Une phrase suffit pour chacune.

1. La page TITAN+ est plus courte de 29 %. Tu la gardes comme ça ?
2. Le site sort en premier. L'application Android sort avec lui, village fermé, ou elle attend le jour du village ?
3. Sur iPhone, au premier jour : avec publicité ? avec achats ?
4. La question « Une blessure ? » attend l'avocat. On ouvre le village sans elle si la réponse tarde ?

**Étape 2. Essaie la sauvegarde.** GitHub doit d'abord recevoir une clé. Sans elle, l'exercice finit en vert **sans rien restaurer** : ce vert ne prouve
rien.

D'abord, la clé. Si tu ne sais pas où elle est, arrête-toi et dis-le-nous.

1. Ouvre GitHub, puis le projet TITAN, puis « Settings ».
2. À gauche, clique sur « Environments ».
3. Si `titan-shield-restore` n'est pas dans la liste, clique sur « New environment », écris ce nom et valide. S'il y est, ouvre-le.
4. À « Deployment branches and tags », choisis « Selected branches », puis ajoute `main`. Rien d'autre.
5. À « Environment secrets », ajoute `SHIELD_AGE_IDENTITY`. Colle tout le contenu du fichier `titan-shield-principale.key`, gardé dans ton coffre.
   Ne colle cette clé nulle part ailleurs, même pas à nous.

Ensuite, l'exercice.

1. Clique sur « Actions », puis, à gauche, sur « TITAN Shield — exercice de restauration ».
2. Clique sur « Run workflow ». Garde `main`. Clique encore sur « Run workflow ».
3. Attends la fin. Ouvre-le, puis ouvre la ligne « Restaurer et vérifier ».
4. C'est réussi seulement si cette ligne est verte **et** finit par « exercice de restauration réussi ». Grise : une clé manque, dis-le-nous.

Tu ne veux pas mettre cette clé dans GitHub ? C'est possible : l'exercice se fait alors sur ton ordinateur, avec nous (`docs/TITAN_SHIELD.md`, parties 3.4 et 5).

**Étape 3. Regarde Google Play. Ne change rien.** Note les réponses :

1. Quelle version est publiée aujourd'hui ?
2. Quel est le plus grand numéro déjà envoyé ? Il doit être plus petit que 2005.
3. Le compte est « personnel » ou « organisation » ?
4. TITAN a-t-il accès à la « Production » ? Si non, Google peut demander 12 testeurs pendant 14 jours.
5. Les abonnements `titan01`, `titan02` et `titan03` sont-ils actifs ? Quel prix en France ?
6. Y a-t-il un message rouge ou un formulaire à finir ?

**Étape 4. Regarde App Store Connect. Ne change rien.** Note les réponses :

1. L'adhésion Apple est-elle active ? Jusqu'à quand ?
2. L'application TITAN existe-t-elle ? Vois-tu le build 1004 dans TestFlight ?
3. Les contrats pour vendre sont-ils signés ? Y a-t-il un compte bancaire ?
4. Les trois abonnements existent-ils ? Quel est leur état ?
5. Le statut de commerçant en Europe est-il rempli ?
6. Les questions sur l'âge sont-elles remplies ?

**Étape 5. Écris à l'avocat.** Demande-lui de relire :

1. l'accord « Une blessure ? » du village ;
2. la confidentialité et les conditions de la nouvelle version ;
3. l'accord d'un parent avant 15 ans, et l'âge de 16 ans en Allemagne ;
4. le choix d'un médiateur de la consommation.

Les textes du village sont prêts dans `docs/TEXTES-PUBLICS-VILLAGE.md`.

### Quand nous te disons « le jeu est fini »

**Étape 6.** Regarde la préversion du site sur ton téléphone, puis sur ton ordinateur.

**Étape 7.** Écris : « oui pour `v2-09c` ». Nous faisons la sauvegarde, puis ce paquet.

**Étape 8.** Écris : « oui pour la fusion dans main ». Le site en ligne ne bouge pas encore.

**Étape 9.** Nous lançons Android 2005 et l'iPhone. GitHub t'envoie une demande. Clique sur « Review deployments », puis « Approve ».

**Étape 10. Android, test interne.**

1. Télécharge le fichier `titan-android-2005-upload`. Ouvre-le. Il contient un fichier qui finit par `.aab`.
2. S'il s'appelle « essai-NE-PAS-PUBLIER », arrête : ce n'est pas le bon.
3. Play Console › TITAN › Tests › Test interne › Créer une version. Dépose le `.aab`.
4. Installe TITAN sur ton téléphone avec le lien de test.

**Étape 11. iPhone, TestFlight.** Installe l'application TestFlight, puis TITAN.

**Étape 12. Essaie sur de vrais téléphones.** Au minimum :

- une sortie GPS de 30 minutes, écran éteint ;
- une séance sans réseau, puis le réseau revient : elle part une seule fois ;
- un achat d'essai, puis « restaurer », puis l'annulation. Sur Google, ajoute d'abord ton compte aux testeurs de licence, sinon tu paies vraiment ;
- le prix affiché par Google, comparé à celui du site ;
- « mot de passe oublié » ;
- la suppression d'un compte **d'essai**, jamais du tien.

Une chose ne marche pas ? Arrête ici et dis-le-nous.

### Le site, puis la base

**Étape 13.** Le site : les cinq gestes de `docs/DEPLOYMENT.md`. Nous restons avec toi. En cas de problème, un clic remet l'ancien.

**Étape 14.** La base : un accord écrit par paquet. Ne colle jamais un paquet toi-même sans sauvegarde du jour.

**Étape 15.** Dis oui au bouton « Signaler ». À partir de là, regarde la file des signalements très régulièrement : la page promet 48 h.

**Étape 16.** Dis oui au village **pour ton compte seulement**. Sur ton téléphone : ouvre, bâtis, quitte, reviens. Le téléphone ne chauffe pas et
l'application ne se ferme pas.

### Les magasins, puis le jour de sortie

**Étape 17.** Crée le compte de test des examinateurs : une adresse à part, trois fausses séances. Écris son mot de passe seulement dans les deux consoles.

**Étape 18.** Remplis les formulaires avec « Les réponses prêtes », plus bas. Dépose les nouvelles images.

**Étape 19. Envoie à l'examen, mais garde la main sur la date.**

- Google : active d'abord la « publication gérée ». Sans elle, l'application sort dès que Google dit oui.
- Apple : choisis « Publier manuellement cette version ».

Ces deux noms peuvent un peu changer : à vérifier par Théo.

**Étape 20.** Quand Google et Apple ont dit oui, choisis ton jour. La veille, tu dis oui à la date des pièces : celle du lendemain. Chaque personne change alors
à minuit, chez elle. Le jour même, tu dis oui aux textes et au drapeau du village. Puis tu publies Android à 10 %, et l'iPhone.

Une fois ce jour passé, la date ne se déplace plus. En cas de problème, on la retire, puis on remet la même.

**Étape 21.** Attends 48 h sans nouveau plantage. Passe à 50 %, puis à 100 %.

## Ce qui est prêt dans les magasins, preuves à l'appui

| Sujet | État | Preuve |
|---|---|---|
| Android, numéro | **Prêt.** 2005 est plus grand que 2000, le dernier signé. La machine refuse un numéro trop petit | `mobile/docs/last-version-code.txt` |
| Android, nom de version | **À choisir.** Plus grand que 2.0.0 ; `1.0.0` est refusé | `mobile/docs/RELEASE.md`, § 2 |
| Android, signature | **Prête.** La clé d'envoi a signé la 2000. Chaque essai répète la signature avec une clé jetable | Passages 48490988316 et 52581247973 |
| Android, paquet d'essai avec le village | **Construit et contrôlé** le 29/12 : identifiant `fr.titanapp.app`, cible 36, permissions attendues, sans position en arrière-plan | Passage 52581247973 |
| Android, poids | **À vérifier par Théo** au dépôt. Google limite le module principal à 200 Mo compressés. L'archive d'essai, qui contient deux paquets, pèse 196 Mo : chacun est donc dessous | Même passage |
| iPhone sans Mac | **Prouvé.** GitHub a construit, signé et envoyé deux fois à Apple, les 09/12 et 17/12. Les anciens guides disent le contraire : ils datent | Passages 48422618071 et 50080417200 |
| iPhone, nouvelle interface | Compile sans signature le 29/12, **sans le village** | Passage 52532122604 |
| iPhone, avertissement d'Apple | À partir d'avril 2027, il faudra construire avec un outil plus récent. Ne bloque pas janvier | Journal du 17/12 |
| Icône et image de présentation | **Présentes** : 512 × 512 et 1024 × 500 | `image/logo-512.png`, `docs/play-store/` |
| Images Google | Six, à jour du 29/12, sans le village : **à refaire** | `mobile/docs/play-store/` |
| Images Apple | Ancienne interface : **à refaire** | `mobile/docs/app-store/README.md` |
| Textes des fiches | Longueurs correctes dans les trois langues. Anglais et allemand jamais relus par une personne | `node mobile/docs/store/check-store-limits.mjs` |
| Confidentialité | En ligne, sans connexion. La nouvelle version part avec le site | `titan-app.fr/legal_privacy` |
| Suppression du compte | Dans l'application et sur le site | `SettingsScreen.tsx`, `titan-app.fr/supprimer-mon-compte` |
| Âge | L'inscription refuse avant 13 ans. Sans âge déclaré, aucune publicité | `js/core/accords.js`, `AgeScreen.tsx` |
| Publicité | Réglée pour 15 ans et plus. Pour 13 et 14 ans, le code est prêt et **fermé** : un avocat d'abord | `docs/PUB_13_14_ANS.md` |
| Publicité iPhone | Les identifiants sont remplis. La liste SKAdNetwork est vide : ne bloque pas, mais les annonces sont moins bien mesurées | `mobile/config/ios-admob.json` |
| Achats | Code et contrôle du serveur écrits. **Aucune preuve ici d'un achat Apple, même d'essai** | `docs/v2/e-final/e3/PAYMENTS_ADS.md` |
| Vente sur iPhone | Les textes du site disent encore « pas de vente sur iPhone ». Ils changent le jour où elle ouvre | `tools/content/etat-commercial.json` |
| Contenu réel des consoles | **À vérifier par Théo** | Aucune session n'y a accès |

### Les réponses prêtes

- **Google** : `mobile/docs/PUBLIER_PLAY_CONSOLE.md`, § 4 et § 4 bis. Avec publicité et achats : Annonces **oui**, identifiant publicitaire **oui**, achats
  **oui**, public 13-15, 16-17 et 18 et plus, « Journaux de plantage » **oui**. Application de santé : activité et forme, pas un appareil médical, avec des
  données de santé. **À ajouter pour le village** : la date de repos après une blessure. `docs/PLAY_CONSOLE.md` est plus ancien : ne pas le suivre.
- **Google, position** : il peut demander une courte vidéo du GPS, écran verrouillé (`docs/PLAY_BILLING_GPS_OWNER_STEPS.md`, A.4).
- **Apple** : `docs/v2/e-final/e3/IOS_OWNER_HANDOFF.md`, § 6, et `ADMOB_IOS.md`, § 6. Dans la réponse « Confidentialité », ajouter **Santé** : l'ancien tableau
  disait non, et ce n'est plus vrai.

## Ce qui peut attendre

- La carte de TITAN, « Mon carnet », la Cordée, le laboratoire, les outils de coach, les avis sur téléphone : leurs drapeaux restent fermés.
- La publicité à 13 et 14 ans, et la publicité au choix sur Android.
- Le statut de commerçant chez Google : **avant le 1er février 2027**, viser le 20 janvier. Il affiche des coordonnées sur la fiche : lire d'abord
  le § 4 quater du guide Google.
- Le nouvel outil d'Apple : avant avril 2027.
- La surveillance qui prévient quand une sauvegarde manque (`docs/TITAN_SHIELD.md`, § 3.5). À faire vite, mais elle ne bloque pas.
- La relecture de l'anglais et de l'allemand. En attendant, envoyer la fiche française seule.
- Search Console : regarder à J+1, J+7, J+14 et J+28.

## Référencement : vérifié

Site en ligne (commit `b3c7a8d4`, celui de `main`) comparé à la branche construite ici.

- **58 adresses au plan du site avant, 58 après.** Aucune perdue. Titres identiques. Canoniques, langues fr, en et de, robots, images et textes
  alternatifs : aucun défaut trouvé. Aucun lien mort. La page introuvable répond bien 404.
- Quatre descriptions et deux grands titres ont changé, exprès. Les questions-réponses données à Google disent la même chose que l'écran.
- Le pied de page est passé de 47 à 16 liens, exprès. Chaque page garde des liens depuis les textes.
- **Corrigé** : deux pages n'étaient citées que par une seule autre. `/alternative-strava` l'est maintenant par 4, `/cotations-voies-escalade` par 3.
- **Reste** : l'accord sur la page TITAN+ (nº 4).

## Vitesse : mesurée

Téléphone moyen simulé, réseau lent, serveur simulé, médiane de trois passages. Ces chiffres comparent des versions ; ils ne décrivent pas les vrais visiteurs.

Dans chaque case : site en ligne → branche avant nos corrections → après.

| Page | Premier affichage | Plus grand élément | Stabilité (bon sous 0,1) | Poids |
|---|---|---|---|---|
| Accueil public | 1,5 → 1,4 → 1,4 s | 2,2 → 1,7 → 1,7 s | 0 → 0 → 0 | 281 → 215 → 215 Ko |
| Page vélo | 1,4 → 1,4 → 1,4 s | 2,2 → 1,4 → 1,4 s | 0 → 0 → 0 | 249 → 169 → 169 Ko |
| Connexion | 1,6 → 1,3 → 1,3 s | 1,6 → 1,8 → 1,8 s | 0,013 → 0 → 0 | 223 → 163 → 163 Ko |
| Accueil du compte | 1,7 → 1,7 → 1,8 s | 3,1 → 6,3 → **4,5 s** | 0,262 → 0,038 → 0,019 | 1200 → 534 → 536 Ko |
| Noter une séance | 1,7 → 1,7 → 1,7 s | 3,8 → 1,7 → 1,7 s | 0,302 → 0,036 → 0,036 | 522 → 577 → 577 Ko |
| Aventure, village fermé | 1,8 → 1,8 → 1,8 s | 12,1 → 4,9 → 5,3 s | 0,025 → 0,088 → 0,065 | 1125 → 779 → 664 Ko |

**L'Accueil du compte et l'Aventure** demandaient leurs données au serveur une par une, après tous les scripts. Elles partent maintenant ensemble, dès le
début de la page. Moment où le vrai contenu du compte est à l'écran, avant → après :

| Situation | Accueil du compte | Aventure, village fermé |
|---|---|---|
| Aucun fichier gardé sur l'appareil (le pire cas) | 6,3 → 4,5 s | 6,9 → 4,4 s |
| Nouvel appareil, après avoir vu l'accueil public | 3,2 → 1,8 s | 3,8 → 1,9 s |

- **L'objectif de 3 s n'est pas atteint dans le pire cas.** À 1,6 Mbit/s, les scripts seuls prennent presque 4 s. Aller plus loin demande de les réunir :
  une mission à part (`docs/human-design-iii/F28-PREMIER-AFFICHAGE.md`, point 3).
- **La grande carte de l'Aventure arrive 0,4 s plus tard** (5,3 s), mais c'est tout de suite la bonne. Avant, la page montrait d'abord celle d'un autre
  monde, puis en téléchargeait une seconde.
- **Sur le site en ligne**, les 3,1 s de l'Accueil étaient celles d'un paysage de décor, pas du compte.
- Quatre chiffres restent plus hauts que sur le site en ligne : le grand élément de l'Accueil et de la connexion, le poids de la saisie, la stabilité de
  l'Aventure.

- **Le jeu ne charge rien ailleurs.** Huit pages ouvertes avec le drapeau du village ouvert, puis cinq avec le drapeau fermé, Aventure comprise : aucun
  fichier du village demandé. La copie hors ligne n'en contient aucun.
- **Corrigé** : les douze fichiers de l'écran du village s'attendaient l'un l'autre. Ils partent maintenant ensemble. Le cadre du jeu arrive en
  **5,3 s au lieu de 7,9 s**. La même correction sert à l'Atlas.
- **À savoir** : les données du jeu pèsent 7 Mo, et 6,6 Mo une fois compressées. Sur un réseau lent, la première visite est longue. L'allègement est
  déjà pris par une autre session.

Sources des durées : [Google, examen et testeurs](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en),
[Google, poids](https://support.google.com/googleplay/android-developer/answer/9859372), [Apple, examen](https://developer.apple.com/distribute/app-review/),
lues par une recherche le 29/12/2026, sans ouvrir les pages. Le reste vient des passages GitHub cités.
