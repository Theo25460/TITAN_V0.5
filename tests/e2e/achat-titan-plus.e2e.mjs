// L7 : le reçu d'un achat TITAN+ commencé sur le site, sa mesure et le choix de la personne. Ces essais viennent de smoke.e2e.mjs (« checkout »,
// « consent replay », « consent storage ») : l'offre a quitté l'Atelier pour /profile#titan-plus (js/app/titan-plus.js).
// Founder decision of 21/10/2026: the web checkout is off in js/config.js. The dormant Paddle path (kept for history) stays covered here, so
// these tests force the switch.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { HORS_LIGNE } from "../../tools/lib/hors-ligne.mjs";

const ROOT = new URL("../..", import.meta.url).pathname;
const OWNER = "00000000-0000-4000-8000-000000000123";
let server, browser, BASE;
before(async () => {
  const port = await new Promise((ok) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
  BASE = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["tools/serve-public.mjs", String(port)], { cwd: ROOT, stdio: "ignore" });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ args: HORS_LIGNE });
});
after(async () => { await browser?.close(); server?.kill(); });

async function newPage(width) {
  const context = await browser.newContext({ viewport: { width, height: width > 900 ? 900 : 844 }, serviceWorkers: "block" });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort("internetdisconnected"));
  await context.addInitScript(() => Object.defineProperty(window, "TITAN_PAYMENTS", { configurable: true, get: () => ({ webCheckout: true }), set() {} }));
  const page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return { page, context, errors };
}

/** L'offre d'un compte connecté : le vrai Profil, un serveur simulé qui dit seulement qui est abonné. */
async function offrePage(width, existing) {
  const fixture = existing || await newPage(width), { page } = fixture;
  if (existing) await page.evaluate((owner) => {
    // Our synthetic signed-in state can have been persisted by the real shell. Finish a genuine guest boot again before reinstalling it.
    const saved = JSON.parse(localStorage.getItem(window.STATE_KEY) || "null");
    if (saved?.user?.id === owner) { saved.user.id = "guest_checkout_fixture"; localStorage.setItem(window.STATE_KEY, JSON.stringify(saved)); }
  }, OWNER);
  await page.unroute("**/js/app/profil.js?*");
  await page.route("**/js/app/profil.js?*", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.goto("about:blank");
  await page.goto(BASE + "/profile#titan-plus", { waitUntil: "load" });
  await page.waitForFunction(() => window.TitanAdventure?.status === "ready" && window.TitanAdventure.snapshot?.owner === window.state.user.id);
  await page.evaluate((owner) => {
    window.state.user.id = owner;
    window.offreServeur = { credits: 2000, level: 1, week_credits: 0, week_credit_cap: 960, plus: { active: false }, appearance: {}, items: [] };
    window.titanClient = { rpc: (name) => {
      const answer = Promise.resolve(name === "titan_atelier" ? { data: structuredClone(window.offreServeur) } : { error: { code: "PGRST202" } });
      answer.setHeader = answer.abortSignal = () => answer;
      return answer;
    } };
  }, OWNER);
  await page.addScriptTag({ path: ROOT + "/js/app/profil.js" });
  await page.locator('[data-plus="offre"], [data-plus="actif"]').waitFor();
  return fixture;
}

// Keep the real checkout helper, Atelier and analytics transport; replace only external boundaries.
async function checkoutPage(width = 360, configured = true, granted = true, existing = null) {
  const fixture = await offrePage(width, existing);
  await fixture.page.evaluate(({ configured, granted }) => {
    if (granted !== null) window.TitanAnalytics.setConsent(granted);
    window.checkoutWrites = []; window.checkoutOpens = []; window.activationToasts = [];
    window.checkoutReceiptTasks = [];
    if (navigator.locks?.request) {
      const request = navigator.locks.request.bind(navigator.locks);
      navigator.locks.request = (...args) => { const pending = request(...args); window.checkoutReceiptTasks.push(pending); return pending; };
    }
    window.checkoutMetricStatus = 201;
    window.titanClient.auth = { getSession: async () => ({ data: { session: { user: { id: window.state.user.id }, access_token: "fixture-token" } } }) };
    const nativeFetch = window.fetch;
    window.fetch = async (input, init) => {
      if (new URL(input).pathname !== "/rest/v1/analytics_events") return nativeFetch(input, init);
      const row = JSON.parse(init.body); window.checkoutWrites.push(row);
      if (row.event_name === "premium_activated" && window.checkoutMetricGate) await window.checkoutMetricGate;
      return new Response(null, { status: window.checkoutMetricStatus });
    };
    const dire = window.TitanUI.message;
    window.TitanUI.message = options => { if (options.texte === "TITAN+ est actif. Merci.") window.activationToasts.push(options); return dire(options); };
    window.TITAN_PADDLE = configured ? { clientToken: "fixture-token", elitePriceId: "pri_fixture", environment: "sandbox" } : {};
    window.loadTitanPaddleSdk = async () => {
      window.checkoutSdkWaiting = true;
      if (window.checkoutSdkGate) await window.checkoutSdkGate;
      return { Environment: { set() {} }, Initialize() {}, Checkout: { open: data => window.checkoutOpens.push(data) } };
    };
    const open = window.openEliteCheckout;
    window.openEliteCheckout = options => window.checkoutOpening = open(options);
    const track = window.TitanAnalytics.track;
    window.TitanAnalytics.track = (name, props) => {
      const result = track(name, props);
      if (name === "premium_activated") window.checkoutActivation = result;
      return result;
    };
  }, { configured, granted });
  return fixture;
}

async function clickCheckout(page) {
  await page.click("[data-checkout]");
  await page.evaluate(() => window.checkoutOpening);
  await page.waitForFunction(() => !document.querySelector("[data-checkout]")?.disabled);
}

async function confirmCheckout(page) {
  await page.evaluate(() => { window.offreServeur.plus.active = true; dispatchEvent(new Event("online")); });
  await page.waitForFunction(() => window.state.user.is_elite === true);
  await settleCheckout(page);
}

async function settleCheckout(page) {
  await page.evaluate(async () => {
    await Promise.all(window.checkoutReceiptTasks || []);
    await window.checkoutActivation;
    await Promise.all(window.checkoutReceiptTasks || []);
  });
}

test("checkout attribution: missing payment configuration leaves no activation receipt but preserves click intent", async () => {
  const { page, context, errors } = await checkoutPage(360, false);
  await clickCheckout(page);
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("titan_checkout_started"))), []);
  await page.waitForFunction(() => window.checkoutWrites.some(r => r.event_name === "premium_checkout_started"));
  await confirmCheckout(page);
  assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 0);
  assert.deepEqual(errors, []); await context.close();
});

