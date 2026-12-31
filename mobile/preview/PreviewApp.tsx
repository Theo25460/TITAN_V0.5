/* Preview only (TITAN_PREVIEW=1, web): the real navigator and screens on fixtures, opened on the screen named in the URL. */
import "./boot";
import "./ResultCases";
import { createNavigationContainerRef, DarkTheme, NavigationContainer, type Theme } from "@react-navigation/native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import "../src/core";
import { Demonstration, readPlace } from "../demo/Demonstration";
import { Gallery } from "./Gallery";
import { STORY_CASES, StoryPreview } from "./StoryCases";
import { ChoisirNom } from "../src/components/ChoisirNom";
import { DialogHost } from "../src/components/Dialog";
import { NOM_PROVISOIRE } from "../src/lib/nom";
import { PickerHost } from "../src/components/Picker";
import { ToastProvider } from "../src/components/Toast";
import { RootNavigator, stackOptions } from "../src/navigation/RootNavigator";
import { colors, fonts } from "../src/theme/tokens";
import { _setPedometerForTests, createPedometer } from "../src/lib/pedometer";
import { localDay } from "../src/lib/steps";
import { flagsKey } from "../src/data/flags";
import { keys } from "../src/data/hooks";
import { loadLive, refreshLiveFlag } from "../src/data/live";
import { queryClient } from "../src/data/queryClient";
import { atlas } from "./atlas";
import { aventure } from "./aventure";
import { CAIRN, COMMUNE, MEME } from "./commune";
import { memoryKey } from "../src/data/coachMemory";
import { coaching, drapeauxCoach, memoire } from "./coach";
import { CRETE, drapeauxCrete } from "./crete";
import { adventure, logs, profile, social } from "./fixtures";
import { LABO } from "./laboServeur";
import type { OfflineRouteMeta } from "../src/lib/routeLibrary";
import { openCarte } from "../src/data/carte";
import { decodeTrack } from "../src/lib/gpsTrack";
import { CARTE, id, traceApercu } from "./carte";
import { traceInventee } from "./trace";
import { oublierAnnoncesPourLesEssais } from "../src/data/annonces";
import { setCoverage } from "../src/data/historyCoverage";
import { avant } from "../test-fixtures/village";
import { ANALYSE, COURRIER, JOURNAL, OWNER, previewState, REPERES, SOIN, TRACE_AMIS } from "./state";
import { choisirFiltre } from "../src/lib/progresFiltre";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { _setAppleIapForTests, IOS_PLANS } from "../src/lib/appleBilling";
import { TitanPlusIos } from "../src/screens/settings/TitanPlusIos";

// #QG&state=steps: TITAN's own step counter switched on, with a simulated sensor that keeps walking, so the live card and the steps screen can be reviewed.
if (typeof window !== "undefined" && window.location.hash.includes("state=steps")) {
  const BOOT = Date.now() - 6 * 3_600_000;
  let total = 50_000;
  const days: Record<string, number> = {};
  const week = [7420, 10380, 6120, 8890, 12040, 5230];
  week.forEach((n, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (week.length - i));
    days[localDay(d)] = n;
  });
  days[localDay(new Date())] = 6482;
  const t0 = Date.now() - 8 * 86_400_000;
  window.localStorage.setItem("titan.pedometer.v1:owner-a", JSON.stringify({ v: 1, boot: BOOT, last: total, lastAt: Date.now(), days, est: {}, firstAt: t0 }));
  window.localStorage.setItem("titan.pedometer-on.v1:owner-a", "true");
  window.localStorage.setItem("titan.steps-goal.v1:owner-a", "8000");
  const subs = new Set<(e: { total: number; at: number }) => void>();
  setInterval(() => { total += 3; subs.forEach((f) => f({ total, at: Date.now() })); }, 1200);
  _setPedometerForTests(createPedometer(
    { isAvailable: () => true, bootEpochMs: () => BOOT, readTotalAsync: async () => total, addListener: (_e, cb) => { subs.add(cb); return { remove: () => subs.delete(cb) }; } },
    { check: async () => true, request: async () => "granted" },
  ));
}

