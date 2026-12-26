/* TITAN · Le bilan du laboratoire (mission N7, écrans HUMAN DESIGN III) : une période, une question, le mot de l'athlète, un PDF.
   Il s'écrit sur l'appareil : rien n'est envoyé. Il reprend les analyses mises en premier. Le suivant s'ouvre sur la même question. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, V = root.TitanProgres, M = root.TitanLaboMots, DO = root.TitanLaboDonnees, L = root.TitanLaboratoire, F = root.TitanFormat;
  const { ecrire, texte } = UI;
  const T = (cle, v) => texte(`laboratoire.${cle}`, v);
  const logs = () => root.state?.history || [], compte = () => String(root.state?.user?.id || "");
  const long = { day: "numeric", month: "long", year: "numeric" };
  const midi = (cle) => new Date(`${cle}T12:00:00`);

  /** Ce mois-ci, le mois dernier, puis les trois derniers cycles. du et au : des jours, compris. */
  function periodes(now = new Date()) {
    const mois = (recul) => { const d = new Date(now.getFullYear(), now.getMonth() - recul, 1, 12), nom = M.jourDe(d, { month: "long", year: "numeric" });
      return { id: `mois-${F.dateKey(d).slice(0, 7)}`, du: F.dateKey(d), au: F.dateKey(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)), nom: recul ? UI.insecables(nom[0].toUpperCase() + nom.slice(1)) : T("bilan.ceMois"), titre: T(/^[aeiouy]/.test(nom) ? "bilan.moisEnVoyelle" : "bilan.moisEn", { periode: nom }), fichier: F.dateKey(d).slice(0, 7), cycle: null }; };
    return [mois(0), mois(1), ...DO.cycles(now).slice(0, 3).map((c) => ({ id: c.id, du: c.start, au: c.end, nom: c.title, titre: T("bilan.cycleDe", { titre: c.title }), fichier: `cycle-${c.start}`, cycle: c.id }))];
  }
  /** « Du 1er au 31 décembre 2026 » : ce que les deux jours ont en commun ne s'écrit qu'une fois. */
  const dates = (p) => {
    const memeAn = p.du.slice(0, 4) === p.au.slice(0, 4), memeMois = p.du.slice(0, 7) === p.au.slice(0, 7);
    return T("bilan.du", { du: M.jourDe(midi(p.du), memeMois ? { day: "numeric" } : memeAn ? { day: "numeric", month: "long" } : long), au: M.jourDe(midi(p.au), long) });
  };
  const composition = (id) => DO.disposition().compositions.find((c) => c.id === id);
  const nomDe = (id) => composition(id)?.nom || M.nomAnalyse(id);
  /** Les questions possibles : celles du sport, puis les compositions gardées. */
  const questions = (sport) => [...L.disposition.ordre(DO.disposition(), sport, { plus: DO.plus() }), ...DO.disposition().compositions.map((c) => c.id)];
  /** Celle du dernier bilan, si elle existe encore ici ; pour un cycle, ce qui a changé après lui ; sinon la première. */
  function questionDe(sport, p, ids) {
    const d = DO.disposition().bilan, la = questions(sport);
    if (d && d.sport === (sport || "tous") && la.includes(d.question)) return d.question;
    return p.cycle && la.includes("cycle") ? "cycle" : ids[0] || la[0];
  }

  /** Une analyse, prête pour le papier. fin : le bilan d'un mois passé ne connaît pas la suite. */
  function section(id, sport, p, fin) {
    const c = composition(id), semaines = L.disposition.periodeDe(DO.disposition(), sport);
    const r = c ? L.composer(c.def, DO.contexte({ sport: null, semaines: c.def.semaines, now: fin })) : L.analyser(id, DO.contexte({ sport, semaines, pour: id, now: fin, cycle: p.cycle, comparer: L.ANALYSES[id].comparer && !p.cycle }));
    const d = M.dire(r);
    return { question: c?.nom || d.question, detail: d.detail, modele: M.modele(r, { now: fin }), chiffre: d.chiffre, textes: [d.phrase, ...d.suite], discrets: [d.base, d.manque?.phrase, d.detailManque, ...d.prudence], lignes: d.comparaison?.lignes || [], phraseLignes: d.comparaison?.phrase || "", vide: r.etat === "rien" || r.etat === "refus" };
  }
  /** Le fichier. ids : les analyses de l'écran ; la question passe devant. Une analyse sans réponse ne prend pas de place, sauf la question. */
  function faire({ sport, periode: p, question, mot = "", ids = [], now = new Date() }) {
    const bout = new Date(midi(p.au).getTime() + 43199000), fin = bout < now ? bout : now, b = L.enBref(logs(), { du: p.du, au: p.au, sport, now });
    const sections = [...new Set([question, ...ids])].slice(0, 4).map((id) => ({ id, ...section(id, sport, p, fin) })).filter((s) => s.id === question || !s.vide);
    const octets = root.TitanBilanPdf.creer({
      langue: "fr", titre: UI.insecables(p.titre), periode: UI.insecables(sport ? T("bilan.sportDe", { sport: root.TitanSports.label(sport), periode: dates(p) }) : dates(p)),
      bref: [[T("bilan.seances"), F.number(b.seances)], [T("bilan.temps"), b.minutes ? V.valeur("min", b.minutes) : "0"], [T("bilan.jours"), F.number(b.jours)]],
      note: b.sansDuree ? T("bilan.sansDuree", { n: b.sansDuree }) : "", motTitre: T("bilan.commentaire"), mot, sections,
      pied: T("bilan.pied", { date: M.jourDe(now, long) }),
    });
    return { nom: T("bilan.fichier", { periode: p.fichier }), octets, seances: b.seances };
  }
  function telecharger({ nom, octets }) {
    const url = URL.createObjectURL(new Blob([octets], { type: "application/pdf" })), a = Object.assign(document.createElement("a"), { href: url, download: nom });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function ouvrir({ sport = null, ids = [] } = {}) {
    if (!DO.plus()) return UI.feuille({ titre: T("bilan.titre"), contenu: `<p class="t-texte">${ecrire(T("bilan.offre"))}</p>${UI.bouton({ libelle: T("voirPlus"), genre: "second", href: "/profile#titan-plus" })}` });
    const de = compte(), liste = periodes(), garde = DO.disposition().bilan, memeSport = garde && garde.sport === (sport || "tous");
    let p = liste.find((x) => L.enBref(logs(), { ...x, sport }).seances) || liste[0], question = questionDe(sport, p, ids), choisie = false;
    const motDe = () => (memeSport && garde.le === p.du ? garde.commentaire : "");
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
