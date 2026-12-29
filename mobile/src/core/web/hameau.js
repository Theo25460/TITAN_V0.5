/* TITAN · Le hameau qui prend vie (F24). Le village passe de la ruine à la fête en dix états, selon les jours actifs et les ouvrages bâtis dans
   l'Atlas ; sans l'Atlas, les jours actifs suffisent. Des habitants s'y installent, la lumière suit l'heure et la saison du téléphone, et après
   chaque séance une chose bouge. Rien ne se dégrade : une absence ne coûte rien, et l'écran garde la petite mémoire que rend retenir().
   Les jours actifs sont ceux du reste de TITAN (TitanProgress.activeDays), la même règle que le personnage de F23.
   Pur : ni page, ni réseau, ni hasard. Copie exacte dans l'application (mobile/scripts/sync-web-core.mjs). */
(function (root) {
  "use strict";
  const P = () => root.TitanProgress;
  const T = () => root.TitanTraining;

  /** Un ouvrage de l'Atlas vaut autant que cinq jours actifs. */
  const POIDS_OUVRAGE = 5;
  const OUVRAGES = ["puits", "salle", "forge", "pont", "refuge", "barque", "tour", "roue", "archive"];
  /** Les dix états, et les points qui les ouvrent. Un seuil déjà en ligne ne monte pas. */
  const STADES = [
    ["ruine", 0], ["toit", 2], ["puits", 6], ["atelier", 12], ["jardin", 20], ["ponton", 32], ["four", 48], ["maison", 70], ["tour", 100], ["fete", 140],
  ].map(([id, points]) => ({ id: String(id), points: Number(points) }));

  /** Les dix habitants. « stade » : l'état à partir duquel il y a de la place pour eux. « famille » : le sport qui les fait venir ; « fait » : ce que
      l'on a accompli dans l'Atlas. Sans ce lien, ils viennent quand même, plus tard : à « tard » points. L'ordre des arrivées dépend donc de chacun. */
  const HABITANTS = [
    { id: "odile", stade: 2, tard: 10, famille: "endurance" },
    { id: "tomaz", stade: 3, tard: 26, famille: "force" },
    { id: "perrine", stade: 3, tard: 38, famille: "mobilite" },
    { id: "ilde", stade: 4, tard: 54, famille: "technique" },
    { id: "sacha", stade: 4, tard: 66, famille: "jeu" },
    { id: "joren", stade: 3, tard: 80, fait: "ouvrage.puits" },
    { id: "marthe", stade: 5, tard: 94, fait: "epreuve.guet" },
    { id: "gil", stade: 6, tard: 108, fait: "ouvrage.barque" },
    { id: "lison", stade: 7, tard: 122, fait: "ouvrage.salle" },
    { id: "anselme", stade: 7, tard: 136, fait: "ouvrage.archive" },
  ];

  /** Ce qui bouge après une séance, quand ni l'état ni les habitants n'ont changé. « stade » : à partir de quel état la chose existe ; x et y : où elle
      se voit dans l'image, en pour cent. */
  const GESTES = [["oiseaux", 1, 20, 83], ["braise", 1, 43, 69], ["fenetre", 2, 34, 63], ["fumee", 2, 29, 40], ["seau", 3, 54, 66], ["copeaux", 4, 71, 65],
    ["panier", 5, 82, 77], ["barque", 6, 20, 46], ["pain", 7, 45, 53], ["linge", 8, 58, 47], ["feu", 9, 51, 33], ["lanternes", 10, 50, 55]]
    .map(([id, stade, x, y]) => ({ id: String(id), stade: Number(stade), x: Number(x), y: Number(y) }));

  /** Les places où l'on pose un décor, et les décors que chaque état ajoute au choix. */
  const PLACES = [["source", 60, 71], ["seuil", 38, 76], ["chemin", 58, 85], ["rive", 82, 86]].map(([id, x, y]) => ({ id: String(id), x: Number(x), y: Number(y) }));
  const DECORS = [["banc", 1], ["cairn", 1], ["fleurs", 2], ["lanterne", 3], ["charrette", 4], ["ruche", 5]].map(([id, stade]) => ({ id: String(id), stade: Number(stade) }));

  const NOM_MAX = 24;
  const SAISONS = ["hiver", "printemps", "ete", "automne"], MOMENTS = ["matin", "jour", "soir", "nuit"];
  /** L'heure où commencent le matin, le jour, le soir et la nuit, dans chaque saison. */
  const HEURES = { hiver: [8, 10, 16, 18], printemps: [7, 10, 18, 21], ete: [6, 9, 19, 22], automne: [7, 10, 17, 20] };
  /** À partir de ce nombre de jours sans séance, les habitants accueillent. Sans reproche : le nombre n'est jamais dit. */
  const RETOUR_JOURS = 14;

  const objet = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const idDe = (l) => l?.client_event_id || l?.details?.client_event_id || l?.id;
  const comptees = (logs, { visiteur = false, now = new Date() } = {}) => P().activeLogs(logs, now).filter((l) => visiteur || !l.syncStatus || l.syncStatus === "confirmed");
  const rangDe = (points) => STADES.filter((s) => s.points <= points).length;
  /** Tout ce qui est arrivé dans la vallée de l'Aube, première et seconde lecture. */
  const faitsDe = (atlas) => Object.assign({}, ...Object.entries(objet(objet(atlas).regions)).filter(([cle]) => cle.split("#")[0] === "aube").map(([, r]) => objet(objet(r).faits)));

  /** La mémoire de l'appareil, relue sans confiance : { stade, habitants, vu, vus }. vu et vus : ce qui a déjà été montré. */
  function lire(memoire) {
    const m = objet(memoire), stade = (v) => (Number.isInteger(v) && v >= 1 && v <= STADES.length ? v : 1);
    const connus = (v) => (Array.isArray(v) ? HABITANTS.filter((h) => v.includes(h.id)).map((h) => h.id) : []);
    return { stade: stade(m.stade), habitants: connus(m.habitants), vu: stade(m.vu), vus: connus(m.vus) };
  }

  /** Un nom facultatif, sur une ligne : lettres, chiffres, espace, tiret, apostrophe et point. La même règle que le nom de l'Atlas. */
  const nomPropre = (v) => Array.from(String(v ?? "").replace(/[^\p{L}\p{M}\p{N} '’.-]/gu, "").replace(/ +/g, " ").trim()).slice(0, NOM_MAX).join("").trim();
  /** Le village tel que la personne l'a arrangé. Une place ou un décor inconnus, venus d'une version plus récente, sont laissés de côté. */
  function ranger(village) {
    const v = objet(village), decors = objet(v.decors), garde = {};
    for (const { id } of PLACES) if (Object.hasOwn(decors, id) && DECORS.some((d) => d.id === decors[id])) garde[id] = decors[id];
    return { nom: typeof v.nom === "string" ? nomPropre(v.nom) : "", decors: garde };
  }
  /** Pose un décor, ou le retire avec "". Rend le nouveau village, ou null si ce n'est pas possible à cet état. */
  function poser(village, place, decor, stade) {
    if (!PLACES.some((p) => p.id === place) || (decor && !DECORS.some((d) => d.id === decor && d.stade <= stade))) return null;
    const v = ranger(village), decors = { ...v.decors };
    if (decor) decors[place] = decor;
    else delete decors[place];
    return { ...v, decors };
  }

  /** Le village à montrer, et s'il reste à l'envoyer au compte. garde : ce que l'appareil garde, { village, attend } ; « attend » : arrangé ici, pas encore
      donné au compte. atlas : { etat, sait } ; « sait » : ce serveur garde le village (paquet v2-35). Le dernier arrangement gagne. */
  function accorder(garde, atlas) {
    const attend = garde?.attend === true, la = atlas?.etat?.hameau;
    return { village: ranger(attend || !la ? garde?.village : la), envoyer: attend && atlas?.sait === true };
  }

  /** Le village d'aujourd'hui. o : { atlas, village, memoire, visiteur, entier, now }. entier : le journal du compte est là en entier ; sinon,
      aucun nombre n'est annoncé.
      { stade, id, points, reste, suivant, habitants, prochain, offerts, village } */
  function etat(logs, o = {}) {
    const liste = comptees(logs || [], o), entier = o.entier !== false, m = lire(o.memoire), faits = faitsDe(o.atlas);
    const points = P().activeDays(liste).size + OUVRAGES.filter((x) => faits[`ouvrage.${x}`]).length * POIDS_OUVRAGE;
    const stade = Math.max(rangDe(points), m.stade), familles = new Set(liste.map((l) => root.TitanSports.familyOf(l.sport)));
    const la = (h) => m.habitants.includes(h.id) || (stade >= h.stade && (points >= h.tard || (h.famille ? familles.has(h.famille) : Boolean(faits[h.fait]))));
    const suivant = STADES[stade] || null;
    return {
      stade, id: STADES[stade - 1].id, points: entier ? points : null, suivant: suivant?.id ?? null, reste: entier && suivant ? suivant.points - points : null,
      habitants: HABITANTS.filter(la).map((h) => h.id), offerts: DECORS.filter((d) => d.stade <= stade).map((d) => d.id), village: ranger(o.village),
    };
  }
  /** La part du chemin déjà faite entre cet état et le suivant, de 0 à 1 ; null quand rien n'est annoncé. */
  function part(e) {
    const avant = STADES[e.stade - 1].points;
    return e.reste === null ? null : Math.max(0, (e.points - avant) / (STADES[e.stade].points - avant));
  }
  /** La mémoire à garder : ce qui est acquis le reste. vu : la personne vient de voir le village tel qu'il est. */
  function retenir(memoire, e, { vu = false } = {}) {
    const m = lire(memoire), union = (a, b) => HABITANTS.map((h) => h.id).filter((id) => a.includes(id) || b.includes(id));
    return { stade: Math.max(m.stade, e.stade), habitants: union(m.habitants, e.habitants), vu: vu ? Math.max(m.vu, e.stade) : m.vu, vus: vu ? union(m.vus, e.habitants) : m.vus };
  }

  /** La mémoire après la grande scène de fin de séance, qui n'a montré que m : un état, ou une seule personne. Les autres nouveautés gardent leur annonce. */
  function apresScene(memoire, e, m) {
    const avant = lire(memoire), arrive = m.genre === "habitant";
    return { ...retenir(memoire, e), vu: arrive ? avant.vu : Math.max(avant.vu, e.stade), vus: arrive && !avant.vus.includes(m.id) ? [...avant.vus, m.id] : avant.vus };
  }

  /** Ce que cette séance a fait bouger, ou null si elle ne compte pas encore. Une seule chose : un état, sinon quelqu'un qui arrive, sinon un geste.
      { genre: "stade", de, a, id } | { genre: "habitant", id } | { genre: "geste", id } */
  function mouvement(log, logs, o = {}) {
    if (o.entier === false) return null;
    const liste = comptees(logs || [], o), rang = liste.findIndex((l) => idDe(l) === idDe(log));
    if (rang < 0) return null;
    // Ce que la séance a changé se lit dans le journal seul ; la mémoire dit seulement ce qui a déjà été montré.
    const nu = { ...o, memoire: null }, m = lire(o.memoire), avant = etat(liste.filter((l) => idDe(l) !== idDe(log)), nu), apres = etat(liste, nu);
    if (apres.stade > avant.stade && apres.stade > m.vu) return { genre: "stade", de: avant.stade, a: apres.stade, id: apres.id };
    const venu = apres.habitants.find((id) => !avant.habitants.includes(id) && !m.vus.includes(id));
    if (venu) return { genre: "habitant", id: venu };
    const possibles = GESTES.filter((g) => g.stade <= Math.max(apres.stade, m.stade));
    return { genre: "geste", id: possibles[(liste.length - 1) % possibles.length].id };
  }

  /** Le jour de la dernière séance qui compte, ou null. */
  const dernier = (logs, o = {}) => comptees(logs || [], o).map((l) => T().dayOf(l)).filter(Boolean).sort().at(-1) ?? null;
  /** Le ton des habitants : « seance » (une séance hier ou aujourd'hui), « retour » (après une longue absence), « calme » le reste du temps. */
  function accueil(logs, o = {}) {
    const jour = dernier(logs, o), now = o.now || new Date();
    if (!jour) return "calme";
    const [a, m, j] = jour.split("-").map(Number), ecart = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).getTime() - new Date(a, m - 1, j, 12).getTime()) / 86400000);
    return ecart <= 1 ? "seance" : ecart >= RETOUR_JOURS ? "retour" : "calme";
  }

  /** Ce qu'un habitant dit : « arrivee » la première fois (o.parles : ceux à qui l'on a déjà parlé), « sienne » quand la dernière séance est de son sport, sinon le ton du jour. */
  function parole(id, logs, o = {}) {
    if (!Array.isArray(o.parles) || !o.parles.includes(id)) return "arrivee";
    const ton = accueil(logs, o), famille = HABITANTS.find((h) => h.id === id)?.famille;
    if (ton !== "seance" || !famille) return ton;
    const jour = dernier(logs, o);
    return comptees(logs || [], o).some((l) => T().dayOf(l) === jour && root.TitanSports.familyOf(l.sport) === famille) ? "sienne" : ton;
  }

  /** L'hémisphère, d'après l'heure d'été du téléphone : au sud, elle tombe en janvier. Sans heure d'été, on suppose le nord. */
  const auSud = (annee) => new Date(annee, 0, 1).getTimezoneOffset() < new Date(annee, 6, 1).getTimezoneOffset();
  /** { saison, moment } d'après l'horloge du téléphone. Une saison change le premier du mois : décembre, mars, juin, septembre. */
  function lumiere(date = new Date(), { sud = auSud(date.getFullYear()) } = {}) {
    const saison = SAISONS[(Math.floor(((date.getMonth() + 1) % 12) / 3) + (sud ? 2 : 0)) % 4], h = date.getHours();
    const passes = HEURES[saison].filter((x) => x <= h).length;
    return { saison, moment: MOMENTS[(passes + 3) % 4] };
  }

  /** Les images à poser l'une sur l'autre, du fond au dessus : { ambiance, voile, images: [{ etat, fichier, place: [gauche, haut, largeur, hauteur] }] },
      en pour cent. calques : js/core/hameau-calques.js. Une ambiance qui manque laisse la place à l'été ; « voile » dit la lumière qu'il faut poser.
      Le printemps est peint au matin et l'automne au soir : à cette heure-là, leur image se montre telle quelle. */
  const PEINTE = { "printemps-jour": "matin", "automne-jour": "soir" };
  const heureDe = (l) => (l.moment === "nuit" ? "nuit" : "jour");
  const ambianceDe = (l, calques) => [`${l.saison}-${heureDe(l)}`, `ete-${heureDe(l)}`, "ete-jour"].find((x) => calques[x]);
  function couches(stade, l, calques = root.TitanHameauCalques || {}) {
    const heure = heureDe(l), ambiance = ambianceDe(l, calques);
    if (!ambiance) return null;
    const morceaux = Object.entries(calques[ambiance]).filter(([n]) => n > 0).map(([n, place]) => ({ etat: Number(n), fichier: `${ambiance}-${n}`, place }))
      .filter((x) => x.etat <= stade).sort((a, b) => a.etat - b.etat);
    return { ambiance, voile: ["jour", PEINTE[ambiance]].includes(l.moment) || (heure === "nuit" && ambiance.endsWith("-nuit")) ? "" : l.moment, images: [{ etat: 1, fichier: `${ambiance}-1`, place: [0, 0, 100, 100] }, ...morceaux] };
  }
  /** Les décors placés : { place, decor, fichier, cadre }, « cadre » en pour cent de l'image. fichier : null tant que l'objet n'est pas calculé dans cette
      lumière ; l'écran montre alors un repère. */
  function poses(village, l, calques = root.TitanHameauCalques || {}) {
    const ambiance = ambianceDe(l, calques), { decors } = ranger(village);
    return PLACES.filter((p) => decors[p.id]).map(({ id: place }) => {
      const cle = `${decors[place]}-${place}`, cadre = calques[ambiance]?.[cle] || null;
      return { place, decor: decors[place], fichier: cadre && `${ambiance}-${cle}`, cadre };
    });
  }

  /** Les habitants que l'on voit dehors : { id, fichier, cadre }, du plus loin au plus près. Celui qui n'a pas d'image ici se trouve dans la liste de l'écran.
      Le jour de la fête, au dernier état, chacun a une autre place : autour des danseurs. */
  function presents(habitants, l, stade = 1, calques = root.TitanHameauCalques || {}) {
    const ambiance = ambianceDe(l, calques), la = calques[ambiance] || {}, fete = stade >= STADES.length && Object.keys(la).some((k) => k.startsWith("fete-")), rang = fete ? "fete" : "gens", pied = ([, haut, , taille]) => haut + taille;
    return habitants.filter((id) => la[`${rang}-${id}`]).map((id) => ({ id, fichier: `${ambiance}-${rang}-${id}`, cadre: la[`${rang}-${id}`] })).sort((a, b) => pied(a.cadre) - pied(b.cadre));
  }

  root.TitanHameau = { STADES, HABITANTS, GESTES, PLACES, DECORS, SAISONS, MOMENTS, NOM_MAX, POIDS_OUVRAGE, etat, part, retenir, apresScene, mouvement, accueil, parole, lumiere, couches, poses, presents, ranger, poser, accorder, nomPropre };
  if (typeof module !== "undefined") module.exports = root.TitanHameau;
})(typeof window === "undefined" ? globalThis : window);
