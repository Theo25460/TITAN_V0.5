# Journal de L10, seconde partie (« L10 fin »), étapes 1 et 2

Branche `design/hd3-l10b-fin`, partie de `5217a8af`. Mission : retirer les annuaires quand chaque fonction a sa porte (NAV-08, NAV-09,
NAV-10), compter les treize parcours, mesurer les règles d'écran, compter les mots, réunir les preuves. L'étape 2 mesure et corrige
l'application, retire les dernières étiquettes et les derniers « · », relit l'anglais et l'allemand.

## 1. Chaque fonction a sa porte

L'essai part de l'Accueil, ne touche que ce qui se voit et compte. Site : `tests/e2e/portes.e2e.mjs`, 44 portes. Application :
`mobile/__tests__/portes.test.tsx`, 40 portes. Le chiffre est le nombre de touchers. Aucune porte n'a dû être créée : elles existaient toutes.

| Fonction de l'ancien annuaire | Site | | Application | |
|---|---|---|---|---|
| Accueil | onglet Accueil | 1 | onglet Accueil | 1 |
| Enregistrer une séance | Séance | 1 | Séance | 1 |
| Séance en direct, avec le GPS | Séance, le sport, En direct, Démarrer | 4 | Séance, le sport, En direct, Démarrer | 4 |
| Importer une séance | Séance, Importer | 2 | Séance, Importer | 2 |
| Importer mon historique | portrait, Réglages, Importer, Un historique | 4 | portrait, Réglages, Importer | 3 |
| Routines de musculation | Séance, la routine | 2 | Séance, la routine | 2 |
| Prévoir ma semaine | la semaine de l'Accueil | 1 | la semaine de l'Accueil | 1 |
| Mes parcours et points | n'existe pas sur le site | | Progrès, menu, Mes parcours | 3 |
| Mes sports | portrait, Réglages, Mes sports | 3 | le même chemin | 3 |
| Séances | Progrès | 1 | Progrès | 1 |
| Séances en attente d'envoi | Séance, « 1 séance à envoyer » | 2 | portrait, Réglages, En attente | 3 |
| Statistiques | la crête de l'Accueil | 1 | la crête de l'Accueil | 1 |
| Records | Progrès, Records | 2 | Progrès, Records | 2 |
| Depuis le début (ancienne Carrière) | Statistiques, la période, Depuis le début | 3 | Progrès, Statistiques, la période, Depuis le début | 4 |
| Objectifs | la semaine, « autres objectifs » | 2 | l'objectif de l'Accueil | 1 |
| Bilan en images | portrait, Partager mon année | 2 | portrait, Partager mon année | 2 |
| Mes pas | Statistiques, Autres mesures, Pas | 3 | Progrès, Statistiques, Autres mesures, Pas | 4 |
| Lettres à moi-même | n'existe pas sur le site | | Aventure, Carnet, Lettres | 3 |
| Aventure | Aventure | 1 | Aventure | 1 |
| Sentiers, lieux découverts | Aventure, Lieux découverts | 2 | Aventure, Carnet, Lieux | 3 |
| Camp de base | Aventure, Carnet, Camp de base | 3 | le même chemin | 3 |
| Quêtes de la semaine | Aventure, « quêtes cette semaine » | 2 | Aventure | 1 |
| Factions | Aventure, Carnet, Faction | 3 | dans l'Aide, avec le lien | |
| Distinctions | Aventure, Carnet, Distinctions | 3 | dans l'Aide, avec le lien | |
| Communauté | Communauté | 1 | Communauté | 1 |
| Événements communs | Communauté, Défis, Avec tout TITAN | 3 | Communauté, Défis | 2 |
| Défis par lien, résultats | Communauté, Défis, Par lien | 3 | Lancer : Défis, Par lien. Résultats : dans l'Aide, avec le lien | 3 |
| Votes et idées | portrait, Réglages, Aide, Voter | 4 | Aide, puis l'Aide du site | 4 |
| Personnaliser | portrait, Personnaliser | 2 | portrait, Personnaliser | 2 |
| TITAN+ | portrait, TITAN+ | 2 | portrait, TITAN+ | 2 |
| Mon coach | portrait, Mon coach | 2 | portrait, Mon coach | 2 |
| Espace coach | portrait, Mon coach, Espace coach | 3 | portrait, Espace coach | 2 |
| Profil | portrait | 1 | portrait | 1 |
| Carte publique | portrait, Carte publique | 2 | portrait, Carte publique | 2 |
| Réglages | portrait, Réglages | 2 | portrait, Réglages | 2 |
| Sources, Compte, Exporter, Confidentialité, Supprimer | portrait, Réglages, la rangée | 3 | portrait, Réglages, la rangée | 3 |
| Aide | portrait, Réglages, Aide | 3 | portrait, Réglages, Aide | 3 |
| Nous écrire | sur l'Aide | 3 | Aide, Nous écrire | 4 |
| Recours et vérifications | Aide, Contester | 4 | Aide, Contester | 4 |
| Débuter avec TITAN | Aide, pied de page | 4 | remplacé par les questions de l'Aide | 3 |
| Nouveautés et version | Aide, pied de page | 4 | Aide, À propos | 4 |
| Conditions et mentions | Aide, pied de page | 4 | portrait, Réglages, Conditions | 3 |
| Dix minutes | la proposition de l'Accueil (`accueil-vues.test`) | 1 | la proposition de l'Accueil | 1 |

