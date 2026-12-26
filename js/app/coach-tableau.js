/* TITAN · Le tableau de l'Espace coach (HUMAN DESIGN III, lot L8 : COA-02). Ce fichier range et compte ce que le serveur a déjà donné :
   douze semaines, cette semaine, ce qui est prévu, la dernière séance, et ce qu'il y a à faire. Aucun droit, aucun appel, aucun conseil
   d'entraînement : « à voir d'abord » dit seulement qui attend une réponse. Les jours et les semaines sont ceux de la personne qui lit. */
(function (root) {
  "use strict";
  const F = () => root.TitanFormat;
  const SEMAINES = 12, SILENCE = 10;
  const liste = (v) => (Array.isArray(v) ? v : []);
  const minutesDe = (l) => { const m = Number(root.TitanTraining?.duration?.(l)); return Number.isFinite(m) && m > 0 ? m : 0; };
  const midi = (jour) => new Date(`${jour}T12:00:00`);

  /** Le premier des douze lundis, au format du serveur. */
  const depuis = (now = new Date()) => F().dateKey(F().addDays(F().weekStart(now), -7 * (SEMAINES - 1)));

  /** rows : les séances partagées depuis ce lundi, dans n'importe quel ordre. */
  function resumer(rows, now = new Date()) {
    const lundi = F().weekStart(now), minutes = Array(SEMAINES).fill(0);
    const semaine = { minutes: 0, seances: 0, sansDuree: 0 };
    let derniere = null;
    for (const l of liste(rows)) {
      const t = Date.parse(l?.date);
      if (!Number.isFinite(t)) continue;
      if (!derniere || t > Date.parse(derniere.date)) derniere = l;
      const recul = Math.round((lundi - F().weekStart(root.TitanTraining.at(l))) / F().DAY / 7), i = SEMAINES - 1 - recul, m = minutesDe(l);
      if (i < 0 || i >= SEMAINES) continue;
      minutes[i] += m;
      if (recul === 0) { semaine.seances++; semaine.minutes += m; if (!m) semaine.sansDuree++; }
    }
    return { minutes, semaine, derniere, jours: derniere ? F().daysSince(root.TitanTraining.at(derniere), now) : null };
  }

  /** taches : les propositions d'un sportif. sur : acceptées ou faites cette semaine ; faites : celles qui le sont déjà. */
  function prevu(taches, now = new Date()) {
    const lundi = F().dateKey(F().weekStart(now)), fin = F().dateKey(F().addDays(F().weekStart(now), 6)), today = F().dateKey(now);
    const cette = liste(taches).filter((t) => t?.planned_date >= lundi && t.planned_date <= fin && (t.status === "accepted" || t.status === "completed"));
    return { sur: cette.length, faites: cette.filter((t) => t.status === "completed").length, avenir: liste(taches).some((t) => t?.planned_date >= today && (t.status === "accepted" || t.status === "proposed")) };
  }

  /** Une seule chose à faire par sportif. lu : ses séances sont arrivées ; sans elles, le silence ne se devine pas. */
  function action({ lien, nonLus = 0, decision = false, prevues = null, lu = false, jours = null }, now = new Date()) {
    if (lien?.paused) return "";
    if (nonLus > 0) return "repondre";
    if (decision) return "decision";
    const silence = lu ? (jours === null ? F().daysSince(lien?.accepted_at, now) : jours) : null;
    if (silence !== null && silence >= SILENCE) return "nouvelles";
    return prevues && !prevues.avenir ? "proposer" : "";
  }
  const RANG = { repondre: 0, decision: 1, nouvelles: 2, proposer: 3, "": 4 };
  /** « À voir d'abord » : ce qui attend, puis la dernière séance la plus ancienne, puis le nom. Un suivi en pause ferme la liste. */
  function ranger(lignes) {
    const nom = (l) => String(l.lien?.athlete_name || "");
    const rang = (l) => (l.lien?.paused ? 9 : RANG[l.action] ?? 4);
    return [...liste(lignes)].sort((a, b) => rang(a) - rang(b) || (b.jours ?? -1) - (a.jours ?? -1) || nom(a).localeCompare(nom(b), "fr") || String(a.lien?.id).localeCompare(String(b.lien?.id)));
  }

  const api = { SEMAINES, SILENCE, depuis, resumer, prevu, action, ranger, midi };
  root.TitanCoachTableau = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
