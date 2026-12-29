// Le serveur simulé de la Cordée commune (mission N8). Il a de la mémoire : une action change ce que la lecture suivante rend, comme les
// fonctions de supabase/migrations/20270105210100_community_crew.sql. window.modele est ouvert à l'essai, qui peut le changer.
import { servi } from "./_communaute.mjs";

const jour = (n) => new Date(Date.now() + n * 86400000).toISOString();
const cle = (n) => jour(n).slice(0, 10);
export const LINA = "22222222-2222-4222-8222-222222222222", NOE = "33333333-3333-4333-8333-333333333333", SACHA = "44444444-4444-4444-8444-444444444444", MOI = "me";
const AMIS = [["lina", LINA, "Lina Moreau"], ["noe", NOE, "Noé Petit"], ["sacha", SACHA, "Sacha Roux"]];
/** Leurs jours de la semaine, les mêmes que dans la Cordée : une personne au refuge n'en montre aucun. Personne n'a choisi de portrait peint. */
const SEMAINES = { lina: 2, noe: 3, sacha: null };
export const TROIS_AMIS = AMIS.map(([cle, id, name]) => ({ id, name, avatar: "scout", week_days: SEMAINES[cle], last_active: SEMAINES[cle] === null ? null : new Date().toISOString().slice(0, 10) }));
const S = (...j) => [0, 1, 2, 3, 4, 5, 6].map((i) => j.includes(i));
/** Un tour de lac dessiné à la main, en cent-millièmes de degré : aucun vrai parcours. */
const LAC = { segs: [Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * Math.PI * 2; return [4588800 + Math.round(3300 * Math.sin(a) + 600 * Math.sin(3 * a)), 615000 + Math.round(9300 * Math.cos(a) + 1200 * Math.cos(2 * a))]; })] };

/** Les quatre personnes de la maquette, leur salle commune à 38 pierres sur 48. */
export const cordee = (changer = {}) => ({
  id: "c-lac", name: "Cordée du lac", motto: null, code: "G-LAC7", owner: true, since: "2026-09-03T08:00:00Z", count: 4, big: false,
  members: [{ id: MOI, name: "Camille", me: true, owner: true, resting: false, days: S(0, 2, 4) }, { id: LINA, name: "Lina Moreau", me: false, owner: false, resting: false, days: S(1, 3) },
    { id: NOE, name: "Noé Petit", me: false, owner: false, resting: false, days: S(0, 1, 5) }, { id: SACHA, name: "Sacha Roux", me: false, owner: false, resting: true, days: null }],
  work: ouvrage(), invited: [], messages: [{ id: "m1", at: jour(-0.3), text: "On se retrouve dimanche au ponton ?", who: { id: LINA, name: "Lina Moreau", me: false } }], ...changer });
export const ouvrage = (changer = {}) => ({ id: "w1", work: "salle", region: "aube", goal: 48, weeks: 6, startsOn: cle(-31), endsOn: cle(11), stones: 38, inscription: "Montée pierre à pierre, sans se presser", decor: null, fire: false,
  finishedAt: null, closedAt: null, names: [], others: 0, inscribedByMe: false, week: 8, mine: { stones: 11, role: null, pausedUntil: null, week: 3 }, ...changer });
export const bati = (changer = {}) => ({ ...ouvrage({ id: "w0", work: "four", goal: 16, stones: 16, weeks: 2, decor: "fanions", inscription: "Le premier pain était brûlé", finishedAt: jour(-40), closedAt: jour(-40), mine: null,
  names: [{ id: MOI, name: "Camille", me: true }, { id: LINA, name: "Lina Moreau", me: false }, { id: NOE, name: "Noé Petit", me: false }] }), ...changer });
const dimanche = () => { const d = new Date(); d.setDate(d.getDate() + (7 - d.getDay() || 7)); d.setHours(9, 0, 0, 0); return d; };
export const sortie = (changer = {}) => ({ id: "55555555-5555-4555-8555-555555555555", mine: false, host: { id: LINA, name: "Lina Moreau", me: false }, sport: "cycling", area: "Tour du lac", startsAt: dimanche().toISOString(), minutes: 120, pace: "tranquille", seats: 6,
  left: 4, going: 2, me: "invited", changed: [], changedAt: null, cancelled: false, started: false, over: false, people: [{ id: NOE, name: "Noé Petit", me: false }], linked: false, linkedCount: 0, hasRoute: true, ...changer });
