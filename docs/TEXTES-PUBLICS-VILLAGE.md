# Village : textes publics prêts, non publiés

Rien ici n'est sur le site. Chaque texte part **le jour où sa fonction s'ouvre**, jamais avant : une page publique n'annonce pas une fonction fermée.
Données de santé et abonnement : choix faits sans juriste le 31/12/2026, à la demande de Théo. Avant cela : relecture par des personnes de langue maternelle anglaise et allemande.
**Les textes 3 à 5 sont déjà posés**, cachés, dans `tools/content/textes-a-venir.mjs` : ils paraissent avec la case `ouvert.village` de `tools/content/etat-commercial.json`.
Où les poser : TITAN+ dans `tools/build-public-site.mjs` (`neverChanges` et la carte de TITAN+), la confidentialité dans `legal_privacy.html`,
`en/privacy.html` et `de/datenschutz.html`, la suppression dans `supprimer-mon-compte.html`, `en/delete-account.html` et `de/konto-loeschen.html`.
Monter alors le numéro de version de la politique et sa date dans les trois langues.

## 1. TITAN+ : ce qu'il ne change jamais

Vrai dès aujourd'hui, et le reste. Remplace « pas d'avance sur les gardiens, les classements ou les défis communs ».

- **Français** : Aucun avantage dans les défis ni dans les classements.
- **English**: No advantage in challenges or in rankings.
- **Deutsch**: Kein Vorteil bei Herausforderungen und in Ranglisten.

## 2. TITAN+ : l'album du village

À publier avec le drapeau `screens.village`, sur la page TITAN+ seulement. Dans TITAN, l'invitation reste unique, au bout de l'album.

- **Français** : Avec TITAN+, les grands jours de ton village ont leur page. Tu y retrouves ta séance de ce jour-là. Les habitants t'écrivent aussi des
  lettres. Si tu arrêtes, ce que tu as déjà ouvert et reçu reste à toi.
- **English**: With TITAN+, the big days of your village get their own page. You find your session of that day there. The villagers write you letters
  too. If you stop, what you have already opened and received stays yours.
- **Deutsch**: Mit TITAN+ bekommen die großen Tage deines Dorfes eine eigene Seite. Du findest dort dein Training von diesem Tag. Die Bewohner
  schreiben dir auch Briefe. Wenn du aufhörst, bleibt dir, was du schon geöffnet und erhalten hast.

## 3. Confidentialité : le village et sa mémoire

Une ligne du tableau « Données traitées et finalités », à la place de celle de l'Atlas si l'Atlas reste fermé.

| | Catégorie | Données | Pourquoi | Base légale |
|---|---|---|---|---|
| **Français** | Village | Ta partie : tes bâtiments, tes habitants et leur jour d'arrivée, tes styles, tes pièces et le journal de tes gestes. Tes jours actifs, tirés de tes séances. Sa mémoire : les lettres reçues et ta réponse, les pages et les bilans ouverts, les souvenirs que tu masques, par leur nom et leur jour. Les textes sont écrits sur ton appareil et ne nous sont pas envoyés | Te laisser jouer et retrouver ton village sur chacun de tes appareils | Exécution du service, à ton initiative |
| **English** | Village | Your game: your buildings, your villagers and the day they arrived, your styles, your coins and the log of your actions. Your active days, taken from your sessions. Its memory: the letters received and your answer, the pages and reports opened, the memories you hide, by name and day. The texts are written on your device and are not sent to us | Let you play and find your village on each of your devices | Performance of the service, at your initiative |
| **Deutsch** | Dorf | Dein Spiel: deine Gebäude, deine Bewohner und der Tag ihrer Ankunft, deine Stile, deine Taler und das Protokoll deiner Aktionen. Deine aktiven Tage, aus deinen Trainings. Sein Gedächtnis: die erhaltenen Briefe und deine Antwort, die geöffneten Seiten und Berichte, die Erinnerungen, die du ausblendest, mit Name und Tag. Die Texte entstehen auf deinem Gerät und werden uns nicht gesendet | Dich spielen lassen und dein Dorf auf jedem deiner Geräte wiederfinden | Erbringung des Dienstes, auf deine Veranlassung |

## 4. Confidentialité : le repos

Donnée de santé. À ajouter à la fin de la case « Données » de la ligne « Données de santé (facultatives) ». Sa base ne change pas : consentement
explicite, demandé à part, retirable à tout moment.

