/* R7: « consent not required » is never believed on a phone set in Europe: no advertising is asked for, and the SDK does not start. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createAdsManager, type AdsSdk, type ConsentInfo } from "../src/ads/manager";
import { inEurope } from "../src/ads/region";

function sdk(info: ConsentInfo) {
  const calls: string[] = [];
  const api: AdsSdk = {
    consent: { requestInfoUpdate: async () => {}, loadAndShowConsentFormIfRequired: async () => info, showPrivacyOptionsForm: async () => {}, getConsentInfo: async () => info },
    configure: async () => { calls.push("configure"); },
  };
  return { api, calls };
}
const NOT_REQUIRED: ConsentInfo = { status: "NOT_REQUIRED", canRequestAds: true, privacyOptionsRequirementStatus: "NOT_REQUIRED" };

test("in Europe, « not required » asks for no ad, at the start and from the privacy settings", async () => {
  const s = sdk(NOT_REQUIRED), m = createAdsManager(() => s.api, Date.now, () => true);
  expect(await m.start()).toEqual({ phase: "unasked", canRequestAds: false, privacyOptions: false, teen: false });
  expect(await m.openPrivacyOptions()).toMatchObject({ phase: "unasked", canRequestAds: false });
  await m.start();
  expect(s.calls).toEqual([]);
});
test("in Europe, a consent really obtained still allows ads", async () => {
  const s = sdk({ status: "OBTAINED", canRequestAds: true }), m = createAdsManager(() => s.api, Date.now, () => true);
  expect((await m.start()).phase).toBe("ready");
  expect(s.calls).toEqual(["configure"]);
});
test("outside Europe, « not required » is Google's normal answer", async () => {
  const s = sdk(NOT_REQUIRED), m = createAdsManager(() => s.api, Date.now, () => false);
  expect((await m.start()).phase).toBe("ready");
});
test("the region or the time zone is enough, and an unknown phone counts as Europe", () => {
  for (const [r, z] of [["FR", "Europe/Paris"], ["US", "Europe/Paris"], ["DE", null], ["fr", "America/New_York"], ["CH", null], ["GB", null], ["RE", "Indian/Reunion"], [null, null], [null, "Atlantic/Canary"]] as const) expect([r, z, inEurope(r, z)]).toEqual([r, z, true]);
  for (const [r, z] of [["US", "America/New_York"], ["JP", "Asia/Tokyo"], ["TR", "Europe/Istanbul"], ["CA", null]] as const) expect([r, z, inEurope(r, z)]).toEqual([r, z, false]);
});
test("the application gives this check to the ads manager", () => {
  expect(readFileSync(join(__dirname, "../src/ads/sdk.ts"), "utf8")).toMatch(/createAdsManager\(real, Date\.now, phoneInEurope\)/);
});
