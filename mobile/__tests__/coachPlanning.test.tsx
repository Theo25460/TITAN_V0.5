/* L8 (section 5, Planning: « Une séance proposée par un coach porte son portrait »). One case per test, the same as the website's
   (tests/coach-planning.test.mjs): its own line, the one already there, to accept, moved, taken away, cancelled by the coach; then the
   screens that say it without a call: the Planning, the bell, « Confidentialité ». No word of the coach is kept but the title. */
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { type Schedule, WeekPlan } from "../src/core";
import { Prevision } from "../src/core/planning";
import { type CoachMemory, linkLine, memoryKey, placeCoach, proposedTo, rememberCoach, takenLines, tidyCoach } from "../src/data/coachMemory";
import { attendre, dit, ecrits, garde, mockNav, monde, montrer, partir, poser, seance, textes } from "../test-fixtures/planning";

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
test("accepted and already in the week: the portrait goes on that line, no second line", () => {
  prevoir({ jour: DEMAIN, sport: "running", minutes: 45, note: "Footing" });
  retenir(du());
  expect(montre()).toEqual([`${DEMAIN} sa ligne`]);
  // Two lines of the same sport: the one that carries the coach's title.
  prevoir({ jour: DEMAIN, sport: "running", note: "Côtes courtes" });
  expect(placeCoach(sait(), tous(), schedule, AUJ).on).toEqual(new Map([[ligneDe("Côtes courtes").id, "Hélène Marchetti"]]));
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

/* ---------- The Planning ---------- */
const ouvrir = () => montrer(<PlanningScreen navigation={mockNav} route={{ key: "p", name: "Plan" }} />);
const lus = () => mockPortal.mock.calls.map(([, , p]) => p.p_action);
test("the Planning: a session to accept has the portrait of the coach and opens « Mon coach »; an accepted one has it on its line", async () => {
  prevoir({ jour: DEMAIN, sport: "running", note: "Côtes courtes" });
  retenir(du(), du({ id: "t2", title: "Rameur", sport: "rowing", status: "proposed", planned_date: "2026-12-26" }));
  poser({ prefs: { ...monde.prefs, schedule } });
  await ouvrir();
  expect(dit(`prevue-${ligneDe("Côtes courtes").id}`)).toMatch(/Côtes courtes.*proposée par Hélène Marchetti/);
  expect(dit("coach-t2")).toMatch(/Rameur.*À accepter.*proposée par Hélène Marchetti/);
  expect(screen.queryByTestId("coach-t1")).toBeNull();
  fireEvent.press(screen.getByTestId("coach-t2"));
  expect(mockNav.navigate).toHaveBeenCalledWith("MyCoach");
  expect(lus()).toEqual([]); // the phone knew: not one call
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
test("the bell knows what waits for an answer, today included, never a past day", () => {
  retenir(du({ status: "proposed", planned_date: AUJ }), du({ id: "t2", status: "accepted" }));
  expect(proposedTo(sait(), AUJ)).toMatchObject([{ id: "t1", coach: "Hélène Marchetti", title: "Côtes courtes", day: AUJ }]);
  expect(proposedTo(sait(), DEMAIN)).toEqual([]);
  expect(proposedTo(null, AUJ)).toEqual([]);
});
test("« Ce que mon coach voit » is one row per coach, only with a coach; a phone that does not know offers « Mon coach »", async () => {
  await montrer(<PrivacyScreen />);
  fireEvent.press(screen.getByTestId("privacy-coaching"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("MyCoach");
  screen.unmount(); retenir();
  await montrer(<PrivacyScreen />);
  expect(screen.queryByTestId("privacy-coaching")).toBeNull();
  fireEvent.press(screen.getByTestId("privacy-coach-l1"));
  expect(dit("privacy-coach-l1")).toBe("Ce que mon coach voit. Hélène Marchetti");
  expect(mockNav.navigate).toHaveBeenLastCalledWith("MyCoach", { partage: "l1" });
  screen.unmount(); rememberCoach(garde.qc, O, { links: [] }, AUJ);
  await montrer(<PrivacyScreen />);
  expect(screen.queryByTestId("privacy-coach-l1")).toBeNull();
  expect(screen.queryByTestId("privacy-coaching")).toBeNull();
});
