/* E3 (owner decision A1) — App Store purchases for TITAN+ and the Coach offers on iPhone. Same contract as Google Play
   (playBilling.ts): the store sells, the SERVER decides. This module only
   (1) reads the offers and their real prices from the App Store through StoreKit 2 (no price is written in the app),
   (2) opens Apple's payment sheet with the signed-in account id attached to the purchase (appAccountToken),
   (3) hands the transaction Apple signed to our server, which verifies Apple's signature, re-reads the subscription from Apple
       and grants the access (functions/apple-billing.mjs),
   (4) finishes the transaction in StoreKit only after the server has answered that the access is recorded.
   Off unless the iOS build sets EXPO_PUBLIC_TITAN_IOS_BILLING=1 AND the server has Apple billing switched on. Nothing here runs on
   Android. Product ids are the App Store Connect ids chosen by the owner; by default the same as Google Play, so the server's
   product → plan mapping needs no new row (docs/v2/e-final/e3/IOS_OWNER_HANDOFF.md). */
import { Platform } from "react-native";
import { t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { IS_E2E, SITE_URL } from "./config";
import { BILLING_TIMEOUT_MS, BillingError, PLANS, type Verdict } from "./playBilling";
import { plusPrice } from "./plusPrice";

export const IOS_BILLING_BUILD = Platform.OS === "ios" && process.env.EXPO_PUBLIC_TITAN_IOS_BILLING === "1";

const SKU = /^[A-Za-z0-9._-]{1,100}$/;
const sku = (value: string | undefined, fallback: string) => (value && SKU.test(value) ? value : fallback);
/** The three subscriptions on the App Store, in the same order and with the same server plan keys as Google Play. */
export const IOS_PLANS = [
  { ...PLANS[0], id: sku(process.env.EXPO_PUBLIC_TITAN_IOS_PLUS_SKU, PLANS[0].id) },
  { ...PLANS[1], id: sku(process.env.EXPO_PUBLIC_TITAN_IOS_COACH_SKU, PLANS[1].id) },
  { ...PLANS[2], id: sku(process.env.EXPO_PUBLIC_TITAN_IOS_COACH_ULTRA_SKU, PLANS[2].id) },
] as const;
const known = (productId: string) => IOS_PLANS.some((p) => p.id === productId);

/* The subset of expo-iap used on iOS; the real module is loaded lazily, tests inject a fake. `purchaseToken` is the transaction's JWS. */
export type ApplePurchase = {
  id?: string;
  productId: string;
  purchaseToken?: string | null;
  purchaseState?: string;
  appAccountToken?: string | null;
  expirationDateIOS?: number | null;
  revocationDateIOS?: number | null;
  isUpgradedIOS?: boolean | null;
};
export type AppleProduct = {
  id: string;
  displayPrice: string;
  subscriptionPeriodUnitIOS?: "day" | "week" | "month" | "year" | "empty" | null;
  subscriptionPeriodNumberIOS?: string | null;
  introductoryPricePaymentModeIOS?: "empty" | "free-trial" | "pay-as-you-go" | "pay-up-front" | null;
  introductoryPriceIOS?: string | null;
  introductoryPriceNumberOfPeriodsIOS?: string | null;
  introductoryPriceSubscriptionPeriodIOS?: "day" | "week" | "month" | "year" | "empty" | null;
};
export type AppleIap = {
  initConnection(): Promise<boolean>;
  fetchProducts(a: { skus: string[]; type: "subs" }): Promise<AppleProduct[] | null | undefined>;
  requestPurchase(a: { request: { apple: { sku: string; appAccountToken: string; andDangerouslyFinishTransactionAutomatically: false } }; type: "subs" }): Promise<unknown>; // the dispatched purchase payload
  restorePurchases?(): Promise<void>;
  getAvailablePurchases(options?: { onlyIncludeActiveItemsIOS?: boolean }): Promise<ApplePurchase[]>;
  finishTransaction(a: { purchase: ApplePurchase; isConsumable: boolean }): Promise<unknown>;
  purchaseUpdatedListener(l: (p: ApplePurchase) => void): { remove(): void };
  purchaseErrorListener(l: (e: { code?: string; message?: string }) => void): { remove(): void };
  deepLinkToSubscriptions(a?: Record<string, never>): Promise<unknown>;
};

let lib: AppleIap | null = null;
export function appleIap(): AppleIap {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return lib ?? (lib = require("expo-iap") as AppleIap);
}
export const _setAppleIapForTests = (l: AppleIap | null) => {
  lib = l;
};

export type AppleOffer = { id: string; plan: string; name: string; price: string };

const UNIT: Record<string, { one: MessageKey; many: MessageKey; single: MessageKey }> = {
  day: { one: "settings.ios.periodDay", many: "settings.ios.periodDays", single: "settings.ios.lengthDay" },
  week: { one: "settings.ios.periodWeek", many: "settings.ios.periodWeeks", single: "settings.ios.lengthWeek" },
  month: { one: "settings.ios.periodMonth", many: "settings.ios.periodMonths", single: "settings.ios.lengthMonth" },
  year: { one: "settings.ios.periodYear", many: "settings.ios.periodYears", single: "settings.ios.lengthYear" },
};
const count = (raw: string | null | undefined) => Math.max(1, Number.parseInt(raw ?? "", 10) || 1);
/** "mois" / "3 mois": the period a price is billed for. */
const period = (unit: string | null | undefined, n: number) => (unit && UNIT[unit] ? (n === 1 ? t(UNIT[unit].one) : t(UNIT[unit].many, { n })) : "");
/** "1 mois" / "3 mois": how long an introductory phase lasts. */
const length = (unit: string | null | undefined, n: number) => (unit && UNIT[unit] ? (n === 1 ? t(UNIT[unit].single) : t(UNIT[unit].many, { n })) : "");

/** What the card shows: Apple's own formatted amount with the billed period, and an introductory phase spelled out so a free trial is
    never displayed as the price of the subscription. Without period details, Apple's display price is kept as is. */
export function applePriceLabel(p: AppleProduct): string {
  const every = period(p.subscriptionPeriodUnitIOS, count(p.subscriptionPeriodNumberIOS));
  const recurring = every ? `${p.displayPrice} / ${every}` : p.displayPrice;
  const introLength = length(p.introductoryPriceSubscriptionPeriodIOS, count(p.introductoryPriceNumberOfPeriodsIOS));
  if (p.introductoryPricePaymentModeIOS === "free-trial" && introLength) return t("settings.ios.priceTrial", { length: introLength, price: recurring });
  if ((p.introductoryPricePaymentModeIOS === "pay-as-you-go" || p.introductoryPricePaymentModeIOS === "pay-up-front") && p.introductoryPriceIOS && introLength) {
    return t("settings.ios.priceIntro", { intro: p.introductoryPriceIOS, length: introLength, price: recurring });
  }
  return recurring;
}

// Bound individual reads, never race an entire checkout: a late readiness reply must not start a payment.
export async function appleRead<T>(read: Promise<T>, code: BillingError["code"] = "STORE_UNAVAILABLE", ms = BILLING_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([read, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new BillingError(code)), ms);
    })]);
  } finally { clearTimeout(timer); }
}

