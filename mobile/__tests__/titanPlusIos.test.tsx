/* E3 — the offers page of an iPhone build that sells through the App Store (EXPO_PUBLIC_TITAN_IOS_BILLING=1). */
import { act, fireEvent, render, screen, within, waitFor } from "@testing-library/react-native";
import { Alert, Linking, Platform } from "react-native";
import { setLocaleForTests } from "../src/i18n";

process.env.EXPO_PUBLIC_TITAN_IOS_BILLING = "1";
const OWNER = "00000000-0000-4000-8000-0000000000a1";
const mockProfile = { data: { is_elite: false, is_suspended: false } as { is_elite: boolean; is_suspended?: boolean } | undefined };
const mockPlan = { own: true, viaCoach: false };
let mockDiscovery = false;
jest.mock("../src/data/auth", () => ({ useOwner: () => "00000000-0000-4000-8000-0000000000a1", useAuth: () => ({ isDiscovery: mockDiscovery }) }));
jest.mock("../src/data/hooks", () => ({ keys: { profile: (o: string) => ["profile", o] }, useProfile: () => mockProfile }));
jest.mock("../src/data/api", () => ({ fetchProfile: async () => mockProfile.data ?? null, fetchMyPlan: async () => ({ titanPlus: true, ...mockPlan }) }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { access_token: "t", user: { id: "00000000-0000-4000-8000-0000000000a1" } } } }) } } }));
jest.mock("@tanstack/react-query", () => ({ ...jest.requireActual("@tanstack/react-query"), useQueryClient: () => ({ invalidateQueries: jest.fn() }) }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { TitanPlusScreen } = require("../src/screens/settings/TitanPlusScreen");
const apple = require("../src/lib/appleBilling");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 375, height: 667 }, insets: { top: 20, left: 0, right: 0, bottom: 0 } };
const show = () => render(<SafeAreaProvider initialMetrics={metrics}><TitanPlusScreen /></SafeAreaProvider>);
type Purchase = { productId: string; purchaseToken?: string; purchaseState?: string; appAccountToken?: string };
function fake(over: Record<string, unknown> = {}, available: Purchase[] = []) {
  const updated: ((p: Purchase) => void)[] = [];
  const requests: unknown[] = [];
  apple._setAppleIapForTests({
    initConnection: async () => true,
    fetchProducts: async () => [
      { id: "titan01", displayPrice: "4,99 €", subscriptionPeriodUnitIOS: "month", subscriptionPeriodNumberIOS: "1" },
      { id: "titan02", displayPrice: "19,99 €", subscriptionPeriodUnitIOS: "month", subscriptionPeriodNumberIOS: "1" },
    ],
    requestPurchase: async (a: unknown) => { requests.push(a); },
    getAvailablePurchases: async () => available,
    finishTransaction: async () => undefined,
    purchaseUpdatedListener: (l: (p: Purchase) => void) => (updated.push(l), { remove: () => undefined }),
    purchaseErrorListener: () => ({ remove: () => undefined }),
    deepLinkToSubscriptions: async () => undefined,
    ...over,
  });
  return { updated, requests };
}
const allText = () => JSON.stringify(screen.toJSON());
const realFetch = global.fetch;
beforeEach(() => { Platform.OS = "ios"; mockProfile.data = { is_elite: false, is_suspended: false }; Object.assign(mockPlan, { own: true, viaCoach: false }); });
afterEach(() => { setLocaleForTests("fr"); global.fetch = realFetch; });
afterAll(() => apple._setAppleIapForTests(null));

test("an iPhone build that sells is flagged, and shows what Apple requires next to a subscription", async () => {
  expect(apple.IOS_BILLING_BUILD).toBe(true);
  fake();
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  show();
  // Name, price and billed period of each offer, as the App Store formats them; a product Apple does not return says so.
  expect(await screen.findByText("4,99 € / mois")).toBeTruthy();
  expect(screen.getByTestId("price-coach").props.children).toBe("19,99 € / mois");
  expect(screen.getByTestId("price-coach_pro").props.children).toBe("Pas encore proposé");
  expect(screen.getByTestId("subscribe-titan_plus")).toBeTruthy();
  expect(screen.queryByTestId("subscribe-coach_pro")).toBeNull();
  // Renewal terms, restoration, and working links to the terms of use and the privacy policy.
  expect(screen.getByTestId("plus-ios-legal").props.children).toMatch(/se renouvelle automatiquement.*24 heures.*Réglages/);
  expect(screen.getByTestId("restore-purchases")).toBeTruthy();
  fireEvent.press(screen.getByTestId("plus-terms"));
  fireEvent.press(screen.getByTestId("plus-privacy"));
  expect(open.mock.calls.map((c) => c[0])).toEqual(["https://titan-app.fr/legal_cgu", "https://titan-app.fr/legal_privacy"]);
  // No other store, no other way to pay, and no "no ads" perk in a build without ads.
  expect(allText()).not.toMatch(/google|play store|android|paddle|publicit/i);
  open.mockRestore();
});

test("the page stays free of other stores in English and German", async () => {
  for (const locale of ["en", "de"] as const) {
    setLocaleForTests(locale);
    fake();
    const view = show();
    expect(await screen.findByText(locale === "en" ? "4,99 € / month" : "4,99 € / Monat")).toBeTruthy();
    expect(allText()).not.toMatch(/google|play store|android|paddle/i);
    view.unmount();
  }
});

