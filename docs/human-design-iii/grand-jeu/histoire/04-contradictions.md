# Les contradictions trouvées

Relevées en lisant le plan du grand jeu, la partie 3 et le code. Les quatre premières ont reçu une réponse. Les autres sont réglées dans les textes, ou à régler par la mission nommée.

## Les quatre premières, et la réponse reçue

Réponses données le 28/12/2026 par la session qui suit les missions, pas par Théo directement. Rien n'est en ligne.

1. **Le cadeau d'Isaure.** Les trois premiers gestes coûtent 4 Élan. Le plan dit que les règles de l'Élan ne changent pas, et une personne neuve a zéro. Dans l'ouverture, Isaure offre donc ses 4 derniers, une seule fois.
   Il faut l'accord de Théo, un don unique vérifié par le serveur, et 4 Élan de plus dans la simulation.
   **Réponse : oui, une fois par compte.** La vérification côté serveur se fera dans la mission qui code l'ouverture.
2. **Les attaques quand tout est allumé.** Un Effacé vient d'un lieu encore dans la nuit. Une fois tout allumé, il n'y a plus personne pour attaquer, alors que le plan prévoit jusqu'à une attaque par semaine.
   Proposition : les Effacés apaisés reviennent en visite, sans rien casser, et le géant du mois suffit.
   **Réponse : oui.** Les attaques continuent avec les Effacés des régions encore dans la nuit et ceux des saisons.
3. **Le moteur ne devait pas bouger.** La partie 3 disait qu'une région s'ajoute sans y toucher. La marée demande un petit ajout, ici et sur le serveur. C'est le prix d'une règle propre à chaque région, que le plan demande aussi.
   **Réponse : oui, plus tard**, avec sa copie serveur et ses essais, quand la région sera codée.
4. **Les Marées et F31.** Le plan met les attaques d'abord dans l'Aube. Les Effacés des Marées sont donc écrits pour marcher sans attaque : une épreuve, une balise, et c'est tout.

## Réglées dans les textes

5. **« Personne n'en est redescendu »**, mais le joueur croise le Premier Passeur. Il n'est jamais arrivé en haut, il marche encore. Les deux phrases sont vraies.
6. **La dernière halte.** Un texte la construit pour les gardiens, un autre pour le Premier Passeur. C'est la même : chacun y pose sa pierre.
7. **Isaure seule au village.** Le Hameau dit « Personne encore. Le premier toit fera venir du monde. » alors qu'elle est là. À changer avec F29 : « Isaure, pour l'instant. »
8. **« Quatre maisons » dans l'Atlas, « Quatre murs » au Hameau.** L'ouverture garde les murs. Le texte de l'Atlas est à accorder.
9. **« Un premier feu » brûle déjà** dans l'image de la ruine. L'ouverture montre donc une braise, que l'on ranime.
10. **Solenne garde les phares, mais elle vit dans l'Aube**, et un des quatre brille encore. Yuna le remonte en secret. Le rythme de l'Aube, sept secondes de nuit et deux de lumière, est gardé.
11. **La bête grise de l'ouverture.** L'Aube a déjà un cerf, dans une épreuve, et les Aurores ont un cerf de givre. Isaure ne la nomme pas.
12. **Le tissu de l'Aube « vient de la mer »**, alors que la porte est fermée depuis longtemps. Mahaut l'a vendu avant.
13. **L'ancienne Aventure** avait déjà la Gardienne des courants, le jardin des marées et la chaîne du chenal. Ils sont repris, avec une histoire.

## À régler par une autre mission

14. **« Tu es passé. »** dans `js/textes/atlas.js` suppose un homme. À remplacer par « Passage ouvert. », accepté le 28/12/2026. Une mission le corrigera.
15. **Pas de visite guidée**, disait la partie 3. Le plan l'a changé, mais la première ouverture du code propose encore les choses dans un autre ordre. F29.
16. **« Dix étapes, du puits à la fête »** dit le plan. Le code va de la ruine à la fête, et le puits seul ne suffit pas à changer l'image du village. L'ouverture promet que le puits se voit : à régler avec F29.
17. **Le site ne connaît que l'Aube.** `js/app/atlas-etat.js` lit une seule région. Trois textes communs parlent d'elle : « Le Veilleur t'attend », « Carte de la vallée de l'Aube », et les gestes d'épreuve. `tools/atlas/robot.mjs` cherche une épreuve nommée `porte`. N11.
18. **Les noms ne sont pas rangés par région.** Deux régions ne peuvent pas avoir un lieu ou une scène du même nom. Les Marées n'en reprennent aucun, un essai le vérifie. Les suivantes devront faire pareil.
19. **Les objets de l'Aube** doivent être répétés dans chaque région, sinon le moteur refuse de les prendre en main. C'est fait ici.
20. **La Cordée** appelle le gardien de l'Aube « la Sentinelle de rosée ». L'Atlas dit « le Veilleur de pierre ». Un seul nom suffirait.
21. **Le ponton n'a pas de balise.** La planche apaise le Grand Héron « quand on rallume le ponton ». Dans l'Atlas, c'est la barque réparée qui le ramène. À garder en tête en codant les attaques.
22. **La mine n'est pas un des 22 lieux.** On y entre par le gué, sous la quatrième pierre, une fois le puits du hameau réparé. Aucun lieu n'est ajouté à la carte.
23. **Le Veilleur s'appelait Firmin.** Son nom se trouve sous le cercle, avec le vote sur le chemin sans haltes. L'Atlas dit seulement qu'Osmin l'a refusé : c'est le caillou noir. Le Veilleur dit que tout le monde a ri : il s'était endormi pendant le vote.

