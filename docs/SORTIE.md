# Sortie de TITAN : ce qui reste, dans l'ordre

État du 31/12/2026. Rien n'est publié ni envoyé. Ce document ne donne aucun accord à la place de Théo. Il dit quoi faire, dans quel ordre, et qui le fait.

## La réponse courte

- **Fini :** le jeu du village est dans `design/hd3`, avec tout le reste. Le site, Android et l'iPhone sont verts sur GitHub avec lui (demande 263,
  commit `87cb8a9e`). La page TITAN+ est approuvée. La fiche iPhone dit qu'il y a de la publicité et des abonnements.
  Les cinq portraits du village remplacent les anciens. Les images du site et des deux magasins sont refaites avec eux, en trois langues.
- **D'où viennent les retraits d'images.** Portraits : à la question « Tu es d'accord pour remplacer les cinq portraits proposés par cinq images du
  village ? », Théo a répondu le 31/12/2026 : « Oui je suis daccord ». Paysages : à la question « Tu es d'accord pour retirer les quatre paysages
  peints des pages publiques du site ? », il a répondu le même jour : « Oui pour tout ». Personnages : à la question « Tu es d'accord pour
  retirer ces personnages peints du carnet ? », il a répondu le même jour : « Oui ». Leurs noms et leurs phrases restent, en texte.
- **Le plus sûr :** le site d'abord, village fermé. Puis la base. Puis Google et Apple examinent les applications, qui attendent. Enfin, le jour choisi par
  Théo, le village et les deux applications sortent ensemble. Ce jour peut être n'importe lequel.

## Ce qui reste

« Nous » : une session. « Théo » : lui seul peut le faire.

| Nº | À faire | Qui | Fini quand |
|---|---|---|---|
| 1 | **La dernière branche** (`claude/controle-final`) entre dans `design/hd3` | Nous | Les quatre contrôles GitHub sont verts sur le même commit |
| 2 | **Les textes légaux ne parlent que d'Android.** La confidentialité et les conditions doivent dire que l'iPhone a de la publicité et des abonnements, avant l'envoi à Apple. Textes de confidentialité et conditions à compléter et relire avant d'ouvrir la vidéo au choix et l'iPhone | Nous écrivons, un avocat relit | Les pages, en trois langues, disent la même chose que la fiche iPhone |
| 3 | **L'avocat relit** l'accord « Une blessure ? » (donnée de santé, dès 13 ans) et les textes légaux. Sans réponse, le village peut s'ouvrir sans cette question : à décider, puis à coder | Théo | Une réponse écrite |
| 4 | **Une restauration de la base sur GitHub.** Obligatoire avant le premier paquet | Théo ajoute la clé et la lance, nous lisons | « Restaurer et vérifier » est verte, pas grise, et finit par « exercice de restauration réussi » |
| 5 | **Le paquet `v2-09c`**, avant le nouveau site, après une sauvegarde | Théo dit oui, nous faisons | Les contrôles du paquet disent `ok = true` |
| 6 | **Fusion dans `main`** | Théo dit oui, nous faisons | `main` porte tout, tests verts |
| 7 | **Android signé, numéro 2005.** Nom de version plus grand que 2.0.0 | Nous lançons, Théo valide dans GitHub | Le fichier `titan-android-2005-upload` existe |
| 8 | **iPhone signé**, avec **achats cochés** et **publicité sur `live`**. Les deux sont éteints par défaut dans le formulaire : sans eux, la fiche et la déclaration seraient fausses | Nous lançons, Théo valide dans GitHub | Le build est dans TestFlight |
| 9 | **Essais sur de vrais téléphones**, étape C plus bas | Théo | La liste « Avant tout » de `PUBLICATION.md` est cochée |
| 10 | **Le nouveau site en ligne** : les cinq gestes de `docs/DEPLOYMENT.md` | Théo dit oui, nous guidons | La sonde de production est verte |
| 11 | **Les 32 autres paquets, de `v2-10` à `v2-45`, un par un**, quelques jours calmes après le site. Chacun refuse de passer sans celui d'avant. Village : `v2-43` et `v2-44`. Portraits : `v2-45` | Théo dit oui à chacun, nous faisons | `v2-45` est appliqué et contrôlé |
| 12 | **Ouvrir « Signaler »**, après `v2-30`. Apple l'exige. Lire la file chaque jour : la page promet 48 h | Théo | Un signalement d'essai arrive dans la file |
| 13 | **Le compte de test des examinateurs** : une adresse à part, trois fausses séances. Son mot de passe n'est écrit que dans les deux consoles | Théo | Il se connecte |
| 14 | **Les formulaires des consoles**, avec « Les réponses prêtes », plus bas, et les nouvelles images : `mobile/docs/play-store/` et `mobile/docs/app-store/` | Théo | Aucun point rouge dans les consoles |
| 15 | **L'examen.** Google : active d'abord la « publication gérée ». Apple : « Publier manuellement cette version » | Théo envoie, eux répondent. Google : 7 jours ou moins en général. Apple : 90 % en moins de 48 h | « Approuvé » des deux côtés |
| 16 | **Le jour de sortie** : publier les textes du village, ouvrir `screens.village`, choisir la date des pièces, ouvrir la pub au choix sur les deux téléphones, publier Android à 10 % et l'iPhone. Puis 50 % et 100 % après 48 h sans nouveau plantage | Théo, avec nous | Tout est visible, et un compte gratuit peut prendre ses 12 pièces du jour |

