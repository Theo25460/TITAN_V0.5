import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Image, View } from "react-native";
import { guardianImages } from "../core/images";
import { t } from "../i18n";
import { agree, remaining } from "../lib/encounters";
import { useReducedMotion } from "../lib/motion";
import { Answer, Reply, Step } from "../screens/adventure/parts";
import { feuille } from "../theme/mode";
import { colors, radius, spaces } from "../theme/tokens";
import { Button } from "../ui/Button";
import { Txt } from "../ui/Txt";
import { AdventureMechanic, type MechanicAction } from "./AdventureMechanic";
import { Shade } from "./Shade";

/* V1.5.1 Veilleur de pierre, same view model as the website (core/web/adventure-guardian.js). The stage is decorative and hidden
   from accessibility services; its caption describes the whole scene. With the system "remove animations" setting the Veilleur
   takes its new pose at once; otherwise it moves when the server confirms a phase.
   V1.5.3: the same component shows the guardians of the Marées, the Forge and the Aurores (core/web/adventure-campaigns.js):
   the world's approved illustration and, in the preparation phase, the world's mechanic instead of the Veilleur's signs. */
type Phase = { id: string; name: string; state: "done" | "active" | "waiting"; label: string };
type Sign = { id: string; name: string; text: string; label: string; chosen: boolean };
export type GuardianView = {
  state: "locked" | "observe" | "prepare" | "waiting" | "ready" | "resolved" | "legacy" | "unknown"; id?: string; version?: number; route?: string;
  title: string; text: string; intro?: string; equal?: string; phases?: Phase[];
  scene?: { pose: "far" | "blocking" | "watching" | "aside" | "bowing" | "resolved"; passage: string; oath: string; signs: boolean; focus: string | null; caption: string } | null;
  threshold?: { ordinal: number; ready: boolean; progress: string; remaining: string; note: string } | null;
  action?: { kind: "claim"; ordinal: number; label: string; ready: boolean } | { kind: "prepare"; signs: Sign[]; note: string } | { kind: "resolve"; label: string; ready: boolean } | MechanicAction | null;
  feedback?: { correct: boolean; attempts: number; text: string; slot?: string | null } | null;
  outcome?: { id: string; name: string; text: string; decisive: string; decision: string } | null;
  resume?: { title: string; acquiredTitle: string; nextTitle: string; acquired: string[]; next: string; corrected: string };
  observeOrdinal?: number; ordinal?: number;
};
/** What the server counts before the next phase (data/adventureRpg.ts GuardianState). */
type Threshold = { effort: number; effortTarget: number; days: number; daysTarget: number; chapter: number; chapterTarget: number; ready: boolean };
// Pose → horizontal offset and tilt of the Veilleur on a 300-wide stage.
const POSES: Record<string, { x: number; tilt: number; scale: number }> = {
  far: { x: 0, tilt: 0, scale: 0.6 }, blocking: { x: 0, tilt: 0, scale: 1 }, watching: { x: 0, tilt: -4, scale: 1 }, aside: { x: 90, tilt: 0, scale: 0.88 }, bowing: { x: 0, tilt: 7, scale: 1 },
  resolved: { x: 0, tilt: 3, scale: 0.92 },
};

