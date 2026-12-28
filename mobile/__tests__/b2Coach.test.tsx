/* B2 P0-4 (A-3), L8 (COA-02, COA-05, COA-06): « Espace coach » on the phone. The athletes, those who wait for an answer first, their
   conversation one touch away; the places of the offer and the paused follows keep their rules (C2-09). What is decided on a large screen
   opens /coaching on the website. Offered only to an account with a Coach offer or that follows an athlete. */
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Linking, Platform } from "react-native";
import { linking } from "../src/navigation/linking";
import { appels, envois, jour, message, MOI, montrer, partir, serveur, sportif, suivi, tache } from "../test-fixtures/coach";
import { plain } from "../test-fixtures/stack";

jest.setTimeout(20000);
const slow = { timeout: 5000 };
const mockGo = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: jest.requireActual("../test-fixtures/coach").serveur.compte }, access_token: "t" } } }) }, rpc: (n: string, p: never) => jest.requireActual("../test-fixtures/coach").repondre(n, p), from: (n: string) => jest.requireActual("../test-fixtures/coach").lireTable(n) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => jest.requireActual("../test-fixtures/coach").serveur.compte }));
jest.mock("../src/lib/network", () => ({ useOnline: () => jest.requireActual("../test-fixtures/coach").serveur.enLigne, isOnline: () => true }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockGo }), useIsFocused: () => true }));
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
const { CoachScreen, inOrder, pausedLines, placesLines } = require("../src/screens/community/CoachScreen");
/* eslint-disable-next-line @typescript-eslint/no-require-imports */
const { hasCoachSpace, isCoach, pausedFollows } = require("../src/screens/community/coachReads");

const SUIVI = "screens.coach_followup";
const file = () => ({ owner: MOI, rows: [{ id: "r1", link_id: "1", athlete_name: "Sportif 1", title: "Footing 40 min", sport: "running", state: "awaiting", status: "proposed", coach_next: "wait" }], paused: 1 });
const quatre = () => ({ links: [sportif("1"), sportif("2"), sportif("3"), sportif("4", { paused: true }), suivi({ id: "x", coach_name: "Lina" })], plus: { capacity: 5, seatsUsed: 4, plan: { plan: "coach", seats: 5 } } });
const lignes = (v: string[]) => v.map(plain);
const texte = (id: string): string => { const lire = (n: { children: unknown[] }): string => n.children.map((c) => (typeof c === "string" ? c : lire(c as never))).join(" "); return plain(lire(screen.getByTestId(id) as never)).replace(/ +/g, " ").trim(); };
beforeEach(() => { jest.clearAllMocks(); partir(quatre() as never); });

test("who is a coach, and what is said of the places", () => {
  const s = (links: object[], plus: object = {}) => ({ owner: MOI, plan: null, links, ...plus });
  expect(isCoach(MOI, s(serveur.links, serveur.plus))).toBe(true);
  expect(isCoach(MOI, s([sportif("1", { paused: true })]))).toBe(false);
  expect(isCoach(MOI, s([sportif("1")]))).toBe(true);
  expect(isCoach(MOI, s([suivi({ id: "x" })]))).toBe(false);
  expect(lignes(placesLines(MOI, s(serveur.links, serveur.plus)))).toEqual(["Offre Coach : 4 suivis sur 5 places.", "TITAN+ est inclus pour chaque sportif suivi."]);
  // One follow is singular; a number the server did not give is not invented.
  expect(lignes(placesLines(MOI, s([sportif("1")], { capacity: 5, plan: { plan: "coach" } })))[0]).toBe("Offre Coach : 1 suivi sur 5 places.");
  expect(lignes(placesLines(MOI, s([sportif("1")], { plan: { plan: "coach" } })))).toEqual(["TITAN+ est inclus pour chaque sportif suivi."]);
  // Following comes with a Coach offer (27/12/2026). The server of before still counts 3 places, or 20 with TITAN+: none of them is promised.
  for (const capacity of [undefined, 0, 3, 20]) expect(lignes(placesLines(MOI, s([sportif("1"), sportif("2")], { capacity })))).toEqual(["Pour suivre d’autres sportifs, il faut une offre Coach."]);
  expect(lignes(placesLines(MOI, s([sportif("1"), sportif("2")], { capacity: 20, seatsUsed: 22, plan: { plan: "coach_pro" } })))).toEqual(["Offre Coach Ultra : 2 suivis sur 20 places.", "TITAN+ est inclus pour chaque sportif suivi.", "2 sportifs au-delà n’ont plus TITAN+ inclus."]);
});

