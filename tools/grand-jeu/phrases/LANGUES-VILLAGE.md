# Le village en trois langues

Français, anglais, allemand. Fichier écrit par `node tools/grand-jeu/phrases/lecture.mjs`.
Pour changer un mot : `langues/village/en/` ou `langues/village/de/`. **À faire relire par des personnes dont c’est la langue maternelle.**

**À la réunion avec `claude/vrai-jeu`** (référence des phrases du jeu : `b96c52ddf`) :

- `tools/village/langues-jeu.mjs` et `liaison-jeu.mjs` sont à suivre : `abri` veut maintenant dire « Sort du refuge. », `defense` a disparu, une dizaine de gestes et de messages sont nouveaux. `ATTAQUE` est devenu `ABIME`, et `BATIMENTS` les fiches de `batiments.mjs`. Tout est écrit dans `langues/village/en/jeu.mjs` et `langues/village/de/jeu.mjs`, sous les mêmes noms.
- Relancer `node --test tests/grand-jeu-village-langues.test.mjs` : dès que ces fichiers du jeu sont là, il compare chaque forme avec le français, et refuse un bâtiment ou un geste sans traduction. Avant, cette comparaison est faite à la main.

## Les chantiers, les vagues, le repos, les réparations

- Tu as bougé : 2 étapes à poser.
  - en : You’ve been active: 2 steps to build.
  - de : Du warst aktiv: 2 Bauschritte frei.

- La forge attend l’arrivée de quelqu’un : forgeronne.
  - en : The forge is waiting for someone to arrive: a blacksmith.
  - de : Hier fehlt noch jemand: eine Schmiedin.

- La petite scène attend l’arrivée de quelqu’un : musicienne.
  - en : The small stage is waiting for someone to arrive: a musician.
  - de : Hier fehlt noch jemand: eine Musikerin.

- Le moulin viendra après le four.
  - en : The mill will come after the oven.
  - de : Die Mühle kommt nach dem Backofen.

- La tour de guet, niveau 1 : les 2 étapes du jour, 70 pièces.
  - en : The watchtower, level 1: today’s 2 steps, 70 coins.
  - de : Der Wachturm, Level 1: die 2 Schritte von heute, 70 Taler.

- Encore 1 niveau à finir ailleurs, et ce sera possible.
  - en : After 1 more level elsewhere, it will be possible.
  - de : Noch 1 Level woanders, dann geht es.

- La tour de guet, niveau 2 : les fondations, étape 1 sur 8, 90 pièces.
  - en : The watchtower, level 2: the foundations, step 1 of 8, 90 coins.
  - de : Der Wachturm, Level 2: das Fundament, Schritt 1 von 8, 90 Taler.

- 3 monstres sortiront du brouillard le 11 avril.
  - en : 3 monsters will come out of the fog on 11 April.
  - de : 3 Monster kommen am 11. April aus dem Nebel.

- La tour et le rempart suffiront, sans piège.
  - en : The tower and the rampart will be enough, without traps.
  - de : Der Turm und der Wall reichen aus, ohne Fallen.

- Thaïs vendra des pièges quand sa forge sera debout.
  - en : Thaïs will sell traps once her forge is standing.
  - de : Thaïs verkauft Fallen, sobald ihre Schmiede steht.

- Les monstres sont là. On va d’abord au refuge.
  - en : The monsters are here. Everyone to the shelter first.
  - de : Die Monster sind da. Zuerst in den Unterschlupf.

- Il manque 50 pièces. Ça attendra.
  - en : 50 coins short. It can wait.
  - de : Es fehlen 50 Taler. Das kann warten.

- Après le marché, une vague ordinaire passera. La tour ou le rempart l’arrêteraient.
  - en : After the market, an ordinary wave will get through. The tower or the rampart would stop it.
  - de : Nach dem Markt kommt eine gewöhnliche Welle durch. Der Turm oder der Wall könnte sie aufhalten.

- 10 monstres sortiront du brouillard, par petits groupes, le 22 avril.
  - en : 10 monsters will come out of the fog on 22 April. They come in small groups.
  - de : 10 Monster kommen am 22. April in kleinen Gruppen aus dem Nebel.

- La tour de guet, niveau 2 : les murs, étape 4 sur 8, 90 pièces.
  - en : The watchtower, level 2: the walls, step 4 of 8, 90 coins.
  - de : Der Wachturm, Level 2: die Mauern, Schritt 4 von 8, 90 Taler.

- La vague est trop forte pour le village. Une chose sera à réparer, pour 80 pièces.
  - en : The wave is too strong for the village. One thing will need repair, for 80 coins.
  - de : Die Welle ist zu stark für das Dorf. Ein Schaden wird zu reparieren sein, für 80 Taler.

- Laisser faire les habitants : gratuit. Ce sera fait la prochaine semaine où tu bouges.
  - en : Let the villagers do it: free. It will be done the next week you’re active.
  - de : Die Bewohner machen lassen: kostenlos. In deiner nächsten aktiven Woche ist es fertig.

- La tour de guet, niveau 2 : le toit, étape 7 sur 8, 90 pièces.
  - en : The watchtower, level 2: the roof, step 7 of 8, 90 coins.
  - de : Der Wachturm, Level 2: das Dach, Schritt 7 von 8, 90 Taler.

- 7 monstres sortiront du brouillard, par petits groupes, le 27 mai. Un grand monstre viendra le dernier.
  - en : 7 monsters will come out of the fog on 27 May. They come in small groups. A big monster will come last.
  - de : 7 Monster kommen am 27. Mai in kleinen Gruppen aus dem Nebel. Ein großes Monster kommt zuletzt.

- Une vague ordinaire passe déjà. La tour ou le rempart l’arrêteraient.
  - en : An ordinary wave already gets through. The tower or the rampart would stop it.
  - de : Eine gewöhnliche Welle kommt schon durch. Der Turm oder der Wall könnte sie aufhalten.

- La vague est trop forte pour le village. Deux choses seront à réparer, pour 180 pièces.
  - en : The wave is too strong for the village. Two things will need repair, for 180 coins.
  - de : Die Welle ist zu stark für das Dorf. Zwei Schäden werden zu reparieren sein, für 180 Taler.

- Le moins cher : deux fois des clochettes, pour 170 pièces. Rien ne passerait.
  - en : Cheapest choice: two sets of little bells, for 170 coins. Nothing would get through.
  - de : Am günstigsten: zweimal Glöckchen, für 170 Taler. Nichts käme durch.

- Thaïs vendra des braises avec la forge au niveau 2.
  - en : Thaïs will sell embers once the forge is at level 2.
  - de : Thaïs verkauft Glut, sobald die Schmiede Level 2 hat.

- Laisser faire les habitants : gratuit. Ils réparent une chose par semaine où tu bouges. Avant le niveau suivant, il restera 180 pièces à payer.
  - en : Let the villagers do it: free. They repair one thing for each week you’re active. Before the next level, 180 coins will be left to pay.
  - de : Die Bewohner machen lassen: kostenlos. Sie schaffen eine Reparatur für jede aktive Woche. Vor dem nächsten Ausbau bleiben 180 Taler zu zahlen.

- Laisser faire les habitants : gratuit. Ce sera fait la prochaine semaine où tu bouges. Avant le niveau suivant, il restera 90 pièces à payer.
  - en : Let the villagers do it: free. It will be done the next week you’re active. Before the next level, 90 coins will be left to pay.
  - de : Die Bewohner machen lassen: kostenlos. In deiner nächsten aktiven Woche ist es fertig. Vor dem nächsten Ausbau bleiben 90 Taler zu zahlen.

- La vague est trop forte pour le village. Trois choses seront à réparer, pour 270 pièces.
  - en : The wave is too strong for the village. Three things will need repair, for 270 coins.
  - de : Die Welle ist zu stark für das Dorf. Drei Schäden werden zu reparieren sein, für 270 Taler.

- Le moins cher : des lanternes, pour 50 pièces. Rien ne passerait.
  - en : Cheapest choice: lanterns, for 50 coins. Nothing would get through.
  - de : Am günstigsten: Laternen, für 50 Taler. Nichts käme durch.

- Tout réparer : 270 pièces.
  - en : Repair everything: 270 coins.
  - de : Alles reparieren: 270 Taler.

- Réparer la tour de guet seulement : 90 pièces ; les habitants s'occupent du reste.
  - en : Repair only the watchtower: 90 coins. The villagers see to the rest.
  - de : Nur den Wachturm reparieren: 90 Taler. Um den Rest kümmern sich die Bewohner.

- Réparer la forge seulement : 90 pièces ; les habitants s'occupent du reste.
  - en : Repair only the forge: 90 coins. The villagers see to the rest.
  - de : Nur die Schmiede reparieren: 90 Taler. Um den Rest kümmern sich die Bewohner.

- Réparer l'écurie seulement : 90 pièces.
  - en : Repair only the stable: 90 coins.
  - de : Nur den Stall reparieren: 90 Taler.

- La vague est trop forte pour le village. Quatre choses seront à réparer, pour 360 pièces.
  - en : The wave is too strong for the village. Four things will need repair, for 360 coins.
  - de : Die Welle ist zu stark für das Dorf. Vier Schäden werden zu reparieren sein, für 360 Taler.

- Le moins cher : deux fois des clochettes, pour 170 pièces. Il restera un peu à réparer.
  - en : Cheapest choice: two sets of little bells, for 170 coins. A little will be left to repair.
  - de : Am günstigsten: zweimal Glöckchen, für 170 Taler. Es bleibt etwas zu reparieren.

- Laisser faire les habitants : gratuit. Ils réparent deux choses la prochaine semaine où tu bouges. Avant le niveau suivant, il restera 90 pièces à payer.
  - en : Let the villagers do it: free. They repair two things the next week you’re active. Before the next level, 90 coins will be left to pay.
  - de : Die Bewohner machen lassen: kostenlos. In deiner nächsten aktiven Woche beheben sie zwei Schäden. Vor dem nächsten Ausbau bleiben 90 Taler zu zahlen.

- Réparer l'auberge seulement : 90 pièces ; les habitants s'occupent du reste.
  - en : Repair only the inn: 90 coins. The villagers see to the rest.
  - de : Nur das Gasthaus reparieren: 90 Taler. Um den Rest kümmern sich die Bewohner.

- Laisser faire les habitants : gratuit. Ils réparent une chose par semaine où tu bouges.
  - en : Let the villagers do it: free. They repair one thing for each week you’re active.
  - de : Die Bewohner machen lassen: kostenlos. Sie schaffen eine Reparatur für jede aktive Woche.

- 15 monstres sortiront du brouillard, par petits groupes, le 1er juillet.
  - en : 15 monsters will come out of the fog on 1 July. They come in small groups.
  - de : 15 Monster kommen am 1. Juli in kleinen Gruppen aus dem Nebel.

- La vague est trop forte pour le village. Tout sera à réparer, pour 370 pièces.
  - en : The wave is too strong for the village. Everything will need repair, for 370 coins.
  - de : Die Welle ist zu stark für das Dorf. Alles wird zu reparieren sein, für 370 Taler.

- Le moins cher : des clochettes, pour 85 pièces. Rien ne passerait.
  - en : Cheapest choice: little bells, for 85 coins. Nothing would get through.
  - de : Am günstigsten: Glöckchen, für 85 Taler. Nichts käme durch.

- On garde 200 pièces pour ton prochain chantier.
  - en : We’re keeping 200 coins for your next build.
  - de : Wir behalten 200 Taler für deinen nächsten Bau.

- Le pacte tient jusqu’au 26 juillet. Un niveau de rempart en moins, puis une page rare. Tu peux le rompre, sans la page.
  - en : The pact holds until 26 July. Your rampart loses one level, then you get a rare page. You can break it, without the page.
  - de : Der Pakt gilt bis zum 26. Juli. Ein Level weniger für den Wall, dann eine seltene Seite. Du kannst ihn brechen, ohne die Seite.

