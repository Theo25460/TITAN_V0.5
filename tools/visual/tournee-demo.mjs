// La tournée d'un coach (mission N9) : 5, 20 ou 60 sportifs inventés, et un faux serveur qui retient ce que le coach fait. Les réponses ont la
// forme de supabase/migrations/20270105220100_coach_ultra.sql ; ses règles, elles, sont vérifiées en SQL (sql/tests/300_zz_coach_ultra.sql).
// Aucune personne réelle. Les parcours (tests/e2e) et les captures s'en servent.
const JOUR = 86400000, uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const PRENOMS = "Aya Basile Chloé Dario Elias Fanny Gaël Hana Ilan Jade Kenza Lucas Mina Nolan Olga Pablo Rania Sacha Tess Ugo Vera Wassim Xena Yann Zoé Amir Bianca Côme Dina Émile".split(" ");
const NOMS = "Morel Roy Marin Conti Petit Lopez Simon Suzuki Weber Faure Benali Girard Costa Perrin Novak Ruiz Haddad Leroux Blanc Martel".split(" ");
/** Ce que vit chaque sportif, dans l'ordre : vingt premiers cas écrits, puis un sur six. */
const VIES = ["message", "", "charge", "", "silence", "", "refus", "", "manquees", "", "fin", "", "nouveau", "", "", "message", "", "", "charge", ""];
const SPORTS = [["running", 8, "km", 48], ["cycling", 32, "km", 80], ["muscu_gym", 60, "min", 60], ["running", 11, "km", 62], ["swimming", 1.8, "km", 45], ["trail", 14, "km", 95]];
const TITRES = { running: ["Footing", "Fractionné 10 × 300 m", "Sortie longue"], cycling: ["Endurance", "Côtes 6 × 3 min", "Sortie longue"], muscu_gym: ["Haut du corps", "Jambes", "Tout le corps"], swimming: ["Technique 12 × 50 m", "Endurance", "Pull-buoy"], trail: ["Footing vallonné", "Côtes 8 × 1 min", "Sortie longue"] };
export const nomDe = (k) => `${PRENOMS[k % 30]} ${NOMS[(k * 7 + Math.floor(k / 30) * 3) % 20]}`;

