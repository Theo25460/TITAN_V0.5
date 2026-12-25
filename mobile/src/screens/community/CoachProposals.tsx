/* V1.9.1 — Une séance assignée, athlete side of the app (« Mon coach », from Profil). Behind screens.coach_followup, closed in production.
   The athlete sees what waits for a decision (a proposal to answer, a change to review beside the version in force, a match suggested
   by the server), moves a session, says it is done, confirms or removes a link, and keeps a read-only view of paused or ended shares so
   they always find their own session. Nothing here writes the journal: a link only points a proposal at an existing session.
   Wording and allowed actions come from the website's shared module (src/core/web/coach-followup.js). */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { ask, Alert } from "../../components/Dialog";
import { Sports } from "../../core";
import { CoachFollowup as F, type FollowRow } from "../../core/coachFollowup";
import * as api from "../../data/api";
import { useServerFlag } from "../../data/flags";
import { t, useLocale } from "../../i18n";
import { jourLong } from "../../lib/prevoir";
import { type CoachMemory, memoryKey } from "../../data/coachMemory";
import { Button, ButtonRow } from "../../ui/Button";
import { Chip } from "../../ui/Controls";
import { Section } from "../../ui/Rows";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { VisuelSport } from "../planning/Commun";
import { CoachFeedbackList } from "./CoachFeedback";
import { Actions, Piece, Standing, Words } from "./CoachParts";
import { coachRefusal, proposalsQuery } from "./coachReads";
import { useAnswers } from "./CoachTasks";
import { Failed } from "./parts";

const key = (owner: string) => ["coach-followup", owner] as const;
const shift = (iso: string, days: number) => new Date(Date.parse(iso + "T12:00:00Z") + days * 86400000).toISOString().slice(0, 10);
const measure = (val?: number, unit?: string | null, duration?: number | null) =>
  [unit === "km" ? `${String(val).replace(".", ",")} km` : val !== undefined ? `${val} ${unit ?? ""}`.trim() : "", duration ? `${Math.round(duration)} min` : ""].filter(Boolean).join(", ");
const codeOf = (e: unknown) => String((e as { message?: string })?.message ?? "");

/** discuss: writes the first words of a message in the field of the conversation of « link ». The list holds every coach: a session of
    another one has no such button, its words would go to the wrong person. Absent when there is no conversation. */