### Ce qui est retiré

Site : `fonctions.html`, `js/app/fonctions.js`, `js/core/directory.js`, leurs styles et leur territoire de couleur, un outil de capture mort.
`/fonctions` et `/fonctions.html` mènent à `/service` par une 301, écrite dans `netlify.toml` et `tools/seo/manifest.json`.
Application : `FonctionsScreen`, `WebHubScreen`, `EventsScreen`, `CareerScreen`, la route « Guide », `data/pins.ts`.
Ce qu'une personne avait épinglé reste dans son compte : rien n'est effacé (`nav-b1.e2e`).

### Les anciens liens

`titan://evenements`, `titan://carriere`, `titan://fonctions`, `titan://guide` et `https://titan-app.fr/fonctions` ouvrent Défis, « Depuis le
début » et l'Aide, application fermée ou ouverte ; le retour mène à l'Accueil (`portes.test.tsx`, cinq cas).
Toutes les versions du dépôt ont été relues : aucun rappel programmé n'a jamais porté l'une de ces adresses.

### La semaine tenue

Elle se réclame dans la cloche, en deux touchers depuis l'Accueil : `semaineTenue.test.tsx` (réussite, déjà réclamée ailleurs, hors ligne).
Même montant, même appel, mêmes règles.

### Ce que le site fait seul

L'Aide de l'application répond quand on cherche « club », « résultat défi », « vues enregistrées », « faction » ou « distinctions » : une
phrase, puis « Ouvrir titan-app.fr ». Ces quatre réponses ne s'ajoutent pas aux dix questions de l'ouverture. Rien n'est dit des rendez-vous
de club : leur fonction est fermée en production. Aucun écran ne dit que l'application est moins complète (`portes.test.tsx`, dernier essai).

### Essais retirés, et où leur protection est rejouée

