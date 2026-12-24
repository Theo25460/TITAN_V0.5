import { View } from "react-native";
import { getLocale } from "../i18n";
import { remaining } from "../lib/encounters";
import { Answer, Step } from "../screens/adventure/parts";
import { Button } from "../ui/Button";
import { Txt } from "../ui/Txt";

/* V1.5.0 pilot branch, same view model as the website (core/web/adventure-branches.js). Choosing a route is local;
   only the explicit confirmation is sent, and the route shown afterwards is always the server's. */
type Route = { id: string; name: string; label: string; reveals: string; followed: boolean; closed: boolean };
type RouteStep = { ordinal: number; name: string; story: string; action: string; progress: string; ready: boolean; earned: boolean; effort?: number; effortTarget?: number; days?: number; daysTarget?: number };
type Clue = { id: string; state: string; name: string; label: string; text: string };
export type BranchView = {
  state: "available" | "entered" | "confirmed" | "legacy" | "unknown"; pilot?: string; version?: number; title: string; text?: string; intro?: string; equal?: string;
  routes?: Route[]; route?: string | null; enter?: string; enterNote?: string; ready?: boolean; notReady?: string; followed?: string; closed?: string[];
  current?: RouteStep | null; clue?: Clue | null; readyText?: string; pendingNote?: string;
};
type Branches = { t: (key: string, vars?: Record<string, unknown>, locale?: string) => string };

/** The clue found on the way: it answers the guardian, so it stays in sight until then. */
export const FoundClue = ({ clue }: { clue: Clue }) => (
  <View testID={`branch-clue-${clue.id}`} style={{ gap: 4 }}><Txt as="secondary">{clue.label}</Txt><Txt as="row">{clue.name}</Txt><Txt>{clue.text}</Txt></View>
);

export function AdventureBranch({ view, branches, atChoice, stepOrdinal, selected, missing = "", onSelect, onEnter, onConfirm, onClaim, busy, online }: {
  view: BranchView; branches: Branches; atChoice: boolean; stepOrdinal: number | null; selected: string | null; /** What is left to do before the choice, one sentence. */ missing?: string; busy: boolean; online: boolean;
  onSelect: (route: string | null) => void; onEnter: () => void; onConfirm: (route: string) => void; onClaim: (ordinal: number) => void;
}) {
  // The pilot texts of the website module (keys "pilot.…"), in the app language: named pilotText so it is never taken for the
  // app's own t(). The locale table is registered by lib/encounters.ts moduleLocale.
  const pilotText = (key: string, vars?: Record<string, unknown>) => branches.t(key, vars ?? {}, getLocale());
  if (view.state === "legacy" || view.state === "unknown") return <Step title={view.title} text={view.text} testID="branch-legacy" />;
  if (view.state === "available" && !atChoice) return null;
  const chosen = view.routes?.find((r) => r.id === selected) ?? null;
  const wait = view.ready || !missing ? null : <Txt as="secondary" testID="branch-remaining">{missing}</Txt>;
  if (view.state === "available") return (
    <Step title={view.title} text={view.intro} testID="branch-available">
      {view.routes!.map((r) => <Answer key={r.id} title={r.label} text={r.reveals} testID={`branch-route-${r.id}`} />)}
      <Button label={view.enter!} onPress={onEnter} loading={busy} />
    </Step>
  );
  if (view.state === "entered") return chosen ? (
    <Step title={pilotText("pilot.confirmTitle", { route: chosen.name })} testID="branch-confirm">
      <Answer title={chosen.label} text={chosen.reveals} chosen testID={`branch-route-${chosen.id}`} />
      <Txt>{pilotText("pilot.confirmBody")}</Txt>{wait}
      {online ? null : <Txt as="secondary" tone="error">{pilotText("pilot.offline")}</Txt>}
      <Button label={pilotText("pilot.confirm", { route: chosen.name })} onPress={() => onConfirm(chosen.id)} disabled={!view.ready || !online} loading={busy} />
      <Button label={pilotText("pilot.back")} kind="text" onPress={() => onSelect(null)} disabled={busy} />
    </Step>
  ) : (
    <Step title={view.title} text={view.intro} testID="branch-entered">
      {view.routes!.map((r) => <Answer key={r.id} title={r.label} text={r.reveals} disabled={busy} onPress={() => onSelect(r.id)} testID={`branch-route-${r.id}`} />)}
      {wait}
    </Step>
  );
  const step = view.current && view.current.ordinal === stepOrdinal ? view.current : null;
  if (!step && !view.clue) return <Txt as="secondary" testID="branch-confirmed">{view.followed}</Txt>;
  return (
    <View testID="branch-confirmed" style={{ gap: 20 }}>
      {step ? (
        <Step title={step.name} text={step.story} testID={`branch-step-${step.ordinal}`}>
          {step.ready ? null : <Txt as="secondary" testID="branch-remaining">{remaining(step)}</Txt>}
          <Button label={step.action} onPress={() => onClaim(step.ordinal)} disabled={!step.ready} loading={busy} />
        </Step>
      ) : null}
      {view.clue ? <FoundClue clue={view.clue} /> : null}
    </View>
  );
}
