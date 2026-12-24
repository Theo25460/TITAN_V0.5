/* TITAN · L'objectif collectif (V11-70, COM-B5), dans la feuille « Avec tout TITAN » : un but commun en trois paliers. On y entre exprès ; on
   voit les totaux, les paliers, le nombre de personnes et sa propre part. Rien n'est donné : ni XP, ni crédit, ni rang. */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute;
  if (!C) return;
  const lu = C.lecture({ nom: "titan_world_goal_v1", flag: "screens.worldgoal", recevoir: (r) => (r && typeof r === "object" ? r : false) });
  const T = (cle, v) => C.T(`commun.${cle}`, v);
  const jour = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  /** Le prochain palier est le but montré ; au dernier palier passé, c'est le dernier. null : rien à montrer. */
  function carte() {
    const g = lu.valeur();
    if (!g) return null;
    const paliers = (Array.isArray(g.levels) ? g.levels : []).map(Number).filter((x) => x > 0), niveau = Math.max(0, Math.min(3, Number(g.level) || 0)), total = Number(g.minutes) || 0;
    const but = paliers[Math.min(niveau, paliers.length - 1)] || 0, noms = root.TITAN_TEXTES.communaute.commun.paliers;
    return { id: "objectif", surtitre: T("objectif"), titre: g.title, detail: g.detail || "", valeur: total, but, membres: Number(g.members) || 0, dedans: g.joined === true, part: Number(g.mine) || 0,
      note: g.state === "closed" ? T("fini") : g.state === "upcoming" ? T("commence", { jour: jour(g.startsOn) }) : niveau ? noms[niveau] : T("jusquau", { jour: jour(g.endsOn) }),
      ouvert: g.state !== "closed", fait: niveau >= paliers.length && niveau > 0,
      partage: niveau > 0 ? { eyebrow: T("objectif"), title: g.title, value: total, members: Number(g.members) || 0, date: noms[niveau], mine: g.joined ? Number(g.mine) || 0 : 0, filename: "titan-objectif-collectif" } : null,
      participer: (j, oui) => C.rpc("titan_world_goal_join_v1", { p_goal: g.id, p_join: oui }, j) };
  }
  root.TitanWorldGoal = { carte, demander: (force) => lu.demander(force === true), panne: () => lu.ouverte() && Boolean(lu.panne()) };
})(window);