/** The offers the App Store actually returns for this storefront. A product Apple does not know is simply absent (nothing is guessed). */
export async function loadAppleOffers(l: AppleIap = appleIap()): Promise<AppleOffer[]> {
  if (!(await appleRead(l.initConnection()))) throw new BillingError("STORE_UNAVAILABLE");
  const products = (await appleRead(l.fetchProducts({ skus: IOS_PLANS.map((p) => p.id), type: "subs" }))) ?? [];
  const out: AppleOffer[] = [];
  for (const plan of IOS_PLANS) {
    const p = products.find((x) => x.id === plan.id);
    if (p && typeof p.displayPrice === "string" && p.displayPrice) out.push({ id: plan.id, plan: plan.plan, name: plan.name, price: applePriceLabel(p) });
  }
  plusPrice.read(out.find((o) => o.plan === "titan_plus")?.price);
  return out;
}

const sameAccount = (token: string | null | undefined, owner: string) => typeof token === "string" && token.toLowerCase() === owner.toLowerCase();
const usable = (p: ApplePurchase) => !!p.purchaseToken && known(p.productId) && !p.revocationDateIOS && !p.isUpgradedIOS;

/** The TITAN subscription this Apple account holds now, as a UI hint (the server stays the judge). Throws OTHER_ACCOUNT when the Apple
    account of this iPhone pays a TITAN subscription made for ANOTHER TITAN account: nothing here can attach or replace it. */