test("checkout attribution: SDK rejection and opening exception cannot leave an activation receipt", async () => {
  for (const failure of ["load", "open"]) {
    const { page, context, errors } = await checkoutPage();
    await page.evaluate(failure => {
      const load = window.loadTitanPaddleSdk;
      window.loadTitanPaddleSdk = async () => {
        if (failure === "load") throw Error("Synthetic SDK unavailable");
        const sdk = await load(); sdk.Checkout.open = () => { throw Error("Synthetic opening failure"); }; return sdk;
      };
    }, failure);
    await clickCheckout(page);
    assert.equal(await page.evaluate(() => window.checkoutOpening), false);
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("titan_checkout_started"))), []);
    assert.equal(await page.locator("[data-checkout]").getAttribute("aria-busy"), null);
    await confirmCheckout(page);
    assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 0);
    assert.deepEqual(errors, []); await context.close();
  }
});

test("checkout attribution: older RPC and compatibility-profile reads from a replaced client cannot overwrite a newer Free status", async () => {
  for (const gateway of ["rpc", "profile"]) {
    const { page, context, errors } = await checkoutPage(); await clickCheckout(page);
    await page.evaluate(gateway => {
      const pending = [];
      const original = window.titanClient.rpc;
      const response = () => gateway === "rpc" ? { data: structuredClone(window.offreServeur) }
        : { data: { is_elite: false, elite_renews_at: null, elite_ends_at: null } };
      window.readsPending = pending;
      if (gateway === "rpc") window.titanClient.rpc = name => name === "titan_atelier" ? new Promise(resolve => pending.push(resolve)) : original(name);
      else {
        window.titanClient.rpc = async () => ({ error: { code: "PGRST202" } });
        window.titanClient.from = table => {
          if (table !== "profiles") throw Error("Unexpected table");
          return { select: () => ({ eq: (field, owner) => {
            if (field !== "id" || owner !== window.state.user.id) throw Error("Unexpected profile owner");
            return { maybeSingle: () => new Promise(resolve => pending.push(resolve)) };
          } }) };
        };
        // Drop the already loaded Atelier through the real account lifecycle so fallback is reachable.
        const epoch = window.titanAccountTransition.epoch;
        window.titanAccountTransition = { epoch: epoch + 1, active: true }; dispatchEvent(new CustomEvent("titan:account-changing"));
        window.titanAccountTransition = { epoch: epoch + 1, active: false };
      }
      window.freeReadResponse = response(); dispatchEvent(new Event("online"));
    }, gateway);
    await page.waitForFunction(() => window.readsPending.length === 1);
    // Same-client reconnects share one read; replace the client to invalidate the old one.
    await page.evaluate(() => {
      window.titanClient = { ...window.titanClient };
      dispatchEvent(new Event("online"));
    });
    await page.waitForFunction(() => window.readsPending.length === 2);
    await page.evaluate(() => { window.state.user.is_elite = true; window.readsPending[1](window.freeReadResponse); });
    await page.waitForFunction(() => window.state.user.is_elite === false);
    await page.evaluate(gateway => {
      const stale = structuredClone(window.freeReadResponse);
      if (gateway === "rpc") stale.data.plus.active = true; else stale.data.is_elite = true;
      window.readsPending[0](stale);
    }, gateway);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await page.evaluate(() => window.state.user.is_elite), false);
    assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 0);
    assert.deepEqual(errors, []); await context.close();
  }
});

