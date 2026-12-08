/* C2 — the community domain in English and German: the Community screen and the coach space are read in the app language, with no
   French sentence left; on iOS the coach space has no button towards the website's Coach offers (App Store rule 3.1.1, anomaly P1-2),
   Android keeps it. */
import { render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Platform, Share } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DialogHost, resetDialogs } from "../src/components/Dialog";
import { ToastProvider } from "../src/components/Toast";
import { setLocaleForTests } from "../src/i18n";

jest.setTimeout(20000);
const slow = { timeout: 5000 };
const mockSocial = jest.fn();
const mockRpc = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock("../src/data/hooks", () => ({
  ...jest.requireActual("../src/data/hooks"),
  keys: { ...jest.requireActual("../src/data/hooks").keys, social: (o: string) => ["social", o], profile: (o: string) => ["profile", o] },
  useSocial: () => ({ data: mockSocial(), refetch: jest.fn() }),
  useSavePrefs: () => ({ mutateAsync: jest.fn() }),
}));
jest.mock("../src/screens/community/CoachPrograms", () => ({ CoachPrograms: () => null }));
jest.mock("../src/screens/community/CoachCycles", () => ({ CoachCycles: () => null }));
jest.mock("../src/screens/community/CoachProposals", () => ({ CoachProposals: () => null }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { CommunityScreen } = require("../src/screens/community/CommunityScreen");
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

const FRENCH = ["Ajouter ou inviter un ami", "Amis", "Défis", "Guilde", "Règles de la communauté", "Rubrique de la communauté", "Partager mon code", "Envoyer la demande"];

test.each([
  ["en", ["Add or invite a friend", "Challenges", "Guild"], "Community section"],
  ["de", ["Freund hinzufügen oder einladen", "Challenges", "Gilde"], "Community-Bereich"],
] as const)("the Community screen in %s", async (locale, texts, tabsLabel) => {
  setLocaleForTests(locale);
  show(<CommunityScreen route={{ params: undefined }} />);
  expect(await screen.findByText(texts[0], undefined, slow)).toBeTruthy();
  for (const x of texts.slice(1)) expect(screen.getAllByText(x).length).toBeGreaterThan(0);
  expect(screen.getByLabelText(tabsLabel)).toBeTruthy();
  for (const fr of FRENCH) expect(screen.queryByText(fr)).toBeNull();
});

test("the Community screen keeps its French", async () => {
  show(<CommunityScreen route={{ params: undefined }} />);
  expect(await screen.findByText("Ajouter ou inviter un ami", undefined, slow)).toBeTruthy();
  expect(screen.getByLabelText("Rubrique de la communauté")).toBeTruthy();
});

test.each([
  ["en", "2 follow-ups paused. Without an active Coach plan, you have 3 places; follow-ups beyond that are paused. Nothing is deleted: they resume on their own as soon as a place frees up or the plan returns.", "2 / 3 places · 2 paused", "Stopping a follow-up also frees a place.", "I coach"],
  ["de", "2 Begleitungen pausiert. Ohne aktives Coach-Angebot hast du 3 Plätze; Begleitungen darüber hinaus sind pausiert. Nichts wird gelöscht: Sie laufen von selbst weiter, sobald ein Platz frei wird oder das Angebot zurückkommt.", "2 / 3 Plätze · 2 pausiert", "Eine Begleitung zu beenden macht auch einen Platz frei.", "Ich begleite"],
] as const)("the coach space in %s, on iOS without the Coach offers button", async (locale, note, places, frees, eyebrow) => {
  setLocaleForTests(locale);
  show(<CoachScreen />);
  expect((await screen.findByTestId("coach-paused-note", undefined, slow)).props.children).toBe(note);
  expect(screen.getByTestId("coach-places").props.children).toBe(places);
  expect(screen.getByText(frees)).toBeTruthy();
  expect(screen.getByText(eyebrow)).toBeTruthy();
  expect(screen.queryByTestId("coach-offers")).toBeNull();
  for (const fr of ["Voir les offres Coach", "Sportifs", "J’accompagne", "Arrêter un suivi libère aussi une place."]) expect(screen.queryByText(fr)).toBeNull();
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
