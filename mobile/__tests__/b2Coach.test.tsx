/* B2 P0-4 (A-3): the minimal native coach space — places of the offer, what is to decide and the athletes followed, read from the existing
   answers (coach portal snapshot, follow-up queue behind screens.coach_followup); every decision opens /coaching on the website. It is
   offered only to an account with a Coach offer or an athlete followed. */
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Linking } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { linking } from "../src/navigation/linking";

jest.setTimeout(20000);
const slow = { timeout: 5000 };
const mockRpc = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock("../src/screens/community/CoachPrograms", () => ({ CoachPrograms: () => null }));
jest.mock("../src/screens/community/CoachCycles", () => ({ CoachCycles: () => null }));
jest.mock("../src/screens/community/CoachProposals", () => ({ CoachProposals: () => null }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { CoachScreen, isCoach, placesLine } = require("../src/screens/community/CoachScreen");
const { CoachFollows } = require("../src/screens/community/CoachFollows");
/* eslint-enable @typescript-eslint/no-require-imports */

const link = (id: string, over: Record<string, unknown> = {}) => ({ id, athlete_id: `ath-${id}`, athlete_name: `Sportif ${id}`, coach_id: "owner-a", coach_name: "Moi", paused: false, sport: "running", ...over });
let snapshot: Record<string, unknown>;
let flags: Record<string, boolean>;
let queue: unknown;
beforeEach(() => {
  jest.clearAllMocks();
  snapshot = { owner: "owner-a", capacity: 5, seatsUsed: 4, plan: { plan: "coach", seats: 5 }, links: [link("1"), link("2"), link("3"), link("4", { paused: true }), link("x", { coach_id: "someone", athlete_id: "owner-a", coach_name: "Lina" })] };
  flags = { "screens.coach_followup": true };
  queue = { owner: "owner-a", rows: [{ id: "r1", athlete_name: "Sportif 1", title: "Footing 40 min", sport: "running", state: "awaiting", status: "proposed", coach_next: "wait" }], paused: 1 };
  mockRpc.mockImplementation((name: string, p: { p_action?: string }) => {
    let data: unknown = null;
    if (name === "titan_feature_flags_v1") data = { flags };
    if (name === "titan_coach_portal" && p.p_action === "snapshot") data = snapshot;
    if (name === "titan_coach_followup_v1" && p.p_action === "queue") data = queue;
    const r = Promise.resolve({ data, error: null });
    return { setHeader: () => r, then: (f: (v: unknown) => unknown, g?: (e: unknown) => unknown) => r.then(f, g) };
  });
});
const wrap = (ui: React.ReactElement) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return render(<QueryClientProvider client={client}><SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }}>{ui}</SafeAreaProvider></QueryClientProvider>);
};

test("who is a coach, and the places line", () => {
  expect(isCoach("owner-a", snapshot)).toBe(true);
  expect(isCoach("owner-a", { owner: "owner-a", plan: null, links: [link("1", { paused: true })] })).toBe(false);
  expect(isCoach("owner-a", { owner: "owner-a", plan: null, links: [link("1")] })).toBe(true);
  expect(isCoach("owner-a", { owner: "owner-a", plan: null, links: [link("x", { coach_id: "someone" })] })).toBe(false);
  expect(placesLine("owner-a", snapshot)).toBe("4 / 5 places · 1 en pause");
  expect(placesLine("owner-a", { owner: "owner-a", links: [link("1")] })).toBe("1 sportif suivi");
});

test("the coach space: places, the offer, what is to decide, the athletes, and the door to /coaching", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  wrap(<CoachScreen />);
  expect((await screen.findByTestId("coach-places", undefined, slow)).props.children).toBe("4 / 5 places · 1 en pause");
  expect(screen.getByTestId("coach-plan").props.children).toMatch(/^Offre Coach : 5 places, TITAN\+ inclus/);
  expect(await screen.findByTestId("coach-queue-r1", undefined, slow)).toBeTruthy();
  expect(screen.getByText("Sportif 1 · Footing 40 min")).toBeTruthy();
  expect(screen.getByText(/1 suivi\(s\) en pause/)).toBeTruthy();
  for (const id of ["1", "2", "3", "4"]) expect(screen.getByTestId(`coach-athlete-${id}`)).toBeTruthy();
  for (const id of ["1", "2", "3", "4"]) expect(screen.getByTestId(`safety-athlete-${id}`)).toBeTruthy(); // E3, App Store 1.2
  expect(screen.queryByTestId("coach-athlete-x")).toBeNull(); // my own coach is not one of my athletes
  fireEvent.press(screen.getByTestId("coach-site"));
  expect(open).toHaveBeenCalledWith("https://titan-app.fr/coaching");
  // Nothing is decided from here: no follow-up action is sent.
  expect(mockRpc.mock.calls.filter(([n, p]) => n === "titan_coach_followup_v1" && p.p_action !== "queue")).toEqual([]);
  open.mockRestore();
});

