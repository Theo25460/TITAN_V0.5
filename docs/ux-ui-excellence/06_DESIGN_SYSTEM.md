# 06  /  Système de conception

Les bases existent dans [tokens.ts](../../mobile/src/theme/tokens.ts), [ascension.css](../../css/ascension.css) et [Card](../../mobile/src/components/Card.tsx). Les variantes plain et ruled permettent déjà d’effacer une surface. Le relevé lexical recense 245 usages de Card et 73 de Section, y compris les conditions et les variantes neutres. Ce chiffre ne mesure pas les cartes visibles simultanément. [Modules](annexes/modules.csv) · [Variables CSS](annexes/variables.csv).

## Contrat graphique à implémenter

| Rôle | Valeur proposée | Règle |
|---|---|---|
| Fond et niveau élevé | #090C10 et #131920 | Le premier est continu. Le second marque une sélection, une feuille ou un groupe autonome. |
| Texte principal et secondaire | #F1F3EF et #AEB7BD | Contrastes calculés sur fond nuit de 17,55 et 9,62. |
| Légende | #838E97 | 5,29 sur #131920. Écarter #525C66 pour tout texte utile sur nuit, rapport 2,88. |
| Progression et action de compte | #3DD9E8 avec encre #02181B | Rapport 10,69. Le blanc cassé sur ce cyan n’atteint que 1,53. |
| Démarrage sportif | #D7F25A avec encre #161C00 | 13,95. Un bouton prioritaire par contexte. |
| Record, aventure, erreur | #F4BB54, #7FE0B0, #F2665F | Toujours un nom, une valeur ou un pictogramme explicite en plus de la couleur. |
| Espaces | 4, 8, 12, 16, 20, 24, 32, 40, 56 | 16 aux bords compacts, 20 au-delà de 375, 24 entre groupes, 8 dans une paire valeur/unité. |
| Rayons | 0, 8, 12, 18 | Ligne, commande, surface indépendante, feuille. Forme ronde réservée au portrait et repère de sélection. |
| Typographie Archivo | titre mobile 28/32, bureau 40/44, section 20/26, corps 16/24, légende 13/18 | Valeurs en taille/interligne. Graisse 400, 600 ou 800. Chiffres tabulaires, figure 48–72 seulement pour une mesure principale. |

Rapports calculés par luminance relative sRGB des aplats opaques. Tester de nouveau les images, transparences et états pressés. Le blanc sur cyan est un couple à exclure du système, sans allégation qu’il apparaît sur tous les boutons actuels.

## Quand conserver une carte

| Contenu | Composant cible | Composition et états |
|---|---|---|
| Séance ou record dans une série | SessionRow ou ListRow | Une zone tactile, texte et date à gauche, valeur à droite. Partage dans le détail, pas de bouton imbriqué. |
| Choix exclusif | Segmented ou groupe radio | Sélection dite à voix haute, contraste et forme. À grande police utiliser des lignes empilées. |
| Vignette d’objet ou monde | Image légendée | Image comparable, nom et condition. Zone entière activable, aucun second cadre intérieur. |
| Confirmation sensible | Dialog | Objet, conséquence, annulation et verbe précis. Restaurer le focus, empêcher la double soumission. |
| Réglage court ou filtre | Sheet | Une seule feuille active. Titre, fermeture, contrôles et validation. Retour conserve les changements déjà appliqués selon contrat. |
| État de synchronisation | Ligne persistante | Local, attente, confirmé, refus ou vérification des gains. Ne jamais dépendre uniquement d’un toast. |

## Règles d’intégration

Sur le web, aligner les propriétés sémantiques sur les tokens mobiles avant de migrer les feuilles spécialisées. Ne pas modifier le fond de Card par défaut en une seule fois. Remplacer d’abord les répétitions sur Records, puis les collections et les offres. Sur chaque gabarit vérifier vide, rempli, attente, hors ligne, erreur, grande police et langue longue.

Objectifs internes de cible tactile de 48 dp Android, 44 pt iOS, 44 px web tactile et 56 pour l’effort. Marge d’au moins 8 entre commandes antagonistes. Focus clavier visible de 2 px avec retrait de 3. Corps ordinaire à contraste ≥ 4,5, éléments graphiques essentiels et grands titres ≥ 3. Le texte peut grandir sans couper les commandes.

---

[Sommaire](README.md) · [Registre des corrections](10_INVENTAIRE_DES_CORRECTIONS.md) · [Planches](captures/README.md) · [Recette](12_CRITERES_DE_VALIDATION.md)