// Monday and Wednesday: on Monday and Tuesday, the week that is over is read too, once for each follow and never for the one that is paused.
test.each([["a Wednesday", new Date(2026, 11, 30, 8), []], ["a Monday", new Date(2026, 11, 28, 8), ["1", "2", "3"]]] as [string, Date, string[]][])("the coach space, %s: the athletes, the places, the offer, what is to decide, and the door to /coaching", async (_, now, weeks) => {
  quand(now);
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  // This server has the read for everybody: nobody is read one by one (without it, see F38 below).
  serveur.flags[SUIVI] = true; serveur.file = file(); serveur.dernieres = {};
  montrer(<CoachScreen />);
  expect(await screen.findByTestId("coach-queue-r1", undefined, slow)).toBeTruthy();
  expect(texte("coach-queue")).toMatch(/Sportif 1 : Footing 40 min.*1 suivi est en pause/);
  for (const id of ["1", "2", "3", "4"]) expect(screen.getByTestId(`coach-athlete-${id}`)).toBeTruthy();
  for (const id of ["1", "2", "3", "4"]) expect(screen.getByTestId(`safety-athlete-${id}`)).toBeTruthy(); // E3, App Store 1.2
  expect(screen.queryByTestId("coach-athlete-x")).toBeNull(); // my own coach is not one of my athletes
  // A paused follow takes the place of the sentence on the places: how many, why, and that nothing is deleted.
  expect(texte("coach-paused")).toMatch(/^1 suivi en pause Ton offre compte 5 places\. Rien n’est supprimé\./);
  fireEvent.press(screen.getByTestId("coach-site"));
  expect(open).toHaveBeenCalledWith("https://titan-app.fr/coaching");
  // Nothing is decided from here: no follow-up action is sent. The two reads, the queue, then (F3) what tells who to see first, in one read for
  // everybody: the last session of each one, and what is planned.
  await waitFor(() => expect(envois("sessions")).toHaveLength(weeks.length), slow);
  expect(appels.map((a) => a.nom).filter((n) => n !== "titan_feature_flags_v1").sort()).toEqual(["coach_assignments", "queue", "snapshot", "titan_coach_last_sessions_v1", "titan_coach_unread_v1", ...weeks.map(() => "sessions")].sort());
  expect(envois("sessions").map((e) => (e as { link_id: string }).link_id).sort()).toEqual(weeks);
  open.mockRestore();
});

test("without a paused follow, the places and the offer are said once, at the bottom", async () => {
  serveur.links = serveur.links.filter((l) => !l.paused);
  montrer(<CoachScreen />);
  await screen.findByTestId("coach-athletes", undefined, slow);
  expect(texte("coach-places")).toBe("Offre Coach : 3 suivis sur 5 places. TITAN+ est inclus pour chaque sportif suivi.");
  expect(screen.queryByTestId("coach-paused")).toBeNull();
});

test("follow-up closed: no list of decisions, no call for it, the rest stays", async () => {
  montrer(<CoachScreen />);
  expect(await screen.findByTestId("coach-athletes", undefined, slow)).toBeTruthy();
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.queryByTestId("coach-queue")).toBeNull();
  expect(envois("queue")).toEqual([]);
});

test("COA-02, COA-05: who wrote comes first, then who waits for a decision, then by name; a paused follow closes the list", async () => {
  const l = [sportif("c"), sportif("a", { paused: true }), sportif("d"), sportif("b"), sportif("e")];
  expect(inOrder(l, { d: 1 }, new Set(["e"])).map((x: { id: string }) => x.id)).toEqual(["d", "e", "b", "c", "a"]);
  serveur.nonLus = { 3: 2 };
  montrer(<CoachScreen />);
  expect(await screen.findByText("2 nouveaux messages", undefined, slow)).toBeTruthy();
  expect(screen.getAllByTestId(/^coach-athlete-/).map((n) => n.props.testID)).toEqual(["coach-athlete-3", "coach-athlete-1", "coach-athlete-2", "coach-athlete-4"]);
  // One touch opens the conversation of that athlete; a paused one opens what is still known of the follow, without a call.
  fireEvent.press(screen.getByTestId("coach-open-3"));
  expect(mockGo).toHaveBeenCalledWith("CoachTalk", { suivi: "3" });
  const avant = appels.length;
  fireEvent.press(screen.getByTestId("coach-open-4"));
  await waitFor(() => expect(screen.getByTestId("sheet")).toBeTruthy(), slow);
  expect(mockGo).toHaveBeenCalledTimes(1);
  expect(appels).toHaveLength(avant);
});

