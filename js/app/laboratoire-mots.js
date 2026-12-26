/* TITAN · Ce que le laboratoire dit (mission N7, écrans HUMAN DESIGN III) : une réponse de js/core/laboratoire.js devient une question, un
   chiffre, une phrase, ce qui manque et un dessin. L'écran et le PDF lisent les mêmes mots. Aucune donnée n'est lue ici. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, V = root.TitanProgres;
  const { texte } = UI;
  const T = (cle, v) => texte(`laboratoire.${cle}`, v);
  const L = () => root.TitanLaboratoire, F = () => root.TitanFormat, S = () => root.TitanSports, G = () => root.TitanGraphiquesLabo, X = () => root.TITAN_TEXTES.laboratoire;
  const JOUR = 86400000, SORTIES = new Set(["coeur", "efforts", "pente"]);
  const nb = (v, d = 0) => F().number(v, d);
  const accents = (mot) => root.TITAN_TEXTES.accents[mot] || String(mot);

  /* ---------- Les valeurs ---------- */
  /** L'unité « allure » d'une composition dépend du sport : par kilomètre, par 100 m, ou en km/h. */
  const uniteDe = (u, sport) => (u !== "allure" ? u : L().familleDe(sport) === "nage" ? "min/100 m" : S().paceMode(sport) === "pace" ? "min/km" : "km/h");
  function valeur(unite, v, echelle) {
    if (typeof v !== "number" || !Number.isFinite(v)) return texte("commun.aucuneMesure");
    if (unite === "charge") return nb(v);
    if (unite === "/10") return T("unites.sur10", { n: nb(v, 1) });
    if (unite === "/5") return T("unites.sur5", { n: nb(v) });
    if (unite === "bpm") return T("unites.battements", { n: nb(v) });
    if (unite === "W") return T("unites.watts", { n: nb(v) });
    if (unite === "reps") return T("unites.reps", { n: v });
    if (unite === "cotation") return L().cotation(v, echelle);
    return V.valeur(unite, v);
  }
  /** Sous le dessin et sur l'axe, l'unité ne se répète pas. */
  const court = (unite, v, echelle) => valeur(unite, v, echelle).replace(/ ?(\/km|\/100 m|km\/h|sur 10|sur 5|battements|répétitions?|W)$/, "");
  /** « −14 s/km » : une différence garde son signe. Une allure se compte en secondes, puis en minutes. */
  function ecart(unite, e) {
    const signe = e > 0 ? "+" : e < 0 ? "−" : "", a = Math.abs(e), par = /^min(\/.*)$/.exec(unite)?.[1];
    if (par) { const s = Math.round(a * 60); return s < 60 ? `${signe}${s} s${par}` : `${signe}${valeur(unite, a)}`; }
    return `${signe}${valeur(unite, a)}`;
  }
  const sansSigne = (unite, e) => ecart(unite, Math.abs(e)).slice(e ? 1 : 0);
  const dureeMin = (n) => F().duration(n);
  const jourDe = (t, forme = { day: "numeric", month: "short" }) => new Date(t).toLocaleDateString("fr-FR", forme).replace(/^1(?= |$)/, "1er");
  const deCle = (cle) => new Date(`${cle}T12:00:00`).getTime();
  const enumerer = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${T("et")} ${xs[xs.length - 1]}`);
  const muscle = (m) => root.TITAN_TEXTES.exercices.muscles[m] || m;

  /** Le nom d'un groupe d'une composition : un jour, un mois, un sport, ou le mot noté sur la séance. */
  const groupe = (x, cle) => (x === "jour" ? X().jours[cle] : x === "mois" ? jourDe(deCle(`${cle}-15`), { month: "long", year: "numeric" }) : x === "sport" ? S().label(cle) : accents(cle));

  /* ---------- La réponse ---------- */
  const deuxMots = (r, cle) => (r.id === "force" && r.valeurs?.reps === null && X().reponses.force[`${cle}Reps`] ? `${cle}Reps` : cle);
  function reponse(r) {
    const v = r.valeurs || {}, u = r.dessin?.unite, [, fin] = (r.cle || "").split("."), R = (cle, x) => T(`reponses.${cle}`, x);
    const tendance = (nette) => ({ chiffre: nette ? ecart(u, v.ecart) : valeur(u, v.fin), suite: [R(nette ? "net" : "pasNet", { variation: sansSigne(u, v.variation) })] });
    switch (r.id) {
      case "rythme": return fin === "jours" ? { chiffre: "", phrase: R("rythme.jours", { n: v.jours }), suite: [] }
        : { chiffre: `${v.actives} ${T("sur")} ${v.semaines}`, phrase: R("rythme.semaines", v), suite: [v.creux ? R("rythme.creux", { n: v.creux }) : R("rythme.sansCreux")] };
      case "charge": return { chiffre: nb(v.semaine), phrase: R(`charge.${fin}`), suite: v.bas === undefined ? [] : [R("charge.bande", { bas: nb(v.bas), haut: nb(v.haut) })] };
      case "coeur": return fin === "valeur" ? { chiffre: "", phrase: R("coeur.valeur", v), suite: [] } : { ...tendance(r.etat === "net"), phrase: R(`coeur.${fin}`, v) };
      case "efforts": { const s = r.dessin.series[0].points, p = s[s.length - 1]; return { chiffre: valeur(u, p.v), phrase: R("efforts.lu", { duree: dureeMin(p.x) }), suite: [] }; }
      case "pente": return fin === "valeur" ? { chiffre: "", phrase: R("pente.valeur"), suite: [] } : { chiffre: ecart(u, v.surplus), phrase: R("pente.monter", v), suite: [] };
      case "force": { const cle = deuxMots(r, fin); return fin === "valeur" ? { chiffre: valeur(u, v.fin), phrase: R(`force.${cle}`), suite: [] } : { ...tendance(r.etat === "net"), phrase: R(`force.${cle}`) }; }
      case "muscles": return { chiffre: T("unites.series", { n: v.series }), phrase: R("muscles.lu", { muscle: muscle(v.plus) }), suite: [v.rien.length ? R("muscles.rien", { liste: v.rien.map((m) => V.minuscule(muscle(m))).join(", ") }) : R("muscles.tout")] };
      case "cotations": return { chiffre: v.meilleure, phrase: R(`cotations.${fin}`, v), suite: [] };
      case "nage": {
        if (!(v.series >= 3)) return fin === "valeur" ? { chiffre: v.fin === null ? "" : valeur(u, v.fin), phrase: R("nage.valeur"), suite: [] } : { ...tendance(r.etat === "net"), phrase: R(`nage.${fin}`) };
        return { chiffre: fin === "reguliere" ? valeur(u, v.premiere / 60) : fin === "varie" ? sansSigne(u, v.tendue / 60) : ecart(u, v.perte / 60), phrase: R(`nage.${fin}`), suite: [] };
      }
      case "cycle": {
        const d = r.dessin, avecPendant = d?.contre === "pendant" && ["mieux", "moins_bien"].includes(fin) ? `${fin}Pendant` : fin;
        return { chiffre: d?.apres.n && fin !== "valeur" ? valeur(u, d.apres.mediane, d.echelle) : "", phrase: R(`cycle.${avecPendant}`, d ? { mesure: R(`cycle.mesures.${d.mesure}`) } : {}), suite: r.etat === "net" && d.mieux && d.contre === "apres" ? [v.part >= 50 ? R("cycle.part", { n: v.part }) : R("cycle.partAvant", { n: 100 - v.part })] : [] };
      }
      case "jours": { const jour = X().jours[v.jour]; return fin === "prevu" ? { chiffre: `${v.faites} ${T("sur")} ${v.prevues}`, phrase: R("jours.prevu", { jour }), suite: [R("jours.prevuSuite", v)] } : { chiffre: `${v.seances} ${T("sur")} ${v.total}`, phrase: R(`jours.${fin}`, { jour }), suite: [] }; }
      case "sommeil": return { chiffre: "", phrase: R(`sommeil.${fin}`), suite: r.etat === "net" ? [R("cause")] : [] };
      case "equilibre": return { chiffre: T("unites.pourcent", { n: v.part }), phrase: R("equilibre.lu", { type: accents(v.type) }), suite: [] };
      default: {
        const d = r.dessin || {}, noms = d.groupes ? { haut: groupe(d.x, v.haut), bas: groupe(d.x, v.bas) } : {}, un = uniteDe(d.unite, r.sport);
        const chiffre = fin === "groupes_net" ? valeur(un, v.vhaut, d.echelle) : fin === "dates_plus" || fin === "dates_moins" ? (un === "cotation" ? valeur(un, v.fin, d.echelle) : ecart(un, v.ecart)) : "";
        return { chiffre, phrase: R(`composer.${fin}`, noms), suite: ["ensemble", "oppose"].includes(fin) ? [R("cause")] : [] };
      }
    }
  }
  const ACTIONS = { accord_sante: "accord", a_lire: "lire", seance: "noter", cycle: "planning" };
  const manque = (m) => (m ? { cle: m.cle, phrase: T(`manque.${m.cle === "temps_series" && m.valeurs.n ? "temps_recopies" : m.cle}`, m.valeurs), action: ACTIONS[m.cle] || "" } : null);
  /** Ce qui peut fausser chaque réponse, toujours dit, avant même d'avoir assez de séances. */
  const BIAIS = { coeur: ["parcours"], efforts: ["parcours", "gps"], pente: ["gps"], charge: ["ressenti"], cycle: ["autresCauses"], sommeil: ["vie", "ressenti"], muscles: ["muscle"], cotations: ["essais"], nage: [], force: [] };
  const raison = (cle) => T(`raisons.${cle}`);

  function question(r) {
    if (r.id === "composer") return "";
    const q = `analyses.${r.id}.question`;
    return r.id === "nage" && r.valeurs?.series >= 3 ? T(`${q}Series`) : r.id === "force" && r.valeurs && r.valeurs.reps === null ? T(`${q}Reps`) : T(q);
  }
  function detail(r) {
    const d = r.dessin, v = r.valeurs || {}, cle = `analyses.${r.id}.detail`;
    if (r.id === "composer") return "";
    if (r.etat === "rien" || !d) return T(`analyses.${r.id}.court`);
    if (r.id === "coeur") return T(cle, v);
    if (r.id === "nage" && v.series >= 3) return T(`${cle}Series`, { date: jourDe(d.seancesDetaillees.find((s) => s.id === d.seance).date, { day: "numeric", month: "long" }) });
    if (r.id === "force") { const nom = [v.nom, v.variante].filter(Boolean).join(", "); return v.reps === null ? T(`${cle}Reps`, { nom }) : T(cle, { nom, n: v.reps }); }
    if (r.id === "cotations") return T(cle, { echelle: v.echelle });
    if (r.id === "cycle") return T(cle, { titre: v.titre });
    return T(cle);
  }
  /** Tout ce que l'écran écrit d'une analyse. sport : celui de l'analyse, pour ses unités. */
  function dire(r) {
    const rien = r.etat === "rien" || r.etat === "refus", m = manque(r.manque), c = rien ? { chiffre: "", phrase: r.etat === "refus" ? T(`reponses.${r.cle}`) : m?.phrase || "", suite: [] } : reponse(r);
    return {
      question: question(r), detail: detail(r), ...c,
      base: r.n ? T(`base.${r.id === "sommeil" || (r.id === "composer" && r.dessin?.x === "sommeil") ? "semaines" : SORTIES.has(r.id) ? "sorties" : "seances"}`, { n: r.n }) : "",
      manque: m, detailManque: r.detail ? manque(r.detail).phrase : "",
      ecartees: (r.ecartees || []).map((e) => ({ nom: raison(e.raison), n: e.n })),
      prudence: [...(r.prudence || []).map((p) => T(`prudence.${p.cle}`, p.valeurs)), ...(rien ? [] : (BIAIS[r.id] || []).map((cle) => T(`prudence.${cle}`)))],
      comparaison: r.comparaison ? comparaison(r) : null,
    };
  }
  /** Deux périodes, dites en deux lignes et une phrase. */
  function comparaison(r) {
    const c = r.comparaison, n = r.semaines, ici = X().comparaison.ici[n], avant = X().comparaison.avant[n];
    if (!c.assez) return { lignes: [], phrase: T("comparaison.manque") };
    if (c.mieux && Array.isArray(c.mieux)) return { lignes: [], phrase: [c.mieux.length ? T("comparaison.mieux", { durees: `${enumerer(c.mieux)} min` }) : "", c.moins.length ? T("comparaison.moins", { durees: `${enumerer(c.moins)} min` }) : ""].filter(Boolean).join(" ") || T("comparaison.pareil") };
    if (!c.apres?.mediane) return { lignes: [], phrase: "" };
    return { lignes: [[ici, valeur(c.unite, c.apres.mediane)], [avant, valeur(c.unite, c.avant.mediane)]], phrase: T(c.net ? "comparaison.net" : "comparaison.pasNet") };
  }

  /* ---------- Le dessin ---------- */
  /** Trois dates sous un nuage : le départ, le milieu, la fin. Au-delà d'un an, le mois ne suffit plus. */
  function reperesDates(de, a) {
    const long = a - de > 80 * JOUR, forme = !long ? { day: "numeric", month: "short" } : a - de > 330 * JOUR ? { month: "short", year: "2-digit" } : { month: "short" };
    return a > de ? [de, (de + a) / 2, a].map((t) => ({ t, texte: jourDe(t, forme) })) : [{ t: de, texte: jourDe(de) }];
  }
  const troisSemaines = (debuts) => [0, Math.floor((debuts.length - 1) / 2), debuts.length - 1].filter((i, k, tous) => tous.indexOf(i) === k).map((index) => ({ index, texte: jourDe(deCle(debuts[index])) }));
  /** Une réponse devient { forme, ...ce qu'il faut pour la dessiner }. Le PDF lit la même chose. null : rien à dessiner. */
  function modele(r, { now = Date.now(), cycles = [] } = {}) {
    const d = r.dessin, sport = r.sport || null;
    if (!d) return null;
    const u = uniteDe(d.unite, sport), format = (v) => valeur(u, v, d.echelle), bref = (v) => court(u, v, d.echelle);
    if (d.barres) return { forme: "charge", barres: d.barres, bande: d.bande, format: (v) => nb(v), libelles: d.barres.map((b) => T("unites.semaine", { date: jourDe(deCle(b.debut)) })), dits: d.barres.map((b) => [b.partielle && b.valeur ? T("unites.partielle", { valeur: nb(b.valeur) }) : nb(b.valeur), b.encours ? T("unites.encours") : ""].filter(Boolean).join(", ")), reperes: troisSemaines(d.barres.map((b) => b.debut)) };
    if (d.semaines) {
      const dit = (s) => { const jours = s.jours.filter((j) => j?.ids.length), min = jours.reduce((n, j) => n + j.minutes, 0); return jours.length ? [T("unites.jours", { n: jours.length }), min ? dureeMin(min) : ""].filter(Boolean).join(", ") : T("unites.aucunJour"); };
      // Avant la première séance, il n'y a rien à montrer : le dessin garde alors six mois au moins.
      const vues = d.semaines.slice(Math.max(0, Math.min(d.semaines.findIndex((s) => s.jours.some(Boolean)), d.semaines.length - 26)));
      return { forme: "annee", semaines: vues, libelles: vues.map((s) => T("unites.semaine", { date: jourDe(deCle(s.debut)) })), valeurs: vues.map(dit), reperes: troisSemaines(vues.map((s) => s.debut)) };
    }
    if (d.axe) {
      const xs = [...new Set(d.series.flatMap((s) => s.points.map((p) => p.x)))].sort((a, b) => a - b), dire = (x) => (d.axe === "pente" ? T("unites.pourcent", { n: nb(x) }) : dureeMin(x)), n = r.semaines;
      if (!xs.length) return null;
      return { forme: "courbes", xs, mieux: d.mieux, unite: u, format, court: bref, libelles: xs.map(dire), series: d.series.map((s) => ({ nom: X().comparaison[s.cle === "avant" ? "avant" : "ici"][n], valeurs: xs.map((x) => s.points.find((p) => p.x === x)?.v ?? null) })), reperes: [0, Math.floor((xs.length - 1) / 2), xs.length - 1].filter((i, k, t) => t.indexOf(i) === k).map((index) => ({ index, texte: dire(xs[index]) })) };
    }
    if (d.niveaux) return { forme: "parts", lignes: d.niveaux.slice(0, 8).map((x) => ({ nom: x.label, valeur: x.reussites, texte: nb(x.reussites), dit: T("unites.passages", { n: x.reussites }) })), toutes: d.niveaux.map((x) => ({ nom: x.label, texte: T("unites.passages", { n: x.reussites }) })) };
    if (d.totaux) return { forme: "parts", lignes: d.lignes.map((m, i) => ({ nom: muscle(m), valeur: d.totaux[i], texte: nb(d.totaux[i]) })).filter((l, i) => d.lignes[i] !== "corps" || l.valeur).sort((a, b) => b.valeur - a.valeur) };
    if (d.parts) return { forme: "parts", lignes: d.parts.slice(0, 6).map((p) => ({ nom: accents(p.type), valeur: p.minutes, texte: dureeMin(p.minutes) })), toutes: d.parts.map((p) => ({ nom: accents(p.type), texte: `${dureeMin(p.minutes)}, ${V.valeur("seances", p.seances)}` })) };
    if (d.jours && d.cases) return { forme: "barres", valeurs: d.jours.map((j) => j.seances), libelles: X().jours.slice(), dits: d.jours.map((j) => [V.valeur("seances", j.seances), j.minutes ? dureeMin(j.minutes) : "", j.prevues ? T("unites.prevues", j) : ""].filter(Boolean).join(", ")), format: nb, ici: r.valeurs.jour, reperes: [0, 3, 6].map((index) => ({ index, texte: X().joursCourts[index] })) };
    if (d.avant && d.apres) return { forme: "groupes", mieux: d.mieux || "haut", format, groupes: [["avantCycle", d.avant], [d.contre === "pendant" ? "pendantCycle" : "apresCycle", d.apres]].filter(([, g]) => g.n).map(([cle, g]) => ({ nom: T(`graphiques.${cle}`), valeurs: g.points.map((p) => p.v), mediane: g.mediane, q1: g.q1, q3: g.q3 })) };
    if (d.groupes) return { forme: "groupes", mieux: u.startsWith("min/") ? "bas" : "haut", format, groupes: d.groupes.map((g) => ({ nom: groupe(d.x, g.cle), valeurs: g.points.map((p) => p.v), mediane: g.mediane, q1: g.q1, q3: g.q3 })) };
    if (r.id === "nage" && r.valeurs?.series >= 3) return { forme: "ligne", valeurs: d.series.map((s) => s.v / 60), inverse: true, unite: u, format, court: bref, libelles: d.series.map((s, k) => `${k + 1}. ${nb(s.m)} m`), reperes: [{ index: 0, texte: "1" }, { index: d.series.length - 1, texte: nb(d.series.length) }] };
    if (!d.points?.length) return null;
    if (r.id === "sommeil" || r.forme === "nuage" && r.id === "composer") {
      const ux = r.id === "sommeil" ? "/5" : uniteDe(d.uniteX, sport), uy = r.id === "sommeil" ? "/10" : u;
      return { forme: "croise", points: d.points, nomX: T(`composer.mesures.${d.x}`), nomY: T(`composer.mesures.${d.y}`), uniteX: ux, unite: uy, formatX: (v) => valeur(ux, v, d.echelle), formatY: (v) => valeur(uy, v, d.echelle), courtX: (v) => court(ux, v, d.echelle), courtY: (v) => court(uy, v, d.echelle), axes: T("graphiques.axes", { x: T(`composer.mesures.${d.x}`), y: T(`composer.mesures.${d.y}`) }) };
    }
    const de = d.points[0].t, a = Math.max(Number(new Date(now)), d.points[d.points.length - 1].t);
    return { forme: "nuage", points: d.points, mediane: d.mediane || [], bande: d.bande, de, a, mieux: d.mieux || (u.startsWith("min/") ? "bas" : "haut"), unite: u, format, court: bref, libelles: d.points.map((p) => jourDe(p.t)), reperes: reperesDates(de, a), jalons: r.id === "composer" ? [] : cycles.map((c) => ({ t: deCle(c.start), texte: c.title })).slice(-2) };
  }
  /** La phrase au-dessus du dessin est la question : le lecteur d'écran l'entend avec chaque valeur. */
  function dessiner(r, { niveau = 2, tableau = true, phrase = question(r), legende = "", now, cycles } = {}) {
    const m = modele(r, { now, cycles });
    if (!m) return "";
    const commun = { phrase, detail: legende, niveau, tableau, famille: r.sport ? S().familyOf(r.sport) : "" };
    if (m.forme === "parts") return UI.parts({ ...commun, lignes: m.lignes.map((l) => ({ ...l, famille: commun.famille || "mobilite" })) });
    if (m.forme === "barres") return UI.barres({ ...commun, ...m, enCours: false });
    if (m.forme === "ligne") return UI.ligne({ ...commun, ...m });
    return G()[m.forme]({ ...commun, ...m });
  }
  /** Toutes les valeurs d'un dessin, une par ligne : la feuille « Toutes les valeurs » et le PDF. */
  function rangs(r, options) {
    const m = modele(r, options);
    if (!m) return [];
    if (m.forme === "parts") return (m.toutes || m.lignes).map((l) => [l.nom, l.dit || l.texte]);
    if (m.forme === "groupes") return m.groupes.map((g) => [g.nom, `${m.format(g.mediane)}, ${V.valeur("seances", g.valeurs.length)}`]);
    if (m.forme === "croise") return [...m.points].sort((a, b) => a.x - b.x || a.y - b.y).map((p) => [m.formatX(p.x), m.formatY(p.y)]);
    if (m.forme === "nuage") return m.points.map((p, k) => [m.libelles[k], m.format(p.v)]).reverse();
    if (m.forme === "courbes") return m.xs.map((_, k) => [m.libelles[k], [m.series[0].valeurs[k] === null ? "" : m.format(m.series[0].valeurs[k]), m.series[1] && m.series[1].valeurs[k] !== null ? T("graphiques.avant", { valeur: m.format(m.series[1].valeurs[k]) }) : ""].filter(Boolean).join(", ")]);
    if (m.forme === "charge") return m.libelles.map((l, k) => [l, m.dits[k]]).reverse();
    if (m.forme === "ligne") return m.valeurs.map((v, k) => [m.libelles[k], m.format(v)]);
    if (m.forme === "barres") return m.libelles.map((l, k) => [l, m.dits[k]]);
    return m.libelles.map((l, k) => [l, m.valeurs[k]]).reverse();
  }
  const nomAnalyse = (id) => T(`analyses.${id}.nom`);

  root.TitanLaboMots = { valeur, court, ecart, uniteDe, dire, question, modele, dessiner, rangs, groupe, nomAnalyse, jourDe, reperesDates, accents };
  if (typeof module !== "undefined") module.exports = root.TitanLaboMots;
})(typeof window === "undefined" ? globalThis : window);
