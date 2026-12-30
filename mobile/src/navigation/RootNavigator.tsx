import { NavigationContainerRefContext } from "@react-navigation/native";
import { createNativeStackNavigator, type NativeStackNavigationOptions } from "@react-navigation/native-stack";
import * as SplashScreen from "expo-splash-screen";
import { useContext, useEffect, useRef } from "react";
import { SharedFileGate } from "../components/SharedFileGate";
import { useAccords } from "../data/accords";
import { useAuth } from "../data/auth";
import { prefsOf, useProfile } from "../data/hooks";
import { colors, fonts, textStyles } from "../theme/tokens";
import { AgeScreen } from "../screens/auth/AgeScreen";
import { ForgotScreen } from "../screens/auth/ForgotScreen";
import { LoginScreen } from "../screens/auth/LoginScreen";
import { OnboardingScreen } from "../screens/auth/OnboardingScreen";
import { SignupScreen } from "../screens/auth/SignupScreen";
import { WelcomeScreen } from "../screens/auth/WelcomeScreen";
import { SentiersScreen, WorldScreen } from "../screens/adventure/WorldScreen";
import { CarnetScreen } from "../screens/adventure/CarnetScreen";
import { HistoireScreen } from "../screens/atlas/Histoire";
import { MondeScreen } from "../screens/atlas/Monde";
import { HameauScreen } from "../screens/hameau/Hameau";
import { TrouvaillesScreen } from "../screens/trouvailles/Trouvailles";
import { PersonnageScreen } from "../screens/atlas/Personnage";
import { SacScreen } from "../screens/atlas/Sac";
import { EncountersScreen } from "../screens/adventure/EncountersScreen";
import { ClubScreen } from "../screens/community/ClubScreen";
import { CordeeScreen } from "../screens/community/CordeeScreen";
import { CairnScreen } from "../screens/commune/Cairn";
import { FriendsScreen } from "../screens/community/FriendsScreen";
import { CrewTalkScreen, TeamScreen } from "../screens/community/TeamScreen";
import { SortieScreen } from "../screens/commune/Sorties";
import { RetroScreen } from "../screens/progress/RetroScreen";
import { SaveAccountScreen } from "../screens/settings/SaveAccountScreen";
import { CapsuleScreen } from "../screens/profile/CapsuleScreen";
import { HistoryImportScreen } from "../screens/settings/HistoryImportScreen";
import { ReminderSync } from "../data/ReminderSync";
import { JournalScreen } from "../screens/progress/JournalScreen";
import { ComparaisonScreen } from "../screens/planning/ComparaisonScreen";
import { ObjectifsScreen } from "../screens/planning/ObjectifsScreen";
import { PlanningScreen } from "../screens/planning/PlanningScreen";
import { ProgrammeNouveauScreen } from "../screens/planning/ProgrammeNouveauScreen";
import { ProgrammeScreen } from "../screens/planning/ProgrammeScreen";
import { ProgrammesScreen } from "../screens/planning/ProgrammesScreen";
import { RecordPageScreen } from "../screens/progress/RecordPageScreen";
import { RecordsScreen } from "../screens/progress/RecordsScreen";
import { AtelierScreen } from "../screens/profile/AtelierScreen";
import { PublicCardScreen } from "../screens/profile/PublicCardScreen";
import { PendingScreen } from "../screens/session/PendingScreen";
import { SessionDetailScreen } from "../screens/session/SessionDetailScreen";
import { SessionEditScreen } from "../screens/session/SessionEditScreen";
import { RouteDetailScreen, RoutesScreen } from "../screens/session/RoutesScreen";
import { RoutePlannerScreen } from "../screens/session/RoutePlannerScreen";
import { PlacesScreen } from "../screens/session/PlacesScreen";
import { SourcesScreen } from "../screens/settings/SourcesScreen";
import { AnalyseScreen } from "../screens/progress/AnalyseScreen";
import { CompareScreen } from "../screens/progress/CompareScreen";
import { DisciplineScreen } from "../screens/progress/DisciplineScreen";
import { LaboratoireScreen } from "../screens/progress/LaboratoireScreen";
import { MeasureScreen } from "../screens/progress/MeasureScreen";
import { MomentsScreen } from "../screens/progress/MomentsScreen";
import { StepsScreen } from "../screens/steps/StepsScreen";
import { GpsRecordScreen } from "../screens/session/GpsRecordScreen";
import { AllSportsScreen } from "../screens/session/AllSportsScreen";
import { NewSessionSheet } from "../screens/session/NewSession";
import { RoutinesScreen } from "../screens/session/RoutinesScreen";
import { EditeurScreen } from "../screens/modeles/EditeurScreen";
import { ModeleScreen } from "../screens/modeles/ModeleScreen";
import { ModelesScreen } from "../screens/modeles/ModelesScreen";
import { SessionFormScreen } from "../screens/session/SessionFormScreen";
import { SessionResultScreen } from "../screens/session/SessionResultScreen";
import { ShareStoryScreen } from "../screens/share/ShareStoryScreen";
import { AboutScreen } from "../screens/settings/AboutScreen";
import { CoachScreen } from "../screens/community/CoachScreen";
import { CoachTalkScreen } from "../screens/community/CoachTalkScreen";
import { MyCoachScreen } from "../screens/community/MyCoachScreen";
import { InboxScreen } from "../screens/inbox/InboxScreen";
import { ProfileScreen } from "../screens/profile/ProfileScreen";
import { AccountScreen } from "../screens/settings/AccountScreen";
import { MonCarnetScreen } from "../screens/settings/MonCarnetScreen";
import { DataExportScreen } from "../screens/settings/DataExportScreen";
import { LanguageSheet, WeekGoalSheet } from "../screens/settings/ChoiceSheets";
import { PasswordScreen } from "../screens/settings/PasswordScreen";
import { DeleteAccountScreen } from "../screens/settings/DeleteAccountScreen";
import { FeedbackScreen } from "../screens/settings/FeedbackScreen";
import { HealthConnectScreen } from "../screens/settings/HealthConnectScreen";
import { GarminScreen } from "../screens/settings/GarminScreen";
import { HelpScreen } from "../screens/settings/HelpScreen";
import { LegalScreen } from "../screens/settings/LegalScreen";
import { NotificationsScreen } from "../screens/settings/NotificationsScreen";
import { PrivacyScreen } from "../screens/settings/PrivacyScreen";
import { PrivateZonesScreen } from "../screens/settings/PrivateZonesScreen";
import { SettingsScreen } from "../screens/settings/SettingsScreen";
import { SportsScreen } from "../screens/settings/SportsScreen";
import { TitanPlusScreen } from "../screens/settings/TitanPlusScreen";
import { InvitationGardee, useInvitationSansSession } from "./invitationGardee";
import { Tabs } from "./Tabs";
import { LiveSessionGate } from "../screens/live/LiveSessionScreen";
import { CampScreen } from "../screens/live/CampScreen";
import { useReducedMotion } from "../lib/motion";
import { useOnline } from "../lib/network";
import { usePutOff } from "../lib/premierEcran";
import type { RootParams } from "./types";
import { t } from "../i18n";
import { IconButton } from "../ui/Button";
import { sheetOptions } from "../ui/Sheet";