test("checkout attribution: another account cannot consume the receipt and its owner receives one activation", async () => {
  for (const width of [360, 1280]) {
    const { page, context, errors } = await checkoutPage(width);
    await clickCheckout(page);
    assert.equal(await page.evaluate(() => window.checkoutOpens[0].customData.user_id), "00000000-0000-4000-8000-000000000123");
    await page.evaluate(() => { window.state.user.id = "00000000-0000-4000-8000-000000000456"; });
    await confirmCheckout(page);
    assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 0, "B must not inherit A's checkout");
    assert.ok(await page.evaluate(() => localStorage.getItem("titan_checkout_started_v3:00000000-0000-4000-8000-000000000123")));
    await page.evaluate(() => { window.state.user.id = "00000000-0000-4000-8000-000000000123"; window.state.user.is_elite = false; });
    await confirmCheckout(page);
    assert.deepEqual(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").map(r => r.user_id)), ["00000000-0000-4000-8000-000000000123"]);
    assert.equal(await page.evaluate(() => localStorage.getItem("titan_checkout_started_v3:00000000-0000-4000-8000-000000000123")), null);
    await confirmCheckout(page);
    assert.equal(await page.evaluate(() => window.activationToasts.length), 1);
    assert.deepEqual(errors, []); await context.close();
  }
});

test("checkout attribution: a refused metric retains the receipt for a fresh server confirmation", async () => {
  const { page, context, errors } = await checkoutPage(); await clickCheckout(page);
  await page.evaluate(() => { window.checkoutMetricStatus = 500; });
  await confirmCheckout(page);
  assert.ok(await page.evaluate(() => localStorage.getItem("titan_checkout_started_v3:00000000-0000-4000-8000-000000000123")), "failed delivery remains retryable");
  await page.evaluate(() => { window.checkoutMetricStatus = 201; window.state.user.is_elite = false; });
  await confirmCheckout(page);
  assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 2);
  assert.equal(await page.evaluate(() => window.activationToasts.length), 1);
  assert.equal(await page.evaluate(() => window.state.user.credits), 2000);
  assert.equal(await page.evaluate(() => localStorage.getItem("titan_checkout_started_v3:00000000-0000-4000-8000-000000000123")), null);
  assert.deepEqual(errors, []); await context.close();
});

