# B1 — Passe 3 : critique indépendante et itération

**Méthode**
- **Relecteur.** Un sous-agent distinct (`impeccable-finish-reviewer`), sans accès à mes conclusions. Il a reçu le contrat (DESIGN.md, PRODUCT.md, vocabulaire), les exigences du propriétaire, les 121 captures et la baseline A3.
- **Couverture.** Il a ouvert environ 46 captures et listé celles qu'il n'a pas vues.
- **Verdict** : `fix`, 8 corrections matérielles et 10 de finition.
- **Itération.** Je les ai appliquées, puis j'ai recapturé l'ensemble.
- **Statut.** Ce que le relecteur et moi validons reste une validation d'agent, **pas une validation utilisateur**.

## Contrôles automatiques, avant / après

| Contrôle (`tools/capture.mjs`) | 1re série | Avant critique | Après itération |
|---|---|---|---|
| Erreurs JavaScript | 0 | 0 | 0 |
| Cibles < 44 px (téléphone) | nombreuses vues (36–40 px) | 0 | 0 |
| Contraste < AA (couleurs rendues) | 1 (4,50:1) | 0 | 0 |
| Débordement horizontal | 3 | 1 (contre-exemple) | 1 (contre-exemple, voulu) |
| Troncature (contrôle ajouté après la critique) | — | non mesurée | 1 (contre-exemple : « Communauté » à 6 onglets, 360 px, voulu) |
| Chevauchement (contrôle ajouté après la critique) | — | non mesuré | 0 |

Le relecteur a montré que le banc de contrôle était **aveugle à la troncature par ellipse et aux chevauchements**. Il déclarait propre `android-320-qg`, où « QG » chevauchait la salutation et où « Profil » était rogné. Ces deux contrôles ont été ajoutés.

Les captures « avant » ont été remplacées à chaque passage ; les constats ci-dessous sont ceux du relecteur.

## Corrections matérielles

