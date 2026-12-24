/* C2 — domain « session » in English and German: the free loop (form → receipt → items waiting to be sent) speaks the app
   language, with local number and duration formats, and no French sentence is left on these screens. French stays the reference
   (the screens' own tests keep their French expectations). */
import { act, render, screen } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as drafts from "../src/data/drafts";
import { setLocaleForTests, t } from "../src/i18n";

jest.setTimeout(60000);

const mockLog = { current: null as null | Record<string, unknown> };
const mockQueue = { items: [] as unknown[] };
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  usePreventRemove: jest.fn(),
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn() }),
}));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", isDiscovery: false }) }));
jest.mock("../src/data/hooks", () => ({
  useLogs: () => {
    const logs = mockLog.current ? [mockLog.current] : [];
    return { logs, active: logs, confirmed: logs };
  },
  useProfile: () => ({ data: { level: 1, xp: 0, username: null } }),
  usePrefs: () => ({ weeklyGoalSessions: 3, cadencePauses: [] }),
  useSocial: () => ({ data: undefined }),
  useAdventure: () => ({ data: { owner: "owner-a", selected_world: null, level: 1, xp: 0, campaigns: [] }, isFetchedAfterMount: true, isFetching: false, isError: false }),
  useAdventureAction: () => ({ mutateAsync: jest.fn(async () => ({})) }),
  useRecordSession: () => ({ mutate: jest.fn(), mutateAsync: jest.fn(async () => ({})), isPending: false }),
  syncNow: jest.fn(async () => undefined),
}));
jest.mock("../src/data/queue", () => ({
  useQueue: () => ({ owner: "owner-a", items: mockQueue.items, sending: false }),
  discard: jest.fn(),
  retryItem: jest.fn(),
}));
jest.mock("../src/data/receipts", () => ({
  useReceipt: () => (mockLog.current ? { log_id: "log-1", xp: 0, credits: 0, requested_xp: 0, level_after: 1, xp_after: 0, leveled_up: 0, reward_held: false } : undefined),
}));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), momentShare: jest.fn() }));
jest.mock("../src/ads/useSessionInterstitial", () => ({ useSessionInterstitial: () => async () => false }));
jest.mock("../src/lib/review", () => ({ maybeAskForReview: jest.fn(async () => false) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => true }));
jest.mock("../src/screens/community/EventsScreen", () => ({ useEvents: () => ({ data: undefined }) }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { SessionFormScreen } = require("../src/screens/session/SessionFormScreen");
const { SessionResultScreen } = require("../src/screens/session/SessionResultScreen");
const { PendingScreen } = require("../src/screens/session/PendingScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), dispatch: jest.fn() };
const wrap = (node: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SafeAreaProvider initialMetrics={metrics}>
        <ToastProvider>{node}</ToastProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
const allText = () => screen.getAllByText(/.*/, { includeHiddenElements: true }).map((n) => [].concat(n.props.children).join("")).join(" | ");
const noFrench = (sentences: string[]) => {
  const text = allText();
  for (const s of sentences) expect(text).not.toContain(s);
};

const today = () => new Date().toISOString();
const yoga = { id: "log-1", client_event_id: "event-1", sport: "yoga", date: today(), val: 95, unit: "min", xp: 0, syncStatus: "confirmed", details: { duration: 95, client_event_id: "event-1" } };
const run = { id: "log-1", client_event_id: "event-1", sport: "running", date: today(), val: 12.3, unit: "km", xp: 0, syncStatus: "confirmed", details: { duration: 62, client_event_id: "event-1" } };
const pendingRun = {
  key: "q-1",
  ownerId: "owner-a",
  status: "pending",
  queuedAt: today(),
  attempts: 0,
  payload: { sport: "running", category: "training", val: 12.3, unit: "km", date: today(), details: { duration: 62, client_event_id: "event-2" } },
};

beforeEach(async () => {
  mockLog.current = null;
  mockQueue.items = [];
  await AsyncStorage.clear();
  await drafts.loadDrafts("owner-a");
});
afterEach(async () => {
  await drafts.discardDraft("owner-a");
  setLocaleForTests("fr");
});

describe.each(["en", "de"] as const)("session domain in %s", (locale) => {
  beforeEach(() => setLocaleForTests(locale));

  test("the session form is in the app language", async () => {
    wrap(<SessionFormScreen navigation={nav} route={{ key: "k", name: "SessionForm", params: { sport: "running" } }} />);
    await act(async () => {});
    expect(screen.getAllByText(t("session.form.save")).length).toBeGreaterThan(0);
    expect(allText()).toContain(t("session.form.duration"));
    noFrench(["Enregistrer la séance", "Note (facultatif)", "Durée", "Date de la séance"]);
  });

  test("the result of a confirmed session (receipt) is in the app language, with local formats", async () => {
    mockLog.current = locale === "en" ? yoga : run;
    wrap(<SessionResultScreen navigation={nav} route={{ key: "r", name: "SessionResult", params: { eventId: "event-1" } }} />);
    await act(async () => {});
    const measure = screen.getByTestId("result-measure").props.accessibilityLabel as string;
    expect(measure).toBe(locale === "en" ? "Duration, 1 h 35 min" : "Distanz, 12,3 km");
    expect(screen.getByText(t("entry.result.done"))).toBeTruthy();
    expect(screen.getByText(t("entry.result.noXp"))).toBeTruthy();
    expect(screen.getByLabelText(t("entry.result.share"))).toBeTruthy();
    noFrench(["Terminer", "Sans XP", "Partager", "Durée", "Allure", "Ta plus longue", "Semaine tenue", "Dénivelé"]);
  });

  test("the items waiting to be sent are in the app language", async () => {
    mockQueue.items = [pendingRun, { ...pendingRun, key: "q-2", status: "error", reason: "VALUE_OUT_OF_RANGE", code: "VALUE_OUT_OF_RANGE", attempts: 2, lastAttemptAt: today() }];
    wrap(<PendingScreen />);
    await act(async () => {});
    expect(screen.getByText(t("session.pending.intro"))).toBeTruthy();
    expect(screen.getByText(t("session.pending.sendNow"))).toBeTruthy();
    expect(screen.getAllByText(t("session.pending.correct")).length).toBeGreaterThan(0);
    if (locale === "de") expect(allText()).toContain("12,3 km");
    noFrench(["Envoyer maintenant", "Corriger et renvoyer", "Ces séances sont enregistrées", "Supprimer", "en attente"]);
  });

  test("an empty outbox says so in the app language", async () => {
    wrap(<PendingScreen />);
    await act(async () => {});
    expect(screen.getByText(t("session.pending.emptyTitle"))).toBeTruthy();
    noFrench(["Rien n’est en attente", "Aucune séance"]);
  });
});
