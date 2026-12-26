/* TITAN · Le bilan du laboratoire (mission N7) : une période, une question, le mot de l'athlète, un PDF. Il s'écrit sur l'appareil, rien n'est
   envoyé. Il reprend les analyses mises en premier ; le suivant s'ouvre sur la même question. Commun au site et à l'application : chacun apporte
   ses mots (h, M : js/core/laboratoire-mots.js) et sa lecture du compte (c). La mise en page est dans js/core/bilan-pdf.js.
   c : { logs(), disposition(), plus(), cycles(now), contexte(demande) }. */
(function (root) {
  "use strict";
  const L = () => root.TitanLaboratoire, F = () => root.TitanFormat;
  const LONG = { day: "numeric", month: "long", year: "numeric" };
  const midi = (cle) => new Date(`${cle}T12:00:00`);

  /** langue : « fr », « en » ou « de ». insecables : ce qui ne se coupe pas en fin de ligne. */
  function creer({ h, M, c, langue = "fr", insecables = (t) => t }) {
    const { T } = h;
    /** Ce mois-ci, le mois dernier, puis les trois derniers cycles. du et au : des jours, compris. */
    function periodes(now = new Date()) {
      const mois = (recul) => { const d = new Date(now.getFullYear(), now.getMonth() - recul, 1, 12), nom = M.jourDe(d, { month: "long", year: "numeric" }), cle = F().dateKey(d);
        return { id: `mois-${cle.slice(0, 7)}`, du: cle, au: F().dateKey(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)), nom: recul ? insecables(nom[0].toUpperCase() + nom.slice(1)) : T("bilan.ceMois"), titre: T(/^[aeiouy]/i.test(nom) ? "bilan.moisEnVoyelle" : "bilan.moisEn", { periode: nom }), fichier: cle.slice(0, 7), cycle: null }; };
      return [mois(0), mois(1), ...c.cycles(now).slice(0, 3).map((x) => ({ id: x.id, du: x.start, au: x.end, nom: x.title, titre: T("bilan.cycleDe", { titre: x.title }), fichier: `cycle-${x.start}`, cycle: x.id }))];
    }
    /** « Du 1er au 31 décembre 2026 » : ce que les deux jours ont en commun ne s'écrit qu'une fois, là où la langue le permet. */
    const dates = (p) => {
      const memeAn = p.du.slice(0, 4) === p.au.slice(0, 4), memeMois = langue === "fr" && p.du.slice(0, 7) === p.au.slice(0, 7);
      return T("bilan.du", { du: M.jourDe(midi(p.du), memeMois ? { day: "numeric" } : memeAn ? { day: "numeric", month: "long" } : LONG), au: M.jourDe(midi(p.au), LONG) });
    };
    const composition = (id) => c.disposition().compositions.find((x) => x.id === id);
    const nomDe = (id) => composition(id)?.nom || M.nomAnalyse(id);
    /** Les questions possibles : celles du sport, puis les compositions gardées. */
    const questions = (sport) => [...L().disposition.ordre(c.disposition(), sport, { plus: c.plus() }), ...c.disposition().compositions.map((x) => x.id)];
    /** Celle du dernier bilan, si elle existe encore ici ; pour un cycle, ce qui a changé après lui ; sinon la première. */
    function questionDe(sport, p, ids) {
      const d = c.disposition().bilan, la = questions(sport);
      if (d && d.sport === (sport || "tous") && la.includes(d.question)) return d.question;
      return p.cycle && la.includes("cycle") ? "cycle" : ids[0] || la[0];
    }
    /** Le mot déjà écrit pour cette période, s'il y en a un. */
    const motDe = (sport, p) => { const d = c.disposition().bilan; return d && d.sport === (sport || "tous") && d.le === p.du ? d.commentaire : ""; };
    /** La première période qui a une séance ; à défaut, ce mois-ci. */
    const premiere = (sport, liste) => liste.find((p) => L().enBref(c.logs(), { ...p, sport }).seances) || liste[0];

    /** Une analyse, prête pour le papier. fin : le bilan d'un mois passé ne connaît pas la suite. */
    function section(id, sport, p, fin) {
      const x = composition(id), semaines = L().disposition.periodeDe(c.disposition(), sport);
      const r = x ? L().composer(x.def, c.contexte({ sport: null, semaines: x.def.semaines, now: fin })) : L().analyser(id, c.contexte({ sport, semaines, pour: id, now: fin, cycle: p.cycle, comparer: L().ANALYSES[id].comparer && !p.cycle }));
      const d = M.dire(r);
      const vide = r.etat === "rien" || r.etat === "refus", jours = vide || id === "cycle" ? "" : `${dates({ du: r.du, au: F().dateKey(fin) })}.`; // l'analyse lit plus loin que le mois annoncé
      return { question: x?.nom || d.question, detail: d.detail, modele: M.modele(r, { now: fin }), chiffre: d.chiffre, textes: [d.phrase, ...d.suite], discrets: [jours, d.base, d.manque?.phrase, d.detailManque, ...d.prudence], lignes: d.comparaison?.lignes || [], phraseLignes: d.comparaison?.phrase || "", vide };
    }
    /** Le fichier. ids : les analyses de l'écran ; la question passe devant. Une analyse sans réponse ne prend pas de place, sauf la question. */
    function faire({ sport, periode: p, question, mot = "", ids = [], now = new Date() }) {
      const bout = new Date(midi(p.au).getTime() + 43199000), fin = bout < now ? bout : now, b = L().enBref(c.logs(), { du: p.du, au: p.au, sport, now });
      const sections = [...new Set([question, ...ids])].slice(0, 4).map((id) => ({ id, ...section(id, sport, p, fin) })).filter((s) => s.id === question || !s.vide);
      const octets = root.TitanBilanPdf.creer({
        langue, titre: insecables(p.titre), periode: insecables(sport ? T("bilan.sportDe", { sport: h.sport(sport), periode: dates(p) }) : dates(p)),
        bref: [[T("bilan.seances"), h.nombre(b.seances)], [T("bilan.temps"), b.minutes ? h.valeur("min", b.minutes) : "0"], [T("bilan.jours"), h.nombre(b.jours)]],
        note: b.sansDuree ? T("bilan.sansDuree", { n: b.sansDuree }) : "", motTitre: T("bilan.commentaire"), mot, sections,
        pied: T("bilan.pied", { date: M.jourDe(now, LONG) }),
      });
      return { nom: T("bilan.fichier", { periode: p.fichier }), octets, seances: b.seances };
    }
    return { periodes, dates, questions, questionDe, nomDe, motDe, premiere, faire };
  }

  root.TitanLaboBilanCommun = { creer };
  if (typeof module !== "undefined") module.exports = root.TitanLaboBilanCommun;
})(typeof window === "undefined" ? globalThis : window);
