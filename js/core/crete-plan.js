/* TITAN · La crête du plan (F20) : les semaines d'un objectif daté, faites des séances du coach, ou du programme de la personne. Module pur,
   partagé avec l'application ; il compte, il ne dessine pas. Une hauteur est un nombre de séances, jamais des kilomètres.
   Trois règles. Le plein est une séance reliée au journal, et rien d'autre. Le contour est ce qui reste à venir : un jour passé sans séance
   n'est réclamé nulle part. Une semaine allégée est petite exprès : faite, elle est complète comme une grande. */
(function (root) {
  "use strict";
  const W = () => root.TitanWeekPlan;
  const JOUR = /^\d{4}-\d{2}-\d{2}/, SEMAINES_MIN = 2, SEMAINES_MAX = 26;
  const jourDe = (v) => (typeof v === "string" && JOUR.test(v) ? v.slice(0, 10) : null);
  const liste = (v) => (Array.isArray(v) ? v : []);

  /** Une séance de la crête : { id, jour, etat: "faite" | "avenir" | "passee", session (son identité au journal), legere, arrete }. */

  /** Les séances du coach. Lit les deux formes du serveur : titan_coach_portal (session_id) et titan_coach_followup_v1 (linked, link_state).
      liens : { idDuLien: "active" | "paused" | "revoked" }, quand la ligne ne le dit pas. journalEntier : tout le journal est chargé, donc
      une séance absente n'existe plus ; sinon le lien donné par le serveur suffit. */
  function duCoach(rows, logs, { today, liens = {}, journalEntier = false } = {}) {
    const journal = new Map(liste(logs).filter((l) => l?.id).map((l) => [String(l.id), l])), vues = new Set();
    return liste(rows).flatMap((r) => {
      const jour = jourDe(r?.moved_date) || jourDe(r?.planned_date), id = String(r?.id || "");
      if (!jour || !id || vues.has(id) || !["proposed", "accepted", "completed"].includes(r.status)) return [];
      vues.add(id);
      const lien = r.link_state || liens[r.link_id] || "active", session = r.session_id || r.linked?.session_id || null, log = session && journal.get(String(session));
      const faite = r.status === "completed" && Boolean(session) && r.linked?.archived !== true && (log ? W().counted(log) : !journalEntier);
      const avenir = !faite && r.status !== "completed" && !r.done_declared_at && jour >= today;
      // Une proposition sans réponse n'est prévue que tant qu'on peut encore dire oui. Un suivi arrêté ne prévoit plus rien.
      if (!faite && ((r.status === "proposed" && (!avenir || lien !== "active")) || (avenir && lien === "revoked"))) return [];
      return [{ id, jour, etat: faite ? "faite" : avenir ? "avenir" : "passee", session: faite ? String(session) : null, legere: false, arrete: lien === "revoked" }];
    });
  }

  /** Les séances du programme de la personne (js/core/training-block.js), sans la semaine type : une habitude n'est pas une préparation. */
  function duPlan(schedule, logs, { objectif, today, zone, pauses = [] } = {}) {
    const bornes = periode(objectif), sorties = [];
    if (!bornes || !schedule?.blocks) return sorties;
    for (const lundi of bornes.lundis) {
      const s = W().week(schedule, logs, { week: lundi, today, zone, pauses }), bloc = s.reference.block;
      if (!bloc) continue;
      const legere = schedule.blocks[bloc.id]?.layouts?.[bloc.from]?.weeks?.[bloc.index]?.light === true;
      for (const o of s.occurrences) {
        if (o.status === "skipped" || o.status === "paused") continue;
        const log = o.link ? liste(logs).find((l) => l && W().sessionId(l) === o.link.session) : null, avenir = !log && o.effective.day >= today;
        sorties.push({ id: o.id, jour: o.effective.day, etat: log ? "faite" : avenir ? "avenir" : "passee", session: log ? String(log.id || o.link.session) : null, legere, arrete: false });
      }
    }
    return sorties;
  }

  /** Les lundis d'un objectif, ou null : sans dates, trop court pour une crête, ou trop long pour être une préparation. */
  function periode(objectif) {
    const debut = jourDe(objectif?.start_date), fin = jourDe(objectif?.end_date);
    if (!debut || !fin || fin < debut) return null;
    const lundis = [];
    for (let l = W().weekOf(debut); l <= fin; l = W().addDays(l, 7)) { lundis.push(l); if (lundis.length > SEMAINES_MAX) return null; }
    return lundis.length < SEMAINES_MIN ? null : { debut, fin, lundis };
  }

  /** Le coach d'abord : ses séances ont souvent aussi leur ligne au planning, et ne comptent qu'une fois. Quand tous les suivis sont arrêtés,
      ce qui a été fait avec eux reste, et le programme de la personne prend la suite. */
  function reunir(coach, plan) {
    if (!coach.length || !plan.length) return coach.length ? coach : plan;
    if (coach.some((s) => !s.arrete)) return coach;
    const faites = coach.filter((s) => s.etat === "faite"), sues = new Set(faites.map((s) => s.session));
    return [...faites, ...plan.filter((s) => !s.session || !sues.has(s.session))];
  }

  /** La crête, ou null quand il n'y a rien à dessiner.
      @returns {{ semaines: Array<{ n, lundi, dimanche, etat: "passee" | "encours" | "avenir", prevu, fait, reste, complete, legere, seances }>,
        ici: number, fait: number, reste: number, source: "coach" | "plan", arrete: boolean } | null}
      ici : la semaine en cours, -1 avant le départ et après la fin. Le contour d'une semaine monte à fait + reste. */
  function crete(objectif, { coach = [], plan = [], today }) {
    const bornes = periode(objectif), dedans = (s) => s.jour >= bornes.debut && s.jour <= bornes.fin;
    if (!bornes) return null;
    const duSuivi = coach.filter(dedans), siennes = reunir(duSuivi, plan.filter(dedans));
    if (!siennes.length) return null;
    const ici = today < bornes.debut || today > bornes.fin ? -1 : bornes.lundis.indexOf(W().weekOf(today));
    const semaines = bornes.lundis.map((lundi, i) => {
      const dimanche = W().addDays(lundi, 6), ses = siennes.filter((s) => s.jour >= lundi && s.jour <= dimanche), faites = ses.filter((s) => s.etat === "faite");
      return { n: i + 1, lundi, dimanche, etat: i === ici ? "encours" : dimanche < today ? "passee" : "avenir", prevu: ses.length, fait: faites.length, reste: ses.filter((s) => s.etat === "avenir").length,
        complete: ses.length > 0 && faites.length === ses.length, legere: ses.some((s) => s.legere), seances: faites.map((s) => s.session) };
    });
    // Un coach ne dit pas « allégée » : un tiers de séances en moins que la semaine d'avant le dit pour lui.
    semaines.forEach((s, i) => { const avant = semaines[i - 1]?.prevu || 0; if (s.prevu && s.prevu * 3 <= avant * 2) s.legere = true; });
    const total = (k) => semaines.reduce((n, s) => n + s[k], 0);
    return { semaines, ici, fait: total("fait"), reste: total("reste"), source: duSuivi.length ? "coach" : "plan", arrete: duSuivi.length > 0 && duSuivi.every((s) => s.arrete) };
  }

  const api = { SEMAINES_MIN, SEMAINES_MAX, duCoach, duPlan, periode, crete };
  root.TitanCretePlan = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