test("checkout attribution: a session round trip during SDK loading prevents opening the old checkout", async () => {
  const { page, context, errors } = await checkoutPage();
  await page.evaluate(() => { window.checkoutSdkGate = new Promise(resolve => { window.finishCheckoutSdk = resolve; }); });
  await page.click("[data-checkout]"); await page.waitForFunction(() => window.checkoutSdkWaiting);
  await page.evaluate(() => {
    const epoch = window.titanAccountTransition?.epoch || 0;
    window.titanAccountTransition = { epoch: epoch + 1, active: true }; dispatchEvent(new CustomEvent("titan:account-changing"));
    window.state.user.id = "00000000-0000-4000-8000-000000000456";
    window.state.user.id = "00000000-0000-4000-8000-000000000123";
    window.titanAccountTransition = { epoch: epoch + 2, active: false }; dispatchEvent(new CustomEvent("titan:account-changed"));
    window.finishCheckoutSdk();
  });
  assert.equal(await page.evaluate(() => window.checkoutOpening), false);
  assert.equal(await page.evaluate(() => window.checkoutOpens.length), 0);
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("titan_checkout_started"))), []);
  assert.deepEqual(errors, []); await context.close();
});

test("checkout attribution: a stale server response after A to B to A cannot confirm activation", async () => {
  const { page, context, errors } = await checkoutPage(); await clickCheckout(page);
  await page.evaluate(() => {
    const rpc = window.titanClient.rpc;
    window.titanClient.rpc = name => name === "titan_atelier" ? new Promise(resolve => { window.finishOldAtelier = resolve; }) : rpc(name);
    dispatchEvent(new Event("online"));
  });
  await page.waitForFunction(() => !!window.finishOldAtelier);
  await page.evaluate(() => {
    const epoch = window.titanAccountTransition?.epoch || 0;
    window.titanAccountTransition = { epoch: epoch + 1, active: true }; dispatchEvent(new CustomEvent("titan:account-changing"));
    window.state.user.id = "00000000-0000-4000-8000-000000000456";
    window.state.user.id = "00000000-0000-4000-8000-000000000123";
    window.titanAccountTransition = { epoch: epoch + 2, active: false };
    const response = structuredClone(window.offreServeur); response.plus.active = true;
    window.finishOldAtelier({ data: response });
  });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await page.evaluate(() => window.state.user.is_elite), false);
  assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 0);
  assert.deepEqual(errors, []); await context.close();
});

test("checkout attribution: denied consent keeps functional activation and cannot revive the receipt", async () => {
  const { page, context, errors } = await checkoutPage(360, true, false); await clickCheckout(page); await confirmCheckout(page);
  assert.equal(await page.evaluate(() => window.state.user.is_elite), true);
  assert.equal(await page.evaluate(() => window.activationToasts.length), 1);
  assert.equal(await page.evaluate(() => window.checkoutWrites.length), 0);
  await page.evaluate(() => { window.TitanAnalytics.setConsent(true); window.state.user.is_elite = false; });
  await confirmCheckout(page);
  assert.equal(await page.evaluate(() => window.checkoutWrites.length), 0);
  assert.deepEqual(errors, []); await context.close();
});

test("checkout attribution: legacy, future and expired receipts cannot produce an activation", async () => {
  const { page, context, errors } = await checkoutPage();
  await page.evaluate(() => { localStorage.setItem("titan_checkout_started_v1", String(Date.now())); });
  await confirmCheckout(page);
  assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 0);
  await page.evaluate(() => {
    const owner = window.state.user.id;
    localStorage.setItem("titan_checkout_started_v2:" + owner, JSON.stringify({ v: 2, owner, at: Date.now(), notified: false }));
    window.state.user.is_elite = false;
  });
  await confirmCheckout(page);
  assert.equal(await page.evaluate(() => window.activationToasts.length), 1, "an owned legacy receipt keeps the functional server confirmation");
  assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 0, "legacy has no reliable preference snapshot");
  assert.equal(await page.evaluate(() => localStorage.getItem("titan_checkout_started_v2:" + window.state.user.id)), null);
  for (const at of [Date.now() + 86400000, Date.now() - 4 * 86400000]) {
    await page.evaluate(at => {
      const owner = window.state.user.id;
      localStorage.setItem("titan_checkout_started_v3:" + owner, JSON.stringify({ v: 3, owner, at, notified: false, consent: window.TitanAnalytics.consentSnapshot() }));
      window.state.user.is_elite = false;
    }, at);
    await confirmCheckout(page);
    assert.equal(await page.evaluate(() => localStorage.getItem("titan_checkout_started_v3:" + window.state.user.id)), null);
  }
  assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 0);
  assert.deepEqual(errors, []); await context.close();
});

