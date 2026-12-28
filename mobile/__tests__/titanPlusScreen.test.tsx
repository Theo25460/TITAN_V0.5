/* The offers screen reads store prices and gates new purchases and replacements on the account and Play inventory. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type * as RN from "react-native";
import { StyleSheet } from "react-native";

process.env.EXPO_PUBLIC_TITAN_BILLING = "1";
const mockProfile = { data: { is_elite: false } as { is_elite: boolean } | undefined };
const mockFetchProfile = jest.fn(async () => mockProfile.data ?? null);
let mockSessionOwner = "owner-a";
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
const mockLogs: { active: unknown[]; isLoading?: boolean; coverage?: unknown } = { active: [] };
const mockDrapeaux: Record<string, boolean> = {};
jest.mock("../src/data/flags", () => ({ useServerFlag: (k: string) => mockDrapeaux[k] === true, useServerFlags: () => (k: string) => mockDrapeaux[k] === true }));
jest.mock("../src/data/hooks", () => ({ keys: { profile: (o: string) => ["profile", o] }, useProfile: () => mockProfile, useLogs: () => mockLogs, useAtelier: () => ({ data: mockAtelier.lu }) }));
const mockPlan: { own: boolean; viaCoach: boolean; coachName?: string; coach?: boolean; used?: number } = { own: true, viaCoach: false };
const mockAtelier: { lu?: { plus: object } } = {};
const mockFetchMyPlan = jest.fn(async () => ({ titanPlus: true, ...mockPlan }));
jest.mock("../src/data/api", () => ({ fetchProfile: () => mockFetchProfile(), fetchMyPlan: () => mockFetchMyPlan() }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { access_token: "t", user: { id: mockSessionOwner } } } }) } } }));
jest.mock("@tanstack/react-query", () => ({ ...jest.requireActual("@tanstack/react-query"), useQueryClient: () => ({ invalidateQueries: jest.fn() }) }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { TitanPlusScreen } = require("../src/screens/settings/TitanPlusScreen");
const billing = require("../src/lib/playBilling");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const go = jest.fn();
const show = () => render(<SafeAreaProvider initialMetrics={metrics}><TitanPlusScreen navigation={{ navigate: go }} /></SafeAreaProvider>);
/** Les offres pour les coachs tiennent dans une feuille, ouverte par le bouton du bas. */
const coachs = async () => fireEvent.press(await screen.findByTestId("plus-coachs"));
const texts = () => { const out: string[] = []; const walk = (n: unknown): void => { if (typeof n === "string") out.push(n); else if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === "object") walk((n as { children?: unknown }).children); }; walk(screen.toJSON()); return out.join(" ").replace(/\s/g, " "); };
/** Counted exactly like the site's ceiling (tests/e2e/_progres.mjs, « releve »): « l’année » is two words. */
const words = () => (texts().match(/[\p{L}\p{N}]+/gu) ?? []).length;
const fake = (products: { id: string; price: string }[], overrides = {}) =>
  billing._setIapForTests({
    initConnection: async () => true,
    endConnection: async () => undefined,
    fetchProducts: async () => products.map((p) => ({ id: p.id, displayPrice: p.price, subscriptionOffers: [{ offerTokenAndroid: `tok-${p.id}`, displayPrice: p.price }] })),
    requestPurchase: async () => undefined,
    getAvailablePurchases: async () => [],
    finishTransaction: async () => undefined,
    purchaseUpdatedListener: () => ({ remove: () => undefined }),
    purchaseErrorListener: () => ({ remove: () => undefined }),
    deepLinkToSubscriptions: async () => undefined,
    ...overrides,
  });
beforeEach(() => { mockProfile.data = { is_elite: false }; mockSessionOwner = "owner-a"; mockFetchProfile.mockClear(); Object.assign(mockPlan, { own: true, viaCoach: false, coachName: undefined, coach: undefined, offer: undefined, used: undefined }); Object.assign(mockLogs, { active: [], isLoading: false, coverage: undefined }); for (const k of Object.keys(mockDrapeaux)) delete mockDrapeaux[k]; mockAtelier.lu = undefined; });
afterAll(() => billing._setIapForTests(null));