- **Français** : Si tu dis que tu te reposes après une blessure : la date du début, et rien d'autre. Ni la blessure, ni l'endroit, ni un commentaire.
  Toi seul la vois : ni tes amis, ni ton club, ni ton coach. Elle ne sert à aucune mesure d'usage ni à aucune publicité. Elle s'efface dès que tu
  reprends. Le journal de ton village garde seulement qu'il y a eu un repos, sans dire pourquoi.
- **English**: If you say you are resting after an injury: the start date, and nothing else. Not the injury, not where it is, not a comment. Only you
  see it: not your friends, not your club, not your coach. It is used for no usage statistics and no advertising. It is erased as soon as you start
  again. Your village's log only keeps that there was a rest, without saying why.
- **Deutsch**: Wenn du angibst, dass du dich nach einer Verletzung ausruhst: das Anfangsdatum, sonst nichts. Weder die Verletzung noch die Stelle noch
  ein Kommentar. Nur du siehst es: weder deine Freunde noch dein Club noch dein Coach. Es dient keiner Nutzungsstatistik und keiner Werbung. Es wird
  gelöscht, sobald du wieder anfängst. Das Protokoll deines Dorfes hält nur fest, dass es eine Ruhezeit gab, ohne den Grund.

## 5. Export et suppression du compte

À ajouter à la liste de ce qui est effacé avec le compte. L'export contient déjà les deux (clé `village`).

- **Français** : Ton village, son journal, sa mémoire et, si tu l'as notée, la date de ton repos.
- **English**: Your village, its log, its memory and, if you noted it, the date your rest began.
- **Deutsch**: Dein Dorf, sein Protokoll, sein Gedächtnis und, falls eingetragen, das Anfangsdatum deiner Ruhezeit.

## 6. Avant de publier les textes 7 à 12

- **Deux conditions, pas une.** Ces textes parlent des pièces. Ils attendent l'ouverture de `screens.village` **et** le jour des pièces.
- **Les pièces du jour, réglé.** Ce jour-là, TITAN+ reçoit 12 pièces par jour sans pub. Un compte gratuit reçoit les mêmes 12 après une pub au
  choix, dans l'application. C'est le choix de Théo. La pub au choix (`ads.android.rewarded`, `ads.ios.rewarded`) s'ouvre donc le même jour que les
  pièces : sans elle, « pas de pièces en plus » serait faux (`docs/SORTIE.md`). Les phrases concernées portent la marque **(12 pièces)**.
- **Titres.** Un seul titre de page change : celui de `/aventures-sportives`. Il porte la marque **TITRE À APPROUVER**. Les titres de l'accueil et des
  autres pages ne changent pas. Dans les magasins, ce qui est à approuver par Théo porte la marque **MAGASIN, À APPROUVER**.
- **Le mot « pièces ».** Il désigne maintenant la monnaie du village. Les « pièces cosmétiques » des pages publiques deviennent des « styles ».
- **Images.** Les captures de l'aventure et de l'ancienne carte sont à refaire avec le vrai village, le même jour.
- **Conditions d'utilisation** (§ 3, 4.1, 4.6 et 5), assistance et aide de l'application : « crédits » et « campagnes » y sont aussi. Ces
  textes ne sont pas encore écrits.

## 7. Accueil

Sources : `tools/build-public-site.mjs` pour le français, `tools/content/i18n/en.mjs` et `de.mjs`. Titres et descriptions des trois pages : inchangés.

### Le bloc « aventure »

**Français**

> **Ton sport bâtit un village**
>
> Tu bouges, tu gagnes des pièces. Tu construis l'auberge, la forge, le moulin. Des habitants arrivent. Des monstres aussi : la tour et le rempart
> défendent le village.
>
> Découvrir le village

**English**

> **Your sport builds a village**
>
> You move, you earn coins. You build the inn, the forge, the mill. Villagers arrive. So do monsters: the tower and the rampart defend the village.

**Deutsch**

> **Dein Sport baut ein Dorf**
>
> Du bewegst dich und verdienst Taler. Du baust das Gasthaus, die Schmiede, die Mühle. Bewohner ziehen ein. Monster kommen auch: Turm und Wall
> verteidigen das Dorf.

### Les autres lignes

