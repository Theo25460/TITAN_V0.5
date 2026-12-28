// Les trois Effacés d'Obsidienne. Même forme que ceux des Marées. Un Effacé s'apaise quand la balise de son lieu brûle. Personne n'est vaincu ni blessé.
export { DEFENSES } from "../marees/effaces.mjs";
/** Les alliages qui servent aussi de défense au village, dès qu'on les a. */
export const DEFENSES_FABRIQUEES = { carillon: "bruit", cor: "bruit" };

export const EFFACES = {
  belier: {
    nom: "Le bélier de scories", lieu: "bergerie", epreuve: "belier", faible: "corde", taille: "Une charrette de pierres",
    origine: "Il menait le troupeau sur les chemins chauds. On a vendu les brebis. Il a continué devant, et la pierre l’a couvert.",
    geste: "Il fonce, s’arrête, et regarde si on le suit.",
    guet: ["Un nuage de poussière. Il avance par bonds.", "Un bélier en pierre. À chaque arrêt, il se retourne.", "Tends une corde. C’est à la corde qu’on le menait."],
    approche: ["Il y a des cailloux chauds devant la porte de l’étable.", "Un muret a été ouvert cette nuit. Le trou a des cornes."],
    arrivee: "Il descend la rue d’un trait. Au bout, il se retourne. Personne.",
    casse: "Il a trouvé la rue trop étroite. Elle est plus large, maintenant.",
    bien: "La corde se tend. Il la sent contre son cou et se met au pas.",
    mal: "Il fait trois allers et retours. Deux murets n’ont pas suivi. Il regrette d’être tout seul.",
    apaisement: "La croûte est tombée. Il marche devant cent brebis, et il ne se retourne plus.",
    apres: { ou: "À la bergerie, ou en tête d’un chemin.", fait: ["Il connaît les endroits où le sol est tiède. Les chats le suivent aussi.", "Il attend toujours la dernière."] },
    son: "Des cailloux qui roulent, et une clochette, très loin dedans.",
  },
  marteau: {
    nom: "Le marteau seul", lieu: "enclume", epreuve: "marteau", faible: "bruit", taille: "Un tronc d’arbre",
    origine: "On forgeait à deux. L’un frappait, l’autre répondait. Le second est parti sur la route. Le premier coup est resté.",
    geste: "Il frappe une fois, et laisse la place d’un autre coup.",
    guet: ["Boum. Silence. Boum.", "Un marteau, sans personne. Il frappe et il écoute.", "Réponds-lui. Une cloche, une casserole, ce que tu veux."],
    approche: ["Cette nuit, tous les clous qui dépassaient ont été enfoncés.", "Quelqu’un a frappé à chaque porte. Une seule fois."],
    arrivee: "Il s’arrête au milieu de la place. Il lève la tête et cogne.",
    casse: "Le pavé, puis la margelle du puits. Il cherche ce qui sonne le mieux.",
    bien: "Tu tapes sur une casserole. Il répond. Le village entier s’y met, plutôt faux.",
    mal: "Il a essayé toute la rue. La margelle du puits sonnait bien, dommage pour elle.",
    apaisement: "Il est posé sur l’enclume du carrefour. Quelqu’un lui répond.",
    apres: { ou: "À l’enclume du carrefour.", fait: ["Il répare les outils la nuit. Il en fait un peu trop.", "Si tu tapes deux fois, il te rend deux coups."] },
    son: "Un coup sourd. Puis un silence de la même longueur.",
  },
  braises: {
    nom: "Les braises errantes", lieu: "combe", epreuve: "braises", faible: "eau", taille: "Une file longue comme la rue",
    origine: "Chaque soir, chacun rapportait une braise du grand feu. Le grand feu s’est éteint. Les dernières cherchent encore leur maison.",
    geste: "Elles vont de porte en porte et se posent sur le seuil.",
    guet: ["Des lumières, tout en bas. Elles ne tremblent pas comme des lampes.", "Des braises, en file. Elles visitent les seuils.", "Mets de l’eau devant les portes. Elles s’arrêtent au bord, comme autour d’un foyer."],
    approche: ["Trois paillassons ont un petit rond noir au milieu.", "Hier soir, une fenêtre vide avait de la lumière."],
    arrivee: "La file entre dans le village. Une braise par porte.",
    casse: "Un seuil fume, puis un tas de foin. Elles ont l’air désolées.",
    bien: "Des bassines brillent devant les maisons. Les braises se rangent autour et se regardent dedans.",
    mal: "Le foin a brûlé, et deux paillassons avec. Elles s’étaient seulement assises.",
    apaisement: "Chacune a trouvé un pot, un couvercle, et quelqu’un pour dire bonsoir.",
    apres: { ou: "Dans les maisons, ou le long de la galerie rouge.", fait: ["Le soir, la plus petite fait le tour avant de rentrer.", "Personne n’a perdu ses clés depuis. Elles éclairent par terre."] },
    son: "Un crépitement doux, juste derrière la porte.",
  },
};
