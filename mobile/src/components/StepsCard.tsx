import { useNavigation } from "@react-navigation/native";
import { Platform, View } from "react-native";
import { useSteps } from "../data/steps";
import { Format } from "../core";
import { formatNumber, formatTime, getLocale, t } from "../i18n";
import { useOnline } from "../lib/network";
import { approxKm } from "../lib/stepLedger";
import { freshness, stepsText } from "../lib/steps";
import { feuille } from "../theme/mode";
import { colors, space, TOUCH } from "../theme/tokens";
import { PERMISSION_COPY } from "../lib/permissionCopy";
import { Button } from "./Button";
import { ask } from "./Dialog";
import { Card } from "./Card";
import { Icon } from "./Icon";
import { Ring } from "./Progress";
import { Skeleton } from "./States";
import { T } from "./Text";

const go = (navigation: unknown, name: string) => (navigation as { navigate: (n: string) => void }).navigate(name);

/** C2: French keeps its exact writing (« 12 345 », « 0,4 km »); other languages use their own digits and units. */
const stepsNum = (n: number) => (getLocale() === "fr" ? stepsText(n) : formatNumber(n));
const kmText = (steps: number) => {
  const km = approxKm(steps);
  return getLocale() === "fr" ? `${String(km).replace(".", ",")} km` : Format.distance(km);
};

/** One honest line under the number: where it comes from and how fresh it is. Never "temps réel" for a delayed source. */
export function stepsStatus(s: { source: "titan" | "health_connect" | null; own: { live: boolean; partialFirstDay: boolean; startedAt: number | null }; view: { lastUpdate: string | null } }, now: number) {
  if (s.source === "titan" && s.own.live) return { live: true, text: t("home.steps.liveCounter"), level: "fresh" as const };
  if (s.source === "titan") return { live: false, text: t("home.steps.titanCounter"), level: "old" as const };
  const f = freshness(s.view.lastUpdate, now);
  return { live: false, text: s.source === "health_connect" ? t("home.steps.healthConnect", { freshness: f.label }) : f.label, level: f.level };
}

/** Steps of the day on the QG: a ring, the number, the goal. Tap for the week, the goal and the sources. Honest by construction: a day
    without a number says so (never 0), two sources are never added, and the invitations only appear when they bring something. */
export function StepsCard() {
  return <StepsCardView s={useSteps()} />;
}

type StepsState = ReturnType<typeof useSteps>;

/** `quiet` (the QG): while nothing is counted, one line that opens the steps screen instead of an activation or connection button.
    The buttons and their permission explanation stay on the steps screen, where the player went on purpose. */
