import { createAdsManager, type AdsSdk, type ConsentInfo } from "../src/ads/manager";

function sdk(over: Partial<{ info: ConsentInfo; reqFails: boolean; cfgFails: boolean }> = {}) {
  const calls: string[] = [];
  const info = over.info ?? { canRequestAds: true, privacyOptionsRequirementStatus: "REQUIRED", status: "OBTAINED" };
  const api: AdsSdk = {
    consent: {
      requestInfoUpdate: async (o) => {
        calls.push(`info:${JSON.stringify(o)}`);
        if (over.reqFails) throw new Error("network");
      },
      loadAndShowConsentFormIfRequired: async () => (calls.push("form"), info),
      showPrivacyOptionsForm: async () => void calls.push("options"),
      getConsentInfo: async () => info,
    },
    configure: async (teen) => {
      calls.push(teen ? "configure:teen" : "configure");
      if (over.cfgFails) throw new Error("sdk");
    },
  };
  return { api, calls };
}

test("the SDK starts only after consent: info, form if required, then configuration", async () => {
  const s = sdk();
  const m = createAdsManager(() => s.api);
  expect(m.get().phase).toBe("idle");
  const r = await m.start();
  expect(r).toEqual({ phase: "ready", canRequestAds: true, privacyOptions: true, teen: false });
  expect(s.calls).toEqual(['info:{"tagForUnderAgeOfConsent":false}', "form", "configure"]);
  await m.start();
  expect(s.calls.filter((c) => c === "configure")).toHaveLength(1); // idempotent
});

test("a refusal never initialises the SDK, and is not asked again behind the user's back", async () => {
  const s = sdk({ info: { canRequestAds: false, status: "REQUIRED", privacyOptionsRequirementStatus: "REQUIRED" } });
  const m = createAdsManager(() => s.api);
  expect((await m.start()).phase).toBe("denied");
  expect(s.calls).not.toContain("configure");
  await m.start();
  expect(s.calls.filter((c) => c === "form")).toHaveLength(1);
});

test("an error leaves no ads and no exception, and retries at most once a minute", async () => {
  let t = 1000;
  const s = sdk({ reqFails: true });
  const m = createAdsManager(() => s.api, () => t);
  expect((await m.start()).phase).toBe("error");
  await m.start();
  expect(s.calls.filter((c) => c.startsWith("info")).length).toBe(1);
  t += 61_000;
  await m.start();
  expect(s.calls.filter((c) => c.startsWith("info")).length).toBe(2);
  expect(createAdsManager(() => { throw new Error("native module missing"); }).start()).resolves.toMatchObject({ phase: "error" });
});

test("two simultaneous starts share one run", async () => {
  const s = sdk();
  const m = createAdsManager(() => s.api);
  await Promise.all([m.start(), m.start()]);
  expect(s.calls.filter((c) => c === "form")).toHaveLength(1);
});

test("privacy options: changing the choice to allow ads starts the SDK, to refuse stops further requests", async () => {
  const s = sdk({ info: { canRequestAds: false, status: "REQUIRED", privacyOptionsRequirementStatus: "REQUIRED" } });
  let allow = false;
  s.api.consent.getConsentInfo = async () => ({ canRequestAds: allow, privacyOptionsRequirementStatus: "REQUIRED" });
  const m = createAdsManager(() => s.api);
  await m.start();
  expect(m.get().phase).toBe("denied");
  allow = true;
  expect((await m.openPrivacyOptions()).phase).toBe("ready");
  expect(s.calls).toContain("configure");
  allow = false;
  expect((await m.openPrivacyOptions()).phase).toBe("denied");
});

test("listeners hear every change", async () => {
  const m = createAdsManager(() => sdk().api);
  const seen: string[] = [];
  m.subscribe(() => seen.push(m.get().phase));
  await m.start();
  expect(seen).toEqual(["starting", "ready"]);
});

test("a consent withdrawal wins over an older SDK startup still in flight", async () => {
  const s = sdk();
  let configured!: () => void;
  s.api.configure = () => new Promise<void>((resolve) => { configured = resolve; });
  const manager = createAdsManager(() => s.api);
  const starting = manager.start();
  await Promise.resolve();
  await Promise.resolve();
  s.api.consent.getConsentInfo = async () => ({ canRequestAds: false, privacyOptionsRequirementStatus: "REQUIRED" });
  await manager.openPrivacyOptions();
  configured();
  await starting;
  expect(manager.get()).toMatchObject({ phase: "denied", canRequestAds: false });
});

/* 13 and 14 years (« ads.teens »): Google is told before it starts, no form is shown, and the setting belongs to the account. */
test("13 and 14: Google knows the age first, no consent form, no choice to open, and the ads follow what it answers", async () => {
  const s = sdk({ info: { canRequestAds: true, status: "NOT_REQUIRED", privacyOptionsRequirementStatus: "NOT_REQUIRED" } });
  const m = createAdsManager(() => s.api, Date.now, () => true);
  expect(await m.start(true)).toEqual({ phase: "ready", canRequestAds: true, privacyOptions: false, teen: true });
  expect(s.calls).toEqual(['info:{"tagForUnderAgeOfConsent":true}', "configure:teen"]);
  await m.openPrivacyOptions();
  expect(s.calls).not.toContain("options");
  const no = sdk({ info: { canRequestAds: false, status: "REQUIRED" } }), refused = createAdsManager(() => no.api);
  expect(await refused.start(true)).toMatchObject({ phase: "denied", canRequestAds: false });
  expect(no.calls).not.toContain("configure:teen");
});

test("another account on the same phone: the ads close at once, then Google is set again for this age, both ways", async () => {
  const s = sdk(), m = createAdsManager(() => s.api), seen: string[] = [];
  await m.start(false);
  m.subscribe(() => seen.push(`${m.get().teen}:${m.get().phase}:${m.get().canRequestAds}`));
  await m.start(true);
  expect(seen).toEqual(["true:idle:false", "true:starting:false", "true:ready:true"]);
  await m.start(true);
  await m.start(false);
  expect(s.calls.filter((c) => c.startsWith("configure"))).toEqual(["configure", "configure:teen", "configure"]);
  expect(s.calls.filter((c) => c === "form")).toHaveLength(2); // the older account only
  expect(m.get()).toMatchObject({ teen: false, phase: "ready" });
});

test("the account changes while Google is still answering for the one before: the late answer sets nothing", async () => {
  const s = sdk();
  let late: () => void = () => undefined;
  const form = s.api.consent.loadAndShowConsentFormIfRequired;
  s.api.consent.loadAndShowConsentFormIfRequired = async () => { await new Promise<void>((r) => { late = r; }); return form(); };
  const m = createAdsManager(() => s.api);
  const before = m.start(false);
  await Promise.resolve();
  await m.start(true);
  late();
  await before;
  expect(s.calls.filter((c) => c.startsWith("configure"))).toEqual(["configure:teen"]);
  expect(m.get()).toEqual({ phase: "ready", canRequestAds: true, privacyOptions: false, teen: true });
});