- Le moins cher : des lanternes et des clochettes, pour 135 pièces. Rien ne passerait.
  - en : Cheapest choice: lanterns and little bells, for 135 coins. Nothing would get through.
  - de : Am günstigsten: Laternen und Glöckchen, für 135 Taler. Nichts käme durch.

- Laisser faire les habitants : gratuit. Ils réparent deux choses la prochaine semaine où tu bouges.
  - en : Let the villagers do it: free. They repair two things the next week you’re active.
  - de : Die Bewohner machen lassen: kostenlos. In deiner nächsten aktiven Woche beheben sie zwei Schäden.

- Le moins cher : deux fois des lanternes, pour 100 pièces. Rien ne passerait.
  - en : Cheapest choice: two sets of lanterns, for 100 coins. Nothing would get through.
  - de : Am günstigsten: zweimal Laternen, für 100 Taler. Nichts käme durch.

- Laisser faire les habitants : gratuit. Ils réparent trois choses la prochaine semaine où tu bouges. Avant le niveau suivant, il restera 90 pièces à payer.
  - en : Let the villagers do it: free. They repair three things the next week you’re active. Before the next level, 90 coins will be left to pay.
  - de : Die Bewohner machen lassen: kostenlos. In deiner nächsten aktiven Woche beheben sie drei Schäden. Vor dem nächsten Ausbau bleiben 90 Taler zu zahlen.

- Réparer la forge seulement : 90 pièces.
  - en : Repair only the forge: 90 coins.
  - de : Nur die Schmiede reparieren: 90 Taler.

- Pour que rien ne passe : des lanternes et deux fois des clochettes. Cela coûte 220 pièces.
  - en : To let nothing through: lanterns and two sets of little bells. That costs 220 coins.
  - de : Damit nichts durchkommt: Laternen und zweimal Glöckchen. Das kostet 220 Taler.

- Le moins cher : des lanternes, pour 50 pièces. Il restera un peu à réparer.
  - en : Cheapest choice: lanterns, for 50 coins. A little will be left to repair.
  - de : Am günstigsten: Laternen, für 50 Taler. Es bleibt etwas zu reparieren.

- Pour que rien ne passe : trois fois des clochettes. Cela coûte 255 pièces.
  - en : To let nothing through: three sets of little bells. That costs 255 coins.
  - de : Damit nichts durchkommt: dreimal Glöckchen. Das kostet 255 Taler.

- Réparer l'écurie seulement : 72 pièces ; les habitants s'occupent du reste.
  - en : Repair only the stable: 72 coins. The villagers see to the rest.
  - de : Nur den Stall reparieren: 72 Taler. Um den Rest kümmern sich die Bewohner.

- Le moins cher : trois fois des lanternes, pour 150 pièces. Il restera un peu à réparer.
  - en : Cheapest choice: three sets of lanterns, for 150 coins. A little will be left to repair.
  - de : Am günstigsten: dreimal Laternen, für 150 Taler. Es bleibt etwas zu reparieren.

- Réparer l'infirmerie seulement : 72 pièces ; les habitants s'occupent du reste.
  - en : Repair only the infirmary: 72 coins. The villagers see to the rest.
  - de : Nur die Krankenstube reparieren: 72 Taler. Um den Rest kümmern sich die Bewohner.

- Réparer l'infirmerie seulement : 72 pièces.
  - en : Repair only the infirmary: 72 coins.
  - de : Nur die Krankenstube reparieren: 72 Taler.

- Une étape d’abord ? Les habitants réparent gratuitement pendant ce temps.
  - en : A step first? The villagers repair for free in the meantime.
  - de : Erst weiterbauen? Die Bewohner reparieren solange kostenlos.

- Signer le pacte : un niveau de rempart en moins pendant 3 semaines. En échange, une page rare si une vague vient.
  - en : Sign the pact: your rampart loses one level for 3 weeks. In return, a rare page if a wave comes.
  - de : Den Pakt schließen: Dein Wall ist 3 Wochen lang ein Level schwächer. Dafür gibt es eine seltene Seite, wenn eine Welle kommt.

- Le village se repose avec toi. Aucun monstre ne vient, et rien ne se perd. Aucune pièce ne rentre non plus, pendant 5 jours au moins. Celles que tu as se dépensent toujours.
  - en : The village rests with you. No monsters come, and nothing is lost. No coins come in either, for at least 5 days. You can still spend the ones you have.
  - de : Das Dorf ruht sich mit dir aus. Kein Monster kommt, und nichts geht verloren. Es kommen auch keine Taler dazu, mindestens 5 Tage lang. Deine Taler kannst du weiter ausgeben.

- Le village t’attend. Prends le temps qu’il faut.
  - en : The village is waiting for you. Take all the time you need.
  - de : Das Dorf wartet auf dich. Nimm dir die Zeit, die du brauchst.

- Des lanternes : 50 pièces. Les monstres ralentissent, et la tour a plus de temps.
  - en : Lanterns: 50 coins. The monsters slow down, and the tower has more time.
  - de : Laternen: 50 Taler. Die Monster werden langsamer, und der Turm hat mehr Zeit.

- Des clochettes : 85 pièces. Les monstres ralentissent, et la tour a plus de temps.
  - en : Little bells: 85 coins. The monsters slow down, and the tower has more time.
  - de : Glöckchen: 85 Taler. Die Monster werden langsamer, und der Turm hat mehr Zeit.

- Des braises : 140 pièces. Les monstres ralentissent, et la tour a plus de temps.
  - en : Embers: 140 coins. The monsters slow down, and the tower has more time.
  - de : Glut: 140 Taler. Die Monster werden langsamer, und der Turm hat mehr Zeit.

- Les monstres sont repartis dans le brouillard. Rien n’est cassé. 60 pièces pour le village.
  - en : The monsters have gone back into the fog. Nothing is broken. 60 coins for the village.
  - de : Die Monster sind zurück im Nebel. Nichts ist kaputt. 60 Taler für das Dorf.

- Tout le monde est sorti du refuge. Une chose est à réparer.
  - en : Everyone has left the shelter. One thing needs repair.
  - de : Alle sind wieder aus dem Unterschlupf heraus. Ein Schaden ist zu reparieren.

- Tout le monde est sorti du refuge. Trois choses sont à réparer.
  - en : Everyone has left the shelter. Three things need repair.
  - de : Alle sind wieder aus dem Unterschlupf heraus. Drei Schäden sind zu reparieren.

- Tout le monde est sorti du refuge. Rien de plus n’est cassé.
  - en : Everyone has left the shelter. Nothing more is broken.
  - de : Alle sind wieder aus dem Unterschlupf heraus. Sonst ist nichts kaputt.

- Les monstres se sont enfuis dans la forêt. Tout le monde est sorti du refuge. Douze choses sont à réparer.
  - en : The monsters have fled into the forest. Everyone has left the shelter. Twelve things need repair.
  - de : Die Monster sind in den Wald geflohen. Alle sind wieder aus dem Unterschlupf heraus. Zwölf Schäden sind zu reparieren.

- Le village reprend. Rien n’a changé.
  - en : The village is back. Nothing has changed.
  - de : Das Dorf macht weiter. Nichts hat sich geändert.

- Le village reprend. Les pièces reviennent le 5 janvier. Aucun monstre avant le 8 janvier.
  - en : The village is back. Coins come back on 5 January. No monsters before 8 January.
  - de : Das Dorf macht weiter. Die Taler kommen am 5. Januar zurück. Keine Monster vor dem 8. Januar.

- Le village reprend. Les monstres attendaient dans le brouillard. Ils sont là.
  - en : The village is back. The monsters were waiting in the fog. They are here.
  - de : Das Dorf macht weiter. Die Monster haben im Nebel gewartet. Sie sind da.

- Un renseignement, et des lanternes offertes. Elles servent dès que la forge est debout.
  - en : A tip, and free lanterns. They work as soon as the forge is standing.
  - de : Ein Hinweis und geschenkte Laternen. Sie wirken, sobald die Schmiede steht.

- Des planches : 25 pièces de moins sur ta prochaine réparation.
  - en : Planks: 25 coins off your next repair.
  - de : Bretter: 25 Taler weniger bei deiner nächsten Reparatur.

- Un renseignement : par où viendra la vague, donc des lanternes déjà posées.
  - en : A tip: where the wave will come from. Lanterns are already in place.
  - de : Ein Hinweis: woher die Welle kommt. Die Laternen stehen schon.

- Un voyageur : une rencontre, parfois un lieu caché ou un nouvel habitant.
  - en : A traveller: an encounter, sometimes a hidden place or a new villager.
  - de : Jemand auf der Durchreise. Manchmal bringt das einen versteckten Ort oder ein neues Gesicht.

- Une trouvaille de cette route, à garder dans ton carnet.
  - en : A find from this road, to keep in your notebook.
  - de : Ein Fund von dieser Straße, für dein Heft.

- Un récit de la route.
  - en : A tale from the road.
  - de : Eine Geschichte von unterwegs.

## Ce qu’apporte chaque niveau

- la tour de guet, niveau 1 : sa lumière arrête 4 monstres
  - en : the watchtower: its light stops 4 monsters
  - de : der Wachturm: sein Licht hält 4 Monster auf

- la tour de guet, niveau 2 : sa lumière arrête 12 monstres
  - en : the watchtower: its light stops 12 monsters
  - de : der Wachturm: sein Licht hält 12 Monster auf

- la tour de guet, niveau 3 : sa lumière arrête 21 monstres
  - en : the watchtower: its light stops 21 monsters
  - de : der Wachturm: sein Licht hält 21 Monster auf

- le rempart, niveau 1 : bois : retient 3 monstres
  - en : the rampart: wood: holds back 3 monsters
  - de : der Wall: Holz: hält 3 Monster auf

- le rempart, niveau 2 : pierre : retient 10 monstres
  - en : the rampart: stone: holds back 10 monsters
  - de : der Wall: Stein: hält 10 Monster auf

- le rempart, niveau 3 : pierre et fer : retient 16 monstres
  - en : the rampart: stone and iron: holds back 16 monsters
  - de : der Wall: Stein und Eisen: hält 16 Monster auf

- l'auberge, niveau 1 : l'aventurier passe, une semaine sur deux
  - en : the inn: the adventurer stops by, every other week
  - de : das Gasthaus: der Abenteurer kommt alle zwei Wochen vorbei

- l'auberge, niveau 2 : il laisse le choix entre deux quêtes
  - en : the inn: you choose between two quests
  - de : das Gasthaus: du wählst zwischen zwei Quests

- l'auberge, niveau 3 : ses quêtes mènent à un lieu caché
  - en : the inn: the quests lead to a hidden place
  - de : das Gasthaus: seine Quests führen an einen versteckten Ort

- la forge, niveau 1 : Thaïs vend des lanternes et des clochettes, 10 % plus fortes
  - en : the forge: Thaïs sells lanterns and little bells, 10% stronger
  - de : die Schmiede: Thaïs verkauft Laternen und Glöckchen, 10 % stärker

- la forge, niveau 2 : elle vend aussi des braises ; pièges 20 % plus forts
  - en : the forge: she also sells embers; traps are 20% stronger
  - de : die Schmiede: sie verkauft auch Glut; Fallen sind 20 % stärker

- la forge, niveau 3 : pièges 30 % plus forts
  - en : the forge: traps are 30% stronger
  - de : die Schmiede: Fallen sind 30 % stärker

- l'écurie, niveau 1 : un habitant part en expédition
  - en : the stable: one villager leaves on an expedition
  - de : der Stall: jemand geht auf Expedition

