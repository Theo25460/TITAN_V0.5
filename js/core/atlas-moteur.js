/* L'Atlas des passeurs : le moteur de règles (mission N5, « PRODUCT EVOLUTION II », partie 3).
   Partagé sans changement par le site et l'application (mobile/scripts/sync-web-core.mjs). Pur : ni réseau, ni horloge, ni hasard.
   Le serveur fait autorité : supabase/migrations/20270105010100_atlas.sql applique les mêmes règles au même paquet de région, et
   tests/atlas-parite.test.mjs compare les deux coup par coup. Toute règle modifiée ici se modifie là-bas, dans la même demande.

   L'état d'un joueur tient dans un objet simple. Dans une région, tout ce qui est arrivé est un « fait » : « vu.pont », « chemin.hameau~pont »,
   « balise.hameau », « ouvrage.pont » = « pierre », « epreuve.porte » = « reconnu », « scene.halte » = « lire ». Une condition est une liste de
   jetons tous vrais ; un jeton qui est lui-même une liste est vrai dès qu'un des siens l'est ; « ! » inverse. « aube:ouvrage.pont=pierre » lit
   une autre région que celle du paquet. La clé d'une région est son nom, ou « aube#2 » pour une seconde lecture, à côté de la première. */
(function (root) {
  "use strict";

  const VERSION = 1;
  /** L'Élan d'une semaine civile, jour actif après jour actif. Au-delà du cinquième, rien : bouger tous les jours n'apporte rien de plus. */
  const SEMAINE = Object.freeze([6, 4, 2, 1, 1]);
  /** Une séance ajoutée après coup compte si elle date de trente jours au plus. Avant l'ouverture de l'Atlas, trente jours comptent aussi. */
  const RETARD_JOURS = 30;
  /** Ce que donnent, au plus, toutes les séances d'avant l'ouverture, importées après comprises : une semaine pleine. */
  const ACCUEIL = 14;
  /** Au-delà, une semaine n'est plus relue : ce qui y a été gagné reste. */
  const RELECTURE_JOURS = 120;
  const ACTIF_MINUTES = 10;
  const SAVOIRS = Object.freeze(["reperage", "traversee", "ouvrage", "parole"]);
  const RANG_MAX = 3;
  const AIDES = Object.freeze(["aucune", "baton", "bequilles", "fauteuil", "lame"]);
  const VERBES = Object.freeze(["voyager", "allumer", "construire", "parler", "tenter", "equiper"]);
  const GESTES = Object.freeze(["avancer", "tenir", "souffler", "outil"]);
  const NOM_MAX = 24;
  /** F24 : le village arrangé par la personne, gardé avec l'Atlas. Les mêmes places et les mêmes décors que js/core/hameau.js. */
  const HAMEAU = Object.freeze({ places: Object.freeze(["source", "seuil", "chemin", "rive"]), decors: Object.freeze(["banc", "cairn", "fleurs", "lanterne", "charrette", "ruche"]) });

  const copie = (v) => JSON.parse(JSON.stringify(v));
  const a = (o, cle) => !!o && Object.prototype.hasOwnProperty.call(o, cle);
  const paquets = {};
  function refus(code, detail) {
    const e = new Error(code);
    e.code = code;
    if (detail) Object.assign(e, detail);
    return e;
  }

  /* ------------------------------------------------------------------ l'état */
  function nouvelleRegion(pack) {
    return { version: pack.version, lieu: pack.depart, chapitres: 0, faits: { [`vu.${pack.depart}`]: 1 } };
  }
  function nouveau(pack) {
    return {
      v: VERSION, elan: 0, region: pack.id,
      perso: { cape: pack.capeDepart, aide: "aucune", nom: "" },
      savoirs: { reperage: 0, traversee: 0, ouvrage: 0, parole: 0 },
      objets: [...pack.objetsDepart], outil: null, talisman: null, compagnon: null,
      regions: { [pack.id]: nouvelleRegion(pack) },
    };
  }
  const nomRegion = (cle) => String(cle).split("#")[0];
  /** La clé de la partie en cours dans cette région : « aube », ou « aube#2 » pendant une seconde lecture. */
  const lecture = (pack, s) => (nomRegion(s.region) === pack.id ? s.region : pack.id);
  const ici = (pack, s) => s.regions[lecture(pack, s)];
  const faits = (pack, s) => ici(pack, s)?.faits || {};
  const compter = (f) => Object.keys(f).filter((k) => k.startsWith("balise.")).length;
  const balises = (pack, s) => compter(faits(pack, s));
  /** Un jeton : { f, cle, famille, nom, rang, valeur }, où « f » est la liste des faits de la région qu'il lit. */
  function decouper(pack, s, jeton) {
    const [tout, valeur] = jeton.split("="), i = tout.indexOf(":"), cle = tout.slice(i + 1), [famille, nom, rang] = cle.split(".");
    return { f: i < 0 ? faits(pack, s) : s.regions[tout.slice(0, i)]?.faits || {}, cle, famille, nom, rang, valeur };
  }

  /* ------------------------------------------------------------------ les conditions */
  function vrai(pack, s, jeton) {
    if (Array.isArray(jeton)) return jeton.some((j) => vrai(pack, s, j));
    if (jeton[0] === "!") return !vrai(pack, s, jeton.slice(1));
    const { f, cle, famille, nom, rang, valeur } = decouper(pack, s, jeton);
    if (famille === "balises") return compter(f) >= Number(nom);
    if (famille === "savoir") return (s.savoirs[nom] || 0) >= Number(rang);
    if (famille === "objet") return s.objets.includes(nom);
    if (famille === "talisman") return s.talisman === nom;
    return a(f, cle) && (valeur === undefined || String(f[cle]) === valeur);
  }
  const si = (pack, s, liste) => (liste || []).every((j) => vrai(pack, s, j));
  const manques = (pack, s, liste) => (liste || []).filter((j) => !vrai(pack, s, j));

  /** Pourquoi c'est fermé : la clé du texte (atlas.ferme.…) et, pour les balises, combien il en manque. */
  function motif(pack, s, jeton) {
    const { f, famille, nom } = decouper(pack, s, (Array.isArray(jeton) ? jeton[0] : jeton).replace("!", ""));
    if (famille === "balises") return { cle: "balises", n: Math.max(1, Number(nom) - compter(f)) };
    return { cle: famille === "epreuve" ? "epreuve" : nom };
  }

  /* ------------------------------------------------------------------ les épreuves : un duel de lecture, sans hasard ni donnée sportive */
  const epreuveDebut = (ep, outil) => ({ tour: 0, pas: 0, confiance: 0, souffle: ep.depart, outil: outil || null, reste: outil ? 1 : 0 });
  const annonce = (ep, tour) => ep.suite[tour % ep.suite.length];
  function permis(ep, e, geste) {
    if (geste === "avancer") return e.souffle >= 2;
    if (geste === "tenir") return e.souffle >= 1;
    if (geste === "souffler") return true;
    return geste === "outil" && e.reste > 0;
  }
  function epreuveTour(ep, e, geste) {
    if (!permis(ep, e, geste)) throw refus("ATLAS_EPREUVE");
    const g = annonce(ep, e.tour), n = { ...e, tour: e.tour + 1 };
    if (geste === "avancer") {
      n.souffle -= 2;
      n.pas += g === "calme" ? 3 : g === "regard" ? 0 : 1;
      if (g === "regard") n.confiance = Math.max(0, n.confiance - 1);
      if (g === "ronces") n.souffle = Math.max(0, n.souffle - 1);
    } else if (geste === "tenir") {
      n.souffle -= 1;
      if (g === "regard") n.confiance += 1;
      if (g === "rafale") n.pas += 1;
    } else if (geste === "souffler") {
      n.souffle = Math.min(ep.souffle, n.souffle + 3);
      if (g === "rafale") n.pas = Math.max(0, n.pas - 2);
      if (g === "regard") n.souffle = Math.max(0, n.souffle - 1);
    } else {
      n.reste -= 1;
      if (e.outil === "corde") n.pas += 3;
      if (e.outil === "gourde") n.souffle = ep.souffle;
      if (e.outil === "cloche") n.confiance += 1;
    }
    return n;
  }
  /** « franchi » : tous les pas ; « reconnu » : assez de confiance, et assez approché (« appui », en pas) ; « rate » : plus de tours ; null : l'épreuve
      continue. Sans « appui », rester immobile et tenir sous le regard gagnait partout : tests/atlas-moteur.test.mjs, les 81 réactions fixes. */
  function issue(ep, e) {
    if (e.pas >= ep.pas) return "franchi";
    if (e.confiance >= ep.confiance && e.pas >= ep.appui) return "reconnu";
    return e.tour >= ep.tours ? "rate" : null;
  }
  /** Rejoue une suite de gestes : la victoire doit arriver au dernier geste, ni avant, ni jamais. */
  function rejouer(ep, gestes, outil) {
    if (!Array.isArray(gestes) || !gestes.length || gestes.length > ep.tours) throw refus("ATLAS_EPREUVE");
    let e = epreuveDebut(ep, outil), fin = null;
    for (const g of gestes) {
      if (fin) throw refus("ATLAS_EPREUVE");
      e = epreuveTour(ep, e, g);
      fin = issue(ep, e);
    }
    if (fin !== "franchi" && fin !== "reconnu") throw refus("ATLAS_EPREUVE");
    return fin;
  }

  /* ------------------------------------------------------------------ les savoirs et les chapitres */
  const chapitresFinis = (pack, s) => pack.chapitres.filter((c) => si(pack, s, c.si)).length;
  const rangsPlaces = (s) => SAVOIRS.reduce((t, k) => t + (s.savoirs[k] || 0), 0);
  /** Un chapitre donne un rang une seule fois, quelle que soit la lecture. */
  function rangsGagnes(s) {
    const m = {};
    for (const [cle, r] of Object.entries(s.regions)) m[nomRegion(cle)] = Math.max(m[nomRegion(cle)] || 0, r.chapitres || 0);
    return Object.values(m).reduce((t, n) => t + n, 0);
  }
  const rangsLibres = (s) => Math.max(0, rangsGagnes(s) - rangsPlaces(s));

  /* ------------------------------------------------------------------ une action, l'un des six verbes */
  const autre = (chemin, lieu) => (chemin.a === lieu ? chemin.b : chemin.a);
  const cheminDe = (pack, f, id) => (a(pack.chemins, id) ? pack.chemins[id] : id && f.raccourci === id ? { a: id.split("~")[0], b: id.split("~")[1], cout: 0 } : null);
  /** N6 : un ouvrage repris de l'ancienne Aventure est posé « à l'ancienne ». S'il a plusieurs manières, la personne choisit la sienne une fois, sans payer. */
  const offert = (pack, f, id) => Boolean(pack.ouvrages[id]?.choix) && f[`ouvrage.${id}`] === "ancien";
  const relie = (pack, x, y) => a(pack.chemins, `${x}~${y}`) || a(pack.chemins, `${y}~${x}`);

  /** Applique une action. Rend { etat, cout, evenements } sans toucher à l'état reçu ; lève ATLAS_… quand l'action est impossible. */
  function agir(pack, etat, action) {
    if (!action || !VERBES.includes(action.v)) throw refus("ATLAS_INCONNU");
    if (!etat?.regions || !ici(pack, etat)) throw refus("ATLAS_INCONNU");
    const s = copie(etat), r = ici(pack, s), f = r.faits, lieu = pack.lieux[r.lieu], evenements = [];
    let cout = 0;
    const exiger = (ok, code) => { if (!ok) throw refus(code); };
    const payer = (n) => {
      if (s.elan < n) throw refus("ATLAS_ELAN", { manque: n - s.elan });
      s.elan -= n;
      cout = n;
    };
    const donner = (liste) => {
      for (const id of liste || []) {
        if (s.objets.includes(id)) continue;
        s.objets.push(id);
        const genre = pack.objets[id].genre;
        if (genre !== "trouvaille" && !s[genre]) s[genre] = id;
        evenements.push({ t: "objet", id });
      }
    };

    if (action.v === "voyager") {
      let vers;
      if (action.vers !== undefined) {
        exiger(a(pack.lieux, action.vers) && action.vers !== r.lieu, "ATLAS_INCONNU");
        exiger(vrai(pack, s, "savoir.traversee.1") && a(f, `balise.${action.vers}`), "ATLAS_FERME");
        vers = action.vers;
      } else {
        const c = cheminDe(pack, f, action.chemin);
        exiger(c && (c.a === r.lieu || c.b === r.lieu), "ATLAS_INCONNU");
        exiger(si(pack, s, c.si), "ATLAS_FERME");
        payer(a(f, `chemin.${action.chemin}`) ? 0 : c.cout);
        f[`chemin.${action.chemin}`] = 1;
        vers = autre(c, r.lieu);
      }
      const premier = !a(f, `vu.${vers}`);
      f[`vu.${vers}`] = 1;
      r.lieu = vers;
      evenements.push({ t: "arrivee", lieu: vers, premier });
    } else if (action.v === "allumer") {
      exiger(lieu.balise, "ATLAS_INCONNU");
      exiger(!a(f, `balise.${r.lieu}`), "ATLAS_DEJA");
      exiger(si(pack, s, lieu.balise), "ATLAS_FERME");
      payer(pack.couts.balise);
      f[`balise.${r.lieu}`] = 1;
      evenements.push({ t: "balise", lieu: r.lieu, n: balises(pack, s) });
    } else if (action.v === "construire" && action.raccourci !== undefined) {
      const vers = action.raccourci;
      exiger(a(pack.lieux, vers) && vers !== r.lieu, "ATLAS_INCONNU");
      exiger(!a(f, "raccourci"), "ATLAS_DEJA");
      exiger(vrai(pack, s, "savoir.traversee.2") && a(f, `vu.${vers}`) && !relie(pack, vers, r.lieu), "ATLAS_FERME");
      payer(pack.couts.raccourci);
      const id = r.lieu < vers ? `${r.lieu}~${vers}` : `${vers}~${r.lieu}`;
      f.raccourci = id;
      f[`chemin.${id}`] = 1;
      evenements.push({ t: "raccourci", id });
    } else if (action.v === "construire" && action.libre !== undefined) {
      exiger(pack.libres.includes(action.libre), "ATLAS_INCONNU");
      exiger(!a(f, `libre.${r.lieu}`), "ATLAS_DEJA");
      exiger(vrai(pack, s, "savoir.ouvrage.3"), "ATLAS_FERME");
      payer(pack.couts.libre);
      f[`libre.${r.lieu}`] = action.libre;
      evenements.push({ t: "libre", id: action.libre, lieu: r.lieu });
    } else if (action.v === "construire" && action.serment !== undefined) {
      const cle = `serment.${r.lieu}`;
      if (action.serment === "") {
        exiger(a(f, cle), "ATLAS_INCONNU");
        delete f[cle];
      } else {
        exiger(typeof action.serment === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(action.serment), "ATLAS_INCONNU");
        exiger(!a(f, cle), "ATLAS_DEJA");
        f[cle] = action.serment;
      }
      evenements.push({ t: "serment", lieu: r.lieu, efface: action.serment === "" });
    } else if (action.v === "construire") {
      const o = a(pack.ouvrages, action.ouvrage) ? pack.ouvrages[action.ouvrage] : null, cle = `ouvrage.${action.ouvrage}`;
      exiger(o && o.lieu === r.lieu, "ATLAS_INCONNU");
      const fait = a(f, cle), choix = o.choix ? action.choix : undefined, offre = offert(pack, f, action.ouvrage);
      if (fait) {
        exiger(offre || (o.choix && !a(f, "refait") && String(f[cle]) !== choix && vrai(pack, s, "savoir.ouvrage.2")), "ATLAS_DEJA");
      }
      exiger(si(pack, s, o.si), "ATLAS_FERME");
      if (o.choix) {
        exiger(a(o.choix, choix), "ATLAS_CHOIX");
        exiger(si(pack, s, o.choix[choix].si), "ATLAS_CHOIX");
      } else exiger(action.choix === undefined, "ATLAS_CHOIX");
      payer(offre ? 0 : fait ? pack.couts.refaire : o.cout);
      if (fait && !offre) f.refait = action.ouvrage;
      f[cle] = o.choix ? choix : 1;
      evenements.push({ t: "ouvrage", id: action.ouvrage, choix, refait: fait && !offre });
      if (o.choix) donner(o.choix[choix].donne);
      donner(o.donne);
    } else if (action.v === "parler") {
      const sc = a(pack.scenes, action.scene) ? pack.scenes[action.scene] : null;
      exiger(sc && sc.lieu === r.lieu, "ATLAS_INCONNU");
      exiger(!a(f, `scene.${action.scene}`), "ATLAS_DEJA");
      exiger(si(pack, s, sc.si), "ATLAS_FERME");
      const rep = a(sc.reponses, action.choix) ? sc.reponses[action.choix] : null;
      exiger(rep && !rep.construire && !rep.attendre && si(pack, s, rep.si), "ATLAS_CHOIX");
      payer(rep.cout || 0);
      f[`scene.${action.scene}`] = action.choix;
      evenements.push({ t: "scene", id: action.scene, choix: action.choix });
      donner(sc.donne);
      donner(rep.donne);
    } else if (action.v === "tenter") {
      exiger(lieu.epreuve, "ATLAS_INCONNU");
      exiger(!a(f, `epreuve.${r.lieu}`), "ATLAS_DEJA");
      const ep = pack.epreuves[lieu.epreuve], fin = rejouer(ep, action.gestes, s.outil);
      payer(ep.gardien ? pack.couts.gardien : pack.couts.epreuve);
      f[`epreuve.${r.lieu}`] = fin;
      evenements.push({ t: "epreuve", lieu: r.lieu, issue: fin });
      donner(ep.donne);
    } else {
      equiper(pack, s, action, evenements);
    }

    const finis = chapitresFinis(pack, s);
    if (finis > r.chapitres) {
      r.chapitres = finis;
      evenements.push({ t: "chapitre", n: finis });
    }
    return { etat: s, cout, evenements, note: noter(evenements) };
  }

  /** Ce que la chronique retient d'une action ; null pour un aller-retour ou un changement de tenue. */
  function noter(evenements) {
    for (const e of evenements) {
      if (e.t === "arrivee") return e.premier ? { t: "vu", lieu: e.lieu } : null;
      if (e.t === "balise") return { t: "balise", lieu: e.lieu };
      if (e.t === "ouvrage") return { t: "ouvrage", id: e.id, ...(e.choix ? { choix: e.choix } : {}) };
      if (e.t === "scene") return { t: "scene", id: e.id, choix: e.choix };
      if (e.t === "epreuve") return { t: "epreuve", lieu: e.lieu, issue: e.issue };
      if (e.t === "libre") return { t: "libre", id: e.id, lieu: e.lieu };
      if (e.t === "raccourci") return { t: "raccourci", id: e.id };
      if (e.t === "serment") return e.efface ? null : { t: "serment", lieu: e.lieu };
      if (e.t === "equipe") return e.champ === "savoir" ? { t: "savoir", id: e.valeur } : null;
    }
    return null;
  }

  function equiper(pack, s, action, evenements) {
    if (action.hameau !== undefined) {
      const h = action.hameau, objet = (o) => Boolean(o) && typeof o === "object" && !Array.isArray(o);
      if (!objet(h) || typeof h.nom !== "string" || h.nom !== nomPropre(h.nom) || !objet(h.decors) || Object.keys(h).some((k) => k !== "nom" && k !== "decors")
        || Object.entries(h.decors).some(([place, decor]) => !HAMEAU.places.includes(place) || !HAMEAU.decors.includes(decor))) throw refus("ATLAS_INCONNU");
      s.hameau = copie(h);
      evenements.push({ t: "equipe", champ: "hameau" });
      return;
    }
    const champ = ["outil", "talisman", "compagnon", "cape", "aide", "nom", "savoir"].find((k) => action[k] !== undefined), v = action[champ];
    if (!champ || typeof v !== "string") throw refus("ATLAS_INCONNU");
    if (champ === "outil" || champ === "talisman" || champ === "compagnon") {
      if (v !== "" && (!s.objets.includes(v) || pack.objets[v]?.genre !== champ)) throw refus("ATLAS_OBJET");
      s[champ] = v || null;
    } else if (champ === "cape") {
      if (!a(pack.capes, v)) throw refus("ATLAS_INCONNU");
      if (!si(pack, s, pack.capes[v].si)) throw refus("ATLAS_OBJET");
      s.perso.cape = v;
    } else if (champ === "aide") {
      if (!AIDES.includes(v)) throw refus("ATLAS_INCONNU");
      s.perso.aide = v;
    } else if (champ === "nom") {
      if (v !== nomPropre(v)) throw refus("ATLAS_INCONNU");
      s.perso.nom = v;
    } else {
      if (!SAVOIRS.includes(v)) throw refus("ATLAS_INCONNU");
      if (s.savoirs[v] >= RANG_MAX) throw refus("ATLAS_DEJA");
      if (!rangsLibres(s)) throw refus("ATLAS_FERME");
      s.savoirs[v] += 1;
    }
    evenements.push({ t: "equipe", champ, valeur: v });
  }
  /** Un nom facultatif, sur une ligne : lettres, chiffres, espace, tiret, apostrophe et point. */
  function nomPropre(v) {
    return Array.from(String(v ?? "").replace(/[^\p{L}\p{M}\p{N} '’.-]/gu, "").replace(/ +/g, " ").trim()).slice(0, NOM_MAX).join("").trim();
  }

  /* ------------------------------------------------------------------ ce que l'écran a besoin de savoir */
  /** Un chemin caché se voit avec le bon savoir, la lanterne, ou une fois ses deux bouts connus. */
  const visible = (pack, s, c) => !c.cache || si(pack, s, [c.cache]) || (vrai(pack, s, `vu.${c.a}`) && vrai(pack, s, `vu.${c.b}`));
  function sorties(pack, s, depuis) {
    const lieu = depuis || ici(pack, s).lieu, f = faits(pack, s), out = [];
    const ids = Object.keys(pack.chemins);
    if (f.raccourci) ids.push(f.raccourci);
    for (const id of ids) {
      const c = cheminDe(pack, f, id);
      if ((c.a !== lieu && c.b !== lieu) || !visible(pack, s, c)) continue;
      const ouvert = a(f, `chemin.${id}`), raisons = manques(pack, s, c.si);
      out.push({ id, vers: autre(c, lieu), cout: ouvert ? 0 : c.cout, ouvert, ok: !raisons.length, raisons });
    }
    return out;
  }
  /** Les balises que l'on peut rejoindre d'un geste. */
  const relais = (pack, s) => (vrai(pack, s, "savoir.traversee.1") ? Object.keys(pack.lieux).filter((l) => l !== ici(pack, s).lieu && a(faits(pack, s), `balise.${l}`)) : []);
  /** Tout ce que l'on peut faire là où l'on est. */
  function gestes(pack, s) {
    const r = ici(pack, s), f = r.faits, lieu = pack.lieux[r.lieu], out = { balise: null, epreuve: null, ouvrages: [], scenes: [], libre: null, raccourcis: [] };
    if (lieu.balise) {
      const allumee = a(f, `balise.${r.lieu}`), raisons = manques(pack, s, lieu.balise);
      out.balise = { allumee, cout: pack.couts.balise, ok: !allumee && !raisons.length, raisons };
    }
    if (lieu.epreuve) {
      const ep = pack.epreuves[lieu.epreuve];
      out.epreuve = { id: lieu.epreuve, cout: ep.gardien ? pack.couts.gardien : pack.couts.epreuve, issue: f[`epreuve.${r.lieu}`] || null };
    }
    for (const [id, o] of Object.entries(pack.ouvrages)) {
      if (o.lieu !== r.lieu) continue;
      const fait = a(f, `ouvrage.${id}`), raisons = manques(pack, s, o.si);
      const choix = o.choix ? Object.keys(o.choix).filter((k) => si(pack, s, o.choix[k].si) && String(f[`ouvrage.${id}`]) !== k) : null;
      const offre = offert(pack, f, id), refaire = offre || (fait && !!o.choix && !a(f, "refait") && vrai(pack, s, "savoir.ouvrage.2"));
      out.ouvrages.push({ id, fait: fait ? f[`ouvrage.${id}`] : null, cout: offre ? 0 : fait ? pack.couts.refaire : o.cout, choix, refaire, offert: offre, ok: (!fait || refaire) && !raisons.length, raisons });
    }
    out.scenes = scenesDe(pack, s, r.lieu);
    if (vrai(pack, s, "savoir.ouvrage.3")) out.libre = { fait: f[`libre.${r.lieu}`] || null, cout: pack.couts.libre, choix: pack.libres };
    if (vrai(pack, s, "savoir.traversee.2") && !f.raccourci) out.raccourcis = Object.keys(pack.lieux).filter((l) => l !== r.lieu && a(f, `vu.${l}`) && !relie(pack, l, r.lieu));
    return out;
  }
  /** La scène où un ouvrage « à l'ancienne » attend sa manière reste ouverte, même si son chantier est fini. */
  const enSuspens = (pack, s, id) => Object.values(pack.scenes[id].reponses).some((r) => r.construire && offert(pack, faits(pack, s), r.construire[0]));
  const scenesDe = (pack, s, lieu) => Object.keys(pack.scenes).filter((id) => pack.scenes[id].lieu === lieu && !vrai(pack, s, `scene.${id}`) && (si(pack, s, pack.scenes[id].si) || enSuspens(pack, s, id)));
  /** Les réponses d'une scène, avec leur prix. Une réponse réservée à un savoir n'apparaît qu'avec lui. */
  function reponses(pack, s, scene) {
    const sc = pack.scenes[scene];
    return Object.entries(sc.reponses).filter(([, r]) => si(pack, s, r.si) && (!r.construire || si(pack, s, pack.ouvrages[r.construire[0]].choix?.[r.construire[1]]?.si)))
      .map(([id, r]) => ({ id, cout: r.construire ? (offert(pack, faits(pack, s), r.construire[0]) ? 0 : pack.ouvrages[r.construire[0]].cout) : r.cout || 0, construire: r.construire || null, attendre: !!r.attendre }));
  }
  /** « inconnu », « explore » (en couleurs, en ruine) ou « releve » (refait, éclairé). */
  function etatDuLieu(pack, s, lieu) {
    if (!vrai(pack, s, `vu.${lieu}`)) return "inconnu";
    return si(pack, s, pack.lieux[lieu].releve) ? "releve" : "explore";
  }
  function quetes(pack, s) {
    return pack.quetes.filter((q) => si(pack, s, q.si)).map((q) => {
      const etapes = q.etapes.map((e) => ({ id: e.id, fait: si(pack, s, e.si) }));
      return { id: q.id, genre: q.genre, etapes, faite: etapes.every((e) => e.fait) };
    });
  }
  /** Le chapitre en cours, ou null une fois la région terminée. */
  const chapitreEnCours = (pack, s) => pack.chapitres.find((c) => !si(pack, s, c.si)) || null;
  const capes = (pack, s) => Object.keys(pack.capes).map((id) => ({ id, ...pack.capes[id], ouverte: si(pack, s, pack.capes[id].si) }));
  /** Tout ce que coûte une région, pour y faire tout ce qui s'y fait. */
  function totaux(pack) {
    const somme = (l, f) => l.reduce((t, x) => t + f(x), 0), L = Object.values(pack.lieux);
    const chemins = somme(Object.values(pack.chemins), (c) => c.cout), bal = L.filter((l) => l.balise).length * pack.couts.balise;
    const ouvrages = somme(Object.values(pack.ouvrages), (o) => o.cout);
    const epreuves = somme(L.filter((l) => l.epreuve), (l) => (pack.epreuves[l.epreuve].gardien ? pack.couts.gardien : pack.couts.epreuve));
    const recits = somme(Object.values(pack.scenes), (sc) => Math.max(0, ...Object.values(sc.reponses).map((x) => x.cout || 0)));
    return { lieux: L.length, chemins: Object.keys(pack.chemins).length, balises: L.filter((l) => l.balise).length, detail: { chemins, balises: bal, ouvrages, epreuves, recits }, total: chemins + bal + ouvrages + epreuves + recits };
  }

  /* ------------------------------------------------------------------ l'Élan : des jours actifs, jamais une durée, un sport ou une intensité */
  const jourNombre = (cle) => Math.floor(Date.parse(`${cle}T00:00:00Z`) / 864e5);
  const jourCle = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
  /** Le lundi de la semaine civile d'un jour « AAAA-MM-JJ ». */
  const lundi = (cle) => { const n = jourNombre(cle); return jourCle(n - ((((n + 3) % 7) + 7) % 7)); };
  const elanDe = (jours) => SEMAINE.slice(0, Math.max(0, jours)).reduce((t, x) => t + x, 0);
  /** Ce que rapporte le n-ième jour actif d'une semaine (1 pour le premier). */
  const elanDuJour = (n) => SEMAINE[n - 1] || 0;

  function parJour(seances) {
    const m = new Map();
    for (const x of seances) m.set(x.jour, (m.get(x.jour) || 0) + (Number(x.minutes) || 0));
    for (const [j, v] of m) m.set(j, Math.round(v * 10) / 10);
    return m;
  }
  /** Les jours actifs qui comptent, rangés par semaine. Une séance : { jour, minutes, cree } ; « cree » est le moment où elle a été ajoutée.
      « ouvert » : le jour où la personne a ouvert l'Atlas. Les trente jours d'avant comptent, et une séance ajoutée avec trente jours de retard au plus. */
  function semaines(seances, { ouvert, aujourdhui }) {
    const bas = jourCle(jourNombre(aujourdhui) - RELECTURE_JOURS), out = {};
    const bonnes = seances.filter((x) => x.jour && x.jour <= aujourdhui && lundi(x.jour) >= lundi(bas) && jourNombre(x.jour) >= jourNombre(ouvert) - RETARD_JOURS
      && jourNombre(x.jour) >= jourNombre(String(x.cree || x.jour).slice(0, 10)) - RETARD_JOURS);
    for (const [jour, minutes] of parJour(bonnes)) if (minutes >= ACTIF_MINUTES) (out[lundi(jour)] ||= []).push(jour);
    for (const k of Object.keys(out)) out[k].sort();
    return out;
  }
  /** La ligne du livre où s'écrit l'accueil : le lundi de la première des trente journées d'avant l'ouverture. Aucune semaine d'après ne la prend. */
  const semaineAccueil = (ouvert) => lundi(jourCle(jourNombre(ouvert) - RETARD_JOURS));
  /** Ce que vaut chaque ligne du livre : { lundi: Élan }. Les jours d'avant l'ouverture vont ensemble dans la ligne de l'accueil, ACCUEIL au plus ;
      ceux d'après comptent en entier, à leur rang dans la semaine. */
  function cibles(actifs, ouvert) {
    const out = {};
    let accueil = 0;
    for (const [semaine, jours] of Object.entries(actifs)) {
      const avant = elanDe(jours.filter((j) => j < ouvert).length), apres = elanDe(jours.length) - avant;
      accueil += avant;
      if (apres) out[semaine] = apres;
    }
    if (accueil) out[semaineAccueil(ouvert)] = Math.min(ACCUEIL, accueil);
    return out;
  }
  /** Met le livre d'Élan d'accord avec ces valeurs. « livre » : { lundi: Élan gardé }. Une semaine qui gagne un jour donne la différence. Une séance
      archivée ou signalée reprend ce qui n'est pas dépensé, jamais plus : aucune dette, et ce qui est construit reste. */
  function solder(livre, valeurs, solde, aujourdhui) {
    const bas = lundi(jourCle(jourNombre(aujourdhui) - RELECTURE_JOURS)), neuf = { ...livre }, mouvements = [];
    let elan = solde;
    for (const semaine of [...new Set([...Object.keys(livre), ...Object.keys(valeurs)])].sort()) {
      if (semaine < bas) continue;
      const avant = livre[semaine] || 0, cible = valeurs[semaine] || 0, delta = cible >= avant ? cible - avant : -Math.min(elan, avant - cible);
      if (!delta) continue;
      elan += delta;
      neuf[semaine] = avant + delta;
      mouvements.push({ semaine, n: delta });
    }
    return { livre: neuf, elan, mouvements };
  }

  const api = {
    VERSION, SEMAINE, ACCUEIL, RETARD_JOURS, RELECTURE_JOURS, ACTIF_MINUTES, SAVOIRS, RANG_MAX, AIDES, VERBES, GESTES, NOM_MAX, HAMEAU,
    paquets, nouveau, nomRegion, ici, agir, vrai, si, manques, motif, balises, faits,
    epreuveDebut, epreuveTour, annonce, permis, issue, rejouer,
    sorties, relais, gestes, scenesDe, reponses, etatDuLieu, quetes, chapitreEnCours, chapitresFinis, capes, rangsLibres, nomPropre, totaux,
    lundi, elanDe, elanDuJour, semaineAccueil, semaines, cibles, solder,
  };
  root.TitanAtlas = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
