/* TITAN · Le village en liste : ce qu'il y a à faire aujourd'hui, tiré des règles. Pur : ni texte, ni page, ni réseau, ni horloge.
   Le site et l'application montrent la même liste ; le jeu la reçoit aussi, et n'a donc aucune règle à refaire pour proposer le bon geste.
   Les règles sont dans js/core/village-moteur.js. */
(function (root) {
  "use strict";
  const V = () => root.TitanVillageMoteur;

  /** Pourquoi un geste ne passe pas aujourd'hui : un code, ou null. L'état n'est pas touché. */
  function refus(etat, action) {
    try { V().agir(etat, action); return null; } catch (e) { return e.code || "INCONNU"; }
  }
  /** Les niveaux qui comptent vraiment : un bâtiment mal réparé perd l'avantage du dernier. */
  const effectifs = ({ batiments, malus }) => (malus?.quoi === "arret" ? { ...batiments, [malus.id]: Math.max(0, (batiments[malus.id] || 0) - 1) } : batiments);

  function batiment(s, id, jour) {
    const { prochain, ouvert, empeche, OUVRE, NIVEAUX_AVANT, niveaux } = V(), p = prochain(s, id), non = empeche(s, id, jour), niveau = s.batiments[id] || 0;
    const attend = !p || ouvert(s, id) ? null : niveau ? { niveaux: NIVEAUX_AVANT[niveau] - niveaux(s.batiments) } : OUVRE[id];
    return { id, niveau, vers: p?.niveau || null, etape: p?.etape || 0, sur: p?.sur || 0, prix: p?.prix || 0, manque: Math.max(0, (p?.prix || 0) - s.pieces), commence: Boolean(s.progres.poses[id]), non, attend };
  }
  /** Le bouton du moment, un seul : { genre, id?, prix?, manque? }. genre : reprendre, defendre, reparer, batir (un chantier), choisir (plusieurs) ou seance. */
  function geste(s, jour, batiments, degats) {
    if (s.pause) return { genre: "reprendre" };
    if (s.attaque.arrive && s.attaque.arrive <= jour) return { genre: "defendre" };
    if (degats?.ferme && !degats.laisse && degats.possible) return { genre: "reparer" };
    const poses = batiments.filter((b) => !b.non), suite = poses.find((b) => b.commence) || (poses.length === 1 ? poses[0] : null);
    if (suite) return { genre: "batir", id: suite.id, prix: suite.prix, etape: suite.etape, sur: suite.sur, verbe: verbe(suite) };
    if (poses.length) return { genre: "choisir" };
    // Une étape en main, et pas assez de pièces : on dit ce qui manque au chantier commencé, sinon au moins cher.
    const cher = batiments.filter((b) => b.non === "PIECES").sort((a, b) => Number(b.commence) - Number(a.commence) || a.manque - b.manque)[0];
    return cher ? { genre: "seance", id: cher.id, manque: cher.manque } : { genre: "seance" };
  }

  /** Ce qu'apporte un niveau : la clé de sa phrase. Ces niveaux n'ont, dans les règles, aucun effet : on le dit, sans rien promettre.
      Les tours du renard s'annonceront avec le vrai jeu, quand ils existeront. */
  /* Décidés le 29/12/2026, à annoncer le jour où le jeu les dessine, pas avant : retirer alors le niveau d'ici et écrire sa phrase.
     auberge 2 : « Le soir, les habitants s’attablent dehors sous une lanterne. » / « In the evening, villagers sit outside under a lantern. » / « Abends sitzen alle draußen unter einer Laterne. »
     auberge 3 : « Chaque semaine, un voyageur y dort et parle de son pays. » / « Each week, a traveller sleeps here and talks about home. » / « Jede Woche schläft ein Gast hier und erzählt von daheim. »
     écurie 2 : « Un habitant promène une seconde monture autour du village. » / « A villager walks a second mount around the village. » / « Jemand führt ein zweites Reittier um das Dorf. » */
  const POUR_LES_YEUX = { auberge: [2, 3], ecurie: [2], renard: [2, 3] };
  const effet = (id, niveau) => (V().BATIMENTS[id].prix.length === 1 || (id === "renard" && niveau === 1) ? `sert.${id}` : POUR_LES_YEUX[id]?.includes(niveau) ? "effet.beau" : `effet.${id}.${niveau}`);
  /** « Construire » pour la toute première étape d'un bâtiment, « Continuer » ensuite. */
  const verbe = ({ niveau, etape }) => (niveau || etape > 1 ? "geste.continuer" : "geste.construire");

  /** Tout l'écran, pour un état déjà amené à « jour ». moment : ce que rend TitanVillageVie.aVoir(). */
  function ecran(s, jour, { moment = null } = {}) {
    const v = V(), batiments = Object.keys(v.BATIMENTS).map((id) => batiment(s, id, jour)), la = effectifs(s), qui = v.approche(s);
    const degats = s.degats && {
      ferme: Boolean(s.degats.ferme), laisse: Boolean(s.degats.laisse), reste: s.degats.reste, total: v.note(s), plusTard: v.plusTard(s), possible: refus(s, { v: "reparer" }) === null,
      choses: s.degats.choses.map((id) => { const prix = v.prixReparation(id, s.batiments, s.tarif); return { id, prix, manque: Math.max(0, prix - s.pieces) }; }),
    };
    return {
      pieces: s.pieces, etapes: v.etapesEnMain(s), geste: geste(s, jour, batiments, degats), batiments, degats,
      finir: Object.entries(s.rafistoles).map(([id, fois]) => { const prix = v.prixPlusTard(id, s.batiments, fois, s.tarif); return { id, prix, manque: Math.max(0, prix - s.pieces) }; }),
      // Un Effacé ne se montre qu'une fois annoncé : avant, l'écran n'en sait rien.
      attaque: qui && (s.progres.dit || s.attaque.arrive <= jour) ? { arrive: s.attaque.arrive, la: s.attaque.arrive <= jour, geant: Boolean(qui.geant), indices: v.indices({ ...s, batiments: la }, qui), poses: v.POSES[la.forge || 0] } : null,
      // En pause, une proposition attend : on ne peut pas y répondre, on ne la montre pas.
      quete: s.quete && !(s.pause && s.quete.etat === "offerte") && { etat: s.quete.etat, but: s.quete.but, fait: s.quete.etat === "prise" ? Math.min(s.quete.but, s.avance - s.quete.depuis) : 0 } || null,
      expedition: s.batiments.ecurie ? { dehors: s.expeditions.map((d) => Math.max(1, v.EXPEDITION_JOURS - (s.avance - d))), libre: refus(s, { v: "partir" }) === null } : null,
      gens: Object.keys(s.progres.habitants), moment: moment && { id: moment.id, qui: moment.qui[0], texte: moment.texte },
      pause: Boolean(s.pause), malus: s.malus && { quoi: s.malus.quoi, id: s.malus.id || null, fin: s.malus.fin || null }, pacte: refus(s, { v: "pactiser" }) === null, annuler: refus(s, { v: "annuler" }) === null,
    };
  }

  const api = { ecran, refus, effet, verbe };
  root.TitanVillageListe = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
