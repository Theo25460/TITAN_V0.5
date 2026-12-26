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
      "hameau~pont": [[1211,1078],[1243,1079],[1294,1083],[1314,1082],[1325,1079],[1335,1073],[1373,1044],[1384,1040],[1403,1037]],
      "hameau~ponton": [[1211,1078],[1163,1080],[1153,1077],[1147,1072],[1142,1066],[1122,1032],[1115,1014],[1109,975],[1104,952],[1102,933]],
      "hameau~clairiere": [[1211,1078],[1183,1080],[1160,1086],[1140,1097],[1102,1126],[1085,1135],[1066,1142],[1055,1145],[1044,1144],[1019,1136],[1012,1135],[1001,1137],[984,1146]],
      "hameau~gorge": [[1211,1078],[1258,1080],[1330,1088],[1349,1093],[1363,1099],[1376,1108],[1422,1145],[1453,1161]],
      "ponton~ilot": [[1102,933],[1092,937],[1066,949],[1040,959],[1013,966],[986,971],[958,972],[930,970],[902,965],[874,967]],
      "clairiere~refuge": [[984,1146],[973,1151],[964,1158],[933,1188],[920,1197],[905,1201],[882,1201],[848,1192],[825,1189],[815,1185],[808,1181],[800,1172],[781,1144],[764,1130],[758,1127],[752,1126],[735,1131],[728,1129],[725,1121],[726,1106]],
      "refuge~guet": [[726,1106],[712,1079],[705,1072],[699,1071],[665,1071],[658,1073],[638,1082],[612,1086],[601,1090],[587,1096],[567,1108],[523,1132],[492,1138]],
      "guet~passerelle": [[492,1138],[502,1132],[495,1130],[495,1124],[504,1109],[516,1094],[531,1081],[571,1048],[597,1029]],
      "passerelle~montee": [[597,1029],[574,1044],[523,1082],[467,1119],[457,1124],[411,1138],[396,1140],[384,1140],[377,1139],[363,1132],[350,1123],[308,1082],[298,1076],[280,1069],[267,1061],[255,1052],[235,1032],[216,1019],[209,1011],[197,987],[192,981],[175,966],[172,957],[172,950],[177,941],[195,921],[210,898],[224,885],[234,878],[244,873],[286,865],[300,861],[306,857],[310,852],[310,846],[309,841]],
      "montee~belvedere": [[309,841],[285,837],[260,829],[251,823],[219,793],[210,787],[199,782],[184,779],[172,779],[161,781],[139,790],[128,792],[116,793],[85,791],[74,787],[61,780],[28,758],[21,750],[17,740],[16,724],[16,656],[17,646],[20,641],[28,636],[43,632],[75,630],[107,630],[137,626],[148,622],[164,612]],
      "belvedere~escalier": [[164,612],[165,593],[161,571],[162,565],[164,560],[167,558],[176,555],[192,557],[222,565],[237,568],[248,567],[271,561],[282,561],[292,566],[307,577],[314,580],[340,586],[373,597],[384,597],[390,595],[397,588],[400,579],[398,573],[386,554],[382,544],[379,497],[379,490],[381,483],[385,479],[394,474],[421,471],[453,459]],
      "passerelle~escalier": [[597,1029],[627,1019],[652,1007],[672,993],[696,973],[707,961],[714,952],[729,920],[742,895],[747,880],[755,842],[756,766],[759,747],[765,728],[790,670],[799,657],[821,635],[828,625],[832,614],[837,595],[840,564],[850,530],[851,510],[849,491],[845,480],[836,468],[809,444],[790,430],[775,424],[734,411],[714,406],[699,404],[679,405],[637,416],[583,424],[556,430],[513,432],[506,434],[501,438],[491,452],[486,456],[476,458],[453,459]],
      "escalier~corniche": [[453,459],[476,459],[486,456],[491,453],[503,437],[509,433],[516,431],[547,431],[559,430],[582,424],[636,416],[682,405],[698,404],[733,407]],
      "corniche~cascade": [[733,407],[751,415],[767,419],[831,420],[855,423],[865,438],[876,452],[889,464],[902,475],[918,484],[935,492],[954,498],[973,503],[1036,533],[1048,542],[1052,548],[1056,559],[1057,610],[1059,620],[1063,624],[1076,627],[1079,630],[1087,643],[1104,652],[1108,657],[1112,670],[1115,674],[1120,676],[1126,676],[1135,671],[1145,659],[1162,638],[1174,618],[1199,588],[1214,562],[1221,553],[1233,544],[1257,533],[1263,525],[1265,518],[1265,511],[1261,484],[1260,472],[1262,460],[1270,430],[1269,394]],
      "pont~halte": [[1403,1037],[1421,1028],[1437,1016],[1505,956],[1515,945],[1524,932],[1529,921],[1535,903]],
      "halte~gue": [[1535,903],[1558,886],[1571,878],[1582,873],[1605,866],[1619,859],[1630,849],[1634,842],[1636,835],[1636,823],[1633,812],[1616,772],[1595,717],[1586,700],[1568,679]],
      "gue~atelier": [[1568,679],[1569,623],[1576,585],[1577,553],[1579,538],[1585,515],[1601,479],[1608,461]],
      "gue~pre": [[1568,679],[1569,651],[1571,635],[1575,624],[1588,600],[1599,571],[1606,561],[1617,549],[1674,494],[1688,487],[1711,481],[1726,480],[1749,482],[1755,484],[1760,487],[1771,502],[1783,512]],
      "atelier~cascade": [[1608,461],[1660,413],[1665,404],[1666,398],[1660,391],[1626,372],[1616,366],[1608,358],[1603,348],[1586,302],[1583,280],[1578,270],[1567,254],[1557,243],[1542,232],[1532,228],[1525,227],[1518,229],[1512,232],[1502,241],[1497,243],[1491,242],[1478,237],[1468,237],[1440,248],[1414,255],[1393,266],[1365,270],[1351,276],[1319,303],[1309,309],[1285,320],[1274,330],[1269,340],[1268,351],[1268,375],[1269,394]],
      "atelier~cercle": [[1608,461],[1617,453],[1627,447],[1657,438],[1682,427],[1721,420],[1744,413],[1765,401],[1824,362]],
      "pre~cercle": [[1783,512],[1773,504],[1767,498],[1761,484],[1760,475],[1762,470],[1767,464],[1801,438],[1821,419],[1851,384],[1852,379],[1852,376],[1848,372],[1839,367],[1824,362]],
      "pre~archive": [[1783,512],[1764,525],[1760,530],[1758,537],[1760,547],[1767,570],[1767,577],[1762,595],[1761,602],[1767,640],[1770,672]],
      "archive~vigie": [[1770,672],[1764,678],[1753,682],[1747,686],[1737,699],[1732,702],[1728,701],[1717,688],[1710,683],[1701,684],[1694,690],[1690,700],[1689,711],[1689,723],[1692,758],[1692,770],[1687,796],[1688,808],[1691,818],[1697,828],[1715,849],[1789,919],[1818,938],[1826,946],[1829,953],[1831,964],[1828,975],[1824,985]],
      "vigie~gorge": [[1824,985],[1789,991],[1757,994],[1730,998],[1718,999],[1703,998],[1661,988],[1613,987],[1593,990],[1559,1001],[1515,1026],[1504,1037],[1501,1044],[1499,1055],[1498,1091],[1496,1107],[1489,1133],[1483,1143],[1477,1148],[1453,1161]],
      "halte~vigie": [[1535,903],[1555,908],[1569,914],[1598,934],[1615,944],[1648,956],[1683,964],[1726,985],[1741,988],[1773,989],[1824,985]],
      "cercle~porte": [[1824,362],[1895,308],[1928,286],[1973,246],[1983,240],[1994,236]],
      },
      // La barque : du premier au dernier point sur l'eau, dans le tracé du même nom.
      eau: { "ponton~ilot": [1, 9], "corniche~cascade": [4, 12] },
    },
  };

  if (root.TitanAtlas) root.TitanAtlas.paquets.aube = PACK;
  root.TitanAtlasAube = PACK;
  if (typeof module !== "undefined") module.exports = PACK;
})(typeof window !== "undefined" ? window : globalThis);