test("ABO-01, 02, 03: one screen — two periods, the advantages, the store's own price, one button, fairness last", async () => {
  fake([{ id: "titan01", price: "4,99 € / mois" }, { id: "titan02", price: "19,99 € / mois" }]);
  show();
  expect(await screen.findByText("4,99 € / mois")).toBeTruthy();
  // N10: with too few sessions nothing is drawn and nothing is made up; a sentence says what will come here, and when.
  expect(screen.getByTestId("plus-exemple-rien")).toHaveTextContent("Ta comparaison apparaîtra ici : 4 semaines complètes face aux 4 d’avant. Il faut au moins 2 semaines avec une séance de chaque côté.");
  expect(plat(texts())).toMatch(/20 routines, 10 analyses enregistrées.*5 routines en gratuit/);
  expect(texts()).not.toMatch(/emprunter/);
  expect(screen.queryByTestId("plus-dessin")).toBeNull();
  // A build without ads never sells « no ads »: three advantages here, four in a build that shows ads.
  expect(screen.getAllByTestId(/^plus-avantage-/).map((x) => x.props.testID)).toEqual(["comparer", "bilans", "routines"].map((k) => `plus-avantage-${k}`));
  expect(texts()).not.toMatch(/publicit/i);
  // Fairness is said once, in one sentence.
  expect(screen.getByTestId("plus-fairplay").props.children).toBe("Aucun avantage dans l’aventure ni dans les défis.");
  expect(screen.getByRole("button", { name: "S’abonner" }).props.testID).toBe("subscribe-titan_plus");
  expect(screen.getByTestId("restore-purchases")).toBeTruthy();
  expect(screen.queryByText("Exemple")).toBeNull();
  // 80 with « Aucune publicité », which this build does not show.
  expect(`${words()} ${words() <= 78 ? "" : texts()}`).toMatch(/^\d+ $/);
  // The coach offers wait in a sheet: each price is what Google Play returned, a missing product says so, no price is invented.
  expect(screen.queryByText("19,99 € / mois")).toBeNull();
  await coachs();
  expect(screen.getByTestId("price-coach").props.children).toBe("19,99 € / mois");
  expect(screen.getByTestId("subscribe-coach")).toBeTruthy();
  expect(screen.getByTestId("price-coach_pro").props.children).toBe("Pas encore proposé");
  expect(screen.queryByTestId("subscribe-coach_pro")).toBeNull();
});

test("coach offers state the shared suite and the capacity, Coach and Coach Ultra differ only by capacity", async () => {
  fake([{ id: "titan02", price: "x" }, { id: "titan03", price: "y" }]);
  show();
  await coachs();
  expect(screen.getByText("x")).toBeTruthy();
  expect(screen.getByText("5 sportifs suivis bénéficient de TITAN+")).toBeTruthy();
  expect(screen.getByText("15 sportifs suivis bénéficient de TITAN+")).toBeTruthy();
  expect(screen.getByText(/tu paies la capacité, pas des fonctions/)).toBeTruthy();
});

test("from the coach space, the page opens on the coach offers, once; nothing opens while none can be bought", async () => {
  const depuis = () => render(<SafeAreaProvider initialMetrics={metrics}><TitanPlusScreen navigation={{ navigate: go }} route={{ params: { coachs: true } }} /></SafeAreaProvider>);
  fake([{ id: "titan01", price: "4,99 € / mois" }, { id: "titan02", price: "19,99 € / mois" }]);
  depuis();
  expect(await screen.findByTestId("subscribe-coach")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("Fermer"));
  await waitFor(() => expect(screen.queryByTestId("plan-coach")).toBeNull());
  await coachs();
  expect(screen.getByTestId("plan-coach")).toBeTruthy();
  screen.unmount();
  fake([{ id: "titan01", price: "4,99 € / mois" }]);
  depuis();
  expect(await screen.findByText("4,99 € / mois")).toBeTruthy();
  expect(screen.queryByTestId("plan-coach")).toBeNull();
});

