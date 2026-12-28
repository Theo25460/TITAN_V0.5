// Les trois Effacés des Marées. Données pour F31 : qui c'était, ce qui l'arrête, comment il s'apaise. Rien ici n'est encore joué par le jeu.
// « guet » : ce que dit la tour de guet, un niveau de plus à chaque fois. « approche » : les deux jours d'avant, vus au village.
// Un Effacé s'apaise quand la balise de son lieu brûle. Il n'est jamais vaincu, et personne n'est blessé.
export const DEFENSES = ["lumiere", "bruit", "eau", "corde"];

export const EFFACES = {
  barque: {
    nom: "La barque sans rameur", lieu: "mouillage", epreuve: "derive", faible: "corde", taille: "Un attelage",
    origine: "La barque de Kelig. Un homme pressé l’a empruntée et ne l’a pas attachée. Depuis, elle cherche où déposer les gens.",
    geste: "Elle s’arrête devant une porte, attend qu’on monte, et repart à vide.",
    guet: ["Quelque chose de long, sans bruit. Ça vient de la mer.", "Une barque. Elle glisse sur l’herbe.", "Montre-lui une corde. Personne ne l’a jamais attachée."],
    approche: ["Ce matin, l’herbe est mouillée en ligne droite.", "On a trouvé une algue sur la place. Une seule."],
    arrivee: "Elle remonte la rue et s’arrête à chaque porte.",
    casse: "En repartant, elle accroche une gouttière, puis la barrière.",
    bien: "Une corde est tendue dans la rue. Elle s’y range, comme à un quai.",
    mal: "Elle contourne, polie, et emporte la barrière. La prochaine fois, une corde.",
    apaisement: "Elle a repris son bleu. Kelig reconnaît chaque éraflure.",
    apres: { ou: "À la cale, ou en route avec la marée.", fait: ["Elle se range toute seule quand Kelig siffle.", "Une grenouille voyage dedans. Elle ne descend jamais."] },
    son: "De l’eau contre du bois, là où il n’y a pas d’eau.",
  },
  nuee: {
    nom: "La nuée d’écume", lieu: "tourelle", epreuve: "nuee", faible: "lumiere", taille: "Une place entière",
    origine: "Des sternes. Elles suivaient les bateaux. Plus de bateaux, alors elles ont tourné sur place. À force, on ne voit que du blanc.",
    geste: "Elle tourne autour de tout ce qui ressemble à un mât.",
    guet: ["Du blanc, haut dans le ciel. Ce n’est pas de la neige.", "Une nuée. Elle cherche un mât.", "Allume une lumière qui ne bouge pas. Elles sauront où se poser."],
    approche: ["Le linge a disparu du fil. Il est sur le toit.", "On a entendu cent cris dans la nuit. Puis plus rien."],
    arrivee: "Le blanc tombe sur le village et tourne autour d’une cheminée.",
    casse: "Les tuiles s’envolent par petits paquets.",
    bien: "La lanterne brûle sur la place. Le cercle ralentit et se pose. Pendant une minute, le village est tout blanc.",
    mal: "Elles tournent jusqu’au matin. Trois rangs de tuiles sont partis. La prochaine fois, une lanterne.",
    apaisement: "Cent douze sternes se disputent les meilleures places.",
    apres: { ou: "À la tourelle. L’une d’elles te suit partout.", fait: ["Elles crient quand une voile approche.", "Le soir, elles changent toutes de place. C’est très long."] },
    son: "Un souffle, puis cent cris à l’envers.",
  },
  homard: {
    nom: "Le vieux homard de pierre", lieu: "jetee", epreuve: "homard", faible: "bruit", taille: "Une petite maison",
    origine: "La statue de la jetée. On frappait trois coups sur sa pince avant de grimper. Un soir sans bateau, il est descendu voir.",
    geste: "Il fait un pas, s’assoit sur ce qui est là, et garde.",
    guet: ["C’est lourd. Le sol prévient avant lui.", "Un homard en pierre. Il cherche une jetée où s’asseoir.", "Frappe trois coups. Il s’arrêtait toujours pour ça."],
    approche: ["Trois fois dans la nuit, les tasses ont tremblé.", "Un trou rond dans le chemin. Au fond, de l’eau de mer."],
    arrivee: "Il traverse la place sans regarder personne, et choisit un toit.",
    casse: "Il s’assoit. Le toit fait ce qu’il peut.",
    bien: "Trois coups de cloche. Il baisse une antenne et s’assoit au milieu de la place. Il gêne un peu.",
    mal: "Il s’assoit sur l’auvent, l’air satisfait. La prochaine fois, la cloche. Trois coups.",
    apaisement: "Il est remonté sur son socle. Il tient la balise entre ses pinces.",
    apres: { ou: "Au bout de la jetée.", fait: ["Mahaut lui raconte sa journée. Il écoute bien.", "Quand ça souffle, les bateaux se mettent derrière lui."] },
    son: "Un pas, un silence, un pas.",
  },
};