test("checkout attribution: an older ack cannot erase a newer receipt and concurrent refreshes send once", async () => {
  const { page, context, errors } = await checkoutPage(); await clickCheckout(page);
  await page.evaluate(() => {
    window.checkoutMetricGate = new Promise(resolve => { window.finishCheckoutMetric = resolve; });
    window.offreServeur.plus.active = true; dispatchEvent(new Event("online"));
  });
  await page.waitForFunction(() => window.checkoutWrites.some(r => r.event_name === "premium_activated"));
  assert.ok(await page.evaluate(() => localStorage.getItem("titan_checkout_started_v3:" + window.state.user.id)), "the receipt remains until the HTTP ack");
  await page.evaluate(() => {
    dispatchEvent(new Event("online"));
    const owner = window.state.user.id;
    window.newReceipt = JSON.stringify({ v: 3, owner, at: Date.now(), notified: false, consent: window.TitanAnalytics.consentSnapshot() });
    localStorage.setItem("titan_checkout_started_v3:" + owner, window.newReceipt);
    window.finishCheckoutMetric();
  });
  await page.evaluate(() => window.checkoutActivation);
  assert.equal(await page.evaluate(() => localStorage.getItem("titan_checkout_started_v3:" + window.state.user.id) === window.newReceipt), true);
  assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 1);
  assert.deepEqual(errors, []); await context.close();
});

test("consent replay: refusal then agreement between confirmations cannot revive a failed activation", async () => {
  for (const width of [360, 1280]) {
    const { page, context, errors } = await checkoutPage(width);
    await page.evaluate(() => {
      const NativeDate = Date, fixed = Date.now();
      window.Date = class extends NativeDate { constructor(...args) { super(...(args.length ? args : [fixed])); } static now() { return fixed; } };
      window.TitanAnalytics.setConsent(true); // All following preference changes have the same timestamp.
    });
    await clickCheckout(page);
    await page.evaluate(() => { window.checkoutMetricStatus = 500; }); await confirmCheckout(page);
    await page.evaluate(() => {
      window.TitanAnalytics.setConsent(false); window.TitanAnalytics.setConsent(true);
      window.checkoutMetricStatus = 201; window.state.user.is_elite = false;
    });
    await confirmCheckout(page);
    assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 1, "only the pre-refusal failed attempt exists");
    assert.equal(await page.evaluate(() => window.activationToasts.length), 1);
    assert.equal(await page.evaluate(() => window.state.user.credits), 2000);
    assert.deepEqual(errors, []); await context.close();
  }
});

test("consent replay: refusal during a failed ack prevents a later retry", async () => {
  const { page, context, errors } = await checkoutPage(); await clickCheckout(page);
  await page.evaluate(() => {
    window.checkoutMetricStatus = 500;
    window.checkoutMetricGate = new Promise(resolve => { window.finishCheckoutMetric = resolve; });
    window.offreServeur.plus.active = true; dispatchEvent(new Event("online"));
  });
  await page.waitForFunction(() => window.checkoutWrites.some(r => r.event_name === "premium_activated"));
  await page.evaluate(() => { window.TitanAnalytics.setConsent(false); window.TitanAnalytics.setConsent(true); window.finishCheckoutMetric(); });
  await page.evaluate(() => window.checkoutActivation);
  await page.evaluate(() => { window.checkoutMetricStatus = 201; window.state.user.is_elite = false; }); await confirmCheckout(page);
  assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 1);
  assert.equal(await page.evaluate(() => window.state.user.is_elite), true);
  assert.deepEqual(errors, []); await context.close();
});

test("consent replay: a changed preference during SDK loading preserves payment and functional activation only", async () => {
  const { page, context, errors } = await checkoutPage();
  await page.evaluate(() => { window.checkoutSdkGate = new Promise(resolve => { window.finishCheckoutSdk = resolve; }); });
  await page.click("[data-checkout]"); await page.waitForFunction(() => window.checkoutSdkWaiting);
  await page.evaluate(() => { window.TitanAnalytics.setConsent(false); window.TitanAnalytics.setConsent(true); window.finishCheckoutSdk(); });
  assert.equal(await page.evaluate(() => window.checkoutOpening), true);
  await confirmCheckout(page);
  assert.equal(await page.evaluate(() => window.checkoutOpens.length), 1);
  assert.equal(await page.evaluate(() => window.activationToasts.length), 1);
  assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 0);
  assert.deepEqual(errors, []); await context.close();
});

