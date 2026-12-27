/* E3 — the offers page of an iPhone build that sells through the App Store (EXPO_PUBLIC_TITAN_IOS_BILLING=1). */
import { act, fireEvent, render, screen, within, waitFor } from "@testing-library/react-native";
import { Linking, Platform } from "react-native";
import { Alert } from "../src/components/Dialog";
import { setLocaleForTests } from "../src/i18n";
import { timing } from "../src/ui/modalTurn";

process.env.EXPO_PUBLIC_TITAN_IOS_BILLING = "1";
const OWNER = "00000000-0000-4000-8000-0000000000a1";
const mockProfile = { data: { is_elite: false, is_suspended: false } as { is_elite: boolean; is_suspended?: boolean } | undefined };
const mockPlan: { own: boolean; viaCoach: boolean; coach?: boolean; offer?: string } = { own: true, viaCoach: false };
let mockDiscovery = false;
jest.mock("../src/data/auth", () => ({ useOwner: () => "00000000-0000-4000-8000-0000000000a1", useAuth: () => ({ isDiscovery: mockDiscovery }) }));
const mockDrapeaux: Record<string, boolean> = {};
jest.mock("../src/data/flags", () => ({ useServerFlag: (k: string) => mockDrapeaux[k] === true, useServerFlags: () => (k: string) => mockDrapeaux[k] === true }));
jest.mock("../src/data/hooks", () => ({ keys: { profile: (o: string) => ["profile", o] }, useProfile: () => mockProfile, useLogs: () => ({ active: [] }), useAtelier: () => ({ data: undefined }) }));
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
beforeEach(() => { Platform.OS = "ios"; mockProfile.data = { is_elite: false, is_suspended: false }; Object.assign(mockPlan, { own: true, viaCoach: false, coach: undefined, offer: undefined }); });
afterEach(() => { setLocaleForTests("fr"); global.fetch = realFetch; });
afterAll(() => apple._setAppleIapForTests(null));

test("an iPhone build that sells is flagged, and shows what Apple requires next to a subscription", async () => {
  expect(apple.IOS_BILLING_BUILD).toBe(true);
  fake();
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  show();
  // Name, price and billed period of each offer, as the App Store formats them; a product Apple does not return says so.
  expect(await screen.findByText("4,99 € / mois")).toBeTruthy();
  fireEvent.press(screen.getByTestId("plus-coachs"));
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
  expect(screen.getByText("TITAN+ est actif")).toBeTruthy();
  expect(screen.queryByTestId("subscribe-titan_plus")).toBeNull();
  expect(screen.queryByTestId("manage-subscription")).toBeNull();
  expect(allText()).not.toMatch(/google|play store|android|paddle/i);
  // F3: how to leave is said here too, without a store button that would open the wrong one, and without naming another store.
  expect(screen.queryByTestId("plus-resilier")).toBeNull();
  fireEvent.press(screen.getByTestId("plus-stop"));
  expect(await screen.findByTestId("plus-arret")).toBeTruthy();
  expect(screen.queryByTestId("manage-subscription")).toBeNull();
  expect(screen.queryByTestId("plus-arret-remboursement")).toBeNull();
  expect(allText()).not.toMatch(/google|play store|android|paddle/i);
});

test("the subscription of this Apple account can be managed and changed; one made for another TITAN account is explained", async () => {
  mockProfile.data = { is_elite: true, is_suspended: false };
  fake({}, [{ productId: "titan01", purchaseToken: "jws", purchaseState: "purchased", appAccountToken: OWNER }]);
  const first = show();
  // N10: « Résilier » opens the subscriptions of this iPhone; F3: the sheet that explains leads there too.
  expect(await screen.findByTestId("plus-resilier")).toBeTruthy();
  fireEvent.press(await screen.findByTestId("plus-stop"));
  expect((await screen.findByTestId("manage-subscription")).props.accessibilityLabel).toBeTruthy();
  expect(allText()).not.toMatch(/google|play store|android|paddle/i);
  fireEvent.press(screen.getByTestId("plus-coachs"));
  fireEvent.press(screen.getByTestId("change-coach"));
  expect(await screen.findByTestId("plus-changement")).toBeTruthy();
  expect(screen.getByTestId("change-quand")).toHaveTextContent(/App Store confirme le montant/);
  expect(allText()).not.toMatch(/google|play store|android|paddle/i);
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
  const fetchProducts = jest.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: "titan01", displayPrice: "5 €" }]).mockResolvedValue(["titan01", "titan02", "titan03"].map((id) => ({ id, displayPrice: "5 €" })));
  fake({ fetchProducts });
  show();
  expect(await screen.findByText(/^Impossible de charger les offres/)).toBeTruthy();
  fireEvent.press(screen.getByTestId("retry-store"));
  expect(await screen.findByTestId("subscribe-titan_plus")).toBeTruthy();
  expect(screen.queryByTestId("retry-store")).toBeNull();
  expect(screen.queryByTestId("retry-titan01")).toBeNull();
  fireEvent.press(screen.getByTestId("plus-coachs"));
  expect(screen.getByTestId("price-coach_pro").props.children).toBe("Pas encore proposé");
  expect(fetchProducts).toHaveBeenCalledTimes(2);
  // Read again from the sheet, which stays open: it says that it loads, then shows the offer Apple returns this time.
  fireEvent.press(screen.getByTestId("retry-titan03"));
  expect(screen.getByTestId("price-coach_pro").props.children).toBe("Chargement…");
  expect(await screen.findByTestId("subscribe-coach_pro")).toBeTruthy();
  expect(fetchProducts).toHaveBeenCalledTimes(3);
});

