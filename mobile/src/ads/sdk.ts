/* The ONLY file that touches the native Google Mobile Ads module. Loaded lazily, never in release builds without the ads switch. */
import type React from "react";
import { createAdsManager, type AdsSdk } from "./manager";
import { createInterstitial, type FullscreenAd } from "./interstitial";
import { interstitialUnit } from "./adIds";
import { phoneInEurope } from "./region";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const lib = () => require("react-native-google-mobile-ads") as typeof import("react-native-google-mobile-ads");

/** Whom the SDK is set for: an ad for an account of 13 or 14 is never personalised. */
let teenNow = false;

const real = (): AdsSdk => {
  const g = lib();
  return {
    consent: g.AdsConsent as unknown as AdsSdk["consent"],
    async configure(teen) {
      const ads = g.default();
      // An ad loaded for the account before is not shown to this one.
      if (teen !== teenNow) sessionInterstitial.dispose();
      teenNow = teen;
      // The app is for 13+, never child-directed. TEEN is what Google puts in the place of tagForUnderAgeOfConsent: personalised ads and remarketing
      // stop for every request (support.google.com/admob/answer/6219315, 29 Dec 2026). Said each time: the SDK keeps what it was told last.
      await ads.setRequestConfiguration(teen
        ? { maxAdContentRating: g.MaxAdContentRating.G, ageRestrictedTreatment: g.AgeRestrictedTreatment.TEEN }
        : { maxAdContentRating: g.MaxAdContentRating.PG, ageRestrictedTreatment: g.AgeRestrictedTreatment.UNSPECIFIED });
      await ads.initialize();
    },
  };
};

export const adsManager = createAdsManager(real, Date.now, phoneInEurope);

export const sessionInterstitial = createInterstitial((): FullscreenAd => {
  const g = lib();
  const ad = g.InterstitialAd.createForAdRequest(interstitialUnit(), { requestNonPersonalizedAdsOnly: teenNow });
  return {
    load: () => ad.load(),
    show: () => ad.show(),
    onLoaded: (l) => ad.addAdEventListener(g.AdEventType.LOADED, l),
    onClosed: (l) => ad.addAdEventListener(g.AdEventType.CLOSED, l),
    onError: (l) => ad.addAdEventListener(g.AdEventType.ERROR, l),
  };
});

export const bannerParts = () => {
  const g = lib();
  return { BannerAd: g.BannerAd, size: g.BannerAdSize.INLINE_ADAPTIVE_BANNER };
};

/* ---- E3, iPhone formats (decision of 8 December 2026). Requests are non-personalised: the iPhone app asks for no tracking
   permission (no ATT prompt, no advertising identifier), and says so in its privacy manifest. ---- */
const IOS_REQUEST = { requestNonPersonalizedAdsOnly: true } as const;

/** An inline adaptive banner for the iPhone slots. */
export const iosBannerParts = () => {
  const g = lib();
  return { BannerAd: g.BannerAd, size: g.BannerAdSize.INLINE_ADAPTIVE_BANNER, request: IOS_REQUEST };
};

export type IosNativeAd = {
  headline: string;
  body: string;
  callToAction: string;
  advertiser: string | null;
  icon: { url: string } | null;
  mediaContent: { aspectRatio?: number; hasVideoContent?: boolean } | null;
};
export type IosNativeHandle = {
  ad: IosNativeAd;
  /** The SDK's own view and asset wrappers: clicks and the AdChoices mark are handled by Google's SDK, never by TITAN. */
  parts: { NativeAdView: React.ComponentType<any>; NativeAsset: React.ComponentType<any>; NativeMediaView: React.ComponentType<any>; types: Record<string, string> };
  onImpression(listener: () => void): () => void;
  destroy(): void;
};
/** Loads ONE native ad. Rejects on no fill or error: the caller shows nothing. */
export async function loadIosNative(unitId: string): Promise<IosNativeHandle> {
  const g = lib();
  const ad = await g.NativeAd.createForAdRequest(unitId, { ...IOS_REQUEST, adChoicesPlacement: g.NativeAdChoicesPlacement.TOP_RIGHT, startVideoMuted: true });
  return {
    ad: ad as unknown as IosNativeAd,
    parts: { NativeAdView: g.NativeAdView as React.ComponentType<any>, NativeAsset: g.NativeAsset as React.ComponentType<any>, NativeMediaView: g.NativeMediaView as React.ComponentType<any>, types: g.NativeAssetType as unknown as Record<string, string> },
    onImpression: (listener) => {
      const sub = ad.addAdEventListener(g.NativeAdEventType.IMPRESSION, listener as never);
      return () => sub.remove();
    },
    destroy: () => { try { ad.destroy(); } catch { /* already destroyed */ } },
  };
}

export type RewardedHandle = {
  load(): void;
  show(): Promise<void>;
  onLoaded(l: () => void): () => void;
  onEarned(l: () => void): () => void;
  onClosed(l: () => void): () => void;
  onError(l: () => void): () => void;
};
/** One rewarded ad, on either phone, never personalised: the athlete may be 13 to 17. `userId` travels to Google and comes back in the signed
    server-side verification callback: the server grants. */
export function createRewarded(unitId: string, userId: string): RewardedHandle {
  const g = lib();
  const ad = g.RewardedAd.createForAdRequest(unitId, { ...IOS_REQUEST, serverSideVerificationOptions: { userId, customData: "rpg" } });
  return {
    load: () => ad.load(),
    show: () => ad.show(),
    onLoaded: (l) => ad.addAdEventListener(g.RewardedAdEventType.LOADED, l),
    onEarned: (l) => ad.addAdEventListener(g.RewardedAdEventType.EARNED_REWARD, l),
    onClosed: (l) => ad.addAdEventListener(g.AdEventType.CLOSED, l),
    onError: (l) => ad.addAdEventListener(g.AdEventType.ERROR, l),
  };
}