| # | Gravité | Constat du relecteur (captures) | Correction appliquée | Preuve après |
|---|---|---|---|---|
| 1 | P0 | À 320 px, « QG » chevauche « Bonsoir, Camille », le libellé « Profil » est rogné sur la peinture, et l'onglet affiche « Communa… ». | Sur la peinture, le titre devient invisible (`sr`) et la salutation sert de titre. Avatar seul, cible de 44 px sur voile sombre, masqué sur Profil. Sur téléphone, la peinture réserve la hauteur de la barre (pas de superposition). À 340 px et moins, les libellés d'onglet passent en chasse 62,5 % à 11,5 px. Ajout des contrôles de troncature et de chevauchement. | `android-320-qg` · `report.json` |
| 2 | P0 | Faux contenu : un compte neuf affiche « 2 380 crédits » (QG, rail) ; le cap « première séance » est posé sur un compte de niveau 7. | `B1.me()` donne un profil par compte (neuf et découverte : niveau 1, Éclaireur, 0 crédit). Le cap est posé sur le QG d'un compte neuf. **Découvert en plus** : le prototype inventait un chapitre 4 (« la passerelle des cascades »). Les chapitres viennent maintenant du catalogue réel `js/renaissance-catalog.js` (« Le refuge des cèdres »). | `etat-qg-neuf`, `android-412-cap`, `android-412-monde` |
| 3 | P0 | En LIVE, signal perdu ou faible : distance et allure restent blanches, comme si elles étaient mesurées. | Distance figée en gris avec la mention « figée ». Allure « — ». Pastille GPS cerclée en rouge (perdu) ou orange (faible). État « ● Sans position ». Le temps continue. | `etat-live-perdu`, `etat-live-faible` |
| 4 | P1 | Des étiquettes « drapeau buddy / friendlinks » sont posées dans l'interface. | Supprimées de l'interface. La liste des drapeaux reste dans `B1_DESIGN_NAVIGATION.md` § 3 et § 9. | `android-412-communaute` |
| 5 | P1 | Couleur d'espace absente hors QG, Séance et Aventure. Pastille d'onglet toujours cyan. | Champ d'en-tête de l'espace sur Journal et Progrès (azur), Communauté (corail, avec le cercle d'amis), Profil et Atelier (craie), Coach (corail). Chaque onglet porte son espace ; le rail Web aussi. | `android-412-{journal,progres,communaute,profil,boutique}`, `desktop-1440-*` |
| 6 | P1 | LIVE : mesures secondaires petites, bande vide ; les bandeaux insèrent des lignes et font sauter le chrono ; sélecteur de vue hors de portée du pouce. | Mesures secondaires à 62 px en gras 700. **Emplacement d'état unique de 52 px**, qui reprend les libellés exacts du produit sur 2 lignes au plus : rien ne bouge. Sélecteur Compteur / Carte / Mixte placé au-dessus de Terminer / Pause. | `android-*-live`, `etat-live-*` |
| 7 | P1 | Fin de sortie : pas d'action d'enregistrement dans la première vue, barre d'onglets présente. Avant départ : trace dessinée alors qu'aucun parcours n'est choisi. | Fin immersive, sans onglets, avec la barre fixe « Enregistrer la séance » ; « Abandonner » passe en lien. Avant départ : position et cercle de précision seulement. | `android-412-fin`, `android-412-gps-pre` |
| 8 | P1 | L'ambre (réservé aux records) sert aux alertes. Panneau « Offre terminée » cerclé, avec deux boutons de même poids. | « À décider » en texte corail. Alertes en orange `--warn` avec une icône. Panneaux d'expiration sur `bg-2`, sans contour, avec un seul bouton principal (« Revenir à mon sport » / « Voir mes suivis ») et « Reprendre une offre » en lien. **Reste à trancher en B2** : `--warn` (#F0A24A) et `--am` (#F4BB54) sont proches. L'icône les distingue, la teinte à peine. | `etat-coach-*`, `etat-profil-expire`, `etat-journal-doublon` |

## Corrections de finition

| # | Constat | Suite |
|---|---|---|
| 9 | En mode Coach, aucun onglet n'est marqué courant. | **Non corrigé.** Le commutateur « Mon sport » en surbrillance corail indique le mode. Barre propre au coach ou onglet courant : arbitrage B2. |
| 10 | Atelier : carte dans une carte, portraits dans des anneaux, filtres empilés. | Objets posés sur plaque d'acier (`.plate`, reprise de `.sig-plate` du produit), fond intérieur retiré. Deux niveaux de filtres gardés (onglets + Tout / Acquis / À débloquer), comme dans le produit. |
| 11 | « Autre sport » passe seul à la ligne. | Devient un lien d'encre sous l'action. |
| 12 | Progrès : pastilles sur deux lignes. | Rangée défilante. |
| 13 | Monde : chapitres sans nom, phrase de remplissage, titre en double. | Noms, titres à gagner et jours actifs du catalogue réel. Légende « 9 balises · le gardien au bout ». |
| 14 | Guillemets orphelins en fin de ligne. | Espace fine insécable (U+202F) à l'intérieur des guillemets. |
| 15 | Retour après séance : éclair lime à côté de l'XP cyan ; pas de barre qui grimpe. | Éclair cyan. Barre de niveau avant → après (1 850 → 2 162). |
| 16 | Libellé « Profil » peu contrasté sur la peinture ; avatar présent sur la page Profil. | Avatar seul, avec voile ; masqué sur Profil. |
| 17 | Tablette : « Toutes les… » tronqué ; ordre du QG différent du téléphone. | « Fonctions » sur le rail. Le QG large garde l'ordre pas → action → semaine. |
| 18 | Feuille du sport : icône de lieu sans libellé. | Bouton « ★ Épingler ». |

**Non repris :**
- les courbes de niveau (« relief ») ;
- l'animation de la barre « moment après séance » ;
- la piste de balises peinte sur l'image (Web actuel).

Ces éléments relèvent de la finition de B2, sur le code réel.

## Ce que le relecteur demande de garder

- QG qui commence par le sport : pas avec source et fraîcheur, puis une seule action.
- Champ lime de Séance.
- Feuille du sport adaptée (chrono sans GPS pour le yoga).
- Retour après absence sans culpabilité.
- Détail honnête du temps.
- LIVE sans couleur d'espace, avec un chrono énorme.
- Communauté au premier rang, avec « À traiter ».
- Grille des quatre mondes.
- Rail coloré par espace.

## Avis A / B du relecteur

Il recommande **A**, sous réserve des corrections 1, 5 et 12, qui sont appliquées. Seule A met Communauté et Aventure au premier rang. En B, l'Aventure devient une sous-page du QG : l'onglet QG reste actif quand on est dans l'Aventure, et l'on perd le repère.
