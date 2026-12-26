/* V1.9.4 — Programmation multi-semaines, athlete side of the app (« Mon coach », from Profil). Behind screens.coach_programs,
   closed in production.
   The athlete reads each programme of their coach week by week, answers session by session (accept, decline, to discuss with a word),
   accepts a change or keeps their version, and keeps a read-only view of paused or ended shares with their own linked sessions.
   One answer is sent at a time, whatever the number of taps. Nothing here writes the journal. Wording comes from the website's shared
   module (src/core/web/coach-program.js). */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Alert } from "../../components/Dialog";
import { CoachProgram as P, type Answer, type AthletePlans, type Plan, type SessionView } from "../../core/coachProgram";
import * as api from "../../data/api";
import { useServerFlag } from "../../data/flags";
import { t, useLocale } from "../../i18n";
import { Button, ButtonRow } from "../../ui/Button";
import { Chip, TextField } from "../../ui/Controls";
import { Section } from "../../ui/Rows";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { Actions, Piece, Standing, Words } from "./CoachParts";
import { coachRefusal } from "./coachReads";
import { Failed } from "./parts";

const key = (owner: string) => ["coach-programs", owner] as const;
const codeOf = (e: unknown) => String((e as { message?: string })?.message ?? "");

export function CoachPrograms({ owner, online }: { owner: string; online: boolean }) {
  useLocale();
  const enabled = useServerFlag("screens.coach_programs");
  const qc = useQueryClient();
  const q = useQuery({ queryKey: key(owner), queryFn: () => api.coachProgram<AthletePlans>(owner, "athlete"), enabled: enabled && online, retry: false, staleTime: 30_000 });
  const [choices, setChoices] = useState<Record<string, { answer?: Answer; note?: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [history, setHistory] = useState<Record<string, boolean>>({});
  const lock = useRef(false);
  if (!enabled || !online) return null;
  if (q.isError) return <Failed text={P.message(codeOf(q.error)) || t("community.programs.unavailable")} onRetry={() => { void q.refetch(); }} />;
  if (!q.data) return <Section title={t("community.programs.title")}><Skeleton rows={2} /></Section>;
  if (q.data.owner !== owner || !q.data.plans.length) return null;

  async function send(plan: Plan, payload: Record<string, unknown>, label: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(plan.id + label);
    try {
      const r = await api.coachProgram<{ results: { effect: string }[] }>(owner, "answer", { id: plan.id, ...payload });
      const done = (r?.results ?? []).filter((x) => x.effect !== "unchanged").length;
      Alert.alert(done ? t("community.programs.sent") : t("community.programs.already"), t("community.programs.sentText"));
      setChoices({});
    } catch (e) {
      Alert.alert(t("community.programs.notConfirmed"), P.message(codeOf(e)) || coachRefusal(e));
    } finally {
      lock.current = false;
      setBusy(null);
      await qc.invalidateQueries({ queryKey: key(owner) });
    }
  }
  const pick = (k: string, answer: Answer) => setChoices((c) => ({ ...c, [k]: { ...c[k], answer } }));

  function session(plan: Plan, s: SessionView) {
    const c = choices[s.key];
    const open = !s.readOnly && plan.can_act;
    const asks = open && ["awaiting", "to_discuss"].includes(s.state);
    const change = open && s.changePending;
    return (
      <View key={s.key} style={styles.session} testID={`plan-session-${s.key}`}>
        <Txt as="row">{s.title}</Txt>
        <Txt as="secondary">{`${s.dayText}, ${s.sport}`}</Txt>
        {s.instructions ? <Txt as="secondary">{s.instructions}</Txt> : null}
        {s.label ? <Standing label={s.label} tone={s.tone} testID={`plan-state-${s.key}`} /> : null}
        {s.text ? <Txt>{s.text}</Txt> : null}
        {s.changes.length ? <View style={styles.lines} testID={`plan-change-${s.key}`}>
          <Txt>{t("community.coachTools.whatChanges")}</Txt>
          {s.changes.map((x) => <Txt key={x.field}>{t("community.coachTools.change", { label: x.label, value: `${x.before} → ${x.after}` })}</Txt>)}
        </View> : null}
        {asks ? <Actions>
          {([["accept", t("coach.seances.accepter")], ["decline", t("coach.seances.refuser")], ["discuss", t("community.programs.discuss")]] as const).map(([a, l]) =>
            <Chip key={a} label={l} selected={c?.answer === a} onPress={() => pick(s.key, a)} testID={`answer-${s.key}-${a}`} />)}
        </Actions> : null}
        {asks && c?.answer === "discuss" ? <TextField label={t("community.programs.discussLabel")} maxLength={300} value={c.note ?? ""} testID={`note-${s.key}`}
          onChangeText={(note) => setChoices((x) => ({ ...x, [s.key]: { ...x[s.key], note } }))} /> : null}
        {change ? <Actions>
          <Chip label={t("community.coachTools.acceptChange")} selected={c?.answer === "accept_change"} onPress={() => pick(s.key, "accept_change")} testID={`answer-${s.key}-accept_change`} />
          <Chip label={t("community.coachTools.keepVersion")} selected={c?.answer === "keep_version"} onPress={() => pick(s.key, "keep_version")} testID={`answer-${s.key}-keep_version`} />
        </Actions> : null}
      </View>
    );
  }

  function card(plan: Plan, i: number, list: Plan[]) {
    const h = P.head(plan), todo = P.toAnswer(plan);
    const mine = Object.fromEntries(Object.entries(choices).filter(([k]) => plan.sessions.some((s) => s.key === k)));
    const decisions = P.answers(mine);
    return (
      <Piece key={plan.id} last={i === list.length - 1} testID={`plan-${plan.id}`}>
        <Txt as="row">{h.title}</Txt>
        <Words>{[plan.coach_name || t("coach.mien"), h.stateLabel].join(", ")}</Words>
        <Words>{[h.dates, h.current].filter(Boolean).join(", ")}</Words>
        {h.goals.map((g) => <Txt key={g}>{g}</Txt>)}
        <Txt testID={`plan-summary-${plan.id}`}>{h.summary}</Txt>
        {h.link ? <Txt as="secondary" testID={`plan-readonly-${plan.id}`}>{h.link}</Txt> : null}
        {P.weeks(plan, "athlete").map((w) => (
          <View key={w.week} style={styles.lines} testID={`plan-week-${w.week}`}>
            <Txt as="label">{[w.label, w.stateLabel].filter(Boolean).join(", ")}</Txt>
            {w.sessions.length ? w.sessions.map((s) => session(plan, s)) : <Txt as="secondary">{t("community.programs.noSession")}</Txt>}
          </View>
        ))}
        {plan.can_act && (todo.sessions || todo.changes) ? <ButtonRow buttons={[
          { label: decisions.length ? t("community.programs.sendCount", { count: decisions.length }) : t("community.programs.send"), disabled: !decisions.length, loading: busy === plan.id + "send", onPress: () => send(plan, { decisions }, "send") },
          { label: t("community.programs.acceptAll"), kind: "secondary", loading: busy === plan.id + "all", onPress: () => send(plan, { all: "accept" }, "all") },
        ]} /> : null}
        <Button label={history[plan.id] ? t("community.programs.hideVersions") : t("community.programs.showVersions")} kind="text" onPress={() => setHistory((o) => ({ ...o, [plan.id]: !o[plan.id] }))} />
        {history[plan.id] ? plan.versions.map((v) => P.version(v)).map((v) => <Txt as="secondary" key={v.version}>{t("community.programs.version", { n: v.version, at: v.at, text: v.text })}</Txt>) : null}
      </Piece>
    );
  }

  return (
    <View testID="coach-programs">
      <Section title={t("community.programs.title")}>
        <View>{q.data.plans.map(card)}</View>
        <Words>{t("community.programs.footer")}</Words>
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  session: { gap: 6, paddingVertical: 10 },
  lines: { gap: 4 },
});
