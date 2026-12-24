/* B2 FF-07: a meeting's invitation link (https://titan-app.fr/social?rdv=CODE, claimed by the app) opens the page of its club with the meeting,
   only while screens.clubs and screens.club_agenda are open — the same read as the website (titan_club_agenda_invite_v1). Nothing is
   answered for the player; a spent or unknown link says so without a title, a time or a place. */
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DialogHost } from "../src/components/Dialog";
import { ToastProvider } from "../src/components/Toast";
import { Alone, plain } from "../test-fixtures/stack";
import { linking } from "../src/navigation/linking";

jest.setTimeout(20000);
const slow = { timeout: 5000 };
const mockRpc = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock("../src/data/hooks", () => {
  const { social } = jest.requireActual("../test-fixtures/data");
  return { keys: { social: (o: string) => ["social", o], profile: (o: string) => ["profile", o] }, useSocial: () => ({ data: social, refetch: jest.fn() }), useSavePrefs: () => ({ mutateAsync: jest.fn() }) };
});
/* eslint-disable @typescript-eslint/no-require-imports */
const { rdvCode } = require("../src/screens/community/ClubTogether");
const { ClubScreen } = require("../src/screens/community/ClubScreen");
const { CommunityScreen } = require("../src/screens/community/CommunityScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const CLUB = { id: "k", name: "Les Rouleurs du jeudi", description: null, role: "member", members: 9, code: null, announcements: [], trophies: [] };
const SLOT = { id: "s1", event: "e1", n: 1, occurrences: 1, recurrence: "once", title: "Sortie du samedi", area: "Parc de la Tête d’Or", durationMin: 120,
  startsAt: "2026-11-28T08:00:00Z", endsAt: "2026-11-28T10:00:00Z", plannedAt: "2026-11-28T08:00:00Z", moved: false, phase: "upcoming", series: "active",
  fallback: null, fallbackOn: false, capacity: null, full: false, counts: { yes: 2, maybe: 1, waitlist: 0, no: 1 },
  hasPlace: true, place: null, code: null, me: null, can: ["yes", "maybe", "no"], report: null, history: [], roster: null };
let flags: Record<string, boolean>;
let invite: unknown;
beforeEach(() => {
  jest.clearAllMocks();
  flags = { "screens.clubs": true, "screens.club_agenda": true };
  invite = { club: "k", slot: { ...SLOT, id: "s9", title: "Rendez-vous du lien" } };
  mockRpc.mockImplementation((name: string) => {
    let data: unknown = null;
    if (name === "titan_feature_flags_v1") data = { flags };
    if (name === "titan_club_my_v1") data = [CLUB];
    if (name === "titan_club_agenda_v1") data = { club: "k", role: "member", canCreate: false, upcoming: [SLOT], past: [] };
    if (name === "titan_club_agenda_invite_v1") data = invite;
    const r = Promise.resolve({ data, error: null });
    return { setHeader: () => r, then: (f: (v: unknown) => unknown, g?: (e: unknown) => unknown) => r.then(f, g) };
  });
});
const wrap = (ui: React.ReactElement) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return render(<QueryClientProvider client={client}><SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }}><ToastProvider>{ui}<DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>);
};
const inviteCalls = () => mockRpc.mock.calls.filter((c) => c[0] === "titan_club_agenda_invite_v1");

test("the link of the website (/social or /social.html ?rdv=) reaches Communauté with its code, cleaned as the website does", () => {
  const route = (path: string) => (linking.getStateFromPath!(path, linking.config as never)!.routes[0] as unknown as { state: { routes: { name: string; params?: Record<string, string> }[] } }).state.routes.at(-1)!;
  expect(route("/social?rdv=ab12-cd")).toMatchObject({ name: "Community", params: { rdv: "ab12-cd" } });
  expect(route("/social.html?rdv=AB12CD#clubs")).toMatchObject({ name: "Community", params: { rdv: "AB12CD" } });
  expect(rdvCode("ab12-cd")).toBe("AB12CD");
  expect(rdvCode(undefined)).toBe("");
});

test("flags open: the meeting of the link opens by itself on its club's page, first in its agenda, nothing answered for the player", async () => {
  wrap(<Alone screen={ClubScreen} params={{ id: "k", rdv: "ab12-cd" }} />);
  expect(await screen.findByTestId("club-agenda-slot-s9", undefined, slow)).toBeTruthy();
  expect(screen.getAllByTestId(/^club-slot-/).map((x) => x.props.testID)).toEqual(["club-slot-s9", "club-slot-s1"]);
  // Closed, it stays closed: a link opens its meeting once.
  fireEvent.press(screen.getByTestId("sheet-close"));
  await waitFor(() => expect(screen.queryByTestId("club-agenda-slot-s9")).toBeNull(), slow);
  expect(inviteCalls()).toEqual([["titan_club_agenda_invite_v1", { p_code: "AB12CD" }]]);
  expect(mockRpc.mock.calls.some((c) => c[0] === "titan_club_agenda_act_v1")).toBe(false);
});

test("a spent or unknown link says so, without a title, a time or a place", async () => {
  invite = { status: "expired" };
  const view = wrap(<CommunityScreen route={{ params: { rdv: "ab12cd" } }} />);
  expect(plain((await screen.findByTestId("club-agenda-invite-notice", undefined, slow)).props.children)).toBe("Cette invitation a expiré : le rendez-vous est passé ou la série a été annulée.");
  view.unmount();
  invite = { status: "unavailable" };
  wrap(<CommunityScreen route={{ params: { rdv: "ab12cd" } }} />);
  expect(plain((await screen.findByTestId("club-agenda-invite-notice", undefined, slow)).props.children)).toMatch(/^Ce lien ne mène à aucun rendez-vous de tes clubs/);
});

test("agenda flag closed (the default): the link is not read, nothing is added", async () => {
  flags = { "screens.clubs": true };
  wrap(<CommunityScreen route={{ params: { rdv: "ab12cd" } }} />);
  // The link leads nowhere yet: Communauté opens where it was, and Clubs is as usual.
  fireEvent.press(await screen.findByTestId("community-view-clubs", undefined, slow));
  expect(await screen.findByText("Les Rouleurs du jeudi", undefined, slow)).toBeTruthy();
  await new Promise((r) => setTimeout(r, 50));
  expect(inviteCalls()).toEqual([]);
  expect(screen.queryByTestId("club-agenda-invite-notice")).toBeNull();
});

test("Communauté opened by the link shows Clubs, asks for the page of the club with its meeting, and reads the link once", async () => {
  const navigate = jest.fn();
  wrap(<Alone screen={CommunityScreen} params={{ rdv: "ab12-cd" }} navigate={navigate} />);
  await waitFor(() => expect(navigate).toHaveBeenCalledWith("Club", { id: "k", rdv: "AB12CD" }), slow);
  expect(navigate).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId("clubs")).toBeTruthy();
  await waitFor(() => expect(inviteCalls()).toHaveLength(1));
});
