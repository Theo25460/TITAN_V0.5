import { useEffect, useMemo, useSyncExternalStore } from "react";
import { Platform } from "react-native";
import { Accords } from "../core";
import { useAccords } from "../data/accords";
import { useOwner } from "../data/auth";
import { useDrafts } from "../data/drafts";
import { adsSuppression } from "./suppression";
import { useProfile } from "../data/hooks";
import { useGpsRecording } from "../lib/useGpsRecording";
import { useOnline } from "../lib/network";
import { useServerFlag } from "../data/flags";
import { ADS_BUILD, ADS_FLAG, INTERSTITIAL_FLAG, TEENS_FLAG } from "./adIds";
import { IOS_ADS_BUILD, IOS_ADS_FLAG, IOS_REWARDED_FLAG } from "./iosAdIds";
import { ANDROID_REWARDED_FLAG, REWARDED_BUILD } from "./rewarded";
import { adsManager } from "./sdk";
import { bannerAllowed, type Context, type Verdict } from "./policy";

/** True while a GPS recording is open (running or paused, not yet saved): no advertising may appear around an effort in progress. */
export function useEffortActive(): boolean {
  // Unknown (not read yet) counts as "active": no advertising flashes before we know whether an effort is open.
  const loaded = useGpsRecording();
  return !loaded || (loaded.rec !== null && loaded.rec.status !== "ended");
}

/** The build switch AND the server switches. Nothing is read from the server in a build without ads.
    E3: an iPhone build with ads reads its own switch (ads.ios) and never has an interstitial. */
export function useAdsRemote(): { banners: boolean; interstitial: boolean } {
  const ios = Platform.OS === "ios";
  const built = ios ? IOS_ADS_BUILD : ADS_BUILD && Platform.OS === "android";
  const banners = useServerFlag(ios ? IOS_ADS_FLAG : ADS_FLAG, built);
  const interstitial = useServerFlag(INTERSTITIAL_FLAG, built && !ios);
  return { banners: built && banners, interstitial: built && !ios && banners && interstitial };
}

/** An account of 13 or 14, once its ads are open. */
export function useTeenAds(): boolean {
  const { age } = useAccords();
  return useServerFlag(TEENS_FLAG, age === "13-14" && (ADS_BUILD || IOS_ADS_BUILD));
}

/** The ad the athlete may choose (Personnaliser). iPhone: its own switch, on top of ads.ios. Android: its own switch alone, so that opening it
    shows no other ad. */
export function useRewardedRemote(): boolean {
  const ios = Platform.OS === "ios";
  const ads = useServerFlag(IOS_ADS_FLAG, REWARDED_BUILD && ios);
  const rewarded = useServerFlag(ios ? IOS_REWARDED_FLAG : ANDROID_REWARDED_FLAG, REWARDED_BUILD);
  return REWARDED_BUILD && rewarded && (ads || !ios);
}

/** What the advertising policy needs to know right now. Premium comes from the server-validated profile (is_elite also covers a seat included by a coach). */
export function useAdContext(): Context & { enabled: boolean; interstitial: boolean } {
  const owner = useOwner();
  const draft = useDrafts();
  const tutorial = useSyncExternalStore(adsSuppression.subscribe, () => adsSuppression.get(owner));
  const profile = useProfile().data;
  const online = useOnline();
  const effort = useEffortActive();
  const state = useSyncExternalStore(adsManager.subscribe, adsManager.get);
  const remote = useAdsRemote();
  const { age, parentAds } = useAccords(), teen = useTeenAds();
  const adsAge = Accords.publicitePermise({ age_band: age, parent_ads: parentAds }, teen);
  // Google is set for one account at a time: until it is set for this one, no ad.
  const mine = state.teen === teen;
  const enabled = remote.banners;
  const interstitial = remote.interstitial;
  return useMemo(
    () => ({
      enabled,
      interstitial,
      now: Date.now(),
      premium: !!profile?.is_elite,
      profileKnown: profile !== undefined && profile !== null,
      adsAge,
      teen,
      consent: mine && state.canRequestAds,
      sdkReady: mine && state.phase === "ready",
      online,
      sessionActive: effort || tutorial || !draft.ready || draft.timer.started !== null || draft.timer.elapsed > 0,
      busy: false,
    }),
    [enabled, interstitial, adsAge, teen, mine, profile, online, effort, state, tutorial, draft.ready, draft.timer.started, draft.timer.elapsed],
  );
}

/** Starts consent + SDK once a placement could be shown (free account, rights known, age said, no effort). Never for Premium: they do not even see the consent form. */
export function useAdsStart(c: Context & { enabled: boolean }) {
  const wanted = c.enabled && c.profileKnown && !c.premium && c.adsAge && !c.sessionActive;
  useEffect(() => {
    if (wanted) adsManager.start(c.teen === true).catch(() => {});
  }, [wanted, c.teen]);
}

/** 13 and 14, the free version: the ads that wait for the answer of a parent. Nothing is asked to Google to know it. */
export function useParentAsked(): boolean {
  const teen = useTeenAds(), banners = useAdsRemote().banners, rewarded = useRewardedRemote(), profile = useProfile().data;
  return teen && (banners || rewarded) && !!profile && !profile.is_elite;
}

export const verdictFor = (c: Context & { enabled: boolean }): Verdict => (c.enabled ? bannerAllowed(c) : { ok: false, why: "ads-off" });
