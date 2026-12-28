/* F39 — the lake of the welcome screen without its route, computed from open terrain (core/images.ts): on a screen that has nothing of the person to show, and
   on the picture they send. Never a place of theirs, never a word on it. */
import { Image, View } from "react-native";
import { vueLac } from "../core/images";
import { modeActuel } from "../theme/mode";
import { radius } from "../theme/tokens";

export function Lac({ height = 180, width = "100%", rounded = true }: { height?: number | "100%"; width?: number | "100%"; rounded?: boolean }) {
  return (
    <View style={{ width, height, overflow: "hidden", borderRadius: rounded ? radius.r3 : 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={vueLac[modeActuel()]} style={{ width: "100%", height: "100%" }} resizeMode="cover" fadeDuration={0} />
    </View>
  );
}
