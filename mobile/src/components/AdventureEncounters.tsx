import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { adventureBranchAction, adventureCampaignSolve, adventureGuardianAction, adventureRpgAction, fetchAdventureRpg, type AdventureWorld, type RpgSnapshot } from "../data/adventureRpg";
import { getLocale, t, useLocale } from "../i18n";
import { localPath, WEB_PREFIX, webLocale } from "../lib/adventureAccess";
import { onReconnect, useOnline } from "../lib/network";
import { AdventureBranch, type BranchView } from "./AdventureBranch";
import { AdventureGuardian, type GuardianView } from "./AdventureGuardian";
import { space } from "../theme/tokens";
import { Card } from "./Card";
import { Button } from "./Button";
import { Tap } from "./Pressable";
import { Icon } from "./Icon";
import { T } from "./Text";

type Narrative = { ordinal: number; arc: number; arcName: string; chapter: number; kind: string; name: string; story: string; choices: string[]; endings: string[] };
type Contract = { choiceOrdinal: number; steps: { ordinal: number }[] };
type Strings = { strings: Record<string, Record<string, string>> };
const branches = require("../core/web/adventure-branches.js") as Strings & {
  t: (key: string, vars?: Record<string, unknown>, locale?: string) => string; view: (s: RpgSnapshot, locale?: string) => BranchView | null; nodes: (path: Narrative[], s: RpgSnapshot, locale?: string) => Narrative[];
  contract: (pilot?: string, version?: number) => Contract | null; conflict: (requested: string, s: RpgSnapshot, locale?: string) => string; offlineText: (locale?: string) => string;
};
type Guardians = { view: (s: RpgSnapshot, locale?: string) => GuardianView | null; nodes: (path: Narrative[], s: RpgSnapshot, locale?: string) => Narrative[]; errorText: (code?: string, locale?: string) => string };
const guardians = require("../core/web/adventure-guardian.js") as Strings & Guardians & { t: (key: string, vars?: Record<string, unknown>, locale?: string) => string };
// V1.5.3: the Vallée keeps its V1.5.0/V1.5.1 modules; the Marées, the Forge and the Aurores get the same API from the common
// campaign configuration, so the same components render the four worlds.
const campaigns = require("../core/web/adventure-campaigns.js") as Strings & {
  t: (key: string, vars?: Record<string, unknown>, locale?: string) => string;
  forWorld: (world: string, modules: { branches: typeof branches; guardian: Guardians }) => { branches: typeof branches; guardian: Guardians; campaign: boolean };
  errorText: (code?: string, locale?: string) => string;
};
// i18n-dynamic: "adventure.web.branches." / "adventure.web.guardian." / "adventure.web.campaigns." (tables registered for the app language)
/** Registers the English or German tables of the three website modules and returns the locale to pass to them. */
const moduleLocale = () => {
  webLocale(branches, WEB_PREFIX.branches);
  webLocale(guardians, WEB_PREFIX.guardian);
  return webLocale(campaigns, WEB_PREFIX.campaigns);
};
const modulesFor = (world: string) => campaigns.forWorld(world, { branches, guardian: guardians });
/** A sentence of the branches module's own table (its key is not an app catalogue key). */
const pilotText = (key: string, locale: string) => branches.t(key, {}, locale);
const errorText = (error: unknown) => {
  const message = (error as Error)?.message;
  const locale = moduleLocale();
  if (message === "INVALID_ANSWER") return campaigns.errorText(message, locale);
  if (message === "ENCOUNTER_INCOMPLETE" || message?.startsWith("GUARDIAN_") || message === "INVALID_SIGN") return guardians.errorText(message, locale);
  if (message === "CAMPAIGN_NOT_STARTED") return t("adventure.encounters.notStarted");
  if (message === "ENCOUNTER_INCOMPLETE") return t("adventure.encounters.incomplete");
  if (message === "BRANCH_INCOMPATIBLE") return pilotText("pilot.legacy", locale);
  if (message === "RPG_OFFLINE") return branches.offlineText(locale);
  return guardians.errorText(message, locale) || t("adventure.encounters.unavailable");
};

