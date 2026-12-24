/* TITAN · Le classement entre amis (V11-65, COM-C4 ; HUMAN DESIGN III, COM-09), une vue de la page Amis. Personne n'y apparaît, et personne
   n'y voit les autres, sans l'avoir demandé. Le serveur calcule et choisit qui figure ; cet écran ne trie ni ne calcule rien. Le seul
   classement de TITAN : il n'y en a pas de mondial. Lu à l'ouverture de sa vue, derrière le drapeau screens.ranking. */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute, UI = root.TitanUI;
  if (!C || !UI) return;
  const { rpc, faire, gestes } = C;
  const T = (cle, v) => C.T(`classement.${cle}`, v);
  const { ecrire } = UI;
  let sport = "";
  const lu = C.lecture({ nom: "titan_ranking_v1", flag: "screens.ranking", params: () => ({ p_sport: sport || null }), recevoir: (r) => (r && typeof r === "object" ? r : null) });
  const nomDuSport = (id) => root.TitanSports?.label?.(id) || id;
  /** Les sports du journal, les plus pratiqués d'abord. */
  function sports() {
    const vus = new Map();
    for (const l of root.state?.history || []) if (l && l.sport && !l.archived_at) vus.set(l.sport, (vus.get(l.sport) || 0) + 1);
    return [...vus.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id]) => ({ id, libelle: nomDuSport(id) }));
  }
  function html() {
    const v = lu.valeur();
    if (!v) return lu.panne() ? C.enPanne(T("erreur"), "classement") : UI.squelette({ nombre: 3 });
    if (!v.optedIn) return `<div class="cm-accueil" data-classement="ferme"><p class="t-texte">${ecrire(T("phrase"))}</p>${UI.bouton({ libelle: T("participer"), genre: "second", attrs: { "data-geste": "classement-participer" } })}</div>`;
    const lignes = Array.isArray(v.entries) ? v.entries : [];
    const filtre = sports().length > 1 ? UI.filtre({ libelle: sport ? nomDuSport(sport) : T("tous"), actif: Boolean(sport), choix: true, attrs: { "data-geste": "classement-sport" } }) : "";
    const liste = lignes.length
      ? `<ol class="cm-liste" data-classement="liste">${lignes.map((e) => `<li class="lig${e.me ? " moi" : ""}"${e.me ? " data-moi" : ""}><span class="t-chiffre-rangee cm-rang">${ecrire(T("rang", { n: Number(e.rank) }))}</span><span class="c"><span class="t-ligne">${ecrire(e.me ? C.T("toi") : e.name)}</span><span class="t-secondaire">${ecrire(T("detail", { jours: C.T("jours", { n: Number(e.activeDays) || 0 }), n: Number(e.progressPct) || 0 }))}</span></span>${UI.chiffre({ valeur: Number(e.score) || 0 })}</li>`).join("")}</ol>`
      : `<p class="t-texte" data-classement="vide">${ecrire(T("vide"))}</p>`;
    return `<div class="puces">${filtre}${UI.filtre({ libelle: C.T("options"), choix: true, attrs: { "data-geste": "classement-options" } })}</div>${liste}`;
  }
  gestes["classement-participer"] = (b) => faire(b, (j) => rpc("titan_ranking_set_v1", { p_on: true }, j).then(() => lu.demander(true)), { relire: false }).then(() => C.dessiner());
  gestes["classement-quitter"] = async (b) => {
    const { ok } = await C.confirmer({ titre: T("quitterTitre"), phrase: T("quitterPhrase"), oui: T("quitter") }, (j) => rpc("titan_ranking_set_v1", { p_on: false }, j).then(() => lu.demander(true)), { relire: false });
    if (ok) b.closest("dialog")?.close();
    C.dessiner();
  };
  gestes["classement-sport"] = async () => {
    const choisi = await UI.choisir({ titre: T("choisir"), actif: sport, options: [{ id: "", libelle: T("tous") }, ...sports()] });
    if (choisi === null || choisi === sport) return;
    sport = choisi;
    lu.oublier();
    C.dessiner();
    lu.demander(true);
  };
  gestes["classement-options"] = () => C.feuille({ titre: C.T("amiPage.classement"), html: () => `<h3 class="t-ligne">${ecrire(T("calcul"))}</h3><ul class="cm-lignes t-texte" data-calcul>${["calculRegularite", "calculMaximum", "calculProgres", "calculCalme", "calculSeances"].map((k) => `<li>${ecrire(T(k))}</li>`).join("")}</ul>${UI.bouton({ libelle: T("quitter"), genre: "second", attrs: { "data-geste": "classement-quitter" } })}` });
  C.relectures.classement = () => lu.demander(true);
  root.TitanRanking = { ouvert: () => lu.ouverte(), html, demander: (force) => lu.demander(force === true) };
  root.addEventListener("titan:account-changing", () => { sport = ""; lu.oublier(); });
})(window);
