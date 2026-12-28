import { NavigationContainer, type NavigationState, type Theme } from "@react-navigation/native";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { Appearance, AppState } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import "./core";
import { GpsAccountGuard } from "./components/GpsAccountGuard";
import { ChoisirNom } from "./components/ChoisirNom";
import { DialogHost, openRoute } from "./components/Dialog";
import { OfflineVoice } from "./components/OfflineBanner";
import { PickerHost } from "./components/Picker";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { AgeNotice } from "./components/AgeNotice";
import { UpdateNotice } from "./components/UpdateNotice";
import { ToastProvider } from "./components/Toast";
import { AuthProvider } from "./data/auth";
import { IosAdsClock } from "./ads/IosAdsClock";
import { BillingRecovery } from "./data/BillingRecovery";
import { toucher } from "./lib/calme";
import { persister, PERSIST_BUSTER, queryClient, shouldPersist } from "./data/queryClient";
import { ModelesSync } from "./data/modeles";
import { TracesSync } from "./data/traces";
import { CarteSync } from "./data/carte";
import { SyncManager } from "./data/SyncManager";
import "./lib/network";
import "./lib/prefsLocal";
import { linking } from "./navigation/linking";
import { RootNavigator } from "./navigation/RootNavigator";
import { loadApparence, relireApparence, useMode } from "./theme/apparence";
import { modeActuel } from "./theme/mode";
import { spaceOfRoute } from "./theme/space";
import { colors, fonts } from "./theme/tokens";
import { AtlasSync } from "./data/atlas";
import { LiveSync } from "./data/live";
import { loadLocalePreference, refreshDeviceLocale, useLocale } from "./i18n";

// C2: the player's language choice (Réglages › Langue) is read during the splash screen.
loadLocalePreference().catch(() => {});
// F39 : clair, sombre ou comme le téléphone, lu au même moment.
loadApparence().catch(() => {});

/** Un écran où l'on enregistre ou où l'on écrit garde son mode : le téléphone qui passe au sombre à la tombée du jour ne le redessine pas sous le doigt. */
const OCCUPES = new Set(["GpsRecord", "LiveSession", "SessionForm", "SessionEdit", "SessionResult", "RoutePlanner", "ModeleEdit", "Login", "Signup", "Onboarding", "Feedback", "CrewTalk", "CoachTalk"]);

SplashScreen.preventAutoHideAsync().catch(() => {});

const theme = (): Theme => ({
  dark: modeActuel() === "sombre",
  colors: { primary: colors.cy, background: colors.bg, card: colors.bg1, text: colors.tx, border: colors.line, notification: colors.am },
  fonts: {
    regular: { fontFamily: fonts.text, fontWeight: "400" },
    medium: { fontFamily: fonts.textSemi, fontWeight: "600" },
    bold: { fontFamily: fonts.textSemi, fontWeight: "700" },
    heavy: { fontFamily: fonts.textSemi, fontWeight: "800" },
  },
});

export default function App() {
  /* C2: a language change re-creates the navigation tree (titles, tab labels, every screen re-reads its sentences) and
     puts the player back on the screen they were on; the phone's own language is re-read when the app comes back. */
  const locale = useLocale(), mode = useMode();
  const navState = useRef<NavigationState | undefined>(undefined);
  useEffect(() => {
    const suivre = () => { if (!OCCUPES.has(openRoute(navState.current) ?? "")) relireApparence(); };
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") { refreshDeviceLocale(); suivre(); } });
    const telephone = Appearance.addChangeListener(suivre);
    return () => { sub.remove(); telephone.remove(); };
  }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }} onStartShouldSetResponderCapture={toucher}>
      <SafeAreaProvider>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{ persister, buster: PERSIST_BUSTER, maxAge: 30 * 24 * 3600_000, dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === "success" && shouldPersist(q.queryKey) } }}
        >
          <AuthProvider>
            <ToastProvider>
              <NavigationContainer key={`${locale}:${mode}`} theme={theme()} linking={linking} initialState={navState.current} onStateChange={(st) => { navState.current = st; if (!OCCUPES.has(openRoute(st) ?? "")) relireApparence(); }}>
                <StatusBar style={mode === "sombre" ? "light" : "dark"} />
                <SyncManager />
                <ModelesSync />
                <TracesSync />
                <CarteSync />
                <BillingRecovery />
                <IosAdsClock />
                <GpsAccountGuard />
                <LiveSync />
                <AtlasSync />
                <OfflineVoice />
                <UpdateNotice />
                <AgeNotice />
                <ErrorBoundary screen={() => openRoute(navState.current)}>
                  <RootNavigator />
                </ErrorBoundary>
              </NavigationContainer>
              <DialogHost here={() => spaceOfRoute(openRoute(navState.current))} />
              <PickerHost />
              <ChoisirNom />
            </ToastProvider>
          </AuthProvider>
        </PersistQueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
