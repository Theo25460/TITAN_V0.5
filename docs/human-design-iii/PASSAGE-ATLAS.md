# De l'ancienne Aventure à l'Atlas : ce qui existe, et où chaque chose arrive (mission N6)

Écrit le 27/12/2026, avant toute règle, d'après le code de `design/hd3` (d163d4fa). L'état réel de la base de production n'est pas connu ici :
la requête de comptage est à la fin.

**La règle** : personne ne perd rien. Les anciennes tables ne sont jamais modifiées par le passage. Ce qui n'est pas repris est nommé plus bas,
avec l'endroit où on le retrouve.

## Avec un compte

| Ce que la personne a | Où c'est gardé aujourd'hui | Où cela arrive | Où on le voit ensuite |
|---|---|---|---|
| XP, niveau, rang, crédits, série | `profiles`, `training_logs` | Rien ne bouge | Partout, comme avant |
| Séances et journal d'entraînement | `training_logs` | Rien ne bouge | Journal, statistiques |
| Balises allumées de la vallée de l'Aube (0 à 9) | `adventure_progress.chapter`, `adventure_rewards` | Les mêmes balises, allumées dans l'Atlas, avec les chemins depuis le hameau, le pont et la barque | Carte de l'Atlas |
| Balise gagnée mais pas encore allumée (le bouton attendait) | Calculée par `titan_adventure_evidence` | Allumée dans l'Atlas au passage | Carte de l'Atlas. L'ancien insigne de cette balise reste à prendre dans l'ancienne Aventure |
| Chapitre commencé, au moins un jour déjà compté | `adventure_progress` | 6 Élan par chapitre commencé, une fois, dans chaque monde | Élan de l'Atlas |
| Chapitre ouvert tout seul, sans aucun jour | `adventure_progress` (départ automatique) | Rien à reprendre : il n'y a rien dedans | |
| Balises des marées, de la forge et des aurores | `adventure_progress`, `adventure_rewards` | Comptées et datées dans le passage ; elles s'allumeront à l'ouverture de leur région (N11) | Page « Monde » : « Bientôt », avec le nombre gardé |
| Séances des trente derniers jours | `training_logs` | 14 Élan au plus, règle déjà écrite par N5 | Élan de l'Atlas |
| Gardien vaincu (rencontre) | `private.adventure_guardian_encounters` | Son épreuve est faite dans l'Atlas ; une ligne « avant l'Atlas » | Histoire |
| Choix d'histoire : chemins pris, quêtes finies, conséquences | `private.adventure_branch_entries`, `adventure_quests`, `adventure_consequences` | Une ligne « avant l'Atlas » pour chaque fin | Histoire ; le détail reste dans Carnet › Rencontres |
| Quête ou partie en cours | `private.adventure_quests`, `adventure_arc_runs`, `adventure_journeys` | Rien ne bouge, elle se finit là où elle est | Carnet › Rencontres |
| Personnages croisés, éclats de récit, chronique | `private.adventure_encounter_rewards`, `adventure_family_rewards`, `adventure_chronicle_events` | Rien ne bouge | Carnet › Rencontres |
| Portrait choisi (avatar) | `adventure_profiles.avatar` | Rien ne bouge. Le personnage de l'Atlas se choisit à part | Profil, Carnet |
| Insignes, distinctions, quêtes du jour, de la semaine, du mois | `adventure_rewards`, `adventure_quest_rewards`, `titan_periodic_quest_claims` | Rien ne bouge | Carnet |
| Objets et tenues de l'Atelier | `profiles`, `inventory` | Rien ne bouge | Atelier |
| Saison, faction, Panthéon, classements | `titan_season_members`, `titan_faction_members`, `titan_pantheon_optin` | Rien ne bouge. N6 ne retire aucun de ces écrans | Carnet, Communauté |
| Expéditions, relais et trophées de cordée | `titan_expeditions`, `titan_cordee_*` | Rien ne bouge | Communauté |
| Camp : bâtiments, essences, éclats, trouvailles | `private.titan_live_*` (derrière `screens.live`) | Rien ne bouge, rien n'est converti : voir « À décider par Théo » | Carnet › Camp, si `screens.live` est ouvert |
| Lieux et points posés sur la carte réelle | `private.titan_places` | Rien ne bouge | Mes points |
| Partie d'Atlas déjà commencée | `private.atlas_state` | Elle garde la main : le passage n'ajoute que ce qui manque et ne remplace aucun choix | Atlas |

## Sans compte, et sur l'appareil

Le site garde une personne sans compte dans son navigateur : c'est le tableau. L'application lui ouvre un compte provisoire sur le serveur : le
passage s'y fait donc comme pour tout le monde.

