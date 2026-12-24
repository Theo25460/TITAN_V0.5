/* V1.9.1 — Une séance assignée, athlete side on Android (« Mon coach », from Profil). Behind screens.coach_followup.
   The athlete sees what waits for a decision (a proposal to answer, a change to review beside the version in force, a match suggested
   by the server), moves a session, says it is done, confirms or removes a link, and keeps a read-only view of paused or ended shares so
   they always find their own session. Nothing here writes the journal: a link only points a proposal at an existing session.
   Wording and allowed actions come from the website's shared module (src/core/web/coach-followup.js). */
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Chip } from "../../components/Chip";
import { ask, Alert } from "../../components/Dialog";
import { T } from "../../components/Text";
import { Sports } from "../../core";
import { CoachFollowup as F, type AthleteInbox, type FollowRow } from "../../core/coachFollowup";
import * as api from "../../data/api";
import { useServerFlag } from "../../data/flags";
import { t, useLocale } from "../../i18n";
import { CoachFeedbackList } from "./CoachFeedback";
import { space } from "../../theme/tokens";

const key = (owner: string) => ["coach-followup", owner] as const;
/** The read of this list, named once: the bell (data/inbox.ts) looks at its last answer without asking again. */
export const proposalsQuery = (owner: string) => queryOptions({ queryKey: key(owner), queryFn: () => api.coachFollowup<AthleteInbox>(owner, "athlete"), retry: false, staleTime: 30_000 });
const shift = (iso: string, days: number) => new Date(Date.parse(iso + "T12:00:00Z") + days * 86400000).toISOString().slice(0, 10);
const measure = (val?: number, unit?: string | null, duration?: number | null) =>
  [unit === "km" ? `${String(val).replace(".", ",")} km` : val !== undefined ? `${val} ${unit ?? ""}`.trim() : "", duration ? `${Math.round(duration)} min` : ""].filter(Boolean).join(" · ");
const codeOf = (e: unknown) => String((e as { message?: string })?.message ?? "");

