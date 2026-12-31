import { NavigationContext } from "@react-navigation/native";
import { createContext, memo, useContext, useEffect, useState } from "react";
import { LayoutAnimation, Platform, View } from "react-native";
import { bannerUnit, type Placement } from "../ads/adIds";
import { bannerParts } from "../ads/sdk";
import { houseVerdictFor, useAdContext, useAdsStart, verdictFor } from "../ads/useAds";
import { colors, radius, space } from "../theme/tokens";
import { HouseCard } from "./HouseAd";
import { IosAdSlot } from "./IosAdSlot";
import { T } from "./Text";
import { t } from "../i18n";

/** A discreet, clearly labelled, inline adaptive banner. Nothing is rendered unless the whole policy allows it (free account,
    consent given, SDK ready, online, no effort in progress). Space is reserved only while the ad is loading (6 s at most), then the card
    of TITAN+ takes the place Google left empty (HouseAd.tsx). An account of 13 or 14, or without a declared age, sees that card and
    nothing else: Google is asked nothing. Premium accounts never see this component's output. */
const IOS_SCREEN = { hq: "dashboard", stats: "statistics", journal: "feed" } as const;

/** False around a view that stays mounted but hidden (the segments of Progrès): no advertisement is asked, shown or kept there. */
export const AdVisible = createContext(true);

/** A link can open a screen with the Accueil already built under it: no advertisement is asked for a screen nobody has seen yet. Once it has
    been seen, a screen laid above changes nothing. */
function useSeen() {
  const navigation = useContext(NavigationContext);
  const [seen, setSeen] = useState(() => navigation?.isFocused() ?? true);
  useEffect(() => {
    if (seen || !navigation) return;
    if (navigation.isFocused()) return setSeen(true);
    return navigation.addListener("focus", () => setSeen(true));
  }, [navigation, seen]);
  return seen;
}

/** Android: the banner below. iPhone (E3): the same three screens host at most one occasional ad per window (IosAdSlot). */
export const AdBanner = memo(function AdBanner({ placement }: { placement: Placement }) {
  const seen = useSeen();
  if (!useContext(AdVisible)) return null;
  if (Platform.OS === "ios") return <IosAdSlot screen={IOS_SCREEN[placement]} />; // it follows the screen in front by itself
  return seen ? <AndroidBanner placement={placement} /> : null;
});

const AndroidBanner = memo(function AndroidBanner({ placement }: { placement: Placement }) {
  const c = useAdContext();
  useAdsStart(c);
  const ok = verdictFor(c).ok;
  const [state, setState] = useState<"loading" | "shown" | "none">("loading");
  const [h, setH] = useState(60);
  useEffect(() => {
    if (!ok) return;
    setState("loading");
    const t = setTimeout(() => setState((s) => (s === "loading" ? "none" : s)), 6000);
    return () => clearTimeout(t);
  }, [ok, placement]);
  const house = houseVerdictFor(c, ok && state === "none").ok ? <HouseCard place={placement} testID={`house-${placement}`} /> : null;
  if (!ok || state === "none") return house;
  let parts: ReturnType<typeof bannerParts>;
  try {
    parts = bannerParts();
  } catch {
    return houseVerdictFor(c, true).ok ? <HouseCard place={placement} testID={`house-${placement}`} /> : null; // native module unavailable
  }
  const { BannerAd, size } = parts;
  const collapse = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setState("none");
  };
  return (
    <View
      accessible
      accessibilityLabel={t("common.ad")}
      importantForAccessibility="yes"
      style={{ minHeight: state === "loading" ? 60 : h + 22, borderRadius: radius.r3, backgroundColor: colors.bg2, paddingHorizontal: space.s2, paddingBottom: space.s2, overflow: "hidden", alignItems: "center" }}
      testID={`ad-${placement}`}
    >
      <T variant="caption" tone="faint" style={{ alignSelf: "flex-start", paddingVertical: 2 }}>
        {t("common.ad")}
      </T>
      <BannerAd
        unitId={bannerUnit(placement)}
        size={size}
        maxHeight={90}
        requestOptions={{ requestNonPersonalizedAdsOnly: false }}
        onAdLoaded={(d?: { height?: number }) => {
          if (d?.height) setH(Math.min(90, Math.max(50, d.height)));
          setState("shown");
        }}
        onSizeChange={(d) => d?.height && setH(Math.min(90, Math.max(50, d.height)))}
        onAdFailedToLoad={collapse}
      />
    </View>
  );
});