test("from nine athletes on, a search by name; it does not change the order", async () => {
  serveur.links = Array.from({ length: 9 }, (_, i) => sportif(String(i + 1)));
  montrer(<CoachScreen />);
  fireEvent.changeText(await screen.findByTestId("coach-search", undefined, slow), "tif 7");
  expect(screen.getAllByTestId(/^coach-athlete-/)).toHaveLength(1);
  fireEvent.changeText(screen.getByTestId("coach-search"), "zzz");
  expect(screen.getByTestId("coach-search-none")).toBeTruthy();
});

test("C2-09: a coach whose follows are all paused reads them, that nothing is deleted, and the way out", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  // The offers link exists on Android only (C2, Apple rule 3.1.1: no purchase steering on iOS; covered by i18nCommunity).
  const os = Platform.OS;
  Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
  try {
    serveur.links = [sportif("1", { paused: true }), sportif("2", { paused: true })]; serveur.plus = { capacity: 0, seatsUsed: 0, plan: null };
    const s = { owner: MOI, ...serveur.plus, links: serveur.links };
    expect(isCoach(MOI, s)).toBe(false); // the access is not on…
    expect(hasCoachSpace(MOI, s)).toBe(true); // …but the space is offered, to read the state
    expect(pausedFollows(MOI, s)).toBe(2);
    expect(hasCoachSpace(MOI, { owner: MOI, plan: null, links: [suivi({ paused: true })] })).toBe(false);
    montrer(<CoachScreen />);
    await screen.findByTestId("coach-paused-note", undefined, slow);
    expect(texte("coach-paused")).toBe("2 suivis en pause Suivre des sportifs demande une offre Coach. Rien n’est supprimé. Ils reprennent avec une offre. Voir les offres Coach");
    for (const id of ["coach-site", "coach-queue"]) expect(screen.queryByTestId(id)).toBeNull(); // nothing to prepare or decide until the offer comes back
    expect(screen.queryByTestId("coach-none")).toBeNull();
    for (const id of ["1", "2"]) expect(screen.getByTestId(`coach-athlete-${id}`)).toBeTruthy();
    fireEvent.press(screen.getByTestId("coach-offers"));
    expect(open).toHaveBeenCalledWith("https://titan-app.fr/pour-les-coachs");
  } finally { Object.defineProperty(Platform, "OS", { configurable: true, value: os }); open.mockRestore(); }
  // With an offer, the note names the offer's places; with no capacity from the server, no number is invented.
  expect(lignes(pausedLines(MOI, { owner: MOI, capacity: 1, plan: { plan: "coach" }, links: [sportif("1"), sportif("2", { paused: true })] })).slice(0, 2)).toEqual(["1 suivi en pause", "Ton offre compte 1 place."]);
  expect(lignes(pausedLines(MOI, { owner: MOI, plan: null, links: [sportif("1", { paused: true })] }))).toEqual(["1 suivi en pause", "Suivre des sportifs demande une offre Coach.", "Rien n’est supprimé. Il reprend avec une offre."]);
  expect(lignes(pausedLines(MOI, { owner: MOI, plan: { plan: "coach" }, links: [sportif("1", { paused: true })] }))).toEqual(["1 suivi en pause", "Rien n’est supprimé. Ils reprennent dès qu’une place se libère."]);
  expect(pausedLines(MOI, { owner: MOI, plan: null, links: [sportif("1")] })).toEqual([]);
});