const Stack = createNativeStackNavigator<RootParams>();

/** The options every pushed screen shares. The stack is the native one on both platforms; on iOS a swipe from the left edge goes back
    (PLT-02), except on the result of a session, which has its own way out. */
export const stackOptions = (): NativeStackNavigationOptions => ({
  headerStyle: { backgroundColor: colors.bg },
  headerTintColor: colors.tx,
  headerTitleStyle: { fontFamily: fonts.textSemi, fontSize: textStyles.section.fontSize },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.bg },
  animation: "default",
  gestureEnabled: true,
  headerBackButtonDisplayMode: "minimal",
});

/** There is one set of tabs. Going to a tab from a deep screen comes back to it instead of piling a second one on top. Two exceptions say
    `pop: false`: a link (linking.ts) and the guided visit, which are laid above what the person was doing and give it back. */
type StackRouter = { getStateForAction: (state: never, action: never, options: never) => unknown };
const oneSetOfTabs = (original: StackRouter) => ({
  getStateForAction(state: never, action: { type: string; payload?: { name?: string; pop?: boolean } }, options: never) {
    const toTabs = action.type === "NAVIGATE" && action.payload?.name === "Tabs" && action.payload.pop !== false;
    return original.getStateForAction(state, (toTabs ? { ...action, payload: { ...action.payload, pop: true } } : action) as never, options);
  },
});

