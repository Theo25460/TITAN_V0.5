// Joren : porteur d’eau et de nouvelles, toujours un peu en retard. Il s’étonne de tout, et il fait attention aux gens sans le dire.
export default {
  id: "joren",
  mot: `Le puits marche ! Alors je pose mes seaux ici.

S’il y a une nouvelle, tu l’apprendras par moi. Un peu après tout le monde.`,
  lettres: [
    ["annonce", "compte-50", "desaccord", true, `Cinquante séances, et c’est moi qui l’ai annoncé le premier !

Ruben dira le contraire. Il prétend qu’il a sonné du cor avant moi. Peut-être, mais un coup de cor, ça veut dire « cinquante séances » ou « il pleut », on ne sait jamais. Moi, j’ai fait toutes les portes, avec des mots.

Si on te demande, c’était moi.`, { avec: ["ruben"] }],
    ["haricots", "cumul-nage", "drole", true, `Tu as nagé plus de {n} km en tout depuis {mois} !

J’ai voulu savoir combien ça fait de seaux. Au premier essai, j’ai trouvé neuf mille. Au deuxième, quarante. Marthe a refait le calcul avec des haricots, et maintenant il y a des haricots partout.

Je n’ai toujours pas le bon chiffre, mais on a mangé des haricots toute la semaine.`, { avec: ["marthe"] }],
    ["alors", "semaines", "tendre", false, `{N} semaines. C’est le nombre de semaines où tu as bougé depuis le début.

Je les annonce le dimanche, en tirant le premier seau. Au début, personne n’écoutait. L’âne, un peu.

Maintenant, quand je suis en retard, il y a toujours quelqu’un qui m’attend au puits pour me demander : « Alors ? » Je ne savais pas que ça leur faisait plaisir. J’ai pensé que toi non plus, tu ne le savais pas.`],
    ["paille", "bati-ecurie", "tendre", false, `L’écurie est finie depuis le {date}, et l’âne n’a pas voulu y entrer.

J’ai essayé l’avoine, la lanterne et la conversation. Hier soir, il s’est mis à pleuvoir. Alors j’y suis allé le premier, pour lui montrer. Je me suis assis dans la paille et je me suis endormi.

Ce matin, il était couché à côté de moi. On n’en a pas reparlé.`, { attendre: 4 }],
    ["six-voyages", "courtes", "fier", false, `{N} séances de vingt minutes ou moins, ces deux derniers mois.

Vingt minutes, c’est le temps d’aller au puits et de revenir. J’y vais six fois par jour. Personne ne m’a jamais dit que c’était court. Au bout, il y a de l’eau pour tout le monde.`],
    ["matin-ou-soir", "debut", "question", true, `{N} séances depuis que le puits marche ! J’ai une question.

Je les annonce le matin ou le soir ? Le matin, tout le monde dort. Le soir, tout le monde est déjà au courant.`, { choix: [
      ["matin", "Le matin", "Tu m’avais dit d’annoncer le matin. Je le fais. Il paraît que je remplace le coq."],
      ["soir", "Le soir", "Tu m’avais dit d’annoncer le soir. Tout le monde m’écoute, la bouche pleine de soupe."],
    ] }],
    ["premier-au-courant", "premiere-six-mois", "drole", true, `Il y a six mois, le {date}, tu faisais ta première séance. J’étais parti l’annoncer en courant.

Dans la précipitation, je me suis trompé de porte et je l’ai dite à l’âne. C’est donc lui qui l’a su en premier.

Ce matin, quand je suis passé avec mes seaux, il m’a regardé. Je crois qu’il s’en souvient aussi.`],
    ["la-tete-haute", "fois-cheval", "drole", true, `Tu as fait {n} séances à cheval ! Je l’ai raconté à l’âne. Je pensais que ça lui ferait plaisir.

Il s’est redressé. Depuis, il marche la tête haute, il lève bien les pieds, et il ne veut plus porter mes seaux.

Je lui ai dit que les plus grands chevaux portaient de l’eau, eux aussi. Il m’a regardé comme si je venais de l’inventer. Je venais de l’inventer.`],
    ["un-pied-puis-l-autre", "fois-nage", "drole", true, `Tu as nagé {n} fois depuis {mois} ! Moi, l’eau, je la porte toute la journée, et je n’étais jamais entré dedans.

Hier, j’ai posé mes seaux au bord du lac. J’ai mis un pied. Puis l’autre. J’ai attendu. L’eau aussi.

Alors je suis ressorti, j’ai remis mes chaussures, et j’ai annoncé partout que j’avais nagé. À toi, je dis la vérité.`],
  ],
};
