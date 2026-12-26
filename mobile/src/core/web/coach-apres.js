/* TITAN · Après une séance, celle du coach (F3). Une séance acceptée, du même sport, prévue ce jour-là à un jour près : le résultat demande
   « C'est la séance de ton coach ? ». Rien ne se relie sans un oui, et un non ne laisse aucune trace. Le résultat (js/app/moment.js) ne
   charge ce fichier que si cet appareil connaît un coach. L'application mobile lit une copie exacte de ce fichier pour candidates(). */
(function (root) {
  "use strict";
  const F = () => root.TitanFormat, M = () => root.TitanCoachMemoire;
  const JOUR = /^\d{4}-\d{2}-\d{2}$/, MS = 86400000, PRES = 1, AVANT = 7, PAGES = 2;
  const liste = (v) => (Array.isArray(v) ? v : []);
  const jourDe = (t) => t?.moved_date || t?.planned_date;
  const midi = (jour) => new Date(`${jour}T12:00:00`).getTime();
  const ecart = (t, jour) => Math.round(Math.abs(midi(jourDe(t)) - midi(jour)) / MS);

  /** Les séances du coach que celle-ci a pu être, la plus proche d'abord. Les règles du serveur (assignment_status) sont celles d'ici :
      même sport, ni future, ni antérieure de plus de sept jours à la proposition. */
  function candidates(rows, seance, now = new Date()) {
    const date = new Date(seance?.date), quand = date.getTime();
    if (!Number.isFinite(quand) || quand > now.getTime()) return [];
    const jour = F().dateKey(date);
    return liste(rows).filter((t) => t?.id && t.status === "accepted" && t.sport === seance.sport && JOUR.test(jourDe(t)) && ecart(t, jour) <= PRES && !(quand < new Date(t.created_at).getTime() - AVANT * MS))
      .sort((a, b) => ecart(a, jour) - ecart(b, jour) || String(jourDe(a)).localeCompare(String(jourDe(b))));
  }

  /** Les propositions de ce suivi, les plus récentes d'abord. */
  async function propositions(client, lien) {
    const rows = [];
    for (let page = 0; page < PAGES; page++) {
      const { data, error } = await client.rpc("titan_coach_portal", { p_action: "assignments", p_data: { link_id: lien, offset: rows.length } });
      if (error) throw error;
      const recues = liste(data?.rows);
      rows.push(...recues);
      if (!recues.length || rows.length >= Number(data?.total || 0)) break;
    }
    return rows;
  }
  /** Lit, et rien d'autre. [] : pas de coach, pas de séance qui colle, ou pas de réponse. */
  async function chercher(seance, { now = new Date() } = {}) {
    const id = root.state?.user?.id, client = root.titanClient, siens = M()?.coachs(id) || [];
    if (!siens.length || !client?.rpc) return [];
    const lues = await Promise.all(siens.map((c) => propositions(client, c.id).then((rows) => rows.map((t) => ({ ...t, lien: c.id, coach: c.nom })), () => [])));
    return id === root.state?.user?.id && client === root.titanClient && !root.titanAccountTransition?.active ? candidates(lues.flat(), seance, now) : [];
  }
  /** La personne a dit oui : la même demande que « J'ai fait cette séance » dans Coaching. */
  async function relier(t, seance) {
    const id = root.state?.user?.id, suivi = root.titanFlags?.enabled?.("screens.coach_followup", false) === true;
    const { data, error } = await (suivi
      ? root.titanClient.rpc("titan_coach_followup_v1", { p_action: "link", p_data: { id: t.id, revision: t.revision, session_id: seance.id } })
      : root.titanClient.rpc("titan_coach_portal", { p_action: "assignment_status", p_data: { id: t.id, revision: t.revision, status: "completed", session_id: seance.id } }));
    if (error) throw error;
    if (data?.ok === false) throw Error(data.code || "UNAVAILABLE");
    M()?.faite?.(id, t.id);
  }

  const api = { candidates, chercher, relier, jourDe };
  root.TitanCoachApres = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