test.each([0, 3, 20])("C2-09: nobody followed at all and no offer: the space says which offer opens it, whatever the server still counts (%i)", async (capacity) => {
  const os = Platform.OS, open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
  serveur.links = []; serveur.plus = { capacity, plan: null };
  try {
    montrer(<CoachScreen />);
    await screen.findByTestId("coach-none", undefined, slow);
    expect(texte("coach-none")).toBe("Accompagne tes sportifs Suis leurs séances, propose la suite et réponds-leur. Chacun choisit ce qu’il partage. Coach 5 sportifs suivis Coach Ultra 15 sportifs suivis TITAN+ est inclus, pour toi et pour chacun d’eux. Voir les offres Coach Être suivi par un coach reste gratuit.");
    fireEvent.press(screen.getByTestId("coach-offers"));
    expect(open).toHaveBeenCalledWith("https://titan-app.fr/pour-les-coachs");
    expect(screen.queryByTestId("coach-site")).toBeNull(); // nothing to do there without an offer
  } finally { Object.defineProperty(Platform, "OS", { configurable: true, value: os }); open.mockRestore(); }
  expect(screen.queryByTestId("coach-paused")).toBeNull();
  // Nobody is followed: the count of new messages is not asked for.
  expect(envois("titan_coach_unread_v1")).toEqual([]);
});

test("conversation closed by its flag: the athletes stay, one touch opens what is known of the follow, no message is asked for", async () => {
  serveur.flags["screens.coachtools"] = false; serveur.messages["1"] = { rows: [message("m1")], more: false };
  montrer(<CoachScreen />);
  fireEvent.press(await screen.findByTestId("coach-open-1", undefined, slow));
  await waitFor(() => expect(screen.getByTestId("sheet")).toBeTruthy(), slow);
  expect(mockGo).not.toHaveBeenCalled();
  expect(appels.map((a) => a.nom).filter((n) => /message|unread/.test(n))).toEqual([]);
});

test("titan://coach for somebody without an account: one sentence, never a page that keeps loading, and no call", async () => {
  serveur.compte = "guest_1";
  montrer(<CoachScreen />);
  await screen.findByTestId("coach-guest", undefined, slow);
  expect(texte("coach-guest")).toBe("Connecte ton compte pour voir tes suivis.");
  expect(appels.filter((a) => a.nom !== "titan_feature_flags_v1")).toEqual([]);
});

test("titan://coach opens the coach space", () => {
  const state = linking.getStateFromPath!("coach", linking.config as never)!;
  expect(state.routes.map((r) => r.name)).toEqual(["Tabs", "Coach"]); // the tabs are under it: Back has somewhere to go
});

/* ---------- F3: thirty athletes, on a Monday at 8. The same cases as the website's (tests/e2e/coach-juste.e2e.mjs). ---------- */
const LUNDI = new Date(2026, 11, 28, 8), MERCREDI = new Date(2026, 11, 30, 8);
/** Only the date is invented: the reads and the screens keep their real delays. */
const quand = (now: Date) => jest.useFakeTimers({ now, doNotFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "setImmediate", "clearImmediate", "nextTick", "queueMicrotask", "performance", "hrtime", "requestAnimationFrame", "cancelAnimationFrame", "requestIdleCallback", "cancelIdleCallback"] });
const ilYA = (jours: number) => { const d = new Date(); d.setDate(d.getDate() - jours); d.setHours(7, 0, 0, 0); return d.toISOString(); };
/** « Sportif 01 » to « Sportif 30 »: 28, 29 and 30 share nothing any more, and the alphabet puts them last. */
const trente = () => {
  const ids = Array.from({ length: 30 }, (_, i) => String(i + 1).padStart(2, "0"));
  serveur.links = ids.map((id) => sportif(id)); serveur.plus = { capacity: 30, seatsUsed: 30, plan: { plan: "coach_pro", seats: 30 } };
  for (const id of ids) serveur.taches[id] = [tache(`a-${id}`, { planned_date: jour(2), status: "accepted" })];
  serveur.dernieres = Object.fromEntries(ids.map((id) => [id, id === "28" ? ilYA(41) : id === "29" ? null : id === "30" ? ilYA(23) : ilYA(1)]));
};
const premiers = (n: number) => screen.getAllByTestId(/^coach-athlete-/).slice(0, n).map((x) => String(x.props.testID).replace("coach-athlete-", ""));
afterEach(() => jest.useRealTimers());

test("F3: thirty athletes, a Monday at 8: those who give no news come first, without anybody's sessions being read for it", async () => {
  quand(LUNDI); trente();
  montrer(<CoachScreen />);
  await waitFor(() => expect(premiers(3)).toEqual(["28", "30", "29"]), slow); // the longest silence first; never anything shared, after
  expect(screen.getAllByTestId(/^coach-athlete-/)).toHaveLength(30);
  expect(texte("coach-open-28")).toMatch(/Pas de séance depuis 41 jours/);
  expect(texte("coach-open-29")).toMatch(/Pas encore de séance/);
  expect(texte("coach-open-30")).toMatch(/Pas de séance depuis 23 jours/);
  // One read for the thirty, one for what is planned, and the past week of the first five only.
  await waitFor(() => expect(envois("sessions")).toHaveLength(5), slow);
  expect(envois("titan_coach_last_sessions_v1")).toHaveLength(1);
  expect(envois("coach_assignments")).toMatchObject([{ colonnes: "link_id,title,sport,planned_date,status", depuis: "2026-12-21" }]);
});

