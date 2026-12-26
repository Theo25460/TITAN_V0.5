/* V1.5.4 — Quêtes entre les mondes. The notebook of clues (each clue with its origin, state and destination) and the chains
   between worlds, same view model as the website (core/web/adventure-quests.js), on the Rencontres page. The manner selected before its confirmation stays on the phone; everything else is read from the server. */
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useQuestAction, useQuests, type QuestAction } from "../data/adventureQuests";
import { getLocale, t, useLocale } from "../i18n";
import { WEB_PREFIX, webLocale, type WebStrings } from "../lib/adventureAccess";
import { agree } from "../lib/encounters";
import { onReconnect, useOnline } from "../lib/network";
import { Answer, Reply, Step } from "../screens/adventure/parts";
import { layout } from "../theme/tokens";
import { Button } from "../ui/Button";
import { ListRow } from "../ui/Rows";
import { Txt } from "../ui/Txt";

type Mark = { id: string; name: string; text: string; label: string; last: boolean };
type Manner = { id: string; name: string; label: string; reveals: string; chosen: boolean; closed: boolean; selected: boolean };
export type ChainView = {
  id: string; state: string; title: string; text?: string; intro?: string; eyebrow?: string; stateLabel?: string; anchor?: string; rules?: string;
  opens?: { id: string; name: string; how: string; origin: string; held: boolean }[]; opensTitle?: string;
  clue?: { id: string; name: string; text: string } | null; found?: string; attemptsText?: string;
  feedback?: { correct: boolean; attempts: number; text: string } | null;
  scene?: { name: string; story: string }; manners?: Manner[]; manner?: string; chosen?: string; closed?: string[]; readyText?: string;
  encounter?: { title: string; name: string; teaser: string; story: string; progress: string; waiting: string; pending: string; ready: boolean };
  outcome?: { id: string; eyebrow: string; name: string; text: string; decision: string };
  action?: { kind: string; label?: string; note?: string; title?: string; ready?: boolean; marks?: Mark[];
    select?: { id: string; label: string }[]; confirm?: { id: string; title: string; body: string; label: string; back: string } | null } | null;
};
/** A state alone on its line starts like a sentence. */
const capital = (word = "") => word.charAt(0).toUpperCase() + word.slice(1);
type ClueView = { id: string; chain: string; state: string; stateLabel: string; name: string; text: string; origin: string; destination: string; destinationWorld: string; go: string };
// i18n-dynamic: "adventure.web.quests." (table registered for the app language)
export const quests = require("../core/web/adventure-quests.js") as WebStrings & {
  notebook: (payload: unknown, locale?: string, selected?: Record<string, string>) => { title: string; intro: string; empty: string; count: string; clues: ClueView[]; chains: ChainView[]; rules: string; privacy: string };
  mapEntries: (payload: unknown, world: string, locale?: string) => { label: string; count: string; clues: number; open: number; here: { id: string; state: string; direction: string; label: string; stateLabel: string }[] };
  conflict: (requested: string | null, item: unknown, locale?: string) => string; errorText: (code?: string, locale?: string) => string;
};

function Chain({ v, busy, send, select }: { v: ChainView; busy: boolean; send: (chain: string, action: QuestAction, answer?: string[] | null, manner?: string | null) => void; select: (chain: string, manner: string | null) => void }) {
  if (v.state === "unknown") return <Step title={v.title} text={v.text} testID={`quest-${v.id}`} />;
  const a = v.action, fb = v.feedback, e = v.encounter, chosen = v.manners?.find((m) => m.id === a?.confirm?.id);
  // Le seul bouton plein de la page est celui de la rencontre, au-dessus (DES-08).
  return (
    <Step title={v.title} testID={`quest-${v.id}`}>
      <Txt as="secondary" testID={`quest-${v.id}-state`}>{capital(v.stateLabel)}</Txt>
      <Txt>{v.intro}</Txt>
      {v.state === "locked" ? (
        <View testID={`quest-${v.id}-opens`}>
          <Txt as="secondary">{v.opensTitle}</Txt>
          {v.opens?.map((o, i) => <ListRow key={o.id} last={i === (v.opens?.length ?? 0) - 1} title={o.name} detail={o.how[0]!.toLocaleUpperCase() + o.how.slice(1)} />)}
        </View>
      ) : v.clue ? <Txt>{v.clue.text}</Txt> : null}
      {fb ? <Reply text={fb.text} right={fb.correct} testID={`quest-${v.id}-feedback-${fb.correct ? "right" : "wrong"}`} /> : null}
      {a?.kind === "start" ? <Button kind="secondary" label={a.label ?? ""} onPress={() => send(v.id, "start")} disabled={busy} testID={`quest-${v.id}-start`} /> : null}
      {a?.kind === "link" ? (
        <View style={{ gap: 8 }}>
          <Txt as="secondary">{a.title}</Txt>
          {v.attemptsText ? <Txt as="secondary">{agree(v.attemptsText)}</Txt> : null}
          {a.marks?.map((m) => <Answer key={m.id} title={m.label} text={m.text} chosen={m.last} disabled={busy} onPress={() => send(v.id, "link", [m.id])} testID={`quest-${v.id}-mark-${m.id}`} />)}
        </View>
      ) : null}
      {v.scene ? <View style={{ gap: 4 }} testID={`quest-${v.id}-scene`}><Txt as="row">{v.scene.name}</Txt><Txt>{v.scene.story}</Txt></View> : null}
      {a?.kind === "choose" ? (a.confirm ? (
        <Step title={a.confirm.title} testID={`quest-${v.id}-confirm`}>
          <Answer title={chosen?.label ?? ""} text={chosen?.reveals} chosen />
          <Txt>{a.confirm.body}</Txt>
          <Button kind="secondary" label={a.confirm.label} onPress={() => send(v.id, "choose", null, a.confirm!.id)} loading={busy} testID={`quest-${v.id}-choose`} />
          <Button kind="text" label={a.confirm.back} onPress={() => select(v.id, null)} testID={`quest-${v.id}-back`} />
        </Step>
      ) : (
        <View style={{ gap: 8 }}>
          <Txt as="secondary">{a.title}</Txt>
          {v.manners?.map((m) => <Answer key={m.id} title={m.label} text={m.reveals} onPress={() => select(v.id, m.id)} testID={`quest-${v.id}-select-${m.id}`} />)}
        </View>
      )) : null}
      {e ? (
        <View style={{ gap: 12 }} testID={`quest-${v.id}-encounter`}>
          <Txt as="secondary" testID={`quest-${v.id}-chosen`}>{v.chosen}</Txt>
          <View style={{ gap: 4 }}><Txt as="row">{e.name}</Txt><Txt>{e.ready ? e.story : e.teaser}</Txt></View>
          {v.state === "resolved" ? null : <>
            {e.ready ? null : <Txt as="secondary" testID={`quest-${v.id}-progress`}>{e.waiting}</Txt>}
            <Button kind="secondary" label={a?.label ?? ""} disabled={!a?.ready || busy} onPress={() => send(v.id, "resolve")} testID={`quest-${v.id}-resolve`} />
          </>}
        </View>
      ) : null}
      {v.outcome ? <View style={{ gap: 4 }} testID={`quest-${v.id}-outcome-${v.outcome.id}`}><Txt as="row">{v.outcome.name}</Txt><Txt>{v.outcome.text}</Txt></View> : null}
    </Step>
  );
}

