/* TITAN · La quête commune de la semaine (V11-62, COM-B1), dans la feuille « Avec tout TITAN ». On y entre exprès ; on voit les totaux, le
   nombre de personnes et sa propre part, jamais celle d'un autre. Rien n'est donné : ni XP, ni crédit, ni rang. */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute;
  if (!C) return;
  const lu = C.lecture({ nom: "titan_common_quest_v1", flag: "screens.commonquest", recevoir: (r) => (r && typeof r === "object" ? r : false) });
  const T = (cle, v) => C.T(`commun.${cle}`, v);
  /** Le défi commun, dans la même forme que l'objectif collectif et l'expédition. null : rien à montrer. */
  function carte() {
    const q = lu.valeur();
    if (!q) return null;
    const clos = q.state === "done" || q.state === "closed", total = Number(q.minutes) || 0;
    return { id: "quete", surtitre: T("quete"), titre: q.title, detail: q.detail || "", valeur: total, but: Number(q.target) || 0, membres: Number(q.members) || 0, dedans: q.joined === true, part: Number(q.mine) || 0,
      note: q.state === "done" ? T("atteint") : q.state === "closed" ? T("fini") : "", ouvert: q.state !== "closed", fait: q.state === "done",
      partage: clos && total > 0 ? { eyebrow: T("quete"), title: q.title, value: total, members: Number(q.members) || 0, date: q.state === "done" ? T("atteint") : T("fini"), mine: q.joined ? Number(q.mine) || 0 : 0, filename: "titan-quete-commune" } : null,
      participer: (j, oui) => C.rpc("titan_common_quest_join_v1", { p_quest: q.id, p_join: oui }, j) };
  }
  root.TitanCommonQuest = { carte, demander: (force) => lu.demander(force === true), panne: () => lu.ouverte() && Boolean(lu.panne()) };
})(window);