test("an account that already has access sees no buy button, only one way out, which explains and then opens Google Play", async () => {
  mockProfile.data = { is_elite: true };
  const magasin = jest.fn(async () => undefined);
  fake([{ id: "titan01", price: "4,99 € / mois" }], { deepLinkToSubscriptions: magasin });
  show();
  expect(await screen.findByText("Résilier")).toBeTruthy();
  expect(screen.getByText("TITAN+ est actif")).toBeTruthy();
  expect(screen.queryByTestId("subscribe-titan_plus")).toBeNull();
  expect(screen.queryByText("4,99 € / mois")).toBeNull();
  fireEvent.press(screen.getByTestId("plus-stats"));
  // « Comparer mes périodes » opens the comparison itself (R12), no longer the tab from which it had to be looked for.
  expect(go).toHaveBeenLastCalledWith("Analyse", { kind: "comparison" });
  // N10: « Résilier » opens the subscriptions of the store at once, with nothing in between, as big as the button that subscribes.
  await act(async () => { fireEvent.press(screen.getByTestId("plus-resilier")); });
  expect(magasin).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId("plus-arret")).toBeNull();
  magasin.mockClear();
  // F3: what stops, what stays and the refund are on their own sheet, which leads to the store too.
  fireEvent.press(screen.getByTestId("plus-stop"));
  const porte = await screen.findByTestId("manage-subscription");
  expect(porte.props.accessibilityLabel).toBe("Ouvrir mes abonnements Google Play");
  await act(async () => { fireEvent.press(porte); });
  await waitFor(() => expect(magasin).toHaveBeenCalledTimes(1));
  expect(screen.queryByTestId("plus-arret")).toBeNull();
});

const plat = (s: unknown) => String(s).replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "");
const arret = async () => { show(); fireEvent.press(await screen.findByTestId("plus-stop")); await screen.findByTestId("plus-arret"); return { date: plat(screen.getByTestId("plus-arret-date").props.children), tout: plat(texts()) }; };
test("F3: leaving is explained on one sheet: until when, what stops, what stays, the store, the refund, and the terms", async () => {
  mockProfile.data = { is_elite: true };
  const open = jest.spyOn(require("react-native").Linking, "openURL").mockResolvedValue(true), dans = (n: number) => new Date(Date.now() + n * 864e5).toISOString();
  fake([{ id: "titan01", price: "x" }]);
  mockAtelier.lu = { plus: { active: true, status: "active", renews_at: dans(12), ends_at: null } };
  const un = await arret();
  expect(un.date).toMatch(/^Il reste actif jusqu’au .+, même si tu l’arrêtes aujourd’hui\.$/);
  expect(un.tout).toMatch(/Ce qui s’arrête.*Comparaisons.*Ce qui reste.*Ton journal.*Supprimer TITAN ou ton compte ne suffit pas\./);
  fireEvent.press(screen.getByTestId("plus-arret-remboursement"));
  expect(open).toHaveBeenLastCalledWith("https://support.google.com/googleplay/answer/2479637?hl=fr");
  fireEvent.press(screen.getByTestId("plus-arret-conditions"));
  expect(open).toHaveBeenLastCalledWith(expect.stringContaining("/legal_cgu"));
  screen.unmount();
  // TITAN+ gives no place to follow athletes: only a Coach offer pauses follows by ending.
  expect(un.tout).not.toMatch(/sportifs/);
  mockPlan.coach = true;
  show(); await act(async () => {});
  fireEvent.press(await screen.findByTestId("plus-stop")); await screen.findByTestId("plus-arret");
  expect(plat(texts())).toMatch(/Ce qui s’arrête.*Suivre des sportifs : tes suivis passent en pause.*Ce qui reste/);
  mockPlan.coach = undefined;
  screen.unmount();
  // Already cancelled: the date it stops. Without a date, or with one that is over, no day is invented.
  mockAtelier.lu = { plus: { active: true, status: "canceled", renews_at: null, ends_at: dans(5) } };
  expect((await arret()).date).toMatch(/^Il s’arrête le .+\. Tu n’as rien à faire\.$/);
  screen.unmount();
  for (const plus of [{ active: true, renews_at: dans(-3) }, { active: true }]) {
    mockAtelier.lu = { plus };
    expect((await arret()).date).toBe("Il reste actif jusqu’à la fin de la période payée.");
    screen.unmount();
  }
  open.mockRestore();
});

