# B1 — Recherche de sports : mesure sur le catalogue réel

Généré par `node docs/v2/b1/tools/sport-search-eval.mjs` (7 déc. 2026). Données brutes : `recherche-sports.json`.
La proposition B1 garde le classement réel de `TitanSports.search`. Elle ajoute la tolérance d'une faute de frappe (substitution, insertion, suppression ou transposition) sur les mots de 5 lettres ou plus, et accepte les requêtes à plusieurs mots. Les résultats tolérés sont classés après les correspondances exactes et marqués « orthographe proche » (* ci-dessous).

```
Catalogue : 260 sports { jeu: 81, endurance: 106, force: 23, technique: 44, mobilite: 6 } {
  practice: 186,
  distance: 50,
  bodyweight: 8,
  climbing: 5,
  strength: 7,
  swim: 4
}
```

| Requête | Type | Résultats actuels | 3 premiers (actuel) | Résultats B1 | 3 premiers (B1, * = faute tolérée) |
|---|---|---|---|---|---|
| course | courante | 7 | Course à pied, Course à obstacles, Course d’orientation | 8 | Course à pied, Course à obstacles, Course d’orientation |
| courir | verbe | 2 | Course à pied, Trail | 2 | Course à pied, Trail |
| vélo | accent | 6 | Vélo, Cyclisme sur route, VTT | 6 | Vélo, Cyclisme sur route, VTT |
| velo | sans accent | 6 | Vélo, Cyclisme sur route, VTT | 6 | Vélo, Cyclisme sur route, VTT |
| VTT | sigle | 1 | VTT | 1 | VTT |
| muscu | abréviation | 3 | Musculation en salle, Musculation, Musculation à la maison | 3 | Musculation en salle, Musculation, Musculation à la maison |
| salle | lieu | 1 | Musculation en salle | 3 | Musculation en salle, Danse classique*, Sac de sable* |
| escalade | famille | 4 | Escalade bloc, Escalade voie, Escalade sportive | 4 | Escalade bloc, Escalade voie, Escalade sportive |
| bloc | alias | 1 | Escalade bloc | 1 | Escalade bloc |
| natation | courante | 3 | Natation, Natation artistique, Para-natation | 3 | Natation, Natation artistique, Para-natation |
| nage | synonyme | 7 | Natation, Nage avec palmes, Nage en eau libre | 7 | Natation, Nage avec palmes, Nage en eau libre |
| padel | courante | 1 | Padel | 2 | Padel, Paddle* |
| paddle | homonyme | 2 | Padel, Paddle | 2 | Padel, Paddle |
| badminton | non-GPS | 1 | Badminton | 1 | Badminton |
| badmington | faute fréquente | 0 | — | 1 | Badminton* |
| pétanque | rare | 1 | Pétanque | 1 | Pétanque |
| curling | rare | 1 | Curling | 2 | Curling, Hurling* |
| kite | abréviation rare | 1 | Kitesurf | 1 | Kitesurf |
| sumo | rare | 1 | Sumo | 1 | Sumo |
| hockey | plusieurs variantes | 4 | Hockey subaquatique, Hockey sur gazon, Hockey sur glace | 4 | Hockey subaquatique, Hockey sur gazon, Hockey sur glace |
| foot | abréviation | 8 | Football, Football américain, Football australien | 8 | Football, Football américain, Football australien |
| football americain | deux mots sans accent | 1 | Football américain | 1 | Football américain |
| aviron | courante | 2 | Aviron, Aviron de mer | 2 | Aviron, Aviron de mer |
| rameur | appareil | 1 | Rameur | 1 | Rameur |
| zumba | rare | 1 | Zumba | 1 | Zumba |
| crossfit | marque | 1 | CrossFit | 1 | CrossFit |
| pilate | faute (singulier) | 1 | Pilates | 1 | Pilates |
| marathon | épreuve | 0 | — | 0 | — |
| ski de fond | trois mots | 1 | Ski de fond | 1 | Ski de fond |
| roller | rare | 5 | Roller, Roller de vitesse, Roller derby | 5 | Roller, Roller de vitesse, Roller derby |
| équitation | accent | 1 | Équitation | 1 | Équitation |
| cheval | synonyme | 1 | Équitation | 1 | Équitation |
| plongée | rare | 1 | Plongée | 2 | Plongée, Plongeon* |
| apnée | rare | 1 | Apnée | 1 | Apnée |
| jiu jitsu | variante | 1 | Jiu-jitsu brésilien | 1 | Jiu-jitsu brésilien |
| bjj | sigle | 1 | Jiu-jitsu brésilien | 1 | Jiu-jitsu brésilien |
| tir à l'arc | apostrophe | 1 | Tir à l’arc | 1 | Tir à l’arc |
| parapente | rare | 1 | Parapente | 1 | Parapente |
| orientation | partiel | 2 | Orientation à ski, Course d’orientation | 2 | Orientation à ski, Course d’orientation |
| triathlon | multisport | 1 | Triathlon | 1 | Triathlon |
| natatoin | faute (inversion) | 0 | — | 3 | Natation*, Natation artistique*, Para-natation* |
| xyzzy | aucun résultat attendu | 0 | — | 0 | — |

Sans résultat (hors « xyzzy ») — actuel : badmington, marathon, natatoin ; B1 : marathon

## Lecture

**Échecs corrigés.** Deux fautes courantes échouaient et passent désormais :
- « badmington » → Badminton ;
- « natatoin » → Natation.

**Échec restant.** « marathon » ne correspond à aucun libellé ni alias. B2 doit ajouter « marathon → running » dans `QUERY_EXPANSIONS`. C'est un changement de données, pas une règle métier.

**Bruit mesuré.** La tolérance remonte aussi des sports voisins :
- « salle » → Danse classique, Sac de sable ;
- « padel » → Paddle ;
- « curling » → Hurling ;
- « plongée » → Plongeon.

Ces résultats sont classés après les correspondances exactes et signalés. B2 peut exclure les alias de moins de 5 lettres si le bruit gêne en test utilisateur.

**Limite d'affichage.** Le Web affiche 12 résultats au plus. Le prototype en affiche 24 sur téléphone et 40 sur grand écran, avec « affine la recherche » au-delà.

**Filtres.** Le filtre « Avec GPS / Sans GPS » vient de `TitanGpsEngine.isGpsSport` (29 sports). Aucun filtre intérieur/extérieur n'est proposé : le catalogue n'a pas cette métadonnée, et l'inventer serait du faux contenu.
