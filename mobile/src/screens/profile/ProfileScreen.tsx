import { useNavigation } from "@react-navigation/native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Share, StyleSheet, useWindowDimensions, View } from "react-native";
import { Avatar } from "../../components/Avatar";
import { RankCrest, rankIdOf } from "../../components/Crest";
import { Icon, type IconName } from "../../components/Icon";
import { CareerMilestones } from "../../components/JourneyCard";
import { Tap } from "../../components/Pressable";
import { ProgressBar } from "../../components/Progress";
import { Screen } from "../../components/Screen";
import { Sheet } from "../../components/Sheet";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { CareerRules, Codex, EffortRules, Format, Progress, Sports } from "../../core";
import { useAuth } from "../../data/auth";
import { useAdventure, useAdventureAction, useAtelier, useLogs, usePrefs, useProfile, useSocial } from "../../data/hooks";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { ownerKey, readJSON, writeJSON } from "../../lib/storage";
import { Program } from "../../core/program";
import { ProgramGrid } from "../../components/ProgramGrid";
import { colors, radius, space, spaces } from "../../theme/tokens";
import { ListRow } from "../../ui/Rows";
import { getLocale, t, useLocale } from "../../i18n";
import { localAvatar, rankName } from "../../lib/adventureAccess";
import { recordLabel } from "../../lib/recordBook";

const INK = spaces.profil.ink;

const METRIC_KEYS = ["sessions", "time", "weeks", "favorite"] as const;
type Metric = (typeof METRIC_KEYS)[number];
/** The stored ids stay the same in every language; only their caption follows the app language. */
const METRICS = (): Record<Metric, string> => ({ sessions: t("progress.profile.metricSessions"), time: t("progress.profile.metricTime"), weeks: t("progress.profile.metricWeeks"), favorite: t("progress.profile.metricFavorite") });
/** A sport label from a website module: as written in French, the localized name otherwise. */
const sportName = (id: string | undefined, fr: string) => (getLocale() === "fr" || !id ? fr : Sports.label(id));
const DEFAULT_METRICS: Metric[] = ["sessions", "time", "weeks"];
const validMetrics = (value: unknown): value is Metric[] =>
  Array.isArray(value) && value.length === 3 && new Set(value).size === 3 && value.every(key => (METRIC_KEYS as readonly unknown[]).includes(key));

function ProfileRow({ title, subtitle, icon, onPress, testID, disabled, compact = false, fill = false, onField = false }: {
  title: string; subtitle?: string; icon?: IconName; onPress: () => void; testID?: string; disabled?: boolean; compact?: boolean;
  /** Share a row with a sibling (the two actions under the character). */
  fill?: boolean;
  /** The row sits on the chalk field: its icon and text take the field's ink, whatever the layout (side by side or stacked). */
  onField?: boolean;
}) {
  return (
    <Tap testID={testID} onPress={onPress} disabled={disabled} accessibilityState={{ disabled: !!disabled }}
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title} style={[compact ? styles.action : styles.row, fill && styles.fill]}>
      {icon ? <Icon name={icon} color={onField ? INK : colors.tx2} size={20} /> : null}
      <View style={styles.rowText}>
        <T variant="bodyStrong" color={onField ? INK : undefined}>{title}</T>
        {subtitle ? <T variant="small" color={onField ? INK : undefined} style={onField ? { opacity: 0.76 } : undefined}>{subtitle}</T> : null}
      </View>
      {compact ? null : <Icon name="chevron" size={18} color={colors.tx3} />}
    </Tap>
  );
}