// « En direct » is open in production (screens.live): the preview shows it open too, with the session this browser keeps, if any.
queryClient.setQueryData(flagsKey("owner-a"), { flags: { "screens.live": true, "screens.seasons": true, "screens.laboratoire": LABO, ...(atlas ? { "screens.atlas": true } : {}), ...(COMMUNE ? { "screens.cordee_commune": true } : {}), ...(TRACE_AMIS || previewState.params.cordee === "traces" ? { "screens.traces_amis": true } : {}), ...(CAIRN ? { "screens.cairn": true } : {}), ...(MEME ? { "screens.meme_seance": true } : {}), ...drapeauxCoach, ...drapeauxCrete } });
void refreshLiveFlag("owner-a");
void loadLive("owner-a");

// #TitanPlusIos: the App Store purchase page of the iPhone build (App Review screenshot of the subscriptions), with a fake StoreKit
// returning the three monthly subscriptions at the prices set in App Store Connect. Nothing is bought, nothing leaves the page.
const IOS_PLUS = previewState.route === "TitanPlusIos";
const IOS_PRICES = ["4,99 €", "19,99 €", "39,99 €"];
if (IOS_PLUS) {
  const none = async () => undefined;
  _setAppleIapForTests({
    initConnection: async () => true,
    fetchProducts: async () => IOS_PLANS.map((p, i) => ({ id: p.id, displayPrice: IOS_PRICES[i]!, subscriptionPeriodUnitIOS: "month" as const, subscriptionPeriodNumberIOS: "1" })),
    // plus=1 : cet identifiant Apple a déjà Coach Ultra (résilier, changer d'offre).
    getAvailablePurchases: async () => (previewState.params.plus === "1" ? [{ productId: IOS_PLANS[2]!.id, purchaseToken: "apercu", purchaseState: "purchased", appAccountToken: "owner-a" }] : []),
    requestPurchase: none, finishTransaction: none, deepLinkToSubscriptions: none,
    purchaseUpdatedListener: () => ({ remove() {} }), purchaseErrorListener: () => ({ remove() {} }),
  });
}
const IosStack = createNativeStackNavigator();
const IosPlus = () => <TitanPlusIos onStats={() => undefined} />;

const TABS = ["QG", "Progress", "Record", "Adventure", "Community"];
const ref = createNavigationContainerRef();
// The routes and the points read this browser's storage; the account answers with the routes this browser keeps, nothing else.
const parcours = ["Routes", "Places", "RoutePlanner"].includes(previewState.route);
const client = new QueryClient({ defaultOptions: { queries: { enabled: aventure || COMMUNE || parcours || coaching || ANALYSE || CARTE || CRETE } } });
if (parcours && typeof window !== "undefined") {
  const gardes = JSON.parse(window.localStorage.getItem("titan.route-offline-index.v1:owner-a") ?? "[]") as OfflineRouteMeta[];
  client.setQueryDefaults(["routes", "owner-a", "library"], { staleTime: Infinity });
  client.setQueryData(["routes", "owner-a", "library"], { legacy: false, routes: gardes.map((c) => ({ ...c, title: c.name, startedAt: new Date(c.savedAt).toISOString(), durationS: 0, nameOnPhone: false })) });
}
if (JOURNAL) client.setQueryData(flagsKey("owner-a"), { flags: { "screens.live": true, "screens.seasons": true, "screens.hameau": true, "screens.personnage": true, "screens.trouvailles": true } });
// The bell and the portrait read what the phone already holds: the preview puts the same fixtures there.
if (!previewState.empty) {
  // #Friends&state=noname: an account that has not chosen its name yet (ENT-02), so the question before a first gesture can be reviewed.
  client.setQueryData(keys.profile("owner-a"), typeof window !== "undefined" && window.location.hash.includes("state=noname") ? { ...profile, username: NOM_PROVISOIRE } : profile);
  client.setQueryData(keys.adventure("owner-a"), adventure);
  if (!COMMUNE) client.setQueryData(keys.social("owner-a"), social);
  if (memoire) client.setQueryData(memoryKey("owner-a"), memoire);
  const course = logs.find((l) => l.sport === "running");
  if (course) client.setQueryData(["routes", "owner-a", "event", course.client_event_id], CARTE ? { id: id(0), track: decodeTrack(traceApercu()), doc: traceApercu() } : { id: "apercu", track: traceInventee(course) });
}
if (SOIN) for (const c of [client, queryClient]) c.setQueryData(flagsKey(OWNER), { flags: { "screens.village": true } });
if (COURRIER) {
  setCoverage(OWNER, { complete: true } as NonNullable<Parameters<typeof setCoverage>[1]>);
  oublierAnnoncesPourLesEssais([{ id: "a", title: "Le village est ouvert", message: "Il t’attend dans l’Aventure.\nBonne visite.", type: "info", placement: "mailbox", starts_at: `${avant(1)}T08:00:00Z`, is_active: true }]);
}
openCarte(CARTE);
const theme = (): Theme => ({
  ...DarkTheme,
  colors: { ...DarkTheme.colors, primary: colors.cy, background: colors.bg, card: colors.bg1, text: colors.tx, border: colors.line, notification: colors.am },
  fonts: {
    regular: { fontFamily: fonts.text, fontWeight: "400" },
    medium: { fontFamily: fonts.textSemi, fontWeight: "600" },
    bold: { fontFamily: fonts.textSemi, fontWeight: "700" },
    heavy: { fontFamily: fonts.textSemi, fontWeight: "800" },
  },
});