test("F3: TITAN+ given by a coach: nothing to cancel nor to refund; the screen names the coach and leads to them", async () => {
  mockProfile.data = { is_elite: true };
  Object.assign(mockPlan, { own: false, viaCoach: true, coachName: "Hélène Marchetti" });
  fake([{ id: "titan01", price: "x" }]);
  show();
  const coach = await screen.findByTestId("plus-coach");
  expect(plat(texts())).toMatch(/Hélène Marchetti te l’offre\. Tu ne paies rien\. Il s’arrête avec son offre ou votre suivi\./);
  expect(screen.queryByTestId("plus-stop")).toBeNull();
  expect(screen.queryByTestId("manage-subscription")).toBeNull();
  expect(screen.queryByTestId("plus-arret-remboursement")).toBeNull();
  expect(screen.queryByTestId("plus-resilier")).toBeNull();
  await act(async () => { fireEvent.press(coach); });
  await waitFor(() => expect(go).toHaveBeenLastCalledWith("MyCoach"));
});

test("R12: with TITAN+ each advantage of the card opens in the app; without it the card is only read; none opens the website", async () => {
  const open = jest.spyOn(require("react-native").Linking, "openURL").mockResolvedValue(true);
  fake([{ id: "titan01", price: "x" }]);
  show();
  await screen.findByTestId("subscribe-titan_plus");
  for (const id of ["comparer", "bilans", "routines"]) expect(screen.getByTestId(`plus-avantage-${id}`).props.accessibilityRole).toBeUndefined();
  screen.unmount();
  mockProfile.data = { is_elite: true };
  show();
  await screen.findByTestId("plus-stats");
  go.mockClear();
  for (const id of ["comparer", "bilans", "routines"]) fireEvent.press(screen.getByTestId(`plus-avantage-${id}`));
  expect(go.mock.calls).toEqual([["Analyse", { kind: "comparison" }], ["Analyse", { kind: "report" }], ["Routines"]]);
  expect(open).not.toHaveBeenCalled();
  open.mockRestore();
});

test("an athlete whose TITAN+ is only a coach seat can still buy an offer of their own, Coach included", async () => {
  mockProfile.data = { is_elite: true };
  Object.assign(mockPlan, { own: false, viaCoach: true });
  const requestPurchase = jest.fn().mockRejectedValue({ code: "user-cancelled" });
  fake([{ id: "titan01", price: "Plus offer" }, { id: "titan02", price: "Coach offer" }], { requestPurchase });
  mockFetchProfile.mockResolvedValueOnce({ is_elite: true });
  const fetcher = jest.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(null, { status: 204 }));
  try {
    show();
    expect(await screen.findByText("Ton TITAN+ est inclus par ton coach.")).toBeTruthy();
    expect(await screen.findByTestId("subscribe-titan_plus")).toBeTruthy();
    await coachs();
    await act(async () => { fireEvent.press(screen.getByTestId("subscribe-coach")); });
    expect(requestPurchase).toHaveBeenCalledTimes(1);
  } finally { fetcher.mockRestore(); }
});

test("an ended subscription whose summary is still marked TITAN+ does not block a new subscription", async () => {
  mockProfile.data = { is_elite: true };
  Object.assign(mockPlan, { own: false, viaCoach: false });
  fake([{ id: "titan01", price: "Plus offer" }]);
  show();
  expect(await screen.findByTestId("subscribe-titan_plus")).toBeTruthy();
  expect(screen.queryByText("Ton TITAN+ est inclus par ton coach.")).toBeNull();
});

test("an access of the account's own (offered or paid outside Play) still offers nothing to buy twice", async () => {
  mockProfile.data = { is_elite: true };
  fake([{ id: "titan01", price: "Plus offer" }, { id: "titan02", price: "Coach offer" }]);
  show();
  await coachs();
  expect(screen.getByText("Coach offer")).toBeTruthy();
  await act(async () => {});
  expect(screen.queryByTestId("subscribe-titan_plus")).toBeNull();
  expect(screen.queryByTestId("subscribe-coach")).toBeNull();
  expect(screen.getByText("TITAN+ est actif")).toBeTruthy();
});

test("a loading profile never exposes a new subscription action", async () => {
  mockProfile.data = undefined;
  fake([{ id: "titan01", price: "Plus offer" }]);
  show();
  await screen.findByText("Plus offer");
  expect(screen.queryByTestId("subscribe-titan_plus")).toBeNull();
});