test("consent replay: preference changes in the real settings survive leaving and reopening Atelier", async () => {
  for (const changed of [false, true]) {
    const fixture = await checkoutPage(), { page, context, errors } = fixture; await clickCheckout(page);
    await page.evaluate(() => { window.checkoutMetricStatus = 500; }); await confirmCheckout(page);
    await page.goto(BASE + "/reglages#confidentialite", { waitUntil: "load" });
    await page.locator("[data-analytics]").waitFor();
    assert.equal(await page.locator("[data-analytics]").isChecked(), true);
    if (changed) { await page.locator("[data-analytics]").uncheck(); await page.locator("[data-analytics]").check(); }
    await checkoutPage(360, true, null, fixture); await confirmCheckout(page);
    assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), changed ? 0 : 1);
    assert.equal(await page.evaluate(() => window.state.user.is_elite), true);
    assert.deepEqual(errors, []); await context.close();
  }
});

test("consent replay: refusal in another real tab prevents old conversion while a new checkout remains measurable", async () => {
  const { page, context, errors } = await checkoutPage(); await clickCheckout(page);
  await page.evaluate(() => { window.checkoutMetricStatus = 500; }); await confirmCheckout(page);
  const prefs = await context.newPage(); await prefs.goto(BASE + "/reglages#confidentialite", { waitUntil: "load" });
  await prefs.locator("[data-analytics]").uncheck(); await prefs.locator("[data-analytics]").check(); await prefs.close();
  await page.evaluate(() => { window.checkoutMetricStatus = 201; window.state.user.is_elite = false; }); await confirmCheckout(page);
  assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 1);
  // A fresh page removes the old SDK-opening lock without bypassing its production guard.
  await checkoutPage(360, true, null, { page, context, errors }); await clickCheckout(page); await confirmCheckout(page);
  assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 1);
  assert.deepEqual(errors, []); await context.close();
});

test("consent storage: the real settings warn when a refusal cannot be saved", async () => {
  const { page, context, errors } = await checkoutPage();
  await page.goto(BASE + "/reglages#confidentialite", { waitUntil: "load" });
  await page.locator("[data-analytics]").waitFor();
  await page.evaluate(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) { if (key === "titan_privacy_v1") throw Error("Synthetic write failure"); return save.call(this, key, value); };
  });
  await page.locator("[data-analytics]").uncheck();
  assert.equal(await page.evaluate(() => window.TitanAnalytics.consent()), "denied");
  // The sentence says what is at stake (the page left too soon) and what to do; it never claims the choice is kept.
  await page.getByText("Ton choix n’est pas enregistré. Réessaie avant de quitter la page.").waitFor();
  assert.equal(await page.getByText(/Plus rien n’est envoyé/).count(), 0);
  assert.deepEqual(errors, []); await context.close();
});

test("checkout confirmation: failed notification persistence still confirms functionally once in the page", async () => {
  const { page, context, errors } = await checkoutPage(); await clickCheckout(page);
  await page.evaluate(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) { if (key.startsWith("titan_checkout_started")) throw Error("Synthetic receipt write failure"); return save.call(this, key, value); };
    window.checkoutMetricStatus = 500;
  });
  await confirmCheckout(page); await confirmCheckout(page);
  assert.equal(await page.evaluate(() => window.state.user.is_elite), true);
  assert.equal(await page.evaluate(() => window.activationToasts.length), 1);
  assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 2, "unchanged consent permits legitimate failed-ack retries");
  assert.deepEqual(errors, []); await context.close();
});

test("checkout receipt: preference invalidation cannot erase a newer receipt from another tab", async () => {
  const { page, context, errors } = await checkoutPage(); await clickCheckout(page);
  await page.evaluate(() => {
    const key = "titan_checkout_started_v3:" + window.state.user.id;
    const receipt = JSON.parse(localStorage.getItem(key)); receipt.notified = true; localStorage.setItem(key, JSON.stringify(receipt));
    window.TitanAnalytics.setConsent(false); window.TitanAnalytics.setConsent(true);
    window.newReceipt = JSON.stringify({ v: 3, owner: window.state.user.id, at: Date.now(), notified: false, consent: window.TitanAnalytics.consentSnapshot() });
    const snapshot = window.TitanAnalytics.consentSnapshot;
    window.TitanAnalytics.consentSnapshot = () => { localStorage.setItem(key, window.newReceipt); window.TitanAnalytics.consentSnapshot = snapshot; return snapshot(); };
  });
  await confirmCheckout(page);
  assert.equal(await page.evaluate(() => localStorage.getItem("titan_checkout_started_v3:" + window.state.user.id)), await page.evaluate(() => window.newReceipt));
  assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 0);
  assert.deepEqual(errors, []); await context.close();
});

