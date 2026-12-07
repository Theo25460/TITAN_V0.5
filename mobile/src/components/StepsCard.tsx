import { useNavigation } from "@react-navigation/native";
import { StyleSheet, View } from "react-native";
import { useSteps } from "../data/steps";
import { useOnline } from "../lib/network";
import { approxKm } from "../lib/stepLedger";
import { freshness, stepsText } from "../lib/steps";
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

/** One honest line under the number: where it comes from and how fresh it is. Never "temps réel" for a delayed source. */
export function stepsStatus(s: { source: "titan" | "health_connect" | null; own: { live: boolean; partialFirstDay: boolean; startedAt: number | null }; view: { lastUpdate: string | null } }, now: number) {
  if (s.source === "titan" && s.own.live) return { live: true, text: "Compteur de ton téléphone", level: "fresh" as const };
  if (s.source === "titan") return { live: false, text: "Compteur TITAN · mis à jour à l’ouverture de l’app", level: "old" as const };
  const f = freshness(s.view.lastUpdate, now);
  return { live: false, text: s.source === "health_connect" ? `Santé Connect · ${f.label}` : f.label, level: f.level };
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
    if (s.loading) return <View style={{ minHeight: TOUCH + space.s4 }} testID="steps-loading" accessibilityLabel="Chargement des pas du jour" />;
    const invite = !s.failed && ((s.own.supported && !s.own.enabled) || s.connected === false || !s.own.supported);
    // R-9 (as the website's QG, pas.js glance): a read that failed says so, in the same place, instead of the line vanishing.
    if (!invite && (s.failed || s.readFailed)) {
      const reason = !online ? "Hors ligne : aucune valeur connue sur ce téléphone." : "Lecture impossible pour l’instant : aucune valeur connue sur ce téléphone. Nouvel essai au prochain passage.";
      return (
        <Card tone="flat" onPress={() => go(navigation, "Steps")} testID="steps-failed" style={styles.invite} accessibilityLabel={`Pas du jour : ${reason} Ouvrir Mes pas.`}>
          <View style={[styles.badge, { backgroundColor: colors.bg3 }]}>
            <Icon name="run" size={22} color={colors.tx2} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T variant="bodyStrong">Pas du jour</T>
            <T variant="caption" tone="muted">{reason}</T>
          </View>
          <Icon name="chevron" size={18} color={colors.tx3} />
        </Card>
      );
    }
    if (!invite) return null;
    return (
      <Card tone="flat" onPress={() => go(navigation, "Steps")} testID="steps-invite" style={styles.invite} accessibilityLabel="Compter mes pas, facultatif. Les pas ne donnent ni XP ni récompense. Ouvrir Mes pas.">
        <View style={[styles.badge, { backgroundColor: colors.bg3 }]}>
          <Icon name="run" size={22} color={colors.tx2} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="bodyStrong">Compter mes pas</T>
          <T variant="caption" tone="muted">Facultatif. Les pas ne donnent ni XP ni récompense.</T>
        </View>
        <Icon name="chevron" size={18} color={colors.tx3} />
      </Card>
    );
  }

  // Room is kept while the sensor, the storage and the permission check answer: the QG below must not slide down (V12-05).
  if (s.loading && !s.hasAny)
    return (
      <Card style={{ gap: space.s3, minHeight: 112 }} testID="steps-loading" accessibilityLabel="Chargement des pas du jour">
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
              <T variant="bodyStrong">Compte tes pas avec ton téléphone</T>
              <T variant="small">Sans compte tiers : le capteur de ton téléphone suffit. Rien ne quitte ton téléphone.</T>
            </View>
          </View>
          <Button label="Activer le compteur de pas" icon="check" onPress={() => s.own.enable(() => ask(PERMISSION_COPY.steps.title, PERMISSION_COPY.steps.message, { confirmLabel: PERMISSION_COPY.steps.confirmLabel }))} testID="steps-start-open" />
          {s.own.permission === "denied" || s.own.permission === "blocked" ? (
            <T variant="caption" tone="warn" accessibilityRole="alert">
              {s.own.permission === "blocked" ? "L’autorisation « activité physique » est refusée : réactive-la dans les réglages d’Android pour TITAN." : "Sans l’autorisation « activité physique », Android ne laisse pas TITAN lire le capteur."}
            </T>
          ) : null}
        </Card>
      );
    if (s.connected === false || !s.own.supported)
      return (
        <Card style={{ gap: 6 }} testID="steps-connect">
          <T variant="bodyStrong">Tes pas du jour</T>
          <T variant="small" tone="muted">
            {s.own.supported ? "Connecte Santé Connect pour voir tes pas ici." : "Ce téléphone n’a pas de capteur de pas. Connecte Santé Connect pour voir tes pas ici."} Ils ne créent ni séance ni récompense.
          </T>
          <Button small kind="secondary" label="Connecter Santé Connect" onPress={() => go(navigation, "HealthConnect")} testID="steps-connect-open" />
        </Card>
      );
    return null;
  }

  const v = s.view;
  const status = stepsStatus(s, Date.now());
  const label = v.today === null ? "Pas de chiffre pour aujourd’hui" : `${stepsText(v.today)} pas aujourd’hui`;
  // R-9: a number kept on this phone while the account cannot be read (failed read or offline) is named as such, like the website.
  // TITAN's own counter is read on the phone itself: its number is never stale for that reason.
  const late = (s.readFailed || !online) && s.source !== "titan" ? " · dernière valeur connue" : "";
  return (
    <Card onPress={() => go(navigation, "Steps")} testID="steps-card" accessibilityLabel={`${label}${v.goal ? `, objectif ${stepsText(v.goal)}` : ""}. ${status.text}${late}. Ouvrir le détail des pas.`}>
      <View style={styles.row}>
        <Ring value={v.ratio ?? 0} size={88} stroke={8} color={v.ratio !== null && v.ratio >= 1 ? colors.ok : colors.cy}>
          <Icon name={v.ratio !== null && v.ratio >= 1 ? "check" : "run"} size={26} color={v.ratio !== null && v.ratio >= 1 ? colors.ok : colors.cy} />
        </Ring>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <View style={styles.head}>
            <T variant="caption" tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
              Pas du jour
            </T>
            {status.live ? (
              <View style={styles.live} testID="steps-live">
                <View style={styles.dot} />
                <T variant="caption" tone="accent">
                  En direct
                </T>
              </View>
            ) : null}
          </View>
          {v.today !== null ? (
            <T variant="display" numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={label}>
              {stepsText(v.today)}
            </T>
          ) : (
            <T tone="muted">Pas de chiffre pour aujourd’hui pour le moment.</T>
          )}
          <T variant="caption" tone="faint" numberOfLines={2}>
            {v.goal && v.today !== null ? `sur ${stepsText(v.goal)} · ≈ ${String(approxKm(v.today)).replace(".", ",")} km` : v.today !== null ? `≈ ${String(approxKm(v.today)).replace(".", ",")} km · fixe un objectif dans le détail` : ""}
          </T>
        </View>
        <Icon name="chevron" size={20} color={colors.tx3} />
      </View>
      <T variant="caption" tone={status.level === "fresh" ? "faint" : "warn"} style={{ marginTop: space.s2 }} testID="steps-freshness">
        {status.text}
        {late}
        {s.own.partialFirstDay && s.source === "titan" && s.own.startedAt ? ` · compté depuis ${new Date(s.own.startedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}` : ""}
      </T>
    </Card>
  );
}

const styles = StyleSheet.create({
  invite: { flexDirection: "row", alignItems: "center", gap: space.s3, paddingVertical: space.s2, minHeight: TOUCH + space.s4 },
  row: { flexDirection: "row", alignItems: "center", gap: space.s4 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.s2 },
  live: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 20 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.cy },
  badge: { width: TOUCH, height: TOUCH, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: colors.cySoft },
});