export function RootNavigator() {
  const { status, owner } = useAuth();
  const reduced = useReducedMotion();
  const options: NativeStackNavigationOptions = reduced ? { ...stackOptions(), animation: "none" } : stackOptions();
  const ready = status !== "loading";
  // R7: a new account says its age before anything else. Offline nothing is blocked: the question comes back with the network.
  const { ageRequired } = useAccords(), online = useOnline(), askAge = ageRequired && online;
  useInvitationSansSession(status);
  // Another account closes everything: the container keeps its routes when the navigator below starts again, and a result, a sheet or a
  // conversation belongs to the account that opened it. The effect runs once the new navigator listens to the container.
  const container = useContext(NavigationContainerRefContext);
  const previous = useRef(owner);
  useEffect(() => {
    const changed = previous.current && owner && previous.current !== owner;
    previous.current = owner;
    if (changed) container?.resetRoot({ index: 0, routes: [{ name: "Tabs" }] });
  }, [owner, container]);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  if (!ready) return null;
  if (status === "signedIn" && owner && askAge) return <AgeScreen />;
  if (status === "signedOut" || !owner)
    return (
      <Stack.Navigator screenOptions={options} initialRouteName="Welcome">
        <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Login" component={LoginScreen} options={{ title: t("auth.nav.login") }} />
        <Stack.Screen name="Signup" component={SignupScreen} options={{ title: t("auth.nav.signup") }} />
        <Stack.Screen name="Forgot" component={ForgotScreen} options={{ title: t("auth.nav.forgot") }} />
      </Stack.Navigator>
    );
  return <SignedIn key={owner} owner={owner} options={options} reduced={reduced} />;
}

