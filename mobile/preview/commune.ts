/* Preview only: the Cordée (N8) open, on the server its tests use (test-fixtures/commune.ts), which remembers what is done. `#Community?cordee=quatre`,
   with `vue=fil|defis|clubs|equipe|sortie` (and `id=s1`) as in a link, and on Friends. deux, quatre, dix: the three sizes of the file;
   F15, `#Cairn?cordee=quatre&cairn=cours` (or rien, montre, fini, seul), n=38 stones: the measure of each and the cairn.
   pause: I am at the refuge; neuve: no work yet; bati: a finished work, the next one to choose; seul: nobody yet; defi: two sides of a mountain, one resting; aller: I go to the outing;
   traces: friends who chose to show a track (F41), drawn by hand below: nobody's route. */
import { AMIS, ami, autre, bati, cairn, cle, cordee, cordeeDe, defi, LINA, meme, memeRecue, membre, mienne, MOI, moi, NOE, ouvrage, partages, serveur, sortie, type Modele } from "../test-fixtures/commune";
import type { MemeSeance } from "../src/core/memeSeance";
import { localDay } from "../src/lib/steps";
import { logs } from "./fixtures";
import { previewState } from "./state";

/** Mes jours sont ceux du journal de l'aperçu : la Cordée et la liste des amis disent le même nombre. */
const lundi = new Date(); lundi.setHours(12, 0, 0, 0); lundi.setDate(lundi.getDate() - ((lundi.getDay() + 6) % 7));
const mesJours = [0, 1, 2, 3, 4, 5, 6].map((i) => { const d = new Date(lundi); d.setDate(d.getDate() + i); return logs.some((l) => localDay(new Date(l.date)) === localDay(d)); });
const cas = previewState.params.cordee;
export const COMMUNE = !!cas, MEME = !!cas?.startsWith("meme");
const sansCordee = { crew: null, built: [], outings: [], drapeaux: { "screens.cordee_commune": false } };
const memes = (...l: MemeSeance[]): Partial<Modele> => ({ memes: l, drapeaux: { "screens.meme_seance": true } });
const NOMS = ["Adam Blanc", "Zoé Martin", "Camille Roy", "Élise Morel", "Inès Faure", "Hugo Perrin", "Jules Garnier", "Léa Fontaine", "Malo Girard", "Nina Caron", "Oscar Lemoine", "Paul Marchand", "Rose Dubois", "Sami Renard", "Tess Colin", "Théa Barbier", "Victor Aubry", "Yanis Leroux", "Jade Picard", "Lou Vasseur"];
const semaine = (n: number) => NOMS.slice(0, n).map((name, i) => ({ id: `s${i}`, name, week_days: 1 + (i % 4), last_active: i % 5 === 4 ? null : cle(-(i % 3)) }));
/** Une ligne inventée, comme le serveur les prépare : le plus grand côté à 1 000. */
const ligne = (f: (t: number) => [number, number]) => {
  const p = Array.from({ length: 90 }, (_, i) => f(i / 89)), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), k = 1000 / Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0);
  const q = p.map(([x, y]) => [Math.round((x - x0) * k), Math.round((y - y0) * k)] as const);
  return { v: 1, w: Math.max(...q.map((a) => a[0])), h: Math.max(...q.map((a) => a[1])), lines: [q.flat()] };
};
const partage = (i: number, x: object) => ({ ...partages()[i]!, replies: [], created_at: new Date(Date.now() - (3 + i * 7) * 3_600_000).toISOString(), ...x });
const jeux: Record<string, () => Partial<Modele>> = {
  traces: () => ({ outings: [], amis: AMIS.map((a) => ({ ...a, week_days: null, last_active: null })), drapeaux: { "screens.traces_amis": true },
    moments: [partage(0, { sport: "trail", title: "Trail", detail: "14,2 km en 1 h 31, 620 m de dénivelé", cheers: 4 }), partage(1, { sport: "running", title: "Course à pied", detail: "9,6 km en 48 min", cheers: 2 }), partage(2, {})] as Modele["moments"],
    plus: { titan_moment_traces_v1: { p1: ligne((t) => [t * 5 + 0.28 * Math.sin(t * 19), 1.5 - 1.5 * Math.sin(t * 2.6) + 0.22 * Math.sin(t * 31)]), p2: ligne((t) => { const a = 0.35 + t * 5.58; return [Math.cos(a) * (3 + 0.5 * Math.sin(3 * a)), Math.sin(a) * (1.25 + 0.28 * Math.cos(2 * a) + 0.12 * Math.sin(5 * a))]; }) } } }),
  quatre: () => ({}), dix: () => ({ crew: cordeeDe(10) }), neuve: () => ({ crew: cordee({ work: null }), built: [] }),
  deux: () => ({ crew: cordee({ count: 2, members: cordee().members.slice(0, 2), work: ouvrage({ work: "four", goal: 8, weeks: 2, stones: 5, inscription: null }), messages: [] }), built: [], amis: AMIS.slice(0, 1) }),
  pause: () => ({ crew: { ...cordee({ work: ouvrage({ mine: { stones: 11, role: null, pausedUntil: cle(9), week: 0 } }) }), pausedUntil: cle(9) } }),
  bati: () => ({ crew: cordee({ work: null }), built: [bati()] }),
  seul: () => ({ crew: null, built: [], outings: [], moments: [], amis: [] }),
  defi: () => ({ defis: [defi({ members: [membre(moi, 4), membre(ami(0), 3)] }), defi({ id: "d2", members: [membre(moi, 4), membre(ami(1), 2), membre(ami(2), 0, { hidden: true, resting: true } as object)] })] }),
  // F11, la semaine des amis, sans Cordée : amis0, amis2, amis20 ; le lundi, plusieurs encouragements, un envoi sans réseau.
  amis0: () => ({ ...sansCordee, amis: [], moments: [] }), amis2: () => ({ ...sansCordee, amis: semaine(2), moments: [] }), amis20: () => ({ ...sansCordee, amis: semaine(20), moments: [], semaine: { given: ["s1"], received: [{ id: "s2", name: "Camille Roy" }, { id: "s4", name: "Inès Faure" }] } }),
  amislundi: () => ({ ...sansCordee, amis: semaine(5).map((a) => ({ ...a, week_days: 0 })), moments: [] }),
  amisrecus: () => ({ ...sansCordee, amis: semaine(5), moments: [], semaine: { given: [], received: semaine(5).map(({ id, name }) => ({ id, name })) } }),
  amiscoupe: () => ({ ...sansCordee, amis: semaine(5), moments: [], refus: { titan_week_cheer_v1: "Network request failed" } }),
  // F18, la même séance : la carte, reçue, faite, après la date, à envoyer.
  meme: () => memes(meme()), memerecue: () => memes(memeRecue()), memefaite: () => memes(meme({ iDid: "running", linked: true, done: 5, people: [{ id: moi.id!, name: "Camille", me: true, sport: "running" }, ...meme().people] })),
  memetard: () => memes(meme({ startsAt: cle(-5), endsAt: cle(-2) })), memedebut: () => memes(meme({ done: 0, people: [], total: 3 })), memevide: () => memes(), memesans: () => memes(meme({ min: 30, times: 0, seconds: 0, rest: 0 })), memelongue: () => memes(meme({ min: 90, times: 8 })),
  memetous: () => memes(meme({ iDid: "running", linked: true, done: 3, total: 3, people: [...meme().people.slice(0, 2), { id: moi.id!, name: "Camille", me: true, sport: "running" }] })),
  aller: () => ({ outings: [sortie({ me: "going", left: 3 })] }),
};
/** F15 : la course du journal de l'aperçu, et les pierres demandées. */
const course = { sport: "running", measure: "allure" }, n = Number(previewState.params.n ?? 38), gens = (figure?: { v: number; text: string }) => [autre(MOI, "Camille", "running", "allure", "egalee"), autre(LINA, "Lina Moreau", "climbing", "cotation", "amelioree", figure ? { figure } : {}), autre(NOE, "Noé Petit", "swimming", "nage", "notee"), cairn().people[3]!];
const cairns: Record<string, () => Partial<Modele>> = {
  rien: () => ({ cairn: null }), cours: () => ({ cairn: cairn({ stones: n, mine: mienne({ ...course, days: [cle(-3)], word: "egalee" }), people: gens() }) }),
  montre: () => ({ cairn: cairn({ stones: n, mine: mienne({ ...course, days: [cle(-3)], word: "egalee", shows: [LINA] }), people: gens({ v: 13, text: "6b" }) }) }),
  fini: () => ({ cairn: cairn({ stones: n, over: true, startsOn: cle(-40), endsOn: cle(-13), before: [{ endsOn: cle(-60), stones: 41 }], mine: mienne({ ...course, days: [cle(-30)], since: cle(-40), word: "egalee" }), people: gens() }) }),
  seul: () => ({ crew: null, cairn: cairn({ alone: true, stones: n, mine: mienne({ ...course, days: [cle(-3)], word: "egalee" }), people: gens().slice(0, 1) }) }),
};
export const CAIRN = !!cas && !!previewState.params.cairn;
const s = cas ? serveur({ ...(jeux[cas] ?? jeux.quatre!)(), ...(CAIRN ? { ...cairns[previewState.params.cairn!]?.(), drapeaux: { "screens.cairn": true } } : {}) }) : null, me = s?.m.crew?.members.find((m) => m.me);
if (me) me.days = mesJours;
// Une sortie part à 9 h, pas à l'heure où l'on ouvre l'aperçu.
for (const o of s?.m.outings ?? []) { const d = new Date(o.startsAt); d.setHours(9, 0, 0, 0); o.startsAt = d.toISOString(); }
export const reponseCommune = (nom: string, p: Record<string, unknown>) => s!.rpc(nom, p).setHeader();