| Ce que la personne a | Où c'est gardé | Où cela arrive |
|---|---|---|
| Ancienne aventure sans compte (balises, mondes) | `titan_adventure_v1:<visiteur>` dans le navigateur | Même règle, jouée sur l'appareil. L'ancienne copie n'est pas touchée |
| Partie d'Atlas sans compte | `titan_atlas_v1:<visiteur>` | Elle garde la main |
| Compte créé ensuite sur cet appareil | Les séances partent dans le compte | Les balises suivent aussi. Le serveur n'en accepte pas plus que les jours actifs du compte n'en permettent |
| Séances hors ligne, pas encore envoyées | File de l'appareil | Elles partent comme avant et donnent de l'Élan |
| Gestes de l'Atlas joués hors ligne | `file` de la partie | Ils attendent, puis partent dans l'ordre |
| Compte ouvert hors ligne, Atlas jamais lu sur cet appareil | | L'ancienne carte reste jusqu'au retour du réseau |

## Ce qui ne revient pas à l'identique

- **Deux scènes de l'Atlas ne se jouent plus** pour qui a déjà franchi leur lieu : le cercle de pierre et la porte. Leur texte se lit dans l'Histoire.
  Aucune ne donnait d'objet.
- **Le pont** est posé « à l'ancienne ». La personne choisit une fois sa manière (pierre, cordes ou bois), sans rien payer.
- **Les autres ouvrages restent à bâtir** : puits, salle, forge, refuge, tour, roue, archive. Un joueur aux neuf balises garde 73 Élan de choses à
  faire sur les 131 de la région.
- **Une séance ne compte plus que dans un monde**, pour les séances faites après le passage. Celles d'avant gardent l'ancien compte. Drapeau fermé,
  l'ancienne règle s'applique.
- **L'ancien insigne d'une balise gagnée mais pas allumée** n'est pas donné par le passage. Il se prend encore si le drapeau se referme.

## Les balises, une par une

`Atlas allumé = max(0, min(9, chapitre − 1))`, plus une si le chapitre en cours était déjà gagné. Le chapitre ne baisse jamais : corriger ou supprimer
une ancienne séance ne retire donc aucune balise.

| Ancien chapitre | Balise de l'Atlas | Ce que le passage ouvre avec elle |
|---|---|---|
| 1 Le premier signal | Hameau | |
| 2 Le pont des possibles | Pont | hameau → pont ; le pont, à l'ancienne |
| 3 Le carnet du passeur | Halte | pont → halte |
| 4 Le refuge des cèdres | Refuge | hameau → clairière → refuge |
| 5 Les échos du lac | Îlot | hameau → ponton → îlot ; la barque |
| 6 L'atelier des repères | Atelier | halte → gué → atelier |
| 7 La montée des lucioles | Montée | refuge → guet → passerelle → montée |
| 8 Le cercle de pierre | Cercle | atelier → cercle ; son épreuve |
| 9 L'éveil du Veilleur | Porte | cercle → porte ; son épreuve |

La liste est une donnée, écrite deux fois : `js/core/atlas-passage.js` et `private.titan_atlas_carry_rule()`. Un essai refuse un écart. N11 y ajoutera les
trois autres régions sans changer la règle. Le passage lui-même est une ligne du journal de l'Atlas (`private.atlas_events`) : aucune table nouvelle.

## Rejouer, couper, revenir

- **Rejouer** : le passage se fait une fois, dans la même transaction que la lecture de l'Atlas. L'Élan n'est donné qu'une fois. Une balise allumée
  plus tard dans une ancienne application s'ajoute à la visite suivante, sans Élan.
- **Couper** : une coupure annule tout ou garde tout. Deux appareils passent l'un après l'autre : le compte est verrouillé pendant la lecture.
- **Ancienne application** : elle lit et écrit ses anciennes tables, qui n'ont pas changé.
- **Revenir** : fermer `screens.atlas` remet l'ancienne Aventure, intacte. `tools/db/rollback/v2-31.sql` retire aussi la règle de la base.
- **Serveur sans cette migration** : l'Atlas reste fermé pour les comptes, l'ancienne Aventure reste entière. Un compte neuf la démarre alors à
  l'ouverture de l'onglet Aventure, et non à sa première séance.
- **Drapeau ouvert** : l'ancienne Aventure ne démarre plus toute seule, le résultat d'une séance n'allume plus d'ancienne balise en silence, la cloche
  ne l'annonce plus, et l'Accueil montre la vallée de l'Atlas. Drapeau fermé, tout cela revient.

