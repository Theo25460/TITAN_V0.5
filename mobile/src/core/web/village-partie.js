/* TITAN · Le village : la partie gardée sur l'appareil. Pur : ni page, ni réseau, ni horloge. Le site (js/app/village-etat.js) et l'application s'en servent.
   { base, file, actes, vu, montre }
     base    { etat, le } : l'état confirmé, et son jour. Avec un compte, celui du serveur ; sans compte, celui de l'appareil.
     file    [{ id, action, le }] : les gestes que le compte n'a pas encore reçus, dans l'ordre, chacun avec son jour.
     actes   la même chose, sans compte : ils suivront la personne le jour où elle en crée un.
     vu      ce qui a déjà été vu : { memoire, changes, dites }. Des noms et des jours, jamais une phrase.
     montre  l'état au dernier passage de la personne : ce qui a changé depuis se raconte une fois.
   Les règles sont dans js/core/village-moteur.js. */
(function (root) {
  "use strict";
  const V = () => root.TitanVillageMoteur, A = () => root.TitanAtlas;
  const VU = () => ({ memoire: {}, changes: {}, dites: [] });
  const DITES_MAX = 40;

  const lisible = (etat) => Boolean(etat && typeof etat === "object" && etat.regles === V().REGLES && etat.ouvert && etat.jour && etat.progres?.habitants && etat.batiments && Number.isFinite(etat.pieces));
  /** Ce qu'il faut retenir d'un état pour dire, plus tard, ce qui a changé. */
  const trace = (e) => ({ livre: e.livre, progres: { habitants: e.progres.habitants, dit: e.progres.dit }, quete: e.quete && { etat: e.quete.etat }, degats: e.degats && { choses: e.degats.choses } });

  /** Un village tout neuf, sans compte : il s'ouvre aujourd'hui, et relit le journal. */
  function naitre(seances, { aujourdhui, graine, pieces }) {
    const neuf = V().nouvelle({ ouvert: aujourdhui, graine, pieces });
    return { base: { etat: V().avancer(neuf, seances, aujourdhui).etat, le: aujourdhui }, file: [], actes: [], vu: VU(), montre: trace(neuf) };
  }
  /** La réponse du serveur : { base, vu }, ou null si cet écran ne sait pas la lire (des règles plus récentes que lui). */
  function lireServeur(vue) {
    if (!lisible(vue?.state)) return null;
    const { vues = {}, inedit, changes = {}, dites = [] } = vue.seen || {};
    return { base: { etat: V().ranger(vue.state), le: String(vue.today || vue.state.jour) }, vu: { memoire: { vues, ...(inedit && { inedit }) }, changes, dites } };
  }

  /** L'appareil ne garde parfois qu'une partie du journal. Ce que le compte a déjà compté reste compté : on complète la semaine, sans dire quel jour. */
  function completer(etat, seances) {
    const plus = [], { cle, nombre } = V(), neuves = seances.filter((x) => String(x.cree || x.jour).slice(0, 10) >= etat.ouvert);
    const la = A().semaines(neuves, { ouvert: etat.ouvert, aujourdhui: etat.jour });
    for (const [semaine, n] of Object.entries(etat.comptes)) {
      const jours = new Set((la[semaine] || []).filter((j) => j >= etat.ouvert));
      for (let d = 0; d < 7 && jours.size < n; d++) {
        const jour = cle(nombre(semaine) + d);
        if (jour < etat.ouvert || jour > etat.jour || jours.has(jour)) continue;
        jours.add(jour);
        plus.push({ jour, minutes: 60, cree: jour });
      }
    }
    return plus.length ? [...seances, ...plus] : seances;
  }
  /** L'état affiché : la base, puis chaque geste en attente à son jour, puis aujourd'hui. Un geste devenu impossible est rendu dans « perdues ». */
  function projeter({ base, file }, seances, aujourdhui) {
    const { avancer, agir } = V(), journal = completer(base.etat, seances), gardees = [], perdues = [];
    let etat = base.etat;
    for (const x of file) {
      const la = avancer(etat, journal, x.le).etat;
      etat = la;
      try { etat = agir(la, x.action).etat; gardees.push(x); } catch (e) { perdues.push({ ...x, code: e.code || "INCONNU" }); }
    }
    return { etat: avancer(etat, journal, aujourdhui).etat, gardees, perdues };
  }
  /** Joue un geste aujourd'hui. Avec un compte, il attend son tour ; sans compte, il entre tout de suite dans la base. Lève l'erreur des règles. */
  function jouer(partie, action, { id, le, compte, seances }) {
    const vu = projeter(partie, seances, le), r = V().agir(vu.etat, action), x = { id, action, le };
    return { partie: compte ? { ...partie, file: [...partie.file, x] } : { ...partie, base: { etat: r.etat, le }, actes: [...partie.actes, x] }, evenements: r.evenements };
  }
  /** Les habitants arrivent un par jour de visite : une visite hors ligne attend donc comme un geste, une fois par jour. */
  const visiter = (partie, { id, le }) => (partie.file.some((x) => x.le >= le) || partie.base.le >= le ? partie : { ...partie, file: [...partie.file, { id, action: { v: "visite" }, le }] });

  /** Le compte vient d'être créé sur cet appareil. Son village est-il né du village joué sans compte ? Alors les gestes suivent ; sinon le compte garde le sien. */
  const suivre = (base, visiteur) => (visiteur && base.etat.graine === visiteur.base.etat.graine ? { file: visiteur.actes, vu: visiteur.vu, montre: visiteur.montre } : null);

  const tard = (a = {}, b = {}) => { const out = { ...a }; for (const [k, j] of Object.entries(b)) if (!(out[k] >= j)) out[k] = j; return out; };
  /** Un changement du village garde le premier jour où il a été vu : la mémoire du village en parle. */
  const tot = (a = {}, b = {}) => { const out = { ...a }; for (const [k, j] of Object.entries(b)) if (!(out[k] <= j)) out[k] = j; return out; };
  /** Ce que deux appareils ont vu, ensemble. Les tirages du jour (jour, prises) restent à l'appareil. */
  function joindre(ici, la) {
    const inedit = [ici.memoire.inedit, la.memoire.inedit].filter(Boolean).sort().at(-1), dites = [...la.dites, ...ici.dites];
    return { memoire: { ...ici.memoire, vues: tard(ici.memoire.vues, la.memoire.vues), ...(inedit && { inedit }) }, changes: tot(ici.changes, la.changes), dites: dites.filter((d, i) => dites.lastIndexOf(d) === i).slice(-DITES_MAX) };
  }
  /** Ce qui part au compte. */
  const envoi = (vu) => ({ vues: vu.memoire.vues || {}, changes: vu.changes, dites: vu.dites.slice(-DITES_MAX), ...(vu.memoire.inedit && { inedit: vu.memoire.inedit }) });

  /** « garder » : réseau coupé ou serveur occupé, le geste attend. « jeter » : le serveur a répondu non, il ne passera jamais. « ferme » : pas de village. */
  function verdict(erreur) {
    const m = String(erreur?.message || erreur || "");
    if (/FEATURE_DISABLED/.test(m) || erreur?.code === "PGRST202") return "ferme";
    if (/^VILLAGE_BALANCE/.test(m)) return "garder";
    return /^VILLAGE_[A-Z_]+|EVENT_CONTENT_CONFLICT/.test(m) ? "jeter" : "garder";
  }
  const codeDe = (erreur) => String(erreur?.code && !/^[0-9P]/.test(erreur.code) ? erreur.code : /^VILLAGE_([A-Z_]+)/.exec(erreur?.message || "")?.[1] || "INCONNU");

  const api = { VU, lisible, trace, naitre, lireServeur, completer, projeter, jouer, visiter, suivre, joindre, envoi, verdict, codeDe };
  root.TitanVillagePartie = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
