/* TITAN · Analyse par discipline (HUMAN DESIGN III, lot L3 : PRO-03, PRO-18). Une page des Statistiques (/stats?mesure=discipline) :
   l'endurance sur des sorties comparables, la force par exercice et variante, l'escalade par échelle. Chaque mesure à côté de celle
   d'avant, puis les séances dont elle vient. Une valeur absente reste absente. Les nombres viennent du module commun avec l'application
   (js/core/discipline-analysis.js). */
(function (root) {
  "use strict";
  const UI = root.TitanUI, V = root.TitanProgres;
  const { ecrire, texte } = UI;
  const T = (cle, v) => texte(`progres.discipline.${cle}`, v), P = (cle, v) => texte(`progres.${cle}`, v);
  const A = () => root.TitanDisciplineAnalysis, D = () => root.TitanData;
  const logs = () => root.state?.history || [];
  const DISCIPLINES = ["endurance", "strength", "climbing"], SEMAINES = ["6", "12", "26"];
  const reglage = { discipline: "endurance", sport: "", groupe: "", semaines: "12", reference: "period" };

  const jour = (quand, now) => { const d = new Date(quand); return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) }).replace(/^1(?=\s)/, "1er"); };
  const blocs = () => (D()?.blocks?.() || []).filter((b) => b.start && b.end && b.state !== "removed");
  function referenceDe(id, connus) {
    if (id === "none") return null;
    const b = connus.find((x) => `block:${x.id}` === id);
    if (b) return { kind: "block", id: b.id, title: b.title, start: b.start, end: b.end };
    return id.startsWith("session:") ? { kind: "session", id: id.slice(8) } : { kind: "period" };
  }

  /** Tout ce que montre la page, à partir des réglages qui existent encore. */
  function lire(now = new Date()) {
    const { discipline } = reglage, connus = blocs();
    const sports = discipline === "endurance" ? A().sports(logs(), "endurance") : [];
    const sport = (sports.find((s) => s.sport === reglage.sport) || sports[0])?.sport;
    const groupes = A().groups(logs(), discipline, { sport });
    const groupe = (groupes.find((g) => g.id === reglage.groupe) || groupes[0])?.id;
    const options = { discipline, sport, group: groupe, now, weeks: Number(reglage.semaines) };
    // Les séances d'avant restent au choix, même quand l'une d'elles sert de référence.
    const avant = (A().view(logs(), { ...options, reference: { kind: "period" } })?.series || []).filter((p) => p.side !== "current");
    const references = [{ id: "period", libelle: T("semainesAvant", { n: reglage.semaines }) },
      ...connus.map((b) => ({ id: `block:${b.id}`, libelle: b.title, note: `${jour(`${b.start}T12:00:00`, now)} – ${jour(`${b.end}T12:00:00`, now)}` })),
      ...avant.map((p) => ({ id: `session:${p.id}`, libelle: jour(p.date, now), note: p.display })), { id: "none", libelle: T("sansComparer") }];
    const reference = references.some((r) => r.id === reglage.reference) ? reglage.reference : "period";
    return { now, sports, sport, groupes, groupe, references, reference, v: A().view(logs(), { ...options, reference: referenceDe(reference, connus) }) };
  }

  /** « ≈ 78 km, Chemin roulant » : deux informations au plus. Le sport se choisit déjà à côté, ou il est le seul. @param {{ label: string, sport: string }} g */
  function nomGroupe(g) {
    const dits = g.label.split(" · ");
    return (dits.length > 2 ? dits.filter((x) => x !== root.TitanSports.label(g.sport)) : dits).join(", ");
  }

  /** Les réglages de la page : son étiquette, la question de sa feuille, ses choix. */
  function reglages(p) {
    const seances = (n) => P("seances", { n });
    return [
      { id: "discipline", titre: T("choisir"), actif: reglage.discipline, options: DISCIPLINES.map((id) => ({ id, libelle: T(`noms.${id}`) })) },
      ...(p.sports.length > 1 ? [{ id: "sport", titre: P("choisirSport"), actif: p.sport, options: p.sports.map((s) => ({ id: s.sport, libelle: V.nomSport(s.sport), note: seances(s.sessions) })) }] : []),
      ...(p.groupe ? [{ id: "groupe", titre: T("choisirGroupe"), actif: p.groupe, options: p.groupes.map((g) => ({ id: g.id, libelle: nomGroupe(g), note: seances(g.sessions) })) }] : []),
      { id: "semaines", titre: P("choisirPeriode"), actif: reglage.semaines, options: SEMAINES.map((n) => ({ id: n, libelle: T("semaines", { n }) })) },
      ...(p.v?.group ? [{ id: "reference", titre: T("choisirReference"), actif: p.reference, options: p.references }] : []),
    ];
  }

  /** Une hausse ou une valeur stable se dit ; une baisse se lit dans les nombres (PRO-18). */
  const sens = (d) => (d === "better" ? T("enProgres") : d === "stable" ? T("stable") : "");
  function mesure(r, comparee) {
    const detail = [comparee && r.reference?.measured ? T("contre", { valeur: r.reference.display }) : "", comparee ? sens(r.direction) : "",
      r.current.measured < r.current.total ? T("mesureSur", { n: r.current.measured, sur: r.current.total }) : ""].filter(Boolean).join(", ");
    return UI.rangee({ titre: r.label.replace(/ \(médiane\)$/, ""), detail, complement: r.current.display, attrs: { "data-mesure": r.id } });
  }
  /** Ce qui manque à ce groupe pour comparer, en une phrase ; vide quand rien ne manque. */
  function manque(v) {
    const b = A().need(v);
    if (!b) return "";
    return ["duration", "grade"].includes(b.code) ? T(`manque.${b.code}`) : T(`manque.${b.code}.${b.discipline}`, b.code === "none" ? undefined : { n: b.want - b.have });
  }
  const partie = (titre, rangs) => (rangs.length ? `<section class="reponse"><h2 class="t-section">${ecrire(titre)}</h2>${rangs.join("")}</section>` : "");
  function html() {
    if (!A() || !logs().length) return "";
    const p = lire(), { v, now } = p;
    if (!v) return "";
    const puces = `<div class="puces">${reglages(p).map((r) => UI.filtre({ libelle: r.options.find((o) => o.id === r.actif)?.libelle || "", choix: true, attrs: { "data-reglage": r.id } })).join("")}</div>`;
    if (!v.group) return `<div data-analyse data-discipline="${UI.esc(v.discipline)}">${puces}<p class="t-texte" data-analyse-vide>${ecrire(manque(v))}</p></div>`;
    const comparee = v.reference?.status === "ok", phrase = manque(v) || (v.reference && !comparee ? T("rienAComparer") : "");
    const seance = (s) => UI.rangee({ titre: jour(s.date, now), complement: s.display, href: `/journal?session=${encodeURIComponent(s.id)}`, attrs: { "data-seance": s.id } });
    const niveau = (l) => UI.rangee({ titre: l.grade, complement: `${P("reussies", { n: l.done })}, ${T("tentees", { n: l.tried })}`, attrs: { "data-niveau": l.grade } });
    return `<div data-analyse data-discipline="${UI.esc(v.discipline)}" data-signature="${UI.esc(v.signature)}">${puces}
      ${phrase ? `<p class="t-secondaire" data-manque>${ecrire(phrase)}</p>` : ""}
      <section class="reponse" aria-label="${UI.esc(nomGroupe(v.group))}">${v.rows.map((r) => mesure(r, comparee)).join("")}</section>
      ${partie(T("parNiveau"), (v.levels?.current || []).map(niveau))}
      ${partie(P("mesure.seances"), v.series.filter((s) => s.side !== "reference").reverse().map(seance))}
      ${partie(T("seancesAvant"), v.series.filter((s) => s.side === "reference").reverse().map(seance))}</div>`;
  }

  /** Un choix redessine la page ; le focus revient à son étiquette. Changer de séances repart des semaines d'avant. */
  function bind(zone, rendre) {
    zone.addEventListener("click", async (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-reglage]") : null;
      if (!(b instanceof HTMLElement)) return;
      const quoi = b.dataset.reglage, r = reglages(lire()).find((x) => x.id === quoi);
      const id = r ? await UI.choisir({ titre: r.titre, options: r.options, actif: r.actif }) : null;
      if (id !== null) {
        reglage[quoi] = id;
        if (quoi === "discipline" || quoi === "sport") reglage.groupe = "";
        if (quoi !== "reference" && quoi !== "semaines") reglage.reference = "period";
        rendre();
      }
      /** @type {HTMLElement | null} */ (zone.querySelector(`[data-reglage="${quoi}"]`))?.focus({ preventScroll: true });
    });
  }

  root.TitanDiscipline = { html, bind };
})(window);