function open() {
  const { route } = previewState;
  // The share preview takes a whole request (not URL strings): #ShareStory?case=gps picks one of the story cases.
  if (REPERES && previewState.params.sport) choisirFiltre(OWNER, { sport: previewState.params.sport });
  // #SessionDetail?sport=running : la dernière séance de ce sport.
  if (route === "SessionDetail" && previewState.params.sport) previewState.params.id = logs.find((l) => l.sport === previewState.params.sport)?.id ?? "";
  const params = route === "ShareStory" ? (STORY_CASES[previewState.params.case ?? "gps"] ?? STORY_CASES.gps).request : previewState.params;
  const nav = ref as unknown as { navigate: (name: string, params?: object) => void };
  if (previewState.signedOut) {
    nav.navigate(route, params);
  } else if (TABS.includes(route)) nav.navigate("Tabs", { screen: route, params });
  else nav.navigate(route, params);
  setTimeout(() => document.body.setAttribute("data-preview-ready", "1"), 600);
}

export default function PreviewApp() {
  const [loaded] = useFonts({
    [fonts.text]: require("../assets/fonts/TitanText-Regular.ttf"),
    [fonts.textMedium]: require("../assets/fonts/TitanText-Medium.ttf"),
    [fonts.textSemi]: require("../assets/fonts/TitanText-SemiBold.ttf"),
    [fonts.number]: require("../assets/fonts/TitanNumber-Medium.ttf"),
  });
  if (!loaded) return null;
  if (previewState.route === "Crests") return <Gallery />;
  if (previewState.route === "Story") return <StoryPreview name={previewState.params.case ?? "gps"} style={previewState.params.style} />;
  // #Demonstration?lieu=qg/commandes/1: the shared components of lot L0 (demo/Demonstration.tsx).
  const place = previewState.route === "Demonstration" ? readPlace(previewState.params.lieu) : null;
  if (place) return <SafeAreaProvider><Demonstration place={place} /></SafeAreaProvider>;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 412, height: 915 }, insets: { top: 32, bottom: 0, left: 0, right: 0 } }}>
        <QueryClientProvider client={client}>
          <ToastProvider>
            <NavigationContainer ref={ref} theme={theme()} onReady={open}>
              {IOS_PLUS ? (
                <IosStack.Navigator screenOptions={stackOptions()}>
                  <IosStack.Screen name="TitanPlusIos" component={IosPlus} options={{ title: "TITAN+" }} />
                </IosStack.Navigator>
              ) : <RootNavigator />}
            </NavigationContainer>
            <DialogHost />
            <PickerHost />
            <ChoisirNom />
          </ToastProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