test("a current Google Play subscriber can replace their plan instead of starting a second subscription", async () => {
  mockProfile.data = { is_elite: true };
  const current = { productId: "titan01", purchaseToken: "old-play-token-1234", purchaseState: "purchased", obfuscatedAccountIdAndroid: "owner-a" };
  const requestPurchase = jest.fn().mockRejectedValue({ code: "user-cancelled" });
  fake([{ id: "titan01", price: "Plus offer" }, { id: "titan02", price: "Coach offer" }], { getAvailablePurchases: async () => [current], requestPurchase });
  const fetcher = jest.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ active: true, acknowledged: true, status: "active", ends_at: null }), { status: 200 }));
  try {
    show();
    await coachs();
    const change = screen.getByRole("button", { name: "Passer à Coach" });
    expect(screen.queryByTestId("subscribe-titan_plus")).toBeNull();
    expect(screen.queryByTestId("subscribe-coach")).toBeNull();
    await act(async () => { fireEvent.press(change); });
    // N10: what changes is said before the store opens; nothing has been asked of it yet.
    expect(requestPurchase).not.toHaveBeenCalled();
    expect(fetcher).not.toHaveBeenCalled();
    fireEvent.press(await screen.findByTestId("change-continuer"));
    await waitFor(() => expect(requestPurchase).toHaveBeenCalled());
    expect(fetcher).toHaveBeenNthCalledWith(2, "https://titan-app.fr/functions/play-billing", expect.objectContaining({
      method: "POST", body: JSON.stringify({ purchase_token: "old-play-token-1234", product_id: "titan01" }),
    }));
    expect(requestPurchase).toHaveBeenCalledWith({ type: "subs", request: { google: {
      skus: ["titan02"], obfuscatedAccountId: "owner-a", subscriptionOffers: [{ sku: "titan02", offerToken: "tok-titan02" }],
      purchaseToken: "old-play-token-1234", subscriptionProductReplacementParams: { oldProductId: "titan01", replacementMode: "charge-full-price" },
    } } });
  } finally { fetcher.mockRestore(); }
});

test("a stale free profile cannot start a separate subscription when TITAN reports existing access", async () => {
  const requestPurchase = jest.fn().mockRejectedValue({ code: "user-cancelled" });
  fake([{ id: "titan01", price: "Plus offer" }], { requestPurchase });
  mockFetchProfile.mockResolvedValueOnce({ is_elite: true });
  const fetcher = jest.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(null, { status: 204 }));
  try {
    show();
    const subscribe = await screen.findByTestId("subscribe-titan_plus");
    await act(async () => { fireEvent.press(subscribe); });
    expect(requestPurchase).not.toHaveBeenCalled();
    expect(screen.getByTestId("plus-note")).toHaveTextContent(/Restaurer mes achats/);
  } finally { fetcher.mockRestore(); }
});

test("when Google Play is unreachable the screen stays honest: coming soon, nothing to buy", async () => {
  billing._setIapForTests({ initConnection: async () => false } as never);
  show();
  await act(async () => {});
  expect(await screen.findByText(/Google Play n’est pas joignable/)).toBeTruthy();
  expect(screen.queryByTestId("subscribe-titan_plus")).toBeNull();
  expect(screen.getAllByText("Bientôt disponible").length).toBeGreaterThan(0);
});

test("a price reads as a figure; the sentence that replaces it stays a sentence", async () => {
  fake([{ id: "titan02", price: "19,99 € / mois" }]);
  show();
  await coachs();
  const police = (id: string) => (StyleSheet.flatten(screen.getByTestId(id).props.style) as { fontFamily?: string; fontSize?: number });
  expect(police("price-titan_plus")).toEqual(police("price-coach_pro"));
  expect(police("price-coach").fontSize).toBeGreaterThan(police("price-coach_pro").fontSize!);
});

test("restore is available even while the store is still loading prices", async () => {
  fake([], { fetchProducts: () => new Promise(() => {}) });
  const result = jest.spyOn(billing, "restore").mockResolvedValueOnce({ checked: 1, active: 1, failed: 0 });
  try {
    show();
    fireEvent.press(screen.getByTestId("restore-purchases"));
    expect(await screen.findByText("Achats restaurés.")).toBeTruthy();
  } finally { result.mockRestore(); }
});