export async function loadCurrentAppleProduct(owner: string, l: AppleIap = appleIap()): Promise<string | null> {
  let purchases: ApplePurchase[];
  try {
    purchases = await appleRead(l.getAvailablePurchases({ onlyIncludeActiveItemsIOS: true }));
  } catch {
    throw new BillingError("STORE_UNAVAILABLE");
  }
  if (!Array.isArray(purchases)) throw new BillingError("STORE_UNAVAILABLE");
  const current = purchases.filter(usable);
  if (current.length === 0) return null;
  const mine = current.find((p) => sameAccount(p.appAccountToken, owner));
  if (!mine) throw new BillingError("OTHER_ACCOUNT");
  return mine.productId;
}

function appleEndpoint(): string | null {
  if (!IS_E2E) return `${SITE_URL}/functions/apple-billing`;
  // An isolated build must explicitly name its HTTPS preview and cannot fall through to the production site.
  try {
    const url = new URL(process.env.EXPO_PUBLIC_TITAN_E2E_BILLING_URL || "");
    if (url.protocol === "https:" && url.origin !== SITE_URL && !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash) {
      return `${url.origin}/functions/apple-billing`;
    }
  } catch { /* An invalid test endpoint disables billing for this build. */ }
  return null;
}

async function timed(fetcher: typeof fetch, url: string, init: RequestInit, ms = BILLING_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetcher(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** Asked BEFORE Apple's payment sheet opens: the server must be ready to verify, and the account must not already pay elsewhere. */
export async function checkAppleCheckout(productId: string, accessToken: string, fetcher: typeof fetch = fetch): Promise<void> {
  const endpoint = appleEndpoint();
  if (!endpoint) throw new BillingError("CHECKOUT_UNAVAILABLE");
  let res: Response;
  try {
    res = await timed(fetcher, `${endpoint}?product_id=${encodeURIComponent(productId)}`, { method: "GET", headers: { Authorization: `Bearer ${accessToken}` } });
  } catch {
    throw new BillingError("CHECKOUT_UNAVAILABLE");
  }
  if (res.status === 401) throw new BillingError("AUTH");
  if (res.status === 409) throw new BillingError("OTHER_STORE");
  if (res.status !== 204) throw new BillingError("CHECKOUT_UNAVAILABLE");
}

/** Asks our server to verify a transaction signed by Apple. The account is the one signed in on this iPhone. */
export async function verifyAppleOnServer(signedTransaction: string, productId: string, accessToken: string, fetcher: typeof fetch = fetch): Promise<Verdict & { product_id?: string }> {
  const endpoint = appleEndpoint();
  if (!endpoint) throw new BillingError("VERIFICATION_UNAVAILABLE");
  let res: Response;
  try {
    res = await timed(fetcher, endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ signed_transaction: signedTransaction, product_id: productId }),
    });
  } catch {
    throw new BillingError("NETWORK");
  }
  if (res.ok) {
    const verdict = (await res.json().catch(() => null)) as (Verdict & { product_id?: string }) | null;
    if (!verdict || typeof verdict.active !== "boolean" || typeof verdict.acknowledged !== "boolean"
      || typeof verdict.status !== "string" || (verdict.ends_at !== null && typeof verdict.ends_at !== "string")) {
      throw new BillingError("VERIFICATION_UNAVAILABLE");
    }
    return verdict;
  }
  if (res.status >= 500) throw new BillingError("VERIFICATION_UNAVAILABLE");
  if (res.status === 401) throw new BillingError("AUTH");
  const error = ((await res.json().catch(() => null)) as { error?: string } | null)?.error;
  if (res.status === 409) throw new BillingError(error === "purchase_not_bound" || error === "purchase_bound_to_other_account" ? "NOT_BOUND" : "ALREADY_USED");
  if (res.status === 422 && error === "purchase_not_found") throw new BillingError("NOT_FOUND");
  // Apple's Sandbox (TestFlight, sandbox testers) is refused by the public service unless the owner opened it.
  if (res.status === 422 && error === "test_purchase_refused") throw new BillingError("TEST_PURCHASE");
  throw new BillingError("REFUSED");
}

