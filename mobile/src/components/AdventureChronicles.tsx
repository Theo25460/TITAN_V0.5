/* V1.5.5 — Chroniques et aventures rejouables. The chronicle of a world's first arc (every run, oldest first: decisions, clues,
   outcomes, written with the texts of the run's arc version), the scenes discovered on each route, the outcome active in the
   world, and the next step of the single active run. Same view model as the website (core/web/adventure-chronicles.js). The
   route or the answer selected before its confirmation stays on the phone; everything else is read from the server. */
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useChronicleAction, useChronicles, type ChronicleAction, type ChronicleParams } from "../data/adventureChronicles";
import { formatDate, getLocale, t, useLocale } from "../i18n";
import { boundModule, localRpg, rpgWorldName, WEB_PREFIX, webLocale, type WebStrings } from "../lib/adventureAccess";
import { onReconnect, useOnline } from "../lib/network";
import { agree, remaining } from "../lib/encounters";
import { Answer, Reply, Step } from "../screens/adventure/parts";
import { feuille } from "../theme/mode";
import { colors, layout } from "../theme/tokens";
import { Button } from "../ui/Button";
import { Txt } from "../ui/Txt";
import { Token } from "./AdventureMechanic";
import { Icon } from "./Icon";
import { Tap } from "./Pressable";

/* eslint-disable @typescript-eslint/no-require-imports */
const modules = {
  rpg: require("../core/web/adventure-rpg.js"), branches: require("../core/web/adventure-branches.js"),
  guardian: require("../core/web/adventure-guardian.js"), campaigns: require("../core/web/adventure-campaigns.js"),
  consequence: require("../core/web/adventure-consequence.js"), quests: require("../core/web/adventure-quests.js"),
};
/* eslint-enable @typescript-eslint/no-require-imports */
type Entry = { kind: string; at: string; date: string; title: string; text: string };
type Token = { id: string; name: string; last: boolean; selected: boolean };
type Action = {
  kind: "choose" | "advance" | "solve" | "resolve"; title: string; step?: string; name?: string; teaser?: string; text?: string; ready?: boolean;
  progress?: string; readyText?: string; label?: string; pending?: string; attempts?: string; submit?: string; free?: string; incomplete?: string;
  feedback?: { correct: boolean; text: string } | null;
  routes?: { id: string; name: string; label: string; reveals: string; tag: string; played?: boolean; selected: boolean; select: string }[];
  confirm?: { id: string; title: string; body: string; label: string; back: string } | null;
  slots?: { id: string; label: string; tokens: Token[] }[];
};
type RunView = { run: number; kind: string; active: boolean; unknown: boolean; route: string | null; heading: string; label: string; version: string;
  state: string; stateLabel: string; entries: Entry[]; empty: string; unknownText: string; read: string; hide: string; action: Action | null;
  abandon: { label: string; title: string; body: string; confirm: string; back: string } | null };
type View_ = { state: "empty" | "ready"; title: string; intro: string; empty?: string; eyebrow?: string; arcTitle?: string; active?: string;
  discoveredTitle?: string; discovered?: { route: string; text: string; scene: boolean; outcome: boolean }[]; runs?: RunView[];
  start?: { label: string; note: string } | null; locked?: string; refresh?: string; rules?: string; privacy?: string };
