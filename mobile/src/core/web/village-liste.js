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
  const ENTIERS = 3; // choses abîmées que l'on nomme encore une à une
  /** La vague annoncée, telle qu'elle arrivera si rien ne change, et les pièges à poser, de l'annonce au lancement. Une vague pas encore annoncée ne se montre pas ; au repos, elle attend. */
  function vague(s, jour) {
    const v = V(), { arrive } = s.attaque;
    if (!arrive || s.pause || !(s.progres.dit || arrive <= jour)) return null;
    const la = arrive <= jour, p = v.prevision(s), poses = v.poses(s), vendus = v.vendus(s), mieux = p.passent ? v.conseil(s) : null, tout = p.passent ? v.parade(s) : null;
    // Pour la fiche du jeu. tout : il ne restera rien debout. entrees : combien arrivent aux maisons sans piège, avec le premier, avec les deux premiers…
    // sert : ce que chaque piège change, posé ou à poser : les monstres de moins aux maisons, s'il affaiblit au moins le géant, et les réparations de moins (sauve).
    // Contre le géant, c'est elles qui disent ce que vaut un piège : il avance encore, et tous « arrêtent » zéro monstre.
    const change = (id, la, bourse) => {
      const sans = v.prevision(s, la), avec = v.prevision(s, [...la, id]), arrete = sans.entrent - avec.entrent, sauve = sans.choses.length - avec.choses.length;
      // effet : ce que l'écran en dit. « sauve » : des réparations de moins ; « plus » : des monstres arrêtés ; « avec » : seulement avec un autre ; « plusieurs » : le même deux fois, ou trois ;
      // « peu » : il ne change rien, et ne s'achète pas (utile, dans les règles). « forge » : Thaïs ne le vend pas encore ; n est le niveau de forge qu'il demande.
      const effet = p.grande && sauve > 0 ? { cle: "sauve", n: sauve } : arrete > 0 ? { cle: "plus", n: arrete } : { cle: v.utile(s, id, la, bourse) || "peu", n: 0 };
      return { arrete, affaiblit: avec.passent < sans.passent, sauve, effet };
    };
    const attend = (id) => ({ arrete: 0, affaiblit: false, sauve: 0, effet: { cle: "forge", n: v.PIEGES[id].forge } });
    const deplus = (id) => (vendus.includes(id) ? change(id, poses, Math.max(s.pieces, v.PIEGES[id].prix)) : attend(id));
    const sert = (id) => { const mis = poses.lastIndexOf(id); return mis < 0 ? deplus(id) : change(id, poses.filter((_, i) => i !== mis), s.pieces + v.PIEGES[id].prix); };
    return {
      entrent: p.entrent, tout: p.choses.length > 1 && [v.CLOTURE, ...Object.keys(s.batiments).filter((id) => s.batiments[id])].every((id) => p.choses.includes(id) || s.degats?.choses.includes(id)),
      entrees: poses.map((_, i) => v.prevision(s, poses.slice(0, i)).entrent).concat(p.entrent), sert: Object.fromEntries(Object.keys(v.PIEGES).map((id) => [id, sert(id)])),
      arrive, la, grande: p.grande, ombres: p.ombres, force: p.force, arretees: p.force - p.passent, passent: p.passent, fuient: p.fuient, choses: p.choses, cout: p.cout, pieges: poses,
      // plus : ce qu'un piège de plus arrêterait ; effet : ce qu'il changerait, même si le même est déjà posé. Rien à vendre quand la tour et le rempart suffisent, ni avant la forge (vente).
      vente: vendus.length > 0, offres: p.passent && vendus.length ? Object.entries(v.PIEGES).map(([id, { prix }]) => ({ id, prix, manque: Math.max(0, prix - s.pieces), plus: v.arret(s, [...poses, id]) - v.arret(s, poses), effet: deplus(id).effet, non: refus(s, { v: "poser", piege: id }) })) : [],
      // suffit : le moins cher arrête déjà tout ; il dit alors la même chose que parade, et l'écran ne montre qu'elle.
      conseil: mieux?.pieges.length ? { pieges: mieux.pieges, prix: mieux.prix, suffit: !mieux.passent } : null,
      // Pour que rien ne passe : d'un seul appui, { v: "parer", pieges }. Montrée dès l'annonce, même trop chère : on sait quoi garder. null : rien n'y suffirait.
      parade: tout?.pieges.length ? { pieges: tout.pieges, prix: tout.prix, manque: Math.max(0, tout.prix - s.pieces) } : null,
    };
  }

  function batiment(s, id, jour) {
    const { prochain, ouvert, empeche, debord, OUVRE, NIVEAUX_AVANT, niveaux } = V(), p = prochain(s, id), non = empeche(s, id, jour), niveau = s.batiments[id] || 0;
    const attend = !p || ouvert(s, id) ? null : niveau ? { niveaux: NIVEAUX_AVANT[niveau] - niveaux(s.batiments) } : OUVRE[id];
    return { id, niveau, vers: p?.niveau || null, etape: p?.etape || 0, sur: p?.sur || 0, phase: p?.phase ? V().PHASES.indexOf(p.phase) + 1 : 0, prix: p?.prix || 0, manque: Math.max(0, (p?.prix || 0) - s.pieces), commence: Boolean(s.progres.poses[id]), non, attend,
      // Un village plus grand attire plus de monstres : le dire avant l'étape qui fait passer la première.
      fragile: Boolean(p) && p.etape === p.sur && !["tour", "remparts"].includes(id) && !debord(s) && debord(s, id) > 0 };
  }
  /** Le bouton du moment, un seul : { genre, id?, prix?, manque? }. genre : reprendre, defendre, batir (un chantier), choisir (plusieurs) ou seance. */
  function geste(s, jour, batiments) {
    if (s.pause) return { genre: "reprendre" };
    if (s.attaque.arrive && s.attaque.arrive <= jour) return { genre: "defendre" };
    const poses = batiments.filter((b) => !b.non), suite = poses.find((b) => b.commence) || (poses.length === 1 ? poses[0] : null);
    if (suite) return { genre: "batir", id: suite.id, prix: suite.prix, etape: suite.etape, sur: suite.sur, phase: suite.phase, verbe: verbe(suite) };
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

  function toutReparer(s) {
    try { const e = V().agir(s, { v: "reparer" }).evenements.find((x) => x.type === "reparer"); return { n: e.crans, prix: e.prix, garde: e.garde || 0 }; } catch { return null; }
  }
  /** Tout l'écran, pour un état déjà amené à « jour ». moment : ce que rend TitanVillageVie.aVoir(). */
  function ecran(s, jour, { moment = null } = {}) {
    const v = V(), batiments = Object.keys(v.BATIMENTS).map((id) => batiment(s, id, jour));
    const ordre = s.degats && [...new Set([...(s.dabord || []).filter((id) => s.degats.choses.includes(id)), ...s.degats.choses.map((id) => [id, v.prixReparation(id, s.batiments, s.tarif)]).sort((a, b) => a[1] - b[1]).map((x) => x[0])])];
    const degats = s.degats && {
      // Payer tout ce que la bourse permet, la tour et le rempart d'abord : { n, prix, garde }, ou null. garde : les pièces laissées de côté pour la prochaine étape. Et ce que les habitants feront la prochaine semaine active.
      tout: toutReparer(s), aide: Math.ceil(ordre.length / (s.equipe || Infinity)),
      laisse: Boolean(s.degats.laisse), total: v.note(s),
      // Laisser faire est gratuit ; finir plus tard se paie une fois par bâtiment, avant son niveau suivant.
      plusTard: s.degats.sansSuite ? 0 : s.degats.choses.filter((id) => id !== v.CLOTURE && !s.rafistoles[id]).reduce((t, id) => t + v.prixPlusTard(id, s.batiments, v.DETTE, s.tarif), 0),
      // Une semaine sans étape, et tout réparer empêcherait la suivante : proposer le chantier d'abord. La personne choisit.
      dabord: (batiments.some((b) => b.commence) ? batiments.filter((b) => b.commence) : batiments).find((b) => b.non === null && v.chantierDabord(s, b.id, jour))?.id || null,
      choses: ordre.map((id) => { const prix = v.prixReparation(id, s.batiments, s.tarif); return { id, prix, manque: Math.max(0, prix - s.pieces) }; }),
    };
    return {
      pieces: s.pieces, etapes: v.etapesEnMain(s), geste: geste(s, jour, batiments), batiments, degats,
      finir: Object.entries(s.rafistoles).map(([id, fois]) => { const prix = v.prixPlusTard(id, s.batiments, fois, s.tarif); return { id, prix, manque: Math.max(0, prix - s.pieces) }; }),
      attaque: vague(s, jour),
      // En pause, une proposition attend : on ne peut pas y répondre, on ne la montre pas.
      quete: s.quete && !(s.pause && s.quete.etat === "offerte") && { etat: s.quete.etat, but: s.quete.but, fait: s.quete.etat === "prise" ? Math.min(s.quete.but, s.avance - s.quete.depuis) : 0 } || null,
      expedition: s.batiments.ecurie ? { dehors: s.expeditions.map((d) => Math.max(1, v.EXPEDITION_JOURS - (s.avance - d))), libre: refus(s, { v: "partir" }) === null } : null,
      gens: Object.keys(s.progres.habitants), moment: moment && { id: moment.id, qui: moment.qui[0], texte: moment.texte },
      pause: Boolean(s.pause), sansPieces: !s.pause && v.sansPieces(s, jour) ? s.progres.repos.at(-1).au : null, malus: s.malus && { quoi: s.malus.quoi, id: s.malus.id || null, fin: s.malus.fin || null }, pacte: refus(s, { v: "pactiser" }) === null, annuler: refus(s, { v: "annuler" }) === null,
    };
  }

  /** Ce que la vague annoncée va faire, en une phrase : { cle, n? }. */
  const presage = (a) => (!a.passent ? { cle: a.pieges.length ? "vague.suffitPieges" : "vague.suffit" } : a.fuient && a.choses.length > 1 ? { cle: "vague.tout" } : a.choses.length ? { cle: "vague.choses", n: a.choses.length } : { cle: "vague.trop" });
  /** Ce que la vague a fait, une fois passée : { cle, n?, choses? }. e : l'événement de « regarder ». Au-delà de trois, un nombre dit mieux qu'une liste. */
  function apres(e, s) {
    if (!e.passent) return e.n ? { cle: "vague.gagnePieces", n: e.n } : { cle: "vague.gagne" };
    const choses = s.degats?.choses || [], n = choses.length;
    return e.fuient && n > 1 ? { cle: "vague.fuite", n } : n > ENTIERS ? { cle: "vague.abimes", n } : { cle: "vague.abime", choses };
  }
  /** Ce qu'on dit quand le village reprend. e : l'événement de « reprendre ». */
  const retour = (e, jour) => (!e.vague ? [{ cle: "repos.rien" }] : [{ cle: "repos.fini" }, e.pieces > jour && { cle: "repos.pieces", jour: e.pieces }, e.vague > jour ? { cle: "repos.vague", jour: e.vague } : { cle: "repos.la" }].filter(Boolean));

  const api = { ecran, refus, effet, verbe, presage, apres, retour, ENTIERS };
  root.TitanVillageListe = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