export type AppleOutcome =
  | { kind: "active"; verdict: Verdict & { product_id?: string } }
  | { kind: "pending" }
  | { kind: "cancelled" }
  | { kind: "error"; error: BillingError | Error };

/** expo-iap 6 error codes (ErrorCode in its types) mapped to what the screen can say. */
const STORE_DOWN = ["billing-unavailable", "feature-not-supported", "iap-not-available", "service-error", "item-unavailable", "sku-not-found", "query-product", "not-prepared", "init-connection"];
const NETWORK_DOWN = ["network-error", "service-timeout", "service-disconnected", "connection-closed", "remote-error", "interrupted"];
export function purchaseFailure(error?: { code?: string; message?: string }): AppleOutcome {
  const code = error?.code || "";
  if (code === "user-cancelled") return { kind: "cancelled" };
  // Ask to Buy or a bank confirmation: Apple delivers the transaction later; nothing is opened meanwhile.
  if (code === "deferred-payment" || code === "pending") return { kind: "pending" };
  if (STORE_DOWN.includes(code)) return { kind: "error", error: new BillingError("STORE_UNAVAILABLE") };
  // The payment may have gone through: « Restaurer mes achats » (or the next start) hands it to the server.
  if (NETWORK_DOWN.includes(code)) return { kind: "error", error: new BillingError("NETWORK") };
  // Already subscribed with this Apple account: the subscription exists, the server is told by « Restaurer mes achats ».
  if (code === "already-owned" || code === "duplicate-purchase") return { kind: "error", error: new BillingError("ALREADY_OWNED") };
  return { kind: "error", error: new Error(error?.message || "PURCHASE_ERROR") };
}

/** The server has recorded what Apple says about this transaction (active, expired or revoked alike): StoreKit may stop delivering it.
    An access the server could not record is never finished, so StoreKit delivers the transaction again at the next launch. */
const recorded = (v: Verdict) => v.acknowledged === true;

type AppleCheckoutOptions = { store?: AppleIap; verify?: typeof verifyAppleOnServer; check?: typeof checkAppleCheckout };

let checkouts = 0;
/** True while a payment sheet or a manual restoration is running: the background recovery stays out of its way. */
export const appleCheckoutInFlight = () => checkouts > 0;

/** Opens Apple's payment sheet for one offer. A change of plan inside TITAN's subscription group is the same call: the App Store
    upgrades at once or schedules a downgrade for the next renewal, and the server records what Apple reports. */
export async function buyApple(offer: AppleOffer, owner: string, getAccessToken: () => Promise<string | null>, options: AppleCheckoutOptions = {}): Promise<AppleOutcome> {
  checkouts++;
  try {
    return await appleCheckout(offer, owner, getAccessToken, options);
  } finally {
    checkouts--;
  }
}