/** Ce que voit une personne qui vient : le lieu, la note, le parcours. */
export const DETAIL = { place: "Devant le ponton des pédalos", note: "Prends une veste, il y a du vent.", line: LAC, distanceM: 38000 };
export const partages = () => [
  { id: "p1", kind: "session", sport: "running", title: "Course à pied · 6 km", detail: "38 min", created_at: jour(-1), mine: false, author: { id: SACHA, name: "Sacha Roux" }, cheers: 2, cheered: false, replies: [{ id: "r1", text: "Belle sortie, tu avais bien choisi l’heure.", at: jour(-0.8), who: { id: LINA, name: "Lina Moreau", me: false } }] },
  { id: "p2", kind: "session", sport: "climbing", title: "Escalade · 1 h 20", detail: "", created_at: jour(-2), mine: true, author: { id: MOI, name: "Camille" }, cheers: 3, cheered: false, replies: [] },
  { id: "p3", kind: "session", sport: "swimming", title: "Natation · 1,2 km", detail: "", created_at: jour(-3), mine: false, author: { id: NOE, name: "Noé Petit" }, cheers: 0, cheered: false, replies: [] },
];
const membre = (id, name, progress, plus = {}) => ({ id, name, me: id === MOI, status: "joined", progress, day: null, minutes: null, outcome: null, moves: null, ...plus });
export const defi = (changer = {}) => ({ id: "66666666-6666-4666-8666-666666666666", format: "jours", weeks: 2, target: 6, sport: null, trial: null, distanceM: null, line: null, startsAt: jour(-6), endsAt: jour(8), ended: false, mine: true, me: "joined",
  from: { id: MOI, name: "Camille", me: true }, members: [membre(MOI, "Camille", 4), membre(LINA, "Lina Moreau", 3)], ...changer });
/** La même séance, chacun son sport (F18) : 45 min dont 5 × 4 min, envoyée par Lina, faite par quatre personnes sur six. */
export const MEME = "88888888-8888-4888-8888-888888888888";
export const fait = (id, name, sport) => ({ id, name, me: id === MOI, sport });
export const meme = (changer = {}) => ({ id: MEME, min: 45, times: 5, seconds: 240, rest: 120, startsAt: jour(-1.2), endsAt: jour(1.8), me: "joined", mine: false, from: { id: LINA, name: "Lina Moreau", me: false }, done: 4, total: 6, iDid: null,
  people: [fait(LINA, "Lina Moreau", "swimming"), fait(NOE, "Noé Petit", "cycling"), fait(SACHA, "Sacha Roux", "running")], sent: [], ...changer });
export { membre, jour, LAC };