- l'écurie, niveau 2 : on choisit où il va
  - en : the stable: you choose where they go
  - de : der Stall: du wählst das Ziel

- l'écurie, niveau 3 : deux habitants partent à la fois
  - en : the stable: two villagers are away at the same time
  - de : der Stall: zwei sind gleichzeitig unterwegs

- l'infirmerie, niveau 1 : réparer coûte 20 % de moins
  - en : the infirmary: repairs cost 20% less
  - de : die Krankenstube: Reparaturen kosten 20 % weniger

- l'infirmerie, niveau 2 : 35 % de moins
  - en : the infirmary: 35% less
  - de : die Krankenstube: 35 % weniger

- l'infirmerie, niveau 3 : 50 % de moins
  - en : the infirmary: 50% less
  - de : die Krankenstube: 50 % weniger

- la tanière du renard, niveau 1 : un premier tour
  - en : the fox’s den: a first trick
  - de : der Fuchsbau: ein erstes Kunststück

- la tanière du renard, niveau 2 : il suit une piste vers un lieu oublié
  - en : the fox’s den: it follows a trail to a forgotten place
  - de : der Fuchsbau: er folgt einer Spur an einen vergessenen Ort

- la tanière du renard, niveau 3 : un tour à deux avec un habitant
  - en : the fox’s den: a trick with one of the villagers
  - de : der Fuchsbau: ein Kunststück zu zweit mit jemandem aus dem Dorf

- le marché, niveau 1 : deux styles, qui changent chaque semaine
  - en : the market: two styles, new ones every week
  - de : der Markt: zwei Stile, jede Woche andere

- le marché, niveau 2 : quatre styles, qui changent chaque semaine
  - en : the market: four styles, new ones every week
  - de : der Markt: vier Stile, jede Woche andere

- le marché, niveau 3 : huit styles
  - en : the market: eight styles
  - de : der Markt: acht Stile

## Les petites choses

- {a} et {b} portent une poutre. Pas dans le même sens.
  - en : {a} and {b} are carrying a beam. In opposite directions.
  - de : {a} und {b} tragen einen Balken. In verschiedene Richtungen.

- {a} et {b} portent le même panier, au même pas.
  - en : {a} and {b} are carrying the same basket, in step.
  - de : {a} und {b} tragen denselben Korb, im Gleichschritt.

- {a} apporte de l’eau à {b}.
  - en : {a} brings {b} some water.
  - de : {a} bringt {b} Wasser.

- {a} raconte une histoire à {b}. La fin change encore.
  - en : {a} is telling {b} a story. The ending has changed again.
  - de : {a} erzählt {b} eine Geschichte. Der Schluss ist wieder anders.

- {a} montre un nuage à {b}. Ce n’est jamais le bon.
  - en : {a} points out a cloud to {b}. It’s never the right one.
  - de : {a} zeigt {b} eine Wolke. Es ist nie die richtige.

- {a} et {b} bavardent en plein milieu du chemin.
  - en : {a} and {b} are chatting right in the middle of the path.
  - de : {a} und {b} plaudern mitten auf dem Weg.

- {a} imite la démarche {de b}. {b} s’en aperçoit.
  - en : {a} is copying {de b} walk. {b} notices.
  - de : {a} macht {de b} Gang nach. {b} merkt es.

- {a} et {b} veulent le même banc. Il y a deux places.
  - en : {a} and {b} want the same bench. It seats two.
  - de : {a} und {b} wollen dieselbe Bank. Es ist Platz für zwei.

- {a} garde une place à {b} près du feu.
  - en : {a} is saving {b} a seat by the fire.
  - de : {a} hält {b} einen Platz am Feuer frei.

- {a} prête son marteau à {b}, avec trois conseils.
  - en : {a} lends {b} a hammer, along with three pieces of advice.
  - de : {a} leiht {b} einen Hammer, mit drei Ratschlägen dazu.

- {a} balaie vers la gauche, {b} vers la droite.
  - en : {a} sweeps to the left, {b} sweeps to the right.
  - de : {a} fegt nach links, {b} nach rechts.

- {a} salue {b} de loin. {b} se retourne pour voir qui.
  - en : {a} waves at {b} from afar. {b} turns round to see who.
  - de : {a} winkt {b} von Weitem zu. {b} schaut, wer gemeint ist.

- {a} et {b} comptent les mouettes. Les deux comptes diffèrent.
  - en : {a} and {b} are counting the gulls. They get different numbers.
  - de : {a} und {b} zählen die Möwen. Die Zahlen sind verschieden.

- {a} cherche {b}. {b} cherche {a}.
  - en : {a} is looking for {b}. {b} is looking for {a}.
  - de : {a} sucht {b}. {b} sucht {a}.

- {a} partage son pain avec {b}.
  - en : {a} shares some bread with {b}.
  - de : {a} teilt das Brot mit {b}.

- {a} et {b} font la course jusqu’au puits.
  - en : {a} and {b} are racing to the well.
  - de : {a} und {b} laufen um die Wette zum Brunnen.

- {a} remonte un seau. {b} encourage beaucoup.
  - en : {a} is pulling up a bucket. {b} is doing a lot of cheering.
  - de : {a} zieht einen Eimer hoch. {b} feuert kräftig an.

- {a} et {b} plient un drap. Le vent veut aider.
  - en : {a} and {b} are folding a sheet. The wind wants to help.
  - de : {a} und {b} falten ein Laken. Der Wind will helfen.

- {a} et {b} trient des pierres : les plates, et les autres.
  - en : {a} and {b} are sorting stones: flat ones, and the others.
  - de : {a} und {b} sortieren Steine: die flachen und die anderen.

- {a} et {b} rient. On ne saura pas pourquoi.
  - en : {a} and {b} are laughing. We’ll never know why.
  - de : {a} und {b} lachen. Warum, erfahren wir nie.

- {a} fend du bois. {b} range et compte tout haut.
  - en : {a} splits the wood. {b} stacks it, counting out loud.
  - de : {a} spaltet Holz. {b} stapelt es und zählt laut mit.

- {a} apprend à {b} à siffler. Ce sera long.
  - en : {a} is teaching {b} to whistle. This will take a while.
  - de : {a} bringt {b} das Pfeifen bei. Das dauert noch.

- {a} et {b} cherchent le balai. {a} le tient.
  - en : {a} and {b} are looking for the broom. {a} is holding it.
  - de : {a} und {b} suchen den Besen. {a} hält ihn in der Hand.

- {a} rend à {b} un seau emprunté l’an dernier.
  - en : {a} gives {b} back a bucket borrowed last year.
  - de : {a} gibt {b} einen Eimer zurück, geliehen im letzten Jahr.

- {a} et {b} regardent la route sans rien dire.
  - en : {a} and {b} are watching the road, without a word.
  - de : {a} und {b} schauen auf die Straße, ganz ohne Worte.

- {a} montre un raccourci à {b}. Il est plus long.
  - en : {a} shows {b} a shortcut. It’s longer.
  - de : {a} zeigt {b} eine Abkürzung. Sie ist länger.

- {a} fait la sieste. {b} monte la garde.
  - en : {a} is having a nap. {b} is standing guard.
  - de : {a} macht ein Nickerchen. {b} hält Wache.

- {a} et {b} goûtent la soupe. Il manque quelque chose.
  - en : {a} and {b} taste the soup. Something’s missing.
  - de : {a} und {b} probieren die Suppe. Irgendetwas fehlt.

- {a} regarde passer le village depuis le banc.
  - en : {a} is watching the village go by from the bench.
  - de : {a} schaut von der Bank aus dem Dorf zu.

- {a} répète une phrase importante, sans personne en face.
  - en : {a} is rehearsing something important, with nobody there.
  - de : {a} übt einen wichtigen Satz, ganz ohne Publikum.

- {a} trouve une pierre parfaite et la met de côté.
  - en : {a} finds a perfect stone and puts it aside.
  - de : {a} findet einen perfekten Stein. Der kommt beiseite.

- {a} fait deux fois le tour du puits. Pour vérifier.
  - en : {a} walks round the well twice. Just to check.
  - de : {a} geht zweimal um den Brunnen. Zur Sicherheit.

- {a} chante en balayant. L’air n’existe pas.
  - en : {a} is singing while sweeping. The tune doesn’t exist.
  - de : {a} singt beim Fegen. Das Lied gibt es gar nicht.

- {a} change trois fois de place autour du feu.
  - en : {a} changes seats around the fire three times.
  - de : {a} wechselt am Feuer dreimal den Platz.

- {a} cherche quelque chose, oublie quoi, et cherche encore.
  - en : {a} looks for something, forgets what, and keeps looking.
  - de : {a} sucht etwas, vergisst was, und sucht weiter.

- {a} range les bûches par taille, puis par couleur.
  - en : {a} is sorting the logs by size, then by colour.
  - de : {a} ordnet die Holzscheite nach Größe, dann nach Farbe.

- {a} fait la sieste au soleil.
  - en : {a} is having a nap in the sun.
  - de : {a} macht ein Nickerchen in der Sonne.

- {a} tape sur un seau, écoute, et recommence.
  - en : {a} taps a bucket, listens, and starts again.
  - de : {a} klopft auf einen Eimer, lauscht und klopft wieder.

- {a} traverse la place en évitant toutes les ombres.
  - en : {a} is crossing the square without stepping on a single shadow.
  - de : {a} geht über den Platz, ohne einen Schatten zu berühren.

- {a} fait un discours au tas de bois.
  - en : {a} is giving a speech to the woodpile.
  - de : {a} hält eine Rede vor dem Holzstapel.

- {a} pose une pierre sur le muret. Il y en a déjà sept.
  - en : {a} puts a stone on the low wall. There are seven already.
  - de : {a} legt einen Stein auf das Mäuerchen. Sieben liegen schon da.

- {a} étend son linge et recule pour admirer.
  - en : {a} hangs out the washing and steps back to admire it.
  - de : {a} hängt Wäsche auf und tritt zurück, um sie zu bewundern.

- Isaure parle à une bûche qui ne veut pas prendre.
  - en : Isaure is talking to a log that won’t catch.
  - de : Isaure redet mit einem Holzscheit, das nicht brennen will.

- Isaure part devant, regarde, et revient. Rien. C’est bon signe.
  - en : Isaure goes ahead, looks, and comes back. Nothing. That’s a good sign.
  - de : Isaure geht voraus, schaut und kommt zurück. Nichts. Ein gutes Zeichen.

- Joren annonce une grande nouvelle. Tout le monde la connaît.
  - en : Joren announces big news. Everyone knows it already.
  - de : Joren verkündet eine große Neuigkeit. Alle kennen sie schon.

- Joren traverse la place sans perdre une goutte.
  - en : Joren crosses the square without spilling a drop.
  - de : Joren geht über den Platz und verschüttet keinen Tropfen.

- Marthe aligne ses plants et surveille qui marche où.
  - en : Marthe lines up her seedlings and watches where people step.
  - de : Marthe richtet ihre Setzlinge aus und passt auf alle Füße auf.

- Marthe arrache une mauvaise herbe et lui explique pourquoi.
  - en : Marthe pulls up a weed and explains why.
  - de : Marthe zupft ein Unkraut aus und erklärt ihm, warum.

- Lison dépose un pain devant chaque porte.
  - en : Lison leaves a loaf at every door.
  - de : Lison legt vor jede Tür ein Brot.

- Lison tape sous un pain et écoute. Il répond.
  - en : Lison taps the bottom of a loaf and listens. It answers.
  - de : Lison klopft unten an ein Brot und lauscht. Es antwortet.

- Tomaz recule de six pas, penche la tête, et revient.
  - en : Tomaz takes six steps back, tilts his head, and returns.
  - de : Tomaz geht sechs Schritte zurück, neigt den Kopf und kommt wieder.