test("an App Store that never answers ends the wait: the reason and a retry, no purchase button", async () => {
  jest.useFakeTimers();
  try {
    fake({ initConnection: () => new Promise<boolean>(() => {}) });
    show();
    expect(screen.queryByTestId("retry-store")).toBeNull();
    await act(async () => { await jest.advanceTimersByTimeAsync(20_000); });
    expect(screen.getByTestId("plus-note").props.children).toBe("L’App Store n’est pas joignable pour le moment.");
    expect(screen.getByTestId("retry-store")).toBeTruthy();
    expect(screen.queryByTestId("subscribe-titan_plus")).toBeNull();
    // Nothing was read: the page does not claim that the offer is not sold.
    expect(screen.queryByText("Pas encore proposé")).toBeNull();
  } finally { jest.useRealTimers(); }
});

test("a discovery account is told to save itself first, never to try the store again", async () => {
  fake({ fetchProducts: async () => [] });
  mockDiscovery = true;
  try {
    show();
    expect(await screen.findByTestId("price-titan_plus")).toBeTruthy();
    expect(screen.getByTestId("plus-ios-discovery")).toBeTruthy();
    expect(screen.queryByTestId("retry-store")).toBeNull();
    expect(screen.queryByTestId("retry-titan01")).toBeNull();
  } finally { mockDiscovery = false; }
});

/** The coach offers are in a sheet, which closes before the App Store opens its own. */
const tap = async (plan: string) => {
  if (plan !== "titan_plus") fireEvent.press(await screen.findByTestId("plus-coachs"));
  fireEvent.press(await screen.findByTestId("subscribe-" + plan));
};
const three = async () => ["titan01", "titan02", "titan03"].map((id) => ({ id, displayPrice: "5 €" }));

test.each(["titan_plus", "coach", "coach_pro"])("%s shows a failed checkout where it was tapped and in a dialog, and lets the user retry", async (plan) => {
  const store = fake({ fetchProducts: three });
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const check = jest.fn().mockResolvedValueOnce({ status: 503 }).mockResolvedValueOnce({ status: 204 });
  global.fetch = check;
  show();
  await tap(plan);
  // TITAN+: right under its own button. A coach offer: on the page, once its sheet is closed.
  const place = () => (plan === "titan_plus" ? within(screen.getByTestId("plan-titan_plus")) : screen);
  expect((await place().findByTestId("plus-note")).props.children).toMatch(/indisponible/);
  expect(screen.getAllByTestId("plus-note")).toHaveLength(1);
  if (plan !== "titan_plus") expect(screen.queryByTestId("plan-" + plan)).toBeNull();
  await waitFor(() => expect(alert).toHaveBeenCalledWith(expect.any(String), expect.stringMatching(/indisponible/)));
  expect(alert).toHaveBeenCalledTimes(1);
  alert.mockRestore();
  expect(store.requests).toHaveLength(0);
  await waitFor(() => expect(screen.getByTestId("subscribe-titan_plus").props.accessibilityState.disabled).toBe(false));
  await tap(plan);
  await waitFor(() => expect(store.requests).toHaveLength(1));
  await act(async () => { store.updated.at(-1)!({ productId: ({ titan_plus: "titan01", coach: "titan02", coach_pro: "titan03" } as Record<string, string>)[plan]!, purchaseState: "pending" }); });
  expect((await place().findByTestId("plus-note")).props.children).toMatch(/attente/);
});