test("an account change cannot open checkout using the previous screen owner", async () => {
  fake([{ id: "titan01", price: "Store offer" }]);
  const fetcher = jest.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(null, { status: 503 }));
  try {
    show();
    await screen.findByText("Store offer");
    mockSessionOwner = "owner-b";
    fireEvent.press(screen.getByTestId("subscribe-titan_plus"));
    expect(await screen.findByText(/Reconnecte-toi/)).toBeTruthy();
    expect(fetcher).not.toHaveBeenCalled();
  } finally { fetcher.mockRestore(); }
});

test("two plans pressed before the screen can update still start only one checkout", async () => {
  fake([{ id: "titan01", price: "Plus offer" }, { id: "titan02", price: "Coach offer" }]);
  const purchase = jest.spyOn(billing, "buy").mockResolvedValue({ kind: "cancelled" });
  try {
    show();
    await screen.findByText("Plus offer");
    await coachs();
    const plus = screen.getByTestId("subscribe-titan_plus"), coach = screen.getByTestId("subscribe-coach");
    await act(async () => { fireEvent.press(plus); fireEvent.press(coach); });
    expect(purchase).toHaveBeenCalledTimes(1);
  } finally { purchase.mockRestore(); }
});


test("an access flag is not payment proof and a yearly offer is never relabelled monthly", async () => {
  mockProfile.data = { is_elite: true };
  fake([{ id: "titan01", price: "Store offer / year" }]);
  show();
  expect(await screen.findByText("Ton accès vient d’un abonnement, d’une offre ou d’un coach.")).toBeTruthy();
  expect(screen.queryByText(/mensuel|par mois/)).toBeNull();
  expect(screen.queryByTestId("subscribe-titan_plus")).toBeNull();
});

test("a yearly price is shown exactly as the store writes it", async () => {
  fake([{ id: "titan01", price: "Store offer / year" }]);
  show();
  expect(await screen.findByText("Store offer / year")).toBeTruthy();
  expect(screen.queryByText(/mensuel|par mois/)).toBeNull();
});

test.each([
  [{ active: false, acknowledged: false, status: "expired", ends_at: null }, /Aucun accès actif n’a été confirmé/],
  [{ active: true, acknowledged: true, status: "active", ends_at: null, access_kind: "test" }, /Accès de test actif/],
  [{ active: true, acknowledged: true, status: "active", ends_at: null, access_kind: "verified_purchase" }, /Un achat vérifié peut comporter un essai gratuit/],
])("purchase feedback follows the server verdict and provenance: %j", async (verdict, expected) => {
  fake([{ id: "titan01", price: "Store offer" }]);
  const result = jest.spyOn(billing, "buy").mockResolvedValueOnce({ kind: "active", verdict });
  try {
    show();
    await screen.findByText("Store offer");
    fireEvent.press(screen.getByTestId("subscribe-titan_plus"));
    expect(await screen.findByText(expected)).toBeTruthy();
    expect(screen.queryByText(/Merci ! Ton abonnement est actif/)).toBeNull();
  } finally { result.mockRestore(); }
});

/** Une course par semaine sur un an, le mercredi ; un peu plus longue sur les six derniers mois. */
const semaine = (n: number) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 2 - 7 * n); return d.toISOString(); };
const course = (n: number, minutes: number) => ({ id: `c${n}`, client_event_id: `c${n}`, date: semaine(n), sport: "running", val: 10, unit: "km", details: { duration: minutes } });
const unAn = () => Array.from({ length: 54 }, (_, k) => course(k + 1, k < 26 ? 60 : 30));

test("N10: the example is the person's own sessions, exact, and its button opens the same comparison", async () => {
  mockLogs.active = unAn();
  mockProfile.data = { is_elite: true };
  fake([{ id: "titan01", price: "x" }]);
  show();
  await screen.findByTestId("plus-stats");
  const plus = plat(texts());
  expect(plus).toMatch(/Tes séances : course à pied/);
  expect(screen.getByTestId("plus-avant")).toHaveTextContent(/26 semaines d’avant.*13\s*h.*26\s*séances/);
  expect(screen.getByTestId("plus-recentes")).toHaveTextContent(/26 dernières semaines.*26\s*h.*26\s*séances/);
  fireEvent.press(screen.getByTestId("plus-stats"));
  expect(go).toHaveBeenLastCalledWith("Analyse", { kind: "comparison", weeks: 26, sport: "running" });
});