/** Profil: who I am, what my effort earned, then one row per place that belongs to me. The settings are behind the gear of the header. */
export function ProfileScreen() {
  useLocale();
  const METRIC_LABELS = METRICS();
  const navigation = useNavigation();
  const { owner } = useAuth();
  const profile = useProfile();
  const adventureQuery = useAdventure();
  const adventure = adventureQuery.data;
  const atelier = useAtelier();
  const avatarAction = useAdventureAction();
  const online = useOnline();
  const social = useSocial();
  const prefs = usePrefs();
  const toast = useToast();
  const { width, fontScale } = useWindowDimensions();
  const logs = useLogs();
  const { active } = logs;
  const dna = useMemo(() => Progress.dna(active), [active]);
  const cadence = useMemo(() => Progress.cadence(active, { target: prefs.weeklyGoalSessions, pauses: prefs.cadencePauses }), [active, prefs]);
  const p = profile.data;
  const level = adventure?.level ?? p?.level;
  const xp = adventure?.xp ?? p?.xp ?? 0;
  const need = adventure?.next_level_xp ?? (level !== undefined ? EffortRules.levelRequirement(level) : 0);
  const code = social.data?.me.friend_code ?? p?.friend_code ?? null;
  const stacked = width < 360 || fontScale > 1.3;
  // The character sheet shows what the journal already proves: the sports practised and the personal records, computed by the site's rules.
  const sports = (dna.topSports ?? []) as { sport?: string; label: string; sessions?: number; minutes?: number }[];
  const records = useMemo(() => {
    try {
      return active.length ? CareerRules.build(active, { range: "all" }).records.slice(0, 3) : [];
    } catch {
      return [];
    }
  }, [active]);
  const span = useMemo(() => Program.span(active, { weeks: 8, maxRows: 4 }), [active]);
  const insignia = adventure?.rewards?.length ?? null;
  const values: Record<Metric, string> = {
    sessions: Format.number(dna.sessions),
    time: Format.hours(dna.minutes),
    weeks: String(cadence.lifetimeHeld),
    favorite: dna.topSports[0] ? sportName((dna.topSports[0] as { sport?: string }).sport, dna.topSports[0].label) : t("progress.profile.favoriteNone"),
  };

  const [personalise, setPersonalise] = useState(false);
  const [metricState, setMetricState] = useState<{ owner: string | null; choices: Metric[] }>({ owner: null, choices: DEFAULT_METRICS });
  const choices = metricState.owner === owner ? metricState.choices : DEFAULT_METRICS;
  const currentOwner = useRef(owner);
  currentOwner.current = owner;
  const metricRevision = useRef(0);
  const metricJob = useRef<symbol | null>(null);
  const [metricBusy, setMetricBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const revision = ++metricRevision.current;
    metricJob.current = null;
    setMetricBusy(false);
    setPersonalise(false);
    if (owner) {
      readJSON<unknown>(ownerKey("profile-metrics", owner), DEFAULT_METRICS).then(value => {
        if (active && currentOwner.current === owner && revision === metricRevision.current) {
          setMetricState({ owner, choices: validMetrics(value) ? value : DEFAULT_METRICS });
        }
      });
    }
    return () => { active = false; };
  }, [owner]);

  async function chooseMetric(slot: number, metric: Metric) {
    if (!owner || metricJob.current) return;
    const next = choices.map((value, i) => i === slot ? metric : value);
    if (!validMetrics(next)) return;
    const job = Symbol("profile-metrics");
    metricJob.current = job;
    metricRevision.current++;
    setMetricBusy(true);
    try {
      await writeJSON(ownerKey("profile-metrics", owner), next);
      if (currentOwner.current === owner) setMetricState({ owner, choices: next });
    } catch {
      if (currentOwner.current === owner) toast({ kind: "err", title: t("progress.profile.choiceNotSaved"), message: t("progress.profile.choiceNotSavedText") });
    } finally {
      if (metricJob.current === job) {
        metricJob.current = null;
        if (currentOwner.current === owner) setMetricBusy(false);
      }
    }
  }

  // An active entitlement can come from a grant or a subscription; while it is not known the row says nothing.
  const access = atelier.data?.plus.active;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen padded={false} refreshing={profile.isRefetching || adventureQuery.isRefetching || logs.isRefetching || social.isRefetching || atelier.isRefetching}
        onRefresh={() => { profile.refetch(); adventureQuery.refetch(); logs.refetch(); social.refetch(); atelier.refetch(); }}>
        {/* Who I am, on the chalk field of this space: the face, the name, the rank and its crest, and the XP towards the next level. */}
        <View style={styles.field} testID="profile-identity">
          <View style={[styles.head, stacked && styles.stacked]}>
            <Avatar id={adventure?.avatar} frame={String((p?.appearance as Record<string, unknown> | undefined)?.frame ?? "")} size={76} />
            <View style={[styles.rowText, stacked && styles.intrinsic]}>
              <T variant="h1" color={INK}>{p?.username || t("progress.profile.athlete")}</T>
              <T variant="title" color={INK} style={{ opacity: 0.78 }} accessibilityLiveRegion="polite">{level !== undefined ? t("common.levelRank", { level, rank: rankName(EffortRules.rank(level).level, EffortRules.rank(level).name) }) : profile.isLoading || adventureQuery.isLoading ? t("progress.profile.loadingProgress") : t("progress.profile.progressPending")}</T>
            </View>
            {level !== undefined ? <RankCrest rank={rankIdOf(level)} size={width < 360 ? 48 : 76} /> : null}
          </View>
          {level !== undefined ? <View style={{ gap: 6 }}>
            <ProgressBar value={xp / Math.max(1, need)} height={4} color={INK} track="rgba(14,18,22,0.16)" accessibilityLabel={t("progress.profile.nextLevelA11y")} />
            <View style={styles.between}>
              <T variant="caption" color={INK} style={{ opacity: 0.78 }}>{t("progress.profile.towardsLevel", { level: level + 1 })}</T>
              <T variant="caption" color={INK}>{Format.number(xp)} / {Format.number(need)} XP</T>
            </View>
          </View> : null}
          <View style={[styles.actions, stacked && styles.stacked]}>
            <ProfileRow compact onField fill={!stacked} title={t("progress.profile.myCharacter")} icon="user" onPress={() => setPersonalise(true)} testID="profile-character" />
            {code ? <ProfileRow compact onField fill={!stacked} title={t("progress.profile.friendCode")} subtitle={t("progress.profile.friendCodeShare", { code })} icon="share"
              onPress={() => { Share.share({ message: t("progress.profile.friendCodeMessage", { code }) }).catch(() => {}); }} /> : null}
          </View>
        </View>

        <View style={styles.body}>
        {/* The four places that belong to me, right under the identity. The word of a row is the title of the screen it opens (NAV-14). */}
        <View style={styles.rows} testID="profile-rows">
          <ListRow visual={<Icon name="group" size={22} color={colors.tx2} />} title={t("common.nav.myCoach")} onPress={() => navigation.navigate("MyCoach")} testID="profile-coach" />
          <ListRow visual={<Icon name="star" size={22} color={colors.tx2} />} title={t("common.nav.atelier")} note={adventure ? t("progress.profile.creditsShort", { count: Math.round(adventure.credits ?? 0), credits: Format.number(adventure.credits ?? 0) }) : undefined} onPress={() => navigation.navigate("Atelier")} testID="profile-atelier" />
          <ListRow visual={<Icon name="qr" size={22} color={colors.tx2} />} title={t("common.nav.publicCard")} onPress={() => navigation.navigate("PublicCard")} testID="profile-card" />
          <ListRow visual={<Icon name="crown" size={22} color={colors.tx2} />} title="TITAN+" note={access ? t("progress.profile.plusOn") : undefined} onPress={() => navigation.navigate("TitanPlus")} testID="profile-subscription" last />
        </View>

        {logs.data !== undefined ? <View testID="profile-metrics" style={[styles.metrics, stacked && styles.stacked]}>
          {choices.map(metric => (
            <View key={metric} style={[styles.metric, stacked && styles.intrinsic]} accessible accessibilityLabel={t("progress.profile.metricA11y", { label: METRIC_LABELS[metric], value: values[metric] })}>
              <T variant={metric === "favorite" ? "h2" : "figure"} numberOfLines={metric === "favorite" ? 2 : 1} adjustsFontSizeToFit={metric !== "favorite"}>{values[metric]}</T><T variant="caption">{METRIC_LABELS[metric]}</T>
            </View>
          ))}
        </View> : <T variant="small" accessibilityLiveRegion="polite">{logs.isLoading ? t("progress.profile.loadingMetrics") : t("progress.profile.metricsPending")}</T>}

        {/* My sports, as my programme of the last eight weeks: which ones, how often. The figures themselves live in Progrès. */}
        <Tap onPress={() => navigation.navigate("Tabs", { screen: "Progress", params: { tab: "stats" } })} accessibilityLabel={t("progress.profile.sportsA11y", { list: sports.length ? sports.map(sp => (sp.sessions ? `${sportName(sp.sport, sp.label)}, ${t("common.sessions", { count: sp.sessions })}` : sportName(sp.sport, sp.label))).join(". ") : t("progress.profile.noSessionYet") })} style={styles.block} testID="profile-sports">
          <View style={styles.between}>
            <T variant="h3">{t("progress.profile.mySports")}</T>
            <T variant="caption" tone="accent">{t("progress.profile.seeProgress")}</T>
          </View>
          {sports.length ? <ProgramGrid grid={span} /> : <T variant="small">{t("progress.profile.sportsEmpty")}</T>}
        </Tap>

        {/* What the effort earned, one line each: the best record (amber is the colour of records), the insignia, the credits. */}
        <View style={styles.earned}>
          {records.length ? (
            <Tap onPress={() => navigation.navigate("Tabs", { screen: "Progress", params: { tab: "records" } })} accessibilityLabel={t("progress.profile.recordsA11y", { list: records.map(r => `${recordLabel(r)}, ${sportName(r.sport, r.sportLabel)}`).join(". ") })} style={styles.earnedRow} testID="profile-records">
              <Icon name="trophy" size={20} color={colors.am} />
              <View style={styles.rowText}>
                <T variant="title">{recordLabel(records[0]!)} · {sportName(records[0]!.sport, records[0]!.sportLabel)}</T>
                <T variant="caption">{records.length > 1 ? t("progress.profile.otherRecords", { count: records.length - 1 }) : t("progress.profile.latestRecord")}</T>
              </View>
              <T variant="num" tone="amber">{typeof records[0]!.value === "number" ? Format.recordValue(records[0]!.unit, records[0]!.value) : records[0]!.value}</T>
            </Tap>
          ) : null}
          {adventure ? (
            <View style={styles.distinctions} testID="profile-distinctions">
              <Tap onPress={() => navigation.navigate("Tabs", { screen: "Adventure" })} style={styles.distinction} accessibilityLabel={t("progress.profile.insigniaA11y", { count: insignia ?? 0, total: Codex.worlds?.length ? Codex.worlds.length * 9 : 36 })}>
                <T variant="num">{insignia ?? 0}<T variant="small" tone="faint"> / {Codex.worlds?.length ? Codex.worlds.length * 9 : 36}</T></T>
                <T variant="caption">{t("progress.profile.insignia")}</T>
              </Tap>
            </View>
          ) : null}
        </View>

        <View>
          <ListRow visual={<Icon name="medal" size={22} color={colors.tx2} />} title={t("progress.profile.collection")} detail={t("progress.profile.collectionText")} onPress={() => navigation.navigate("Tabs", { screen: "Adventure" })} testID="profile-collection" />
          <ListRow visual={<Icon name="send" size={22} color={colors.tx2} />} title={t("common.nav.capsules")} onPress={() => navigation.navigate("Capsules")} testID="profile-letters" last />
        </View>
        <CareerMilestones owner={owner ?? ""} />
        </View>
      </Screen>
      <Sheet visible={personalise} onClose={() => setPersonalise(false)} title={t("progress.profile.myCharacter")}>
        <T variant="h3">{t("progress.profile.threeMetrics")}</T>
        <T variant="small">{t("progress.profile.threeMetricsText")}</T>
        {choices.map((metric, slot) => (
          <View key={slot} style={{ gap: space.s2 }}>
            <T variant="small">{t("progress.profile.metricSlot", { slot: slot + 1, label: METRIC_LABELS[metric] })}</T>
            {[...METRIC_KEYS].filter(key => !choices.includes(key)).map(key => (
              <ProfileRow compact key={key} disabled={metricBusy} title={t("progress.profile.showMetric", { label: METRIC_LABELS[key], slot: slot + 1 })} onPress={() => { chooseMetric(slot, key); }} />
            ))}
          </View>
        ))}
        <T variant="h3">{t("progress.profile.yourCharacter")}</T>
        {!online ? <T variant="small">{t("progress.profile.characterOffline")}</T> : null}
        {Codex.avatars.map(localAvatar).map(avatar => (
          <ProfileRow compact key={avatar.id} title={avatar.name}
            subtitle={level === undefined ? t("progress.profile.progressUnavailable") : avatar.level > level ? t("progress.profile.levelRequired", { level: avatar.level }) : adventure?.avatar === avatar.id ? t("progress.profile.currentCharacter") : t("progress.profile.chooseCharacter")}
            disabled={level === undefined || avatar.level > level || !online || !adventure || avatarAction.isPending}
            onPress={() => {
              avatarAction.mutateAsync({ action: "avatar", params: { avatar: avatar.id } })
                .then(() => { if (currentOwner.current === owner) toast({ kind: "ok", title: t("progress.profile.characterChosen", { name: avatar.name }) }); })
                .catch(error => { if (currentOwner.current === owner) toast({ kind: "err", title: t("progress.profile.changeFailed"), message: errorMessage(error) }); });
            }} />
        ))}
        <ProfileRow compact icon="user" title={t("progress.profile.editName")} onPress={() => { setPersonalise(false); navigation.navigate("Account"); }} />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { backgroundColor: spaces.profil.accent, padding: space.s5, gap: space.s4 },
  rows: { backgroundColor: colors.bg2, borderRadius: radius.r3, paddingHorizontal: 16 },
  body: { paddingHorizontal: space.s5, paddingTop: space.s5, gap: space.s5 },
  head: { flexDirection: "row", alignItems: "center", gap: space.s4 },
  stacked: { flexDirection: "column", alignItems: "stretch", flexWrap: "nowrap" },
  // Explicit (not `flex: 0`): the stacked cells keep their content height on every platform.
  intrinsic: { flexGrow: 0, flexShrink: 0, flexBasis: "auto" },
  action: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: space.s2, paddingVertical: space.s2, paddingHorizontal: space.s3, borderRadius: 8, borderWidth: 1.5, borderColor: "rgba(14,18,22,0.26)" },
  // The two actions share a row when both fit and wrap otherwise (long name of an action at a large text size): never squeezed letter by letter.
  actions: { flexDirection: "row", flexWrap: "wrap", gap: space.s2 },
  fill: { flexGrow: 1, flexShrink: 0, flexBasis: "auto" },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.s2 },
  row: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: space.s3, paddingVertical: space.s3, borderTopWidth: 1, borderTopColor: colors.line },
  rowText: { flex: 1, minWidth: 0, gap: 4 },
  metrics: { flexDirection: "row", flexWrap: "wrap", gap: space.s5 },
  metric: { flex: 1, minWidth: 80, gap: 2 },
  block: { gap: space.s3, borderTopWidth: 2, borderTopColor: colors.tx, paddingTop: space.s3 },
  earned: { borderTopWidth: 2, borderTopColor: colors.tx },
  earnedRow: { minHeight: 68, flexDirection: "row", alignItems: "center", gap: space.s3, paddingVertical: space.s3, borderBottomWidth: 1, borderBottomColor: colors.line },
  distinctions: { flexDirection: "row", gap: space.s5 },
  distinction: { flex: 1, minHeight: 68, justifyContent: "center", gap: 2, paddingVertical: space.s3 },
});
