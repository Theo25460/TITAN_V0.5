import type { NativeStackScreenProps } from "@react-navigation/native-stack";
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
import { RPE_TEXT } from "../../core/session";
import { metricFields } from "../../core/sportMetrics";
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
  const { logs, archived } = q;
  const log = [...logs, ...archived].find((l) => l.id === route.params.id || l.client_event_id === route.params.id);
  /* B2 (SIM-10, SIM-16): a link to a session this phone does not hold yet is not « introuvable » while the journal is still
     loading, says what failed when it cannot load, and otherwise leads to the journal and to its archives. */
  if (!log && q.data === undefined && q.isError)
    return (
      <Screen>
        <ErrorState error={q.error} title="Séance indisponible pour l’instant" onRetry={() => void q.refetch()} />
      </Screen>
    );
  if (!log && q.data === undefined)
    return (
      <Screen>
        <LoadingCards count={2} label="Chargement de la séance" />
      </Screen>
    );
  if (!log)
    return (
      <Screen>
        <EmptyState
          icon="journal"
          title="Séance introuvable"
          text="Elle a peut-être été archivée ou supprimée, ou n’est pas encore arrivée sur ce téléphone. Une séance archivée reste dans les archives du journal."
          action="Ouvrir le journal"
          onAction={() => navigation.replace("Journal")}
        />
        <Button label="Voir les archives" icon="archive" kind="ghost" onPress={() => navigation.replace("Journal", { archived: true })} testID="detail-missing-archives" />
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
        title: toArchive ? "Séance archivée" : "Séance restaurée",
        message: toArchive ? "Elle quitte ton journal et tes statistiques et reste dans les archives, restaurable à tout moment. L’XP déjà gagnée reste acquise." : "Elle revient dans ton journal, tes statistiques et tes records.",
        action: toArchive
          ? {
              label: "Annuler",
              onPress: () =>
                update
                  .mutateAsync({ log: row, patch: { archived: false } })
                  .then(() => toast({ kind: "ok", title: "Séance restaurée" }))
                  .catch((e) => toast({ kind: "err", title: "Restauration impossible", message: errorMessage(e) })),
            }
          : undefined,
      });
      if (toArchive) navigation.goBack();
    } catch (e) {
      toast({ kind: "err", title: "Modification impossible", message: errorMessage(e) });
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
          {Format.longDate(log.date)} à {Format.time(log.date)}
        </T>
        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
          {log.archived_at ? <Chip label="Archivée" tone="warn" /> : null}
          {!confirmed ? <Chip label={sync.label} tone={sync.tone === "muted" ? "default" : sync.tone} icon={sync.state === "refused" ? "alert" : "offline"} /> : null}
          {d.historical ? <Chip label="Historique (sans XP)" /> : null}
        </View>
      </View>

      <StatRow flat>
        <Stat label="durée" value={minutes ? Format.duration(minutes) : effort.estimated ? `≈ ${Format.duration(effort.minutes)}` : "—"} />
        {log.unit === "km" && minutes ? <Stat label={Sports.paceMode(log.sport) === "pace" ? "allure" : "vitesse"} value={Sports.paceMode(log.sport) === "pace" ? Format.pace(Number(log.val), minutes) : Format.speed(Number(log.val), minutes)} /> : <Stat label="min d’effort" value={String(Math.round(effort.effortMinutes))} />}
        <Stat label={confirmed ? "XP confirmée" : "XP estimée"} value={confirmed ? Format.number(log.xp) : `≈ ${Format.number(effort.xp)}`} tone="accent" />
      </StatRow>

      {confirmed && !d.historical ? (
        <Card tone="flat" style={{ gap: 4 }}>
          <T variant="small">
            {Format.number(log.xp)} XP et {Format.number(Number(d.credits) || 0)} crédits accordés par le serveur.
            {d.dailyCapped || d.weeklyCapped ? " Un plafond (1 800 XP/jour, 9 600/semaine) a limité cette récompense." : ""}
          </T>
          <T variant="caption" tone="faint">
            {Math.round(effort.counted)} min comptées × intensité {String(effort.intensity).replace(".", ",")}
            {effort.rpe ? ` (ressenti ${effort.rpe}/10)` : " (ressenti non renseigné : 5 par défaut)"}.
          </T>
        </Card>
      ) : null}

      {records.length ? (
        <Card tone="amber" style={{ gap: space.s2 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <T variant="eyebrow" tone="amber">
              {records.length > 1 ? "Records établis ce jour-là" : "Record établi ce jour-là"}
            </T>
            <Icon name="trophy" size={18} color={colors.am} />
          </View>
          {records.map((r) => (
            <View key={r.id} style={{ flexDirection: "row", alignItems: "center", gap: space.s3 }}>
              <T variant="small" tone="default" style={{ flex: 1 }}>
                {r.label}
              </T>
              <T variant="bodyStrong" tone="amber">
                {recordText(r)}
              </T>
              <T variant="caption" tone="faint">
                {r.previous ? `avant ${recordText(r, r.previous.value)}` : "premier repère"}
              </T>
            </View>
          ))}
        </Card>
      ) : null}

      {d.elevation || d.bio?.rpe ? (
        <StatRow flat>
          {d.elevation ? <Stat label="dénivelé" value={`${Format.number(Number(d.elevation))} m`} /> : null}
          {d.bio?.rpe ? <Stat label={RPE_TEXT[Number(d.bio.rpe)] ?? "Ressenti"} value={`${d.bio.rpe}/10`} /> : null}
        </StatRow>
      ) : null}

      {ex.length ? (
        <Section title="Exercices">
          {ex.map((e, i) => (
            <Card key={i} style={{ gap: 6 }}>
              <T variant="bodyStrong">
                {e.name}
                {e.variant ? ` · ${e.variant}` : ""}
              </T>
              {(e.setRows || []).map((s, k) => (
                <View key={k} style={styles.set}>
                  <T variant="caption" tone="faint" style={{ width: 56 }}>
                    Série {k + 1}
                  </T>
                  <T variant="small" tone="default">
                    {s.seconds ? `${s.seconds} s` : `${s.weight ? `${Format.number(s.weight, 1)} kg × ` : ""}${s.reps} rép.`}
                    {s.rir !== null && s.rir !== undefined ? ` · RIR ${s.rir}` : ""}
                  </T>
                </View>
              ))}
              {e.volume ? (
                <T variant="caption" tone="muted">
                  Volume : {Format.number(e.volume)} kg
                </T>
              ) : null}
            </Card>
          ))}
        </Section>
      ) : null}

      {extras.climbing_discipline ? (
        <Card style={{ gap: 4 }}>
          <T variant="bodyStrong">
            {String(extras.climbing_discipline)} · {String(extras.location || "")} · {String(extras.grade_system || "")}
          </T>
          <T variant="small">{[extras.attempts !== undefined ? `${extras.attempts} essais` : null, extras.successful_routes !== undefined ? `${extras.successful_routes} réussites` : null, extras.max_done ? `meilleure cotation ${extras.max_done}` : null, extras.belay ? String(extras.belay) : null].filter(Boolean).join(" · ")}</T>
        </Card>
      ) : null}

      {d.note ? (
        <Section title="Note">
          <Card tone="flat">
            <T>{d.note}</T>
          </Card>
        </Section>
      ) : null}

      {/* V1.7.1: the comparison and the selection behind it (rule, sample, sources, limits), shared rule with the website. */}
      <ComparisonCard log={log} logs={logs} onOpen={(id) => navigation.push("SessionDetail", { id })} />

      {metricFields(log.sport, true).some((f) => extras[f.id] !== undefined && extras[f.id] !== null && extras[f.id] !== "") ? <Section title="Mesures enregistrées">
        <Card tone="flat" style={{ gap: 8 }}>
          {metricFields(log.sport, true).filter((f) => extras[f.id] !== undefined && extras[f.id] !== null && extras[f.id] !== "").map((f) => <View key={f.id} style={{ gap: 2 }}><T variant="caption" tone="muted">{f.label}</T><T variant="small">{typeof extras[f.id] === "boolean" ? extras[f.id] ? "Oui" : "Non" : String(extras[f.id])}{f.unit ? ` ${f.unit}` : ""}</T></View>)}
          <T variant="caption" tone="faint">Valeurs enregistrées avec cette séance ; les champs absents restent inconnus.</T>
        </Card>
      </Section> : null}

      {/* V1.9.2: the coach's feedback on this very session, read from it (nothing when the flag is closed or there is none). */}
      {confirmed && /^[0-9a-f-]{36}$/i.test(log.id) ? <CoachFeedbackList owner={owner} online={online} sessionId={log.id} /> : null}
      <View style={{ gap: space.s3 }}>
        {/* « Partager » (before V2): a story card of this session, opened on its preview; nothing is sent without the person's choice. */}
        {!log.archived_at && log.syncStatus !== "error" ? <Button label="Partager" icon="share" kind="secondary" onPress={() => navigation.navigate("ShareStory", { kind: "session", input: sessionStory(log, { logs, name: username }) })} testID="detail-share" /> : null}
        <Button label="Refaire cette séance" icon="copy" kind="secondary" onPress={() => navigation.navigate("SessionForm", { sport: log.sport, duplicateOf: log.id })} />
        {confirmed ? <Button label="Corriger" icon="edit" kind="secondary" disabled={!online} onPress={() => navigation.navigate("SessionEdit", { id: log.id })} /> : null}
        {confirmed ? <Button label={log.archived_at ? "Restaurer dans le journal" : "Archiver"} icon={log.archived_at ? "restore" : "archive"} kind={log.archived_at ? "secondary" : "danger"} disabled={!online} loading={update.isPending} onPress={archive} /> : null}
        {!online && confirmed ? (
          <T variant="caption" tone="faint" center>
            Corriger ou archiver une séance déjà synchronisée demande une connexion.
          </T>
        ) : null}
        {!confirmed ? <Button label="Voir les envois en attente" kind="ghost" onPress={() => navigation.navigate("Pending")} /> : null}
      </View>
      <SyncCard log={log} onCorrect={(item) => navigation.navigate("SessionForm", { sport: log.sport, duplicateOf: item.payload.details.client_event_id!, replaces: item.key })} onRemoved={() => navigation.goBack()} />
      <MatchCard log={log} logs={logs} />
      <ChangesCard log={log} />
      <T variant="caption" tone="faint" center style={{ color: colors.tx3 }}>
        Les corrections ne changent jamais les récompenses déjà attribuées.
      </T>
      {log.client_event_id ? <SessionRoute eventId={log.client_event_id} onOpen={(id) => navigation.navigate("Route", { id })} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ set: { flexDirection: "row", alignItems: "center", gap: 8 } });
