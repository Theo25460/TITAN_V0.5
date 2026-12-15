# TITAN Ascent · Refonte Web

Base main cf2710b1db9914c08e38b008db5ebfe2f0a9c420. Référence [audit et annexes](https://github.com/Theo25460/TITAN_V0.5/tree/audit/ux-ui-excellence/docs/ux-ui-excellence). Branche isolée, sans livraison en production.

## Reprise du 15 décembre

[Résultats et captures du 15](reprise-15/README.md) · [216 comparaisons](reprise-15/largeurs.csv) · [31 parcours sur trois moteurs](reprise-15/moteurs.csv). Les mesures du 14 restent accessibles pour comparer la branche avec main.

## État de la branche

Les six lots ont des modifications dans le produit ou des preuves de recette. **La validation finale reste partielle.** 82/100 pour le site et 79/100 pour le Web connecté en autoévaluation provisoire. Les critères non démontrés restent ouverts.

- [Registre des 22 fiches de l’audit et des 17 corrections supplémentaires](REGISTRE.md)
- [Recette, notation par axe, limites et reproduction des tests](VALIDATION.md)
- [Toutes les captures](captures/) · [712 comparaisons de largeur](largeurs.csv) · [573 intitulés de tests navigateur](parcours.csv) · [Temps et images transférées](performance.csv)
- [SEO avant](seo-avant.md) · [SEO après](seo-apres.md) · [Destinations et données structurées](seo.csv)

### Comparaisons à ouvrir

| Parcours | Vues |
|---|---|
| Découvrir | [Accueil](captures/index.jpg) · [Essai](captures/trial.jpg) · [Fonctionnalités](captures/fonctionnalites.jpg) · [Offres](captures/titan-plus.jpg) |
| Commencer | [QG](captures/aujourdhui.jpg) · [Journal vide](captures/empty.jpg) · [Course](captures/course.jpg) · [Séance confirmée](captures/saved.jpg) |
| Comprendre | [Journal et détail](captures/detail.jpg) · [Semaine](captures/stats.jpg) · [Records](captures/records.jpg) · [Plan](captures/prevoir.jpg) |
| Explorer | [Aventure](captures/adventure.jpg) · [Quêtes](captures/quests.jpg) · [Carrière](captures/carriere.jpg) · [Profil](captures/profile.jpg) · [Atelier](captures/boutique.jpg) |
| Retrouver | [Communauté](captures/social.jpg) · [Filtre Coach](captures/filtre.jpg) · [Fonctions](captures/fonctions.jpg) · [Paramètres](captures/settings.jpg) |

En règle générale, main est en haut et la branche en bas, avec ordinateur à gauche et téléphone à droite. Sur les planches regroupant plusieurs pages, lire chaque ligne de gauche à droite. Les planches des raccourcis et tendances illustrent la nouvelle interaction.

## Ordre et périmètre

1. WEB-01 · Fondations, gabarits de titre, tailles de lecture, focus et dates. D01, P06, A01, A02.
2. WEB-02 · Entrée publique, démonstration, offres, catalogue, accès et assistance. P01 à P08.
3. WEB-03 · Navigation, priorité du jour et monde du QG. N01, W01.
4. WEB-04 · Du choix du sport au bilan et au Journal, plan et statistiques. W02 à W06, W08.
5. WEB-05 · Aventure, communauté, identité et suivi Coach. W07, W09, W10.
6. WEB-06 · Comparaisons des rendus, essais, garde SEO et limites. Aucun score déduit du nombre de tests.

Le registre distingue les modifications de leur validation. L’application Web utilise des profils synthétiques et des réponses interceptées. Les chantiers natifs restent hors périmètre.

## Direction

Les paysages donnent leur contexte aux performances et aux mondes. Le titre d’une page de travail occupe moins de place que sa première action. Les courbes de niveau servent de transition entre le fond nuit et la couleur locale. Les chiffres utilisent les variantes tabulaires d’Archivo. Le citron appelle à l’effort, le cyan indique la progression, l’ambre signale le record. Les listes se lisent par leurs alignements. Le fond surélevé sert aux choix et aux éléments autonomes.


## Avancement par lot

| Lot | État au 15 décembre 2026 | Reste à vérifier |
|---|---|---|
| WEB-01 | En-têtes corrigés sous Firefox | Zoom natif et commandes vocales |
| WEB-02 | Accueil, essai, catalogue et offres repris | Lisibilité des guides secondaires, contenus des autres langues et impacts SEO |
| WEB-03 | Navigation et QG intégrés, onglets testés à 320 px | Reprises multi-appareils et cas conditionnels |
| WEB-04 | Analyses à la demande et bilans synthétiques | Longueur des statistiques et comportements sur appareils réels |
| WEB-05 | Univers, identité, communauté et Coach repris à des degrés différents | Suite de la personnalisation et du suivi Coach, droits en recette |
| WEB-06 | Mesures et corrections itératives réalisées, validation ouverte | Appareils physiques, services réels isolés et panel de l’audit |

Les changements du code livré restent dans le Web et ses générateurs. Les tests utilisent les outils communs du dépôt en lecture seule. Pas de modification des clients natifs, des migrations, des modèles de données ou du moteur de calcul. La branche ne doit pas être fusionnée ou déployée sans autorisation.
