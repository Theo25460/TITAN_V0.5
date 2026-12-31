import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { t } from "../i18n";
import { agree, remaining } from "../lib/encounters";
import { Answer, Reply, Step } from "../screens/adventure/parts";
import { colors, radius, spaces } from "../theme/tokens";
import { Button } from "../ui/Button";
import { Txt } from "../ui/Txt";
import { AdventureMechanic, type MechanicAction } from "./AdventureMechanic";

/* V1.5.1 Veilleur de pierre, same view model as the website (core/web/adventure-guardian.js). Words only: the caption of the scene says
   where the guardian stands. V1.5.3: the same component shows the guardians of the Marées, the Forge and the Aurores
   (core/web/adventure-campaigns.js), with the world's mechanic in the preparation phase instead of the Veilleur's signs. */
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

export function AdventureGuardian({ view, busy, onClaim, onPrepare, onResolve, onSolve, online = true, attempts = 0, threshold, clue }: {
  view: GuardianView; busy: boolean; onClaim: (ordinal: number) => void; onPrepare: (sign: string) => void; onResolve: () => void;
  onSolve?: (answer: string[]) => void; online?: boolean; attempts?: number; threshold?: Threshold; /** What was found on the way: it answers the question asked here. */ clue?: ReactNode;
}) {
  if (view.state === "legacy" || view.state === "unknown") return <Step title={view.title} text={view.text} testID="guardian-legacy" />;
  const a = view.action, sc = view.scene!, r = view.resume!;
  // One instruction: what opens the next phase, said once.
  const missing = view.state === "resolved" ? "" : (threshold && !threshold.ready && ["observe", "waiting"].includes(view.state) && remaining(threshold)) || r.next;
  return (
    <View testID={`guardian-${view.state}`} style={styles.box}>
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

const styles = StyleSheet.create({
  box: { gap: 16 },
  phases: { flexDirection: "row", gap: 6 },
  phase: { flex: 1, gap: 6 },
  mark: { height: 8, borderRadius: radius.r1, backgroundColor: colors.bg4 },
});
