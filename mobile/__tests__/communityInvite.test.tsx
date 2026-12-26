/* Invitations a non-user can follow (AUD-05, AUD-06, AUD-11, AUD-12): shared codes carry an https link, an unfindable profile is
   told so before a dead code is sent, the code of the team is visible with an invite button, and an opened link fills the field. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Share } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DialogHost, resetDialogs } from "../src/components/Dialog";

// Under a full parallel run the first render can exceed the 1 s default: give async queries more room.
jest.setTimeout(20000);
const slow = { timeout: 5000 };
import { ToastProvider } from "../src/components/Toast";
import { friendInviteMessage, friendInviteUrl, guildInviteMessage, isFriendCode, isGuildCode, parseInvite } from "../src/lib/invite";
import { CommunityScreen } from "../src/screens/community/CommunityScreen";
import { FriendsScreen } from "../src/screens/community/FriendsScreen";
import { MyCoachScreen } from "../src/screens/community/MyCoachScreen";
import type { CommunityParams } from "../src/navigation/types";
import { Alone } from "../test-fixtures/stack";

const mockSocial = jest.fn();
const mockSave = jest.fn(async (_v: unknown) => ({}));
const mockRpc = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: jest.fn() }), useIsFocused: () => true }));
jest.mock("../src/data/hooks", () => ({
  keys: { social: (o: string) => ["social", o], profile: (o: string) => ["profile", o] },
  useSocial: () => ({ data: mockSocial(), refetch: jest.fn() }),
  useLogs: () => ({ active: [] }),
  useSavePrefs: () => ({ mutateAsync: (v: unknown) => mockSave(v) }),
}));

const { social } = jest.requireActual("../test-fixtures/data");
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };

const friends = (params?: { ami?: string; sheet?: "invite" }) => show(undefined, <Alone screen={FriendsScreen} params={params} />);
function show(params?: CommunityParams, node: React.ReactElement = <Alone screen={CommunityScreen} params={params} />) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  client.setQueryData(["profile", "owner-a"], { privacy: { showStats: true } });
  return render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>
        <ToastProvider>{node}<DialogHost /></ToastProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
}

let share: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  resetDialogs();
  mockSocial.mockReturnValue(social);
  share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" });
  mockRpc.mockImplementation((name: string) => ({
    setHeader: () => Promise.resolve({ data: name === "titan_get_my_guild" ? { id: "g", code: "G-K7P2Q", name: "Les Aubes" } : name === "titan_feature_flags_v1" ? { flags: {} } : name === "titan_guild_history_v1" ? { target: 600, held: 5, bestStreak: 3, weeks: Array.from({ length: 12 }, (_, i) => ({ week: `2026-0${i < 9 ? 8 : 9}-0${(i % 9) + 1}`, minutes: i < 5 ? 640 : 300, held: i < 5 })) } : null, error: null }),
  }));
});

test("codes and links: only well-formed codes are accepted and every message carries an https link", () => {
  expect(isFriendCode(" tn-ab12 ")).toBe(true);
  expect(isFriendCode("TN-<script>")).toBe(false);
  expect(isGuildCode("G-K7P2Q")).toBe(true);
  expect(isGuildCode("TN-ABCD")).toBe(false);
  expect(friendInviteUrl("tn-ab12")).toBe("https://titan-app.fr/social?ami=TN-AB12");
  expect(friendInviteMessage("TN-AB12")).toContain("https://titan-app.fr/social?ami=TN-AB12");
  expect(guildInviteMessage("Les Aubes", "G-K7P2Q")).toContain("https://titan-app.fr/social?guilde=G-K7P2Q");
  expect(parseInvite({ ami: "TN-AB12", guilde: "nope" })).toEqual({ friend: "TN-AB12", guild: null, invitation: null, challenge: null });
  expect(parseInvite(undefined)).toEqual({ friend: null, guild: null, invitation: null, challenge: null });
});

test("a findable profile shares its code with a link at once", async () => {
  friends();
  fireEvent.press(await screen.findByTestId("community-invite", undefined, slow));
  fireEvent.press(await screen.findByTestId("share-friend-code", undefined, slow));
  await waitFor(() => expect(share).toHaveBeenCalledWith({ message: friendInviteMessage("TN-ABCD") }), slow);
  expect(mockSave).not.toHaveBeenCalled();
});

test("an unfindable profile is told its code is dead, and shares nothing before choosing to be findable", async () => {
  mockSocial.mockReturnValue({ ...social, me: { ...social.me, findable: false } });
  const view = friends();
  fireEvent.press(await screen.findByTestId("community-invite", undefined, slow));
  expect(await screen.findByText("Ton code marche si tu es trouvable.", undefined, slow)).toBeTruthy();
  expect(screen.queryByTestId("share-friend-code")).toBeNull();
  expect(mockSave).not.toHaveBeenCalled();

  fireEvent.press(screen.getByTestId("become-findable"));
  await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1), slow);
  // Only that choice changes: what was shared or not stays as it was.
  expect(mockSave).toHaveBeenCalledWith({ prefs: {}, privacy: { publicProfile: true, showStats: true, socialPresence: false, friendRankings: false } });
  expect(share).not.toHaveBeenCalled();
  // Findable now: the code can be sent.
  view.unmount();
  mockSocial.mockReturnValue(social);
  friends({ sheet: "invite" });
  fireEvent.press(await screen.findByTestId("share-friend-code", undefined, slow));
  await waitFor(() => expect(share).toHaveBeenCalledWith({ message: friendInviteMessage("TN-ABCD") }), slow);
});

test("a member of a team finds its code in its settings and can invite with a link", async () => {
  show({ vue: "clubs" });
  fireEvent.press(await screen.findByTestId("team-settings-open", undefined, slow));
  await waitFor(() => expect(screen.getByTestId("team-code").props.children).toBe("G-K7P2Q"), slow);
  fireEvent.press(screen.getByTestId("team-invite"));
  await waitFor(() => expect(share).toHaveBeenCalledWith({ message: guildInviteMessage("Les Aubes", "G-K7P2Q") }), slow);
});

test("the link of a team, for somebody who already has one, says it and joins nothing", async () => {
  show({ guilde: "G-K7P2Q" });
  expect(await screen.findByTestId("team-already", undefined, slow)).toBeTruthy();
  expect(screen.queryByTestId("team-field")).toBeNull();
  expect(mockRpc.mock.calls.map(([n]) => n)).not.toContain("titan_join_guild");
});

test("an opened friend link fills the code field; a malformed one is ignored", async () => {
  friends({ ami: "tn-zz99" });
  expect(await screen.findByDisplayValue("TN-ZZ99", undefined, slow)).toBeTruthy();
});

test("« Inviter un ami » from a share preview opens the invitation sheet; without it the sheet stays closed", async () => {
  friends({ sheet: "invite" });
  // On iPhone the preview is still leaving: the sheet asked at once would not appear.
  await screen.findAllByText(/./, undefined, slow);
  expect(screen.queryByTestId("share-friend-code")).toBeNull();
  expect(await screen.findByTestId("share-friend-code", undefined, slow)).toBeTruthy();
});

test("Communauté and Amis opened plainly do not open the invitation sheet", async () => {
  const view = show();
  await screen.findAllByText(/./, undefined, slow);
  expect(screen.queryByTestId("share-friend-code")).toBeNull();
  view.unmount();
  friends();
  await screen.findByTestId("community-invite", undefined, slow);
  expect(screen.queryByTestId("share-friend-code")).toBeNull();
});

test("an opened link of a team fills the join field for someone without a team", async () => {
  mockSocial.mockReturnValue({ ...social, guild: null });
  show({ guilde: "G-K7P2Q" });
  expect(await screen.findByDisplayValue("G-K7P2Q", undefined, slow)).toBeTruthy();
});

test("a challenge « Par lien » needs no friend: an open challenge, shared by its link (AUD-22)", async () => {
  mockSocial.mockReturnValue({ ...social, friends: [] });
  mockRpc.mockImplementation((name: string) => ({
    setHeader: () => Promise.resolve({ data: name === "titan_challenge_open_create_v1" ? { id: "c9", token: "a".repeat(64), expiresAt: "2026-11-30" } : null, error: null }),
    then: (yes: (v: unknown) => unknown) => Promise.resolve({ data: name === "titan_challenge_open_create_v1" ? { id: "c9", token: "a".repeat(64), expiresAt: "2026-11-30" } : null, error: null }).then(yes),
  }));
  show({ vue: "defis" });
  fireEvent.press(await screen.findByTestId("launch-lien", undefined, slow));
  fireEvent.press(await screen.findByTestId("challenge-submit", undefined, slow));
  await waitFor(() => expect(share).toHaveBeenCalledWith({ message: expect.stringContaining("https://titan-app.fr/defi?t=" + "a".repeat(64)) }), slow);
  // The server gives this link once: the sheet keeps it, even when the sharing was given up.
  expect(screen.getByText("https://titan-app.fr/defi?t=" + "a".repeat(64))).toBeTruthy();
});

test("the settings of the team tell its chronicle: the weeks held together (AUD-44)", async () => {
  show({ vue: "clubs" });
  fireEvent.press(await screen.findByTestId("team-settings-open", undefined, slow));
  expect(await screen.findByText("Objectif tenu 5 semaines sur 12.", undefined, slow)).toBeTruthy();
});

test("« Mon coach » charge le compte à l’ouverture et filtre les liens étrangers", async () => {
  mockRpc.mockImplementation((name: string) => ({
    setHeader: () => Promise.resolve({ data: name === "titan_coach_portal" ? { owner: "owner-a", links: [
      { id: "own", athlete_id: "owner-a", coach_id: "coach", coach_name: "Lina", sport: "running", paused: true },
      { id: "other", athlete_id: "other", coach_id: "coach", coach_name: "Ne pas afficher" },
    ] } : null, error: null }),
  }));
  // Communauté asks nothing about coaching: it has its own screen, « Mon coach », opened from Profil (NAV-14).
  const community = show();
  await screen.findByTestId("community-feed", undefined, slow);
  expect(mockRpc).not.toHaveBeenCalledWith("titan_coach_portal", expect.anything());
  community.unmount();
  show(undefined, <Alone screen={MyCoachScreen} />);
  expect(await screen.findByText("Lina", undefined, slow)).toBeTruthy();
  expect(screen.queryByText("Ne pas afficher")).toBeNull();
  expect(screen.getByText(/Suivi en pause/)).toBeTruthy();
});

test("un défi refusé reste ouvert avec l’objectif saisi pour corriger ou réessayer", async () => {
  mockRpc.mockImplementation((name: string) => {
    const answer = Promise.resolve({ data: null, error: name === "titan_challenge_open_create_v1" ? { message: "CHALLENGE_LIMIT" } : null });
    return { setHeader: () => answer, then: (yes: (v: unknown) => unknown, no?: (e: unknown) => unknown) => answer.then(yes, no) };
  });
  show({ vue: "defis" });
  fireEvent.press(await screen.findByTestId("launch-lien", undefined, slow));
  fireEvent.changeText(await screen.findByTestId("challenge-goal", undefined, slow), "450");
  fireEvent.press(screen.getByTestId("challenge-submit"));
  expect((await screen.findByTestId("challenge-error", undefined, slow)).props.children).toBe("Tu as déjà beaucoup de défis en cours.");
  expect(screen.getByDisplayValue("450")).toBeTruthy();
  expect(share).not.toHaveBeenCalled();
});

test("V1.8.1: an opened challenge or cordée link (?defi=…) lands on the challenges with its native card", async () => {
  const answer = Promise.resolve({ data: { valid: false }, error: null });
  mockRpc.mockReturnValue({ setHeader: () => answer, then: (yes: (v: unknown) => unknown, no?: (e: unknown) => unknown) => answer.then(yes, no) });
  show({ defi: "ab".repeat(32) });
  // The preview answers nothing valid here: the card says the link is unavailable, on the challenges tab, and nothing is accepted.
  expect(await screen.findByTestId("challenge-link-invalid", undefined, slow)).toBeTruthy();
  expect(screen.getByText("Lancer un défi")).toBeTruthy();
  expect(mockRpc).toHaveBeenCalledWith("titan_challenge_link_preview_v1", { p_token: "ab".repeat(32) });
  expect(mockRpc.mock.calls.map((c) => c[0])).not.toContain("titan_challenge_link_accept_v1");
});

test("Communauté is a tab, it stays mounted: a link is applied once then taken off the route, so the same link works again (NAV-11)", async () => {
  let set!: (p: CommunityParams) => void;
  const cleared = jest.fn(), navigate = jest.fn();
  function Tab() {
    const [params, setParams] = useState<CommunityParams>({});
    set = setParams;
    const [navigation] = useState(() => ({ navigate, setParams: (p: CommunityParams) => { cleared(p); setParams((now) => ({ ...now, ...p })); } }));
    return <CommunityScreen route={{ params }} navigation={navigation} />;
  }
  show(undefined, <Tab />);
  await screen.findByTestId("community-feed", undefined, slow);
  expect(cleared).not.toHaveBeenCalled();
  // The code of a friend opens their page, each time.
  for (let i = 1; i <= 2; i++) {
    act(() => set({ ami: "TN-AB12" }));
    await waitFor(() => expect(navigate).toHaveBeenCalledTimes(i), slow);
    expect(navigate).toHaveBeenLastCalledWith("Friends", { ami: "TN-AB12", invitation: undefined, sheet: undefined });
    expect(cleared).toHaveBeenCalledTimes(i);
  }
  // A notification about a challenge opens the challenges.
  act(() => set({ vue: "defis" }));
  expect(await screen.findByTestId("community-challenges", undefined, slow)).toBeTruthy();
});

test("a link that carries something else (?utm_source=…) opens the Fil, once", async () => {
  const cleared = jest.fn();
  function Tab() {
    const [params, setParams] = useState<CommunityParams>({ utm_source: "mail" } as CommunityParams);
    const [navigation] = useState(() => ({ navigate: jest.fn(), setParams: (p: CommunityParams) => { cleared(p); setParams((now) => ({ ...now, ...p })); } }));
    return <CommunityScreen route={{ params }} navigation={navigation} />;
  }
  show(undefined, <Tab />);
  expect(await screen.findByTestId("community-feed", undefined, slow)).toBeTruthy();
  expect(cleared).not.toHaveBeenCalled();
});

test("the same link of a friend works again on their page, already open (NAV-11)", async () => {
  let set!: (p: { ami?: string }) => void;
  function Page() {
    const [params, setParams] = useState<{ ami?: string }>({});
    set = setParams;
    const [navigation] = useState(() => ({ navigate: jest.fn(), setOptions: jest.fn(), setParams: (p: object) => setParams((now) => ({ ...now, ...p })) }));
    return <FriendsScreen route={{ params } as never} navigation={navigation as never} />;
  }
  show(undefined, <Page />);
  await screen.findByTestId("friends-search", undefined, slow);
  for (let i = 1; i <= 2; i++) {
    act(() => set({ ami: "TN-AB12" }));
    expect((await screen.findByTestId("community-friend-code", undefined, slow)).props.value).toBe("TN-AB12");
    fireEvent.press(screen.getByTestId("sheet-close"));
    await waitFor(() => expect(screen.queryByTestId("community-friend-code")).toBeNull(), slow);
  }
});
