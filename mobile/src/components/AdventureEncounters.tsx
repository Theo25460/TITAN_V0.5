/* The stories of a world, one step at a time (L5): what is happening, what to do, one gesture. The eighteen steps, the creatures and the
   titles are read in a sheet. Server evidence only: nothing here decides that a step is ready. */
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { adventureBranchAction, adventureCampaignSolve, adventureGuardianAction, adventureRpgAction, type AdventureWorld, type RpgSnapshot } from "../data/adventureRpg";
import { encounterKey, useEncounters } from "../data/encounters";
import { getLocale, t, useLocale } from "../i18n";
import { branches, encounterError, encounterModel, guardians, modulesFor, remaining } from "../lib/encounters";
import { onReconnect, useOnline } from "../lib/network";
import { Step } from "../screens/adventure/parts";
import { SpaceProvider } from "../theme/space";
import { colors } from "../theme/tokens";
import { Button } from "../ui/Button";
import { ListRow, Progress, Section } from "../ui/Rows";
import { LocalSheet } from "../ui/Sheet";
import { Skeleton } from "../ui/Skeleton";
import { Txt } from "../ui/Txt";
import { AdventureBranch, FoundClue } from "./AdventureBranch";
import { AdventureGuardian } from "./AdventureGuardian";
import { Icon } from "./Icon";

export function AdventureEncounters({ owner, world }: { owner: string; world: AdventureWorld }) {
  useLocale();
  const qc = useQueryClient(), online = useOnline();
  const q = useEncounters(owner, world, { fresh: true }), s = q.snapshot;
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [path, setPath] = useState(false);
  const generation = useRef(0), actionInFlight = useRef(false);
  useEffect(() => {
    setError(""); setBusy(false); setSelected(null); setNotice(""); setPath(false); actionInFlight.current = false;
    return () => { generation.current++; };
  }, [owner, world]);
  // Back online: re-read the canonical server state (another device may have decided meanwhile). Nothing is replayed.
  const { refetch } = q;
  useEffect(() => { const stop = onReconnect(() => { if (!owner.startsWith("guest_")) void refetch().then((r) => { if (r.isSuccess) { setNotice(""); setError(""); } }); }); return () => { stop(); }; }, [owner, world, refetch]);
  const act = async (action: "start" | "sync" | "claim" | "enter" | "confirm" | "prepare" | "resolve" | "solve", ordinal: number | null = null, choice: number | null = null, route: string | null = null, sign: string | null = null, answer: string[] | null = null) => {
    if (actionInFlight.current) return;
    if ((action === "enter" || action === "confirm") && !online) { setNotice(branches.offlineText(getLocale())); return; }
    if ((action === "prepare" || action === "resolve" || action === "solve") && !online) { setNotice(guardians.errorText("RPG_OFFLINE", getLocale())); return; }
    actionInFlight.current = true;
    const epoch = generation.current; setBusy(true); setError(""); setNotice("");
    try {
      const data = action === "enter" || action === "confirm" ? await adventureBranchAction(owner, world, action, route)
        : action === "solve" ? await adventureCampaignSolve(owner, world, answer ?? [])
        : action === "prepare" || action === "resolve" ? await adventureGuardianAction(owner, world, action, sign)
        : await adventureRpgAction(owner, world, action, ordinal, choice);
      if (epoch === generation.current) {
        qc.setQueryData(encounterKey(owner, world), data);
        if (action === "confirm" && route) { setNotice(modulesFor(world).branches.conflict(route, data, getLocale())); setSelected(null); }
      }
    }
    catch (e) { if (epoch === generation.current) setError(encounterError(e)); }
    finally { if (epoch === generation.current) { actionInFlight.current = false; setBusy(false); } }
  };
  if (owner.startsWith("guest_")) return <Txt testID="adventure-encounters">{t("adventure.meet.guest")}</Txt>;
  if (!s) return (
    <View style={{ gap: 16 }} testID="adventure-encounters">
      {q.isError ? <><Txt accessibilityRole="alert">{encounterError(q.error)}</Txt><Button kind="secondary" label={t("common.retry")} loading={q.isFetching} onPress={() => void refetch()} /></> : <Skeleton rows={3} />}
    </View>
  );
  const alert = <>
    {error ? <Txt as="secondary" tone="error" accessibilityRole="alert">{error}</Txt> : null}
    {notice ? <Txt as="secondary" tone="attention" accessibilityRole="alert">{notice}</Txt> : null}
  </>;
  if (!s.active) return (
    <View testID="adventure-encounters">
      <Step title={t("adventure.meet.openTitle")} text={t("adventure.meet.openText")}><Button label={t("adventure.meet.open")} onPress={() => act("start")} loading={busy} testID="encounters-open" />{alert}</Step>
    </View>
  );
  const { first, scene, branch, guardian, contract, inBranch, inGuardian, branches: B } = encounterModel(world, s);
  const fight = !!scene && ["monster", "miniboss"].includes(scene.kind), missing = first && !first.ready ? remaining({ ...first, effort: s.effort, days: s.days, chapter: s.chapter, chapterTarget: scene?.chapter ?? 0 }) : "";
  const current = inBranch || inGuardian ? null : first && scene ? (
    <Step title={scene.name} text={scene.story} testID={`encounter-${scene.kind}`}>
      {fight ? <Progress tone="space" label={t("adventure.meet.cleared")} value={Math.max(0, s.effort - (scene.ordinal - 1) * s.target)} max={s.target} /> : null}
      {missing ? <Txt as="secondary" testID="encounter-remaining">{missing}</Txt> : null}
      {scene.kind === "choice" ? scene.choices.map((choice, i) => <Button key={choice} label={choice} kind="secondary" disabled={!first.ready || busy} onPress={() => act("claim", scene.ordinal, i)} />)
        : <Button label={t(fight ? "adventure.meet.clear" : scene.kind === "treasure" ? "adventure.meet.keep" : "adventure.meet.go")} disabled={!first.ready} onPress={() => act("claim", scene.ordinal)} loading={busy} />}
    </Step>
  ) : <Step title={t("adventure.meet.doneTitle")} text={t("adventure.meet.done")} />;
  const onRoute = branch && (inBranch || ["confirmed", "legacy", "unknown"].includes(branch.state)) ? (
    <AdventureBranch view={branch} branches={B} atChoice={first?.ordinal === contract?.choiceOrdinal} stepOrdinal={first?.ordinal ?? null} missing={missing}
      selected={selected} onSelect={(route) => { setSelected(route); setNotice(""); }} onEnter={() => act("enter")} onConfirm={(route) => act("confirm", null, null, route)}
      onClaim={(ordinal) => act("claim", ordinal)} busy={busy} online={online} />
  ) : null;
  const facing = guardian && (inGuardian || ["resolved", "legacy", "unknown"].includes(guardian.state)) ? (
    <AdventureGuardian view={guardian} busy={busy} onClaim={(ordinal) => act("claim", ordinal)} onPrepare={(sign) => act("prepare", null, null, null, sign)} onResolve={() => act("resolve")}
      world={world} online={online} attempts={s.mechanic?.attempts ?? 0} onSolve={(answer) => act("solve", null, null, null, null, answer)} threshold={s.guardian?.threshold}
      clue={inGuardian && ["observe", "prepare"].includes(guardian.state) && branch?.clue ? <FoundClue clue={branch.clue} /> : null} />
  ) : null;
  return (
    <View style={{ gap: 28 }} testID="adventure-encounters">
      {/* The step to take comes first; what is settled stands behind it. */}
      {inGuardian ? facing : inBranch ? onRoute : <>{current}{facing ?? onRoute}</>}
      {alert}
      <View>
        <ListRow last visual={<View style={{ width: 32, alignItems: "center" }}><Icon name="route" size={24} color={colors.tx2} /></View>} title={t("adventure.meet.path")} note={t("adventure.notebook.of", { n: s.rewards.length, total: s.milestones.length })} onPress={() => setPath(true)} testID="encounters-path" />
        <Button kind="text" label={t("adventure.meet.refresh")} onPress={() => act("sync")} loading={busy} testID="encounters-sync" />
      </View>
      {path ? <PathSheet world={world} s={s} onClose={() => setPath(false)} /> : null}
    </View>
  );
}

