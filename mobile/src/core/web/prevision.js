/* TITAN · Prévoir une séance un jour précis (HUMAN DESIGN III, lot L4) : une seule fois ou chaque semaine, une durée ou une distance ;
   la reporter, la retirer ; et lire la semaine ou le mois, le fait et le prévu sur la même ligne. Module pur, partagé avec l'application.
   Une séance posée une fois est écrite dans le programme de sa semaine (schedule.weeks[lundi].ref.days), que les versions publiées lisent
   déjà, et jour par jour à côté (weeks[lundi].poses), pour que deux appareils ou un programme ne l'effacent pas : js/core/week-plan.js.
   Une séance de chaque semaine passe par la semaine type. Une distance s'écrit au début du repère. */
(function (root) {
  "use strict";
  const W = () => root.TitanWeekPlan;
  const S = () => root.TitanSports;
  const NOTE = 80;
  const estJour = (k) => /^\d{4}-\d{2}-\d{2}$/.test(String(k)) && W().addDays(k, 0) === k;
  const copie = (v) => JSON.parse(JSON.stringify(v ?? {}));
  const pareil = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const echec = (code) => { throw new Error(`PREVISION_${code}`); };

  /* ---------- La mesure : des minutes, ou des kilomètres au début du repère ---------- */
  const EN_KM = /^(\d{1,3}(?:,\d{1,2})?) km(?: · (.*))?$/;
  /** @returns {{ minutes: number | null, note: string }} la forme gardée par le serveur */
  function ecrireMesure({ minutes = null, km = null, note = "" } = {}) {
    const libre = String(note || "").trim();
    const distance = Number(km) > 0 ? `${String(Math.round(Number(km) * 100) / 100).replace(".", ",")} km` : "";
    return { minutes: !distance && Number(minutes) > 0 ? Math.min(600, Math.round(Number(minutes))) : null, note: [distance, libre].filter(Boolean).join(" · ").slice(0, NOTE).trim() };
  }
  /** @returns {{ minutes: number | null, km: number | null, note: string }} */
  function lireMesure(prevue) {
    const minutes = Number(prevue?.minutes) > 0 ? Number(prevue.minutes) : null, note = String(prevue?.note || "");
    const lue = minutes ? null : EN_KM.exec(note);
    return lue ? { minutes: null, km: Number(lue[1].replace(",", ".")), note: lue[2] || "" } : { minutes, km: null, note };
  }

  /* ---------- Écrire dans une semaine ---------- */
  const courante = (today) => ({ current: W().weekOf(today) });
  const identite = (lundi, i) => `${lundi}/${i}`;
  const lire = (id) => { const m = /^(\d{4}-\d{2}-\d{2})\/([0-6])$/.exec(String(id || "")); return m ? { lundi: m[1], i: Number(m[2]) } : echec("SEANCE"); };
  const valeurDe = (p) => ({ sport: p.sport, minutes: p.minutes ?? null, note: p.note || "" });
  /** La pose qui dit la séance de ce jour, s'il y en a une. */
  const poseDe = (rec, id, prevue) => { const p = rec?.poses?.[id]; return p?.sport && prevue && pareil(valeurDe(p), prevue) ? p : null; };

  /** Le programme gardé de la semaine, prêt à changer : ses jours, ses décisions, ses poses. L'heure du programme déjà gardé ne bouge pas,
      pour que la fusion de deux appareils retrouve celui-ci. */
  function ouvrir(schedule, lundi, { today, at }) {
    const ref = W().reference(schedule, lundi, courante(today)), suite = copie(schedule);
    suite.weeks = suite.weeks && typeof suite.weeks === "object" && !Array.isArray(suite.weeks) ? suite.weeks : {};
    const garde = suite.weeks[lundi] || {}, conserve = ref.source === "week" && garde.ref, poses = { ...(garde.poses || {}) };
    // Le programme de la semaine s'écrit à l'instant : ce qui y était posé l'est encore.
    if (!conserve) for (const id of Object.keys(poses)) { if (poseDe(garde, id, ref.days[lire(id).i])) poses[id] = { ...poses[id], at }; else delete poses[id]; }
    const semaine = { v: W().VERSION, ref: conserve ? { ...garde.ref, days: copie(ref.days) } : { days: copie(ref.days), at, source: ref.source, ...(ref.block ? { block: ref.block } : {}) }, occ: { ...(garde.occ || {}) }, poses };
    suite.weeks[lundi] = semaine;
    return { suite, semaine };
  }

  /** Pose une séance un jour de sa semaine. Une place par jour prévu, sept par semaine : la place du jour si elle est libre, sinon une
      autre place libre, déplacée ce jour-là. Rien n'est écrasé. remplace : la place de la séance qu'on change. une : une seule fois. */
  function poser(schedule, jour, valeur, options, { remplace, une }) {
    const lundi = W().weekOf(jour), i = W().dayIndex(jour), { suite, semaine } = ouvrir(schedule, lundi, options);
    const { days } = semaine.ref, { occ, poses } = semaine, { at } = options;
    const decision = (k) => W().decisionOf(semaine, identite(lundi, k));
    const libre = (k) => !days[k] || decision(k)?.kind === "skip";
    const effacer = (k) => { if (occ[identite(lundi, k)]) occ[identite(lundi, k)] = { kind: "reset", at }; };
    const ecrire = (k, v, pose) => { days[k] = v; poses[identite(lundi, k)] = { ...v, at, ...pose }; };
    const nouvelle = (k) => { const avant = poses[identite(lundi, k)], sur = avant?.ne ? [avant.ne, ...(avant.sur || [])].slice(0, 6) : []; return { ne: at, ...(une ? { une } : {}), ...(sur.length ? { sur } : {}) }; };
    const origine = (p) => (p ? { ...(p.ne ? { ne: p.ne } : {}), ...(p.une ? { une: true } : {}), ...(p.sur ? { sur: p.sur } : {}) } : {});
    if (remplace !== undefined) {
      // La même séance, changée : une séance posée une fois le reste, sauf si on la veut maintenant chaque semaine.
      const o = origine(poseDe(semaine, identite(lundi, remplace), days[remplace]));
      if (!une) delete o.une;
      ecrire(remplace, valeur, o);
      if (remplace === i) effacer(remplace); else occ[identite(lundi, remplace)] = { kind: "move", at, day: jour, ...(o.ne ? { pour: o.ne } : {}) };
      return { schedule: suite, id: identite(lundi, remplace) };
    }
    let place = i;
    if (!libre(i)) {
      // Celle de ce jour est partie ailleurs : elle prend la place du jour où elle est, si cette place est libre.
      const d = decision(i), ailleurs = d?.day && d.day !== jour ? W().dayIndex(d.day) : -1;
      if (ailleurs >= 0 && libre(ailleurs)) {
        const partie = origine(poseDe(semaine, identite(lundi, i), days[i]));
        ecrire(ailleurs, d.sport && d.sport !== days[i].sport ? { sport: d.sport, minutes: null, note: "" } : days[i], partie);
        effacer(ailleurs);
      } else {
        place = W().freePlace(days, semaine, lundi);
        if (place < 0) echec("PLEINE");
      }
    }
    ecrire(place, valeur, nouvelle(place));
    if (place === i) effacer(place); else occ[identite(lundi, place)] = { kind: "move", at, day: jour, pour: at };
    return { schedule: suite, id: identite(lundi, place) };
  }

  /** Change un jour de la semaine type à partir d'un lundi. Les semaines à venir déjà gardées (une séance unique y est posée) suivent,
      sauf pour le jour où elles avaient autre chose. @returns {{ schedule: any, des: string }} des : le lundi où elle change vraiment */
  function changerType(schedule, i, valeur, { today, at }, from) {
    const { schedule: suite, appliesFrom } = W().editType(schedule, W().DAY_KEYS[i], valeur, { today, at, from }), apres = W().typeDays(suite)[i];
    for (const [lundi, s] of Object.entries(suite.weeks || {})) {
      if (lundi < appliesFrom || s?.ref?.block || !Array.isArray(s?.ref?.days)) continue;
      const id = identite(lundi, i), lue = W().reference(schedule, lundi, courante(today));
      if (lue.source !== "week" || poseDe(s, id, lue.days[i])?.une || !pareil(lue.days[i], W().typeReference(schedule, lundi, W().weekOf(today)).days[i])) continue;
      s.ref.days[i] = apres;
      s.poses = { ...(s.poses || {}), [id]: { ...(apres || { sport: null }), at } };
    }
    return { schedule: suite, des: appliesFrom };
  }

  /** La séance habituelle qui tient déjà ce jour de la semaine, autre que celle qu'on change. Une seule par jour : « chaque semaine »
      prendrait sa place, et cela se demande. @returns {{ sport: string, minutes: number | null, note: string } | null} */
  function occupante(schedule, { jour, sport, minutes = null, km = null, note = "", remplace = "" }) {
    const i = W().dayIndex(jour), tenue = W().typeReference(schedule, W().weekOf(jour)).days[i] || W().typeDays(schedule)[i];
    if (!tenue || pareil(tenue, { sport, ...ecrireMesure({ minutes, km, note }) })) return null;
    return remplace && lire(remplace).i === i && chaqueSemaine(schedule, remplace) ? null : tenue;
  }

  /** Prévoit une séance. chaque : ce jour-là, puis toutes les semaines. remplace : l'identité de la séance prévue qu'on modifie.
      remplacer : la séance habituelle de ce jour laisse sa place. @returns {{ schedule: any, id: string, des: string | null }} */
  function prevoir(schedule, { jour, sport, minutes = null, km = null, note = "", chaque = false, remplace = "", remplacer = false }, { today, at = new Date().toISOString() }) {
    if (!estJour(jour)) echec("JOUR");
    if (jour < today) echec("PASSE");
    if (!sport || (root.SPORTS_CONFIG && !root.SPORTS_CONFIG[sport])) echec("SPORT");
    const valeur = { sport, ...ecrireMesure({ minutes, km, note }) }, i = W().dayIndex(jour), options = { today, at };
    const ancienne = remplace ? lire(remplace) : null, lundi = W().weekOf(jour), autreSemaine = Boolean(ancienne) && ancienne.lundi !== lundi;
    let suite = schedule, des = null, place = ancienne && !autreSemaine ? ancienne.i : undefined;
    if (chaque) {
      const tenue = occupante(suite, { jour, sport, minutes, km, note, remplace });
      if (tenue && !remplacer) echec("OCCUPEE");
      if (ancienne && ancienne.i !== i && chaqueSemaine(suite, remplace)) suite = changerType(suite, ancienne.i, null, options, lundi).schedule;
      ({ schedule: suite, des } = changerType(suite, i, valeur, options, lundi));
      const jours = W().reference(suite, lundi, courante(today)).days, decidee = W().decisionOf(suite.weeks?.[lundi], identite(lundi, i));
      if (!ancienne && !decidee && pareil(jours[i], W().typeDays(suite)[i])) return { schedule: suite, id: identite(lundi, i), des };
      if (!ancienne && !decidee && tenue && pareil(jours[i], tenue)) place = i;
    }
    if (autreSemaine) suite = retirer(suite, remplace, options).schedule;
    return { ...poser(suite, jour, valeur, options, { remplace: place, une: !chaque }), des };
  }

  /** Retire une séance prévue : cette fois, ou aussi toutes les suivantes. */
  function retirer(schedule, id, { today, at = new Date().toISOString(), chaque = false }) {
    const { lundi, i } = lire(id);
    const { schedule: suite, des } = chaque ? changerType(schedule, i, null, { today, at }, lundi) : { schedule, des: null };
    const encore = W().reference(suite, lundi, courante(today)).days[i];
    return { schedule: encore ? W().decide(suite, id, { kind: "skip" }, { today, at }) : suite, des };
  }

  /** « Annuler » : la séance prévue retrouve la décision qu'elle avait dans `avant`, le planning d'avant le geste. */
  function retablir(schedule, id, avant, { today, at = new Date().toISOString() }) {
    const d = W().decisionOf(avant?.weeks?.[lire(id).lundi], id);
    return { schedule: W().decide(schedule, id, d ? { kind: d.kind, day: d.day, sport: d.sport, session: d.session } : { kind: "reset" }, { today, at }) };
  }

  /** Reporte une séance prévue. Dans la même semaine, elle garde son identité ; dans une autre, elle y est posée avec ses mesures. */
  function reporter(schedule, id, jour, { today, at = new Date().toISOString() }) {
    if (!estJour(jour)) echec("JOUR");
    if (jour < today) echec("PASSE");
    const { lundi, i } = lire(id), prevue = W().reference(schedule, lundi, courante(today)).days[i] || echec("SEANCE");
    const d = W().decisionOf(schedule?.weeks?.[lundi], id), autreSport = d?.kind === "replace" && d.sport !== prevue.sport ? d.sport : null;
    if (W().weekOf(jour) !== lundi) {
      const suite = W().decide(schedule, id, { kind: "skip" }, { today, at });
      return poser(suite, jour, autreSport ? { sport: autreSport, minutes: null, note: "" } : prevue, { today, at }, { une: true });
    }
    const decision = autreSport ? { kind: "replace", sport: autreSport, day: jour } : W().dayIndex(jour) === i ? { kind: "reset" } : { kind: "move", day: jour };
    return { schedule: W().decide(schedule, id, decision, { today, at }), id };
  }

  /** La séance vient-elle de la semaine type, donc de chaque semaine ? Un programme écrit ses propres jours : les siennes n'en viennent pas. */
  function chaqueSemaine(schedule, id) {
    const { lundi, i } = lire(id), lue = W().reference(schedule, lundi), prevue = lue.days[i];
    if (!prevue || lue.block || poseDe(schedule?.weeks?.[lundi], id, prevue)?.une) return false;
    return pareil(prevue, W().typeDays(schedule)[i]) || pareil(prevue, W().typeReference(schedule, lundi).days[i]);
  }
  /** Ce jour est-il dans une semaine de programme ? */
  const enProgramme = (schedule, jour) => Boolean(estJour(jour) && W().reference(schedule, W().weekOf(jour)).block);
  /** Un programme tient-il une des semaines à partir de ce jour ? La semaine type y attend sa fin. */
  function programmeApres(schedule, jour) {
    for (let n = 0, lundi = W().weekOf(jour); n < 60; n++, lundi = W().addDays(lundi, 7)) { const b = W().blockAt(schedule, lundi); if (b && !b.removed) return true; }
    return false;
  }

  /* ---------- Lire ---------- */
  const ETATS = { planned: "avenir", today: "aujourdhui", missed: "manquee", paused: "pause" };
  function ecrirePrevue(o, today) {
    const autre = o.effective.sport !== o.planned.sport, mesure = autre ? { minutes: null, km: null, note: "" } : lireMesure(o.planned);
    const etat = ETATS[o.status] || (o.effective.day < today ? "manquee" : o.effective.day === today ? "aujourdhui" : "avenir");
    return { id: o.id, jour: o.effective.day, sport: o.effective.sport, ...mesure, titre: mesure.note || S().label(o.effective.sport), etat, candidats: o.candidates };
  }

  /** Les sept jours d'une semaine lue par week-plan : ce qui est fait, puis ce qui reste. Une séance retirée n'y est plus.
      faites : toutes celles du carnet ; prevues : celles du programme ; restantes : aujourd'hui et après ; enPlus : faites sans être prévues. */
  function semaine(vue, logs, { today, zone }) {
    const parId = new Map((logs || []).map((l) => [W().sessionId(l), l])), relie = new Map();
    for (const o of vue.occurrences) if (o.status === "done") relie.set(o.link.session, o);
    const toutes = [...vue.occurrences.filter((o) => o.status === "done").map((o) => ({ id: o.link.session, day: o.actual.day })), ...vue.extra];
    const prevues = vue.occurrences.filter((o) => o.status !== "done" && o.status !== "skipped").map((o) => ecrirePrevue(o, today));
    const heure = (l) => Date.parse(l?.date) || 0;
    const jours = [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const jour = W().addDays(vue.week, i);
      const faites = toutes.filter((s) => s.day === jour && parId.has(s.id)).map((s) => ({ log: parId.get(s.id), prevue: relie.get(s.id)?.id || "" })).sort((a, b) => heure(a.log) - heure(b.log));
      return { jour, index: i, aujourdhui: jour === today, passe: jour < today, faites, prevues: prevues.filter((p) => p.jour === jour) };
    });
    const faites = jours.reduce((n, j) => n + j.faites.length, 0);
    return { lundi: vue.week, zone, jours, faites, prevues: relie.size + prevues.length, restantes: prevues.filter((p) => p.etat === "aujourdhui" || p.etat === "avenir").length, enPlus: faites - relie.size };
  }

  /** Les semaines entières d'un mois (« 2026-12 »). Une semaine passée ne montre que ce qui est fait. */
  function mois(schedule, logs, { mois: cle, today, zone, pauses = [] }) {
    const premier = `${cle}-01`;
    if (!estJour(premier)) echec("JOUR");
    const semaines = [];
    for (let lundi = W().weekOf(premier); lundi < premier || lundi.startsWith(cle); lundi = W().addDays(lundi, 7)) {
      const s = semaine(W().week(schedule, logs, { week: lundi, today, zone, pauses }), logs, { today, zone }), finie = W().addDays(lundi, 6) < W().weekOf(today);
      semaines.push(s.jours.map((j) => ({ ...j, dehors: !j.jour.startsWith(cle), prevues: finie ? [] : j.prevues })));
    }
    const dedans = semaines.flat().filter((j) => !j.dehors);
    return { mois: cle, semaines, faites: dedans.reduce((n, j) => n + j.faites.length, 0), prevues: dedans.reduce((n, j) => n + j.prevues.filter((p) => p.etat === "aujourdhui" || p.etat === "avenir").length, 0) };
  }

  const api = { ecrireMesure, lireMesure, occupante, prevoir, retirer, retablir, reporter, chaqueSemaine, enProgramme, programmeApres, semaine, mois };
  root.TitanPrevision = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