test("F38: an example of four weeks says that comparing them is free", async () => {
  mockLogs.active = Array.from({ length: 8 }, (_, k) => course(k + 1, 60));
  mockProfile.data = { is_elite: false };
  fake([{ id: "titan01", price: "x" }]);
  show();
  await screen.findByTestId("plus-dessin");
  const dit = plat(texts());
  expect(dit).toContain("Comparer 4 semaines est gratuit.");
  expect(dit).toContain("Compare 12 ou 26 semaines");
  expect(dit).toContain("4 semaines en gratuit");
});

test("N10: while the journal is loading or stops too early, « not enough sessions » would be false: nothing is said", async () => {
  Object.assign(mockLogs, { active: [], isLoading: true });
  fake([{ id: "titan01", price: "x" }]);
  show();
  await screen.findByTestId("subscribe-titan_plus");
  expect(screen.queryByTestId("plus-exemple-rien")).toBeNull();
  screen.unmount();
  Object.assign(mockLogs, { active: unAn().slice(0, 3), isLoading: false, coverage: { complete: false, oldest: semaine(3) } });
  show();
  await screen.findByTestId("subscribe-titan_plus");
  expect(screen.queryByTestId("plus-exemple-rien")).toBeNull();
  expect(screen.queryByTestId("plus-dessin")).toBeNull();
});

test("N10: the lab is promised only while its flag is open", async () => {
  mockProfile.data = { is_elite: true };
  fake([{ id: "titan01", price: "x" }]);
  show();
  await screen.findByTestId("plus-stats");
  expect(plat(texts())).not.toMatch(/laboratoire/i);
  screen.unmount();
  mockDrapeaux["screens.laboratoire"] = true;
  show();
  fireEvent.press(await screen.findByTestId("plus-avantage-laboratoire"));
  expect(go).toHaveBeenLastCalledWith("Laboratoire");
});

test("N10: an account that has already cancelled is told until when, and is not asked to cancel again", async () => {
  mockProfile.data = { is_elite: true };
  mockAtelier.lu = { plus: { active: true, status: "canceled", renews_at: null, ends_at: new Date(Date.now() + 5 * 864e5).toISOString() } };
  fake([{ id: "titan01", price: "x" }]);
  show();
  await screen.findByTestId("plus-stop");
  expect(plat(texts())).toMatch(/Accès jusqu’au \d/);
  expect(screen.queryByTestId("plus-resilier")).toBeNull();
});

test("N10: before a change of plan, one sheet says what becomes of the athletes, when, and at what price; closing it changes nothing", async () => {
  mockProfile.data = { is_elite: true };
  Object.assign(mockPlan, { coach: true, used: 12 });
  const requestPurchase = jest.fn();
  fake([{ id: "titan01", price: "4,99 € / mois" }, { id: "titan02", price: "19,99 € / mois" }, { id: "titan03", price: "39,99 € / mois" }],
    { getAvailablePurchases: async () => [{ productId: "titan03", purchaseToken: "old-play-token-1234", purchaseState: "purchased", obfuscatedAccountIdAndroid: "owner-a" }], requestPurchase });
  const ouvrir = async (id: string) => { fireEvent.press(await screen.findByTestId(id)); await screen.findByTestId("plus-changement"); return plat(texts()); };
  show();
  await coachs();
  const vers5 = await ouvrir("change-coach");
  expect(screen.getByTestId("change-avant")).toHaveTextContent("15");
  expect(screen.getByTestId("change-apres")).toHaveTextContent("5");
  expect(screen.getByTestId("change-suivis")).toHaveTextContent(/^7 suivis passent en pause, les plus récents\..*Rien n’est supprimé\.$/);
  expect(screen.getByTestId("change-prix")).toHaveTextContent("19,99 € / mois");
  expect(screen.getByTestId("change-quand")).toHaveTextContent(/sans prélèvement aujourd’hui/);
  // The Coach Ultra tools of N9 are closed: the sheet does not say that they would be lost.
  expect(vers5).not.toMatch(/En moins|En plus/);
  screen.unmount();
  mockDrapeaux["screens.coach_series"] = true;
  show();
  await coachs();
  await ouvrir("change-coach");
  expect(screen.getByTestId("change-series")).toHaveTextContent(/^En moins/);
  expect(screen.queryByTestId("change-rapports")).toBeNull();
  screen.unmount();
  // An unknown number is not guessed; to TITAN+, every follow is paused.
  mockPlan.used = undefined;
  show();
  await coachs();
  await ouvrir("change-coach");
  expect(screen.getByTestId("change-suivis")).toHaveTextContent(/^Au-delà de 5,/);
  screen.unmount();
  mockPlan.used = 3;
  show();
  await coachs();
  await ouvrir("change-titan_plus");
  expect(screen.getByTestId("change-suivis")).toHaveTextContent(/^Tes suivis passent en pause\./);
  expect(requestPurchase).not.toHaveBeenCalled();
});

