/* TITAN · Les réponses prêtes du coach (mission N9 ; offre Coach Ultra, drapeau screens.coach_series). Une phrase gardée se pose dans le champ :
   le coach la relit, la change et l'envoie lui-même. Sans l'offre, celles qui sont gardées restent et servent encore ; seul l'ajout s'arrête. */
(root => (root.TitanCoachModules ||= []).push((C) => {
  "use strict";
  const { T, UI } = C, P = root.TitanCoachUI, R = root.TitanCoachSerie, FN = "titan_coach_replies_v1", MAX = 30;
  const { esc, ecrire } = UI;
  const t = (cle, v) => T(`reponses.${cle}`, v);
  let gardees = null;
  C.vider.push(() => { gardees = null; });
  const ouvert = () => C.drapeau("screens.coach_series");
  const ultra = () => C.acces().offre?.plan === "coach_pro";
  const lire = async (j = C.job()) => { gardees ||= (await C.rpc("list", {}, j, FN)).rows || []; return gardees; };
  const court = (s) => { const l = Array.from(String(s).replace(/\s+/g, " ")); return l.length > 34 ? `${l.slice(0, 33).join("").trimEnd()}…` : l.join(""); };

  /** La place des réponses sous un champ « body ». Elle reste vide tant que rien n'est lu. */
  const html = () => (ouvert() ? '<div class="co-reponses" data-reponses></div>' : "");
  /** Pose un texte là où est le curseur, avec les espaces qu'il faut. */
  function inserer(f, texte) {
    const c = f.querySelector('[name="body"]');
    if (!(c instanceof HTMLTextAreaElement)) return;
    const a = c.selectionStart, b = c.selectionEnd, avant = c.value.slice(0, a), apres = c.value.slice(b), dit = `${avant && !/\s$/.test(avant) ? " " : ""}${texte}${apres && !/^[\s.,!?]/.test(apres) ? " " : ""}`;
    if ((avant + dit + apres).length > c.maxLength) return UI.message({ texte: t("long") });
    c.focus();
    c.setRangeText(dit, a, b, "end");
    c.dispatchEvent(new Event("input", { bubbles: true }));
  }
  /** nom : à un seul sportif, « [nom] » s'écrit déjà avec le sien, ou s'efface s'il n'est pas sûr. */
  function brancher(f, { nom = null } = {}) {
    const zone = f.querySelector("[data-reponses]"), j = C.job(), champ = f.querySelector('[name="body"]');
    if (!zone) return;
    const peindre = () => {
      const peut = ultra() && gardees.length < MAX;
      zone.innerHTML = gardees.length || peut ? `<div class="puces" role="group" aria-label="${esc(t("titre"))}">${gardees.slice(0, 6).map((r) => `<button type="button" class="puce" data-reponse-poser="${esc(r.id)}"><span>${ecrire(court(r.body))}</span></button>`).join("")}</div>${P.boutons(peut && P.petit(t("garder"), { "data-reponse-garder": true }, "texte"), gardees.length > 0 && P.petit(t("ranger"), { "data-reponse-ranger": true, "aria-haspopup": "dialog" }, "texte"))}` : "";
    };
    // Une réponse prête est un confort : si la lecture échoue, le champ marche sans elle.
    lire(j).then(() => { if (C.courant(j) && f.isConnected) peindre(); }, () => {});
    zone.addEventListener("click", async (e) => {
      const b = e.target instanceof Element ? e.target.closest("button") : null;
      if (!(b instanceof HTMLButtonElement) || C.occupe()) return;
      if (b.dataset.reponsePoser) { const dit = gardees.find((r) => r.id === b.dataset.reponsePoser)?.body || ""; return inserer(f, nom === null ? dit : R.nommer(dit, nom)); }
      if (b.hasAttribute("data-reponse-ranger")) return ranger(peindre);
      const body = String(champ.value || "").trim();
      if (!body) { UI.message({ texte: T("mot.vide") }); return champ.focus(); }
      if (gardees.some((r) => r.body === body)) return UI.message({ texte: t("deja") });
      const { ok, valeur } = await C.faire(b, (jj) => C.rpc("save", { body }, jj, FN), { relit: false, dit: t("gardee") });
      if (ok && valeur?.reply) { gardees = [...gardees, valeur.reply]; peindre(); }
    });
  }
  /** Toutes les réponses : les corriger, ou les supprimer. */
  function ranger(fini) {
    const d = C.feuille({ titre: t("titre"), attrs: { "data-reponses-liste": true }, contenu: "<div></div>", surFermeture: fini });
    if (!d) return;
    const zone = d.querySelector(".feuille-corps > div");
    const peindre = () => { zone.innerHTML = gardees.length ? P.liste(gardees.map((r) => `<div class="lig"><span class="c"><span class="t-texte co-consignes">${ecrire(r.body)}</span></span><span class="co-gestes">${ultra() ? UI.boutonIcone({ icone: "edit", nom: t("changer", { dit: court(r.body) }), attrs: { "data-reponse-changer": r.id } }) : ""}${UI.boutonIcone({ icone: "trash", nom: t("supprimer", { dit: court(r.body) }), attrs: { "data-reponse-supprimer": r.id } })}</span></div>`)) : P.phrase(t("aucune")); };
    peindre();
    d.addEventListener("click", async (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-reponse-changer], [data-reponse-supprimer]") : null;
      if (!(b instanceof HTMLButtonElement) || C.occupe()) return;
      const r = gardees.find((x) => x.id === (b.dataset.reponseChanger || b.dataset.reponseSupprimer));
      if (!r) return;
      if (b.dataset.reponseSupprimer) {
        const { ok } = await C.confirmer({ titre: t("supprimerTitre"), phrase: court(r.body), oui: t("supprimerOui"), danger: true }, (j) => C.rpc("delete", { id: r.id }, j, FN), { relit: false });
        if (ok) { gardees = gardees.filter((x) => x !== r); if (d.open) peindre(); }
        return;
      }
      C.formulaire({
        titre: t("changerTitre"), oui: T("enregistrer"), relit: false, corps: P.zone({ id: "co-reponse", nom: "reponse", libelle: T("mot.libelle"), valeur: r.body, max: 1000, requis: true, vide: T("mot.vide"), lignes: 5 }),
        avant: (f) => (String(f.get("reponse") || "").trim() ? "" : T("mot.vide")),
        envoyer: async (f, _d, j) => { const s = await C.rpc("save", { id: r.id, body: String(f.get("reponse")).replace(/\r\n/g, "\n").trim() }, j, FN); gardees = gardees.map((x) => (x.id === r.id ? s.reply : x)); },
        apres: () => { if (d.open) peindre(); },
      });
    });
  }
  C.reponses = { html, brancher, inserer };
}))(window);
