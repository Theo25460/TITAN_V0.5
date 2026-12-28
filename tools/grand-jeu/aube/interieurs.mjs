// Les trois lieux où l'on entre dans la vallée de l'Aube. Même petit moteur que les Marées (commun/visites.mjs), trois énigmes d'une autre sorte :
// la mine se commande en frappant, la cave se devine en regardant les affaires des gens, la salle du cercle demande un air appris dehors.
const SACS = { tabouret: "le sac au tabouret", sel: "le sac qui sent le sel", couvercle: "le sac au couvercle", miroir: "le sac au miroir" };
const CROCHETS = { pierre: "tabouret", vague: "sel", flamme: "couvercle", etoile: "miroir" }, NOMS = { pierre: "la pierre", vague: "la vague", flamme: "la flamme", etoile: "l’étoile" };
const AIR = ["vent", "oeil", "ronce", "calme", "oeil"];

export const INTERIEURS = {
  mine: {
    lieu: "gue", scene: "mine", nom: "La mine noyée", minutes: 5, trouvaille: "casque", entree: "porte",
    son: "Un marteau de bois poussé par l’eau. Trois coups, sans fin. Puis, d’un coup, le silence.",
    salles: {
      porte: {
        nom: "La porte basse", vue: "Derrière la quatrième pierre du gué, une porte. On entend frapper, loin dessous.",
        voir: [{ id: "casques", nom: "Les casques", dit: "Onze, bien rangés, avec un bout de bougie. Tu en prends un." }],
        vers: { cage: {} },
      },
      cage: {
        nom: "La cage", vue: "Un ascenseur en bois. À côté, une barre de fer et un marteau.", enigme: true,
        voir: [
          { id: "ardoise", nom: "L’ardoise", dit: "« 2 coups : on monte. 3 coups : on descend. 5 coups : pause pour tout le monde. »" },
          { id: "coin", nom: "Le coin de l’ardoise", dit: "Une autre écriture, pressée : « Plus de pause jusqu’à la percée. » Quelqu’un l’a barrée." },
        ],
        vers: { porte: {}, galerie: { si: "gagne" } },
      },
      galerie: {
        nom: "La galerie droite", vue: "Toutes les galeries tournent autour de la roche. Celle-ci fonce dedans.",
        voir: [{ id: "trait", nom: "Le trait au mur", dit: "Une flèche vers la Cime, tout droit sous la montagne. Au bout, ils ont trouvé l’eau." }],
        vers: { cage: {}, source: {} },
      },
      source: {
        nom: "La source", vue: "L’eau tombe d’un conduit rond. Tout en haut, un petit rond de ciel, et un seau.", fin: true,
        voir: [{ id: "seau", nom: "Le seau", dit: "Il descend, il cogne, il remonte. Une voix râle. C’est le puits du hameau." }],
        vers: { galerie: {} },
      },
    },
    enigme: {
      but: "Descendre tout en bas, et entendre d’où vient l’eau.",
      regle: "La cage obéit au marteau. En bas, le vacarme couvre tout.",
      depart: { niveau: 0, pause: false },
      gestes: {
        deux: { nom: "Frapper deux coups", si: (e) => !e.pause && e.niveau > 0, sinon: (e) => (e.pause ? "Rien ne bouge. C’est la pause." : "La cage est déjà en haut."), faire: (e) => ({ ...e, niveau: e.niveau - 1 }) },
        trois: { nom: "Frapper trois coups", si: (e) => !e.pause && e.niveau < 3, sinon: (e) => (e.pause ? "Rien ne bouge. C’est la pause." : "Plus bas, c’est de l’eau."), faire: (e) => ({ ...e, niveau: e.niveau + 1 }) },
        cinq: { nom: "Frapper cinq coups", faire: (e) => ({ ...e, pause: !e.pause }) },
      },
      gagne: (e) => e.niveau === 3 && e.pause,
      dire: (e) => (e.pause ? ["Le marteau se tait. Ici, on n’entend que toi.", "Silence. L’eau est encore loin dessous.", "Silence. Ça coule, un étage plus bas.", "Silence. À gauche, de l’eau tombe. À gauche, donc."][e.niveau] : ["La cage attend.", "Premier étage. Le marteau cogne.", "Deuxième étage. Il cogne plus fort.", "Tout en bas. Impossible d’entendre quoi que ce soit."][e.niveau]),
      indices: ["Lis l’ardoise. Tout y est.", "En bas, il y a trop de bruit pour choisir une galerie.", "Trois coups, trois fois. Tout en bas, cinq coups."],
    },
  },

  cave: {
    lieu: "refuge", scene: "cave", nom: "La cave du refuge", minutes: 4, trouvaille: "moufle", entree: "echelle",
    son: "Le plancher qui craque au-dessus. Presque rien d’autre.",
    salles: {
      echelle: {
        nom: "L’échelle", vue: "Une trappe, sous l’ancien lit. Ça sent la pomme et la laine.",
        voir: [{ id: "pommes", nom: "Les pommes", dit: "Trois rangées, emballées une par une. Quelqu’un comptait revenir avant l’hiver." }],
        vers: { crochets: {} },
      },
      crochets: {
        nom: "Les crochets", vue: "Quatre sacs, quatre crochets. Quelqu’un les a raccrochés dans le désordre.", enigme: true,
        voir: [
          { id: "tabouret", nom: "Le sac au tabouret", dit: "Un tabouret pliant, usé jusqu’au tissu. Il s’asseyait souvent, celui-là." },
          { id: "sel", nom: "Le sac qui sent le sel", dit: "Du sel dans les coutures. Une corde nouée comme on noue un bateau." },
          { id: "couvercle", nom: "Le sac au couvercle", dit: "Un couvercle en fer, noir dessous. Pour garder les braises jusqu’au matin." },
          { id: "miroir", nom: "Le sac au miroir", dit: "Un petit miroir au bout d’un manche. Pour voir derrière sans se retourner." },
          { id: "vide", nom: "Le cinquième crochet", dit: "Tout neuf. Il n’a jamais servi." },
        ],
        vers: { echelle: {}, niche: { si: "gagne" } },
      },
      niche: {
        nom: "La niche", vue: "Un crochet plus bas que les autres. Une moufle rouge, et un mot.", fin: true,
        voir: [{ id: "mot", nom: "Le mot", dit: "« Isaure, je prends la gauche. Garde la droite, je reviens la chercher. » Il a oublié de la lui donner." }],
        vers: { crochets: {} },
      },
    },
    enigme: {
      but: "Rendre chaque sac à son crochet.",
      regle: "Au-dessus de chaque crochet, un dessin : une pierre, une vague, une flamme, une étoile.",
      depart: { pierre: "sel", vague: "miroir", flamme: "tabouret", etoile: "couvercle" },
      gestes: Object.fromEntries(Object.keys(CROCHETS).flatMap((a, i, l) => l.slice(i + 1).map((b) => [`${a}-${b}`, { nom: `Échanger ${NOMS[a]} et ${NOMS[b]}`, faire: (e) => ({ ...e, [a]: e[b], [b]: e[a] }) }]))),
      gagne: (e) => Object.entries(CROCHETS).every(([k, sac]) => e[k] === sac),
      dire: (e) => { const n = Object.entries(CROCHETS).filter(([k, sac]) => e[k] === sac).length; return n === 4 ? "Les quatre crochets s’enfoncent ensemble. Le mur s’ouvre d’une main." : n ? `Un crochet s’est enfoncé : ${NOMS[Object.keys(CROCHETS).find((k) => e[k] === CROCHETS[k])]}.` : "Aucun crochet ne bouge."; },
      indices: ["Ouvre les sacs. On range d’après ce qu’on porte.", `La flamme : ${SACS.couvercle}. La vague se sent de loin.`, "La pierre, c’est quelqu’un qui aime s’asseoir. L’étoile regarde derrière."],
    },
  },

  dessous: {
    lieu: "cercle", scene: "dessous", nom: "La salle sous le cercle", minutes: 4, trouvaille: "caillou", entree: "spirale",
    son: "Tes pas, répétés dix fois. Quand un siège s’enfonce, une note grave.",
    salles: {
      spirale: {
        nom: "L’escalier en rond", vue: "La pierre tiède a glissé. Dessous, des marches tournent.",
        voir: [{ id: "marche", nom: "La troisième marche", dit: "Elle est creusée au milieu. Dix personnes ont pris cet escalier toute leur vie." }],
        vers: { sieges: {} },
      },
      sieges: {
        nom: "Les dix sièges", vue: "Dix sièges de pierre en rond. Sur quatre d’entre eux, un signe.", enigme: true,
        voir: [
          { id: "usure", nom: "Le siège le plus usé", dit: "Les autres ont l’air neufs. Celui-ci a la forme de quelqu’un." },
          { id: "phrase", nom: "Les mots du sol", dit: "« Assieds-toi comme les pierres respirent. »" },
        ],
        vers: { spirale: {}, bassin: { si: "gagne" } },
      },
      bassin: {
        nom: "Le bassin du vote", vue: "Huit cailloux blancs, un noir. Au fond, la question : « Un chemin sans halte ? »",
        voir: [
          { id: "noir", nom: "Le caillou noir", dit: "Un nom dessous : Osmin. Il a appuyé fort." },
          { id: "compte", nom: "Recompter", dit: "Neuf. Il y a pourtant dix sièges." },
        ],
        vers: { sieges: {}, usee: {} },
      },
      usee: {
        nom: "Sous le siège usé", vue: "Le dixième caillou a roulé là. Il porte un nom : Firmin.", fin: true,
        voir: [{ id: "note", nom: "La note du secrétaire", dit: "« Firmin n’a pas voté. Il dormait. On a bien ri. »" }],
        vers: { bassin: {} },
      },
    },
    enigme: {
      but: "Réveiller la salle.",
      regle: "Quatre signes : le vent, l’œil, la ronce, et un siège tout lisse. L’ordre est dehors, dans le cercle.",
      depart: { rang: 0 },
      gestes: Object.fromEntries([["vent", "S’asseoir sur le vent"], ["oeil", "S’asseoir sur l’œil"], ["ronce", "S’asseoir sur la ronce"], ["calme", "S’asseoir sur le lisse"]].map(([id, nom]) => [id, { nom, faire: (e) => ({ rang: AIR[e.rang] === id ? e.rang + 1 : AIR[0] === id ? 1 : 0 }) }])),
      gagne: (e) => e.rang === AIR.length,
      dire: (e) => ["Les sièges sont tous remontés. Rien de grave.", "Une note. Le siège reste en bas.", "Deux notes.", "Trois notes. La poussière tremble.", "Quatre notes. Encore une.", "Cinq notes. Au milieu de la salle, l’eau se met à luire."][e.rang],
      indices: ["Le vent tourne autour des pierres, puis se tait. Toujours pareil.", "Remonte écouter le cercle. Tu peux sortir et revenir.", "Vent, œil, ronce, lisse, œil."],
    },
  },
};

