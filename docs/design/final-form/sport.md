# Sport : enregistrement, analyse, GPS et appareils

Essais sur le code intégré avec un serveur simulé, à 390 px, plus trois écrans d'ordinateur. Séances saisies : les six familles demandées et d'autres cas (ski, triathlon, rameur, gainage). Puis un historique fictif de 12 semaines où tout progresse. Captures : `ffa/sport/cap/`. Tableau des 260 sports : `ffa/out/sport-familles.md`.

## 1. Notes

**Enregistrement sportif : 13/20**
- Vu : chaque famille a son formulaire. Allure aux 100 m en direct pour la nage, tableau de séries avec « Dernière fois », compteurs de cotations, Victoire ou Défaite au tennis.
- Vu : les mesures propres au sport disparaissent du résultat. Un tennis gagné 2 sets à 1 affiche « 1 h 15 ».
- Vu : des champs « Elite: qualite percue » apparaissent sur un compte gratuit.
- Pour 18 : un résultat qui parle du sport pratiqué, des champs propres, N2 livrée.

**Analyse des performances : 11/20**
- Vu : vélo, trail et nage ont une vraie réponse : « Et plus vite : 24,9 km/h, contre 23,4 avant », sur les « sorties de 40 km ».
- Vu : tennis, golf et tir à l'arc répondent « Toujours 1 h 15 par semaine », alors que le tennis passe de six défaites à six victoires et le golf de 104 à 93 coups.
- Script : 186 sports sur 260 n'ont qu'un record, « Plus longue durée ».
- Pour 18 : une mesure de progrès par famille, puis le laboratoire N7.

**GPS et appareils connectés : 11/20**
- Vu : un GPX de type Garmin remplit sport, 10 km, 55 min, 116 m D+, cardio 148 et cadence 170. Très bon.
- Lu : FIT et TCX sont lus. « Compléter la séance existante » existe, mais sa partie serveur attend une migration.
- Rapports existants : aucune liaison Garmin réelle, déclaration Santé Connect en attente.
- Pour 18 : des fichiers de vraies montres, une liaison prouvée de bout en bout, un essai GPS dehors.

## 2. Défauts, du plus au moins grave

**1. Le progrès est invisible dans 186 sports.** Six victoires au tennis, onze coups de moins au golf : la page Records n'affiche que la plus longue durée.
- Preuve : `rec-tennis.png`, `rec-golf.png`, `stats-tennis.png`, script `scan.mjs`.
- Code : `js/sport-insights.js` (`records`), `js/core/reponses.js`.
- Correction : amélioration A. Effort M.

**2. Ce que je viens de saisir disparaît du résultat.** Sets, victoire, postures, puissance, 6 200 m descendus à ski : rien. La fiche du journal les montre.
- Preuve : `tennis-victoire.png`, `ski.png`, contre `fiche-tennis.png`.
- Code : `js/app/moment.js:36-60` ignore presque tous les `extras`.
- Correction : réutiliser `mesures()` de `js/app/fiche.js`, trois mesures au plus. Effort S.

**3. Un objectif de natation en distance reste à zéro.** « Nager 20 km » affiche « 0 km, encore 20 » après douze séances de 1 500 m, soit 18 km.
- Preuve : `objectifs.png`.
- Code : `js/sport-insights.js:373-382`, `js/core/progress.js:230` : seuls les km comptent, y compris dans la branche N2.
- Correction : convertir les mètres de nage partout. Effort S.

**4. Des champs « Elite: » chez tout le monde.** Trois au moins par sport, sans accents, dans les 260 sports.
- Preuve : `autre-swimming.png`.
- Code : `js/titan_features.js:654-672` ; `duContrat` dans `js/app/seance-vues.js:30` ne filtre pas `eliteOnly`, alors que `corriger-seance.js` le fait.
- Correction : une ligne de filtre. Effort S.

**5. Pas de record de temps là où on l'attend.** Le vélo reçoit des temps sur 5 et 21,1 km, jamais sur 40 ou 100. La nage n'en a aucun. Aucun record de D+ en trail.
- Preuve : 1 500 m de 33 à 27 min 30, « premier » record seulement (`rec-swimming.png`, `rec-trail.png`).
- Code : `js/sport-insights.js:268`.
- Correction : distances par famille, et D+ maximal. Effort S.

**6. Le rameur ne connaît pas les mètres.** Sport mis en avant dans la liste, il n'accepte que durée, cadence, puissance, cardio et intervalles.
- Preuve : saisie de 8 min, résultat « 8 min ».
- Code : `js/core/sports-catalog.js`, `js/core/sport-contracts.js`.
- Correction : `distance_m` facultatif, temps aux 500 m calculé. Effort M, car le serveur valide les champs.

