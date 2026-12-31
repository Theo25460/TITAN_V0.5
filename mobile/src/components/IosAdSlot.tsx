/* E3 — the occasional ad of the iPhone app (owner decision of 8 December 2026). Rendered by the three compatible screens
   (dashboard, statistics, activity feed) at a stable place of their content; almost always renders nothing.
   - An ad is only ASKED when the athlete ARRIVES on the screen (focus gained) and the single clock says a window is open
     (src/ads/iosCadence.ts): one ad per window for the whole app, never one per screen, never pushed onto a screen being read.
   - Never for TITAN+, Coach or Coach Ultra, never while the rights are unknown, never without the consent Google's form gives,
     never offline, never during a session, a timer, a recording or the guided tour (same policy as Android, src/ads/policy.ts).
   - Dashboard: a native card, clearly labelled, or the adaptive banner when the last native request found nothing.
     Statistics: the adaptive banner. Feed: a native card.
   - A banner stays for its visibility window (25 s by default) then leaves; its place is kept until the athlete leaves the screen
     so nothing moves under the finger. Everything is destroyed when the screen is left. No refresh, no retry loop.
   - Space is reserved only while the ad loads (6 s at most). When Google has none, the card of TITAN+ takes this window (HouseAd.tsx).
   - An account of 13 or 14, or without a declared age, has that card at the same pace, and nothing is asked to Google for it.
   Clicks, the AdChoices mark and impression counting belong to Google's SDK: TITAN draws no fake button and wraps nothing. */
import { useIsFocused } from "@react-navigation/native";
import { memo, useEffect, useId, useRef, useState } from "react";
import { Image, LayoutAnimation, StyleSheet, View } from "react-native";
import { IOS_ADS_BUILD, iosUnitId, type IosAdScreen, type IosAdUnit } from "../ads/iosAdIds";
import { IOS_CADENCE, iosCadence } from "../ads/iosCadence";
import { houseClosed } from "../ads/house";
import { bannerAllowed, houseAllowed } from "../ads/policy";
import { iosBannerParts, loadIosNative, type IosNativeHandle } from "../ads/sdk";
import { useAdContext, useAdsStart } from "../ads/useAds";
import { t } from "../i18n";
import { colors, radius, space } from "../theme/tokens";
import { useOwner } from "../data/auth";
import { HouseCard } from "./HouseAd";
import { T } from "./Text";

const LOAD_TIMEOUT_MS = 6000;
/** Per screen: did the last native request find nothing? Then the dashboard's next opportunity tries its banner. */
const nativeMissed: Partial<Record<IosAdScreen, boolean>> = {};
export const _resetIosAdSlotsForTests = () => { for (const k of Object.keys(nativeMissed)) delete nativeMissed[k as IosAdScreen]; };

function unitFor(screen: IosAdScreen): IosAdUnit {
  if (screen === "statistics") return "statisticsBanner";
  if (screen === "feed") return "feedNative";
  return nativeMissed.dashboard ? "dashboardBanner" : "dashboardNative";
}

type Shown =
  | { kind: "none" }
  | { kind: "house" }
  | { kind: "loading"; unit: IosAdUnit; unitId: string }
  | { kind: "banner"; unitId: string; height: number; visible: boolean }
  | { kind: "native"; handle: IosNativeHandle };

/** A build without iPhone ads renders nothing and touches nothing: no navigation hook, no server flag, no SDK. */
export const IosAdSlot = memo(function IosAdSlot({ screen }: { screen: IosAdScreen }) {
  return IOS_ADS_BUILD ? <IosAdSlotLive screen={screen} /> : null;
});