| Essai retiré | Pourquoi | Rejoué dans |
|---|---|---|
| `tests/directory.test.mjs` | le module n'existe plus | `portes.e2e`, `shell-nav.test` « NAV-08 » |
| `nav-b1.e2e`, deux essais de l'annuaire | la page n'existe plus | `nav-b1.e2e` « NAV-08 » (301, rien d'effacé), `portes.e2e` |
| `b2-journal-progres-compte.e2e`, deux essais d'épingles | fonction retirée par la mission | `nav-b1.e2e` : le compte garde ce qu'il avait |
| `fonctions.test.tsx`, `webHub.test.tsx`, `b2Pins.test.tsx` | écrans retirés | `portes.test.tsx`, `aide.test.tsx` « NAV-10 », `b2Doors` (adresses du site) |
| `events.test.tsx` | écran retiré | `ensembleTitan.test.tsx` (rejoindre, quitter, panne, serveur ancien, drapeaux), `semaineTenue.test.tsx` |
| `navigationWords`, la liste de l'annuaire | la liste n'existe plus | `portes.test.tsx` |
| `moments`, l'ancienne page Carrière | écran retiré | `portes.test.tsx` « titan://carriere » |

### Trois défauts corrigés en chemin

`main` est lu à `7f802d75`, le 25/12/2026.

| Défaut | Ce qui change | Essai | Dans `main` ? |
|---|---|---|---|
| Un lien ouvre l'application fermée sur un onglet : le premier retour la quitte | le retour mène à l'Accueil | `portes.test.tsx`, « titan://evenements » et « titan://carriere » | **Oui, vérifié en rejouant le `linking.ts` de `main`** avec des onglets nus : aucun retour possible après `titan://progres`, `titan://seance`, `titan://plan` et `titan://capsules`. Des rappels publiés portent ces adresses. Cette branche avait déjà réparé Planning et Lettres ; les onglets le sont ici |
| Semaine tenue déjà réclamée sur un autre appareil : l'écran dit « Réessaie dans un instant » et garde la ligne | il dit « Ces crédits sont déjà dans ton compte. », relit le serveur, retire la ligne | `semaineTenue.test.tsx`, « déjà réclamée » | **Oui, lu dans le code** : `EventsScreen` de `main` affiche l'erreur générale et ne relit rien. Aucun crédit n'est perdu ni donné deux fois : le serveur refuse |
| Les défis de tout TITAN ne se chargent pas : Communauté, Défis n'en dit rien | une phrase et « Réessayer » | `ensembleTitan.test.tsx`, « une panne se dit » | **Non, lu dans le code** : `EventsScreen` de `main` dit l'erreur, avec un bouton. Le silence venait de la reconstruction, jamais publiée |

## 2. Les treize parcours comptés

On part de l'Accueil, sauf la première séance. Site : `tests/e2e/parcours.e2e.mjs`, 14 essais. Application :
`mobile/__tests__/parcours.test.tsx`, 11 essais, dans l'application entière. Chaque nombre est celui de l'essai.

| Parcours | Au plus | Site | Application |
|---|---|---|---|
| Première séance, depuis l'accueil public | 5 | 3 | 5 sans compte, 4 avec un compte neuf (`premiereSeance.test`) |
| Refaire une séance habituelle | 3 | 3 | 3 |
| Partir en direct | 3, sinon 4 | 3, sinon 4 | 3, sinon 4 (`portes.test`) |
| Retrouver une séance d'il y a six mois | 4 | 3 | 3 |
| Savoir si l'on progresse en course | 2, puis le sport | 2, puis 2 | 2, puis 2 |
| Voir ses records | 2 | 2 | 2 |
| Créer un objectif | 3 | 3 avec L10 première partie | 3 (`parcoursObjectif.test`, L10 première partie) |
| Prévoir une séance | 4 | 3 avec L10 première partie | 3 |
| Comprendre quoi faire dans l'aventure | 1 | 1 | 1 |
| Inviter quelqu'un | 3 | 3 | 3 |
| Lancer un défi | 5 | 5 | 5 |
| Voir l'offre TITAN+ | 2 | 2 | 2 |
| Changer de langue | 4 | 2, pages publiques | 4 |

Trois touchers pour créer un objectif demandent `bb37745a` (L10 première partie) : sans lui, le Planning ouvre d'abord un menu. Joué sur un
arbre réuni d'essai, jamais envoyé : 14 sur 14. Sur cette branche seule, « créer un objectif » et « prévoir » sont rouges.
Le site connecté est en français ; ses pages publiques ont trois langues. L'application change de langue dans ses Réglages.

Une limite, à corriger dans `js/app/seance.js` (chez L10 première partie) : sur le site, « trois touchers » vaut quand la dernière séance en
direct a été lancée sur ce même navigateur. Si elle l'a été ailleurs, la page choisit « Déjà faite » avant de recevoir le journal.

## 3. Les règles de dessin et d'écriture, mesurées

`tests/e2e/regles-ecrans.e2e.mjs`, 15 essais. La mesure est dans `docs/human-design-iii/outils/regles.mjs` ; elle se joue aussi à la main :
`node docs/human-design-iii/outils/regles.mjs <copie construite> regulier accueil records`.

- Écrans : les 55 de `ecrans.mjs`. `/fonctions` n'y est plus, l'adresse part vers l'Aide.
- Compte régulier à 320, 390, 1440 et 1920 px ; coach à 390 et 1440 px.
- Une faute nomme l'écran, le compte, la largeur et l'élément.
- Une faute posée exprès par règle est vue, puis part avec elle : 13 fautes posées, et 4 pour NAV-20.
- Une exception qui ne sert plus fait échouer l'essai.

### Les exceptions

| Écran | Règle | Élément | Raison |
|---|---|---|---|
| Accueil | DES-03 | le tableau du monde, en haut | l'une de ses trois places |
| Aventure, quêtes | DES-03 | la carte | elle est le tableau du monde |
| Personnaliser | DES-03 | l'aperçu | il montre le décor choisi |
| TITAN+ | DES-03 | le haut de la page | page publique, sans formulaire ni mesure |
| TITAN+ | DES-03 | les vignettes des quatre campagnes | elles mènent à leur page |
| Nouveau programme | DES-14 | le rond d'un sport | il a déjà la couleur de sa famille |
| Personnaliser | DES-14 | les portraits | l'objet est une image, avec « Choisi » |
| Fil | DES-14 | « Bravo » | un geste envoyé, pas un choix |
| Carte publique, TITAN+, Aide | NAV-20 | la page | pages publiques, sans la navigation du compte |
| Aventure, quêtes | NAV-20 | la largeur | la carte va d'un bord à l'autre |
| Une séance (trois sports) | NAV-20 | le titre | au téléphone, le nom du sport est le titre |

Le haut de TITAN+ est une exception gardée, décidée par la session principale : une phrase et un bouton, ni formulaire, ni mesure, ni record.

### Les fautes corrigées

| Écran | Avant | Maintenant |
|---|---|---|
| Recours | boutons du navigateur, 12 fautes | pièces communes ; mêmes textes, mêmes appels, mêmes conditions |
| Une séance d'escalade | trois informations | la discipline et le lieu |
| Fiche d'un sportif, « Bilan » | trois informations | « Les séances d'une période » |
| Fil, Accueil | « 21,3 km · 2 h 04 » | une virgule, même dans un ancien titre |
| Analyse par discipline | « Course à pied · ≈ 78 km · Chemin roulant » | « ≈ 78 km, Chemin roulant » |
| Point de la semaine | quatre notes sur une ligne | une case par note |
| Profil | médaille de la couleur de son monde | encre, comme les autres |
| TITAN+ | deux boutons pleins | « Commencer », en bas, devient discret |

Les fautes du Planning et de l'en-tête venaient de fichiers de L10 première partie : corrigées dans `8fbb6cae` et `a809e597`.

### L'application, mesurée sur l'aperçu, pas sur un téléphone

`docs/human-design-iii/outils/regles-app.mjs` ouvre 88 écrans du banc d'aperçu et relit leurs styles calculés, à 390 et à 320 px. L'écran
donne lui-même la couleur de son espace. L'état choisi se lit dans React : l'aperçu ne l'écrit pas dans la page. Règles : DES-01, 03, 04, 07,
08, 09, 10, 14, NAV-22, TXT-02, TXT-03. L'outil n'entre pas dans la suite : il demande un export.

`TITAN_PREVIEW=1 npx expo export --platform web --output-dir <dossier>`, puis `node docs/human-design-iii/outils/regles-app.mjs <dossier>`.
`LARGEURS=320` change la largeur, `TABLEAU=1` écrit les exceptions. `EPREUVE=1` pose 13 fautes, au moins une par règle : chacune est vue, puis
part avec elle. Une « faute » qui n'en est pas une est bien signalée comme non vue. Dernier relevé, 25/12/2026 : 88 écrans, aucune faute à
390 ni à 320 px, 29 choix lus.

| Écran | Règle | Exception, avec sa raison |
|---|---|---|
| Accueil, trois états | DES-03 | le tableau du monde, en haut : l'une des trois places |
| Aventure, ses trois mondes, Sentiers | DES-03 | l'écran est le tableau du monde |
| Camp de base | DES-03 | écran de l'Aventure, même image que le site |
| Bienvenue | DES-03 | l'entrée : l'une des trois places |
| Personnaliser | DES-03 | l'aperçu montre le décor choisi |
| Personnaliser | DES-07 | les anneaux du cadre autour du portrait |
| Personnaliser | DES-14 | l'objet est une image, avec « Choisi » |
| Nouveau programme | DES-14 | le rond d'un sport a déjà la couleur de sa famille |
| À propos, Bienvenue | DES-04 | le mot TITAN à côté de sa marque : un logo |

Les images à partager (rétrospective, image d'une séance) sortent de DES-01 et DES-04 : ce sont des affiches, pas des écrans.

| Avant, dans l'application | Maintenant |
|---|---|
| tailles hors de l'échelle : 12,5, 13,5, 15,5, 19 et 38 px dans les anciennes pièces | une taille de l'échelle partout ; `regles.test.ts` refuse les autres |
| « · » dans Parcours, Points, Import, Santé Connect, En attente, la sortie GPS, la rétrospective | une virgule ou une ligne ; `regles.test.ts` le refuse |
| rangée d'une séance reliée : jour, durée et lien sur une ligne | le lien passe à la ligne (`deuxParLigne`) |
| Quêtes du Carnet : plusieurs boutons pleins | un seul, celui de la rencontre |
| Parcours, Planifier, Lieux, Partager : cyan de l'Accueil | citron, la couleur de Séance |
| Notifications, Points, Mes sports : trois styles de choix | le style commun |
| Mot de passe oublié, Supprimer mon compte : le titre deux fois | une fois, dans la barre |
| « Mon ADN sportif » | « Mes sports », « My sports », « Meine Sportarten » |
| Comparer : un chiffre long rogné au bord (allemand à 360 points, trois langues à 320) | le nom cède sa place, puis le chiffre passe dessous (`ListRow`) |

Pièces mortes retirées : `ProgramGrid`, `Segmented`, `SportFamilyPicker`, `SessionRow` (la rangée).

### Ce que la mesure ne voit pas

- Un vrai téléphone : ses polices, son moteur de texte, ses pièces natives.
- Les feuilles ouvertes par un toucher, sauf la carte des quêtes. Dans l'aperçu : Club, Équipe et Cordée montrent leur état de panne.
- DES-09 et DES-10 dans les écrans secondaires du site : `tests/regles-textes.test.mjs` lit le code de dix fichiers, 21 essais.
- Les anciennes feuilles de style gardent des tailles hors de l'échelle dans Parcours et la rétrospective du site : 13, 15,5, 17 et 19 px
  dans `css/ascension.css` (`.asc-h3`, `.asc-small`, `.rt-row-name`, `.rt-cmp-date`). Elles vont à la branche `design/hd3-l10-fonctions`.
- La charte dit qu'un filtre choisi est « plein ». Le site et l'application le teintent, avec un trait de couleur. Les deux sont pareils ;
  rien n'est changé, la charte ne se touche pas.
- Texte à 200 %, 46 écrans de l'aperçu à 390 px : rien ne déborde, aucun mot coupé. Deux titres longs de la barre finissent par « … » : « Mot
  de passe oublié » et « Musculation en salle ». Cette barre est dessinée par Android ou par l'iPhone : à regarder sur un téléphone.
- DES-06 et le test des trois secondes demandent des personnes.

Une mesure fausse, expliquée : une fois sur trente environ, un titre était lu à 20 px au lieu de 56. En mouvement réduit, chaque changement
passe par une transition de 0,01 ms ; avant l'image suivante, le navigateur rend l'ancienne valeur. La mesure attend la fin de ces
transitions : 558 lectures, aucune fausse.

## 4. TXT-01 : le texte affiché

`node docs/human-design-iii/outils/mots.mjs <main construit> <cette copie construite>`, à 390 px, le 25/12/2026. Un mot : une suite de lettres
ou de chiffres. Ce qui est replié ou dit au seul lecteur d'écran ne compte pas, la barre non plus.
Site : même compte régulier des deux côtés. Application : banc d'aperçu, `APERCU=1` ; son compte inventé a un peu changé entre les deux.

| Écran | Site, `main` | Site, ici | Reste | Application, `main` | Application, ici | Reste |
|---|---|---|---|---|---|---|
| Accueil | 315 | 83 | 26 % | 162 | 105 | **65 %** |
| Planning | 408 | 87 | 21 % | 418 | 87 | 21 % |
| Saisie d'une course | 134 | 25 | 19 % | 118 | 32 | 27 % |
| Séances | 1 503 | 754 | **50 %** | 534 | 471 | **88 %** |
| Une séance | 129 | 51 | **40 %** | 141 | 27 | 19 % |
| Statistiques | 771 | 77 | 10 % | 268 | 73 | 27 % |
| Records | 383 | 51 | 13 % | 220 | 51 | 23 % |
| Aventure | 304 | 33 | 11 % | 223 | 67 | 30 % |
| Communauté | 488 | 69 | 14 % | 69 | 39 | **57 %** |
| Profil | 176 | 45 | 26 % | 123 | 28 | 23 % |
| Les dix | 4 611 | 1 275 | 28 % | 2 276 | 980 | **43 %** |
| Sans la liste des séances | 3 108 | 521 | 17 % | 1 742 | 509 | 29 % |

Les dix écrans sont mon choix : la mission ne les nomme pas. En gras, ce qui dépasse le tiers.

- Séances et Une séance : rien à couper. Ce sont les mesures et la note de la personne. Séances est une liste : le site montre 100 rangées de
  14 mots dans `main`, 60 rangées de 11 mots ici ; l'application montre les mêmes 37 séances.
- Accueil et Communauté de l'application : sous leur plafond (120 et 90 mots), rien à couper.
- Statistiques de l'application : 119 mots à l'étape 1, 73 maintenant, pour un plafond de 80. Les autres mesures sont derrière un toucher,
  « Autres mesures », dans l'ordre du site.

TXT-01 est fait, avec ces phrases et ce tableau.

## 5. Les preuves, numéro par numéro

[PREUVES.md](../PREUVES.md) donne une ligne à chacun des 238 problèmes. `outils/preuves.mjs` l'écrit ; `donnees/preuves.json` porte les 114
lignes corrigées à la main. 226 sont faits, 8 à confirmer par une personne ou un appareil, 2 faits en partie, 2 restent.

| État | Numéros |
|---|---|
| à confirmer | NAV-07, ACC-11, SEA-23, AVE-01, DES-06, ACS-03, ACS-04, PLT-02 |
| en partie | DES-05 (suite sur `design/hd3-l10-fonctions`), PLT-07 |
| reste | PUB-10 (images prêtes, à refaire sur la version finale), PLT-03 (décision écrite) |

PLT-07 : 265 textes restent dans le code de quinze fichiers du site. Les déplacer ne changerait rien à l'écran et risquerait une erreur en fin
de chantier. `textes-cles.test` refuse d'en ajouter un seul.

La relecture a trouvé cinq lignes dont l'essai n'aurait pas échoué sans elles. Corrigées, chacune vue rouge sur une faute posée exprès :

| Numéro | Ce que l'essai vérifie maintenant |
|---|---|
| NAV-22 | `feuilles-agrandies.e2e` aussi : chaque feuille ouverte par un bouton de 46 écrans, saisie et programme compris, à 320 et 390 px, au texte normal et à 200 % ; `grand-texte.e2e` : la séance en direct commencée |
| SEA-22 | l'XP annoncée porte son nombre, « +300 XP » la remplace, aucune image |
| COM-02 | les douze structures d'avant se lisent en entier ; les lire n'efface rien ; aucune migration sur la branche |
| PRO-08 | toutes les phrases des trois langues, 4 300 appels du code, et chaque écran rendu par `screens.test` |
| ACC-07 | le nom, la phrase et la balise écrits par l'Accueil sont ceux écrits par l'Aventure |

Trouvé en relisant :

- Trois critères n'avaient pas d'essai. Ils en ont un, vu rouge sur une faute posée exprès : PRO-07 (`uiCharts.test`), ACC-13
  (`accueil-vues.test`), COM-12 dans l'application (`ensembleTitan.test`).
- `mobile/src/components/LiveTrail.tsx` n'est plus employé que par son essai.
- `accueil.test.tsx` numérote ses essais autrement que le registre (ACC-04, 05, 08, 09) : le tableau ne les cite pas pour ces numéros.

## 6. Étape 2 : les textes et les essais

PLT-06 : la phrase « en cours de relecture » est retirée, avec sa clé. Les 2 659 textes nouveaux ou changés depuis `main` sont relus en
anglais et en allemand, par une machine : pas par une personne dont c'est la langue. Corrigé :

- le titre de TITAN+ pouvait se lire « prends tes distances avec ton entraînement » en allemand, « entraîne-toi moins » en anglais ;
- « 20 sportifs suivis » se lisait « à suivre » ; « compte suspendu » se disait « bloqué » en allemand ;
- le même « effort » avait deux noms en allemand (`Belastung`, `Anstrengung`), le téléphone aussi (`Telefon`, `Handy`, comme les pages publiques) ;
- « Bravo à Un ami », lu par le lecteur d'écran, dans les trois langues.

| Essai retiré ou réduit | Pourquoi | Rejoué dans |
|---|---|---|
| `sportFamilyPicker.test.tsx` | la pièce ne servait plus | `newSession.test.tsx` : les 260 sports trouvés, le catalogue par famille |
| `i18nAuthHome`, `i18nSettings` : le titre dans la page | il est dans la barre, une fois | les mêmes essais lisent le titre de la barre dans les deux langues |
| `sortie-gps.e2e` : les quatre champs nommés sur la rangée « Réglages » | trois informations sur une ligne | le même essai relit le quatrième choix dans la feuille, après rechargement |

Essais ajoutés à `package.json` : `tests/regles-textes.test.mjs` à cette étape ; `portes`, `parcours` et `regles-ecrans` (e2e) à la première.
Dans l'application : `mobile/__tests__/regles.test.ts` et `accolades.test.ts`, joués par la suite sans liste à tenir.

Joués sur cette branche après la fusion du 25/12/2026 :

| Suite | Résultat |
|---|---|
| Tests unitaires du site | 1 889 sur 1 889 |
| Application (jest) | 2 575 sur 2 575, 252 fichiers |
| Types du site et de l'application, contrôle i18n | aucune faute, 0 traduction manquante |
| Parcours navigateur, 42 fichiers, dont `regles-ecrans`, `portes`, `parcours`, `progres` | 759 sur 759 |
| Règles mesurées sur l'aperçu de l'application | 88 écrans, aucune faute à 390 ni à 320 px |
| Débordement sur l'aperçu, français, anglais, allemand | 46 écrans, aucun à 320 ni à 390 px |
| Bouclier SEO | P0 0, P1 0 |

`accueil.e2e` a d'abord échoué huit fois : les tests unitaires reconstruisaient `dist/` au même moment. Rejoué seul : 27 sur 27.

## 7. Les treize points de « Terminé »

État après la fusion de L10 dans `design/hd3`, le 25/12/2026.

| Point | État | Preuve, ou ce qui manque |
|---|---|---|
| 1. P0 et P1 fermés | en partie | P0 : 10 sur 11, P1 : 74 sur 78. Les cinq autres sont faits dans le code et demandent une personne ou un iPhone : AVE-01, NAV-07, SEA-23, DES-06, PLT-02 |
| 2. Cinq entrées, mêmes noms, même ordre | vrai | `shell-nav.test`, `navigation.e2e`, `navigationWords.test` |
| 3. « Où va chaque fonction » | vrai | `FONCTIONS.md` : 76 lignes, aucune fonction perdue, chaque ligne avec son essai et son image |
| 4. Plafonds | vrai pour ce qui est mesuré | `plafonds.e2e` et les essais de chaque écran ; section 4 |
| 5. Nombre de touchers | vrai | section 2 |
| 6. Écrans regardés aux cinq largeurs | vrai pour le site | les 55 écrans connectés photographiés et regardés un par un à 360, 390, 412, 834 et 1440 px, par une session. À 360 px, « Comparer » touchait « TITAN+ » : corrigé, `progres.e2e`. Application : 88 écrans mesurés sur l'aperçu, pas sur un téléphone |
| 7. Accessibilité | en partie | zéro violation axe : `acces-ecrans.e2e`, trois comptes, 390 et 1440 px. Texte à 200 % : `grand-texte.e2e` et `feuilles-agrandies.e2e`. VoiceOver et TalkBack : à confirmer |
| 8. Jetons, volets, cartes, étiquettes | en partie | section 3. Les anciennes feuilles gardent des valeurs en dur (DES-05) |
| 9. `pnpm run verify` et toute la suite | vrai | `pnpm run verify` sans erreur, 1 907 tests du site, 2 641 tests de l'application ; parcours du navigateur : 1 887 sur 1 887 en local, puis verts sur GitHub avec la version finale (`401c3412`) |
| 10. Calcul, base, sécurité | vrai | essais de calcul verts, aucune migration ajoutée par la reconstruction (celle de la PR 188 est à part, et n'est pas appliquée), `pnpm run test:db` vert le 25/12/2026 |
| 11. Bouclier SEO | vrai | `node tools/seo-guard.mjs check --dist dist` |
| 12. Appels au serveur | vrai, une réserve | dix pages mesurées, table dans `RECONSTRUCTION.md` : toutes égales ou en dessous de `main`. Le Planning fait un appel de plus la toute première fois sur un appareil neuf (`titan_coach_portal`), puis autant qu'avant |
| 13. Cinq personnes | non vérifiable ici | le test n'a pas eu lieu ; aucun avis ne le remplace |
