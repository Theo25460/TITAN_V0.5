// Marthe : jardinière. Elle regarde pousser, elle ne tire sur rien. Râle contre les limaces, jamais contre les gens.
export default {
  id: "marthe",
  mot: `J’ai vu qu’il y avait de l’eau. J’ai sorti mes graines.

Marche où tu veux, sauf là où il y a une ficelle.`,
  lettres: [
    ["ici", "an-marthe", "tendre", false, `Un an que je jardine ici. Je suis arrivée le {date}, pour voir l’eau, et je devais rentrer avant la nuit.

J’avais semé trois rangs, juste pour essayer la terre. Cette semaine, j’ai trié les graines qu’ils m’ont données. Il y en a une pleine boîte.

Sur mes autres boîtes, j’écris d’où ça vient. Sur celle-là, j’ai écrit « ici ».`],
    ["deuxieme-seau", "repos", "tendre", false, `Ces jours-ci, tu te reposes. Au potager aussi, c’est le moment où je ne touche à rien.

La terre est mouillée, bien noire. Si je gratte maintenant, je casse tout. Les gens croient que jardiner, c’est s’agiter. La moitié du temps, je suis assise sur un seau retourné et je regarde.

Il y a un deuxième seau.`],
    ["cannelle", "fete-pommes", "desaccord", false, `La fête des pommes est finie, et Lison a mis de la cannelle dans ma compote.

Des pommes que j’ai vues fleurir ! Une pomme, ça a déjà un goût. C’est tout l’intérêt d’une pomme. Je n’ai rien dit devant les autres. J’ai mangé ma part, très lentement, en la regardant.

Dis-moi franchement : avec, ou sans ?`, { attendre: 1, avec: ["lison"], choix: [
      ["avec", "Avec cannelle", "Avec cannelle, tu m’avais dit. J’en ai remis une pincée. Ne le répète pas à Lison."],
      ["sans", "Sans cannelle", "Sans cannelle, tu m’avais dit. J’y pense à chaque compote, et ça me fait du bien."],
    ] }],
    ["ficelle", "mois-marche", "fier", false, `En {mois} l’an dernier, tes marches faisaient environ {a} km. Cette année, c’est {b}.

J’ai une ficelle autour du jeune pommier, avec un nœud là où elle fermait l’an dernier. Cette semaine, elle ne fait plus le tour. Je passe devant tous les matins et je n’avais rien vu.

J’ai pensé que toi non plus, peut-être.`],
    ["salade", "vague-tenue", "tendre", false, `Une vague de monstres est sortie du brouillard le {date}. Quand on a rouvert le refuge, rien n’était cassé.

Dans mon potager, l’herbe était couchée d’un bout à l’autre. Et plus loin, toute seule, il y avait une petite trace. Elle arrivait droit sur une salade, et elle en faisait le tour.

On m’a dit d’avoir peur des monstres. J’ai essayé toute la journée. De celui-là, je n’y arrive pas.`],
    ["fraise", "ete", "court", true, `C’est l’été. J’ai trouvé la première fraise et je te l’ai gardée.

Le rouge-gorge te dit merci.`],
    ["mains-poches", "debut", "tendre", false, `{N} séances depuis que le puits marche, et ça se voit d’ici.

Quand un semis sort de terre, on a envie de tirer dessus pour l’aider. J’ai appris à garder les mains dans mes poches. Alors je ne te donne aucun conseil. Je passe, je regarde, je suis contente.

À demain, ou à un autre jour.`],
    ["un-pied", "fois-yoga", "drole", true, `Tu as fait {n} séances de yoga. On m’a dit qu’il y a une posture qui s’appelle l’arbre.

Je suis allée regarder mes arbres. Aucun ne tient sur un pied avec les bras en l’air, et ils avaient tous l’air de se demander ce que je voulais.`],
    ["les-pois", "fois-etire", "tendre", false, `Tu as fait {n} séances pour t’étirer et respirer.

L’été, mes pois grimpent à une ficelle. Si je tire dessus, ils cassent. Si je les laisse, ils font un tour de plus chaque jour. On ne les voit jamais bouger. On les voit seulement arrivés.

Quand ils dépassent la ficelle, je leur en remets un bout, et je m’excuse du retard.`],
    ["le-merle", "dehors", "tendre", false, `Tes séances, c’est souvent dehors. Moi aussi, je suis dehors du matin au soir.

On finit par savoir des choses sans les avoir apprises. Quand les feuilles se retournent, il va pleuvoir. Quand le merle se tait, quelqu’un arrive.

J’ai essayé de l’expliquer à ceux qui restent près du feu. Ils ont hoché la tête poliment. Avec toi, je crois que ce n’est pas la peine.`],
  ],
};
