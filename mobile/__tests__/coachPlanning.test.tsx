/* L8 (section 5, Planning: « Une séance proposée par un coach porte son portrait »). One case per test, the same as the website's
   (tests/coach-planning.test.mjs): its own line, the one already there, to accept, moved, taken away, cancelled by the coach; then the
   screens that say it without a call: the Planning, the bell, « Confidentialité ». No word of the coach is kept but the title. */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { RefreshControl } from "react-native";
import { type Schedule, WeekPlan } from "../src/core";
import { Prevision } from "../src/core/planning";
import { type CoachMemory, followLine, intactLine, linkLine, memoryKey, placeCoach, proposedTo, rememberCoach, spotOf, takenLines, tidyCoach } from "../src/data/coachMemory";
import { attendre, dans, dit, ecrits, garde, mockNav, monde, montrer, partir, poser, seance, textes } from "../test-fixtures/planning";

const mockPortal = jest.fn(async (_owner: string, _name: string, _params: { p_action?: string }): Promise<unknown> => { throw new Error("AUTH_REQUIRED"); });
const mockProfil = { data: { id: "owner-a", username: "Alex", privacy: {} }, isFetching: false, isLoading: false, error: null, refetch: jest.fn() };
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), ownerRpc: (o: string, n: string, p: object) => mockPortal(o, n, p) }));
jest.mock("../src/data/auth", () => ({ useOwner: () => jest.requireActual("../test-fixtures/planning").monde.compte, useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => jest.requireActual("../test-fixtures/planning").monde.enLigne }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => jest.requireActual("../test-fixtures/planning").mockNav }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => ({ rec: null }) }));
jest.mock("../src/data/live", () => ({ ...jest.requireActual("../src/data/live"), useLiveFlag: () => true, useSavedLive: () => null }));
jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../test-fixtures/planning").hooks(), useProfile: () => mockProfil }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { PlanningScreen } = require("../src/screens/planning/PlanningScreen");
const { PrivacyScreen } = require("../src/screens/settings/PrivacyScreen");
const { InboxScreen } = require("../src/screens/inbox/InboxScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const O = "owner-a", AUJ = "2026-12-24", DEMAIN = "2026-12-25", OPT = { today: AUJ };
const LIEN = { id: "l1", coach_name: "Hélène Marchetti" };
const du = (plus: object = {}) => ({ id: "t1", title: "Côtes courtes", sport: "running", status: "accepted", planned_date: DEMAIN, instructions: "PRIVÉ 6 x 1 min", ...plus });
const sait = () => garde.qc.getQueryData<CoachMemory>(memoryKey(O)) ?? null;
const retenir = (...taches: ReturnType<typeof du>[]) => rememberCoach(garde.qc, O, { links: [LIEN], tasks: { l1: taches } }, AUJ);
let schedule: Schedule = {};
/** Le planning du compte sur quatre semaines, tel que l'écran le lit. */
const lire = (jour: string) => Prevision.semaine(WeekPlan.week(schedule, [], { week: jour, today: AUJ, zone: null, pauses: [] }), [], { today: AUJ, zone: null }).jours;
const tous = () => [0, 7, 14, 21].flatMap((n) => lire(WeekPlan.addDays(AUJ, n)));
const prevues = () => tous().flatMap((j) => j.prevues);
const ligneDe = (titre: string) => prevues().find((p) => p.note === titre)!;
const prevoir = (quoi: object) => { schedule = Prevision.prevoir(schedule, quoi as never, OPT).schedule; };
const reporter = (jour: string) => { schedule = Prevision.reporter(schedule, ligneDe("Côtes courtes").id, jour, OPT).schedule; };
/** Accepted on this phone: the line it put is the session's own. */
function accepter(taches = [du()], posee = true) {
  schedule = {};
  retenir(...taches);
  for (const x of taches) { const r = Prevision.prevoir(schedule, { jour: x.planned_date, sport: x.sport, note: x.title }, OPT); schedule = r.schedule; linkLine(garde.qc, O, { ...x, link: "l1" }, r.id, schedule, posee, AUJ); }
}
/** What four weeks show: the day, on the line of the planning or on a line of its own. */
const montre = (jours = tous(), today = AUJ) => {
  const { on, alone } = placeCoach(sait(), jours, schedule, today);
  return [...jours.flatMap((j) => j.prevues.filter((p) => on.has(p.id)).map((p) => `${p.jour} sa ligne`)), ...[...alone].flatMap(([k, l]) => l.map((s) => `${k} seule, ${s.state}`))];
};
beforeEach(async () => { await partir(); schedule = {}; });
afterEach(() => jest.useRealTimers());

/* ---------- One place, and only one ---------- */
test("F3: the person's own session of the same sport stays theirs, the coach's has its own line; the coach's title on a line is the coach's", () => {
  prevoir({ jour: DEMAIN, sport: "running", minutes: 45, note: "Footing" });
  retenir(du());
  // Before F3 the portrait went on « Footing », and « Côtes courtes » was seen nowhere.
  expect(montre()).toEqual([`${DEMAIN} seule, accepted`]);
  // Two lines of the same sport: the one that carries the coach's title.
  prevoir({ jour: DEMAIN, sport: "running", note: "Côtes courtes" });
  expect(montre()).toEqual([`${DEMAIN} sa ligne`]);
  const { on, sessions } = placeCoach(sait(), tous(), schedule, AUJ), id = ligneDe("Côtes courtes").id;
  expect(on).toEqual(new Map([[id, "Hélène Marchetti"]]));
  expect(sessions.get(id)).toMatchObject({ id: "t1", title: "Côtes courtes", coach: "Hélène Marchetti" });
});
test("F3: a link made before, on a line of the person's own, is not read any more; one made on the coach's title is", () => {
  prevoir({ jour: DEMAIN, sport: "running", minutes: 45, note: "Footing" });
  retenir(du());
  const pose = (line: object) => garde.qc.setQueryData<CoachMemory>(memoryKey(O), (m) => ({ ...m!, sessions: m!.sessions.map((s) => ({ ...s, line: { id: ligneDe("Footing").id, born: `${DEMAIN}`, placed: false, ...line } })) }));
  pose({});
  expect(montre()).toEqual([`${DEMAIN} seule, accepted`]);
  expect(takenLines(sait(), schedule)).toEqual([]);
});
test("F3: can the coach's session take its day? here, the person already has this sport, free, or past", () => {
  const x = { ...du(), link: "l1" }, ou = () => { const { state, others } = spotOf(sait(), schedule, lire, x, AUJ); return [state, others.map((p) => p.note)]; };
  retenir(du());
  expect(ou()).toEqual(["free", []]);
  prevoir({ jour: DEMAIN, sport: "running", minutes: 45, note: "Footing" });
  prevoir({ jour: DEMAIN, sport: "cycling", minutes: 60, note: "Vélo" });
  expect(ou()).toEqual(["busy", ["Footing"]]);
  accepter();
  expect(ou()).toEqual(["here", []]);
  expect(spotOf(sait(), schedule, lire, { ...x, planned_date: "2026-12-23" }, AUJ).state).toBe("past");
});
test("accepted without a line, or proposed: a line of its own; once the sport is done, the done line is enough", () => {
  retenir(du());
  expect(montre()).toEqual([`${DEMAIN} seule, accepted`]);
  const faite = tous().map((j) => (j.jour === DEMAIN ? { ...j, faites: [{ log: { sport: "running" } }] as never } : j));
  expect(montre(faite)).toEqual([]);
  prevoir({ jour: DEMAIN, sport: "running", minutes: 45, note: "Footing" });
  retenir(du({ status: "proposed" }));
  expect(montre()).toEqual([`${DEMAIN} seule, proposed`]);
});
test("declined, cancelled, done or past: nothing is shown", () => {
  retenir(du({ id: "a", status: "declined" }), du({ id: "b", status: "cancelled" }), du({ id: "c", status: "completed" }), du({ id: "d", planned_date: "2026-12-23" }));
  expect(montre()).toEqual([]);
  retenir(du());
  expect(montre(tous().map((j) => ({ ...j, passe: true })))).toEqual([]);
});
test("no word of the coach enters the phone but the title: neither instruction, nor note, nor message", () => {
  retenir(du({ note: "PRIVÉ", history: [{ note: "PRIVÉ" }] }));
  expect(JSON.stringify(sait())).not.toMatch(/PRIVÉ/);
  expect(Object.keys(sait()!.sessions[0]!).sort()).toEqual(["day", "id", "link", "sport", "state", "title"]);
});
test("a follow that stops takes its sessions; paused, only what waits for an answer; a guest keeps nothing", () => {
  retenir(du(), du({ id: "t2", status: "proposed", sport: "rowing" }));
  rememberCoach(garde.qc, O, { links: [{ ...LIEN, paused: true }] }, AUJ);
  expect(sait()!.sessions.map((s) => s.id)).toEqual(["t1"]);
  rememberCoach(garde.qc, O, { links: [] }, AUJ);
  expect(sait()).toMatchObject({ coaches: [], sessions: [] });
  rememberCoach(garde.qc, "guest_1", { links: [LIEN] }, AUJ);
  expect(garde.qc.getQueryData(memoryKey("guest_1"))).toBeUndefined();
});
test("put here, a moved line takes the portrait with it, in its week or in another; nothing stays on the first day", () => {
  for (const loin of [2, 3, 9, 16]) {
    accepter();
    expect(montre()).toEqual([`${DEMAIN} sa ligne`]);
    reporter(WeekPlan.addDays(AUJ, loin));
    expect(montre()).toEqual([`${WeekPlan.addDays(AUJ, loin)} sa ligne`]);
  }
  // Its first day gone by, the line moved further keeps the portrait.
  accepter(); reporter("2027-01-02");
  expect(montre(tous().filter((j) => j.jour >= "2026-12-27"), "2026-12-27")).toEqual(["2027-01-02 sa ligne"]);
});
test("renamed or longer, it is still its line; with another sport, it is no longer the session of the coach", () => {
  for (const [plus, attendu] of [[{ note: "Mes côtes à moi" }, 1], [{ minutes: 50 }, 1], [{ sport: "cycling", note: "Vélo" }, 0]] as const) {
    accepter();
    const p = ligneDe("Côtes courtes");
    prevoir({ jour: p.jour, sport: p.sport, note: p.note, remplace: p.id, ...plus });
    expect(montre()).toHaveLength(attendu);
  }
});
test("taken away by the person: nothing left, neither portrait nor line; put back by « Annuler », the portrait is back", () => {
  accepter();
  const avant = schedule, id = ligneDe("Côtes courtes").id;
  schedule = Prevision.retirer(avant, id, OPT).schedule;
  expect(montre()).toEqual([]);
  schedule = Prevision.retablir(schedule, id, avant, OPT).schedule;
  expect(montre()).toEqual([`${DEMAIN} sa ligne`]);
});
test("two sessions of the same coach, same sport, same day: two lines, two portraits", () => {
  accepter([du({ id: "a" }), du({ id: "b", title: "Retour au calme" })]);
  expect(montre()).toHaveLength(2);
  expect(new Set(takenLines(sait(), schedule)).size).toBe(2);
});
test("the coach cancels: the line TITAN put and nobody touched goes; changed, moved, of every week or the person's own, it stays without a portrait", () => {
  const annuler = () => {
    retenir(du({ status: "cancelled" }));
    const r = tidyCoach(sait(), schedule, lire, AUJ)!;
    garde.qc.setQueryData(memoryKey(O), r.memory);
    if (r.schedule) schedule = r.schedule;
    return prevues().length;
  };
  accepter(); expect(annuler()).toBe(0); expect(montre()).toEqual([]); expect(sait()!.sessions).toEqual([]);
  accepter(); { const p = ligneDe("Côtes courtes"); prevoir({ jour: p.jour, sport: p.sport, minutes: 50, note: p.note, remplace: p.id }); } expect(annuler()).toBe(1); expect(montre()).toEqual([]);
  accepter(); reporter("2026-12-26"); expect(annuler()).toBe(1); expect(montre()).toEqual([]);
  accepter(); { const p = ligneDe("Côtes courtes"); prevoir({ jour: p.jour, sport: p.sport, note: p.note, chaque: true, remplace: p.id }); } expect(annuler()).toBeGreaterThanOrEqual(1);
  accepter([du()], false); expect(annuler()).toBe(1);
});
test("on another phone: the same title and the same sport in the week are enough, never another week", () => {
  accepter();
  const ici = schedule;
  garde.qc.removeQueries({ queryKey: memoryKey(O) }); retenir(du());
  expect(montre()).toEqual([`${DEMAIN} sa ligne`]);
  reporter("2026-12-27"); expect(montre()).toEqual(["2026-12-27 sa ligne"]);
  schedule = ici; reporter("2026-12-30"); expect(montre()).toEqual([`${DEMAIN} seule, accepted`]);
});

/* ---------- The one rule: TITAN only takes away or moves the very line it would write ---------- */
const change = (plus: object) => { const p = prevues()[0]!; prevoir({ jour: p.jour, sport: p.sport, minutes: p.minutes, km: p.km, note: p.note, remplace: p.id, ...plus }); };
const reste = () => prevues().map(({ jour, sport, minutes, km, note }) => ({ jour, sport, minutes, km, note }));
const TOUCHEES: [string, object][] = [["8 km", { km: 8 }], ["50 minutes", { minutes: 50, km: null }], ["another title", { note: "Mes côtes" }], ["another day", { jour: "2026-12-26" }], ["another week", { jour: "2026-12-30" }], ["another sport", { sport: "cycling" }], ["every week", { chaque: true }]];
test.each(["Côtes courtes", "10 km · allure libre", "12,5 km"])("« %s », cancelled by the coach or declined: only the untouched line goes", (title) => {
  const t = du({ title });
  const ends: Record<string, () => void> = {
    cancelled: () => { retenir({ ...t, status: "cancelled" }); const r = tidyCoach(sait(), schedule, lire, AUJ)!; garde.qc.setQueryData(memoryKey(O), r.memory); if (r.schedule) schedule = r.schedule; },
    // Declined on a phone that does not know which line is its own.
    "declined elsewhere": () => { garde.qc.removeQueries({ queryKey: memoryKey(O) }); const id = intactLine(schedule, lire, { title, sport: t.sport, day: t.planned_date }); if (id) schedule = Prevision.retirer(schedule, id, OPT).schedule; },
  };
  for (const [end, go] of Object.entries(ends)) {
    accepter([t]); expect(reste()).toHaveLength(1); go(); expect([end, reste()]).toEqual([end, []]);
    for (const [what, plus] of TOUCHEES) {
      accepter([t]); change(plus);
      const avant = reste(); expect(avant.length).toBeGreaterThan(0);
      go(); expect([end, what, reste()]).toEqual([end, what, avant]); expect(montre()).toEqual([]);
    }
  }
});
test("an accepted session has a new day or a new title: the untouched line follows it; changed, or the person's own, it stays and it is said", () => {
  const LOIN = WeekPlan.addDays(AUJ, 9), t = { ...du(), link: "l1" };
  const suivre = (apres: object, now = AUJ) => { const n = { ...t, ...apres }, r = followLine(sait(), schedule, lire, t, n, now); if (typeof r === "string") return r; schedule = r.schedule; linkLine(garde.qc, O, n, r.id, schedule, true, AUJ); return "suit"; };
  for (const apres of [{ moved_date: "2026-12-26" }, { moved_date: LOIN }, { title: "Côtes longues", planned_date: LOIN }, { title: "Côtes longues" }] as { moved_date?: string; planned_date?: string; title?: string }[]) {
    const n = { ...du(), ...apres }, jour = n.moved_date || n.planned_date;
    accepter(); expect(suivre(apres)).toBe("suit");
    expect(reste()).toEqual([{ jour, sport: "running", minutes: null, km: null, note: n.title }]);
    retenir(n); expect(montre()).toEqual([`${jour} sa ligne`]);
    retenir({ ...n, status: "cancelled" }); schedule = tidyCoach(sait(), schedule, lire, AUJ)!.schedule!; expect(reste()).toEqual([]);
    for (const [what, plus] of TOUCHEES) { accepter(); change(plus); const avant = reste(); expect([what, suivre(apres)]).toEqual([what, "reste"]); expect(reste()).toEqual(avant); }
    accepter([du()], false); { const avant = reste(); expect(suivre(apres)).toBe("reste"); expect(reste()).toEqual(avant); }
    accepter(); garde.qc.removeQueries({ queryKey: memoryKey(O) }); expect(suivre(apres)).toBe("suit");
    accepter(); schedule = Prevision.retirer(schedule, prevues()[0]!.id, OPT).schedule; expect(suivre(apres)).toBe(""); expect(reste()).toEqual([]);
  }
  accepter(); expect(suivre({ instructions: "autre chose" })).toBe(""); expect(reste()).toHaveLength(1);
  accepter(); { const avant = reste(); expect(suivre({ moved_date: "2026-12-23" })).toBe("reste"); expect(reste()).toEqual(avant); }
});

/* ---------- The Planning ---------- */
const ouvrir = () => montrer(<PlanningScreen navigation={mockNav} route={{ key: "p", name: "Plan" }} />);
const lus = () => mockPortal.mock.calls.map(([, , p]) => p.p_action);
test("the Planning: a session to accept has the portrait of the coach and opens its sheet, then « Mon coach »; an accepted one has it on its line", async () => {
  prevoir({ jour: DEMAIN, sport: "running", note: "Côtes courtes" });
  retenir(du(), du({ id: "t2", title: "Rameur", sport: "rowing", status: "proposed", planned_date: "2026-12-26" }));
  poser({ prefs: { ...monde.prefs, schedule } });
  await ouvrir();
  expect(dit(`prevue-${ligneDe("Côtes courtes").id}`)).toMatch(/Côtes courtes.*proposée par Hélène Marchetti/);
  expect(dit("coach-t2")).toMatch(/Rameur.*À accepter.*proposée par Hélène Marchetti/);
  expect(screen.queryByTestId("coach-t1")).toBeNull();
  expect(lus()).toEqual([]); // the phone knew: not one call
  // F3: its sheet comes first, with what the coach wrote; « Répondre » opens « Mon coach ».
  serveur({ l1: [du(), du({ id: "t2", title: "Rameur", instructions: "2 x 1500 m, récupération 3 min" })] });
  fireEvent.press(screen.getByTestId("coach-t2"));
  expect(await screen.findByText("2 x 1500 m, récupération 3 min")).toBeTruthy();
  fireEvent.press(screen.getByTestId("coach-fiche-repondre"));
  await attendre();
  expect(mockNav.navigate).toHaveBeenCalledWith("MyCoach");
});
test("F3, two sessions the same day: the coach's one has its title and its instructions, and takes the place of the person's own only when asked", async () => {
  prevoir({ jour: AUJ, sport: "running", minutes: 45, note: "Footing" });
  retenir(du({ planned_date: AUJ }));
  poser({ prefs: { ...monde.prefs, schedule } });
  serveur({ l1: [du({ planned_date: AUJ })] });
  await ouvrir();
  const footing = ligneDe("Footing").id;
  expect(dit(`prevue-${footing}`)).toMatch(/Footing/);
  expect(dit(`prevue-${footing}`)).not.toMatch(/Hélène/);
  expect(dit("coach-t1")).toMatch(/Côtes courtes.*Hélène Marchetti/);
  fireEvent.press(screen.getByTestId("coach-t1"));
  expect(await screen.findByText("PRIVÉ 6 x 1 min")).toBeTruthy();
  expect(JSON.stringify(sait())).not.toMatch(/PRIVÉ/); // read now, never written on the phone
  expect(screen.getByTestId("coach-fiche-demarrer")).toBeTruthy();
  expect(ecrits).toHaveLength(0);
  await act(async () => { fireEvent.press(screen.getByTestId(`coach-fiche-remplacer-${footing}`)); });
  await attendre();
  schedule = monde.prefs.schedule;
  expect(prevues().map((p) => p.note)).toEqual(["Côtes courtes"]);
  expect(textes()).toMatch(/« Côtes courtes » remplace « Footing, 45 min »\./);
  expect(ecrits).toHaveLength(1);
});
test("F3, a day to come: one line carries both names until the person chooses; keeping both gives each its own line", async () => {
  prevoir({ jour: DEMAIN, sport: "running", minutes: 45, note: "Footing" });
  retenir(du());
  poser({ prefs: { ...monde.prefs, schedule } });
  serveur({ l1: [du()] });
  await ouvrir();
  const footing = ligneDe("Footing").id;
  expect(screen.queryByTestId(`prevue-${footing}`)).toBeNull();
  expect(dans("coach-t1")).toMatch(/Côtes courtes.*et Footing, 45 min/);
  expect(dit("coach-t1")).toMatch(/Côtes courtes, et Footing, 45 min, Acceptée, proposée par Hélène Marchetti/);
  fireEvent.press(screen.getByTestId("coach-t1"));
  expect(screen.getByTestId(`coach-fiche-remplacer-${footing}`)).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByTestId("coach-fiche-garder")); });
  await attendre();
  schedule = monde.prefs.schedule;
  expect(prevues().map((p) => p.note).sort()).toEqual(["Côtes courtes", "Footing"]);
  expect(textes()).toMatch(/Séance prévue vendredi 25 décembre\./);
  expect(ecrits).toHaveLength(1);
  expect(dit(`prevue-${footing}`)).not.toMatch(/Hélène/);
  expect(dit(`prevue-${ligneDe("Côtes courtes").id}`)).toMatch(/Hélène Marchetti/);
  expect(screen.queryByTestId("coach-t1")).toBeNull();
});
test("F3: the instructions cannot be read: the sheet says so and tries again; no longer in the follow, it says that too", async () => {
  retenir(du());
  mockPortal.mockRejectedValue(new Error("network"));
  await ouvrir();
  fireEvent.press(screen.getByTestId("coach-t1"));
  expect(await screen.findByText("Les consignes n’ont pas pu être lues.")).toBeTruthy();
  serveur({ l1: [] });
  fireEvent.press(within(screen.getByTestId("coach-fiche-consignes")).getByRole("button"));
  expect(await screen.findByText("Cette séance n’est plus dans ton suivi.")).toBeTruthy();
});
test("the Planning: an accepted session shows its name and the portrait, its state is only said; one to accept shows it", async () => {
  retenir(du(), du({ id: "t2", title: "Rameur", sport: "rowing", status: "proposed", planned_date: "2026-12-26" }));
  await ouvrir();
  expect(dit("coach-t1")).toMatch(/Côtes courtes, Acceptée, proposée par Hélène Marchetti/);
  expect(dans("coach-t1")).not.toMatch(/Acceptée/);
  expect(dans("coach-t2")).toMatch(/À accepter/);
});
test("a phone that does not know asks once, after the first display; « no coach » is an answer it keeps", async () => {
  mockPortal.mockResolvedValue({ owner: O, links: [] });
  await ouvrir();
  await waitFor(() => expect(sait()).toEqual({ coaches: [], sessions: [], space: false }));
  expect(lus()).toEqual(["snapshot"]);
  screen.unmount(); await ouvrir(); await attendre();
  expect(lus()).toEqual(["snapshot"]);
});
test("neither a paused follow nor the ones where the account is the coach are asked; the answer of another account is not written", async () => {
  mockPortal.mockImplementation(async (_o, _n, p) => (p.p_action === "snapshot" ? { owner: O, links: [{ ...LIEN, athlete_id: O }, { id: "p", coach_name: "Pause", athlete_id: O, paused: true }, { id: "s", coach_id: O, athlete_id: "un sportif" }] } : { rows: [du({ status: "proposed" })] }));
  await ouvrir();
  await waitFor(() => expect(sait()).toMatchObject({ coaches: [{ id: "l1" }, { id: "p" }], space: true }));
  expect(lus()).toEqual(["snapshot", "assignments"]);
  expect(await screen.findByTestId("coach-t1")).toBeTruthy();
  screen.unmount(); garde.qc.clear(); mockPortal.mockClear();
  let rendre: (v: unknown) => void = () => {};
  mockPortal.mockImplementation(() => new Promise((r) => { rendre = r; }));
  await ouvrir();
  mockPortal.mockResolvedValue({ owner: "owner-b", links: [] });
  poser({ compte: "owner-b" });
  rendre({ owner: O, links: [] });
  await attendre();
  expect(sait()).toBeNull();
  // Signed out during the read: the account left the cache (data/auth.tsx), the late answer does not write it again.
  screen.unmount(); garde.qc.clear(); poser({ compte: O });
  mockPortal.mockImplementation(() => new Promise((r) => { rendre = r; }));
  await ouvrir();
  screen.unmount(); garde.qc.removeQueries({ predicate: (q) => q.queryKey[1] === O });
  rendre({ owner: O, links: [LIEN].map((l) => ({ ...l, athlete_id: O, paused: true })) });
  await attendre();
  expect(sait()).toBeNull();
});
test("offline or without a network answer, the Planning is the same and nothing is asked in a loop", async () => {
  poser({ enLigne: false });
  await ouvrir(); await attendre();
  expect(lus()).toEqual([]);
  screen.unmount(); poser({ enLigne: true });
  mockPortal.mockRejectedValue(new Error("network"));
  await ouvrir(); await attendre(3000);
  expect(lus()).toEqual(["snapshot"]);
  expect(textes()).toMatch(/décembre/);
});
test("cancelled by the coach: the line leaves the planning by one write; refused, it is not tried in a loop", async () => {
  accepter(); retenir(du({ status: "cancelled" }));
  poser({ prefs: { ...monde.prefs, schedule } });
  await ouvrir();
  await waitFor(() => expect(sait()!.sessions).toEqual([]));
  expect(ecrits).toHaveLength(1);
  expect(Object.keys(ecrits[0]!.prefs)).toEqual(["schedule"]);
  schedule = monde.prefs.schedule; expect(prevues()).toEqual([]);
  screen.unmount(); ecrits.length = 0;
  accepter(); retenir(du({ status: "cancelled" }));
  poser({ prefs: { ...monde.prefs, schedule }, refus: new Error("refusé") });
  await ouvrir(); await attendre(3000);
  expect(ecrits).toHaveLength(0);
  expect(sait()!.sessions).toHaveLength(1); // kept for the next time the screen opens
});
test("nothing is written over an old copy: as long as the account has not arrived, the line stays", async () => {
  accepter(); retenir(du({ status: "cancelled" }));
  poser({ prefs: { ...monde.prefs, schedule } });
  mockProfil.isFetching = true;
  try { await ouvrir(); await attendre(3000); expect(ecrits).toHaveLength(0); } finally { mockProfil.isFetching = false; }
});
test("a done session of the same sport does not hide what still waits for an answer", async () => {
  retenir(du({ status: "proposed", planned_date: AUJ }));
  poser({ logs: [seance(AUJ)] });
  await ouvrir();
  expect(screen.getByTestId("coach-t1")).toBeTruthy();
});

