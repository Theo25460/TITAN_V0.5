/* Lot 8 « communauté »: the circle on the QG (C1, C8, C10), friends' moments (C2), intentions (C5), the fair ranking (C4),
   clubs (C7), the challenge proposed by default (C6), automatic sharing (C3) and what a session also counts for (C9). */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DialogHost } from "../src/components/Dialog";
import { ToastProvider } from "../src/components/Toast";
import { Alone } from "../test-fixtures/stack";
import { contributions, readAutoShare, writeAutoShare } from "../src/lib/community";

const slow = { timeout: 5000 };
jest.setTimeout(20000);
const mockNavigate = jest.fn();
const mockStore = new Map<string, unknown>();
const mockRpc = jest.fn();
const mockSocial = jest.fn();
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock("../src/data/hooks", () => ({ keys: { social: (o: string) => ["social", o] }, useSocial: () => ({ data: mockSocial(), refetch: jest.fn() }), useLogs: () => ({ active: [] }), useSavePrefs: () => ({ mutateAsync: jest.fn() }) }));
jest.mock("../src/lib/storage", () => ({
  ownerKey: (s: string, o: string) => `titan.${s}.v1:${o}`,
  readJSON: async (k: string, f: unknown) => (mockStore.has(k) ? mockStore.get(k) : f),
  writeJSON: async (k: string, v: unknown) => void mockStore.set(k, v),
}));
/* eslint-disable @typescript-eslint/no-require-imports */
const { CircleCard, FriendsFeedCard, IntentCard } = require("../src/components/CommunityCards");
const { ClubScreen } = require("../src/screens/community/ClubScreen");
const { CommunityScreen } = require("../src/screens/community/CommunityScreen");
const { FriendsScreen } = require("../src/screens/community/FriendsScreen");
/* eslint-enable @typescript-eslint/no-require-imports */
const { social } = jest.requireActual("../test-fixtures/data");

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
function wrap(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  return render(<QueryClientProvider client={client}><SafeAreaProvider initialMetrics={metrics}><ToastProvider>{ui}<DialogHost /></ToastProvider></SafeAreaProvider></QueryClientProvider>);
}
let answers: Record<string, unknown> = {};
beforeEach(() => {
  jest.clearAllMocks();
  mockStore.clear();
  // B2 FF-05: intentions, the fair ranking and clubs each sit behind their server flag (closed by default, as on the website).
  answers = { titan_feature_flags_v1: { flags: { "screens.intents": true, "screens.ranking": true, "screens.clubs": true } } };
  mockSocial.mockReturnValue(social);
  mockRpc.mockImplementation((name: string) => {
    const r = { data: name in answers ? answers[name] : null, error: null };
    return { setHeader: () => Promise.resolve(r), then: (f: (v: unknown) => unknown, g?: (e: unknown) => unknown) => Promise.resolve(r).then(f, g) };
  });
});

test("C9: a session counts for the guild, joined events and challenges — nothing for what was not joined", () => {
  const events = {
    quests: null, cadence: null, titles: [],
    common: { id: "q", title: "Les 10 000 minutes", joined: true, state: "open" },
    season: { current: { id: "s", name: "Hiver", joined: false, state: "running" }, archive: [] },
    goal: { id: "w", title: "Tour du monde", joined: true, state: "open" },
  };
  const c = contributions(social, events as never);
  expect(c[0]).toContain("ton équipe (340 sur 600 min");
  expect(c).toContain("la quête « Les 10 000 minutes »");
  expect(c).toContain("l’objectif « Tour du monde »");
  expect(c.join(" ")).not.toContain("Hiver");
  expect(c.join(" ")).not.toContain("La traversée"); // expedition not joined
  expect(c).toContain("1 défi entre amis");
  expect(contributions(null, null)).toEqual([]);
});