test("consent storage: an unsaved agreement yields to a refusal in a real second tab", async () => {
  const { page, context, errors } = await checkoutPage();
  await page.evaluate(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) { if (key === "titan_privacy_v1") throw Error("Synthetic write failure"); return save.call(this, key, value); };
    window.TitanAnalytics.setConsent(true);
  });
  await clickCheckout(page);
  const prefs = await context.newPage(); await prefs.goto(BASE + "/reglages#confidentialite", { waitUntil: "load" });
  await prefs.locator("[data-analytics]").uncheck();
  await confirmCheckout(page);
  assert.equal(await page.evaluate(() => window.TitanAnalytics.consent()), "denied");
  assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 0);
  assert.equal(await page.evaluate(() => window.activationToasts.length), 1);
  assert.deepEqual(errors, []); await context.close();
});

test("checkout receipt: a real cross-tab lock protects confirmation from concurrent replacement", async () => {
  const { page, context, errors } = await checkoutPage(); await clickCheckout(page);
  await page.evaluate(() => { window.TitanAnalytics.setConsent(false); window.TitanAnalytics.setConsent(true); });
  const writer = await context.newPage(); await writer.goto(BASE + "/legal_privacy", { waitUntil: "load" });
  await writer.evaluate(() => {
    window.writerLock = navigator.locks.request("titan_checkout_receipt:00000000-0000-4000-8000-000000000123", async () => {
      window.writerLocked = true; await new Promise(resolve => { window.releaseWriter = resolve; });
    });
  });
  await writer.waitForFunction(() => window.writerLocked);
  await page.evaluate(() => { window.offreServeur.plus.active = true; dispatchEvent(new Event("online")); });
  await page.waitForFunction(async () => (await navigator.locks.query()).pending.some(l => l.name === "titan_checkout_receipt:" + window.state.user.id), null, { timeout: 2000 });
  // localStorage reaches another tab asynchronously: the writer must copy the preference the page holds after its consent change,
  // otherwise it stamps the receipt with the previous one and the page rightly refuses to measure it.
  const preference = await page.evaluate(() => window.TitanAnalytics.consentSnapshot());
  await writer.waitForFunction(p => localStorage.getItem("titan_privacy_v1") === p, preference);
  const replacement = await writer.evaluate(() => {
    const owner = "00000000-0000-4000-8000-000000000123", raw = JSON.stringify({ v: 3, owner, at: Date.now(), notified: false, consent: localStorage.getItem("titan_privacy_v1") });
    localStorage.setItem("titan_checkout_started_v3:" + owner, raw);
    return raw;
  });
  // The lock serializes the two tabs, not the delivery of a localStorage write to the other one: release once the page sees it.
  await page.waitForFunction(raw => localStorage.getItem("titan_checkout_started_v3:" + window.state.user.id) === raw, replacement);
  await writer.evaluate(() => window.releaseWriter());
  await settleCheckout(page);
  assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 1, "the current replacement is measured after the writer releases its lock");
  assert.equal(await page.evaluate(() => window.activationToasts.length), 1);
  assert.deepEqual(errors, []); await context.close();
});

test("checkout receipt: opening waits for a real cross-tab receipt writer before changing storage", async () => {
  const { page, context, errors } = await checkoutPage();
  const writer = await context.newPage(); await writer.goto(BASE + "/legal_privacy", { waitUntil: "load" });
  await writer.evaluate(() => {
    window.writerLock = navigator.locks.request("titan_checkout_receipt:00000000-0000-4000-8000-000000000123", async () => {
      window.writerLocked = true; await new Promise(resolve => { window.releaseWriter = resolve; });
    });
  });
  await writer.waitForFunction(() => window.writerLocked); await page.click("[data-checkout]");
  await page.waitForFunction(async () => (await navigator.locks.query()).pending.some(l => l.name === "titan_checkout_receipt:" + window.state.user.id), null, { timeout: 2000 });
  assert.equal(await page.evaluate(() => localStorage.getItem("titan_checkout_started_v3:" + window.state.user.id)), null);
  await writer.evaluate(() => { window.releaseWriter(); });
  await page.waitForFunction(() => localStorage.getItem("titan_checkout_started_v3:" + window.state.user.id));
  assert.equal(await page.evaluate(() => window.checkoutOpens.length), 1);
  assert.deepEqual(errors, []); await context.close();
});