export const chronicles = require("../core/web/adventure-chronicles.js") as WebStrings & { // eslint-disable-line @typescript-eslint/no-require-imports
  view: (payload: unknown, world: string, locale?: string, modules?: unknown, selection?: { route?: string; answer?: string[] }) => View_;
  conflict: (requested: string | null, payload: unknown, world: string) => string; errorText: (code?: string, locale?: string) => string;
  content: (arc: string, version: number, modules?: unknown) => { route: (route: string, key: string) => string } | null;
};
type Payload = { arcs: { world: string; activeRun?: number | null; runs?: { run: number; arc: string; version: number; route?: string | null }[] }[] };
// i18n-dynamic: "adventure.web.chronicles." (and the tables of the modules a chronicle reads, registered by boundModule)
/** The modules a chronicle reads, with their texts in the app language (the website files stay unchanged). */
const localModules = () => ({
  rpg: localRpg(), branches: boundModule(modules.branches, WEB_PREFIX.branches), guardian: boundModule(modules.guardian, WEB_PREFIX.guardian),
  campaigns: boundModule(modules.campaigns, WEB_PREFIX.campaigns), consequence: boundModule(modules.consequence, WEB_PREFIX.consequence),
  quests: boundModule(modules.quests, WEB_PREFIX.quests),
});
/** A sentence of the chronicles module's own table (its key is not an app catalogue key). */
const webText = (key: string, vars: Record<string, unknown>, locale: string) => chronicles.t(key, vars, locale);
/** Same rule as chronicles.conflict (the run's own route against the one requested), worded in the app language. */
function conflictText(requested: string | null, payload: unknown, world: string): string {
  const locale = webLocale(chronicles, WEB_PREFIX.chronicles);
  if (locale === "fr") return chronicles.conflict(requested, payload, world);
  const arc = (payload as Payload)?.arcs?.find((a) => a.world === world);
  const run = arc?.runs?.find((r) => r.run === arc.activeRun) ?? arc?.runs?.[arc.runs.length - 1];
  const x = run ? chronicles.content(run.arc, run.version, localModules()) : null;
  return run?.route && requested && run.route !== requested && x ? webText("choose.conflict", { route: x.route(run.route, "name") }, locale) : "";
}
/** English and German: the date in the app language, and the four worlds by their translated names (the module writes French ones). */
const RPG_WORLDS = ["aube", "marees", "forge", "aurores"];
const rpgFrench = (require("../core/web/adventure-rpg.js") as { worlds: { id: string; name: string }[] }).worlds; // eslint-disable-line @typescript-eslint/no-require-imports
function worldNames(text: string): string {
  if (getLocale() === "fr" || !text) return text;
  return RPG_WORLDS.reduce((out, id) => { const fr = rpgFrench.find((w) => w.id === id)?.name; return fr ? out.split(fr).join(rpgWorldName(id)) : out; }, text);
}
const entryDate = (e: Entry) => (getLocale() === "fr" ? e.date : formatDate(e.at, { day: "numeric", month: "short", year: "numeric" }));

/** A run: its title opens or closes its story. The run under way is always open. */
function Run({ r, open, toggle, children }: { r: RunView; open: boolean; toggle: () => void; children?: React.ReactNode }) {
  return (
    <View testID={`chronicle-run-${r.run}`} style={styles.run}>
      <Tap onPress={toggle} accessibilityLabel={`${r.heading}, ${r.label}, ${r.stateLabel}`} accessibilityHint={open ? r.hide : r.read} accessibilityState={{ expanded: open }} style={styles.head} testID={`chronicle-run-${r.run}-toggle`}>
        <View style={{ flex: 1, gap: 2 }}><Txt as="row">{r.heading}</Txt><Txt as="secondary">{`${r.label}, ${r.stateLabel}`}</Txt></View>
        <Icon name={open ? "up" : "chevronDown"} size={20} color={colors.tx2} />
      </Tap>
      {open ? <View style={{ gap: 16 }} testID={`chronicle-run-${r.run}-entries`}>
        {r.unknown ? <Txt>{r.unknownText}</Txt> : null}
        {r.entries.length ? r.entries.map((e, i) => (
          <View key={`${e.kind}-${i}`} style={{ gap: 2 }} testID={`chronicle-run-${r.run}-entry-${e.kind}`}>
            <Txt as="secondary">{entryDate(e)}</Txt><Txt as="row">{worldNames(e.title)}</Txt>{e.text ? <Txt>{agree(worldNames(e.text))}</Txt> : null}
          </View>
        )) : <Txt as="secondary">{r.empty}</Txt>}
        {children}
      </View> : null}
    </View>
  );
}