test("C6: « Lancer un défi » opens on a challenge that can be sent as it is, and every ready-made one of before is a few taps away", async () => {
  wrap(<CommunityScreen route={{ params: { vue: "defis" } }} />);
  fireEvent.press(await screen.findByTestId("launch-face", {}, slow));
  const on = (id: string) => screen.getByTestId(id).props.accessibilityState?.selected === true;
  await screen.findByTestId("new-challenge-face", {}, slow);
  expect(on("challenge-metric-effort_minutes")).toBe(true);
  expect(screen.getByTestId("challenge-goal").props.value).toBe("300");
  expect(on("challenge-days-7")).toBe(true);
  // The four of before: 5 active days in 7, 300 minutes in 7, 12 sessions in 30, 2 days in 3.
  for (const [metric, goal, days] of [["active_days", "5", "7"], ["effort_minutes", "300", "7"], ["sessions", "12", "30"], ["active_days", "2", "3"]] as const) {
    fireEvent.press(screen.getByTestId(`challenge-metric-${metric}`));
    fireEvent.changeText(screen.getByTestId("challenge-goal"), goal);
    if (screen.queryByTestId(`challenge-days-${days}`)) fireEvent.press(screen.getByTestId(`challenge-days-${days}`));
    else { fireEvent.press(screen.getByTestId("challenge-days-other")); fireEvent.changeText(screen.getByTestId("challenge-days"), days); }
    if (!on("challenge-friend-f1")) fireEvent.press(screen.getByTestId("challenge-friend-f1"));
    fireEvent.press(screen.getByTestId("challenge-submit"));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith("titan_challenge_create", expect.objectContaining({ p_metric: metric, p_target: Number(goal), p_days: Number(days), p_sport: null, p_invitees: ["f1"] })), slow);
    const title = mockRpc.mock.calls.filter(([n]) => n === "titan_challenge_create").at(-1)![1].p_title as string;
    expect(title.length).toBeGreaterThan(2);
    expect(title.length).toBeLessThanOrEqual(60);
    await waitFor(() => expect(screen.queryByTestId("new-challenge-face")).toBeNull(), slow);
    fireEvent.press(screen.getByTestId("launch-face"));
    await screen.findByTestId("new-challenge-face", {}, slow);
  }
});

test("C3: automatic sharing is off by default and kept per account", async () => {
  expect(await readAutoShare("owner-a")).toBe(false);
  await writeAutoShare("owner-a", true);
  expect(await readAutoShare("owner-a")).toBe(true);
  expect(await readAutoShare("owner-b")).toBe(false);
});

test("C1 + C8: the circle lists requests, cheers, challenges and the guild week, and opens the community", async () => {
  mockSocial.mockReturnValue({ ...social, moments: social.moments.map((m: { created_at: string }) => ({ ...m, created_at: new Date().toISOString() })) });
  wrap(<CircleCard />);
  expect(await screen.findByText("1 demande d’ami en attente", {}, slow)).toBeTruthy();
  expect(screen.getByText("2 bravos reçus cette semaine")).toBeTruthy();
  expect(screen.getByText("1 défi t’attend")).toBeTruthy();
  expect(screen.getByText("1 défi en cours")).toBeTruthy();
  expect(screen.getByTestId("qg-guild").props.children).toContain("340 sur 600");
  fireEvent.press(screen.getByTestId("qg-circle"));
  expect(mockNavigate).toHaveBeenCalledWith("Tabs", { screen: "Community" });
});

test("C8: a guild week reached is celebrated together", async () => {
  mockSocial.mockReturnValue({ ...social, guild: { ...social.guild, minutes: 640 } });
  wrap(<CircleCard />);
  expect((await screen.findByTestId("qg-guild", {}, slow)).props.children).toContain("Objectif de l’équipe atteint");
});

test("C2: only friends' moments appear, and an encouragement is one tap", async () => {
  mockSocial.mockReturnValue({ ...social, moments: [...social.moments, { ...social.moments[1], id: "m3", cheered: false, author: { id: "f2", name: "Max", avatar: "ranger" }, title: "Vélo 40 km" }] });
  wrap(<FriendsFeedCard />);
  expect(screen.queryByText("Course à pied · 10 km")).toBeNull();
  expect(screen.getByText("Squat 100 kg")).toBeTruthy();
  fireEvent.press(screen.getByText("Bravo"));
  await waitFor(() => expect(mockRpc).toHaveBeenCalledWith("titan_moment_cheer", { p_id: "m3" }), slow);
});

