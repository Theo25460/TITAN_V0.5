// Une préparation avec un coach, telle que le serveur la donnerait (F20). Sert aux parcours de la crête et à ses captures.
export const LIEN = "00000000-0000-4000-8000-00000000c001", BUT = "00000000-0000-4000-8000-00000000c002";
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const plus = (jour, n) => { const d = new Date(`${jour}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const JOURS = [1, 3, 5, 6, 0, 2, 4];
export const DOUZE = { debut: "2026-11-23", prevus: [3, 4, 4, 2, 4, 5, 5, 2, 5, 5, 3, 2], faits: [3, 4, 3, 2, 4, 5, 2], now: "2027-01-06T19:00:00.000Z" };

/** Change le compte de démonstration : son objectif, les séances de Léa, le journal. faits : les séances reliées de chaque semaine.
    lien : ce que le serveur dit du suivi (paused, revoked_at). suivi : « screens.coach_followup » est ouvert. */
export function preparer(d, { debut, prevus, faits, crete = true, suivi = false, lien = {}, titre = "Semi-marathon de février", cible = 380, coach = true, schedule = null } = DOUZE) {
  const modele = d.history[0], lignes = [], journal = [];
  prevus.forEach((n, s) => {
    const encours = s === faits.length - 1 && faits[s] < n, jours = (encours ? [0, 1, 2, 3, 4, 5, 6] : JOURS).slice(0, n);
    jours.forEach((j, i) => {
      const jour = plus(debut, 7 * s + j), k = s * 10 + i, faite = i < (faits[s] ?? 0), id = uid(810000 + k);
      if (faite) journal.push({ ...structuredClone(modele), id, client_event_id: id, sport: "running", unit: "km", val: [7, 9, 8, 12, 6, 5, 5][i], created_at: `${jour}T17:30:00Z`, date: `${jour}T17:00:00Z`, performed_at: `${jour}T17:00:00Z`, details: { duration: [42, 50, 46, 70, 35, 30, 30][i], client_event_id: id } });
      lignes.push({ id: uid(820000 + k), link_id: LIEN, title: "Footing", sport: "running", planned_date: jour, moved_date: null, status: faite ? "completed" : "accepted", session_id: faite ? id : null, created_at: `${plus(debut, -3)}T10:00:00Z`, revision: 1, instructions: "" });
    });
  });
  d.history = journal.reverse();
  d.goals = [{ id: BUT, user_id: d.owner, title: titre, metric: "distance", target: cible, sport: "running", start_date: debut, end_date: plus(debut, prevus.length * 7 - 1), revision: 1, created_at: `${debut}T08:00:00Z`, archived_at: null }];
  if (schedule) d.profile.settings = { ...d.profile.settings, schedule };
  const cas = d.rpc.titan_coach_portal.cases, l = { ...structuredClone(cas.snapshot.links[0]), id: LIEN, athlete_id: d.owner, coach_id: uid(830000), coach_name: "Léa", paused: false, revoked_at: null, ...lien }, page = { revision: l.revision, total: lignes.length };
  // Cent lignes à la fois, comme le vrai serveur.
  const cent = { __by: "p_data.offset", cases: Object.fromEntries([0, 100, 200].map((o) => [o, { ...page, offset: o, rows: lignes.slice(o, o + 100) }])) };
  cas.snapshot = { ...cas.snapshot, links: coach && !l.revoked_at ? [l] : [] };
  cas.assignments.cases = { [LIEN]: cent };
  d.rpc.titan_coach_followup_v1 = { __by: "p_action", cases: { athlete: { owner: d.owner, links: coach ? [{ id: LIEN, coach_name: "Léa", revoked_at: l.revoked_at, state: l.revoked_at ? "revoked" : l.paused ? "paused" : "active" }] : [], rows: [] }, list: { __by: "p_data.link_id", cases: { [LIEN]: cent } } } };
  for (const o of [d.flags, d.rpc.titan_feature_flags_v1.flags]) Object.assign(o, { "screens.crete_plan": crete, "screens.coach_followup": suivi });
  return d;
}
export const PAGE = `/objectifs?objectif=${BUT}`;
