/* C2 — the settings domain in English and German: account deletion, help, TITAN+ on iPhone (no price, no purchase, no store) and the
   steps screen on iPhone (no source: an honest sentence, no number). Jest renders as iOS by default (jest-expo). */
import { render, screen, waitFor } from "@testing-library/react-native";
import { Platform } from "react-native";
import { setLocaleForTests, t, type Locale } from "../src/i18n";

const mockProfile = { data: { is_elite: false } as { is_elite: boolean } | undefined };
const mockSteps: { value: Record<string, unknown> } = { value: {} };
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }) }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", signOut: jest.fn() }) }));
jest.mock("../src/data/hooks", () => ({ keys: { profile: (o: string) => ["profile", o] }, useProfile: () => mockProfile, useAtelier: () => ({ data: undefined }) }));
jest.mock("../src/data/api", () => ({ fetchProfile: async () => mockProfile.data ?? null, fetchMyPlan: async () => ({ titanPlus: false, own: false, viaCoach: false }), assertOwner: async () => ({}), deleteOwnAccount: jest.fn() }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ items: [{ id: "q1" }, { id: "q2" }] }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true }));
jest.mock("../src/data/steps", () => ({ useSteps: () => mockSteps.value }));
jest.mock("@tanstack/react-query", () => ({ ...jest.requireActual("@tanstack/react-query"), useQueryClient: () => ({ invalidateQueries: jest.fn() }) }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { DeleteAccountScreen } = require("../src/screens/settings/DeleteAccountScreen");
const { HelpScreen } = require("../src/screens/settings/HelpScreen");
const { TitanPlusScreen } = require("../src/screens/settings/TitanPlusScreen");
const { StepsScreen } = require("../src/screens/steps/StepsScreen");
const { BILLING_BUILD } = require("../src/lib/playBilling");
const { summarize } = require("../src/lib/steps");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const show = (el: React.ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}><ToastProvider>{el}</ToastProvider></SafeAreaProvider>);
const nav = { navigation: { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn() }, route: { key: "k", name: "x", params: {} } };
const today = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
/** iPhone without any step source: no sensor module, Health Connect absent, nothing received. */
const iosNoSteps = () => ({
  view: summarize([], today, null), source: null, goal: null, setGoal: jest.fn(), refresh: jest.fn(), syncing: false, error: null, connected: false, loading: false, hasAny: false, failed: false,
  own: { supported: false, enabled: false, permission: "unknown", live: false, startedAt: null, partialFirstDay: false, estimatedToday: 0, enable: jest.fn(), disable: jest.fn(), clear: jest.fn() },
});
/** Words that must never stay in French on these screens once the language is English or German. */
const FRENCH = /Supprimer|Nous écrire|Chercher|Contacter|séance|Aucune formule|Pas de chiffre|Pas encore disponible|Santé Connect|Objectif/;
const allText = () => JSON.stringify(screen.toJSON());

const LANGS: { lang: Locale; text: Record<string, string> }[] = [
  { lang: "en", text: { deleteButton: "Delete my account", pending: "2 unsent sessions will also be erased from this phone.", word: "DELETE", help: "How is XP calculated?", write: "Write to us", plusNone: "No plan is active on your account.", plusActive: "Plan active on your account", stepsIos: "No pedometer on this iPhone" } },
  { lang: "de", text: { deleteButton: "Mein Konto löschen", pending: "2 nicht gesendete Einheiten werden auch von diesem Handy gelöscht.", word: "LÖSCHEN", help: "Wie werden XP berechnet?", write: "Schreib uns", plusNone: "Auf deinem Konto ist kein Abo aktiv.", plusActive: "Abo auf deinem Konto aktiv", stepsIos: "Kein Schrittzähler auf diesem iPhone" } },
];

beforeEach(() => { mockProfile.data = { is_elite: false }; mockSteps.value = iosNoSteps(); });
afterEach(() => setLocaleForTests("fr"));

test("the test runs as an iPhone build without the billing flag", () => {
  expect(Platform.OS).toBe("ios");
  expect(BILLING_BUILD).toBe(false);
});

describe.each(LANGS)("settings in $lang", ({ lang, text }) => {
  beforeEach(() => setLocaleForTests(lang));

  test("account deletion: the whole flow is translated, the confirmation word too", () => {
    show(<DeleteAccountScreen {...nav} />);
    // Le titre est celui de la barre, dans les mêmes mots que le bouton (TXT-02).
    expect(t("common.nav.deleteAccount")).toBe(text.deleteButton);
    expect(screen.getByText(text.pending)).toBeTruthy();
    expect(screen.getByText(new RegExp(text.word))).toBeTruthy();
    expect(screen.getByLabelText(text.deleteButton)).toBeTruthy();
    expect(screen.getByTestId("delete-subscription-warning")).toBeTruthy();
    expect(allText()).not.toMatch(FRENCH);
  });

  test("help: questions and contact are translated, the platform is not called Android on iPhone", () => {
    show(<HelpScreen {...nav} />);
    expect(screen.getByText(text.help)).toBeTruthy();
    expect(screen.getAllByText(text.write)).toHaveLength(1);
    expect(allText()).not.toMatch(FRENCH);
    expect(allText()).not.toMatch(/TITAN Android/);
  });

  test("TITAN+ on iPhone: a neutral account fact, no price, no purchase, no store", async () => {
    show(<TitanPlusScreen />);
    expect(await screen.findByText(text.plusNone)).toBeTruthy();
    const all = allText();
    expect(all).not.toMatch(/€|\$|£|Google Play|App Store|subscribe|abonnieren|kaufen|buy/i);
    expect(screen.queryByTestId("subscribe-titan_plus")).toBeNull();
    expect(screen.queryByTestId("restore-purchases")).toBeNull();
    expect(all).not.toMatch(FRENCH);
  });

  test("TITAN+ on iPhone with an active plan: only that fact", async () => {
    mockProfile.data = { is_elite: true };
    show(<TitanPlusScreen />);
    expect(await screen.findByText(text.plusActive)).toBeTruthy();
    expect(allText()).not.toMatch(/€|Google Play|free|kostenlos/i);
  });

  test("steps on iPhone without a source: an honest sentence, no number, no Health Connect or sensor button", async () => {
    show(<StepsScreen />);
    await waitFor(() => expect(screen.getByTestId("steps-ios")).toBeTruthy());
    expect(screen.getByText(text.stepsIos)).toBeTruthy();
    expect(screen.queryByTestId("steps-own-toggle")).toBeNull();
    expect(screen.queryByTestId("steps-refresh")).toBeNull();
    expect(screen.queryByText(/Health Connect/)).toBeNull();
    // No step count is shown anywhere: no digits next to « steps »/« Schritte », no ring, no week chart.
    expect(allText()).not.toMatch(/\d[\d,.\s]*\s(steps|Schritte)/);
    expect(allText()).not.toMatch(FRENCH);
  });
});