test("C5: an intention is announced to friends, and a friend's intention can be cheered", async () => {
  answers.titan_intents_v1 = { mine: null, friends: [{ userId: "f1", name: "Léa", intent: "Yoga ce soir", done: false, cheered: false }] };
  wrap(<IntentCard now={new Date(2026, 10, 18, 9)} />);
  fireEvent.changeText(await screen.findByTestId("intent-text", {}, slow), "Ce soir : 30 min de vélo");
  fireEvent.press(screen.getByTestId("intent-set"));
  await waitFor(() => expect(mockRpc).toHaveBeenCalledWith("titan_intent_set_v1", { p_day: "2026-11-18", p_text: "Ce soir : 30 min de vélo", p_visibility: "friends" }), slow);
  fireEvent.press(screen.getByText("Allez !"));
  await waitFor(() => expect(mockRpc).toHaveBeenCalledWith("titan_intent_cheer_v1", { p_owner: "f1", p_day: "2026-11-18", p_on: true }), slow);
});

test("C4: the fair ranking is opt-in, then shows progress rather than volume; it is left as easily", async () => {
  answers.titan_ranking_v1 = { optedIn: false };
  const { unmount } = wrap(<Alone screen={FriendsScreen} />);
  // Nothing is asked before its view opens.
  await screen.findByTestId("friends-board-week", {}, slow);
  expect(mockRpc.mock.calls.map(([n]) => n)).not.toContain("titan_ranking_v1");
  fireEvent.press(screen.getByTestId("friends-board-ranking"));
  fireEvent.press(await screen.findByTestId("ranking-join", {}, slow));
  await waitFor(() => expect(mockRpc).toHaveBeenCalledWith("titan_ranking_set_v1", { p_on: true }), slow);
  unmount();
  answers.titan_ranking_v1 = { optedIn: true, entries: [{ rank: 1, name: "Léa", score: 80, activeDays: 12, progressPct: 25, me: false }, { rank: 2, name: "Moi", score: 60, activeDays: 9, progressPct: -5, me: true }] };
  wrap(<Alone screen={FriendsScreen} />);
  fireEvent.press(await screen.findByTestId("friends-board-ranking", {}, slow));
  const mine = within(await screen.findByTestId("ranking-me", {}, slow));
  expect(mine.getByText("Toi")).toBeTruthy();
  expect(mine.getByText("9 jours, progrès -5 %")).toBeTruthy();
  expect(mine.getByText("60")).toBeTruthy();
  expect(screen.getByText("12 jours, progrès 25 %")).toBeTruthy();
  fireEvent.press(screen.getByTestId("ranking-how"));
  expect(await screen.findByText("Régularité, 60 % : tes jours actifs sur 28 jours.", {}, slow)).toBeTruthy();
  fireEvent.press(screen.getByTestId("ranking-leave"));
  expect(await screen.findByText("Quitter le classement ?", {}, slow)).toBeTruthy();
  expect(mockRpc).not.toHaveBeenCalledWith("titan_ranking_set_v1", { p_on: false });
});

test("C7: my clubs, then a page with its members as a number, its announcements and trophies; a club is joined by its code", async () => {
  answers.titan_club_my_v1 = [{ id: "k", name: "Run Lyon 7", description: "Le jeudi soir", role: "member", members: 14, code: null, announcements: [{ id: "a", body: "Sortie jeudi 19 h", at: "2026-11-14" }], trophies: [{ id: "t", title: "Mois le plus actif", note: null, on: "2026-10-31" }] }];
  const navigate = jest.fn();
  const view = wrap(<Alone screen={CommunityScreen} params={{ vue: "clubs" }} navigate={navigate} />);
  expect(await screen.findByText("Run Lyon 7", {}, slow)).toBeTruthy();
  expect(screen.getByText("Sortie jeudi 19 h")).toBeTruthy();
  fireEvent.press(screen.getByTestId("club-k"));
  expect(navigate).toHaveBeenCalledWith("Club", { id: "k" });
  fireEvent.press(screen.getByTestId("club-join-open"));
  fireEvent.changeText(await screen.findByTestId("club-code", {}, slow), "abcd-12");
  fireEvent.press(screen.getByTestId("club-join"));
  await waitFor(() => expect(mockRpc).toHaveBeenCalledWith("titan_club_join_v1", { p_code: "ABCD-12", p_club: null }), slow);
  view.unmount();
  wrap(<Alone screen={ClubScreen} params={{ id: "k" }} />);
  expect(await screen.findByText("14 membres", {}, slow)).toBeTruthy();
  expect(screen.getByTestId("header-title").props.children).toBe("Run Lyon 7");
  expect(screen.getByText("Le jeudi soir")).toBeTruthy();
  expect(screen.getByText("Sortie jeudi 19 h")).toBeTruthy();
  expect(screen.getByText("Mois le plus actif")).toBeTruthy();
});

