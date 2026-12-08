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
import { colors, radius, space } from "../theme/tokens";
import { Button } from "./Button";
import { Card } from "./Card";
import { T } from "./Text";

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
  routes?: { id: string; name: string; label: string; reveals: string; tag: string; selected: boolean; select: string }[];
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
const box = { padding: space.s3, borderRadius: radius.r2, borderWidth: 1, borderColor: colors.bg2, gap: space.s2 };

function Run({ r, open, toggle, children }: { r: RunView; open: boolean; toggle: () => void; children?: React.ReactNode }) {
  return (
    <View testID={`chronicle-run-${r.run}`} style={[box, r.active ? { borderLeftWidth: 3, borderLeftColor: colors.cy } : null]}>
      <Button kind="ghost" small label={`${r.heading} · ${r.label}${r.version ? ` · ${r.version}` : ""} · ${r.stateLabel}`}
        accessibilityHint={open ? r.hide : r.read} onPress={toggle} testID={`chronicle-run-${r.run}-toggle`} />
      {open ? <View style={{ gap: space.s2 }} testID={`chronicle-run-${r.run}-entries`}>
        {r.unknown ? <T variant="small">{r.unknownText}</T> : null}
        {r.entries.length ? r.entries.map((e, i) => (
          <View key={`${e.kind}-${i}`} style={{ borderLeftWidth: 2, borderLeftColor: colors.bg3, paddingLeft: space.s3, gap: 2 }} testID={`chronicle-run-${r.run}-entry-${e.kind}`}>
            <T variant="caption" tone="muted">{entryDate(e)}</T><T variant="bodyStrong">{worldNames(e.title)}</T>{e.text ? <T variant="small">{worldNames(e.text)}</T> : null}
          </View>
        )) : <T variant="small" tone="muted">{r.empty}</T>}
      </View> : null}
      {children}
    </View>
  );
}

function Step({ a, busy, send, pick, select }: { a: Action; busy: boolean; send: (action: ChronicleAction, p?: ChronicleParams) => void;
  pick: (slot: number, token: string) => void; select: (route: string | null) => void }) {
  if (a.kind === "choose") return (
    <View style={{ gap: space.s2 }} testID="chronicle-choose">
      <T variant="bodyStrong">{a.title}</T>
      {a.routes?.map((x) => (
        <View key={x.id} style={[box, { borderColor: x.selected ? colors.cy : colors.bg2 }]}>
          <T variant="caption" tone="muted">{x.tag}</T><T variant="bodyStrong">{x.label}</T><T variant="small">{x.reveals}</T>
          {a.confirm ? null : <Button small kind="secondary" label={x.select} onPress={() => select(x.id)} testID={`chronicle-select-${x.id}`} />}
        </View>
      ))}
      {a.confirm ? <View style={[box, { borderColor: colors.cy }]} testID="chronicle-confirm">
        <T variant="bodyStrong">{a.confirm.title}</T><T variant="small">{a.confirm.body}</T>
        <Button label={a.confirm.label} loading={busy} onPress={() => send("choose", { route: a.confirm!.id })} testID="chronicle-choose-confirm" />
        <Button kind="ghost" small label={a.confirm.back} onPress={() => select(null)} testID="chronicle-back" />
      </View> : null}
    </View>
  );
  if (a.kind === "solve") {
    const complete = (a.slots ?? []).every((s) => s.tokens.some((tok) => tok.selected));
    return (
      <View style={{ gap: space.s2 }} testID="chronicle-step-prepare">
        <T variant="caption" tone="muted">{a.title}</T><T>{a.text}</T>
        {a.attempts ? <T variant="small" testID="chronicle-attempts">{a.attempts}</T> : null}
        {a.feedback ? <View style={{ borderLeftWidth: 3, borderLeftColor: colors.am, paddingLeft: space.s3 }} testID="chronicle-feedback-wrong">
          <T accessibilityLiveRegion="polite">{a.feedback.text}</T></View> : null}
        {a.slots?.map((s, i) => (
          <View key={s.id} style={{ gap: space.s2 }} accessibilityRole="radiogroup" accessibilityLabel={s.label}>
            <T variant="bodyStrong">{s.label}</T>
            {s.tokens.map((tok) => <Button key={tok.id} small kind={tok.selected ? "primary" : "secondary"} label={tok.selected ? t("adventure.chronicles.chosen", { name: tok.name }) : tok.name}
              onPress={() => pick(i, tok.id)} testID={`chronicle-token-${i}-${tok.id}`} />)}
          </View>
        ))}
        <Button label={a.submit ?? ""} disabled={!complete || busy} onPress={() => send("solve")} testID="chronicle-solve" />
        <T variant="small" tone="muted">{complete ? a.free : a.incomplete}</T>
      </View>
    );
  }
  return (
    <View style={{ gap: space.s2 }} testID={`chronicle-step-${a.kind === "resolve" ? "resolve" : a.step}`}>
      <T variant="caption" tone="muted">{a.title}</T><T variant="bodyStrong">{a.name}</T>
      {a.teaser ? <T>{a.teaser}</T> : null}
      {a.feedback ? <View style={{ borderLeftWidth: 3, borderLeftColor: colors.cy, paddingLeft: space.s3 }}><T>{a.feedback.text}</T></View> : null}
      <T variant="small" testID="chronicle-progress">{`${a.progress} · ${a.readyText}`}</T>
      <T variant="small" tone="muted">{a.pending}</T>
      <Button label={a.label ?? ""} disabled={!a.ready || busy} onPress={() => send(a.kind === "resolve" ? "resolve" : "advance", { step: a.step ?? null })}
        testID={a.kind === "resolve" ? "chronicle-resolve" : `chronicle-advance-${a.step}`} />
      {a.ready ? null : <Button kind="ghost" small label={t("adventure.chronicles.refresh")} disabled={busy} onPress={() => send("sync")} testID="chronicle-sync" />}
    </View>
  );
}

