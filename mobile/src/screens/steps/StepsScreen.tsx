import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import { Alert, ask } from "../../components/Dialog";
import { PERMISSION_COPY } from "../../lib/permissionCopy";
import { Button } from "../../components/Button";
import { BarChart } from "../../components/Charts";
import { Card } from "../../components/Card";
import { Chip } from "../../components/Chip";
import { Icon } from "../../components/Icon";
import { Group, ListRow } from "../../components/ListRow";
import { Ring } from "../../components/Progress";
import { Screen } from "../../components/Screen";
import { LoadingCards } from "../../components/States";
import { stepsStatus } from "../../components/StepsCard";
import { T } from "../../components/Text";
import { ToggleRow } from "../../components/Toggle";
import { useToast } from "../../components/Toast";
import { useSteps } from "../../data/steps";
import { approxKm } from "../../lib/stepLedger";
import { GOAL_MAX, GOAL_MIN, GOAL_PRESETS, stepsText } from "../../lib/steps";
import { colors, space } from "../../theme/tokens";
import { Format } from "../../core";
import { formatDate, getLocale, getLocaleTag, t } from "../../i18n";

// i18n-dynamic: "settings.steps.day."
const DAY = (index: number) => t(`settings.steps.day.${index as 0 | 1 | 2 | 3 | 4 | 5 | 6}`);
const dayName = (day: string) => formatDate(new Date(`${day}T12:00:00`), { weekday: "long", day: "numeric", month: "long" });
/** « ≈ 3,2 km »: French keeps its historical wording; other languages use the shared distance format. */
const distance = (steps: number) => `≈ ${getLocale() === "fr" ? `${String(approxKm(steps)).replace(".", ",")} km` : Format.distance(approxKm(steps))}`;

/** The steps, in one place (V12-01): today's ring, the goal, the week, and where the numbers come from. TITAN's own counter is the
    default way to count; Santé Connect stays available for people who already use it. */
