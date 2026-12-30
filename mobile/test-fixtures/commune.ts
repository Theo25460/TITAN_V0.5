/* Le serveur simulé de la Cordée (N8), pour les essais de l'application. Il a de la mémoire : une action change ce que la lecture suivante rend, comme
   les fonctions de supabase/migrations/20270105210100_community_crew.sql. Le même modèle que tests/e2e/_commune.mjs, côté site. */
import type { Attente, CairnAmi, Cordee, DefiCommun, InvitationCordee, MembreDefi, MonParcours, Ouvrage, Partage, ProfilSportif, Proposition, Qui, Regularite, ReglagesAvis, Sortie, VueCordee } from "../src/data/commune";
import type { LeCairn, MienneCairn, MotCairn, PersonneCairn } from "../src/core/cairn";
import { type FaitePar, Meme, type MemeSeance } from "../src/core/memeSeance";
import { social as SOCIAL } from "./data";

export const jour = (n: number) => new Date(Date.now() + n * 86400000).toISOString();
export const cle = (n: number) => jour(n).slice(0, 10);
export const MOI = "owner-a", LINA = "22222222-2222-4222-8222-222222222222", NOE = "33333333-3333-4333-8333-333333333333", SACHA = "44444444-4444-4444-8444-444444444444";
export const AMIS = [{ id: LINA, name: "Lina Moreau" }, { id: NOE, name: "Noé Petit" }, { id: SACHA, name: "Sacha Roux" }];
const S = (...j: number[]) => [0, 1, 2, 3, 4, 5, 6].map((i) => j.includes(i));
const moi: Qui = { id: MOI, name: "Camille", me: true }, ami = (i: number): Qui => ({ ...AMIS[i]!, me: false });
/** Un tour de lac dessiné à la main, en cent-millièmes de degré : aucun vrai parcours. */
const LAC = { segs: [Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * Math.PI * 2; return [4588800 + Math.round(3300 * Math.sin(a) + 600 * Math.sin(3 * a)), 615000 + Math.round(9300 * Math.cos(a) + 1200 * Math.cos(2 * a))] as [number, number]; })] };

export const ouvrage = (x: Partial<Ouvrage> = {}): Ouvrage => ({ id: "w1", work: "salle", region: "aube", goal: 48, weeks: 6, startsOn: cle(-31), endsOn: cle(11), stones: 38, inscription: "Montée pierre à pierre", decor: null, fire: false, finishedAt: null, closedAt: null,
  names: [], others: 0, inscribedByMe: false, week: 8, mine: { stones: 11, role: null, pausedUntil: null, week: 3 }, ...x });
export const cordee = (x: Partial<Cordee> = {}): Cordee => ({ id: "c-lac", name: "Cordée du lac", motto: null, code: "G-LAC7", owner: true, since: "2026-09-03T08:00:00Z", count: 4, big: false, invited: [],
  members: [{ ...moi, owner: true, resting: false, days: S(0, 2, 4) }, { ...ami(0), owner: false, resting: false, days: S(1, 3) }, { ...ami(1), owner: false, resting: false, days: S(0, 1, 5) }, { ...ami(2), owner: false, resting: true, days: null }],
  work: ouvrage(), messages: [{ id: "m1", at: jour(-0.3), text: "On se retrouve dimanche au ponton ?", who: ami(0) }], ...x });
/** Une Cordée de n personnes : 2, 4 et 10 sont les trois tailles de recette du dossier. */
export const cordeeDe = (n: number, x: Partial<Cordee> = {}) => cordee({ count: n, members: Array.from({ length: n }, (_, i) => (i ? { id: `p${i}`, name: `Personne ${i}`, me: false, owner: false, resting: false, days: S(i % 7) } : cordee().members[0]!)), ...x });
export const bati = (x: Partial<Ouvrage> = {}) => ouvrage({ id: "w0", work: "four", goal: 16, stones: 16, weeks: 2, decor: "fanions", inscription: "Le premier pain était brûlé", finishedAt: jour(-40), closedAt: jour(-40), mine: null, names: [moi, ami(0), ami(1)], ...x });
export const sortie = (x: Partial<Sortie> = {}): Sortie => ({ id: "s1", mine: false, host: ami(0), sport: "cycling", area: "Tour du lac", startsAt: jour(3), minutes: 120, pace: "tranquille", seats: 6, left: 4, going: 2, me: "invited", changed: [], changedAt: null,
  cancelled: false, started: false, over: false, people: [ami(1)], linked: false, linkedCount: 0, hasRoute: true, ...x });
