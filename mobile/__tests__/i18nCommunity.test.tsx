/* C2 — the community domain in English and German: the Community screen and the coach space are read in the app language, with no
   French sentence left; on iOS the coach space has no button towards the website's Coach offers (App Store rule 3.1.1, anomaly P1-2),
   Android keeps it. */
import { fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Platform, Share } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DialogHost, resetDialogs } from "../src/components/Dialog";
import { ToastProvider } from "../src/components/Toast";
import { setLocaleForTests } from "../src/i18n";
import { Alone } from "../test-fixtures/stack";

jest.setTimeout(20000);
const slow = { timeout: 5000 };
const mockSocial = jest.fn();
const mockRpc = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: jest.fn() }) }));
jest.mock("../src/data/hooks", () => ({
  ...jest.requireActual("../src/data/hooks"),
  keys: { ...jest.requireActual("../src/data/hooks").keys, social: (o: string) => ["social", o], profile: (o: string) => ["profile", o] },
  useSocial: () => ({ data: mockSocial(), refetch: jest.fn() }),
  useSavePrefs: () => ({ mutateAsync: jest.fn() }),
}));
/* eslint-disable @typescript-eslint/no-require-imports */
const { CommunityScreen } = require("../src/screens/community/CommunityScreen");
const { FriendsScreen } = require("../src/screens/community/FriendsScreen");
const { CoachScreen } = require("../src/screens/community/CoachScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const { social } = jest.requireActual("../test-fixtures/data");
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const link = (id: string, over: Record<string, unknown> = {}) => ({ id, athlete_id: `ath-${id}`, athlete_name: `Sportif ${id}`, coach_id: "owner-a", coach_name: "Moi", paused: false, sport: "running", ...over });
let snapshot: Record<string, unknown>;

beforeEach(() => {
  jest.clearAllMocks();
  resetDialogs();
  Platform.OS = "ios";
  mockSocial.mockReturnValue({ ...social, me: { ...social.me, findable: false } });
  jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" });
  snapshot = { owner: "owner-a", capacity: 3, seatsUsed: 0, plan: null, links: [link("1", { paused: true }), link("2", { paused: true })] };
  mockRpc.mockImplementation((name: string, p: { p_action?: string }) => {
    let data: unknown = null;
    if (name === "titan_feature_flags_v1") data = { flags: { "screens.friendlinks": true } };
    if (name === "titan_coach_portal" && p?.p_action === "snapshot") data = snapshot;
    const r = Promise.resolve({ data, error: null });
    return { setHeader: () => r, then: (f: (v: unknown) => unknown, g?: (e: unknown) => unknown) => r.then(f, g) };
  });
});
afterEach(() => { setLocaleForTests("fr"); Platform.OS = "ios"; });

function show(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>
        <ToastProvider>{ui}<DialogHost /></ToastProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
}

const FRENCH = ["Inviter quelqu’un", "Défis", "Fil", "Ton équipe", "Règles de la communauté", "Vues de la Communauté", "Envoyer un lien", "Lancer un défi", "Chercher quelqu’un"];
const noFrench = () => { for (const fr of FRENCH) expect(screen.queryByText(fr)).toBeNull(); };

test.each([
  ["en", { label: "Views of the community", views: ["Feed", "Challenges", "Clubs"], launch: "Start a challenge", team: "Your team", invite: "Invite someone", rules: "Community rules" }],
  ["de", { label: "Ansichten der Community", views: ["Feed", "Challenges", "Clubs"], launch: "Challenge starten", team: "Dein Team", invite: "Jemanden einladen", rules: "Regeln der Community" }],
] as const)("Communauté and Amis in %s", async (locale, words) => {
  setLocaleForTests(locale);
  mockSocial.mockReturnValue({ ...social, friends: [], moments: [], challenges: [], me: { ...social.me, findable: false } });
  const view = show(<CommunityScreen route={{ params: undefined }} />);
  expect(await screen.findByLabelText(words.label, undefined, slow)).toBeTruthy();
  for (const x of words.views) expect(screen.getAllByText(x).length).toBeGreaterThan(0);
  expect(screen.getByText(words.invite)).toBeTruthy();
  noFrench();
  fireEvent.press(screen.getByTestId("community-view-defis"));
  expect(await screen.findByText(words.launch, undefined, slow)).toBeTruthy();
  noFrench();
  fireEvent.press(screen.getByTestId("community-view-clubs"));
  expect(await screen.findByText(words.team, undefined, slow)).toBeTruthy();
  noFrench();
  view.unmount();
  show(<Alone screen={FriendsScreen} />);
  fireEvent.press(await screen.findByTestId("friends-options", undefined, slow));
  expect(await screen.findByText(words.rules, undefined, slow)).toBeTruthy();
  noFrench();
});

test("Communauté keeps its French", async () => {
  show(<CommunityScreen route={{ params: undefined }} />);
  expect(await screen.findByLabelText("Vues de la Communauté", undefined, slow)).toBeTruthy();
  expect(screen.getByText("Fil")).toBeTruthy();
});

test.each([
  ["en", "2 athletes paused You need a Coach plan to follow athletes. Nothing is deleted. They resume with a plan.", "Coaching paused", "Open the coach space on the website"],
  ["de", "2 Begleitungen pausiert Um Sportler zu begleiten, brauchst du ein Coach-Angebot. Nichts wird gelöscht. Sie laufen mit einem Angebot weiter.", "Begleitung pausiert", "Coach-Bereich auf der Website öffnen"],
] as const)("the coach space in %s, on iOS without the Coach offers button", async (locale, note, paused, site) => {
  setLocaleForTests(locale);
  const view = show(<CoachScreen />);
  await screen.findByTestId("coach-paused-note", undefined, slow);
  const words = (n: { children: unknown[] }): string => n.children.map((c) => (typeof c === "string" ? c : words(c as never))).join(" ");
  expect(words(screen.getByTestId("coach-paused") as never).replace(/[\u00a0\u202f]/g, " ")).toBe(note);
  expect(screen.getAllByText(paused)).toHaveLength(2);
  expect(screen.queryByText(site)).toBeNull(); // nothing to prepare there without an offer
  expect(screen.queryByTestId("coach-offers")).toBeNull();
  const french = () => { for (const fr of ["Voir les offres Coach", "Suivi en pause", "Ouvrir l’espace coach sur le site", "Séances à proposer, codes et programmes se préparent sur un grand écran.", "Nouvelles séances, codes et programmes se préparent sur un grand écran."]) expect(screen.queryByText(fr)).toBeNull(); };
  french(); view.unmount();
  // With an offer, the way to the website is there, in the same language.
  const without = snapshot; snapshot = { ...without, plan: { plan: "coach", seats: 5 }, capacity: 5 } as never;
  try { show(<CoachScreen />); expect(await screen.findByText(site, undefined, slow)).toBeTruthy(); french(); } finally { snapshot = without; }
});

test("the coach space on iOS has no Coach offers button; Android keeps it", async () => {
  const view = show(<CoachScreen />);
  expect(await screen.findByTestId("coach-paused-note", undefined, slow)).toBeTruthy();
  expect(screen.queryByTestId("coach-offers")).toBeNull();
  expect(screen.queryByText("Voir les offres Coach")).toBeNull();
  view.unmount();
  Platform.OS = "android";
  show(<CoachScreen />);
  expect(await screen.findByTestId("coach-offers", undefined, slow)).toBeTruthy();
  expect(screen.getByText("Voir les offres Coach")).toBeTruthy();
});
