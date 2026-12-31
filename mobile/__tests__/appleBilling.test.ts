/* E3 — App Store purchases on iPhone: StoreKit sells, the server decides. A fake StoreKit and a fake server; no native code, no network. */
import { plusPrice } from "../src/lib/plusPrice";
import { setLocaleForTests } from "../src/i18n";
import {
  appleCheckoutInFlight, appleMessageFor, applePriceLabel, buyApple, checkAppleCheckout, IOS_PLANS, loadAppleOffers, loadCurrentAppleProduct, recoverApplePurchases,
  restoreApple, verifyAppleOnServer, type AppleIap, type AppleOffer, type AppleProduct, type ApplePurchase,
} from "../src/lib/appleBilling";
import { BillingError, PLANS } from "../src/lib/playBilling";

const OWNER = "00000000-0000-4000-8000-0000000000a1";
type Listener<T> = (v: T) => void;
function fakeStore(over: Partial<AppleIap> = {}, products: AppleProduct[] = IOS_PLANS.map((p) => ({ id: p.id, displayPrice: `${p.id} €`, subscriptionPeriodUnitIOS: "month", subscriptionPeriodNumberIOS: "1" }))) {
  const updated: Listener<ApplePurchase>[] = [];
  const errored: Listener<{ code?: string; message?: string }>[] = [];
  const finished: ApplePurchase[] = [];
  const requests: unknown[] = [];
  let markRequested!: () => void;
  const requested = new Promise<void>((resolve) => { markRequested = resolve; });
  let available: ApplePurchase[] = [];
  const lib: AppleIap = {
    initConnection: async () => true,
    fetchProducts: async () => products,
    requestPurchase: async (a) => { requests.push(a); markRequested(); },
    getAvailablePurchases: async () => available,
    finishTransaction: async ({ purchase }) => void finished.push(purchase),
    purchaseUpdatedListener: (l) => (updated.push(l), { remove: () => void updated.splice(updated.indexOf(l), 1) }),
    purchaseErrorListener: (l) => (errored.push(l), { remove: () => void errored.splice(errored.indexOf(l), 1) }),
    deepLinkToSubscriptions: async () => undefined,
    ...over,
  };
  return { lib, updated, errored, finished, requests, requested, setAvailable: (p: ApplePurchase[]) => (available = p) };
}
const token = async () => "user-access-token";
const active = { active: true, status: "active", ends_at: "2027-01-08T00:00:00.000Z", acknowledged: true };
const ready = async () => {};
const offer: AppleOffer = { id: "titan01", plan: "titan_plus", name: "TITAN+", price: "4,99 € / mois" };
const bought = (over: Partial<ApplePurchase> = {}): ApplePurchase => ({ productId: "titan01", purchaseToken: "jws.signed.transaction", purchaseState: "purchased", appAccountToken: OWNER, ...over });
const response = (status: number, body?: unknown) => ({ ok: status >= 200 && status < 300, status, json: async () => body }) as unknown as Response;

afterEach(() => setLocaleForTests("fr"));

test("the App Store products are the owner's ids; by default the same as Google Play, so the server mapping needs no new row", () => {
  expect(IOS_PLANS.map((p) => [p.id, p.plan])).toEqual(PLANS.map((p) => [p.id, p.plan]));
});

test("offers come from the App Store with its own price and period; a product Apple does not return is absent; nothing is invented", async () => {
  const { lib } = fakeStore({}, [
    { id: "titan01", displayPrice: "4,99 €", subscriptionPeriodUnitIOS: "month", subscriptionPeriodNumberIOS: "1" },
    { id: "titan03", displayPrice: "39,99 €", subscriptionPeriodUnitIOS: "month", subscriptionPeriodNumberIOS: "3" },
    { id: "unknown", displayPrice: "1 €" },
  ]);
  expect(await loadAppleOffers(lib)).toEqual([
    { id: "titan01", plan: "titan_plus", name: "TITAN+", price: "4,99 € / mois" },
    { id: "titan03", plan: "coach_pro", name: "Coach Ultra", price: "39,99 € / 3 mois" },
  ]);
  expect(plusPrice.get()).toMatch(/\d/); // our own ad says the same price
  await expect(loadAppleOffers({ ...lib, initConnection: async () => false })).rejects.toMatchObject({ code: "STORE_UNAVAILABLE" });
});