/** Ce que la prochaine version du paquet de l'Aube ajoute. Aucun Élan, aucune balise, aucun chemin : rien de ce qui est déjà joué ne change. */
export const COMPLEMENT = {
  objets: { casque: { genre: "trouvaille" }, moufle: { genre: "trouvaille" }, caillou: { genre: "trouvaille" } },
  scenes: {
    mine: { lieu: "gue", image: "mine", interieur: "mine", si: ["ouvrage.puits"], donne: ["casque"], reponses: { frapper: {}, seau: {}, taire: {} } },
    cave: { lieu: "refuge", image: "refuge", interieur: "cave", si: ["ouvrage.refuge"], donne: ["moufle"], reponses: { isaure: { suite: "cime" }, garder: { suite: "cime" } } },
    dessous: { lieu: "cercle", image: "cercle", interieur: "dessous", si: ["epreuve.cercle"], donne: ["caillou"], reponses: { noir: {}, poche: {} } },
    moufle: { lieu: "hameau", qui: "isaure", image: "debut", si: ["scene.cave=isaure"], reponses: { attendre: {}, enfiler: {} } },
    firmin: { lieu: "porte", qui: "veilleur", image: "porte", si: ["scene.ouvert", "objet.caillou"], reponses: { dormir: {}, genoux: {} } },
  },
};