- Thaïs remercie son marteau à la fin du travail.
  - en : Thaïs thanks her hammer when the work is done.
  - de : Thaïs bedankt sich nach der Arbeit bei ihrem Hammer.

- Odile offre une pomme à chaque personne qu’elle croise.
  - en : Odile gives an apple to everyone she meets.
  - de : Odile schenkt allen, die sie trifft, einen Apfel.

- Solène ferme les yeux et devine qui passe.
  - en : Solène closes her eyes and guesses who’s walking past.
  - de : Solène schließt die Augen und rät, wer vorbeigeht.

- Cyprien vend un trou. Le seau autour est offert.
  - en : Cyprien is selling a hole. The bucket around it is free.
  - de : Cyprien verkauft ein Loch. Den Eimer drumherum gibt es gratis.

- Sacha parie son dessert et le perd.
  - en : Sacha bets a dessert and loses it.
  - de : Sacha wettet um den Nachtisch. Und verliert.

- Sacha porte un panier en marchant à cloche-pied.
  - en : Sacha is carrying a basket, hopping on one foot.
  - de : Sacha trägt einen Korb und hüpft dabei auf einem Bein.

- Basile appelle à table. La moitié du village attendait déjà.
  - en : Basile calls everyone to the table. Half the village was already waiting.
  - de : Basile ruft zu Tisch. Das halbe Dorf wartet schon.

- Ruben fait de grands signes à quelqu’un qui ne regarde pas.
  - en : Ruben is waving wildly at someone who isn’t looking.
  - de : Ruben winkt mit beiden Armen. Niemand schaut hin.

- Nine suit {a} en posant ses pieds dans ses pas.
  - en : Nine is following {a}, stepping in each footprint.
  - de : Nine folgt {a} und tritt genau in jede Fußspur.

- Gil écoute le chemin : une charrette, dans une heure.
  - en : Gil listens to the path: a cart, in an hour.
  - de : Gil lauscht am Weg: ein Karren, in einer Stunde.

- Maïa fait grincer la porte de l’auberge, en rythme.
  - en : Maïa is making the inn door creak, in rhythm.
  - de : Maïa lässt die Tür vom Gasthaus knarren, im Takt.

- Anselme écrit : « Rien à signaler. » Il souligne.
  - en : Anselme writes: “Nothing to report.” He underlines it.
  - de : Anselme schreibt: „Nichts zu berichten.“ Er unterstreicht es.

- Anselme demande l’heure à {a}, puis la corrige.
  - en : Anselme asks {a} the time, then corrects it.
  - de : Anselme fragt {a} nach der Uhrzeit und verbessert sie dann.

- Les mouettes tournent au-dessus des toits.
  - en : The gulls are circling above the roofs.
  - de : Die Möwen kreisen über den Dächern.

- Une mouette vole un bout de pain à {a}.
  - en : A gull steals a bit of bread from {a}.
  - de : Eine Möwe klaut {a} ein Stück Brot.

- Le renard traverse la place, un pain dans la gueule.
  - en : The fox crosses the square with a loaf in its mouth.
  - de : Der Fuchs läuft über den Platz, ein Brot im Maul.

- Le renard dort devant la porte d’Isaure. Elle marche doucement.
  - en : The fox is asleep at Isaure’s door. She walks softly.
  - de : Der Fuchs schläft vor Isaures Tür. Sie geht ganz leise.

- Deux renardeaux regardent le feu depuis les buissons.
  - en : Two fox cubs are watching the fire from the bushes.
  - de : Zwei Fuchswelpen schauen aus den Büschen zum Feuer.

- Un hérisson traverse le chemin. {a} attend qu’il ait fini.
  - en : A hedgehog is crossing the path. {a} waits for it to finish.
  - de : Ein Igel überquert den Weg. {a} wartet, bis er drüben ist.

- Une oie suit {a} depuis ce matin. Elle a un plan.
  - en : A goose has been following {a} since this morning. It has a plan.
  - de : Eine Gans folgt {a} seit heute Morgen. Sie hat einen Plan.

- Un chat inconnu choisit les genoux {de a}.
  - en : A cat nobody knows picks {de a} lap.
  - de : Eine fremde Katze sucht sich {de a} Schoß aus.

- Une chouette se pose sur le vieux mur.
  - en : An owl lands on the old wall.
  - de : Eine Eule setzt sich auf die alte Mauer.

- Un cerf s’arrête au bord du bois, puis s’en va.
  - en : A stag stops at the edge of the woods, then leaves.
  - de : Ein Hirsch bleibt am Waldrand stehen, dann geht er.

- Une famille de canards traverse la place en file.
  - en : A family of ducks is crossing the square in single file.
  - de : Eine Entenfamilie watschelt im Gänsemarsch über den Platz.

- Une grenouille s’installe dans un seau de Joren.
  - en : A frog moves into one of Joren’s buckets.
  - de : Ein Frosch zieht in einen von Jorens Eimern ein.

- Un écureuil cache une noix dans la charrette.
  - en : A squirrel hides a nut in the cart.
  - de : Ein Eichhörnchen versteckt eine Nuss im Karren.

- Un papillon se pose sur l’épaule {de a}. {a} ne bouge plus.
  - en : A butterfly lands on {de a} shoulder. {a} stops moving.
  - de : Ein Schmetterling setzt sich auf {de a} Schulter. {a} hält still.

- Les hirondelles reviennent sous le même toit.
  - en : The swallows are back, under the same roof.
  - de : Die Schwalben sind zurück, unter demselben Dach.

- Le héron a retrouvé ses couleurs. Il boit au bord du lac.
  - en : The heron has its colours back. It’s drinking by the lake.
  - de : Der Reiher hat seine Farben wieder. Er trinkt am See.

- Des fleurs poussent entre les pavés. {a} passe à côté.
  - en : Flowers are growing between the cobbles. {a} walks around them.
  - de : Zwischen den Pflastersteinen wachsen Blumen. {a} geht außen herum.

- Marthe sort ses semis au soleil, puis les rentre.
  - en : Marthe takes her seedlings out into the sun, then back in.
  - de : Marthe stellt ihre Setzlinge in die Sonne, dann wieder hinein.

- {a} et {b} secouent les draps de tout l’hiver.
  - en : {a} and {b} are shaking a whole winter out of the sheets.
  - de : {a} und {b} schütteln den ganzen Winter aus den Laken.

- {a} remet un nid tombé à sa place.
  - en : {a} puts a fallen nest back in its place.
  - de : {a} setzt ein heruntergefallenes Nest wieder an seinen Platz.

- {a} appelle tout le monde pour un bourgeon.
  - en : {a} calls everyone over to see a bud.
  - de : {a} ruft alle zusammen, wegen einer Knospe.

- Grand ménage : {a} balaie, {b} salit juste derrière.
  - en : Spring cleaning: {a} sweeps, {b} makes a mess just behind.
  - de : Frühjahrsputz: {a} fegt, {b} macht gleich dahinter wieder schmutzig.

- {a} trempe ses pieds dans le lac.
  - en : {a} is cooling both feet in the lake.
  - de : {a} hält beide Füße in den See.

- {a} et {b} se partagent un tout petit coin d’ombre.
  - en : {a} and {b} are sharing a very small patch of shade.
  - de : {a} und {b} teilen sich ein winziges Stück Schatten.

- {a} dort dehors, près du feu éteint.
  - en : {a} is sleeping outside, by the cold fire.
  - de : {a} schläft draußen, neben dem erloschenen Feuer.

- Marthe distribue ses légumes. Elle en a beaucoup trop.
  - en : Marthe is giving away vegetables. She has far too many.
  - de : Marthe verteilt ihr Gemüse. Sie hat viel zu viel davon.

- On mange dehors. {a} raconte, {b} ressert.
  - en : Dinner outside. {a} tells the stories, {b} serves seconds.
  - de : Heute wird draußen gegessen. {a} erzählt, {b} schöpft nach.

- Des lucioles s’allument au bord du bois.
  - en : Fireflies are lighting up at the edge of the woods.
  - de : Am Waldrand leuchten Glühwürmchen auf.

- {a} arrose {b}. {b} avait un seau aussi.
  - en : {a} splashes {b}. {b} had a bucket too.
  - de : {a} spritzt {b} nass. {b} hat auch einen Eimer.

- {a} balaie les feuilles. Le vent les remet.
  - en : {a} sweeps up the leaves. The wind puts them back.
  - de : {a} fegt das Laub zusammen. Der Wind verteilt es wieder.

- {a} et {b} rentrent du bois pour l’hiver.
  - en : {a} and {b} are bringing in wood for the winter.
  - de : {a} und {b} holen Holz für den Winter herein.

- Odile a ramassé tant de pommes qu’elle en sème.
  - en : Odile picked so many apples that she’s leaving a trail.
  - de : Odile hat so viele Äpfel, dass sie unterwegs welche verliert.

- Un vol d’oies passe vers le sud. {a} leur dit au revoir.
  - en : Geese are flying south. {a} waves them goodbye.
  - de : Wildgänse ziehen nach Süden. {a} winkt zum Abschied.

- {a} montre un champignon à {b}. {b} dit non, vite.
  - en : {a} shows {b} a mushroom. {b} says no, quickly.
  - de : {a} zeigt {b} einen Pilz. {b} sagt schnell Nein.

- {a} met la paille à l’abri, brin après brin.
  - en : {a} is moving the straw indoors, one stalk at a time.
  - de : {a} bringt das Stroh ins Trockene, Halm für Halm.

- {a} tourne la confiture. {b} défend la louche.
  - en : {a} is stirring the jam. {b} is guarding the ladle.
  - de : {a} rührt die Marmelade. {b} verteidigt die Kelle.

- Première neige. {a} hésite à marcher dessus.
  - en : First snow. {a} doesn’t dare step on it.
  - de : Der erste Schnee. {a} traut sich kaum hinein.

- Un bonhomme de neige ressemble beaucoup à {a}.
  - en : A snowman looks a lot like {a}.
  - de : Ein Schneemann sieht {a} sehr ähnlich.

- {a} casse la glace d’un seau avec le coude.
  - en : {a} breaks the ice in a bucket with an elbow.
  - de : {a} bricht das Eis im Eimer mit dem Ellbogen.

- {a} et {b} poussent les bancs plus près du feu.
  - en : {a} and {b} are pushing the benches closer to the fire.
  - de : {a} und {b} schieben die Bänke näher ans Feuer.

- Nine attrape des flocons avec la langue.
  - en : Nine is catching snowflakes on her tongue.
  - de : Nine fängt Schneeflocken mit der Zunge.

- La soupe est épaisse. La louche {de a} tient debout.
  - en : The soup is thick. {de a} ladle stands up on its own.
  - de : Die Suppe ist dick. {de a} Kelle bleibt darin stehen.

- {a} porte trois manteaux et ne peut plus s’asseoir.
  - en : {a} is wearing three coats and can’t sit down any more.
  - de : {a} trägt drei Mäntel und kann nicht mehr sitzen.

- Joren tire le premier seau du jour.
  - en : Joren draws the first bucket of the day.
  - de : Joren schöpft den ersten Eimer des Tages.

- {a} et {b} se croisent très tôt. Personne ne parle encore.
  - en : {a} and {b} meet very early. Nobody’s talking yet.
  - de : {a} und {b} begegnen sich sehr früh. Noch redet niemand.

- {a} s’étire longtemps devant sa porte.
  - en : {a} is having a long stretch on the doorstep.
  - de : {a} streckt sich lange vor der Haustür.

- Une fenêtre s’allume, puis toutes les autres.
  - en : One window lights up, then all the others.
  - de : Ein Fenster leuchtet auf, dann alle anderen.