export function StepsCardView({ s, quiet = false }: { s: StepsState; quiet?: boolean }) {
  const navigation = useNavigation();
  const online = useOnline();
  if (s.failed && !quiet) return null;

  if (quiet && !s.hasAny) {
    if (s.loading) return <View style={{ minHeight: TOUCH + space.s4 }} testID="steps-loading" accessibilityLabel={t("home.steps.loadingA11y")} />;
    const invite = !s.failed && ((s.own.supported && !s.own.enabled) || s.connected === false || !s.own.supported);
    // R-9 (as the website's QG, pas.js glance): a read that failed says so, in the same place, instead of the line vanishing.
    if (!invite && (s.failed || s.readFailed)) {
      const reason = !online ? t("home.steps.offlineReason") : t("home.steps.failedReason");
      return (
        <Card tone="flat" onPress={() => go(navigation, "Steps")} testID="steps-failed" style={styles.invite} accessibilityLabel={t("home.steps.failedA11y", { reason })}>
          <View style={[styles.badge, { backgroundColor: colors.bg3 }]}>
            <Icon name="run" size={22} color={colors.tx2} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T variant="bodyStrong">{t("home.steps.today")}</T>
            <T variant="small" tone="muted">{reason}</T>
          </View>
          <Icon name="chevron" size={18} color={colors.tx3} />
        </Card>
      );
    }
    if (!invite) return null;
    return (
      <Card tone="flat" onPress={() => go(navigation, "Steps")} testID="steps-invite" style={styles.invite} accessibilityLabel={t("home.steps.inviteA11y")}>
        <View style={[styles.badge, { backgroundColor: colors.bg3 }]}>
          <Icon name="run" size={22} color={colors.tx2} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="bodyStrong">{t("home.steps.invite")}</T>
          <T variant="small" tone="muted">{t("home.steps.inviteHint")}</T>
        </View>
        <Icon name="chevron" size={18} color={colors.tx3} />
      </Card>
    );
  }

  // Room is kept while the sensor, the storage and the permission check answer: the QG below must not slide down (V12-05).
  if (s.loading && !s.hasAny)
    return (
      <Card style={{ gap: space.s3, minHeight: 112 }} testID="steps-loading" accessibilityLabel={t("home.steps.loadingA11y")}>
        <View style={styles.row}>
          <Skeleton width={84} height={84} style={{ borderRadius: 42 }} />
          <View style={{ flex: 1, gap: space.s2 }}>
            <Skeleton width="40%" height={12} />
            <Skeleton width="55%" height={30} />
            <Skeleton width="70%" height={12} />
          </View>
        </View>
      </Card>
    );

  // Nothing counted yet: the best invitation is TITAN's own counter (no third party), then Santé Connect for people who already use it.
  if (!s.hasAny) {
    if (s.own.supported && !s.own.enabled)
      return (
        <Card style={{ gap: space.s3 }} testID="steps-start">
          <View style={styles.row}>
            <View style={styles.badge}>
              <Icon name="run" size={24} color={colors.cy} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">{t("home.steps.startTitle")}</T>
              <T variant="small">{t("home.steps.startText")}</T>
            </View>
          </View>
          <Button label={t("home.steps.enable")} icon="check" onPress={() => s.own.enable(() => ask(PERMISSION_COPY.steps.title, PERMISSION_COPY.steps.message, { confirmLabel: PERMISSION_COPY.steps.confirmLabel }))} testID="steps-start-open" />
          {s.own.permission === "denied" || s.own.permission === "blocked" ? (
            <T variant="small" tone="warn" accessibilityRole="alert">
              {s.own.permission === "blocked" ? t(Platform.OS === "ios" ? "home.steps.blockedIos" : "home.steps.blocked") : t("home.steps.denied")}
            </T>
          ) : null}
        </Card>
      );
    // Santé Connect is Android-only: an iPhone is never sent to it (E5).
    if (Platform.OS !== "ios" && (s.connected === false || !s.own.supported))
      return (
        <Card style={{ gap: 6 }} testID="steps-connect">
          <T variant="bodyStrong">{t("home.steps.connectTitle")}</T>
          <T variant="small" tone="muted">
            {s.own.supported ? t("home.steps.connectHc") : t("home.steps.noSensor")} {t("home.steps.noReward")}
          </T>
          <Button small kind="secondary" label={t("home.steps.connectButton")} onPress={() => go(navigation, "HealthConnect")} testID="steps-connect-open" />
        </Card>
      );
    return null;
  }

  const v = s.view;
  const status = stepsStatus(s, Date.now());
  const label = v.today === null ? t("home.steps.noNumber") : t("home.steps.todayCount", { steps: stepsNum(v.today) });
  // R-9: a number kept on this phone while the account cannot be read (failed read or offline) is named as such, like the website.
  // TITAN's own counter is read on the phone itself: its number is never stale for that reason.
  const late = (s.readFailed || !online) && s.source !== "titan" ? `, ${t("home.steps.lastKnown")}` : "";
  return (
    <Card onPress={() => go(navigation, "Steps")} testID="steps-card" accessibilityLabel={v.goal ? t("home.steps.cardA11yGoal", { label, goal: stepsNum(v.goal), status: `${status.text}${late}` }) : t("home.steps.cardA11y", { label, status: `${status.text}${late}` })}>
      <View style={styles.row}>
        <Ring value={v.ratio ?? 0} size={88} stroke={8} color={v.ratio !== null && v.ratio >= 1 ? colors.ok : colors.cy}>
          <Icon name={v.ratio !== null && v.ratio >= 1 ? "check" : "run"} size={26} color={v.ratio !== null && v.ratio >= 1 ? colors.ok : colors.cy} />
        </Ring>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <View style={styles.head}>
            <T variant="small" tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
              {t("home.steps.today")}
            </T>
            {status.live ? (
              <View style={styles.live} testID="steps-live">
                <View style={styles.dot} />
                <T variant="small" tone="accent">
                  {t("home.steps.live")}
                </T>
              </View>
            ) : null}
          </View>
          {v.today !== null ? (
            <T variant="display" numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={label}>
              {stepsNum(v.today)}
            </T>
          ) : (
            <T tone="muted">{t("home.steps.noNumberYet")}</T>
          )}
          <T variant="small" tone="faint" numberOfLines={2}>
            {v.goal && v.today !== null ? t("home.steps.goalLine", { goal: stepsNum(v.goal), distance: kmText(v.today) }) : v.today !== null ? t("home.steps.noGoalLine", { distance: kmText(v.today) }) : ""}
          </T>
        </View>
        <Icon name="chevron" size={20} color={colors.tx3} />
      </View>
      <T variant="small" tone={status.level === "fresh" ? "faint" : "warn"} style={{ marginTop: space.s2 }} testID="steps-freshness">
        {status.text}
        {late}
        {s.own.partialFirstDay && s.source === "titan" && s.own.startedAt ? `\n${t("home.steps.countedSince", { time: formatTime(s.own.startedAt) })}` : ""}
      </T>
    </Card>
  );
}

const styles = feuille(() => ({
  invite: { flexDirection: "row", alignItems: "center", gap: space.s3, paddingVertical: space.s2, minHeight: TOUCH + space.s4 },
  row: { flexDirection: "row", alignItems: "center", gap: space.s4 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.s2 },
  live: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 20 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.cy },
  badge: { width: TOUCH, height: TOUCH, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: colors.cySoft },
}));
