/* V1.5.2 — the access opened by the Veilleur's outcome in the Vallée (belvédère shortcut or archive annex room), same view model
   as the website (core/web/adventure-consequence.js). Reached from the Camp de base: one tap on its card, the interaction is the
   next one. The first landmark of the corniche stays on the phone until the second sends the alignment; nothing else is local. */
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useConsequenceAction, useConsequences } from "../data/adventureConsequence";
import type { AdventureWorld } from "../data/adventureRpg";
import { t, useLocale } from "../i18n";
import { WEB_PREFIX, webLocale, type WebStrings } from "../lib/adventureAccess";
import { agree } from "../lib/encounters";
import { onReconnect, useOnline } from "../lib/network";
import { Answer, Reply, Step } from "../screens/adventure/parts";
import { layout } from "../theme/tokens";
import { Button } from "../ui/Button";
import { Txt } from "../ui/Txt";

type Mark = { id: string; name: string; text: string; label: string; selected: boolean; sends: boolean };
export type ConsequenceView = {
  state: "discover" | "open" | "unknown"; world: string; text?: string; outcome?: string; kind?: string; need?: number;
  camp?: { eyebrow: string; title: string; text: string; cta: string; href: string; world: string };
  title?: string; intro?: string; item?: { name: string; text: string }; marksTitle?: string; needText?: string; marks?: Mark[];
  selectedText?: string; unselect?: string; feedback?: { correct: boolean; attempts: number; text: string } | null;
  access?: { text: string; from: string; to: string; action: string; visits: number; visitsText: string; vignette: string } | null;
  rules?: string; privacy?: string;
};
// i18n-dynamic: "adventure.web.consequence." (table registered for the app language)
export const consequences = require("../core/web/adventure-consequence.js") as WebStrings & {
  view: (item: unknown, locale?: string, selected?: string | null) => ConsequenceView | null;
  campEntries: (payload: unknown) => { eyebrow: string; title: string; text: string; cta: string; href: string; world: string; state: string; outcome: string }[];
  itemFor: (payload: unknown, world: string) => unknown; errorText: (code?: string, locale?: string) => string;
};

export function AdventureConsequence({ owner, world }: { owner: string; world: AdventureWorld }) {
  useLocale();
  const locale = webLocale(consequences, WEB_PREFIX.consequence);
  const q = useConsequences(owner);
  const act = useConsequenceAction(owner);
  const online = useOnline();
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => { setSelected(null); setNotice(""); }, [owner, world]);
  // Back online (or another device discovered meanwhile): re-read the server, never replay an answer.
  useEffect(() => { const stop = onReconnect(() => { setNotice(""); void q.refetch(); }); return () => { stop(); }; }, [q]);
  const data = q.data?.owner === owner ? q.data : null;
  const item = data ? consequences.itemFor(data, world) : null;
  const v = item ? consequences.view(item, locale, selected) : null;
  if (!v) return null;
  if (v.state === "unknown") return <Txt testID="consequence">{v.text}</Txt>;
  const send = (action: "discover" | "visit", marks: string[] | null = null) => {
    if (!online) { setNotice(consequences.errorText("RPG_OFFLINE", locale)); setSelected(null); return; }
    setNotice("");
    act.mutate({ world, action, marks }, {
      onSuccess: () => setSelected(null),
      onError: (e) => { setSelected(null); setNotice(consequences.errorText((e as Error)?.message, locale) || t("adventure.meet.error")); },
    });
  };
  const open = v.state === "open", fb = v.feedback;
  return (
    <View style={{ marginTop: layout.section }}>
    <Step title={v.title ?? ""} text={open ? v.access?.text : v.intro} testID="consequence">
      <View style={{ gap: 4 }}><Txt as="row">{v.item?.name}</Txt><Txt>{v.item?.text}</Txt></View>
      {fb ? <Reply text={fb.text} right={fb.correct} testID={`consequence-feedback-${fb.correct ? "right" : "wrong"}`} /> : null}
      {!open ? (
        <View style={{ gap: 8 }}>
          {v.selectedText ? <Txt as="secondary" testID="consequence-selected">{v.selectedText}</Txt> : <Txt as="secondary">{v.needText}</Txt>}
          {v.marks?.map((m) => <Answer key={m.id} title={m.selected ? m.name : m.label} text={m.text} chosen={m.selected} disabled={act.isPending} testID={`consequence-mark-${m.id}`}
            onPress={m.selected ? undefined : () => (m.sends ? send("discover", selected && selected !== m.id ? [selected, m.id] : [m.id]) : (setNotice(""), setSelected(m.id)))} />)}
          {v.unselect ? <Button kind="text" label={v.unselect} onPress={() => setSelected(null)} testID="consequence-unselect" /> : null}
        </View>
      ) : (
        <View style={{ gap: 12 }} testID="consequence-access">
          <Txt as="row" accessibilityLabel={`${v.access?.from ?? ""} ${t("adventure.meet.linked")} ${v.access?.to ?? ""}`}>{`${v.access?.from} ⇄ ${v.access?.to}`}</Txt>
          {v.access?.vignette ? <Txt testID="consequence-vignette" accessibilityLiveRegion="polite">{v.access.vignette}</Txt> : null}
          <Txt as="secondary" testID="consequence-visits">{agree(v.access?.visitsText)}</Txt>
          <Button label={v.access?.action ?? ""} onPress={() => send("visit")} loading={act.isPending} testID="consequence-visit" />
        </View>
      )}
      {notice ? <Txt as="secondary" tone="attention" testID="consequence-notice" accessibilityLiveRegion="polite">{notice}</Txt> : null}
    </Step>
    </View>
  );
}