/** Le serveur, dans la page. absent : les fonctions que ce serveur ne connaît pas encore. */
function serveur({ modele, absent, detail }) {
  window.modele = modele;
  const m = modele, erreur = (code) => { throw Object.assign(new Error(code), { code: "P0001" }); }, copie = (x) => structuredClone(x), moi = (x) => ({ id: "me", name: "Camille", me: true, ...x });
  const equipe = () => ({ crew: m.crew, monday: "2026-12-21", built: m.built, invites: m.invites, duo: m.duo });
  const leCairn = () => ({ crew: m.crew && { id: m.crew.id, name: m.crew.name }, cairn: copie(m.cairn) });
  const sorties = () => m.outings.map((s) => (s.mine || s.me === "going" ? { ...detail, ...s } : s));
  const actions = {
    answer: (p) => { const i = m.invites.find((x) => x.crew === p.crew); if (!i) erreur("CREW_INVITE_GONE"); m.invites = m.invites.filter((x) => x !== i); if (p.yes) m.crew = copie(m.crewInvitante); },
    invite: (p) => { m.crew.invited.push({ id: p.user, name: m.amis.find((a) => a.id === p.user)?.name }); },
    remove: (p) => { m.crew.members = m.crew.members.filter((x) => x.id !== p.user); m.crew.count--; if (m.crew.work) m.crew.work.goal -= 4; },
    rename: (p) => { m.crew.name = p.name; },
    start: (p) => { const w = { four: 2, passerelle: 4, salle: 6 }[p.work]; m.crew.work = { ...copie(m.ouvrageNeuf), work: p.work, weeks: w, goal: Math.max(6, m.crew.count * 2 * w) }; },
    close: () => { m.crew.work = null; },
    pause: (p) => { m.crew.pausedUntil = p.weeks ? new Date(Date.now() + p.weeks * 7 * 86400000).toISOString().slice(0, 10) : null; if (m.crew.work) { m.crew.work.mine.pausedUntil = m.crew.pausedUntil; m.crew.work.goal -= p.weeks * 2; } },
    inscription: (p) => { m.crew.work.inscription = p.text; m.crew.work.inscribedByMe = true; m.crew.work.mine.role = "inscription"; },
    decor: (p) => { m.crew.work.decor = p.decor; m.crew.work.mine.role = "decor"; },
    feu: () => { m.crew.work.fire = true; m.crew.work.mine.role = "feu"; },
  };
  const R = {
    titan_crew_v1: () => equipe(),
    titan_crew_act_v1: ({ p_action, p }) => { actions[p_action](p); return equipe(); },
    titan_create_guild: ({ p_name }) => { m.crew = { ...copie(m.crewNeuve), name: p_name }; return { id: m.crew.id }; },
    titan_join_guild: () => { m.crew = copie(m.crewInvitante); return { id: m.crew.id }; },
    titan_leave_guild: () => { m.crew = null; return true; },
    titan_send_guild_message: ({ p_content }) => { m.crew.messages.push({ id: `m${Date.now()}`, at: new Date().toISOString(), text: p_content, who: moi() }); return true; },
    titan_feed_v1: ({ p_before }) => { const l = m.moments.filter((x) => !p_before || x.created_at < p_before), page = l.slice(0, m.parPage); return { moments: copie(page), next: l.length > page.length ? page.at(-1).created_at : null }; },
    titan_reply_v1: ({ p_moment, p_body, p_delete }) => { const x = m.moments.find((y) => y.id === p_moment); if (!x) erreur("REPLY_NOT_FOUND"); if (p_delete) x.replies = x.replies.filter((r) => r.id !== p_delete); else x.replies.push({ id: `r${Date.now()}`, text: p_body, at: new Date().toISOString(), who: moi() }); return copie(x.replies); },
    titan_moment_cheer: ({ p_id }) => { const x = m.moments.find((y) => y.id === p_id); x.cheered = !x.cheered; x.cheers += x.cheered ? 1 : -1; return { cheered: x.cheered, count: x.cheers }; },
    titan_moment_delete: ({ p_id }) => { m.moments = m.moments.filter((x) => x.id !== p_id); return true; },
    titan_outings_v1: () => sorties(),
    titan_outing_act_v1: ({ p_outing, p_action, p_log }) => { const s = m.outings.find((x) => x.id === p_outing); if (!s) erreur("OUTING_NOT_FOUND");
      if (p_action === "going") { if (!s.left) erreur("OUTING_FULL"); s.me = "going"; s.left--; } else if (p_action === "declined") m.outings = m.outings.filter((x) => x !== s); else if (p_action === "cancel") s.cancelled = true; else { s.linked = Boolean(p_log); s.linkedCount += p_log ? 1 : -1; } return sorties(); },
    titan_outing_save_v1: ({ p }) => { const s = p.id ? m.outings.find((x) => x.id === p.id) : { id: "77777777-7777-4777-8777-777777777777", mine: true, me: "host", host: moi(), people: [], changed: [], linkedCount: 0, going: 1 };
      Object.assign(s, { sport: p.sport, area: p.area, place: p.place, note: p.note, startsAt: p.startsAt, minutes: p.minutes, pace: p.pace, seats: p.seats, left: p.seats, hasRoute: Boolean(p.route), line: null, distanceM: null, guests: (p.guests || []).map((id) => ({ id, name: m.amis.find((a) => a.id === id)?.name, status: "invited" })) });
      if (!p.id) m.outings.unshift(s); return sorties(); },
    titan_proposals_v1: () => copie(m.proposals),
    titan_proposal_v1: ({ p_action, p }) => { if (p_action === "send") m.proposals.unshift({ id: `q${m.proposals.length}`, mine: true, who: m.amis.find((a) => a.id === p.to), sport: p.sport, day: p.day, minutes: p.minutes, status: "pending" }); else m.proposals = m.proposals.filter((x) => x.id !== p.id); return copie(m.proposals); },
    titan_defis_v1: () => copie(m.defis),
    titan_defi_create_v1: ({ p }) => { m.defis.unshift({ ...copie(m.defiNeuf), format: p.format, weeks: p.weeks, target: p.format === "jours" ? p.days * p.weeks : null, trial: p.trial || null, members: [{ ...moi(), status: "joined", progress: 0 }, ...p.friends.map((id) => ({ id, name: m.amis.find((a) => a.id === id)?.name, me: false, status: "invited", progress: 0 }))] }); return copie(m.defis); },
    titan_defi_result_v1: ({ p_challenge, p }) => { const d = m.defis.find((x) => x.id === p_challenge), x = d.members.find((y) => y.me); x.day = new Date().toISOString().slice(0, 10); if (p.moves) x.moves = p.moves; x.minutes = p.showTime ? 61 : null; return copie(m.defis); },
    // Comme le vrai serveur : une personne invitée lit la forme et qui l'envoie, rien d'autre.
    titan_meme_seance_v1: () => copie(m.memes).map((d) => { if (d.me === "invited") for (const k of ["total", "done", "people", "iDid", "linked", "sent"]) delete d[k]; return d; }),
    titan_meme_seance_create_v1: ({ p }) => { m.memes.unshift({ ...copie(m.memeNeuve), id: `99999999-9999-4999-8999-${String(m.memes.length).padStart(12, "0")}`, min: p.min, times: p.times, seconds: p.seconds, rest: !p.times ? 0 : p.seconds <= 120 ? 60 : p.seconds <= 240 ? 120 : 180, sent: p.friends.map((i) => m.amis.find((a) => a.id === i)) }); return copie(m.memes); },
    titan_meme_seance_done_v1: ({ p_challenge, p_log }) => { const d = m.memes.find((x) => x.id === p_challenge), l = window.state.history.find((x) => x.id === p_log); if (!d || !l) erreur("LOG_NOT_ELIGIBLE");
      if (!d.iDid) d.done++; d.iDid = l.sport; d.linked = true; d.people = [...d.people.filter((x) => !x.me), { ...moi(), sport: l.sport }]; return copie(m.memes); },
    titan_challenge_respond: ({ p_id, p_action }) => { const e = m.memes.find((x) => x.id === p_id); if (e) { if (p_action === "join") { e.me = "joined"; e.total++; } else m.memes = m.memes.filter((x) => x !== e); return { status: p_action }; } const d = m.defis.find((x) => x.id === p_id); if (p_action === "join") { d.me = "joined"; d.members.find((x) => x.me).status = "joined"; } else m.defis = m.defis.filter((x) => x !== d); return true; },
    titan_routes_v1: () => copie(m.routes),
    titan_sport_profile_v1: ({ p_user } = {}) => (p_user ? m.profils[p_user] || null : m.profil),
    titan_sport_profile_save_v1: ({ p }) => { m.profil = p; m.regularite.list = p.regularity ? [{ id: "a", ...m.amis[0], me: false, days: 15 }, { ...moi(), days: m.regularite.mine.now }] : null; return m.profil; },
    titan_regularity_v1: () => copie(m.regularite),
    titan_notice_prefs_v1: ({ p }) => { if (p) Object.assign(m.avis, p); return copie(m.avis); },
    titan_club_refuge_v1: () => ({ seasons: m.saisons }),
    // « Pierre après pierre » (F15) : les mêmes réponses et les mêmes refus que supabase/migrations/20270105320100_shared_cairn.sql.
    titan_cairn_v1: () => leCairn(),
    titan_cairn_act_v1: ({ p_action, p }) => {
      const c = m.cairn, jourDit = new Date().toISOString().slice(0, 10);
      if (p.cairn && p.cairn !== c?.id) erreur("CAIRN_GONE");
      if (p_action === "choose") {
        if (!p.cairn && (!c || c.over)) m.cairn = { ...copie(m.cairnNeuf), before: c ? [{ endsOn: c.endsOn, stones: c.stones }, ...c.before] : [], people: [] };
        const n = m.cairn, vieux = n.mine;
        n.mine = { sport: p.sport, measure: p.measure, exercise: p.exercise || null, since: jourDit, word: null, days: vieux?.days || [], shows: vieux?.shows || [], figure: null };
        n.people = [{ ...moi(), sport: p.sport, measure: p.measure, word: null }, ...n.people.filter((x) => !x.me)];
      } else if (!c) erreur("CAIRN_GONE");
      else if (p_action === "leave") { c.mine = null; c.people = c.people.filter((x) => !x.me); }
      else if (p_action === "show") { if (!c.people.some((x) => x.id === p.person && !x.me)) erreur("CAIRN_PERSON_GONE"); c.mine.shows = [...new Set([...c.mine.shows, p.person])]; }
      else if (p_action === "hide") { c.mine.shows = p.person ? c.mine.shows.filter((x) => x !== p.person) : []; if (!c.mine.shows.length) c.mine.figure = null; }
      else erreur("CAIRN_INVALID");
      return leCairn();
    },
    titan_cairn_note_v1: ({ p }) => {
      const c = m.cairn, mots = ["notee", "egalee", "amelioree"];
      if (!c?.mine || c.id !== p.cairn) erreur("CAIRN_GONE");
      for (const id of p.logs) { const l = window.state.history.find((x) => x.id === id), j = l && window.TitanTraining.dayOf(l); if (j && !c.mine.days.includes(j)) { c.mine.days.push(j); c.stones++; } }
      if (c.mine.days.length && mots.indexOf(p.word) > mots.indexOf(c.mine.word)) c.mine.word = p.word;
      if (p.figure && c.mine.shows.length) c.mine.figure = { log: p.figure.log, v: p.figure.v, text: p.figure.text || null };
      const x = c.people.find((y) => y.me); if (x) x.word = c.mine.word;
      return leCairn();
    },
  };
  for (const nom of absent) R[nom] = () => { throw Object.assign(new Error(`Could not find the function public.${nom}`), { code: "PGRST202" }); };
  window.reponses = R;
}

