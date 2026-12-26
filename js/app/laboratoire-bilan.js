/* TITAN · La feuille du bilan (mission N7, écrans HUMAN DESIGN III) : quelle période, quelle question, quel mot. Le contenu du PDF est dans
   js/core/laboratoire-bilan.js, commun avec l'application. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, M = root.TitanLaboMots, DO = root.TitanLaboDonnees, L = root.TitanLaboratoire;
  const { ecrire, texte } = UI;
  const T = (cle, v) => texte(`laboratoire.${cle}`, v);
  const logs = () => root.state?.history || [], compte = () => String(root.state?.user?.id || "");
  const B = root.TitanLaboBilanCommun.creer({ h: M.h, M, insecables: UI.insecables, c: { logs, disposition: DO.disposition, plus: DO.plus, cycles: DO.cycles, contexte: DO.contexte } });
  const { periodes, dates, questions, questionDe, nomDe, faire } = B;

  function telecharger({ nom, octets }) {
    const url = URL.createObjectURL(new Blob([octets], { type: "application/pdf" })), a = Object.assign(document.createElement("a"), { href: url, download: nom });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function ouvrir({ sport = null, ids = [] } = {}) {
    if (!DO.plus()) return UI.feuille({ titre: T("bilan.titre"), contenu: `<p class="t-texte">${ecrire(T("bilan.offre"))}</p>${UI.bouton({ libelle: T("voirPlus"), genre: "second", href: "/profile#titan-plus" })}` });
    const de = compte(), liste = periodes();
    let p = B.premiere(sport, liste), question = questionDe(sport, p, ids), choisie = false;
    const motDe = () => B.motDe(sport, p);
    const rangeeQuestion = () => UI.rangee({ titre: T("bilan.question"), complement: nomDe(question), action: true, attrs: { "data-question": true, "aria-haspopup": "dialog" } });
    const d = UI.feuille({ titre: T("bilan.titre"), contenu: `<form class="lab-bilan" novalidate>${UI.choix({ nom: T("bilan.quel"), options: liste.map((x) => ({ id: x.id, libelle: x.nom, note: dates(x) })), actif: p.id, liste: true })}
      <div data-la-question>${rangeeQuestion()}</div>
      <div class="lab-mot"><label class="t-ligne" for="mot-bilan">${ecrire(T("bilan.commentaire"))}</label><textarea id="mot-bilan" class="lab-texte" rows="4" maxlength="${L.MAX.commentaire}" aria-describedby="mot-aide">${UI.esc(motDe())}</textarea><p class="t-secondaire" id="mot-aide">${ecrire(T("bilan.commentaireAide"))}</p></div>
      <p class="t-texte" role="alert" data-panne></p>${UI.bouton({ libelle: T("bilan.creer"), icone: "download", envoi: true })}</form>` });
    const champ = /** @type {HTMLTextAreaElement} */ (d.querySelector("textarea")), panne = (t) => { d.querySelector("[data-panne]").innerHTML = t ? ecrire(t) : ""; };
    const redire = () => { d.querySelector("[data-la-question]").innerHTML = rangeeQuestion(); };
    d.addEventListener("titan:choix", (e) => {
      const avant = motDe();
      p = liste.find((x) => x.id === /** @type {CustomEvent} */ (e).detail.choix) || p;
      if (champ.value === avant) champ.value = motDe();
      if (!choisie) { question = questionDe(sport, p, ids); redire(); }
      panne("");
    });
    d.addEventListener("click", async (e) => {
      if (!(e.target instanceof Element) || !e.target.closest("[data-question]")) return;
      const x = await UI.choisir({ titre: T("bilan.choisirQuestion"), options: questions(sport).map((id) => ({ id, libelle: nomDe(id) })), actif: question });
      if (x === null || !d.open || de !== compte()) return;
      question = x; choisie = true; redire();
      /** @type {HTMLElement} */ (d.querySelector("[data-question]")).focus({ preventScroll: true });
    });
    d.querySelector("form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (de !== compte()) return d.close();
      if (!L.enBref(logs(), { ...p, sport }).seances) return panne(T("bilan.vide"));
      try { telecharger(faire({ sport, periode: p, question, mot: champ.value, ids })); } catch { return panne(T("bilan.rate")); }
      try { DO.changer((x) => L.disposition.noterBilan(x, { question, sport: sport || "tous", commentaire: champ.value, le: p.du })); } catch { /* l'appareil est plein : le PDF, lui, est fait */ }
      d.close();
      UI.message({ texte: T("bilan.pret") });
    });
    return d;
  }

  root.TitanLaboBilan = { periodes, dates, questionDe, faire, ouvrir };
  if (typeof module !== "undefined") module.exports = root.TitanLaboBilan;
})(typeof window === "undefined" ? globalThis : window);
