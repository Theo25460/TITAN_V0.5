/* The mission (L5, AVE-01, AVE-05): a name, one sentence, one counter, one button. What it says is decided by the website's own module
   (core/web/aventure-carte.js); what lights a beacon is decided by the server. */
import { Image, View } from "react-native";
import { Carte, Format, type Mission as MissionState, type World } from "../../core";
import type { Campaign } from "../../core/types";
import { guardianImages } from "../../core/images";
import { t } from "../../i18n";
import { feuille } from "../../theme/mode";
import { colors, radius, spaces } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Progress } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";

// i18n-dynamic: "adventure.mission."
// i18n-dynamic: "adventure.next."
/** The one sentence of a running mission, in the language of the app. */
export function missionSentence(m: Extract<MissionState, { phrase: string }>): string {
  const { b, n = 0 } = m.valeurs;
  if (m.phrase === "depart") return t("adventure.mission.depart");
  if (m.phrase === "reunie") return t("adventure.mission.reunie", { b });
  return t(`adventure.mission.${m.phrase}`, { count: n, b });
}

/** The days as segments, the minutes as a bar: one or the other, never both. */
export function MissionProgress({ m }: { m: Extract<MissionState, { phrase: string }> }) {
  if (m.barre) return <Progress value={m.barre.valeur} max={m.barre.max} tone="space" label={t("adventure.mission.progressEffort", { n: Format.number(m.barre.valeur), total: Format.number(m.barre.max) })} />;
  if (!m.segments) return null;
  const { fait, total } = m.segments;
  return (
    <View style={styles.segments} accessible accessibilityRole="progressbar" accessibilityLabel={t("adventure.mission.progress", { count: fait, total })} accessibilityValue={{ min: 0, max: total, now: fait }} testID="mission-segments">
      {Array.from({ length: total }, (_, i) => <View key={i} style={[styles.segment, i < fait && { backgroundColor: spaces.aventure.accent }]} />)}
    </View>
  );
}

const Said = ({ title, sentence, guardian }: { title: string; sentence?: string; guardian?: string }) => (
  <View style={styles.said}>
    {guardian ? <Image source={guardianImages[guardian]} style={styles.portrait} resizeMode="cover" accessible={false} accessibilityIgnoresInvertColors testID="mission-guardian" /> : null}
    <View style={{ flex: 1, gap: 4 }}>
      <Txt as="section" beside={guardian ? 78 : 0}>{title}</Txt>
      {sentence ? <Txt as="secondary" beside={guardian ? 78 : 0}>{sentence}</Txt> : null}
    </View>
  </View>
);

export type Asked = { busy: boolean; /** Why the server said no, for this beacon only. */ refusal: string | null };

export function Mission({ world, part, access, started, waiting, restart, asked, next, quests, onSession, onQuests, onStart, onLight, onWorld, onRetry }: {
  world: World; part: Campaign | undefined; access: "open" | "unavailable"; started: boolean; /** The start did not go through: it will, with the next session. */ waiting: boolean; /** Ask for the start again without waiting for the next try. */ restart: { busy: boolean; go: () => void } | null;
  asked: Asked; next: World | null; quests: number;
  onSession: () => void; onQuests: () => void; onStart: (route: "rhythm" | "journal") => void; onLight: () => void; onWorld: (id: string) => void; onRetry: () => void;
}) {
  const m = Carte.mission({ monde: world, p: part, acces: access, lancee: started });
  const session = <Button session label={t("adventure.mission.go")} onPress={onSession} testID="mission-session" />;
  const link = <Button kind="text" label={quests ? t("adventure.mission.quests", { count: quests }) : t("adventure.mission.allQuests")} onPress={onQuests} testID="mission-quests" />;
  const refusal = asked.refusal ? <Txt as="secondary" tone="error" accessibilityRole="alert" testID="mission-refusal">{asked.refusal}</Txt> : null;
  if (m.etat === "ferme") return <View style={styles.box} testID="mission-ferme"><Said title={world.name} sentence={t("adventure.mission.closed")} /><Button kind="secondary" label={t("common.retry")} onPress={onRetry} /></View>;
  if (m.etat === "preparation") return (
    <View style={styles.box} testID="mission-preparation">
      <Said title={m.titre} sentence={t(waiting ? "adventure.mission.waiting" : "adventure.mission.arriving")} />
      <View style={styles.gestures}>{session}{restart ? <Button kind="secondary" label={t("common.retry")} disabled={restart.busy} onPress={restart.go} testID="mission-restart" /> : null}{link}</View>
    </View>
  );
  if (m.etat === "choix") return (
    <View style={styles.box} testID="mission-choix">
      <Said title={t("adventure.next.question")} />
      <View style={{ gap: 8 }}>
        {(["rhythm", "journal"] as const).map((route) => (
          <Button key={route} kind="secondary" label={`${t(`adventure.next.${route}`)}\n${t(`adventure.next.${route}Note`)}`} accessibilityLabel={`${t(`adventure.next.${route}`)}. ${t(`adventure.next.${route}Note`)}`} disabled={asked.busy} onPress={() => onStart(route)} testID={`mission-start-${route}`} />
        ))}
      </View>
      {refusal}
    </View>
  );
  if (m.etat === "fini") return (
    <View style={styles.box} testID="mission-fini">
      <Said title={t("adventure.next.done")} sentence={next ? t("adventure.next.upcoming", { world: next.name }) : t("adventure.next.all")} guardian={world.id} />
      <View style={styles.gestures}>{next ? <Button label={t("adventure.next.see")} onPress={() => onWorld(next.id)} testID="mission-next-world" /> : session}{link}</View>
    </View>
  );
  // A beacon that is ready lights by itself; the button only comes back when the server did not answer yes.
  const light = m.etat === "pret" && asked.refusal;
  return (
    <View style={styles.box} testID={`mission-${m.etat}`}>
      <Said title={m.titre} sentence={missionSentence(m)} guardian={m.gardien ? world.id : undefined} />
      <MissionProgress m={m} />
      {refusal}
      <View style={styles.gestures}>{light ? <Button label={t("adventure.mission.light")} loading={asked.busy} onPress={onLight} testID="mission-light" /> : session}{link}</View>
    </View>
  );
}

const styles = feuille(() => ({
  box: { gap: 16 },
  gestures: { gap: 4 },
  said: { flexDirection: "row", alignItems: "center", gap: 14 },
  portrait: { width: 64, height: 64, borderRadius: radius.r2 },
  segments: { flexDirection: "row", gap: 6, height: 10 },
  segment: { flex: 1, borderRadius: radius.r1, backgroundColor: colors.bg4 },
}));
