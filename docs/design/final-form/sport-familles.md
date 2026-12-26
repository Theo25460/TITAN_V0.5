# Annexe : le catalogue par famille de saisie

Méthode. Les 260 sports ont été chargés dans la vraie page (js/core/sports-catalog.js, sports.js, sport-contracts.js, plus js/titan_features.js). Pour chacun, deux séances fictives ont été construites, la seconde meilleure que la première sur ses champs numériques, puis les records ont été calculés avec les fonctions du site. « Champs » compte les mesures facultatives proposées, sans les champs « Elite ». Les colonnes « manque », « inutile » et « record à créer » sont un jugement d'usage, à relire par un pratiquant.

## Bilan chiffré par formulaire

| Formulaire | Sports | Ne connaissent que « plus longue durée » | Progrès simulé reconnu comme record | Champs « Elite » affichés |
|---|---|---|---|---|
| Durée | 186 | 186 | 0 | 186 |
| Distance | 50 | 0 | 0 | 50 |
| Nage | 4 | 0 | 0 | 4 |
| Mouvements | 8 | 0 | 8 | 8 |
| Exercices | 7 | 0 | 7 | 7 |
| Escalade | 5 | 0 | 5 | 5 |

Lecture. Dans l'essai, la distance ne progresse pas : 20 km en 60 puis 59 minutes, et 1 500 m plus vite. Aucun record n'en sort, car seuls 1, 5, 10, 21,1 et 42,2 km ont un temps de référence, et la nage n'en a aucun. Pour le poids du corps, ce sont les tractions qui donnent le record : la planche, plus longue elle aussi, n'en donne pas.

## Tableau par famille