test("a free trial or an introductory price is never displayed as the price of the subscription, in the three languages", () => {
  const base: AppleProduct = { id: "titan01", displayPrice: "4,99 €", subscriptionPeriodUnitIOS: "month", subscriptionPeriodNumberIOS: "1" };
  const trial: AppleProduct = { ...base, introductoryPricePaymentModeIOS: "free-trial", introductoryPriceNumberOfPeriodsIOS: "1", introductoryPriceSubscriptionPeriodIOS: "week" };
  const intro: AppleProduct = { ...base, introductoryPricePaymentModeIOS: "pay-as-you-go", introductoryPriceIOS: "0,99 €", introductoryPriceNumberOfPeriodsIOS: "3", introductoryPriceSubscriptionPeriodIOS: "month" };
  expect(applePriceLabel(base)).toBe("4,99 € / mois");
  expect(applePriceLabel(trial)).toBe("Essai gratuit de 1 semaine, puis 4,99 € / mois");
  expect(applePriceLabel(intro)).toBe("0,99 € pendant 3 mois, puis 4,99 € / mois");
  expect(applePriceLabel({ id: "x", displayPrice: "4,99 €" })).toBe("4,99 €");
  setLocaleForTests("en");
  expect(applePriceLabel(trial)).toBe("Free trial for 1 week, then 4,99 € / month");
  setLocaleForTests("de");
  expect(applePriceLabel(trial)).toBe("1 Woche kostenlos testen, danach 4,99 € / Monat");
});

test("the server is asked before the payment sheet opens; another store's plan or a closed checkout opens nothing", async () => {
  const calls: string[] = [];
  const fetcher = (status: number) => (async (url: string, init?: RequestInit) => { calls.push(`${init?.method} ${url}`); return response(status); }) as unknown as typeof fetch;
  await expect(checkAppleCheckout("titan01", "access", fetcher(204))).resolves.toBeUndefined();
  expect(calls[0]).toBe("GET https://titan-app.fr/functions/apple-billing?product_id=titan01");
  await expect(checkAppleCheckout("titan01", "access", fetcher(409))).rejects.toMatchObject({ code: "OTHER_STORE" });
  await expect(checkAppleCheckout("titan01", "access", fetcher(401))).rejects.toMatchObject({ code: "AUTH" });
  await expect(checkAppleCheckout("titan01", "access", fetcher(503))).rejects.toMatchObject({ code: "CHECKOUT_UNAVAILABLE" });
  await expect(checkAppleCheckout("titan01", "access", (async () => { throw new Error("offline"); }) as unknown as typeof fetch)).rejects.toMatchObject({ code: "CHECKOUT_UNAVAILABLE" });

  const store = fakeStore();
  const refused = await buyApple(offer, OWNER, token, { store: store.lib, check: async () => { throw new BillingError("OTHER_STORE"); } });
  expect(refused).toMatchObject({ kind: "error", error: { code: "OTHER_STORE" } });
  expect(store.requests).toHaveLength(0);
  expect(await buyApple(offer, OWNER, async () => null, { store: store.lib, check: ready })).toMatchObject({ kind: "error", error: { code: "AUTH" } });
  expect(store.requests).toHaveLength(0);
});