export const partages = (): Partage[] => [
  { id: "p1", kind: "session", sport: "running", title: "Course à pied · 6 km", detail: "38 min", created_at: jour(-1), mine: false, author: { id: SACHA, name: "Sacha Roux" }, cheers: 2, cheered: false, replies: [{ id: "r1", text: "Belle sortie !", at: jour(-0.8), who: ami(0) }] },
  { id: "p2", kind: "session", sport: "climbing", title: "Escalade · 1 h 20", detail: "", created_at: jour(-2), mine: true, author: { id: MOI, name: "Camille" }, cheers: 3, cheered: false, replies: [] },
  { id: "p3", kind: "session", sport: "swimming", title: "Natation · 1,2 km", detail: "", created_at: jour(-3), mine: false, author: { id: NOE, name: "Noé Petit" }, cheers: 0, cheered: false, replies: [] },
] as unknown as Partage[];
export const membre = (q: Qui, progress: number, x: Partial<MembreDefi> = {}): MembreDefi => ({ ...q, status: "joined", progress, day: null, minutes: null, outcome: null, moves: null, ...x });
export const defi = (x: Partial<DefiCommun> = {}): DefiCommun => ({ id: "d1", format: "jours", weeks: 2, target: 6, sport: null, trial: null, distanceM: null, line: null, startsAt: jour(-6), endsAt: jour(8), ended: false, mine: true, me: "joined", from: moi, members: [membre(moi, 4), membre(ami(0), 3)], ...x });
/** F15 : ma mesure, une autre personne, et un cairn de vingt jours. La nageuse, le grimpeur, une coureuse, et quelqu'un au refuge. */
export const mienne = (x: Partial<MienneCairn> = {}): MienneCairn => ({ sport: "swimming", measure: "nage", exercise: null, since: cle(-20), word: null, days: [], shows: [], figure: null, ...x });
export const autre = (id: string, name: string, sport: string, measure: string, word: PersonneCairn["word"], x: Partial<PersonneCairn> = {}): PersonneCairn => ({ id, name, me: id === MOI, sport, measure, word, ...x });
export const cairn = (x: Partial<LeCairn> = {}): LeCairn => ({ id: "cairn-1", alone: false, startsOn: cle(-20), endsOn: cle(7), over: false, stones: 38, before: [], mine: mienne(),
  people: [autre(MOI, "Camille", "swimming", "nage", null), autre(LINA, "Lina Moreau", "climbing", "cotation", "amelioree"), autre(NOE, "Noé Petit", "running", "allure", "notee"), { id: SACHA, name: "Sacha Roux", me: false, resting: true }], ...x });
export const MEME = "88888888-8888-4888-8888-888888888888";
const fait = (i: number, sport: string): FaitePar => ({ ...AMIS[i]!, me: false, sport });
/** La même séance (F18) : quatre sur six l'ont faite, chacun dans son sport, et il reste deux jours. */
export const meme = (x: Partial<MemeSeance> = {}): MemeSeance => ({ id: MEME, min: 45, times: 5, seconds: 240, rest: 120, startsAt: jour(-1.2), endsAt: jour(1.8), me: "joined", mine: false, from: { ...AMIS[0]!, me: false }, done: 4, total: 6, iDid: null, linked: false,
  people: [fait(0, "swimming"), fait(1, "cycling"), fait(2, "running")], sent: [], ...x });
/** Ce que reçoit une personne invitée : la forme, la date et qui propose, rien de plus. */
export const memeRecue = (x: Partial<MemeSeance> = {}) => { const { done: _d, total: _t, people: _p, iDid: _i, linked: _l, sent: _s, ...reste } = meme({ me: "invited", startsAt: jour(-0.1), endsAt: jour(2.9), ...x }); return reste as MemeSeance; };
export { ami, LAC, moi };