## À décider par Théo

**Décision par défaut, tant que Théo n'en prend pas une autre : le Camp ne bouge pas.** Rien n'est converti, rien n'est perdu, aucun crédit n'est créé.

1. **Essences et éclats du Camp.** Ils restent dans le Camp. Le plan parlait de les changer en crédits « au taux du prix le plus favorable » : aucun
   taux n'existe dans le code, et aucun n'est inventé ici. Pour changer d'avis, il faut un taux écrit.
2. **Bâtiments du Camp.** Ils restent dans le Camp. Le plan parlait d'en faire le hameau et ses ouvrages : ils viennent d'une autre règle (les
   essences) et d'un autre drapeau (`screens.live`). Pour changer d'avis, il faut dire quel bâtiment devient quel ouvrage.

## Pour la mission F23 : les jours actifs depuis le début

- **La règle** : `TitanProgress.activeDays(TitanProgress.activeLogs(journal))` (`js/core/progress.js`), la même que la semaine et les objectifs :
  dix minutes au moins dans la journée, au jour de la séance, une fois par jour. `js/core/personnage.js` l'applique aux seules séances confirmées.
  `TitanCareer…totals.activeDays` compte aussi les jours dont aucune séance n'a de durée : ne pas s'en servir ici, le nombre doit être le même partout.
- **Avec un compte ou sans** : tout le journal est déjà sur l'appareil. Tant qu'il n'est pas lu en entier, aucun nombre ne s'affiche.
- **Rien de prêt côté serveur**, ni sur le profil vu par une autre personne : il faudrait compter les jours de `private.titan_counted_sessions`.

## La requête de comptage

En lecture seule. Elle ne rend que des nombres, aucune personne. Elle marche avant et après les paquets en attente. Jouée le 27/12/2026 sur une base
construite avec les seules migrations appliquées (jusqu'à v2-09b, donc sans v2-10 ni la suite) : 16 lignes, aucune erreur. Elle lit une fois chaque table
de l'ancienne Aventure et ne pose aucun verrou qui gêne une écriture. Au pire cas, 10 000 comptes à 36 balises chacun : 1,2 seconde.

```sql
with p as (
  select user_id, count(*) filter (where chapter > 1) as mondes, sum(greatest(chapter - 1, 0)) as balises,
         max(chapter - 1) filter (where world_id = 'aube') as aube, bool_or(chapter between 1 and 9) as en_cours
    from public.adventure_progress group by user_id)
select * from (
  select 1 as n, 'comptes' as quoi, count(*) as combien from public.profiles
  union all select 2, 'aventure jamais ouverte', count(*) from public.profiles f where not exists (select 1 from p where p.user_id = f.id)
  union all select 3, 'aventure ouverte, aucune balise', count(*) from p where balises = 0
  union all select 4, 'une balise en tout', count(*) from p where balises = 1
  union all select 5, '2 à 8 balises dans la vallée de l’Aube', count(*) from p where aube between 2 and 8
  union all select 6, 'la vallée de l’Aube finie', count(*) from p where aube = 9
  union all select 7, 'balises dans plusieurs mondes', count(*) from p where mondes > 1
  union all select 8, '36 balises', count(*) from p where balises = 36
  union all select 9, 'un chapitre en cours', count(*) from p where en_cours
  union all select 10, 'une récompense manque pour une balise allumée', count(*) from public.adventure_progress a
    left join (select user_id, world_id, count(*) as c from public.adventure_rewards group by user_id, world_id) r using (user_id, world_id) where a.chapter > 1 and coalesce(r.c, 0) <> a.chapter - 1
  union all select 11, 'une même séance a servi dans plusieurs mondes (comptes)', count(distinct user_id) from (
    select r.user_id from public.adventure_rewards r cross join unnest(r.source_ids) s(id) group by r.user_id, s.id having count(distinct r.world_id) > 1) x
  union all select 12, 'un gardien vaincu', count(*) from private.adventure_guardian_encounters where outcome is not null
  union all select 13, 'une quête à choix finie', count(*) from private.adventure_quests where outcome is not null
  union all select 14, 'des essences ou des éclats du Camp', count(*) from private.titan_live_wallets where eclats + souffle + acier + prisme + ardeur + seve > 0
  union all select 15, 'un bâtiment du Camp', count(distinct user_id) from private.titan_live_buildings
  union all select 16, 'l’Atlas déjà commencé (0 attendu)', case when to_regclass('private.atlas_state') is null then 0 else (xpath('/row/c/text()', query_to_xml('select count(*) as c from private.atlas_state', false, true, '')))[1]::text::bigint end
) t order by n;
```