test("a purchase carries the TITAN account, is verified by the server, and is finished only once the access is recorded", async () => {
  const store = fakeStore();
  const verify = jest.fn(async () => active);
  const pending = buyApple(offer, OWNER, token, { store: store.lib, verify, check: ready });
  expect(appleCheckoutInFlight()).toBe(true);
  await store.requested;
  expect(store.requests).toEqual([{ request: { apple: { sku: "titan01", appAccountToken: OWNER, andDangerouslyFinishTransactionAutomatically: false } }, type: "subs" }]);
  store.updated[0]!(bought({ productId: "titan02" })); // another product's event is not this checkout's
  store.updated[0]!(bought());
  expect(await pending).toEqual({ kind: "active", verdict: active });
  expect(verify).toHaveBeenCalledTimes(1);
  expect(verify).toHaveBeenCalledWith("jws.signed.transaction", "titan01", "user-access-token");
  expect(store.finished).toHaveLength(1);
  expect(store.updated).toHaveLength(0);
  expect(store.errored).toHaveLength(0);
  expect(appleCheckoutInFlight()).toBe(false);
});

test("a transaction the server did not record is never finished in StoreKit, so Apple delivers it again", async () => {
  // E3 review: a transaction the server RECORDED (even expired) is finished: StoreKit keeps listing current subscriptions anyway, and an
  // unfinished transaction would be delivered again at every launch. Only an unrecorded one stays unfinished.
  for (const verify of [async () => ({ ...active, active: false, status: "expired", acknowledged: false }), async () => { throw new BillingError("VERIFICATION_UNAVAILABLE"); }]) {
    const store = fakeStore();
    const pending = buyApple(offer, OWNER, token, { store: store.lib, verify, check: ready });
    await store.requested;
    store.updated[0]!(bought());
    const outcome = await pending;
    expect(outcome.kind === "active" ? outcome.verdict.active : outcome.kind).not.toBe(true);
    expect(store.finished).toHaveLength(0);
  }
});

test("cancelled, deferred (Ask to Buy), unavailable store and unsigned transactions each end the checkout honestly", async () => {
  const end = async (act: (s: ReturnType<typeof fakeStore>) => void) => {
    const store = fakeStore();
    const pending = buyApple(offer, OWNER, token, { store: store.lib, verify: async () => active, check: ready });
    await store.requested;
    act(store);
    return { outcome: await pending, store };
  };
  expect((await end((s) => s.errored[0]!({ code: "user-cancelled" }))).outcome).toEqual({ kind: "cancelled" });
  expect((await end((s) => s.errored[0]!({ code: "deferred-payment" }))).outcome).toEqual({ kind: "pending" });
  expect((await end((s) => s.updated[0]!(bought({ purchaseState: "pending" })))).outcome).toEqual({ kind: "pending" });
  expect((await end((s) => s.errored[0]!({ code: "iap-not-available" }))).outcome).toMatchObject({ kind: "error", error: { code: "STORE_UNAVAILABLE" } });
  const unsigned = await end((s) => s.updated[0]!(bought({ purchaseToken: null })));
  expect(unsigned.outcome).toMatchObject({ kind: "error", error: { code: "REFUSED" } });
  expect(unsigned.store.finished).toHaveLength(0);
  const signedOut = fakeStore();
  let calls = 0;
  const pending = buyApple(offer, OWNER, async () => (++calls <= 2 ? "access" : null), { store: signedOut.lib, verify: async () => active, check: ready });
  await signedOut.requested;
  signedOut.updated[0]!(bought());
  expect(await pending).toMatchObject({ kind: "error", error: { code: "AUTH" } });
});

