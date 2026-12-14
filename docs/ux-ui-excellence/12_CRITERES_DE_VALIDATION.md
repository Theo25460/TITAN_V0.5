# 12  /  Recette et critères de décision

**Principe de preuve** — Les 44 critères individuels figurent dans [le registre](10_INVENTAIRE_DES_CORRECTIONS.md). Pour chaque cas conserver identifiant, commit de build, environnement, taille, langue, profil, option active, étapes, résultat attendu et réel, capture avant/après, personne qui valide et statut. « Non testé » reste distinct de « réussi ».

## Contrôles effectués sur la base de départ

| Exécution locale | Résultat et réserve |
|---|---|
| Pages web | 63 × 4 tailles plus 20 variantes, 272 mesures. Un dépassement de document sur la matrice initiale. Confirmé à deux autres largeurs ciblées. |
| axe-core 4.14.1 | 106 passages sur 53 pages racine, règles wcag2a, wcag2aa, wcag21a et wcag21aa. Deux pages avec le même type de signal, huit éléments par largeur. Examiner les deux cas manuellement. |
| Interactions web du dépôt | 59/61 au premier lancement. Deux fichiers cherchaient une dépendance axe absente à la racine. Après installation de la version prévue 4.10.2, 5/5 dans les deux suites rejouées, soit 61 cas distincts réussis au cumul. |
| Captures de parcours | Six scénarios de capture issus de cinq jeux d’essai, dont session authentifiée synthétique, refus de réponse, variante B1, amis, Coach et LIVE. Il s’agit d’observations supplémentaires, hors décompte des 61 assertions. |
| Rendu Expo | 130 ouvertures de scénarios à deux tailles, dont gardes et erreurs de simulation. 13 scénarios GPS distincts, à 360 × 780. |
| Tests de composants mobiles | 143/143 dans 18 suites Jest. Des avertissements de rendu et de fermeture subsistent. Aucune garantie de rendu natif. |
| Garde SEO | 207 routes, zéro P0, zéro P1, 24 avertissements P2 de référence. [Détail](annexes/seo.md). |

## Matrice après refonte

| Cas | Procédure minimale | Résultat qui autorise la validation |
|---|---|---|
| R01 Découverte | Ouvrir à 320, 390, 768, 1280, 1440 et 1920, avec et sans bandeau. Choisir Vélo. | Aucun débordement du document, aucun CTA masqué, contexte conservé, FAQ et liens lisibles sans JS. |
| R02 Accessibilité | Zoom 200 %, navigation clavier seule, texte long allemand, contraste, mouvement réduit. | Aucun champ ni message tronqué. Focus visible et restauré. Aucune nouvelle violation axe. Vérification humaine du sens des libellés. |
| R03 Journal | 0, 1, 34 puis 400 entrées, sans résultat, archive seule, filtre sport, retour du détail. | Unité correcte, filtres et position conservés, accès direct à une première séance. |
| R04 Hors ligne | Soumettre 5 km en 30 min, couper la réponse, recharger, réessayer puis reconnecter. | Une seule séance et une seule attribution. Aucun mélange entre deux comptes ni XP prématuré. |
| R05 Navigation | Standard et B1. Lancer une invitation, un défi, un lien de séance et une ancienne ancre du profil. | Bonne destination ou état d’indisponibilité explicite. Aucun engagement automatique. |
| R06 Appareils | Android compact et S23. Petit et grand iPhone. Clavier ouvert, interruption, retour matériel, TalkBack et VoiceOver. | Toutes les commandes critiques atteignables. Relance sur la bonne activité. Aucune superposition inaccessible. |
| R07 Terrain | GPS à l’arrêt puis marche encadrée, faible signal, hors parcours, pause, verrouillage et reprise. | Contrôles stables, état réel lisible, pas de fin accidentelle. Bilan cohérent avec la trace de test. |
| R08 Droits | Changer de filtre Coach, révoquer un accès en cours, passer d’un compte à un autre. | Aucune action sur un autre sportif par défaut. Aucune donnée révoquée conservée à l’écran. |
| R09 Stores et annonces | Comptes de test uniquement, refus, gratuit, payant, place attribuée, restauration, absence de remplissage et expiration. | Prix et droits exacts, aucune impression interdite, aucune interruption pendant l’effort, aucun saut de cible. |
| R10 Rendu et performance | Même appareil, profil réseau et données. Cinq chargements à froid et cinq retours par écran prioritaire. | Aucune hausse médiane de plus de 10 % du temps d’accès à l’action. Contrôler aussi les pires cas et le poids des images. |
| R11 Compréhension | Cinq novices puis cinq sportifs réguliers, sans guidage. Demander la prochaine action, la source d’un record et l’état d’un envoi. | Objectif de 4 sur 5 par groupe et par tâche en moins de 10 s pour repérer la commande. Si un participant confond un envoi refusé avec un succès, reprendre le libellé. |

Ces seuils sont des cibles de projet. R06 à R11 demandent une validation ultérieure. Aucun test automatisé ne suffit à autoriser une sortie native ou à prouver un effet sur la fidélité.

---

[Sommaire](README.md) · [Registre des corrections](10_INVENTAIRE_DES_CORRECTIONS.md) · [Planches](captures/README.md) · [Recette](12_CRITERES_DE_VALIDATION.md)