export function CoachProposals({ owner, online, link, discuss }: { owner: string; online: boolean; link?: string; discuss?: (about: string) => void }) {
  useLocale();
  const enabled = useServerFlag("screens.coach_followup");
  const qc = useQueryClient();
  const q = useQuery({ ...proposalsQuery(owner), enabled: enabled && online });
  const [busy, setBusy] = useState<string | null>(null);
  const [moving, setMoving] = useState<string | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const lock = useRef(false), a = useAnswers(owner);
  if (!enabled || !online) return null;
  if (q.isError) return <Failed text={F.message(codeOf(q.error)) || t("community.proposals.unavailable")} onRetry={() => { void q.refetch(); }} />;
  if (!q.data) return <Section title={t("coach.seances.titre")}><Skeleton rows={2} /></Section>;
  if (q.data.owner !== owner) return null;
  const rows = q.data.rows;
  const active = rows.filter((r) => r.link_state === "active" && !["cancelled", "declined"].includes(r.state));
  const archive = rows.filter((r) => r.link_state !== "active" || ["cancelled", "declined"].includes(r.state));

  /** One action at a time, whatever the number of taps; the server's answer refreshes the list. */
  async function run(row: FollowRow, label: string, call: () => Promise<unknown>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(row.id + label);
    try {
      const r = (await call()) as { ok?: boolean; code?: string } | null;
      if (r && r.ok === false) Alert.alert(t("community.proposals.linkNotAdded"), F.message(r.code ?? "") || t("community.proposals.linkKept"));
      setMoving(null);
    } catch (e) {
      Alert.alert(t("community.proposals.actionNotConfirmed"), F.message(codeOf(e)) || coachRefusal(e));
    } finally {
      lock.current = false;
      setBusy(null);
      await qc.invalidateQueries({ queryKey: key(owner) });
    }
  }
  /** The first one that waits has the full button of the screen. */
  const lead = active.find((r) => F.forAthlete(r).can.some((x) => ["accept", "accept_change", "confirm"].includes(x)))?.id;
  const own = (row: FollowRow) => ({ id: row.id, title: row.title, sport: row.sport, planned_date: row.planned_date, moved_date: row.moved_date, revision: row.revision, link: row.link_id });
  /** Accepted, it goes to the week; declined afterwards, the line this phone had put leaves it. */
  const accept = (row: FollowRow) => run(row, "accept", async () => {
    await api.coachAnswer(owner, row.id, row.revision, "accepted");
    a.say({ text: t(`coach.seances.${await a.place(own(row))}`, { jour: jourLong(row.planned_date) }) });
  });
  const decline = async (row: FollowRow) => {
    if (!(await ask(t("coach.seances.refuserTitre"), t("coach.seances.refuserPhrase", { nom: row.coach_name || t("coach.ceCoach") }), { confirmLabel: t("coach.seances.refuser") }))) return;
    const known = qc.getQueryData<CoachMemory>(memoryKey(owner))?.sessions.find((s) => s.id === row.id)?.line;
    await run(row, "decline", async () => { await api.coachAnswer(owner, row.id, row.revision, "declined"); if (!known) await a.unplace(own(row)); });
  };
  /** Moved by the athlete, or changed by the coach with their agreement: the line of the Planning follows (useAnswers). */
  const move = (row: FollowRow, date: string | null) => run(row, "move", async () => { await act(row, "move", { date }); await a.follow(own(row), { ...own(row), moved_date: date === row.planned_date ? null : date }); });
  const acceptChange = (row: FollowRow) => run(row, "accept_change", async () => {
    await act(row, "answer_change", { accept: true });
    const { title = row.title, sport = row.sport, planned_date = row.planned_date } = row.pending_change ?? {};
    await a.follow(own(row), { ...own(row), title, sport, planned_date, moved_date: planned_date === row.planned_date ? row.moved_date : null });
  });
  const act = (row: FollowRow, action: string, data: Record<string, unknown> = {}) => api.coachFollowup(owner, action, { id: row.id, revision: row.revision, ...data });

  function card(row: FollowRow, i: number, list: FollowRow[]) {
    const v = F.forAthlete(row);
    const b = (label: string) => busy === row.id + label;
    const can = (x: string) => v.can.includes(x as never), kind = row.id === lead ? "primary" as const : "secondary" as const;
    const choices = [-2, -1, 1, 2, 3, 4, 5].map((d) => shift(row.planned_date, d)).filter((d) => d >= shift(q.data!.today, -7) && d !== row.moved_date);
    return (
      <Piece key={row.id} last={i === list.length - 1} testID={`proposal-${row.id}`}>
        <View style={styles.head}>
          <VisuelSport sport={row.sport} />
          <View style={styles.name}>
            <Txt as="row">{row.title}</Txt>
            <Words>{`${row.coach_name || t("coach.mien")}, ${Sports.label(row.sport)}`}</Words>
            <Standing label={v.label} tone={v.tone} testID={`state-${row.id}`} />
          </View>
        </View>
        {v.link ? <Txt as="secondary">{v.link}</Txt> : null}
        <Txt>{v.text}</Txt>
        {v.dates.map((d) => <Txt key={d.key}>{d.label} : {d.text}</Txt>)}
        {v.changes.length ? (
          <View style={styles.lines} accessibilityLabel={t("community.coachTools.whatChanges")} testID={`changes-${row.id}`}>
            <Txt as="row">{t("community.coachTools.whatChanges")}</Txt>
            {v.changes.map((c) => <Txt key={c.field}>{t("community.coachTools.change", { label: c.label, value: `${c.before} → ${c.after}` })}</Txt>)}
            {row.pending_change?.note ? <Txt as="secondary">{t("community.coachTools.coachNote", { note: row.pending_change.note })}</Txt> : null}
          </View>
        ) : null}
        {row.instructions && !v.changes.length ? <Txt as="secondary">{row.instructions}</Txt> : null}
        {can("accept") ? <ButtonRow buttons={[
          { label: t(row.planned_date < a.today ? "coach.seances.accepter" : "coach.seances.ajouter"), kind, loading: b("accept"), onPress: () => accept(row), testID: `proposal-accept-${row.id}` },
          ...(discuss && row.link_id === link ? [{ label: t("coach.seances.discuter"), kind: "secondary" as const, onPress: () => discuss(t("coach.seances.aPropos", { seance: row.title })), testID: `proposal-discuss-${row.id}` }] : []),
        ]} /> : null}
        {can("accept_change") ? <ButtonRow buttons={[
          { label: t("community.coachTools.acceptChange"), kind, loading: b("accept_change"), onPress: () => acceptChange(row) },
          { label: t("community.coachTools.keepVersion"), kind: "secondary", loading: b("decline_change"), onPress: () => run(row, "decline_change", () => act(row, "answer_change", { accept: false })) },
        ]} /> : null}
        {can("confirm") ? v.candidates.map((c) => (
          <View key={c.id} style={styles.lines} testID={`candidate-${c.id}`}>
            <Txt>{measure(c.val, c.unit, c.duration) ? t("community.proposals.candidateMeasure", { day: F.day(c.day), measure: measure(c.val, c.unit, c.duration) }) : t("community.proposals.candidate", { day: F.day(c.day) })}</Txt>
            <Button label={v.candidates.length === 1 ? t("community.proposals.linkThis") : t("community.proposals.linkDay", { day: F.day(c.day) })} kind={kind} loading={b("confirm" + c.id)} onPress={() => run(row, "confirm" + c.id, () => act(row, "link", { session_id: c.id }))} />
          </View>
        )) : null}
        {row.linked?.session_id ? <Txt>{measure(row.linked.val, row.linked.unit, row.linked.duration) ? t("community.proposals.linkedMeasure", { day: F.day(row.linked.day), measure: measure(row.linked.val, row.linked.unit, row.linked.duration) }) : t("community.proposals.linked", { day: F.day(row.linked.day) })}</Txt> : null}
        {can("move") ? (moving === row.id ? (
          <View style={styles.lines} testID={`move-${row.id}`}>
            <Txt>{t("community.proposals.newDay")}</Txt>
            <Actions>
              {choices.map((d) => <Chip key={d} label={F.day(d)} onPress={() => move(row, d)} testID={`move-${row.id}-${d}`} />)}
              {row.moved_date ? <Chip label={t("community.proposals.backToPlanned")} onPress={() => move(row, null)} /> : null}
            </Actions>
            <Button label={t("common.cancel")} kind="text" onPress={() => setMoving(null)} />
          </View>
        ) : <Button label={t("community.proposals.move")} kind="secondary" onPress={() => setMoving(row.id)} />) : null}
        {can("declare") ? <Button label={t("community.proposals.declare")} kind="secondary" loading={b("declare")} onPress={() => run(row, "declare", () => act(row, "declare_done", { done: true }))} /> : null}
        {can("undeclare") ? <Button label={t("community.proposals.undeclare")} kind="text" loading={b("undeclare")} onPress={() => run(row, "undeclare", () => act(row, "declare_done", { done: false }))} /> : null}
        {can("unlink") ? <Button label={t("community.proposals.unlink")} kind="text" loading={b("unlink")} onPress={async () => {
          if (await ask(t("community.proposals.unlinkTitle"), t("community.proposals.unlinkText"), { confirmLabel: t("community.proposals.unlinkConfirm") })) await run(row, "unlink", () => act(row, "unlink"));
        }} /> : null}
        {can("decline") ? <Button label={t("coach.seances.refuser")} kind="text" loading={b("decline")} onPress={() => decline(row)} testID={`proposal-decline-${row.id}`} /> : null}
        <Button label={open[row.id] ? t("community.proposals.hideHistory") : t("community.proposals.showHistory")} kind="text" onPress={() => setOpen((o) => ({ ...o, [row.id]: !o[row.id] }))} />
        {open[row.id] ? F.history(row).map((h, i) => <Txt as="secondary" key={i}>{`${h.at} : ${h.text}`}</Txt>) : null}
      </Piece>
    );
  }

  return (
    <View testID="coach-proposals">
      <Section title={t("coach.seances.titre")}>
        <View>{active.length ? active.map(card) : <Words>{t("coach.seances.aucune")}</Words>}</View>
      </Section>
      {archive.length ? <Section title={t("community.proposals.archive")}><View>{archive.map(card)}</View></Section> : null}
      <Words>{t("community.proposals.footer")}</Words>
      <CoachFeedbackList owner={owner} online={online} />
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  name: { flex: 1, gap: 2 },
  lines: { gap: 8 },
});
