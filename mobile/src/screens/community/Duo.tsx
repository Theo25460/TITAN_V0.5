/* The duo: fourteen days for two, any sport. Only the figures the server confirmed are shown, and only the number of active days is
   shared. Its sheet says who did what, sends a bravo, ends it; another one chooses a friend. */
import { StyleSheet, View } from "react-native";
import { useEffect, useState } from "react";
import { ChoisirNom } from "../../components/ChoisirNom";
import { Alert } from "../../components/Dialog";
import * as api from "../../data/api";
import { useSocial } from "../../data/hooks";
import { t } from "../../i18n";
import { Button } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { ListRow, Progress } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { Face, Notes, useLast } from "./parts";
import type { Person } from "./PersonSheet";
import { duoKey } from "./reads";
import { useAct, type Act } from "./useAct";
import { firstName, portraitOf } from "./words";

export type ActiveDuo = Extract<api.DuoState, { status: "active" }>;
type LiveDuo = Extract<api.DuoState, { status: "active" | "pending" }>;

/** The words of the first block of Défis. */
export const duoWords = (d: ActiveDuo) => ({
  title: t("community.duo.title", { count: d.target }),
  sentence: d.together >= d.target ? t("community.duo.reached") : t("community.duo.missing", { days: t("common.days", { count: d.target - d.together }), name: firstName(d.partner.name) }),
});
/** The gestures of the duo, for the view and for its sheets: one at a time, and the server is read again after each. */
export function duoActs(owner: string, act: Act) {
  const run = (id: string, fn: () => Promise<unknown>, options: Parameters<Act>[2] = {}) => act(id, fn, { social: false, read: [duoKey(owner)], ...options });
  return {
    invite: (friend: string, options?: Parameters<Act>[2]) => run("duo", () => api.duoInvite(owner, friend), { ...options, named: true }),
    respond: (id: string, yes: boolean) => run("duo", () => api.duoRespond(owner, id, yes), { named: yes }),
    nudge: (id: string) => run("duo", () => api.duoNudge(owner, id), { sheet: true }),
    end: (id: string, options?: Parameters<Act>[2]) => run("duo", () => api.duoEnd(owner, id), options),
  };
}

export function DuoSheet({ owner, duo, visible, onClose, onPerson }: { owner: string; duo: api.DuoState | null; visible: boolean; onClose: () => void; onPerson: (p: Person) => void }) {
  const { act, busy, notice, forget } = useAct(owner);
  const friends = useSocial().data?.friends ?? [];
  const live = duo && duo.status !== "none" ? (duo as LiveDuo) : null;
  const d = useLast<LiveDuo>(visible ? live : null);
  useEffect(() => { if (visible) forget(); }, [visible, forget]);
  // The duo ended while its sheet was open: there is nothing left to show.
  useEffect(() => { if (visible && !live) onClose(); }, [visible, live, onClose]);
  if (!d) return null;
  const acts = duoActs(owner, act);
  const name = firstName(d.partner.name);
  const after = (next: () => void) => async () => { onClose(); await sheetsClosed(); next(); };
  const stop = after(() => Alert.alert(t("community.duo.stopTitle"), t("community.duo.stopText"), [
    { text: t("common.cancel"), style: "cancel" },
    { text: t("community.duo.stopYes"), style: "destructive", onPress: () => acts.end(d.id) },
  ]));
  const partner = <ListRow visual={<Face id={portraitOf(d.partner.id, friends)} who={d.partner.id} name={d.partner.name} />} title={d.partner.name} last onPress={after(() => onPerson({ id: d.partner.id, name: d.partner.name, about: { where: "duo" } }))} testID="duo-partner" />;
  return (
    <LocalSheet visible={visible && !!live} onClose={onClose} title={t("community.duo.name")}>
      <View style={styles.body} testID="duo-sheet">
        {d.status === "pending" ? (
          <>
            <Txt>{t("community.duo.sent", { name })}</Txt>
            {partner}
            <Button kind="secondary" label={t("community.duo.cancel")} loading={busy === "duo"} onPress={async () => { const r = await acts.end(d.id, { sheet: true }); if (r.ok) onClose(); }} testID="duo-cancel" />
          </>
        ) : (
          <>
            <Txt as="section">{duoWords(d).title}</Txt>
            <Progress value={d.together} max={Math.max(1, d.target)} label={t("community.duo.bar")} tone="space" />
            <Txt testID="duo-days">{d.partnerDays === null ? t("community.duo.mine", { mine: t("common.days", { count: d.myDays }) }) : t("community.duo.each", { mine: t("common.days", { count: d.myDays }), name, theirs: t("common.days", { count: d.partnerDays }) })}</Txt>
            {d.nudgesReceived > 0 ? <Txt testID="duo-received">{t("community.duo.received", { count: d.nudgesReceived, name })}</Txt> : null}
            <Button label={d.nudgedToday ? t("community.duo.nudged") : t("community.duo.nudge")} disabled={d.nudgedToday} loading={busy === "duo"} onPress={() => acts.nudge(d.id)} testID="duo-nudge" />
            <Notes lines={[t("community.duo.rule"), t("community.duo.privacy", { name })]} />
            {partner}
            <Button kind="text" label={t("community.duo.stop")} disabled={!!busy} onPress={stop} testID="duo-stop" />
          </>
        )}
        {notice ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite">{notice}</Txt> : null}
      </View>
      <ChoisirNom />
    </LocalSheet>
  );
}

/** Proposing a duo: the server says which friends are free. */
export function DuoInviteSheet({ owner, friends, visible, onClose }: { owner: string; friends: { id: string; name: string }[]; visible: boolean; onClose: () => void }) {
  const { act, busy, notice, forget } = useAct(owner);
  const known = useSocial().data?.friends ?? [];
  const [who, setWho] = useState<string | null>(null);
  useEffect(() => { if (visible) { setWho(null); forget(); } }, [visible, forget]);
  const chosen = who ?? friends[0]?.id ?? null;
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("community.duo.choose")}
      footer={friends.length ? <View style={{ gap: 8 }}>{notice ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite">{notice}</Txt> : null}<Button label={t("community.duo.propose")} loading={busy === "duo"} onPress={async () => { if (!chosen) return; const r = await duoActs(owner, act).invite(chosen, { sheet: true }); if (r.ok) onClose(); }} testID="duo-invite" /></View> : undefined}>
      <View style={styles.body} testID="duo-choose">
        <Txt>{friends.length ? t("community.duo.rules") : t("community.duo.nobody")}</Txt>
        <View accessibilityRole="radiogroup">{friends.map((f, i) => <ListRow key={f.id} visual={<Face id={portraitOf(f.id, known)} who={f.id} name={f.name} />} title={f.name} selected={chosen === f.id} last={i === friends.length - 1} onPress={() => setWho(f.id)} testID={`duo-friend-${f.id}`} />)}</View>
      </View>
      <ChoisirNom />
    </LocalSheet>
  );
}

const styles = StyleSheet.create({ body: { gap: 16, paddingTop: 8 } });