/* ---------- The bell, « Confidentialité » ---------- */
const tirer = () => act(async () => { screen.UNSAFE_getByType(RefreshControl).props.onRefresh(); });
const cloche = () => montrer(<InboxScreen navigation={mockNav} />);
/** What the server answers from now on: the follows of the account, then the sessions of each one. */
const serveur = (taches: Record<string, object[]>, plus: object[] = []) => mockPortal.mockImplementation(async (_o, _n, p) => (p.p_action === "snapshot" ? { owner: O, links: [...Object.keys(taches).map((id) => ({ ...LIEN, id, athlete_id: O })), ...plus] } : p.p_action === "assignments" ? { rows: taches[(p as { p_data: { link_id: string } }).p_data.link_id] } : null));
const duCoachLus = () => lus().filter((x) => x === "snapshot" || x === "assignments");
test("a session suggested since: the bell reads it when it opens, without « Mon coach » being opened; no more than once in five minutes", async () => {
  retenir();
  serveur({ l1: [du({ id: "neuve", title: "Fractionné", status: "proposed" })] });
  await cloche();
  expect(await screen.findByTestId("inbox-coach-neuve")).toBeTruthy();
  expect(duCoachLus()).toEqual(["snapshot", "assignments"]);
  // Opened again, pulled down: nothing more is asked. Five minutes later, what changed since is read.
  screen.unmount(); await cloche(); await tirer(); await attendre();
  expect(duCoachLus()).toEqual(["snapshot", "assignments"]);
  serveur({ l1: [du({ id: "neuve", title: "Fractionné", status: "cancelled" })] });
  await act(async () => { jest.setSystemTime(Date.now() + 5 * 60_000 + 1000); });
  await tirer();
  await waitFor(() => expect(screen.queryByTestId("inbox-coach-neuve")).toBeNull());
  expect(duCoachLus()).toEqual(["snapshot", "assignments", "snapshot", "assignments"]);
});
test("the Planning pulled down: a new session and a cancelled one arrive there; opening it asks nothing", async () => {
  accepter(); poser({ prefs: { ...monde.prefs, schedule } });
  serveur({ l1: [du({ status: "cancelled" }), du({ id: "neuve", title: "Rameur", sport: "rowing", status: "proposed" })] });
  await ouvrir(); await attendre();
  expect(lus()).toEqual([]);
  await tirer();
  expect(await screen.findByTestId("coach-neuve")).toBeTruthy();
  await waitFor(() => { schedule = monde.prefs.schedule; expect(prevues()).toEqual([]); });
  expect(duCoachLus()).toEqual(["snapshot", "assignments"]);
});
test("three coaches at most, never a paused one; without a known coach, or offline, not one call", async () => {
  retenir();
  serveur({ l1: [], l2: [], l3: [], l4: [] }, [{ id: "p", coach_name: "Pause", athlete_id: O, paused: true }]);
  await cloche(); await attendre();
  expect(duCoachLus()).toEqual(["snapshot", "assignments", "assignments", "assignments"]);
  screen.unmount(); garde.qc.clear(); mockPortal.mockClear();
  for (const avant of [() => {}, () => rememberCoach(garde.qc, O, { links: [] }, AUJ), () => { retenir(); poser({ enLigne: false }); }]) {
    avant();
    await cloche(); await tirer(); await attendre();
    expect(duCoachLus()).toEqual([]);
    screen.unmount();
  }
});
test("the bell is reading and the account changes, or signs out: nothing of the first one is written again", async () => {
  for (const part of ["snapshot", "assignments"]) {
    garde.qc.clear(); poser({ compte: O }); retenir();
    let rendre: () => void = () => {};
    mockPortal.mockImplementation(async (_o, _n, p) => { if (p.p_action === part) await new Promise<void>((r) => { rendre = r; }); return p.p_action === "snapshot" ? { owner: O, links: [{ ...LIEN, athlete_id: O }] } : { rows: [du({ status: "proposed" })] }; });
    await cloche(); await attendre();
    screen.unmount(); garde.qc.removeQueries({ predicate: (q) => q.queryKey[1] === O });
    rendre(); await attendre();
    expect([part, sait()]).toEqual([part, null]);
  }
});
test("the bell knows what waits for an answer, today included, never a past day", () => {
  retenir(du({ status: "proposed", planned_date: AUJ }), du({ id: "t2", status: "accepted" }));
  expect(proposedTo(sait(), AUJ)).toMatchObject([{ id: "t1", coach: "Hélène Marchetti", title: "Côtes courtes", day: AUJ }]);
  expect(proposedTo(sait(), DEMAIN)).toEqual([]);
  expect(proposedTo(null, AUJ)).toEqual([]);
});
test("« Mon coach » is always there, what this phone remembers may be old; « Ce que mon coach voit » is one more row per coach", async () => {
  const porte = () => { fireEvent.press(screen.getByTestId("privacy-coaching")); expect(dit("privacy-coaching")).toBe("Mon coach"); expect(mockNav.navigate).toHaveBeenLastCalledWith("MyCoach"); };
  await montrer(<PrivacyScreen />); porte(); // it does not know yet
  screen.unmount(); retenir();
  await montrer(<PrivacyScreen />); porte();
  fireEvent.press(screen.getByTestId("privacy-coach-l1"));
  expect(dit("privacy-coach-l1")).toBe("Ce que mon coach voit. Hélène Marchetti");
  expect(mockNav.navigate).toHaveBeenLastCalledWith("MyCoach", { partage: "l1" });
  // It believes there is no coach: joined on the website meanwhile, the sharing must still be stoppable from here.
  screen.unmount(); rememberCoach(garde.qc, O, { links: [] }, AUJ);
  await montrer(<PrivacyScreen />); porte();
  expect(screen.queryByTestId("privacy-coach-l1")).toBeNull();
});
