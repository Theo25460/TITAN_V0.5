# 11  /  Plan de refonte en cinq phases

Les phases indiquent l’ordre d’intégration. Les tests de non-régression commencent dès le premier lot. Les estimations des fiches sont des ordres de grandeur, indépendants d’un engagement de calendrier.

## 1. Corriger le bruit et les défauts immédiats

**P01, P06, A01, A02, M11.** Poser des règles de suppression simples sur le haut de page. Garder une mesure témoin et désaccentuer les répétitions. Corriger la recomposition du titre allemand et les noms accessibles. Établir les quatre états Garmin avant de modifier le bouton. Pour W07, spécifier et tester dès maintenant la désactivation d’actions hors filtre. La reconstruction du bureau attend la phase 4.

Sortie attendue — captures de référence conservées, aucune régression d’URL, huit commandes contrôlées par largeur et aucun débordement à 320. Les changements éditoriaux doivent pouvoir revenir en arrière indépendamment du prochain lot.

## 2. Reconstruire les composants transversaux

**D01, D02, P04, W06, M13, AN01, IO05.** Commencer par les rôles de couleurs et la ligne de liste. Produire ensuite un dictionnaire d’états partagé pour l’attente et les erreurs. Tester pied clavier, bannière et garde de route sur des scénarios isolés. Aucune généralisation d’un changement de Card avant validation de deux listes pilotes.

Sortie attendue — spécimens vide, chargé, refus, erreur et hors ligne. Le champ actif, la ligne lue et la sélection gardent leur position sous police agrandie ou échec d’une annonce.

## 3. Raccourcir la navigation et la saisie

**N01, P03, P05, P07, W02, W05, M02, M03, M05, AN02, IO04.** Commencer par le contrat des destinations et liens historiques. Réutiliser la variante existante en environnement de test. Séparer les entrées explicites rapides des choix nécessitant une feuille. Vérifier les retours système et conserver le mode historique tant que les variantes ne sont pas équivalentes. N01 ne retire le doublon Atelier qu’après livraison de W09.

Sortie attendue — budgets de la section 08 atteints sur les deux navigations pour les chemins inchangés, sur la cible pour les nouveaux. Aucune séance dupliquée, aucun brouillon perdu, aucune autorisation surprise.

## 4. Reconstruire les écrans principaux

| Ordre | Lot et fiches | Prérequis | Condition de sortie |
|---|---|---|---|
| 4a | Coach W07, QG W01 et M01 | Sélection sûre, N01 et D01 | Nom et périmètre des actions sans ambiguïté. Action et semaine simultanément visibles. |
| 4b | Journal W03, analyses W04, plan W08 et records M07 | W02 et D02 | Retour à la bonne ligne, périodes cohérentes, vide explicite. |
| 4c | Bilan M04, monde M09 et cercle W10 | W06, M03 et N01 | Une conséquence expliquée, aucun déblocage avant confirmation. |
| 4d | Profil W09 et Atelier M08 | Routes préservées, D01 | Essai visuel sans débit et un accès principal. |
| 4e | Récit P02, aide P08 et offres AN03, IO01 | P01, P03, P04 et P05 | Un exemple de bout en bout, comparaison honnête, récupération d’achat testée. |

## 5. Finaliser l’identité, l’accessibilité et la rétention

**M06, M10, M12, IO02, IO03.** Valider les feuilles GPS avant de les changer. Régler la réduction du mouvement et les retours tactiles. Rejouer le parcours avec VoiceOver et TalkBack. Mesurer la publicité à cadence constante. Mener les essais de compréhension avec sportifs puis coachs.

Sortie attendue — tests sur appareils documentés, comparatifs de chaque état et analyse des indicateurs de 09. Aucun changement de canal de vente ou de cadence déduit de cet audit.

## Retour arrière

Isoler navigation, rendu du Journal, présentation du bilan et pages publiques dans des lots séparés. Si un lien profond casse, rétablir le composant de navigation antérieur en préservant les anciennes clés. Si une sélection ou un reçu devient ambigu, suspendre le lot concerné. Aucun retour visuel ne doit supprimer une séance locale, restaurer des droits révoqués ou changer un solde.

---

[Sommaire](README.md) · [Registre des corrections](10_INVENTAIRE_DES_CORRECTIONS.md) · [Planches](captures/README.md) · [Recette](12_CRITERES_DE_VALIDATION.md)
