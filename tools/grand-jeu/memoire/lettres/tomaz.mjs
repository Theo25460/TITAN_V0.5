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

Depuis, tu en as couru {n} autres. J’ai continué. Les encoches sont de plus en plus petites. Ne le prends pas mal, c’est la poutre qui finit.

J’en ai choisi une deuxième. Du chêne.`],
    ["meme-poids", "fois-muscu", "fier", false, `{N} séances de musculation depuis {mois}.

La première poutre que j’ai posée ici, on s’y est mis à trois. La dernière, je l’ai montée avec Joren, en parlant d’autre chose.

Elles font le même poids. J’ai vérifié.`],
    ["ouverture", "rempart-pierre", "question", false, `Le rempart est en pierre depuis le {date}. J’ai une question.

J’ai laissé une ouverture, en bas. Grande comme un chat. Ruben dit que c’est un défaut. Je ne lui ai pas répondu.

La nuit, il y a un renard qui s’en sert. Il regarde avant de passer.

Dis-moi s’il faut la boucher.`, { attendre: 5, avec: ["ruben"] }],
    ["cent", "compte-100", "court", true, `Cent séances.

J’avais écrit une page. Je l’ai rabotée. Il reste ça.`],
    ["ca-tourne", "bati-moulin", "inquiet", false, `Le moulin est fini depuis le {date}. Je ne dors pas.

Un toit, je connais. Un mur, je connais. Mais ça, ça tourne. Je n’avais jamais rien fait qui bouge encore quand je suis parti.

La nuit, je me lève et je vais écouter. Pour l’instant, tout va bien. J’y retourne ce soir.`, { attendre: 5 }],
    ["deux-roues", "longue-velo", "court", false, `{km} km à vélo, le {date}. Ta plus longue sortie.

J’ai fait des roues, avant. On les essaie dans la cour, sur dix pas. On ne sait jamais jusqu’où elles iront.`],
  ],
};