/** Read only: the eighteen steps, what the guardian left, the creatures met and the titles by family. */
function PathSheet({ world, s, onClose }: { world: AdventureWorld; s: RpgSnapshot; onClose: () => void }) {
  const { nodes, first, branch, guardian } = encounterModel(world, s);
  const beasts = s.rewards.map((r) => nodes.find((n) => n.ordinal === r.ordinal)).filter((n) => !!n && ["monster", "miniboss"].includes(n.kind));
  const outcome = guardian?.outcome, kept = guardian?.resume?.acquired.length ? [...guardian.resume.acquired, outcome?.decisive, outcome?.decision].filter((x): x is string => !!x) : [];
  return (
    <SpaceProvider space="aventure">
      <LocalSheet visible title={t("adventure.meet.path")} onClose={onClose}>
        <View testID="encounters-path-sheet">
          {kept.length ? <Section first title={guardian!.resume!.acquiredTitle}><View style={{ gap: 6 }} testID="guardian-resume">{kept.map((x) => <Txt key={x}>{x}</Txt>)}</View></Section> : null}
          {[1, 2, 3].map((arc) => {
            const steps = nodes.filter((n) => n.arc === arc);
            return (
              <Section key={arc} first={arc === 1 && !kept.length} title={steps[0]?.arcName ?? ""}>
                <View>{steps.map((n, i) => {
                  const done = s.milestones.find((p) => p.ordinal === n.ordinal)?.earned, reward = s.rewards.find((r) => r.ordinal === n.ordinal), here = n.ordinal === first?.ordinal;
                  const ending = done && reward?.choice != null && n.endings[reward.choice] ? [n.endings[reward.choice], ...(branch?.route && n.choices.length === branch.routes?.length ? branch.closed ?? [] : [])].join(". ") : "";
                  return <ListRow key={n.ordinal} last={i === steps.length - 1} visual={<View style={{ width: 32, alignItems: "center" }}>{done ? <Icon name="check" size={22} color={colors.tx} /> : <Txt as="label" tone={here ? "space" : "secondary"}>{n.ordinal}</Txt>}</View>}
                    title={n.name} detail={ending || t(done ? "adventure.meet.state.done" : here ? "adventure.meet.state.active" : "adventure.meet.state.waiting")} testID={`encounter-step-${n.ordinal}`} />;
                })}</View>
              </Section>
            );
          })}
          {beasts.length ? <Section title={t("adventure.meet.creatures")}><View>{beasts.map((n, i) => <ListRow key={n!.ordinal} last={i === beasts.length - 1} title={n!.name} detail={n!.story} testID={`creature-${n!.ordinal}`} />)}</View></Section> : null}
          {s.familyTitles.length ? <Section title={t("adventure.meet.titles")}><View>{s.familyTitles.map((f, i) => <ListRow key={f.family} last={i === s.familyTitles.length - 1} title={t("adventure.rpg.familyTitle", { family: f.family })} />)}</View></Section> : null}
        </View>
      </LocalSheet>
    </SpaceProvider>
  );
}