test("the server's answers map to precise reasons", async () => {
  const fetcher = (status: number, body?: unknown) => (async () => response(status, body)) as unknown as typeof fetch;
  await expect(verifyAppleOnServer("jws", "titan01", "a", fetcher(200, active))).resolves.toEqual(active);
  await expect(verifyAppleOnServer("jws", "titan01", "a", fetcher(200, { active: "yes" }))).rejects.toMatchObject({ code: "VERIFICATION_UNAVAILABLE" });
  await expect(verifyAppleOnServer("jws", "titan01", "a", fetcher(503))).rejects.toMatchObject({ code: "VERIFICATION_UNAVAILABLE" });
  await expect(verifyAppleOnServer("jws", "titan01", "a", fetcher(401))).rejects.toMatchObject({ code: "AUTH" });
  await expect(verifyAppleOnServer("jws", "titan01", "a", fetcher(409, { error: "purchase_not_bound" }))).rejects.toMatchObject({ code: "NOT_BOUND" });
  await expect(verifyAppleOnServer("jws", "titan01", "a", fetcher(409, { error: "purchase_bound_to_other_account" }))).rejects.toMatchObject({ code: "NOT_BOUND" });
  await expect(verifyAppleOnServer("jws", "titan01", "a", fetcher(409, { error: "purchase_already_used" }))).rejects.toMatchObject({ code: "ALREADY_USED" });
  await expect(verifyAppleOnServer("jws", "titan01", "a", fetcher(422, { error: "purchase_not_found" }))).rejects.toMatchObject({ code: "NOT_FOUND" });
  await expect(verifyAppleOnServer("jws", "titan01", "a", fetcher(422, { error: "test_purchase_refused" }))).rejects.toMatchObject({ code: "TEST_PURCHASE" });
  await expect(verifyAppleOnServer("jws", "titan01", "a", fetcher(422, { error: "purchase_not_verified" }))).rejects.toMatchObject({ code: "REFUSED" });
  await expect(verifyAppleOnServer("jws", "titan01", "a", (async () => { throw new Error("offline"); }) as unknown as typeof fetch)).rejects.toMatchObject({ code: "NETWORK" });
  const seen: { url: string; body: string }[] = [];
  await verifyAppleOnServer("jws.value", "titan02", "access", (async (url: string, init?: RequestInit) => { seen.push({ url, body: String(init?.body) }); return response(200, active); }) as unknown as typeof fetch);
  expect(seen).toEqual([{ url: "https://titan-app.fr/functions/apple-billing", body: JSON.stringify({ signed_transaction: "jws.value", product_id: "titan02" }) }]);
});

test("the subscription of this Apple account is a hint; one made for another TITAN account is named as such", async () => {
  const store = fakeStore();
  expect(await loadCurrentAppleProduct(OWNER, store.lib)).toBeNull();
  store.setAvailable([bought({ productId: "other-app-product" }), bought({ productId: "titan02" })]);
  expect(await loadCurrentAppleProduct(OWNER, store.lib)).toBe("titan02");
  store.setAvailable([bought({ appAccountToken: OWNER.toUpperCase() })]);
  expect(await loadCurrentAppleProduct(OWNER, store.lib)).toBe("titan01");
  store.setAvailable([bought({ revocationDateIOS: Date.now() }), bought({ productId: "titan02", isUpgradedIOS: true })]);
  expect(await loadCurrentAppleProduct(OWNER, store.lib)).toBeNull();
  store.setAvailable([bought({ appAccountToken: "00000000-0000-4000-8000-0000000000b2" })]);
  await expect(loadCurrentAppleProduct(OWNER, store.lib)).rejects.toMatchObject({ code: "OTHER_ACCOUNT" });
  await expect(loadCurrentAppleProduct(OWNER, { ...store.lib, getAvailablePurchases: async () => { throw new Error("x"); } })).rejects.toMatchObject({ code: "STORE_UNAVAILABLE" });
});

test("restore sends every current TITAN subscription to the server and reports what could be attached", async () => {
  const store = fakeStore();
  store.setAvailable([bought(), bought({ productId: "titan02", purchaseToken: "jws.other" }), bought({ productId: "not-titan" }), bought({ purchaseToken: null })]);
  const verify = jest.fn(async (jws: string) => { if (jws === "jws.other") throw new BillingError("NOT_BOUND"); return active; });
  expect(await restoreApple(token, store.lib, verify)).toEqual({ checked: 2, active: 1, failed: 1, test: 0 });
  expect(store.finished.map((p) => p.productId)).toEqual(["titan01"]);
  expect(appleCheckoutInFlight()).toBe(false);
  await expect(restoreApple(token, store.lib, async () => { throw new BillingError("NETWORK"); })).rejects.toMatchObject({ code: "NETWORK" });
  await expect(restoreApple(async () => null, store.lib, verify)).rejects.toMatchObject({ code: "AUTH" });
  await expect(restoreApple(token, { ...store.lib, initConnection: async () => false }, verify)).rejects.toMatchObject({ code: "STORE_UNAVAILABLE" });
  expect(await restoreApple(token, store.lib, async () => { throw new BillingError("TEST_PURCHASE"); })).toEqual({ checked: 2, active: 0, failed: 2, test: 2 });
});