const IosAdSlotLive = memo(function IosAdSlotLive({ screen }: { screen: IosAdScreen }) {
  const c = useAdContext(), owner = useOwner();
  useAdsStart(c);
  const focused = useIsFocused();
  const id = `${screen}-${useId()}`;
  const [shown, setShown] = useState<Shown>({ kind: "none" });
  const allowed = useRef(false), house = useRef({ first: false, after: false });
  allowed.current = c.enabled && bannerAllowed({ ...c, now: Date.now() }).ok;
  // `first`: our card and nothing else. `after`: our card, once Google was asked and gave nothing. Closed today, neither.
  const open = c.enabled && !houseClosed.has(owner, screen);
  house.current = { first: open && !allowed.current && houseAllowed(c).ok, after: open && houseAllowed(c, true).ok };
  const live = useRef<{ handle: IosNativeHandle | null; timers: ReturnType<typeof setTimeout>[]; offs: (() => void)[] }>({ handle: null, timers: [], offs: [] });

  const missed = useRef<() => void>(() => undefined), bannerCame = useRef(false);

  // The opportunity is the ARRIVAL on the screen, and nothing else: conditions that become true later do not pop an ad in.
  useEffect(() => {
    if (!focused) return;
    const state = live.current;
    let alive = true;
    const collapse = () => {
      if (!alive) return;
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setShown({ kind: "none" });
    };
    /** Google has nothing: our card takes the window, or the window is given back. */
    const instead = () => {
      if (!alive || iosCadence.holder() !== id) return;
      if (!house.current.after) { iosCadence.release(id); return collapse(); }
      iosCadence.impression(id);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setShown({ kind: "house" });
    };
    missed.current = instead;
    const giveUp = (native: boolean) => {
      if (native) nativeMissed[screen] = true;
      instead();
    };
    if (house.current.first && iosCadence.claim(id)) instead();
    else if (allowed.current && iosCadence.claim(id)) {
      const unit = unitFor(screen);
      const unitId = iosUnitId(unit);
      if (!unitId) {
        // Live build without a valid id for this unit: nothing is requested for it (IOS_OWNER_HANDOFF.md).
        instead();
      } else if (unit === "dashboardNative" || unit === "feedNative") {
        setShown({ kind: "loading", unit, unitId });
        state.timers.push(setTimeout(() => { if (alive && !state.handle) giveUp(true); }, LOAD_TIMEOUT_MS));
        loadIosNative(unitId).then(
          (handle) => {
            if (!alive || iosCadence.holder() !== id) return handle.destroy();
            state.handle = handle;
            nativeMissed[screen] = false;
            state.offs.push(handle.onImpression(() => iosCadence.impression(id)));
            setShown({ kind: "native", handle });
          },
          () => { if (alive && iosCadence.holder() === id) giveUp(true); },
        );
      } else {
        if (screen === "dashboard") nativeMissed.dashboard = false; // the banner had its turn: the native card is preferred again
        bannerCame.current = false;
        setShown({ kind: "loading", unit, unitId });
        state.timers.push(setTimeout(() => { if (alive && !bannerCame.current) instead(); }, LOAD_TIMEOUT_MS));
      }
    }
    return () => {
      // The screen is left: the ad goes with it, whatever its state. An ad that never showed costs the next request a back-off.
      alive = false;
      state.timers.forEach(clearTimeout);
      state.timers = [];
      state.offs.forEach((off) => off());
      state.offs = [];
      state.handle?.destroy();
      state.handle = null;
      iosCadence.release(id);
      setShown({ kind: "none" });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused, id, screen]);

  // A right acquired or a session started while an ad is on screen removes it at once.
  const ok = shown.kind === "house" ? house.current.after : allowed.current;
  useEffect(() => {
    if (ok || shown.kind === "none") return;
    live.current.handle?.destroy();
    live.current.handle = null;
    iosCadence.release(id);
    setShown({ kind: "none" });
  }, [ok, shown.kind, id]);

  if (shown.kind === "none" || !ok) return null;

  if (shown.kind === "house") return <HouseCard place={screen} testID={`house-${screen}`} />;

  if (shown.kind === "native") {
    const { ad, parts } = shown.handle;
    const { NativeAdView, NativeAsset, NativeMediaView, types } = parts;
    const video = !!ad.mediaContent?.hasVideoContent;
    return (
      <NativeAdView nativeAd={shown.handle.ad} style={styles.card} testID={`ios-ad-${screen}`}>
        <T variant="caption" tone="faint" style={styles.label} accessibilityRole="text">{t("common.ad")}</T>
        <View style={styles.row}>
          {ad.icon?.url ? (
            <NativeAsset assetType={types.ICON}>
              <Image source={{ uri: ad.icon.url }} style={styles.icon} accessibilityIgnoresInvertColors />
            </NativeAsset>
          ) : null}
          <View style={{ flex: 1, gap: 2 }}>
            <NativeAsset assetType={types.HEADLINE}>
              <T variant="bodyStrong" numberOfLines={2}>{ad.headline}</T>
            </NativeAsset>
            {ad.advertiser ? (
              <NativeAsset assetType={types.ADVERTISER}>
                <T variant="caption" tone="faint" numberOfLines={1}>{ad.advertiser}</T>
              </NativeAsset>
            ) : null}
          </View>
        </View>
        {ad.body ? (
          <NativeAsset assetType={types.BODY}>
            <T variant="small" tone="muted" numberOfLines={3}>{ad.body}</T>
          </NativeAsset>
        ) : null}
        {/* A video ad must have its media view (at least 120 × 120 pt); an image-only ad keeps the compact card. */}
        {video ? <NativeMediaView style={[styles.media, { aspectRatio: ad.mediaContent?.aspectRatio && ad.mediaContent.aspectRatio > 0 ? ad.mediaContent.aspectRatio : 16 / 9 }]} /> : null}
        {ad.callToAction ? (
          <NativeAsset assetType={types.CALL_TO_ACTION}>
            <T variant="bodyStrong" tone="accent" style={styles.cta} numberOfLines={1}>{ad.callToAction}</T>
          </NativeAsset>
        ) : null}
      </NativeAdView>
    );
  }

  if (shown.kind === "loading" && (shown.unit === "dashboardNative" || shown.unit === "feedNative")) {
    return <View style={[styles.card, { minHeight: 96 }]} testID={`ios-ad-${screen}-loading`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
  }

  // Banner: loading (space reserved), visible, or ended (its place is kept, empty, until the screen is left).
  const unitId = shown.unitId;
  const height = shown.kind === "banner" ? shown.height : 60;
  if (shown.kind === "banner" && !shown.visible) return <View style={{ height: height + 22 }} testID={`ios-ad-${screen}-ended`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
  let parts: ReturnType<typeof iosBannerParts>;
  try {
    parts = iosBannerParts();
  } catch {
    return null; // native module unavailable: the time to load runs out, then our card takes the place
  }
  const { BannerAd, size, request } = parts;
  return (
    <View accessible accessibilityLabel={t("common.ad")} style={[styles.card, { minHeight: height + 22, alignItems: "center" }]} testID={`ios-ad-${screen}`}>
      <T variant="caption" tone="faint" style={styles.label}>{t("common.ad")}</T>
      <BannerAd
        unitId={unitId}
        size={size}
        maxHeight={90}
        requestOptions={request}
        onAdLoaded={(d?: { height?: number }) => {
          if (iosCadence.holder() !== id) return;
          bannerCame.current = true;
          iosCadence.impression(id);
          const h = Math.min(90, Math.max(50, d?.height ?? 60));
          setShown({ kind: "banner", unitId, height: h, visible: true });
          // The visibility window: the banner leaves, its place stays until the athlete leaves the screen (nothing moves under the finger).
          live.current.timers.push(setTimeout(() => setShown((s) => (s.kind === "banner" ? { ...s, visible: false } : s)), IOS_CADENCE.bannerVisibleMs));
        }}
        onAdFailedToLoad={() => {
          if (iosCadence.holder() === id && !bannerCame.current) missed.current();
          else if (iosCadence.holder() === id) { iosCadence.release(id); LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setShown({ kind: "none" }); }
        }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  card: { borderRadius: radius.r3, backgroundColor: colors.bg2, padding: space.s3, gap: space.s2, overflow: "hidden" },
  label: { alignSelf: "flex-start" },
  row: { flexDirection: "row", alignItems: "center", gap: space.s3 },
  icon: { width: 44, height: 44, borderRadius: radius.r2 },
  media: { width: "100%", minHeight: 120, borderRadius: radius.r2 },
  cta: { alignSelf: "flex-start", minHeight: 44, textAlignVertical: "center", paddingVertical: 10 },
});
