import { useNavigation } from "@react-navigation/native";
import { localAction } from "../../lib/actionText";
import { useMemo, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Icon, type IconName } from "../../components/Icon";
import { lastSessionsToRepeat, RepeatLastCard } from "../../components/RepeatLastCard";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { SpaceField } from "../../components/SpaceField";
import { Section } from "../../components/Section";
import { SportFamilyPicker, SportGrid, SportSearch } from "../../components/SportPicker";
import { T } from "../../components/Text";
import { Format, Progress, Sports } from "../../core";
import { useLogs, usePrefs } from "../../data/hooks";
import { useOwner } from "../../data/auth";
import { useDraftSport } from "../../data/drafts";
import { useQueue } from "../../data/queue";
import { useLiveFlag, useSavedLive } from "../../data/live";
import { NAV_B1_FLAG, useServerFlag } from "../../data/flags";
import { Segmented } from "../../components/Segmented";
import { gpsShortcutSport } from "../../lib/gpsTrack";
import { useGpsRecording } from "../../lib/useGpsRecording";
import { SportSheet, type SheetIntent } from "./SportSheet";
import { colors, space, TOUCH } from "../../theme/tokens";
import { getLocale, t } from "../../i18n";

/** One of the other ways to record: a full-width row with what it does in one line. */
function Way({ icon, title, text, onPress, testID, line }: { icon: IconName; title: string; text: string; onPress: () => void; testID?: string; line?: boolean }) {
  return (
    <Tap onPress={onPress} testID={testID} accessibilityLabel={`${title}. ${text}`} style={[styles.way, line && styles.wayLine]}>
      <Icon name={icon} size={22} color={colors.cy} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T variant="bodyStrong">{title}</T>
        <T variant="small">{text}</T>
      </View>
      <Icon name="chevron" size={18} color={colors.tx3} />
    </Tap>
  );
}

