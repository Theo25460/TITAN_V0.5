/* L'Atlas des passeurs, feuille 1 : la vallée de l'Aube (mission N5). Rien que des règles : aucun texte (js/textes/atlas.js et
   mobile/src/i18n/messages/atlas.ts), aucune image. Le moteur est js/core/atlas-moteur.js ; ajouter une région, c'est ajouter un paquet.
   Le serveur reçoit ce paquet sans « carte » : tools/build-atlas-sql.mjs l'écrit dans la migration, et refuse un écart.
   Une version publiée ne change plus de règles : un joueur garde celle de la région commencée. Un nouveau coût, c'est une nouvelle version.

   Conditions : voir l'en-tête du moteur. « ouvrage.pont » = l'ouvrage existe ; « balises.6 » = six balises allumées ; « ! » inverse. */
(function (root) {
  "use strict";

  const PACK = {
    id: "aube", version: 1, depart: "hameau", porte: "porte", balisesPorte: 6,
    capeDepart: "sarcelle", objetsDepart: ["lanterne"],
    couts: { balise: 3, epreuve: 2, gardien: 4, refaire: 3, raccourci: 2, libre: 3 },
    libres: ["cairn", "banc", "abri"],

    // « balise » : les conditions pour l'allumer. « releve » : quand le lieu change de visage sur la carte.
    lieux: {
      hameau: { type: "village", balise: [], releve: ["balise.hameau"] },
      pont: { type: "pont", balise: ["ouvrage.pont"], releve: ["ouvrage.pont"] },
      halte: { type: "camp", balise: [], releve: ["balise.halte"] },
      clairiere: { type: "bois", releve: ["scene.clairiere"] },
      refuge: { type: "refuge", balise: [], releve: ["ouvrage.refuge"] },
      guet: { type: "guet", epreuve: "cerf", releve: ["epreuve.guet"] },
      ponton: { type: "ponton", releve: ["ouvrage.barque"] },
      ilot: { type: "lac", balise: [], releve: ["balise.ilot"] },
      passerelle: { type: "passerelle", releve: [] },
      montee: { type: "sentier", balise: [], releve: ["balise.montee"] },
      belvedere: { type: "tour", releve: ["ouvrage.tour"] },
      escalier: { type: "escalier", releve: [] },
      corniche: { type: "corniche", releve: [] },
      cascade: { type: "cascade", releve: [] },
      atelier: { type: "moulin", balise: [], releve: ["ouvrage.roue"] },
      gue: { type: "gue", releve: [] },
      pre: { type: "pierres", releve: ["scene.pierres"] },
      archive: { type: "archive", releve: ["ouvrage.archive"] },
      vigie: { type: "guet", epreuve: "renard", releve: ["epreuve.vigie"] },
      gorge: { type: "gorge", releve: [] },
      cercle: { type: "pierres", balise: ["epreuve.cercle"], epreuve: "pierres", releve: ["balise.cercle"] },
      porte: { type: "porte", balise: ["epreuve.porte"], epreuve: "veilleur", releve: ["balise.porte"] },
    },

    chemins: {
      "hameau~pont": { a: "hameau", b: "pont", cout: 1 },
      "hameau~ponton": { a: "hameau", b: "ponton", cout: 1 },
      "hameau~clairiere": { a: "hameau", b: "clairiere", cout: 1 },
      "hameau~gorge": { a: "hameau", b: "gorge", cout: 2, si: ["objet.corde"] },
      "ponton~ilot": { a: "ponton", b: "ilot", cout: 2, si: ["ouvrage.barque"] },
      "clairiere~refuge": { a: "clairiere", b: "refuge", cout: 1 },
      "refuge~guet": { a: "refuge", b: "guet", cout: 1 },
      "guet~passerelle": { a: "guet", b: "passerelle", cout: 1 },
      "passerelle~montee": { a: "passerelle", b: "montee", cout: 1 },
      "montee~belvedere": { a: "montee", b: "belvedere", cout: 2 },
      "belvedere~escalier": { a: "belvedere", b: "escalier", cout: 2, cache: ["savoir.reperage.1", "talisman.lanterne", "scene.clairiere=lanterne"] },
      "passerelle~escalier": { a: "passerelle", b: "escalier", cout: 2 },
      "escalier~corniche": { a: "escalier", b: "corniche", cout: 1 },
      "corniche~cascade": { a: "corniche", b: "cascade", cout: 2, si: ["ouvrage.barque"] },
      "pont~halte": { a: "pont", b: "halte", cout: 1, si: ["ouvrage.pont"] },
      "halte~gue": { a: "halte", b: "gue", cout: 1 },
      "gue~atelier": { a: "gue", b: "atelier", cout: 1 },
      "gue~pre": { a: "gue", b: "pre", cout: 1 },
      "atelier~cascade": { a: "atelier", b: "cascade", cout: 1 },
      "atelier~cercle": { a: "atelier", b: "cercle", cout: 2 },
      "pre~cercle": { a: "pre", b: "cercle", cout: 1 },
      "pre~archive": { a: "pre", b: "archive", cout: 1 },
      "archive~vigie": { a: "archive", b: "vigie", cout: 1 },
      "vigie~gorge": { a: "vigie", b: "gorge", cout: 2, si: ["objet.corde"], cache: ["savoir.reperage.1", "talisman.lanterne"] },
      "halte~vigie": { a: "halte", b: "vigie", cout: 2 },
      "cercle~porte": { a: "cercle", b: "porte", cout: 2, si: ["balises.6"] },
    },

    // Les manières d'un même ouvrage ont le même prix ; aucune n'est meilleure. La dernière demande le savoir « ouvrage ».
    ouvrages: {
      puits: { lieu: "hameau", cout: 3 },
      salle: { lieu: "hameau", cout: 5 },
      forge: { lieu: "hameau", cout: 5 },
      pont: { lieu: "pont", cout: 6, choix: { pierre: {}, cordes: { donne: ["corde"] }, bois: { si: ["savoir.ouvrage.1"] } } },
      refuge: { lieu: "refuge", cout: 5, choix: { bardeaux: {}, ardoises: {}, mousse: { si: ["savoir.ouvrage.1"] } } },
      barque: { lieu: "ponton", cout: 3 },
      tour: { lieu: "belvedere", cout: 5 },
      roue: { lieu: "atelier", cout: 6, si: ["scene.roue"] },
      archive: { lieu: "archive", cout: 5, choix: { tuiles: {}, verre: {}, chaume: { si: ["savoir.ouvrage.1"] } } },
    },

    // Deux façons de gagner : « pas » (franchir), ou « confiance » une fois « appui » pas faits (être reconnu).
    epreuves: {
      renard: { tours: 7, pas: 6, confiance: 2, appui: 2, depart: 3, souffle: 6, suite: ["rafale", "calme", "regard"] },
      cerf: { tours: 10, pas: 7, confiance: 3, appui: 2, depart: 3, souffle: 6, suite: ["regard", "rafale", "ronces", "calme"], donne: ["graine"] },
      pierres: { tours: 10, pas: 8, confiance: 2, appui: 6, depart: 3, souffle: 6, suite: ["rafale", "regard", "ronces", "calme", "regard"] },
      veilleur: { gardien: true, tours: 13, pas: 14, confiance: 4, appui: 4, depart: 3, souffle: 6, suite: ["calme", "regard", "calme", "ronces", "regard", "rafale"] },
    },

    objets: {
      corde: { genre: "outil" }, gourde: { genre: "outil" }, cloche: { genre: "outil" },
      lanterne: { genre: "talisman" }, boussole: { genre: "talisman" }, longuevue: { genre: "talisman" },
      renard: { genre: "compagnon" },
      lettres: { genre: "trouvaille" }, engrenage: { genre: "trouvaille" }, page: { genre: "trouvaille" }, bocal: { genre: "trouvaille" },
      graine: { genre: "trouvaille" }, broche: { genre: "trouvaille" }, pierre: { genre: "trouvaille" }, cle: { genre: "trouvaille" },
    },

    // « auto » : la scène s'ouvre en arrivant. « discret » : rien ne l'annonce, il faut regarder le lieu.
    // Une réponse qui coûte de l'Élan laisse toujours une trace : « carte.marques », ou « suite », la région qui la relira (tools/atlas/controle.mjs).
    // Une réponse « attendre » ferme la scène sans rien décider ; « construire » bâtit l'ouvrage au lieu de noter une réponse.
    scenes: {
      debut: { lieu: "hameau", qui: "isaure", image: "debut", auto: true, reponses: { commencer: {}, passeurs: {} } },
      pont: { lieu: "pont", qui: "osmin", image: "pont", auto: true, si: ["!ouvrage.pont"],
        reponses: { pierre: { construire: ["pont", "pierre"] }, cordes: { construire: ["pont", "cordes"] }, bois: { construire: ["pont", "bois"] }, attendre: { attendre: true } } },
      clairiere: { lieu: "clairiere", image: "clairiere", auto: true, donne: ["renard"], reponses: { asseoir: {}, lanterne: {} } },
      halte: { lieu: "halte", qui: "osmin", image: "halte", auto: true, donne: ["gourde"], reponses: { lire: {}, demander: {}, rester: { si: ["savoir.parole.1"] } } },
      marche: { lieu: "hameau", image: "debut", si: ["ouvrage.pont=pierre"], reponses: { soleil: {}, vague: {} } },
      salle: { lieu: "hameau", qui: "isaure", image: "debut", si: ["ouvrage.salle"], reponses: { feu: {}, table: {}, chant: { si: ["savoir.parole.1"] } } },
      copeaux: { lieu: "halte", qui: "osmin", image: "halte", si: ["ouvrage.pont=bois"], reponses: { garder: {}, offrir: {} } },
      hameau: { lieu: "halte", qui: "osmin", image: "halte", si: ["savoir.parole.2", "scene.halte"], reponses: { inviter: {} } },
      frere: { lieu: "refuge", image: "refuge", si: ["ouvrage.refuge"], reponses: { lire: {}, recopier: {} } },
      echos: { lieu: "ilot", image: "belvedere", auto: true, reponses: { appeler: {}, taire: {} } },
      lac: { lieu: "ilot", image: "bivouac", si: ["savoir.traversee.3"], reponses: { veiller: {} } },
      sentier: { lieu: "montee", image: "clairiere", auto: true, reponses: { chercher: {} } },
      bocal: { lieu: "clairiere", image: "clairiere", si: ["scene.sentier"], donne: ["bocal"], reponses: { ramasser: {} } },
      lucioles: { lieu: "montee", image: "clairiere", si: ["objet.bocal"], reponses: { ouvrir: { cout: 3 }, suspendre: { cout: 3 } } },
      belvedere: { lieu: "belvedere", qui: "solenne", image: "belvedere", auto: true, reponses: { phare: {}, mer: {}, solitude: { si: ["savoir.parole.1"] } } },
      tour: { lieu: "belvedere", qui: "solenne", image: "belvedere", si: ["ouvrage.tour"], donne: ["longuevue"], reponses: { regarder: {}, ecouter: {} } },
      nuit: { lieu: "belvedere", qui: "solenne", image: "bivouac", si: ["savoir.traversee.3", "ouvrage.tour"], reponses: { compter: {} } },
      marches: { lieu: "escalier", image: "belvedere", discret: true, donne: ["cle"], reponses: { ramasser: {} } },
      rouleau: { lieu: "corniche", image: "belvedere", discret: true, si: ["!objet.corde"], donne: ["corde"], reponses: { prendre: {} } },
      dent: { lieu: "cascade", image: "atelier", auto: true, donne: ["engrenage"], reponses: { prendre: {} } },
      atelier: { lieu: "atelier", qui: "balt", image: "atelier", auto: true, reponses: { aider: {}, regarder: {} } },
      roue: { lieu: "atelier", qui: "balt", image: "atelier", si: ["scene.atelier", "objet.engrenage"], reponses: { ensemble: { cout: 4 }, laisser: { cout: 4 } } },
      forge: { lieu: "hameau", qui: "balt", image: "debut", si: ["ouvrage.forge", "scene.atelier"], reponses: { rester: {}, partir: {} } },
      pierres: { lieu: "pre", image: "cercle", auto: true, donne: ["pierre"], reponses: { soleil: { cout: 4 }, porte: { cout: 4 }, attendre: { attendre: true } } },
      coffret: { lieu: "archive", image: "refuge", discret: true, si: ["objet.cle"], donne: ["boussole"], reponses: { ouvrir: {} } },
      archive: { lieu: "archive", image: "refuge", si: ["ouvrage.archive"], donne: ["page"], reponses: { lire: {}, ranger: {} } },
      gorge: { lieu: "gorge", image: "bivouac", auto: true, donne: ["lettres", "cloche"], reponses: { ramasser: {} } },
      barque: { lieu: "ponton", image: "belvedere", si: ["ouvrage.barque"], donne: ["lettres"], reponses: { ramasser: {} } },
      vigie: { lieu: "vigie", image: "belvedere", si: ["epreuve.vigie"], donne: ["lettres"], reponses: { ramasser: {} } },
      lettres: { lieu: "hameau", qui: "isaure", image: "debut", si: ["scene.gorge", "scene.barque", "scene.vigie"], reponses: { donner: { cout: 4, suite: "cime" }, bruler: { cout: 4, suite: "cime" } } },
      cercle: { lieu: "cercle", image: "cercle", auto: true, si: ["!epreuve.cercle"], reponses: { observer: {} } },
      porte: { lieu: "porte", qui: "veilleur", image: "porte", auto: true, si: ["!epreuve.porte"], reponses: { tenir: {} } },
      ouvert: { lieu: "porte", qui: "veilleur", image: "ouvert", auto: true, si: ["balise.porte"], donne: ["broche"], reponses: { page: {}, mer: {} } },
      recit: { lieu: "porte", qui: "veilleur", image: "porte", si: ["savoir.parole.3", "scene.ouvert"], reponses: { ecouter: {} } },
    },

    // Chaque chapitre terminé donne un rang de savoir à placer. Aucun lieu n'est obligatoire, sauf la porte.
    chapitres: [
      { id: "signal", si: ["balises.2"] },
      { id: "pages", si: ["balises.5"] },
      { id: "porte", si: ["balise.porte"] },
    ],
    quetes: [
      { id: "signal", genre: "principale", etapes: [{ id: "puits", si: ["ouvrage.puits"] }, { id: "hameau", si: ["balise.hameau"] }, { id: "deux", si: ["balises.2"] }] },
      { id: "pages", genre: "principale", si: ["balises.2"], etapes: [{ id: "trois", si: ["balises.3"] }, { id: "quatre", si: ["balises.4"] }, { id: "cinq", si: ["balises.5"] }] },
      { id: "porte", genre: "principale", si: ["balises.5"], etapes: [{ id: "six", si: ["balises.6"] }, { id: "veilleur", si: ["epreuve.porte"] }, { id: "balise", si: ["balise.porte"] }] },
      { id: "renard", genre: "secondaire", si: [["scene.clairiere", "vu.clairiere"]], etapes: [{ id: "rencontre", si: ["scene.clairiere"] }] },
      { id: "lettres", genre: "secondaire", si: [["scene.gorge", "scene.barque", "scene.vigie"]], etapes: [{ id: "gorge", si: ["scene.gorge"] }, { id: "barque", si: ["scene.barque"] }, { id: "vigie", si: ["scene.vigie"] }, { id: "remise", si: ["scene.lettres"] }] },
      { id: "roue", genre: "secondaire", si: [["scene.atelier", "objet.engrenage"]], etapes: [{ id: "balt", si: ["scene.atelier"] }, { id: "dent", si: ["objet.engrenage"] }, { id: "pose", si: ["scene.roue"] }, { id: "tourne", si: ["ouvrage.roue"] }] },
      { id: "pierres", genre: "secondaire", si: ["vu.pre"], etapes: [{ id: "releve", si: ["scene.pierres"] }] },
      { id: "lucioles", genre: "secondaire", si: ["scene.sentier"], etapes: [{ id: "bocal", si: ["objet.bocal"] }, { id: "sentier", si: ["scene.lucioles"] }] },
      { id: "frere", genre: "secondaire", si: ["ouvrage.refuge"], etapes: [{ id: "mur", si: ["scene.frere"] }] },
    ],

    // Une cape ne change que l'apparence. Quatre au départ, huit pour ce qui a été fait.
    capes: {
      sarcelle: { couleur: "#1F5560" }, garance: { couleur: "#7A2A2A" }, ocre: { couleur: "#9A6B22" }, mousse: { couleur: "#46562E" },
      ardoise: { couleur: "#3A4657", si: ["balises.2"] },
      ivoire: { couleur: "#B9AE96", si: ["ouvrage.salle"] },
      soleil: { couleur: "#B5762A", motif: "soleil", si: ["scene.marche=soleil"] },
      vague: { couleur: "#2F6B7E", motif: "vague", si: ["scene.marche=vague"] },
      tresse: { couleur: "#6B5236", motif: "tresse", si: ["ouvrage.pont=cordes"] },
      cedre: { couleur: "#5A3A28", motif: "cedre", si: ["scene.copeaux"] },
      braise: { couleur: "#8C3B1E", motif: "braise", si: ["ouvrage.forge"] },
      aube: { couleur: "#A8596A", motif: "aube", si: ["balise.porte"] },
    },

    // Pour les écrans seulement : pixels de la carte, tracés calculés sur le relief. Le serveur ne reçoit pas cette partie.
    carte: {
      places: {"hameau": [946.4, 813.6, 528.0, 528.0], "hameau-r": [1078.4, 937.6, 264.0, 264.0], "pont": [1186.4, 820.8, 432.0, 432.0], "pont-r": [1266.4, 892.8, 272.0, 272.0], "pont-cordes": [1266.4, 892.8, 272.0, 272.0], "pont-bois": [1266.4, 892.8, 272.0, 272.0], "halte": [1318.4, 686.4, 432.0, 432.0], "halte-r": [1434.4, 794.4, 200.0, 200.0], "clairiere": [768.0, 929.6, 432.0, 432.0], "clairiere-r": [884.0, 1037.6, 200.0, 200.0], "refuge": [509.6, 888.8, 432.0, 432.0], "refuge-r": [625.6, 996.8, 200.0, 200.0], "refuge-ardoises": [625.6, 996.8, 200.0, 200.0], "refuge-mousse": [625.6, 996.8, 200.0, 200.0], "guet": [276.0, 921.6, 432.0, 432.0], "guet-r": [392.0, 1029.6, 200.0, 200.0], "ponton": [885.6, 716.8, 432.0, 432.0], "ponton-r": [1001.6, 824.8, 200.0, 200.0], "ilot": [657.6, 750.4, 432.0, 432.0], "ilot-r": [773.6, 858.4, 200.0, 200.0], "passerelle": [380.8, 812.8, 432.0, 432.0], "montee": [92.8, 624.8, 432.0, 432.0], "montee-r": [208.8, 732.8, 200.0, 200.0], "belvedere": [0.0, 396.0, 380.0, 432.0], "belvedere-r": [64.0, 504.0, 200.0, 200.0], "escalier": [236.8, 242.4, 432.0, 432.0], "corniche": [516.8, 190.4, 432.0, 432.0], "cascade": [1052.8, 177.6, 432.0, 432.0], "atelier": [1392.0, 244.0, 432.0, 432.0], "atelier-r": [1508.0, 352.0, 200.0, 200.0], "gue": [1352.0, 462.4, 432.0, 432.0], "pre": [1566.4, 296.0, 432.0, 432.0], "pre-r": [1682.4, 404.0, 200.0, 200.0], "archive": [1553.6, 454.4, 432.0, 432.0], "archive-r": [1669.6, 562.4, 200.0, 200.0], "archive-verre": [1669.6, 562.4, 200.0, 200.0], "archive-chaume": [1669.6, 562.4, 200.0, 200.0], "vigie": [1608.0, 768.8, 432.0, 432.0], "vigie-r": [1724.0, 876.8, 200.0, 200.0], "gorge": [1236.8, 944.8, 432.0, 420.8], "cercle": [1608.0, 145.6, 432.0, 432.0], "cercle-r": [1724.0, 253.6, 200.0, 200.0], "porte": [1777.6, 20.0, 270.4, 432.0], "porte-r": [1857.6, 92.0, 190.4, 272.0]},
      taille: [2048, 1366],
      // Où se tient ce que l'on affronte, de haut en bas dans l'image de l'épreuve : l'écran le garde au-dessus du texte.
      cadres: { renard: 0.36, cerf: 0.38, pierres: 0.57, veilleur: 0.34 },
      // Ce que laisse un choix payant : une phrase de plus au lieu (atlas.marque.…), et des lueurs sur la carte [x, y, rayon].
      marques: {
        "lucioles-ouvrir": { lieu: "montee", si: ["scene.lucioles=ouvrir"], lueurs: [[286, 838, 8], [268, 826, 7], [251, 818, 8], [235, 801, 7], [219, 797, 6], [203, 781, 8], [185, 783, 7], [167, 776, 6], [149, 791, 8], [128, 790, 6], [104, 797, 7], [303, 868, 7], [281, 863, 8], [259, 873, 6], [238, 881, 8], [218, 887, 7], [208, 908, 6], [190, 926, 8], [170, 951, 6]] },
        "lucioles-suspendre": { lieu: "montee", si: ["scene.lucioles=suspendre"], lueurs: [[343, 828, 30], [356, 812, 7], [330, 846, 6], [362, 838, 7]] },
        "roue-ensemble": { lieu: "atelier", si: ["scene.roue=ensemble"], lueurs: [[1566, 441, 15], [1568, 464, 15]] },
        "roue-laisser": { lieu: "atelier", si: ["scene.roue=laisser"], lueurs: [[1567, 453, 22]] },
        "pierres-soleil": { lieu: "pre", si: ["scene.pierres=soleil"], lueurs: [[1762, 512, 18], [1751, 531, 14], [1737, 553, 12], [1721, 577, 10], [1703, 603, 8]] },
        "pierres-porte": { lieu: "pre", si: ["scene.pierres=porte"], lueurs: [[1795, 490, 18], [1803, 469, 14], [1810, 447, 12], [1815, 424, 10], [1819, 400, 8]] },
        "lettres-donner": { lieu: "hameau", si: ["scene.lettres=donner"], lueurs: [[1186, 1072, 16], [1172, 1080, 10]] },
        "lettres-bruler": { lieu: "hameau", si: ["scene.lettres=bruler"], lueurs: [[1170, 1106, 20], [1170, 1106, 9]] },
      },
      lieux: {
      hameau: [1211, 1078],
      pont: [1403, 1037],
      halte: [1535, 903],
      clairiere: [984, 1146],
      refuge: [726, 1105],
      guet: [492, 1138],
      ponton: [1102, 933],
      ilot: [874, 967],
      passerelle: [597, 1029],
      montee: [309, 841],
      belvedere: [164, 612],
      escalier: [453, 459],
      corniche: [733, 407],
      cascade: [1269, 394],
      atelier: [1608, 460],
      gue: [1568, 679],
      pre: [1783, 512],
      archive: [1770, 671],
      vigie: [1824, 985],
      gorge: [1453, 1161],
      cercle: [1824, 362],
      porte: [1994, 236],
      },
      traces: {
      "hameau~pont": [[1211,1078],[1317,1083],[1344,1068],[1375,1042],[1403,1037]],
      "hameau~ponton": [[1211,1078],[1165,1082],[1146,1074],[1114,1016],[1102,933]],
      "hameau~clairiere": [[1211,1078],[1187,1078],[1158,1085],[1092,1132],[1057,1146],[1032,1143],[1014,1131],[984,1146]],
      "hameau~gorge": [[1211,1078],[1335,1088],[1354,1093],[1393,1120],[1421,1146],[1453,1161]],
      "ponton~ilot": [[1102,933],[1080,940],[1008,941],[964,962],[950,965],[907,965],[874,959],[874,967]],
      "clairiere~refuge": [[984,1146],[966,1154],[923,1197],[898,1203],[876,1201],[849,1191],[826,1191],[814,1186],[797,1172],[783,1142],[766,1133],[753,1130],[744,1137],[727,1136],[723,1126],[726,1105]],
      "refuge~guet": [[726,1105],[710,1070],[700,1068],[694,1071],[676,1073],[661,1069],[638,1085],[612,1084],[583,1096],[567,1110],[533,1126],[519,1137],[507,1132],[492,1138]],
      "guet~passerelle": [[492,1138],[505,1130],[509,1133],[495,1131],[492,1135],[489,1131],[499,1119],[501,1110],[517,1093],[597,1029]],
      "passerelle~montee": [[597,1029],[457,1126],[432,1129],[405,1140],[380,1141],[366,1136],[352,1126],[309,1080],[296,1074],[283,1073],[252,1051],[236,1031],[212,1019],[192,977],[175,970],[168,959],[173,944],[198,920],[207,900],[231,877],[237,873],[290,866],[309,859],[315,851],[315,846],[309,841]],
      "montee~belvedere": [[309,841],[259,832],[216,789],[191,779],[166,779],[129,794],[79,791],[26,758],[3,736],[-21,721],[-24,711],[-16,679],[-15,653],[-9,642],[8,641],[45,631],[107,631],[131,625],[143,627],[164,612]],
      "belvedere~escalier": [[164,612],[166,584],[160,574],[158,562],[160,557],[170,553],[243,570],[267,560],[284,559],[311,581],[331,582],[373,598],[388,599],[404,582],[385,557],[381,545],[381,509],[377,488],[379,481],[403,469],[414,475],[420,475],[430,467],[453,459]],
      "passerelle~escalier": [[597,1029],[628,1020],[659,1003],[704,966],[716,950],[730,916],[745,892],[756,844],[757,750],[786,676],[796,659],[818,641],[832,618],[838,594],[841,556],[851,530],[850,487],[841,471],[789,428],[721,407],[696,403],[674,405],[641,416],[581,423],[562,431],[512,430],[496,440],[492,457],[453,459]],
      "escalier~corniche": [[453,459],[483,460],[493,457],[494,444],[503,433],[512,430],[564,431],[577,425],[634,417],[688,403],[733,407]],
      "corniche~cascade": [[733,407],[744,418],[758,420],[855,423],[874,433],[944,493],[979,505],[1005,524],[1041,540],[1052,553],[1057,567],[1058,644],[1062,648],[1074,647],[1080,652],[1081,678],[1107,700],[1112,712],[1109,730],[1115,749],[1121,754],[1141,749],[1155,730],[1164,724],[1174,708],[1203,688],[1216,667],[1233,658],[1254,656],[1263,652],[1267,638],[1259,595],[1270,567],[1269,394]],
      "pont~halte": [[1403,1037],[1424,1027],[1500,962],[1526,931],[1535,903]],
      "halte~gue": [[1535,903],[1570,877],[1618,861],[1631,850],[1637,837],[1635,816],[1617,777],[1594,713],[1588,701],[1568,679]],
      "gue~atelier": [[1568,679],[1568,619],[1577,585],[1578,541],[1583,520],[1608,460]],
      "gue~pre": [[1568,679],[1569,635],[1588,603],[1598,570],[1677,491],[1687,485],[1717,479],[1740,482],[1754,480],[1762,484],[1764,496],[1769,503],[1773,502],[1773,507],[1783,512]],
      "atelier~cascade": [[1608,460],[1664,411],[1670,397],[1667,392],[1638,380],[1607,360],[1596,332],[1594,316],[1584,303],[1583,274],[1565,250],[1532,226],[1513,228],[1501,247],[1494,247],[1480,235],[1470,234],[1433,253],[1416,251],[1402,260],[1398,269],[1360,269],[1348,276],[1325,300],[1287,317],[1271,328],[1267,341],[1269,394]],
      "atelier~cercle": [[1608,460],[1622,448],[1657,439],[1684,425],[1721,421],[1744,414],[1824,362]],
      "pre~cercle": [[1783,512],[1776,510],[1773,502],[1769,503],[1764,496],[1763,486],[1755,480],[1757,473],[1819,422],[1838,397],[1858,378],[1853,372],[1824,362]],
      "pre~archive": [[1783,512],[1758,525],[1756,533],[1757,547],[1764,562],[1766,560],[1769,572],[1759,600],[1766,627],[1770,671]],
      "archive~vigie": [[1770,671],[1766,681],[1753,680],[1740,702],[1731,708],[1726,707],[1724,694],[1717,685],[1702,678],[1695,685],[1688,705],[1693,766],[1685,804],[1691,821],[1715,850],[1758,887],[1788,919],[1827,943],[1832,954],[1832,969],[1824,985]],
      "vigie~gorge": [[1824,985],[1810,986],[1791,992],[1748,994],[1727,1000],[1698,998],[1671,989],[1655,987],[1599,988],[1562,999],[1529,1019],[1519,1022],[1503,1035],[1498,1048],[1498,1103],[1488,1139],[1482,1147],[1453,1161]],
      "halte~vigie": [[1535,903],[1568,912],[1608,941],[1645,956],[1680,962],[1729,987],[1775,990],[1824,985]],
      "cercle~porte": [[1824,362],[1896,306],[1925,288],[1980,240],[1994,236]],
      },
    },
  };

  if (root.TitanAtlas) root.TitanAtlas.paquets.aube = PACK;
  root.TitanAtlasAube = PACK;
  if (typeof module !== "undefined") module.exports = PACK;
})(typeof window !== "undefined" ? window : globalThis);