**7. Course à pied : pas de dénivelé à la main.** L'import GPX le garde.
- Code : `js/core/sports.js:252` (`hasElevation`).
- Correction : l'ajouter dans « Autre » pour la course. Effort S.

**8. Un triathlon incohérent passe.** Total 51,5 km avec des parties qui font 31,5 km : aucun avertissement, puis « 19,3 km/h ».
- Preuve : `tri.png`.
- Correction : proposer la somme des parties et retirer la vitesse globale. Les parties arrivent avec N2. Effort S.

**9. Des champs hors sujet.** « Portes franchies » en canyoning, bassin 25 m coché en eau libre, vélo proposé en aquathlon, « 3 saut » au parachutisme, distance en double pour la marche du fermier.
- Preuve : `eau-libre.png`, `para.png`, annexe.
- Code : `js/core/sport-contracts.js` ; bassin par défaut dans `js/app/seance.js:97`.
- Effort S.

**10. « Analyse par discipline » compte sans expliquer.** « Mesuré 0 fois sur 11 », « Rien à comparer sur cette période ». Le code calcule critères et limites (`js/core/discipline-analysis.js`), que je n'ai pas retrouvés à l'écran.
- Correction : une phrase par groupe disant ce qui manque : « Il faut deux séances de même distance ». Effort S.

Déjà corrigé dans la branche N2, non fusionnée : une planche de 3 × 60 s sans durée est refusée (`gainage-tenue.png`). Déjà prévu chez Astra : nager sans connaître la distance.

**Seuils et limites.** Le code est prudent : trois séances minimum, médiane, distances voisines. L'écran dit « sorties de 40 km », mais ni le nombre de séances comparées ni ce qui manque sans réponse.

## 3. Améliorations nouvelles

**A. Le repère de chaque sport.** Question : « Est-ce que je progresse dans mon sport ? »
- Fonctionnement : une table indique pour chaque famille la mesure principale, son sens et ses conditions de comparaison. Golf : coups sur 18 trous, moins est mieux. Tennis : premières balles réussies. Tir à l'arc : moyenne par flèche, même distance et même arc. Gainage : plus longue tenue.
- Elle nourrit résultat, records et statistiques.
- Exclus : parachutisme, plongée, apnée.
- Réutilise : champs déjà saisis, `reponses.js`, annexe.
- Effort M. Risque : comparer des séances différentes. Sinon, on se tait.

**B. Le carnet de matchs, gratuit.** Question : « Où en suis-je cette saison ? »
- Fonctionnement : un seul champ Résultat (gagné, nul, perdu) pour raquettes, équipes et combat. Il est déduit des sets ou du score s'ils sont saisis. Progrès affiche « 6 gagnés, 4 perdus », les cinq derniers et le score moyen.
- Aucun nom d'adversaire : donnée d'un tiers.
- Réutilise : `match_result`, `score_for`, `sets_won`, `wins`.
- Effort M. Risque : confondre match et entraînement, d'où une séance sans résultat jamais comptée.

**C. La distance refaite.** Question : « Ai-je déjà fait ce parcours aussi vite ? »
- Fonctionnement : si trois séances du même sport tiennent à 2 % près, cette distance devient un repère personnel : « Tes 38 km : 1 h 29, avant 1 h 34 ». À dénivelé proche.
- Réutilise : `js/core/progression.js`. N7 cherche plutôt les meilleurs passages des traces.
- Effort S.

**D. Un banc de fichiers de vraies montres.** Question : « Mon fichier va-t-il marcher ? »
- Fonctionnement : le propriétaire exporte cinq à dix de ses propres fichiers, départ et arrivée coupés. Un test compare distance, durée, D+ et cardio aux valeurs affichées par la montre.
- Réutilise : `js/core/activity-file.js`.
- Effort S. Risque : position personnelle, aucun fichier brut dans le dépôt.

## 5. Ce que je n'ai pas pu vérifier

- Un vrai téléphone, une vraie montre (mon GPX était fabriqué), un GPS dehors, un capteur Bluetooth.
- Les liaisons Garmin et Santé Connect réelles.
- L'application mobile : code lu en partie, non jouée.
- Le calcul des objectifs et la validation des champs par le vrai serveur.
- Le mode En direct des six familles.
- L'intérêt des mesures proposées : mon jugement, à faire relire par des pratiquants.