- Isaure compte les fenêtres allumées. Le compte est bon.
  - en : Isaure is counting the lit windows. They’re all there.
  - de : Isaure zählt die hellen Fenster. Alle sind da.

- {a} raccompagne {b} avec une lanterne.
  - en : {a} walks {b} home with a lantern.
  - de : {a} bringt {b} mit einer Laterne nach Hause.

- On chante autour du feu. {a} chante faux, et fort.
  - en : Singing around the fire. {a} is off-key, and loud.
  - de : Am Feuer wird gesungen. {a} singt falsch, dafür laut.

- {a} fait un lapin avec son ombre. {b} fait un loup.
  - en : {a} makes a shadow rabbit. {b} makes a wolf.
  - de : {a} macht einen Schattenhasen. {b} macht einen Wolf.

- {a} ne dort pas et tient compagnie au feu.
  - en : {a} can’t sleep, and is keeping the fire company.
  - de : {a} kann nicht schlafen und leistet dem Feuer Gesellschaft.

- Une lanterne fait le tour du village. C’est {a}.
  - en : A lantern is going round the village. It’s {a}.
  - de : Eine Laterne wandert durchs Dorf. Das ist {a}.

- Une étoile filante. {a} fait un vœu et le garde.
  - en : A shooting star. {a} makes a wish and keeps it secret.
  - de : Eine Sternschnuppe. {a} wünscht sich etwas und verrät es nicht.

- Quelqu’un ronfle très fort. {a} accuse {b}.
  - en : Someone is snoring very loudly. {a} blames {b}.
  - de : Jemand schnarcht sehr laut. {a} beschuldigt {b}.

- {a} et {b} s’abritent sous une seule gerbe.
  - en : {a} and {b} are sheltering under a single sheaf.
  - de : {a} und {b} stehen zu zweit unter einer einzigen Garbe.

- {a} sort tous les seaux. La pluie travaille.
  - en : {a} puts out every bucket. The rain does the work.
  - de : {a} stellt alle Eimer raus. Den Rest macht der Regen.

- Un arc-en-ciel se pose au bord du lac.
  - en : A rainbow comes down at the edge of the lake.
  - de : Am Ufer des Sees steht ein Regenbogen.

- {a} saute dans une flaque et vérifie que personne n’a vu.
  - en : {a} jumps in a puddle, then checks that nobody saw.
  - de : {a} springt in eine Pfütze und schaut, ob jemand zusieht.

- Le vent emporte un drap. {a} court derrière.
  - en : The wind takes a sheet. {a} runs after it.
  - de : Der Wind nimmt ein Laken mit. {a} rennt hinterher.

- {a} marche contre le vent et n’avance presque pas.
  - en : {a} is walking into the wind and hardly moving.
  - de : {a} geht gegen den Wind und kommt kaum voran.

- Dans la brume, {a} salue un poteau.
  - en : In the mist, {a} says hello to a post.
  - de : Im Nebel grüßt {a} einen Pfosten.

- {a} et {b} se parlent dans la brume, sans se voir.
  - en : {a} and {b} are talking in the mist, without seeing each other.
  - de : {a} und {b} reden im Nebel, ohne sich zu sehen.

- {a} lance de la neige à {b}. {b} avait commencé.
  - en : {a} throws snow at {b}. {b} started it.
  - de : {a} wirft Schnee auf {b}. {b} hat angefangen.

- {a} ouvre un petit chemin dans la neige.
  - en : {a} is clearing a small path through the snow.
  - de : {a} fegt einen kleinen Weg durch den Schnee.

- L’orage gronde. {a} compte entre l’éclair et le bruit.
  - en : Thunder. {a} counts between the flash and the bang.
  - de : Ein Gewitter. {a} zählt zwischen Blitz und Donner.

- {a} fait le tour des toits après l’orage. Tout tient.
  - en : {a} checks every roof after the storm. They all held.
  - de : {a} prüft nach dem Gewitter jedes Dach. Alle haben gehalten.

- Grand soleil : tout le linge du village est dehors.
  - en : Bright sunshine: all the village washing is out.
  - de : Strahlende Sonne: Die ganze Wäsche des Dorfes hängt draußen.

- {a} teste chaque pierre pour trouver la plus chaude.
  - en : {a} is testing every stone to find the warmest.
  - de : {a} testet jeden Stein und sucht den wärmsten.

- {a} crie son nom dans le puits. Le puits répond.
  - en : {a} shouts a name into the well. The well shouts back.
  - de : {a} ruft einen Namen in den Brunnen. Der Brunnen antwortet.

- L’auberge sent la soupe. {a} passe devant quatre fois.
  - en : The inn smells of soup. {a} walks past four times.
  - de : Das Gasthaus duftet nach Suppe. {a} geht viermal vorbei.

- Un voyageur quitte l’auberge en chantant.
  - en : A traveller leaves the inn singing.
  - de : Ein Reisender verlässt singend das Gasthaus.

- {a} redresse l’enseigne de l’auberge. {b} la préférait avant.
  - en : {a} straightens the inn sign. {b} liked it better before.
  - de : {a} rückt das Wirtshausschild gerade. {b} mochte es schief lieber.

- {a} compte les toits depuis la tour. Il y en a plus.
  - en : {a} is counting roofs from the tower. There are more now.
  - de : {a} zählt vom Turm aus die Dächer. Es sind mehr geworden.

- {a} fait coucou depuis la tour. {b} répond avec le balai.
  - en : {a} waves from the tower. {b} waves back with the broom.
  - de : {a} winkt vom Turm. {b} winkt mit dem Besen zurück.

- Des étincelles sortent de la forge. {a} applaudit.
  - en : Sparks are flying out of the forge. {a} claps.
  - de : Aus der Schmiede sprühen Funken. {a} klatscht.

- {a} et {b} se réchauffent les mains à la forge.
  - en : {a} and {b} are warming their hands at the forge.
  - de : {a} und {b} wärmen sich an der Schmiede die Hände.

- Le cheval n’avance pas sans sa pomme. {a} négocie.
  - en : The horse won’t move without its apple. {a} is negotiating.
  - de : Ohne Apfel geht das Pferd nicht weiter. {a} verhandelt.

- {a} porte du foin à l’écurie. La moitié arrive.
  - en : {a} is carrying hay to the stable. Half of it arrives.
  - de : {a} trägt Heu zum Stall. Die Hälfte kommt an.

- {a} va à l’infirmerie pour un bâillement.
  - en : {a} goes to the infirmary about a yawn.
  - de : {a} geht wegen eines Gähnens in die Krankenstube.

- {a} étend des draps blancs devant l’infirmerie.
  - en : {a} is hanging out white sheets outside the infirmary.
  - de : {a} hängt vor der Krankenstube weiße Laken auf.

- Le renard a posé un gant devant sa tanière.
  - en : The fox has left a glove outside its den.
  - de : Der Fuchs hat einen Handschuh vor seinen Bau gelegt.

- {a} achète un panier au marché, puis le revend à {b}.
  - en : {a} buys a basket at the market, then sells it to {b}.
  - de : {a} kauft auf dem Markt einen Korb und verkauft ihn {b}.

- Jour de marché. {a} porte les achats {de b}.
  - en : Market day. {a} is carrying {de b} shopping.
  - de : Markttag. {a} trägt {de b} Einkäufe.

- Une fleur pousse dans le rempart. {a} travaille autour.
  - en : A flower is growing in the rampart. {a} works around it.
  - de : Im Wall wächst eine Blume. {a} arbeitet drumherum.

- {a} fait le tour des remparts et tape sur chaque pierre.
  - en : {a} walks along the rampart, tapping every stone.
  - de : {a} geht den Wall ab und klopft auf jeden Stein.

- Une fournée sort du four. {a} et {b} arrivent en courant.
  - en : A batch comes out of the oven. {a} and {b} come running.
  - de : Frisches Brot kommt aus dem Ofen. {a} und {b} rennen los.

- Le four est encore chaud. {a} s’adosse et ferme les yeux.
  - en : The oven is still warm. {a} leans back and dozes off.
  - de : Der Backofen ist noch warm. {a} lehnt sich an und döst.

- Les ailes du moulin tournent. La tête {de a} aussi.
  - en : The sails of the mill are spinning. So is {de a} head.
  - de : Die Flügel der Mühle drehen sich. {de a} Kopf auch.

- {a} rapporte un sac du moulin, avec de la farine jusqu’aux cils.
  - en : {a} brings a sack from the mill, with flour everywhere.
  - de : Mehl bis zu den Wimpern: {a} kommt mit einem Sack aus der Mühle.

- {a} monte sur la scène, salue, et redescend.
  - en : {a} climbs onto the stage, bows, and climbs down again.
  - de : {a} steigt auf die Bühne, verbeugt sich und geht wieder.

- {a} et {b} répètent une pièce. Personne ne sait son texte.
  - en : {a} and {b} are rehearsing a play. Nobody knows the lines.
  - de : {a} und {b} proben ein Stück. Niemand kann den Text.

- Un grand monstre passe au-dessus du lac. Il ne s’arrête pas.
  - en : A big monster passes over the lake. It doesn’t stop.
  - de : Ein großes Monster zieht über den See. Es hält nicht an.

- Ruben tape sur sa casserole. C’était un nuage.
  - en : Ruben bangs on his saucepan. It was a cloud.
  - de : Ruben schlägt auf seinen Topf. Es war eine Wolke.

- {a} entend un bruit dans le bois. C’était une branche.
  - en : {a} hears a noise in the woods. It was a branch.
  - de : {a} hört etwas im Wald. Es war ein Ast.

- De grandes traces au bord du lac. Elles repartent.
  - en : Large tracks by the lake. They lead away again.
  - de : Große Spuren am See. Sie führen wieder weg.

- Un petit monstre regarde le village de loin, puis s’en va.
  - en : A small monster watches the village from afar, then leaves.
  - de : Ein kleines Monster schaut von Weitem zum Dorf, dann geht es.

- Exercice d’alerte : tout le monde à l’abri, sauf {a}.
  - en : Alarm drill: everyone’s in the shelter, except {a}.
  - de : Alarmübung: Alle sind im Unterschlupf, außer {a}.

- {a} monte la garde avec une louche.
  - en : {a} is standing guard with a ladle.
  - de : {a} hält Wache, mit einer Kelle.

- Le feu baisse d’un coup, puis repart. Isaure ne dit rien.
  - en : The fire drops suddenly, then picks up. Isaure says nothing.
  - de : Das Feuer wird plötzlich klein, dann wieder groß. Isaure sagt nichts.

- {a} vérifie la porte du refuge. {b} vérifie {a}.
  - en : {a} is checking the shelter door. {b} is checking {a}.
  - de : {a} prüft die Tür vom Unterschlupf. {b} prüft {a}.

- {a} fait un tour de place en courant, pour t’imiter.
  - en : {a} runs a lap of the square, just like you.
  - de : {a} läuft eine Runde um den Platz, so wie du.

- {a} te salue, puis {b}, puis tout le village.
  - en : {a} waves at you, then {b}, then the whole village.
  - de : {a} grüßt dich, dann {b}, dann das ganze Dorf.

- {a} montre ses muscles à {b}. {b} cherche lesquels.
  - en : {a} shows {b} some muscles. {b} asks where.
  - de : {a} zeigt {b} ein paar Muskeln. {b} fragt, wo.

- {a} s’étire au milieu de la place, très au sérieux.
  - en : {a} is stretching in the middle of the square, very seriously.
  - de : {a} dehnt sich mitten auf dem Platz, mit großem Ernst.

- {a} a posé un seau d’eau fraîche pour toi.
  - en : {a} has left you a bucket of cool water.
  - de : {a} hat dir einen Eimer frisches Wasser hingestellt.