test("checkout receipt: browsers without locks keep functional confirmation read-only", async () => {
  for (const existing of [false, true]) {
    const { page, context, errors } = await checkoutPage();
    if (existing) await clickCheckout(page);
    const raw = await page.evaluate(() => localStorage.getItem("titan_checkout_started_v3:" + window.state.user.id));
    await page.evaluate(() => { Object.defineProperty(navigator, "locks", { value: undefined, configurable: true }); });
    if (!existing) await clickCheckout(page);
    await confirmCheckout(page); await confirmCheckout(page);
    assert.equal(await page.evaluate(() => window.state.user.is_elite), true);
    assert.equal(await page.evaluate(() => window.checkoutOpens.length), 1);
    assert.equal(await page.evaluate(() => window.activationToasts.length), existing ? 1 : 0);
    assert.equal(await page.evaluate(() => localStorage.getItem("titan_checkout_started_v3:" + window.state.user.id)), raw);
    assert.equal(await page.evaluate(() => window.checkoutWrites.filter(r => r.event_name === "premium_activated").length), 0);
    assert.deepEqual(errors, []); await context.close();
  }
});

test("lire les offres en détail n'ouvre aucun achat ; déjà abonné, les avantages se lisent sans bouton d'achat", async () => {
  const { page, context, errors } = await checkoutPage();
  await page.evaluate(() => { window.openEliteCheckout = () => { window.checkoutAsked = true; }; });
  const link = page.locator("[data-offres]");
  assert.equal(await link.count(), 1);
  await link.focus(); await page.keyboard.press("Enter");
  await page.waitForURL("**/titan-plus#concret");
  assert.equal(await page.locator("#concret").isVisible(), true);
  assert.equal(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("titan_checkout_started")).length), 0);
  assert.equal(await page.evaluate(() => window.checkoutAsked), undefined);
  assert.deepEqual(errors, []); await context.close();
  const abonne = await checkoutPage(1280);
  await confirmCheckout(abonne.page);
  await abonne.page.locator('[data-plus="actif"]').waitFor();
  assert.equal(await abonne.page.locator("[data-avantage]").count(), 4);
  assert.equal(await abonne.page.locator("[data-checkout], [data-play-checkout]").count(), 0);
  assert.deepEqual(abonne.errors, []); await abonne.context.close();
});

test("un achat confirmé pendant que la personne était ailleurs se relit en revenant sur l'offre ; sans achat en attente, rien n'est demandé", async () => {
  const { page, context, errors } = await newPage(360);
  await page.goto(BASE + "/legal_privacy", { waitUntil: "load" });
  await page.evaluate((owner) => localStorage.setItem("titan_checkout_started_v3:" + owner, JSON.stringify({ v: 3, owner, at: Date.now() - 60000, notified: true, consent: null })), OWNER);
  await offrePage(360, { page, context, errors });
  // Le reçu attend : l'ouverture relit l'accès une fois. Sans reçu ni abonnement connu, elle ne demande rien.
  await page.evaluate(() => { window.lectures = 0; const rpc = window.titanClient.rpc; window.titanClient.rpc = (n, p) => { if (n === "titan_atelier") window.lectures++; return rpc(n, p); }; location.hash = ""; });
  await page.waitForFunction(() => !document.querySelector("[data-plus]"));
  await page.evaluate(() => { location.hash = "#titan-plus"; });
  await page.waitForFunction(() => window.lectures === 1);
  await page.evaluate((owner) => { localStorage.removeItem("titan_checkout_started_v3:" + owner); location.hash = ""; }, OWNER);
  await page.waitForFunction(() => !document.querySelector("[data-plus]"));
  await page.evaluate(() => { location.hash = "#titan-plus"; });
  await page.locator("[data-plus]").waitFor(); await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => window.lectures), 1);
  assert.deepEqual(errors, []); await context.close();
});
