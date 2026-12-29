// Tomaz : charpentier. Des phrases très courtes. Ce qu’il ressent, il le dit en parlant du bois.
export default {
  id: "tomaz",
  mot: `Bonjour. J’ai vu des murs à moitié debout.

J’ai apporté une poutre.`,
  lettres: [
    ["valise", "an-tomaz", "tendre", true, `Bonjour.

Un an que je suis ici. Je suis arrivé le {date} avec une poutre. Je devais la poser et repartir.

Elle est dans l’écurie. La troisième en partant de la porte.

Cette semaine, j’ai réparé ma valise. Je n’en ai pas besoin. C’est la serrure qui m’agaçait.`, { si: "ecurie" }],
    ["encoches", "habitude-course", "drole", true, `Le {date}, j’ai fait une encoche dans la poutre pour ton premier {km} km. Une grande.

Depuis, tu l’as refait {n} fois. J’ai continué. Les encoches sont de plus en plus petites. Ne le prends pas mal, c’est la poutre qui finit.

J’en ai choisi une deuxième. Du chêne.`],
    ["meme-poids", "fois-muscu", "fier", false, `{N} séances de musculation depuis {mois}.

La première poutre que j’ai posée ici, on s’y est mis à trois. La dernière, je l’ai montée avec Joren, en parlant d’autre chose.

Elles font le même poids. J’ai vérifié.`],
    ["ma-marque", "rempart-pierre", "question", false, `Le rempart est en pierre depuis le {date}. J’ai une question.

Sous chaque toit, je grave une petite marque. Je ne le dis à personne. Mais un rempart n’a pas de toit.

Il y a une pierre lisse, près de la porte. J’ai un ciseau dans la poche depuis trois jours. Ruben me regarde passer.

Je la grave, ma marque, ou je laisse la pierre comme elle est ?`, { attendre: 5, avec: ["ruben"], choix: [
      ["graver", "Grave-la", "J’ai gravé ma marque au rempart, comme tu me l’as dit. Elle est petite. Elle est droite."],
      ["laisser", "Laisse la pierre", "J’ai laissé la pierre lisse, comme tu me l’as dit. Je sais que c’est moi. Ça me va."],
    ] }],
    ["cent", "compte-100", "court", true, `Cent séances.

J’avais écrit une page. Je l’ai rabotée. Il reste ça.`],
    ["ca-tourne", "bati-moulin", "inquiet", false, `Le moulin est fini depuis le {date}. Je ne dors pas.

Un toit, je connais. Un mur, je connais. Mais ça, ça tourne. Je n’avais jamais rien fait qui bouge encore quand je suis parti.

La nuit, je me lève et je vais écouter. Pour l’instant, tout va bien. J’y retourne ce soir.`, { attendre: 5 }],
    ["deux-roues", "longue-velo", "court", false, `{km} km à vélo, le {date}. Ta plus longue sortie.

J’ai fait des roues, avant. On les essaie dans la cour, sur dix pas. On ne sait jamais jusqu’où elles iront.`],
    ["sous-le-banc", "fois-precision", "court", true, `{N} séances à viser juste, depuis {mois}.

Une scie, c’est pareil. On regarde la ligne. On respire. On y va une fois.

J’ai raté une seule planche dans ce village. Je l’ai mise sous un banc. Personne ne l’a vue. Maintenant, tu sais.`],
    ["je-verifiais", "fois-danse", "drole", true, `Tu as dansé {n} fois depuis {mois}.

Je ne danse pas. Mais quand je pose un plancher, je marche dessus dans tous les sens, pour trouver la planche qui grince.

Un pas. Un pas. Un demi-tour.

Lison passait. Elle a dit que je dansais. J’ai dit que je vérifiais. J’ai vérifié jusqu’au soir.`],
    ["les-poutres", "printemps", "court", false, `C’est le printemps. Le bois travaille.

La nuit, on entend les poutres. Un craquement, puis un autre. Nine dit qu’elles se parlent. Elles s’étirent. Elles ont tenu tout l’hiver sans bouger.

J’ai dit à Nine qu’elle avait raison. C’était plus court à expliquer.`, { avec: ["nine"] }],
  ],
};