export const TEXTES = {
  scene: {
    mine: {
      titre: "Le seau d’Isaure",
      l1: "Le seau du hameau descend jusqu’ici. Voilà pourquoi le puits était à sec.",
      frapper: "Frapper deux coups sur le seau", frapperSuite: "Un silence. Puis, tout là-haut : « Ça ne va pas recommencer. »",
      seau: "Bien remplir le seau", seauSuite: "Il remonte lourd. La voix ne râle plus. Elle soupçonne.",
      taire: "Ne pas faire de bruit", taireSuite: "Elle chante en tirant la corde. Elle ne le sait sûrement pas.",
    },
    cave: {
      titre: "Une seule moufle",
      l1: "C’est la droite. Il ne la lui a jamais donnée.",
      isaure: "La porter à Isaure", isaureSuite: "Elle tient au chaud dans ta poche.",
      garder: "La garder pour Aurel", garderSuite: "L’autre est dans son sac, quelque part devant toi.",
    },
    dessous: {
      titre: "Le dixième caillou",
      l1: "Un vote compte toujours, même en retard.",
      noir: "Montrer le caillou au noir", noirSuite: "Tu les poses côte à côte, le temps de voir. Osmin se sentirait moins bête.",
      poche: "Le mettre dans ta poche", pocheSuite: "Il est lisse d’un côté. Celui où l’on dort.",
    },
    moufle: {
      titre: "La main droite",
      l1: "Où tu as trouvé ça ? Non. Ne dis rien.",
      l2: "Il perdait toujours la gauche.",
      attendre: "Attendre", attendreSuite: "Elle remue la soupe longtemps. De la main droite, sans enlever la moufle.",
      enfiler: "Elle te va bien", enfilerSuite: "« Très mal, elle est trop petite. » Elle ne l’enlève pas.",
    },
    firmin: {
      titre: "Firmin",
      l1: "Tu dis son nom. Rien. Tu le dis plus fort.",
      l2: "La montagne ronfle.",
      dormir: "Le laisser dormir", dormirSuite: "Tu repars sur la pointe des pieds. C’est idiot, il est en pierre.",
      genoux: "Poser le caillou sur ses genoux", genouxSuite: "Au matin, il y est encore. Mais retourné, côté « non ».",
    },
  },
  objet: { casque: "Casque à bougie", moufle: "Moufle rouge", caillou: "Caillou de Firmin" },
  objetAide: { casque: "Onze étaient rangés. Il en reste dix.", moufle: "La droite. Elle va avec une gauche.", caillou: "Le vote de quelqu’un qui dormait." },
};