/** Remplit le compte de démonstration. n : combien de sportifs. offre : "coach_pro", "coach" ou null. */
export function tournee(d, now, n, { drapeaux = {}, offre = "coach_pro", places = Math.max(n, 15), vies = VIES } = {}) {
  const cas = d.rpc.titan_coach_portal.cases, il = (j, h = 0) => new Date(now.getTime() - j * JOUR - h * 3600000), cle = (x) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(x);
  const semaine = (new Date(`${cle(now)}T12:00:00Z`).getUTCDay() + 6) % 7;
  const vie = (k) => (k < 20 ? vies[k] || "" : k % 6 === 1 ? ["manquees", "message", "silence", "fin", "refus", "charge"][Math.floor(k / 6) % 6] : "");
  const liens = Array.from({ length: n }, (_, k) => ({ id: uid(8100 + k), athlete_id: uid(8200 + k), coach_id: d.owner, coach_name: d.profile.username, athlete_name: nomDe(k), since_date: cle(il(vie(k) === "nouveau" ? 3 : 200 - k)), accepted_at: il(vie(k) === "nouveau" ? 3 : 200 - k).toISOString(), revision: 1, sport: k % 9 === 7 ? SPORTS[k % 6][0] : null, share_details: k % 2 === 0, share_notes: false, share_effort: false }));
  cas.snapshot = { capacity: places, seatsUsed: n, plan: offre && { plan: offre, seats: places, endsAt: il(-24).toISOString() }, invites: [], links: liens };
  cas.sessions = { __by: "p_data.link_id", cases: {} }; cas.assignments = { __by: "p_data.link_id", cases: {} };
  d.rpc.titan_coach_messages_v1 = { __by: "p_link", cases: {}, default: { more: false, rows: [] } };
  d.rpc.titan_coach_checkins_v1 = { __by: "p_link", cases: {}, default: { rows: [] } };
  liens.forEach((l, k) => {
    const v = vie(k), [sport, val, unit, minutes] = SPORTS[k % 6], titres = TITRES[sport], rythme = k % 3 === 0 ? [0, 2, 4, 6] : k % 3 === 1 ? [1, 3, 5] : [0, 3, 5];
    const seances = [], taches = [];
    const seance = (j, plus = 1) => { if (j >= 0) seances.push({ id: uid(810000 + k * 100 + seances.length), sport, date: il(j, 2).toISOString(), val: Math.round(val * plus * 10) / 10, unit, details: { duration: Math.round(minutes * plus + ((k * 5 + j * 3) % 9) - 4) } }); };
    const tache = (j, status, i) => taches.push({ id: uid(910000 + k * 100 + taches.length), status, title: titres[i % 3], sport, planned_date: cle(il(j)), created_at: il(j + 6).toISOString(), revision: 1, instructions: i % 3 === 1 ? "Échauffement 15 min, puis les répétitions. Retour au calme 10 min." : "" });
    for (let s = 5; s >= 0; s--) for (const [i, jour] of rythme.entries()) {
      const j = semaine + 7 * s - jour;
      if (v === "nouveau" ? j === 1 : v === "silence" ? j >= 15 : v === "manquees" ? j > 6 : true) seance(j, v === "charge" && s === 0 ? 2.4 : 1);
      if (["nouveau", "silence"].includes(v) || j > 13 || (j < 0 && v === "fin")) continue;
      if (j < -6) continue;
      if (j < 0 || (j === 0 && v !== "charge")) tache(j, k % 5 === 3 ? "proposed" : "accepted", i);
      else tache(j, v === "manquees" && j <= 6 ? "accepted" : "completed", i);
    }
    if (v === "charge" && semaine < 6) seance(0, 2.4);
    if (v === "manquees") for (const [i, j] of [1, 3, 5].entries()) if (!taches.some((t) => t.planned_date === cle(il(j)))) tache(j, "accepted", i);
    if (v === "refus") { taches.splice(0, taches.length, ...taches.filter((t) => t.planned_date !== cle(il(-1)))); tache(-1, "declined", 1); }
    if (v !== "fin" && !["nouveau", "silence"].includes(v)) for (const [i, j] of [-2, -4, -7].entries()) if (!taches.some((t) => t.planned_date === cle(il(j)))) tache(j, "accepted", i);
    seances.sort((a, b) => b.date.localeCompare(a.date));
    cas.sessions.cases[l.id] = { revision: 1, total: seances.length, rows: seances };
    cas.assignments.cases[l.id] = { revision: 1, total: taches.length, rows: taches };
    if (v === "message") d.rpc.titan_coach_messages_v1.cases[l.id] = { more: false, rows: [{ id: uid(820000 + k * 10), body: "La séance de mardi est passée ?", at: il(2, 3).toISOString(), mine: true, read: true }, { id: uid(820001 + k * 10), body: "Oui, la fin était dure. Je peux décaler celle de demain ?", at: il(k ? 0 : 1, 2).toISOString(), mine: false, read: false }] };
  });
  delete d.rpc.titan_coach_unread_v1;
  d.rpc.titan_coach_unread_v1 = Object.fromEntries(Object.entries(d.rpc.titan_coach_messages_v1.cases).map(([id]) => [id, 1]));
  d.rpc.titan_coach_last_sessions_v1 = Object.fromEntries(liens.map((l) => [l.id, cas.sessions.cases[l.id].rows[0]?.date]).filter(([, x]) => x));
  const tous = { "screens.coach_board": true, ...drapeaux };
  Object.assign(d.flags, tous); Object.assign(d.rpc.titan_feature_flags_v1.flags, tous);
  d.tournee = true;
  return liens;
}

