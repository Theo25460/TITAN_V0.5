/* Réglages (PRF-06, NAV-03): everything that is set, in four groups, with the current value at the end of each row. Opened by the gear of
   Profil, so every setting is three touches from Accueil. A row says only what works on this phone, and nothing it does not know yet. */
import { useNavigation } from "@react-navigation/native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { Platform, View } from "react-native";
import { Alert } from "../../components/Dialog";
import { Icon, type IconName } from "../../components/Icon";
import { Screen } from "../../components/Screen";
import { TitanSwitch } from "../../components/Toggle";
import { useToast } from "../../components/Toast";
import { Sports } from "../../core";
import { useAuth } from "../../data/auth";
import { useAtelier, usePrefs, useProfile } from "../../data/hooks";
import { readLogsCache } from "../../data/logsCache";
import { useQueue } from "../../data/queue";
import { getLocale, t, useLocale } from "../../i18n";
import { readGarmin } from "../../lib/nativeConnections";
import { useReducedMotion } from "../../lib/motion";
import { apparenceChoisie } from "../../theme/mode";
import { useOnline } from "../../lib/network";
import { loadDevicePrefs, saveDevicePrefs } from "../../lib/prefsLocal";
import type { ReminderSettings } from "../../lib/reminders";
import { STEPS_SYNC_SCOPE } from "../../lib/steps";
import { ownerKey, readJSON } from "../../lib/storage";
import { feuille } from "../../theme/mode";
import { colors, radius } from "../../theme/tokens";
import { ListRow, Section } from "../../ui/Rows";
import { InsetContext } from "../../ui/Txt";

type OnPhone = { reminders: boolean; counter: boolean; health: boolean; sessions: number | null };

/** What this phone knows without asking anyone: read on opening, and again when a page of the settings closes. */
function useOnPhone(owner: string): OnPhone | null {
  const navigation = useNavigation();
  const [known, setKnown] = useState<OnPhone | null>(null);
  useEffect(() => {
    let live = true;
    const read = async () => {
      const [reminders, counter, steps, logs] = await Promise.all([
        readJSON<Partial<ReminderSettings>>(ownerKey("reminders", owner), {}), readJSON<boolean>(ownerKey("pedometer-on", owner), false),
        readJSON<number | null>(ownerKey(STEPS_SYNC_SCOPE, owner), null), readLogsCache(owner).catch(() => null),
      ]);
      if (live) setKnown({ reminders: !!reminders.weeklyRecap || !!reminders.training, counter: counter === true, health: steps !== null, sessions: logs?.logs.length ?? null });
    };
    void read();
    const off = (navigation as { addListener?: (e: string, f: () => void) => () => void }).addListener?.("focus", () => void read());
    return () => { live = false; off?.(); };
  }, [owner, navigation]);
  return known;
}

function Group({ id, title, first, children }: { id: string; title: string; first?: boolean; children: ReactNode }) {
  return <Section title={title} first={first}><InsetContext.Provider value={2 * styles.group.paddingHorizontal}><View style={styles.group} testID={`settings-${id}`}>{children}</View></InsetContext.Provider></Section>;
}
const mark = (icon: IconName, danger = false) => <Icon name={icon} size={22} color={danger ? colors.err : colors.tx2} />;