export type Modele = {
  /** F15 : le cairn en cours, et les jours que le serveur connaît pour chaque séance. */ cairn: LeCairn | null; seances: Record<string, string>;
  crew: Cordee | null; built: Ouvrage[]; invites: InvitationCordee[]; duo: Qui | null; outings: Sortie[]; proposals: Proposition[]; moments: Partage[]; parPage: number; defis: DefiCommun[]; memes: MemeSeance[]; /** Le sport de la séance que je choisis, que seul le serveur lit. */ sportFait: string; routes: MonParcours[];
  profil: ProfilSportif | null; profils: Record<string, ProfilSportif | null>; saisons: number; regularite: Regularite; avis: ReglagesAvis; cairns: CairnAmi[]; amis: { id: string; name: string; week_days?: number | null; last_active?: string | null }[];
  /** F11 : qui j'encourage cette semaine, et qui m'encourage. */ semaine: { given: string[]; received: { id: string; name: string }[] };
  /** Les fonctions que ce serveur ne connaît pas encore. */ absent: string[]; /** Un refus à rendre une fois. */ refus: Record<string, string>; drapeaux: Record<string, boolean>; /** Des réponses en plus, par fonction. */ plus: Record<string, unknown>;
};
export const TOUT = ["titan_crew_v1", "titan_crew_act_v1", "titan_waiting_v1", "titan_outings_v1", "titan_proposals_v1", "titan_feed_v1", "titan_defis_v1", "titan_sport_profile_v1", "titan_regularity_v1", "titan_notice_prefs_v1", "titan_friend_cairns_v1", "titan_club_refuge_v1"];
type P = Record<string, unknown>;

/** Les jours de quelqu'un, comptés une seule fois : la liste des amis dit la même chose que la Cordée, et rien pour une personne au refuge. */
const joursDe = (c: Cordee | null, id: string) => { const m = c?.members.find((x) => x.id === id); return m ? { week_days: m.days ? m.days.filter(Boolean).length : null, last_active: m.days ? cle(0) : null } : {}; };