async function appleCheckout(offer: AppleOffer, owner: string, getAccessToken: () => Promise<string | null>, options: AppleCheckoutOptions): Promise<AppleOutcome> {
  const { store: l = appleIap(), verify = verifyAppleOnServer, check = checkAppleCheckout } = options;
  try {
    const access = await getAccessToken();
    if (!access) return { kind: "error", error: new BillingError("AUTH") };
    await check(offer.id, access);
    if (!(await getAccessToken())) throw new BillingError("AUTH");
  } catch (err) {
    return { kind: "error", error: err as Error };
  }
  return new Promise<AppleOutcome>((resolve) => {
    let done = false;
    let verifying = false;
    let u: { remove(): void } | undefined;
    let e: { remove(): void } | undefined;
    // A native call can return null with no event. Never infer cancellation or payment from silence.
    const noConfirmation = () => finish({ kind: "error", error: new BillingError("VERIFICATION_UNAVAILABLE") });
    const timer = setTimeout(noConfirmation, 90_000);
    let emptyResultTimer: ReturnType<typeof setTimeout> | undefined;
    const finish = (o: AppleOutcome) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearTimeout(emptyResultTimer);
      resolve(o);
      u?.remove();
      e?.remove();
    };
    const handle = async (p: ApplePurchase) => {
      if (done || verifying || !p || p.productId !== offer.id) return;
      if (p.purchaseState && p.purchaseState.toLowerCase() === "pending") return finish({ kind: "pending" });
      if (!p.purchaseToken) return finish({ kind: "error", error: new BillingError("REFUSED") });
      verifying = true;
      clearTimeout(emptyResultTimer);
      try {
        const access = await getAccessToken();
        if (!access) return finish({ kind: "error", error: new BillingError("AUTH") });
        const verdict = await verify(p.purchaseToken, p.productId, access);
        if (done) return;
        if (!(await getAccessToken())) return finish({ kind: "error", error: new BillingError("AUTH") });
        // Finished only once the server has recorded the transaction: an unfinished transaction is delivered again by StoreKit at the next launch.
        if (recorded(verdict)) await appleRead(l.finishTransaction({ purchase: p, isConsumable: false })).catch(() => {});
        finish({ kind: "active", verdict });
      } catch (err) {
        finish({ kind: "error", error: err as Error });
      }
    };
    const reportStoreError = (err: { code?: string; message?: string }) => { if (!verifying) finish(purchaseFailure(err)); };
    try {
      u = l.purchaseUpdatedListener((p) => { void handle(p); });
      e = l.purchaseErrorListener(reportStoreError);
      l.requestPurchase({ request: { apple: { sku: offer.id, appAccountToken: owner, andDangerouslyFinishTransactionAutomatically: false } }, type: "subs" })
        .then((r) => {
          const p = (Array.isArray(r) ? r : [r]).find((item) => item?.productId === offer.id);
          if (p) void handle(p);
          // expo-iap 6.4.1 maps a nil native subscription result to []. Allow its separate event to arrive first.
          else if (!done && !verifying && (r === null || Array.isArray(r))) emptyResultTimer = setTimeout(noConfirmation, 3_000);
        })
        .catch(reportStoreError);
    } catch (err) {
      reportStoreError(err as Error);
    }
  });
}

const transient = (err: unknown) => !(err instanceof BillingError) || err.code === "NETWORK" || err.code === "VERIFICATION_UNAVAILABLE" || err.code === "AUTH";

/** "Restore purchases" (required by Apple): sends every current TITAN subscription of this Apple account to the server
    (new iPhone, reinstall, a purchase whose answer was lost). The server only attaches what was bought for this TITAN account. */
export async function restoreApple(getAccessToken: () => Promise<string | null>, l: AppleIap = appleIap(), verify = verifyAppleOnServer): Promise<{ checked: number; active: number; failed: number; test: number }> {
  checkouts++;
  try {
    if (!(await getAccessToken())) throw new BillingError("AUTH");
    if (!(await appleRead(l.initConnection()))) throw new BillingError("STORE_UNAVAILABLE");
    // Only an explicit restore may prompt the user to sign in to the App Store.
    if (l.restorePurchases) await appleRead(l.restorePurchases(), "STORE_UNAVAILABLE", 90_000);
    const available = await appleRead(l.getAvailablePurchases({ onlyIncludeActiveItemsIOS: true }));
    if (!Array.isArray(available)) throw new BillingError("STORE_UNAVAILABLE");
    const purchases = available.filter(usable);
    let active = 0;
    let failed = 0;
    let test = 0;
    for (const p of purchases) {
      const access = await getAccessToken();
      if (!access) throw new BillingError("AUTH");
      try {
        const v = await verify(p.purchaseToken as string, p.productId, access);
        if (!(await getAccessToken())) throw new BillingError("AUTH");
        if (v.active) active++;
        if (recorded(v)) await appleRead(l.finishTransaction({ purchase: p, isConsumable: false })).catch(() => {});
      } catch (err) {
        // A subscription bought for another TITAN account, or without this account's id, is not ours to attach.
        if (transient(err)) throw err;
        failed++;
        if ((err as BillingError).code === "TEST_PURCHASE") test++;
      }
    }
    return { checked: purchases.length, active, failed, test };
  } finally {
    checkouts--;
  }
}

