/* TITAN · Prévoir une séance un jour précis (HUMAN DESIGN III, lot L4) : une seule fois ou chaque semaine, une durée ou une distance ;
   la reporter, la retirer ; et lire la semaine ou le mois, le fait et le prévu sur la même ligne. Module pur, partagé avec l'application.
   Il n'ajoute aucune donnée : une séance posée une fois est écrite dans le programme de sa semaine (schedule.weeks[lundi].ref.days), que
   js/core/week-plan.js lit déjà ; une séance de chaque semaine passe par la semaine type. Une distance s'écrit au début du repère. */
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
  /** Le programme gardé de la semaine, prêt à changer : ses jours, ses décisions. L'heure du programme déjà gardé ne bouge pas, pour
      que la fusion de deux appareils retrouve celui-ci. */
  function ouvrir(schedule, lundi, { today, at }) {
    const ref = W().reference(schedule, lundi, { current: W().weekOf(today) }), suite = copie(schedule);
    suite.weeks = suite.weeks && typeof suite.weeks === "object" && !Array.isArray(suite.weeks) ? suite.weeks : {};
    const garde = suite.weeks[lundi] || {};
    const conserve = ref.source === "week" && garde.ref;
    const semaine = { v: W().VERSION, ref: conserve ? { ...garde.ref, days: copie(ref.days) } : { days: copie(ref.days), at, source: ref.source, ...(ref.block ? { block: ref.block } : {}) }, occ: { ...(garde.occ || {}) } };
    suite.weeks[lundi] = semaine;
    return { suite, semaine };
  }
  const identite = (lundi, i) => `${lundi}/${i}`;
  const lire = (id) => { const m = /^(\d{4}-\d{2}-\d{2})\/([0-6])$/.exec(String(id || "")); return m ? { lundi: m[1], i: Number(m[2]) } : echec("SEANCE"); };
  const vive = (d) => (d && d.kind !== "reset" ? d : null);

  /** Pose une séance un jour de sa semaine. Une place par jour prévu, sept par semaine : la place du jour si elle est libre, sinon une
      autre place libre, déplacée ce jour-là. Rien n'est écrasé. */
  function poser(schedule, jour, valeur, options, remplace) {
    const lundi = W().weekOf(jour), i = W().dayIndex(jour), { suite, semaine } = ouvrir(schedule, lundi, options);
    const { days } = semaine.ref, occ = semaine.occ;
    const decision = (k) => vive(occ[identite(lundi, k)]);
    const libre = (k) => !days[k] || decision(k)?.kind === "skip";
    const effacer = (k) => { if (occ[identite(lundi, k)]) occ[identite(lundi, k)] = { kind: "reset", at: options.at }; };
    let place = i;
    if (remplace !== undefined) place = remplace;
    else if (!libre(i)) {
      // Celle de ce jour est partie ailleurs : elle prend la place du jour où elle est, si cette place est libre.
      const d = decision(i), ailleurs = d?.day && d.day !== jour ? W().dayIndex(d.day) : -1;
      if (ailleurs >= 0 && libre(ailleurs)) {
        days[ailleurs] = d.sport && d.sport !== days[i].sport ? { sport: d.sport, minutes: null, note: "" } : days[i];
        effacer(ailleurs);
      } else {
        place = [0, 1, 2, 3, 4, 5, 6].find(libre) ?? -1;
        if (place < 0) echec("PLEINE");
      }
    }
    days[place] = valeur;
    if (place === i) effacer(place); else occ[identite(lundi, place)] = { kind: "move", at: options.at, day: jour };
    return { schedule: suite, id: identite(lundi, place) };
  }

  /** Change un jour de la semaine type. Les semaines à venir déjà gardées (une séance unique y est posée) suivent, sauf pour le jour où
      elles avaient autre chose. @returns {{ schedule: any, des: string }} des : le lundi à partir duquel la semaine type change */
  function changerType(schedule, i, valeur, { today, at }) {
    const avant = W().typeDays(schedule)[i], r = W().editType(schedule, W().DAY_KEYS[i], valeur, { today, at });
    const apres = W().typeDays(r.schedule)[i];
    for (const [lundi, s] of Object.entries(r.schedule.weeks || {}))
      if (lundi >= r.appliesFrom && !s?.ref?.block && Array.isArray(s?.ref?.days) && pareil(W().storedDays(s.ref.days)?.[i], avant)) s.ref.days[i] = apres;
    return { schedule: r.schedule, des: r.appliesFrom };
  }

  /** Prévoit une séance. chaque : ce jour-là, puis toutes les semaines. remplace : l'identité de la séance prévue qu'on modifie.
      @returns {{ schedule: any, id: string, des: string | null }} */
  function prevoir(schedule, { jour, sport, minutes = null, km = null, note = "", chaque = false, remplace = "" }, { today, at = new Date().toISOString() }) {
    if (!estJour(jour)) echec("JOUR");
    if (jour < today) echec("PASSE");
    if (!sport || (root.SPORTS_CONFIG && !root.SPORTS_CONFIG[sport])) echec("SPORT");
    const valeur = { sport, ...ecrireMesure({ minutes, km, note }) }, i = W().dayIndex(jour), options = { today, at };
    const ancienne = remplace ? lire(remplace) : null, lundi = W().weekOf(jour), autreSemaine = Boolean(ancienne) && ancienne.lundi !== lundi;
    let suite = schedule, des = null;
    if (chaque) {
      if (ancienne && ancienne.i !== i && chaqueSemaine(suite, remplace)) suite = changerType(suite, ancienne.i, null, options).schedule;
      ({ schedule: suite, des } = changerType(suite, i, valeur, options));
      const v = W().reference(suite, lundi, { current: W().weekOf(today) }), decidee = vive(suite.weeks?.[lundi]?.occ?.[identite(lundi, i)]);
      if (!ancienne && !decidee && pareil(v.days[i], W().typeDays(suite)[i])) return { schedule: suite, id: identite(lundi, i), des };
    }
    if (autreSemaine) suite = retirer(suite, remplace, options).schedule;
    return { ...poser(suite, jour, valeur, options, ancienne && !autreSemaine ? ancienne.i : undefined), des };
  }

  /** Retire une séance prévue : cette fois, ou aussi toutes les suivantes. */
  function retirer(schedule, id, { today, at = new Date().toISOString(), chaque = false }) {
    const { i } = lire(id);
    const { schedule: suite, des } = chaque ? changerType(schedule, i, null, { today, at }) : { schedule, des: null };
    const encore = W().reference(suite, lire(id).lundi, { current: W().weekOf(today) }).days[i];
    return { schedule: encore ? W().decide(suite, id, { kind: "skip" }, { today, at }) : suite, des };
  }

  /** Reporte une séance prévue. Dans la même semaine, elle garde son identité ; dans une autre, elle y est posée avec ses mesures. */
  function reporter(schedule, id, jour, { today, at = new Date().toISOString() }) {
    if (!estJour(jour)) echec("JOUR");
    if (jour < today) echec("PASSE");
    const { lundi, i } = lire(id), prevue = W().reference(schedule, lundi, { current: W().weekOf(today) }).days[i] || echec("SEANCE");
    const d = vive(schedule?.weeks?.[lundi]?.occ?.[id]), autreSport = d?.kind === "replace" && d.sport !== prevue.sport ? d.sport : null;
    if (W().weekOf(jour) !== lundi) {
      const suite = W().decide(schedule, id, { kind: "skip" }, { today, at });
      return poser(suite, jour, autreSport ? { sport: autreSport, minutes: null, note: "" } : prevue, { today, at });
    }
    const decision = autreSport ? { kind: "replace", sport: autreSport, day: jour } : W().dayIndex(jour) === i ? { kind: "reset" } : { kind: "move", day: jour };
    return { schedule: W().decide(schedule, id, decision, { today, at }), id };
  }

  /** La séance vient-elle de la semaine type, donc de chaque semaine ? */
  function chaqueSemaine(schedule, id) {
    const { lundi, i } = lire(id), prevue = W().storedDays(schedule?.weeks?.[lundi]?.ref?.days)?.[i] || W().typeDays(schedule)[i];
    return Boolean(prevue) && !schedule?.weeks?.[lundi]?.ref?.block && pareil(prevue, W().typeDays(schedule)[i]);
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

  const api = { ecrireMesure, lireMesure, prevoir, retirer, reporter, chaqueSemaine, semaine, mois };
  root.TitanPrevision = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