/** Séance tab: what waits on this phone first, then the ways to record: by hand (the default), with the GPS, from a file or a watch. */
export function RecordScreen() {
  const navigation = useNavigation();
  const prefs = usePrefs();
  const { active } = useLogs();
  const draft = useDraftSport();
  const owner = useOwner();
  const queue = useQueue();
  const waiting = queue.owner === owner ? queue.items : [];
  const refused = waiting.filter((i) => i.status === "error").length;
  const [choosing, setChoosing] = useState(false);
  const liveEnabled = useLiveFlag();
  const liveSaved = useSavedLive();
  const [mode, setMode] = useState<"log" | "live">("log");
  // B2 (B1 § 10.6, FF-15): an outing kept on this phone (running, paused, or stopped and not saved) is said first, in the QG's words.
  const gps = useGpsRecording();
  const outing = gps?.rec && Sports.conf(gps.rec.sport) ? { sport: gps.rec.sport, status: gps.rec.status, startedAt: gps.rec.startedAt, live: gps.rec.status === "recording" } : null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const outingAction = useMemo(() => (outing ? localAction(Progress.nextAction({ outing }), { outing }) : null), [outing?.sport, outing?.status, outing?.startedAt]);
  // Navigation A (screens.nav_b1, closed by default): a sport opens its sheet of three intentions. Closed: the form, as before.
  const navB1 = useServerFlag(NAV_B1_FLAG);
  const [sheetSport, setSheetSport] = useState<string | null>(null);
  const recent = useMemo(() => {
    const seen = new Map<string, string>();
    for (const l of active) if (!seen.has(l.sport) && Sports.conf(l.sport)) seen.set(l.sport, l.date);
    return [...seen.entries()].slice(0, 6);
  }, [active]);
  const gpsSport = useMemo(() => gpsShortcutSport(prefs.favoriteSports, recent.map(([s]) => s)), [prefs.favoriteSports, recent]);
  const repeats = useMemo(() => lastSessionsToRepeat(active, 3), [active]);
  const open = (sport: string) => {
    setChoosing(false);
    if (liveEnabled && mode === "live") navigation.navigate("LiveSession", { sport });
    else if (navB1) setSheetSport(sport);
    else navigation.navigate("SessionForm", { sport });
  };
  const follow = (intent: SheetIntent) => {
    if (intent.screen === "GpsRecord") navigation.navigate("GpsRecord", intent.params);
    else if (intent.screen === "LiveSession") navigation.navigate("LiveSession", intent.params);
    else navigation.navigate("SessionForm", intent.params);
  };
  const favorites = prefs.favoriteSports.filter((s) => Sports.conf(s));
  const popular = Sports.POPULAR.filter((s) => !favorites.includes(s) && !recent.some(([r]) => r === s));
  // Four shortcuts (AUD-15): two left most people opening the full catalogue for their third sport.
  const shortcuts = [...new Set([...favorites, ...recent.map(([sport]) => sport), ...popular])].slice(0, 4);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen tab padded={false}>
        {/* The lime field: one question and the way to answer it. Recording starts here, whatever else the page offers below. */}
        <SpaceField id="seance" title={t("session.record.title")} lead={t("session.record.lead")} testID="record-field">
          <View style={{ gap: space.s2 }}>
            {draft ? (
              <Button kind="ink" label={t("session.record.resumeDraft")} icon="edit" onPress={() => navigation.navigate("SessionForm", { sport: draft.sport })} accessibilityHint={t("session.record.draftHint", { sport: Sports.label(draft.sport) })} />
            ) : null}
            <Button kind="ink" label={choosing ? t("session.record.hideSports") : t("session.record.chooseSport")} icon={choosing ? "close" : "search"} onPress={() => setChoosing(!choosing)} testID="record-choose-sport" />
          </View>
        </SpaceField>
        <View style={styles.body}>
        {outing && outingAction ? (
          <Card tone="accent" testID="record-outing" style={{ gap: space.s2 }}>
            <T variant="eyebrow" tone="accent">{outingAction.eyebrow}</T>
            <T variant="h3">{outingAction.title}</T>
            <T variant="small" tone="muted">{outingAction.text}</T>
            <Button label={outingAction.cta.label} icon="route" onPress={() => navigation.navigate("GpsRecord", { sport: outing.sport })} testID="record-outing-open" />
          </Card>
        ) : null}
        {liveEnabled && liveSaved ? (
          <Card tone="accent" testID="record-live-saved" style={{ gap: space.s2 }}>
            <T variant="eyebrow" tone="accent">{t("session.sheet.live")}</T>
            <T variant="small" tone="muted">{t(liveSaved.status === "ended" ? "session.record.liveEnded" : liveSaved.status === "paused" ? "session.record.livePaused" : "session.record.liveOpen", { sport: Sports.label(liveSaved.sport) })}</T>
            <Button label={liveSaved.status === "ended" ? t("session.record.liveValidate") : t("session.record.liveResume")} icon="play" onPress={() => navigation.navigate("LiveSession", { sport: liveSaved.sport })} accessibilityHint={t("session.record.liveHint", { sport: Sports.label(liveSaved.sport) })} testID="live-resume" />
          </Card>
        ) : null}
        {/* What is still on this phone is said first, in one line, with its way out. */}
        {waiting.length ? (
          <Card tone="flat" onPress={() => navigation.navigate("Pending")} testID="record-pending" style={styles.pending}
            accessibilityLabel={refused ? t("session.record.refusedA11y", { count: refused }) : t("session.record.waitingA11y", { count: waiting.length })}>
            <Icon name={refused ? "alert" : "offline"} size={22} color={refused ? colors.err : colors.warn} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T variant="bodyStrong">{refused ? t("session.record.refused", { count: refused }) : t("session.record.waiting", { count: waiting.length })}</T>
              <T variant="small">{refused ? t("session.record.refusedText") : t("session.record.waitingText")}</T>
            </View>
            <Icon name="chevron" size={18} color={colors.tx3} />
          </Card>
        ) : null}
        {liveEnabled ? (
          <Segmented options={[{ value: "log", label: t("session.record.modeLog") }, { value: "live", label: t("session.record.modeLive") }]} value={mode} onChange={setMode} accessibilityLabel={t("session.record.modeA11y")} />
        ) : null}
        {liveEnabled && mode === "live" ? <T variant="small" tone="muted">{t("session.record.liveIntro")}</T> : null}
        {!choosing ? <Section title={t("session.record.quick")}><SportGrid ids={shortcuts} onPick={open} /></Section> : null}
        {!choosing && mode === "log" && repeats.length ? (
          <Section title={t("session.record.repeat")}>
            <View style={{ gap: space.s2 }}>
              {repeats.map((log, i) =>
                i === 0 ? <RepeatLastCard key={log.id} log={log} compact /> : <RepeatLastCard key={log.id} log={log} compact title={t("session.record.repeatSport", { sport: Sports.label(log.sport) })} testID={`repeat-${log.sport}`} />,
              )}
            </View>
          </Section>
        ) : null}
        {choosing ? (
          <>
            <SportSearch onPick={open} />
            {favorites.length ? (
              <Section title={t("session.record.mySports")}>
                <SportGrid ids={favorites} onPick={open} />
              </Section>
            ) : null}
            {recent.length ? (
              <Section title={t("session.record.recent")}>
                <View style={{ gap: space.s2 }}>
                  {recent.map(([sport, date]) => (
                    <Tap key={sport} onPress={() => open(sport)} accessibilityLabel={t("session.record.recentA11y", { sport: Sports.label(sport), day: Format.relativeDay(date) })} style={{ borderRadius: 8 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: space.s3, padding: space.s3, borderRadius: 8, backgroundColor: colors.bg2 }}>
                        <Icon name={Sports.iconOf(sport)} size={22} color={colors.cy} />
                        <View style={{ flex: 1 }}>
                          <T variant="bodyStrong">{Sports.label(sport)}</T>
                          <T variant="caption" tone="faint">
                            {Progress.sportMeta(sport).family ? Sports.FAMILY_LABEL[Sports.familyOf(sport)] : ""} · {Format.relativeDay(date)}
                          </T>
                        </View>
                        <Icon name="plus" size={20} color={colors.tx3} />
                      </View>
                    </Tap>
                  ))}
                </View>
              </Section>
            ) : null}
            <Section title={t("session.record.byFamily")}><SportFamilyPicker onPick={open} /></Section>
            <Section title={t("session.record.popular")}>
              <SportGrid ids={popular} onPick={open} />
            </Section>
          </>
        ) : null}
        {/* The GPS used to be reachable only from inside a running/cycling form (V12-10), the GPX import and the watch from nowhere on
            this screen: the three other ways now sit together, each with what it does. */}
        {!choosing ? (
          <Section title={t("session.record.otherWays")}>
            <Card tone="plain">
              <Way icon="route" title={t("session.record.gpsTitle")} text={t("session.record.gpsText", { sport: Sports.label(gpsSport) })} onPress={() => navigation.navigate("GpsRecord", { sport: gpsSport })} testID="gps-shortcut" />
              <Way line icon="upload" title={t("session.sheet.gpx")} text={t("session.record.gpxText", { sport: getLocale() === "de" ? Sports.label(gpsSport) : Sports.label(gpsSport).toLowerCase() })} onPress={() => navigation.navigate("SessionForm", { sport: gpsSport, importGpx: true })} testID="record-gpx" />
              <Way line icon="pin" title={t("session.record.routesTitle")} text={t("session.record.routesText")} onPress={() => navigation.navigate("Routes")} testID="record-routes" />
              <Way line icon="cloud" title={t("session.record.sourcesTitle")} text={Platform.OS === "ios" ? t("session.record.sourcesTextIos") : t("session.record.sourcesText")} onPress={() => navigation.navigate("Sources")} testID="record-sources" />
            </Card>
          </Section>
        ) : null}
        <T variant="caption" tone="faint">
          {t("session.record.offlineNote")}
        </T>
        </View>
      </Screen>
      <SportSheet sport={sheetSport} onClose={() => setSheetSport(null)} onPick={follow} liveEnabled={liveEnabled} outing={outing} liveOpen={!!liveSaved && liveSaved.status !== "ended"} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.s5, paddingTop: space.s4, gap: space.s5 },
  way: { flexDirection: "row", alignItems: "center", gap: space.s3, paddingVertical: space.s3, minHeight: TOUCH + space.s4 },
  wayLine: { borderTopWidth: 1, borderTopColor: colors.line },
  pending: { flexDirection: "row", alignItems: "center", gap: space.s3 },
});
