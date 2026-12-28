/* COM-03, COM-07: inviting somebody takes three touches and launching a challenge five, counted from the tab bar of the real navigation.
   And what Communauté owes in every state: it reads nothing it does not show, a failed or slow read is never an empty community, a view
   keeps its place, and another account never meets what the previous one had opened. */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { createNavigationContainerRef, NavigationContainer } from "@react-navigation/native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DialogHost, resetDialogs } from "../src/components/Dialog";
import { ToastProvider } from "../src/components/Toast";
import { shouldPersist } from "../src/data/queryClient";
import { CATALOGS } from "../src/i18n/messages";
import { social } from "../test-fixtures/data";
import { Alone } from "../test-fixtures/stack";

jest.setTimeout(30000);
const slow = { timeout: 8000 };
const mockRpc = jest.fn();
const mockAccount: { owner: string | null } = { owner: "owner-a" };
const mockNet = { online: true };
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => mockNet.online, isOnline: () => mockNet.online }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: mockAccount.owner ? { user: { id: mockAccount.owner }, access_token: "t" } : null } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => mockAccount.owner, useAuth: () => ({ owner: mockAccount.owner, status: mockAccount.owner ? "signedIn" : "signedOut", notice: null, clearNotice: () => undefined }) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "a", items: [] }) }));
jest.mock("../src/data/ReminderSync", () => ({ ReminderSync: () => null }));
jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../src/data/hooks"), useLogs: () => ({ active: [] }), useProfile: () => ({ data: null }), usePrefs: () => ({}) }));
jest.mock("../src/lib/reminders", () => ({}));
jest.mock("expo-splash-screen", () => ({ hideAsync: async () => undefined }));
function mockStandIn(name: string) {
  return function StandIn() {
    const { Text: Label } = require("react-native"); // eslint-disable-line @typescript-eslint/no-require-imports
    return <Label testID={`screen-${name}`}>{name}</Label>;
  };
}
jest.mock("../src/screens/home/HomeScreen", () => ({ HomeScreen: mockStandIn("home") }));
jest.mock("../src/screens/progress/JournalScreen", () => ({ JournalScreen: mockStandIn("sessions") }));
jest.mock("../src/screens/progress/ProgressScreen", () => ({ ProgressScreen: mockStandIn("stats") }));
jest.mock("../src/screens/progress/RecordsScreen", () => ({ RecordsScreen: mockStandIn("records") }));
jest.mock("../src/screens/session/RecordScreen", () => ({ RecordScreen: mockStandIn("record") }));
jest.mock("../src/screens/adventure/AdventureScreen", () => ({ AdventureScreen: mockStandIn("adventure") }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { RootNavigator } = require("../src/navigation/RootNavigator");
const { CommunityScreen } = require("../src/screens/community/CommunityScreen");
const { ClubScreen } = require("../src/screens/community/ClubScreen");
const { CordeeScreen } = require("../src/screens/community/CordeeScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
let flags: Record<string, boolean>;
let overview: () => { data: unknown; error: unknown } | Promise<never>;
beforeEach(() => {
  jest.clearAllMocks();
  resetDialogs();
  mockAccount.owner = "owner-a";
  mockNet.online = true;
  flags = {};
  overview = () => ({ data: social, error: null });
  mockRpc.mockImplementation((name: string) => {
    const answer = name === "titan_social_overview" ? overview() : { data: name === "titan_feature_flags_v1" ? { flags } : name === "titan_friend_link_create_v1" ? { id: "l", token: "b".repeat(64), expiresAt: "2099-01-01T00:00:00Z" } : true, error: null };
    const result = Promise.resolve(answer as { data: unknown; error: unknown });
    return { setHeader: () => result, then: (yes: (v: unknown) => unknown, no?: (e: unknown) => unknown) => result.then(yes, no) };
  });
});
const names = () => mockRpc.mock.calls.map(([n]) => n as string);
const tree = (node: React.ReactElement, client: QueryClient) => (
  <QueryClientProvider client={client}><SafeAreaProvider initialMetrics={metrics}><ToastProvider>{node}<DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>
);
const fresh = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });

/** The whole application, on Accueil. Every touch is counted. */
function application() {
  const nav = createNavigationContainerRef();
  render(tree(<NavigationContainer ref={nav}><RootNavigator /></NavigationContainer>, fresh()));
  let touches = 0;
  const touch = async (id: string) => { const target = await screen.findByTestId(id, undefined, slow); touches += 1; await act(async () => { fireEvent.press(target); }); };
  return { touch, count: () => touches, nav };
}

test("COM-03: from Accueil, inviting takes three touches: the link, my code and the code I was given are there", async () => {
  flags = { "screens.friendlinks": true };
  const app = application();
  await app.touch("tab-community");
  await app.touch("tab-friends-button");
  await app.touch("community-invite");
  const sheet = within(await screen.findByTestId("invite-sheet", undefined, slow));
  expect(app.count()).toBe(3);
  expect(sheet.getByTestId("my-friend-code").props.children).toBe(social.me.friend_code);
  expect(sheet.getByTestId("invite-have-code")).toBeTruthy();
  expect(await sheet.findByTestId("friend-link-create", undefined, slow)).toBeTruthy();
});

test("COM-07: from Accueil, launching a challenge against a friend takes five touches, and it is sent as proposed", async () => {
  const app = application();
  await app.touch("tab-community");
  await app.touch("community-view-defis");
  await app.touch("launch-face");
  await app.touch("challenge-friend-f1");
  await app.touch("challenge-submit");
  expect(app.count()).toBe(5);
  await waitFor(() => expect(mockRpc).toHaveBeenCalledWith("titan_challenge_create", { p_title: "Le plus de temps", p_metric: "effort_minutes", p_sport: null, p_target: 300, p_days: 7, p_invitees: ["f1"] }), slow);
  await waitFor(() => expect(screen.queryByTestId("new-challenge-face")).toBeNull(), slow);
});

const community = (client = fresh()) => ({ client, ...render(tree(<CommunityScreen route={{ params: undefined }} />, client)) });

test("opening Communauté reads the community once, and nothing of the views that are not open", async () => {
  flags = { "screens.clubs": true, "screens.club_agenda": true, "screens.buddy": true, "screens.ranking": true, "screens.commonquest": true, "screens.worldgoal": true, "screens.cordee": true };
  community();
  await screen.findByTestId("community-feed", undefined, slow);
  await act(async () => { await new Promise((go) => setTimeout(go, 60)); });
  // F11 : le Fil, la vue ouverte, lit aussi qui j'encourage cette semaine, une fois. Rien de plus.
  expect([...new Set(names())].sort()).toEqual(["titan_feature_flags_v1", "titan_social_overview", "titan_week_cheers_v1"]);
  expect(names().filter((n) => n === "titan_week_cheers_v1")).toHaveLength(1);
  expect(names().filter((n) => n === "titan_social_overview")).toHaveLength(1);
});

test("a community that could not be read says so and offers to try again: never « no friend »", async () => {
  overview = () => ({ data: null, error: { message: "boom" } });
  community();
  fireEvent.press(await screen.findByText("Réessayer", undefined, slow));
  expect(screen.queryByTestId("invite-somebody")).toBeNull();
  overview = () => ({ data: social, error: null });
  fireEvent.press(await screen.findByText("Réessayer", undefined, slow));
  expect(await screen.findByTestId("community-feed", undefined, slow)).toBeTruthy();
});

test("DES-10: an old share keeps its « · » in the database, never on the screen", async () => {
  community();
  // F39 : le titre d'un côté, la mesure de l'autre, avec son nom.
  const partage = within(await screen.findByTestId("moment-m1", undefined, slow));
  expect(partage.getByText("Course à pied")).toBeTruthy();
  expect(partage.getByLabelText(/^Distance, 10.km$/)).toBeTruthy();
  expect(screen.queryByText(/ · /)).toBeNull();
});

test("while it is being read, no sentence of an empty community; a later failure keeps what was shown", async () => {
  overview = () => new Promise<never>(() => {});
  const view = community();
  await act(async () => { await new Promise((go) => setTimeout(go, 400)); });
  expect(screen.queryByTestId("invite-somebody")).toBeNull();
  expect(screen.queryByText(/Invite un ami/)).toBeNull();
  view.unmount();
  overview = () => ({ data: social, error: null });
  const { client } = community();
  await screen.findByTestId("moment-m2", undefined, slow);
  overview = () => ({ data: null, error: { message: "boom" } });
  await act(async () => { await client.refetchQueries({ queryKey: ["social", "owner-a"] }); });
  expect(screen.getByTestId("moment-m2")).toBeTruthy();
});

test("COM-04: a view that was opened stays as it was left; another account starts from its own Fil, without a sheet left open", async () => {
  const client = fresh();
  const view = render(tree(<CommunityScreen route={{ params: undefined }} />, client));
  await screen.findByTestId("community-feed", undefined, slow);
  fireEvent.press(screen.getByTestId("community-view-defis"));
  fireEvent.press(await screen.findByTestId("challenge-open-c1", undefined, slow));
  expect(await screen.findByTestId("challenge-c1", undefined, slow)).toBeTruthy();
  mockAccount.owner = "owner-b";
  overview = () => ({ data: { ...social, me: { ...social.me, id: "owner-b" }, friends: [], moments: [], challenges: [], requests_in: [], guild: null }, error: null });
  view.rerender(tree(<CommunityScreen route={{ params: undefined }} />, client));
  expect(await screen.findByTestId("invite-somebody", undefined, slow)).toBeTruthy();
  expect(screen.queryByTestId("challenge-c1")).toBeNull();
  expect(screen.queryByText("Squat 100 kg")).toBeNull();
  expect(screen.getByTestId("community-view-fil").props.accessibilityState).toMatchObject({ selected: true });
});

test("what the phone keeps: the messages of the team never, and nothing about other people that was not kept before", async () => {
  flags = { "screens.clubs": true, "screens.club_agenda": true, "screens.buddy": true, "screens.ranking": true, "screens.cordee": true, "screens.commonquest": true, "screens.worldgoal": true, "screens.friendlinks": true, "screens.digest": true, guild_report_v1: true };
  const base = mockRpc.getMockImplementation()!;
  const texts: Record<string, unknown> = {
    titan_list_guild_messages: [{ id: "m1", sender_id: "f1", sender_name: "Léa", content: "un mot pour l’équipe", created_at: new Date().toISOString() }],
    titan_economy_limits: { messageMaxLength: 500, chatGuildCost: 0 },
    titan_buddy_v1: { status: "active", id: "d1", role: "inviter", partner: { id: "f1", name: "Léa" }, daysLeft: 6, target: 12, myDays: 4, partnerDays: 3, together: 7, nudgedToday: false, nudgesReceived: 0 },
    titan_club_my_v1: [], titan_blocks_v1: [], titan_cordees_v1: { cordees: [], titles: [] }, titan_common_quest_v1: null, titan_world_goal_v1: null, titan_ranking_v1: { optedIn: false }, titan_social_digest_v1: null,
    titan_get_my_guild: { id: social.guild!.guild_id, code: "G-K7P2Q", name: "Les Aubes" },
  };
  mockRpc.mockImplementation((name: string) => {
    if (!(name in texts)) return base(name);
    const result = Promise.resolve({ data: texts[name], error: null });
    return { setHeader: () => result, then: (yes: (v: unknown) => unknown, no?: (e: unknown) => unknown) => result.then(yes, no) };
  });
  const { client } = community();
  await screen.findByTestId("community-feed", undefined, slow);
  fireEvent.press(screen.getByTestId("community-view-defis"));
  await screen.findByTestId("duo-open", undefined, slow);
  fireEvent.press(screen.getByTestId("community-view-clubs"));
  await screen.findByText("un mot pour l’équipe", undefined, slow);
  const queries = client.getQueryCache().getAll();
  const chat = queries.find((q) => JSON.stringify(q.state.data ?? null).includes("un mot pour l’équipe"))!;
  expect(chat.queryKey[0]).toBe("team-chat");
  expect(shouldPersist(chat.queryKey)).toBe(false);
  // The same names as the previous screens kept; the two shared goals were kept with « events » and name nobody.
  const kept = [...new Set(queries.filter((q) => shouldPersist(q.queryKey)).map((q) => q.queryKey[0] as string))];
  const before = ["social", "server-flags", "profile", "blocks", "guild-identity", "guild-history", "clubs", "club-week", "club-agenda", "club-agenda-invite", "club-season", "club-match", "ranking", "cordees", "friend-link", "challenge-link", "social-digest"];
  expect(kept.filter((k) => !before.includes(k)).sort()).toEqual(["common-quest", "world-goal"]);
  // Signing out or changing account empties the memory by this second word (data/auth.tsx, both removeQueries): each one is the owner's.
  for (const q of queries) expect(q.queryKey[1]).toBe("owner-a");
});

test("offline, what was never read is said to be missing: never « no club », « no challenge » nor « this club is gone »", async () => {
  flags = { "screens.clubs": true, "screens.cordee": true, "screens.buddy": true };
  const { client } = community();
  await screen.findByTestId("community-feed", undefined, slow);
  mockNet.online = false;
  fireEvent.press(screen.getByTestId("community-view-clubs"));
  expect(await screen.findByText("Impossible de charger tes clubs.", undefined, slow)).toBeTruthy();
  expect(screen.queryByTestId("club-join-open")).toBeNull();
  fireEvent.press(screen.getByTestId("community-view-defis"));
  await screen.findByTestId("community-challenges", undefined, slow);
  expect(screen.queryByTestId("no-challenge")).toBeNull();
  screen.unmount();
  for (const page of [<Alone key="club" screen={ClubScreen} params={{ id: "k" }} />, <Alone key="cordee" screen={CordeeScreen} params={{ id: "k1" }} />]) {
    const view = render(tree(page, client));
    expect(await screen.findByText(/Impossible de charger/, undefined, slow)).toBeTruthy();
    view.unmount();
  }
  expect(names().filter((n) => /club|cordee/.test(n))).toEqual([]);
});

test("a page opened from a link before the flags are known waits: it does not say that the club or the cordée is gone", async () => {
  mockRpc.mockImplementation(() => { const never = new Promise<never>(() => {}); return { setHeader: () => never, then: (yes: (v: unknown) => unknown) => never.then(yes) }; });
  for (const page of [<Alone key="club" screen={ClubScreen} params={{ id: "k" }} />, <Alone key="cordee" screen={CordeeScreen} params={{ id: "k1" }} />]) {
    const view = render(tree(page, fresh()));
    await act(async () => { await new Promise((go) => setTimeout(go, 400)); });
    expect(screen.queryByText(/Ce club|Cette cordée/)).toBeNull();
    view.unmount();
  }
});

test("COM-14: without an account no tab and no part of Communauté can be reached, a kept link included, and nothing of it is asked to the server", async () => {
  mockAccount.owner = null;
  const nav = createNavigationContainerRef();
  const { linking } = require("../src/navigation/linking"); // eslint-disable-line @typescript-eslint/no-require-imports
  render(tree(<NavigationContainer ref={nav} linking={{ ...linking, getInitialURL: async () => "titan://communaute?vue=clubs", subscribe: () => () => undefined }}><RootNavigator /></NavigationContainer>, fresh()));
  // Creating an account or signing in: the two ways on.
  expect(await screen.findByTestId("welcome-signup", undefined, slow)).toBeTruthy();
  expect(screen.getByTestId("welcome-login")).toBeTruthy();
  expect(screen.queryByTestId("tab-community")).toBeNull();
  expect(screen.queryByTestId("community-view-clubs")).toBeNull();
  expect(nav.getRootState()!.routeNames).toEqual(["Welcome", "Login", "Signup", "Forgot"]);
  // Which ways of signing in are open is public; nothing else is asked.
  expect(names().filter((n) => n !== "titan_feature_flags_v1")).toEqual([]);
});

test("COM-02, COM-10: no part of Communauté is called guild, duel or expedition any more, in the three languages", () => {
  const old = /\b(guildes?|guilds?|gilden?|duels?|duelle?|exp[ée]ditions?|expeditionen)\b/i;
  for (const [locale, words] of Object.entries(CATALOGS)) {
    const said = Object.entries(words).filter(([key]) => key.startsWith("community.")).filter(([, value]) => old.test(typeof value === "string" ? value : Object.values(value as object).join(" ")));
    expect([locale, said]).toEqual([locale, []]);
  }
});