test("the silent recovery only touches this account's unsettled purchases, never throws and never runs for an account that has its access", async () => {
  const store = fakeStore();
  store.setAvailable([bought(), bought({ productId: "titan02", appAccountToken: "00000000-0000-4000-8000-0000000000b2", purchaseToken: "jws.b" }), bought({ purchaseState: "pending", purchaseToken: "jws.p" })]);
  const verify = jest.fn(async () => active);
  expect(await recoverApplePurchases(OWNER, token, { hasAccess: false, store: store.lib, verify })).toBe(1);
  expect(verify).toHaveBeenCalledTimes(1);
  expect(verify).toHaveBeenCalledWith("jws.signed.transaction", "titan01", "user-access-token");
  expect(store.finished).toHaveLength(1);
  verify.mockClear();
  expect(await recoverApplePurchases(OWNER, token, { hasAccess: true, store: store.lib, verify })).toBe(0);
  expect(verify).not.toHaveBeenCalled();
  expect(await recoverApplePurchases(OWNER, token, { store: { ...store.lib, getAvailablePurchases: async () => { throw new Error("x"); } }, verify })).toBe(0);
  expect(await recoverApplePurchases(OWNER, token, { store: store.lib, verify: async () => { throw new BillingError("NETWORK"); } })).toBe(0);
  expect(await recoverApplePurchases(OWNER, async () => null, { store: store.lib, verify })).toBe(0);
});

test("no iPhone message names another store, and each code has its own sentence in the three languages", () => {
  const codes = ["CHECKOUT_UNAVAILABLE", "VERIFICATION_UNAVAILABLE", "STORE_UNAVAILABLE", "OTHER_ACCOUNT", "OTHER_STORE", "AUTH", "ALREADY_USED", "NOT_BOUND", "NOT_FOUND", "NETWORK", "REFUSED", "TEST_PURCHASE"] as const;
  for (const locale of ["fr", "en", "de"] as const) {
    setLocaleForTests(locale);
    const sentences = [...codes.map((c) => appleMessageFor(new BillingError(c))), appleMessageFor(new Error("x"))];
    expect(new Set(sentences).size).toBe(sentences.length);
    for (const s of sentences) expect(s).not.toMatch(/google|play store|android|paddle|titan-app\.fr/i);
  }
});

describe("E3 review: store answers that used to be lost", () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const apple = require("../src/lib/appleBilling") as typeof import("../src/lib/appleBilling");
  /* eslint-enable @typescript-eslint/no-require-imports */
  test("a network failure, an item the store does not sell and a subscription already owned each get their own reason", () => {
    const code = (c: string) => { const o = apple.purchaseFailure({ code: c }); return o.kind === "error" ? (o.error as { code?: string }).code : o.kind; };
    expect(code("network-error")).toBe("NETWORK");
    expect(code("service-timeout")).toBe("NETWORK");
    expect(code("item-unavailable")).toBe("STORE_UNAVAILABLE");
    expect(code("already-owned")).toBe("ALREADY_OWNED");
    expect(code("user-cancelled")).toBe("cancelled");
    expect(code("deferred-payment")).toBe("pending");
    expect(apple.appleMessageFor(new (require("../src/lib/playBilling").BillingError)("ALREADY_OWNED"))).toMatch(/Restaurer mes achats/); // eslint-disable-line @typescript-eslint/no-require-imports
  });

  test("the purchase payload returned by the store is enough when no event arrives; a recorded but inactive transaction is finished", async () => {
    const finished: string[] = [];
    const store = {
      initConnection: async () => true,
      fetchProducts: async () => [],
      getAvailablePurchases: async () => [],
      finishTransaction: async ({ purchase }: { purchase: { id?: string } }) => { finished.push(purchase.id ?? ""); },
      purchaseUpdatedListener: () => ({ remove() {} }),
      purchaseErrorListener: () => ({ remove() {} }),
      deepLinkToSubscriptions: async () => undefined,
      requestPurchase: async () => ({ id: "t1", productId: "titan01", purchaseToken: "jws", purchaseState: "purchased" }),
    };
    const verify = jest.fn(async () => ({ active: false, status: "expired", ends_at: null, acknowledged: true }));
    const out = await apple.buyApple({ id: "titan01", plan: "titan_plus", name: "TITAN+", price: "" }, "11111111-1111-1111-1111-111111111111", async () => "token",
      { store: store as never, verify: verify as never, check: async () => undefined });
    expect(verify).toHaveBeenCalledTimes(1);
    expect(out).toMatchObject({ kind: "active", verdict: { active: false } });
    expect(finished).toEqual(["t1"]);
  });
});