- Isaure ajoute une bûche en ton honneur. Elle niera.
  - en : Isaure adds a log in your honour. She’ll deny it.
  - de : Isaure legt dir zu Ehren Holz nach. Sie wird es abstreiten.

- Jour lent. {a} n’a rien fait, et c’est réussi.
  - en : A slow day. {a} did nothing, and did it well.
  - de : Ein langsamer Tag. {a} hat nichts getan, und das sehr gut.

- {a} et {b} ont passé la journée sur le banc.
  - en : {a} and {b} have spent the whole day on the bench.
  - de : {a} und {b} haben den Tag auf der Bank verbracht.

- Personne ne court. Même le feu prend son temps.
  - en : Nobody’s in a hurry. Even the fire is taking its time.
  - de : Niemand hat es eilig. Sogar das Feuer lässt sich Zeit.

- {a} remet tout à demain, et s’assoit.
  - en : {a} puts everything off until tomorrow, and sits down.
  - de : {a} verschiebt alles auf morgen und setzt sich hin.

- {a} apprend à {b} à ne rien faire. {b} a un vrai talent.
  - en : {a} is teaching {b} to do nothing. {b} has a real gift.
  - de : {a} zeigt {b}, wie man nichts tut. {b} hat echtes Talent.

- Isaure et Joren mangent côte à côte, sans parler.
  - en : Isaure and Joren are eating side by side, without talking.
  - de : Isaure und Joren essen nebeneinander, ohne zu reden.

- Nine garde le feu. Isaure fait semblant de dormir.
  - en : Nine is minding the fire. Isaure is pretending to sleep.
  - de : Nine hütet das Feuer. Isaure tut so, als ob sie schläft.

- Joren joue du seau. Sacha bat des mains, à côté du rythme.
  - en : Joren drums on a bucket. Sacha claps along, off the beat.
  - de : Joren trommelt auf dem Eimer. Sacha klatscht mit, neben dem Takt.

- Marthe laisse un ver à son rouge-gorge. Par hasard.
  - en : Marthe leaves a worm for her robin. By accident.
  - de : Marthe lässt ihrem Rotkehlchen einen Wurm liegen. Ganz zufällig.

- Nine arrose son rang. Marthe arrose le reste.
  - en : Nine is watering her row. Marthe is watering the rest.
  - de : Nine gießt ihre Reihe. Marthe gießt den Rest.

- Lison vend d’abord les pains de Nine.
  - en : Lison sells Nine’s loaves first.
  - de : Lison verkauft zuerst die Brote von Nine.

- Tomaz tend un marteau. Thaïs le demandait justement.
  - en : Tomaz holds out a hammer. Thaïs was just about to ask.
  - de : Tomaz reicht einen Hammer. Genau den wollte Thaïs gerade haben.

- Basile met une place pour Odile avant de la voir.
  - en : Basile sets a place for Odile before he even sees her.
  - de : Basile deckt für Odile, bevor er sie überhaupt sieht.

- Basile redemande de sa tisane préférée. Solène met de l’eau à chauffer.
  - en : Basile asks for his favourite herbal tea again. Solène heats the water.
  - de : Basile möchte noch einmal seinen Lieblingstee. Solène setzt Wasser auf.

- Cyprien demande un prix à Nine. Elle répond en cailloux.
  - en : Cyprien asks Nine for a price. She answers in pebbles.
  - de : Cyprien fragt Nine nach einem Preis. Sie antwortet in Kieselsteinen.

- Nine explique les règles. Sacha découvre son propre jeu.
  - en : Nine is explaining the rules. News to Sacha, who invented the game.
  - de : Nine erklärt die Regeln. Sacha lernt das eigene Spiel kennen.

- Ruben et Nine guettent ensemble. Elle voit tout en premier.
  - en : Ruben and Nine keep watch together. She sees everything first.
  - de : Ruben und Nine halten zusammen Ausschau. Sie sieht alles zuerst.

- Isaure et Gil reviennent du lac. Isaure sourit presque.
  - en : Isaure and Gil are back from the lake. Isaure is almost smiling.
  - de : Isaure und Gil kommen vom See zurück. Isaure lächelt fast.

- Maïa joue, Thaïs frappe. {a} marche en mesure sans le vouloir.
  - en : Maïa plays, Thaïs hammers. {a} is walking in time, unknowingly.
  - de : Maïa spielt, Thaïs hämmert. {a} geht im Takt, ohne es zu merken.

- Anselme dicte, Nine écrit. Elle corrige Anselme.
  - en : Anselme dictates, Nine writes. She corrects Anselme.
  - de : Anselme diktiert, Nine schreibt. Sie verbessert Anselme.

## Les phrases du jeu

- en : The village will have water. It’s a gift.
  - de : Das Dorf bekommt Wasser. Das ist geschenkt.

- en : The well is repaired. The village has water.
  - de : Der Brunnen ist repariert. Das Dorf hat Wasser.

- en : The villagers are repairing the well.
  - de : Die Bewohner reparieren den Brunnen.

- en : The well
  - de : Der Brunnen

- en : A traveller stops by every two weeks and offers you a quest.
  - de : Alle zwei Wochen kommt jemand vorbei und bietet dir eine Quest an.

- en : The traveller lets you choose between two quests.
  - de : Du kannst zwischen zwei Quests wählen.

- en : The quests lead to a hidden place.
  - de : Die Quests führen an einen versteckten Ort.

- en : The inn is open. A traveller will be here soon.
  - de : Das Gasthaus ist offen. Bald kommt jemand auf der Durchreise.

- en : The inn has a new wing and a gallery.
  - de : Das Gasthaus hat einen Anbau und eine Galerie.

- en : The inn is finished, with its vine and its dovecote.
  - de : Das Gasthaus ist fertig, mit Weinlaube und Taubenschlag.

- en : The inn
  - de : Das Gasthaus

- en : The villagers are building the inn.
  - de : Die Bewohner bauen das Gasthaus.

- en : It lights up the monsters from the fog and stops them.
  - de : Er beleuchtet die Monster aus dem Nebel und hält sie auf.

- en : Its light reaches further and stops more monsters.
  - de : Sein Licht reicht weiter und hält mehr Monster auf.

- en : Two lights stop even more monsters.
  - de : Zwei Lichter halten noch mehr Monster auf.

- en : The tower is standing. It lights up the lake.
  - de : Der Turm steht. Er leuchtet über den See.

- en : The tower has its balcony and its bell.
  - de : Der Turm hat seinen Balkon und seine Glocke.

- en : The tower is finished, with its two lights.
  - de : Der Turm ist fertig, mit seinen zwei Lichtern.

- en : The watchtower
  - de : Der Wachturm

- en : The villagers are building the watchtower.
  - de : Die Bewohner bauen den Wachturm.

- en : It holds back 3 monsters.
  - de : Er hält 3 Monster auf.

- en : It holds back 10 monsters.
  - de : Er hält 10 Monster auf.

- en : It holds back 16 monsters.
  - de : Er hält 16 Monster auf.

- en : The rampart closes off the way into the village.
  - de : Der Wall schließt den Eingang zum Dorf.

- en : The rampart has its stone gate.
  - de : Der Wall hat sein Tor aus Stein.

- en : The rampart is finished, with its two towers.
  - de : Der Wall ist fertig, mit seinen zwei Türmen.

- en : The rampart
  - de : Der Wall

- en : The villagers are building the rampart.
  - de : Die Bewohner bauen den Wall.

- en : Traps slow the monsters 10% more.
  - de : Fallen bremsen die Monster 10 % stärker.

- en : Traps slow the monsters 20% more.
  - de : Fallen bremsen die Monster 20 % stärker.

- en : Traps slow the monsters 30% more.
  - de : Fallen bremsen die Monster 30 % stärker.

- en : The forge is lit again.
  - de : In der Schmiede brennt wieder Feuer.

- en : The forge has a proper chimney.
  - de : Die Schmiede hat einen richtigen Schornstein.

- en : The great furnace is lit.
  - de : Der große Ofen brennt.

- en : The forge
  - de : Die Schmiede

- en : The villagers are building the forge.
  - de : Die Bewohner bauen die Schmiede.

- en : One villager can leave on an expedition.
  - de : Jemand kann auf Expedition gehen.

- en : You choose where the expedition goes.
  - de : Du wählst das Ziel der Expedition.

- en : Two villagers can be away at the same time.
  - de : Zwei können gleichzeitig unterwegs sein.

- en : The stable is open.
  - de : Der Stall ist offen.

- en : The stable has its barn.
  - de : Der Stall hat jetzt eine Scheune.

- en : The stable is finished, with its shed.
  - de : Der Stall ist fertig, mit seinem Schuppen.

- en : The stable
  - de : Der Stall

- en : The villagers are building the stable.
  - de : Die Bewohner bauen den Stall.

- en : The fox does a trick for you.
  - de : Der Fuchs zeigt dir ein Kunststück.

- en : The fox follows a trail.
  - de : Der Fuchs folgt einer Spur.

- en : The fox does a trick with Nine.
  - de : Der Fuchs zeigt ein Kunststück mit Nine.

- en : The fox has its den.
  - de : Der Fuchs hat seinen Bau.

- en : The den has its mound and its round door.
  - de : Der Fuchsbau hat seinen Hügel und seine runde Tür.

- en : The den is finished, with its little turret.
  - de : Der Fuchsbau ist fertig, mit seinem Türmchen.

- en : The fox’s den
  - de : Der Fuchsbau

- en : The villagers are building the fox’s den.
  - de : Die Bewohner bauen den Fuchsbau.

- en : Repairs cost 20% less.
  - de : Reparaturen kosten 20 % weniger.

- en : Repairs cost 35% less.
  - de : Reparaturen kosten 35 % weniger.

- en : Repairs cost half as much.
  - de : Reparaturen kosten nur noch die Hälfte.

- en : The infirmary is open.
  - de : Die Krankenstube ist offen.

- en : The infirmary has its walls and its garden.
  - de : Die Krankenstube hat ihre Mauern und ihren Garten.

- en : The infirmary is finished, with its greenhouse and its baths.
  - de : Die Krankenstube ist fertig, mit Gewächshaus und Bädern.

- en : The infirmary
  - de : Die Krankenstube

- en : The villagers are building the infirmary.
  - de : Die Bewohner bauen die Krankenstube.

- en : Two styles to discover every week.
  - de : Jede Woche zwei Stile zum Entdecken.

- en : Four styles to discover every week.
  - de : Jede Woche vier Stile zum Entdecken.

- en : Eight styles to discover every week.
  - de : Jede Woche acht Stile zum Entdecken.

- en : The market is open.
  - de : Der Markt ist offen.

- en : The market has its hall.
  - de : Der Markt hat seine Halle.

- en : The market is finished, with its fountain.
  - de : Der Markt ist fertig, mit seinem Springbrunnen.

- en : The market
  - de : Der Markt

- en : The villagers are building the market.
  - de : Die Bewohner bauen den Markt.

- en : Basile bakes the village bread in it.
  - de : Hier backt Basile das Brot für das Dorf.

- en : The oven is ready. Basile is baking bread.
  - de : Der Backofen ist bereit. Basile backt Brot.

- en : The oven
  - de : Der Backofen

- en : The villagers are building the oven.
  - de : Die Bewohner bauen den Backofen.

- en : Its sails turn with the wind from the lake.
  - de : Ihre Flügel drehen sich im Wind vom See.

- en : The mill is turning. Grain becomes flour.
  - de : Die Mühle dreht sich. Aus Korn wird Mehl.

- en : The mill
  - de : Die Mühle

- en : The villagers are building the mill.
  - de : Die Bewohner bauen die Mühle.

- en : Maïa gives concerts there, and the village comes to listen.
  - de : Maïa gibt dort Konzerte, und das Dorf hört zu.