/** Silent safety net for a payment Apple accepted but TITAN never confirmed (app closed during Ask to Buy or a bank check, network
    lost, late server answer). Called at sign-in and when the app returns to the foreground. Only looks at subscriptions Apple
    attributes to THIS account, hands them to the server and finishes them once the access is recorded. Never opens a payment sheet,
    never throws, stays out of the way of a running checkout. Returns how many subscriptions became active. */
export async function recoverApplePurchases(
  owner: string,
  getAccessToken: () => Promise<string | null>,
  options: { hasAccess?: boolean | null; store?: AppleIap; verify?: typeof verifyAppleOnServer } = {},
): Promise<number> {
  const { hasAccess = null, store: l = appleIap(), verify = verifyAppleOnServer } = options;
  // An account that already has its access has nothing to recover; StoreKit re-delivers unfinished transactions by itself.
  if (appleCheckoutInFlight() || hasAccess === true) return 0;
  let recovered = 0;
  try {
    if (!(await getAccessToken()) || !(await appleRead(l.initConnection()))) return 0;
    const purchases = (await appleRead(l.getAvailablePurchases({ onlyIncludeActiveItemsIOS: true }))) ?? [];
    for (const p of purchases) {
      if (appleCheckoutInFlight()) break;
      if (!usable(p) || !sameAccount(p.appAccountToken, owner)) continue;
      if (p.purchaseState && p.purchaseState.toLowerCase() !== "purchased") continue;
      const access = await getAccessToken();
      if (!access) break;
      try {
        const verdict = await verify(p.purchaseToken as string, p.productId, access);
        if (!(await getAccessToken())) break;
        if (verdict.active) recovered++;
        if (recorded(verdict)) await appleRead(l.finishTransaction({ purchase: p, isConsumable: false })).catch(() => {});
      } catch (err) {
        // The service is down or the session ended: the next foreground tries again. Any other refusal concerns this transaction only.
        if (transient(err)) break;
      }
    }
  } catch { /* The App Store is unreachable on this device right now: nothing to recover, nothing to report. */ }
  return recovered;
}

/** Opens Apple's own subscription management (change, cancel). */
export const manageInAppStore = (l: AppleIap = appleIap()) => l.deepLinkToSubscriptions();

/** The sentences follow the app language; the codes stay those of the server and of BillingError. iOS never names another store. */
export const appleMessageFor = (e: unknown): string => {
  const code = e instanceof BillingError ? e.code : "";
  const key = (
    {
      CHECKOUT_UNAVAILABLE: "settings.billing.checkoutUnavailable",
      VERIFICATION_UNAVAILABLE: "settings.ios.verificationUnavailable",
      STORE_UNAVAILABLE: "settings.ios.storeUnavailable",
      OTHER_ACCOUNT: "settings.ios.otherAccount",
      OTHER_STORE: "settings.ios.otherStore",
      ALREADY_OWNED: "settings.ios.alreadyOwned",
      AUTH: "settings.billing.auth",
      ALREADY_USED: "settings.billing.alreadyUsed",
      NOT_BOUND: "settings.billing.notBound",
      NOT_FOUND: "settings.ios.notFound",
      NETWORK: "settings.ios.network",
      REFUSED: "settings.ios.refused",
      TEST_PURCHASE: "settings.ios.testPurchase",
    } as Record<string, MessageKey>
  )[code];
  return t(key ?? "settings.ios.failed");
};
