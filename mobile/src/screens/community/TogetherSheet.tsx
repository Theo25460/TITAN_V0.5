/* « Avec tout TITAN »: the quest of the week, the shared goal, the challenge of the moment. One row says the essential; its sheet joins,
   leaves, and says one's own part: nobody sees another's. */
import { useEffect } from "react";
import { View } from "react-native";
import { Format } from "../../core";
import { SemaineAmis } from "../../core/semaineAmis";
import * as api from "../../data/api";
import { t } from "../../i18n";
import { feuille } from "../../theme/mode";
import { colors } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { ListRow, Progress } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { Failed, Mark, Notes } from "./parts";
import { commonKey, worldKey } from "./reads";
import { useAct } from "./useAct";
import { amount, longDay, part } from "./words";

export type Expedition = { id: string; title: string; story: string; starts_at: string; ends_at: string; status: "upcoming" | "active" | "ended"; collective_goal: number; collective_minutes: number; participants: number; personal_days: number; personal_minutes: number; reward_title: string; me: { joined: boolean; minutes?: number; days?: number; personal_done?: boolean } } | null;
export type Shared = { id: "common-quest" | "world-goal" | "expedition"; ref: string; title: string; value: number; goal: number; people: number; joined: boolean; mine: number; open: boolean; note: string; more?: string };

/** F11: below fifty people, one goal moves better than three. What I joined always stays. */
const forGroup = (all: Shared[]) => {
  const kept = new Set(SemaineAmis.communs(all.map((k) => ({ id: k.id, membres: k.people, dedans: k.joined, ouvert: k.open }))).map((k) => k.id));
  return all.filter((k) => kept.has(k.id));
};
/* i18n-dynamic: "community.level." */
export function sharedOnes(quest: api.CommonQuest, goal: api.WorldGoal, expedition: Expedition): Shared[] {
  const out: Shared[] = [];
  if (quest) out.push({ id: "common-quest", ref: quest.id, title: quest.title, value: quest.minutes, goal: quest.target, people: quest.members, joined: quest.joined, mine: quest.mine, open: quest.state !== "closed", note: quest.state === "done" ? t("community.together.reached") : quest.state === "closed" ? t("community.together.over") : "" });
  if (goal) {
    const levels = (goal.levels ?? []).filter((x) => x > 0), level = Math.max(0, Math.min(3, goal.level));
    out.push({ id: "world-goal", ref: goal.id, title: goal.title, value: goal.minutes, goal: levels[Math.min(level, levels.length - 1)] ?? 0, people: goal.members, joined: goal.joined, mine: goal.mine, open: goal.state !== "closed",
      note: goal.state === "closed" ? t("community.together.over") : goal.state === "upcoming" ? t("community.together.starts", { date: longDay(goal.startsOn) }) : level ? t(`community.level.${level as 1}`) : t("community.together.until", { date: longDay(goal.endsOn) }) });
  }
  if (expedition) {
    const x = expedition;
    out.push({ id: "expedition", ref: x.id, title: x.title, value: x.collective_minutes, goal: x.collective_goal, people: x.participants, joined: x.me.joined, mine: x.me.minutes ?? 0, open: x.status !== "ended",
      note: x.status === "upcoming" ? t("community.together.starts", { date: longDay(x.starts_at) }) : x.status === "ended" ? t("community.together.over") : t("community.together.until", { date: longDay(x.ends_at) }),
      more: !x.reward_title ? undefined : x.me.personal_done ? t("community.together.earned", { title: x.reward_title }) : t("community.together.title", { title: x.reward_title, days: t("common.days", { count: x.personal_days }), effort: Format.duration(x.personal_minutes) }) });
  }
  return forGroup(out);
}
/** « 31 personnes, un tiers du chemin »: two figures at most, said without opening. */
export const sharedLine = (k: Shared) => t("community.together.line", { people: t("community.common.people", { count: k.people, n: Format.number(k.people) }), part: part(k.value, k.goal) });
/** The one I take part in, else the first that is open. */
export const sharedFirst = (all: Shared[]) => all.find((k) => k.joined && k.open) ?? all.find((k) => k.open) ?? all[0] ?? null;