test.each([["Gratuit", null], ["TITAN+", "titan01"], ["Coach", "titan02"], ["Coach Ultra", "titan03"]] as const)("N10: with %s, the screen names the offer the person has and never pushes to pay for less", async (offre, produit) => {
  mockProfile.data = { is_elite: !!produit };
  if (produit === "titan02" || produit === "titan03") Object.assign(mockPlan, { coach: true, offer: produit === "titan02" ? "coach" : "coach_pro", used: 2 });
  fake([{ id: "titan01", price: "4,99 € / mois" }, { id: "titan02", price: "19,99 € / mois" }, { id: "titan03", price: "39,99 € / mois" }],
    { getAvailablePurchases: async () => (produit ? [{ productId: produit, purchaseToken: "old-play-token-1234", purchaseState: "purchased", obfuscatedAccountIdAndroid: "owner-a" }] : []) });
  show();
  await screen.findByTestId("plus-coachs"); await act(async () => {});
  if (!produit) { expect(screen.getByText("Prends du recul sur ton entraînement")).toBeTruthy(); expect(screen.getByTestId("subscribe-titan_plus")).toBeTruthy(); expect(screen.queryByText(/est actif|Changer d’offre/)).toBeNull(); return; }
  expect(screen.getByText(`${offre} est actif`)).toBeTruthy();
  expect(screen.getByTestId("plus-stats")).toBeTruthy(); expect(screen.getByTestId("plus-resilier")).toBeTruthy();
  // Neither the price of TITAN+ nor « Passer à TITAN+ » on the page itself.
  expect(plat(texts())).not.toMatch(/4,99|Passer à TITAN\+/);
  if (offre === "TITAN+") { expect(screen.queryByText("Changer d’offre")).toBeNull(); await coachs(); expect(screen.queryByTestId("change-titan_plus")).toBeNull(); expect(screen.getByTestId("change-coach")).toBeTruthy(); return; }
  expect(screen.getByTestId("plus-coachs")).toHaveTextContent("Changer d’offre");
  await coachs();
  expect(screen.getByTestId("change-titan_plus")).toBeTruthy();
  expect(screen.queryByTestId(produit === "titan02" ? "change-coach" : "change-coach_pro")).toBeNull();
});

test("N10: a Coach offer taken elsewhere is named too, and nothing is said to be changeable here", async () => {
  mockProfile.data = { is_elite: true };
  Object.assign(mockPlan, { coach: true, offer: "coach", used: 2 });
  fake([{ id: "titan01", price: "4,99 € / mois" }, { id: "titan02", price: "19,99 € / mois" }]);
  show();
  expect(await screen.findByText("Coach est actif")).toBeTruthy();
  expect(screen.queryByText("Changer d’offre")).toBeNull();
  expect(screen.queryByTestId(/^(change|subscribe)-/)).toBeNull();
});

test("deux noms côte à côte : au plus grand texte du téléphone, à 320 points, « dernières » reste d'un seul morceau", () => {
  const taille = jest.spyOn(jest.requireActual<typeof RN>("react-native"), "useWindowDimensions").mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 3.1 });
  fake([]);
  mockLogs.active = unAn();
  show();
  const borne = screen.getByText("26 dernières semaines").props.maxFontSizeMultiplier as number;
  expect(borne).toBeGreaterThan(1.3);
  expect(borne * 12 * 0.47 * "dernières".length).toBeLessThanOrEqual((320 - 2 * 20 - 6) / 2 + 0.1);
  taille.mockRestore();
});