export function CoachProposals({ owner, online }: { owner: string; online: boolean; discuss?: (about: string) => void }) {
  useLocale();
  const enabled = useServerFlag("screens.coach_followup");
  const qc = useQueryClient();
  const q = useQuery({ ...proposalsQuery(owner), enabled: enabled && online });
  const [busy, setBusy] = useState<string | null>(null);
  const [moving, setMoving] = useState<string | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const lock = useRef(false);
  if (!enabled || !online) return null;
  if (q.isError) return <View style={{ gap: space.s2 }}><T>{F.message(codeOf(q.error)) || t("community.proposals.unavailable")}</T><Button label={t("common.retry")} kind="secondary" small onPress={() => q.refetch()} /></View>;
  if (!q.data) return <T accessibilityLiveRegion="polite">{t("community.proposals.loading")}</T>;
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
      Alert.alert(t("community.proposals.actionNotConfirmed"), F.message(codeOf(e)) || t("community.coachTools.failed"));
    } finally {
      lock.current = false;
      setBusy(null);
      await qc.invalidateQueries({ queryKey: key(owner) });
    }
  }
  const act = (row: FollowRow, action: string, data: Record<string, unknown> = {}) => api.coachFollowup(owner, action, { id: row.id, revision: row.revision, ...data });

  function card(row: FollowRow) {
    const v = F.forAthlete(row);
    const b = (label: string) => busy === row.id + label;
    const can = (a: string) => v.can.includes(a as never);
    const choices = [-2, -1, 1, 2, 3, 4, 5].map((d) => shift(row.planned_date, d)).filter((d) => d >= shift(q.data!.today, -7) && d !== row.moved_date);
    return (
      <Card key={row.id} style={{ gap: space.s2 }} testID={`proposal-${row.id}`}>
        <T variant="eyebrow">{`${row.coach_name || t("community.follows.myCoach")} · ${Sports.label(row.sport)}`}</T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s2, alignItems: "center" }}>
          <T variant="title" style={{ flexShrink: 1 }}>{row.title}</T>
          <Chip label={v.label} tone={v.tone === "gap" ? "warn" : v.tone === "done" ? "ok" : v.tone === "wait" ? "amber" : "default"} testID={`state-${row.id}`} />
        </View>
        {v.link ? <T variant="small" tone="muted">{v.link}</T> : null}
        <T variant="small">{v.text}</T>
        {v.dates.map((d) => <T key={d.key} variant="small" tone={d.key === "done" ? "ok" : d.key === "planned" ? "muted" : "accent"}>{d.label} : {d.text}</T>)}
        {v.changes.length ? (
          <View style={{ gap: space.s1 }} accessibilityLabel={t("community.coachTools.whatChanges")} testID={`changes-${row.id}`}>
            <T variant="bodyStrong">{t("community.coachTools.whatChanges")}</T>
            {v.changes.map((c) => <T key={c.field} variant="small">{t("community.coachTools.change", { label: c.label, value: `${c.before} → ${c.after}` })}</T>)}
            {row.pending_change?.note ? <T variant="small" tone="muted">{t("community.coachTools.coachNote", { note: row.pending_change.note })}</T> : null}
          </View>
        ) : null}
        {row.instructions && !v.changes.length ? <T variant="small" tone="muted">{row.instructions}</T> : null}
        {can("accept") ? <View style={{ gap: space.s2 }}>
          <Button label={t("community.main.accept")} loading={b("accept")} onPress={() => run(row, "accept", () => api.coachAnswer(owner, row.id, row.revision, "accepted"))} />
          <Button label={t("community.common.decline")} kind="ghost" loading={b("decline")} onPress={() => run(row, "decline", () => api.coachAnswer(owner, row.id, row.revision, "declined"))} />
        </View> : null}
        {can("accept_change") ? <View style={{ gap: space.s2 }}>
          <Button label={t("community.coachTools.acceptChange")} loading={b("accept_change")} onPress={() => run(row, "accept_change", () => act(row, "answer_change", { accept: true }))} />
          <Button label={t("community.coachTools.keepVersion")} kind="secondary" loading={b("decline_change")} onPress={() => run(row, "decline_change", () => act(row, "answer_change", { accept: false }))} />
        </View> : null}
        {can("confirm") ? v.candidates.map((c) => (
          <View key={c.id} style={{ gap: space.s1 }} testID={`candidate-${c.id}`}>
            <T variant="small">{measure(c.val, c.unit, c.duration) ? t("community.proposals.candidateMeasure", { day: F.day(c.day), measure: measure(c.val, c.unit, c.duration) }) : t("community.proposals.candidate", { day: F.day(c.day) })}</T>
            <Button label={v.candidates.length === 1 ? t("community.proposals.linkThis") : t("community.proposals.linkDay", { day: F.day(c.day) })} loading={b("confirm" + c.id)} onPress={() => run(row, "confirm" + c.id, () => act(row, "link", { session_id: c.id }))} />
          </View>
        )) : null}
        {row.linked?.session_id ? <T variant="small" tone="ok">{measure(row.linked.val, row.linked.unit, row.linked.duration) ? t("community.proposals.linkedMeasure", { day: F.day(row.linked.day), measure: measure(row.linked.val, row.linked.unit, row.linked.duration) }) : t("community.proposals.linked", { day: F.day(row.linked.day) })}</T> : null}
        {can("move") ? (moving === row.id ? (
          <View style={{ gap: space.s2 }} testID={`move-${row.id}`}>
            <T variant="small">{t("community.proposals.newDay")}</T>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s2 }}>
              {choices.map((d) => <Chip key={d} label={F.day(d)} onPress={() => run(row, "move", () => act(row, "move", { date: d }))} testID={`move-${row.id}-${d}`} />)}
              {row.moved_date ? <Chip label={t("community.proposals.backToPlanned")} onPress={() => run(row, "move", () => act(row, "move", { date: null }))} /> : null}
            </View>
            <Button label={t("common.cancel")} kind="ghost" small onPress={() => setMoving(null)} />
          </View>
        ) : <Button label={t("community.proposals.move")} kind="secondary" small onPress={() => setMoving(row.id)} />) : null}
        {can("declare") ? <Button label={t("community.proposals.declare")} kind="secondary" small loading={b("declare")} onPress={() => run(row, "declare", () => act(row, "declare_done", { done: true }))} /> : null}
        {can("undeclare") ? <Button label={t("community.proposals.undeclare")} kind="ghost" small loading={b("undeclare")} onPress={() => run(row, "undeclare", () => act(row, "declare_done", { done: false }))} /> : null}
        {can("unlink") ? <Button label={t("community.proposals.unlink")} kind="ghost" small loading={b("unlink")} onPress={async () => {
          if (await ask(t("community.proposals.unlinkTitle"), t("community.proposals.unlinkText"), { confirmLabel: t("community.proposals.unlinkConfirm") })) await run(row, "unlink", () => act(row, "unlink"));
        }} /> : null}
        {can("decline") && !can("accept") ? <Button label={t("community.common.decline")} kind="ghost" small loading={b("decline")} onPress={async () => {
          if (await ask(t("community.proposals.declineTitle"), t("community.proposals.declineText"), { confirmLabel: t("community.common.decline") })) await run(row, "decline", () => api.coachAnswer(owner, row.id, row.revision, "declined"));
        }} /> : null}
        <Button label={open[row.id] ? t("community.proposals.hideHistory") : t("community.proposals.showHistory")} kind="ghost" small onPress={() => setOpen((o) => ({ ...o, [row.id]: !o[row.id] }))} />
        {open[row.id] ? F.history(row).map((h, i) => <T key={i} variant="caption" tone={h.kind === "link_refused" ? "warn" : "muted"}>{h.at} · {h.text}</T>) : null}
      </Card>
    );
  }

  return (
    <View style={{ gap: space.s3 }} testID="coach-proposals">
      <T variant="h3">{t("community.proposals.title")}</T>
      {active.length ? active.map(card) : <T variant="small" tone="muted">{t("community.proposals.none")}</T>}
      {archive.length ? <>
        <T variant="bodyStrong">{t("community.proposals.archive")}</T>
        {archive.map(card)}
      </> : null}
      <T variant="caption" tone="faint">{t("community.proposals.footer")}</T>
      <CoachFeedbackList owner={owner} online={online} />
    </View>
  );
}