| Où | Français | English | Deutsch |
|---|---|---|---|
| Question « un journal ou un jeu ? » | Un journal d'abord : tes séances, tes mesures, tes records. Le village vient en plus. Il grandit avec tes vraies séances. Tu peux l'ignorer : ton journal marche sans lui. | A log first: your sessions, your measures, your records. The village comes on top. It grows with your real sessions. You can ignore it: your log works without it. | Zuerst ein Tagebuch: deine Einheiten, deine Werte, deine Rekorde. Das Dorf kommt dazu. Es wächst mit deinen echten Einheiten. Du kannst es auslassen: Dein Tagebuch funktioniert ohne. |
| Offre gratuite, à la place des campagnes | Le village entier : onze bâtiments, seize habitants | The whole village: eleven buildings, sixteen villagers | Das ganze Dorf: elf Gebäude, sechzehn Bewohner |
| Offre gratuite, personnaliser | Personnaliser : cadres, ambiances et cartes, avec tes pièces | Customisation: frames, card themes and cards, with your coins | Personalisierung: Rahmen, Kartenstile und Karten, mit deinen Talern |
| TITAN+, première ligne **(12 pièces)** | Tout le Classique, avec exactement les mêmes règles d'XP et de pièces | All of Classic, with exactly the same XP and coin rules | Alles aus Klassisch, mit genau denselben Regeln für XP und Taler |
| Ce que TITAN+ ne change jamais **(12 pièces)** | Pas d'XP en plus, pas de pièces en plus, pas de plafond relevé. Aucun avantage dans les défis ni dans les classements. On ne vend pas de progression. | No extra XP, no extra coins, no raised cap. No advantage in challenges or in rankings. We don't sell progression. | Keine zusätzlichen XP, keine zusätzlichen Taler, keine höhere Obergrenze. Kein Vorteil bei Herausforderungen und in Ranglisten. Wir verkaufen keinen Fortschritt. |
| Offres, phrase d'introduction | Journal complet, records, 5 routines et village : gratuits. Tes séances restent sur cet appareil jusqu'à la création de ton compte. | The village is part of the free offer; no subscription buys progression. | Das Dorf gehört zum kostenlosen Angebot; kein Abo kauft Fortschritt. |
| Carte « L'aventure » | **Le village.** Tes jours de sport le construisent. Une semaine calme ne détruit rien. | **The village.** Your sport days build it. A quiet week destroys nothing. | **Das Dorf.** Deine Sporttage bauen es auf. Eine ruhige Woche zerstört nichts. |
| Carte « Le fil » | Un record, une belle sortie, une belle semaine : tu choisis ce que tes amis voient, un partage à la fois. Ils peuvent t'encourager. | A record, a great outing, a great week: you choose what your friends see, one post at a time. They can cheer you on. | Ein Rekord, eine schöne Tour, eine starke Woche: Du entscheidest, was deine Freunde sehen, Beitrag für Beitrag. Sie können dich anfeuern. |
| Carte « Défis sans mise » | Entre amis, en minutes d'effort ou en jours actifs. Aucune pièce en jeu, 90 minutes comptées au plus par jour. | Between friends, in minutes of effort or in active days. No coins at stake, 90 minutes counted at most per day. | Unter Freunden, in Minuten Anstrengung oder in aktiven Tagen. Keine Taler im Spiel, höchstens 90 Minuten pro Tag gezählt. |
| Carte « Défis communs » | Un but, toute la communauté. Chaque minute d'effort compte pareil, quel que soit le sport. | One goal, the whole community. Every minute of effort counts the same, whatever the sport. | Ein Ziel, die ganze Community. Jede Minute Anstrengung zählt gleich, egal bei welcher Sportart. |
| Boucle, dernière étape (anglais et allemand seulement) | — | The village grows, a shared challenge moves forward with the others. | Das Dorf wächst, eine gemeinsame Herausforderung kommt voran. |
| Description pour Google (données structurées, français) | Journal d'entraînement multisport avec statistiques, records, niveaux et un village à bâtir, pour 260 sports sur le Web. | — | — |

La liste des quatre mondes disparaît des pages anglaise et allemande.

## 8. `/aventures-sportives`, la page entière

- **TITRE À APPROUVER** : Application de sport gamifiée : bâtis ton village | TITAN
- **Description** : Tes séances de sport donnent des pièces. Construis ton village, accueille ses habitants, arrête les monstres. Gratuit, sans série à tenir.
- **Grand titre** : Ton sport bâtit un village
- **Phrase d'accroche** : Chaque jour où tu bouges rapporte des pièces. Avec elles, tu construis, tu répares et tu te défends.
- **Bouton** : Noter ma première séance