function SignedIn({ owner, options, reduced }: { owner: string; options: NativeStackNavigationOptions; reduced: boolean }) {
  const profile = useProfile();
  const later = usePutOff(owner);
  // A profile without onboarding goes through the short first-run flow; offline without cache, the app opens directly.
  const needsOnboarding = profile.data ? !prefsOf(profile.data).onboardedAt : false;
  if (needsOnboarding && later === undefined) return null;
  return (
    <>
    <ReminderSync />
    <SharedFileGate />
    <Stack.Navigator screenOptions={options} UNSTABLE_router={oneSetOfTabs as never}>
      {needsOnboarding && !later ? <Stack.Screen name="Onboarding" component={OnboardingScreen} options={{ headerShown: false }} /> : null}
      <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
      <Stack.Screen name="Profile" component={ProfileScreen} options={({ navigation }) => ({ title: t("common.nav.profile"), headerRight: () => <IconButton icon="settings" label={t("common.nav.settings")} onPress={() => navigation.navigate("Settings")} testID="profile-settings" /> })} />
      <Stack.Screen name="Inbox" component={InboxScreen} options={{ title: t("common.nav.inbox") }} />
      <Stack.Screen name="Routes" component={RoutesScreen} options={{ title: t("common.nav.routes") }} />
      <Stack.Screen name="Route" component={RouteDetailScreen} options={{ title: t("common.nav.route") }} />
      <Stack.Screen name="RoutePlanner" component={RoutePlannerScreen} options={{ title: t("common.nav.routePlanner") }} />
      <Stack.Screen name="Places" component={PlacesScreen} options={{ title: t("common.nav.places") }} />
      <Stack.Screen name="GpsRecord" component={GpsRecordScreen} options={{ title: t("common.nav.gpsRecord"), headerShown: false }} />
      <Stack.Screen name="LiveSession" component={LiveSessionGate} options={{ title: t("common.nav.liveSession"), headerShown: false }} />
      <Stack.Screen name="Camp" component={CampScreen} options={{ title: t("common.nav.camp") }} />
      <Stack.Screen name="NewSession" component={NewSessionSheet} options={sheetOptions(true)} />
      <Stack.Screen name="AllSports" component={AllSportsScreen} options={{ title: t("entry.new.allA11y") }} />
      <Stack.Screen name="SessionForm" component={SessionFormScreen} options={{ title: t("common.nav.session") }} />
      <Stack.Screen name="Routines" component={RoutinesScreen} options={{ title: t("routines.titre") }} />
      <Stack.Screen name="Modeles" component={ModelesScreen} options={{ title: t("modeles.titre") }} />
      <Stack.Screen name="Modele" component={ModeleScreen} options={{ title: "" }} />
      <Stack.Screen name="ModeleEdit" component={EditeurScreen} options={{ title: t("modeles.creer") }} />
      <Stack.Screen name="SessionResult" component={SessionResultScreen} options={{ headerShown: false, animation: reduced ? "none" : "fade_from_bottom", gestureEnabled: false }} />
      <Stack.Screen name="SessionDetail" component={SessionDetailScreen} options={{ headerShown: false }} />
      <Stack.Screen name="ShareStory" component={ShareStoryScreen} options={{ title: t("common.nav.share"), presentation: "modal" }} />
      <Stack.Screen name="SessionEdit" component={SessionEditScreen} options={{ title: t("common.nav.sessionEdit"), presentation: "modal" }} />
      <Stack.Screen name="Pending" component={PendingScreen} options={{ title: t("common.nav.pending") }} />
      <Stack.Screen name="Journal" component={JournalScreen} options={{ title: t("common.nav.journal") }} />
      <Stack.Screen name="Records" component={RecordsScreen} options={{ title: t("common.nav.records") }} />
      <Stack.Screen name="RecordPage" component={RecordPageScreen} options={{ title: "" }} />
      <Stack.Screen name="Measure" component={MeasureScreen} options={{ title: "" }} />
      <Stack.Screen name="Compare" component={CompareScreen} options={{ title: t("progres.comparer") }} />
      <Stack.Screen name="Analyse" component={AnalyseScreen} options={{ title: t("analyses.comparer") }} />
      <Stack.Screen name="Discipline" component={DisciplineScreen} options={{ title: t("progres.mesure.discipline") }} />
      <Stack.Screen name="Laboratoire" component={LaboratoireScreen} options={{ title: t("laboratoire.titre") }} />
      <Stack.Screen name="Moments" component={MomentsScreen} options={{ title: t("progres.mesure.moments") }} />
      <Stack.Screen name="Plan" component={PlanningScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Goals" component={ObjectifsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Programmes" component={ProgrammesScreen} options={{ headerShown: false }} />
      <Stack.Screen name="ProgrammeNouveau" component={ProgrammeNouveauScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Programme" component={ProgrammeScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Comparaison" component={ComparaisonScreen} options={{ headerShown: false }} />
      <Stack.Screen name="World" component={WorldScreen} options={{ title: t("common.nav.world"), headerShown: false }} />
      <Stack.Screen name="Sentiers" component={SentiersScreen} options={{ title: t("adventure.places.title"), headerShown: false }} />
      <Stack.Screen name="Carnet" component={CarnetScreen} options={{ title: t("adventure.map.carnet") }} />
      <Stack.Screen name="AtlasPersonnage" component={PersonnageScreen} options={{ title: t("atlas.perso.titre") }} />
      <Stack.Screen name="AtlasSac" component={SacScreen} options={{ title: t("atlas.sac.titre") }} />
      <Stack.Screen name="AtlasHistoire" component={HistoireScreen} options={{ title: t("atlas.histoire.titre") }} />
      <Stack.Screen name="AtlasMonde" component={MondeScreen} options={{ title: t("atlas.monde.titre") }} />
      <Stack.Screen name="Hameau" component={HameauScreen} options={{ title: t("hameau.titre") }} />
      <Stack.Screen name="Trouvailles" component={TrouvaillesScreen} options={{ title: t("trouvailles.titre") }} />
      <Stack.Screen name="Rencontres" component={EncountersScreen} options={{ title: t("adventure.notebook.encounters") }} />
      <Stack.Screen name="Atelier" component={AtelierScreen} options={{ title: t("common.nav.atelier") }} />
      <Stack.Screen name="Friends" component={FriendsScreen} options={{ title: t("community.friends.title") }} />
      <Stack.Screen name="Team" component={TeamScreen} options={{ title: "" }} />
      <Stack.Screen name="CrewTalk" component={CrewTalkScreen} options={{ title: "" }} />
      <Stack.Screen name="Outing" component={SortieScreen} options={{ title: "" }} />
      <Stack.Screen name="Cairn" component={CairnScreen} options={{ title: "" }} />
      <Stack.Screen name="Club" component={ClubScreen} options={{ title: "" }} />
      <Stack.Screen name="Cordee" component={CordeeScreen} options={{ title: "" }} />
      <Stack.Screen name="Retro" component={RetroScreen} options={{ title: t("common.nav.retro") }} />
      <Stack.Screen name="SaveAccount" component={SaveAccountScreen} options={{ title: t("common.nav.saveAccount") }} />
      <Stack.Screen name="Capsules" component={CapsuleScreen} options={{ title: t("common.nav.capsules") }} />
      <Stack.Screen name="HistoryImport" component={HistoryImportScreen} options={{ title: t("common.nav.historyImport") }} />
      <Stack.Screen name="PublicCard" component={PublicCardScreen} options={{ title: t("common.nav.publicCard") }} />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: t("common.nav.settings") }} />
      <Stack.Screen name="Account" component={AccountScreen} options={{ title: t("common.nav.account") }} />
      <Stack.Screen name="Password" component={PasswordScreen} options={{ title: t("common.nav.password") }} />
      <Stack.Screen name="DataExport" component={DataExportScreen} options={{ title: t("common.nav.dataExport") }} />
      <Stack.Screen name="MonCarnet" component={MonCarnetScreen} options={{ title: t("settings.carnet.titre") }} />
      <Stack.Screen name="Language" component={LanguageSheet} options={sheetOptions(true)} />
      <Stack.Screen name="WeekGoal" component={WeekGoalSheet} options={sheetOptions()} />
      <Stack.Screen name="Privacy" component={PrivacyScreen} options={{ title: t("common.nav.privacy") }} />
      <Stack.Screen name="PrivateZones" component={PrivateZonesScreen} options={{ title: t("carte.zones.titre") }} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: t("common.nav.notifications") }} />
      <Stack.Screen name="Sports" component={SportsScreen} options={{ title: t("common.nav.sports") }} />
      <Stack.Screen name="Help" component={HelpScreen} options={{ title: t("common.nav.help") }} />
      <Stack.Screen name="Sources" component={SourcesScreen} options={{ title: t("common.nav.sources") }} />
      <Stack.Screen name="Steps" component={StepsScreen} options={{ title: t("common.nav.steps") }} />
      <Stack.Screen name="HealthConnect" component={HealthConnectScreen} options={{ title: t("common.nav.healthConnect") }} />
      <Stack.Screen name="Garmin" component={GarminScreen} options={{ title: "Garmin" }} />
      <Stack.Screen name="Feedback" component={FeedbackScreen} options={{ title: t("common.nav.feedback") }} />
      <Stack.Screen name="Legal" component={LegalScreen} options={{ title: t("common.nav.legal") }} />
      <Stack.Screen name="About" component={AboutScreen} options={{ title: t("common.nav.about") }} />
      <Stack.Screen name="MyCoach" component={MyCoachScreen} options={{ title: t("common.nav.myCoach") }} />
      <Stack.Screen name="Coach" component={CoachScreen} options={{ title: t("common.nav.coach") }} />
      <Stack.Screen name="CoachTalk" component={CoachTalkScreen} options={{ title: "" }} />
      <Stack.Screen name="TitanPlus" component={TitanPlusScreen} options={{ title: "TITAN+" }} />
      <Stack.Screen name="DeleteAccount" component={DeleteAccountScreen} options={{ title: t("common.nav.deleteAccount") }} />
    </Stack.Navigator>
    <InvitationGardee />
    </>
  );
}