export function SettingsScreen() {
  useLocale();
  const navigation = useNavigation();
  const { signOut, isDiscovery, owner: account } = useAuth();
  const owner = account ?? "";
  const qc = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const queue = useQueue();
  const reduced = useReducedMotion();
  const prefs = usePrefs();
  const profile = useProfile().data;
  const plus = useAtelier().data?.plus.active;
  // The last answer of the Sources screen, never a new question to the server.
  const garmin = useQuery({ queryKey: ["garmin", owner], queryFn: () => readGarmin(owner), enabled: false }).data;
  const known = useOnPhone(owner);
  const [haptics, setHaptics] = useState(true);
  useEffect(() => { loadDevicePrefs().then((p) => setHaptics(p.haptics)); }, []);
  const pending = queue.items.length;
  const ios = Platform.OS === "ios";

  const sports = prefs.favoriteSports.map((s) => Sports.label(s));
  const sources = [garmin?.linked ? "Garmin" : null, known?.health ? t("settings.sources.healthConnect") : null, known?.counter ? t("settings.sources.ownCounter") : null].filter(Boolean).join(", ");
  const findable = (profile?.privacy as Record<string, boolean> | null | undefined)?.publicProfile === true;

  function logout() {
    const leave = () => signOut().catch(() => toast({ kind: "err", title: t("progress.profile.logoutFailed") }));
    // AUD-33: a trial account has no e-mail or password: signing out loses it for good, so saving comes first.
    if (isDiscovery) return Alert.alert(t("progress.profile.discoveryTitle"), t("progress.profile.discoveryText"), [
      { text: t("progress.profile.discoverySave"), onPress: () => navigation.navigate("SaveAccount") },
      { text: t("common.cancel"), style: "cancel" },
      { text: t("progress.profile.discoveryLose"), style: "destructive", onPress: leave },
    ]);
    Alert.alert(t("progress.profile.logoutTitle"), pending ? t("progress.profile.logoutPending", { count: pending }) : t("progress.profile.logoutText"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("progress.profile.logout"), style: "destructive", onPress: leave },
    ]);
  }

  async function refresh() {
    await qc.invalidateQueries({ predicate: (q) => q.queryKey[1] === owner });
    toast({ kind: "ok", title: t("settings.main.refreshedTitle"), message: t("settings.main.refreshedMessage") });
  }

  return (
    <Screen>
      <Group first id="sport" title={t("settings.group.sport")}>
        <ListRow visual={mark("run")} title={t("common.nav.sports")} note={!profile ? undefined : !sports.length ? t("settings.row.sportsNone") : sports.length === 1 ? sports[0] : t("settings.row.sportsMore", { first: sports[0]!, count: sports.length - 1 })} onPress={() => navigation.navigate("Sports")} testID="set-sports" />
        <ListRow visual={mark("target")} title={t("common.nav.weekGoal")} note={!profile ? undefined : prefs.weeklyGoalSessions ? t("common.days", { count: prefs.weeklyGoalSessions }) : t("settings.weekGoal.none")} onPress={() => navigation.navigate("WeekGoal")} testID="set-week-goal" />
        <ListRow visual={mark("cloud")} title={t("common.nav.sources")} note={sources || (garmin ? t("settings.row.sourcesNone") : t("settings.row.sourcesUnknown"))} onPress={() => navigation.navigate("Sources")} testID="set-sources" last />
      </Group>
      <Group id="app" title={t("settings.group.app")}>
        <ListRow visual={mark("bell")} title={t("common.nav.notifications")} note={known ? t(known.reminders ? "settings.row.on" : "settings.row.off") : undefined} onPress={() => navigation.navigate("Notifications")} testID="set-notifications" />
        {/* i18n-dynamic: "language." (the name of each supported language) */}
        <ListRow visual={mark("globe")} title={t("common.nav.language")} note={t(`language.${getLocale()}`)} onPress={() => navigation.navigate("Language")} testID="set-language" />
        {/* i18n-dynamic: "settings.appearance." (auto, clair, sombre) */}
        <ListRow visual={mark("contrast")} title={t("common.nav.appearance")} note={t(`settings.appearance.${apparenceChoisie()}`)} onPress={() => navigation.navigate("Appearance")} testID="set-appearance" />
        <ListRow visual={mark("play")} title={t("settings.main.animations")} note={t(reduced ? "settings.row.animationsReduced" : "settings.row.animationsOn")} testID="set-animations"
          detail={t(ios ? (reduced ? "settings.main.animationsReducedIos" : "settings.main.animationsFollowIos") : reduced ? "settings.main.animationsReducedAndroid" : "settings.main.animationsFollowAndroid")} />
        <ListRow visual={mark("bolt")} title={t("settings.main.haptics")} testID="set-haptics" last
          control={<TitanSwitch label={t("settings.main.haptics")} value={haptics} onValueChange={(v) => { setHaptics(v); saveDevicePrefs({ haptics: v }); }} testID="haptics-switch" />} />
      </Group>
      <Group id="data" title={t("settings.group.data")}>
        <ListRow visual={mark("download")} title={t("common.nav.historyImport")} onPress={() => navigation.navigate("HistoryImport")} testID="set-import" />
        <ListRow visual={mark("share")} title={t("common.nav.dataExport")} note={known?.sessions == null ? undefined : t("common.sessions", { count: known.sessions })} onPress={() => navigation.navigate("DataExport")} testID="set-export" />
        {pending ? <ListRow visual={mark("upload")} title={t("common.nav.pending")} note={String(pending)} onPress={() => navigation.navigate("Pending")} testID="set-pending" /> : null}
        <ListRow visual={mark("lock")} title={t("common.nav.privacy")} note={profile ? t(findable ? "settings.row.profileFindable" : "settings.row.profilePrivate") : undefined} onPress={() => navigation.navigate("Privacy")} testID="set-privacy" />
        <ListRow visual={mark("restore")} title={t("settings.main.refresh")} detail={t(online ? "settings.main.refreshHint" : "settings.main.refreshOffline")} chevron={false} onPress={online ? refresh : undefined} testID="set-refresh" last />
      </Group>
      <Group id="account" title={t("settings.group.account")}>
        {isDiscovery ? <ListRow visual={mark("shield")} title={t("common.nav.saveAccount")} onPress={() => navigation.navigate("SaveAccount")} testID="set-save-account" /> : null}
        <ListRow visual={mark("user")} title={t("common.nav.account")} note={profile?.username || undefined} onPress={() => navigation.navigate("Account")} testID="set-account" />
        {isDiscovery ? null : <ListRow visual={mark("lock")} title={t("common.nav.password")} onPress={() => navigation.navigate("Password")} testID="set-password" />}
        <ListRow visual={mark("crown")} title={t("settings.row.subscription")} note={plus === undefined ? undefined : t(plus ? "settings.row.plus" : "settings.row.noPlan")} onPress={() => navigation.navigate("TitanPlus")} testID="set-subscription" />
        <ListRow visual={mark("help")} title={t("common.nav.help")} onPress={() => navigation.navigate("Help")} testID="set-help" />
        <ListRow visual={mark("shield")} title={t("common.nav.legal")} onPress={() => navigation.navigate("Legal")} testID="set-legal" />
        <ListRow visual={mark("logout")} title={t("progress.profile.logout")} chevron={false} onPress={logout} testID="set-logout" />
        <ListRow visual={mark("trash", true)} danger title={t("common.nav.deleteAccount")} onPress={() => navigation.navigate("DeleteAccount")} testID="set-delete" last />
      </Group>
    </Screen>
  );
}

const styles = feuille(() => ({
  group: { backgroundColor: colors.bg2, borderRadius: radius.r3, paddingHorizontal: 16 },
}));
