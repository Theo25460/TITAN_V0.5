// Les trois lieux où l'on entre dans les forges d'Obsidienne. Même petit moteur que partout (commun/visites.mjs). Trois énigmes encore différentes :
// la grande forge a quatre clapets qui se commandent entre eux, la galerie une voie de garage, le four un sol à balayer sans revenir sur le propre.
const CLAPETS = ["premier", "deuxieme", "troisieme", "quatrieme"], ORDINAL = ["la première", "la deuxième", "la troisième", "la quatrième"];
const WAGONS = { lampes: "les lampes", outils: "les outils", gravats: "les gravats" };
const PAS = { haut: [0, -1], bas: [0, 1], gauche: [-1, 0], droite: [1, 0] };
const DEPART = { x: 0, y: 2, propre: ["0,2"] };
const dedans = (e, [dx, dy]) => e.x + dx >= 0 && e.x + dx < 3 && e.y + dy >= 0 && e.y + dy < 3, ou = (e, [dx, dy]) => `${e.x + dx},${e.y + dy}`;

export const INTERIEURS = {
  fonderie: {
    lieu: "fonderie", scene: "fonderie", nom: "La grande forge", minutes: 6, trouvaille: "tablier", entree: "porte",
    son: "Le vent dans quatre cheminées. À chaque clapet ouvert, une note de plus.",
    salles: {
      porte: {
        nom: "La porte", vue: "Un mot est cloué : « Je reviens dans une minute. »",
        voir: [{ id: "clou", nom: "Le clou", dit: "Il a été planté par quelqu’un de pressé. Il tient par politesse." }],
        vers: { salle: {} },
      },
      salle: {
        nom: "La salle des enclumes", vue: "Douze enclumes en rond, froides. Sur chacune, un bol.",
        voir: [
          { id: "bols", nom: "Les bols", dit: "Onze sont vides. Dans le dernier, la cuillère tient debout." },
          { id: "petite", nom: "L’enclume du fond", dit: "Une caisse est posée devant, pour être à la bonne hauteur." },
        ],
        vers: { porte: {}, vestiaire: {}, cheminees: {} },
      },
      vestiaire: {
        nom: "Le vestiaire", vue: "Douze crochets, douze tabliers. Un seul est très petit.",
        voir: [
          { id: "petit", nom: "Le petit tablier", dit: "« Brune », brodé de travers. Les poches sont pleines de clous." },
          { id: "grand", nom: "Le crochet du maître", dit: "Il est vide. L’ombre du tablier est restée sur le mur." },
        ],
        vers: { salle: {} },
      },
      cheminees: {
        nom: "Sous les cheminées", vue: "Quatre conduits, quatre clapets, quatre chaînes. La salle est pleine de fumée froide.", enigme: true,
        voir: [{ id: "craie", nom: "La craie au mur", dit: "« Celui d’à côté bouge aussi. Tant pis pour moi. »" }],
        vers: { salle: {}, foyer: { si: "gagne" } },
      },
      foyer: {
        nom: "Le grand foyer", vue: "De la cendre, en tas. Une chaise tournée vers elle.", fin: true,
        voir: [
          { id: "chaise", nom: "La chaise", dit: "Une couverture, et trois traits au couteau sur l’accoudoir. Le quatrième n’est pas fini." },
          { id: "tablier", nom: "Le tablier par terre", dit: "Un grand, celui du maître. Un nom est brodé sur la poche : Basile." },
        ],
        vers: { cheminees: {} },
      },
    },
    enigme: {
      but: "Ouvrir les quatre clapets, pour que la fumée sorte.",
      regle: "Une chaîne change son clapet, et ceux d’à côté.",
      depart: { ouverts: [1, 0, 0, 1] },
      gestes: Object.fromEntries(CLAPETS.map((id, i) => [id, { nom: `Tirer ${ORDINAL[i]} chaîne`, faire: (e) => ({ ouverts: e.ouverts.map((o, j) => (Math.abs(i - j) <= 1 ? 1 - o : o)) }) }])),
      gagne: (e) => e.ouverts.every(Boolean),
      dire: (e) => ["Tout est fermé. On ne voit plus tes mains.", "Un clapet ouvert. La fumée cherche la sortie.", "Deux clapets ouverts. On distingue le mur.", "Trois clapets ouverts. Il en manque un.", "Les quatre sont ouverts. La fumée monte d’un coup, et la lumière descend."][e.ouverts.reduce((t, x) => t + x, 0)],
      indices: ["Tirer deux fois la même chaîne ne sert à rien.", "L’ordre ne compte pas.", "Tire chaque chaîne une fois."],
    },
  },

  galerie: {
    lieu: "galerie", scene: "galerie", nom: "La galerie rouge", minutes: 4, trouvaille: "pion", entree: "rails",
    son: "Des roues sur du fer. Et, dans le tuyau, une voix qui annonce ses coups.",
    salles: {
      rails: {
        nom: "Les rails", vue: "Deux rails partent dans le rouge. Le tuyau court au plafond.",
        voir: [{ id: "tuyau", nom: "Le tuyau", dit: "« À toi. — Je sais. — Je dis ça comme ça. »".replaceAll(" — ", " » « ") }],
        vers: { garage: {} },
      },
      garage: {
        nom: "La voie de garage", vue: "Trois wagons bouchent le passage. À côté, un bout de voie vide.", enigme: true,
        voir: [
          { id: "ardoise", nom: "L’ardoise", dit: "« Les lampes devant. Ensuite les outils. Les gravats à la fin. Merci. »" },
          { id: "ordre", nom: "Les wagons", dit: "Devant toi : les gravats, puis les outils, puis les lampes. Exactement l’inverse." },
        ],
        vers: { rails: {}, cantine: { si: "gagne" } },
      },
      cantine: {
        nom: "La cantine", vue: "Une longue table, des bancs, un calendrier arrêté.",
        voir: [
          { id: "calendrier", nom: "Le calendrier", dit: "Onze ans de croix. Un jour, les croix deviennent des pions." },
          { id: "place", nom: "La seule assiette", dit: "En face, une autre chaise est tirée. Personne ne s’y est assis." },
        ],
        vers: { garage: {}, cachette: {} },
      },
      cachette: {
        nom: "Derrière la planche", vue: "Une planche bouge. Derrière, une boîte de jeu.", fin: true,
        voir: [{ id: "couteau", nom: "Le petit couteau", dit: "Des copeaux de liège autour. Le travail est soigné." }],
        vers: { cantine: {} },
      },
    },
    enigme: {
      but: "Faire partir le train dans le bon ordre.",
      regle: "On ne bouge que le wagon du bout. Celui qui est garé en dernier ressort en premier.",
      depart: { voie: ["lampes", "outils", "gravats"], garage: [], train: [] },
      gestes: {
        garer: { nom: "Garer le premier wagon", si: (e) => e.voie.length > 0 && e.garage.length < 2, sinon: (e) => (e.voie.length ? "La voie de garage est pleine." : "Il n’y a plus rien sur la voie."), faire: (e) => ({ ...e, voie: e.voie.slice(0, -1), garage: [...e.garage, e.voie.at(-1)] }) },
        partir: { nom: "Accrocher le premier wagon au train", si: (e) => e.voie.length > 0, sinon: () => "Il n’y a plus rien sur la voie.", faire: (e) => ({ ...e, voie: e.voie.slice(0, -1), train: [...e.train, e.voie.at(-1)] }) },
        sortir: { nom: "Accrocher le wagon garé", si: (e) => e.garage.length > 0, sinon: () => "La voie de garage est vide.", faire: (e) => ({ ...e, garage: e.garage.slice(0, -1), train: [...e.train, e.garage.at(-1)] }) },
        reculer: { nom: "Décrocher le dernier wagon", si: (e) => e.train.length > 0, sinon: () => "Le train est vide.", faire: (e) => ({ ...e, train: e.train.slice(0, -1), voie: [...e.voie, e.train.at(-1)] }) },
      },
      gagne: (e) => e.train.join() === "lampes,outils,gravats",
      dire: (e) => (e.train.join() === "lampes,outils,gravats" ? "Les lampes s’allument une par une. Le train s’en va sans toi." : e.train.length === 3 ? `En tête du train : ${WAGONS[e.train[0]]}. L’ardoise n’est pas d’accord.` : e.train.length ? `En tête du train : ${WAGONS[e.train[0]]}.` : "Le train attend son premier wagon."),
      indices: ["Les lampes partent devant. Il faut les atteindre.", "Gare les deux wagons qui gênent.", "Garer, garer, accrocher les lampes. Puis vider le garage."],
    },
  },

  four: {
    lieu: "four", scene: "four", nom: "Le four éteint", minutes: 3, trouvaille: "gauche", entree: "devant",
    son: "Un balai sur la brique. Quand tout est propre, les pas ne font plus de bruit.",
    salles: {
      devant: {
        nom: "Devant le four", vue: "Un balai est posé contre la brique. Il n’est pas poussiéreux.",
        voir: [
          { id: "miettes", nom: "Les miettes", dit: "Fraîches. Un moineau est du même avis." },
          { id: "brique", nom: "La brique", dit: "Un trait par nuit. Tu arrêtes de compter à deux cents." },
        ],
        vers: { sole: {} },
      },
      sole: {
        nom: "Dans le four", vue: "Neuf grandes dalles, grises de cendre. Au fond à droite, une porte basse.", enigme: true,
        voir: [{ id: "traces", nom: "Les traces", dit: "Aucune. Quelqu’un balaie en partant, et recule jusqu’à la porte." }],
        vers: { devant: {}, chambre: { si: "gagne" } },
      },
      chambre: {
        nom: "La chambre du four", vue: "La brique garde un reste de chaleur. Il y a un lit, fait au carré.", fin: true,
        voir: [
          { id: "pierres", nom: "Trois petites pierres", dit: "Posées l’une sur l’autre, comme un début de mur." },
          { id: "chaussures", nom: "La place des chaussures", dit: "Deux ronds sans poussière. Des petites pointures." },
        ],
        vers: { sole: {} },
      },
    },
    enigme: {
      but: "Balayer les neuf dalles, et finir devant la petite porte.",
      regle: "On ne repasse pas sur une dalle propre. Tu pars d’en bas à gauche. La porte est en haut à droite.",
      depart: DEPART,
      gestes: {
        ...Object.fromEntries(Object.entries(PAS).map(([id, d]) => [id, {
          nom: { haut: "Balayer devant", bas: "Balayer derrière", gauche: "Balayer à gauche", droite: "Balayer à droite" }[id],
          si: (e) => dedans(e, d) && !e.propre.includes(ou(e, d)), sinon: (e) => (dedans(e, d) ? "C’est propre. Tu ne vas pas marcher dessus." : "Un mur. Il est propre aussi."),
          faire: (e) => ({ x: e.x + d[0], y: e.y + d[1], propre: [...e.propre, ou(e, d)].sort() }),
        }])),
        secouer: { nom: "Secouer le balai et recommencer", faire: () => DEPART },
      },
      gagne: (e) => e.propre.length === 9 && e.x === 2 && e.y === 0,
      dire: (e) => (e.propre.length === 9 ? (e.x === 2 && e.y === 0 ? "Tout est propre. La petite porte s’ouvre sans bruit." : "Tout est propre, mais la porte est de l’autre côté.") : e.x === 2 && e.y === 0 ? "Te voilà devant la porte. Derrière toi, il reste de la cendre." : `Dalles propres : ${e.propre.length} sur 9.`),
      indices: ["Ne va pas trop vite vers la porte.", "Fais une rangée entière avant de changer.", "Comme un serpent : une rangée dans un sens, la suivante dans l’autre."],
    },
  },
};