export function AdventureGuardian({ view, busy, onClaim, onPrepare, onResolve, world = "aube", onSolve, online = true, attempts = 0, threshold, clue }: {
  view: GuardianView; busy: boolean; onClaim: (ordinal: number) => void; onPrepare: (sign: string) => void; onResolve: () => void;
  world?: string; onSolve?: (answer: string[]) => void; online?: boolean; attempts?: number; threshold?: Threshold; /** What was found on the way: it answers the question asked here. */ clue?: ReactNode;
}) {
  const reduced = useReducedMotion();
  const pose = POSES[view.scene?.pose ?? "blocking"] ?? POSES.blocking;
  const x = useRef(new Animated.Value(pose.x)).current, tilt = useRef(new Animated.Value(pose.tilt)).current, scale = useRef(new Animated.Value(pose.scale)).current;
  useEffect(() => {
    if (reduced) { x.setValue(pose.x); tilt.setValue(pose.tilt); scale.setValue(pose.scale); return; }
    Animated.parallel([Animated.timing(x, { toValue: pose.x, duration: 900, useNativeDriver: true }), Animated.timing(tilt, { toValue: pose.tilt, duration: 900, useNativeDriver: true }),
      Animated.timing(scale, { toValue: pose.scale, duration: 900, useNativeDriver: true })]).start();
  }, [pose, reduced, x, tilt, scale]);
  if (view.state === "legacy" || view.state === "unknown") return <Step title={view.title} text={view.text} testID="guardian-legacy" />;
  const a = view.action, sc = view.scene!, r = view.resume!;
  // One instruction: what opens the next phase, said once.
  const missing = view.state === "resolved" ? "" : (threshold && !threshold.ready && ["observe", "waiting"].includes(view.state) && remaining(threshold)) || r.next;
  return (
    <View testID={`guardian-${view.state}`} style={styles.box}>
      <View testID={`guardian-scene-${sc.pose}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.stage}>
        {sc.passage === "open" ? <View testID="guardian-passage-open" style={styles.passage} /> : null}
        <Animated.View style={{ transform: [{ translateX: x }, { rotate: tilt.interpolate({ inputRange: [-10, 10], outputRange: ["-10deg", "10deg"] }) }, { scale }] }}>
          <Image source={guardianImages[world] ?? guardianImages.aube} style={styles.figure} resizeMode="cover" accessibilityIgnoresInvertColors />
          {sc.oath === "complete" ? <View testID="guardian-oath-complete" style={styles.oath} /> : null}
        </Animated.View>
        <Shade from={0} start={0.5} end={1} to={0.6} />
      </View>
      <Txt as="section">{view.title}</Txt>
      <View accessible accessibilityLabel={`${t("adventure.meet.steps")}: ${view.phases!.map((p) => `${p.name}, ${t(`adventure.meet.state.${p.state}`)}`).join(". ")}`} style={styles.phases}>
        {view.phases!.map((p) => (
          <View key={p.id} style={styles.phase} testID={`guardian-phase-${p.id}-${p.state}`}>
            <View style={[styles.mark, p.state !== "waiting" && { backgroundColor: p.state === "done" ? spaces.aventure.accent : colors.tx }]} />
            <Txt as="legend" color={p.state === "waiting" ? colors.tx2 : colors.tx}>{p.name}</Txt>
          </View>
        ))}
      </View>
      <Txt testID="guardian-caption">{sc.caption}</Txt>
      {missing ? <Txt as="secondary" testID="guardian-next">{missing}</Txt> : null}
      {r.corrected && view.state !== "resolved" ? <Txt as="secondary" tone="attention" testID="guardian-corrected">{agree(r.corrected)}</Txt> : null}
      {clue}
      {view.feedback ? <Reply text={view.feedback.text} right={view.feedback.correct} testID={`guardian-feedback-${view.feedback.correct ? "right" : "wrong"}`} /> : null}
      {a?.kind === "claim" ? <Button label={a.label} onPress={() => onClaim(a.ordinal)} disabled={!a.ready} loading={busy} /> : null}
      {a?.kind === "prepare" ? <View style={{ gap: 8 }} accessibilityLabel={t("adventure.meet.signs")}>{a.signs.map((sign) => <Answer key={sign.id} title={sign.label} text={sign.text} chosen={sign.chosen} disabled={busy} onPress={() => onPrepare(sign.id)} testID={`guardian-sign-${sign.id}`} />)}</View> : null}
      {a?.kind === "solve" && onSolve ? <AdventureMechanic action={a} busy={busy} online={online} onSolve={onSolve} resetKey={`${attempts}:${a.slots.map((slot) => slot.last).join(",")}`} /> : null}
      {a?.kind === "resolve" ? <Button label={a.label} onPress={onResolve} disabled={!a.ready} loading={busy} /> : null}
      {view.outcome ? <View testID={`guardian-outcome-${view.outcome.id}`} accessibilityLiveRegion="polite" style={{ gap: 4 }}><Txt as="row">{view.outcome.name.charAt(0).toLocaleUpperCase() + view.outcome.name.slice(1)}</Txt><Txt>{view.outcome.text}</Txt></View> : null}
    </View>
  );
}

const styles = feuille(() => ({
  box: { gap: 16 },
  stage: { height: 200, borderRadius: radius.r3, overflow: "hidden", backgroundColor: colors.bg2, alignItems: "center", justifyContent: "flex-end" },
  passage: { position: "absolute", left: "38%", right: "22%", bottom: 0, height: "60%", backgroundColor: spaces.aventure.soft, borderTopLeftRadius: 80, borderTopRightRadius: 80 },
  figure: { width: 184, height: 184, borderRadius: radius.r3 },
  oath: { position: "absolute", left: 68, top: 84, width: 44, height: 22, borderRadius: radius.r1, backgroundColor: spaces.aventure.accent, opacity: 0.7 },
  phases: { flexDirection: "row", gap: 6 },
  phase: { flex: 1, gap: 6 },
  mark: { height: 8, borderRadius: radius.r1, backgroundColor: colors.bg4 },
}));
