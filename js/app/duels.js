/* TITAN · Les liens d'un défi et le résultat d'un défi fini (V11-66 : COM-C1, COM-E2). Un lien se montre une fois, sert une fois et expire ; il
   ne porte aucune donnée personnelle. Le résultat est figé par le serveur. Rien n'est donné : ni XP, ni crédit, ni lot. Derrière le drapeau
   screens.duels ; lu quand un défi s'ouvre, jamais au chargement de la Communauté. */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute, UI = root.TitanUI;
  if (!C || !UI) return;
  const { rpc, faire, gestes } = C;
  const T = (cle, v) => C.T(`liens.${cle}`, v);
  const { esc, ecrire } = UI;
  const FLAG = "screens.duels";
  const lu = C.lecture({ nom: "titan_challenge_links_v1", flag: FLAG, recevoir: (r) => (r && typeof r === "object" ? r : null) });
  const jour = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }); };
  /** Le lien qui vient d'être créé : gardé en mémoire seulement, montré une fois. { defi, url } */
  let frais = null;
  /** Les résultats lus : id → réponse du serveur, ou une erreur. */
  let resultats = {};
  const oublier = () => { frais = null; resultats = {}; };
  const ouverts = () => C.drapeau(FLAG);
  const demander = (force) => lu.demander(force === true);

  /** Les liens d'un défi que j'ai lancé : en créer un, l'envoyer, le retirer. */
  function html(defi) {
    if (!lu.ouverte()) return "";
    const mien = (lu.valeur()?.mine || []).find((c) => c.id === defi);
    const nouveau = frais?.defi === defi ? `<div data-lien-frais><p class="t-secondaire">${ecrire(T("pret"))}</p><div class="cm-lien"><input class="t-texte" readonly value="${esc(frais.url)}" aria-label="${esc(T("nom"))}" data-lien-url>${UI.boutonIcone({ icone: "copy", nom: T("copier"), attrs: { "data-geste": "copier-lien" } })}</div></div>` : "";
    const liste = (mien?.links || []).map((l) => `<div class="lig" data-lien="${esc(l.id)}"><span class="c"><span class="t-texte">${ecrire(l.used ? T("utilise") : T("attente", { jour: jour(l.expiresAt) }))}</span></span>${l.used ? "" : UI.bouton({ libelle: T("retirer"), genre: "second", petit: true, attrs: { "data-geste": "lien-retirer", "data-id": l.id, "aria-label": T("retirerCe") } })}</div>`).join("");
    if (!mien && lu.panne()) return C.enPanne(T("erreur"), "liens");
    return `<section class="cm-liens" data-liens="${esc(defi)}">${liste ? `<div class="cm-liste">${liste}</div>` : ""}${nouveau}${UI.bouton({ libelle: T("titre"), genre: "second", icone: "link", attrs: { "data-geste": "lien-creer", "data-id": defi } })}<p class="t-secondaire e" role="alert" data-erreur></p></section>`;
  }
  gestes["lien-creer"] = async (b) => {
    const defi = b.dataset.id;
    const { ok, valeur } = await faire(b, (j) => rpc("titan_challenge_link_create_v1", { p_challenge: defi }, j).then((r) => lu.demander(true).then(() => r)), { relire: false, social: true });
    if (!ok || !valeur?.token) return;
    frais = { defi, url: `${location.origin}/defi?t=${valeur.token}` };
    C.dessiner();
    C.transmettre({ texte: T("partage"), url: frais.url });
  };
  gestes["lien-retirer"] = (b) => faire(b, (j) => rpc("titan_challenge_link_revoke_v1", { p_invite: b.dataset.id }, j).then(() => lu.demander(true)), { relire: false, dit: T("retire") }).then(() => C.dessiner());
  C.relectures.liens = () => demander(true);

  /** Le résultat figé d'un défi fini. Demandé une fois, à l'ouverture de sa feuille. */
  async function lireResultat(id) {
    const j = C.job();
    if (!ouverts() || resultats[id]) return;
    resultats[id] = { attend: true };
    try { const r = await rpc("titan_challenge_result_v1", { p_id: id }, j); if (C.courant(j)) resultats[id] = { valeur: r }; }
    catch (e) { if (C.courant(j)) resultats[id] = { erreur: C.dire(e) }; }
    if (C.courant(j)) C.redessinerFeuilles();
  }
  const resultat = (id) => resultats[id] || null;
  C.relectures.resultat = () => { const id = Object.keys(resultats).find((k) => resultats[k].erreur); if (id) { delete resultats[id]; lireResultat(id); } };
  gestes["resultat-partager"] = (b) => {
    const id = b.dataset.id, r = resultats[id]?.valeur, moi = (r?.results || []).find((x) => x.me), j = C.job(), F = root.TitanFormat;
    if (!moi || !root.TitanCard) return;
    root.TitanCard.open({ kind: "record", eyebrow: T("carte"), title: r.title || T("carte"), value: `${F.number(moi.progress)} / ${F.number(r.target)}`, detail: moi.reached ? C.T("defis.atteint") : "",
      date: C.T("personnes", { n: (r.results || []).length }), filename: "titan-defi", optIn: true, name: root.TitanCard.userName(), isCurrent: () => C.courant(j) });
  };
  root.addEventListener("titan:account-changing", oublier);
  root.TitanDuels = { ouverts, demander, html, finis: () => (Array.isArray(lu.valeur()?.ended) ? lu.valeur().ended : []), lireResultat, resultat };
})(window);