test("subscribing asks the server first, opens Apple's sheet for this account and announces the access only once the server confirms it", async () => {
  const store = fake();
  const calls: string[] = [];
  global.fetch = (async (url: string, init?: RequestInit) => {
    calls.push(`${init?.method} ${url}`);
    if (init?.method === "GET") return { ok: true, status: 204, json: async () => null };
    return { ok: true, status: 200, json: async () => ({ active: true, status: "active", ends_at: null, acknowledged: true, product_id: "titan01", access_kind: "verified_purchase" }) };
  }) as unknown as typeof fetch;
  show();
  fireEvent.press(await screen.findByTestId("subscribe-titan_plus"));
  await act(async () => { for (let i = 0; i < 20 && store.requests.length === 0; i++) await Promise.resolve(); });
  expect(calls).toEqual(["GET https://titan-app.fr/functions/apple-billing?product_id=titan01"]);
  expect(store.requests).toEqual([{ request: { apple: { sku: "titan01", appAccountToken: OWNER, andDangerouslyFinishTransactionAutomatically: false } }, type: "subs" }]);
  expect(screen.queryByTestId("plus-note")).toBeNull();
  await act(async () => { store.updated.at(-1)!({ productId: "titan01", purchaseToken: "jws.signed.transaction", purchaseState: "purchased", appAccountToken: OWNER }); });
  expect((await screen.findByTestId("plus-note")).props.children).toBe("Ton offre TITAN+ est active.");
  expect(calls[1]).toBe("POST https://titan-app.fr/functions/apple-billing");
});

test("a plan taken out elsewhere works on iPhone, is said to be managed where it was bought, and nothing more is sold", async () => {
  mockProfile.data = { is_elite: true, is_suspended: false };
  fake();
  show();
  expect(await screen.findByTestId("plus-ios-elsewhere")).toBeTruthy();
  expect(screen.getByText("Formule active sur ton compte")).toBeTruthy();
  expect(screen.queryByTestId("subscribe-titan_plus")).toBeNull();
  expect(screen.queryByTestId("manage-subscription")).toBeNull();
  expect(allText()).not.toMatch(/google|play store|android|paddle/i);
});

test("the subscription of this Apple account can be managed and changed; one made for another TITAN account is explained", async () => {
  mockProfile.data = { is_elite: true, is_suspended: false };
  fake({}, [{ productId: "titan01", purchaseToken: "jws", purchaseState: "purchased", appAccountToken: OWNER }]);
  const first = show();
  expect(await screen.findByTestId("manage-subscription")).toBeTruthy();
  expect(screen.getByTestId("change-coach")).toBeTruthy();
  expect(screen.queryByTestId("subscribe-titan_plus")).toBeNull();
  expect(screen.queryByTestId("plus-ios-elsewhere")).toBeNull();
  first.unmount();
  mockProfile.data = { is_elite: false, is_suspended: false };
  fake({}, [{ productId: "titan01", purchaseToken: "jws", purchaseState: "purchased", appAccountToken: "00000000-0000-4000-8000-0000000000b2" }]);
  show();
  expect((await screen.findByTestId("plus-note")).props.children).toMatch(/autre compte TITAN/);
  expect(screen.queryByTestId("subscribe-titan_plus")).toBeNull();
});

test("E3 review: a discovery account sees why it cannot subscribe yet and where to save its account; no payment sheet is offered", async () => {
  fake();
  mockDiscovery = true;
  const go = jest.fn();
  try {
    render(<SafeAreaProvider initialMetrics={metrics}><TitanPlusScreen navigation={{ navigate: go }} /></SafeAreaProvider>);
    expect(await screen.findByText("4,99 € / mois")).toBeTruthy();
    expect(screen.getByTestId("plus-ios-discovery")).toBeTruthy();
    expect(screen.queryByTestId("subscribe-titan_plus")).toBeNull();
    fireEvent.press(screen.getByTestId("plus-ios-save-account"));
    expect(go).toHaveBeenCalledWith("SaveAccount");
  } finally {
    mockDiscovery = false;
  }
});

test("empty catalog can be reloaded and a partial catalog offers a retry without inventing a price", async () => {
  const fetchProducts = jest.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: "titan01", displayPrice: "5 €" }]);
  fake({ fetchProducts });
  show();
  fireEvent.press(await screen.findByTestId("retry-store"));
  expect(await screen.findByTestId("subscribe-titan_plus")).toBeTruthy();
  expect(screen.getByTestId("retry-titan03")).toBeTruthy();
  expect(fetchProducts).toHaveBeenCalledTimes(2);
});

test.each(["titan_plus", "coach", "coach_pro"])("%s shows a failed checkout in the tapped card and lets the user retry", async (plan) => {
  const store = fake({ fetchProducts: async () => ["titan01", "titan02", "titan03"].map((id) => ({ id, displayPrice: "5 €" })) });
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const check = jest.fn().mockResolvedValueOnce({ status: 503 }).mockResolvedValueOnce({ status: 204 });
  global.fetch = check;
  show();
  const id = "subscribe-" + plan;
  fireEvent.press(await screen.findByTestId(id));
  const card = within(screen.getByTestId("plan-" + plan));
  expect((await card.findByTestId("plus-note")).props.children).toMatch(/indisponible/);
  expect(alert).toHaveBeenCalledWith(expect.any(String), expect.stringMatching(/indisponible/));
  alert.mockRestore();
  expect(store.requests).toHaveLength(0);
  await waitFor(() => expect(screen.getByTestId(id).props.accessibilityState.disabled).toBe(false));
  fireEvent.press(screen.getByTestId(id));
  await waitFor(() => expect(store.requests).toHaveLength(1));
  await act(async () => { store.updated.at(-1)!({ productId: ({ titan_plus: "titan01", coach: "titan02", coach_pro: "titan03" } as Record<string, string>)[plan]!, purchaseState: "pending" }); });
  expect((await card.findByTestId("plus-note")).props.children).toMatch(/attente/);
});
