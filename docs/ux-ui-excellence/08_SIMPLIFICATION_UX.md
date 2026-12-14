# 08  /  Navigation et simplification des parcours

## Décision de navigation

S’appuyer sur la variante existante screens.nav_b1. [Tabs](../../mobile/src/navigation/Tabs.tsx) et [TabTop](../../mobile/src/navigation/TabTop.tsx) savent déjà afficher Journal et Communauté, avec Progrès et Profil en retrait. Garder cinq entrées mobiles. Maintenir les anciennes routes, y compris les écrans de pile Journal et Community appelés par les liens profonds. Le changement de barre ne doit pas créer un doublon de pile au retour. Aucune option n’a été activée pour un compte réel.

| Destination | Vue initiale | Niveau suivant | Accès secondaire |
|---|---|---|---|
| Accueil | Reprise ou action du jour et semaine | Détail du jour | Pas, trois favoris au plus, toutes les fonctions |
| Journal | Chronologie, recherche si données | Progrès, calendrier, détail | Records, objectifs, carrière, rapports et vues enregistrées |
| Séance | Démarrer ou saisir | Sport, GPS, chrono, import ou LIVE disponible | Parcours, routines, planification et séance structurée |
| Aventure | Condition du chapitre actif | Monde, chemin, quêtes | Gardiens, grades, sentiers et chroniques |
| Communauté | Invitation ciblée ou dernier onglet | Amis, défis, groupe, fil | Classements, binôme, coaching et gestion des demandes |
| Portrait dans l’en-tête | Profil puis Mon Atelier | Carte, collection et sources | Compte, confidentialité, abonnement, aide et suppression |

## Budget d’interactions

Un appui ou un clic compte pour une activation. Le défilement, la saisie et les autorisations sont signalés séparément. Les nombres cibles sont des critères de recette, pas des relevés d’usage. « Déduit » indique un chemin lu dans les liens ou les composants.

| Départ → résultat | Aujourd’hui sur le scénario étudié | Cible |
|---|---|---|
| Accueil public → proposition Vélo contextualisée | 3 clics reproduits, exemple, Vélo, lien de suite, avec défilement | ≤ 3, résultat visible après le choix |
| QG → Journal | Standard via barre Progrès puis Journal, 2 déduits. Variante 1. | 1 par la barre |
| QG → formulaire course récente | 2 appuis reproduits dans l’aperçu standard | ≤ 2 pour un favori explicite |
| QG → préparation GPS | Via Séance puis raccourci sous la ligne de flottaison à 360. L’autre chemin passe par le formulaire. | ≤ 2 sans défilement avec sport compatible récent. Départ volontaire ensuite. |
| Journal vide → première saisie | À 390 le bouton est à 574 px, puis il reste le choix du sport | Bouton avant 350 px, formulaire en ≤ 2 activations avec favori |
| Compteur → pause | 1 via la commande secondaire, déduit | 1, cible principale stable |
| Compteur → terminer | Commande puis confirmation dans le code | 2, conserver la possibilité d’annuler |
| Profil → cadre | Boutons Personnaliser et Atelier sur le web connecté | 1 vers Mon Atelier, 1 pour l’essai. Acquisition séparée. |
| Invitation → décision | Objet du lien dépendant du type | 1 décision après lecture de l’identité et de la portée, rien d’automatique |
| Coach → changer de sportif | Filtrer puis sélectionner. Ancien détail conservé. | Filtrer puis sélectionner, pas d’action ambiguë entre les deux |

## Cas limites à ne pas perdre

Le compte local garde son historique lorsque le sportif choisit plus tard de le rattacher. Un accès invité n’affiche pas de faux accès aux amis. Lors d’un changement de compte, purger la sélection Coach et recalculer la navigation. Les entrées non disponibles restent absentes des résultats de recherche. Après refus d’une proposition post-séance, mémoriser le choix au bon compte. Un lien expiré ouvre une explication et une sortie. Un achat ou une autorisation ne doit jamais être la seule sortie d’un écran.

[Inventaire par tâche](annexes/taches.md) · [Transitions littérales](annexes/transitions.csv) · [Routage Netlify](annexes/routage.csv).

---

[Sommaire](README.md) · [Registre des corrections](10_INVENTAIRE_DES_CORRECTIONS.md) · [Planches](captures/README.md) · [Recette](12_CRITERES_DE_VALIDATION.md)