/** Une page de la Communauté avec la Cordée commune. modele : ce qui change dans la situation de la maquette ; amis : ses relations. */
export async function commune(chemin = "/social", { modele = {}, amis = TROIS_AMIS, absent = [], drapeaux = {}, changer = null, ...reste } = {}) {
  const neuf = ouvrage({ stones: 0, inscription: null, startsOn: cle(0), mine: { stones: 0, role: null, pausedUntil: null, week: 0 } });
  const depart = { crew: cordee(), built: [bati()], invites: [], duo: null, outings: [sortie()], proposals: [], moments: partages(), parPage: 10, defis: [], memes: [], routes: [], profil: null, profils: {}, saisons: 2, amis,
    regularite: { mine: { now: 13, before: 11 }, list: null }, avis: { reponse: true, invitation: true, sortie: true, coach: true, ouvrage: true, perDay: 1, devices: 0 }, ouvrageNeuf: neuf, defiNeuf: defi(), memeNeuve: meme({ mine: true, from: { id: MOI, name: "Camille", me: true }, startsAt: jour(0), endsAt: jour(3), done: 0, total: 1, people: [] }), cairn: null, cairnNeuf: { id: "88888888-8888-4888-8888-888888888889", alone: false, startsOn: cle(0), endsOn: cle(27), over: false, stones: 0, before: [], mine: null, people: [] },
    crewNeuve: cordee({ id: "c-neuve", count: 1, members: [cordee().members[0]], work: null, messages: [] }), crewInvitante: cordee({ owner: false }), ...modele };
  const f = await servi(chemin, {
    drapeaux: { "screens.cordee_commune": true, ...drapeaux }, donnees: { modele: depart, absent, detail: DETAIL }, serveur,
    changer: (d) => {
      const o = d.rpc.titan_social_overview, base = o.friends[0] || {};
      o.friends = amis.map((a, i) => ({ ...(o.friends[i] || base), ...a })); o.requests_in = []; o.requests_out = []; o.challenges = []; o.moments = []; o.guild = null; o.expedition = null;
      Object.assign(d.rpc, { titan_buddy_v1: { status: "none", friends: [] }, titan_challenge_links_v1: [], titan_clubs_v1: d.rpc.titan_clubs_v1 }); d.rpc.titan_adventure_snapshot.avatar = "scout"; changer?.(d);
    }, ...reste });
  f.page.setDefaultTimeout(10000);
  return f;
}
