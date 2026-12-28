/* L'Atlas des passeurs, feuille 4 : les Aurores. Préparation du grand jeu : aucun écran et aucun serveur ne lisent encore ce fichier.
   Même format que js/core/atlas-aube.js. Les textes sont dans textes.mjs.

   Ce que l'Aube n'a pas :
   - « neige » sur un chemin : les hauteurs d'où on peut le lire, et la lumière qu'il y faut. Tant qu'il n'est pas lu, il est fermé : le fait
     « lu.a~b » est sa condition. La règle est dans neige.mjs ;
   - « trace » sur un chemin : le tour du Premier Passeur, à dessiner dans la neige dès le premier jour ;
   - « interieur » sur une scène : un lieu où l'on entre (interieurs.mjs).
   Aucun identifiant n'est repris des trois premières régions, sauf ce que la personne emporte avec elle : objets et capes. */
(function (root) {
  "use strict";

  /** Un sentier sous la neige. « depuis » : { hauteur: ce qui doit déjà être vrai pour qu'on le voie de là-haut }. */
  const pli = (a, b, cout, depuis, plus) => ({
    a, b, cout, neige: depuis, si: [`lu.${a}~${b}`, ...(plus || [])], cache: [`lu.${a}~${b}`, "savoir.reperage.1", "talisman.lanterne", "talisman.plis"],
  });

  const PACK = {
    id: "aurores", version: 1, depart: "cuisine", porte: "pente", balisesPorte: 6,
    capeDepart: "sarcelle", objetsDepart: ["lanterne"],
    couts: { balise: 3, epreuve: 2, gardien: 4, refaire: 3, raccourci: 2, libre: 3 },
    libres: ["cairn", "banc", "abri"],

    lieux: {
      cuisine: { type: "citadelle", balise: [], releve: ["ouvrage.poele"] },
      creneaux: { type: "rempart", releve: ["ouvrage.rampe"] },
      remise: { type: "remise", releve: ["ouvrage.traineau"] },
      serre: { type: "serre", releve: ["ouvrage.vitres"] },
      borne: { type: "borne", releve: ["ouvrage.perches"] },
      sapin: { type: "arbre", releve: [] },
      foyers: { type: "campement", releve: ["scene.cercleneige"] },
      etoiles: { type: "lac", balise: [], releve: ["balise.etoiles"] },
      creux: { type: "creux", releve: [] },
      clocher: { type: "clocher", balise: ["scene.voix"], releve: ["ouvrage.beffroi"] },
      chute: { type: "cascade", balise: ["epreuve.chute"], epreuve: "givre", releve: ["ouvrage.abreuvoir"] },
      aiguille: { type: "aiguille", releve: [] },
      relais: { type: "relais", balise: [], releve: ["ouvrage.dortoir"] },
      plaine: { type: "plaine", balise: ["epreuve.plaine"], epreuve: "ombres", releve: ["balise.plaine"] },
      glacier: { type: "glacier", releve: [] },
      crevasse: { type: "crevasse", releve: ["scene.crevasse"] },
      biblio: { type: "bibliotheque", balise: ["scene.biblio"], releve: ["ouvrage.lecture"] },
      arche: { type: "arche", releve: ["ouvrage.arche"] },
      observatoire: { type: "observatoire", balise: ["scene.observatoire"], releve: ["ouvrage.coupole"] },
      col: { type: "col", epreuve: "silence", releve: ["epreuve.col"] },
      terrasse: { type: "terrasse", releve: ["ouvrage.muret"] },
      pente: { type: "pente", balise: ["epreuve.pente"], epreuve: "sentinelle", releve: ["balise.pente"] },
    },

    chemins: {
      // Ce qui se voit sans rien lire : la citadelle, et le tour du Premier Passeur, tassé par ses pas.
      "cuisine~creneaux": { a: "cuisine", b: "creneaux", cout: 1 },
      "cuisine~remise": { a: "cuisine", b: "remise", cout: 1 },
      "cuisine~serre": { a: "cuisine", b: "serre", cout: 1 },
      "cuisine~borne": { a: "cuisine", b: "borne", cout: 1 },
      "borne~sapin": { a: "borne", b: "sapin", cout: 1, trace: true },
      "sapin~foyers": { a: "sapin", b: "foyers", cout: 1, trace: true },
      "foyers~etoiles": { a: "foyers", b: "etoiles", cout: 1, trace: true },
      "etoiles~borne": { a: "etoiles", b: "borne", cout: 1, trace: true },
      "clocher~chute": { a: "clocher", b: "chute", cout: 1 },
      "crevasse~biblio": { a: "crevasse", b: "biblio", cout: 1 },
      "biblio~arche": { a: "biblio", b: "arche", cout: 1 },
      "plaine~glacier": { a: "plaine", b: "glacier", cout: 2 },
      "arche~observatoire": { a: "arche", b: "observatoire", cout: 2, si: ["ouvrage.arche"] },
      "observatoire~col": { a: "observatoire", b: "col", cout: 2 },
      // Ce qui se lit des créneaux, le premier jour.
      "sapin~clocher": pli("sapin", "clocher", 2, { creneaux: [] }),
      "serre~chute": pli("serre", "chute", 2, { creneaux: [] }),
      "remise~crevasse": pli("remise", "crevasse", 2, { creneaux: [] }),
      // Du clocher ou de l'aiguille.
      "chute~aiguille": pli("chute", "aiguille", 2, { clocher: [] }),
      "foyers~relais": pli("foyers", "relais", 2, { clocher: [], aiguille: [] }),
      "etoiles~biblio": pli("etoiles", "biblio", 2, { clocher: [], aiguille: [] }),
      "relais~plaine": pli("relais", "plaine", 2, { aiguille: [] }),
      "glacier~col": pli("glacier", "col", 2, { aiguille: [] }),
      // De l'observatoire.
      "etoiles~creux": pli("etoiles", "creux", 1, { observatoire: [] }),
      "creux~foyers": pli("creux", "foyers", 1, { observatoire: [] }),
      "aiguille~relais": pli("aiguille", "relais", 2, { observatoire: [] }),
      "col~terrasse": pli("col", "terrasse", 2, { observatoire: [] }),
      // Les plis trop plats : ils ne se voient que dans une lumière de côté.
      "cuisine~biblio": pli("cuisine", "biblio", 2, { clocher: ["balise.biblio"] }),
      "plaine~observatoire": pli("plaine", "observatoire", 2, { terrasse: ["balise.plaine"] }),
      "terrasse~pente": pli("terrasse", "pente", 2, { creneaux: ["balises.6"] }, ["balises.6"]),
    },

    ouvrages: {
      poele: { lieu: "cuisine", cout: 5 },
      chambres: { lieu: "cuisine", cout: 6, si: ["ouvrage.poele"] },
      bal: { lieu: "cuisine", cout: 6, si: ["ouvrage.poele"] },
      rampe: { lieu: "creneaux", cout: 5 },
      vitres: { lieu: "serre", cout: 6 },
      traineau: { lieu: "remise", cout: 5 },
      niche: { lieu: "remise", cout: 3 },
      perches: { lieu: "borne", cout: 5 },
      beffroi: { lieu: "clocher", cout: 6, si: ["scene.voix"] },
      abreuvoir: { lieu: "chute", cout: 5, si: ["epreuve.chute"] },
      dortoir: { lieu: "relais", cout: 6, choix: { neige: {}, pierre: {}, peaux: { si: ["savoir.ouvrage.1"] } } },
      lecture: { lieu: "biblio", cout: 6, si: ["scene.biblio"] },
      arche: { lieu: "arche", cout: 6, choix: { glace: {}, traineau: {}, echelle: { si: ["savoir.ouvrage.1"] } } },
      coupole: { lieu: "observatoire", cout: 6, si: ["scene.observatoire"] },
      muret: { lieu: "terrasse", cout: 5 },
    },

    // Les quatre gestes de l'Aube, sans règle nouvelle ; textes.mjs leur donne des mots de neige (éclaircie, bourrasque, regard, poudreuse).
    epreuves: {
      givre: { tours: 11, pas: 10, confiance: 3, appui: 6, depart: 3, souffle: 6, suite: ["ronces", "calme", "regard", "calme"] },
      ombres: { tours: 10, pas: 9, confiance: 3, appui: 5, depart: 3, souffle: 6, suite: ["regard", "calme", "regard", "ronces"] },
      silence: { tours: 9, pas: 10, confiance: 2, appui: 5, depart: 3, souffle: 6, suite: ["calme", "calme", "regard", "ronces"], donne: ["silence"] },
      sentinelle: { gardien: true, tours: 13, pas: 11, confiance: 4, appui: 6, depart: 3, souffle: 6, suite: ["regard", "regard", "calme", "rafale", "ronces", "calme"] },
    },

    objets: {
      // Venus des trois premières régions : sans eux ici, le moteur refuserait de les prendre en main.
      corde: { genre: "outil" }, gourde: { genre: "outil" }, cloche: { genre: "outil" }, lanterne: { genre: "talisman" }, boussole: { genre: "talisman" },
      longuevue: { genre: "talisman" }, table: { genre: "talisman" }, renard: { genre: "compagnon" }, sterne: { genre: "compagnon" }, lettres: { genre: "trouvaille" },
      engrenage: { genre: "trouvaille" }, page: { genre: "trouvaille" }, bocal: { genre: "trouvaille" }, graine: { genre: "trouvaille" }, broche: { genre: "trouvaille" },
      pierre: { genre: "trouvaille" }, cle: { genre: "trouvaille" }, registre: { genre: "trouvaille" }, chiffon: { genre: "trouvaille" }, pigment: { genre: "trouvaille" },
      sel: { genre: "trouvaille" }, nacre: { genre: "trouvaille" }, clous: { genre: "trouvaille" }, ponce: { genre: "trouvaille" }, laine: { genre: "trouvaille" },
      verre: { genre: "trouvaille" }, fil: { genre: "trouvaille" }, charbon: { genre: "trouvaille" }, semelle: { genre: "trouvaille" }, oeuf: { genre: "trouvaille" },
      corne: { genre: "trouvaille" }, couvercle: { genre: "trouvaille" }, cendre: { genre: "trouvaille" }, semelles: { genre: "trouvaille" },
      masque: { genre: "trouvaille" }, lunettes: { genre: "trouvaille" }, couvrefeu: { genre: "trouvaille" }, cor: { genre: "trouvaille" },
      carillon: { genre: "trouvaille" }, oeufcendre: { genre: "trouvaille" }, diapason: { genre: "talisman" }, agnelle: { genre: "compagnon" },
      tablier: { genre: "trouvaille" }, pion: { genre: "trouvaille" }, gauche: { genre: "trouvaille" }, perle: { genre: "trouvaille" },
      // Nouveaux.
      plis: { genre: "talisman" }, ours: { genre: "compagnon" },
      carnet: { genre: "trouvaille" }, tintement: { genre: "trouvaille" }, dessin: { genre: "trouvaille" }, silence: { genre: "trouvaille" }, noeuds: { genre: "trouvaille" },
    },

    scenes: {
      // La cuisine, et Edda
      pommes: { lieu: "cuisine", qui: "edda", image: "cuisine", auto: true, reponses: { asseoir: {}, compter: {}, sel: { si: ["objet.sel"] } } },
      jardin: { lieu: "serre", qui: "edda", image: "serre", auto: true, reponses: { pepins: {}, citron: {} } },
      moitie: { lieu: "cuisine", qui: "edda", image: "cuisine", si: ["scene.jardin", "balises.2"], reponses: { pepin: {}, essuyer: {} } },
      hivers: { lieu: "cuisine", qui: "edda", image: "cuisine", si: ["scene.moitie", "ouvrage.vitres"], reponses: { partager: { cout: 4 }, semer: { cout: 4 } } },
      bal: { lieu: "cuisine", image: "cuisine", si: ["ouvrage.bal"], reponses: { danser: {}, choisir: {} } },
      chambres: { lieu: "cuisine", image: "cuisine", si: ["ouvrage.chambres"], reponses: { tapis: {} } },
      derniere: { lieu: "creneaux", image: "creneaux", auto: true, si: ["balises.6"], reponses: { rampe: { si: ["ouvrage.rampe"] }, couverture: {} } },
      // Siv et Ours
      attelage: { lieu: "remise", qui: "siv", image: "remise", auto: true, reponses: { main: {}, tirer: {}, regard: {} } },
      bord: { lieu: "crevasse", qui: "siv", image: "crevasse", auto: true, reponses: { pencher: {}, courrier: {} } },
      peur: { lieu: "remise", qui: "siv", image: "remise", si: ["ouvrage.traineau", "scene.attelage", "scene.bord"], reponses: { monter: {}, avis: {} } },
      tournee: { lieu: "remise", qui: "siv", image: "remise", si: ["scene.peur", "balise.relais"], reponses: { portes: { cout: 4 }, loin: { cout: 4 } } },
      niche: { lieu: "remise", image: "remise", si: ["ouvrage.niche"], donne: ["ours"], reponses: { venir: {} } },
      // Halvard
      rayon: { lieu: "biblio", qui: "halvard", image: "biblio", auto: true, reponses: { voyages: {}, neige: {}, toi: {} } },
      biblio: { lieu: "biblio", image: "biblio", interieur: "biblio", donne: ["carnet"], reponses: { emprunter: {}, signer: {} } },
      animaux: { lieu: "biblio", qui: "halvard", image: "biblio", si: ["scene.biblio"], reponses: { connue: {}, ranger: {} } },
      musique: { lieu: "biblio", qui: "halvard", image: "biblio", si: ["ouvrage.lecture"], reponses: { page: {}, boite: { si: ["objet.silence"] } } },
      rangement: { lieu: "biblio", qui: "halvard", image: "biblio", si: ["scene.animaux", "scene.musique"], reponses: { sorties: { cout: 4 }, lecteurs: { cout: 4 } } },
      // Nils
      guetteur: { lieu: "creneaux", qui: "nils", image: "creneaux", auto: true, donne: ["plis"], reponses: { chemin: {}, neige: {} } },
      oreilles: { lieu: "creneaux", qui: "nils", image: "creneaux", si: ["scene.muette"], reponses: { compte: {}, comment: {} } },
      lunette: { lieu: "observatoire", qui: "nils", image: "observatoire", si: ["ouvrage.coupole"], reponses: { regarder: {}, quelquun: {} } },
      ciel: { lieu: "observatoire", qui: "nils", image: "observatoire", si: ["scene.lunette", "balise.observatoire"], reponses: { cime: { cout: 4 }, maison: { cout: 4 } } },
      // Le Premier Passeur et Aurel
      inscription: { lieu: "borne", image: "borne", auto: true, reponses: { main: {} } },
      droit: { lieu: "sapin", image: "sapin", auto: true, reponses: { traces: {}, appeler: {} } },
      boucle: { lieu: "borne", image: "borne", auto: true, si: ["scene.droit", "chemin.borne~sapin", "chemin.sapin~foyers", "chemin.foyers~etoiles", "chemin.etoiles~borne"], reponses: { pied: {} } },
      empreinte: { lieu: "sapin", image: "sapin", si: ["scene.boucle"], reponses: { souche: {}, taire: {} } },
      charbon: { lieu: "borne", image: "borne", si: ["ouvrage.perches"], reponses: { laisser: {}, redresser: {} } },
      cercleneige: { lieu: "foyers", image: "foyers", discret: true, reponses: { allumer: { cout: 4, suite: "cime" }, laisser: { cout: 4, suite: "cime" } } },
      milieurond: { lieu: "creux", image: "creux", auto: true, reponses: { allonger: {}, suite: {} } },
      // Les trois Effacés
      sillon: { lieu: "chute", image: "chute", auto: true, si: ["!epreuve.chute"], reponses: { suivre: {}, glace: {} } },
      boire: { lieu: "chute", image: "chute", si: ["ouvrage.abreuvoir"], reponses: { tour: {} } },
      muette: { lieu: "clocher", image: "clocher", auto: true, reponses: { crier: {}, corde: {} } },
      voix: { lieu: "clocher", image: "clocher", si: ["scene.muette", "objet.tintement"], reponses: { ecouter: {} } },
      longues: { lieu: "plaine", image: "plaine", auto: true, si: ["!epreuve.plaine"], reponses: { lanterne: {}, cote: {} } },
      cadran: { lieu: "plaine", image: "plaine", si: ["balise.plaine"], reponses: { heure: { cout: 3 }, escorte: { cout: 3 } } },
      // Le grand blanc
      bulles: { lieu: "etoiles", image: "etoiles", auto: true, reponses: { relier: {}, oreille: {} } },
      vert: { lieu: "etoiles", image: "etoiles", si: ["savoir.traversee.3"], reponses: { rester: {} } },
      livre: { lieu: "relais", image: "relais", auto: true, reponses: { ecrire: {}, debut: {}, barre: {} } },
      couchette: { lieu: "relais", image: "relais", si: ["ouvrage.dortoir"], reponses: { banc: {} } },
      hauteur: { lieu: "aiguille", image: "aiguille", auto: true, reponses: { phare: {}, fenetre: {} } },
      doigt: { lieu: "glacier", image: "glacier", auto: true, reponses: { regarder: {}, piquet: {} } },
      crevasse: { lieu: "crevasse", image: "crevasse", interieur: "crevasse", donne: ["tintement"], reponses: { oreille: {}, froid: {} } },
      brisee: { lieu: "arche", image: "arche", auto: true, si: ["!ouvrage.arche"],
        reponses: { glace: { construire: ["arche", "glace"] }, traineau: { construire: ["arche", "traineau"] }, echelle: { construire: ["arche", "echelle"] }, attendre: { attendre: true } } },
      observatoire: { lieu: "observatoire", image: "observatoire", interieur: "observatoire", donne: ["dessin"], reponses: { retourner: {}, plier: {}, isaure: { si: ["aube:scene.frere"] } } },
      chut: { lieu: "col", image: "col", auto: true, reponses: { rien: {} } },
      bagages: { lieu: "terrasse", image: "terrasse", auto: true, reponses: { tour: {}, parapluie: {} } },
      // La Sentinelle du ciel
      assise: { lieu: "pente", qui: "sentinelle", image: "pente", auto: true, si: ["!epreuve.pente"], reponses: { bas: {}, haut: {} } },
      ficelle: { lieu: "pente", qui: "sentinelle", image: "pente", auto: true, si: ["balise.pente"], donne: ["noeuds"], reponses: { prendre: {}, apres: {} } },
      sentinelle: { lieu: "pente", qui: "sentinelle", image: "pente", si: ["scene.ficelle", "objet.carnet"], reponses: { six: { cout: 4, suite: "cime" }, derriere: { cout: 4, suite: "cime" } } },
      petitmiroir: { lieu: "pente", qui: "sentinelle", image: "pente", si: ["savoir.parole.3", "scene.ficelle"], reponses: { regarder: {} } },
    },

    chapitres: [
      { id: "blanc", si: ["balises.2"] },
      { id: "hauteurs", si: ["balises.5"] },
      { id: "derniere", si: ["balise.pente"] },
    ],
    quetes: [
      { id: "blanc", genre: "principale", etapes: [{ id: "cuisine", si: ["balise.cuisine"] }, { id: "lire", si: ["lu.sapin~clocher"] }, { id: "deux", si: ["balises.2"] }] },
      { id: "hauteurs", genre: "principale", si: ["balises.2"], etapes: [{ id: "autre", si: [["lu.foyers~relais", "lu.etoiles~creux"]] }, { id: "cinq", si: ["balises.5"] }] },
      { id: "derniere", genre: "principale", si: ["balises.5"], etapes: [{ id: "six", si: ["balises.6"] }, { id: "lire", si: ["lu.terrasse~pente"] }, { id: "sentinelle", si: ["epreuve.pente"] }, { id: "balise", si: ["balise.pente"] }] },
      { id: "citron", genre: "secondaire", si: ["scene.jardin"], etapes: [{ id: "moitie", si: ["scene.moitie"] }, { id: "vitres", si: ["ouvrage.vitres"] }, { id: "hivers", si: ["scene.hivers"] }] },
      { id: "chien", genre: "secondaire", si: ["scene.attelage"], etapes: [{ id: "bord", si: ["scene.bord"] }, { id: "traineau", si: ["ouvrage.traineau"] }, { id: "peur", si: ["scene.peur"] }, { id: "tournee", si: ["scene.tournee"] }] },
      { id: "clocher", genre: "secondaire", si: ["scene.muette"], etapes: [{ id: "nils", si: ["scene.oreilles"] }, { id: "coup", si: ["objet.tintement"] }, { id: "voix", si: ["scene.voix"] }] },
      { id: "ronde", genre: "secondaire", si: ["scene.droit"], etapes: [{ id: "boucle", si: ["scene.boucle"] }, { id: "empreinte", si: ["scene.empreinte"] }, { id: "milieu", si: ["scene.milieurond"] }] },
      { id: "sixieme", genre: "secondaire", si: ["scene.animaux"], etapes: [{ id: "ficelle", si: ["scene.ficelle"] }, { id: "nom", si: ["scene.sentinelle"] }] },
      { id: "lunette", genre: "secondaire", si: ["scene.observatoire"], etapes: [{ id: "coupole", si: ["ouvrage.coupole"] }, { id: "lunette", si: ["scene.lunette"] }, { id: "ciel", si: ["scene.ciel"] }] },
    ],

    capes: {
      // Venues des trois premières régions : la même condition, lue là-bas.
      sarcelle: { couleur: "#1F5560" },
      garance: { couleur: "#7A2A2A" },
      ocre: { couleur: "#9A6B22" },
      mousse: { couleur: "#46562E" },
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
      suie: { couleur: "#2B2829", motif: "suie", si: ["obsidienne:scene.galerie"] },
      genet: { couleur: "#B79A2E", motif: "genet", si: ["obsidienne:balise.genets"] },
      cuivre: { couleur: "#8A5233", motif: "cuivre", si: ["obsidienne:ouvrage.accord"] },
      agneau: { couleur: "#4A4246", motif: "laine", si: ["obsidienne:scene.troupeau"] },
      obsidienne: { couleur: "#1C2024", motif: "eclats", si: ["obsidienne:balise.gueule"] },
      // Nouvelles.
      citron: { couleur: "#B59A2C", motif: "pepin", si: ["scene.hivers"] },
      flocon: { couleur: "#C3CCD6", motif: "flocon", si: ["ouvrage.chambres"] },
      velours: { couleur: "#5B2333", motif: "velours", si: ["ouvrage.bal"] },
      givre: { couleur: "#8DA9B5", motif: "givre", si: ["balise.chute"] },
      ombre: { couleur: "#2C2F45", motif: "ombre", si: ["balise.plaine"] },
      aurore: { couleur: "#2F6B57", motif: "aurore", si: ["balise.pente"] },
    },

    // Un plan de travail : les places sont posées à la main, les tracés calculés par batir.mjs. N11 les reprendra sur le relief des Alpes de Lyngen.
    carte: {
      places: {},
      taille: [2048, 1366],
      cadres: { givre: 0.45, ombres: 0.4, silence: 0.4, sentinelle: 0.32 },
      marques: {
        "dortoir-neige": { lieu: "relais", si: ["ouvrage.dortoir=neige"], lueurs: [[806, 392, 6], [820, 384, 6], [834, 392, 6]] },
        "dortoir-pierre": { lieu: "relais", si: ["ouvrage.dortoir=pierre"], lueurs: [[820, 384, 12]] },
        "dortoir-peaux": { lieu: "relais", si: ["ouvrage.dortoir=peaux"], lueurs: [[820, 388, 15]] },
        "arche-glace": { lieu: "arche", si: ["ouvrage.arche=glace"], lueurs: [[1420, 950, 14]] },
        "arche-traineau": { lieu: "arche", si: ["ouvrage.arche=traineau"], lueurs: [[1420, 952, 9]] },
        "arche-echelle": { lieu: "arche", si: ["ouvrage.arche=echelle"], lueurs: [[1406, 956, 6], [1434, 948, 6]] },
        "hivers-partager": { lieu: "cuisine", si: ["scene.hivers=partager"], lueurs: [[424, 1124, 8], [438, 1124, 8]] },
        "hivers-semer": { lieu: "serre", si: ["scene.hivers=semer"], lueurs: [[250, 1214, 7]] },
        "tournee-portes": { lieu: "remise", si: ["scene.tournee=portes"], lueurs: [[604, 1222, 6], [620, 1216, 6], [636, 1222, 6]] },
        "tournee-loin": { lieu: "plaine", si: ["scene.tournee=loin"], lueurs: [[1130, 236, 6], [1142, 232, 6]] },
        "rangement-sorties": { lieu: "biblio", si: ["scene.rangement=sorties"], lueurs: [[1212, 1092, 9]] },
        "rangement-lecteurs": { lieu: "biblio", si: ["scene.rangement=lecteurs"], lueurs: [[1230, 1072, 11]] },
        "ciel-cime": { lieu: "observatoire", si: ["scene.ciel=cime"], lueurs: [[1560, 744, 14]] },
        "ciel-maison": { lieu: "observatoire", si: ["scene.ciel=maison"], lueurs: [[1552, 752, 10]] },
        "cadran-heure": { lieu: "plaine", si: ["scene.cadran=heure"], lueurs: [[1074, 252, 5], [1106, 252, 5], [1090, 240, 5], [1090, 270, 5]] },
        "cadran-escorte": { lieu: "borne", si: ["scene.cadran=escorte"], lueurs: [[690, 1006, 6], [672, 1016, 5]] },
        "cercleneige-allumer": { lieu: "foyers", si: ["scene.cercleneige=allumer"], lueurs: [[930, 584, 20], [930, 584, 8]] },
        "cercleneige-laisser": { lieu: "foyers", si: ["scene.cercleneige=laisser"], lueurs: [[930, 586, 5]] },
        "sentinelle-six": { lieu: "pente", si: ["scene.sentinelle=six"], lueurs: [[1880, 232, 22]] },
        "sentinelle-derriere": { lieu: "pente", si: ["scene.sentinelle=derriere"], lueurs: [[1874, 238, 12], [1892, 224, 8]] },
      },
      lieux: {
        cuisine: [430, 1130], creneaux: [280, 1010], remise: [620, 1230], serre: [250, 1220], borne: [700, 1000], sapin: [640, 700], foyers: [930, 590], etoiles: [1080, 860],
        creux: [850, 800], clocher: [420, 660], chute: [200, 780], aiguille: [300, 400], relais: [820, 380], plaine: [1090, 260], glacier: [1400, 250], crevasse: [960, 1170],
        biblio: [1230, 1080], arche: [1420, 960], observatoire: [1560, 760], col: [1640, 520], terrasse: [1760, 380], pente: [1880, 240],
      },
      // batir.mjs écrit les deux lignes qui suivent.
      traces: {"cuisine~creneaux":[[430,1130],[418,1107],[403,1087],[387,1068],[369,1052],[350,1038],[328,1027],[305,1017],[280,1010]],"cuisine~remise":[[430,1130],[449,1152],[469,1172],[490,1189],[513,1203],[538,1214],[564,1222],[591,1227],[620,1230]],"cuisine~serre":[[430,1130],[403,1132],[377,1136],[352,1144],[329,1153],[307,1166],[287,1181],[268,1199],[250,1220]],"cuisine~borne":[[430,1130],[457,1100],[486,1075],[517,1053],[550,1034],[585,1020],[621,1010],[660,1003],[700,1000]],"borne~sapin":[[700,1000],[707,960],[710,920],[709,881],[703,843],[694,806],[680,770],[662,735],[640,700]],"sapin~foyers":[[640,700],[682,700],[722,696],[760,689],[797,677],[833,661],[867,641],[899,618],[930,590]],"foyers~etoiles":[[930,590],[936,631],[945,670],[958,707],[975,742],[996,774],[1020,805],[1048,833],[1080,860]],"etoiles~borne":[[1080,860],[1027,864],[976,871],[926,883],[878,898],[831,918],[786,941],[742,969],[700,1000]],"clocher~chute":[[420,660],[386,663],[354,670],[324,680],[296,694],[269,710],[244,730],[221,753],[200,780]],"crevasse~biblio":[[960,1170],[998,1173],[1036,1172],[1071,1166],[1106,1157],[1139,1144],[1171,1127],[1201,1105],[1230,1080]],"biblio~arche":[[1230,1080],[1247,1055],[1267,1033],[1288,1014],[1311,997],[1335,984],[1362,973],[1390,965],[1420,960]],"plaine~glacier":[[1090,260],[1128,244],[1167,232],[1205,224],[1244,221],[1283,222],[1322,227],[1361,236],[1400,250]],"arche~observatoire":[[1420,960],[1427,928],[1437,897],[1450,869],[1466,843],[1485,819],[1507,797],[1532,778],[1560,760]],"observatoire~col":[[1560,760],[1583,734],[1602,707],[1617,679],[1629,650],[1637,619],[1642,587],[1643,554],[1640,520]],"sapin~clocher":[[640,700],[615,683],[589,670],[562,660],[535,654],[507,650],[479,650],[450,653],[420,660]],"serre~chute":[[250,1220],[229,1167],[212,1113],[200,1059],[191,1004],[187,949],[187,893],[191,837],[200,780]],"remise~crevasse":[[620,1230],[665,1237],[709,1240],[753,1239],[796,1233],[838,1224],[879,1210],[920,1192],[960,1170]],"chute~aiguille":[[200,780],[227,736],[250,691],[268,646],[283,599],[293,551],[300,501],[302,451],[300,400]],"foyers~relais":[[930,590],[905,570],[884,547],[865,524],[850,498],[838,471],[829,442],[823,412],[820,380]],"etoiles~biblio":[[1080,860],[1110,880],[1137,902],[1161,926],[1181,952],[1199,981],[1212,1012],[1223,1045],[1230,1080]],"relais~plaine":[[820,380],[860,379],[898,373],[934,364],[969,351],[1002,334],[1033,313],[1062,289],[1090,260]],"glacier~col":[[1400,250],[1419,294],[1441,334],[1466,372],[1495,408],[1526,440],[1561,469],[1599,496],[1640,520]],"etoiles~creux":[[1080,860],[1048,865],[1017,866],[987,863],[958,858],[930,848],[902,836],[876,820],[850,800]],"creux~foyers":[[850,800],[871,778],[889,755],[904,730],[915,705],[924,678],[929,650],[931,620],[930,590]],"aiguille~relais":[[300,400],[364,383],[429,370],[494,361],[559,356],[624,356],[689,360],[754,368],[820,380]],"col~terrasse":[[1640,520],[1662,509],[1683,496],[1701,481],[1717,464],[1731,446],[1743,426],[1752,404],[1760,380]],"cuisine~biblio":[[430,1130],[531,1139],[632,1143],[732,1143],[832,1139],[932,1131],[1032,1118],[1131,1101],[1230,1080]],"plaine~observatoire":[[1090,260],[1160,312],[1226,368],[1289,426],[1350,487],[1407,551],[1461,618],[1512,687],[1560,760]],"terrasse~pente":[[1760,380],[1782,369],[1803,356],[1821,341],[1837,324],[1851,306],[1863,286],[1872,264],[1880,240]]},
      eau: {},
    },
  };

  if (root.TitanAtlas) root.TitanAtlas.paquets.aurores = PACK;
  root.TitanAtlasAurores = PACK;
  if (typeof module !== "undefined") module.exports = PACK;
})(typeof window !== "undefined" ? window : globalThis);