/** Le faux serveur, dans la page. Il lit et change les mêmes données que les autres réponses simulées (window.__connected.fx). */
export function serveurTournee() {
  const w = window, fx = () => w.__connected.fx, vus = {}, refus = (message) => ({ __error: { message } }), cle = (d) => new Intl.DateTimeFormat("sv-SE").format(d);
  const cas = () => fx().rpc.titan_coach_portal.cases, liens = () => cas().snapshot.links, ouvert = (k) => fx().rpc.titan_feature_flags_v1.flags[k] === true;
  const taches = (id) => cas().assignments.cases[id]?.rows || [], mots = (id) => (fx().rpc.titan_coach_messages_v1.cases[id] ||= { more: false, rows: [] }).rows;
  let rang = 990000;
  const neuf = () => `00000000-0000-4000-8000-${String(++rang).padStart(12, "0")}`;
  function tableau(a) {
    if (!ouvert("screens.coach_board")) return refus("FEATURE_DISABLED");
    const b = a.p_data.days.map((x) => Date.parse(x)), demain14 = cle(new Date(Date.now() + 14 * 86400000)), depuis = a.p_data.planned_from || cle(new Date(Date.now() - 14 * 86400000));
    return { owner: fx().owner, rows: Object.fromEntries(liens().filter((l) => !l.paused).map((l) => {
      const faites = (cas().sessions.cases[l.id]?.rows || []).filter((s) => !l.sport || s.sport === l.sport), jours = new Map();
      for (const s of faites) { const t = Date.parse(s.date), k = b.findIndex((x, i) => t >= x && t < (b[i + 1] ?? -1)); if (k < 0) continue; const c = `${k + 1} ${s.sport}`, v = jours.get(c) || [k + 1, s.sport, 0, 0, 0]; v[2]++; if (s.details?.duration) v[3] += s.details.duration; else v[4]++; jours.set(c, v); }
      const d = faites[0], non = mots(l.id).filter((m) => !m.mine && !m.read), prevues = taches(l.id);
      return [l.id, { days: [...jours.values()], last: d ? { date: d.date, sport: d.sport, val: d.val, unit: d.unit, duration: d.details?.duration ?? null } : null, planned: prevues.filter((t) => t.status !== "cancelled" && t.planned_date >= depuis && t.planned_date <= demain14).map(({ title, sport, planned_date, status }) => ({ title, sport, planned_date, status })),
        until: prevues.filter((t) => ["accepted", "proposed"].includes(t.status)).map((t) => t.planned_date).sort().at(-1) || null, unread: non.length ? { n: non.length, at: non[0].at } : null, seen: vus[l.id] || [] }];
    })) };
  }
  const reponses = {
    titan_coach_board_v1: tableau,
    titan_coach_board_seen_v1: (a) => { const s = new Set(vus[a.p_link] || []); if (a.p_seen === false) s.delete(a.p_key); else s.add(a.p_key); vus[a.p_link] = [...s]; return { ok: true }; },
    titan_coach_unread_v1: () => Object.fromEntries(liens().map((l) => [l.id, mots(l.id).filter((m) => !m.mine && !m.read).length]).filter(([, n]) => n)),
    titan_coach_message_send_v1: (a) => { const m = { id: neuf(), body: a.p_body, at: new Date().toISOString(), mine: true, read: false }; mots(a.p_link).push(m); return { id: m.id, at: m.at }; },
    titan_coach_messages_read_v1: (a) => { for (const m of mots(a.p_link)) if (!m.mine) m.read = true; return { ok: true }; },
    titan_coach_portal: (a) => {
      if (a.p_action !== "assign") return undefined;
      const { link_id: id, ...s } = a.p_data, t = { id: neuf(), status: "proposed", revision: 1, created_at: new Date().toISOString(), ...s };
      const c = (cas().assignments.cases[id] ||= { revision: 1, total: 0, rows: [] }); c.rows.push(t); c.total++;
      return { id: t.id, revision: 1 };
    },
  };
  /** fx.sans : les fonctions que ce serveur n'a pas encore. fx.panne : celles qui ne répondent plus. */
  return Object.fromEntries(Object.entries(reponses).map(([nom, f]) => [nom, (a) => ((fx().sans || []).includes(nom) ? undefined : (fx().panne || []).includes(nom) ? refus("UNAVAILABLE") : f(a))]));
}
