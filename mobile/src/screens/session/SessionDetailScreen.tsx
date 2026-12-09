import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { recordLabel } from "../../lib/recordBook";
import { StyleSheet, View } from "react-native";
import { SessionRoute } from "./RoutesScreen";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Chip } from "../../components/Chip";
import { Screen } from "../../components/Screen";
import { Section, Stat, StatRow } from "../../components/Section";
import { sessionHeadline } from "../../components/SessionRow";
import { Icon } from "../../components/Icon";
import { EmptyState, ErrorState, LoadingCards } from "../../components/States";
import { ChangesCard } from "../../components/ChangesCard";
import { ComparisonCard } from "../../components/ComparisonCard";
import { MatchCard } from "../../components/MatchCard";
import { SyncCard, useSyncView } from "../../components/SyncCard";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Format, Progress, Sports, Training } from "../../core";
import { recordText, sessionRecords } from "../../core/moment";
import { climbLabel, exerciseLabel, rpeText } from "../../core/session";
import { metricFields, metricLabel, metricOptionLabel, metricUnitLabel } from "../../core/sportMetrics";
import { formatNumber, getLocale, t } from "../../i18n";
import { sessionStory } from "../../core/shareStory";
import { useLogs, useProfile, useUpdateSession } from "../../data/hooks";
import { useOwner } from "../../data/auth";
import { CoachFeedbackList } from "../community/CoachFeedback";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import type { RootParams } from "../../navigation/types";
import type { TrainingLog } from "../../core/types";
import { colors, space } from "../../theme/tokens";

export function SessionDetailScreen(props: NativeStackScreenProps<RootParams, "SessionDetail">) {
  const { navigation, route } = props;
  const q = useLogs();
  const online = useOnline();
  const { logs, archived } = q;
  const log = [...logs, ...archived].find((l) => l.id === route.params.id || l.client_event_id === route.params.id);
  /* B2 (SIM-10, SIM-16): a link to a session this phone does not hold yet is not « introuvable » while the journal is still
     loading, says what failed when it cannot load, and otherwise leads to the journal and to its archives. */
  const partial = q.coverage?.complete === false;
  if (!log && ((q.data === undefined && q.isError) || (partial && !q.isFetching)))
    return (
      <Screen>
        {/* E4.1 (R-21): the website's words — offline it cannot be checked; online it is unavailable for now (js/app/journal.js). */}
        <ErrorState error={q.error} title={online ? t("session.detail.unavailable") : t("session.detail.offlineCheck")} onRetry={() => void q.refetch()} />
      </Screen>
    );
  if (!log && (q.data === undefined || partial))
    return (
      <Screen>
        <LoadingCards count={2} label={t("session.detail.loading")} />
      </Screen>
    );
  if (!log)
    return (
      <Screen>
        <EmptyState
          icon="journal"
          title={t("session.detail.notFound")}
          text={t("session.detail.notFoundText")}
          action={t("session.detail.openJournal")}
          onAction={() => navigation.replace("Journal")}
        />
        <Button label={t("session.detail.seeArchives")} icon="archive" kind="ghost" onPress={() => navigation.replace("Journal", { archived: true })} testID="detail-missing-archives" />
      </Screen>
    );
  return <SessionSheet {...props} log={log} logs={logs} />;
}

