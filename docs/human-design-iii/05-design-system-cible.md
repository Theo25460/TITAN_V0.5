# 05. Design system cible : « Balise »

Les valeurs ci-dessous sont celles des maquettes. La feuille [maquettes/titan.css](maquettes/titan.css) les contient déjà et sert de référence en cas de doute.

## L’idée

TITAN note des efforts dehors et dedans, toute l’année. Son logo est une crête. L’identité part de là :

- **Un fond clair, une encre ardoise, un seul jaune.** Le jaune est une balise de sentier : il indique toujours *maintenant* ou *la suite*. Jamais une décoration.
- **La crête.** Une montagne par semaine d’entraînement, sa hauteur est le temps passé. La semaine en cours est jaune. La première séance donne le premier sommet. C’est la signature de TITAN, impossible à confondre avec un autre carnet de sport.
- **Des chiffres larges et condensés**, comme sur un panneau de départ.
- **Le calme autour.** Pas de cartes, pas de cadres, pas de dégradés, pas de lueurs.
- **L’Aventure garde ses illustrations**, chez elle seulement.

### Ce qui reste de l’identité actuelle, ce qui part

| On garde | On abandonne |
|---|---|
| Le logo et ses chevrons | Le noir obligatoire |
| La police Archivo, déjà hébergée dans `css/fonts/` | Une couleur vive par rubrique (cyan, citron, azur, mousse, corail, craie) |
| Les icônes de sport dessinées pour TITAN | Les paysages derrière les écrans de sport |
| Les cartes illustrées des quatre mondes et les portraits | Les petites étiquettes au-dessus des titres |
| Les écussons de grade, dans le Carnet et le Profil | Les bordures fines autour de chaque bloc |
| Le moment « Balise allumée » de l’application | Les anneaux, voiles noirs et compteurs animés |

## Couleurs

| Jeton | Clair | Nuit | Usage |
|---|---|---|---|
| `fond` | #FFFFFF | #16202B | Fond des écrans et des feuilles |
| `creux` | #F1F3F4 | #1F2B37 | Ce qui se touche ou se remplit |
| `creux-2` | #E6EAEC | #2B3947 | État pressé, piste d’une barre |
| `encre` | #17222D | #F3F6F8 | Texte principal, montagnes, éléments sélectionnés |
| `encre-2` | #556370 | #A9B6C2 | Texte secondaire |
| `trait` | #DCE2E6 | #2F3D4A | Ligne entre deux rangées |
| `trait-ctl` | #7B8894 | #7C8B99 | Contour d’un champ ou d’une case |
| `balise` | #FFC629 | #FFC629 | Action principale, semaine en cours, prochaine étape |
| `sur-balise` | #17222D | #17222D | Texte posé sur le jaune |
| `balise-doux` | #FFF0BF | #4A3F1C | Fond d’un élément lié à « maintenant » |
| `lien` | #0B63B8 | #8CC4FF | Lien et bouton texte |
| `ok` | #0B7A52 | #6FD6A8 | Confirmation |
| `erreur` | #C4321F | #FF9A8A | Erreur, suppression |
| `endurance` | #1F6FD6 | #5B9BF0 | Famille de sport : icône et graphique |
| `force` | #D6452B | #E5694C | idem |
| `technique` | #7A4FD0 | #A583EE | idem |
| `jeu` | #A87400 | #C29022 | idem |
| `mobilite` | #0E8F6B | #2FAE88 | idem |

**Contrastes calculés** : encre sur blanc 16,1 ; encre-2 sur blanc 6,2 et sur creux 5,5 ; encre sur jaune 10,3 ; lien 6,0 ; erreur 5,5 ; ok 5,4. En nuit : 15,2 ; 8,0 ; lien 9,0 ; erreur 8,0 ; ok 9,3. Contours de champs : 3,6 et 4,0.

**Règles**