export const SharedRow = ({ all, onPress, last = false }: { all: Shared[]; onPress: () => void; last?: boolean }) => {
  const k = sharedFirst(all);
  return k ? <ListRow visual={<Mark icon="globe" />} title={t("community.together.name")} detail={sharedLine(k)} onPress={onPress} last={last} testID="together-row" /> : null;
};

export function useShareds(owner: string) {
  const { act, busy, notice, forget } = useAct(owner);
  const take = (k: Shared, on: boolean, sheet = true) => act(k.id, () => (k.id === "common-quest" ? api.commonQuestJoin(owner, k.ref, on) : k.id === "world-goal" ? api.worldGoalJoin(owner, k.ref, on) : api.expeditionJoin(k.ref)), {
    sheet, social: k.id === "expedition", read: k.id === "common-quest" ? [commonKey(owner)] : k.id === "world-goal" ? [worldKey(owner)] : [], done: t(on ? "community.together.joined" : "community.together.left"),
  });
  return { take, busy, notice, forget };
}

/** One of them, whole: how far, my own part, join or leave. `full`: the full button of the screen. */
export function SharedOne({ k, full, line, busy, onTake }: { k: Shared; full: boolean; line: boolean; busy: string | null; onTake: (on: boolean) => void }) {
  const button = (on: boolean) => ({ label: t(on ? "community.together.join" : "community.together.leave"), accessibilityLabel: `${t(on ? "community.together.join" : "community.together.leave")}, ${k.title}`, loading: busy === k.id, disabled: !!busy, onPress: () => onTake(on), testID: `${on ? "join" : "leave"}-${k.id}` });
  return (
    <View style={[styles.one, line && styles.line]} testID={k.id}>
      <Txt as="section">{k.title}</Txt>
      <Txt>{sharedLine(k)}</Txt>
      <Progress value={k.value} max={Math.max(1, k.goal)} label={t("community.together.bar")} tone="space" />
      {k.note || k.joined ? <Txt as="secondary">{[k.note, k.joined ? t("community.together.mine", { value: amount("effort_minutes", k.mine) }) : ""].filter(Boolean).join(". ")}</Txt> : null}
      {k.more ? <Txt as="secondary">{k.more}</Txt> : null}
      {k.open && !k.joined ? <Button kind={full ? "primary" : "secondary"} {...button(true)} /> : k.open && k.id !== "expedition" ? <Button kind="text" {...button(false)} /> : null}
    </View>
  );
}

export function TogetherSheet({ owner, all, failed, onRetry, visible, onClose }: { owner: string; all: Shared[]; failed: boolean; onRetry: () => void; visible: boolean; onClose: () => void }) {
  const { take, busy, notice, forget } = useShareds(owner);
  useEffect(() => { if (visible) forget(); }, [visible, forget]);
  const first = all.find((k) => k.open && !k.joined);
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("community.together.name")}>
      <View testID="together-sheet">
        {all.map((k, i) => (
          <SharedOne key={k.id} k={k} full={k === first} line={i > 0} busy={busy} onTake={(on) => void take(k, on)} />
        ))}
        {failed ? <Failed text={t("community.together.error")} onRetry={onRetry} /> : null}
        {notice ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Txt> : null}
        <View style={styles.notes}><Notes lines={[t("community.common.ninety"), t("community.together.own")]} /></View>
      </View>
    </LocalSheet>
  );
}

const styles = feuille(() => ({
  one: { gap: 10, paddingVertical: 20 },
  line: { borderTopWidth: 1, borderTopColor: colors.line2 },
  notice: { paddingBottom: 12 },
  notes: { paddingTop: 4 },
}));
