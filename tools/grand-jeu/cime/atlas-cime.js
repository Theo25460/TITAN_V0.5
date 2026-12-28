/* L'Atlas des passeurs, feuille 5 : la Cime. Préparation du grand jeu : aucun écran et aucun serveur ne lisent encore ce fichier.
   Même format que js/core/atlas-aube.js. Les textes sont dans textes.mjs.

   La Cime n'ajoute aucune règle au moteur. Elle relit ce qui a été fait ailleurs, par des conditions « aube: », « marees: », « obsidienne: » et « aurores: » :
   - une scène écrite en deux ou trois versions, dont une seule existe pour chaque personne (« firminnom » ou « firminsans ») ;
   - aucune épreuve : personne ne barre la route ;
   - descendre ne coûte rien, et la fin non plus : une fois le feu du sommet allumé, tout le reste se joue à zéro Élan.
   Rien de ce que l'on fait ici ne ferme la suite. Un « ! » sur un fait de la Cime ne sert qu'à deux choses : ne pas rejouer l'autre version d'une scène déjà
   vue (un nom retrouvé après coup), et ranger les deux scènes où Isaure monte encore, une fois la fin jouée. */
(function (root) {
  "use strict";

  const FIRMIN = ["scene.firminnom", "scene.firminsans"], ARMANDE = ["scene.armandenom", "scene.armandesans"];
  const BASILE = ["scene.basilenom", "scene.basilesans"], HERMINE = ["scene.herminenom", "scene.herminesans"];

  const PACK = {
    id: "cime", version: 1, depart: "pied", porte: "sommet", balisesPorte: 4,
    capeDepart: "sarcelle", objetsDepart: ["lanterne"],
    couts: { balise: 3, epreuve: 2, gardien: 4, refaire: 3, raccourci: 2, libre: 3 },
    libres: ["cairn", "banc", "abri"],

    lieux: {
      pied: { type: "pied", releve: ["scene.nommer"] },
      matin: { type: "replat", balise: [], releve: ["balise.matin"] },
      large: { type: "replat", balise: [], releve: ["balise.large"] },
      rouge: { type: "replat", balise: [], releve: ["balise.rouge"] },
      froid: { type: "replat", balise: [], releve: ["balise.froid"] },
      toutdroit: { type: "falaise", releve: ["ouvrage.echelle"] },
      planche: { type: "planche", releve: [] },
      sommet: { type: "plat", balise: ["scene.mur"], releve: ["balise.sommet"] },
      descente: { type: "descente", releve: [] },
      seuil: { type: "seuil", releve: ["scene.dernierepage"] },
    },

    chemins: {
      // Le chemin qui tourne : un replat par région.
      "pied~matin": { a: "pied", b: "matin", cout: 2 },
      "matin~large": { a: "matin", b: "large", cout: 3 },
      "large~rouge": { a: "large", b: "rouge", cout: 3 },
      "rouge~froid": { a: "rouge", b: "froid", cout: 3 },
      "froid~planche": { a: "froid", b: "planche", cout: 2 },
      "planche~sommet": { a: "planche", b: "sommet", cout: 2 },
      // Le chemin tout droit : le sien. Il lui manquait dix barreaux.
      "pied~toutdroit": { a: "pied", b: "toutdroit", cout: 3 },
      "toutdroit~large": { a: "toutdroit", b: "large", cout: 2 },
      "toutdroit~sommet": { a: "toutdroit", b: "sommet", cout: 2, si: [["ouvrage.echelle", "objet.corde"]] },
      // Descendre ne coûte rien.
      "sommet~descente": { a: "sommet", b: "descente", cout: 0, si: ["scene.troisjours"] },
      "descente~seuil": { a: "descente", b: "seuil", cout: 0 },
    },

    ouvrages: {
      echelle: { lieu: "toutdroit", cout: 4 },
      toit: { lieu: "sommet", cout: 6, si: ["scene.mur"], choix: { charpente: {}, toile: {}, lauzes: { si: ["savoir.ouvrage.1"] } } },
      restes: { lieu: "sommet", cout: 5, si: ["scene.besace"], choix: { bancs: {}, marches: {}, rendre: {} } },
    },

    epreuves: {},

    objets: {
      // Venus des autres régions : sans eux ici, le moteur refuserait de les prendre en main.
      corde: { genre: "outil" }, gourde: { genre: "outil" }, cloche: { genre: "outil" },
      lanterne: { genre: "talisman" }, boussole: { genre: "talisman" }, longuevue: { genre: "talisman" }, table: { genre: "talisman" }, diapason: { genre: "talisman" },
      renard: { genre: "compagnon" }, sterne: { genre: "compagnon" }, agnelle: { genre: "compagnon" },
      lettres: { genre: "trouvaille" }, engrenage: { genre: "trouvaille" }, page: { genre: "trouvaille" }, bocal: { genre: "trouvaille" },
      graine: { genre: "trouvaille" }, broche: { genre: "trouvaille" }, pierre: { genre: "trouvaille" }, cle: { genre: "trouvaille" },
      casque: { genre: "trouvaille" }, moufle: { genre: "trouvaille" }, caillou: { genre: "trouvaille" },
      registre: { genre: "trouvaille" }, chiffon: { genre: "trouvaille" }, pigment: { genre: "trouvaille" }, sel: { genre: "trouvaille" }, nacre: { genre: "trouvaille" },
      clous: { genre: "trouvaille" }, ponce: { genre: "trouvaille" }, laine: { genre: "trouvaille" }, verre: { genre: "trouvaille" }, fil: { genre: "trouvaille" }, charbon: { genre: "trouvaille" },
      semelle: { genre: "trouvaille" }, oeuf: { genre: "trouvaille" }, corne: { genre: "trouvaille" }, couvercle: { genre: "trouvaille" }, cendre: { genre: "trouvaille" },
      semelles: { genre: "trouvaille" }, masque: { genre: "trouvaille" }, lunettes: { genre: "trouvaille" }, couvrefeu: { genre: "trouvaille" }, cor: { genre: "trouvaille" },
      carillon: { genre: "trouvaille" }, oeufcendre: { genre: "trouvaille" },
      tablier: { genre: "trouvaille" }, pion: { genre: "trouvaille" }, gauche: { genre: "trouvaille" }, perle: { genre: "trouvaille" },
      plis: { genre: "talisman" }, ours: { genre: "compagnon" },
      carnet: { genre: "trouvaille" }, tintement: { genre: "trouvaille" }, dessin: { genre: "trouvaille" }, silence: { genre: "trouvaille" }, noeuds: { genre: "trouvaille" },
      // Le seul objet neuf.
      tapierre: { genre: "trouvaille" },
    },

    scenes: {
      // Le pied
      prenez: { lieu: "pied", image: "pied", auto: true, donne: ["tapierre"], reponses: { lourde: {}, plate: {}, venue: {} } },
      quatretrous: { lieu: "pied", image: "pied", si: ["aube:scene.lettres=donner", "!scene.loin"], reponses: { suivre: {}, appeler: {} } },
      bifurque: { lieu: "pied", image: "pied", reponses: { droit: {}, tour: {} } },
      // Les quatre replats : on allume, et quelqu'un monte.
      firminnom: { lieu: "matin", qui: "veilleur", image: "matin", auto: true, si: ["balise.matin", "aube:scene.firmin", "!scene.firminsans"], reponses: { porte: {}, asseoir: {} } },
      firminsans: { lieu: "matin", qui: "veilleur", image: "matin", auto: true, si: ["balise.matin", "!aube:scene.firmin"], reponses: { porte: {}, asseoir: {} } },
      armandenom: { lieu: "large", qui: "gardienne", image: "large", auto: true, si: ["balise.large", "marees:scene.armande", "!scene.armandesans"], reponses: { anneau: {}, passe: {} } },
      armandesans: { lieu: "large", qui: "gardienne", image: "large", auto: true, si: ["balise.large", "!marees:scene.armande"], reponses: { anneau: {}, passe: {} } },
      basilenom: { lieu: "rouge", qui: "artisan", image: "rouge", auto: true, si: ["balise.rouge", "obsidienne:scene.basile", "!scene.basilesans"], reponses: { brique: {}, mijote: {} } },
      basilesans: { lieu: "rouge", qui: "artisan", image: "rouge", auto: true, si: ["balise.rouge", "!obsidienne:scene.basile"], reponses: { brique: {}, mijote: {} } },
      herminenom: { lieu: "froid", qui: "sentinelle", image: "froid", auto: true, si: ["balise.froid", "aurores:scene.sentinelle", "!scene.herminesans"], reponses: { plate: {}, compte: {} } },
      herminesans: { lieu: "froid", qui: "sentinelle", image: "froid", auto: true, si: ["balise.froid", "!aurores:scene.sentinelle"], reponses: { plate: {}, compte: {} } },
      // Son chemin à lui
      presque: { lieu: "toutdroit", image: "toutdroit", auto: true, reponses: { toucher: {}, lever: {} } },
      repos: { lieu: "planche", image: "planche", auto: true, reponses: { asseoir: {}, dessous: {} } },
      // La Cime
      aurel: { lieu: "sommet", qui: "aurel", image: "sommet", auto: true, reponses: {
        ramasser: {}, isaure: { si: ["!aube:scene.lettres=donner"] },
        gauche: { si: ["objet.gauche", "!aube:scene.cave=garder"] }, paire: { si: ["objet.gauche", "aube:scene.cave=garder"] },
        fleche: { si: ["obsidienne:scene.four=soupe"] }, bois: { si: ["obsidienne:scene.four=bois"] } } },
      douzieme: { lieu: "sommet", qui: "isaure", image: "sommet", auto: true, si: ["aube:scene.lettres=donner", "scene.aurel", "!scene.loin"], reponses: { laisser: {}, sel: { si: ["objet.sel"] } } },
      // Il a marché avec eux : un nom que l'on n'a pas trouvé, Aurel le rend.
      retrouvailles: { lieu: "sommet", qui: "aurel", image: "sommet", auto: true, si: ["scene.firminnom", "scene.armandenom", "scene.basilenom", "scene.herminenom"], reponses: { dos: {}, mains: {} } },
      vestiaire: { lieu: "sommet", qui: "aurel", image: "sommet", auto: true, si: [FIRMIN, ARMANDE, BASILE, HERMINE, ["scene.firminsans", "scene.armandesans", "scene.basilesans", "scene.herminesans"]], reponses: { noter: {}, mains: {} } },
      mur: { lieu: "sommet", image: "sommet", interieur: "mur", si: ["scene.aurel", "objet.tapierre", ["scene.retrouvailles", "scene.vestiaire"]], reponses: { derriere: {}, main: {} } },
      // La fin : on allume, il arrive.
      vient: { lieu: "sommet", qui: "premier", image: "sommet", auto: true, si: ["balise.sommet"], reponses: { bas: {}, bouger: {} } },
      lumieres: { lieu: "sommet", qui: "premier", image: "sommet", auto: true, si: ["scene.vient"], reponses: {
        laisser: {}, allumes: { si: [["marees:scene.foyer=allumer", "obsidienne:scene.seul=nourrir", "aurores:scene.cercleneige=allumer"]] },
        prets: { si: [["marees:scene.foyer=couvrir", "obsidienne:scene.seul=couvrir", "aurores:scene.cercleneige=laisser"]] } } },
      loin: { lieu: "sommet", qui: "premier", image: "sommet", auto: true, si: ["scene.lumieres"], reponses: { ici: {}, aurel: {} } },
      six: { lieu: "sommet", qui: "sentinelle", image: "sommet", auto: true, si: ["scene.loin"], reponses: { asseoir: {}, rien: {} } },
      besace: { lieu: "sommet", image: "sommet", si: ["scene.loin"], donne: ["corde"], reponses: { soupeser: {}, accrocher: {} } },
      troisjours: { lieu: "sommet", qui: "premier", image: "sommet", si: ["scene.six"], reponses: { bol: {}, temps: {} } },
      nommer: { lieu: "sommet", qui: "aurel", image: "sommet", si: ["scene.troisjours"], reponses: { ici: { cout: 4 }, presque: { cout: 4 }, soupe: { cout: 4 } } },
      // La descente
      rayonsolenne: { lieu: "descente", image: "descente", auto: true, si: ["marees:scene.veille=solenne", "!scene.rayonsans"], reponses: { marcher: {} } },
      rayonyuna: { lieu: "descente", image: "descente", auto: true, si: ["marees:scene.veille=yuna", "!scene.rayonsans"], reponses: { marcher: {} } },
      rayonsans: { lieu: "descente", image: "descente", auto: true, si: ["!marees:scene.veille"], reponses: { marcher: {} } },
      deuxieme: { lieu: "descente", qui: "premier", image: "descente", reponses: { rester: {}, saluer: {} } },
      // Le village
      chaiserentre: { lieu: "seuil", qui: "isaure", image: "debut", auto: true, si: ["aube:scene.lettres=donner", "!scene.quelleslettres"], reponses: { table: {}, dehors: {} } },
      piedsessuyes: { lieu: "seuil", qui: "isaure", image: "debut", auto: true, si: ["aube:scene.lettres=bruler", "!scene.quelleslettres"], reponses: { rester: {}, dehors: {} } },
      quelleslettres: { lieu: "seuil", qui: "isaure", image: "debut", auto: true, si: ["!aube:scene.lettres"], reponses: { chercher: {}, manger: {} } },
      dernierepage: { lieu: "seuil", qui: "isaure", image: "debut", si: [["scene.chaiserentre", "scene.piedsessuyes", "scene.quelleslettres"]], reponses: { fermer: {}, dessiner: {} } },
    },

    // Pas de chapitre : les quatre régions donnent déjà les douze rangs de savoir. Un rang de plus ne pourrait plus se placer.
    chapitres: [],
    quetes: [
      { id: "monter", genre: "principale", etapes: [{ id: "deux", si: ["balises.2"] }, { id: "quatre", si: ["balises.4"] }, { id: "aurel", si: ["scene.aurel"] }] },
      { id: "batir", genre: "principale", si: [["scene.aurel", "balises.4"]], etapes: [{ id: "mur", si: ["scene.mur"] }, { id: "feu", si: ["balise.sommet"] }, { id: "loin", si: ["scene.loin"] }] },
      { id: "rentrer", genre: "principale", si: ["scene.loin"], etapes: [{ id: "reveil", si: ["scene.troisjours"] }, { id: "page", si: ["scene.dernierepage"] }] },
      { id: "barreaux", genre: "secondaire", si: ["scene.presque"], etapes: [{ id: "echelle", si: ["ouvrage.echelle"] }] },
      { id: "sacpierres", genre: "secondaire", si: ["scene.besace"], etapes: [{ id: "restes", si: ["ouvrage.restes"] }] },
      { id: "sansnom", genre: "secondaire", si: ["scene.troisjours"], etapes: [{ id: "nommer", si: ["scene.nommer"] }] },
    ],

    capes: {
      // Venues des autres régions : la même condition, lue là-bas.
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
      suie: { couleur: "#2B2829", motif: "suie", si: ["obsidienne:scene.galerie"] },
      genet: { couleur: "#B79A2E", motif: "genet", si: ["obsidienne:balise.genets"] },
      cuivre: { couleur: "#8A5233", motif: "cuivre", si: ["obsidienne:ouvrage.accord"] },
      agneau: { couleur: "#4A4246", motif: "laine", si: ["obsidienne:scene.troupeau"] },
      obsidienne: { couleur: "#1C2024", motif: "eclats", si: ["obsidienne:balise.gueule"] },
      citron: { couleur: "#B59A2C", motif: "pepin", si: ["aurores:scene.hivers"] },
      flocon: { couleur: "#C3CCD6", motif: "flocon", si: ["aurores:ouvrage.chambres"] },
      velours: { couleur: "#5B2333", motif: "velours", si: ["aurores:ouvrage.bal"] },
      givre: { couleur: "#8DA9B5", motif: "givre", si: ["aurores:balise.chute"] },
      ombre: { couleur: "#2C2F45", motif: "ombre", si: ["aurores:balise.plaine"] },
      aurore: { couleur: "#2F6B57", motif: "aurore", si: ["aurores:balise.pente"] },
      // Celle de la fin.
      blanche: { couleur: "#D9D3C4", motif: "page", si: ["scene.dernierepage"] },
    },

    carte: {
      places: {},
      taille: [2048, 1366],
      cadres: {},
      // Une phrase de plus au lieu. Des replats, on voit ce qui s'est apaisé en bas ; au sommet, qui est resté s'asseoir.
      marques: {
        "vu-heron": { lieu: "matin", si: ["aube:ouvrage.barque"], lueurs: [[560, 1090, 6]] },
        "vu-metier": { lieu: "matin", si: ["aube:balise.atelier"], lueurs: [[590, 1110, 6]] },
        "vu-chemin": { lieu: "matin", si: ["aube:balise.montee"], lueurs: [[620, 1096, 6]] },
        "vu-barque": { lieu: "large", si: ["marees:balise.mouillage"], lueurs: [[330, 800, 6]] },
        "vu-nuee": { lieu: "large", si: ["marees:balise.tourelle"], lueurs: [[350, 776, 6]] },
        "vu-homard": { lieu: "large", si: ["marees:balise.jetee"], lueurs: [[370, 812, 6]] },
        "vu-belier": { lieu: "rouge", si: ["obsidienne:balise.bergerie"], lueurs: [[1650, 800, 6]] },
        "vu-marteau": { lieu: "rouge", si: ["obsidienne:balise.enclume"], lueurs: [[1676, 780, 6]] },
        "vu-braises": { lieu: "rouge", si: ["obsidienne:balise.combe"], lueurs: [[1690, 812, 4], [1698, 806, 4], [1706, 814, 4]] },
        "vu-cerf": { lieu: "froid", si: ["aurores:balise.chute"], lueurs: [[1500, 380, 6]] },
        "vu-cloche": { lieu: "froid", si: ["aurores:balise.clocher"], lueurs: [[1524, 366, 6]] },
        "vu-ombres": { lieu: "froid", si: ["aurores:balise.plaine"], lueurs: [[1546, 384, 6]] },
        "assis-firmin": { lieu: "sommet", si: ["scene.loin", "aube:epreuve.porte=reconnu"], lueurs: [[1000, 316, 5]] },
        "parti-firmin": { lieu: "sommet", si: ["scene.loin", "!aube:epreuve.porte=reconnu"], lueurs: [[1000, 316, 3]] },
        "assis-armande": { lieu: "sommet", si: ["scene.loin", "marees:epreuve.passe=reconnu"], lueurs: [[1016, 310, 5]] },
        "parti-armande": { lieu: "sommet", si: ["scene.loin", "!marees:epreuve.passe=reconnu"], lueurs: [[1016, 310, 3]] },
        "assis-basile": { lieu: "sommet", si: ["scene.loin", "obsidienne:epreuve.gueule=reconnu"], lueurs: [[1032, 310, 5]] },
        "parti-basile": { lieu: "sommet", si: ["scene.loin", "!obsidienne:epreuve.gueule=reconnu"], lueurs: [[1032, 310, 3]] },
        "assis-hermine": { lieu: "sommet", si: ["scene.loin", "aurores:epreuve.pente=reconnu"], lueurs: [[1048, 316, 5]] },
        "parti-hermine": { lieu: "sommet", si: ["scene.loin", "!aurores:epreuve.pente=reconnu"], lueurs: [[1048, 316, 3]] },
        "toit-charpente": { lieu: "planche", si: ["ouvrage.toit=charpente"], lueurs: [[1024, 296, 12]] },
        "toit-toile": { lieu: "planche", si: ["ouvrage.toit=toile"], lueurs: [[1024, 296, 14]] },
        "toit-lauzes": { lieu: "planche", si: ["ouvrage.toit=lauzes"], lueurs: [[1024, 296, 10]] },
        "restes-bancs": { lieu: "planche", si: ["ouvrage.restes=bancs"], lueurs: [[990, 330, 5], [1058, 330, 5]] },
        "restes-marches": { lieu: "toutdroit", si: ["ouvrage.restes=marches"], lueurs: [[960, 520, 5], [966, 500, 5], [972, 480, 5]] },
        "restes-rendre": { lieu: "descente", si: ["ouvrage.restes=rendre"], lueurs: [[1230, 560, 5]] },
        "nommer-ici": { lieu: "pied", si: ["scene.nommer=ici"], lueurs: [[1010, 1220, 10]] },
        "nommer-presque": { lieu: "pied", si: ["scene.nommer=presque"], lueurs: [[1010, 1220, 10]] },
        "nommer-soupe": { lieu: "pied", si: ["scene.nommer=soupe"], lueurs: [[1010, 1220, 10]] },
        "falaise-ici": { lieu: "toutdroit", si: ["scene.loin"], lueurs: [[950, 540, 6]] },
        "feu-marees": { lieu: "descente", si: ["marees:scene.foyer=couvrir"], lueurs: [[380, 900, 10]] },
        "feu-obsidienne": { lieu: "descente", si: ["obsidienne:scene.seul=couvrir"], lueurs: [[1640, 900, 10]] },
        "feu-aurores": { lieu: "descente", si: ["aurores:scene.cercleneige=laisser"], lueurs: [[1560, 460, 10]] },
      },
      lieux: {
        pied: [1010, 1230], matin: [610, 1020], large: [430, 720], rouge: [1590, 720], froid: [1430, 420], toutdroit: [950, 560], planche: [1190, 340], sommet: [1024, 320],
        descente: [1240, 580], seuil: [1330, 1180],
      },
      // batir.mjs écrit les deux lignes qui suivent.
      traces: {"pied~matin":[[1010,1230],[967,1191],[922,1155],[875,1123],[826,1095],[775,1071],[722,1050],[667,1033],[610,1020]],"matin~large":[[610,1020],[575,990],[543,958],[515,924],[491,887],[470,849],[453,808],[440,765],[430,720]],"large~rouge":[[430,720],[575,735],[720,746],[865,752],[1010,754],[1155,752],[1300,746],[1445,735],[1590,720]],"rouge~froid":[[1590,720],[1557,690],[1528,657],[1502,623],[1480,586],[1462,548],[1448,507],[1437,465],[1430,420]],"froid~planche":[[1430,420],[1404,397],[1377,378],[1349,363],[1320,351],[1289,343],[1257,338],[1224,337],[1190,340]],"planche~sommet":[[1190,340],[1168,346],[1147,350],[1126,351],[1105,350],[1084,346],[1064,340],[1044,331],[1024,320]],"pied~toutdroit":[[1010,1230],[988,1148],[970,1065],[956,982],[946,898],[941,814],[940,730],[943,645],[950,560]],"toutdroit~large":[[950,560],[881,566],[813,576],[746,590],[680,608],[616,630],[553,656],[491,686],[430,720]],"toutdroit~sommet":[[950,560],[972,534],[990,507],[1005,478],[1016,449],[1023,418],[1027,387],[1027,354],[1024,320]],"sommet~descente":[[1024,320],[1062,343],[1098,369],[1130,397],[1158,428],[1184,462],[1206,499],[1224,538],[1240,580]],"descente~seuil":[[1240,580],[1237,657],[1237,734],[1242,810],[1251,885],[1265,960],[1282,1034],[1304,1107],[1330,1180]]},
      eau: {},
    },
  };

  if (root.TitanAtlas) root.TitanAtlas.paquets.cime = PACK;
  root.TitanAtlasCime = PACK;
  if (typeof module !== "undefined") module.exports = PACK;
})(typeof window !== "undefined" ? window : globalThis);