test("F3: before the migration, the server does not have that read: the order of before stays, nothing breaks, it is not asked again", async () => {
  quand(LUNDI); trente(); serveur.dernieres = undefined;
  montrer(<CoachScreen />);
  await waitFor(() => expect(envois("sessions")).toHaveLength(5), slow);
  expect(premiers(3)).toEqual(["01", "02", "03"]);
  expect(envois("titan_coach_last_sessions_v1")).toHaveLength(1);
  expect(screen.queryByText(/n’a pas|erreur/i)).toBeNull();
});

test("F38: without that read, as in production today, the sessions of the first five say who has stopped; that athlete comes first", async () => {
  quand(MERCREDI);
  serveur.links = [sportif("1"), sportif("2"), sportif("3")]; serveur.dernieres = undefined;
  for (const id of ["1", "2", "3"]) serveur.taches[id] = [tache(`a-${id}`, { planned_date: jour(2), status: "accepted" })];
  serveur.seances = { 1: [{ id: "a", date: ilYA(1), sport: "running" }], 2: [{ id: "b", date: ilYA(22), sport: "cycling" }], 3: [] } as never;
  montrer(<CoachScreen />);
  await waitFor(() => expect(texte("coach-open-2")).toMatch(/Pas de séance depuis 22 jours/), slow);
  expect(premiers(1)).toEqual(["2"]);
  expect(texte("coach-open-1")).toMatch(/Dernière séance : hier/);
  expect(envois("sessions").map((e) => (e as { link_id: string }).link_id).sort()).toEqual(["1", "2", "3"]);
});

test("F3: on Monday and Tuesday the week that is over is said, done and planned; from Wednesday on, the last session", async () => {
  const semaine = () => {
    serveur.links = [sportif("1"), sportif("2")]; serveur.dernieres = { 1: "2026-12-27T09:00:00Z", 2: "2026-12-26T09:00:00Z" };
    serveur.taches = { 1: [tache("a", { planned_date: "2026-12-22", status: "completed" }), tache("b", { planned_date: "2026-12-24", status: "accepted" }), tache("c", { planned_date: "2026-12-31", status: "accepted" })], 2: [tache("d", { planned_date: "2026-12-31", status: "accepted" })] };
    serveur.seances = { 1: [{ id: "s1", date: "2026-12-22T09:00:00Z", sport: "running", details: { duration: 50 } }, { id: "s2", date: "2026-12-27T09:00:00Z", sport: "running", details: { duration: 35 } }] as never };
  };
  quand(LUNDI); semaine();
  const v = montrer(<CoachScreen />);
  await waitFor(() => expect(texte("coach-open-1")).toMatch(/1 h 25 la semaine passée, 1 faite sur 2/), slow);
  expect(envois("sessions")).toMatchObject([{ link_id: "2", from_date: "2026-12-21" }, { link_id: "1", from_date: "2026-12-21" }]); // the longest silence first
  v.unmount();
  jest.useRealTimers(); quand(MERCREDI); partir(quatre() as never); semaine();
  montrer(<CoachScreen />);
  await waitFor(() => expect(texte("coach-open-1")).toMatch(/Dernière séance/), slow);
  expect(texte("coach-open-1")).not.toMatch(/semaine passée/);
  expect(envois("sessions")).toEqual([]);
});

test("F3: a session declined is seen, and comes before the other ones who have nothing planned", async () => {
  serveur.links = [sportif("1"), sportif("2")]; serveur.dernieres = { 1: ilYA(1), 2: ilYA(1) };
  serveur.taches = { 2: [tache("x", { title: "Seuil 3 × 10 min", planned_date: jour(1), status: "declined" })] };
  montrer(<CoachScreen />);
  await waitFor(() => expect(texte("coach-open-2")).toMatch(/A refusé « Seuil 3 × 10 min »/), slow);
  expect(premiers(2)).toEqual(["2", "1"]);
});