**Condition d'ouverture des pièces.** Théo a choisi : 12 pièces par jour, après une pub au choix pour un compte gratuit, sans pub avec TITAN+. Les deux
s'ouvrent donc **le même jour** : la date des pièces, `ads.android.rewarded` sur Android, `ads.ios` et `ads.ios.rewarded` sur iPhone. Si une pub n'est pas
prête, la date des pièces attend. Sinon TITAN+ serait seul à recevoir ces 12 pièces, et « jamais d'avantage payant » deviendrait faux. Ce qu'il faut avoir
fini avant est dans `docs/human-design-iii/PUBLICATION.md`, « La pub au choix sur Android ».

**Pourquoi le site passe avant la base.** Le nouveau site marche avec ou sans les paquets, et `v2-11` a besoin de lui. Les examinateurs, eux, ont besoin du bouton « Signaler »,
donc de `v2-30` : l'examen vient après la base. Tout faire le même jour voudrait dire 32 paquets ce jour-là : nous le déconseillons.

**La date des pièces.** La veille, Théo dit oui à celle du lendemain. Chaque personne change à minuit, chez elle. Ce jour passé, la date ne se déplace plus. En cas de
problème, on la retire, puis on remet la même.

Pour l'examen, l'application arrive avec le village fermé. Il faut le dire à Apple dans les notes, ou ouvrir le village au compte de test : ses règles refusent une
fonction cachée.

## Ce que Théo peut faire dès maintenant

Fais une étape. Vérifie. Passe à la suivante. Si un écran ne ressemble pas à ce qui est écrit, arrête-toi et envoie une capture, sans mot de passe dessus.

**Étape A. Réponds à deux questions.** Une phrase suffit.

1. Le site sort en premier. L'application Android sort avec lui, village fermé, ou elle attend le jour du village ? Si elle attend, l'ancienne application continue
   sans la question de l'âge jusqu'à ce jour-là.
2. La question « Une blessure ? » attend l'avocat. On ouvre le village sans elle si la réponse tarde ?

**Étape B. Essaie la sauvegarde.** GitHub doit d'abord recevoir une clé. Sans elle, l'exercice finit en vert **sans rien restaurer** : ce vert ne prouve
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

**Regarde Google Play. Ne change rien.** Note les réponses :

1. Quelle version est publiée aujourd'hui ?
2. Quel est le plus grand numéro déjà envoyé ? Il doit être plus petit que 2005.
3. Le compte est « personnel » ou « organisation » ?
4. TITAN a-t-il accès à la « Production » ? Si non, Google peut demander 12 testeurs pendant 14 jours.
5. Les abonnements `titan01`, `titan02` et `titan03` sont-ils actifs ? Quel prix en France ?
6. Y a-t-il un message rouge ou un formulaire à finir ?

**Regarde App Store Connect. Ne change rien.** Note les réponses :