test("no StoreKit event or result releases both listeners and allows retry without granting access", async () => {
  jest.useFakeTimers();
  try {
    const store = fakeStore();
    const verify = jest.fn(async () => active);
    const first = buyApple(offer, OWNER, token, { store: store.lib, check: ready, verify });
    await store.requested;
    const late = store.updated[0]!;
    jest.advanceTimersByTime(90_000);
    expect(await first).toMatchObject({ kind: "error", error: { code: "VERIFICATION_UNAVAILABLE" } });
    expect(store.updated).toHaveLength(0);
    expect(store.errored).toHaveLength(0);
    expect(appleCheckoutInFlight()).toBe(false);
    late(bought());
    expect(verify).not.toHaveBeenCalled();
    store.lib.requestPurchase = async () => bought();
    expect(await buyApple(offer, OWNER, token, { store: store.lib, check: ready, verify })).toMatchObject({ kind: "active" });
    expect(verify).toHaveBeenCalledTimes(1);
  } finally { jest.useRealTimers(); }
});

test("a stuck initialization times out, a failed native dispatch removes listeners", async () => {
  jest.useFakeTimers();
  try {
    const store = fakeStore({ initConnection: () => new Promise<boolean>(() => {}) });
    const read = loadAppleOffers(store.lib);
    jest.advanceTimersByTime(20_000);
    await expect(read).rejects.toMatchObject({ code: "STORE_UNAVAILABLE" });
    store.lib.requestPurchase = () => { throw new Error("unavailable"); };
    expect(await buyApple(offer, OWNER, token, { store: store.lib, check: ready })).toMatchObject({ kind: "error" });
    expect(store.updated).toHaveLength(0);
    expect(store.errored).toHaveLength(0);
  } finally { jest.useRealTimers(); }
});

test("manual restore syncs with Apple before reading entitlements, automatic recovery never prompts", async () => {
  const calls: string[] = [];
  const store = fakeStore({
    restorePurchases: async () => { calls.push("sync"); },
    getAvailablePurchases: async () => { calls.push("read"); return [bought()]; },
  });
  const verify = async () => active;
  expect(await restoreApple(token, store.lib, verify)).toMatchObject({ active: 1 });
  await recoverApplePurchases(OWNER, token, { store: store.lib, verify });
  expect(calls).toEqual(["sync", "read", "read"]);
});

test("expo-iap empty subscription result allows a late event, otherwise reports an unconfirmed purchase", async () => {
  jest.useFakeTimers();
  try {
    for (const withEvent of [true, false]) {
      const store = fakeStore({ requestPurchase: async () => [] });
      const result = buyApple(offer, OWNER, token, { store: store.lib, check: ready, verify: async () => active });
      await jest.advanceTimersByTimeAsync(500);
      if (withEvent) store.errored[0]!({ code: "user-cancelled" });
      await jest.advanceTimersByTimeAsync(3_000);
      expect(await result).toMatchObject(withEvent ? { kind: "cancelled" } : { kind: "error", error: { code: "VERIFICATION_UNAVAILABLE" } });
      expect(store.updated).toHaveLength(0);
    }
  } finally { jest.useRealTimers(); }
});