- Le jaune ne sert jamais de texte sur blanc (contraste 1,6) ni de seule limite d’un élément.
- Un seul bouton jaune dans le contenu d’un écran, plus son rappel dans la crête, la semaine ou l’étape en cours. Le « + » de la barre d’onglets et « Nouvelle séance » de la colonne ne comptent pas : ils font partie de la navigation.
- Les cinq familles, dans l’ordre endurance, force, technique, jeu, mobilité, restent distinctes pour une personne daltonienne quand elles sont voisines. Le violet et le bleu sont proches : la couleur va donc toujours avec l’icône ou le nom. Trois familles au plus dans un même graphique.
- Vert et rouge ne qualifient jamais une performance.
- **Séance en direct** : toujours sombre (#101921), quel que soit le thème, pour la batterie et la lisibilité des grands chiffres.

**Thèmes.** Automatique selon l’appareil, avec un choix « Clair, Sombre, Automatique » dans Réglages, Apparence. Sur le Web : `color-scheme: light dark`, deux balises `theme-color`, aucun éclair blanc au chargement. Le natif passe de `userInterfaceStyle: "dark"` à `"automatic"`.

## Typographie

Archivo variable, une seule famille. La largeur et la graisse font la différence, pas une seconde police.

| Style | Taille / ligne | Graisse, largeur | Usage |
|---|---|---|---|
| Titre d’écran | 28 / 31 | 750, 104 % | Un par écran |
| Section | 20 / 24 | 700, 100 % | Titre de section, réponse d’un graphique |
| Ligne | 16 / 22 | 650 | Nom d’une rangée, libellé de bouton (700) |
| Texte | 16 / 23 | 400 | Phrase |
| Secondaire | 14 / 20 | 400 | Détail sous une ligne |
| Légende | 12 / 16 | 500 | Axe, onglet, jour |
| Chiffre moyen | 24 / 24 | 800, 82 % | Chiffre dans une grille |
| Grand chiffre | 40 / 40 | 800, 82 % | Mesure principale |
| Très grand chiffre | 64 / 64 | 800, 82 % | Accueil, direct, résultat |

Huit tailles en tout (12, 14, 16, 20, 24, 28, 40, 64), sept au plus sur un même écran. Seule exception : les libellés d’onglets iOS, à 11 pt comme le système. Pas de majuscules forcées, pas de mot isolé en couleur dans un titre. Les unités sont à 50 % de la taille du chiffre. Chiffres tabulaires dans les tableaux.

Le texte suit le réglage du téléphone jusqu’à la plus grande taille. Les très grands chiffres grandissent au plus de 30 %. Les rangées passent sur deux lignes au lieu de couper.

## Espace, formes, relief

- Marge d’écran 20 px (24 px à partir de 700 px). Grille de 4.
- 32 px entre deux sections, 12 px entre un titre et son contenu, rangées de 68 px (56 px dans un tableau).
- Rayons : 8 (petit contrôle), 12 (bouton, champ, onglet), 20 (bloc tactile), 24 (haut de feuille). Portraits et icônes de sport ronds.
- Aucune ombre, sauf la feuille au-dessus du voile et le segment actif.
- **Aucune carte dans une carte.** Une section est un titre et des rangées, posés sur le fond. Un bloc teinté signifie « ceci se touche » ou « ceci est la priorité ». Un écran n’a pas plus de deux blocs teintés.

## Composants

| Composant | Règle | Web | Natif |
|---|---|---|---|
| **Bouton principal** | 52 px, jaune, un par écran, verbe et objet (« Enregistrer la séance ») | `.bt.j` | `Button kind="primary"` |
| **Bouton second** | 52 px, creux, à côté ou sous le principal | `.bt.c` | `kind="secondary"` |
| **Bouton texte** | 44 px, bleu | `.bt.t` | `kind="text"` |
| **Bouton icône** | 44 px (48 dp Android), nom accessible obligatoire | `.ib` | `IconButton` |
| **Rangée** | Icône ou portrait, nom, détail, valeur ou chevron. Toute la rangée est tactile | `.lig` | `ListRow` |
| **Segments** | Deux ou trois vues d’un même sujet, jamais plus | `.seg` | `Segmented` |
| **Étiquette de filtre** | 40 px dessinés, zone de toucher de 44 px (48 dp Android), pleine quand elle est active, ouvre une feuille de choix | `.puce` | `Chip` |
| **Champ mesure** | Grand chiffre souligné, unité à droite, clavier numérique | `.champ` | `Field variant="measure"` |
| **Curseur de ressenti** | 1 à 10, valeur nommée : 1-2 très facile, 3-4 facile, 5-6 soutenu, 7-8 dur, 9-10 maximal | `.curseur` | `RpeSelector` refait |
| **Ligne de série** | Dernière fois, charge, répétitions, coche 44 px | `.serie` | `ExerciseEditor` refait |
| **Feuille** | Coins 24, poignée, titre à gauche, croix à droite ; hauteur du contenu, 92 % au plus | `<dialog>` | `Sheet` |
| **Semaine** | Sept ronds de 40 px, zone de toucher de 44 px (48 dp Android) : fait plein, prévu cerclé, aujourd’hui cerclé de jaune | `.jours` | `WeekStrip` |
| **Crête** | Voir plus bas | `crete()` | `Ridge` (react-native-svg) |
| **Barre d’avancement** | 8 px, encre ; jaune seulement pour l’étape en cours d’une mission | `.bar` | `Progress` |
| **Message court** | Une phrase, une action, 5 s, au-dessus de la barre | `.toast` | `Toast` |
| **Bandeau d’état** | Hors ligne ou erreur d’envoi, une ligne sous l’en-tête | `.bandeau` | `OfflineBanner` |
| **État vide** | Une image du futur (courbe grisée, sommet à venir), une phrase, un bouton | | `States` |
| **Squelette** | Formes du contenu, sans texte ; rien avant 300 ms | | `States` |

À retirer : volets `<details>` dans l’application, cartes à bordure, étiquettes au-dessus des titres, bannières « À savoir », badges répétés, champs `select` natifs pour choisir un sport ou une période.

### Feuilles et retour

- Web : `<dialog>` ouvert par `showModal()`. Dans Chrome sur Android, le geste retour ferme alors la boîte. Les autres navigateurs ne le font pas tous : une croix reste toujours visible et Échap ferme.
- Un écran complet (détail, saisie, réglages) ajoute une entrée d’historique ; le retour la dépile et rend la position de défilement.
- Une saisie commencée n’est jamais perdue : elle est gardée en brouillon, sans boîte de confirmation.
- Natif : feuilles de la pile native, demi-hauteur puis pleine hauteur, fermeture par glissement.

## Graphiques

Trois formes, pas une de plus :

| Question | Forme |
|---|---|
| Est-ce que je m’entraîne régulièrement ? | **Crête** : une montagne par semaine, hauteur = minutes, 12, 26 ou 52 semaines |
| Combien ? | **Barres** par semaine ou par mois, depuis zéro, repère pointillé de la moyenne |
| Est-ce que je vais plus vite, plus lourd ? | **Ligne** avec points, échelle affichée, dernier point étiqueté |

Chaque graphique a : une **phrase de réponse** en titre (« Tu cours plus : 18 km par semaine, contre 13 cet été »), la courbe, trois repères d’axe au plus, la valeur au toucher ou au survol, un tableau de valeurs accessible, un seul axe vertical. Hauteur 160 px sur téléphone, 220 px sur ordinateur. Couleur de la famille de sport ; encre quand tous les sports sont mêlés.

**Construction de la crête.** Une semaine = un triangle dont la base couvre 1,75 fois l’intervalle entre deux semaines : les montagnes se chevauchent. Un contour de 2 px couleur du fond les sépare. Hauteur = minutes ÷ (maximum affiché × 1,04). Une semaine de repos laisse un creux. La semaine en cours est dessinée en dernier, au premier plan. Elle est jaune. Aucun dégradé. Implémentation de référence : fonction `crete` de [maquettes/ecrans.js](maquettes/ecrans.js).

## Icônes

Icônes de sport existantes, trait de 1,8 à 24 px, dans un rond creux de 44 px, couleur de la famille. Une icône d’interface seulement si elle remplace un mot connu : plus, retour, fermer, partager, cloche, roue, calendrier, carte. Pas d’icône décorative devant un titre ou une phrase.

## Mouvement

- Réponse à un geste : 120 à 200 ms, sortie rapide.
- Changement d’écran : transition native. Sur le Web, fondu de 120 ms au plus.
- **Un seul moment mis en scène : la balise qui s’allume.** 1,2 s, une fois, interrompu d’un toucher, vibration légère sur mobile.
- La crête pousse une fois à la première ouverture du jour (400 ms).
- « Réduire les animations » du téléphone : tout devient un fondu ou rien.

## Écriture

1. Dire ce qui s’est passé, puis ce qu’on peut faire.
2. Une phrase, douze mots. Deux phrases au plus par bloc.
3. Tutoiement, verbes simples, pas d’exclamation en série.
4. Aucune règle de calcul dans un écran : elle est dans l’Aide.
5. Pas de jugement sur une séance plus lente. On montre le chiffre.
6. Une séance manquée ne produit aucun message.
7. On ne dit pas ce que TITAN ne fait pas.
8. Rien sur le serveur, la synchronisation ou la version quand tout va bien.
9. Deux informations au plus par ligne secondaire.

| Aujourd’hui | Demain |
|---|---|
| Encore 3 jours actifs pour tenir ta semaine | 2 jours sur 4 |
| Résultat : 0/5 faite, 1 non faite, 1 à trancher. Écarts : 1. | 2 séances faites sur 4 prévues |
| Historique trop court pour un constat | Encore une course pour tracer ta première courbe |
| Comparaison élargie : un critère n’a pas pu être vérifié | *(rien)* |
| +886 XP officiels | +886 XP |
| Le pourcentage suit l’objectif le moins avancé | Encore 1 jour de sport pour la balise 4 |
| Tout est réuni : la balise de ce chapitre est prête à être allumée | *(elle s’allume à la fin de la séance)* |
| Enregistre une séance. Une séance courte compte autant qu’une longue. | Commence par ta séance d’aujourd’hui |
| Exporter les 1 séances (CSV) | Exporter mes séances |

## Accessibilité

- WCAG 2.2 AA. Cibles : 44 px sur Web et iOS, 48 dp sur Android, sans exception pour les tableaux de saisie.
- Focus visible de 3 px, encre, décalé de 2 px.
- Rien n’est dit par la seule couleur.
- Titres hiérarchisés, un seul titre d’écran. Chaque graphique a un nom et un tableau.
- Glisser, tirer, appuyer longuement : toujours une solution par simple toucher.
- Agrandissement du texte à 200 % sur le Web, AX5 sur iOS, 200 % sur Android, en trois langues.
- Contrôles automatiques axe : zéro violation, plus une lecture VoiceOver et TalkBack des cinq écrans racines, de la saisie et du résultat.

## Adaptation par plateforme

| | Commun | Android | iOS | Web |
|---|---|---|---|---|
| Barre d’onglets | Entrées, icônes, ordre | Fond creux, pastille active, 12 sp | Translucide, 11 pt, bordure fine | Comme iOS, sans effet de verre |
| En-tête | Titre, cloche, portrait | Titre qui réduit au défilement | Grand titre natif | Titre fixe |
| Feuille | Contenu, ordre | Feuille modale Material | Demi puis pleine hauteur | `<dialog>`, fenêtre dès 700 px |
| Retour | Même destination | Geste prédictif | Glissé du bord gauche | Historique du navigateur |
| Choix de date | Même libellé | Sélecteur Material | Molette ou calendrier iOS | Champ date natif |
| Vibration | Coche, balise | `EFFECT_CLICK` | Impact léger, succès | Aucune |
| Partage | Même image | Feuille Android | Feuille iOS | Web Share, sinon téléchargement |
| Police système | Archivo | sp | Dynamic Type | rem |

## Jetons partagés

Une seule source : `design/jetons.json` (à créer), dont un script produit `css/titan/jetons.css` et `mobile/src/theme/tokens.ts`. Un test vérifie que les deux fichiers générés sont à jour et qu’aucune couleur, taille ou rayon n’est écrit en dur ailleurs.