1. L'adhésion Apple est-elle active ? Jusqu'à quand ?
2. L'application TITAN existe-t-elle ? Vois-tu le build 1004 dans TestFlight ?
3. Les contrats pour vendre sont-ils signés ? Y a-t-il un compte bancaire ?
4. Les trois abonnements existent-ils ? Quel est leur état ?
5. Le statut de commerçant en Europe est-il rempli ?
6. Les questions sur l'âge sont-elles remplies ?

**Écris à l'avocat.** Demande-lui de relire :

1. l'accord « Une blessure ? » du village (`docs/TEXTES-PUBLICS-VILLAGE.md`) ;
2. la confidentialité et les conditions, avec la publicité et les abonnements sur iPhone ;
3. l'accord d'un parent avant 15 ans, et l'âge de 16 ans en Allemagne ;
4. le choix d'un médiateur de la consommation.

**Étape C, quand les builds existent (nº 7 et 8). Essaie sur de vrais téléphones.** Au minimum :

- une sortie GPS de 30 minutes, écran éteint ;
- une séance sans réseau, puis le réseau revient : elle part une seule fois ;
- un achat d'essai, puis « restaurer », puis l'annulation. Sur Google, ajoute d'abord ton compte aux testeurs de licence, sinon tu paies vraiment ;
- le prix affiché par Google, comparé à celui du site ;
- « mot de passe oublié » ;
- la suppression d'un compte **d'essai**, jamais du tien.

Une chose ne marche pas ? Arrête ici et dis-le-nous.

**Village, pour ton compte seulement** (après `v2-44`) : ouvre, bâtis, quitte, reviens. Le téléphone ne chauffe pas et l'application ne se ferme pas.

## Les réponses prêtes

- **Données collectées, Apple et Google** : `mobile/docs/DECLARATIONS_DONNEES.md`, à recopier ligne par ligne.
- **Google, le reste** : `mobile/docs/PUBLIER_PLAY_CONSOLE.md`, § 4 et § 4 bis. Annonces **oui**, identifiant publicitaire **oui**, achats **oui**, public 13-15, 16-17 et
  18 et plus. Application de santé : activité et forme, pas un appareil médical, avec des données de santé. `docs/PLAY_CONSOLE.md` est plus ancien : ne pas le suivre.
- **Google, position** : il peut demander une courte vidéo du GPS, écran verrouillé (`docs/PLAY_BILLING_GPS_OWNER_STEPS.md`, A.4).
- **Apple, les notes pour l'examinateur** : `docs/v2/e-final/e3/IOS_OWNER_HANDOFF.md`, § 6.
- **Les fiches** : `mobile/docs/store/`, en trois langues. L'anglais et l'allemand n'ont jamais été relus par une personne : en attendant, envoyer la française seule.

## Ce qui peut attendre

- La carte de TITAN, « Mon carnet », la Cordée, le laboratoire, les outils de coach, les avis sur téléphone : leurs drapeaux restent fermés.
- La publicité à 13 et 14 ans : un avocat d'abord (`docs/PUB_13_14_ANS.md`).
- La liste SKAdNetwork de l'iPhone est vide : les annonces marchent, elles sont moins bien mesurées.
- Le statut de commerçant chez Google : **avant le 1er février 2027**, viser le 20 janvier. Il affiche des coordonnées sur la fiche : lire d'abord
  le § 4 quater du guide Google.
- Le nouvel outil d'Apple : avant avril 2027.
- La surveillance qui prévient quand une sauvegarde manque (`docs/TITAN_SHIELD.md`, § 3.5). À faire vite, mais elle ne bloque pas.
- Search Console : regarder à J+1, J+7, J+14 et J+28.

## À savoir avant d'envoyer

- **Aucun achat Apple n'a jamais été prouvé, même d'essai** (`docs/v2/e-final/e3/PAYMENTS_ADS.md`) : c'est le premier essai à faire dans TestFlight.
  Avant cet essai, `APPLE_BILLING_ENABLED` et `APPLE_CHECKOUT_ENABLED` doivent être ouverts dans Netlify. Sans eux, le serveur refuse l'achat.
- Google limite le module principal à 200 Mo compressés. Le paquet d'essai avec le village passe dessous. À vérifier au dépôt.
- GitHub construit, signe et envoie l'iPhone sans Mac : déjà fait deux fois, les 09/12 et 17/12.

Durées d'examen : [Google](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en),
[Apple](https://developer.apple.com/distribute/app-review/), lues par une recherche le 29/12/2026.