function NextStep({ a, missing, busy, send, pick, select }: { a: Action; /** What is left to do, one sentence. */ missing: string; busy: boolean; send: (action: ChronicleAction, p?: ChronicleParams) => void;
  pick: (slot: number, token: string) => void; select: (route: string | null) => void }) {
  if (a.kind === "choose") {
    const route = a.routes?.find((x) => x.id === a.confirm?.id);
    return a.confirm ? (
      <Step title={a.confirm.title} testID="chronicle-confirm">
        <Answer title={route?.label ?? ""} text={route?.reveals} chosen />
        <Txt>{a.confirm.body}</Txt>
        <Button label={a.confirm.label} loading={busy} onPress={() => send("choose", { route: a.confirm!.id })} testID="chronicle-choose-confirm" />
        <Button kind="text" label={a.confirm.back} onPress={() => select(null)} testID="chronicle-back" />
      </Step>
    ) : (
      <View style={{ gap: 8 }} testID="chronicle-choose">
        <Txt as="row">{a.title}</Txt>
        {a.routes?.map((x) => <Answer key={x.id} title={x.label} text={x.played ? `${x.reveals} (${x.tag})` : x.reveals} onPress={() => select(x.id)} testID={`chronicle-select-${x.id}`} />)}
      </View>
    );
  }
  if (a.kind === "solve") {
    const complete = (a.slots ?? []).every((s) => s.tokens.some((tok) => tok.selected));
    return (
      <View style={{ gap: 16 }} testID="chronicle-step-prepare">
        <Txt>{a.text}</Txt>
        {a.attempts ? <Txt as="secondary" testID="chronicle-attempts">{agree(a.attempts)}</Txt> : null}
        {a.feedback ? <Reply text={a.feedback.text} testID="chronicle-feedback-wrong" /> : null}
        {a.slots?.map((s, i) => (
          <View key={s.id} style={{ gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={s.label}>
            <Txt as="row">{s.label}</Txt>
            <View style={styles.tokens}>{s.tokens.map((tok) => <Token key={tok.id} label={tok.name} checked={tok.selected} accessibilityLabel={tok.selected ? t("adventure.meet.chosen", { name: tok.name }) : tok.name} onPress={() => pick(i, tok.id)} testID={`chronicle-token-${i}-${tok.id}`} />)}</View>
          </View>
        ))}
        {complete ? null : <Txt as="secondary">{a.incomplete}</Txt>}
        <Button label={a.submit ?? ""} disabled={!complete || busy} onPress={() => send("solve")} testID="chronicle-solve" />
      </View>
    );
  }
  return (
    <View style={{ gap: 12 }} testID={`chronicle-step-${a.kind === "resolve" ? "resolve" : a.step}`}>
      <Txt as="row">{a.name}</Txt>
      {a.kind === "advance" && a.teaser ? <Txt>{a.teaser}</Txt> : null}
      {a.feedback ? <Reply text={a.feedback.text} right /> : null}
      {a.ready ? null : <Txt as="secondary" testID="chronicle-progress">{missing}</Txt>}
      <Button label={a.label ?? ""} disabled={!a.ready || busy} onPress={() => send(a.kind === "resolve" ? "resolve" : "advance", { step: a.step ?? null })}
        testID={a.kind === "resolve" ? "chronicle-resolve" : `chronicle-advance-${a.step}`} />
      {a.ready ? null : <Button kind="text" label={webText("refresh", {}, webLocale(chronicles, WEB_PREFIX.chronicles))} disabled={busy} onPress={() => send("sync")} testID="chronicle-sync" />}
    </View>
  );
}

/** The chronicle of one world. Nothing without a journey in this world, for a guest, or without the V1.5.5 server. */
type Counted = { run: number; state: string; effortSince?: number; daysSince?: number; steps?: { kind: string; effortTarget?: number; daysTarget?: number }[] };

export function AdventureChronicles({ owner, world }: { owner: string; world: string }) {
  useLocale();
  const q = useChronicles(owner);
  const act = useChronicleAction(owner);
  const online = useOnline();
  const [selection, setSelection] = useState<{ route?: string; answer?: string[] }>({});
  const [notice, setNotice] = useState("");
  const [opened, setOpened] = useState<Record<number, boolean>>({});
  const [abandoning, setAbandoning] = useState(false);
  const [read, setRead] = useState<Record<number, boolean>>({});
  useEffect(() => { setSelection({}); setNotice(""); setOpened({}); setAbandoning(false); setRead({}); }, [owner, world]);
  // Back online (or another device moved the run meanwhile): re-read the server, never replay an action.
  useEffect(() => { const stop = onReconnect(() => { setNotice(""); void q.refetch(); }); return () => { stop(); }; }, [q]);
  const data = q.data?.owner === owner ? q.data : null;
  if (!data?.arcs.some((a) => a.world === world)) return null;
  const locale = webLocale(chronicles, WEB_PREFIX.chronicles);
  const v = chronicles.view(data, world, locale, locale === "fr" ? modules : localModules(), selection);
  const runs = v.runs ?? [];
  const send = (action: ChronicleAction, p: ChronicleParams = {}) => {
    if (!online) { setNotice(chronicles.errorText("RPG_OFFLINE", webLocale(chronicles, WEB_PREFIX.chronicles))); return; }
    setNotice("");
    const active = runs.find((r) => r.active);
    const params = { ...p, run: action === "abandon" ? active?.run ?? null : p.run ?? null, answer: action === "solve" ? selection.answer ?? null : null };
    act.mutate({ world, action, params }, {
      onSuccess: (d) => { setSelection({}); setAbandoning(false); if (action === "choose") setNotice(conflictText(p.route ?? null, d, world)); },
      onError: (e) => { setSelection({}); setAbandoning(false); setNotice(chronicles.errorText((e as Error)?.message, webLocale(chronicles, WEB_PREFIX.chronicles)) || t("adventure.meet.error")); },
    });
  };
  const toggle = (r: RunView, last: boolean) => {
    const open = !(opened[r.run] ?? (r.active || last));
    setOpened((x) => ({ ...x, [r.run]: open }));
    // Measurement only: a finished story reopened by the player, once per screen. Never blocks, never retried.
    if (open && !r.active && !read[r.run] && online) { setRead((x) => ({ ...x, [r.run]: true })); act.mutate({ world, action: "read", params: { run: r.run } }); }
  };
  /** One counter, as everywhere: what is the most behind for the next step. */
  const missingFor = (r: RunView) => {
    const arcs = data.arcs as { world: string; runs: Counted[] }[], run = arcs.find((a) => a.world === world)?.runs.find((x) => x.run === r.run), step = run?.steps?.find((x) => x.kind === run.state);
    return run && step ? remaining({ effort: run.effortSince, days: run.daysSince, effortTarget: step.effortTarget, daysTarget: step.daysTarget }) : "";
  };
  return (
    <View testID="chronicles" style={{ gap: 16, marginTop: layout.section }}>
      <Txt as="screen">{v.title}</Txt>
      {v.state === "empty" ? <Txt as="secondary">{v.empty}</Txt> : <>
        <Txt as="section">{v.arcTitle}</Txt>
        <Txt testID="chronicle-active">{v.active}</Txt>
        {v.discovered?.length ? <View accessibilityLabel={v.discoveredTitle} style={{ gap: 4 }}>{v.discovered.map((d) => <Txt key={d.route} as="secondary" testID={`chronicle-discovered-${d.route}`}>{d.text}</Txt>)}</View> : null}
      </>}
      {runs.map((r, i) => (
        <Run key={r.run} r={r} open={opened[r.run] ?? (r.active || i === runs.length - 1)} toggle={() => toggle(r, i === runs.length - 1)}>
          {r.action ? <NextStep a={r.action} missing={missingFor(r)} busy={act.isPending} send={send} select={(route) => { setNotice(""); setSelection((x) => ({ ...x, route: route ?? undefined })); }}
            pick={(slot, token) => setSelection((x) => { const a = [...(x.answer ?? [])]; a[slot] = token; return { ...x, answer: a }; })} /> : null}
          {r.abandon ? (abandoning ? (
            <Step title={r.abandon.title} text={r.abandon.body} testID="chronicle-abandon-confirm">
              <Button kind="danger" label={r.abandon.confirm} loading={act.isPending} onPress={() => send("abandon")} testID="chronicle-abandon" />
              <Button kind="text" label={r.abandon.back} onPress={() => setAbandoning(false)} testID="chronicle-keep" />
            </Step>
          ) : <Button kind="text" label={r.abandon.label} onPress={() => setAbandoning(true)} testID="chronicle-ask-abandon" />) : null}
        </Run>
      ))}
      {v.start ? <View style={{ gap: 12 }}>
        <Txt as="secondary">{webText("rules", {}, locale)}</Txt>
        <Button kind="secondary" label={v.start.label} disabled={act.isPending} onPress={() => send("start")} testID="chronicle-start" />
      </View> : v.locked ? <Txt as="secondary" testID="chronicle-locked">{v.locked}</Txt> : null}
      {notice ? <Txt as="secondary" tone="attention" testID="chronicle-notice" accessibilityLiveRegion="polite">{notice}</Txt> : null}
    </View>
  );
}

const styles = feuille(() => ({
  run: { borderTopWidth: 1, borderTopColor: colors.line2, gap: 12, paddingBottom: 12 },
  head: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 64, paddingVertical: 8, overflow: "hidden" },
  tokens: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
}));