/** Optional journal, server evidence only. Parent passes current authenticated owner/world and campaign revision. */
export function AdventureEncounters({ owner, world, revision = 0 }: { owner: string; world: AdventureWorld; revision?: number }) {
  useLocale();
  const locale = moduleLocale();
  const [expanded, setExpanded] = useState(false);
  useEffect(() => setExpanded(false), [owner, world]);
  const [snapshot, setSnapshot] = useState<RpgSnapshot | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const online = useOnline();
  const generation = useRef(0);
  const actionInFlight = useRef(false);
  useEffect(() => {
    const epoch = ++generation.current;
    setSnapshot(null); setError(""); setBusy(false); setSelected(null); setNotice(""); actionInFlight.current = false;
    if (owner.startsWith("guest_")) return;
    fetchAdventureRpg(owner, world).then(data => { if (generation.current === epoch) setSnapshot(data); }).catch(e => { if (generation.current === epoch) setError(errorText(e)); });
    return () => { generation.current++; };
  }, [owner, world, revision]);
  // Back online: re-read the canonical server state (another device may have decided meanwhile). Nothing is replayed.
  useEffect(() => { const stop = onReconnect(() => {
    const epoch = generation.current;
    if (owner.startsWith("guest_")) return;
    fetchAdventureRpg(owner, world).then(data => { if (generation.current === epoch) { setSnapshot(data); setNotice(""); } }).catch(() => undefined);
  }); return () => { stop(); }; }, [owner, world]);
  const { branches: worldBranches, guardian: worldGuardians } = modulesFor(world);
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
      if (epoch === generation.current) { setSnapshot(data); if (action === "confirm" && route) { setNotice(worldBranches.conflict(route, data, getLocale())); setSelected(null); } }
    }
    catch (e) { if (epoch === generation.current) setError(errorText(e)); }
    finally { if (epoch === generation.current) { actionInFlight.current = false; setBusy(false); } }
  };
  if (owner.startsWith("guest_")) return <Card><T>{t("adventure.encounters.guest")}</T></Card>;
  // Hide data immediately on owner/world changes, even before the effect cleanup.
  const s = snapshot?.owner === owner && snapshot.world === world ? snapshot : null;
  const nodes = s ? worldGuardians.nodes(worldBranches.nodes(localPath(world), s, locale), s, locale) : localPath(world);
  const current = s?.milestones.find(n => !n.earned);
  const scene = nodes.find(n => n.ordinal === current?.ordinal);
  const branch = s?.active ? worldBranches.view(s, locale) : null;
  const contract = branch?.pilot ? worldBranches.contract(branch.pilot, branch.version) : null;
  const branchOrdinals = contract ? [contract.choiceOrdinal, ...contract.steps.map(x => x.ordinal)] : [];
  const inBranch = !!branch && ["available", "entered", "confirmed"].includes(branch.state) && !!current && branchOrdinals.includes(current.ordinal);
  const showBranch = !!branch && (inBranch || ["confirmed", "legacy", "unknown"].includes(branch.state));
  const guardian = s?.active ? worldGuardians.view(s, locale) : null;
  const inGuardian = !!guardian?.ordinal && !!current && [guardian.observeOrdinal, guardian.ordinal].includes(current.ordinal) && ["observe", "prepare", "waiting", "ready"].includes(guardian.state);
  const showGuardian = !!guardian && (inGuardian || ["resolved", "legacy", "unknown"].includes(guardian.state));
  const beasts = nodes.filter(n => ["monster", "miniboss"].includes(n.kind)).length;
  const bestiary = s?.rewards.map(r => nodes.find(n => n.ordinal === r.ordinal)).filter((n): n is Narrative => !!n && ["monster", "miniboss"].includes(n.kind)) ?? [];
  const toggle = <Tap accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={t("adventure.encounters.toggleA11y")} onPress={() => setExpanded(value => !value)} style={{ minHeight: 48, flexDirection: "row", gap: space.s2, alignItems: "center" }}>
    <View style={{ flex: 1, gap: 4 }}><T variant="h3">{t("adventure.encounters.title")}</T><T variant="caption">{s?.active ? t("adventure.encounters.subtitleActive", { count: s.rewards.length }) : t("adventure.encounters.subtitle")}</T></View>
    <Icon name={expanded ? "up" : "down"} size={20} />
  </Tap>;
  if (!expanded) return <Card testID="adventure-encounters">{toggle}</Card>;
  return <Card testID="adventure-encounters" style={{ gap: space.s3 }}>
    {toggle}
    <T variant="small">{t("adventure.encounters.intro")}</T>
    {error ? <T accessibilityRole="alert" tone="err">{error}</T> : null}
    {!s ? <><T variant="small">{error ? t("adventure.encounters.canRetry") : t("adventure.encounters.preparing")}</T>{error ? <Button label={t("common.retry")} onPress={() => { const epoch = generation.current; setError(""); fetchAdventureRpg(owner, world).then(data => { if (epoch === generation.current) setSnapshot(data); }).catch(e => { if (epoch === generation.current) setError(errorText(e)); }); }} loading={busy} /> : null}</> : !s.active ? <>
      <T>{t("adventure.encounters.arcs")}</T>
      <T variant="small">{t("adventure.encounters.attribution")}</T>
      <Button label={t("adventure.encounters.open")} onPress={() => act("start")} loading={busy} />
    </> : <>
      <T variant="small">{t("adventure.encounters.stats", { days: s.days, effort: s.effort, rewards: s.rewards.length, goal: s.target })}</T>
      {[1, 2, 3].map(arc => <View key={arc} style={{ gap: space.s2 }}><T variant="h3">{t("adventure.encounters.arc", { arc, name: nodes[(arc - 1) * 6]?.arcName ?? "" })}</T>
        {nodes.filter(n => n.arc === arc).map(n => {
          const proof = s.milestones.find(p => p.ordinal === n.ordinal);
          const reward = s.rewards.find(r => r.ordinal === n.ordinal);
          return <View key={n.ordinal} style={{ marginLeft: [0, 22, 40, 24, 8, 28][(n.ordinal - 1) % 6], gap: 4 }}>
            <T variant="bodyStrong" tone={proof?.earned ? "accent" : n.ordinal === current?.ordinal ? "default" : "faint"}>{proof?.earned ? "✓ " : `${n.ordinal}. `}{n.name}</T>
            <T variant="caption">{proof?.earned ? t("adventure.encounters.nodeEarned", { chapter: n.chapter }) : n.ordinal === current?.ordinal ? t("adventure.encounters.nodeCurrent", { chapter: n.chapter }) : t("adventure.encounters.nodeNext", { chapter: n.chapter })}</T>
            {reward?.choice != null && n.endings[reward.choice] ? <T variant="small">{n.endings[reward.choice]}</T> : null}
          </View>;
        })}
      </View>)}
      <Button label={t("adventure.encounters.sync")} kind="secondary" onPress={() => act("sync")} loading={busy} />
      {notice ? <T accessibilityRole="alert" tone="warn">{notice}</T> : null}
      {showBranch && branch ? <AdventureBranch view={branch} branches={worldBranches} atChoice={current?.ordinal === contract?.choiceOrdinal} stepOrdinal={current?.ordinal ?? null}
        selected={selected} onSelect={route => { setSelected(route); setNotice(""); }} onEnter={() => act("enter")} onConfirm={route => act("confirm", null, null, route)}
        onClaim={ordinal => act("claim", ordinal)} busy={busy} online={online} /> : null}
      {showGuardian && guardian ? <AdventureGuardian view={guardian} busy={busy} onClaim={ordinal => act("claim", ordinal)}
        onPrepare={sign => act("prepare", null, null, null, sign)} onResolve={() => act("resolve")}
        world={world} online={online} attempts={s?.mechanic?.attempts ?? 0} onSolve={answer => act("solve", null, null, null, null, answer)} /> : null}
      {inBranch || inGuardian ? null : current && scene ? <View style={{ gap: space.s2 }}>
        <T variant="h3">{scene.name}</T><T>{scene.story}</T>
        {["monster", "miniboss"].includes(scene.kind) ? <View accessible accessibilityRole="progressbar" accessibilityLabel={t("adventure.encounters.passageA11y")} accessibilityValue={{ min: 0, max: s.target, now: Math.min(s.target, Math.max(0, s.effort - (scene.ordinal - 1) * s.target)) }}><T variant="small">{t("adventure.encounters.points", { value: Math.min(s.target, Math.max(0, s.effort - (scene.ordinal - 1) * s.target)), goal: s.target })}</T></View> : null}
        <T variant="small">{current.ready ? t("adventure.encounters.ready") : t("adventure.encounters.remaining", { effort: Math.max(0, current.effortTarget - s.effort), days: Math.min(s.days, current.daysTarget), daysTarget: current.daysTarget, chapter: scene.chapter })}</T>
        {scene.kind === "choice" ? scene.choices.map((choice, i) => <Button key={choice} label={choice} kind="secondary" disabled={!current.ready || busy} onPress={() => act("claim", scene.ordinal, i)} />) : <Button label={["monster", "miniboss"].includes(scene.kind) ? t("adventure.encounters.clear") : t("adventure.encounters.continue")} disabled={!current.ready} onPress={() => act("claim", scene.ordinal)} loading={busy} />}
      </View> : <T>{t("adventure.encounters.allDone")}</T>}
      <T variant="h3">{t("adventure.encounters.bestiary", { count: bestiary.length, total: beasts })}</T>
      {bestiary.map(n => <View key={n.ordinal} style={{ gap: 4 }}><T variant="bodyStrong">{t("adventure.encounters.beast", { name: n.name, arc: n.arc })}</T><T variant="small">{n.story}</T></View>)}
      <T variant="h3">{t("adventure.encounters.families")}</T><T variant="small">{t("adventure.encounters.familiesText")}</T>
      {s.familyTitles.map(f => <T key={f.family}>{t("adventure.rpg.familyTitle", { family: f.family })}</T>)}
    </>}
  </Card>;
}