export function serveur(changer: Partial<Modele> = {}) {
  const m: Modele = { cairn: null, seances: {}, crew: cordee(), built: [bati()], invites: [], duo: null, outings: [sortie()], proposals: [], moments: partages(), parPage: 10, defis: [], memes: [], sportFait: "running", routes: [], profil: null, profils: {}, saisons: 2, regularite: { mine: { now: 13, before: 11 }, list: null },
    avis: { reponse: true, invitation: true, sortie: true, coach: true, ouvrage: true, perDay: 1, devices: 0 }, cairns: [], amis: AMIS, semaine: { given: [], received: [] }, absent: [], refus: {}, plus: {}, ...changer, drapeaux: { "screens.cordee_commune": true, ...changer.drapeaux } };
  const appels: { nom: string; p: P }[] = [];
  const non = (code: string): never => { throw { code: "P0001", message: code }; }, copie = <V,>(x: V): V => JSON.parse(JSON.stringify(x)) as V;
  const vue = (): VueCordee => ({ crew: m.crew, monday: cle(-2), built: m.built, invites: m.invites, duo: m.duo });
  const leCairn = () => ({ crew: m.crew && { id: m.crew.id, name: m.crew.name }, cairn: m.cairn });
  const nom = (id: unknown) => m.amis.find((a) => a.id === id)?.name ?? "";
  const dedans = () => m.crew ?? non("CREW_NONE"), chantier = () => dedans().work ?? non("WORK_NONE");
  const actes: Record<string, (p: P) => void> = {
    answer: (p) => { const i = m.invites.find((x) => x.crew === p.crew) ?? non("CREW_INVITE_GONE"); m.invites = m.invites.filter((x) => x !== i); if (p.yes) m.crew = cordee({ id: i.crew, name: i.name, owner: false }); },
    invite: (p) => { dedans().invited.push({ id: String(p.user), name: nom(p.user) }); },
    remove: (p) => { const c = dedans(); c.members = c.members.filter((x) => x.id !== p.user); c.count--; if (c.work) c.work.goal -= 4; },
    rename: (p) => { dedans().name = String(p.name); },
    start: (p) => { const c = dedans(), weeks = ({ four: 2, passerelle: 4, salle: 6 } as Record<string, number>)[String(p.work)]!; c.work = ouvrage({ work: p.work as Ouvrage["work"], weeks, goal: Math.max(6, c.count * 2 * weeks), stones: 0, inscription: null, startsOn: cle(0), endsOn: cle(weeks * 7), mine: { stones: 0, role: null, pausedUntil: null, week: 0 } }); },
    close: () => { dedans().work = null; },
    pause: (p) => { const n = Number(p.weeks), w = m.crew!.work; m.crew!.pausedUntil = n ? cle(n * 7) : null; if (n) chantier(); if (w) { w.mine!.pausedUntil = m.crew!.pausedUntil; w.goal -= n * 2; } },
    inscription: (p) => { const w = chantier(); w.inscription = String(p.text); w.inscribedByMe = true; w.mine!.role = "inscription"; },
    decor: (p) => { const w = chantier(); w.decor = p.decor as Ouvrage["decor"]; w.mine!.role = "decor"; },
    feu: () => { const w = chantier(); w.fire = true; w.mine!.role = "feu"; },
  };
  const attente = (): Attente => ({
    invites: m.invites.map((i) => ({ crew: i.crew, name: i.name, from: i.from })), outings: m.outings.filter((s) => s.me === "invited" && !s.cancelled).map((s) => ({ id: s.id, who: s.host!, sport: s.sport, area: s.area, startsAt: s.startsAt })),
    proposals: m.proposals.filter((x) => !x.mine && x.status === "pending").map((x) => ({ id: x.id, who: x.who, sport: x.sport, day: x.day, minutes: x.minutes })), defis: m.defis.filter((d) => d.me === "invited").map((d) => ({ id: d.id, who: d.from!, format: d.format })),
    ...(m.drapeaux["screens.meme_seance"] ? { shapes: m.memes.filter((d) => d.me === "invited").map((d) => ({ id: d.id, who: d.from!, min: d.min, times: d.times, seconds: d.seconds })) } : {}),
  }) as Attente;
  const R: Record<string, (p: P) => unknown> = {
    titan_feature_flags_v1: () => ({ flags: m.drapeaux }),
    titan_week_cheers_v1: () => m.semaine,
    titan_week_cheer_v1: (p) => { m.semaine.given = [...m.semaine.given.filter((x) => x !== p.p_to), ...(p.p_on ? [String(p.p_to)] : [])]; return m.semaine; },
    titan_social_overview: () => ({ ...copie(SOCIAL), friends: m.amis.map((a, i) => ({ ...(SOCIAL.friends[i] ?? SOCIAL.friends[0]!), avatar: "scout", ...joursDe(m.crew, a.id), ...a })), requests_in: [], requests_out: [], challenges: [], moments: [], guild: null, expedition: null }),
    titan_blocks_v1: () => [], titan_buddy_v1: () => ({ status: "none", friends: [] }), titan_challenge_links_v1: () => [], titan_cordees_v1: () => ({ cordees: [], titles: [] }),
    titan_crew_v1: vue, titan_waiting_v1: attente,
    titan_crew_act_v1: (p) => { actes[String(p.p_action)]!(p.p as P); return vue(); },
    titan_create_guild: (p) => { m.crew = cordee({ id: "c-neuve", name: String(p.p_name), count: 1, members: [cordee().members[0]!], work: null, messages: [] }); return { id: m.crew.id }; },
    titan_join_guild: () => { m.crew = cordee({ owner: false }); return { id: m.crew.id }; },
    titan_leave_guild: () => { m.crew = null; return true; },
    titan_feed_v1: (p) => { const l = m.moments.filter((x) => !p.p_before || x.created_at < String(p.p_before)), page = l.slice(0, m.parPage); return { moments: page, next: l.length > page.length ? page[page.length - 1]!.created_at : null }; },
    titan_reply_v1: (p) => { const x = m.moments.find((y) => y.id === p.p_moment) ?? non("REPLY_NOT_FOUND"); x.replies = p.p_delete ? x.replies!.filter((r) => r.id !== p.p_delete) : [...x.replies!, { id: `r-${x.replies!.length + 1}-moi`, text: String(p.p_body), at: jour(0), who: moi }]; return x.replies; },
    titan_moment_cheer: (p) => { const x = m.moments.find((y) => y.id === p.p_id)!; x.cheered = !x.cheered; x.cheers += x.cheered ? 1 : -1; return { cheered: x.cheered, count: x.cheers }; },
    titan_outings_v1: () => m.outings.map((s) => (s.mine || s.me === "going" ? { place: "Devant le ponton des pédalos", note: "Prends une veste.", line: LAC, distanceM: 38000, ...s } : s)),
    titan_outing_act_v1: (p) => { const s = m.outings.find((x) => x.id === p.p_outing) ?? non("OUTING_NOT_FOUND"); if (p.p_action === "going") { if (!s.left) non("OUTING_FULL"); s.me = "going"; s.left--; } else if (p.p_action === "declined") m.outings = m.outings.filter((x) => x !== s); else if (p.p_action === "cancel") s.cancelled = true; else { s.linked = !!p.p_log; s.linkedCount += p.p_log ? 1 : -1; } return R.titan_outings_v1!({}); },
    titan_outing_save_v1: (q) => { const p = q.p as P & Partial<Sortie>, s = p.id ? m.outings.find((x) => x.id === p.id)! : sortie({ id: "s-neuve", mine: true, me: "host", host: moi, people: [], going: 1 }); Object.assign(s, p, { left: p.seats, hasRoute: !!p.route, guests: ((p.guests as unknown as string[]) ?? []).map((id) => ({ id, name: nom(id), me: false, status: "invited" })) }); if (!p.id) m.outings.unshift(s); return R.titan_outings_v1!({}); },
    titan_proposals_v1: () => m.proposals,
    titan_proposal_v1: (q) => { const p = q.p as P; if (q.p_action === "send") m.proposals.unshift({ id: `q${m.proposals.length}`, mine: true, who: { id: String(p.to), name: nom(p.to), me: false }, sport: String(p.sport), day: String(p.day), minutes: Number(p.minutes), status: "pending" }); else m.proposals = m.proposals.filter((x) => x.id !== p.id); return m.proposals; },
    titan_defis_v1: () => m.defis,
    titan_defi_create_v1: (q) => { const p = q.p as P; m.defis.unshift(defi({ id: "d-neuf", format: p.format as DefiCommun["format"], weeks: Number(p.weeks), target: p.format === "jours" ? Number(p.days) * Number(p.weeks) : 0, trial: (p.trial as string) ?? null, members: [membre(moi, 0), ...(p.friends as string[]).map((id) => membre({ id, name: nom(id), me: false }, 0, { status: "invited" }))] })); return m.defis; },
    titan_defi_result_v1: (q) => { const p = q.p as P, x = m.defis.find((d) => d.id === q.p_challenge)!.members.find((y) => y.me)!; x.day = cle(0); if (p.moves) x.moves = p.moves as string[]; x.minutes = p.showTime ? 61 : null; return m.defis; },
    titan_meme_seance_v1: () => m.memes.map((d) => (d.me === "invited" ? memeRecue(d) : d)),
    titan_meme_seance_create_v1: (q) => {
      const { min, times, seconds, friends } = q.p as { min: number; times: number; seconds: number; friends: string[] };
      m.memes.unshift(meme({ id: `99999999-9999-4999-8999-${String(m.memes.length).padStart(12, "0")}`, ...Meme.forme({ min, times, seconds }), mine: true, from: { id: MOI, name: "Camille", me: true }, startsAt: jour(0), endsAt: jour(3), done: 0, total: 1, people: [], sent: friends.map((id) => ({ id, name: nom(id) })) }));
      return m.memes;
    },
    titan_meme_seance_done_v1: (q) => { const d = m.memes.find((x) => x.id === q.p_challenge) ?? non("LOG_NOT_ELIGIBLE"); if (!d.iDid) d.done++; d.iDid = m.sportFait; d.linked = true; d.people = [...d.people.filter((x) => !x.me), { id: MOI, name: "Camille", me: true, sport: m.sportFait }]; return m.memes; },
    titan_challenge_respond: (p) => {
      const e = m.memes.find((x) => x.id === p.p_id);
      if (e) { if (p.p_action === "join") { e.me = "joined"; e.total++; } else m.memes = m.memes.filter((x) => x !== e); return true; }
      const d = m.defis.find((x) => x.id === p.p_id)!; if (p.p_action === "join") { d.me = "joined"; d.members.find((x) => x.me)!.status = "joined"; } else m.defis = m.defis.filter((x) => x !== d); return true;
    },
    titan_routes_v1: () => m.routes,
    titan_sport_profile_v1: (p) => (p.p_user ? m.profils[String(p.p_user)] ?? null : m.profil),
    titan_sport_profile_save_v1: (q) => { m.profil = q.p as ProfilSportif; m.regularite.list = m.profil.regularity ? [{ ...ami(0), days: 15 }, { ...moi, days: m.regularite.mine.now }] : null; return m.profil; },
    titan_regularity_v1: () => m.regularite,
    titan_notice_prefs_v1: (p) => { if (p.p) Object.assign(m.avis, p.p); return m.avis; },
    titan_device_v1: (p) => { m.avis.devices = p.p_platform ? 1 : 0; return true; },
    titan_club_refuge_v1: () => ({ seasons: m.saisons }), titan_friend_cairns_v1: () => m.cairns,
    titan_cairn_word_v1: () => true,
    // « Pierre après pierre » (F15) : les mêmes réponses et les mêmes refus que supabase/migrations/20270105320100_shared_cairn.sql.
    titan_cairn_v1: () => leCairn(),
    titan_cairn_act_v1: (q) => {
      const p = q.p as P, c = m.cairn, mien = () => c?.mine ?? non("CAIRN_GONE");
      if (p.cairn && p.cairn !== c?.id) non("CAIRN_GONE");
      if (q.p_action === "choose") {
        if (!p.cairn && (!c || c.over)) m.cairn = { id: "cairn-neuf", alone: !m.crew, startsOn: cle(0), endsOn: cle(27), over: false, stones: 0, before: c ? [{ endsOn: c.endsOn, stones: c.stones }, ...c.before] : [], mine: null, people: [] };
        const n = m.cairn!, sport = String(p.sport), measure = String(p.measure);
        n.mine = { sport, measure, exercise: (p.exercise as string) ?? null, since: cle(0), word: null, days: n.mine?.days ?? [], shows: n.mine?.shows ?? [], figure: null };
        n.people = [{ id: MOI, name: "Camille", me: true, sport, measure, word: null }, ...n.people.filter((x) => !x.me)];
      } else if (q.p_action === "leave") { mien(); c!.mine = null; c!.people = c!.people.filter((x) => !x.me); }
      else if (q.p_action === "show") { if (!c!.people.some((x) => x.id === p.person && !x.me)) non("CAIRN_PERSON_GONE"); mien().shows = [...new Set([...mien().shows, String(p.person)])]; }
      else { mien().shows = p.person ? mien().shows.filter((x) => x !== p.person) : []; if (!mien().shows.length) mien().figure = null; }
      return leCairn();
    },
    titan_cairn_note_v1: (q) => {
      const p = q.p as P, c = m.cairn, mots: (MotCairn | null)[] = [null, "notee", "egalee", "amelioree"], mot = (p.word ?? null) as MotCairn | null;
      if (!c?.mine || c.id !== p.cairn) return non("CAIRN_GONE");
      for (const id of p.logs as string[]) { const j = m.seances[id]; if (j && !c.mine.days.includes(j)) { c.mine.days.push(j); c.stones++; } }
      if (c.mine.days.length && mots.indexOf(mot) > mots.indexOf(c.mine.word)) c.mine.word = mot;
      if (p.figure && c.mine.shows.length) c.mine.figure = p.figure as { log: string; v: number };
      const x = c.people.find((y) => y.me); if (x) x.word = c.mine.word;
      return leCairn();
    },
  };
  /** Une réponse de PostgREST : jamais le même objet, comme sur un vrai réseau. */
  const repondre = (n: string, p: P = {}) => {
    appels.push({ nom: n, p });
    try {
      if (m.absent.includes(n)) throw { code: "PGRST202", message: `Could not find the function public.${n}` };
      if (m.refus[n]) { const code = m.refus[n]!; delete m.refus[n]; non(code); }
      const r = n in m.plus ? m.plus[n] : n in R ? R[n]!(p) : null;
      return { data: r === undefined ? null : copie(r), error: null };
    } catch (error) { if (error instanceof Error) throw error; return { data: null, error }; }
  };
  /** À poser dans `mockRpc.mockImplementation`. */
  const rpc = (n: string, p?: P) => { const r = Promise.resolve().then(() => repondre(n, p)); return { setHeader: () => r, then: (oui: (v: unknown) => unknown, rate?: (e: unknown) => unknown) => r.then(oui, rate) }; };
  return { m, rpc, appels, vers: (n: string) => appels.filter((a) => a.nom === n).map((a) => a.p) };
}
export type Serveur = ReturnType<typeof serveur>;