/** The access from the map of a world: one tap opens the chronicle. Nothing without a journey here or the V1.5.5 server. */
export function ChronicleMapButton({ owner, world, onOpen }: { owner: string; world: string; onOpen: () => void }) {
  const q = useChronicles(owner);
  const arc = q.data?.owner === owner ? q.data.arcs.find((a) => a.world === world) : null;
  if (!arc) return null;
  const label = t("adventure.chronicles.mapButton", { count: arc.runs.length });
  return <Button kind="secondary" small icon="journal" label={label} accessibilityHint={t("adventure.chronicles.mapHint")} onPress={onOpen} testID="chronicle-map" />;
}

/** The chronicle of one world. Nothing without a journey in this world, for a guest, or without the V1.5.5 server. */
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
      onError: (e) => { setSelection({}); setAbandoning(false); setNotice(chronicles.errorText((e as Error)?.message, webLocale(chronicles, WEB_PREFIX.chronicles)) || t("adventure.chronicles.unavailable")); },
    });
  };
  const toggle = (r: RunView, last: boolean) => {
    const open = !(opened[r.run] ?? (r.active || last));
    setOpened((x) => ({ ...x, [r.run]: open }));
    // Measurement only: a finished story reopened by the player, once per screen. Never blocks, never retried.
    if (open && !r.active && !read[r.run] && online) { setRead((x) => ({ ...x, [r.run]: true })); act.mutate({ world, action: "read", params: { run: r.run } }); }
  };
  return (
    <Card testID="chronicles">
      <View style={{ gap: space.s3 }}>
        <T variant="h2" accessibilityRole="header">{v.title}</T>
        <T tone="muted">{v.intro}</T>
        <T variant="caption" tone="muted">{worldNames(v.eyebrow ?? "")}</T>
        <T variant="h3">{v.arcTitle}</T>
        <View style={[box, { borderLeftWidth: 3, borderLeftColor: colors.am }]} testID="chronicle-active"><T>{v.active}</T></View>
        <T variant="bodyStrong">{v.discoveredTitle}</T>
        {v.discovered?.map((d) => <T key={d.route} variant="small" testID={`chronicle-discovered-${d.route}`}>{`• ${d.text}`}</T>)}
        {runs.map((r, i) => (
          <Run key={r.run} r={r} open={opened[r.run] ?? (r.active || i === runs.length - 1)} toggle={() => toggle(r, i === runs.length - 1)}>
            {r.action ? <Step a={r.action} busy={act.isPending} send={send} select={(route) => { setNotice(""); setSelection((x) => ({ ...x, route: route ?? undefined })); }}
              pick={(slot, token) => setSelection((x) => { const a = [...(x.answer ?? [])]; a[slot] = token; return { ...x, answer: a }; })} /> : null}
            {r.abandon ? (abandoning ? <View style={[box, { borderColor: colors.am }]} testID="chronicle-abandon-confirm">
              <T variant="bodyStrong">{r.abandon.title}</T><T variant="small">{r.abandon.body}</T>
              <Button kind="secondary" label={r.abandon.confirm} loading={act.isPending} onPress={() => send("abandon")} testID="chronicle-abandon" />
              <Button kind="ghost" small label={r.abandon.back} onPress={() => setAbandoning(false)} testID="chronicle-keep" />
            </View> : <Button kind="ghost" small label={r.abandon.label} onPress={() => setAbandoning(true)} testID="chronicle-ask-abandon" />) : null}
          </Run>
        ))}
        {v.start ? <View style={{ gap: space.s2 }}>
          <Button label={v.start.label} disabled={act.isPending} onPress={() => send("start")} testID="chronicle-start" />
          <T variant="small" tone="muted">{v.start.note}</T>
        </View> : v.locked ? <T variant="small" tone="muted" testID="chronicle-locked">{v.locked}</T> : null}
        {notice ? <T variant="small" tone="amber" testID="chronicle-notice" accessibilityLiveRegion="polite">{notice}</T> : null}
        <T variant="small" tone="muted">{v.rules}</T>
        <T variant="small" tone="muted">{v.privacy}</T>
      </View>
    </Card>
  );
}