| Famille (nombre) | Formulaire | Champs | Mesures manquantes | Champs inutiles ou mal placés | Unités | Records aujourd'hui | Record à créer |
|---|---|---|---|---|---|---|---|
| Vélo dehors (8) | Distance | 7 à 9 | Rien d'essentiel | Listes inégales : puissance normalisée et sprints sur 3 sports seulement | Justes | distance, durée, temps sur 1, 5, 10, 21,1 et 42,2 km | D+ max ; temps sur 20, 40, 100 km ou toute distance refaite |
| Vélo en salle (2) | Distance, Durée | 7 | Spinning : pas de distance | Kilomètres demandés en premier pour le vélo d'intérieur | Justes | distance, durée, temps sur 1, 5, 10, 21,1 et 42,2 km | Puissance moyenne à durée proche |
| Vélo de piste et BMX racing (2) | Durée | 7 | Distance de l'épreuve (piste) | — | bmx_racing : rpm au lieu de tr/min | durée | Meilleur tour, meilleure manche |
| Course et marche à plat (5) | Distance | 5 à 7 | Dénivelé (course) ; inclinaison (tapis) | « Surface » sur le tapis | Justes | distance, durée, temps sur 1, 5, 10, 21,1 et 42,2 km | Temps sur 3 km et sur toute distance refaite |
| Trail, randonnée, montagne (7) | Distance, Durée | 6 à 7 | Alpinisme : dénivelé monté (seuls la descente et le sommet se saisissent) | — | fell_running : ppm au lieu de pas/min | distance, durée, temps sur 1, 5, 10, 21,1 et 42,2 km | D+ max, altitude max ; alpinisme n'a que la durée |
| Orientation (3) | Distance | 5 à 8 | — | — | orienteering : ppm | distance, durée, temps sur 1, 5, 10, 21,1 et 42,2 km | Taux de balises au même format |
| Athlétisme, sprint, haies (4) | Durée | 5 à 7 | — | Cardio moyen peu utile pour un saut ou un lancer | athlétisme : ppm | durée | Meilleur temps ou meilleure marque par épreuve (best_time_s, best_distance_m sont saisis) |
| Natation en bassin (3) | Nage | 5 à 6 | Séance sans distance refusée (déjà prévu, proposition 05 d'Astra) ; repos total | — | Justes | distance, durée | Temps sur 100, 200, 400, 1 500 m par bassin |
| Eau libre (1) | Nage | 5 | Température, courant | Bassin 25 m coché d'office ; SWOLF | « 25 m » enregistré à tort si on ne corrige pas | distance, durée | Plus longue traversée existe ; temps sur distance refaite |
| Natation artistique, aquagym, plongeon (3) | Durée | 4 à 5 | — | — | Justes | durée | Note moyenne (plongeon) à hauteur égale |
| Plongée, apnée, palmes-masque-tuba (3) | Durée | 5 à 6 | — | — | Justes | durée | Aucun, volontairement (sécurité) |
| Musculation (7) | Exercices | 4 à 5 | — | — | Justes | durée, charge | Existe ; ajouter plus de répétitions à charge égale |
| Force sans fiche d'exercices (4) | Durée | 5 à 9 | Séries détaillées (une seule série de tête) | farmers_walk : « Valeur m » et « Distance portée m » font doublon | farmers_walk : libellé « Valeur » | durée | Charge par épreuve |
| Duel de force et engins (4) | Durée | 4 à 5 | — | — | Justes | durée | Charge, tenue ou jet par épreuve |
| Poids du corps (8) | Mouvements | 5 | Tenue seule refusée sans durée (corrigé dans la branche N2, non fusionnée) | Colonne « reps » d'office pour la planche ; champ « Lest » en double avec la colonne | Secondes cachées dans les options | durée, répétitions | Plus longue tenue (absente), répétitions (existe) |
| Escalade (5) | Escalade | 4 à 5 | Mètres grimpés ; cotation de glace à vérifier | Longueurs et approche sur le bloc | « climbing » a l'unité m mais n'enregistre que des minutes | durée, cotation | Existe ; séparé par lieu, donc 6A dehors et 6A en salle ne s'additionnent pas |
| Via ferrata (1) | Durée | 6 | D+, itinéraire, cotation K | Flashs | Justes | durée | D+ max |
| Raquettes (12) | Durée | 6 à 9 | Simple ou double ; score par set ; adversaire | — | Justes | durée | Bilan de matchs, série en cours, premières balles |
| Volley et jeux à filet (5) | Durée | 8 à 10 | Résultat Victoire / Défaite (sets seulement) | — | Justes | durée | Bilan de matchs |
| Football (4) | Durée | 9 à 13 | — | — | Justes | durée | Bilan de matchs, buts par saison |
| Ballon à la main ou ovale (17) | Durée | 7 à 11 | — | — | Yards : justes pour ce jeu | durée | Bilan de matchs, meilleur total de points |
| Crosse, palet, piscine et autres équipes (21) | Durée | 5 à 9 | — | — | Justes | durée | Bilan de matchs |
| Batte (3) | Durée | 5 à 6 | Score de la rencontre | — | Justes | durée | Meilleur total, moyenne à la batte |
| Combat (24) | Durée | 6 à 8 | Résultat du combat pour boxe, MMA, karaté, taekwondo | « Durée d'un round » pour l'aïkido | Justes | durée | Bilan d'assauts (escrime, judo : bouts et wins sont saisis) |
| Golf (2) | Durée | 5 | Par du parcours, nom du parcours | Putts pour le disc golf acceptable | Justes | durée | Moins de coups sur 18 trous (sens inverse) |
| Tir (2) | Durée | 5 à 6 | Tir à l'arc : total de la série (moyenne par flèche seulement) | — | Justes | durée | Moyenne par flèche à distance et arc égaux |
| Boules, quilles, billard, fléchettes, curling (9) | Durée | 4 à 6 | Résultat de la partie (bowling, fléchettes) | — | Justes | durée | best_score, best_break, avg_3darts sont saisis, aucun n'est un record |
| Yoga et mobilité (6) | Durée | 4 à 5 | Ressenti avant et après (déjà prévu dans N7) | — | Justes | durée | Aucun nécessaire ; montrer régularité et zones |
| Danse, gymnastique, cirque (16) | Durée | 5 à 6 | Nom de la figure ou de l'enchaînement | « Temps de pratique min » répète la durée | Justes | durée | Première réussite d'une figure nommée |
| Figures et glisse urbaine (5) | Durée | 4 à 7 | Nom de la figure | « Descentes » (runs) sur le skate et le BMX freestyle | Justes | durée | Taux de réussite, première réussite |
| Circuits et cardio (7) | Durée, Distance | 5 à 7 | Nom du circuit ; chrono du circuit (hyrox) | Kilomètres en premier sur l'elliptique | Justes | durée, distance, temps sur 1, 5, 10, 21,1 et 42,2 km | Temps sur circuit nommé, sauts sans arrêt |
| Multisport (7) | Distance, Durée | 5 à 6 | Durée par partie (déjà prévu dans N2) | Vélo pour aquathlon et swimrun ; nage pour duathlon ; obstacles pour triathlon | Vitesse moyenne unique, sans sens sur un enchaînement | distance, durée, temps sur 1, 5, 10, 21,1 et 42,2 km | Temps par format (sprint, olympique…) |
| Rame et pagaie (8) | Distance | 6 à 7 | — | « Puissance » hors ergomètre | km/h partout ; l'aviron se lit en temps aux 500 m | distance, durée, temps sur 1, 5, 10, 21,1 et 42,2 km | 500 m, 1 000 m, 2 000 m |
| Rameur (1) | Durée | 5 | Distance et temps aux 500 m (absents) | — | Minutes seules | durée | 500 m, 2 000 m, 5 000 m, 30 min |
| Eau vive (3) | Durée, Distance | 5 à 7 | Canyon : rappels, cotation ; slalom : temps de manche | « Portes franchies » et « Pénalités » pour raft et canyon | Justes | durée, distance, temps sur 1, 5, 10, 21,1 et 42,2 km | Manche de slalom |
| Vagues, vent, traction (8) | Durée | 5 à 7 | — | — | Nœuds et milles : justes | durée | Plus de vagues, plus longue navigation |
| Ski de descente (4) | Distance, Durée | 5 à 6 | — | Kilomètres puis D+ en premier (déjà prévu, proposition 05) | Justes | distance, durée, temps sur 1, 5, 10, 21,1 et 42,2 km | Dénivelé descendu max |
| Ski nordique et de montée (6) | Distance | 5 à 7 | — | distance_km redemandée (biathlon, combiné) | km/h ; min/km absent | distance, durée, temps sur 1, 5, 10, 21,1 et 42,2 km | D+ max, réussite au tir |
| Glace et engins chronométrés (10) | Durée, Distance | 5 à 6 | — | « Descentes » pour le saut à ski | Justes | durée, distance, temps sur 1, 5, 10, 21,1 et 42,2 km | Meilleur tour, meilleure manche |
| Équitation (5) | Durée | 5 à 7 | Nom du cheval ou du parcours | — | Dressage en % : juste | durée | Reprise en %, sans-faute |
| Moteur et air (4) | Durée | 5 à 6 | Circuit | Parachutisme : « Valeur » et « Vols / sauts » en double | « 3 saut » sans accord | durée | Meilleur tour ; pas de record incitatif en l'air |
| Sauvetage (1) | Durée | 6 | Temps de l'épreuve | — | Justes | durée | Temps par épreuve |

## Sports de chaque famille

- Vélo dehors : Vélo, Vélotaf, Gravel, Cyclisme sur route, VTT, Handbike, Cyclo-cross, Para-cyclisme.
- Vélo en salle : Vélo d’intérieur, Spinning.
- Vélo de piste et BMX racing : Cyclisme sur piste, BMX racing.
- Course et marche à plat : Course à pied, Tapis de course, Marche athlétique, Marche, Marche nordique.
- Trail, randonnée, montagne : Trail, Course en montagne, Randonnée, Raquettes, Trek, Rucking, Alpinisme.
- Orientation : Course d’orientation, Rogaining, Orientation à ski.
- Athlétisme, sprint, haies : Athlétisme, Para-athlétisme, Fractionné, Course de haies.
- Natation en bassin : Natation, Para-natation, Nage avec palmes.
- Eau libre : Nage en eau libre.
- Natation artistique, aquagym, plongeon : Natation artistique, Aquagym, Plongeon.
- Plongée, apnée, palmes-masque-tuba : Plongée, Apnée, Snorkeling.
- Musculation : Musculation en salle, Musculation à la maison, Musculation, Kettlebell, Haltérophilie, Para powerlifting, Force athlétique.
- Force sans fiche d'exercices : Sac de sable, TRX, Marche du fermier, Strongman.
- Duel de force et engins : Bras de fer sportif, Grip sport, Highland games, Tir à la corde.
- Poids du corps : Poids du corps, Pompes, Dips, Tractions, Squats au poids du corps, Gainage, Abdos, Street workout.
- Escalade : Escalade (mètres grimpés), Escalade bloc, Escalade voie, Escalade sportive, Cascade de glace.
- Via ferrata : Via ferrata.
- Raquettes : Tennis, Padel, Beach tennis, Platform tennis, Jeu de paume, Tennis fauteuil, Badminton, Pickleball, Squash, Tennis de table, Racketlon, Racquetball.
- Volley et jeux à filet : Volleyball, Beach volley, Volley assis, Futnet, Sepak takraw.
- Football : Football, Futsal, Beach soccer, Cécifoot.
- Ballon à la main ou ovale : Basketball, Basketball 3x3, Basket fauteuil, Netball, Korfball, Handball, Beach handball, Tchoukball, Rugby, Rugby à 7, Rugby fauteuil, Football américain, Flag football, Football australien, Football gaélique, Hurling, Camogie.
- Crosse, palet, piscine et autres équipes : Hockey sur glace, Hockey sur gazon, Roller hockey, Floorball, Bandy, Ringette, Hockey subaquatique, Rugby subaquatique, Water-polo, Canoë-polo, Lacrosse, Lacrosse sixes, Ultimate, Dodgeball, Goalball, Kabaddi, Kho kho, Cycle-ball, Cycle polo, Polo, Roller derby.
- Batte : Baseball, Softball, Cricket.
- Combat : Boxe anglaise, Kickboxing, Boxe thaï, Savate boxe française, MMA, Jiu-jitsu brésilien, Grappling, Judo, Lutte, Lutte libre, Lutte gréco-romaine, Sambo, Sumo, Aïkido, Hapkido, Krav-maga, Kung-fu, Wushu, Karaté, Taekwondo, Capoeira, Escrime, Kendo, Arnis / Eskrima.
- Golf : Golf, Disc golf.
- Tir : Tir à l’arc, Tir sportif.
- Boules, quilles, billard, fléchettes, curling : Pétanque, Bocce, Boccia, Bowling, Fléchettes, Billard pool, Snooker, Croquet, Curling.
- Yoga et mobilité : Yoga, Pilates, Mobilité, Stretching, Qi Gong, Tai Chi.
- Danse, gymnastique, cirque : Danse, Danse classique, Hip-hop, Danses latines, Zumba, Pole dance, Breaking, Gymnastique, Gym artistique, Gym rythmique, Gym acrobatique, Gym aérobic, Trampoline, Cheerleading, Arts du cirque, Patinage artistique.
- Figures et glisse urbaine : Parkour, Skateboard, BMX dirt, BMX freestyle, Cyclisme artistique.
- Circuits et cardio : CrossFit, HIIT, Hyrox, Cours collectif, Corde à sauter, Montée d’escaliers, Vélo elliptique.
- Multisport : Triathlon, Duathlon, Aquathlon, Swimrun, Raid aventure, Pentathlon moderne, Course à obstacles.
- Rame et pagaie : Aviron, Aviron de mer, Kayak, Canoë sprint, Bateau-dragon, Pirogue va’a, Surfski, Paddle.
- Rameur : Rameur.
- Eau vive : Canoë slalom, Rafting, Canyoning.
- Vagues, vent, traction : Surf, Bodyboard, Skimboard, Voile, Kitesurf, Planche à voile, Wakeboard, Ski nautique.
- Ski de descente : Ski alpin, Snowboard, Ski télémark, Ski freestyle.
- Ski nordique et de montée : Ski de fond, Ski-roues, Biathlon, Combiné nordique, Ski de randonnée, Ski alpinisme.
- Glace et engins chronométrés : Saut à ski, Kilomètre lancé, Bobsleigh, Luge, Skeleton, Patinage de vitesse, Short track, Roller de vitesse, Patinage sur glace, Roller.
- Équitation : Équitation, Dressage, Concours complet, Saut d’obstacles, Course hippique.
- Moteur et air : Karting, Motocross, Parapente, Parachutisme.
- Sauvetage : Sauvetage sportif.

## Constats qui touchent plusieurs familles

- Champs « Elite: … » ajoutés aux 260 sports, sans accents, sur un compte gratuit. Source : js/titan_features.js:654-672 et js/app/seance-vues.js:33.
- Cadence écrite de quatre façons : « pas/min » (5 sports), « ppm » (4), « tr/min » (11), « rpm » (1). Une montre lit bien les deux premières (activity-file.js), c'est l'affichage qui varie.
- Sports de distance sans dénivelé à la saisie : Course à pied, Tapis de course, Vélo elliptique, Kayak, Paddle, Canoë sprint, Aviron, Aviron de mer, Triathlon, Duathlon, Aquathlon, Swimrun, Bateau-dragon, Raid aventure, Pirogue va’a, Rafting.
- Le champ « Type de séance » est présent presque partout mais n'est lu par aucun record.