### Un village qui grandit quand tu bouges

Mardi, tu cours 40 minutes. Tu notes la séance dans ton [journal](/journal-entrainement). Ton village reçoit 160 pièces. L'auberge en coûte 130 : tu la
construis tout de suite. Jeudi, tu vas à la salle. Tu gagnes 40 pièces de plus.

Rester sur l'application ne rapporte rien. Aucune pièce ne s'achète **(12 pièces)**. Tu veux seulement un journal ? Laisse le village de côté : tes statistiques et tes
records n'en dépendent pas.

### Onze bâtiments, seize habitants

| Bâtiment | À quoi il sert |
|---|---|
| Tour de guet | Voit venir les monstres |
| Rempart | Protège le village |
| Auberge | Un aventurier s'y arrête et propose une quête |
| Forge | Vend des pièges contre les monstres |
| Écurie | Un habitant part en expédition |
| Infirmerie | Réparer coûte moins cher |
| Tanière du renard | Un renard s'y installe et rapporte des trouvailles |
| Marché | De nouveaux styles y arrivent |
| Four, moulin, petite scène | Ils font vivre le village |

Deux habitants t'accueillent le premier jour. Les autres arrivent au fil des semaines où tu bouges. Les huit grands bâtiments ont trois niveaux. Tout
construire demande plus d'un an. Rien ne presse.

### Comment tu gagnes des pièces

Un jour compte dès dix minutes de sport. Ce qu'il rapporte dépend de sa place dans la semaine :

| Dans la semaine | Pièces |
|---|---|
| Premier jour | 160 |
| Deuxième et troisième jours | 40 chacun |
| Quatrième et cinquième jours | 20 chacun |
| Ensuite | 0 |

La durée, le sport et le niveau n'y changent rien. Dix minutes de yoga et deux heures de vélo valent pareil. Une séance ajoutée plus de 30 jours après sa
date ne compte pas. Ton XP suit d'autres règles : [les voici](/niveaux-et-xp).

### Les monstres

La première vague vient après tes quatre premiers jours actifs. Ensuite, il y en a une au plus par semaine où tu bouges. Le jeu l'annonce deux jours avant.

La tour et le rempart défendent le village. Si la vague est trop forte, la forge vend des pièges, contre des pièces. De temps en temps, un grand monstre
vient aussi.

Un monstre est passé ? Un bâtiment est abîmé, jamais perdu. Tu le répares avec tes pièces. Ou tu laisses faire les habitants : c'est gratuit, et plus lent.
La force des monstres suit la taille de ton village, jamais tes performances.

### Faire une pause

Une longue absence n'attire aucun monstre. Après sept jours sans bouger, la vague attend ton retour. Tu peux aussi mettre le village en pause : ni monstre
ni pièce, pendant cinq jours au moins. À ton retour, tout ce que tu as construit est là. [Trouver un rythme qui tient](/motivation-sport).

### Les défis de saison

Plusieurs fois par an, un défi commun rassemble toute la communauté. Chaque minute d'effort compte pareil, quel que soit ton sport, 90 au plus par jour. Un
objectif personnel (par exemple 4 jours et 300 minutes) donne un titre à garder dans ta collection.