test("the dialog of a refused coach offer waits until its sheet has left: iOS shows one modal at a time", async () => {
  fake({ fetchProducts: three });
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  global.fetch = jest.fn().mockResolvedValue({ status: 503 });
  show();
  await screen.findByTestId("subscribe-titan_plus");
  timing.closingMs = 300;
  try {
    await tap("coach");
    expect((await screen.findByTestId("plus-note")).props.children).toMatch(/indisponible/);
    expect(alert).not.toHaveBeenCalled();
    await waitFor(() => expect(alert).toHaveBeenCalledTimes(1));
  } finally { timing.closingMs = 0; alert.mockRestore(); }
});

test("a purchase closed by the user says so and leaves the button ready", async () => {
  const errored: ((e: { code?: string }) => void)[] = [];
  const store = fake({ purchaseErrorListener: (l: (e: { code?: string }) => void) => (errored.push(l), { remove: () => undefined }) });
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  global.fetch = jest.fn().mockResolvedValue({ status: 204 });
  show();
  await tap("titan_plus");
  await waitFor(() => expect(store.requests).toHaveLength(1));
  await act(async () => { errored.at(-1)!({ code: "user-cancelled" }); });
  expect((await screen.findByTestId("plus-note")).props.children).toBe("Achat annulé. Tu peux réessayer.");
  expect(alert).not.toHaveBeenCalled();
  expect(screen.getByTestId("subscribe-titan_plus").props.accessibilityState.disabled).toBe(false);
  alert.mockRestore();
});

test("a confirmed purchase stays announced when the App Store cannot be read again right after it", async () => {
  let reads = 0;
  const store = fake({ getAvailablePurchases: async () => { if (++reads > 1) throw new Error("store gone"); return []; } });
  global.fetch = (async (_url: string, init?: RequestInit) => (init?.method === "GET"
    ? { ok: true, status: 204, json: async () => null }
    : { ok: true, status: 200, json: async () => ({ active: true, status: "active", ends_at: null, acknowledged: true, product_id: "titan01", access_kind: "verified_purchase" }) })) as unknown as typeof fetch;
  show();
  await tap("titan_plus");
  await waitFor(() => expect(store.requests).toHaveLength(1));
  await act(async () => { store.updated.at(-1)!({ productId: "titan01", purchaseToken: "jws.signed.transaction", purchaseState: "purchased", appAccountToken: OWNER }); });
  await waitFor(() => expect(reads).toBe(2));
  expect((await screen.findByTestId("plus-note")).props.children).toBe("Ton offre TITAN+ est active.");
  expect(screen.getByTestId("retry-store")).toBeTruthy();
});

test.each([["Gratuit", null], ["TITAN+", "titan01"], ["Coach", "titan02"], ["Coach Ultra", "titan03"]] as const)("N10: on iPhone with %s, the offer is named, TITAN+ is not pushed to a coach, and no other store is", async (offre, produit) => {
  mockProfile.data = { is_elite: !!produit, is_suspended: false };
  if (produit === "titan02" || produit === "titan03") Object.assign(mockPlan, { coach: true, offer: produit === "titan02" ? "coach" : "coach_pro" });
  fake({ fetchProducts: three }, produit ? [{ productId: produit, purchaseToken: "jws", purchaseState: "purchased", appAccountToken: OWNER }] : []);
  render(<SafeAreaProvider initialMetrics={metrics}><TitanPlusScreen navigation={{ navigate: jest.fn() } as never} /></SafeAreaProvider>);
  await screen.findByTestId("plus-coachs"); await act(async () => {});
  if (!produit) { expect(await screen.findByTestId("subscribe-titan_plus")).toBeTruthy(); expect(screen.queryByText(/est actif|Changer d’offre/)).toBeNull(); return; }
  expect(await screen.findByText(`${offre} est actif`)).toBeTruthy();
  expect(await screen.findByTestId("plus-stats")).toBeTruthy(); expect(screen.getByTestId("plus-resilier")).toBeTruthy();
  expect(allText()).not.toMatch(/Passer à TITAN\+/);
  expect(!!screen.queryByText("Changer d’offre")).toBe(offre !== "TITAN+");
  fireEvent.press(screen.getByTestId("plus-coachs"));
  expect(!!screen.queryByTestId("change-titan_plus")).toBe(offre !== "TITAN+");
  expect(allText()).not.toMatch(/google|play store|android/i);
});