## Trouvées en écrivant Obsidienne

24. **« Combiner pour fabriquer un outil ».** Dans le moteur, un outil se porte un par un, et seuls la corde, la gourde et la cloche changent une épreuve. Les objets fabriqués sont donc des trouvailles : on les a tous sur soi. Le couvre-feu change l'épreuve de l'Artisan, le cor et le carillon servent de défense au village.
25. **Combiner demande un verbe de plus**, dans le moteur et sur le serveur, comme la marée. Le modèle est `alliage.mjs`.
   **Réponse du 28/12/2026, par la session qui suit les missions : oui, plus tard**, comme la marée, avec sa copie serveur et ses essais.
26. **L'ancienne Aventure réparait un soufflet** avec trois pièces, dans l'ordre. Ici, on choisit ce qui le pousse. L'enclume et le chant des artisans sont devenus un marteau qui attend qu'on lui réponde.
27. **La chaîne des Puys est verte et endormie.** Son relief donne les cratères, le lac rond et les dômes. La coulée encore tiède et la montagne ouverte sont inventées : à dessiner par-dessus. N11.
28. **Balt a trois scènes dans l'Aube et deux ici.** Le plan en demandait quatre sur deux régions. Edda n'apparaît pas dans Obsidienne : ses scènes restent à écrire dans les Aurores.
29. **Deux aventuriers pour une auberge.** Fantin et Zélie proposent chacun cinq quêtes. Un seul des deux est là à la fois, et une seule quête est en cours. À régler quand on codera l'auberge.
30. **Trois gardiens et trois noms.** Dans l'Aube et les Marées, on rapporte au gardien le nom qu'il a perdu. L'Artisan, lui, se souvient d'abord de celui de son apprentie. Pour la Sentinelle du ciel, il faudra encore une autre façon.
31. **Deux Odile.** Le Hameau a déjà une messagère de ce nom. Celle du treuil s'appelle donc Sidonie, et la courrière Zélie. Un essai commun refuse maintenant un prénom, un titre ou une phrase déjà pris ailleurs : `tools/grand-jeu/commun/repetitions.mjs`.

## Trouvées en écrivant la Cime

32. **Douze rangs de savoir, et pas un de plus.** Trois chapitres dans quatre régions remplissent déjà les quatre savoirs. Un chapitre de plus laisserait un rang impossible à placer, avec une annonce qui ne partirait jamais. La Cime n'a donc pas de chapitre.
33. **Les lettres jouées après la fin.** La scène de l'Aube reste ouverte tant qu'on ne l'a pas jouée. Après la Cime, « Aurel est monté vers la Cime » serait faux, et la fin changerait après coup. À corriger dans l'Aube : elle se ferme avec `!cime:scene.loin`, et une autre scène, déjà écrite, la remplace.
34. **Le premier foyer jamais allumé.** La bible en met un dans l'Aube. Ni l'Atlas ni mes compléments n'en ont : la fin en montre donc trois. Rien à corriger, sauf si on ajoute la scène un jour.
35. **« La source de l'Effacement ».** Le plan l'annonce comme une chose à trouver. C'est un endroit où personne ne s'est jamais assis. Le joueur le lit dans l'herbe, pas dans une explication.
36. **La fin a besoin du village.** L'Atlas ne sait pas qui habite le Hameau. La nuit de la fin demande donc les deux : l'état de l'Atlas et la liste des habitants.
37. **Les trois jours de sommeil** ne sont pas de vrais jours. Le moteur n'a pas d'horloge, et personne ne doit attendre la fin. Le texte le dit, le jeu continue.
38. **Quinze habitants à terme**, dit le plan. Dix existent. Aurel est le premier des cinq autres. Les quatre qui manquent n'ont ni montée ni après : à écrire quand ils auront un nom.

## Trouvées par une relecture, comme sur un téléphone

La session qui a écrit les Aurores a relu l'Aube, les Marées et Obsidienne : trente remarques. Vingt-sept sont corrigées dans les textes. Les trois dernières touchent `js/textes/atlas.js`, déjà en ligne :
elles vont avec « Tu es passé », pour une autre mission.

39. **Le premier texte de l'Aube fait 230 signes d'un coup.** Proposition : « Les passeurs dessinaient les chemins. Plus personne ne passe, et les pages s'effacent. » puis « Les jours où tu bouges te donnent de l'Élan. Dépense-le ici, la page revient. »
40. **Le pont : « Les deux tiennent »**, alors qu'il y a parfois un troisième choix. Proposition : « Tout tient. La vallée se souviendra de ton choix. »
41. **Deux phrases de l'Aube qui pèsent.** « Tu as mis le temps » ressemble à un reproche : « Parce que quelqu'un viendrait. Et te voilà. » « Repose-toi d'abord » donne un conseil : « Derrière, il y a la mer. Prends cette broche. Rien ne presse. »
