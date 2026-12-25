/* B2 P0-4 (A-3), L8 (COA-02, COA-05, COA-06): « Espace coach » on the phone. The athletes, those who wait for an answer first, their
   conversation one touch away; the places of the offer and the paused follows keep their rules (C2-09). What is decided on a large screen
   opens /coaching on the website. Offered only to an account with a Coach offer or that follows an athlete. */
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Linking, Platform } from "react-native";
import { linking } from "../src/navigation/linking";
import { appels, envois, message, MOI, montrer, partir, serveur, sportif, suivi } from "../test-fixtures/coach";
import { plain } from "../test-fixtures/stack";

jest.setTimeout(20000);
const slow = { timeout: 5000 };
const mockGo = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: jest.requireActual("../test-fixtures/coach").serveur.compte }, access_token: "t" } } }) }, rpc: (n: string, p: never) => jest.requireActual("../test-fixtures/coach").repondre(n, p) } }));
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
  expect(lignes(placesLines(MOI, s([sportif("1")], { capacity: 3 })))).toEqual(["1 suivi sur 3 places gratuites."]);
  expect(placesLines(MOI, s([sportif("1")]))).toEqual([]);
  // TITAN+ gives more than the three free places, and TITAN+ is paid for: they are not called free.
  expect(lignes(placesLines(MOI, s([sportif("1"), sportif("2")], { capacity: 10 })))).toEqual(["2 suivis sur 10 places."]);
  expect(lignes(placesLines(MOI, s([sportif("1"), sportif("2")], { capacity: 20, seatsUsed: 22, plan: { plan: "coach_pro" } })))).toEqual(["Offre Coach Ultra : 2 suivis sur 20 places.", "TITAN+ est inclus pour chaque sportif suivi.", "2 sportifs au-delà n’ont plus TITAN+ inclus."]);
});

test("the coach space: the athletes, the places, the offer, what is to decide, and the door to /coaching", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  serveur.flags[SUIVI] = true; serveur.file = file();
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
  // Nothing is decided from here: no follow-up action is sent, only the two reads and the queue.
  expect(appels.map((a) => a.nom).filter((n) => n !== "titan_feature_flags_v1").sort()).toEqual(["queue", "snapshot", "titan_coach_unread_v1"]);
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
    serveur.links = [sportif("1", { paused: true }), sportif("2", { paused: true })]; serveur.plus = { capacity: 3, seatsUsed: 0, plan: null };
    const s = { owner: MOI, ...serveur.plus, links: serveur.links };
    expect(isCoach(MOI, s)).toBe(false); // the access is not on…
    expect(hasCoachSpace(MOI, s)).toBe(true); // …but the space is offered, to read the state
    expect(pausedFollows(MOI, s)).toBe(2);
    expect(hasCoachSpace(MOI, { owner: MOI, plan: null, links: [suivi({ paused: true })] })).toBe(false);
    montrer(<CoachScreen />);
    await screen.findByTestId("coach-paused-note", undefined, slow);
    expect(texte("coach-paused")).toBe("2 suivis en pause Sans offre Coach, tu as 3 places. Rien n’est supprimé. Ils reprennent dès qu’une place se libère. Voir les offres Coach");
    expect(screen.queryByTestId("coach-none")).toBeNull();
    for (const id of ["1", "2"]) expect(screen.getByTestId(`coach-athlete-${id}`)).toBeTruthy();
    fireEvent.press(screen.getByTestId("coach-offers"));
    expect(open).toHaveBeenCalledWith("https://titan-app.fr/pour-les-coachs");
  } finally { Object.defineProperty(Platform, "OS", { configurable: true, value: os }); open.mockRestore(); }
  // With an offer, the note names the offer's places; with no capacity from the server, no number is invented.
  expect(lignes(pausedLines(MOI, { owner: MOI, capacity: 1, plan: { plan: "coach" }, links: [sportif("1"), sportif("2", { paused: true })] })).slice(0, 2)).toEqual(["1 suivi en pause", "Ton offre compte 1 place."]);
  expect(lignes(pausedLines(MOI, { owner: MOI, plan: null, links: [sportif("1", { paused: true })] }))).toEqual(["1 suivi en pause", "Rien n’est supprimé. Ils reprennent dès qu’une place se libère."]);
  expect(pausedLines(MOI, { owner: MOI, plan: null, links: [sportif("1")] })).toEqual([]);
});

test("C2-09: nobody followed at all and no offer still reads « Aucun sportif suivi »", async () => {
  serveur.links = []; serveur.plus = { capacity: 3, plan: null };
  montrer(<CoachScreen />);
  expect(await screen.findByTestId("coach-none", undefined, slow)).toBeTruthy();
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
