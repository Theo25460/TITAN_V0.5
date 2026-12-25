/* V1.9.2 — Retour sur la séance, athlete side of the app. Behind screens.coach_feedback, closed in production. Shown on « Mon coach » (every
   feedback, the ones waiting for an answer first) and on the session detail (the feedback of that very session). The observation and the
   proposal are two separate blocks; the proposal changes nothing until the athlete accepts it; the measures shown are exactly what the
   coach can read now. Nothing here writes the journal, the notes or the check-in. Wording comes from the website's shared module. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { ask, Alert } from "../../components/Dialog";
import { CoachFeedback as F, type FeedbackInbox, type FeedbackRow } from "../../core/coachFeedback";
import * as api from "../../data/api";
import { useServerFlag } from "../../data/flags";
import { t, useLocale } from "../../i18n";
import { Button, ButtonRow } from "../../ui/Button";
import { Section } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";
import { Piece, Standing, Words } from "./CoachParts";
import { coachRefusal } from "./coachReads";
import { useAnswers } from "./CoachTasks";

const key = (owner: string, session?: string) => ["coach-feedback", owner, session ?? "all"] as const;
const codeOf = (e: unknown) => String((e as { message?: string })?.message ?? "");

type Props = { owner: string; online: boolean; sessionId?: string };
export function CoachFeedbackList(props: Props) {
  return useServerFlag("screens.coach_feedback") && props.online ? <Feedbacks {...props} /> : null;
}

function Feedbacks({ owner, sessionId }: Props) {
  useLocale();
  const qc = useQueryClient(), { follow } = useAnswers(owner);
  const q = useQuery({ queryKey: key(owner, sessionId), queryFn: () => api.coachFeedback<FeedbackInbox>(owner, "athlete", sessionId ? { session_id: sessionId } : {}), retry: false, staleTime: 30_000 });
  const [busy, setBusy] = useState<string | null>(null);
  const lock = useRef(false);
  if (q.isError) return sessionId ? null : <Txt>{F.message(codeOf(q.error)) || t("community.feedback.unavailable")}</Txt>;
  if (!q.data || q.data.owner !== owner || !q.data.rows.length) return null;

  /** One answer at a time, whatever the number of taps; every list of feedback is read again afterwards. */
  async function run(row: FeedbackRow, label: string, call: () => Promise<unknown>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(row.id + label);
    try {
      const r = (await call()) as { ok?: boolean; code?: string } | null;
      if (r && r.ok === false) Alert.alert(t("community.feedback.notApplied"), F.message(r.code ?? "") || t("community.feedback.nothingChanged"));
    } catch (e) {
      Alert.alert(t("community.feedback.answerNotConfirmed"), F.message(codeOf(e)) || coachRefusal(e));
    } finally {
      lock.current = false;
      setBusy(null);
      await qc.invalidateQueries({ queryKey: ["coach-feedback", owner] });
      await qc.invalidateQueries({ queryKey: ["coach-followup", owner] });
    }
  }

  /** Accepted, a change of an accepted session takes its line of the Planning along when nobody touched it (useAnswers). */
  const accept = (row: FeedbackRow) => run(row, "accept", async () => {
    const said = await api.coachFeedback<{ ok?: boolean } | null>(owner, "answer", { id: row.id, revision: row.revision, accept: true }), { kind, target, before, after } = row.adjustment ?? {};
    if (said?.ok !== false && kind === "change" && target?.status === "accepted" && before?.planned_date) {
      const was = { id: target.id, link: row.link_id, revision: 0, title: before.title ?? "", sport: before.sport ?? "", planned_date: before.planned_date };
      await follow(was, { ...was, ...after });
    }
    return said;
  });

  function card(row: FeedbackRow, i: number, list: FeedbackRow[]) {
    const v = F.forAthlete(row);
    const a = v.adjustment;
    const b = (l: string) => busy === row.id + l;
    return (
      <Piece key={row.id} last={i === list.length - 1} testID={`feedback-${row.id}`}>
        <Txt as="secondary">{t("community.feedback.eyebrow", { coach: row.coach_name || t("coach.mien"), date: v.written })}</Txt>
        <Txt as="secondary">{t("community.feedback.about", { title: row.assignment.title })}</Txt>
        {v.link ? <Txt as="secondary">{v.link}</Txt> : null}
        {v.relinked ? <Txt as="secondary">{v.relinked}</Txt> : null}
        <View style={styles.lines} testID={`observation-${row.id}`}>
          <Txt as="row">{t("community.feedback.observation")}</Txt>
          <Txt>{v.observation}</Txt>
        </View>
        {a ? (
          <View style={styles.lines} testID={`adjustment-${row.id}`}>
            <Txt as="row">{t("community.feedback.proposal")}</Txt>
            <Standing label={a.label} tone={a.tone} testID={`adjustment-state-${row.id}`} />
            <Txt>{a.heading}</Txt>
            {a.changes.map((c) => <Txt key={c.field}>{t("community.coachTools.change", { label: c.label, value: a.kind === "new" ? c.after : `${c.before} → ${c.after}` })}</Txt>)}
            {a.note ? <Txt as="secondary">{t("community.coachTools.coachNote", { note: a.note })}</Txt> : null}
            <Txt as="secondary">{a.text}</Txt>
          </View>
        ) : null}
        <View style={styles.lines} testID={`shared-${row.id}`}>
          <Txt as="row">{t("community.feedback.coachSees")}</Txt>
          {v.session.text ? <Txt>{v.session.text}</Txt> : <Txt>{v.session.heading}</Txt>}
          {v.session.measures.length ? <Txt>{v.session.measures.map((m) => `${m.label} ${m.text}`).join(", ")}</Txt> : null}
          {v.session.exercises.map((e, i) => <Txt key={i}>{`${[e.name, e.summary].filter(Boolean).join(", ")}${e.sets.length ? ` : ${e.sets.join(", ")}` : ""}`}</Txt>)}
          {v.session.checkin ? <Txt>{v.session.checkin}</Txt> : null}
          {v.session.hidden ? <Txt as="secondary">{v.session.hidden}</Txt> : null}
          {v.session.corrected ? <Txt as="secondary">{v.session.corrected}</Txt> : null}
        </View>
        {v.can.includes("accept") ? <ButtonRow buttons={[
          { label: t("community.feedback.acceptAdjustment"), kind: "secondary", loading: b("accept"), onPress: async () => {
            if (await ask(t("community.feedback.acceptTitle"), a?.kind === "new" ? t("community.feedback.acceptNew") : t("community.feedback.acceptChange"), { confirmLabel: t("coach.seances.accepter") }))
              await accept(row);
          } },
          { label: t("coach.seances.refuser"), kind: "secondary", loading: b("decline"), onPress: () => run(row, "decline", () => api.coachFeedback(owner, "answer", { id: row.id, revision: row.revision, accept: false })) },
        ]} /> : null}
        {v.can.includes("read") ? <Button label={t("community.feedback.understood")} kind="secondary" loading={b("read")} onPress={() => run(row, "read", () => api.coachFeedback(owner, "read", { id: row.id }))} /> : null}
      </Piece>
    );
  }

  return (
    <View testID={sessionId ? "session-coach-feedback" : "coach-feedback"}>
      <Section title={sessionId ? t("community.feedback.titleSession") : t("community.feedback.title")}>
        <View>{q.data.rows.map(card)}</View>
        <Words>{t("community.feedback.footer")}</Words>
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({ lines: { gap: 4 } });
