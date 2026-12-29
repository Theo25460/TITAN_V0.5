// Anselme : le plus âgé, tient le cahier du village. Précis et tendre. Il peut parler de ce qui est écrit avant lui (archives).
export default {
  id: "anselme",
  mot: `Je m’appelle Anselme. J’écris ce qu’on oublierait.

Qui a réparé ce puits ? Je voudrais commencer par là.`,
  lettres: [
    ["la-tache", "premiere-un-an", "tendre", false, `Il y a un an, le {date}, tu faisais ta première séance ici.

Je n’étais pas là. Quelqu’un l’avait notée sur un bout de papier, avec une faute et une tache de soupe. J’ai voulu la recopier au propre, à la première page du cahier.

J’ai essayé deux fois. C’était mieux avec la tache. J’ai collé le papier.`, { archives: true }],
    ["du-doigt", "seuil-un-an", "fier", false, `Ton premier {km} km a un an. C’était le {date}.

J’ai relu la ligne, puis celles d’après. Depuis, tu l’as refait {n} fois.

Je n’ai rien ajouté. J’ai seulement passé le doigt dessus. L’encre est sèche, elle tient bien.`, { archives: true }],
    ["une-page", "nouveau-sport", "question", false, `Tu as essayé un nouveau sport le {date}. J’ai ouvert une page.

En haut, j’ai mis le nom. Dessous, j’écris d’habitude ce que la personne en a pensé, mais je ne sais pas et je ne veux rien inventer.

Alors dis-moi, et j’écris : ça t’a plu, ou tu ne sais pas encore ?`, { choix: [
      ["plu", "Ça m’a plu", "À la page de ton nouveau sport, j’ai écrit « ça m’a plu ». J’aime bien les pages courtes."],
      ["encore", "Je ne sais pas encore", "À la page de ton nouveau sport, j’ai écrit « à voir ». J’ai laissé de la place dessous."],
    ] }],
    ["le-crayon", "complet", "tendre", false, `Le dernier chantier est fini depuis le {date}. Tout est bâti.

J’avais prévu une grande phrase pour ce jour-là. Je suis sorti la chercher. Dehors, Tomaz balayait des copeaux, Marthe se disputait avec une limace, et quelqu’un demandait ce qu’on mangeait.

Je suis rentré et j’ai écrit ça.`, { attendre: 2 }],
    ["les-blancs", "an-anselme", "tendre", false, `Un an que je tiens ce cahier, depuis le {date}. On croit que j’y écris tout.

Ce n’est pas vrai. Je n’écris pas qui a pleuré, ni pourquoi. Je laisse un blanc, et je sais ce qu’il veut dire.

Il y en a quelques-uns dans tes pages aussi. Je n’ai rien demandé. Ils sont très bien où ils sont.`],
    ["la-mouche", "compte-200", "drole", true, `Deux cents séances. J’en avais compté deux cent une.

J’ai tout relu, page par page, une fois à la lumière du jour, une fois à la bougie. La séance en trop était une mouche écrasée.

J’ai corrigé le total. J’ai gardé la mouche. Elle a l’air de courir.`],
    ["la-marge", "mois-course", "fier", false, `En {mois} l’an dernier, tes courses faisaient environ {a} km. Cette année, {b}.

J’ai posé les deux pages côte à côte. Sur l’ancienne, j’écrivais gros, pour que ça remplisse. Sur la nouvelle, j’ai serré les lignes et j’ai fini dans la marge.

Je n’aime pas écrire dans la marge. Cette fois, ça m’a fait plaisir.`],
    ["une-ligne", "fois-marche", "tendre", false, `Tu as marché {n} fois depuis {mois}. Dans le cahier, une marche tient sur une ligne.

J’ai voulu savoir ce qu’il y avait dedans. J’ai pris ma canne et j’ai fait le tour du pré, en notant tout. Une pierre plate. Deux voix. L’odeur du pain. Un moment où je ne pensais à rien.

J’ai rempli quatre pages. Depuis, quand j’écris « une marche », je laisse un peu de blanc autour.`],
  ],
};