test("FF-05: with their flags closed (the default, as on the website), intentions, the ranking and clubs show nothing and read nothing", async () => {
  answers.titan_feature_flags_v1 = { flags: {} };
  answers.titan_intents_v1 = { mine: null, friends: [] };
  answers.titan_ranking_v1 = { optedIn: false };
  answers.titan_club_my_v1 = [{ id: "k", name: "Run Lyon 7", description: null, role: "member", members: 14, code: null, announcements: [], trophies: [] }];
  wrap(<><IntentCard now={new Date(2026, 10, 18, 9)} /><Alone screen={FriendsScreen} /><CommunityScreen route={{ params: { vue: "clubs" } }} /></>);
  await waitFor(() => expect(mockRpc).toHaveBeenCalledWith("titan_feature_flags_v1", {}), slow);
  await screen.findByTestId("team", {}, slow);
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.queryByTestId("qg-intent")).toBeNull();
  expect(screen.queryByTestId("friends-board")).toBeNull();
  expect(screen.queryByTestId("ranking")).toBeNull();
  expect(screen.queryByTestId("clubs")).toBeNull();
  const names = mockRpc.mock.calls.map(([n]) => n);
  for (const n of ["titan_intents_v1", "titan_ranking_v1", "titan_club_my_v1"]) expect(names).not.toContain(n);
});

test("social lot B: a club shows its common goal of the week as a total, never a name", async () => {
  answers.titan_club_my_v1 = [{ id: "k", name: "Run Lyon 7", description: null, role: "member", members: 14, code: null, announcements: [], trophies: [] }];
  answers.titan_club_week_v1 = { club: "k", weekStart: "2026-11-16", goal: 600, minutes: 640, members: 14, active: 9, canSet: false };
  const view = wrap(<Alone screen={ClubScreen} params={{ id: "k" }} />);
  const week = within(await screen.findByTestId("club-week-k", {}, slow));
  expect(week.getByText("Cette semaine ensemble")).toBeTruthy();
  expect(week.getByText(/^10\sh\s40/)).toBeTruthy();
  expect(week.getByText("Objectif : 10 h, 9 membres actifs")).toBeTruthy();
  expect(mockRpc).toHaveBeenCalledWith("titan_club_week_v1", { p_club: "k" });
  view.unmount();
  // Below three members the server keeps the total: it is said, and no figure is made up.
  answers.titan_club_week_v1 = { club: "k", weekStart: "2026-11-16", goal: 600, minutes: null, members: 2, active: null, canSet: false };
  wrap(<Alone screen={ClubScreen} params={{ id: "k" }} />);
  const few = within(await screen.findByTestId("club-week-k", {}, slow));
  expect(few.getByText("Le total s’affiche à partir de 3 membres.")).toBeTruthy();
  expect(few.queryByText(/\d+\s(min|h)/)).toBeNull();
});

test("COM-10: in a club, a member never sees another one, not even their name; in the team, each sees the others", async () => {
  answers.titan_club_my_v1 = [{ id: "k", name: "Run Lyon 7", description: null, role: "member", members: 14, code: null, announcements: [{ id: "a", body: "Sortie jeudi", at: "2026-11-14", author: "Inès" }], trophies: [], roster: [{ id: "f1", name: "Léa" }] }];
  answers.titan_club_week_v1 = { club: "k", weekStart: "2026-11-16", goal: 600, minutes: 640, members: 14, active: 9, canSet: false };
  const view = wrap(<Alone screen={ClubScreen} params={{ id: "k" }} />);
  await screen.findByTestId("club-week-k", {}, slow);
  // Even if an answer carried a name by mistake, no screen reads it.
  expect(screen.queryByText(/Léa|Inès/)).toBeNull();
  view.unmount();
  wrap(<CommunityScreen route={{ params: { vue: "clubs" } }} />);
  expect(within(await screen.findByTestId("team", {}, slow)).getByText("Léa")).toBeTruthy();
});
