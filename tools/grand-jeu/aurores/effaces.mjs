// Les trois Effacés des Aurores. Même forme que ceux des Marées. Un Effacé s'apaise quand la balise de son lieu brûle. Personne n'est vaincu ni blessé.
// La cloche n'a pas d'épreuve : on ne la calme pas, on lui rapporte ce qu'elle a perdu. « rend » dit quelle scène le fait.
export { DEFENSES } from "../marees/effaces.mjs";

export const EFFACES = {
  givre: {
    nom: "Le cerf de givre", lieu: "chute", epreuve: "givre", faible: "eau", taille: "Une grange, sans compter les bois",
    origine: "Le premier dehors, chaque matin. Il ouvrait le chemin dans la neige, et on le suivait. Un matin, personne n’a suivi.",
    geste: "Il marche, tête basse, et ouvre un chemin que la neige referme.",
    guet: ["Une ligne avance dans la neige, toute seule.", "Un cerf, en glace. Il laisse un couloir derrière lui.", "Pose une bassine d’eau. Il s’arrêtait toujours pour boire."],
    approche: ["Un sentier mène à la porte du four. Il n’était pas là hier.", "Le deuxième sentier traverse le potager, puis la remise."],
    arrivee: "Il entre par le bas du village et trace tout droit.",
    casse: "Une palissade, un clapier vide, la moitié d’un tas de bûches. Le chemin est très propre.",
    bien: "Il voit l’eau. Il plie les pattes et il boit. La glace goutte de ses bois.",
    mal: "Au matin, un beau couloir traverse le village. La palissade était au milieu.",
    apaisement: "La glace a fondu sur ses flancs. Il ouvre le chemin, et on marche derrière.",
    apres: { ou: "À la cascade, puis sur le premier sentier du matin.", fait: ["Quand il neige, l’école ouvre quand même. Les enfants lui en veulent un peu.", "Il attend que tout le monde ait bu."] },
    son: "Un craquement régulier, comme des pas dans du sucre.",
  },
  cloche: {
    nom: "La cloche sans son", lieu: "clocher", rend: "scene.voix", faible: "corde", taille: "Une petite maison, à l’envers",
    origine: "Elle sonnait le retour, le soir. Le dernier coup est tombé dans la crevasse. Elle le cherche dans les bruits des autres.",
    geste: "Elle se balance. À chaque passage, elle prend un bruit et l’essaie.",
    guet: ["On n’entend plus la rivière. Elle coule, pourtant.", "Une cloche avance en se balançant. Les chiens aboient sans bruit.", "Attrape-la par la corde. C’est comme ça qu’on lui disait stop."],
    approche: ["Le coq a chanté ce matin. On l’a vu, on ne l’a pas entendu.", "Plus une porte ne grince. On a d’abord trouvé cela très bien."],
    arrivee: "Personne ne l’entend venir. On remarque seulement qu’on parle dans le vide.",
    casse: "Elle emporte une girouette, l’enclume et la sonnette de l’auberge. Le mur venait avec.",
    bien: "Deux personnes tiennent la corde. Les bruits retombent un par un. Le coq d’abord, vexé.",
    mal: "Elle a pris trois cheminées qui sifflaient. Le village a dormi comme jamais.",
    apaisement: "Elle a retrouvé son coup. Elle sonne le soir, une fois, et ça suffit.",
    apres: { ou: "Au clocher. Les jours de brume, au bord du village.", fait: ["Si quelqu’un tarde, elle sonne une deuxième fois. Doucement.", "Elle a rendu tous les bruits. Il reste un éternuement, sans propriétaire."] },
    son: "Aucun. C’est à cela qu’on la reconnaît.",
  },
  ombres: {
    nom: "Les ombres longues", lieu: "plaine", epreuve: "ombres", faible: "lumiere", taille: "De la porte jusqu’à la place",
    origine: "Des gens sont partis si vite que leur ombre n’a pas suivi. Elles se sont couchées, et elles ont attendu.",
    geste: "Elles se glissent sous les pieds des gens et essaient leurs pas.",
    guet: ["Le soir tombe plus tôt, du côté de la barrière.", "Des ombres, sans personne au bout. Elles cherchent des pieds.", "Une lampe, posée par terre. Une ombre sait toujours où se mettre près d’une lampe."],
    approche: ["Le facteur a deux ombres depuis hier. Il marche bizarrement.", "À midi, il faisait sombre sur la place. Seulement par terre."],
    arrivee: "Elles s’allongent dans la rue, sans bruit, jusqu’aux portes.",
    casse: "Quelqu’un trébuche, puis une charrette, puis la vitrine de l’échoppe.",
    bien: "Les lampes brûlent au ras du sol. Les ombres se rangent autour, toutes dans le même sens.",
    mal: "Trois personnes sont tombées dans la même brouette. Personne n’a rien, sauf la brouette.",
    apaisement: "Elles ne cherchent plus. Elles donnent l’heure, et elles raccompagnent les gens.",
    apres: { ou: "En rond autour de la balise de la plaine.", fait: ["En été, elles viennent faire de l’ombre au marché.", "La plus petite suit Nils. Il lui pose des questions."] },
    son: "Un tissu qu’on traîne sur la neige.",
  },
};