function SessionSheet({ navigation, log, logs }: NativeStackScreenProps<RootParams, "SessionDetail"> & { log: TrainingLog; logs: TrainingLog[] }) {
  const update = useUpdateSession();
  const online = useOnline();
  const owner = useOwner();
  const toast = useToast();
  const username = useProfile().data?.username ?? null;
  const sync = useSyncView(log).view;

  const d = log.details || {};
  const effort = Progress.effortOf(log);
  const minutes = Training.duration(log);
  const confirmed = log.syncStatus === "confirmed";
  const ex = d.exercises || [];
  const extras = (d.extras || {}) as Record<string, unknown>;
  const records = confirmed && !log.archived_at ? sessionRecords(logs, log) : [];

  /* Archiving and restoring are reversible: no "are you sure?", the action happens and "Annuler" is one tap away (V12-17). */
  async function archive() {
    if (!log) return;
    const toArchive = !log.archived_at;
    try {
      const row = await update.mutateAsync({ log, patch: { archived: toArchive } });
      toast({
        kind: "ok",
        title: toArchive ? t("session.detail.archived") : t("session.detail.restored"),
        message: toArchive ? t("session.detail.archivedText") : t("session.detail.restoredText"),
        action: toArchive
          ? {
              label: t("common.cancel"),
              onPress: () =>
                update
                  .mutateAsync({ log: row, patch: { archived: false } })
                  .then(() => toast({ kind: "ok", title: t("session.detail.restored") }))
                  .catch((e) => toast({ kind: "err", title: t("session.detail.restoreFailed"), message: errorMessage(e) })),
            }
          : undefined,
      });
      if (toArchive) navigation.goBack();
    } catch (e) {
      toast({ kind: "err", title: t("session.detail.updateFailed"), message: errorMessage(e) });
    }
  }

  return (
    <Screen>
      <View style={{ gap: 6 }}>
        <T variant="eyebrow" tone="accent">
          {Sports.label(log.sport)}
        </T>
        <T variant="display">{sessionHeadline(log)}</T>
        <T tone="muted">
          {t("session.detail.dateTime", { date: Format.longDate(log.date), time: Format.time(log.date) })}
        </T>
        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
          {log.archived_at ? <Chip label={t("session.detail.archivedChip")} tone="warn" /> : null}
          {!confirmed ? <Chip label={sync.label} tone={sync.tone === "muted" ? "default" : sync.tone} icon={sync.state === "refused" ? "alert" : "offline"} /> : null}
          {d.historical ? <Chip label={t("session.detail.historicalChip")} /> : null}
        </View>
      </View>

      <StatRow flat>
        <Stat label={t("session.detail.statDuration")} value={minutes ? Format.duration(minutes) : effort.estimated ? `≈ ${Format.duration(effort.minutes)}` : "—"} />
        {log.unit === "km" && minutes ? <Stat label={Sports.paceMode(log.sport) === "pace" ? t("session.detail.statPace") : t("session.detail.statSpeed")} value={Sports.paceMode(log.sport) === "pace" ? Format.pace(Number(log.val), minutes) : Format.speed(Number(log.val), minutes)} /> : <Stat label={t("session.detail.statEffort")} value={String(Math.round(effort.effortMinutes))} />}
        <Stat label={confirmed ? t("session.detail.xpConfirmed") : t("session.detail.xpEstimated")} value={confirmed ? Format.number(log.xp) : `≈ ${Format.number(effort.xp)}`} tone="accent" />
      </StatRow>

      {confirmed && !d.historical ? (
        <Card tone="flat" style={{ gap: 4 }}>
          <T variant="small">
            {t(d.dailyCapped || d.weeklyCapped ? "session.detail.grantedCapped" : "session.detail.granted", { xp: Format.number(log.xp), credits: Format.number(Number(d.credits) || 0) })}
          </T>
          <T variant="caption" tone="faint">
            {t(effort.rpe ? "session.detail.counted" : "session.detail.countedDefault", { minutes: Math.round(effort.counted), intensity: getLocale() === "fr" ? String(effort.intensity).replace(".", ",") : formatNumber(Number(effort.intensity), 2), rpe: effort.rpe })}
          </T>
        </Card>
      ) : null}

      {records.length ? (
        <Card tone="amber" style={{ gap: space.s2 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <T variant="eyebrow" tone="amber">
              {records.length > 1 ? t("session.detail.recordsThatDay") : t("session.detail.recordThatDay")}
            </T>
            <Icon name="trophy" size={18} color={colors.am} />
          </View>
          {records.map((r) => (
            <View key={r.id} style={{ flexDirection: "row", alignItems: "center", gap: space.s3 }}>
              <T variant="small" tone="default" style={{ flex: 1 }}>
                {recordLabel(r)}
              </T>
              <T variant="bodyStrong" tone="amber">
                {recordText(r)}
              </T>
              <T variant="caption" tone="faint">
                {r.previous ? t("session.detail.before", { value: recordText(r, r.previous.value) }) : t("session.detail.firstMark")}
              </T>
            </View>
          ))}
        </Card>
      ) : null}

      {d.elevation || d.bio?.rpe ? (
        <StatRow flat>
          {d.elevation ? <Stat label={t("session.detail.statElevation")} value={`${Format.number(Number(d.elevation))} m`} /> : null}
          {d.bio?.rpe ? <Stat label={rpeText(Number(d.bio.rpe)) ?? t("session.detail.rpe")} value={`${d.bio.rpe}/10`} /> : null}
        </StatRow>
      ) : null}

      {ex.length ? (
        <Section title={t("session.detail.exercises")}>
          {ex.map((e, i) => (
            <Card key={i} style={{ gap: 6 }}>
              <T variant="bodyStrong">
                {exerciseLabel(e.name)}
                {e.variant ? ` · ${e.variant}` : ""}
              </T>
              {(e.setRows || []).map((s, k) => (
                <View key={k} style={styles.set}>
                  <T variant="caption" tone="faint" style={{ width: 56 }}>
                    {t("session.detail.set", { n: k + 1 })}
                  </T>
                  <T variant="small" tone="default">
                    {s.seconds ? `${s.seconds} s` : s.weight ? t("session.detail.setLoad", { weight: Format.number(s.weight, 1), reps: s.reps }) : t("session.detail.setReps", { reps: s.reps })}
                    {s.rir !== null && s.rir !== undefined ? ` · RIR ${s.rir}` : ""}
                  </T>
                </View>
              ))}
              {e.volume ? (
                <T variant="caption" tone="muted">
                  {t("session.detail.volume", { volume: Format.number(e.volume) })}
                </T>
              ) : null}
            </Card>
          ))}
        </Section>
      ) : null}

      {extras.climbing_discipline ? (
        <Card style={{ gap: 4 }}>
          <T variant="bodyStrong">
            {climbLabel(String(extras.climbing_discipline))} · {climbLabel(String(extras.location || ""))} · {climbLabel(String(extras.grade_system || ""))}
          </T>
          <T variant="small">{[extras.attempts !== undefined ? t("session.detail.attempts", { n: String(extras.attempts) }) : null, extras.successful_routes !== undefined ? t("session.detail.successes", { n: String(extras.successful_routes) }) : null, extras.max_done ? t("session.detail.bestGrade", { grade: String(extras.max_done) }) : null, extras.belay ? climbLabel(String(extras.belay)) : null].filter(Boolean).join(" · ")}</T>
        </Card>
      ) : null}

      {d.note ? (
        <Section title={t("session.edit.note")}>
          <Card tone="flat">
            <T>{d.note}</T>
          </Card>
        </Section>
      ) : null}

      {/* V1.7.1: the comparison and the selection behind it (rule, sample, sources, limits), shared rule with the website. */}
      <ComparisonCard log={log} logs={logs} onOpen={(id) => navigation.push("SessionDetail", { id })} />

      {metricFields(log.sport, true).some((f) => extras[f.id] !== undefined && extras[f.id] !== null && extras[f.id] !== "") ? <Section title={t("session.detail.measures")}>
        <Card tone="flat" style={{ gap: 8 }}>
          {metricFields(log.sport, true).filter((f) => extras[f.id] !== undefined && extras[f.id] !== null && extras[f.id] !== "").map((f) => <View key={f.id} style={{ gap: 2 }}><T variant="caption" tone="muted">{metricLabel(f)}</T><T variant="small">{typeof extras[f.id] === "boolean" ? extras[f.id] ? t("common.yes") : t("common.no") : f.type === "select" ? metricOptionLabel(String(extras[f.id])) : String(extras[f.id])}{f.unit ? ` ${metricUnitLabel(f.unit)}` : ""}</T></View>)}
          <T variant="caption" tone="faint">{t("session.detail.measuresNote")}</T>
        </Card>
      </Section> : null}

      {/* V1.9.2: the coach's feedback on this very session, read from it (nothing when the flag is closed or there is none). */}
      {confirmed && /^[0-9a-f-]{36}$/i.test(log.id) ? <CoachFeedbackList owner={owner} online={online} sessionId={log.id} /> : null}
      <View style={{ gap: space.s3 }}>
        {/* « Partager » (before V2): a story card of this session, opened on its preview; nothing is sent without the person's choice. */}
        {!log.archived_at && log.syncStatus !== "error" ? <Button label={t("session.detail.share")} icon="share" kind="secondary" onPress={() => navigation.navigate("ShareStory", { kind: "session", input: sessionStory(log, { logs, name: username }) })} testID="detail-share" /> : null}
        <Button label={t("session.detail.redo")} icon="copy" kind="secondary" onPress={() => navigation.navigate("SessionForm", { sport: log.sport, duplicateOf: log.id })} />
        {confirmed ? <Button label={t("session.detail.correct")} icon="edit" kind="secondary" disabled={!online} onPress={() => navigation.navigate("SessionEdit", { id: log.id })} /> : null}
        {confirmed ? <Button label={log.archived_at ? t("session.detail.restore") : t("session.detail.archive")} icon={log.archived_at ? "restore" : "archive"} kind={log.archived_at ? "secondary" : "danger"} disabled={!online} loading={update.isPending} onPress={archive} /> : null}
        {!online && confirmed ? (
          <T variant="caption" tone="faint" center>
            {t("session.detail.needsConnection")}
          </T>
        ) : null}
        {!confirmed ? <Button label={t("session.detail.seePending")} kind="ghost" onPress={() => navigation.navigate("Pending")} /> : null}
      </View>
      <SyncCard log={log} onCorrect={(item) => navigation.navigate("SessionForm", { sport: log.sport, duplicateOf: item.payload.details.client_event_id!, replaces: item.key })} onRemoved={() => navigation.goBack()} />
      <MatchCard log={log} logs={logs} />
      <ChangesCard log={log} />
      <T variant="caption" tone="faint" center style={{ color: colors.tx3 }}>
        {t("session.detail.noRewardChange")}
      </T>
      {log.client_event_id ? <SessionRoute eventId={log.client_event_id} onOpen={(id) => navigation.navigate("Route", { id })} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ set: { flexDirection: "row", alignItems: "center", gap: 8 } });
