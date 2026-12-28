/* L'Atlas des passeurs, feuille 2 : l'archipel des Marées. Préparation du grand jeu : aucun écran et aucun serveur ne lisent encore ce fichier.
   Même format que js/core/atlas-aube.js, pour pouvoir le remplacer dans js/core/ le jour de la mission N11. Les textes sont dans textes.mjs.

   Ce que l'Aube n'a pas :
   - « maree » sur un chemin : « basse » ou « haute ». Sans lui, le chemin est toujours ouvert. La règle est dans maree.mjs ;
   - « epreuveBasse » sur un lieu : l'épreuve que l'on y passe à marée basse ;
   - « interieur » sur une scène : un lieu où l'on entre (interieurs.mjs). La scène se joue à la fin de la visite, comme n'importe quelle autre.
   Aucun identifiant n'est repris de l'Aube, sauf ce que la personne emporte avec elle : objets et capes. */
(function (root) {
  "use strict";

  const PACK = {
    id: "marees", version: 1, depart: "port", porte: "passe", balisesPorte: 6,
    maree: { depart: "basse" },
    capeDepart: "sarcelle", objetsDepart: ["lanterne"],
    couts: { balise: 3, epreuve: 2, gardien: 4, refaire: 3, raccourci: 2, libre: 3 },
    libres: ["cairn", "banc", "abri"],

    lieux: {
      port: { type: "village", balise: [], releve: ["balise.port"] },
      cale: { type: "cale", releve: ["ouvrage.canot"] },
      jetee: { type: "jetee", balise: ["epreuve.jetee"], epreuve: "homard", releve: ["balise.jetee"] },
      maison: { type: "maison", releve: ["scene.bleu"] },
      salines: { type: "salines", balise: [], releve: ["ouvrage.vannes"] },
      grand: { type: "plage", releve: [] },
      nez: { type: "falaise", releve: [] },
      estran: { type: "estran", releve: ["ouvrage.cabane"] },
      bouchots: { type: "bouchots", releve: [] },
      gouter: { type: "ile", balise: [], releve: ["balise.gouter"] },
      mouillage: { type: "mouillage", balise: ["epreuve.mouillage"], epreuve: "derive", releve: ["balise.mouillage"] },
      banc: { type: "banc", releve: [] },
      epave: { type: "epave", releve: ["scene.epave"] },
      couche: { type: "tourCouchee", releve: ["scene.foyer"] },
      phare: { type: "phare", balise: ["scene.phare"], releve: ["ouvrage.lampe"] },
      tourelle: { type: "phare", balise: ["epreuve.tourelle"], epreuve: "nuee", releve: ["balise.tourelle"] },
      grotte: { type: "grotte", releve: ["scene.grotte"] },
      bouee: { type: "bouee", releve: [] },
      feu: { type: "phare", balise: ["ouvrage.feu"], releve: ["ouvrage.feu"] },
      chenal: { type: "chenal", releve: ["ouvrage.chenal"] },
      seche: { type: "rocher", releve: [] },
      passe: { type: "passe", balise: ["epreuve.passe"], epreuve: "gardienneHaute", epreuveBasse: "gardienneBasse", releve: ["balise.passe"] },
    },

    chemins: {
      // Toujours : la terre ferme de chaque île.
      "port~cale": { a: "port", b: "cale", cout: 1 },
      "port~jetee": { a: "port", b: "jetee", cout: 1 },
      "port~maison": { a: "port", b: "maison", cout: 1 },
      "maison~salines": { a: "maison", b: "salines", cout: 2 },
      "salines~grand": { a: "salines", b: "grand", cout: 2 },
      "grand~nez": { a: "grand", b: "nez", cout: 2 },
      "maison~nez": { a: "maison", b: "nez", cout: 2, cache: ["savoir.reperage.1", "talisman.lanterne", "talisman.table"] },
      "gouter~mouillage": { a: "gouter", b: "mouillage", cout: 1 },
      "phare~tourelle": { a: "phare", b: "tourelle", cout: 2 },
      "tourelle~grotte": { a: "tourelle", b: "grotte", cout: 2 },
      "feu~chenal": { a: "feu", b: "chenal", cout: 1 },
      "chenal~seche": { a: "chenal", b: "seche", cout: 2, si: ["ouvrage.chenal"] },
      "seche~passe": { a: "seche", b: "passe", cout: 2, si: ["balises.6"] },
      // À marée basse : le sable.
      "port~estran": { a: "port", b: "estran", cout: 1, maree: "basse" },
      "salines~bouchots": { a: "salines", b: "bouchots", cout: 1, maree: "basse" },
      "bouchots~estran": { a: "bouchots", b: "estran", cout: 1, maree: "basse" },
      "estran~gouter": { a: "estran", b: "gouter", cout: 1, maree: "basse" },
      "estran~banc": { a: "estran", b: "banc", cout: 2, maree: "basse" },
      "banc~epave": { a: "banc", b: "epave", cout: 1, maree: "basse" },
      "banc~couche": { a: "banc", b: "couche", cout: 2, maree: "basse" },
      "couche~phare": { a: "couche", b: "phare", cout: 2, maree: "basse" },
      "epave~feu": { a: "epave", b: "feu", cout: 2, maree: "basse" },
      // À marée haute : le canot de Kelig.
      "cale~gouter": { a: "cale", b: "gouter", cout: 1, maree: "haute", si: ["ouvrage.canot"] },
      "jetee~bouee": { a: "jetee", b: "bouee", cout: 2, maree: "haute", si: ["ouvrage.canot"] },
      "bouee~feu": { a: "bouee", b: "feu", cout: 2, maree: "haute", si: ["ouvrage.canot"] },
      "mouillage~phare": { a: "mouillage", b: "phare", cout: 2, maree: "haute", si: ["ouvrage.canot"] },
      "epave~grotte": { a: "epave", b: "grotte", cout: 2, maree: "haute", si: ["ouvrage.canot"] },
    },

    ouvrages: {
      canot: { lieu: "cale", cout: 4 },
      quai: { lieu: "port", cout: 5 },
      cantine: { lieu: "port", cout: 5 },
      digue: { lieu: "jetee", cout: 5, si: ["epreuve.jetee"] },
      vannes: { lieu: "salines", cout: 6 },
      cabane: { lieu: "estran", cout: 4, choix: { planches: {}, coque: {}, filets: { si: ["savoir.ouvrage.1"] } } },
      lampe: { lieu: "phare", cout: 6, si: ["scene.manivelle"] },
      feu: { lieu: "feu", cout: 6, choix: { rouge: {}, vert: {}, eclats: { si: ["savoir.ouvrage.1"] } } },
      chenal: { lieu: "chenal", cout: 6, choix: { pont: {}, bac: {}, marches: { si: ["savoir.ouvrage.1"] } } },
    },

    // Les quatre gestes de l'Aube, sans règle nouvelle ; textes.mjs leur donne des mots de mer (vague, étale, regard, algues).
    epreuves: {
      derive: { tours: 9, pas: 7, confiance: 2, appui: 3, depart: 3, souffle: 6, suite: ["calme", "rafale", "rafale", "regard"] },
      nuee: { tours: 10, pas: 7, confiance: 3, appui: 3, depart: 3, souffle: 6, suite: ["rafale", "regard", "calme", "rafale"] },
      homard: { tours: 10, pas: 8, confiance: 2, appui: 6, depart: 3, souffle: 6, suite: ["regard", "ronces", "calme", "rafale", "regard"] },
      gardienneHaute: { gardien: true, tours: 13, pas: 11, confiance: 4, appui: 4, depart: 3, souffle: 6, suite: ["rafale", "calme", "rafale", "regard", "calme", "regard"] },
      gardienneBasse: { gardien: true, tours: 13, pas: 12, confiance: 4, appui: 3, depart: 3, souffle: 6, suite: ["ronces", "regard", "calme", "calme", "regard", "rafale"] },
    },

    objets: {
      // Venus de l'Aube : sans eux ici, le moteur refuserait de les prendre en main.
      corde: { genre: "outil" }, gourde: { genre: "outil" }, cloche: { genre: "outil" },
      lanterne: { genre: "talisman" }, boussole: { genre: "talisman" }, longuevue: { genre: "talisman" },
      renard: { genre: "compagnon" },
      lettres: { genre: "trouvaille" }, engrenage: { genre: "trouvaille" }, page: { genre: "trouvaille" }, bocal: { genre: "trouvaille" },
      graine: { genre: "trouvaille" }, broche: { genre: "trouvaille" }, pierre: { genre: "trouvaille" }, cle: { genre: "trouvaille" },
      // Nouveaux.
      table: { genre: "talisman" }, sterne: { genre: "compagnon" },
      registre: { genre: "trouvaille" }, chiffon: { genre: "trouvaille" }, pigment: { genre: "trouvaille" }, sel: { genre: "trouvaille" }, nacre: { genre: "trouvaille" },
    },

    scenes: {
      // Le port
      echasses: { lieu: "port", qui: "mahaut", image: "port", auto: true, reponses: { bloquer: {}, gens: {}, tissu: { si: ["aube:scene.marche=vague"] } } },
      cantine: { lieu: "port", image: "cantine", si: ["ouvrage.cantine"], donne: ["gourde"], reponses: { hier: {}, pain: {}, chanter: { si: ["savoir.parole.1"] } } },
      bateaux: { lieu: "port", image: "port", si: ["ouvrage.feu=rouge"], reponses: { amarrer: {}, compter: {} } },
      inventaire: { lieu: "port", qui: "mahaut", image: "quai", si: ["ouvrage.quai", "scene.salut"], reponses: { exposer: { cout: 4 }, rendre: { cout: 4 } } },
      // Kelig et la barque
      canot: { lieu: "cale", qui: "kelig", image: "cale", auto: true, reponses: { tenir: {}, couler: {} } },
      emprunt: { lieu: "cale", qui: "kelig", image: "cale", si: ["scene.voile"], reponses: { quand: {}, homme: {} } },
      voile: { lieu: "mouillage", image: "mouillage", auto: true, reponses: { approcher: {}, corde: { si: ["objet.corde"] } } },
      rame: { lieu: "mouillage", qui: "kelig", image: "mouillage", si: ["epreuve.mouillage", "scene.emprunt"], reponses: { monter: {}, tendre: {} } },
      noeud: { lieu: "cale", qui: "kelig", image: "cale", si: ["balise.mouillage", "scene.rame"], reponses: { attacher: { cout: 4 }, libre: { cout: 4 } } },
      // Mahaut et Gérard
      gerard: { lieu: "jetee", qui: "mahaut", image: "jetee", auto: true, reponses: { dangereux: {}, appeler: {} } },
      salut: { lieu: "jetee", qui: "mahaut", image: "jetee", si: ["epreuve.jetee", "scene.gerard"], reponses: { frapper: {}, lire: {} } },
      // Yuna, Solenne et la lampe
      cartes: { lieu: "maison", qui: "yuna", image: "maison", auto: true, donne: ["table"], reponses: { sauter: {}, manche: {} } },
      attente: { lieu: "estran", qui: "yuna", image: "estran", auto: true, reponses: { asseoir: {}, dessin: {} } },
      phare: { lieu: "phare", image: "phare", interieur: "phare", donne: ["chiffon"], reponses: { tourner: {}, mot: {} } },
      manivelle: { lieu: "maison", qui: "yuna", image: "maison", si: ["scene.phare", "scene.cartes"], reponses: { taire: {}, soir: {}, rester: { si: ["savoir.parole.1"] } } },
      retour: { lieu: "phare", qui: "solenne", image: "lanterne", si: ["ouvrage.lampe", "balise.phare"], reponses: { mille: {}, pourquoi: {} } },
      veille: { lieu: "phare", qui: "solenne", image: "lanterne", si: ["scene.retour"], reponses: { solenne: { cout: 4, suite: "cime" }, yuna: { cout: 4, suite: "cime" } } },
      grotte: { lieu: "grotte", image: "grotte", interieur: "grotte", donne: ["pigment"], reponses: { pincee: {}, moitie: {} } },
      bleu: { lieu: "maison", qui: "yuna", image: "maison", si: ["objet.pigment", "scene.cartes"], reponses: { chemins: { cout: 4 }, fonds: { cout: 4 } } },
      // Le Grand Merci et la Gardienne
      epave: { lieu: "epave", image: "epave", interieur: "epave", donne: ["registre"], reponses: { page: {}, fermer: {} } },
      passe: { lieu: "passe", qui: "gardienne", image: "passe", auto: true, si: ["!epreuve.passe"], reponses: { tenir: {} } },
      gardee: { lieu: "passe", qui: "gardienne", image: "passe", auto: true, si: ["balise.passe"], donne: ["nacre"], reponses: { feux: {}, eau: {} } },
      armande: { lieu: "passe", qui: "gardienne", image: "passe", si: ["scene.gardee", "objet.registre"], reponses: { nom: { cout: 4, suite: "cime" }, lire: { cout: 4, suite: "cime" } } },
      recit2: { lieu: "passe", qui: "gardienne", image: "passe", si: ["savoir.parole.3", "scene.gardee"], reponses: { ecouter: {} } },
      // Le Premier Passeur
      pas: { lieu: "banc", image: "banc", auto: true, reponses: { mesurer: {}, phoques: {}, aurel: { si: ["aube:scene.frere"] } } },
      silhouette: { lieu: "seche", image: "seche", auto: true, reponses: { crier: {}, asseoir: {} } },
      foyer: { lieu: "couche", image: "couche", discret: true, reponses: { allumer: { cout: 4, suite: "cime" }, couvrir: { cout: 4, suite: "cime" } } },
      // Les lieux
      moules: { lieu: "bouchots", image: "estran", auto: true, reponses: { gouter: {}, refermer: {} } },
      regle: { lieu: "gouter", image: "gouter", auto: true, reponses: { pomme: {}, graver: {} } },
      proue: { lieu: "grand", image: "grand", auto: true, reponses: { mer: {}, port: {} } },
      troncs: { lieu: "grand", image: "grand", discret: true, si: ["!objet.corde"], donne: ["corde"], reponses: { prendre: {} } },
      trait: { lieu: "nez", image: "nez", auto: true, reponses: { suivre: {}, compter: {} } },
      crabe: { lieu: "couche", image: "couche", auto: true, reponses: { priorite: {}, marches: {} } },
      plumes: { lieu: "tourelle", image: "tourelle", auto: true, si: ["!epreuve.tourelle"], reponses: { lanterne: {}, silence: {} } },
      sternes: { lieu: "tourelle", image: "tourelle", si: ["epreuve.tourelle"], donne: ["sterne"], reponses: { compter: {}, poisson: {} } },
      coups: { lieu: "bouee", image: "bouee", auto: true, donne: ["cloche"], reponses: { compter: {}, sonner: {} } },
      verres: { lieu: "feu", image: "feu", auto: true, si: ["!ouvrage.feu"],
        reponses: { rouge: { construire: ["feu", "rouge"] }, vert: { construire: ["feu", "vert"] }, eclats: { construire: ["feu", "eclats"] }, attendre: { attendre: true } } },
      chaine: { lieu: "chenal", image: "chenal", auto: true, si: ["!ouvrage.chenal"],
        reponses: { pont: { construire: ["chenal", "pont"] }, bac: { construire: ["chenal", "bac"] }, marches: { construire: ["chenal", "marches"] }, attendre: { attendre: true } } },
      large: { lieu: "seche", image: "seche", si: ["ouvrage.feu=vert", "scene.silhouette"], reponses: { saluer: {}, nommer: {} } },
      cristaux: { lieu: "salines", image: "salines", si: ["ouvrage.vannes"], donne: ["sel"], reponses: { gouter: {}, dessiner: {} } },
      miroir: { lieu: "salines", image: "salines", si: ["savoir.traversee.3", "ouvrage.vannes"], reponses: { veiller: {} } },
    },

    chapitres: [
      { id: "rivage", si: ["balises.2"] },
      { id: "feux", si: ["balises.5"] },
      { id: "passe", si: ["balise.passe"] },
    ],
    quetes: [
      { id: "rivage", genre: "principale", etapes: [{ id: "port", si: ["balise.port"] }, { id: "attendre", si: ["scene.attente"] }, { id: "deux", si: ["balises.2"] }] },
      { id: "feux", genre: "principale", si: ["balises.2"], etapes: [{ id: "trois", si: ["balises.3"] }, { id: "quatre", si: ["balises.4"] }, { id: "cinq", si: ["balises.5"] }] },
      { id: "passe", genre: "principale", si: ["balises.5"], etapes: [{ id: "six", si: ["balises.6"] }, { id: "gardienne", si: ["epreuve.passe"] }, { id: "balise", si: ["balise.passe"] }] },
      { id: "derive", genre: "secondaire", si: ["scene.voile"], etapes: [{ id: "kelig", si: ["scene.emprunt"] }, { id: "calme", si: ["epreuve.mouillage"] }, { id: "rame", si: ["scene.rame"] }, { id: "noeud", si: ["scene.noeud"] }] },
      { id: "gerard", genre: "secondaire", si: ["scene.gerard"], etapes: [{ id: "assis", si: ["epreuve.jetee"] }, { id: "salut", si: ["scene.salut"] }, { id: "caisses", si: ["scene.inventaire"] }] },
      { id: "lampe", genre: "secondaire", si: [["scene.trait", "vu.phare"]], etapes: [{ id: "visite", si: ["scene.phare"] }, { id: "chiffon", si: ["scene.manivelle"] }, { id: "retour", si: ["scene.retour"] }, { id: "veille", si: ["scene.veille"] }] },
      { id: "bleu", genre: "secondaire", si: ["scene.cartes"], etapes: [{ id: "grotte", si: ["scene.grotte"] }, { id: "carte", si: ["scene.bleu"] }] },
      { id: "registre", genre: "secondaire", si: ["vu.epave"], etapes: [{ id: "visite", si: ["scene.epave"] }, { id: "nom", si: ["scene.armande"] }] },
      { id: "presse", genre: "secondaire", si: ["scene.pas"], etapes: [{ id: "foyer", si: ["scene.foyer"] }, { id: "silhouette", si: ["scene.silhouette"] }] },
    ],

    capes: {
      // Venues de l'Aube : la même condition, lue dans l'Aube.
      sarcelle: { couleur: "#1F5560" }, garance: { couleur: "#7A2A2A" }, ocre: { couleur: "#9A6B22" }, mousse: { couleur: "#46562E" },
      ardoise: { couleur: "#3A4657", si: ["aube:balises.2"] },
      ivoire: { couleur: "#B9AE96", si: ["aube:ouvrage.salle"] },
      soleil: { couleur: "#B5762A", motif: "soleil", si: ["aube:scene.marche=soleil"] },
      vague: { couleur: "#2F6B7E", motif: "vague", si: ["aube:scene.marche=vague"] },
      tresse: { couleur: "#6B5236", motif: "tresse", si: ["aube:ouvrage.pont=cordes"] },
      cedre: { couleur: "#5A3A28", motif: "cedre", si: ["aube:scene.copeaux"] },
      braise: { couleur: "#8C3B1E", motif: "braise", si: ["aube:ouvrage.forge"] },
      aube: { couleur: "#A8596A", motif: "aube", si: ["aube:balise.porte"] },
      // Nouvelles.
      rayures: { couleur: "#27405E", motif: "rayures", si: ["ouvrage.canot"] },
      sel: { couleur: "#C9C4B8", motif: "sel", si: ["ouvrage.vannes"] },
      plume: { couleur: "#7C8A94", motif: "plume", si: ["balise.tourelle"] },
      encre: { couleur: "#22304A", motif: "encre", si: ["scene.bleu=chemins"] },
      abysse: { couleur: "#123B4A", motif: "abysse", si: ["scene.bleu=fonds"] },
      nacre: { couleur: "#8FA6A8", motif: "nacre", si: ["balise.passe"] },
    },

    // Un plan de travail : les places sont posées à la main, les tracés calculés par batir.mjs. N11 les reprendra sur le relief des Lofoten.
    carte: {
      places: {},
      taille: [2048, 1366],
      cadres: { derive: 0.5, nuee: 0.35, homard: 0.55, gardienneHaute: 0.34, gardienneBasse: 0.34 },
      marques: {
        "noeud-attacher": { lieu: "cale", si: ["scene.noeud=attacher"], lueurs: [[352, 1148, 14]] },
        "noeud-libre": { lieu: "mouillage", si: ["scene.noeud=libre"], lueurs: [[990, 1192, 12], [1016, 1176, 8]] },
        "inventaire-exposer": { lieu: "port", si: ["scene.inventaire=exposer"], lueurs: [[452, 1066, 10], [470, 1072, 10], [488, 1066, 10]] },
        "inventaire-rendre": { lieu: "port", si: ["scene.inventaire=rendre"], lueurs: [[440, 1018, 7], [458, 1008, 7], [482, 1008, 7], [500, 1018, 7]] },
        "bleu-chemins": { lieu: "maison", si: ["scene.bleu=chemins"], lueurs: [[400, 900, 16]] },
        "bleu-fonds": { lieu: "maison", si: ["scene.bleu=fonds"], lueurs: [[386, 908, 10], [416, 892, 10]] },
        "veille-solenne": { lieu: "phare", si: ["scene.veille=solenne"], lueurs: [[960, 332, 24]] },
        "veille-yuna": { lieu: "phare", si: ["scene.veille=yuna"], lueurs: [[960, 332, 18], [974, 352, 9]] },
        "foyer-allumer": { lieu: "couche", si: ["scene.foyer=allumer"], lueurs: [[902, 578, 18], [902, 578, 8]] },
        "foyer-couvrir": { lieu: "couche", si: ["scene.foyer=couvrir"], lueurs: [[902, 578, 6]] },
        "armande-nom": { lieu: "passe", si: ["scene.armande=nom"], lueurs: [[1850, 402, 22]] },
        "armande-lire": { lieu: "passe", si: ["scene.armande=lire"], lueurs: [[1836, 412, 12], [1864, 412, 12]] },
        "cabane-planches": { lieu: "estran", si: ["ouvrage.cabane=planches"], lueurs: [[700, 884, 10]] },
        "cabane-coque": { lieu: "estran", si: ["ouvrage.cabane=coque"], lueurs: [[706, 886, 12]] },
        "cabane-filets": { lieu: "estran", si: ["ouvrage.cabane=filets"], lueurs: [[694, 884, 9], [708, 878, 7]] },
        "feu-rouge": { lieu: "feu", si: ["ouvrage.feu=rouge"], lueurs: [[1480, 974, 22]] },
        "feu-vert": { lieu: "feu", si: ["ouvrage.feu=vert"], lueurs: [[1480, 974, 22]] },
        "feu-eclats": { lieu: "feu", si: ["ouvrage.feu=eclats"], lueurs: [[1480, 974, 16], [1500, 962, 8]] },
        "chenal-pont": { lieu: "chenal", si: ["ouvrage.chenal=pont"], lueurs: [[1604, 832, 10], [1640, 832, 10]] },
        "chenal-bac": { lieu: "chenal", si: ["ouvrage.chenal=bac"], lueurs: [[1622, 846, 12]] },
        "chenal-marches": { lieu: "chenal", si: ["ouvrage.chenal=marches"], lueurs: [[1606, 838, 6], [1622, 834, 6], [1638, 830, 6]] },
      },
      lieux: {
        port: [470, 1040], cale: [330, 1130], jetee: [650, 1150], maison: [400, 900], salines: [250, 770], grand: [140, 600], nez: [270, 420],
        estran: [700, 900], bouchots: [500, 730], gouter: [830, 1050], mouillage: [960, 1170],
        banc: [900, 760], epave: [1120, 830], couche: [880, 560], phare: [960, 360], tourelle: [1180, 250], grotte: [1350, 400],
        bouee: [1230, 1200], feu: [1480, 1000], chenal: [1620, 840], seche: [1730, 650], passe: [1850, 430],
      },
      // batir.mjs écrit les deux lignes qui suivent.
      traces: {"port~cale":[[470,1040],[457,1059],[443,1075],[428,1090],[411,1102],[393,1112],[373,1120],[352,1126],[330,1130]],"port~jetee":[[470,1040],[498,1044],[525,1051],[550,1061],[573,1073],[595,1089],[615,1106],[633,1127],[650,1150]],"port~maison":[[470,1040],[454,1026],[440,1011],[428,995],[418,978],[411,960],[405,941],[401,921],[400,900]],"maison~salines":[[400,900],[374,892],[351,881],[329,868],[309,853],[292,836],[276,816],[262,794],[250,770]],"salines~grand":[[250,770],[245,743],[238,718],[228,694],[215,672],[200,651],[183,633],[163,615],[140,600]],"grand~nez":[[140,600],[166,584],[189,567],[209,547],[227,526],[242,502],[254,477],[263,449],[270,420]],"maison~nez":[[400,900],[369,844],[343,787],[320,728],[302,669],[288,608],[278,547],[272,484],[270,420]],"gouter~mouillage":[[830,1050],[840,1072],[852,1092],[865,1110],[881,1126],[898,1140],[917,1152],[937,1162],[960,1170]],"phare~tourelle":[[960,360],[982,335],[1005,313],[1030,294],[1057,279],[1085,267],[1115,258],[1147,252],[1180,250]],"tourelle~grotte":[[1180,250],[1193,278],[1209,303],[1227,325],[1247,345],[1269,363],[1294,378],[1321,390],[1350,400]],"feu~chenal":[[1480,1000],[1506,987],[1529,973],[1551,956],[1569,937],[1586,916],[1599,893],[1611,867],[1620,840]],"chenal~seche":[[1620,840],[1644,822],[1665,802],[1683,781],[1698,758],[1710,734],[1720,707],[1726,680],[1730,650]],"seche~passe":[[1730,650],[1733,616],[1740,584],[1750,554],[1764,526],[1780,499],[1800,474],[1823,451],[1850,430]],"port~estran":[[470,1040],[491,1010],[515,984],[541,962],[568,942],[598,927],[630,914],[664,905],[700,900]],"salines~bouchots":[[250,770],[279,752],[309,738],[339,727],[370,720],[402,717],[434,718],[467,722],[500,730]],"bouchots~estran":[[500,730],[534,741],[565,755],[594,771],[620,791],[644,814],[665,840],[684,868],[700,900]],"estran~gouter":[[700,900],[708,926],[719,949],[732,971],[747,991],[764,1008],[784,1024],[806,1038],[830,1050]],"estran~banc":[[700,900],[732,893],[763,883],[791,870],[817,854],[841,835],[863,813],[882,788],[900,760]],"banc~epave":[[900,760],[924,780],[949,797],[975,811],[1002,821],[1030,829],[1059,832],[1089,833],[1120,830]],"banc~couche":[[900,760],[908,734],[913,708],[915,683],[914,658],[910,633],[903,608],[893,584],[880,560]],"couche~phare":[[880,560],[901,539],[918,517],[933,494],[944,470],[953,444],[958,417],[961,389],[960,360]],"epave~feu":[[1120,830],[1159,865],[1199,896],[1241,923],[1285,946],[1331,965],[1379,981],[1429,992],[1480,1000]],"cale~gouter":[[330,1130],[395,1135],[459,1135],[523,1131],[585,1124],[648,1111],[709,1095],[770,1075],[830,1050]],"jetee~bouee":[[650,1150],[721,1171],[793,1188],[865,1201],[937,1209],[1010,1213],[1083,1213],[1156,1209],[1230,1200]],"bouee~feu":[[1230,1200],[1252,1163],[1277,1130],[1304,1100],[1334,1073],[1366,1050],[1402,1030],[1439,1013],[1480,1000]],"mouillage~phare":[[960,1170],[975,1069],[986,968],[992,866],[994,765],[992,664],[986,563],[975,461],[960,360]],"epave~grotte":[[1120,830],[1136,769],[1155,710],[1178,654],[1205,599],[1236,546],[1270,495],[1308,447],[1350,400]]},
      eau: {"cale~gouter":[1,8],"jetee~bouee":[1,8],"bouee~feu":[1,8],"mouillage~phare":[1,8],"epave~grotte":[1,8]},
    },
  };

  if (root.TitanAtlas) root.TitanAtlas.paquets.marees = PACK;
  root.TitanAtlasMarees = PACK;
  if (typeof module !== "undefined") module.exports = PACK;
})(typeof window !== "undefined" ? window : globalThis);