export function StepsScreen() {
  const s = useSteps();
  const navigation = useNavigation();
  const toast = useToast();
  const { width, fontScale } = useWindowDimensions();
  const [editing, setEditing] = useState(false);
  if (s.loading && !s.hasAny) return <Screen><LoadingCards count={1} label={t("settings.steps.loading")} /></Screen>;
  // iPhone (C1 P1-5): no step sensor module and no Health Connect. Nothing is counted, so nothing is shown or offered as if it were.
  const noSourceHere = Platform.OS === "ios" && !s.own.supported && s.connected !== true;
  const empty = noSourceHere && !s.hasAny;
  const v = s.view;
  const status = stepsStatus(s, Date.now());
  const done = v.ratio !== null && v.ratio >= 1;
  const outsideRing = width < 360 || fontScale > 1.3;
  const reading = <View style={styles.reading}>
    {v.today !== null ? (
      <T variant="display" numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={t("settings.steps.todayA11y", { steps: stepsText(v.today) })}>
        {stepsText(v.today)}
      </T>
    ) : <T tone="muted" center>{s.failed ? t("settings.steps.unavailable") : t("settings.steps.noNumber")}</T>}
    <T variant="caption" tone="faint" center>{v.goal ? t("settings.steps.ofGoal", { goal: stepsText(v.goal) }) : t("settings.steps.today")}</T>
  </View>;
  const trend = v.trend === "up" ? t("settings.steps.trendUp") : v.trend === "down" ? t("settings.steps.trendDown") : v.trend === "flat" ? t("settings.steps.trendFlat") : null;

  const toggleOwn = async (on: boolean) => {
    if (on) {
      const r = await s.own.enable(() => ask(PERMISSION_COPY.steps.title, PERMISSION_COPY.steps.message, { confirmLabel: PERMISSION_COPY.steps.confirmLabel }));
      if (r === "cancelled") return;
      if (r === "unsupported") toast({ kind: "warn", title: t("settings.steps.noSensorTitle"), message: t("settings.steps.noSensorText") });
      else if (r === "blocked") toast({ kind: "warn", title: t("settings.steps.blockedTitle"), message: t(Platform.OS === "ios" ? "settings.steps.blockedTextIos" : "settings.steps.blockedText") });
      else if (r === "denied") toast({ kind: "warn", title: t("settings.steps.deniedTitle"), message: t("settings.steps.deniedText") });
      else toast({ kind: "ok", title: t("settings.steps.enabledTitle"), message: t("settings.steps.enabledText") });
    } else await s.own.disable();
  };

  return (
    <Screen>
      <Card style={{ alignItems: "center", gap: space.s3, paddingVertical: space.s6 }} testID="steps-hero">
        {v.today !== null && v.goal ? <Ring value={v.ratio ?? 0} size={outsideRing ? 92 : 168} stroke={outsideRing ? 8 : 12} color={done ? colors.ok : colors.cy}>
          {outsideRing ? <Icon name={done ? "check" : "run"} color={done ? colors.ok : colors.cy} /> : reading}
        </Ring> : null}
        {outsideRing || v.today === null || !v.goal ? reading : null}
        {v.today !== null ? (
          <T variant="small" center>
            {done ? t("settings.steps.goalReached", { distance: distance(v.today) }) : v.goal ? t("settings.steps.remaining", { steps: stepsText(Math.max(0, v.goal - v.today)), distance: distance(v.today) }) : distance(v.today)}
          </T>
        ) : null}
        <View style={styles.status}>
          {status.live ? <View style={styles.dot} /> : null}
          <T variant="caption" tone={status.level === "fresh" ? "accent" : "warn"} center style={styles.statusText} testID="steps-freshness">
            {status.live ? t("settings.steps.live", { status: status.text }) : status.text}
          </T>
        </View>
        {s.own.partialFirstDay && s.source === "titan" && s.own.startedAt ? (
          <T variant="caption" tone="faint" center>
            {t("settings.steps.countedSince", { time: new Date(s.own.startedAt).toLocaleTimeString(getLocaleTag(), { hour: "2-digit", minute: "2-digit" }) })}
          </T>
        ) : null}
        {s.own.estimatedToday > 0 ? (
          <T variant="caption" tone="faint" center>
            {t("settings.steps.estimated", { steps: stepsText(s.own.estimatedToday) })}
          </T>
        ) : null}
      </Card>

      <Button kind="secondary" icon="compass" label={t("settings.steps.explore")} onPress={() => navigation.navigate("Sentiers")} />

      {empty ? null : <Group title={t("settings.steps.goal")}>
        <View style={styles.goal}>
          <View style={styles.chips}>
            {GOAL_PRESETS.map((g) => (
              <Chip key={g} label={stepsText(g)} selected={v.goal === g} onPress={() => { s.setGoal(g); setEditing(false); }} />
            ))}
          </View>
          {v.goal ? (
            editing ? (
              <View style={styles.chips}>
                <Chip label={`−${stepsText(1000)}`} onPress={() => s.setGoal(Math.max(GOAL_MIN, v.goal! - 1000))} />
                <Chip label={`+${stepsText(1000)}`} onPress={() => s.setGoal(Math.min(GOAL_MAX, v.goal! + 1000))} />
                <Chip label={t("settings.steps.noGoal")} onPress={() => { s.setGoal(null); setEditing(false); }} />
              </View>
            ) : (
              <Button small kind="ghost" label={t("settings.steps.fineTune")} onPress={() => setEditing(true)} style={{ alignSelf: "flex-start" }} />
            )
          ) : (
            <T variant="caption" tone="faint">
              {t("settings.steps.goalHint")}
            </T>
          )}
        </View>
      </Group>}

      {empty ? null : <Group title={t("settings.steps.thisWeek")}>
        <View style={{ padding: space.s4, gap: space.s2 }}>
          <BarChart
            data={v.week.map((w, i) => ({ label: DAY(new Date(`${w.day}T12:00:00`).getDay()), value: w.steps ?? 0, highlight: i === 6, display: w.steps === null ? "–" : stepsText(w.steps), detail: w.steps === null ? t("settings.steps.noNumberDay", { day: dayName(w.day) }) : dayName(w.day) }))}
            height={120}
            scale={false}
            accessibilityLabel={v.weekAverage ? t("settings.steps.weekA11yAverage", { average: stepsText(v.weekAverage) }) : t("settings.steps.weekA11y")}
          />
          <T variant="caption" tone="faint">
            {trend ? `${trend} · ` : ""}
            {v.month.average ? t("settings.steps.month", { average: stepsText(v.month.average), count: v.month.days }) : t("settings.steps.noMonth")}
          </T>
        </View>
      </Group>}

      {noSourceHere ? (
        <Card style={{ gap: 6 }} testID="steps-ios">
          <T variant="bodyStrong">{t("settings.steps.iosTitle")}</T>
          <T variant="small">{t("settings.steps.iosText")}</T>
        </Card>
      ) : <Group title={t("settings.steps.sources")}>
        <ToggleRow
          label={t("settings.steps.titanCounter")}
          hint={s.own.supported ? t("settings.steps.sensorHint") : t("settings.steps.noSensorHint")}
          value={s.own.enabled}
          disabled={!s.own.supported}
          onChange={toggleOwn}
          last={Platform.OS === "ios"}
          testID="steps-own-toggle"
        />
        {Platform.OS === "ios" ? null : <ListRow icon="heart" title={t("settings.sources.healthConnect")} subtitle={s.connected ? t("settings.steps.hcConnected") : t("settings.steps.hcOptional")} onPress={() => navigation.navigate("HealthConnect")} last />}
      </Group>}

      {s.connected ? (
        <Button kind="secondary" icon="restore" label={s.syncing ? t("settings.steps.refreshing") : t("settings.steps.refresh")} disabled={s.syncing} onPress={() => s.refresh(false)} testID="steps-refresh" />
      ) : null}
      {s.error ? (
        <T variant="caption" tone="warn" accessibilityRole="alert">
          {s.error}
        </T>
      ) : null}

      {noSourceHere && !s.own.startedAt ? null : <Card tone="flat" style={{ gap: 6 }}>
        <View style={styles.status}>
          <Icon name="shield" size={18} color={colors.cy} />
          <T variant="bodyStrong">{t("settings.steps.honestTitle")}</T>
        </View>
        <T variant="small">
          {t("settings.steps.honestText")}
        </T>
        {s.own.startedAt ? (
          <Button
            small
            kind="ghost"
            label={t("settings.steps.clear")}
            onPress={() =>
              Alert.alert(t("settings.steps.clearTitle"), t("settings.steps.clearText"), [
                { text: t("common.cancel"), style: "cancel" },
                { text: t("settings.steps.clearConfirm"), style: "destructive", onPress: () => s.own.clear() },
              ])
            }
            style={{ alignSelf: "flex-start" }}
            testID="steps-clear"
          />
        ) : null}
      </Card>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  reading: { alignItems: "center", paddingHorizontal: space.s3, maxWidth: "100%" },
  status: { flexDirection: "row", alignItems: "center", gap: 8, justifyContent: "center", maxWidth: "100%" },
  statusText: { flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.cy },
  goal: { padding: space.s4, gap: space.s3 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