Tu préfères te mesurer à quelques amis ? [Lance un défi d'une semaine](/defis-sportifs).

### Insignes, titres et cadres

Ils décorent ton profil. Ils ne donnent ni XP ni pièces. Tu les gardes, même après une correction de journal ou la fin d'un abonnement.

### TITAN ou un autre jeu de sport ?

Le tableau en ligne reste (`tools/lib/aventure-public.mjs`, `choisir`). Sa dernière ligne devient : « Que ta salle, ta piscine et tes sorties bâtissent un
village ». « Combien de temps pour finir un monde ? » part avec les mondes, et `tests/outils-pages.test.mjs` cesse de refuser le mot « village ».

**Ne jamais écrire** « le seul », « le premier » ou « unique » : des jeux où les pas bâtissent une ville ou un village existent déjà, dont Step City sur l'App
Store et Step Village sur les montres Garmin (recherche du 31/12/2026). La vraie différence : TITAN compte tous les sports.

La page en ligne est volontairement courte (cinq parties). Garder l'essentiel de celle-ci aussi : fondre les défis de saison et les insignes en deux phrases.

### Questions fréquentes

- **Dois-je faire du sport tous les jours ?** Non. Un seul jour par semaine fait déjà grandir ton village. C'est même le mieux payé.
- **Faire plus de kilomètres accélère-t-il le village ?** Non. Un jour compte une fois, dès dix minutes. La régularité passe avant l'exploit.
- **TITAN+ donne-t-il un avantage au village ?** **(12 pièces)** Non. TITAN+ ajoute un album et des lettres qui racontent ton village. Il ne change ni les
  pièces, ni les bâtiments, ni les monstres.
- **Que devient mon ancienne aventure ?** Le village la remplace. Ton niveau, tes insignes et tes crédits restent à toi. Tes crédits deviennent des pièces, un
  pour une.

## 9. Passages des six autres pages

Aucun titre ne change. « Avant » reprend le début de la phrase en place.

| Page | Avant | Après |
|---|---|---|
| `/fonctionnalites` | Quatre mondes, gardiens, défis de saison. | Un village à bâtir, des monstres à arrêter, des défis de saison. |
| `/fonctionnalites` | Cadres, ambiances de carte et styles d'image, gagnés avec les crédits… | Cadres, ambiances de carte et styles d'image, avec les pièces de tes jours actifs. |
| `/niveaux-et-xp` | Crédits : 10 % de l'XP de la séance… | **Pièces** : 160 le premier jour actif de la semaine, puis 40, 40, 20 et 20. Les mêmes pour tous. |
| `/niveaux-et-xp` | Semaine tenue : 50 crédits… | **Semaine tenue** : 25 pièces, une fois par semaine, à réclamer dans l'application lorsqu'elle le propose ; aucune XP. |
| `/niveaux-et-xp` | (nouvelle ligne) | **Nouveau niveau** : des pièces aussi, un peu plus à chaque niveau. |
| `/niveaux-et-xp` | Les personnages se débloquent avec les niveaux (2 au départ, puis aux niveaux 3, 6, 10 et 15)… | **Dès `v2-45`** : Les portraits se débloquent avec les niveaux (2 au départ, puis aux niveaux 3, 6, 10 et 15)… |
| `/niveaux-et-xp` | Non. Mêmes formules, mêmes plafonds. Les quatre campagnes sont gratuites… **(12 pièces)** | Non. Mêmes formules, mêmes plafonds. Le village est gratuit. TITAN+ ajoute des comparaisons sur 12 ou 26 semaines, des bilans, des routines et quatre styles prêtés. |
| `/motivation-sport` | Un monde qui réagit. Chaque jour actif allume une balise… | **Un village qui grandit.** Chaque jour actif donne des pièces pour construire. Une semaine sans sport ne détruit rien. Les défis communs te font avancer avec les autres. Le village. |
| `/motivation-sport` | Non. Cadence, progression, quatre campagnes et la Communauté… | Non. Cadence, progression, village et Communauté sont gratuits. |
| `/defis-sportifs` | Aucun crédit n'est en jeu… | Aucune pièce n'est en jeu, et le résultat final est figé par le serveur. |
| `/defis-sportifs` | La terminer laisse un souvenir… ni XP ni crédits… | La terminer laisse un souvenir dans ta collection. Elle ne donne ni XP ni pièces, et la manquer ne retire rien. |
| `/defis-sportifs` | …toute la communauté face à un gardien de saison… | Plusieurs fois par an, un défi commun rassemble toute la communauté. Chaque minute d'effort compte pareil, quel que soit le sport. |
| `/defis-sportifs` | Ils ne donnent ni XP, ni crédits, ni avance… | Ils ne donnent ni XP, ni pièces, ni avance : seules tes séances font progresser ton grade, avec les mêmes plafonds pour tous. |
| `/defis-sportifs` | Rien qui s'achète… ni XP, ni crédits… | Rien qui s'achète ou qui fasse progresser plus vite : ni XP, ni pièces. Le résultat reste affiché, et c'est tout. |
| `/alternative-strava` | TITAN : niveaux, quatre mondes, défis entre amis | TITAN : niveaux, village, défis entre amis |
| `/titan-plus` | Quatre campagnes complètes : 36 chapitres, 4 gardiens | Le village entier : onze bâtiments, seize habitants |
| `/titan-plus` | Campagnes d'aventure : 4 mondes, 36 chapitres | **Village** : entier, dans les trois colonnes |
| `/titan-plus` | XP, crédits, plafonds **(12 pièces)** | **XP, pièces, plafonds** : identiques |
| `/titan-plus` | …les objectifs, la progression, quatre campagnes, la Communauté… | …les objectifs, la progression, le village, la Communauté… |
| `/titan-plus` | …tes insignes et tes crédits restent… Les pièces acquises avec tes crédits restent à toi… | Tes insignes et tes pièces restent. Les styles achetés avec tes pièces restent à toi. Seuls les styles prêtés s'en vont. |
| `/titan-plus`, personnaliser et première ligne | Mêmes lignes que l'accueil | Partie 7 |
| Cartes de liens « L'aventure » | Quatre mondes que ton sport rallume. | **Le village.** Il grandit avec ton sport. |

La ligne de l'album est déjà dans le code : elle s'affiche quand `screens.village` entre dans `OUVERTS` (`tools/build-public-site.mjs`).

## 10. Fiche App Store

À recopier dans `mobile/docs/store/app-store.{fr,en,de}.md`. Le nom et les adresses ne changent pas. La description garde ses autres lignes.

| Champ | Français | English | Deutsch |
|---|---|---|---|
| Sous-titre (30) **MAGASIN, À APPROUVER** | Ton sport bâtit un village | Your sport builds a village | Dein Sport baut ein Dorf |
| Texte promotionnel (170) | Tu bouges, ton village grandit. Note une séance en moins d'une minute, même sans réseau. | You move, your village grows. Log a session in under a minute, even offline. | Du bewegst dich, dein Dorf wächst. Trag eine Einheit in unter einer Minute ein, auch offline. |
| Description, à la place de « Vis une aventure » | • Bâtis un village : chaque jour de sport donne des pièces. Construis onze bâtiments, accueille seize habitants et arrête les monstres. Aucun effort n'est inventé : le village grandit avec tes vraies séances. | • Build a village: every sport day gives you coins. Put up eleven buildings, welcome sixteen villagers and stop the monsters. No effort is made up: the village grows with your real sessions. | • Baue ein Dorf: Jeder Sporttag bringt dir Taler. Errichte elf Gebäude, empfange sechzehn Bewohner und halte die Monster auf. Keine Anstrengung wird erfunden: Das Dorf wächst mit deinen echten Einheiten. |
| Mots-clés (100 octets) | entraînement,course,vélo,musculation,natation,séance,carnet,records,objectifs,village,jeu,gpx | training log,workout,running,cycling,swimming,strength,fitness,records,goals,village,game,gpx | Trainingstagebuch,Training,Laufen,Radfahren,Schwimmen,Krafttraining,Fitness,Rekorde,Ziele,Dorf,GPX |
| Nouveautés, si TITAN est déjà sur l'App Store | Ton sport bâtit maintenant un village. Tes crédits deviennent des pièces, un pour une. | Your sport now builds a village. Your credits become coins, one for one. | Dein Sport baut jetzt ein Dorf. Deine Credits werden zu Talern, eins zu eins. |

**Ligne sur la publicité** : c'est décidé et déjà écrit dans les trois fiches. Il y a de la publicité, jamais pendant une séance, et des abonnements
facultatifs. La garder en recopiant ce tableau. `node mobile/docs/store/check-store-limits.mjs` refuse une fiche sans elle.

## 11. Fiche Google Play

À recopier dans `mobile/docs/store/play-store.{fr,en,de}.md`. Le nom ne change pas. `tests/fiche-play.test.mjs` fige la description courte française : la
changer dans la même demande.

| Champ | Français | English | Deutsch |
|---|---|---|---|
| Description courte (80) **MAGASIN, À APPROUVER** | Carnet de tous tes sports : séances, GPS, records et un village à bâtir. | One log for all your sports: sessions, GPS, records and a village to build. | Ein Tagebuch für alle Sportarten: Einheiten, GPS, Rekorde und dein Dorf. |
| Première phrase, fin | …tu vois tes progrès, et ton village grandit. | …you see your progress, and your village grows. | …du siehst deine Fortschritte, und dein Dorf wächst. |
| Version gratuite, première puce | • Le journal, les records et le village sont accessibles sans abonnement. | • The log, the records and the village are available without a subscription. | • Das Tagebuch, die Rekorde und das Dorf sind ohne Abo zugänglich. |
| Version gratuite, dernière puce **(12 pièces)** | • Aucun abonnement ne donne d'expérience ni d'avantage au village. | • No subscription gives experience or an advantage in the village. | • Kein Abo gibt Erfahrung oder einen Vorteil im Dorf. |
| Nouveautés (500) | Ton sport bâtit maintenant un village. Tes crédits deviennent des pièces, un pour une. | Your sport now builds a village. Your credits become coins, one for one. | Dein Sport baut jetzt ein Dorf. Deine Credits werden zu Talern, eins zu eins. |

La partie « Une aventure qui suit tes séances » devient :

**Français**

```text
UN VILLAGE QUI GRANDIT AVEC TON SPORT
• Chaque jour où tu bouges donne des pièces, les mêmes pour tous les sports.
• Tu construis onze bâtiments et tu accueilles seize habitants.
• Des monstres approchent ? La tour et le rempart défendent le village.
• Une pause ne détruit rien : ton village t'attend.
• Tes séances donnent aussi de l'expérience, avec les mêmes plafonds pour tout le monde.
• Le village est facultatif : le journal fonctionne sans lui.
```

**English**

```text
A VILLAGE THAT GROWS WITH YOUR SPORT
• Every day you move gives you coins, the same for every sport.
• You put up eleven buildings and welcome sixteen villagers.
• Monsters coming? The tower and the rampart defend the village.
• A break destroys nothing: your village waits for you.
• Your sessions also give you experience, with the same caps for everyone.
• The village is optional: the log works without it.
```

**Deutsch**

```text
EIN DORF, DAS MIT DEINEM SPORT WÄCHST
• Jeder Tag, an dem du dich bewegst, bringt Taler, bei jeder Sportart gleich viele.
• Du errichtest elf Gebäude und empfängst sechzehn Bewohner.
• Monster kommen? Turm und Wall verteidigen das Dorf.
• Eine Pause zerstört nichts: Dein Dorf wartet auf dich.
• Deine Einheiten bringen auch Erfahrung, mit denselben Obergrenzen für alle.
• Das Dorf ist freiwillig: Das Tagebuch funktioniert auch ohne.
```

## 12. L'annonce des nouveautés

Pour `/changelog` (`tools/build-public-docs.mjs`), à la date du jour. Le titre de la page ne change pas.

> **Ton sport bâtit un village**
>
> - Chaque jour où tu bouges donne des pièces. Tu construis, tu accueilles des habitants, tu arrêtes les monstres.
> - Le village remplace l'ancienne aventure. Ton niveau et tes insignes restent à toi.
> - Tes crédits deviennent des pièces, un pour une. Tu n'en perds aucun.
> - Les pièces viennent maintenant des jours actifs : 160 le premier jour de la semaine, puis 40, 40, 20 et 20.
> - Une longue séance ne rapporte plus davantage. Si tu t'entraînes beaucoup, tu gagneras moins qu'avant. L'XP ne change pas.
> - Une semaine tenue donne 25 pièces au lieu de 50. Un nouveau niveau en donne la moitié d'avant.
> - Le village est gratuit, et facultatif.

La version courte, pour la boîte aux lettres du village :

> **Bienvenue au village**
>
> Bouge, gagne des pièces, construis. Tes crédits sont devenus des pièces, un pour une.

## Ce qui a été vérifié dans le code

- Les lettres, les pages et les souvenirs masqués sont gardés par un nom et un jour, sans texte ; export et suppression : `sql/tests/300_village.sql`.
- La date de repos est effacée à la reprise, au retrait de l'accord et avec le compte : `docs/DATA_RETENTION.md`.
- Les trois tables et la date ne sont pas en production : la migration `v2-43` n'est pas appliquée.
- Pièces par semaine : `PREMIER` de `js/core/village-moteur.js`, `SEMAINE` et `ACTIF_MINUTES` de `js/core/atlas-moteur.js`. Bâtiments, prix, habitants, vagues et repos : `tools/grand-jeu/progression/regles.mjs`.
- Semaine tenue, niveaux et pièces du jour : `supabase/migrations/20270105380100_coins.sql` (`v2-44`, pas appliquée).
- Essai du 31/12/2026, puis tout remis en place : les deux fiches tiennent dans les limites des magasins, et le bouclier SEO ne refuse qu'une chose, le titre
  de `/aventures-sportives`. À relancer après la copie : `node mobile/docs/store/check-store-limits.mjs` et `tools/seo-guard.mjs`.
- Nommé nulle part ici, parce que ce n'est pas ouvert ou pas dans le jeu : les pas, la caravane, le pacte en détail, la vente de pièces.
