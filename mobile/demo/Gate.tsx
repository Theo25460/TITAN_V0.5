/* Test builds only (EXPO_PUBLIC_TITAN_DEMO=1, see index.ts): titan://demonstration/<space>/<view>/<page> on Android, the launch argument
   « -titanDemonstration <space>/<view>/<page> » on the iOS simulator (which asks a question before following a link). Without either, the
   real application opens. */
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { Linking, Platform, Settings, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import App from "../src/App";
import "../src/core";
import { colors } from "../src/theme/tokens";
import { Demonstration, readPlace, type Place } from "./Demonstration";

export default function Gate() {
  const [place, setPlace] = useState<Place | null | undefined>(() => (Platform.OS === "ios" ? readPlace(Settings.get("titanDemonstration")) ?? undefined : undefined));
  useEffect(() => {
    if (place === undefined) Linking.getInitialURL().then((url) => setPlace(readPlace(url)), () => setPlace(null));
    const sub = Linking.addEventListener("url", ({ url }) => { const next = readPlace(url); if (next) setPlace(next); });
    return () => sub.remove();
  }, [place]);
  useEffect(() => { if (place) SplashScreen.hideAsync().catch(() => {}); }, [place]);
  if (place === undefined) return null;
  if (!place) return <App />;
  return <SafeAreaProvider><View style={{ flex: 1, backgroundColor: colors.bg }}><Demonstration place={place} /></View></SafeAreaProvider>;
}
