/* TITAN · Le tableau de l'Espace coach (HUMAN DESIGN III, lot L8 : COA-02). Ce fichier range et compte ce que le serveur a déjà donné :
   douze semaines, cette semaine, ce qui est prévu, la dernière séance, et ce qu'il y a à faire. Aucun droit, aucun appel, aucun conseil
   d'entraînement : « à voir d'abord » dit seulement qui attend une réponse. Les jours et les semaines sont ceux de la personne qui lit.
   L'application mobile lit une copie exacte de ce fichier (mobile/scripts/sync-web-core.mjs). */
(function (root) {
  "use strict";
  const F = () => root.TitanFormat;
  const SEMAINES = 12, SILENCE = 10;
  const liste = (v) => (Array.isArray(v) ? v : []);
  const minutesDe = (l) => { const m = Number(root.TitanTraining?.duration?.(l)); return Number.isFinite(m) && m > 0 ? m : 0; };
  const midi = (jour) => new Date(`${jour}T12:00:00`);

  /** Le premier des douze lundis, au format du serveur. */
  const depuis = (now = new Date()) => F().dateKey(F().addDays(F().weekStart(now), -7 * (SEMAINES - 1)));

  /** Du lundi matin au mardi soir, le coach regarde la semaine finie : celle qui commence n'a encore rien à dire. */
  const passee = (now = new Date()) => { const d = new Date(now).getDay(); return d === 1 || d === 2; };
  /** Le lundi de la plus ancienne semaine montrée. */
  const debut = (now = new Date()) => F().dateKey(F().addDays(F().weekStart(now), passee(now) ? -7 : 0));
  /** Une semaine de séances : la même somme que resumer. recul : 1 pour la semaine passée. */
  function semaineDe(rows, recul = 0, now = new Date()) {
    const lundi = F().weekStart(now), s = { minutes: 0, seances: 0, sansDuree: 0 };
    for (const l of liste(rows)) {
      if (!Number.isFinite(Date.parse(l?.date)) || Math.round((lundi - F().weekStart(root.TitanTraining.at(l))) / F().DAY / 7) !== recul) continue;
      const m = minutesDe(l);
      s.seances++; s.minutes += m; if (!m) s.sansDuree++;
    }
    return s;
  }

  /** rows : les séances partagées depuis ce lundi, dans n'importe quel ordre. */
  function resumer(rows, now = new Date()) {
    const lundi = F().weekStart(now), minutes = Array(SEMAINES).fill(0);
    let derniere = null;
    for (const l of liste(rows)) {
      const t = Date.parse(l?.date);
      if (!Number.isFinite(t)) continue;
      if (!derniere || t > Date.parse(derniere.date)) derniere = l;
      const recul = Math.round((lundi - F().weekStart(root.TitanTraining.at(l))) / F().DAY / 7), i = SEMAINES - 1 - recul, m = minutesDe(l);
      if (i < 0 || i >= SEMAINES) continue;
      minutes[i] += m;
    }
    return { minutes, semaine: semaineDe(rows, 0, now), derniere, jours: derniere ? F().daysSince(root.TitanTraining.at(derniere), now) : null };
  }

  /** taches : les propositions d'un sportif. sur : acceptées ou faites cette semaine ; faites : celles qui le sont déjà. */
  function prevu(taches, now = new Date()) {
    const lundi = F().dateKey(F().weekStart(now)), fin = F().dateKey(F().addDays(F().weekStart(now), 6)), today = F().dateKey(now);
    const cette = liste(taches).filter((t) => t?.planned_date >= lundi && t.planned_date <= fin && (t.status === "accepted" || t.status === "completed"));
    return { sur: cette.length, faites: cette.filter((t) => t.status === "completed").length, avenir: liste(taches).some((t) => t?.planned_date >= today && (t.status === "accepted" || t.status === "proposed")) };
  }

  /** La même chose pour la semaine finie : acceptée et jamais faite, une séance compte encore dans « sur ». */
  function prevuPasse(taches, now = new Date()) {
    const lundi = F().weekStart(now), du = F().dateKey(F().addDays(lundi, -7)), au = F().dateKey(F().addDays(lundi, -1));
    const siennes = liste(taches).filter((t) => t?.planned_date >= du && t.planned_date <= au && (t.status === "accepted" || t.status === "completed"));
    return { sur: siennes.length, faites: siennes.filter((t) => t.status === "completed").length };
  }
  /** Ce que le sportif a refusé dans les semaines montrées et après, le jour le plus lointain d'abord. */
  const refus = (taches, now = new Date()) => { const du = debut(now); return liste(taches).filter((t) => t?.status === "declined" && t.planned_date >= du).sort((a, b) => b.planned_date.localeCompare(a.planned_date)); };

  /** Depuis combien de jours ce sportif n'a rien partagé. resume : ses douze semaines, si elles sont lues. derniere : la date que le serveur
      donne pour tous d'un coup (titan_coach_last_sessions_v1) ; null : il n'y en a aucune ; undefined : pas de réponse.
      su : quelque chose a été lu. Sans cela, le silence ne se devine pas. */
  function silence({ resume = null, derniere } = {}, now = new Date()) {
    const jours = typeof derniere === "string" ? F().daysSince(derniere, now) : null;
    return { su: Boolean(resume) || derniere === null || jours !== null, jours: resume?.jours ?? jours };
  }

  /** Une seule chose à faire par sportif. lu : ses séances sont arrivées ; sans elles, le silence ne se devine pas. */
  function action({ lien, nonLus = 0, decision = false, prevues = null, lu = false, jours = null }, now = new Date()) {
    if (lien?.paused) return "";
    if (nonLus > 0) return "repondre";
    if (decision) return "decision";
    const depuis = lu ? (jours === null ? F().daysSince(lien?.accepted_at, now) : jours) : null;
    if (depuis !== null && depuis >= SILENCE) return "nouvelles";
    return prevues && !prevues.avenir ? "proposer" : "";
  }
  const RANG = { repondre: 0, decision: 1, nouvelles: 2, proposer: 3, "": 4 };
  /** « À voir d'abord » : ce qui attend, puis la dernière séance la plus ancienne, puis le nom. Parmi les séances à proposer, celles qui
      remplacent un refus passent devant. Un suivi en pause ferme la liste. */
  function ranger(lignes) {
    const nom = (l) => String(l.lien?.athlete_name || "");
    const rang = (l) => (l.lien?.paused ? 9 : RANG[l.action] ?? 4);
    const refuse = (l) => (l.action === "proposer" && l.refus?.length ? 0 : 1);
    return [...liste(lignes)].sort((a, b) => rang(a) - rang(b) || refuse(a) - refuse(b) || (b.jours ?? -1) - (a.jours ?? -1) || nom(a).localeCompare(nom(b), "fr") || String(a.lien?.id).localeCompare(String(b.lien?.id)));
  }

  const api = { SEMAINES, SILENCE, depuis, passee, debut, semaineDe, resumer, prevu, prevuPasse, refus, silence, action, ranger, midi };
  root.TitanCoachTableau = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