- en : The stage is ready. Maïa is going to play.
  - de : Die Bühne ist bereit. Gleich spielt Maïa.

- en : The small stage
  - de : Die kleine Bühne

- en : The villagers are building the small stage.
  - de : Die Bewohner bauen die kleine Bühne.

- en : Is telling a story by the fire.
  - de : Erzählt eine Geschichte am Feuer.

- en : Is waiting for someone to listen.
  - de : Wartet auf jemanden, der zuhört.

- en : Is walking around the village.
  - de : Geht durch das Dorf.

- en : Is looking at the lake.
  - de : Schaut auf den See.

- en : Is digging the vegetable garden.
  - de : Gräbt den Gemüsegarten um.

- en : Is putting the bread away.
  - de : Räumt das Brot weg.

- en : Is going to the next task.
  - de : Geht zur nächsten Aufgabe.

- en : Is resting for a moment.
  - de : Ruht sich kurz aus.

- en : Is talking with Nine.
  - de : Spricht mit Nine.

- en : Is splitting wood for the fire.
  - de : Spaltet Holz für das Feuer.

- en : Is mending the cart.
  - de : Repariert den Karren.

- en : Is keeping warm by the fire.
  - de : Wärmt sich am Feuer.

- en : Is keeping warm by the fire.
  - de : Wärmt sich am Feuer.

- en : Is fishing at the end of the pier.
  - de : Angelt am Ende des Stegs.

- en : Is putting a fish in the basket.
  - de : Legt einen Fisch in den Korb.

- en : Is fetching water from the lake.
  - de : Holt Wasser aus dem See.

- en : Is carrying water to the garden.
  - de : Trägt Wasser zum Garten.

- en : Is watering the garden.
  - de : Gießt den Garten.

- en : Is picking pumpkins.
  - de : Erntet Kürbisse.

- en : Is arriving by the road.
  - de : Kommt über die Straße ins Dorf.

- en : Is resting outside the inn.
  - de : Ruht sich vor dem Gasthaus aus.

- en : Is resting under the tree.
  - de : Ruht sich unter dem Baum aus.

- en : Is walking around the village.
  - de : Geht durch das Dorf.

- en : Is looking at the lake.
  - de : Schaut auf den See.

- en : Is carrying a beam.
  - de : Trägt einen Balken.

- en : Is cleaning the lantern on the road.
  - de : Putzt die Laterne an der Straße.

- en : Is sweeping the square.
  - de : Fegt den Platz.

- en : Is hanging out the washing.
  - de : Hängt die Wäsche auf.

- en : Is bringing in the dry washing.
  - de : Holt die trockene Wäsche herein.

- en : Is sorting apples.
  - de : Sortiert Äpfel.

- en : Is looking at the lake.
  - de : Schaut auf den See.

- en : Is watching who comes along the road.
  - de : Schaut, wer über die Straße kommt.

- en : Is carrying straw.
  - de : Trägt Stroh.

- en : Is carrying straw.
  - de : Trägt Stroh.

- en : Is gathering stones.
  - de : Sammelt Steine.

- en : Is building with the others.
  - de : Baut mit den anderen.

- en : Is drawing water from the well.
  - de : Schöpft Wasser aus dem Brunnen.

- en : Is celebrating.
  - de : Feiert.

- en : Is running to the shelter.
  - de : Rennt zum Unterschlupf.

- en : Is leaving the shelter.
  - de : Verlässt den Unterschlupf.

- en : Is sounding the horn.
  - de : Bläst ins Horn.

- en : Is relighting a lantern.
  - de : Zündet eine Laterne wieder an.

- en : Is watching the lake with a spyglass.
  - de : Schaut mit dem Fernrohr auf den See.

- en : Is picking flowers.
  - de : Pflückt Blumen.

- en : Is hopping from stone to stone.
  - de : Hüpft von Stein zu Stein.

- en : Is playing the lute by the fire.
  - de : Spielt am Feuer auf der Laute.

- en : Is forging a horseshoe.
  - de : Schmiedet ein Hufeisen.

- en : Is stoking the forge fire.
  - de : Facht das Schmiedefeuer an.

- en : Is cooling the iron in water.
  - de : Taucht das Eisen ins Wasser.

- en : Is filing a piece of iron.
  - de : Feilt an einem Stück Eisen.

- en : Is sweeping the stable yard.
  - de : Fegt den Hof vor dem Stall.

- en : Is waxing the saddle.
  - de : Wachst den Sattel.

- en : Is measuring some cloth.
  - de : Misst einen Stoff ab.

- en : Is preparing bandages.
  - de : Bereitet Verbände vor.

- en : Is stroking the fox.
  - de : Streichelt den Fuchs.

- en : Is warming both hands.
  - de : Wärmt sich die Hände.

- en : Is counting coins.
  - de : Zählt Taler.

- en : Is playing for the village.
  - de : Spielt für das Dorf.

- en : Is telling a story on the stage.
  - de : Erzählt eine Geschichte auf der Bühne.

- en : Is gathering herbs.
  - de : Sammelt Kräuter.

- en : Is unfolding some cloth.
  - de : Faltet einen Stoff auseinander.

- en : Is coming back down.
  - de : Klettert wieder herunter.

- en : Is listening.
  - de : Hört zu.

- en : Is putting bread in the oven.
  - de : Schiebt Brot in den Ofen.

- en : Is carving a post.
  - de : Schnitzt an einem Pfosten.

- en : Is getting some air on the gallery.
  - de : Schnappt frische Luft auf der Galerie.

- en : Is watching the lake from the tower.
  - de : Schaut vom Turm auf den See.

- en : Is imitating the fox.
  - de : Macht den Fuchs nach.

- en : Is climbing up.
  - de : Klettert hinauf.

- en : Is feeding the fox.
  - de : Füttert den Fuchs.

- en : Is weighing the goods.
  - de : Wiegt die Ware.

- en : Is grinding herbs.
  - de : Zerstößt Kräuter.

- en : Is stirring the soup.
  - de : Rührt die Suppe um.

- en : Is carrying a sack to the mill.
  - de : Trägt einen Sack zur Mühle.

- en : Is pouring drinks.
  - de : Schenkt Getränke aus.

- en : Is slicing the bread.
  - de : Schneidet das Brot.

- en : Is making herbal tea.
  - de : Kocht Kräutertee.

- en : coins
  - de : Taler

- en : Loading
  - de : Wird geladen

- en : I did a session
  - de : Ich habe trainiert

- en : Your session earns 60 coins.
  - de : Deine Einheit bringt 60 Taler.

- en : Build
  - de : Bauen

- en : Close
  - de : Schließen

- en : See the finds
  - de : Fundstücke ansehen

- en : You’ll have 60 left.
  - de : Dir bleiben 60.

- en : You’re 60 coins short. Your next session will bring some.
  - de : Dir fehlen 60 Taler. Deine nächste Einheit bringt welche.

- en : You’re 60 coins short. Next week will bring some.
  - de : Dir fehlen 60 Taler. Nächste Woche kommen neue dazu.

- en : Free
  - de : Geschenkt

- en : You’ve earned all your coins for the week.
  - de : Du hast alle Taler dieser Woche verdient.

- en : Village life goes on.
  - de : Das Leben im Dorf geht weiter.

- en : Test
  - de : Test

- en : Go to the next week
  - de : Zur nächsten Woche

- en : See an attack
  - de : Einen Angriff ansehen

- en : See an attack
  - de : Einen Angriff ansehen

- en : For this test, the village is already built, with 500 coins.
  - de : Für den Test ist das Dorf schon fertig, mit 500 Talern.

- en : 3 monsters
  - de : 3 Monster

- en : The first attack
  - de : Der erste Angriff

- en : 12 monsters
  - de : 12 Monster

- en : Halfway through the game
  - de : Mitten im Spiel

- en : 38 monsters
  - de : 38 Monster

- en : The biggest one
  - de : Der größte Angriff

- en : A new week. Your first session earns 160 coins.
  - de : Eine neue Woche. Deine erste Einheit bringt 160 Taler.

- en : Touch another ruin to rebuild it.
  - de : Tippe auf eine andere Ruine, um sie wieder aufzubauen.

- en : The inn, level 2
  - de : Das Gasthaus, Level 2

- en : The walls, step 4 of 8.
  - de : Die Mauern, Schritt 4 von 8.

- en : The roof is coming along. Step 7 of 8.
  - de : Das Dach kommt voran. Schritt 7 von 8.

- en : Build this step
  - de : Diesen Schritt bauen

- en : The forge
  - de : Die Schmiede

- en : The next step will come on a day when you’re active.
  - de : Der nächste Schritt kommt, wenn du wieder aktiv bist.

- en : The forge is waiting for someone to arrive.
  - de : Die Schmiede wartet noch auf jemanden.

- en : The stable will come after the forge.
  - de : Der Stall kommt nach der Schmiede.

- en : After 3 more levels elsewhere, it will be possible.
  - de : Noch 3 Level woanders, dann geht es.

- en : Ruben and Nine arrive in the village.
  - de : Ruben und Nine kommen ins Dorf.

- en : The village is in ruins.
  - de : Das Dorf liegt in Trümmern.

- en : Every session gives you coins to rebuild it.
  - de : Jede Einheit bringt dir Taler für den Wiederaufbau.

- en : Made-up session for this test: …, ….
  - de : Erfundene Einheit für den Test: …, ….

- en : Touch the screen to skip
  - de : Zum Überspringen tippen

- en : Turn sound off
  - de : Ton ausschalten

- en : Turn sound on
  - de : Ton einschalten

- en : Twelve monsters are coming. The last one is a giant.
  - de : Zwölf Monster kommen. Das letzte ist ein Riese.

- en : Your defences will stop eight. Three buildings will be damaged.
  - de : Deine Abwehr hält acht davon auf. Drei Gebäude werden beschädigt.

- en : Defend the village
  - de : Das Dorf verteidigen

- en : Skip
  - de : Überspringen

- en : 14 left
  - de : Noch 14

- en : The giant won’t fall!
  - de : Der Riese hält stand!

- en : The tower is recharging, they get through!
  - de : Der Turm lädt nach, sie kommen durch!

- en : The rampart is recharging, they get through!
  - de : Der Wall lädt nach, sie kommen durch!

- en : The fire isn’t enough, they get through!
  - de : Das Feuer reicht nicht, sie kommen durch!

- en : The forge is hit
  - de : Die Schmiede ist getroffen

- en : The village held. You earn 60 coins.
  - de : Das Dorf hat standgehalten. Du bekommst 60 Taler.

- en : The village held.
  - de : Das Dorf hat standgehalten.

- en : Nothing is broken.
  - de : Nichts ist kaputt.

- en : Two buildings damaged Nobody is hurt.
  - de : Zwei Gebäude beschädigt Niemand ist verletzt.

- en : The inn is still damaged Nobody is hurt.
  - de : Das Gasthaus ist noch beschädigt Niemand ist verletzt.

- en : Repair two buildings
  - de : Zwei Gebäude reparieren

- en : Lanterns
  - de : Laternen

- en : Little bells
  - de : Glöckchen

- en : Embers
  - de : Glut

- en : Light effect
  - de : Leichte Wirkung

- en : Medium effect
  - de : Mittlere Wirkung

- en : Strong effect
  - de : Starke Wirkung

- en : With one lantern trap and two bell traps, only two buildings will be damaged: 220 coins.
  - de : Kaufst du eine Laternenfalle und zwei Glöckchenfallen, werden nur zwei Gebäude beschädigt: 220 Taler.

- en : You need 35 more coins: two sessions.
  - de : Dir fehlen 35 Taler: zwei Einheiten.

- en : Buy the two traps
  - de : Die zwei Fallen kaufen