/** The notebook of clues. onGo shows the world a clue leads to, when it is not the one on the page. */
export function AdventureQuests({ owner, world, onGo }: { owner: string; world?: string; onGo?: (world: string) => void }) {
  useLocale();
  const locale = webLocale(quests, WEB_PREFIX.quests);
  const q = useQuests(owner);
  const act = useQuestAction(owner);
  const online = useOnline();
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<Record<string, string>>({});
  useEffect(() => { setSelected({}); setNotice({}); }, [owner]);
  // Back online (or another device moved a chain meanwhile): re-read the server, never replay an action.
  useEffect(() => { const stop = onReconnect(() => { setNotice({}); void q.refetch(); }); return () => { stop(); }; }, [q]);
  const data = q.data?.owner === owner ? q.data : null;
  if (!data?.chains.length) return null;
  const n = quests.notebook(data, locale, selected);
  const keep = (chain: string, manner: string | null) => setSelected((x) => { const y = { ...x }; if (manner) y[chain] = manner; else delete y[chain]; return y; });
  // A tap on a manner clears the previous notice; a server answer or an error keeps its own notice.
  const select = (chain: string, manner: string | null) => { setNotice((x) => ({ ...x, [chain]: "" })); keep(chain, manner); };
  const send = (chain: string, action: QuestAction, answer: string[] | null = null, manner: string | null = null) => {
    if (!online) { setNotice((x) => ({ ...x, [chain]: quests.errorText("RPG_OFFLINE", getLocale()) })); keep(chain, null); return; }
    setNotice((x) => ({ ...x, [chain]: "" }));
    act.mutate({ chain, action, answer, manner }, {
      onSuccess: (d) => { keep(chain, null); if (action === "choose") setNotice((x) => ({ ...x, [chain]: quests.conflict(manner, d.chains.find((c) => c.id === chain), getLocale()) })); },
      onError: (e) => { keep(chain, null); setNotice((x) => ({ ...x, [chain]: quests.errorText((e as Error)?.message, getLocale()) || t("adventure.meet.error") })); },
    });
  };
  return (
    <View testID="quests" style={{ gap: 28, marginTop: layout.section }}>
      <View style={{ gap: 4 }}>
        <Txt as="screen">{n.title}</Txt>
        {n.clues.length ? <View>{n.clues.map((c, i) => <ListRow key={c.id} last={i === n.clues.length - 1} title={c.name} detail={c.text} note={capital(c.stateLabel)} onPress={onGo && c.destinationWorld !== world ? () => onGo(c.destinationWorld) : undefined} testID={`quest-clue-${c.id}`} />)}</View>
          : <Txt as="secondary" testID="quests-empty">{n.empty}</Txt>}
      </View>
      {n.chains.map((v) => (
        <View key={v.id} style={{ gap: 8 }}>
          <Chain v={v} busy={act.isPending} send={send} select={select} />
          {notice[v.id] ? <Txt as="secondary" tone="attention" testID={`quest-${v.id}-notice`} accessibilityLiveRegion="polite">{notice[v.id]}</Txt> : null}
        </View>
      ))}
    </View>
  );
}