test("follow-up closed: no « À décider », the rest stays", async () => {
  flags = {};
  wrap(<CoachScreen />);
  expect(await screen.findByTestId("coach-athletes", undefined, slow)).toBeTruthy();
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.queryByTestId("coach-queue")).toBeNull();
  expect(mockRpc.mock.calls.some(([n]) => n === "titan_coach_followup_v1")).toBe(false);
});

test("the entry is offered in Mes suivis only to a coach; an athlete alone sees nothing new", async () => {
  const onCoach = jest.fn();
  const view = wrap(<CoachFollows owner="owner-a" online onCoach={onCoach} />);
  fireEvent.press(await screen.findByTestId("coach-open", undefined, slow));
  expect(onCoach).toHaveBeenCalled();
  view.unmount();
  snapshot = { owner: "owner-a", plan: null, links: [link("x", { coach_id: "someone", athlete_id: "owner-a", coach_name: "Lina" })] };
  wrap(<CoachFollows owner="owner-a" online onCoach={onCoach} />);
  expect(await screen.findByText("Lina", undefined, slow)).toBeTruthy();
  expect(screen.queryByTestId("coach-open")).toBeNull();
});

test("C2-09: a coach whose follows are all paused reads them, that nothing is deleted, and the way out — not « Aucun sportif suivi »", async () => {
  const { hasCoachSpace, pausedFollows, pausedNote } = require("../src/screens/community/CoachScreen"); // eslint-disable-line @typescript-eslint/no-require-imports
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  // The offers link exists on Android only (C2, Apple rule 3.1.1: no purchase steering on iOS; covered by i18nCommunity).
  const RN = require("react-native"); // eslint-disable-line @typescript-eslint/no-require-imports
  const os = RN.Platform.OS;
  RN.Platform.OS = "android";
  snapshot = { owner: "owner-a", capacity: 3, seatsUsed: 0, plan: null, links: [link("1", { paused: true }), link("2", { paused: true })] };
  expect(isCoach("owner-a", snapshot)).toBe(false); // the access is not on…
  expect(hasCoachSpace("owner-a", snapshot)).toBe(true); // …but the space is offered, to read the state
  expect(pausedFollows("owner-a", snapshot)).toBe(2);
  expect(hasCoachSpace("owner-a", { owner: "owner-a", plan: null, links: [link("x", { coach_id: "someone", paused: true })] })).toBe(false);
  const view = wrap(<CoachScreen />);
  const note = await screen.findByTestId("coach-paused-note", undefined, slow);
  expect(note.props.children).toBe("2 suivis en pause. Sans offre Coach active, tu as 3 places ; les suivis au-delà sont en pause. Rien n’est supprimé : ils reprennent d’eux-mêmes dès qu’une place se libère ou que l’offre revient.");
  expect(screen.queryByTestId("coach-none")).toBeNull();
  expect(screen.getByText("Arrêter un suivi libère aussi une place.")).toBeTruthy();
  expect(screen.getByTestId("coach-places").props.children).toBe("2 / 3 places · 2 en pause");
  for (const id of ["1", "2"]) expect(screen.getByTestId(`coach-athlete-${id}`)).toBeTruthy();
  fireEvent.press(screen.getByTestId("coach-offers"));
  expect(open).toHaveBeenCalledWith("https://titan-app.fr/pour-les-coachs");
  view.unmount();
  // With an offer, the note names the offer's places; with no capacity from the server, no number is invented.
  expect(pausedNote("owner-a", { owner: "owner-a", capacity: 1, plan: { plan: "coach" }, links: [link("1"), link("2", { paused: true })] })).toMatch(/^1 suivi en pause\. Ton offre actuelle compte 1 place ;/);
  expect(pausedNote("owner-a", { owner: "owner-a", plan: null, links: [link("1", { paused: true })] })).toBe("1 suivi en pause. Les suivis au-delà des places sont en pause. Rien n’est supprimé : ils reprennent d’eux-mêmes dès qu’une place se libère ou que l’offre revient.");
  expect(pausedNote("owner-a", { owner: "owner-a", plan: null, links: [link("1")] })).toBe("");
  // The entry in Mes suivis is offered to this coach too.
  const onCoach = jest.fn();
  wrap(<CoachFollows owner="owner-a" online onCoach={onCoach} />);
  fireEvent.press(await screen.findByTestId("coach-open", undefined, slow));
  expect(onCoach).toHaveBeenCalled();
  open.mockRestore();
  RN.Platform.OS = os;
});

test("C2-09: nobody followed at all and no offer still reads « Aucun sportif suivi »", async () => {
  snapshot = { owner: "owner-a", capacity: 3, plan: null, links: [] };
  wrap(<CoachScreen />);
  expect(await screen.findByTestId("coach-none", undefined, slow)).toBeTruthy();
  expect(screen.queryByTestId("coach-paused")).toBeNull();
});

test("titan://coach opens the coach space", () => {
  const state = linking.getStateFromPath!("coach", linking.config as never)!;
  expect(state.routes.map((r) => r.name)).toEqual(["Tabs", "Coach"]); // the tabs are under it: Back has somewhere to go
  void waitFor;
});