- en : Ready: one ember trap.
  - de : Bereit: eine Glutfalle.

- en : Choose at Thaïs’s
  - de : Bei Thaïs aussuchen

- en : Thaïs’s traps
  - de : Die Fallen von Thaïs

- en : See Thaïs’s traps
  - de : Die Fallen von Thaïs ansehen

- en : They are sold when an attack is announced. Each one works once.
  - de : Sie werden verkauft, wenn ein Angriff angekündigt ist. Jede wirkt einmal.

- en : You already have three traps, the most you can set.
  - de : Du hast schon drei Fallen, mehr passen nicht hin.

- en : Stops 3 monsters
  - de : Hält 3 Monster auf

- en : 2 ready
  - de : 2 bereit

- en : Forge, level 2
  - de : Schmiede, Level 2

- en : Back
  - de : Zurück

- en : An ember trap
  - de : Eine Glutfalle

- en : Rebuild her forge: you can then buy traps there against the monsters.
  - de : Bau ihre Schmiede wieder auf: Dort kannst du dann Fallen gegen die Monster kaufen.

- en : The well is damaged
  - de : Der Brunnen ist beschädigt

- en : A monster made a hole in the roof. Nobody is hurt.
  - de : Ein Monster hat ein Loch ins Dach gerissen. Niemand ist verletzt.

- en : The inn is damaged
  - de : Das Gasthaus ist beschädigt

- en : A monster made a hole in the roof. Nobody is hurt.
  - de : Ein Monster hat ein Loch ins Dach gerissen. Niemand ist verletzt.

- en : The watchtower is damaged
  - de : Der Wachturm ist beschädigt

- en : A monster made a hole in the roof. Nobody is hurt.
  - de : Ein Monster hat ein Loch ins Dach gerissen. Niemand ist verletzt.

- en : The rampart is damaged
  - de : Der Wall ist beschädigt

- en : A monster made a hole in the wall. Nobody is hurt.
  - de : Ein Monster hat ein Loch in die Mauer gerissen. Niemand ist verletzt.

- en : The forge is damaged
  - de : Die Schmiede ist beschädigt

- en : A monster made a hole in the roof. Nobody is hurt.
  - de : Ein Monster hat ein Loch ins Dach gerissen. Niemand ist verletzt.

- en : The stable is damaged
  - de : Der Stall ist beschädigt

- en : A monster made a hole in the roof. Nobody is hurt.
  - de : Ein Monster hat ein Loch ins Dach gerissen. Niemand ist verletzt.

- en : The fox’s den is damaged
  - de : Der Fuchsbau ist beschädigt

- en : A monster made a hole in the roof. Nobody is hurt.
  - de : Ein Monster hat ein Loch ins Dach gerissen. Niemand ist verletzt.

- en : The infirmary is damaged
  - de : Die Krankenstube ist beschädigt

- en : A monster made a hole in the roof. Nobody is hurt.
  - de : Ein Monster hat ein Loch ins Dach gerissen. Niemand ist verletzt.

- en : The market is damaged
  - de : Der Markt ist beschädigt

- en : A monster made a hole in the roof. Nobody is hurt.
  - de : Ein Monster hat ein Loch ins Dach gerissen. Niemand ist verletzt.

- en : The oven is damaged
  - de : Der Backofen ist beschädigt

- en : A monster made a hole in the dome. Nobody is hurt.
  - de : Ein Monster hat ein Loch ins Gewölbe gerissen. Niemand ist verletzt.

- en : The mill is damaged
  - de : Die Mühle ist beschädigt

- en : A monster made a hole in the roof. Nobody is hurt.
  - de : Ein Monster hat ein Loch ins Dach gerissen. Niemand ist verletzt.

- en : The small stage is damaged
  - de : Die kleine Bühne ist beschädigt

- en : A monster made a hole in the curtain. Nobody is hurt.
  - de : Ein Monster hat ein Loch in den Vorhang gerissen. Niemand ist verletzt.

- en : Well to repair
  - de : Brunnen reparieren

- en : Inn to repair
  - de : Gasthaus reparieren

- en : Watchtower to repair
  - de : Wachturm reparieren

- en : Rampart to repair
  - de : Wall reparieren

- en : Forge to repair
  - de : Schmiede reparieren

- en : Stable to repair
  - de : Stall reparieren

- en : Fox’s den to repair
  - de : Fuchsbau reparieren

- en : Infirmary to repair
  - de : Krankenstube reparieren

- en : Market to repair
  - de : Markt reparieren

- en : Oven to repair
  - de : Backofen reparieren

- en : Mill to repair
  - de : Mühle reparieren

- en : Small stage to repair
  - de : kleine Bühne reparieren

- en : The well, with a hole in the roof
  - de : Der Brunnen, mit einem Loch im Dach

- en : The inn, with a hole in the roof
  - de : Das Gasthaus, mit einem Loch im Dach

- en : The watchtower, with a hole in the roof
  - de : Der Wachturm, mit einem Loch im Dach

- en : The rampart, with a hole in the wall
  - de : Der Wall, mit einem Loch in der Mauer

- en : The forge, with a hole in the roof
  - de : Die Schmiede, mit einem Loch im Dach

- en : The stable, with a hole in the roof
  - de : Der Stall, mit einem Loch im Dach

- en : The fox’s den, with a hole in the roof
  - de : Der Fuchsbau, mit einem Loch im Dach

- en : The infirmary, with a hole in the roof
  - de : Die Krankenstube, mit einem Loch im Dach

- en : The market, with a hole in the roof
  - de : Der Markt, mit einem Loch im Dach

- en : The oven, with a hole in the dome
  - de : Der Backofen, mit einem Loch im Gewölbe

- en : The mill, with a hole in the roof
  - de : Die Mühle, mit einem Loch im Dach

- en : The small stage, with a hole in the curtain
  - de : Die kleine Bühne, mit einem Loch im Vorhang

- en : Repair
  - de : Reparieren

- en : We’re keeping 60 coins for your next build.
  - de : Wir behalten 60 Taler für deinen nächsten Bau.

- en : You’re 60 coins short. Your next session will bring some.
  - de : Dir fehlen 60 Taler. Deine nächste Einheit bringt welche.

- en : The villagers are repairing the well.
  - de : Die Bewohner reparieren den Brunnen.

- en : The villagers are repairing the inn.
  - de : Die Bewohner reparieren das Gasthaus.

- en : The villagers are repairing the watchtower.
  - de : Die Bewohner reparieren den Wachturm.

- en : The villagers are repairing the rampart.
  - de : Die Bewohner reparieren den Wall.

- en : The villagers are repairing the forge.
  - de : Die Bewohner reparieren die Schmiede.

- en : The villagers are repairing the stable.
  - de : Die Bewohner reparieren den Stall.

- en : The villagers are repairing the fox’s den.
  - de : Die Bewohner reparieren den Fuchsbau.

- en : The villagers are repairing the infirmary.
  - de : Die Bewohner reparieren die Krankenstube.

- en : The villagers are repairing the market.
  - de : Die Bewohner reparieren den Markt.

- en : The villagers are repairing the oven.
  - de : Die Bewohner reparieren den Backofen.

- en : The villagers are repairing the mill.
  - de : Die Bewohner reparieren die Mühle.

- en : The villagers are repairing the small stage.
  - de : Die Bewohner reparieren die kleine Bühne.

- en : The roof of the well is repaired.
  - de : Das Dach vom Brunnen ist repariert.

- en : The roof of the inn is repaired.
  - de : Das Dach vom Gasthaus ist repariert.

- en : The roof of the watchtower is repaired.
  - de : Das Dach vom Wachturm ist repariert.

- en : The rampart is repaired.
  - de : Der Wall ist repariert.

- en : The roof of the forge is repaired.
  - de : Das Dach von der Schmiede ist repariert.

- en : The roof of the stable is repaired.
  - de : Das Dach vom Stall ist repariert.

- en : The roof of the fox’s den is repaired.
  - de : Das Dach vom Fuchsbau ist repariert.

- en : The roof of the infirmary is repaired.
  - de : Das Dach von der Krankenstube ist repariert.

- en : The roof of the market is repaired.
  - de : Das Dach vom Markt ist repariert.

- en : The oven is repaired.
  - de : Der Backofen ist repariert.

- en : The roof of the mill is repaired.
  - de : Das Dach von der Mühle ist repariert.

- en : The small stage is repaired.
  - de : Die kleine Bühne ist repariert.

- en : The villagers are repairing three buildings.
  - de : Die Bewohner reparieren drei Gebäude.

- en : Everything is repaired.
  - de : Alles ist repariert.

- en : The villagers have repaired two buildings. Three are left.
  - de : Die Bewohner haben zwei Gebäude repariert. Drei sind noch beschädigt.

- en : Free, but slower: two buildings per active week.
  - de : Kostenlos, aber langsamer: zwei Gebäude pro aktive Woche.

- en : Let the villagers do it
  - de : Die Bewohner machen lassen

- en : Free, but slower: done after one active week.
  - de : Kostenlos, aber langsamer: fertig nach einer aktiven Woche.

- en : The villagers are on it.
  - de : Die Bewohner kümmern sich darum.

- en : It will be done at the end of an active week.
  - de : Am Ende einer aktiven Woche ist es fertig.

- en : The well is repaired
  - de : Der Brunnen ist repariert

- en : The villagers patched the hole with old planks.
  - de : Die Bewohner haben das Loch mit alten Brettern geflickt.

- en : The inn is repaired
  - de : Das Gasthaus ist repariert

- en : The villagers patched the hole with old straw.
  - de : Die Bewohner haben das Loch mit altem Stroh geflickt.

- en : The watchtower is repaired
  - de : Der Wachturm ist repariert

- en : The villagers patched the hole with old planks.
  - de : Die Bewohner haben das Loch mit alten Brettern geflickt.

- en : The rampart is repaired
  - de : Der Wall ist repariert

- en : The villagers patched the hole with old planks.
  - de : Die Bewohner haben das Loch mit alten Brettern geflickt.

- en : The forge is repaired
  - de : Die Schmiede ist repariert

- en : The villagers patched the hole with old planks.
  - de : Die Bewohner haben das Loch mit alten Brettern geflickt.

- en : The stable is repaired
  - de : Der Stall ist repariert

- en : The villagers patched the hole with old planks.
  - de : Die Bewohner haben das Loch mit alten Brettern geflickt.

- en : The fox’s den is repaired
  - de : Der Fuchsbau ist repariert

- en : The villagers patched the hole with old planks.
  - de : Die Bewohner haben das Loch mit alten Brettern geflickt.

- en : The infirmary is repaired
  - de : Die Krankenstube ist repariert

- en : The villagers patched the hole with old planks.
  - de : Die Bewohner haben das Loch mit alten Brettern geflickt.

- en : The market is repaired
  - de : Der Markt ist repariert

- en : The villagers patched the hole with old planks.
  - de : Die Bewohner haben das Loch mit alten Brettern geflickt.

- en : The oven is repaired
  - de : Der Backofen ist repariert

- en : The villagers patched the hole with old planks.
  - de : Die Bewohner haben das Loch mit alten Brettern geflickt.

- en : The mill is repaired
  - de : Die Mühle ist repariert

- en : The villagers patched the hole with old planks.
  - de : Die Bewohner haben das Loch mit alten Brettern geflickt.

- en : The small stage is repaired
  - de : Die kleine Bühne ist repariert

- en : The villagers patched the hole with old planks.
  - de : Die Bewohner haben das Loch mit alten Brettern geflickt.

- en : Make it like new
  - de : Wie neu machen

- en : The village is repaired.
  - de : Das Dorf ist repariert.

- en : The monsters will be back next week.
  - de : Die Monster kommen nächste Woche wieder.
