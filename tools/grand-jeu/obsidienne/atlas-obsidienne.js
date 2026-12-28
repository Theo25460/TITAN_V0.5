/* L'Atlas des passeurs, feuille 3 : les forges d'Obsidienne. Préparation du grand jeu : aucun écran et aucun serveur ne lisent encore ce fichier.
   Même format que js/core/atlas-aube.js. Les textes sont dans textes.mjs.

   Ce que l'Aube n'a pas :
   - « alliages » : deux trouvailles qui en font une troisième. « ecrite » dit quelle scène donne la recette. La règle est dans alliage.mjs ;
   - « epreuveAvec » sur un lieu : l'épreuve que l'on y passe quand on porte cet objet ;
   - « interieur » sur une scène : un lieu où l'on entre (interieurs.mjs).
   Aucun identifiant n'est repris de l'Aube ni des Marées, sauf ce que la personne emporte avec elle : objets et capes. */
(function (root) {
  "use strict";

  const PACK = {
    id: "obsidienne", version: 1, depart: "marmite", porte: "gueule", balisesPorte: 6,
    capeDepart: "sarcelle", objetsDepart: ["lanterne"],
    couts: { balise: 3, epreuve: 2, gardien: 4, refaire: 3, raccourci: 2, libre: 3 },
    libres: ["cairn", "banc", "abri"],

    // Rien n'est perdu en combinant : on garde les deux trouvailles.
    alliages: {
      semelles: { de: ["semelle", "ponce"], ecrite: "gravure" },
      masque: { de: ["laine", "charbon"], ecrite: "fumee" },
      lunettes: { de: ["verre", "fil"], ecrite: "bobine" },
      couvrefeu: { de: ["couvercle", "cendre"], ecrite: "couvercle" },
      cor: { de: ["corne", "clous"], ecrite: "corne" },
      carillon: { de: ["clous", "fil"], ecrite: "clous" },
      oeufcendre: { de: ["oeuf", "cendre"], ecrite: "oeufs" },
    },

    lieux: {
      marmite: { type: "cratere", balise: [], releve: ["balise.marmite"] },
      source: { type: "source", releve: ["ouvrage.bains"] },
      clouterie: { type: "forge", releve: ["scene.verdict"] },
      terril: { type: "terril", releve: [] },
      bergerie: { type: "bergerie", balise: ["epreuve.bergerie"], epreuve: "belier", releve: ["ouvrage.enclos"] },
      orgues: { type: "orgues", releve: ["ouvrage.accord"] },
      crete: { type: "crete", releve: [] },
      maar: { type: "lac", releve: [] },
      treuil: { type: "treuil", balise: [], releve: ["ouvrage.benne"] },
      enclume: { type: "enclume", balise: ["epreuve.enclume"], epreuve: "marteau", releve: ["balise.enclume"] },
      coulee: { type: "coulee", releve: ["ouvrage.dalles"] },
      fumerolles: { type: "fumerolles", releve: [] },
      fond: { type: "mine", releve: ["scene.nulle"] },
      galerie: { type: "mine", releve: ["ouvrage.lampes"] },
      tunnel: { type: "tunnel", releve: [] },
      genets: { type: "ilotVert", balise: [], releve: ["balise.genets"] },
      four: { type: "four", releve: ["scene.four"] },
      combe: { type: "combe", balise: ["epreuve.combe"], epreuve: "braises", releve: ["balise.combe"] },
      verrerie: { type: "verrerie", balise: ["ouvrage.verriere"], releve: ["ouvrage.verriere"] },
      fonderie: { type: "fonderie", balise: ["scene.fonderie"], releve: ["ouvrage.atre"] },
      haute: { type: "soufflerie", releve: ["ouvrage.soufflerie"] },
      palier: { type: "rocher", releve: [] },
      gueule: { type: "gueule", balise: ["epreuve.gueule"], epreuve: "artisan", epreuveAvec: { objet: "couvrefeu", epreuve: "artisanCouvert" }, releve: ["balise.gueule"] },
    },

    chemins: {
      // De ce côté-ci : tout est ouvert.
      "marmite~source": { a: "marmite", b: "source", cout: 1 },
      "marmite~clouterie": { a: "marmite", b: "clouterie", cout: 1 },
      "marmite~bergerie": { a: "marmite", b: "bergerie", cout: 1 },
      "marmite~treuil": { a: "marmite", b: "treuil", cout: 2 },
      "clouterie~terril": { a: "clouterie", b: "terril", cout: 1 },
      "terril~orgues": { a: "terril", b: "orgues", cout: 2 },
      "bergerie~orgues": { a: "bergerie", b: "orgues", cout: 1 },
      "orgues~crete": { a: "orgues", b: "crete", cout: 2 },
      "source~maar": { a: "source", b: "maar", cout: 2 },
      "maar~bergerie": { a: "maar", b: "bergerie", cout: 2, cache: ["savoir.reperage.1", "talisman.lanterne", "talisman.diapason"] },
      "maar~fumerolles": { a: "maar", b: "fumerolles", cout: 2 },
      "crete~fumerolles": { a: "crete", b: "fumerolles", cout: 1 },
      "treuil~enclume": { a: "treuil", b: "enclume", cout: 1 },
      "enclume~coulee": { a: "enclume", b: "coulee", cout: 1 },
      "terril~coulee": { a: "terril", b: "coulee", cout: 2 },
      // Trois passages vers l'autre côté : deux se fabriquent, le troisième se répare. Un seul suffit.
      "coulee~genets": { a: "coulee", b: "genets", cout: 2, si: [["objet.semelles", "ouvrage.dalles"]] },
      "fumerolles~four": { a: "fumerolles", b: "four", cout: 2, si: ["objet.masque"] },
      "treuil~fond": { a: "treuil", b: "fond", cout: 2, si: ["ouvrage.benne"] },
      // De l'autre côté.
      "fond~galerie": { a: "fond", b: "galerie", cout: 1 },
      "galerie~tunnel": { a: "galerie", b: "tunnel", cout: 2 },
      "tunnel~combe": { a: "tunnel", b: "combe", cout: 1 },
      "genets~combe": { a: "genets", b: "combe", cout: 2 },
      "genets~verrerie": { a: "genets", b: "verrerie", cout: 2, si: ["objet.lunettes"] },
      "four~verrerie": { a: "four", b: "verrerie", cout: 2, si: ["objet.lunettes"] },
      "combe~fonderie": { a: "combe", b: "fonderie", cout: 2 },
      "verrerie~fonderie": { a: "verrerie", b: "fonderie", cout: 2 },
      "fonderie~haute": { a: "fonderie", b: "haute", cout: 1 },
      "haute~palier": { a: "haute", b: "palier", cout: 2, si: ["ouvrage.soufflerie"] },
      "palier~gueule": { a: "palier", b: "gueule", cout: 2, si: ["balises.6"] },
    },

    ouvrages: {
      bains: { lieu: "source", cout: 5 },
      fournil: { lieu: "marmite", cout: 5 },
      benne: { lieu: "treuil", cout: 5 },
      enclos: { lieu: "bergerie", cout: 5, si: ["epreuve.bergerie"], choix: { murets: {}, claies: {}, haie: { si: ["savoir.ouvrage.1"] } } },
      accord: { lieu: "orgues", cout: 5 },
      dalles: { lieu: "coulee", cout: 6 },
      lampes: { lieu: "galerie", cout: 4 },
      verriere: { lieu: "verrerie", cout: 6 },
      soufflerie: { lieu: "haute", cout: 6, choix: { ailes: {}, bief: {}, pedales: { si: ["savoir.ouvrage.1"] } } },
      atre: { lieu: "fonderie", cout: 7, si: ["scene.fonderie", "ouvrage.soufflerie"] },
    },

    // Les quatre gestes de l'Aube, sans règle nouvelle ; textes.mjs leur donne des mots de feu (braise, bouffée, regard, cendre).
    epreuves: {
      belier: { tours: 10, pas: 8, confiance: 2, appui: 5, depart: 3, souffle: 6, suite: ["rafale", "rafale", "calme", "regard"] },
      marteau: { tours: 9, pas: 9, confiance: 3, appui: 3, depart: 3, souffle: 6, suite: ["rafale", "calme", "regard", "calme", "regard"] },
      braises: { tours: 10, pas: 8, confiance: 3, appui: 4, depart: 3, souffle: 6, suite: ["calme", "regard", "ronces", "regard", "rafale"] },
      artisan: { gardien: true, tours: 13, pas: 9, confiance: 4, appui: 3, depart: 3, souffle: 6, suite: ["rafale", "rafale", "calme", "regard", "ronces", "regard"] },
      artisanCouvert: { gardien: true, tours: 13, pas: 11, confiance: 4, appui: 5, depart: 3, souffle: 6, suite: ["calme", "regard", "ronces", "calme", "regard"] },
    },

    objets: {
      // Venus de l'Aube et des Marées : sans eux ici, le moteur refuserait de les prendre en main.
      corde: { genre: "outil" }, gourde: { genre: "outil" }, cloche: { genre: "outil" },
      lanterne: { genre: "talisman" }, boussole: { genre: "talisman" }, longuevue: { genre: "talisman" }, table: { genre: "talisman" },
      renard: { genre: "compagnon" }, sterne: { genre: "compagnon" },
      lettres: { genre: "trouvaille" }, engrenage: { genre: "trouvaille" }, page: { genre: "trouvaille" }, bocal: { genre: "trouvaille" },
      graine: { genre: "trouvaille" }, broche: { genre: "trouvaille" }, pierre: { genre: "trouvaille" }, cle: { genre: "trouvaille" },
      registre: { genre: "trouvaille" }, chiffon: { genre: "trouvaille" }, pigment: { genre: "trouvaille" }, sel: { genre: "trouvaille" }, nacre: { genre: "trouvaille" },
      // À combiner.
      clous: { genre: "trouvaille" }, ponce: { genre: "trouvaille" }, laine: { genre: "trouvaille" }, verre: { genre: "trouvaille" }, fil: { genre: "trouvaille" }, charbon: { genre: "trouvaille" },
      semelle: { genre: "trouvaille" }, oeuf: { genre: "trouvaille" }, corne: { genre: "trouvaille" }, couvercle: { genre: "trouvaille" }, cendre: { genre: "trouvaille" },
      // Obtenus en combinant.
      semelles: { genre: "trouvaille" }, masque: { genre: "trouvaille" }, lunettes: { genre: "trouvaille" }, couvrefeu: { genre: "trouvaille" }, cor: { genre: "trouvaille" },
      carillon: { genre: "trouvaille" }, oeufcendre: { genre: "trouvaille" },
      // Les autres.
      diapason: { genre: "talisman" }, agnelle: { genre: "compagnon" },
      tablier: { genre: "trouvaille" }, pion: { genre: "trouvaille" }, gauche: { genre: "trouvaille" }, perle: { genre: "trouvaille" },
    },

    scenes: {
      // La Marmite et ses alentours
      panneau: { lieu: "marmite", image: "marmite", auto: true, reponses: { main: {}, creuser: {} } },
      fournee: { lieu: "marmite", image: "marmite", si: ["ouvrage.fournil"], reponses: { pain: {}, croute: {} } },
      oeufs: { lieu: "source", image: "source", auto: true, donne: ["oeuf"], reponses: { demander: {}, echange: {} } },
      bain: { lieu: "source", image: "source", si: ["ouvrage.bains"], reponses: { place: {} } },
      ponce: { lieu: "terril", image: "terril", auto: true, donne: ["ponce"], reponses: { jeter: {}, garder: {} } },
      eclat: { lieu: "crete", image: "crete", auto: true, donne: ["verre"], reponses: { soleil: {}, emballer: {} } },
      lueurs: { lieu: "crete", image: "crete", si: ["savoir.traversee.3"], reponses: { eteindre: {} } },
      milieu: { lieu: "maar", image: "maar", auto: true, reponses: { chercher: {}, tremper: {} } },
      fumee: { lieu: "fumerolles", image: "fumerolles", auto: true, reponses: { traverser: {}, lire: {} } },
      // Brune
      clous: { lieu: "clouterie", qui: "brune", image: "clouterie", auto: true, donne: ["clous"], reponses: { acheter: {}, avec: {} } },
      apprentie: { lieu: "clouterie", qui: "brune", image: "clouterie", si: ["objet.tablier"], reponses: { taire: {}, minute: {} } },
      verdict: { lieu: "clouterie", qui: "brune", image: "clouterie", si: ["scene.apprentie", "scene.basile"], reponses: { monter: { cout: 4 }, ici: { cout: 4 } } },
      crochet: { lieu: "marmite", qui: "brune", image: "marmite", si: ["scene.verdict"], reponses: { poser: {} } },
      // Sidonie et Marceau
      tuyau: { lieu: "treuil", qui: "sidonie", image: "treuil", auto: true, reponses: { qui: {}, coup: {} } },
      bobine: { lieu: "treuil", image: "treuil", discret: true, donne: ["fil"], reponses: { couper: {} } },
      cordier: { lieu: "treuil", image: "treuil", auto: true, si: ["aube:ouvrage.pont=cordes"], reponses: { oui: {}, osmin: {} } },
      damier: { lieu: "fond", qui: "marceau", image: "fond", auto: true, reponses: { voix: {}, demander: {} } },
      galerie: { lieu: "galerie", image: "galerie", interieur: "galerie", donne: ["pion"], reponses: { un: {}, ajouter: {} } },
      tricheur: { lieu: "treuil", qui: "sidonie", image: "treuil", si: ["objet.pion"], reponses: { rendre: {}, score: {} } },
      nulle: { lieu: "fond", qui: "marceau", image: "fond", si: ["scene.damier", "scene.tricheur", "ouvrage.benne"], reponses: { panne: { cout: 4 }, palier: { cout: 4 } } },
      // Balt
      colonnes: { lieu: "orgues", qui: "balt", image: "orgues", auto: true, donne: ["diapason"], reponses: { roue: { si: ["aube:ouvrage.roue"] }, laquelle: {}, ecouter: {} } },
      fausse: { lieu: "orgues", qui: "balt", image: "orgues", si: ["ouvrage.accord", "scene.colonnes"], reponses: { juste: { cout: 3 }, laisser: { cout: 3 } } },
      // Les trois Effacés
      laine: { lieu: "bergerie", image: "bergerie", auto: true, donne: ["laine"], reponses: { suivre: {}, ramasser: {} } },
      corne: { lieu: "bergerie", image: "bergerie", si: ["epreuve.bergerie"], donne: ["corne"], reponses: { prendre: {} } },
      troupeau: { lieu: "bergerie", image: "bergerie", si: ["ouvrage.enclos", "objet.cor"], donne: ["agnelle"], reponses: { compter: {}, barriere: {} } },
      frappe: { lieu: "enclume", image: "enclume", auto: true, si: ["!epreuve.enclume"], reponses: { attendre: {}, carillon: { si: ["objet.carillon"] } } },
      sac: { lieu: "enclume", image: "enclume", discret: true, donne: ["charbon"], reponses: { prendre: {} } },
      repond: { lieu: "enclume", image: "enclume", si: ["epreuve.enclume"], reponses: { brune: { cout: 5 }, village: { cout: 5 }, passage: { cout: 5 } } },
      veilleuses: { lieu: "combe", image: "combe", auto: true, si: ["!epreuve.combe"], reponses: { main: {}, passer: {} } },
      loger: { lieu: "combe", image: "combe", si: ["epreuve.combe"], reponses: { maisons: { cout: 4 }, mine: { cout: 4 } } },
      // Le Premier Passeur et Aurel
      traverse: { lieu: "coulee", image: "coulee", auto: true, donne: ["semelle"], reponses: { rappeler: {}, ramasser: {} } },
      gravure: { lieu: "coulee", image: "coulee", discret: true, reponses: { recopier: {} } },
      maconne: { lieu: "coulee", image: "coulee", auto: true, si: ["aube:ouvrage.pont=pierre"], reponses: { oui: {}, ici: {} } },
      genets: { lieu: "genets", image: "genets", auto: true, reponses: { allonger: {} } },
      seul: { lieu: "genets", image: "genets", discret: true, reponses: { nourrir: { cout: 4, suite: "cime" }, couvrir: { cout: 4, suite: "cime" } } },
      four: { lieu: "four", image: "four", interieur: "four", donne: ["gauche"], reponses: { soupe: { suite: "cime" }, bois: { suite: "cime" } } },
      seau: { lieu: "four", image: "four", si: ["scene.four"], donne: ["cendre"], reponses: { remplir: {} } },
      tours: { lieu: "palier", image: "palier", auto: true, reponses: { marcher: {}, oeuf: { si: ["objet.oeufcendre"] }, aurel: { si: ["aube:scene.frere"] } } },
      // La grande forge et l'Artisan
      couvercle: { lieu: "tunnel", image: "tunnel", auto: true, donne: ["couvercle"], reponses: { retourner: {}, patienter: {} } },
      reflets: { lieu: "verrerie", image: "verrerie", auto: true, reponses: { signe: {}, bas: {} } },
      carreaux: { lieu: "verrerie", image: "verrerie", si: ["ouvrage.verriere"], reponses: { village: { cout: 4 }, puits: { cout: 4 } } },
      fonderie: { lieu: "fonderie", image: "fonderie", interieur: "fonderie", donne: ["tablier"], reponses: { decrocher: {}, laisser: {} } },
      reveil: { lieu: "fonderie", image: "fonderie", si: ["ouvrage.atre"], reponses: { rester: {} } },
      soufflet: { lieu: "haute", image: "haute", auto: true, si: ["!ouvrage.soufflerie"],
        reponses: { ailes: { construire: ["soufflerie", "ailes"] }, bief: { construire: ["soufflerie", "bief"] }, pedales: { construire: ["soufflerie", "pedales"] }, attendre: { attendre: true } } },
      gueule: { lieu: "gueule", qui: "artisan", image: "gueule", auto: true, si: ["!epreuve.gueule"], reponses: { approcher: {} } },
      tiede: { lieu: "gueule", qui: "artisan", image: "gueule", auto: true, si: ["balise.gueule"], donne: ["perle"], reponses: { neige: {}, mains: {} } },
      basile: { lieu: "gueule", qui: "artisan", image: "gueule", si: ["scene.tiede", "objet.tablier"], reponses: { nom: { cout: 4, suite: "cime" }, nouer: { cout: 4, suite: "cime" } } },
      minute: { lieu: "gueule", qui: "artisan", image: "gueule", si: ["savoir.parole.3", "scene.tiede"], reponses: { ecouter: {} } },
    },

    chapitres: [
      { id: "cendres", si: ["balises.2"] },
      { id: "forges", si: ["balises.5"] },
      { id: "gueule", si: ["balise.gueule"] },
    ],
    quetes: [
      { id: "cendres", genre: "principale", etapes: [{ id: "marmite", si: ["balise.marmite"] }, { id: "ensemble", si: [["objet.semelles", "objet.masque", "objet.lunettes", "objet.couvrefeu", "objet.cor", "objet.carillon", "objet.oeufcendre"]] }, { id: "deux", si: ["balises.2"] }] },
      { id: "forges", genre: "principale", si: ["balises.2"], etapes: [{ id: "autre", si: [["vu.genets", "vu.four", "vu.fond"]] }, { id: "cinq", si: ["balises.5"] }] },
      { id: "gueule", genre: "principale", si: ["balises.5"], etapes: [{ id: "air", si: ["ouvrage.soufflerie"] }, { id: "six", si: ["balises.6"] }, { id: "artisan", si: ["epreuve.gueule"] }, { id: "balise", si: ["balise.gueule"] }] },
      { id: "nuits", genre: "secondaire", si: ["scene.fonderie"], etapes: [{ id: "tablier", si: ["scene.apprentie"] }, { id: "nom", si: ["scene.basile"] }, { id: "verdict", si: ["scene.verdict"] }] },
      { id: "dames", genre: "secondaire", si: ["scene.tuyau"], etapes: [{ id: "fond", si: ["scene.damier"] }, { id: "boite", si: ["scene.galerie"] }, { id: "sidonie", si: ["scene.tricheur"] }, { id: "benne", si: ["scene.nulle"] }] },
      { id: "septieme", genre: "secondaire", si: ["scene.colonnes"], etapes: [{ id: "colonnes", si: ["ouvrage.accord"] }, { id: "note", si: ["scene.fausse"] }] },
      { id: "troupeau", genre: "secondaire", si: ["scene.laine"], etapes: [{ id: "belier", si: ["epreuve.bergerie"] }, { id: "enclos", si: ["ouvrage.enclos"] }, { id: "cor", si: ["objet.cor"] }, { id: "appel", si: ["scene.troupeau"] }] },
      { id: "semelle", genre: "secondaire", si: ["scene.traverse"], etapes: [{ id: "feu", si: ["scene.seul"] }, { id: "lit", si: ["scene.four"] }, { id: "tours", si: ["scene.tours"] }] },
      { id: "nuitcalme", genre: "secondaire", si: ["objet.couvercle"], etapes: [{ id: "cendre", si: ["objet.cendre"] }, { id: "couvrefeu", si: ["objet.couvrefeu"] }] },
    ],

    capes: {
      // Venues de l'Aube et des Marées : la même condition, lue là-bas.
      sarcelle: { couleur: "#1F5560" }, garance: { couleur: "#7A2A2A" }, ocre: { couleur: "#9A6B22" }, mousse: { couleur: "#46562E" },
      ardoise: { couleur: "#3A4657", si: ["aube:balises.2"] },
      ivoire: { couleur: "#B9AE96", si: ["aube:ouvrage.salle"] },
      soleil: { couleur: "#B5762A", motif: "soleil", si: ["aube:scene.marche=soleil"] },
      vague: { couleur: "#2F6B7E", motif: "vague", si: ["aube:scene.marche=vague"] },
      tresse: { couleur: "#6B5236", motif: "tresse", si: ["aube:ouvrage.pont=cordes"] },
      cedre: { couleur: "#5A3A28", motif: "cedre", si: ["aube:scene.copeaux"] },
      braise: { couleur: "#8C3B1E", motif: "braise", si: ["aube:ouvrage.forge"] },
      aube: { couleur: "#A8596A", motif: "aube", si: ["aube:balise.porte"] },
      rayures: { couleur: "#27405E", motif: "rayures", si: ["marees:ouvrage.canot"] },
      sel: { couleur: "#C9C4B8", motif: "sel", si: ["marees:ouvrage.vannes"] },
      plume: { couleur: "#7C8A94", motif: "plume", si: ["marees:balise.tourelle"] },
      encre: { couleur: "#22304A", motif: "encre", si: ["marees:scene.bleu=chemins"] },
      abysse: { couleur: "#123B4A", motif: "abysse", si: ["marees:scene.bleu=fonds"] },
      nacre: { couleur: "#8FA6A8", motif: "nacre", si: ["marees:balise.passe"] },
      // Nouvelles.
      suie: { couleur: "#2B2829", motif: "suie", si: ["scene.galerie"] },
      genet: { couleur: "#B79A2E", motif: "genet", si: ["balise.genets"] },
      cuivre: { couleur: "#8A5233", motif: "cuivre", si: ["ouvrage.accord"] },
      agneau: { couleur: "#4A4246", motif: "laine", si: ["scene.troupeau"] },
      obsidienne: { couleur: "#1C2024", motif: "eclats", si: ["balise.gueule"] },
    },

    // Un plan de travail : les places sont posées à la main, les tracés calculés par batir.mjs. N11 les reprendra sur le relief de la chaîne des Puys.
    carte: {
      places: {},
      taille: [2048, 1366],
      cadres: { belier: 0.5, marteau: 0.45, braises: 0.4, artisan: 0.34, artisanCouvert: 0.34 },
      marques: {
        "enclos-murets": { lieu: "bergerie", si: ["ouvrage.enclos=murets"], lueurs: [[690, 1020, 10]] },
        "enclos-claies": { lieu: "bergerie", si: ["ouvrage.enclos=claies"], lueurs: [[696, 1024, 10]] },
        "enclos-haie": { lieu: "bergerie", si: ["ouvrage.enclos=haie"], lueurs: [[684, 1016, 10], [704, 1012, 7]] },
        "soufflerie-ailes": { lieu: "haute", si: ["ouvrage.soufflerie=ailes"], lueurs: [[1640, 520, 14]] },
        "soufflerie-bief": { lieu: "haute", si: ["ouvrage.soufflerie=bief"], lueurs: [[1634, 536, 12]] },
        "soufflerie-pedales": { lieu: "haute", si: ["ouvrage.soufflerie=pedales"], lueurs: [[1626, 532, 6], [1640, 536, 6], [1654, 532, 6]] },
        "verdict-monter": { lieu: "fonderie", si: ["scene.verdict=monter"], lueurs: [[1500, 640, 12]] },
        "verdict-ici": { lieu: "clouterie", si: ["scene.verdict=ici"], lueurs: [[300, 960, 10]] },
        "nulle-panne": { lieu: "treuil", si: ["scene.nulle=panne"], lueurs: [[660, 1230, 8]] },
        "nulle-palier": { lieu: "treuil", si: ["scene.nulle=palier"], lueurs: [[652, 1234, 8], [670, 1234, 8]] },
        "fausse-juste": { lieu: "orgues", si: ["scene.fausse=juste"], lueurs: [[620, 760, 12]] },
        "fausse-laisser": { lieu: "orgues", si: ["scene.fausse=laisser"], lueurs: [[628, 756, 12], [640, 744, 5]] },
        "repond-brune": { lieu: "enclume", si: ["scene.repond=brune"], lueurs: [[900, 1180, 12]] },
        "repond-village": { lieu: "enclume", si: ["scene.repond=village"], lueurs: [[892, 1184, 7], [908, 1184, 7], [900, 1172, 7]] },
        "repond-passage": { lieu: "enclume", si: ["scene.repond=passage"], lueurs: [[904, 1178, 9]] },
        "loger-maisons": { lieu: "marmite", si: ["scene.loger=maisons"], lueurs: [[440, 1110, 6], [456, 1100, 6], [474, 1104, 6], [488, 1114, 6]] },
        "loger-mine": { lieu: "galerie", si: ["scene.loger=mine"], lueurs: [[1020, 1040, 6], [1036, 1030, 6], [1052, 1020, 6]] },
        "carreaux-village": { lieu: "marmite", si: ["scene.carreaux=village"], lueurs: [[450, 1124, 9], [480, 1124, 9]] },
        "carreaux-puits": { lieu: "fond", si: ["scene.carreaux=puits"], lueurs: [[850, 1040, 9]] },
        "seul-nourrir": { lieu: "genets", si: ["scene.seul=nourrir"], lueurs: [[1150, 900, 18], [1150, 900, 8]] },
        "seul-couvrir": { lieu: "genets", si: ["scene.seul=couvrir"], lueurs: [[1150, 900, 6]] },
        "basile-nom": { lieu: "gueule", si: ["scene.basile=nom"], lueurs: [[1850, 330, 22]] },
        "basile-nouer": { lieu: "gueule", si: ["scene.basile=nouer"], lueurs: [[1838, 338, 12], [1862, 338, 12]] },
      },
      lieux: {
        marmite: [470, 1120], source: [270, 1200], clouterie: [300, 970], terril: [430, 850], bergerie: [690, 1010], orgues: [620, 770], crete: [560, 560], maar: [200, 700],
        treuil: [660, 1240], enclume: [900, 1190], coulee: [960, 960], fumerolles: [430, 380], fond: [850, 1050], galerie: [1030, 1060], tunnel: [1230, 1080],
        genets: [1150, 910], four: [760, 380], combe: [1370, 900], verrerie: [1130, 520], fonderie: [1480, 650], haute: [1640, 530], palier: [1740, 440], gueule: [1850, 340],
      },
      // batir.mjs écrit les deux lignes qui suivent.
      traces: {"marmite~source":[[470,1120],[449,1141],[427,1158],[404,1173],[380,1184],[354,1193],[327,1198],[299,1201],[270,1200]],"marmite~clouterie":[[470,1120],[457,1092],[441,1067],[423,1045],[403,1025],[381,1007],[356,992],[329,980],[300,970]],"marmite~bergerie":[[470,1120],[492,1095],[515,1073],[540,1054],[567,1039],[595,1027],[625,1018],[657,1012],[690,1010]],"marmite~treuil":[[470,1120],[500,1125],[528,1133],[555,1144],[579,1157],[602,1174],[623,1193],[643,1215],[660,1240]],"clouterie~terril":[[300,970],[310,948],[322,928],[335,910],[351,894],[368,880],[387,868],[407,858],[430,850]],"terril~orgues":[[430,850],[458,850],[485,847],[510,841],[535,833],[558,821],[580,807],[600,790],[620,770]],"bergerie~orgues":[[690,1010],[669,984],[651,956],[637,928],[626,898],[619,868],[616,836],[616,804],[620,770]],"orgues~crete":[[620,770],[601,747],[586,723],[574,698],[565,672],[559,646],[556,618],[556,589],[560,560]],"source~maar":[[270,1200],[247,1140],[227,1079],[212,1017],[201,955],[195,892],[192,829],[194,765],[200,700]],"maar~bergerie":[[200,700],[269,726],[336,756],[401,789],[463,826],[523,867],[581,911],[637,959],[690,1010]],"maar~fumerolles":[[200,700],[241,669],[278,635],[312,599],[343,560],[370,519],[393,475],[413,429],[430,380]],"crete~fumerolles":[[560,560],[553,531],[544,503],[532,478],[517,454],[499,433],[479,413],[456,396],[430,380]],"treuil~enclume":[[660,1240],[687,1221],[716,1206],[744,1194],[774,1186],[804,1182],[836,1181],[867,1184],[900,1190]],"enclume~coulee":[[900,1190],[895,1158],[894,1127],[897,1097],[902,1068],[912,1040],[924,1012],[940,986],[960,960]],"terril~coulee":[[430,850],[493,878],[557,902],[622,922],[688,938],[755,950],[822,957],[891,961],[960,960]],"coulee~genets":[[960,960],[986,964],[1012,965],[1037,963],[1061,958],[1084,950],[1107,940],[1129,926],[1150,910]],"fumerolles~four":[[430,380],[471,365],[513,355],[554,348],[595,346],[636,348],[678,355],[719,365],[760,380]],"treuil~fond":[[660,1240],[674,1206],[690,1175],[710,1147],[732,1122],[757,1100],[785,1080],[816,1064],[850,1050]],"fond~galerie":[[850,1050],[873,1042],[896,1036],[919,1034],[941,1033],[964,1036],[986,1041],[1008,1049],[1030,1060]],"galerie~tunnel":[[1030,1060],[1054,1073],[1078,1083],[1103,1090],[1128,1094],[1153,1095],[1178,1093],[1204,1088],[1230,1080]],"tunnel~combe":[[1230,1080],[1238,1050],[1249,1022],[1262,997],[1278,973],[1297,952],[1319,932],[1343,915],[1370,900]],"genets~combe":[[1150,910],[1177,897],[1204,888],[1231,882],[1259,879],[1286,879],[1314,883],[1342,890],[1370,900]],"genets~verrerie":[[1150,910],[1133,862],[1120,814],[1111,765],[1106,717],[1106,668],[1110,619],[1118,570],[1130,520]],"four~verrerie":[[760,380],[812,384],[862,391],[910,403],[957,418],[1003,438],[1047,461],[1089,489],[1130,520]],"combe~fonderie":[[1370,900],[1371,863],[1375,828],[1383,794],[1395,762],[1411,731],[1430,703],[1453,675],[1480,650]],"verrerie~fonderie":[[1130,520],[1179,522],[1226,529],[1272,539],[1317,553],[1360,571],[1401,594],[1441,620],[1480,650]],"fonderie~haute":[[1480,650],[1506,643],[1531,634],[1554,623],[1574,609],[1594,593],[1611,574],[1626,553],[1640,530]],"haute~palier":[[1640,530],[1648,514],[1657,499],[1667,485],[1679,473],[1692,463],[1707,454],[1723,446],[1740,440]],"palier~gueule":[[1740,440],[1749,422],[1759,405],[1770,390],[1783,377],[1798,365],[1814,355],[1831,347],[1850,340]]},
      eau: {},
    },
  };

  if (root.TitanAtlas) root.TitanAtlas.paquets.obsidienne = PACK;
  root.TitanAtlasObsidienne = PACK;
  if (typeof module !== "undefined") module.exports = PACK;
})(typeof window !== "undefined" ? window : globalThis);
