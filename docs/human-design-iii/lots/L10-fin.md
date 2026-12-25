# Journal de L10, seconde partie (« L10 fin ») · étape 1

Branche `design/hd3-l10b-fin`, partie de `5217a8af`. Mission : retirer les annuaires quand chaque fonction a sa porte (NAV-08, NAV-09,
NAV-10), compter les treize parcours, mesurer les règles d'écran, compter les mots, réunir les preuves.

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
| Mes pas | Statistiques, Autres mesures, Pas | 3 | Progrès, Statistiques, Pas | 3 |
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

« Le haut de TITAN+ » est à confirmer : la correction de DES-03 nomme trois places, l'Aventure, le haut de l'Accueil et l'entrée.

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

### Ce que la mesure ne voit pas

- L'application : DES-10 y est tenu par ses propres essais, écran par écran.
- Les feuilles ouvertes par un toucher, sauf la carte des quêtes.
- « · » reste écrit dans quatre outils, ouverts depuis une feuille ou une page fille : Parcours, Planifier un itinéraire, Lieux, Import
  d'historique. Sur le site : `parcours.js`, `planifier.js`, `lieux.js`, `migration.js`. Dans l'application : `RoutesScreen`, `Points`,
  `HistoryImportScreen`, `HealthConnectScreen`, `PendingScreen`, `SessionRow`, `ProgramGrid`, `StepsCard`, `GpsDashboard`, `retro.ts`.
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
| Statistiques | 771 | 77 | 10 % | 268 | 119 | **44 %** |
| Records | 383 | 51 | 13 % | 220 | 51 | 23 % |
| Aventure | 304 | 33 | 11 % | 223 | 67 | 30 % |
| Communauté | 488 | 69 | 14 % | 69 | 39 | **57 %** |
| Profil | 176 | 45 | 26 % | 123 | 28 | 23 % |
| Les dix | 4 611 | 1 275 | 28 % | 2 276 | 1 026 | **45 %** |
| Sans la liste des séances | 3 108 | 521 | 17 % | 1 742 | 555 | 32 % |

Les dix écrans sont mon choix : la mission ne les nomme pas. En gras, ce qui dépasse le tiers.

- Séances : une liste de mesures. Le site montre 100 rangées de 14 mots dans `main`, 60 rangées de 11 mots ici. L'application montre les
  mêmes 37 séances. Il n'y reste aucune phrase d'explication.
- Une séance, sur le site : 51 mots, dont la note écrite par la personne et le nom de chaque mesure.
- Accueil, Statistiques et Communauté de l'application partaient de peu de mots. Ce qui reste : des séances, des chiffres, des partages.

Aucune coupe n'est faite ici.

## 5. Les preuves, numéro par numéro

[PREUVES.md](../PREUVES.md) donne une ligne à chacun des 238 problèmes. `outils/preuves.mjs` l'écrit ; `donnees/preuves.json` porte les 112
lignes corrigées à la main. 213 sont faits, 9 à confirmer par une personne ou un appareil, 13 faits en partie, 3 restent.

| État | Numéros |
|---|---|
| à confirmer | NAV-07, ACC-11, SEA-23, AVE-01, DES-06, ACS-03, ACS-04, PLT-01, PLT-02 |
| en partie | PRO-32, DES-01, 03, 04, 05, 07, 08, 09, 10, 14, PLT-07, TXT-01, TXT-02 |
| reste | PUB-10, PLT-03 (décision écrite), PLT-06 |

« En partie » veut souvent dire que l'application n'a pas de mesure écran par écran, comme le site (DES-01, 03, 04, 07, 08, 14, TXT-02).

Trouvé en relisant :

- Trois critères n'avaient pas d'essai. Ils en ont un, vu rouge sur une faute posée exprès : PRO-07 (`uiCharts.test`), ACC-13
  (`accueil-vues.test`), COM-12 dans l'application (`ensembleTitan.test`).
- DES-09 n'est pas tenu partout. Une étiquette reste au-dessus du titre dans Parcours, Planifier, Lieux, Import d'historique, Sortie GPS et
  l'image d'une séance.
- PRO-32 : une image à partager de l'année dit « Mon ADN sportif ». « TITAN DNA » a bien disparu.
- `mobile/src/components/LiveTrail.tsx` n'est plus employé que par son essai.
- `accueil.test.tsx` numérote ses essais autrement que le registre (ACC-04, 05, 08, 09) : le tableau ne les cite pas pour ces numéros.
